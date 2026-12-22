// 1 slika, 2 slike, 5 slika, 21 slika
export function plural(n) {
  if ([2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100)) return `${n} slike`;
  return `${n} slika`;
}

// "Ana i Marko" -> ["Ana", "i", "Marko"]; a title without a connector stays in one piece.
export function splitNames(name) {
  const m = /^(.+?)\s+(i|&|\+)\s+(.+)$/i.exec(name.trim());
  return m ? m.slice(1) : [name.trim()];
}
