// ===== Open-Meteo — външни данни (отговорник: Алекс, Седмица 3; код, генериран с ИИ — виж AUTHORSHIP_AI_USAGE) =====
// Документация: https://open-meteo.com/en/docs/air-quality-api
// Безплатно, без ключ. Данните за въздуха са МОДЕЛНИ оценки (CAMS), не измервания.

const AIR_URL = 'https://air-quality-api.open-meteo.com/v1/air-quality';
const WEATHER_URL = 'https://api.open-meteo.com/v1/forecast';

/** Кое поле на Open-Meteo на кой наш показател отговаря. */
const AIR_FIELDS = { pm2_5: 'pm2_5', pm10: 'pm10', nitrogen_dioxide: 'no2', ozone: 'o3' };

/** Строи адреса на заявката. timezone=GMT → часовете са в UTC. */
export function buildUrl(base, lat, lon, hourly, pastDays) {
  const params = new URLSearchParams({ latitude: lat, longitude: lon, hourly, past_days: pastDays, forecast_days: 1, timezone: 'GMT' });
  return `${base}?${params}`;
}

async function getJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Open-Meteo: ${res.status}`);
  return res.json();
}

/**
 * Превръща отговора на Open-Meteo в редове { code, value, measured_at }.
 * Пропуска: празни стойности (null) и бъдещи часове (прогнозата).
 * Чиста функция — тестваме я без мрежа.
 */
export function toRows(hourly, fieldMap, now = new Date()) {
  const rows = [];
  hourly.time.forEach((time, i) => {
    const measuredAt = new Date(time + ':00Z');          // "2026-11-29T18:00" → UTC
    if (measuredAt > now) return;
    for (const [field, code] of Object.entries(fieldMap)) {
      const value = hourly[field]?.[i];
      if (value == null || !Number.isFinite(value)) continue;
      rows.push({ code, value: Math.round(value * 10) / 10, measured_at: measuredAt.toISOString() });
    }
  });
  return rows;
}

/**
 * Взима въздух + температура за едно място за последните pastDays дни.
 * @returns [{ code, value, measured_at }]
 */
export async function fetchOpenMeteo(lat, lon, pastDays = 2) {
  const [air, weather] = await Promise.all([
    getJson(buildUrl(AIR_URL, lat, lon, Object.keys(AIR_FIELDS).join(','), pastDays)),
    getJson(buildUrl(WEATHER_URL, lat, lon, 'temperature_2m', pastDays)),
  ]);
  return [
    ...toRows(air.hourly, AIR_FIELDS),
    ...toRows(weather.hourly, { temperature_2m: 'temperature' }),
  ];
}
