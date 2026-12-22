// The sample album linked from the landing page. Nothing is sent anywhere: added photos stay on the visitor's device.

export const sizes = ['thumb', 'view'];

const ready = ['lights', 'cake', 'confetti', 'disco', 'flutes', 'lights2', 'cake2', 'candles', 'toast', 'setting', 'bouquet', 'rings']; // newest first
const added = [];
const local = new Map();
let arrived = 9;

export const photoUrl = (_album, id, size) =>
  local.get(id)?.[size] ?? (size === 'thumb' ? `img/${id}-s.webp` : `img/${id}.jpg`);
export const downloadUrl = (album, id) => photoUrl(album, id, 'view');

// Every refresh brings one more photo, as it would during the wedding.
export const getAlbum = async () => ({ name: 'Ana i Marko', photos: [...added, ...ready.slice(-arrived++)], admin: false });

export async function upload(_album, id, size, blob) {
  local.set(id, { ...local.get(id), [size]: URL.createObjectURL(blob) });
  if (size === 'view') added.unshift(id);
}
