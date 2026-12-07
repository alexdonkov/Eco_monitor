-- =====================================================================
-- EcoMonitor — тестови данни, версия 2 (обновяване за демонстрацията)
-- Изпълнява се в Supabase → SQL Editor. Може да се пуска многократно.
--
-- Какво прави:
--   1. Изтрива старите ТЕСТОВИ измервания (created_by IS NULL) и всички сигнали.
--      Вашите ръчни измервания и импортите от Open-Meteo остават.
--   2. Създава 14 дни почасови данни до текущия час:
--      • дневен цикъл (сутрешен и вечерен пик) и бавно влошаване (застудяване → отопление);
--      • PM2.5 зависи от температурата → има корелация за страницата „Сравнение“;
--      • 4 необичайни събития (аномалии) за алгоритъма;
--      • 1 сгрешено ръчно измерване на екоклуба (несъответствие с модела).
-- =====================================================================

delete from alerts;
delete from measurements where created_by is null;

create temporary table base (name text, pm numeric, no2 numeric, temp numeric);
insert into base values
  ('София – Център', 20, 32, 8), ('Пловдив', 22, 28, 9), ('Варна', 10, 20, 11),
  ('Бургас', 12, 19, 11), ('Русе', 18, 22, 8), ('Стара Загора', 16, 21, 9),
  ('Благоевград', 15, 17, 9), ('Плевен', 16, 19, 8);

-- Необичайни събития: място, показател, преди колко часа, множител
create temporary table events (name text, code text, hours_ago int, factor numeric);
insert into events values
  ('София – Център', 'pm2_5', 51, 3.2),  ('София – Център', 'pm2_5', 50, 2.4),   -- нощен пожар на открито
  ('Пловдив',        'pm10',  29, 2.8),                                              -- строителен прах
  ('Русе',           'no2',   99, 3.0),                                              -- задръстване
  ('Благоевград',    'pm2_5',  6, 3.0),  ('Благоевград',    'pm2_5',  5, 2.2);      -- съвсем скорошно

with hours as (
  select t, extract(epoch from (date_trunc('hour', now()) - t)) / 86400.0 as days_ago
  from generate_series(date_trunc('hour', now()) - interval '335 hours', date_trunc('hour', now()), interval '1 hour') as t
), series as (
  select l.id as location_id, l.name, h.t, h.days_ago, b.pm, b.no2, b.temp,
         extract(hour from h.t at time zone 'Europe/Sofia')::numeric as hr,
         extract(isodow from h.t at time zone 'Europe/Sofia') as dow
  from locations l join base b on b.name = l.name cross join hours h
), weather as (
  -- температура: дневен цикъл + застудяване с ~0,35 °C на ден + шум
  select *, temp - 4*cos((hr - 15)/24*2*pi()) - (14 - days_ago)*0.35 + (random() - 0.5)*1.5 as t_now
  from series
), calc as (
  select *,
    1 + 0.35*exp(-power(hr - 8.5, 2)/3) + 0.75*exp(-power(hr - 21, 2)/7) - 0.25*exp(-power(hr - 14, 2)/6) as heat_cycle,
    1 + greatest(0, 12 - t_now)*0.12 as heating,
    (1 + 0.6*exp(-power(hr - 8, 2)/2.5) + 0.55*exp(-power(hr - 18, 2)/3) - 0.4*exp(-power(hr - 3, 2)/8))
      * case when dow in (6, 7) then 0.7 else 1 end as traffic
  from weather
)
insert into measurements (location_id, indicator_id, value, measured_at, source)
select location_id, (select id from indicators where code = 'pm2_5'), round((pm * 0.7 * heat_cycle * heating * (0.9 + random()*0.2))::numeric, 1), t, 'api'::data_source from calc
union all
select location_id, (select id from indicators where code = 'pm10'),  round((pm * 1.05 * heat_cycle * heating * (0.9 + random()*0.2) + 4)::numeric, 1), t, 'api'::data_source from calc
union all
select location_id, (select id from indicators where code = 'no2'),   round((no2 * 0.8 * traffic * (0.9 + random()*0.2))::numeric, 1), t, 'api'::data_source from calc
union all
select location_id, (select id from indicators where code = 'temperature'), round(t_now::numeric, 1), t, 'api'::data_source from calc
on conflict (location_id, indicator_id, measured_at, source) do nothing;   -- не пипаме импортираните от Open-Meteo

-- Събитията: умножаваме стойността в съответния час
update measurements m set value = round(m.value * e.factor, 1)
from events e
join locations l on l.name = e.name
join indicators i on i.code = e.code
where m.location_id = l.id and m.indicator_id = i.id and m.created_by is null
  and m.measured_at = date_trunc('hour', now()) - make_interval(hours => e.hours_ago);

-- Екоклуб: ръчни измервания 3 пъти на ден в делнични дни (8:00, 13:00, 17:00)
insert into measurements (location_id, indicator_id, value, measured_at, source, note)
select (select id from locations where name = 'Училищен двор, София'),
       (select id from indicators where code = ind.code),
       round((ind.base * (0.85 + random()*0.3))::numeric, 1),
       (d::date + make_interval(hours => hr)) at time zone 'Europe/Sofia',
       'manual', 'Ръчен сензор на екоклуба'
from generate_series(current_date - 13, current_date, interval '1 day') as d,
     unnest(array[8, 13, 17]) as hr,
     (values ('pm2_5', 20), ('pm10', 30), ('noise', 58), ('temperature', 8)) as ind(code, base)
where (d::date + make_interval(hours => hr)) at time zone 'Europe/Sofia' <= now()
  and extract(isodow from d) between 1 and 5
on conflict do nothing;

-- Едно сгрешено измерване (напр. мокър сензор): PM2.5 = 95 в 13:00 в последния учебен ден преди днес
update measurements set value = 95, note = 'Ръчен сензор на екоклуба (след дъжд)'
where id = (
  select id from measurements
  where location_id = (select id from locations where name = 'Училищен двор, София')
    and indicator_id = (select id from indicators where code = 'pm2_5')
    and created_by is null
    and measured_at < current_date
    and extract(hour from measured_at at time zone 'Europe/Sofia') = 13
  order by measured_at desc limit 1);

-- Класна стая: CO₂ на всеки 15 мин в учебно време (8:00–14:00, делнични дни)
insert into measurements (location_id, indicator_id, value, measured_at, source, note)
select (select id from locations where name = 'Класна стая 10Б'),
       (select id from indicators where code = 'co2'),
       round((450 + 1400*(1 - exp(-0.7*extract(minute from t at time zone 'Europe/Sofia')/60.0)) + random()*60)::numeric, 0),
       t, 'classroom_sensor', 'Симулация (Digital Twin)'
from generate_series(date_trunc('hour', now()) - interval '14 days', now(), interval '15 minutes') as t
where extract(isodow from t at time zone 'Europe/Sofia') between 1 and 5
  and extract(hour from t at time zone 'Europe/Sofia') between 8 and 13
on conflict do nothing;

drop table base;
drop table events;

-- Проверка
select l.name, count(*) as measurements, min(m.measured_at)::date as from_day, max(m.measured_at) as last
from measurements m join locations l on l.id = m.location_id
group by l.name order by l.name;
