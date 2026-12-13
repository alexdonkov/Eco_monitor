// Мини версия на Vitest (describe / it / expect) — за да вървят тестовете без инсталиране:
//   в браузъра: tests/index.html   •   в терминала: node tests/run.mjs
// Синтаксисът е същият като на Vitest, затова същите файлове вървят и с `npx vitest`.
const suites = [];
let current = null;

export function describe(name, fn) {
  const s = { name, tests: [] };
  suites.push(s);
  const prev = current; current = s; fn(); current = prev;
}
export function it(name, fn) { (current ?? describe('', () => {}) ?? suites.at(-1)).tests.push({ name, fn }); }
export const test = it;

const fmt = v => JSON.stringify(v);
function check(ok, msg) { if (!ok) throw new Error(msg); }

export function expect(actual) {
  const m = {
    toBe: e => check(Object.is(actual, e), `очаквано ${fmt(e)}, получено ${fmt(actual)}`),
    toEqual: e => check(fmt(actual) === fmt(e), `очаквано ${fmt(e)}, получено ${fmt(actual)}`),
    toBeCloseTo: (e, digits = 2) => check(Math.abs(actual - e) < 10 ** -digits / 2, `очаквано ≈${e}, получено ${actual}`),
    toBeGreaterThan: e => check(actual > e, `очаквано > ${e}, получено ${actual}`),
    toBeGreaterThanOrEqual: e => check(actual >= e, `очаквано ≥ ${e}, получено ${actual}`),
    toBeLessThan: e => check(actual < e, `очаквано < ${e}, получено ${actual}`),
    toBeNull: () => check(actual === null, `очаквано null, получено ${fmt(actual)}`),
    toHaveLength: n => check(actual?.length === n, `очаквана дължина ${n}, получена ${actual?.length}`),
    toContain: x => check(actual?.includes(x), `${fmt(actual)} не съдържа ${fmt(x)}`),
    toThrow: () => { let threw = false; try { actual(); } catch { threw = true; } check(threw, 'очаквана грешка'); },
  };
  m.not = Object.fromEntries(Object.entries(m).map(([k, f]) => [k, (...a) => {
    let failed = false; try { f(...a); } catch { failed = true; } check(failed, `не трябваше: ${k}(${a.map(fmt)})`);
  }]));
  return m;
}

/** Пуска всички тестове. @returns [{ suite, name, ok, error }] */
export async function run() {
  const results = [];
  for (const s of suites) for (const t of s.tests) {
    try { await t.fn(); results.push({ suite: s.name, name: t.name, ok: true }); }
    catch (e) { results.push({ suite: s.name, name: t.name, ok: false, error: e.message }); }
  }
  return results;
}
