/** Street-name matching deliberately ignores house numbers and administrative context. */
export function streetSearchTerm(value: string) {
  return value
    .split(',')[0]
    .trim()
    .replace(/^\s*(?:jln|jl)(?:\.\s*|\s+)/i, 'Jalan ')
    .replace(/\b(?:no(?:mor)?|km|rt|rw)\.?\s*[:.]?\s*\d.*$/i, '')
    .replace(/\s+#?\d+[a-z]?\s*$/i, '')
    .trim();
}
function words(value: string) {
  return streetSearchTerm(value)
    .toLocaleLowerCase('id-ID')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\b(?:jalan|gang|gg)\b/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}
function similarity(a: string, b: string) {
  if (a === b) return 1;
  if (a.length >= 3 && b.startsWith(a)) return 0.9;
  if (Math.min(a.length, b.length) < 5) return 0;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++)
      next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  const score = 1 - row[b.length] / Math.max(a.length, b.length);
  return score >= 0.75 ? score : 0;
}
export function streetMatchScore(query: string, candidate: string) {
  const wanted = words(query),
    found = words(candidate);
  if (!wanted.length || !found.length) return 0;
  const score =
    wanted.reduce(
      (sum, word) => sum + Math.max(...found.map((other) => similarity(word, other))),
      0,
    ) / wanted.length;
  return score - Math.max(0, found.length - wanted.length) * 0.025;
}
export function streetSearchParts(value: string) {
  const segments = value
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
  const typed = segments[0] || '';
  const house = /\b(?:no(?:mor)?|km|rt|rw)\.?\s*[:.]?\s*\d+[a-z]?(?:[-/]\d+[a-z]?)?/i.exec(typed);
  const area =
    (house ? typed.slice(house.index + house[0].length).trim() : '') ||
    (segments.length > 2 ? segments.slice(1, -1).join(' ') : '');
  const context = area || (segments.length > 1 ? segments.at(-1)! : '');
  const road = streetSearchTerm(typed);
  return { road, area, context, query: [road, context].filter(Boolean).join(' ') };
}
export function streetAreaMatches(area: string, locations: (string | undefined)[]) {
  const normalize = (text: string) =>
    text
      .toLocaleLowerCase('id-ID')
      .replace(/\b(?:kota|kabupaten|kecamatan|kab|kec)\b/g, ' ')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  const wanted = normalize(area);
  return (
    !!wanted &&
    locations.some((location) => {
      const actual = normalize(location || '');
      return (
        actual &&
        (wanted === actual ||
          (' ' + wanted + ' ').includes(' ' + actual + ' ') ||
          (' ' + actual + ' ').includes(' ' + wanted + ' '))
      );
    })
  );
}
