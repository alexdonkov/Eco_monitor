import { describe, it, expect } from 'vitest';
import { validateMeasurement, validateLocation, parseNumber } from '../src/js/algorithm/validation.js';
import { mean, median, summary } from '../src/js/algorithm/stats.js';

const NOISE = { min_valid: 0, max_valid: 150, unit: 'dB' };
const NOW = new Date('2026-12-10T12:00:00Z');

describe('Валидация и статистика', () => {
  it('T36 правилно измерване → без грешки; „12,5“ със запетая се приема', () => {
    expect(validateMeasurement({ value: '12,5', measuredAt: '2026-12-10T11:00:00Z' }, NOISE, NOW)).toEqual({});
    expect(parseNumber(' 12,5 ')).toBe(12.5);
  });
  it('T37 извън обхвата (5000 dB) → грешка outOfRange', () => {
    expect(validateMeasurement({ value: '5000', measuredAt: '2026-12-10T11:00:00Z' }, NOISE, NOW).value.key).toBe('errors.outOfRange');
  });
  it('T38 текст вместо число, празно поле, бъдеща дата', () => {
    const e = validateMeasurement({ value: 'abc', measuredAt: '2026-12-11T12:00:00Z' }, NOISE, NOW);
    expect(e.value.key).toBe('errors.notNumber');
    expect(e.measuredAt.key).toBe('errors.future');
    expect(validateMeasurement({ value: '', measuredAt: '' }, NOISE, NOW).value.key).toBe('errors.required');
  });
  it('T39 място: кратко име и географска ширина 100 → грешки', () => {
    const e = validateLocation({ name: 'A', latitude: '100', longitude: '23' });
    expect(e.name.key).toBe('errors.lengthRange');
    expect(e.latitude.key).toBe('errors.range');
  });
  it('T40 средно, медиана, обобщение', () => {
    expect(mean([1, 2, 3, 4])).toBe(2.5);
    expect(median([5, 1, 3])).toBe(3);
    expect(median([1, 2, 3, 4])).toBe(2.5);
    expect(summary([2, 8, 5]).max).toBe(8);
  });
});
