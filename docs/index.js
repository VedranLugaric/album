import { drawCard } from './card.js';
import { plural } from './text.js';

const $ = (id) => document.getElementById(id);

// --- Header ---

const onScroll = () => $('header').classList.toggle('scrolled', scrollY > 24);
addEventListener('scroll', onScroll, { passive: true });
onScroll();

function openMenu(open) {
  $('header').classList.toggle('open', open);
  $('menu').setAttribute('aria-expanded', open);
}
$('menu').onclick = () => openMenu(!$('header').classList.contains('open'));
$('nav').addEventListener('click', (e) => { if (e.target.closest('a')) openMenu(false); });
addEventListener('keydown', (e) => { if (e.key === 'Escape') openMenu(false); });

// --- The card follows what the couple types ---

const url = new URL('album.html#primjer', location.href).href;
function draw() {
  const names = [$('first').value, $('second').value].map((s) => s.trim()).filter(Boolean);
  drawCard($('card'), { name: names.join(' i ') || 'Ana i Marko', url, scale: 0.5 });
}
$('names').addEventListener('input', draw);
$('names').addEventListener('submit', (e) => e.preventDefault());
draw();

// --- The album on the phone fills up once it is on screen ---

const tiles = [...document.querySelectorAll('.phone-grid img')].reverse(); // the oldest photo is last
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  for (const img of tiles) img.classList.add('waiting');
  new IntersectionObserver((entries, observer) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    observer.disconnect();
    tiles.forEach((img, i) => setTimeout(() => {
      img.classList.remove('waiting');
      $('phone-count').textContent = plural(i + 1);
    }, 400 + i * 450));
  }, { threshold: 0.35 }).observe($('phone'));
}
