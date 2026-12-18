// ===== Карта с Leaflet (отговорник: Миро; код, генериран с ИИ — виж AUTHORSHIP_AI_USAGE) =====
import { t } from '../i18n/i18n.js';
import { colorFor, BANDS, tempColor } from './colors.js';
import { formatNumber, formatDateTime, indicatorName, escapeHtml } from './format.js';

let map = null;
let markerLayer = null;
let complaintLayer = null;   // жалби (Етап 4)
let homeLayer = null;        // моят адрес + радиус (Етап 4)
const TILES = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

/** Създава картата веднъж. Център — България. */
export function initMap(containerId) {
  if (map) return map;
  map = L.map(containerId, { scrollWheelZoom: false }).setView([42.75, 25.3], 7);
  L.tileLayer(TILES, {
    maxZoom: 18,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(map);
  markerLayer = L.layerGroup().addTo(map);
  complaintLayer = L.layerGroup().addTo(map);
  homeLayer = L.layerGroup().addTo(map);
  return map;
}

/** Иконка на жалба: кръгче с удивителна, цветът — според статуса. */
function complaintIcon(status) {
  return L.divIcon({ className: '', html: `<div class="complaint-pin status-${status}">!</div>`, iconSize: [26, 26], iconAnchor: [13, 13] });
}

/** Жалбите като отделен слой върху голямата карта. */
export function renderComplaintMarkers(list) {
  if (!complaintLayer) return;
  complaintLayer.clearLayers();
  list.forEach(c => {
    const popup = `<strong>${t('complaints.category.' + c.category)}</strong> · ${t('complaints.status.' + c.status)}<br>
      ${escapeHtml(c.address)}<br><span class="muted">${formatDateTime(c.created_at)}</span><br>
      <a href="#complaints">${t('complaints.open')} →</a>`;
    L.marker([c.latitude, c.longitude], { icon: complaintIcon(c.status) }).bindPopup(popup).addTo(complaintLayer);
  });
}

/** Моят адрес и кръгът „близо до мен“ (или нищо). */
export function renderHome(home, radiusKm) {
  if (!homeLayer) return;
  homeLayer.clearLayers();
  if (!home) return;
  const icon = L.divIcon({ className: '', html: '<div class="home-pin">⌂</div>', iconSize: [28, 28], iconAnchor: [14, 14] });
  L.marker([home.latitude, home.longitude], { icon }).bindPopup(t('me.home')).addTo(homeLayer);
  if (radiusKm) {
    const circle = L.circle([home.latitude, home.longitude], { radius: radiusKm * 1000, color: '#3b5bdb', weight: 1.5, fillOpacity: 0.06 }).addTo(homeLayer);
    map.fitBounds(circle.getBounds(), { maxZoom: 12 });
  }
}

/* ---------- Малки карти за избор на точка (жалба, моят адрес) ---------- */
const minis = {};

/**
 * Малка карта: клик → onPick(lat, lon). Връща { setPoint(lat, lon), setCircle(km) }.
 * Създава се веднъж за даден контейнер; при повторно показване се преоразмерява.
 */
export function miniMap(containerId, onPick) {
  let m = minis[containerId];
  if (!m) {
    const lm = L.map(containerId).setView([42.75, 25.3], 7);
    L.tileLayer(TILES, { maxZoom: 18, attribution: '&copy; OpenStreetMap' }).addTo(lm);
    m = minis[containerId] = { lm, marker: null, circle: null, onPick };
    lm.on('click', e => { m.setPoint(e.latlng.lat, e.latlng.lng); m.onPick?.(e.latlng.lat, e.latlng.lng); });
    m.setPoint = (lat, lon, zoom = 15) => {
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
      if (m.marker) m.marker.setLatLng([lat, lon]); else m.marker = L.marker([lat, lon]).addTo(lm);
      if (m.circle) m.circle.setLatLng([lat, lon]);
      lm.setView([lat, lon], Math.max(lm.getZoom(), zoom));
    };
    m.setCircle = km => {
      if (m.circle) { lm.removeLayer(m.circle); m.circle = null; }
      if (m.marker && km > 0) {
        m.circle = L.circle(m.marker.getLatLng(), { radius: km * 1000, color: '#3b5bdb', weight: 1.5, fillOpacity: 0.06 }).addTo(lm);
        lm.fitBounds(m.circle.getBounds(), { maxZoom: 14 });
      }
    };
    m.clear = () => { if (m.marker) lm.removeLayer(m.marker); if (m.circle) lm.removeLayer(m.circle); m.marker = m.circle = null; };
  }
  m.onPick = onPick;
  setTimeout(() => m.lm.invalidateSize(), 0);
  return m;
}

/**
 * Рисува маркерите.
 * @param locations  места от базата (само outdoor)
 * @param latest     { [location_id]: { value, measured_at, source } }
 * @param indicator  избраният показател (ред от indicators)
 */
export function renderMarkers(locations, latest, indicator) {
  markerLayer.clearLayers();
  locations.forEach(loc => {
    const m = latest[loc.id];
    const value = m?.value ?? null;
    const isClub = m?.source === 'manual';           // квадрат = екоклуб, кръг = модел
    const icon = L.divIcon({
      className: '',
      html: `<div class="marker ${isClub ? 'marker-club' : ''}" style="background:${colorFor(indicator, value)}">${value == null ? '–' : Math.round(value)}</div>`,
      iconSize: [34, 34], iconAnchor: [17, 17],
    });
    const popup = `
      <strong>${escapeHtml(loc.name)}</strong><br>
      ${indicatorName(indicator)}: <b>${formatNumber(value)} ${escapeHtml(indicator.unit)}</b><br>
      <span class="muted">${m ? formatDateTime(m.measured_at) : t('map.noData')} · ${m ? t('source.' + m.source) : ''}</span><br>
      <a href="#location-${loc.id}">${t('map.details')} →</a>`;
    L.marker([loc.latitude, loc.longitude], { icon }).bindPopup(popup).addTo(markerLayer);
  });
}

/** Легенда под картата. */
export function renderLegend(el, indicator) {
  el.innerHTML = indicator.code === 'temperature'
    ? [-5, 5, 12, 20, 30].map(v => `<span><i style="background:${tempColor(v)}"></i>${v} °C</span>`).join('')
    : BANDS.map(b => `<span><i style="background:${b.color}"></i>${t(b.key)}</span>`).join('')
      + `<span><i class="sq"></i>${t('map.clubLegend')}</span>`;
}

/* ---------- Малка карта за избор на координати (Седмица 3) ---------- */
let picker = null, pickerMarker = null;

/**
 * Карта във формата „Ново място“: клик → onPick(lat, lon).
 * Създава се веднъж; при повторно отваряне само се преоразмерява.
 */
export function initPickerMap(containerId, onPick) {
  if (!picker) {
    picker = L.map(containerId).setView([42.75, 25.3], 7);
    L.tileLayer(TILES, { maxZoom: 18, attribution: '&copy; OpenStreetMap' }).addTo(picker);
    picker.on('click', e => {
      const { lat, lng } = e.latlng;
      setPickerPoint(lat, lng);
      onPick(lat, lng);
    });
  }
  setTimeout(() => picker.invalidateSize(), 0);
  return picker;
}

export function setPickerPoint(lat, lon, zoom) {
  if (!picker || !Number.isFinite(lat) || !Number.isFinite(lon)) return;
  if (pickerMarker) pickerMarker.setLatLng([lat, lon]);
  else pickerMarker = L.marker([lat, lon]).addTo(picker);
  if (zoom) picker.setView([lat, lon], zoom);
}
