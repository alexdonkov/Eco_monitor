// ===== Валидация на данните (отговорник: Алекс; код, генериран с ИИ — виж AUTHORSHIP_AI_USAGE) =====
// Същите правила има и в базата (CHECK + тригер) — проверяваме два пъти:
// в браузъра за бързо съобщение, в базата за сигурност.
// Чисти функции: връщат { поле: { key, vars } }. Празен обект = всичко е наред.

const MAX_FUTURE_MS = 5 * 60 * 1000;   // допускаме 5 минути разлика в часовника

/**
 * @param input      { value, measuredAt, note } — стойности от формата (текст)
 * @param indicator  ред от indicators (min_valid, max_valid, unit)
 * @param now        текущото време (подаваме го, за да е тестваемо)
 */
export function validateMeasurement(input, indicator, now = new Date()) {
  const errors = {};
  const raw = String(input.value ?? '').trim().replace(',', '.');   // „12,5“ → 12.5

  if (raw === '') errors.value = { key: 'errors.required' };
  else if (!Number.isFinite(Number(raw))) errors.value = { key: 'errors.notNumber' };
  else if (indicator) {
    const v = Number(raw);
    if (v < indicator.min_valid || v > indicator.max_valid) {
      errors.value = { key: 'errors.outOfRange', vars: { min: indicator.min_valid, max: indicator.max_valid, unit: indicator.unit } };
    }
  }

  if (!indicator) errors.indicator = { key: 'errors.required' };

  if (!input.measuredAt) errors.measuredAt = { key: 'errors.required' };
  else {
    const t = new Date(input.measuredAt);
    if (Number.isNaN(t.getTime())) errors.measuredAt = { key: 'errors.badDate' };
    else if (t.getTime() > now.getTime() + MAX_FUTURE_MS) errors.measuredAt = { key: 'errors.future' };
  }

  if ((input.note ?? '').length > 300) errors.note = { key: 'errors.tooLong', vars: { max: 300 } };
  return errors;
}

/** @param input { name, description, latitude, longitude } */
export function validateLocation(input) {
  const errors = {};
  const name = (input.name ?? '').trim();
  if (!name) errors.name = { key: 'errors.required' };
  else if (name.length < 2 || name.length > 100) errors.name = { key: 'errors.lengthRange', vars: { min: 2, max: 100 } };

  if ((input.description ?? '').length > 500) errors.description = { key: 'errors.tooLong', vars: { max: 500 } };

  const check = (field, min, max) => {
    const raw = String(input[field] ?? '').trim().replace(',', '.');
    if (raw === '') errors[field] = { key: 'errors.required' };
    else if (!Number.isFinite(Number(raw))) errors[field] = { key: 'errors.notNumber' };
    else if (Number(raw) < min || Number(raw) > max) errors[field] = { key: 'errors.range', vars: { min, max } };
  };
  check('latitude', -90, 90);
  check('longitude', -180, 180);
  return errors;
}

/** „12,5“ → 12.5 */
export function parseNumber(text) {
  return Number(String(text).trim().replace(',', '.'));
}
