import backend from './backend.js';
import { drawCard, drawQr } from './card.js';
import { plural } from './text.js';

const $ = (id) => document.getElementById(id);

function qrCanvas(text) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1200;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 1200, 1200);
  ctx.fillStyle = '#000';
  drawQr(ctx, text, 130, 130, 940); // the white margin is part of the code
  return canvas;
}

function save(canvas, filename) {
  canvas.toBlob((blob) => {
    const url = URL.createObjectURL(blob);
    Object.assign(document.createElement('a'), { href: url, download: filename }).click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  });
}

function button(text, onclick, className = '') {
  return Object.assign(document.createElement('button'), { type: 'button', textContent: text, onclick, className });
}

function item({ id, name, count, url }) {
  const page = `album.html#${id}`;
  url ??= new URL(page, location.href).href;
  const el = document.createElement('section');
  el.className = 'item';

  const preview = document.createElement('canvas');
  preview.setAttribute('role', 'img');
  preview.setAttribute('aria-label', `Kartica za stol za album ${name}`);
  drawCard(preview, { name, url, scale: 0.5 });
  const print = document.createElement('div');
  print.className = 'print';
  print.append(preview);

  const open = Object.assign(document.createElement('a'), { textContent: 'Otvori album', href: page, className: 'button primary' });
  const actions = document.createElement('div');
  actions.className = 'actions';
  actions.append(
    open,
    button('Kartica za tisak', async () => save(await drawCard(document.createElement('canvas'), { name, url }), `Kartica ${name}.png`)),
    button('Samo QR kod', () => save(qrCanvas(url), `QR ${name}.png`)),
  );
  if (count) {
    const label = 'Preuzmi sve slike';
    const all = button(label, async () => {
      all.disabled = true;
      $('error').textContent = '';
      try {
        await backend.downloadAll(id, name, (text) => (all.textContent = `Preuzimam ${text}`));
      } catch (err) {
        $('error').textContent = err.message;
      }
      all.disabled = false;
      all.textContent = label;
    });
    actions.append(all);
  }

  const details = document.createElement('div');
  details.append(
    Object.assign(document.createElement('h2'), { textContent: name }),
    Object.assign(document.createElement('p'), { textContent: count ? plural(count) : 'Još nema slika', className: 'soft' }),
    Object.assign(document.createElement('a'), { textContent: url, href: url, className: 'url' }),
    actions,
  );
  el.append(print, details);
  return el;
}

async function load() {
  try {
    const albums = await backend.listAlbums();
    $('login').hidden = true;
    $('create').hidden = false;
    $('albums').replaceChildren(...albums.map(item));
  } catch (err) {
    if (err.status === 401) $('login').hidden = false;
    // GitHub Pages without a database: albums are made in version 2.
    else if (err.status === 404) location.replace('https://vedranlugaric.github.io/web-album-v2/');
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
