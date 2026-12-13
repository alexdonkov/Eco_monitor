// Пуска всички тестове в терминала без инсталиране: node tests/run.mjs
import { register } from 'node:module';
import { readdirSync } from 'node:fs';
import { pathToFileURL, fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
// „vitest“ → ./mini-vitest.js (както importmap-ът в tests/index.html)
register('data:text/javascript,' + encodeURIComponent(`
  export async function resolve(spec, ctx, next) {
    if (spec === 'vitest') return next(${JSON.stringify(pathToFileURL(here + 'mini-vitest.js').href)}, ctx);
    return next(spec, ctx);
  }`));

const { run } = await import('./mini-vitest.js');
for (const f of readdirSync(here).filter(f => f.endsWith('.test.js')).sort()) await import(pathToFileURL(here + f).href);
const results = await run();
for (const r of results) console.log(`${r.ok ? '✓' : '✗'} ${r.suite} › ${r.name}${r.ok ? '' : '\n    ' + r.error}`);
const failed = results.filter(r => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} успешни`);
process.exit(failed ? 1 : 0);
