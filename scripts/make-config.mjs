// Създава src/js/config.js от променливите на средата (използва се при публикуване в Netlify/Vercel).
// Така ключът не е в GitHub. Публичният (publishable/anon) ключ все пак се вижда в браузъра —
// това е нормално: данните пазят RLS правилата в базата. НИКОГА не слагайте тук secret/service_role ключ.
import { writeFileSync } from 'node:fs';

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_ANON_KEY;

if (!url || !key) {
  console.error('Липсват SUPABASE_URL или SUPABASE_ANON_KEY. Добавете ги в Netlify → Site configuration → Environment variables.');
  process.exit(1);
}
if (/service_role|sb_secret_/.test(key)) {
  console.error('Това е таен (secret/service_role) ключ! Използвайте публичния publishable/anon ключ.');
  process.exit(1);
}

writeFileSync('src/js/config.js',
  `export const SUPABASE_URL = ${JSON.stringify(url)};\nexport const SUPABASE_ANON_KEY = ${JSON.stringify(key)};\n`);
console.log('src/js/config.js е създаден.');
