const IMAGE_HEAD_BYTES = 8192;

const matches = (bytes, offset, signature) =>
  bytes.length >= offset + signature.length &&
  [...signature].every((char, i) => bytes[offset + i] === char.charCodeAt(0));

const isBinaryByte = (byte) =>
  byte <= 0x08 || byte === 0x0b || (byte >= 0x0e && byte <= 0x1a) || (byte >= 0x1c && byte <= 0x1f);

const hasBinaryByte = (bytes, start, end) => bytes.subarray(start, end).some(isBinaryByte);

const readUint32 = (bytes, offset, littleEndian) =>
  new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(offset, littleEndian);

const DIB_HEADER_SIZES = [12, 16, 40, 52, 56, 64, 108, 124];

const isBmp = (bytes) => bytes.length >= 14 && matches(bytes, 0, 'BM')
  && (readUint32(bytes, 6, true) === 0 || (bytes.length >= 18 && DIB_HEADER_SIZES.includes(readUint32(bytes, 14, true))));

const hatAvifMarke = (bytes, ...marken) => {
  if (bytes.length < 16 || !matches(bytes, 4, 'ftyp')) return false;
  let size = readUint32(bytes, 0, false);
  let start = 8;
  if (size === 1) {
    size = readUint32(bytes, 8, false) * 2 ** 32 + readUint32(bytes, 12, false);
    start = 16;
  } else if (size === 0) {
    size = bytes.length;
  }
  if (size > IMAGE_HEAD_BYTES) return false;
  const end = Math.min(size, bytes.length);
  for (let offset = start; offset + 4 <= end; offset += offset === start ? 8 : 4) {
    if (marken.some(marke => matches(bytes, offset, marke))) return true;
  }
  return false;
};

function svgVorspann(kopf) {
  const kodierung = kopf[0] === 0xff && kopf[1] === 0xfe ? 'utf-16le'
    : kopf[0] === 0xfe && kopf[1] === 0xff ? 'utf-16be' : 'utf-8';
  const decoder = new TextDecoder(kodierung);
  const space = /\s*/y;
  const doctype = /<!DOCTYPE\s/y;
  const name = /(?:svg:)?svg(?=[\s[>])/y;
  const svg = /<(?:svg:)?svg[\s/>]/y;
  const begrenzer = /['"<>\[\]]/g;
  let rest = '', ende = '', bereich = 'root', tiefe = 0;
  return (bytes, fertig) => {
    const text = rest + decoder.decode(bytes, { stream: !fertig });
    let i = 0;
    rest = '';
    while (i < text.length) {
      if (ende) {
        const treffer = text.indexOf(ende, i);
        if (treffer < 0) {
          rest = text.slice(Math.max(i, text.length - ende.length + 1));
          break;
        }
        i = treffer + ende.length;
        ende = '';
        continue;
      }
      if (bereich === 'doctype') {
        begrenzer.lastIndex = i;
        const zeichen = begrenzer.exec(text);
        if (!zeichen) break;
        i = zeichen.index;
        if (!fertig && text[i] === '<' && text.length - i < 4) {
          rest = text.slice(i);
          break;
        }
      } else {
        space.lastIndex = i;
        space.exec(text);
        i = space.lastIndex;
        if (!fertig && text.length - i < 10) {
          rest = text.slice(i);
          break;
        }
      }
      if (bereich === 'name') {
        name.lastIndex = i;
        if (!name.test(text)) return false;
        bereich = 'doctype';
        i = name.lastIndex;
      } else if (text.startsWith('<!--', i)) {
        i += 4;
        ende = '-->';
      } else if (text.startsWith('<?', i)) {
        i += 2;
        ende = '?>';
      } else if (bereich === 'doctype') {
        const zeichen = text[i++];
        if (zeichen === '"' || zeichen === "'") ende = zeichen;
        else if (zeichen === '[') tiefe++;
        else if (zeichen === ']') tiefe--;
        else if (zeichen === '>' && tiefe === 0) bereich = 'root';
      } else {
        doctype.lastIndex = i;
        if (!doctype.test(text)) {
          svg.lastIndex = i;
          return svg.test(text);
        }
        i = doctype.lastIndex;
        bereich = 'name';
      }
    }
    return fertig ? false : null;
  };
}

const detectImageType = (input) => {
  const bytes = input.subarray(0, IMAGE_HEAD_BYTES);
  if (matches(bytes, 0, '\x89PNG\r\n\x1a\n')) return 'image/png';
  if (matches(bytes, 0, '\xff\xd8\xff')) return 'image/jpeg';
  if ((matches(bytes, 0, 'GIF87a') || matches(bytes, 0, 'GIF89a')) && bytes.length >= 13 && hasBinaryByte(bytes, 6, 13)) {
    return 'image/gif';
  }
  if (matches(bytes, 0, 'RIFF') && matches(bytes, 8, 'WEBPVP') && hasBinaryByte(bytes, 4, 8)) return 'image/webp';
  if (bytes.length >= 6 && matches(bytes, 0, '\0\0\x01\0') && (bytes[4] || bytes[5])) {
    return 'image/x-icon';
  }
  if (isBmp(bytes)) return 'image/bmp';
  if (hatAvifMarke(bytes, 'avif', 'avis')) return 'image/avif';
  if (svgVorspann(bytes)(bytes, true)) return 'image/svg+xml';
  return '';
};

// Eigener ZIP-Schreiber, weil die BD-Richtlinien nachgeladene Bibliotheken verbieten.

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes, bisher = 0) {
  let c = bisher ^ 0xFFFFFFFF;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

function createZipBlob(entries, maxBytes = ZIP_MAX_BYTES) {
  const encoder = new TextEncoder();
  if (entries.length > ZIP_MAX_EINTRAEGE) throw new Error('A ZIP file without ZIP64 holds at most ' + ZIP_MAX_EINTRAEGE + ' entries');
  const vorlagen = entries.map(({ name, data, crc }) => {
    const nameBytes = encoder.encode(name);
    const size = data instanceof Blob ? data.size : data.length;
    if (nameBytes.length > 0xFFFF || size > ZIP_MAX_BYTES) throw new Error('The ZIP contains an entry that exceeds the format limits');
    return { nameBytes, data, size, crc };
  });
  const centralSize = vorlagen.reduce((sum, { nameBytes }) => sum + 46 + nameBytes.length, 0);
  const totalSize = vorlagen.reduce((sum, { size, nameBytes }) => sum + 30 + nameBytes.length + size, 22 + centralSize);
  if (totalSize > maxBytes) throw new Error('The export is larger than the ZIP size limit');

  const parts = [];
  const central = [];
  let offset = 0;

  const now = new Date();
  const dosTime = ((now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() / 2)) & 0xFFFF;
  const dosDate = (((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate()) & 0xFFFF;

  for (const { nameBytes, data, size, crc } of vorlagen) {
    if (data instanceof Blob && (!Number.isInteger(crc) || crc < 0 || crc > 0xFFFFFFFF)) throw new Error('A ZIP Blob requires its CRC-32');
    const checksum = crc ?? crc32(data);

    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x0800, true);
    local.setUint16(8, 0, true);
    local.setUint16(10, dosTime, true);
    local.setUint16(12, dosDate, true);
    local.setUint32(14, checksum, true);
    local.setUint32(18, size, true);
    local.setUint32(22, size, true);
    local.setUint16(26, nameBytes.length, true);
    local.setUint16(28, 0, true);

    parts.push(new Uint8Array(local.buffer), nameBytes, data);

    const dir = new DataView(new ArrayBuffer(46));
    dir.setUint32(0, 0x02014b50, true);
    dir.setUint16(4, 20, true);
    dir.setUint16(6, 20, true);
    dir.setUint16(8, 0x0800, true);
    dir.setUint16(10, 0, true);
    dir.setUint16(12, dosTime, true);
    dir.setUint16(14, dosDate, true);
    dir.setUint32(16, checksum, true);
    dir.setUint32(20, size, true);
    dir.setUint32(24, size, true);
    dir.setUint16(28, nameBytes.length, true);
    dir.setUint32(42, offset, true);
    central.push(new Uint8Array(dir.buffer), nameBytes);

    offset += 30 + nameBytes.length + size;
  }

  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, entries.length, true);
  end.setUint16(10, entries.length, true);
  end.setUint32(12, centralSize, true);
  end.setUint32(16, offset, true);

  return new Blob([...parts, ...central, new Uint8Array(end.buffer)], { type: 'application/zip' });
}

const VOLL_MANIFEST = 'dynbg-backup.json';
const VOLL_MAX_FILES = ZIP_MAX_EINTRAEGE - 1;
const VOLL_MAX = 4095 * 1024 * 1024;
const VOLL_KOPF_BYTES = 22 + 30 + 46 + 2 * VOLL_MANIFEST.length;
const VOLL_MAX_DIRECTORY = 64 * 1024 * 1024;
const VOLL_CHUNK_BYTES = 1024 * 1024;
const VOLL_IMAGE_PFAD = /^images\/[0-9a-f]{64}\.[a-z]{3,4}$/;
const VOLL_IMAGE_PFAD_MIN = 'images/'.length + 64 + '.png'.length;
const VOLL_IMAGE_PFAD_MAX = 'images/'.length + 64 + '.webp'.length;
const VOLL_DATEN_FELDER = ['settings', 'achievements', 'ember', 'emberBefore', 'emberRemoved', 'ablauf', 'profile', 'regeln'];
const VOLL_VERSION = /^(?:0|[1-9]\d*)(?:\.(?:0|[1-9]\d*)){2}$/;
const VOLL_HASH = /^[0-9a-f]{64}$/;

const vollObjekt = wert => wert !== null && typeof wert === 'object' && !Array.isArray(wert);
const vollDateiname = (hash, type) => 'images/' + hash + '.' + endungFuer(type);
const vollTyp = type => typeof type === 'string' && Object.hasOwn(BILD_ENDUNGEN, type);

function vollJsonSicher(wert, tiefe = 0) {
  if (wert == null || typeof wert === 'boolean' || typeof wert === 'string' || Number.isFinite(wert)) return true;
  if (typeof wert !== 'object' || tiefe >= 24) return false;
  if (Array.isArray(wert)) return wert.every(w => vollJsonSicher(w, tiefe + 1));
  if (Object.getPrototypeOf(wert) !== Object.prototype && Object.getPrototypeOf(wert) !== null) return false;
  for (const k in wert) {
    if (!Object.hasOwn(wert, k)) continue;
    if (k === '__proto__' || k === 'prototype' || k === 'constructor' || !vollJsonSicher(wert[k], tiefe + 1)) return false;
  }
  return true;
}

function vollSicherungsDaten(roh) {
  const daten = {};
  for (const feld of VOLL_DATEN_FELDER) {
    const wert = Object.hasOwn(roh, feld) ? roh[feld] : null;
    if (wert != null && (!vollObjekt(wert) || !vollJsonSicher(wert))) throw new Error('Invalid ' + feld + ' data in the backup');
    daten[feld] = wert ?? null;
  }
  const settings = daten.settings;
  for (const liste of [settings?.categories, settings?.privateCategories, settings?.slideshow?.categoryFilters]) {
    if (liste !== undefined && (!Array.isArray(liste) || liste.some(k => typeof k !== 'string'))) throw new Error('Invalid settings category list in the backup');
  }
  if (daten.ablauf?.runden != null && !vollObjekt(daten.ablauf.runden)) throw new Error('Invalid ablauf rounds in the backup');
  return daten;
}

function vollBildFelder(bild, ersatzOrder) {
  const felder = {
    ...bildZusatzfelder(bild),
    category: typeof bild.category === 'string' && bild.category ? bild.category : FALLBACK_CATEGORY,
    favorite: bild.favorite === true,
    selected: bild.selected === true,
    order: Number.isFinite(bild.order) ? bild.order : ersatzOrder
  };
  for (const k of ['width', 'height', 'origSize']) {
    if (Number.isSafeInteger(bild[k]) && bild[k] > 0) felder[k] = bild[k];
  }
  if (typeof bild.origName === 'string' && bild.origName) felder.origName = bild.origName;
  if (typeof bild.origHash === 'string' && VOLL_HASH.test(bild.origHash)) felder.origHash = bild.origHash;
  return felder;
}

const vollGroessenfehler = (bytes, text = 'The backup exceeds the ZIP size limit') =>
  Object.assign(new Error(text), { code: 'VOLL_SIZE', bytes });

function vollMindestgroesse(images) {
  // Gleiche Dateien werden zusammengefasst, verschiedene Dateigrößen bleiben getrennt.
  const groessen = new Set(images.map(bild => bild.image?.size).filter(Boolean));
  let bytes = VOLL_KOPF_BYTES;
  for (const groesse of groessen) bytes += 30 + 46 + 2 * VOLL_IMAGE_PFAD_MIN + groesse;
  return bytes;
}

async function vollPruefsummen(blob, meldeBytes) {
  const hasher = require('crypto').createHash('sha256');
  let crc = 0;
  let type;
  let svgLeser;
  for (let offset = 0; offset < blob.size; offset += VOLL_CHUNK_BYTES) {
    const bytes = new Uint8Array(await blob.slice(offset, offset + VOLL_CHUNK_BYTES).arrayBuffer());
    if (offset === 0) {
      type = detectImageType(bytes);
      if (!type) svgLeser = svgVorspann(bytes);
    }
    if (svgLeser) {
      const svg = svgLeser(bytes, offset + bytes.length === blob.size);
      if (svg) type = 'image/svg+xml';
      if (svg !== null) svgLeser = null;
    }
    crc = crc32(bytes, crc);
    hasher.update(bytes);
    meldeBytes?.(offset + bytes.length);
  }
  return { hash: await hasher.digest('hex'), crc, type };
}

async function baueVollsicherung(stand, { pruefe = () => {}, melde = () => {} } = {}) {
  if (!vollObjekt(stand) || typeof stand.version !== 'string' || !VOLL_VERSION.test(stand.version) || !Array.isArray(stand.images)) {
    throw new Error('Invalid backup data');
  }
  const manifest = { format: 1, version: stand.version, ...structuredClone(vollSicherungsDaten(stand)), images: [] };
  let zipBytes = VOLL_KOPF_BYTES;
  const belegt = new Set();
  const bildStand = stand.images.map((bild, index) => {
    if (!(bild?.image instanceof Blob) || !bild.image.size) throw new Error('Invalid image size in the backup');
    const order = reihenfolgeVon(bild);
    const felder = vollBildFelder(bild, Number.isFinite(order) ? order : index + 1);
    if (felder.uid) {
      if (belegt.has(felder.uid)) throw new Error('Duplicate image UID in the backup');
      belegt.add(felder.uid);
    }
    const name = typeof bild.image.name === 'string' ? bild.image.name : (felder.origName ?? '');
    return { image: bild.image, felder, name };
  });
  const minimum = vollMindestgroesse(bildStand);
  if (minimum > VOLL_MAX) throw vollGroessenfehler(minimum);
  const dateien = new Map();
  const geleseneBilder = new WeakMap();
  const gesamt = bildStand.reduce((summe, { image }) => summe + image.size, 0);
  let bytes = 0;
  const fortschritt = (bilder, gelesen) => {
    pruefe();
    melde({ bilder, anzahl: bildStand.length, bytes: gelesen, gesamt });
  };
  fortschritt(0, 0);
  for (const { image, felder, name } of bildStand) {
    let pruef = geleseneBilder.get(image);
    if (!pruef) {
      pruef = await vollPruefsummen(image, gelesen => fortschritt(manifest.images.length, bytes + gelesen));
      geleseneBilder.set(image, pruef);
    }
    const { hash, crc, type } = pruef;
    if (!vollTyp(type)) throw new Error('Unsupported image type in the backup');
    if (!dateien.has(hash)) {
      if (dateien.size >= VOLL_MAX_FILES - 1) throw new Error('The backup contains too many files');
      const name = vollDateiname(hash, type);
      zipBytes += 30 + 46 + 2 * name.length + image.size;
      if (zipBytes > VOLL_MAX) throw vollGroessenfehler(zipBytes);
      dateien.set(hash, { name, data: image, crc });
    }
    if (!felder.uid) {
      do { felder.uid = neueBildUid(); } while (belegt.has(felder.uid));
      belegt.add(felder.uid);
    }
    manifest.images.push({ ...felder, name, hash, size: image.size, type });
    bytes += image.size;
    fortschritt(manifest.images.length, bytes);
  }
  const metadata = new TextEncoder().encode(JSON.stringify(manifest));
  if (metadata.length > VOLL_MAX_DIRECTORY) throw new Error('The backup manifest exceeds the size limit');
  if (zipBytes + metadata.length > VOLL_MAX) throw vollGroessenfehler(zipBytes + metadata.length);
  return createZipBlob([{ name: VOLL_MANIFEST, data: metadata }, ...dateien.values()], VOLL_MAX);
}

async function leseVollZip(datei, pruefe) {
  if (!(datei instanceof Blob) || datei.size < 22) throw new Error('Invalid backup file size');
  if (datei.size > VOLL_MAX) throw vollGroessenfehler(datei.size, 'Invalid backup file size');
  const leser = async (ab, laenge) => {
    pruefe();
    return new DataView(await datei.slice(ab, ab + laenge).arrayBuffer());
  };
  const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
  const kaputt = () => new Error('Invalid backup ZIP structure');
  const endOffset = datei.size - 22;
  const end = await leser(endOffset, 22);
  const anzahl = end.getUint16(10, true);
  const dirSize = end.getUint32(12, true);
  const dirOffset = end.getUint32(16, true);
  if (end.getUint32(0, true) !== 0x06054b50 || end.getUint32(4, true) !== 0 || end.getUint16(20, true) !== 0 ||
      anzahl < 1 || anzahl > VOLL_MAX_FILES || end.getUint16(8, true) !== anzahl ||
      dirSize < anzahl * 46 || dirSize > anzahl * (46 + VOLL_IMAGE_PFAD_MAX) || dirOffset + dirSize !== endOffset) throw kaputt();

  const dir = await leser(dirOffset, dirSize);
  const dateien = new Map();
  let dirPos = 0;
  let dataPos = 0;
  for (let index = 0; index < anzahl; index++) {
    if (dirPos + 46 > dirSize || dir.getUint32(dirPos, true) !== 0x02014b50) throw kaputt();
    const crc = dir.getUint32(dirPos + 16, true);
    const size = dir.getUint32(dirPos + 24, true);
    const nameLen = dir.getUint16(dirPos + 28, true);
    const nextDirPos = dirPos + 46 + nameLen;
    const start = dataPos + 30 + nameLen;
    if (dir.getUint16(dirPos + 8, true) !== 0x0800 || dir.getUint16(dirPos + 10, true) !== 0 ||
        dir.getUint32(dirPos + 20, true) !== size || dir.getUint32(dirPos + 30, true) !== 0 ||
        dir.getUint16(dirPos + 34, true) !== 0 || dir.getUint32(dirPos + 42, true) !== dataPos ||
        nameLen < 1 || nameLen > VOLL_IMAGE_PFAD_MAX || nextDirPos > dirSize || start + size > dirOffset) throw kaputt();
    const name = decoder.decode(new Uint8Array(dir.buffer, dirPos + 46, nameLen));
    if ((index === 0 ? name !== VOLL_MANIFEST : !VOLL_IMAGE_PFAD.test(name)) || dateien.has(name)) throw kaputt();
    const local = await leser(dataPos, 30 + nameLen);
    const localName = decoder.decode(new Uint8Array(local.buffer, 30, nameLen));
    if (local.getUint32(0, true) !== 0x04034b50 || local.getUint16(6, true) !== 0x0800 || local.getUint16(8, true) !== 0 ||
        local.getUint32(14, true) !== crc || local.getUint32(18, true) !== size || local.getUint32(22, true) !== size ||
        local.getUint16(26, true) !== nameLen || local.getUint16(28, true) !== 0 || localName !== name) throw kaputt();
    dateien.set(name, { start, size, crc });
    dataPos = start + size;
    dirPos = nextDirPos;
  }
  if (dirPos !== dirSize || dataPos !== dirOffset) throw kaputt();
  return dateien;
}

async function pruefeVollsicherung(datei, { pruefe = () => {}, melde = () => {} } = {}) {
  try {
    const dateien = await leseVollZip(datei, pruefe);
    const metadata = dateien.get(VOLL_MANIFEST);
    if (metadata.size < 1 || metadata.size > VOLL_MAX_DIRECTORY) throw new Error('Invalid backup manifest size');
    const bytes = new Uint8Array(await datei.slice(metadata.start, metadata.start + metadata.size).arrayBuffer());
    if (crc32(bytes) !== metadata.crc) throw new Error('The backup manifest is damaged');
    const manifest = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    if (!vollObjekt(manifest) || manifest.format !== 1) {
      const error = new Error('Unsupported backup format');
      if (Number.isInteger(manifest?.format) && manifest.format > 1) error.code = 'VOLL_NEW_FORMAT';
      throw error;
    }
    if (typeof manifest.version !== 'string' || !VOLL_VERSION.test(manifest.version) || !Array.isArray(manifest.images)) throw new Error('Invalid backup manifest');

    const stand = { version: manifest.version, ...vollSicherungsDaten(manifest), images: [] };
    const uids = new Set();
    const bilder = new Map();
    melde({ bilder: 0, anzahl: manifest.images.length });
    for (const [index, bild] of manifest.images.entries()) {
      if (!vollObjekt(bild) || !istBildUid(bild.uid) || typeof bild.hash !== 'string' || !VOLL_HASH.test(bild.hash) ||
          !vollTyp(bild.type) || !Number.isSafeInteger(bild.size) || bild.size < 1) throw new Error('Invalid image entry in the backup');
      if (uids.has(bild.uid)) throw new Error('Duplicate image UID in the backup');
      uids.add(bild.uid);
      const name = vollDateiname(bild.hash, bild.type);
      const entry = dateien.get(name);
      if (entry?.size !== bild.size) throw new Error('A backup image is missing or has the wrong size');
      let image = bilder.get(name);
      if (!image) {
        image = datei.slice(entry.start, entry.start + entry.size, bild.type);
        const geprueft = await vollPruefsummen(image, pruefe);
        if (geprueft.hash !== bild.hash || geprueft.crc !== entry.crc || geprueft.type !== bild.type) throw new Error('A backup image is damaged or has the wrong type');
        bilder.set(name, image);
      }
      const felder = vollBildFelder(bild, index + 1);
      if (!felder.origName && typeof bild.name === 'string' && bild.name) felder.origName = bild.name;
      stand.images.push({ ...felder, image });
      melde({ bilder: stand.images.length, anzahl: manifest.images.length });
    }
    if (bilder.size !== dateien.size - 1) throw new Error('The backup contains unexpected files');
    if (stand.ablauf !== null) stand.ablauf = bereinigeAblauf(stand.ablauf);
    if (stand.regeln !== null) stand.regeln = bereinigeRegeln(stand.regeln);
    for (const feld of ['ember', 'emberBefore', 'emberRemoved']) {
      if (stand[feld] === null) continue;
      stand[feld] = Object.fromEntries(Object.entries(stand[feld]).flatMap(([hash, eintrag]) => {
        const gelesen = VOLL_HASH.test(hash) ? leseGlut(eintrag) : null;
        return gelesen ? [[hash, gelesen]] : [];
      }));
    }
    pruefe();
    return { stand, fehler: null };
  } catch (error) {
    pruefe();
    return { stand: null, fehler: error instanceof SyntaxError ? 'Invalid backup manifest JSON' : error.message,
      ...(error.code && { code: error.code }), ...(error.bytes && { bytes: error.bytes }) };
  }
}

