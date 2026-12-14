import { describe, it, expect } from 'vitest';
import { filterAndSortAlerts } from '../src/js/ui/alerts.js';

const ctx = {
  locationsById: { 1: { name: 'София – Център' }, 2: { name: 'Пловдив' }, 3: { name: 'Благоевград' } },
  indicatorById: { 10: { code: 'pm2_5', name_bg: 'Фини прахови частици PM2.5', name_en: 'Fine particles PM2.5', warning_level: 15 },
                   20: { code: 'no2', name_bg: 'Азотен диоксид', name_en: 'Nitrogen dioxide', warning_level: 25 } },
};
const A = (id, loc, ind, value, at, type, severity) => ({ id, type, severity, measurement: { location_id: loc, indicator_id: ind, value, measured_at: at } });
const ALERTS = [
  A(1, 1, 10, 30, '2026-12-10T10:00:00Z', 'threshold', 'danger'),      // 2× над прага
  A(2, 2, 20, 30, '2026-12-12T10:00:00Z', 'threshold', 'warning'),     // 1,2×
  A(3, 3, 10, 62.7, '2026-12-13T13:00:00Z', 'anomaly', 'danger'),      // 4,2×
  A(4, 1, 10, 16, '2026-12-11T10:00:00Z', 'mismatch', 'warning'),      // 1,07×
];
const ids = list => list.map(a => a.id);

describe('Сигнали: търсене и подреждане', () => {
  it('T41 по подразбиране — най-новите първо; „най-старите“ — обратно', () => {
    expect(ids(filterAndSortAlerts(ALERTS, '', 'newest', ctx))).toEqual([3, 2, 4, 1]);
    expect(ids(filterAndSortAlerts(ALERTS, '', 'oldest', ctx))).toEqual([1, 4, 2, 3]);
  });
  it('T42 търсене по място и по показател на двата езика, без значение главни/малки букви', () => {
    expect(ids(filterAndSortAlerts(ALERTS, 'софия', 'newest', ctx))).toEqual([4, 1]);
    expect(ids(filterAndSortAlerts(ALERTS, 'NITROGEN', 'newest', ctx))).toEqual([2]);
    expect(ids(filterAndSortAlerts(ALERTS, 'pm2.5', 'newest', ctx))).toEqual([3, 4, 1]);
  });
  it('T43 „опасните първо“ (при равенство — по-новият); „най-много над прага“', () => {
    expect(ids(filterAndSortAlerts(ALERTS, '', 'severity', ctx))).toEqual([3, 1, 2, 4]);
    expect(ids(filterAndSortAlerts(ALERTS, '', 'excess', ctx))).toEqual([3, 1, 2, 4]);
  });
  it('T44 по място А–Я; нищо не е намерено → празен списък; оригиналът не се променя', () => {
    expect(ids(filterAndSortAlerts(ALERTS, '', 'place', ctx))).toEqual([3, 2, 4, 1]);
    expect(filterAndSortAlerts(ALERTS, 'варна', 'newest', ctx)).toHaveLength(0);
    expect(ids(ALERTS)).toEqual([1, 2, 3, 4]);
  });
});
