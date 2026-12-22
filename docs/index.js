import backend from './backend.js';
import qrcode from './vendor/qrcode.js';

const $ = (id) => document.getElementById(id);

function qrCanvas(text) {
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  const margin = 4;
  const cell = Math.ceil(1200 / (n + 2 * margin));
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = cell * (n + 2 * margin);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#000';
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++)
      if (qr.isDark(y, x)) ctx.fillRect((x + margin) * cell, (y + margin) * cell, cell, cell);
  return canvas;
}

function link(text, href, props = {}) {
  return Object.assign(document.createElement('a'), { textContent: text, href, className: 'button', ...props });
}

function card({ id, name, count, url }) {
  const page = `album.html#${id}`;
  url ??= new URL(page, location.href).href;
  const el = document.createElement('section');
  el.className = 'card';
  const title = Object.assign(document.createElement('h2'), { textContent: name });
  const info = Object.assign(document.createElement('p'), { textContent: `Broj slika: ${count}`, className: 'soft' });
  const qr = Object.assign(new Image(), { src: qrCanvas(url).toDataURL(), alt: `QR kod za album ${name}` });
  const actions = document.createElement('div');
  actions.className = 'actions';
  actions.append(link('Otvori album', page), link('Preuzmi QR kod', qr.src, { download: `QR ${name}.png` }));
  if (count) {
    const label = 'Preuzmi sve slike';
    const all = Object.assign(document.createElement('button'), { type: 'button', textContent: label });
    all.onclick = async () => {
      all.disabled = true;
      $('error').textContent = '';
      try {
        await backend.downloadAll(id, name, (text) => (all.textContent = `Preuzimam ${text}`));
      } catch (err) {
        $('error').textContent = err.message;
      }
      all.disabled = false;
      all.textContent = label;
    };
    actions.append(all);
  }
  el.append(title, info, qr, link(url, url, { className: 'link' }), actions);
  return el;
}

async function load() {
  try {
    const albums = await backend.listAlbums();
    $('login').hidden = true;
    $('create').hidden = false;
    $('albums').replaceChildren(...albums.map(card));
  } catch (err) {
    if (err.status === 401) $('login').hidden = false;
    else $('error').textContent = err.status ? err.message : 'Nema veze sa serverom.';
  }
}

function onSubmit(form, action) {
  $(form).addEventListener('submit', async (e) => {
    e.preventDefault();
    $('error').textContent = '';
    try {
      await action();
      e.target.reset();
      await load();
    } catch (err) {
      $('error').textContent = err.status ? err.message : 'Nema veze sa serverom.';
    }
  });
}
onSubmit('login', () => backend.login($('email').value, $('password').value));
onSubmit('create', () => backend.createAlbum($('title').value));
$('email-field').hidden = !backend.loginNeedsEmail;
$('email').required = backend.loginNeedsEmail;
load();
