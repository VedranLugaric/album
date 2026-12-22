import real from './backend.js';
import * as demo from './backend-demo.js';
import { plural, splitNames } from './text.js';

const $ = (id) => document.getElementById(id);
const albumId = location.hash.slice(1);
const backend = albumId === 'primjer' ? demo : real;
$('note').hidden = backend !== demo;
addEventListener('hashchange', () => location.reload());
const src = (id, size) => backend.photoUrl(albumId, id, size);
let photos = [];
let current = null;
let title = null;
const script = (text) => Object.assign(document.createElement('em'), { textContent: text });

// --- Gallery ---

async function refresh() {
  const album = await backend.getAlbum(albumId);
  if (!album) {
    $('greeting').hidden = true;
    $('name').textContent = 'Album ne postoji';
    $('count').textContent = 'Provjerite poveznicu ili ponovno skenirajte QR kod.';
    return false;
  }
  photos = album.photos;
  if (title !== album.name) {
    document.title = title = album.name;
    const [first, link, second] = splitNames(album.name);
    $('name').replaceChildren(first, ...(second ? [' ', script(link), ` ${second}`] : []));
  }
  $('count').textContent = photos.length ? plural(photos.length) : '';
  $('empty').hidden = photos.length > 0;
  $('bar').hidden = false;
  $('remove').hidden = !album.admin;

  // Reuse existing tiles so polling does not make the page flicker or lose focus.
  const tiles = new Map([...$('grid').children].map((el) => [el.dataset.id, el]));
  const wanted = new Set(photos);
  for (const [id, el] of tiles) if (!wanted.has(id)) el.remove();
  photos.forEach((id, i) => {
    let el = tiles.get(id);
    if (!el) {
      el = document.createElement('button');
      el.type = 'button';
      el.dataset.id = id;
      const img = new Image();
      img.loading = 'lazy';
      img.decoding = 'async';
      img.alt = 'Otvori sliku';
      img.src = src(id, 'thumb');
      el.append(img);
    }
    if ($('grid').children[i] !== el) $('grid').insertBefore(el, $('grid').children[i] ?? null);
  });
  return true;
}

async function poll() {
  let exists = true;
  try {
    if (!document.hidden || $('bar').hidden) exists = await refresh();
  } catch {
    if ($('bar').hidden) $('name').textContent = 'Nema veze, pokušavam ponovno…';
  }
  if (exists) setTimeout(poll, 15000 + Math.random() * 10000); // spread out so guests don't all ask at once
}
poll();
addEventListener('visibilitychange', () => { if (!document.hidden) refresh().catch(() => {}); });

// --- Viewer ---

function show(id) {
  current = id;
  const i = photos.indexOf(id);
  $('photo').src = src(id, 'view');
  $('photo').alt = `Slika ${i + 1} od ${photos.length}`;
  $('position').textContent = `${i + 1} / ${photos.length}`;
  $('save').download = `vjencanje-${id.slice(0, 8)}.jpg`;
  $('save').href = backend.downloadUrl(albumId, id, $('save').download);
  $('prev').disabled = i <= 0;
  $('next').disabled = i === photos.length - 1;
}
function step(by) {
  const id = photos[photos.indexOf(current) + by];
  if (id) show(id);
}
$('grid').addEventListener('click', (e) => {
  const tile = e.target.closest('button');
  if (!tile) return;
  show(tile.dataset.id);
  $('viewer').showModal();
  history.pushState({ viewer: true }, ''); // so the phone's Back button closes the photo, not the album
});
const close = () => history.back();
addEventListener('popstate', () => {
  $('viewer').close();
  $('photo').removeAttribute('src');
});
$('viewer').addEventListener('cancel', (e) => { e.preventDefault(); close(); });
$('close').onclick = close;
$('prev').onclick = () => step(-1);
$('next').onclick = () => step(1);
$('viewer').addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft') step(-1);
  if (e.key === 'ArrowRight') step(1);
});
let touch = null;
$('photo').addEventListener('touchstart', (e) => {
  touch = e.touches.length === 1 && (window.visualViewport?.scale ?? 1) === 1 ? e.touches[0] : null;
}, { passive: true });
$('photo').addEventListener('touchend', (e) => {
  if (!touch) return;
  const dx = e.changedTouches[0].clientX - touch.clientX;
  const dy = e.changedTouches[0].clientY - touch.clientY;
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) step(dx < 0 ? 1 : -1);
  touch = null;
});
$('remove').onclick = async () => {
  if (!confirm('Trajno obrisati ovu sliku?')) return;
  try {
    await backend.deletePhoto(albumId, current);
  } catch {
    return alert('Brisanje nije uspjelo. Prijavite se ponovno na stranici organizatora.');
  }
  close();
  await refresh();
};

// --- Upload ---

const queue = [];
let failed = [];
let running = false;
let total = 0;
let sent = 0;

// randomUUID is missing on plain http, which is how the app is tried out on a home network.
const newId = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');

async function toJpeg(img, max, quality) {
  const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((done) => canvas.toBlob(done, 'image/jpeg', quality));
  canvas.width = canvas.height = 0; // iOS frees canvas memory late otherwise
  if (!blob) throw new Error('Slika se ne može obraditi.');
  return blob;
}

// Resizing on the phone keeps the server idle when everyone uploads at once.
async function previews(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode().catch(() => {
      throw Object.assign(new Error('Ovaj format slike nije podržan.'), { permanent: true });
    });
    return { thumb: await toJpeg(img, 480, 0.72), view: await toJpeg(img, 2048, 0.8), original: file };
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function put(id, size, body) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await backend.upload(albumId, id, size, body);
    } catch (err) {
      if (!err.status) err.message = 'Veza je prekinuta.';
      err.permanent = [413, 415].includes(err.status);
      const worthRetrying = !err.status || err.status === 429 || (err.status >= 500 && err.status !== 507);
      if (!worthRetrying || attempt === 3) throw err;
    }
    await new Promise((done) => setTimeout(done, 1000 * 2 ** attempt * (0.5 + Math.random())));
  }
}

async function send(item) {
  const versions = await previews(item.file);
  for (const size of backend.sizes) await put(item.id, size, versions[size]); // the last one publishes the photo
}

function render() {
  $('progress').hidden = !running;
  $('progress').max = total;
  $('progress').value = sent;
  $('status').hidden = false;
  if (running) {
    $('status').textContent = `Šaljem ${Math.min(sent + 1, total)} od ${total}. Ne zatvarajte stranicu.`;
    return;
  }
  const ok = total - failed.length;
  $('status').replaceChildren(...(ok ? [script('Hvala!'), ` Dodano: ${plural(ok)}.`] : []));
  if (!failed.length) return;
  const line = document.createElement('p');
  line.className = 'error';
  line.textContent = `Nije poslano: ${plural(failed.length)}. ${failed[0].error}`;
  $('status').append(line);
  if (failed.some((f) => !f.permanent)) {
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.textContent = 'Pokušaj ponovno';
    retry.onclick = () => enqueue(failed.filter((f) => !f.permanent));
    $('status').append(retry);
  }
}

async function enqueue(items) {
  queue.push(...items);
  if (running) {
    total += items.length;
    return render();
  }
  running = true;
  total = items.length;
  sent = 0;
  failed = [];
  render();
  const lock = await navigator.wakeLock?.request('screen').catch(() => null);
  while (queue.length) {
    const item = queue.shift();
    try {
      await send(item);
    } catch (err) {
      failed.push({ ...item, error: err.message, permanent: err.permanent });
    }
    sent++;
    render();
  }
  running = false;
  lock?.release().catch(() => {});
  render();
  refresh().catch(() => {});
}

$('files').addEventListener('change', (e) => {
  const items = [...e.target.files].map((file) => ({ id: newId(), file }));
  e.target.value = '';
  if (items.length) enqueue(items);
});
addEventListener('beforeunload', (e) => { if (running) e.preventDefault(); });
