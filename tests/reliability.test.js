import { describe, it, expect } from 'vitest';
import { distanceKm, nearestReference, compareWithReference, reliabilityScore } from '../src/js/algorithm/reliability.js';
import { hourly } from './helpers.js';

const SOFIA = { id: 1, latitude: 42.6977, longitude: 23.3219 };
const PLOVDIV = { id: 2, latitude: 42.1354, longitude: 24.7453 };

describe('Надеждност на данните', () => {
  it('T31 разстояние София – Пловдив ≈ 131 km (хаверсинус)', () => {
    expect(distanceKm(SOFIA, PLOVDIV)).toBeCloseTo(131, -1);
  });
  it('T32 най-близкото място до 25 km; самото място не се брои', () => {
    const school = { id: 3, latitude: 42.69, longitude: 23.33 };
    expect(nearestReference(school, [SOFIA, PLOVDIV]).location.id).toBe(1);
    expect(nearestReference(SOFIA, [SOFIA, PLOVDIV])).toBeNull();
  });
  it('T33 ръчно 95 срещу модела 18 → несъответствие (≈ 5 пъти)', () => {
    const manual = [{ id: 7, value: 95, measured_at: hourly(1, () => 0)[0].measured_at }];
    const { compared, mismatches } = compareWithReference(manual, hourly(3, () => 18));
    expect(compared).toBe(1);
    expect(mismatches).toHaveLength(1);
    expect(mismatches[0].ratio).toBeCloseTo(5.05, 1);
  });
  it('T34 при чист въздух 2 срещу 5 НЕ е несъответствие (под minValue)', () => {
    const manual = [{ id: 8, value: 2, measured_at: hourly(1, () => 0)[0].measured_at }];
    expect(compareWithReference(manual, hourly(2, () => 5)).mismatches).toHaveLength(0);
  });
  it('T35 оценка: модел 75; ръчни всички потвърдени 85; половината несъответствия 25', () => {
    expect(reliabilityScore({ source: 'api' }).score).toBe(75);
    expect(reliabilityScore({ source: 'manual', verifiedShare: 1 }).score).toBe(85);
    expect(reliabilityScore({ source: 'manual', mismatchShare: 0.5 }).score).toBe(25);
  });
});
