'use strict';
/* ============================================================================
   مفكرتي الذكية — app.js
   ----------------------------------------------------------------------------
   تنظيم الملف:
     1. أدوات مساعدة            6. العادات والمياه
     2. التخزين (localStorage)  7. الرسوم والإحصاءات
     3. الساعة والتاريخ         8. بومودورو
     4. المهام                  9. مؤقت المهمة + الصوت
     5. المزاج واليوميات       10. الثيمات والنسخ الاحتياطي
                               11. الإقلاع
   قواعد السرعة المتبعة هنا:
     - مفيش أي تحميل للصوت غير لما المؤقت يبدأ فعلاً.
     - كل تحديث للشاشة بيلمس أقل عدد ممكن من العناصر، وبس لو القيمة اتغيرت.
     - الحفظ في localStorage مؤجل (debounce) عشان الكتابة تبقى سلسة.
   ========================================================================== */

/* ══════════════════ 1. أدوات مساعدة ══════════════════ */
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const pad2 = n => String(n).padStart(2, '0');

const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const THEMES = ['dark', 'light', 'ocean', 'forest'];
const MOODS = [['😫', 'تعبان'], ['😕', 'مش تمام'], ['😐', 'عادي'], ['😊', 'كويس'], ['🤩', 'ممتاز']];
const QUOTES = [
  ['الاستمرار أهم من الحماس.', 'قاعدة'],
  ['اشتغل بصمت، ودع النتائج تتكلم.', ''],
  ['خطوة صغيرة كل يوم أحسن من قفزة مرة في السنة.', ''],
  ['اللي بيبدأ دلوقتي بيسبق اللي مستني الوقت المناسب.', ''],
  ['ركز على الشغل اللي بيقربك للهدف مش اللي بيشغلك.', ''],
  ['كل مشروع كبير بدأ بفكرة وملف فاضي.', ''],
  ['النهارده فرصة جديدة تعمل فيها حاجة تفتخر بيها.', '']
];
const BASE_TITLE = 'مفكرتي الذكية | Ahmed Rabea';

const toastEl = $('#toast');
let toastTimer = 0;
function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
}

/* ══════════════════ 2. التخزين ══════════════════ */
const DB_KEY = 'ahmedPlanner';   // نفس المفتاح القديم — بياناتك محفوظة زي ما هي
const defaultDB = () => ({
  days: {},
  habits: ['صلاة وأذكار', 'رياضة / مشي', 'قراءة 15 دقيقة', 'التقديم على وظيفة'],
  theme: 0,
  notes: ''
});

let db;
(function loadDB() {
  try {
    const raw = localStorage.getItem(DB_KEY);
    db = raw ? JSON.parse(raw) : null;
  } catch (e) { db = null; }
  if (!db || typeof db !== 'object') db = defaultDB();
  if (!db.days || typeof db.days !== 'object') db.days = {};
  if (!Array.isArray(db.habits)) db.habits = defaultDB().habits;
  if (typeof db.theme !== 'number') db.theme = 0;
  if (typeof db.notes !== 'string') db.notes = '';
  if (typeof db.bg !== 'string') db.bg = 'aurora';
})();

let saveTimer = 0;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flush, 150);
}
function flush() {
  clearTimeout(saveTimer);
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
    const a = $('#autosave');
    if (a) a.textContent = '✓ محفوظ ' + new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
  } catch (e) { }
}
// متسيبش أي كتابة معلقة لو قفل الصفحة أو خرج منها
addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });

const dayKey = d => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
let today = new Date();
let TK = dayKey(today);

function dayData(k = TK) {
  let d = db.days[k];
  if (!d) d = db.days[k] = { tasks: [], mood: -1, rating: 0, journal: '', water: 0, habits: {}, pomo: 0 };
  if (!Array.isArray(d.tasks)) d.tasks = [];
  if (!d.habits || typeof d.habits !== 'object') d.habits = {};
  if (typeof d.water !== 'number') d.water = 0;
  if (typeof d.pomo !== 'number') d.pomo = 0;
  if (!Array.isArray(d.timers)) d.timers = [];
  return d;
}

// أول تشغيل فقط: مهام مبدئية
if (Object.keys(db.days).length === 0) {
  const d = dayData();
  [
    ['إنهاء مهمة Insharo (آخر ميعاد 4 ديسمبر)', 'high', '💼 شغل', '10:00'],
    ['فحص لينكد إن والتقديم على وظائف', 'high', '💼 شغل', '09:00'],
    ['مراجعة الإيميلات والرد على الشركات', 'mid', '💼 شغل', ''],
    ['بوست إنستجرام الساعة 3', 'mid', '📱 سوشيال', '15:00'],
    ['بوست إنستجرام الساعة 6', 'mid', '📱 سوشيال', '18:00'],
    ['تقدم في فيلم الرسوم المتحركة', 'mid', '🎬 فيديو', ''],
    ['مذاكرة ساعة', 'low', '🎓 دراسة', '']
  ].forEach(([t, p, c, tm]) => d.tasks.push({ id: Math.random(), t, p, c, tm, done: false }));
  save();
}

/* ══════════════════ 3. الساعة والتاريخ ══════════════════ */
const clk = { h: $('#clk-h'), m: $('#clk-m'), s: $('#clk-s'), ap: $('#clk-ap') };
let lastClock = '', lastHour = -1;

function tickClock() {
  const n = new Date();
  if (dayKey(n) !== TK) { today = n; TK = dayKey(today); renderAll(); return; }

  const h = n.getHours(), ap = h >= 12 ? 'م' : 'ص', h12 = h % 12 || 12;
  const stamp = h12 + ':' + n.getMinutes() + ':' + n.getSeconds() + ap;
  if (stamp !== lastClock) {
    lastClock = stamp;
    clk.h.textContent = pad2(h12);
    clk.m.textContent = pad2(n.getMinutes());
    clk.s.textContent = pad2(n.getSeconds());
    clk.ap.textContent = ap;
  }
  if (h !== lastHour) { lastHour = h; renderGreeting(h); }
}

function renderGreeting(H = new Date().getHours()) {
  $('#greet').textContent =
    H < 5 ? '🌙 سهران؟ خد بالك من نومك' :
    H < 12 ? '☀️ صباح الخير يا أحمد، يوم جديد وفرص جديدة' :
    H < 17 ? '🌤️ نهارك سعيد، كمل شغلك' :
    H < 21 ? '🌇 مساء الخير، قرّب تخلص يومك' :
             '🌙 مساء النور، راجع يومك واكتب تقييمه';
}

function renderHead() {
  $('#dayname').textContent = 'يوم ' + DAYS[today.getDay()];
  let hij = '';
  try {
    hij = new Intl.DateTimeFormat('ar-EG-u-ca-islamic', { day: 'numeric', month: 'long', year: 'numeric' }).format(today);
  } catch (e) { }
  const start = new Date(today.getFullYear(), 0, 0);
  const doy = Math.floor((today - start) / 864e5);
  $('#date').innerHTML =
    today.getDate() + ' ' + MONTHS[today.getMonth()] + ' ' + today.getFullYear() +
    (hij ? '<br>' + hij + ' هـ' : '') +
    '<br>اليوم رقم ' + doy + ' في السنة · الأسبوع ' + Math.ceil(doy / 7);
}

/* ══════════════════ 4. المهام ══════════════════ */
let filter = 'all';
const FILTERS = [['all', 'الكل'], ['open', 'المتبقي'], ['done', 'المنجز'], ['high', '🔴 المهم']];

function renderFilters() {
  $('#filters').innerHTML = FILTERS
    .map(([k, l]) => `<button type="button" class="${filter === k ? 'on' : ''}" data-f="${k}">${l}</button>`)
    .join('');
}

function renderTasks() {
  const d = dayData();
  let list = d.tasks.slice().sort((a, b) => (a.done - b.done) || ((a.tm || '99') > (b.tm || '99') ? 1 : -1));
  if (filter === 'open') list = list.filter(t => !t.done);
  else if (filter === 'done') list = list.filter(t => t.done);
  else if (filter === 'high') list = list.filter(t => t.p === 'high');

  $('#tasks').innerHTML = list.length
    ? list.map(t =>
        `<div class="task ${t.p} ${t.done ? 'done' : ''}">` +
        `<input type="checkbox" ${t.done ? 'checked' : ''} data-id="${t.id}" aria-label="خلصت">` +
        `<span class="t">${esc(t.t)}</span>` +
        (t.tm ? `<span class="tag">⏰ ${t.tm}</span>` : '') +
        `<span class="tag">${esc(t.c)}</span>` +
        `<button type="button" class="x" data-del="${t.id}" aria-label="حذف">✕</button>` +
        `</div>`).join('')
    : '<div class="empty">مفيش مهام هنا 🎉</div>';

  const done = d.tasks.filter(t => t.done).length;
  const tot = d.tasks.length;
  const p = tot ? Math.round(done / tot * 100) : 0;

  $('#fg').style.strokeDashoffset = 314 - 314 * p / 100;
  $('#pct').textContent = p + '%';
  $('#sDone').textContent = done;
  $('#sLeft').textContent = tot - done;
  $('#ringmsg').textContent = !tot ? 'ضيف مهامك' : p === 100 ? 'يوم خارق! 🏆' : p >= 60 ? 'قربت، كمل 💪' : p > 0 ? 'بداية حلوة' : 'يلا نبدأ';

  renderWeek();
  renderHist();
  renderStreak();
  refreshTimerTasks();
}

function addTask() {
  const inp = $('#tin');
  const v = inp.value.trim();
  if (!v) return;
  dayData().tasks.push({ id: Math.random(), t: v, p: $('#tpri').value, c: $('#tcat').value, tm: $('#ttime').value, done: false });
  inp.value = '';
  $('#ttime').value = '';
  save(); renderTasks(); toast('اتضافت ✔️');
  inp.focus();
}

function onTaskClick(e) {
  const d = dayData();
  const del = e.target.closest('[data-del]');
  if (del) {
    d.tasks = d.tasks.filter(t => String(t.id) !== del.dataset.del);
    save(); renderTasks(); return;
  }
  const box = e.target.closest('input[type=checkbox]');
  if (box) {
    const t = d.tasks.find(x => String(x.id) === box.dataset.id);
    if (!t) return;
    t.done = box.checked;
    save();
    if (d.tasks.length && d.tasks.every(x => x.done)) { confetti(); toast('كل المهام خلصت! 🎉'); }
    renderTasks();
  }
}

/* ══════════════════ 5. المزاج واليوميات ══════════════════ */
function renderMood() {
  const d = dayData();
  $('#moods').innerHTML = MOODS
    .map((m, i) => `<button type="button" class="${d.mood === i ? 'on' : ''}" data-m="${i}" title="${m[1]}" aria-label="${m[1]}">${m[0]}</button>`)
    .join('');
  $('#stars').innerHTML = [1, 2, 3, 4, 5]
    .map(i => `<span class="${d.rating >= i ? 'on' : ''}" data-s="${i}" role="button" aria-label="${i} نجوم">★</span>`)
    .join('');
  $('#journal').value = d.journal || '';
}

let journalTimer = 0;
function onJournalInput(v) {
  dayData().journal = v;
  clearTimeout(journalTimer);
  journalTimer = setTimeout(() => {
    flush();
    $('#saved').textContent = 'اتحفظ تلقائيًا ✓ ' + new Date().toLocaleTimeString('ar-EG');
  }, 500);
}

/* ══════════════════ 6. العادات والمياه ══════════════════ */
function renderHabits() {
  const d = dayData();
  $('#habits').innerHTML = db.habits.length
    ? db.habits.map((h, i) =>
        `<div class="habit">` +
        `<input type="checkbox" id="h${i}" ${d.habits[h] ? 'checked' : ''} data-h="${esc(h)}">` +
        `<label for="h${i}">${esc(h)}</label>` +
        `<button type="button" class="x" data-hd="${i}" aria-label="حذف">✕</button>` +
        `</div>`).join('')
    : '<div class="empty">ضيف عادة جديدة</div>';
}

function renderWater() {
  const d = dayData();
  $('#cups').innerHTML = Array.from({ length: 8 }, (_, i) =>
    `<span class="cup ${i < d.water ? 'on' : ''}" data-w="${i + 1}" role="button" aria-label="كوب ${i + 1}">🥤</span>`).join('');
  $('#wbar').style.width = (d.water / 8 * 100) + '%';
}

/* ══════════════════ 7. الرسوم والإحصاءات ══════════════════ */
function renderWeek() {
  const sat = new Date(today);
  sat.setDate(today.getDate() - ((today.getDay() + 1) % 7));
  let h = '';
  for (let i = 0; i < 7; i++) {
    const d = new Date(sat);
    d.setDate(sat.getDate() + i);
    const rec = db.days[dayKey(d)];
    const n = rec && rec.tasks.length ? rec.tasks.filter(t => t.done).length + '/' + rec.tasks.length : '';
    h += `<div class="wd ${dayKey(d) === TK ? 'today' : ''}">${DAYS[d.getDay()]}<b>${d.getDate()}</b><small>${n}</small></div>`;
  }
  $('#week').innerHTML = h;
}

function renderHist() {
  let h = '';
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const x = db.days[dayKey(d)];
    const p = x && x.tasks.length ? Math.round(x.tasks.filter(t => t.done).length / x.tasks.length * 100) : 0;
    h += `<div><i style="height:${Math.max(p, 4)}px"></i>${DAYS[d.getDay()].slice(0, 4)}<br>${p}%</div>`;
  }
  $('#hist').innerHTML = h;
}

function isFull(k) {
  const x = db.days[k];
  return !!(x && x.tasks.length && x.tasks.filter(t => t.done).length / x.tasks.length >= 0.7);
}

function renderStreak() {
  let s = 0;
  const d = new Date(today);
  if (!isFull(dayKey(d))) d.setDate(d.getDate() - 1);
  while (isFull(dayKey(d))) { s++; d.setDate(d.getDate() - 1); }
  $('#sStreak').textContent = s;
}

function renderQuote() {
  const q = QUOTES[(today.getDate() + today.getMonth()) % QUOTES.length];
  $('#quote').innerHTML = '“' + q[0] + '”' + (q[1] ? `<small>${q[1]}</small>` : '<small>اقتباس اليوم</small>');
}

/* ══════════════════ 8. بومودورو ══════════════════ */
const pomo = { endAt: 0, rem: 1500, running: false, iv: 0, painted: -1 };
const ptm = $('#ptm');
const fmtPomo = s => pad2(Math.floor(Math.max(0, s) / 60)) + ':' + pad2(Math.max(0, s) % 60);

function paintPomo() {
  const v = Math.ceil(pomo.rem);
  if (v === pomo.painted) return;
  pomo.painted = v;
  ptm.textContent = fmtPomo(v);
}

function pomoTick() {
  const r = (pomo.endAt - Date.now()) / 1000;
  if (r <= 0) { pomoFinish(); return; }
  pomo.rem = r;
  paintPomo();
}

function pomoStart() {
  if (pomo.running) {
    clearInterval(pomo.iv); pomo.iv = 0; pomo.running = false;
    pomo.rem = (pomo.endAt - Date.now()) / 1000;
    $('#pgo').textContent = 'كمّل'; paintPomo();
    return;
  }
  unlockAudio();
  if (pomo.rem <= 0) pomo.rem = 1500;
  pomo.endAt = Date.now() + pomo.rem * 1000;
  pomo.running = true;
  $('#pgo').textContent = 'إيقاف';
  clearInterval(pomo.iv);
  pomo.iv = setInterval(pomoTick, 500);
}

function pomoReset(sec) {
  clearInterval(pomo.iv); pomo.iv = 0; pomo.running = false;
  pomo.rem = sec; pomo.painted = -1;
  $('#pgo').textContent = 'ابدأ';
  paintPomo();
}

function pomoFinish() {
  clearInterval(pomo.iv); pomo.iv = 0; pomo.running = false;
  const d = dayData();
  d.pomo++; save();
  $('#pcnt').textContent = d.pomo;
  pomoReset(1500);
  confetti(); toast('جلسة تركيز خلصت! خد استراحة ☕');
  try { if (navigator.vibrate) navigator.vibrate(300); } catch (e) { }
}

/* ══════════════════ 9. مؤقت المهمة + الصوت ══════════════════ */
const timer = { endAt: 0, rem: 30 * 60, running: false, ringing: false, iv: 0, painted: -1 };
const ctm = $('#ctm');
const cgo = $('#cgo');
const tmcard = $('#tmcard');
const stopBtn = $('#cstop');

const fmtTimer = x => {
  x = Math.max(0, Math.ceil(x));
  const h = Math.floor(x / 3600), m = Math.floor((x % 3600) / 60), s = x % 60;
  return (h ? pad2(h) + ':' : '') + pad2(m) + ':' + pad2(s);
};

function setTitle() {
  document.title = timer.running || timer.ringing ? '⏲ ' + fmtTimer(timer.rem) + ' · مفكرتي الذكية' : BASE_TITLE;
}

function paintTimer() {
  const v = Math.ceil(timer.rem);
  if (v === timer.painted) return;
  timer.painted = v;
  ctm.textContent = fmtTimer(v);
  if (timer.running || timer.ringing) setTitle();
}

function timerTick() {
  const r = (timer.endAt - Date.now()) / 1000;
  if (r <= 0) { timerFinish(); return; }
  timer.rem = r;
  paintTimer();
}

function selectedMinutes() {
  return Math.min(600, Math.max(1, parseInt($('#cmin').value, 10) || 30));
}

function setMinutes(m) {
  m = Math.min(600, Math.max(1, parseInt(m, 10) || 1));
  $('#cmin').value = m;
  if (!timer.running && !timer.ringing) {
    timer.rem = m * 60; timer.painted = -1; paintTimer();
  }
}

function timerStart() {
  if (timer.ringing) { stopAlarm(); return; }
  if (timer.running) return;

  // التابلتة دي لمسة من المستخدم: بنستخدمها لفتح الصوت + تجهيز الملف
  unlockAudio();
  primeSound();

  if (timer.rem <= 0) timer.rem = selectedMinutes() * 60;
  timer.endAt = Date.now() + timer.rem * 1000;
  timer.running = true;
  cgo.textContent = 'شغال...';
  clearInterval(timer.iv);
  timer.iv = setInterval(timerTick, 250);
  timer.painted = -1;
  paintTimer();

  try {
    if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
  } catch (e) { }
}

function timerPause() {
  if (!timer.running) return;
  clearInterval(timer.iv); timer.iv = 0;
  timer.running = false;
  timer.rem = Math.max(0, (timer.endAt - Date.now()) / 1000);
  cgo.textContent = 'كمّل';
  timer.painted = -1; paintTimer();
}

function timerReset() {
  clearInterval(timer.iv); timer.iv = 0;
  timer.running = false;
  stopAlarm();
  timer.rem = selectedMinutes() * 60;
  timer.painted = -1;
  cgo.textContent = 'ابدأ';
  paintTimer(); setTitle();
}

function timerFinish() {
  clearInterval(timer.iv); timer.iv = 0;
  timer.running = false;
  timer.rem = 0; timer.painted = -1;
  ctm.textContent = fmtTimer(0);
  timer.ringing = true;

  tmcard.classList.add('ringing');
  stopBtn.hidden = false;
  cgo.textContent = 'خلص الوقت ⏰';

  playAlarm();
  try { if (navigator.vibrate) navigator.vibrate([400, 200, 400, 200, 400]); } catch (e) { }
  const name = $('#tmtask').value;
  // بنسجل جلسة المؤقت في يومها عشان تبان في السجل
  const rec = dayData();
  rec.timers.push({ m: selectedMinutes(), t: name || '', at: Date.now() });
  save();
  toast('⏰ خلص الوقت' + (name ? ': ' + name : ''));
  try {
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification('خلص الوقت ⏰', { body: name || 'المؤقت انتهى' });
    }
  } catch (e) { }
  setTitle();
}

/* ---------- الصوت: بيتحمّل بس وقت الحاجة ---------- */
const snd = { audio: null, url: '', defaultUrl: '', customName: '', idbChecked: false, ringing: false, beepIv: 0, ctx: null, broken: false };

function audioEl() {
  if (!snd.audio) {
    snd.audio = new Audio();
    snd.audio.preload = 'auto';
    snd.audio.addEventListener('ended', () => { if (snd.ringing) stopAlarm(); });
    snd.audio.addEventListener('error', () => { snd.broken = true; soundLabel(); });
  }
  return snd.audio;
}

/* IndexedDB: صوت مخصص اختاره أحمد من جهازه (مش بيتحمّل غير عند الحاجة) */
function idbOpen() {
  return new Promise((ok, no) => {
    const r = indexedDB.open('planner-snd', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('s');
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
}
async function idbGet() {
  try {
    const dbh = await idbOpen();
    return await new Promise(ok => {
      const q = dbh.transaction('s').objectStore('s').get('alarm');
      q.onsuccess = () => ok(q.result || null);
      q.onerror = () => ok(null);
    });
  } catch (e) { return null; }
}
async function idbSet(blob) {
  try {
    const dbh = await idbOpen();
    const t = dbh.transaction('s', 'readwrite');
    if (blob) t.objectStore('s').put(blob, 'alarm');
    else t.objectStore('s').delete('alarm');
  } catch (e) { }
}

function soundLabel() {
  $('#csrc').textContent = snd.customName
    ? 'الصوت الحالي: ملف اخترته (' + snd.customName + ')'
    : snd.broken ? 'الصوت الحالي: صافرة افتراضية'
      : 'الصوت الحالي: صوت المنبه بتاعك 🎵';
}

/* الصوت الافتراضي محفوظ في الريبو كـ base64 (جيت هب مش بيقبل رفع mp3 من الويب)،
   وبيتحمّل ويتفك أول مرة المؤقت يبدأ — مش وقت فتح الصفحة. */
async function loadDefaultSound() {
  if (snd.defaultUrl) return snd.defaultUrl;
  const r = await fetch('alarm.b64.txt', { cache: 'force-cache' });
  if (!r.ok) throw new Error('sound');
  const txt = (await r.text()).replace(/\s+/g, '');
  const bin = atob(txt);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  snd.defaultUrl = URL.createObjectURL(new Blob([bytes], { type: 'audio/mpeg' }));
  return snd.defaultUrl;
}

async function prepareSound() {
  if (!snd.idbChecked) {
    snd.idbChecked = true;
    const blob = await idbGet();
    if (blob) {
      snd.customName = blob.name || 'ملف';
      snd.url = URL.createObjectURL(blob);
    }
  }
  if (!snd.url) {
    try { snd.url = await loadDefaultSound(); }
    catch (e) { snd.broken = true; snd.url = ''; }
  }
  const a = audioEl();
  if (snd.url && a.src !== snd.url) a.src = snd.url;
  soundLabel();
  return snd.audio;
}

function unlockAudio() {
  try {
    if (!snd.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) snd.ctx = new AC();
    }
    if (snd.ctx && snd.ctx.state === 'suspended') snd.ctx.resume();
  } catch (e) { }
}

/* تجهيز بسيط داخل اللمسة عشان المتصفح يسمح بالصوت بعدين */
function primeSound() {
  prepareSound().then(a => {
    if (!a) return;
    try {
      a.muted = true;
      const p = a.play();
      if (p && p.then) {
        p.then(() => { a.pause(); a.currentTime = 0; a.muted = false; }).catch(() => { a.muted = false; });
      } else { a.pause(); a.currentTime = 0; a.muted = false; }
    } catch (e) { a.muted = false; }
  }).catch(() => { });
}

function beepOnce() {
  try {
    unlockAudio();
    const ac = snd.ctx;
    if (!ac) return;
    const t0 = ac.currentTime;
    for (let i = 0; i < 3; i++) {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = 'square';
      o.frequency.value = i % 2 ? 880 : 1175;
      g.gain.setValueAtTime(0.0001, t0 + i * 0.35);
      g.gain.exponentialRampToValueAtTime(0.35, t0 + i * 0.35 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.35 + 0.3);
      o.connect(g); g.connect(ac.destination);
      o.start(t0 + i * 0.35); o.stop(t0 + i * 0.35 + 0.32);
    }
  } catch (e) { }
}

function startBeepLoop() {
  beepOnce();
  clearInterval(snd.beepIv);
  snd.beepIv = setInterval(beepOnce, 2400);
}

function stopBeep() {
  clearInterval(snd.beepIv); snd.beepIv = 0;
}

async function playAlarm() {
  const a = await prepareSound();
  if (a && !snd.broken) {
    try {
      a.pause();
      a.currentTime = 0;
      a.muted = false;
      await a.play();
      snd.ringing = true;
      return;
    } catch (e) { /* المتصفح رفض التشغيل → صافرة */ }
  }
  snd.ringing = true;
  startBeepLoop();
}

function stopAlarm() {
  snd.ringing = false;
  stopBeep();
  if (snd.audio) { try { snd.audio.pause(); snd.audio.currentTime = 0; } catch (e) { } }
  try { if (navigator.vibrate) navigator.vibrate(0); } catch (e) { }

  tmcard.classList.remove('ringing');
  stopBtn.hidden = true;

  if (timer.ringing) {
    timer.ringing = false;
    timer.rem = selectedMinutes() * 60;
    timer.painted = -1;
    cgo.textContent = 'ابدأ';
    paintTimer();
  }
  setTitle();
}

/* قائمة المهام جوه المؤقت — بتتحدث بس لما المهام تتغير */
let timerTasksSig = '';
function refreshTimerTasks() {
  const d = dayData();
  const open = d.tasks.filter(t => !t.done);
  const sig = open.map(t => t.id + '|' + t.t).join('~');
  if (sig === timerTasksSig) return;
  timerTasksSig = sig;
  const sel = $('#tmtask');
  const cur = sel.value;
  sel.innerHTML = '<option value="">بدون مهمة محددة</option>' +
    open.map(t => `<option>${esc(t.t)}</option>`).join('');
  sel.value = cur;
}

/* ══════════════════ 9ب. الخلفيات (Canvas خفيف) ══════════════════ */
const BG_MODES = ['aurora', 'stars', 'grid', 'waves', 'particles', 'minimal'];

const Bg = (function () {
  const cv = $('#bg3d');
  const ctx = cv ? cv.getContext('2d', { alpha: true }) : null;
  let W = 0, H = 0, mode = 'aurora', raf = 0, last = 0, t = 0, parts = [], cols = [];
  let active = false, frames = 0, acc = 0, degraded = false;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');

  function colors() {
    const cs = getComputedStyle(document.body);
    const g = n => cs.getPropertyValue(n).trim() || '#ffffff';
    cols = [g('--a'), g('--b'), g('--c'), g('--d')];
  }

  function size() {
    const w = innerWidth, h = innerHeight;
    const s = (w < 700 ? 0.5 : 0.65) * (degraded ? 0.75 : 1);
    W = Math.max(1, Math.round(w * s));
    H = Math.max(1, Math.round(h * s));
    cv.width = W; cv.height = H;
    cv.style.width = w + 'px'; cv.style.height = h + 'px';
  }

  function seed() {
    parts = [];
    if (mode === 'stars') {
      const n = degraded ? 60 : 120;
      for (let i = 0; i < n; i++) parts.push({ x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z: Math.random() * 0.9 + 0.1 });
    } else if (mode === 'particles') {
      const n = degraded ? 22 : 42;
      for (let i = 0; i < n; i++) parts.push({ x: Math.random(), y: Math.random(), r: Math.random() * 2.2 + 1.2, a: Math.random() * 6.28, sp: 0.15 + Math.random() * 0.35, c: Math.floor(Math.random() * 4) });
    }
  }

  function clear() { if (ctx) ctx.clearRect(0, 0, W, H); }

  function drawStars(dt) {
    clear();
    const cx = W / 2, cy = H / 2, k = Math.min(W, H) * 0.9;
    for (const p of parts) {
      p.z -= dt * 0.00013;
      if (p.z <= 0.06) { p.x = Math.random() * 2 - 1; p.y = Math.random() * 2 - 1; p.z = 1; }
      const sx = cx + (p.x / p.z) * k * 0.35;
      const sy = cy + (p.y / p.z) * k * 0.35;
      if (sx < -20 || sx > W + 20 || sy < -20 || sy > H + 20) continue;
      const s = (1 - p.z) * 2.6 + 0.4;
      ctx.globalAlpha = Math.min(1, (1 - p.z) * 1.1);
      ctx.fillStyle = cols[Math.abs(Math.round(p.x * 3)) % 4];
      ctx.fillRect(sx, sy, s, s);
    }
    ctx.globalAlpha = 1;
  }

  function drawGrid(dt) {
    clear();
    t += dt;
    const horizon = H * 0.52;
    ctx.strokeStyle = cols[3];
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.28;
    for (let i = -8; i <= 8; i++) {
      ctx.beginPath();
      ctx.moveTo(W / 2 + i * (W / 12), H);
      ctx.lineTo(W / 2, horizon);
      ctx.stroke();
    }
    const n = 14, off = (t * 0.00016) % 1;
    for (let i = 0; i < n; i++) {
      const f = (i + off) / n;
      const y = horizon + (H - horizon) * f * f;
      ctx.globalAlpha = 0.1 + 0.3 * f;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawWaves(dt) {
    clear();
    t += dt;
    const base = H * 0.7;
    for (let w = 0; w < 3; w++) {
      const amp = H * (0.035 + w * 0.02);
      const sp = 0.0006 + w * 0.0002;
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (let x = 0; x <= W; x += 8) {
        ctx.lineTo(x, base + w * H * 0.06 + Math.sin(x * 0.012 + t * sp + w) * amp);
      }
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.globalAlpha = 0.1 + w * 0.05;
      ctx.fillStyle = cols[w];
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawParticles(dt) {
    clear();
    for (const p of parts) {
      p.a += dt * 0.0015 * p.sp;
      p.y -= (dt * 0.04 * p.sp) / H;
      if (p.y < -0.05) p.y = 1.05;
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = cols[p.c];
      ctx.beginPath();
      ctx.arc((p.x + Math.sin(p.a) * 0.03) * W, p.y * H, p.r, 0, 6.283);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function draw(dt) {
    if (mode === 'stars') drawStars(dt);
    else if (mode === 'grid') drawGrid(dt);
    else if (mode === 'waves') drawWaves(dt);
    else if (mode === 'particles') drawParticles(dt);
  }

  function frame(ts) {
    if (!active) return;
    raf = requestAnimationFrame(frame);
    if (!last) last = ts;
    const dt = Math.min(80, ts - last);
    last = ts;
    frames++; acc += dt;
    if (frames === 90) {
      // لو الجهاز بطيء نخفف الحمل لوحده
      if (acc / frames > 26 && !degraded) { degraded = true; size(); seed(); }
      frames = 0; acc = 0;
    }
    draw(dt);
  }

  function stop() { active = false; if (raf) cancelAnimationFrame(raf); raf = 0; last = 0; }
  function start() {
    if (active || !ctx || mode === 'aurora' || mode === 'minimal') return;
    if (reduce.matches) { draw(0); return; }
    active = true; last = 0; raf = requestAnimationFrame(frame);
  }

  function apply(m) {
    mode = BG_MODES.indexOf(m) >= 0 ? m : 'aurora';
    document.body.dataset.bg = mode;
    stop();
    if (mode === 'aurora' || mode === 'minimal') { clear(); return; }
    colors(); size(); seed();
    if (!document.hidden) start();
  }

  function refreshColors() {
    if (mode === 'aurora' || mode === 'minimal' || !ctx) return;
    colors();
    if (!active) draw(0);
  }

  addEventListener('resize', () => {
    if (mode === 'aurora' || mode === 'minimal' || !ctx) return;
    size(); seed();
    if (!active) draw(0);
  }, { passive: true });

  return {
    apply: apply,
    refreshColors: refreshColors,
    pause: stop,
    resume: function () { if (!document.hidden) start(); }
  };
})();

/* ══════════════════ 9ج. الشكل والخلفية ══════════════════ */
const THEME_LIST = [['dark', 'داكن'], ['light', 'فاتح'], ['ocean', 'محيط'], ['forest', 'غابة']];
const BG_LIST = [['aurora', 'أضواء'], ['stars', 'نجوم 3D'], ['grid', 'شبكة 3D'], ['waves', 'موجات'], ['particles', 'جزيئات'], ['minimal', 'بسيط']];

function renderThemeChips() {
  $('#themeChips').innerHTML = THEME_LIST
    .map(([k, l]) => `<button type="button" class="chip ${THEMES[db.theme] === k ? 'on' : ''}" data-th="${k}">${l}</button>`).join('');
}

function renderBgChips() {
  $('#bgChips').innerHTML = BG_LIST
    .map(([k, l]) => `<button type="button" class="chip ${(db.bg || 'aurora') === k ? 'on' : ''}" data-bgc="${k}">${l}</button>`).join('');
}

/* ══════════════════ 9د. سجل الأيام ══════════════════ */
const cal = { y: today.getFullYear(), m: today.getMonth(), sel: TK };
const CALHEAD = ['س', 'ح', 'ن', 'ث', 'ر', 'خ', 'ج'];

function keyToDate(k) {
  const p = k.split('-').map(Number);
  return new Date(p[0], p[1] - 1, p[2]);
}

function hasData(rec) {
  if (!rec) return false;
  return !!(rec.tasks && rec.tasks.length) || !!rec.journal || rec.mood >= 0 || !!rec.rating ||
    !!rec.water || !!rec.pomo || (rec.timers && rec.timers.length) ||
    (rec.habits && Object.keys(rec.habits).length);
}

function renderCal() {
  $('#hmonth').textContent = MONTHS[cal.m] + ' ' + cal.y;
  $('#calhead').innerHTML = CALHEAD.map(d => `<span>${d}</span>`).join('');
  const lead = (new Date(cal.y, cal.m, 1).getDay() + 1) % 7;   // الأسبوع يبدأ بالسبت
  const total = new Date(cal.y, cal.m + 1, 0).getDate();
  let h = '';
  for (let i = 0; i < lead; i++) h += '<div class="d blank"></div>';
  for (let d = 1; d <= total; d++) {
    const k = cal.y + '-' + pad2(cal.m + 1) + '-' + pad2(d);
    const rec = db.days[k];
    const full = hasData(rec);
    h += `<button type="button" class="d ${full ? 'has' : ''} ${k === TK ? 'today' : ''} ${k === cal.sel ? 'sel' : ''}" data-day="${k}">${d}${full ? '<i></i>' : ''}</button>`;
  }
  $('#cal').innerHTML = h;
}

function renderDayDetail(k, quiet) {
  const box = $('#dayDetail');
  const rec = db.days[k];
  const dt = keyToDate(k);
  const title = DAYS[dt.getDay()] + ' ' + dt.getDate() + ' ' + MONTHS[dt.getMonth()] + ' ' + dt.getFullYear();

  if (!hasData(rec)) {
    box.hidden = !!quiet;
    box.innerHTML = `<div class="empty">مفيش بيانات مسجلة في ${title}</div>`;
    return;
  }

  const tasks = rec.tasks || [];
  const done = tasks.filter(t => t.done).length;
  const pct = tasks.length ? Math.round(done / tasks.length * 100) : 0;
  const habits = db.habits.map(h => ({ h: h, on: !!(rec.habits && rec.habits[h]) }));
  const habitsOn = habits.filter(x => x.on).length;
  const mood = rec.mood >= 0 ? MOODS[rec.mood] : null;
  const timers = rec.timers || [];

  box.hidden = false;
  box.innerHTML =
    `<div class="dhead"><b>${title}</b>${k === TK ? '<span class="pill">النهارده</span>' : ''}</div>` +
    `<div class="pills">` +
      `<span class="pill">✅ ${done}/${tasks.length} مهمة</span>` +
      `<span class="pill">📈 إنجاز ${pct}%</span>` +
      (mood ? `<span class="pill">${mood[0]} ${mood[1]}</span>` : '') +
      (rec.rating ? `<span class="pill">${'★'.repeat(rec.rating)}${'☆'.repeat(5 - rec.rating)}</span>` : '') +
      `<span class="pill">💧 ${rec.water || 0}/8</span>` +
      `<span class="pill">🌱 ${habitsOn}/${habits.length} عادة</span>` +
      `<span class="pill">⏱️ ${rec.pomo || 0} جلسة تركيز</span>` +
      (timers.length ? `<span class="pill">⏲️ ${timers.length} مؤقت</span>` : '') +
    `</div>` +
    (tasks.length ? `<div class="dsec"><h3>المهام</h3>` + tasks.map(t =>
      `<div class="dtask"><span class="${t.done ? 'ok' : 'no'}">${t.done ? '✔' : '○'}</span><span class="tx">${esc(t.t)}</span>` +
      (t.tm ? `<span class="tag">⏰ ${t.tm}</span>` : '') + `<span class="tag">${esc(t.c)}</span></div>`).join('') + `</div>` : '') +
    (rec.journal ? `<div class="dsec"><h3>اليوميات</h3><div class="djournal">${esc(rec.journal)}</div></div>` : '') +
    (habits.length ? `<div class="dsec"><h3>العادات</h3><div class="dhab">` + habits.map(x =>
      `<span class="pill ${x.on ? 'on' : ''}">${x.on ? '✔' : '○'} ${esc(x.h)}</span>`).join('') + `</div></div>` : '') +
    (timers.length ? `<div class="dsec"><h3>جلسات المؤقت</h3>` + timers.map(x =>
      `<div class="dtask"><span class="ok">⏲️</span><span class="tx">${esc(x.t || 'بدون مهمة')}</span><span class="tag">${x.m} دقيقة</span>` +
      `<span class="tag">${new Date(x.at).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}</span></div>`).join('') + `</div>` : '');
}

/* ══════════════════ 10. الثيمات والنسخ الاحتياطي ══════════════════ */
function applyTheme() {
  document.body.dataset.theme = THEMES[db.theme] || 'dark';
  const meta = document.querySelector('meta[name=theme-color]');
  if (meta) meta.setAttribute('content', getComputedStyle(document.body).getPropertyValue('--bg1').trim() || '#0f0c29');
  Bg.refreshColors();
}

function confetti() {
  const colors = ['#ff5e9c', '#ffcc33', '#4de1c1', '#6c8cff'];
  const frag = document.createDocumentFragment();
  const nodes = [];
  for (let i = 0; i < 60; i++) {
    const c = document.createElement('i');
    c.className = 'conf';
    c.style.left = Math.random() * 100 + 'vw';
    c.style.background = colors[i % 4];
    c.style.animationDelay = (Math.random() * 0.6) + 's';
    frag.appendChild(c); nodes.push(c);
  }
  document.body.appendChild(frag);
  setTimeout(() => nodes.forEach(n => n.remove()), 3200);
}

/* ══════════════════ 11. الإقلاع ══════════════════ */
function renderAll() {
  renderHead();
  renderGreeting();
  renderFilters();
  renderTasks();
  renderMood();
  renderHabits();
  renderWater();
  renderQuote();
  applyTheme();
  renderThemeChips();
  renderBgChips();
  renderCal();
  renderDayDetail(cal.sel, true);
  $('#pcnt').textContent = dayData().pomo;
  $('#notes').value = db.notes;
  paintTimer();
}

function bindEvents() {
  // المهام
  $('#tadd').addEventListener('click', addTask);
  $('#tin').addEventListener('keydown', e => { if (e.key === 'Enter') addTask(); });
  $('#filters').addEventListener('click', e => {
    const b = e.target.closest('[data-f]');
    if (b) { filter = b.dataset.f; renderFilters(); renderTasks(); }
  });
  $('#tasks').addEventListener('click', onTaskClick);

  // المزاج والتقييم
  $('#moods').addEventListener('click', e => {
    const b = e.target.closest('[data-m]');
    if (b) { dayData().mood = +b.dataset.m; save(); renderMood(); }
  });
  $('#stars').addEventListener('click', e => {
    const s = e.target.closest('[data-s]');
    if (s) { dayData().rating = +s.dataset.s; save(); renderMood(); }
  });
  $('#journal').addEventListener('input', e => onJournalInput(e.target.value));
  $('#notes').addEventListener('input', e => { db.notes = e.target.value; save(); });

  // العادات والمياه
  $('#habits').addEventListener('click', e => {
    const box = e.target.closest('[data-h]');
    if (box) { dayData().habits[box.dataset.h] = box.checked; save(); return; }
    const del = e.target.closest('[data-hd]');
    if (del) { db.habits.splice(+del.dataset.hd, 1); save(); renderHabits(); }
  });
  $('#hadd').addEventListener('click', () => {
    const inp = $('#hin');
    const v = inp.value.trim();
    if (v) { db.habits.push(v); inp.value = ''; save(); renderHabits(); }
  });
  $('#hin').addEventListener('keydown', e => { if (e.key === 'Enter') $('#hadd').click(); });
  $('#cups').addEventListener('click', e => {
    const c = e.target.closest('[data-w]');
    if (!c) return;
    const d = dayData(), n = +c.dataset.w;
    d.water = d.water === n ? n - 1 : n;
    save(); renderWater();
  });

  // الثيمات والنسخ
  $('#theme').addEventListener('click', () => {
    db.theme = (db.theme + 1) % THEMES.length;
    save(); applyTheme(); toast('الثيم: ' + ['داكن', 'فاتح', 'محيط', 'غابة'][db.theme]);
  });
  $('#print').addEventListener('click', () => print());
  $('#export').addEventListener('click', () => {
    flush();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(db)], { type: 'application/json' }));
    a.download = 'planner-backup-' + TK + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast('اتحفظت نسخة');
  });
  $('#import').addEventListener('click', () => $('#file').click());
  $('#file').addEventListener('change', e => {
    const f = e.target.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        const data = JSON.parse(r.result);
        if (!data || typeof data !== 'object' || !data.days) throw 0;
        db = data;
        if (!Array.isArray(db.habits)) db.habits = defaultDB().habits;
        flush(); renderAll(); toast('اتسترجعت البيانات');
      } catch (x) { toast('الملف غير صالح'); }
    };
    r.readAsText(f);
    e.target.value = '';
  });

  // بومودورو
  $('#pgo').addEventListener('click', pomoStart);
  $('#prs').addEventListener('click', () => pomoReset(1500));
  $('#p5').addEventListener('click', () => pomoReset(300));

  // المؤقت
  cgo.addEventListener('click', timerStart);
  $('#cpause').addEventListener('click', timerPause);
  $('#crs').addEventListener('click', timerReset);
  $('#cmin').addEventListener('input', e => setMinutes(e.target.value));
  $('#quick').addEventListener('click', e => {
    const b = e.target.closest('[data-q]');
    if (b) setMinutes(b.dataset.q);
  });
  stopBtn.addEventListener('click', e => { e.stopPropagation(); stopAlarm(); });
  // أي لمسة على كارت المؤقت وهي بترن = إيقاف فوري
  tmcard.addEventListener('click', () => { if (timer.ringing) stopAlarm(); });

  // الصوت
  $('#csnd').addEventListener('click', () => $('#cfile').click());
  $('#ctest').addEventListener('click', () => {
    unlockAudio();
    if (!timer.ringing) playAlarm();
  });
  $('#cfile').addEventListener('change', async e => {
    const f = e.target.files[0];
    if (!f) return;
    await idbSet(f);
    snd.idbChecked = true;
    snd.customName = f.name || 'ملف';
    snd.url = URL.createObjectURL(f);
    audioEl().src = snd.url;
    soundLabel();
    toast('اتحفظ الصوت ✔');
    if (!timer.ringing) playAlarm();
    e.target.value = '';
  });
  $('#cdef').addEventListener('click', async () => {
    await idbSet(null);
    snd.idbChecked = true;
    snd.customName = '';
    snd.url = '';
    snd.broken = false;
    try { snd.url = await loadDefaultSound(); audioEl().src = snd.url; }
    catch (e) { snd.broken = true; }
    soundLabel();
    toast('رجع للصوت الافتراضي');
  });

  // الشكل والخلفية
  $('#themeChips').addEventListener('click', e => {
    const b = e.target.closest('[data-th]');
    if (!b) return;
    db.theme = Math.max(0, THEMES.indexOf(b.dataset.th));
    save(); applyTheme(); renderThemeChips();
  });
  $('#bgChips').addEventListener('click', e => {
    const b = e.target.closest('[data-bgc]');
    if (!b) return;
    db.bg = b.dataset.bgc;
    save(); Bg.apply(db.bg); renderBgChips();
    toast('الخلفية: ' + b.textContent);
  });

  // سجل الأيام
  $('#hprev').addEventListener('click', () => {
    cal.m--; if (cal.m < 0) { cal.m = 11; cal.y--; } renderCal();
  });
  $('#hnext').addEventListener('click', () => {
    cal.m++; if (cal.m > 11) { cal.m = 0; cal.y++; } renderCal();
  });
  $('#cal').addEventListener('click', e => {
    const b = e.target.closest('[data-day]');
    if (!b) return;
    cal.sel = b.dataset.day;
    renderCal();
    renderDayDetail(cal.sel, false);
    const box = $('#dayDetail');
    if (!box.hidden) box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });

  // رجوع للتاب: صحّح العدادات فورًا
  document.addEventListener('visibilitychange', () => {
    const hidden = document.hidden;
    document.body.classList.toggle('idle', hidden);
    if (hidden) { Bg.pause(); return; }
    Bg.resume();
    if (timer.running) timerTick();
    if (pomo.running) pomoTick();
  });
}

/* ---------- تشغيل ---------- */
applyTheme();
Bg.apply(db.bg || 'aurora');
bindEvents();
renderAll();
tickClock();
lastHour = new Date().getHours();
renderGreeting(lastHour);
setInterval(tickClock, 1000);
soundLabel();
