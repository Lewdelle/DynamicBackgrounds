// Höchste id plus eins, nicht Anzahl plus eins, sonst wird ein Bild überschrieben.
function naechsteId(liste) {
  let hoechste = 0;
  for (const e of liste || []) {
    const n = Number(e?.id);
    if (Number.isFinite(n) && n > hoechste) hoechste = n;
  }
  return hoechste + 1;
}

function reihenfolgeVon(e) {
  return Number.isFinite(e?.order) ? e.order : (e?.id ?? 0);
}

function naechsteReihenfolge(liste) {
  let hoechste = 0;
  for (const e of liste || []) hoechste = Math.max(hoechste, reihenfolgeVon(e));
  return hoechste + 1;
}

function vergleicheKategorien(a, b) {
  if (a === b) return 0;
  if (a === FALLBACK_CATEGORY) return 1;
  if (b === FALLBACK_CATEGORY) return -1;
  return a.localeCompare(b, undefined, { sensitivity: 'base' });
}

function vergleicheNachKategorie(a, b) {
  const ka = a.category || FALLBACK_CATEGORY;
  const kb = b.category || FALLBACK_CATEGORY;
  const k = vergleicheKategorien(ka, kb);
  return k !== 0 ? k : (reihenfolgeVon(a) - reihenfolgeVon(b) || (a.id ?? 0) - (b.id ?? 0));
}

function diashowKategorien(slideshow) {
  const f = slideshow?.categoryFilters;
  if (Array.isArray(f) && f.length) return f;
  return slideshow?.categoryFilter ? [slideshow.categoryFilter] : [];
}

function diashowBilder(images, slideshow, gesperrt) {
  let pool = images || [];
  if (gesperrt) pool = pool.filter(i => !gesperrt(i.category || FALLBACK_CATEGORY));
  if (slideshow?.favoritesOnly) {
    const favs = pool.filter(i => i.favorite);
    if (favs.length) pool = favs;
  }
  const kategorien = diashowKategorien(slideshow);
  if (kategorien.length) pool = pool.filter(i => kategorien.includes(i.category || FALLBACK_CATEGORY));
  return pool.slice().sort(vergleicheNachKategorie);
}

function waehleNaechstes(pool, shuffle, zufall = Math.random) {
  if (pool.length === 0) return null;
  const current = pool.findIndex((bild) => bild.selected);
  if (!shuffle) return pool[(current + 1) % pool.length];
  if (current < 0) return pool[Math.floor(zufall() * pool.length)];
  if (pool.length === 1) return pool[0];
  const pick = Math.floor(zufall() * (pool.length - 1));
  return pool[pick < current ? pick : pick + 1];
}

function naechstesBild(pool, runde, aktuelleId, zufall = Math.random) {
  if (!pool.length) return { bild: null, runde };
  const gezeigt = new Set(runde);
  const offen = pool.filter(bild => !gezeigt.has(bild.uid));
  const kandidaten = (offen.length ? offen : pool).filter(bild => bild.id !== aktuelleId);
  const wahl = kandidaten.length ? kandidaten : pool.filter(bild => bild.id !== aktuelleId);
  const bild = wahl.length ? wahl[Math.floor(zufall() * wahl.length)] : pool[0];
  if (!offen.length) {
    for (const sichtbar of pool) gezeigt.delete(sichtbar.uid);
  }
  if (istBildUid(bild.uid)) gezeigt.add(bild.uid);
  return { bild, runde: [...gezeigt] };
}

const MAX_RUNDEN = 30;

function rundenSchluessel(slideshow) {
  const kategorien = diashowKategorien(slideshow).filter(k => typeof k === 'string' && k);
  return JSON.stringify([!!slideshow?.favoritesOnly, [...new Set(kategorien)].sort()]);
}

function gueltigerRundenschluessel(schluessel) {
  try {
    const teile = JSON.parse(schluessel);
    if (!Array.isArray(teile) || teile.length !== 2) return false;
    const [favoritesOnly, categoryFilters] = teile;
    return Array.isArray(categoryFilters) && rundenSchluessel({ favoritesOnly, categoryFilters }) === schluessel;
  } catch (e) {
    return false;
  }
}

function bereinigeAblauf(daten) {
  const ablauf = { v: 1, runden: {} };
  if (daten?.v !== 1) return ablauf;
  if (istBildUid(daten.basis)) ablauf.basis = daten.basis;
  const runden = Object.entries(daten.runden || {}).filter(([k, runde]) => Array.isArray(runde) && gueltigerRundenschluessel(k));
  for (const [k, runde] of runden.slice(-MAX_RUNDEN)) ablauf.runden[k] = [...new Set(runde.filter(istBildUid))];
  return ablauf;
}

function mitKategorienFilter(slideshow, kategorien) {
  return { ...slideshow, categoryFilters: kategorien, categoryFilter: kategorien.length === 1 ? kategorien[0] : null };
}

function ladeVor(liste, gemerkt) {
  let abgebrochen = false, idx = 0;
  const einplanen = fn => ('requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 500 }) : setTimeout(fn, 50));
  const lauf = () => {
    if (abgebrochen) return;
    const ende = Math.min(idx + 6, liste.length);
    for (; idx < ende; idx++) {
      const it = liste[idx];
      const fertig = () => { if (!abgebrochen) gemerkt.add(it.id); };
      try {
        const img = new Image();
        img.src = it.src;
        if (img.decode) img.decode().then(fertig, fertig);
        else img.onload = fertig;
      } catch (e) { }
    }
    if (idx < liste.length) einplanen(lauf);
  };
  if (liste.length) einplanen(lauf);
  return () => { abgebrochen = true; };
}

const IMAGE_FORMATS = [
  { mime: 'image/avif', label: 'AVIF', extensions: ['avif'] },
  { mime: 'image/bmp', label: 'BMP', extensions: ['bmp', 'dib', 'rle'] },
  { mime: 'image/gif', label: 'GIF', extensions: ['gif'] },
  { mime: 'image/jpeg', label: 'JPEG', extensions: ['jpg', 'jpeg', 'jpe', 'jif', 'jfif', 'exif', 'pjpeg', 'pjp'] },
  { mime: 'image/png', label: 'PNG', extensions: ['png', 'apng'] },
  { mime: 'image/svg+xml', label: 'SVG', extensions: ['svg'] },
  { mime: 'image/webp', label: 'WebP', extensions: ['webp'] },
  { mime: 'image/x-icon', label: 'ICO', extensions: ['ico'] },
];
const EXTENSIONS = IMAGE_FORMATS.flatMap((format) => format.extensions);
const SUPPORTED_NAME = new RegExp(`\\.(?:${EXTENSIONS.join('|')})$`, 'i');
const STRIPPABLE_EXTENSION = new RegExp(`\\.(?:${[...EXTENSIONS, 'heic'].join('|')})$`, 'i');
const UPLOAD_FILTERS = [
  { name: 'All supported images', extensions: [...EXTENSIONS] },
  ...IMAGE_FORMATS.map(({ label, extensions }) => ({ name: `${label} images`, extensions: [...extensions] })),
];
const isSupportedImageName = (name) => SUPPORTED_NAME.test(name);
const stripImageExtension = (name) => name.replace(STRIPPABLE_EXTENSION, '');
const formatName = (mime) => IMAGE_FORMATS.find((format) => format.mime === mime)?.label ?? '';
function exportDateiname(item, endung) {
  const roh = String(item?.origName || item?.image?.name || item?.name || '');
  const stamm = stripImageExtension(roh.replace(/[\\/]/g, '_')).replace(/[:*?"<>|\x00-\x1f]/g, '_').trim().slice(0, 200).trim();
  const name = /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(stamm) ? '_' + stamm : stamm;
  return (name || 'background_' + item?.id) + '.' + endung;
}

function eindeutigerName(name, benutzt) {
  const schluessel = n => n.toLowerCase();
  let ergebnis = name;
  if (benutzt.has(schluessel(ergebnis))) {
    const punkt = name.lastIndexOf('.');
    const stamm = punkt > name.lastIndexOf('/') + 1 ? name.slice(0, punkt) : name;
    const endung = stamm === name ? '' : name.slice(punkt);
    let n = 2;
    while (benutzt.has(schluessel(`${stamm} (${n})${endung}`))) n++;
    ergebnis = `${stamm} (${n})${endung}`;
  }
  benutzt.add(schluessel(ergebnis));
  return ergebnis;
}

function fuerDatenbank(item) {
  const out = {};
  for (const k of Object.keys(item)) {
    if (k === 'src' || k.charAt(0) === '_') continue;
    out[k] = item[k];
  }
  return out;
}

function gleicheFelder(a, b) {
  const ka = Object.keys(a);
  if (ka.length !== Object.keys(b).length) return false;
  return ka.every(k => a[k] === b[k]);
}

const istBildUid = uid => typeof uid === 'string' && /^[a-f0-9]{32}$/.test(uid);
const neueBildUid = () => crypto.randomUUID().replace(/-/g, '');

const BILD_SICHERUNGSFELDER = ['uid', 'titel', 'fokusX', 'fokusY', 'dunkel'];
const BILD_TITEL_MAX = 120;
const bildOriginalname = bild => bild.origName || bild.image?.name || bild.name || `Image ${bild.id}`;
const bildName = bild => (typeof bild.titel === 'string' && bild.titel.trim()) || bildOriginalname(bild);
const bildKategorie = bild => bild.category || FALLBACK_CATEGORY;

function bildSuchmuster(text) {
  const wort = text.trim();
  return wort ? new RegExp('(' + wort.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'iu') : null;
}

function sucheBilder(bilder, muster) {
  return muster ? bilder.filter(bild => [bildName(bild), bildOriginalname(bild), bildKategorie(bild)].some(text => muster.test(text))) : bilder;
}

function bearbeiteBildfelder(bild, aenderungen) {
  if (Object.hasOwn(aenderungen, 'titel') && (typeof aenderungen.titel !== 'string' || aenderungen.titel.length > BILD_TITEL_MAX)) {
    throw new Error('Invalid image name.');
  }
  const ergebnis = { ...bild };
  const werte = bildZusatzfelder(aenderungen);
  for (const feld of ['titel', 'fokusX', 'fokusY', 'dunkel']) {
    if (!Object.hasOwn(aenderungen, feld)) continue;
    if (Object.hasOwn(werte, feld)) ergebnis[feld] = feld === 'titel' ? werte[feld].trim() : werte[feld];
    else if (feld === 'titel' || aenderungen[feld] === undefined) delete ergebnis[feld];
    else throw new Error('Invalid image adjustment.');
  }
  return ergebnis;
}

function bildZusatzfelder(bild) {
  const felder = {};
  if (istBildUid(bild.uid)) felder.uid = bild.uid;
  if (typeof bild.titel === 'string' && bild.titel.trim()) felder.titel = bild.titel.slice(0, BILD_TITEL_MAX);
  for (const [name, max] of [['fokusX', 100], ['fokusY', 100], ['dunkel', 1]]) {
    const wert = bild[name];
    if (Number.isFinite(wert) && wert >= 0 && wert <= max) felder[name] = wert;
  }
  return felder;
}

// Gelöscht wird nur, was ausdrücklich als gelöscht gemerkt ist.
function planeSchreiben(liste, basis, geloescht) {
  const puts = [];
  for (const item of liste || []) {
    if (!item || item.id == null || geloescht.has(item.id)) continue;
    const abbild = fuerDatenbank(item);
    const alt = basis.get(item.id);
    if (istBildUid(alt?.uid)) abbild.uid = alt.uid;
    if (!alt || !gleicheFelder(alt, abbild)) puts.push({ abbild, alt });
  }
  return { puts, loeschIds: [...geloescht] };
}

const SICHERUNGS_FELDER = ['image', 'category', 'favorite', 'order', 'origName', 'origSize', 'origHash', ...BILD_SICHERUNGSFELDER];
function betrifftSicherung(puts, loeschIds) {
  return loeschIds.length > 0 || puts.some(p => !p.alt || SICHERUNGS_FELDER.some(k => p.alt[k] !== p.abbild[k]));
}

function migriereSammlung(records, { standard = false } = {}) {
  const geaendert = new Set();
  const ohne = records.filter(r => !Number.isFinite(r.order)).sort((a, b) => (a.id ?? 0) - (b.id ?? 0));
  if (ohne.length) {
    let n = 0;
    for (const r of records) if (Number.isFinite(r.order)) n = Math.max(n, r.order);
    for (const r of ohne) { r.order = ++n; geaendert.add(r); }
  }
  let verschoben = 0;
  if (standard) {
    for (const r of records) {
      if (r.category === LEGACY_FALLBACK_CATEGORY) { r.category = FALLBACK_CATEGORY; geaendert.add(r); verschoben++; }
    }
  }
  return { geaendert: [...geaendert], verschoben };
}

const BILD_ENDUNGEN = {
  'image/png': 'png', 'image/jpeg': 'jpg', 'image/bmp': 'bmp', 'image/gif': 'gif', 'image/avif': 'avif',
  'image/webp': 'webp', 'image/svg+xml': 'svg', 'image/x-icon': 'ico'
};
function endungFuer(mime) {
  return BILD_ENDUNGEN[mime] || 'bin';
}
const bildDateiName = e => e.hash + '.' + e.ext;

function planeSicherung({ neuerStand, staende, vorhandeneBilder, max }) {
  const alle = [...staende, neuerStand];
  // Bei weniger als der Hälfte der Bilder ging wohl etwas verloren.
  const groesster = staende.reduce((g, s) => !g || s.images.length >= g.images.length ? s : g, null);
  const geschuetzt = groesster && neuerStand.images.length * 2 < groesster.images.length ? groesster : null;
  const loescheStaende = staende.filter(s => s !== geschuetzt).slice(0, Math.max(0, alle.length - max)).map(s => s.datei);
  const behalten = alle.filter(s => !loescheStaende.includes(s.datei));
  const gebraucht = new Set();
  for (const s of behalten) for (const i of s.images) gebraucht.add(bildDateiName(i));
  const schreibeBilder = [...new Set(neuerStand.images.map(bildDateiName))].filter(n => !vorhandeneBilder.has(n));
  const loescheBilder = [...vorhandeneBilder].filter(n => !gebraucht.has(n));
  return { behalten: behalten.map(s => s.datei), loescheStaende, schreibeBilder, loescheBilder };
}

function standPasst(stand, eintraege, kategorien, { ohneUid = false } = {}) {
  if (!stand || !Array.isArray(stand.images) || stand.images.length !== eintraege.length) return false;
  if ([...(stand.categories || [])].sort().join('\n') !== [...kategorien].sort().join('\n')) return false;
  return eintraege.every((e, i) => {
    const s = stand.images[i];
    return !!s && s.hash === e.hash && s.name === e.name && s.origSize === e.origSize && s.origHash === e.origHash
      && s.category === e.category && !!s.favorite === e.favorite && s.order === e.order
      && BILD_SICHERUNGSFELDER.every(k => (ohneUid && k === 'uid') || s[k] === e[k]);
  });
}

function beschreibeSpeicherfehler(err) {
  const name = err?.name || '';
  const text = String(err?.message || err || 'unknown error');
  if (name === 'QuotaExceededError' || /quota/i.test(text))
    return { art: 'voll', text: 'Could not save the images: the storage is full. Free up disk space and try again.' };
  if (name === 'BlockedError')
    return { art: 'blockiert', text: 'Could not save the images: the database is blocked by another connection. Restart Discord and try again.' };
  if (name === 'TimeoutError')
    return { art: 'zeit', text: 'Could not save the images: the database did not respond in time. Restart Discord and try again.' };
  if (name === 'DatabaseRecreated' || name === 'NotFoundError')
    return { art: 'fehlt', text: 'The image database is missing or was recreated, so nothing was saved. Restart Discord, then use "Restore backup" in the manager menu.' };
  return { art: 'sonst', text: 'Could not save the images: ' + text };
}

const legacyTransitionMap = {
  flip:     { type: 'spin' },
  svgwipe:  { type: 'wipe' },
  cube:     { type: 'spin' },
  focus:    { type: 'blur' },
  pixelate: { type: 'zoom' },
  particle: { type: 'fade' },
  kenburns: { type: 'fade', ambient: 'kenburns' },
  parallax: { type: 'fade', ambient: 'drift' },
  glitch:   { type: 'fade', ambient: 'glitch' },
  film:     { type: 'fade', ambient: 'grain' }
};

function migrateTransition(transition) {
  const t = { ...(transition || {}) };
  if (!t.ambient) t.ambient = 'none';
  const mapped = typeof t.type === 'string' && Object.hasOwn(legacyTransitionMap, t.type) ? legacyTransitionMap[t.type] : null;
  if (mapped) {
    t.type = mapped.type;
    if (mapped.ambient && t.ambient === 'none') t.ambient = mapped.ambient;
  }
  if (typeof t.ambientSpeed !== 'number' || !isFinite(t.ambientSpeed)) t.ambientSpeed = 100;
  t.ambientSpeed = Math.min(600, Math.max(10, t.ambientSpeed));
  if (typeof t.type !== 'string' || !Object.hasOwn(transitionTypes, t.type)) t.type = 'fade';
  if (typeof t.ambient !== 'string' || !Object.hasOwn(ambientTypes, t.ambient)) t.ambient = 'none';
  return t;
}

