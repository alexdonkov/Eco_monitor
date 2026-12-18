-- =====================================================================
-- EcoMonitor — жалби по адрес и лично местоположение (Етап 4, след обратна връзка)
-- Изпълнява се СЛЕД schema.sql и admin.sql.
-- =====================================================================

-- ---------- Жалби: сигнал от гражданин за конкретен адрес ----------
create type complaint_category as enum ('smoke', 'dust', 'odor', 'noise', 'waste', 'water', 'other');
create type complaint_status   as enum ('new', 'in_progress', 'resolved');

create table complaints (
  id           bigint generated always as identity primary key,
  category     complaint_category not null,
  description  text not null check (char_length(description) between 5 and 1000),
  address      text not null check (char_length(address) between 3 and 300),   -- адресът, както е избран
  latitude     double precision not null check (latitude  between -90  and 90), -- от търсенето на адрес
  longitude    double precision not null check (longitude between -180 and 180),
  status       complaint_status not null default 'new',
  admin_note   text check (char_length(admin_note) <= 500),
  created_by   uuid default auth.uid() references profiles (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index complaints_created_idx on complaints (created_at desc);

-- Член подава само нова жалба от свое име; статусът и бележката се сменят само от администратор
create or replace function validate_complaint() returns trigger
language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
    new.status := 'new';
    new.admin_note := null;
  elsif not is_leader() and (new.status is distinct from old.status or new.admin_note is distinct from old.admin_note) then
    raise exception 'Само администратор може да сменя статуса на жалба';
  end if;
  new.updated_at := now();
  return new;
end; $$;
create trigger complaints_validate before insert or update on complaints
  for each row execute function validate_complaint();

alter table complaints enable row level security;
create policy complaints_select on complaints for select to anon, authenticated using (true);
create policy complaints_insert on complaints for insert to authenticated with check (created_by = auth.uid());
create policy complaints_update on complaints for update to authenticated using (is_leader()) with check (is_leader());
create policy complaints_delete on complaints for delete to authenticated using (created_by = auth.uid() or is_leader());

-- Авторът на жалбата НЕ е публичен: колоната created_by не се дава на клиента
revoke all on complaints from anon, authenticated;
grant select (id, category, description, address, latitude, longitude, status, admin_note, created_at, updated_at) on complaints to anon, authenticated;
grant insert (category, description, address, latitude, longitude) on complaints to authenticated;
grant update (status, admin_note) on complaints to authenticated;
grant delete on complaints to authenticated;

-- Кои жалби са мои (за бутона „Изтрий“)
create or replace function my_complaint_ids() returns setof bigint
language sql stable security definer set search_path = public as $$
  select id from complaints where created_by = auth.uid();
$$;

-- Жалбите с името на автора — само за администратор
create or replace function admin_list_complaints()
returns table (id bigint, author text, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_leader() then raise exception 'Само администратор вижда авторите на жалбите'; end if;
  return query select c.id, p.display_name, c.created_at from complaints c left join profiles p on p.id = c.created_by order by c.created_at desc;
end; $$;

-- ---------- Лично местоположение: вижда го само собственикът ----------
create table user_settings (
  user_id       uuid primary key default auth.uid() references profiles (id) on delete cascade,
  home_address  text check (char_length(home_address) <= 300),
  home_lat      double precision check (home_lat between -90 and 90),
  home_lon      double precision check (home_lon between -180 and 180),
  radius_km     numeric(5,1) not null default 10 check (radius_km between 1 and 100),
  updated_at    timestamptz not null default now(),
  check ((home_lat is null) = (home_lon is null))
);
alter table user_settings enable row level security;
create policy user_settings_own on user_settings for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on user_settings from anon, authenticated;
grant select, insert, update, delete on user_settings to authenticated;

revoke execute on function validate_complaint() from public, anon, authenticated;
revoke execute on function my_complaint_ids() from public, anon;
revoke execute on function admin_list_complaints() from public, anon;
grant execute on function my_complaint_ids() to authenticated;
grant execute on function admin_list_complaints() to authenticated;
