// ===== Връзка със Supabase (отговорник: Алекс; код, генериран с ИИ — виж AUTHORSHIP_AI_USAGE) =====
// Всички заявки към базата минават оттук — останалият код не знае за Supabase.
// Правата (кой какво може) се проверяват от RLS в базата, не тук.
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../config.js';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

/** Изпълнява заявка и хвърля грешката, ако има такава — за да я хванем с try/catch. */
async function run(query) {
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

/** id на вписания потребител (нужен за created_by). */
async function currentUserId() {
  const { data } = await supabase.auth.getSession();
  const id = data.session?.user?.id;
  if (!id) throw new Error('not_logged_in');
  return id;
}

/* ================= Вход и регистрация ================= */

export function signUp(email, password, displayName) {
  // display_name отива в raw_user_meta_data → тригерът handle_new_user създава профила
  return run(supabase.auth.signUp({ email, password, options: { data: { display_name: displayName } } }));
}

export function signIn(email, password) {
  return run(supabase.auth.signInWithPassword({ email, password }));
}

export function signOut() {
  return run(supabase.auth.signOut());
}

/** Извиква callback(user) при вход, изход и при зареждане на страницата. */
export function onAuthChange(callback) {
  supabase.auth.onAuthStateChange((_event, session) => callback(session?.user ?? null));
}

export function getProfile(userId) {
  return run(supabase.from('profiles').select('display_name, role').eq('id', userId).single());
}

/* ================= Показатели ================= */

export function getIndicators() {
  return run(supabase.from('indicators').select('*').order('id'));
}

/* ================= Места — CRUD ================= */

export function getLocations() {
  return run(supabase.from('locations').select('id, name, description, latitude, longitude, type, created_by').order('name'));
}

export function getLocation(id) {
  return run(supabase.from('locations').select('*').eq('id', id).single());
}

export async function addLocation({ name, description, latitude, longitude, type }) {
  const created_by = await currentUserId();
  return run(supabase.from('locations')
    .insert({ name, description: description || null, latitude, longitude, type, created_by })
    .select().single());
}

export function updateLocation(id, changes) {
  // RLS: само създателят или ръководител. Ако няма права, Supabase връща 0 реда → .single() дава грешка.
  return run(supabase.from('locations').update(changes).eq('id', id).select().single());
}

export function deleteLocation(id) {
  // Измерванията на мястото се изтриват автоматично (ON DELETE CASCADE)
  return run(supabase.from('locations').delete().eq('id', id).select());
}

/* ================= Измервания — CRUD ================= */

/** Последната стойност на един показател за всички места (изглед latest_measurements). */
export function getLatestByIndicator(code) {
  return run(supabase.from('latest_measurements').select('location_id, value, measured_at, source, verified').eq('code', code));
}

/** Последните стойности на всички показатели за едно място. */
export function getLatestForLocation(locationId) {
  return run(supabase.from('latest_measurements').select('indicator_id, code, value, measured_at, source, verified').eq('location_id', locationId));
}

/** Поредица за графиката: едно място, един показател, от дадена дата нататък. */
export function getSeries(locationId, indicatorId, fromIso) {
  return run(supabase.from('measurements')
    .select('id, value, measured_at, source, verified')
    .eq('location_id', locationId).eq('indicator_id', indicatorId)
    .gte('measured_at', fromIso)
    .order('measured_at')
    .limit(1000));   // Supabase връща най-много 1000 реда на заявка
}

/** Предишното измерване от СЪЩИЯ източник преди даден момент (за проверка на прага при нов запис). */
export async function getPrevious(locationId, indicatorId, source, beforeIso) {
  const rows = await run(supabase.from('measurements')
    .select('id, value, measured_at')
    .eq('location_id', locationId).eq('indicator_id', indicatorId).eq('source', source)
    .lt('measured_at', beforeIso)
    .order('measured_at', { ascending: false })
    .limit(1));
  return rows[0] ?? null;
}

/** Всички измервания на едно място от дадена дата (за проверката за сигнали). */
export function getLocationMeasurements(locationId, indicatorIds, fromIso) {
  return run(supabase.from('measurements')
    .select('id, indicator_id, source, value, measured_at')
    .eq('location_id', locationId).in('indicator_id', indicatorIds)
    .gte('measured_at', fromIso)
    .order('measured_at')
    .limit(1000));
}

/**
 * История на един показател за няколко места (за картата във времето).
 * По една заявка на място, защото Supabase връща най-много 1000 реда на заявка.
 * @returns { [location_id]: [{ value, measured_at }] }
 */
export async function getIndicatorHistory(indicatorId, locationIds, fromIso) {
  const lists = await Promise.all(locationIds.map(id => run(supabase.from('measurements')
    .select('value, measured_at')
    .eq('location_id', id).eq('indicator_id', indicatorId).eq('source', 'api')
    .gte('measured_at', fromIso)
    .order('measured_at')
    .limit(1000))));
  return Object.fromEntries(locationIds.map((id, i) => [id, lists[i]]));
}

/** Последните ръчни измервания за едно място (за списъка с редакция). */
export function getRecentManual(locationId, limit = 20) {
  return run(supabase.from('measurements')
    .select('id, indicator_id, value, measured_at, note, verified, created_by, source')
    .eq('location_id', locationId).neq('source', 'api')
    .order('measured_at', { ascending: false })
    .limit(limit));
}

export async function addMeasurement({ locationId, indicatorId, value, measuredAt, note }) {
  const created_by = await currentUserId();
  return run(supabase.from('measurements')
    .insert({ location_id: locationId, indicator_id: indicatorId, value, measured_at: measuredAt, note: note || null, source: 'manual', created_by })
    .select().single());
}

export function updateMeasurement(id, changes) {
  return run(supabase.from('measurements').update(changes).eq('id', id).select().single());
}

export function verifyMeasurement(id) {
  // Тригерът validate_measurement позволява verified = true само на ръководител
  return updateMeasurement(id, { verified: true });
}

export function deleteMeasurement(id) {
  return run(supabase.from('measurements').delete().eq('id', id).select());
}

/**
 * Записва много измервания наведнъж (импорт от Open-Meteo).
 * ignoreDuplicates: ако вече има запис за същото място, показател, час и източник — пропуска го.
 */
export async function importMeasurements(rows) {
  const created_by = await currentUserId();
  return run(supabase.from('measurements')
    .upsert(rows.map(r => ({ ...r, created_by })), { onConflict: 'location_id,indicator_id,measured_at,source', ignoreDuplicates: true })
    .select('id'));
}

/* ================= Сигнали ================= */

export function getAlerts({ severity = null, type = null, onlyOpen = false } = {}) {
  let q = supabase.from('alerts')
    .select('id, type, severity, score, details, acknowledged_at, created_at, measurement:measurements(id, value, measured_at, location_id, indicator_id)')
    .order('created_at', { ascending: false })
    .limit(200);
  if (severity) q = q.eq('severity', severity);
  if (type) q = q.eq('type', type);
  if (onlyOpen) q = q.is('acknowledged_at', null);
  return run(q);
}

/** Записва сигнали; ако за измерването вече има сигнал от същия тип — пропуска го. */
export function saveAlerts(rows) {
  if (!rows.length) return [];
  return run(supabase.from('alerts')
    .upsert(rows, { onConflict: 'measurement_id,type', ignoreDuplicates: true })
    .select('id'));
}

export async function acknowledgeAlert(id) {
  const userId = await currentUserId();
  return run(supabase.from('alerts')
    .update({ acknowledged_by: userId, acknowledged_at: new Date().toISOString() })
    .eq('id', id).select().single());
}

/* ================= Административен панел (само за администратор) ================= */
// Правата се проверяват в базата: функциите admin_list_users и set_user_role (database/admin.sql)
// отказват на всеки, който не е администратор; RLS пази indicators и measurements.

/** Потребители с имейл и брой измервания. */
export function adminListUsers() {
  return run(supabase.rpc('admin_list_users'));
}

/** Смяна на роля: 'member' или 'leader' (администратор). */
export function setUserRole(userId, role) {
  return run(supabase.rpc('set_user_role', { target: userId, new_role: role }));
}

/** Промяна на праговете на показател. */
export function updateIndicator(id, { warning_level, danger_level }) {
  return run(supabase.from('indicators').update({ warning_level, danger_level }).eq('id', id).select().single());
}

/** Непотвърдени ръчни измервания от всички места (опашка за преглед). */
export function getUnverified(limit = 20) {
  return run(supabase.from('measurements')
    .select('id, location_id, indicator_id, value, measured_at, note, source, created_by')
    .eq('verified', false).neq('source', 'api')
    .order('measured_at', { ascending: false })
    .limit(limit));
}

/** Броят редове в таблица (без да ги зарежда). */
async function countRows(table, filter = q => q) {
  const { count, error } = await filter(supabase.from(table).select('*', { count: 'exact', head: true }));
  if (error) throw error;
  return count;
}

/** Обобщение за таблото на администратора. */
export async function adminCounts() {
  const [users, locations, measurements, openAlerts, unverified, complaintsNew] = await Promise.all([
    countRows('profiles'),
    countRows('locations'),
    countRows('measurements'),
    countRows('alerts', q => q.is('acknowledged_at', null)),
    countRows('measurements', q => q.eq('verified', false).neq('source', 'api')),
    countRows('complaints', q => q.eq('status', 'new')).catch(() => 0),
  ]);
  return { users, locations, measurements, openAlerts, unverified, complaintsNew };
}

/* ================= Жалби по адрес и лично местоположение (след обратна връзка) ================= */
const COMPLAINT_COLS = 'id, category, description, address, latitude, longitude, status, admin_note, created_at, updated_at';

/** Всички жалби (публични колони — авторът не се показва). */
export function getComplaints() {
  return run(supabase.from('complaints').select(COMPLAINT_COLS).order('created_at', { ascending: false }).limit(500));
}

/** Нова жалба от името на текущия потребител (статусът винаги е „нова“ — проверява се в базата). */
export function addComplaint({ category, description, address, latitude, longitude }) {
  return run(supabase.from('complaints').insert({ category, description, address, latitude, longitude }).select(COMPLAINT_COLS).single());
}

export function deleteComplaint(id) {
  return run(supabase.from('complaints').delete().eq('id', id));
}

/** Само администратор: статус и бележка. */
export function updateComplaint(id, { status, admin_note }) {
  return run(supabase.from('complaints').update({ status, admin_note: admin_note || null }).eq('id', id).select(COMPLAINT_COLS).single());
}

/** Id-тата на моите жалби (за бутона „Изтрий“). */
export async function myComplaintIds() {
  return new Set(await run(supabase.rpc('my_complaint_ids')));
}

/** Само администратор: автор на всяка жалба. */
export function adminListComplaints() {
  return run(supabase.rpc('admin_list_complaints'));
}

/** Моят адрес и радиус (вижда ги само собственикът). */
export function getMySettings() {
  return run(supabase.from('user_settings').select('home_address, home_lat, home_lon, radius_km').maybeSingle());
}

export async function saveMySettings({ home_address, home_lat, home_lon, radius_km }) {
  const user_id = await currentUserId();
  return run(supabase.from('user_settings').upsert({ user_id, home_address, home_lat, home_lon, radius_km, updated_at: new Date().toISOString() })
    .select('home_address, home_lat, home_lon, radius_km').single());
}

export async function clearMySettings() {
  return run(supabase.from('user_settings').delete().eq('user_id', await currentUserId()));
}
