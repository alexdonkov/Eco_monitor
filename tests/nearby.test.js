import { describe, it, expect } from 'vitest';
import { withinRadius, isPoint } from '../src/js/algorithm/nearby.js';
import { parseSearch, parseReverse } from '../src/js/api/geocode.js';
import { validateComplaint } from '../src/js/ui/complaints.js';

const HOME = { latitude: 42.6977, longitude: 23.3219 };                 // София, центъра
const PLACES = [
  { id: 1, name: 'София – Център', latitude: 42.6977, longitude: 23.3219 },
  { id: 2, name: 'Студентски град', latitude: 42.6504, longitude: 23.3446 },   // ≈ 5,6 km
  { id: 3, name: 'Перник', latitude: 42.6052, longitude: 23.0378 },          // ≈ 25 km
  { id: 4, name: 'Пловдив', latitude: 42.1354, longitude: 24.7453 },         // ≈ 131 km
  { id: 5, name: 'Без координати' },
];

describe('Само близо до мен и адреси', () => {
  it('T45 радиус 10 km от центъра на София → центърът и Студентски град, подредени по разстояние', () => {
    const r = withinRadius(PLACES, p => p, HOME, 10);
    expect(r.map(x => x.item.id)).toEqual([1, 2]);
    expect(r[1].distanceKm).toBeCloseTo(5.6, 0);
  });
  it('T46 по-голям радиус (30 km) добавя Перник; Пловдив и мястото без координати остават вън', () => {
    expect(withinRadius(PLACES, p => p, HOME, 30).map(x => x.item.id)).toEqual([1, 2, 3]);
  });
  it('T47 без зададен адрес или с радиус 0 → празен списък (граничен случай)', () => {
    expect(withinRadius(PLACES, p => p, null, 10)).toEqual([]);
    expect(withinRadius(PLACES, p => p, HOME, 0)).toEqual([]);
    expect(isPoint({ latitude: 95, longitude: 10 })).toBe(false);
  });
  it('T48 сигнал без място (pointOf → undefined) се пропуска, без грешка', () => {
    expect(withinRadius([{ a: 1 }], () => undefined, HOME, 10)).toEqual([]);
  });
  it('T49 резултат от търсене на адрес → етикет и числа; невалидните редове се махат', () => {
    const r = parseSearch([
      { display_name: 'бул. Витоша 1, София', lat: '42.6966', lon: '23.3214' },
      { display_name: '', lat: '1', lon: '2' },
      { display_name: 'Без координати', lat: 'x', lon: '2' },
    ]);
    expect(r).toEqual([{ label: 'бул. Витоша 1, София', latitude: 42.6966, longitude: 23.3214 }]);
    expect(parseSearch({ error: 'x' })).toEqual([]);
  });
  it('T50 обратно търсене → адрес или null', () => {
    expect(parseReverse({ display_name: 'ул. Шипка 1, София' })).toBe('ул. Шипка 1, София');
    expect(parseReverse({ error: 'Unable to geocode' })).toBeNull();
  });
  it('T51 жалба: без избран адрес или с кратко описание → грешки; правилна → без грешки', () => {
    expect(Object.keys(validateComplaint({ category: 'smoke', description: 'дим', address: '', latitude: undefined, longitude: undefined })).sort()).toEqual(['address', 'description']);
    expect(validateComplaint({ category: 'smoke', description: 'Мирише на дим всяка вечер', address: 'ул. Шипка 1, София', latitude: 42.69, longitude: 23.33 })).toEqual({});
    expect(validateComplaint({ category: 'xxx', description: 'Мирише на дим', address: 'ул. Шипка 1', latitude: 42.69, longitude: 23.33 }).category.key).toBe('errors.required');
  });
});
