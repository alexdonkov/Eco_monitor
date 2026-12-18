// ===== Поле „Търси адрес“ (Етап 4, след обратна връзка; код, генериран с ИИ) =====
// Търси само при бутон или Enter (правило на Nominatim), показва до 5 резултата,
// при избор вика onPick({ label, latitude, longitude }).
import { t, getLanguage } from '../i18n/i18n.js';
import { escapeHtml } from './format.js';
import { searchAddress } from '../api/geocode.js';

export function attachAddressSearch({ input, button, results, onPick }) {
  let found = [];
  const run = async () => {
    const q = input.value.trim();
    if (q.length < 3) { results.innerHTML = `<p class="field-error">${t('address.tooShort')}</p>`; return; }
    button.disabled = true;
    results.innerHTML = `<p class="muted small">${t('address.searching')}</p>`;
    try {
      found = await searchAddress(q, getLanguage());
      results.innerHTML = found.length
        ? found.map((r, i) => `<button type="button" class="addr-result" data-i="${i}">${escapeHtml(r.label)}</button>`).join('')
        : `<p class="muted small">${t('address.none')}</p>`;
    } catch {
      results.innerHTML = `<p class="field-error">${t('address.error')}</p>`;
    } finally {
      button.disabled = false;
    }
  };
  button.addEventListener('click', run);
  input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); run(); } });
  results.addEventListener('click', e => {
    const b = e.target.closest('[data-i]');
    if (!b) return;
    const r = found[Number(b.dataset.i)];
    input.value = r.label;
    results.innerHTML = '';
    onPick(r);
  });
}
