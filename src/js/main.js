// ===== EcoMonitor — входна точка: навигация, език, свързване на страниците (отговорник: Миро; код, генериран с ИИ — виж AUTHORSHIP_AI_USAGE) =====
import { initI18n, setLanguage, t, getLanguage } from './i18n/i18n.js';
import { initMap, renderMarkers, renderLegend, initPickerMap, setPickerPoint, renderComplaintMarkers, renderHome, miniMap } from './ui/map.js';
import { attachAddressSearch } from './ui/address.js';
import { renderComplaints, validateComplaint } from './ui/complaints.js';
import { withinRadius } from './algorithm/nearby.js';
import { reverseGeocode } from './api/geocode.js';
import { renderLocation, renderStats, renderManualList } from './ui/location.js';
import { renderLineChart } from './ui/charts.js';
import { renderAlerts, filterAndSortAlerts } from './ui/alerts.js';
import { filterAndSortPlaces, renderPlaces } from './ui/places.js';
import { initAuthForm } from './ui/auth.js';
import { clearErrors, showErrors, showFormError, nowForInput, dbErrorKey } from './ui/forms.js';
import { indicatorName, escapeHtml, formatDateTime, formatNumber as formatNum } from './ui/format.js';
import { summary } from './algorithm/stats.js';
import { findThresholdAlerts, detectAnomalies, mergeEvents } from './algorithm/anomaly.js';
import { trend } from './algorithm/trend.js';
import { reliabilityScore } from './algorithm/reliability.js';
import { fillCompareForm, renderComparison } from './ui/compare.js';
import { renderVentilation } from './ui/ventilation.js';
import { renderAdminCounts, renderUsers, renderThresholds, renderQueue } from './ui/admin.js';
import { validateMeasurement, validateLocation, parseNumber } from './algorithm/validation.js';
import { fetchOpenMeteo } from './api/openmeteo.js';

const PAGES = ['map', 'location', 'compare', 'ventilation', 'alerts', 'complaints', 'me', 'add', 'admin', 'login'];
const MAP_INDICATORS = ['pm2_5', 'pm10', 'no2', 'temperature'];
const DAY_MS = 24 * 3600 * 1000;

let api = null;      // api/supabase.js — зарежда се динамично, за да работи навигацията и без config.js
let checks = null;   // api/checks.js — алгоритъмът + записът на сигнали
const state = {
  page: 'map', param: null,
  indicators: [], indicatorById: {}, locations: [], locationsById: {},
  mapIndicator: 'pm2_5', latest: {},
  user: null, profile: null,
  current: null,                          // { loc, latest, manual } на отворената страница „Място“
  chart: { indicatorId: null, days: 7 },
  alertsFilter: { severity: '', type: '', onlyOpen: false }, alerts: [],
  compareDone: false, ventSensorDone: false,
  places: { query: '', sort: 'name' },
  addTab: 'measurement',
  // Етап 4, след обратна връзка: жалби по адрес и „само близо до мен“
  settings: null,                         // { home_address, home_lat, home_lon, radius_km } — само моите
  complaints: [], myComplaints: new Set(), complaintAuthors: {},
  complaintFilter: { status: '', near: false },
  mapNear: false, alertsNear: false, showComplaints: true,
  complaintPick: null, mePick: null,
};

const $ = id => document.getElementById(id);
const isLeader = () => state.profile?.role === 'leader';
/** Моят адрес като точка (или null). */
const home = () => (state.settings?.home_lat != null ? { latitude: state.settings.home_lat, longitude: state.settings.home_lon } : null);
const radius = () => Number(state.settings?.radius_km ?? 10);

/**
 * Проверява дали „Само близо до мен“ може да се приложи; иначе показва защо и маха отметката.
 * @returns true, ако филтърът е включен и има адрес
 */
function nearReady(checkbox, infoEl, enabled) {
  if (!enabled) { infoEl.innerHTML = ''; return false; }
  if (!state.user) { infoEl.innerHTML = `${t('near.needLogin')} <a href="#login">${t('nav.login')}</a>`; checkbox.checked = false; return false; }
  if (!home()) { infoEl.innerHTML = `${t('near.noHome')} <a href="#me">${t('me.link')} →</a>`; checkbox.checked = false; return false; }
  infoEl.innerHTML = `${t('near.info', { km: formatNum(radius(), 0), address: escapeHtml(state.settings.home_address ?? '') })} <a href="#me">${t('me.link')}</a>`;
  return true;
}
const canEdit = row => !!state.user && (isLeader() || row.created_by === state.user.id);

/* ================= Помощни ================= */

export function toast(key, vars) {
  const el = $('toast');
  el.textContent = t(key, vars);
  el.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove('show'), 3200);
}

function showError(err) {
  console.error(err);
  toast(dbErrorKey(err));
}

function setLocations(rows) {
  state.locations = rows;
  state.locationsById = Object.fromEntries(rows.map(l => [l.id, l]));
}

/* ================= Навигация: #map, #location-5, #add-5 ... ================= */

function parseHash() {
  const [page, param] = (location.hash.slice(1) || 'map').split('-');
  return PAGES.includes(page) ? { page, param } : { page: 'map', param: null };
}

async function showPage() {
  Object.assign(state, parseHash());
  document.querySelectorAll('.page').forEach(s => s.classList.toggle('active', s.id === state.page));
  document.querySelectorAll('#mainNav a').forEach(a => a.classList.toggle('active', a.hash === '#' + state.page));
  $('mainNav').classList.remove('open');
  window.scrollTo(0, 0);
  await renderPage();
}

async function renderPage() {
  if (!api) return;
  try {
    if (state.page === 'map') await showMap();
    if (state.page === 'location') await showLocation(Number(state.param));
    if (state.page === 'alerts') await showAlerts();
    if (state.page === 'add') showAdd();
    if (state.page === 'compare') await showCompare();
    if (state.page === 'ventilation') await showVentilation();
    if (state.page === 'admin') await showAdmin();
    if (state.page === 'complaints') await showComplaints();
    if (state.page === 'me') showMe();
  } catch (err) { showError(err); }
}

/* ================= Карта ================= */

function fillMapSelect() {
  $('mapIndicator').innerHTML = state.indicators
    .filter(i => MAP_INDICATORS.includes(i.code))
    .map(i => `<option value="${i.code}">${escapeHtml(indicatorName(i))}</option>`).join('');
  $('mapIndicator').value = state.mapIndicator;
}

/** Състояние „Зареждане…“, докато чакаме базата. */
function showLoading(...ids) {
  ids.forEach(id => { $(id).innerHTML = `<p class="muted loading">${t('common.loading')}</p>`; });
}

async function showMap() {
  if (!Object.keys(state.latest).length) showLoading('placesList');
  const map = initMap('mapContainer');
  setTimeout(() => map.invalidateSize(), 0);      // Leaflet трябва да знае размера след показване
  const [rows, complaints] = await Promise.all([api.getLatestByIndicator(state.mapIndicator), api.getComplaints().catch(() => [])]);
  state.latest = Object.fromEntries(rows.map(r => [r.location_id, r]));
  state.complaints = complaints;
  drawMap();
}

function drawMap() {
  const indicator = state.indicators.find(i => i.code === state.mapIndicator);
  if (!indicator) return;
  const near = nearReady($('mapNearOnly'), $('mapNearInfo'), state.mapNear);
  state.mapNear = near;
  const outdoor = state.locations.filter(l => l.type === 'outdoor');
  const places = near ? withinRadius(outdoor, l => l, home(), radius()).map(x => x.item) : outdoor;
  renderMarkers(places, state.latest, indicator);
  const complaints = !state.showComplaints ? [] : near ? withinRadius(state.complaints, c => c, home(), radius()).map(x => x.item) : state.complaints;
  renderComplaintMarkers(complaints);
  renderHome(home(), near ? radius() : null);
  renderLegend($('mapLegend'), indicator);
  drawPlaces();
}
$('mapNearOnly').addEventListener('change', e => { state.mapNear = e.target.checked; drawMap(); });
$('showComplaints').addEventListener('change', e => { state.showComplaints = e.target.checked; drawMap(); });

/** Списъкът под картата: търсене + подреждане по име или по стойността на избрания показател. */
function drawPlaces() {
  const indicator = state.indicators.find(i => i.code === state.mapIndicator);
  if (!indicator) return;
  const pool = state.mapNear && home() ? withinRadius(state.locations, l => l, home(), radius()).map(x => x.item) : state.locations;
  const places = filterAndSortPlaces(pool, state.latest, state.places.query, state.places.sort);
  renderPlaces($('placesList'), places, state.latest, indicator);
}
$('placeSearch').addEventListener('input', e => { state.places.query = e.target.value; drawPlaces(); });
$('placeSort').addEventListener('change', e => { state.places.sort = e.target.value; drawPlaces(); });

$('mapIndicator').addEventListener('change', e => {
  state.mapIndicator = e.target.value;
  showMap().catch(showError);
});

/* ================= Място ================= */

async function showLocation(id) {
  if (state.current?.loc.id !== id) showLoading('locationTable', 'manualList');
  const [loc, latest, manual] = await Promise.all([
    api.getLocation(id), api.getLatestForLocation(id), api.getRecentManual(id),
  ]);
  state.current = { loc, latest, manual };

  // Показателят за графиката: запазваме избрания, ако го има на това място
  const available = latest.map(m => m.indicator_id);
  if (!available.includes(state.chart.indicatorId)) {
    state.chart.indicatorId = available.find(i => state.indicatorById[i]?.warning_level != null) ?? available[0] ?? null;
  }
  drawLocation();
  await Promise.all([drawChart(), drawReliability()]);
}

/** Карта „Колко можем да вярваме на данните?“ — по една лента за всеки източник на това място. */
async function drawReliability() {
  const { loc, latest, manual } = state.current;
  const sources = [...new Set(latest.map(m => m.source))];
  let mismatchShare = 0;
  if (sources.includes('manual') && manual.length) {
    const mism = await api.getAlerts({ type: 'mismatch' });
    const ids = new Set(mism.filter(a => a.measurement?.location_id === loc.id).map(a => a.measurement?.id));
    mismatchShare = manual.filter(m => ids.has(m.id)).length / manual.length;
  }
  const verifiedShare = manual.length ? manual.filter(m => m.verified).length / manual.length : 0;
  state.current.reliability = sources.map(source => ({ source, verifiedShare, mismatchShare, ...reliabilityScore({ source, verifiedShare, mismatchShare }) }));
  renderReliability();
}

function renderReliability() {
  const rows = state.current?.reliability ?? [];
  $('reliabilityBox').innerHTML = rows.map(r => `<div class="rel-row">
      <span>${t('source.' + r.source)}</span>
      <div class="rel-bar"><i style="width:${r.score}%"></i></div><b>${r.score}%</b>
      <p class="muted small rel-note">${t('reliability.' + r.source, { verified: Math.round(r.verifiedShare * 100), mismatch: Math.round(r.mismatchShare * 100) })}</p>
    </div>`).join('') || `<p class="muted">${t('map.noData')}</p>`;
}

/** Рисува всичко без графиката (използва се и при смяна на езика). */
function drawLocation() {
  const { loc, latest, manual } = state.current;
  renderLocation(loc, latest, state.indicatorById);
  $('addHereBtn').href = `#add-${loc.id}`;
  $('importBtn').hidden = !(isLeader() && loc.type === 'outdoor');
  $('editLocationBtn').hidden = !canEdit(loc);
  $('deleteLocationBtn').hidden = !canEdit(loc);

  $('chartIndicator').innerHTML = latest
    .map(m => state.indicatorById[m.indicator_id]).filter(Boolean)
    .sort((a, b) => a.id - b.id)
    .map(i => `<option value="${i.id}">${escapeHtml(indicatorName(i))}</option>`).join('');
  $('chartIndicator').value = state.chart.indicatorId ?? '';
  document.querySelectorAll('#periodSeg button').forEach(b => b.classList.toggle('active', Number(b.dataset.days) === state.chart.days));

  renderManualList($('manualList'), manual, {
    indicatorById: state.indicatorById, userId: state.user?.id, isLeader: isLeader(),
  });
}

async function drawChart() {
  const ind = state.indicatorById[state.chart.indicatorId];
  if (!ind) { renderStats($('locationStats'), null, ''); return; }
  const from = new Date(Date.now() - state.chart.days * DAY_MS).toISOString();
  const series = await api.getSeries(state.current.loc.id, ind.id, from);

  // Алгоритъмът (версия 1) отбелязва точките, в които стойността преминава праг
  const indexById = Object.fromEntries(series.map((m, i) => [m.id, i]));
  const marks = {};
  findThresholdAlerts(series, ind).forEach(a => { marks[indexById[a.measurement_id]] = a.severity; });
  // Алгоритъм v2: необичайните стойности (само моделните данни — те са почасови) и тенденцията
  const modelSeries = series.filter(m => m.source === 'api');
  const anomalies = new Set();
  if (ind.warning_level != null && state.chart.days > 1) {
    const from7 = new Date(Date.now() - (state.chart.days + 7) * DAY_MS).toISOString();
    const history = (await api.getSeries(state.current.loc.id, ind.id, from7)).filter(m => m.source === 'api');
    mergeEvents(detectAnomalies(history, { minDiff: ind.warning_level * 0.4 }))
      .forEach(e => { if (indexById[e.measurement_id] != null) anomalies.add(indexById[e.measurement_id]); });
  }
  const tr = state.chart.days > 1 ? trend(modelSeries.length ? modelSeries : series) : null;
  let trendLine = null;
  if (tr) {
    const firstDay = Math.floor(new Date(series[0].measured_at).getTime() / DAY_MS);
    trendLine = series.map(m => tr.intercept + tr.slope * (new Date(m.measured_at).getTime() / DAY_MS - firstDay - 0.5));
  }
  state.current.trend = { tr, unit: ind.unit };
  renderTrend();

  const values = series.map(m => Number(m.value));
  const timeFormat = state.chart.days === 1
    ? { hour: '2-digit', minute: '2-digit' }
    : { day: 'numeric', month: 'short', hour: '2-digit' };
  renderLineChart('locationChart', {
    labels: series.map(m => new Date(m.measured_at).toLocaleString(document.documentElement.lang === 'bg' ? 'bg-BG' : 'en-GB', timeFormat)),
    values, label: indicatorName(ind), unit: ind.unit,
    warning: ind.warning_level, danger: ind.danger_level, marks, anomalies, trendLine,
  });
  renderStats($('locationStats'), summary(values), ind.unit);
}

function renderTrend() {
  const { tr, unit } = state.current?.trend ?? {};
  if (state.chart.days === 1) { $('trendBox').innerHTML = ''; return; }
  $('trendBox').innerHTML = tr
    ? `<b>${t('trend.title')}: ${t('trend.' + tr.direction)}</b><br><span class="small">${t('trend.detail', {
        change: (tr.changePct > 0 ? '+' : '') + formatNum(tr.changePct, 0), days: tr.days, slope: formatNum(tr.slope, 2), unit, r2: formatNum(tr.r2, 2) })}</span>`
    : `<span class="small">${t('trend.none')}</span>`;
}

$('chartIndicator').addEventListener('change', e => {
  state.chart.indicatorId = Number(e.target.value);
  drawChart().catch(showError);
});
document.querySelectorAll('#periodSeg button').forEach(b => b.addEventListener('click', () => {
  state.chart.days = Number(b.dataset.days);
  document.querySelectorAll('#periodSeg button').forEach(x => x.classList.toggle('active', x === b));
  drawChart().catch(showError);
}));

// Бутоните в списъка с ръчни измервания (един слушател за целия списък)
$('manualList').addEventListener('click', async e => {
  const btn = e.target.closest('button');
  if (!btn) return;
  const id = Number(btn.dataset.verify || btn.dataset.edit || btn.dataset.delete);
  const row = state.current.manual.find(m => m.id === id);
  try {
    if (btn.dataset.verify) {
      await api.verifyMeasurement(id);
      toast('location.verifiedOk');
    } else if (btn.dataset.delete) {
      if (!confirm(t('confirm.deleteMeasurement'))) return;
      await api.deleteMeasurement(id);
      toast('messages.deleted');
    } else if (btn.dataset.edit) {
      const saved = await editMeasurement(row);
      if (!saved) return;
      toast('messages.updated');
    }
    await showLocation(state.current.loc.id);
  } catch (err) { showError(err); }
});

$('importBtn').addEventListener('click', async () => {
  const { loc } = state.current;
  const btn = $('importBtn');
  btn.disabled = true;
  btn.textContent = t('location.importing');
  try {
    const byCode = Object.fromEntries(state.indicators.map(i => [i.code, i]));
    const rows = (await fetchOpenMeteo(loc.latitude, loc.longitude, 2))
      .filter(r => byCode[r.code])
      .filter(r => r.value >= byCode[r.code].min_valid && r.value <= byCode[r.code].max_valid)
      .map(r => ({ location_id: loc.id, indicator_id: byCode[r.code].id, value: r.value, measured_at: r.measured_at, source: 'api' }));
    const inserted = await api.importMeasurements(rows);
    const c = await checks.checkLocation(loc, state.indicators, 3, { locations: state.locations });
    toast('location.imported', { n: inserted.length, alerts: c.threshold + c.anomaly + c.mismatch });
    await showLocation(loc.id);
  } catch (err) {
    showError(err);
  } finally {
    btn.disabled = false;
    btn.textContent = t('location.import');
  }
});

$('editLocationBtn').addEventListener('click', async () => {
  const { loc } = state.current;
  const values = await openEditDialog({
    title: t('location.editTitle'),
    fields: [
      { name: 'name', label: t('add.locName'), value: loc.name },
      { name: 'description', label: t('add.locDescription'), value: loc.description ?? '', textarea: true },
    ],
    validate: v => validateLocation({ ...v, latitude: loc.latitude, longitude: loc.longitude }),
    save: v => api.updateLocation(loc.id, { name: v.name.trim(), description: v.description.trim() || null }),
  });
  if (!values) return;
  setLocations(await api.getLocations());
  toast('messages.updated');
  await showLocation(loc.id);
});

$('deleteLocationBtn').addEventListener('click', async () => {
  const { loc } = state.current;
  if (!confirm(t('confirm.deleteLocation', { name: loc.name }))) return;
  try {
    const deleted = await api.deleteLocation(loc.id);
    if (!deleted.length) throw { code: 'PGRST116' };          // RLS не позволи — 0 изтрити реда
    setLocations(await api.getLocations());
    toast('messages.deleted');
    location.hash = '#map';
  } catch (err) { showError(err); }
});

/** Прозорец за редакция на измерване. Връща true при запис. */
function editMeasurement(row) {
  const ind = state.indicatorById[row.indicator_id];
  return openEditDialog({
    title: `${t('location.editMeasurement')} · ${indicatorName(ind)} · ${formatDateTime(row.measured_at)}`,
    fields: [
      { name: 'value', label: `${t('add.value')} (${ind.unit})`, value: String(row.value) },
      { name: 'note', label: t('add.note'), value: row.note ?? '', textarea: true },
    ],
    validate: v => validateMeasurement({ ...v, measuredAt: row.measured_at }, ind),
    save: v => api.updateMeasurement(row.id, { value: parseNumber(v.value), note: v.note.trim() || null }),
  });
}

/**
 * Общ прозорец за редакция (<dialog>).
 * validate(values) → грешки; save(values) → Promise. Връща стойностите при успех или null при отказ.
 */
function openEditDialog({ title, fields, validate, save }) {
  const dialog = $('editDialog'), form = $('editForm');
  $('editTitle').textContent = title;
  $('editFields').innerHTML = fields.map(f => `<label><span>${escapeHtml(f.label)}</span>
      ${f.textarea ? `<textarea name="${f.name}" rows="2">${escapeHtml(f.value)}</textarea>` : `<input name="${f.name}" value="${escapeHtml(f.value)}" inputmode="${f.name === 'value' ? 'decimal' : 'text'}">`}
      <small class="field-error" data-error-for="${f.name}"></small></label>`).join('');
  clearErrors(form);
  dialog.showModal();

  return new Promise(resolve => {
    const close = result => { form.onsubmit = null; $('editCancel').onclick = null; dialog.close(); resolve(result); };
    $('editCancel').onclick = () => close(null);
    dialog.oncancel = () => close(null);
    form.onsubmit = async e => {
      e.preventDefault();
      const values = Object.fromEntries(fields.map(f => [f.name, form.elements[f.name].value]));
      if (showErrors(form, validate(values))) return;
      try { await save(values); close(values); } catch (err) { console.error(err); showFormError(form, dbErrorKey(err)); }
    };
  });
}

/* ================= Сигнали ================= */

async function showAlerts() {
  $('runCheckBtn').hidden = !state.user;
  document.querySelectorAll('#severitySeg button').forEach(b => b.classList.toggle('active', b.dataset.sev === state.alertsFilter.severity));
  document.querySelectorAll('#typeSeg button').forEach(b => b.classList.toggle('active', b.dataset.type === state.alertsFilter.type));
  $('onlyOpen').checked = state.alertsFilter.onlyOpen;
  showLoading('alertsList');
  state.alerts = await api.getAlerts({ severity: state.alertsFilter.severity || null, type: state.alertsFilter.type || null, onlyOpen: state.alertsFilter.onlyOpen });
  drawAlerts();
}

function drawAlerts() {
  const ctx = { locationsById: state.locationsById, indicatorById: state.indicatorById };
  const query = $('alertSearch').value;
  let shown = filterAndSortAlerts(state.alerts, query, $('alertSort').value, ctx);
  const near = nearReady($('alertsNearOnly'), $('alertsNearInfo'), state.alertsNear);
  state.alertsNear = near;
  if (near) {   // само сигналите от места в моя радиус, подредбата се запазва
    const inRadius = new Set(withinRadius(shown, a => state.locationsById[a.measurement?.location_id], home(), radius()).map(x => x.item));
    shown = shown.filter(a => inRadius.has(a));
  }
  renderAlerts($('alertsList'), shown, { ...ctx, canAcknowledge: isLeader(), searching: !!query.trim() || near });
  $('alertCount').textContent = state.alerts.length ? t('alerts.count', { shown: shown.length, total: state.alerts.length }) : '';
}

// Търсенето и подреждането работят върху вече заредените сигнали — без нова заявка към базата
$('alertSearch').addEventListener('input', drawAlerts);
$('alertsNearOnly').addEventListener('change', e => { state.alertsNear = e.target.checked; drawAlerts(); });
$('alertSort').addEventListener('change', drawAlerts);

document.querySelectorAll('#severitySeg button').forEach(b => b.addEventListener('click', () => {
  state.alertsFilter.severity = b.dataset.sev;
  showAlerts().catch(showError);
}));
document.querySelectorAll('#typeSeg button').forEach(b => b.addEventListener('click', () => {
  state.alertsFilter.type = b.dataset.type;
  showAlerts().catch(showError);
}));
$('onlyOpen').addEventListener('change', e => { state.alertsFilter.onlyOpen = e.target.checked; showAlerts().catch(showError); });

$('alertsList').addEventListener('click', async e => {
  const btn = e.target.closest('[data-ack]');
  if (!btn) return;
  try { await api.acknowledgeAlert(Number(btn.dataset.ack)); toast('alerts.reviewedOk'); await showAlerts(); }
  catch (err) { showError(err); }
});

$('runCheckBtn').addEventListener('click', async () => {
  const btn = $('runCheckBtn');
  btn.disabled = true;
  try {
    const counts = await checks.checkAll(state.locations, state.indicators, 7);
    toast('alerts.checked', counts);
    await showAlerts();
  } catch (err) { showError(err); }
  finally { btn.disabled = false; }
});

/* ================= Сравнение ================= */

async function showCompare() {
  const form = $('compareForm');
  const firstFill = !form.locA.options.length;
  fillCompareForm(form, state.locations, state.indicators);
  if (firstFill) {     // интересен начален пример: PM2.5 и NO₂ в първото място (общ източник — трафикът)
    const byCode = Object.fromEntries(state.indicators.map(i => [i.code, i.id]));
    const first = state.locations.find(l => l.type === 'outdoor') ?? state.locations[0];
    if (first) { form.locA.value = form.locB.value = first.id; }
    if (byCode.pm2_5) form.indA.value = byCode.pm2_5;
    if (byCode.no2) form.indB.value = byCode.no2;
  }
  if (!state.compareDone) await runCompare();
  else if (state.compareData) renderComparison('compareChart', $('compareResult'), state.compareData.a, state.compareData.b);
}

async function runCompare() {
  const form = $('compareForm');
  const from = new Date(Date.now() - Number(form.days.value) * DAY_MS).toISOString();
  const pick = async s => {
    const location = state.locationsById[form['loc' + s].value], indicator = state.indicatorById[form['ind' + s].value];
    // Сравняваме моделните данни, ако ги има (почасови); иначе всичко
    const all = await api.getSeries(location.id, indicator.id, from);
    const model = all.filter(m => m.source === 'api');
    return { location, indicator, series: model.length ? model : all };
  };
  const [a, b] = await Promise.all([pick('A'), pick('B')]);
  state.compareDone = true;
  state.compareData = { a, b };
  renderComparison('compareChart', $('compareResult'), a, b);
}
$('compareForm').addEventListener('submit', e => { e.preventDefault(); runCompare().catch(showError); });

/* ================= Проветряване ================= */

async function showVentilation() {
  const form = $('ventForm');
  if (!state.ventSensorDone) {     // начална стойност — последното CO₂ от сензора в класната стая
    state.ventSensorDone = true;
    const co2 = state.indicators.find(i => i.code === 'co2');
    const room = state.locations.find(l => l.type === 'indoor');
    if (co2 && room) {
      const latest = await api.getLatestForLocation(room.id);
      const m = latest.find(x => x.indicator_id === co2.id);
      if (m) { form.co2.value = Math.round(m.value); state.ventSensorTime = m.measured_at; }
    }
  }
  $('ventSensor').textContent = state.ventSensorTime ? t('ventilation.fromSensor', { time: formatDateTime(state.ventSensorTime) }) : '';
  renderVentilation(form, $('ventResult'), 'ventChart');
}
$('ventForm').addEventListener('input', () => renderVentilation($('ventForm'), $('ventResult'), 'ventChart'));
$('ventForm').addEventListener('submit', e => e.preventDefault());

/* ================= Административен панел ================= */

async function showAdmin() {
  $('adminDenied').hidden = isLeader();
  $('adminBody').hidden = !isLeader();
  if (!isLeader()) return;
  showLoading('adminUsers', 'adminQueue');
  const [counts, users, queue] = await Promise.all([api.adminCounts(), api.adminListUsers(), api.getUnverified()]);
  state.admin = { counts, users, queue };
  drawAdmin();
}

function drawAdmin() {
  if (!state.admin) return;
  renderAdminCounts($('adminCounts'), state.admin.counts);
  renderUsers($('adminUsers'), state.admin.users, state.user?.id);
  renderQueue($('adminQueue'), state.admin.queue, { indicatorById: state.indicatorById, locationsById: state.locationsById });
  renderThresholds($('adminThresholds'), state.indicators);
}

$('adminUsers').addEventListener('change', async e => {
  const sel = e.target.closest('[data-role-for]');
  if (!sel) return;
  try { await api.setUserRole(sel.dataset.roleFor, sel.value); toast('admin.roleChanged'); }
  catch (err) { showError(err); }
  await showAdmin().catch(showError);
});

$('adminQueue').addEventListener('click', async e => {
  const btn = e.target.closest('button');
  if (!btn) return;
  try {
    if (btn.dataset.qverify) { await api.verifyMeasurement(Number(btn.dataset.qverify)); toast('location.verifiedOk'); }
    if (btn.dataset.qdelete) {
      if (!confirm(t('confirm.deleteMeasurement'))) return;
      await api.deleteMeasurement(Number(btn.dataset.qdelete)); toast('messages.deleted');
    }
    await showAdmin();
  } catch (err) { showError(err); }
});

$('adminThresholds').addEventListener('click', async e => {
  const btn = e.target.closest('[data-save-ind]');
  if (!btn) return;
  const row = btn.closest('tr');
  const warning = parseNumber(row.querySelector('[name=warning]').value);
  const dangerRaw = row.querySelector('[name=danger]').value.trim();
  const danger = dangerRaw === '' ? null : parseNumber(dangerRaw);
  if (!Number.isFinite(warning) || warning <= 0 || (danger != null && !(danger > warning))) { toast('errors.thresholds'); return; }
  try {
    const updated = await api.updateIndicator(Number(btn.dataset.saveInd), { warning_level: warning, danger_level: danger });
    state.indicators = state.indicators.map(i => (i.id === updated.id ? updated : i));
    state.indicatorById[updated.id] = updated;
    toast('admin.saved');
  } catch (err) { showError(err); }
});

/* ================= Жалби по адрес ================= */

async function showComplaints() {
  $('complaintNeedLogin').hidden = !!state.user;
  $('complaintForm').hidden = !state.user;
  if (state.user) {
    const map = miniMap('complaintMap', (lat, lon) => pickComplaintPoint(lat, lon));
    if (state.complaintPick) map.setPoint(state.complaintPick.latitude, state.complaintPick.longitude);
    if (!showComplaints.ready) {
      showComplaints.ready = true;
      attachAddressSearch({ input: $('complaintAddress'), button: $('complaintAddressBtn'), results: $('complaintAddressResults'), onPick: r => {
        state.complaintPick = r;
        miniMap('complaintMap').setPoint(r.latitude, r.longitude);
      } });
    }
  }
  document.querySelectorAll('#complaintStatusSeg button').forEach(b => b.classList.toggle('active', b.dataset.status === state.complaintFilter.status));
  showLoading('complaintsList');
  const [list, mine, authors] = await Promise.all([
    api.getComplaints(),
    state.user ? api.myComplaintIds().catch(() => new Set()) : new Set(),
    isLeader() ? api.adminListComplaints().catch(() => []) : [],
  ]);
  state.complaints = list;
  state.myComplaints = mine;
  state.complaintAuthors = Object.fromEntries(authors.map(a => [a.id, a.author]));
  drawComplaints();
}

/** Клик върху картата → точка + адрес от обратното търсене (ако не стане — координатите като текст). */
async function pickComplaintPoint(lat, lon) {
  const fallback = `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
  state.complaintPick = { label: fallback, latitude: lat, longitude: lon };
  $('complaintAddress').value = fallback;
  try {
    const label = await reverseGeocode(lat, lon, getLanguage());
    if (label && state.complaintPick?.latitude === lat) { state.complaintPick.label = label; $('complaintAddress').value = label; }
  } catch { /* остават координатите */ }
}

function drawComplaints() {
  const near = nearReady($('complaintsNearOnly'), $('complaintsNearInfo'), state.complaintFilter.near);
  state.complaintFilter.near = near;
  const byStatus = state.complaints.filter(c => !state.complaintFilter.status || c.status === state.complaintFilter.status);
  const rows = near ? withinRadius(byStatus, c => c, home(), radius())
    : byStatus.map(c => ({ item: c, distanceKm: undefined }));
  renderComplaints($('complaintsList'), rows, { mine: state.myComplaints, isAdmin: isLeader(), authors: state.complaintAuthors });
  $('complaintCount').textContent = t('complaints.count', { shown: rows.length, total: state.complaints.length });
}

document.querySelectorAll('#complaintStatusSeg button').forEach(b => b.addEventListener('click', () => {
  state.complaintFilter.status = b.dataset.status;
  document.querySelectorAll('#complaintStatusSeg button').forEach(x => x.classList.toggle('active', x === b));
  drawComplaints();
}));
$('complaintsNearOnly').addEventListener('change', e => { state.complaintFilter.near = e.target.checked; drawComplaints(); });

$('complaintForm').addEventListener('submit', async e => {
  e.preventDefault();
  const form = e.target;
  const pick = state.complaintPick;
  const input = {
    category: form.category.value, description: form.description.value.trim(),
    address: (form.address.value || '').trim(), latitude: pick?.latitude, longitude: pick?.longitude,
  };
  if (showErrors(form, validateComplaint(input))) return;
  const btn = form.querySelector('[type=submit]');
  btn.disabled = true;
  try {
    await api.addComplaint(input);
    toast('complaints.saved');
    form.reset();
    state.complaintPick = null;
    miniMap('complaintMap').clear();
    await showComplaints();
  } catch (err) { showError(err); } finally { btn.disabled = false; }
});

$('complaintsList').addEventListener('click', async e => {
  const del = e.target.closest('[data-delete-complaint]');
  const save = e.target.closest('[data-save-complaint]');
  try {
    if (del) {
      if (!confirm(t('complaints.confirmDelete'))) return;
      await api.deleteComplaint(Number(del.dataset.deleteComplaint));
      toast('complaints.deleted');
      await showComplaints();
    }
    if (save) {
      const id = save.dataset.saveComplaint;
      await api.updateComplaint(Number(id), {
        status: document.querySelector(`[data-status-for="${id}"]`).value,
        admin_note: document.querySelector(`[data-note-for="${id}"]`).value.trim(),
      });
      toast('complaints.updated');
      await showComplaints();
    }
  } catch (err) { showError(err); }
});

/* ================= Моето място (адрес + радиус, вижда се само от мен) ================= */

function showMe() {
  $('meNeedLogin').hidden = !!state.user;
  $('meForm').hidden = !state.user;
  if (!state.user) return;
  const form = $('meForm');
  const map = miniMap('meMap', (lat, lon) => pickMePoint(lat, lon));
  if (!showMe.ready) {
    showMe.ready = true;
    attachAddressSearch({ input: $('meAddress'), button: $('meAddressBtn'), results: $('meAddressResults'), onPick: r => {
      state.mePick = r;
      miniMap('meMap').setPoint(r.latitude, r.longitude);
      miniMap('meMap').setCircle(Number(form.radius.value));
    } });
  }
  if (state.settings && !state.mePick) {
    state.mePick = { label: state.settings.home_address, latitude: state.settings.home_lat, longitude: state.settings.home_lon };
    $('meAddress').value = state.settings.home_address ?? '';
    form.radius.value = state.settings.radius_km;
  }
  if (state.mePick) { map.setPoint(state.mePick.latitude, state.mePick.longitude); map.setCircle(Number(form.radius.value)); }
}

async function pickMePoint(lat, lon, label) {
  state.mePick = { label: label ?? `${lat.toFixed(5)}, ${lon.toFixed(5)}`, latitude: lat, longitude: lon };
  $('meAddress').value = state.mePick.label;
  miniMap('meMap').setCircle(Number($('meForm').radius.value));
  if (label) return;
  try {
    const found = await reverseGeocode(lat, lon, getLanguage());
    if (found && state.mePick?.latitude === lat) { state.mePick.label = found; $('meAddress').value = found; }
  } catch { /* остават координатите */ }
}

$('meGeoBtn').addEventListener('click', () => {
  if (!navigator.geolocation) { toast('me.geoError'); return; }
  navigator.geolocation.getCurrentPosition(
    pos => { miniMap('meMap').setPoint(pos.coords.latitude, pos.coords.longitude); pickMePoint(pos.coords.latitude, pos.coords.longitude); },
    () => toast('me.geoError'), { timeout: 10000 });
});
$('meForm').radius.addEventListener('input', e => { if (state.mePick) miniMap('meMap').setCircle(Math.min(100, Math.max(1, Number(e.target.value) || 10))); });

$('meForm').addEventListener('submit', async e => {
  e.preventDefault();
  if (!state.mePick) { toast('me.pickFirst'); return; }
  const radiusKm = Math.min(100, Math.max(1, Math.round(Number(e.target.radius.value) || 10)));
  try {
    state.settings = await api.saveMySettings({
      home_address: ($('meAddress').value || state.mePick.label).slice(0, 300),
      home_lat: state.mePick.latitude, home_lon: state.mePick.longitude, radius_km: radiusKm,
    });
    e.target.radius.value = radiusKm;
    toast('me.saved');
  } catch (err) { showError(err); }
});
$('meClearBtn').addEventListener('click', async () => {
  try {
    await api.clearMySettings();
    state.settings = null; state.mePick = null;
    $('meAddress').value = '';
    miniMap('meMap').clear();
    toast('me.cleared');
  } catch (err) { showError(err); }
});

/* ================= Добави измерване / място ================= */

function showAdd() {
  $('addNeedLogin').hidden = !!state.user;
  $('addForms').hidden = !state.user;
  if (!state.user) return;

  const form = $('measurementForm');
  const keep = { location: form.location.value, indicator: form.indicator.value };
  $('addLocation').innerHTML = state.locations.map(l => `<option value="${l.id}">${escapeHtml(l.name)}</option>`).join('');
  $('addIndicator').innerHTML = state.indicators.map(i => `<option value="${i.id}">${escapeHtml(indicatorName(i))} (${escapeHtml(i.unit)})</option>`).join('');
  if (keep.location) form.location.value = keep.location;
  if (keep.indicator) form.indicator.value = keep.indicator;
  if (state.param && state.locationsById[state.param]) form.location.value = state.param;   // #add-5 → място 5
  if (!form.measuredAt.value) form.measuredAt.value = nowForInput();
  updateRangeHint();
  setAddTab(state.addTab);
}

function updateRangeHint() {
  const ind = state.indicatorById[$('addIndicator').value];
  $('addRange').textContent = ind ? `(${ind.min_valid} – ${ind.max_valid} ${ind.unit})` : '';
}
$('addIndicator').addEventListener('change', updateRangeHint);

function setAddTab(tab) {
  state.addTab = tab;
  document.querySelectorAll('[data-add-tab]').forEach(b => b.classList.toggle('active', b.dataset.addTab === tab));
  $('measurementForm').hidden = tab !== 'measurement';
  $('locationForm').hidden = tab !== 'location';
  if (tab === 'location') {
    const form = $('locationForm');
    initPickerMap('pickerMap', (lat, lon) => {
      form.latitude.value = lat.toFixed(5);
      form.longitude.value = lon.toFixed(5);
    });
    if (!setAddTab.addrReady) {     // ново място и по адрес, не само по координати
      setAddTab.addrReady = true;
      attachAddressSearch({ input: $('locAddress'), button: $('locAddressBtn'), results: $('locAddressResults'), onPick: r => {
        form.latitude.value = r.latitude.toFixed(5);
        form.longitude.value = r.longitude.toFixed(5);
        setPickerPoint(r.latitude, r.longitude, 15);
      } });
    }
  }
}
document.querySelectorAll('[data-add-tab]').forEach(b => b.addEventListener('click', () => setAddTab(b.dataset.addTab)));

// Ръчно въведени координати → маркерът на картата се мести
['latitude', 'longitude'].forEach(f => $('locationForm').elements[f].addEventListener('change', () => {
  const form = $('locationForm');
  setPickerPoint(parseNumber(form.latitude.value), parseNumber(form.longitude.value));
}));

$('measurementForm').addEventListener('submit', async e => {
  e.preventDefault();
  const form = e.target;
  const ind = state.indicatorById[form.indicator.value];
  const input = { value: form.value.value, measuredAt: form.measuredAt.value, note: form.note.value };
  if (showErrors(form, validateMeasurement(input, ind))) return;

  const btn = form.querySelector('[type=submit]');
  btn.disabled = true;
  try {
    const saved = await api.addMeasurement({
      locationId: Number(form.location.value),
      indicatorId: ind.id,
      value: parseNumber(input.value),
      measuredAt: new Date(input.measuredAt).toISOString(),   // местно време → UTC
      note: input.note.trim(),
    });
    const alert = await checks.checkNewMeasurement(saved, ind);   // алгоритъмът проверява праговете
    toast(alert ? 'add.savedWithAlert' : 'messages.saved', { severity: alert ? t('severity.' + alert.severity) : '' });
    form.value.value = '';
    form.note.value = '';
    location.hash = `#location-${saved.location_id}`;
  } catch (err) {
    console.error(err);
    showFormError(form, dbErrorKey(err));
  } finally {
    btn.disabled = false;
  }
});

$('locationForm').addEventListener('submit', async e => {
  e.preventDefault();
  const form = e.target;
  const input = {
    name: form.name.value, description: form.description.value,
    latitude: form.latitude.value, longitude: form.longitude.value,
  };
  if (showErrors(form, validateLocation(input))) return;

  const btn = form.querySelector('[type=submit]');
  btn.disabled = true;
  try {
    const loc = await api.addLocation({
      name: input.name.trim(), description: input.description.trim(),
      latitude: parseNumber(input.latitude), longitude: parseNumber(input.longitude), type: form.type.value,
    });
    setLocations(await api.getLocations());
    form.reset();
    toast('add.locationSaved');
    location.hash = `#location-${loc.id}`;
  } catch (err) {
    console.error(err);
    showFormError(form, dbErrorKey(err));
  } finally {
    btn.disabled = false;
  }
});

/* ================= Вход / изход ================= */

function renderAuthArea() {
  const el = $('authArea');
  $('adminLink').hidden = !isLeader();
  if (!state.user) {
    el.innerHTML = `<a href="#login" class="login">${t('nav.login')}</a>`;
    return;
  }
  const name = state.profile?.display_name ?? state.user.email;
  const role = isLeader() ? `<span class="role">${t('auth.leader')}</span>` : '';
  el.innerHTML = `<a class="user" href="#me" title="${t('me.link')}">${escapeHtml(name)}</a>${role}<button id="logoutBtn" class="link-btn">${t('nav.logout')}</button>`;
  $('logoutBtn').onclick = async () => {
    try { await api.signOut(); toast('auth.loggedOut'); } catch (err) { showError(err); }
  };
}

async function handleAuthChange(user) {
  const changed = (user?.id ?? null) !== (state.user?.id ?? null);
  state.user = user;
  if (changed) state.profile = null;
  if (user && !state.profile) {
    try { state.profile = await api.getProfile(user.id); } catch (err) { console.warn('Няма профил', err); }
  }
  if (changed) {     // моят адрес — само за мен; при изход се забравя
    state.settings = null; state.mePick = null;
    if (user) { try { state.settings = await api.getMySettings(); } catch (err) { console.warn('Няма настройки', err); } }
  }
  renderAuthArea();
  if (changed) renderPage();          // правата се промениха — пренарисуваме бутоните
}

/* ================= Език ================= */

document.querySelectorAll('.lang button').forEach(btn =>
  btn.addEventListener('click', () => setLanguage(btn.dataset.lang)));

// При смяна на езика пренаписваме само текстовете — страницата, избраните филтри и въведените данни остават.
document.addEventListener('languagechange', () => {
  renderAuthArea();
  if (!api || !state.indicators.length) return;
  fillMapSelect();
  if (state.page === 'map') drawMap();
  if (state.page === 'location' && state.current) { drawLocation(); drawChart().catch(showError); }
  if (state.page === 'alerts') drawAlerts();
  if (state.page === 'add') showAdd();
  if (state.page === 'compare') { fillCompareForm($('compareForm'), state.locations, state.indicators); if (state.compareData) renderComparison('compareChart', $('compareResult'), state.compareData.a, state.compareData.b); }
  if (state.page === 'ventilation') showVentilation().catch(showError);
  if (state.page === 'admin') drawAdmin();
  if (state.page === 'location' && state.current) renderReliability();
  if (state.page === 'complaints') drawComplaints();
});

$('menuBtn').addEventListener('click', () => $('mainNav').classList.toggle('open'));
window.addEventListener('hashchange', showPage);

/* ================= Старт ================= */

async function start() {
  initI18n();
  renderAuthArea();
  try {
    api = await import('./api/supabase.js');
    checks = await import('./api/checks.js');
  } catch (err) {
    console.error(err);
    $('configBanner').hidden = false;   // липсва config.js или няма интернет
    showPage();
    return;
  }
  try {
    const [indicators, locations] = await Promise.all([api.getIndicators(), api.getLocations()]);
    state.indicators = indicators;
    state.indicatorById = Object.fromEntries(indicators.map(i => [i.id, i]));
    setLocations(locations);
    fillMapSelect();
  } catch (err) { showError(err); }

  initAuthForm(api, () => { location.hash = '#map'; }, toast);
  api.onAuthChange(handleAuthChange);
  showPage();
}

start();
