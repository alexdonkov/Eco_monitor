import { describe, it, expect } from 'vitest';
import { co2Model, ventilationAdvice, WINDOW_ACH } from '../src/js/algorithm/co2.js';

const CLASS = { people: 26, volume: 180, c0: 600, ach: WINDOW_ACH.closed };

describe('Треньор за проветряване (масов баланс на CO₂)', () => {
  it('T25 стойност, към която клони: Cₛ = 420 + 26·0,0162/(0,7·180)·10⁶ ≈ 3763 ppm', () => {
    expect(co2Model(CLASS).steady).toBeCloseTo(3762.9, 0);
  });
  it('T26 в момента 0 моделът дава началната стойност; растe с времето', () => {
    const m = co2Model(CLASS);
    expect(m.at(0)).toBeCloseTo(600);
    expect(m.at(45)).toBeGreaterThan(m.at(10));
  });
  it('T27 затворени прозорци: 1000 ppm се стига за ≈ 11,6 мин (−ln(2763/3163)/0,7 ч) → съвет „скоро“', () => {
    const a = ventilationAdvice(CLASS);
    expect(a.minutesToLimit).toBeCloseTo(11.6, 0);
    expect(a.status).toBe('soon');
  });
  it('T28 отворени прозорци и малко хора → никога не стига 1000 ppm', () => {
    expect(ventilationAdvice({ people: 5, volume: 180, c0: 500, ach: WINDOW_ACH.open }).status).toBe('never');
  });
  it('T29 вече над 1000 ppm → „сега“', () => {
    expect(ventilationAdvice({ ...CLASS, c0: 1400 }).status).toBe('now');
  });
  it('T30 невалиден обем → грешка', () => {
    expect(() => co2Model({ ...CLASS, volume: 0 })).toThrow();
  });
});
