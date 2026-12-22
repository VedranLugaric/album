// Backend for our own server (server.js). Same functions as backend-supabase.js.

export const sizes = ['thumb', 'view', 'original'];
export const loginNeedsEmail = false;

const api = (album) => `/api/albums/${album}`;
export const photoUrl = (album, id, size) => `${api(album)}/photos/${id}/${size}`;
export const downloadUrl = (album, id) => photoUrl(album, id, 'view');

async function call(url, options) {
  const res = await fetch(url, options);
  if (res.ok) return res.status === 200 ? res.json() : null;
  const { error } = await res.json().catch(() => ({}));
  throw Object.assign(new Error(error || 'Greška na serveru.'), { status: res.status });
}
const post = (url, body) =>
  call(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

export async function getAlbum(album) {
  try {
    return await call(api(album));
  } catch (err) {
    if (err.status === 404) return null;
    throw err;
  }
}
export const upload = (album, id, size, body) => call(photoUrl(album, id, size), { method: 'PUT', body });
export const deletePhoto = (album, id) => call(`${api(album)}/photos/${id}`, { method: 'DELETE' });

export const login = (_email, password) => post('/api/login', { password });
export const listAlbums = () => call('/api/albums');
export const createAlbum = (name) => post('/api/albums', { name });
export async function downloadAll(album) {
  location.href = `${api(album)}/zip`;
}
