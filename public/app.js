// Photo drop — клиент. Интерфейс повторяет Haven 5.94.75: чёрный холст, вкладки,
// строки-списки, нижняя навигация и FAB. Строки — через t() из i18n.js.
const $ = (id) => document.getElementById(id);
const isTouch = matchMedia('(pointer: coarse)').matches;
const locale = () => (LANG === 'ru' ? 'ru-RU' : 'en-GB');

const state = { files: [], total: 0, root: '', lan: '', link: '', mirror: true, tab: 'cam', fresh: new Set() };
let stream = null, devices = [], deviceIdx = 0;
let camNoteKey = 'cam.hint';

// ── Форматирование ──────────────────────────────────────────────────────────
const fmtSize = (n) => {
  if (n < 1024) return `${n} B`;
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(0)} KB`;
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} MB`;
  return `${(n / 1024 ** 3).toFixed(2)} GB`;
};
const fmtTime = (ms) => new Date(ms).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' });
const fmtDay = (ms) => new Date(ms).toLocaleDateString(locale(), { day: 'numeric', month: 'long' });
const isToday = (ms) => new Date(ms).toDateString() === new Date().toDateString();
const shortName = (n) => n.replace(/^\d{6}-/, '');
const typeOf = (n) => {
  const ext = n.split('.').pop().toLowerCase();
  if (['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif', 'avif', 'gif'].includes(ext)) return 'IMG';
  if (['mp4', 'mov', 'webm', 'mkv', '3gp', 'm4v'].includes(ext)) return 'VID';
  return ext.toUpperCase().slice(0, 4);
};

async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.append(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
  flash(t('job.copied'));
}

function flash(msg) {
  let el = $('flashMsg');
  if (!el) {
    el = document.createElement('div');
    el.id = 'flashMsg';
    el.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:calc(var(--nav-h) + 24px);' +
      'background:#2c2c2e;color:#fff;padding:9px 16px;border-radius:999px;font-size:13px;z-index:50;' +
      'transition:opacity .25s;pointer-events:none;max-width:80vw;text-align:center';
    document.body.append(el);
  }
  el.textContent = msg;
  el.style.opacity = '1';
  clearTimeout(flash.t);
  flash.t = setTimeout(() => { el.style.opacity = '0'; }, 1800);
}

// ── Состояние с сервера ─────────────────────────────────────────────────────
async function refresh({ markFresh = true } = {}) {
  try {
    const r = await fetch('/api/state', { cache: 'no-store' });
    if (!r.ok) throw new Error(r.status);
    const data = await r.json();
    const before = new Set(state.files.map((f) => f.path));
    Object.assign(state, data);
    if (markFresh && before.size) for (const f of data.files) if (!before.has(f.path)) state.fresh.add(f.path);
    render();
    return true;
  } catch {
    return false;
  }
}

function render() {
  const root = state.root ? state.root.replace(/^\/home\/[^/]+/, '~') : '~';
  $('sumFiles').textContent = String(state.files.length);
  $('sumSize').textContent = fmtSize(state.total);
  $('sumLast').textContent = state.files.length ? fmtTime(state.files[0].mtime) : '—';
  $('phoneUrl').textContent = state.link || state.lan || '—';
  $('sheetUrl').textContent = state.link || state.lan || '—';
  $('rootPath2').textContent = root;
  $('howText').textContent = t('phone.howText', { lan: state.lan || '—', root });
  $('camNote').textContent = t(camNoteKey);

  $('rollEmpty').classList.toggle('is-hidden', state.files.length > 0);
  renderList($('recentList'), state.files.slice(0, 4));
  renderList($('rollList'), state.files);
  renderList($('diskList'), state.files);
}

function renderList(host, files) {
  host.replaceChildren(...files.map((f) => row(f)));
}

function row(f) {
  const el = document.createElement('div');
  el.className = 'row' + (state.fresh.has(f.path) ? ' fresh' : '');
  el.tabIndex = 0;
  el.setAttribute('role', 'button');

  const thumb = document.createElement('div');
  thumb.className = 'row-thumb';
  if (f.kind === 'image') {
    const img = document.createElement('img');
    img.loading = 'lazy';
    img.src = `/f/${encodeURIComponent(f.path)}`;
    img.alt = '';
    // Битый или недописанный файл показываем типом, а не значком сломанной картинки.
    img.addEventListener('error', () => { thumb.textContent = typeOf(f.name); img.remove(); }, { once: true });
    thumb.append(img);
  } else {
    thumb.textContent = typeOf(f.name);
  }

  const main = document.createElement('div');
  main.className = 'row-main';
  const name = document.createElement('div');
  name.className = 'row-name';
  name.textContent = shortName(f.name);
  const sub = document.createElement('div');
  sub.className = 'row-sub';
  sub.append(document.createTextNode(
    isToday(f.mtime) ? `${t('list.today')}, ${fmtTime(f.mtime)}` : `${f.day}, ${fmtTime(f.mtime)}`));
  const size = document.createElement('span');
  size.className = 'size';
  size.textContent = fmtSize(f.size);
  sub.append(size);
  main.append(name, sub);

  const del = document.createElement('button');
  del.className = 'row-del';
  del.title = t('action.delete');
  del.setAttribute('aria-label', t('action.delete'));
  del.textContent = '×';
  del.addEventListener('click', async (e) => {
    e.stopPropagation();
    await fetch(`/api/file?path=${encodeURIComponent(f.path)}`, { method: 'DELETE' });
    flash(t('job.deleted', { name: shortName(f.name) }));
    refresh({ markFresh: false });
  });

  el.append(thumb, main, del);
  el.addEventListener('click', () => openViewer(f));
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openViewer(f); }
  });
  return el;
}

// ── Просмотр ────────────────────────────────────────────────────────────────
function openViewer(f) {
  const url = `/f/${encodeURIComponent(f.path)}`;
  if (f.kind !== 'image') { window.open(url, '_blank', 'noopener'); return; }
  $('viewerImg').src = url;
  $('viewerName').textContent = `${f.day} / ${shortName(f.name)}`;
  $('viewerOpen').href = url;
  $('viewer').classList.remove('is-hidden');
}
const closeViewer = () => $('viewer').classList.add('is-hidden');

// ── Загрузка ────────────────────────────────────────────────────────────────
const pending = [];
let active = 0;

function enqueue(blob, name) {
  pending.push({ blob, name });
  pump();
}

function pump() {
  while (active < 2 && pending.length) {
    const job = pending.shift();
    active++;
    upload(job).finally(() => { active--; pump(); });
  }
}

function upload(job) {
  return new Promise((resolve) => {
    const el = document.createElement('div');
    el.className = 'job';
    el.innerHTML = '<span class="name"></span><span class="bar"><i></i></span><span class="state">0%</span>';
    el.querySelector('.name').textContent = job.name;
    $('queue').append(el);

    const bar = el.querySelector('.bar i');
    const st = el.querySelector('.state');
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `/api/upload?name=${encodeURIComponent(job.name)}`);
    xhr.setRequestHeader('content-type', job.blob.type || 'application/octet-stream');
    xhr.upload.onprogress = (e) => {
      if (!e.lengthComputable) return;
      const pct = Math.round((e.loaded / e.total) * 100);
      bar.style.width = `${pct}%`;
      st.textContent = `${pct}%`;
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        bar.style.width = '100%';
        el.classList.add('done');
        st.textContent = t('job.done');
        flash(t('job.accepted', { name: shortName(job.name), size: fmtSize(job.blob.size) }));
        refresh();
      } else {
        let msg = t('job.error');
        try { msg = JSON.parse(xhr.responseText).error || msg; } catch {}
        el.classList.add('fail');
        st.textContent = t('job.fail');
        el.querySelector('.name').textContent = `${job.name} — ${msg}`;
        flash(t('job.uploadFail') + msg);
      }
      setTimeout(() => el.remove(), el.classList.contains('fail') ? 9000 : 1600);
      resolve();
    };
    xhr.onerror = () => {
      el.classList.add('fail');
      st.textContent = t('job.net');
      flash(t('job.netFail'));
      setTimeout(() => el.remove(), 9000);
      resolve();
    };
    xhr.send(job.blob);
  });
}

function sendFiles(list) {
  const files = [...list].filter((f) => f.size > 0);
  for (const f of files) enqueue(f, f.name || `file-${Date.now()}`);
  if (files.length) flash(t('job.queued', { n: files.length }));
}

// ── Камера ──────────────────────────────────────────────────────────────────
async function startCam() {
  if (!window.isSecureContext) { camNoteKey = 'cam.insecure'; render(); return; }
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
  } catch (e) {
    camNoteKey = e.name === 'NotAllowedError' ? 'cam.denied' : 'cam.missing';
    render();
    return;
  }
  $('video').srcObject = stream;
  $('video').classList.add('live');
  $('capture').classList.add('live');
  $('camEmpty').classList.add('is-hidden');
  $('camStart').textContent = t('action.camOff');
  camNoteKey = 'cam.hintOn';
  render();
  syncMirror();

  devices = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput');
  $('switchCam').hidden = devices.length <= 1;
}

function stopCam() {
  stream?.getTracks().forEach((track) => track.stop());
  stream = null;
  $('video').classList.remove('live');
  $('video').srcObject = null;
  $('capture').classList.remove('live');
  $('camEmpty').classList.remove('is-hidden');
  $('camStart').textContent = t('action.camOn');
  camNoteKey = 'cam.hint';
  render();
}

async function switchCam() {
  if (devices.length < 2) return;
  deviceIdx = (deviceIdx + 1) % devices.length;
  stream?.getTracks().forEach((track) => track.stop());
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { deviceId: { exact: devices[deviceIdx].deviceId } }, audio: false });
    $('video').srcObject = stream;
  } catch (e) {
    flash(`${t('cam.switchFail')}: ${e.name}`);
  }
}

function shoot() {
  const v = $('video');
  if (!stream || !v.videoWidth) { flash(t('cam.noFrame')); return; }
  const c = document.createElement('canvas');
  c.width = v.videoWidth;
  c.height = v.videoHeight;
  const g = c.getContext('2d');
  if (state.mirror) { g.translate(c.width, 0); g.scale(-1, 1); }
  g.drawImage(v, 0, 0, c.width, c.height);

  const now = new Date();
  const p = (n) => String(n).padStart(2, '0');
  const name = `webcam-${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}-${p(now.getHours())}${p(now.getMinutes())}${p(now.getSeconds())}.jpg`;

  c.toBlob((blob) => {
    if (!blob) return flash(t('cam.noBlob'));
    const fl = $('flash');
    fl.classList.remove('go');
    void fl.offsetWidth;
    fl.classList.add('go');
    enqueue(blob, name);
  }, 'image/jpeg', 0.92);
}

function syncMirror() {
  $('video').style.transform = state.mirror ? 'scaleX(-1)' : 'none';
  $('mirror').classList.toggle('is-on', state.mirror);
}

// ── Вкладки, FAB, язык ──────────────────────────────────────────────────────
const SHOOT_ICON = '<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="3.4" fill="currentColor"/>';
const PLUS_ICON = '<path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>';

function tab(name) {
  state.tab = name;
  $('title').textContent = t(`title.${name}`);

  for (const [key, pane] of [['cam', 'Cam'], ['roll', 'Roll'], ['phone', 'Phone'], ['disk', 'Disk']]) {
    $(`pane${pane}`).classList.toggle('is-hidden', name !== key);
  }
  document.querySelectorAll('.tab, .nav-item').forEach((b) => b.classList.toggle('is-active', b.dataset.tab === name));

  const shootMode = name === 'cam';
  $('fab').classList.toggle('is-upload', !shootMode);
  $('fab').setAttribute('aria-label', t(shootMode ? 'action.shoot' : 'action.upload'));
  $('fabIcon').innerHTML = shootMode ? SHOOT_ICON : PLUS_ICON;
}

// Вызывается из i18n.js после смены языка: переводим всё, что собрано скриптом.
function onLanguageChanged() {
  tab(state.tab);
  $('camStart').textContent = t(stream ? 'action.camOff' : 'action.camOn');
  render();
}

$('btnLang').addEventListener('click', () => setLang(LANG === 'ru' ? 'en' : 'ru'));

document.querySelectorAll('.tab, .nav-item').forEach((b) => {
  b.addEventListener('click', () => tab(b.dataset.tab));
});

$('fab').addEventListener('click', () => {
  if (state.tab === 'cam') {
    if (isTouch && !stream) $('camInput').click();
    else shoot();
  } else {
    $('fileInput').click();
  }
});

// ── Обработчики ─────────────────────────────────────────────────────────────
$('camStart').addEventListener('click', () => (stream ? stopCam() : startCam()));
$('switchCam').addEventListener('click', switchCam);
$('mirror').addEventListener('click', () => { state.mirror = !state.mirror; syncMirror(); });
$('btnRefresh').addEventListener('click', async (e) => {
  const b = e.currentTarget;
  b.classList.add('spin');
  setTimeout(() => b.classList.remove('spin'), 600);
  await refresh({ markFresh: false });
  flash(t('job.refreshed'));
});
$('btnLink').addEventListener('click', () => $('sheet').classList.remove('is-hidden'));
$('sheetClose').addEventListener('click', () => $('sheet').classList.add('is-hidden'));
$('sheetCopy').addEventListener('click', () => copy(state.link || state.lan));
$('copyLink').addEventListener('click', () => copy(state.link || state.lan));
$('sheet').addEventListener('click', (e) => { if (e.target.id === 'sheet') $('sheet').classList.add('is-hidden'); });
$('viewerClose').addEventListener('click', closeViewer);
$('viewer').addEventListener('click', (e) => { if (e.target.id === 'viewer') closeViewer(); });

$('fileInput').addEventListener('change', (e) => { sendFiles(e.target.files); e.target.value = ''; });
$('camInput').addEventListener('change', (e) => { sendFiles(e.target.files); e.target.value = ''; });

// Перетаскивание на десктопе
let depth = 0;
document.addEventListener('dragenter', (e) => {
  e.preventDefault();
  depth++;
  document.body.style.outline = '2px dashed #fff';
  document.body.style.outlineOffset = '-10px';
});
document.addEventListener('dragover', (e) => e.preventDefault());
document.addEventListener('dragleave', () => { if (--depth <= 0) { depth = 0; document.body.style.outline = ''; } });
document.addEventListener('drop', (e) => {
  e.preventDefault();
  depth = 0;
  document.body.style.outline = '';
  sendFiles(e.dataTransfer.files);
});

// Вставка из буфера
document.addEventListener('paste', (e) => {
  const items = [...(e.clipboardData?.items || [])].filter((i) => i.kind === 'file');
  if (!items.length) return;
  e.preventDefault();
  const files = items.map((i, n) => {
    const f = i.getAsFile();
    if (!f) return null;
    const ext = (f.type.split('/')[1] || 'bin').replace('jpeg', 'jpg');
    return new File([f], `paste-${Date.now()}-${n}.${ext}`, { type: f.type });
  }).filter(Boolean);
  sendFiles(files);
});

document.addEventListener('keydown', (e) => {
  if (e.target.matches('input, textarea')) return;
  if (e.key === 'Escape') { closeViewer(); $('sheet').classList.add('is-hidden'); }
  if (e.key === 'v' || e.key === 'V') shoot();
  if (e.key === 'u' || e.key === 'U') $('fileInput').click();
});

// ── Старт ───────────────────────────────────────────────────────────────────
(async function init() {
  applyStatic();
  tab('cam');
  if (!window.isSecureContext) camNoteKey = 'cam.insecure';
  await refresh({ markFresh: false });
  if (!isTouch && window.isSecureContext) startCam();
  setInterval(() => refresh(), 3000);
})();
