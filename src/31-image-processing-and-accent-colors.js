  function formatNumber(num) {
    if (!Number.isFinite(num) || num <= 0) return '0 B';
    const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB'];
    let value = num;
    let index = 0;
    while (index < units.length - 1 && Math.round(value * 10) / 10 >= 1024) {
      value /= 1024;
      index++;
    }
    return `${Math.round(value * 10) / 10} ${units[index]}`;
  }

  async function bildEndung(blob) {
    const kopf = new Uint8Array(await blob.slice(0, IMAGE_HEAD_BYTES).arrayBuffer());
    return endungFuer(detectImageType(kopf) || blob.type);
  }

  async function makeThumb(blob) {
    try {
      if (!blob || !blob.type || !blob.type.startsWith('image/')) return null;
      if (blob.type === 'image/svg+xml' || blob.type === 'image/x-icon') return null;

      const bitmap = await createImageBitmap(blob);
      if (bitmap.width <= THUMB_WIDTH) { bitmap.close?.(); return null; }

      const width = THUMB_WIDTH;
      const height = Math.max(1, Math.round(bitmap.height * (THUMB_WIDTH / bitmap.width)));
      const canvas = (typeof OffscreenCanvas !== 'undefined')
        ? new OffscreenCanvas(width, height)
        : document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(bitmap, 0, 0, width, height);
      bitmap.close?.();

      if (canvas.convertToBlob) return await canvas.convertToBlob({ type: 'image/webp', quality: 0.82 });
      if (canvas.toBlob) return await new Promise(res => canvas.toBlob(res, 'image/webp', 0.82));
      return null;
    } catch (e) {
      console.warn('[DynamicBackgrounds] Thumbnail creation failed:', e);
      return null;
    }
  }

  // Nacheinander, sonst entsteht wieder der Speicherberg.
  let thumbBackfillLaeuft = false;
  async function backfillThumbs(items, onDone) {
    if (thumbBackfillLaeuft) return;
    const fehlend = (items || []).filter(e => e?.image instanceof Blob && !(e.thumb instanceof Blob));
    if (!fehlend.length) return;

    thumbBackfillLaeuft = true;
    let erzeugt = 0;
    try {
      for (const item of fehlend) {
        const thumb = await makeThumb(item.image);
        if (thumb) { item.thumb = thumb; erzeugt++; }
        await new Promise(res => setTimeout(res, 16));
      }
      if (!erzeugt) return;

      console.log('[DynamicBackgrounds] Thumbnails generated for ' + erzeugt + ' image(s).');
      onDone?.();
    } catch (e) {
      console.warn('[DynamicBackgrounds] Thumbnail backfill failed:', e);
    } finally {
      thumbBackfillLaeuft = false;
    }
  }

  let accentToken = 0;

  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    const l = (max + min) / 2;
    if (max === min) return [0, 0, l];
    const d = max - min;
    const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    let h;
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0));
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    return [h * 60, s, l];
  }

  function hslToHex(h, s, l) {
    h = ((h % 360) + 360) % 360;
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = l - c / 2;
    const [r, g, b] =
      h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] :
      h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
    const zwei = v => Math.round((v + m) * 255).toString(16).padStart(2, '0');
    return '#' + zwei(r) + zwei(g) + zwei(b);
  }

  function leseBildPixel(bild, w, h) {
    const canvas = (typeof OffscreenCanvas !== 'undefined')
      ? new OffscreenCanvas(w, h)
      : document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(bild, 0, 0, w, h);
    return { data: ctx.getImageData(0, 0, w, h).data, w, h };
  }

  async function bildPixel(blob, groesse = 64, htmlBild = false) {
    let bitmap;
    try {
      bitmap = await createImageBitmap(blob, { resizeWidth: groesse, resizeHeight: groesse, resizeQuality: 'low' });
    } catch (error) {
      if (!htmlBild) throw error;
      const adresse = URL.createObjectURL(blob);
      try {
        const bild = new Image();
        bild.src = adresse;
        await bild.decode();
        return leseBildPixel(bild, groesse, groesse);
      } finally { URL.revokeObjectURL(adresse); }
    }
    try { return leseBildPixel(bitmap, bitmap.width, bitmap.height); }
    finally { bitmap.close?.(); }
  }

  async function bildHelligkeit(blob) {
    const { data } = await bildPixel(blob, 32, true);
    let summe = 0;
    for (let i = 0; i < data.length; i += 4) {
      const hell = 0.2126 * linearesRGB(data[i]) + 0.7152 * linearesRGB(data[i + 1]) + 0.0722 * linearesRGB(data[i + 2]);
      summe += hell * data[i + 3] / 255;
    }
    return data.length ? summe / (data.length / 4) : 0;
  }

  async function extractAccents(blob) {
    const { data, w, h } = await bildPixel(blob);
    const farben = Array.from({ length: 360 }, () => ({ anzahl: 0, h: 0, s: 0, l: 0 }));
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 128) continue;
      const [hue, s, l] = rgbToHsl(data[i], data[i + 1], data[i + 2]);
      if (l < 0.12 || l > 0.92 || s < 0.12) continue;
      const grad = Math.floor(hue);
      const fach = farben[grad];
      fach.anzahl++;
      fach.h += hue - grad;
      fach.s += s;
      fach.l += l;
    }

    const mindestAnzahl = Math.ceil(w * h * 0.01);
    const erste = findeAkzent(farben, mindestAnzahl);
    if (!erste) return null;
    const [hue, saettigung, helligkeit] = lesbarerAkzent(erste);
    const zweite = findeAkzent(farben, mindestAnzahl, hue, 60)
      || findeAkzent(farben, mindestAnzahl, hue, 8)
      || [hue, saettigung, helligkeit + (helligkeit > 0.68 ? -0.16 : 0.16)];
    return [hslToHex(hue, saettigung, helligkeit), hslToHex(...lesbarerAkzent(zweite))];
  }

  function findeAkzent(farben, mindestAnzahl, abstandVon, mindestAbstand) {
    let beste = null, groesste = mindestAnzahl - 1;
    for (let mitte = 0; mitte < 360; mitte++) {
      let anzahl = 0, peak = null;
      for (let delta = -15; delta <= 15; delta++) {
        const grad = (mitte + delta + 360) % 360;
        const fach = farben[grad];
        if (!fach.anzahl) continue;
        const hue = grad + fach.h / fach.anzahl;
        const abstand = Math.abs(hue - abstandVon);
        if (mindestAbstand && Math.min(abstand, 360 - abstand) < mindestAbstand) continue;
        anzahl += fach.anzahl;
        if (!peak || fach.anzahl > peak.anzahl) peak = { fach, hue, anzahl: fach.anzahl };
      }
      if (!peak || anzahl < mindestAnzahl || anzahl < groesste) continue;
      if (anzahl === groesste && (peak.anzahl < beste.anzahl || (peak.anzahl === beste.anzahl && peak.hue >= beste.hue))) continue;
      groesste = anzahl;
      beste = peak;
    }
    return beste && [beste.hue, beste.fach.s / beste.anzahl, beste.fach.l / beste.anzahl];
  }

  const accentCache = new Map();
  const ACCENT_CACHE_MAX = 200;
  let letzteAccentQuelle = null, accentVerwerfungen = 0;

  function linearesRGB(kanal) {
    const v = kanal / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  }

  function luminanz(hex) {
    const [r, g, b] = [1, 3, 5].map(i => linearesRGB(parseInt(hex.slice(i, i + 2), 16)));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  const akzentMindestLuminanz = 3 * (luminanz('#12121a') + 0.05) - 0.05;

  function lesbarerAkzent([hue, saettigung, helligkeit]) {
    if (luminanz(hslToHex(hue, saettigung, helligkeit)) >= akzentMindestLuminanz) {
      return [hue, saettigung, helligkeit];
    }

    let unten = helligkeit, oben = 1;
    for (let i = 0; i < 10; i++) {
      const mitte = (unten + oben) / 2;
      if (luminanz(hslToHex(hue, saettigung, mitte)) >= akzentMindestLuminanz) oben = mitte;
      else unten = mitte;
    }
    return [hue, saettigung, oben];
  }

  function kontrastFarbe(hex) {
    const dunkel = '#020204';
    const l = luminanz(hex);
    const gegenWeiss = 1.05 / (l + 0.05);
    const gegenDunkel = (l + 0.05) / (luminanz(dunkel) + 0.05);
    return gegenWeiss >= gegenDunkel ? '#ffffff' : dunkel;
  }

  function verwerfeAccents() {
    accentToken++;
    accentVerwerfungen++;
    letzteAccentQuelle = null;
    accentCache.clear();
    DOM.removeStyle('DynamicBackgrounds-accent');
  }

  function writeAccents(farben) {
    DOM.removeStyle('DynamicBackgrounds-accent');
    if (!farben) return;
    DOM.addStyle('DynamicBackgrounds-accent',
      `:root { --db-accent-1: ${farben[0]}; --db-accent-2: ${farben[1]}; --db-accent-1-contrast: ${kontrastFarbe(farben[0])}; --db-accent-2-contrast: ${kontrastFarbe(farben[1])}; }`);
  }

  async function publishAccents(src) {
    if (!src || src === letzteAccentQuelle) return;
    letzteAccentQuelle = src;

    const token = ++accentToken;
    if (accentCache.has(src)) {
      writeAccents(accentCache.get(src));
      return;
    }

    const verwerfungen = accentVerwerfungen;
    try {
      const antwort = await fetch(src);
      if (!antwort.ok) throw new Error('HTTP ' + antwort.status);
      const farben = await extractAccents(await antwort.blob());
      if (verwerfungen !== accentVerwerfungen) return;
      if (accentCache.size >= ACCENT_CACHE_MAX) accentCache.delete(accentCache.keys().next().value);
      accentCache.set(src, farben);
      if (token === accentToken) writeAccents(farben);
    } catch (e) {
      if (token !== accentToken || verwerfungen !== accentVerwerfungen) return;
      letzteAccentQuelle = null;
      writeAccents(null);
    }
  }

  // Kein @layer, sonst gewinnt Discord; kein !important, sonst verlieren Themes.
  function applySurfaceTransparency() {
    DOM.removeStyle('DynamicBackgrounds-surfaces');
    DOM.addStyle('DynamicBackgrounds-surfaces', `
      :root, .theme-dark, .theme-light {
        --background-base-lowest:    transparent;
        --background-base-lower:     transparent;
        --background-base-low:       transparent;
        --background-primary:        transparent;
        --background-secondary:      transparent;
        --background-secondary-alt:  transparent;
        --background-tertiary:       transparent;
        --bg-base-tertiary:          transparent;
        --custom-channel-members-bg: transparent;
      }
    `);
  }

  async function istAnimiertesPng(blob, kopf) {
    let offset = 8;
    for (let n = 0; n < 128 && offset + 8 <= blob.size; n++) {
      const teil = offset + 8 <= kopf.length ? kopf.subarray(offset, offset + 8)
        : new Uint8Array(await blob.slice(offset, offset + 8).arrayBuffer());
      if (matches(teil, 4, 'acTL')) return true;
      if (matches(teil, 4, 'IDAT')) return false;
      offset += 12 + readUint32(teil, 0, false);
    }
    return offset + 8 <= blob.size ? true : null;
  }

  async function animationAusBildkopf(blob, kopf, typ) {
    if (typ === 'image/gif' || typ === 'image/apng') return true;
    if (typ === 'image/webp') {
      if (!matches(kopf, 8, 'WEBP')) return null;
      return matches(kopf, 12, 'VP8X') && (kopf[20] & 2) !== 0;
    }
    if (typ === 'image/png') {
      return matches(kopf, 0, '\x89PNG\r\n\x1a\n') ? istAnimiertesPng(blob, kopf) : null;
    }
    if (typ === 'image/avif') {
      if (hatAvifMarke(kopf, 'avis', 'msf1')) return true;
      return hatAvifMarke(kopf, 'avif') ? false : null;
    }
    return false;
  }

  const animationsCache = new WeakMap();
  async function istAnimiertesBild(blob) {
    if (animationsCache.has(blob)) return animationsCache.get(blob);
    const kopf = new Uint8Array(await blob.slice(0, IMAGE_HEAD_BYTES).arrayBuffer());
    const animiert = (await animationAusBildkopf(blob, kopf, detectImageType(kopf) || blob.type)) === true;
    animationsCache.set(blob, animiert);
    return animiert;
  }

  async function optimizeNewUpload(blob, filename) {
    let imageBitmap;
    try {
      if (!blob || !blob.type || !blob.type.startsWith('image/')) return blob;
      const kopf = new Uint8Array(await blob.slice(0, IMAGE_HEAD_BYTES).arrayBuffer());
      const typ = detectImageType(kopf) || blob.type;
      if (typ === 'image/svg+xml' || typ === 'image/x-icon' || await animationAusBildkopf(blob, kopf, typ) !== false) return blob;

      imageBitmap = await createImageBitmap(blob);
      const width = imageBitmap.width;
      const height = imageBitmap.height;

      const canvas = (typeof OffscreenCanvas !== 'undefined') ? new OffscreenCanvas(width, height) : document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(imageBitmap, 0, 0, width, height);

      const QUALITY = 0.995;
      let out;
      if (canvas.convertToBlob) {
        out = await canvas.convertToBlob({ type: 'image/webp', quality: QUALITY });
      } else if (canvas.toBlob) {
        out = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', QUALITY));
      }
      if (!out?.size || out.size >= blob.size || out.type !== 'image/webp') return blob;
      if (filename && typeof File !== 'undefined') return new File([out], filename.replace(/\.[^.]+$/, '.webp'), { type: out.type });
      return out;
    } catch (e) {
      console.warn('[DynamicBackgrounds] optimizeNewUpload failed', e);
      return blob;
    } finally {
      imageBitmap?.close?.();
    }
  }

