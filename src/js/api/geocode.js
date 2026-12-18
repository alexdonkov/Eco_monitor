// ===== Търсене на адрес → координати (Етап 4, след обратна връзка; код, генериран с ИИ) =====
// Използва Nominatim на OpenStreetMap: безплатен, без ключ.
// Правила на услугата: най-много 1 заявка в секунда, без търсене при всяко натиснато копче —
// затова търсим само при бутон „Търси“ или Enter. Данни © сътрудниците на OpenStreetMap (ODbL).
const BASE = 'https://nominatim.openstreetmap.org';
let lastCall = 0;

async function politeFetch(url) {
  const wait = lastCall + 1100 - Date.now();          // ≥ 1,1 s между заявките
  if (wait > 0) await new Promise(r => setTimeout(r, wait));
  lastCall = Date.now();
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error('geocode ' + res.status);
  return res.json();
}

/** Резултатите от Nominatim → [{ label, latitude, longitude }]. Чиста функция — тества се отделно. */
export function parseSearch(json) {
  if (!Array.isArray(json)) return [];
  return json
    .map(r => ({ label: String(r.display_name ?? '').trim(), latitude: Number(r.lat), longitude: Number(r.lon) }))
    .filter(r => r.label && Number.isFinite(r.latitude) && Number.isFinite(r.longitude));
}

/** Отговорът на обратното търсене → текст на адреса (или null). */
export function parseReverse(json) {
  const label = json && typeof json.display_name === 'string' ? json.display_name.trim() : '';
  return label || null;
}

/** Търси адрес в България. Празна или твърде кратка заявка → []. */
export async function searchAddress(query, lang = 'bg') {
  const q = String(query ?? '').trim();
  if (q.length < 3) return [];
  const url = `${BASE}/search?format=jsonv2&limit=5&countrycodes=bg&accept-language=${lang}&q=${encodeURIComponent(q)}`;
  return parseSearch(await politeFetch(url));
}

/** Координати → адрес (при клик върху картата). */
export async function reverseGeocode(latitude, longitude, lang = 'bg') {
  const url = `${BASE}/reverse?format=jsonv2&zoom=18&accept-language=${lang}&lat=${latitude}&lon=${longitude}`;
  return parseReverse(await politeFetch(url));
}
