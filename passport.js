// Blessing Passport: logins and stamps are stored in Supabase.
// The publishable key below is meant to be public; the database rules
// (row level security) decide what anyone can read or change.
{
const SUPABASE_URL = 'https://ddkznguedehhlmoipwpd.supabase.co';
const SUPABASE_KEY = 'sb_publishable_tRnOctC_myuFb4cPZs4ukw_jWvjfaUS';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0'); };
const niceDate = s => { const [y,m,d] = String(s).split('-').map(Number); return new Date(y, m-1, d).toLocaleDateString(undefined, {month:'long', day:'numeric', year:'numeric'}); };
const shortDate = s => { const [y,m,d] = String(s).split('-').map(Number); return new Date(y, m-1, d).toLocaleDateString(undefined, {month:'short', day:'numeric', year:'numeric'}); };

const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
let me = null, mine = [], all = [], kind = 'got', editing = null, newUser = true;

/* ---------- stamp picture ---------- */
let sid = 0;
function stampSVG(st){
  const gave = st.kind === 'gave';
  const ring = gave ? '#c9a227' : '#2f5a3f';
  const top = gave ? 'BLESSING PASSED ON' : 'BLESSING RECEIVED';
  const bot = shortDate(st.date).toUpperCase();
  const id = 'st' + (sid++);
  const petals = Array.from({length:10}, (_, i) => `<ellipse cx="0" cy="-15" rx="5.5" ry="11" transform="rotate(${i*36})" fill="#fff" stroke="${ring}" stroke-width="1.5"/>`).join('');
  return `<svg viewBox="0 0 120 120" role="img" aria-label="${top.toLowerCase()}, ${esc(niceDate(st.date))}">
    <defs><path id="${id}t" d="M60 60 m-44 0 a44 44 0 1 1 88 0"/><path id="${id}b" d="M60 60 m-48 0 a48 48 0 0 0 96 0"/></defs>
    <circle cx="60" cy="60" r="56" fill="none" stroke="${ring}" stroke-width="3"/>
    <circle cx="60" cy="60" r="36" fill="none" stroke="${ring}" stroke-width="1.5" stroke-dasharray="3 3"/>
    <text font-family="Inter,sans-serif" font-size="9" font-weight="700" fill="${ring}" letter-spacing="1"><textPath href="#${id}t" startOffset="50%" text-anchor="middle">${top}</textPath></text>
    <text font-family="Inter,sans-serif" font-size="9" font-weight="700" fill="${ring}" letter-spacing="1"><textPath href="#${id}b" startOffset="50%" text-anchor="middle">${esc(bot)}</textPath></text>
    <g transform="translate(60 58)">${petals}<circle r="7" fill="#e3c766" stroke="${ring}" stroke-width="1.5"/>
    <path d="M0 -4.5v9M-3.2 -1.6h6.4" stroke="${ring}" stroke-width="2" stroke-linecap="round"/></g>
  </svg>`;
}

/* ---------- map ---------- */
const map = L.map('map', {scrollWheelZoom: false}).setView([37.5, -92], 4);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {maxZoom: 18, attribution: '&copy; OpenStreetMap contributors'}).addTo(map);
const pinIcon = L.divIcon({className: 'pp-pin', html: '<img src="daisy.svg" alt="">', iconSize: [30,30], iconAnchor: [15,15], popupAnchor: [0,-12]});
const pins = L.layerGroup().addTo(map);

function drawMap(){
  pins.clearLayers();
  const places = new Map();
  for (const s of all) {
    if (s.lat == null || s.lng == null) continue;
    const k = s.lat.toFixed(2) + ',' + s.lng.toFixed(2);
    if (!places.has(k)) places.set(k, {lat: s.lat, lng: s.lng, town: s.town, list: []});
    places.get(k).list.push(s);
  }
  const pts = [];
  for (const p of places.values()) {
    const n = p.list.length;
    const lines = p.list.slice(0, 5).map(s => `<li>${s.kind === 'gave' ? 'Passed along' : 'Received'}${s.first_name ? ' by ' + esc(s.first_name) : ''}${s.note ? ': ' + esc(s.note) : ''} <i>(${esc(shortDate(s.date))})</i></li>`).join('');
    L.marker([p.lat, p.lng], {icon: pinIcon, alt: p.town + ', ' + n + ' blessings'})
      .bindPopup(`<b>${esc(p.town)}</b><br>${n} blessing${n === 1 ? '' : 's'}<ul style="padding-left:1.1em;margin:0.4em 0 0">${lines}</ul>`)
      .addTo(pins);
    pts.push([p.lat, p.lng]);
  }
  $('placeCount').textContent = places.size;
  $('mapMsg').textContent = pts.length ? 'Tap a daisy to read the blessings from that town.' : 'No blessings on the map yet. Yours could be the first!';
  if (pts.length && !drawMap.fitted) { map.fitBounds(pts, {padding: [30,30], maxZoom: 7}); drawMap.fitted = true; }
}

/* ---------- public list ---------- */
async function loadAll(){
  const [{data, error}, {count}] = await Promise.all([
    sb.from('stamps').select('id,first_name,kind,date,town,note,lat,lng').order('date', {ascending: false}).order('created_at', {ascending: false}).limit(2000),
    sb.from('stamps').select('id', {count: 'exact', head: true})
  ]);
  if (error) { $('mapMsg').textContent = 'The map could not load right now. Please try again in a little while.'; return; }
  all = data || [];
  $('totalCount').textContent = (count ?? all.length).toLocaleString();
  drawMap();
  $('recentList').innerHTML = all.length ? all.slice(0, 15).map(s => `<div class="pp-recent">
      <div class="who">${esc(s.town || 'On the trail')} — ${s.kind === 'gave' ? 'a blessing passed along' : 'a blessing received'}</div>
      ${s.note ? `<div class="desc">${esc(s.note)}</div>` : ''}
      <div class="date">${esc(niceDate(s.date))}${s.first_name ? ' · ' + esc(s.first_name) : ''}</div>
    </div>`).join('') : '<div class="empty-state">No blessings stamped yet. Be the first!</div>';
}

/* ---------- my passport ---------- */
async function loadMine(){
  if (!me) return;
  const {data} = await sb.from('stamps').select('*').eq('user_id', me.id).order('date', {ascending: false}).order('created_at', {ascending: false});
  mine = data || [];
  $('myCount').textContent = '— ' + mine.length;
  $('myStamps').innerHTML = mine.length ? mine.map(s => `<button type="button" class="pp-stamp" data-id="${esc(s.id)}" aria-label="Change this stamp">${stampSVG(s)}<p>${esc(s.town || 'On the trail')}</p></button>`).join('')
    : '<div class="empty-state pp-empty">No stamps yet. Tap "Stamp my passport" the next time you receive a blessing or pass one along.</div>';
}

function showUser(){
  $('signedOut').hidden = !!me; $('signedIn').hidden = !me;
  if (me) { $('hello').textContent = 'Hi ' + (me.user_metadata?.first_name || 'friend') + '!'; loadMine(); }
}

/* ---------- sign up / sign in ---------- */
function setTab(isNew){
  newUser = isNew;
  $('tabNew').classList.toggle('on', isNew); $('tabNew').setAttribute('aria-pressed', isNew);
  $('tabBack').classList.toggle('on', !isNew); $('tabBack').setAttribute('aria-pressed', !isNew);
  $('nameWrap').hidden = !isNew;
  $('pw').autocomplete = isNew ? 'new-password' : 'current-password';
  $('authBtn').textContent = isNew ? 'Make my passport' : 'Open my passport';
  msg('authMsg', '');
}
$('tabNew').onclick = () => setTab(true);
$('tabBack').onclick = () => setTab(false);

function msg(id, text, err){ const el = $(id); el.textContent = text; el.classList.toggle('err', !!err); }

$('authForm').addEventListener('submit', async e => {
  e.preventDefault();
  const email = $('email').value.trim(), password = $('pw').value, first = $('firstName').value.trim();
  if (newUser && !first) return msg('authMsg', 'Please add your first name.', true);
  if (!email.includes('@')) return msg('authMsg', 'Please add your email.', true);
  if (password.length < 6) return msg('authMsg', 'Your password needs at least 6 letters or numbers.', true);
  $('authBtn').disabled = true; msg('authMsg', 'One moment…');
  try {
    if (newUser) {
      const {data, error} = await sb.auth.signUp({email, password, options: {data: {first_name: first}, emailRedirectTo: location.origin + '/passport.html'}});
      if (error) throw error;
      if (!data.session) msg('authMsg', 'Almost there! Check your email and tap the link to open your passport.');
    } else {
      const {error} = await sb.auth.signInWithPassword({email, password});
      if (error) throw error;
    }
    $('pw').value = '';
  } catch (err) {
    const m = String(err.message || '');
    msg('authMsg', /invalid login/i.test(m) ? 'That email and password did not match. Please try again.'
      : /already registered/i.test(m) ? 'You already have a passport. Tap "I have a passport" to sign in.'
      : /not confirmed/i.test(m) ? 'Please check your email and tap the link first.'
      : 'Something went wrong: ' + m, true);
  } finally { $('authBtn').disabled = false; }
});

$('signOutBtn').onclick = () => sb.auth.signOut();

sb.auth.onAuthStateChange((_ev, session) => {
  const u = session?.user || null;
  if ((u && u.id) === (me && me.id)) return;
  me = u; showUser();
});

/* ---------- stamp dialog ---------- */
function setKind(k){ kind = k; document.querySelectorAll('.pp-choice').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === k)); }
document.querySelector('.pp-choices').addEventListener('click', e => { const b = e.target.closest('.pp-choice'); if (b) setKind(b.dataset.k); });

function openDlg(st){
  editing = st || null;
  setKind(st ? st.kind : 'got');
  $('sDate').value = st ? st.date : today(); $('sDate').max = today();
  $('sTown').value = st ? st.town : ''; $('sNote').value = st ? (st.note || '') : '';
  $('dlgTitle').textContent = st ? 'Change this stamp' : 'What happened?';
  $('saveBtn').textContent = st ? 'Save' : 'Stamp it';
  $('delBtn').hidden = !st; $('delBtn').textContent = 'Delete';
  msg('stampMsg', '');
  $('stampDlg').showModal();
}
$('newStamp').onclick = () => openDlg(null);
$('myStamps').addEventListener('click', e => { const b = e.target.closest('.pp-stamp'); if (!b) return; const st = mine.find(s => s.id === b.dataset.id); if (st) openDlg(st); });
$('cancelBtn').onclick = () => $('stampDlg').close();
$('yayClose').onclick = () => $('yayDlg').close();

const geoCache = {};
async function findPlace(town){
  const k = town.toLowerCase();
  if (k in geoCache) return geoCache[k];
  try {
    const r = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&q=' + encodeURIComponent(town), {headers: {'Accept-Language': 'en'}});
    const j = await r.json();
    geoCache[k] = j[0] ? {lat: Math.round(+j[0].lat * 100) / 100, lng: Math.round(+j[0].lon * 100) / 100} : null;
  } catch { geoCache[k] = null; }
  return geoCache[k];
}

$('stampForm').addEventListener('submit', async e => {
  e.preventDefault();
  const date = /^\d{4}-\d{2}-\d{2}$/.test($('sDate').value) ? $('sDate').value : today();
  const town = $('sTown').value.trim(), note = $('sNote').value.trim();
  if (!town) return msg('stampMsg', 'Please add the town and state, so your blessing can go on the map.', true);
  if (date > today()) return msg('stampMsg', 'That date has not happened yet.', true);
  $('saveBtn').disabled = true; msg('stampMsg', 'Stamping…');
  const row = {kind, date, town, note: note || null, first_name: me.user_metadata?.first_name || null};
  if (!editing || editing.town !== town) { const p = await findPlace(town); row.lat = p?.lat ?? null; row.lng = p?.lng ?? null; }
  const {data, error} = editing
    ? await sb.from('stamps').update(row).eq('id', editing.id).select().single()
    : await sb.from('stamps').insert(row).select().single();
  $('saveBtn').disabled = false;
  if (error) return msg('stampMsg', 'That did not save. Please try again. (' + error.message + ')', true);
  $('stampDlg').close();
  if (!editing) { $('yayStamp').innerHTML = stampSVG(data); $('yayDlg').showModal(); }
  editing = null;
  loadMine(); loadAll();
});

$('delBtn').onclick = async () => {
  if (!editing) return;
  if ($('delBtn').textContent !== 'Tap again to delete') { $('delBtn').textContent = 'Tap again to delete'; return; }
  const {error} = await sb.from('stamps').delete().eq('id', editing.id);
  if (error) return msg('stampMsg', 'That did not delete. Please try again.', true);
  $('stampDlg').close(); editing = null; loadMine(); loadAll();
};

setTab(true);
loadAll();
}
