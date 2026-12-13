// ===== Помощни функции за формите (отговорник: Миро, Седмица 3; код, генериран с ИИ — виж AUTHORSHIP_AI_USAGE) =====
import { t } from '../i18n/i18n.js';

/** Изчиства всички съобщения за грешка във формата. */
export function clearErrors(form) {
  form.querySelectorAll('.field-error').forEach(el => { el.textContent = ''; el.dataset.i18n = ''; });
  form.querySelectorAll('.invalid').forEach(el => el.classList.remove('invalid'));
}

/**
 * Показва грешките от validateMeasurement / validateLocation.
 * @param errors { поле: { key, vars } }
 * Връща true, ако има грешки.
 */
export function showErrors(form, errors) {
  clearErrors(form);
  for (const [field, { key, vars }] of Object.entries(errors)) {
    const el = form.querySelector(`[data-error-for="${field}"]`);
    if (el) el.textContent = t(key, vars);
    form.elements[field]?.classList.add('invalid');
  }
  const first = Object.keys(errors)[0];
  if (first) form.elements[first]?.focus();
  return Object.keys(errors).length > 0;
}

/** Показва обща грешка (напр. от сървъра) в полето data-error-for="form". */
export function showFormError(form, key) {
  const el = form.querySelector('[data-error-for="form"]');
  el.dataset.i18n = key;
  el.textContent = t(key);
}

/** Текущото местно време във формат за <input type="datetime-local">: „2026-11-29T20:50“. */
export function nowForInput(date = new Date()) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

/** Превежда грешка от Supabase в ключ за превод. */
export function dbErrorKey(err) {
  const msg = (err?.message ?? '').toLowerCase();
  if (msg.includes('not_logged_in') || msg.includes('jwt')) return 'errors.loginFirst';
  if (msg.includes('извън допустимия') || msg.includes('out of range')) return 'errors.outOfRangeDb';
  if (msg.includes('бъдещето')) return 'errors.future';
  if (msg.includes('row-level security') || msg.includes('permission') || err?.code === 'PGRST116') return 'errors.noPermission';
  if (msg.includes('duplicate')) return 'errors.duplicate';
  if (msg.includes('fetch') || msg.includes('network')) return 'errors.network';
  return 'errors.generic';
}
