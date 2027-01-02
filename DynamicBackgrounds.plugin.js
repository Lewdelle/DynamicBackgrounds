/**
 * @name DynamicBackgrounds
 * @author Lewdelle
 * @authorLink https://github.com/Lewdelle
 * @description Extends Discord themes with background images, slideshow, transitions and ambient effects.
 * @version 5.5.1
 * @source https://github.com/Lewdelle/DynamicBackgrounds/blob/main/DynamicBackgrounds.plugin.js
 * @updateUrl https://raw.githubusercontent.com/Lewdelle/DynamicBackgrounds/main/DynamicBackgrounds.plugin.js
 * @website https://github.com/Lewdelle/DynamicBackgrounds
 */

const { React, Webpack, UI, Webpack: { Filters }, Patcher, DOM, ContextMenu, Data } = BdApi;

const { useState, useEffect, useLayoutEffect, useRef, useCallback, useId, useMemo, memo, createElement: jsx, Fragment } = React;

const DB_NAME = 'DynamicBackgrounds';

const stapelBewegung = {
  shuffle:   { travel: 800, behind: 0.35, shift: 480, delay: 300, stagger: 0,  ease: 'var(--dbm-ease-spring)' },
  fan:       { travel: 720, behind: 0.31, shift: 420, delay: 240, stagger: 45, ease: 'var(--dbm-ease-out)' },
  peek:      { travel: 600, behind: 0.41, shift: 320, delay: 200, stagger: 0,  ease: 'cubic-bezier(0.4, 0, 0.2, 1)' },
  spotlight: { travel: 900, behind: 0.37, shift: 460, delay: 420, stagger: 0,  ease: 'var(--dbm-ease-out)' },
  hop:       { travel: 640, behind: 0.23, shift: 360, delay: 180, stagger: 60, ease: 'var(--dbm-ease-spring)' },
  jelly:     { travel: 900, behind: 0.29, shift: 560, delay: 300, stagger: 40, ease: 'var(--dbm-ease-spring)' }
};
const STAPEL_BUMP_MS = 380;
const STAPEL = { maxKarten: 3, ueberlapp: 26, versatzX: 11, neigung: 2.6 };

const FLIGHT_MAX_TILES = 8;
const FLIGHT_STAGGER_MS = 38;
const FLIGHT_MS = 640;
const FLIGHT_EASE = 'cubic-bezier(0.34, 1.56, 0.64, 1)';

const prefersReducedMotion = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const transitionTypes = {
  fade:     'Fade',
  slide:    'Slide (horizontal)',
  slideup:  'Slide (from bottom)',
  zoom:     'Zoom in',
  zoomout:  'Zoom out',
  blur:     'Blur',
  spin:     'Spin',
  curtain:  'Curtain',
  wipe:     'Wipe',
  iris:     'Iris',
  heart:    'Heart',
  smoke:    'Smoke',
  pixel:    'Pixel dissolve',
  shatter:  'Shatter',
  ink:      'Ink'
};

const ambientTypes = {
  none:      'None',
  kenburns:  'Ken Burns',
  drift:     'Drift',
  pulse:     'Breathe',
  grain:     'Film grain',
  scanlines: 'Scanlines',
  glitch:    'Glitch',
  sway:      'Sway',
  dream:     'Dream'
};

const atmosphereTypes = {
  none:     'None',
  smoke:    'Smoke',
  glitter:  'Glitter',
  snow:     'Snow',
  blossoms: 'Cherry blossoms',
  fireflies: 'Fireflies',
  hearts: 'Hearts',
  shootingstars: 'Shooting stars',
  rain: 'Rain on glass'
};
const ATMOSPHERE_TEXTUREN = {
  smoke: ['rauchBild'],
  glitter: ['glitzerA', 'glitzerB', 'glitzerC', 'glitzerD'],
  snow: ['schneeFern', 'schneeMitte', 'schneeNah'],
  blossoms: ['blatt0', 'blatt1', 'blatt2'],
  fireflies: ['leuchtA', 'leuchtB'],
  hearts: ['herz0', 'herz1', 'herz2'],
  shootingstars: ['sternschnuppe'],
  rain: ['regenA', 'regenB', 'regenTropfen']
};
const ATMOSPHERE_EBENEN = { smoke: 0, glitter: 4, snow: 3, blossoms: 0, fireflies: 0, hearts: 0, shootingstars: 0, rain: 2 };
const UEBERGANG_TEXTUREN = { smoke: ['rauchMaske'], pixel: ['pixelMaske'], ink: ['tinteA', 'tinteB', 'tinteC'] };
const ATMOSPHERE_GRENZEN = {
  strength: { min: 10, max: 100, standard: 60 },
  speed:    { min: 25, max: 300, standard: 100 }
};
const BLUETEN_ANZAHL = 28;
const PARALLAX_MAX = 0.03;

const hoverEffects = {
  shuffle:   'Shuffle',
  fan:       'Swing out',
  peek:      'Slide',
  spotlight: 'Spotlight',
  hop:       'Hop',
  jelly:     'Jelly'
};
const HOVER_RANDOM = 'random';
const HOVER_STANDARD = 'shuffle';

function hoverEffektFuer(einstellung, kategorie, tabelle, zufall = Math.random) {
  const namen = Object.keys(hoverEffects);
  if (einstellung !== HOVER_RANDOM) return namen.includes(einstellung) ? einstellung : HOVER_STANDARD;
  if (!tabelle.has(kategorie)) tabelle.set(kategorie, namen[Math.min(namen.length - 1, Math.floor(zufall() * namen.length))]);
  return tabelle.get(kategorie);
}

function stapelDauer(effekt, bilder, rueckwaerts) {
  if (!(bilder >= 1)) return 0;
  if (bilder === 1) return STAPEL_BUMP_MS;
  const b = stapelBewegung[effekt] || stapelBewegung.shuffle;
  if (rueckwaerts) return b.shift;
  const n = Math.min(bilder, STAPEL.maxKarten);
  return Math.max(b.travel, b.delay + (n - 1) * b.stagger + b.shift);
}

function stapelLage(geomSlot, n) {
  const tiefe = n - 1 - geomSlot;
  return {
    x: -tiefe * STAPEL.versatzX,
    y: -(STAPEL.maxKarten - n + geomSlot) * STAPEL.ueberlapp,
    rot: -tiefe * STAPEL.neigung,
    dim: Math.max(0, 1 - tiefe * 0.22),
    depth: tiefe
  };
}

function stapelPlan(m, offset, rotating) {
  const n = Math.min(m, STAPEL.maxKarten);
  if (!(n >= 1)) return [];
  const ausscheidend = m > n, aufAbruf = m > n + 1;
  const ganzeGruppe = m === n;
  const plan = [];
  for (let slot = aufAbruf ? -1 : 0; slot <= (ausscheidend ? n : n - 1); slot++) {
    const visible = slot >= 0 && slot <= n - 1;
    const traveling = !!rotating && m > 1 && (slot === n || (ganzeGruppe && slot === 0));
    plan.push({
      index: (((offset + n - 1 - slot) % m) + m) % m,
      slot, visible, traveling,
      top: slot === n - 1,
      lage: stapelLage(slot === n ? -1 : slot, n),
      z: traveling ? 400 : (visible ? slot + 150 : 1)
    });
  }
  return plan;
}

function stapelKartenStil(effekt, k, modus, reduziert) {
  const name = stapelBewegung[effekt] ? effekt : 'shuffle';
  const b = stapelBewegung[name];
  const l = k.lage;
  const verz = modus === 'zurueck' ? 0 : b.delay + l.depth * b.stagger;
  return {
    transform: `translate3d(calc(-50% + ${l.x}px), ${l.y}px, 0) rotate(${l.rot}deg)`,
    filter: `brightness(${l.dim})`,
    zIndex: k.z,
    '--bm-x-from': '0px',
    '--bm-y-from': `${-(STAPEL.maxKarten - 1) * STAPEL.ueberlapp}px`,
    '--bm-x-to': `${l.x}px`,
    '--bm-y-to': `${l.y}px`,
    '--bm-rot-to': `${l.rot}deg`,
    '--bm-op-end': k.visible ? '1' : '0',
    animation: reduziert ? undefined
      : k.traveling ? `DynamicBackgrounds-cardToBack-${name} ${b.travel}ms linear forwards, DynamicBackgrounds-cardFront 1ms forwards, DynamicBackgrounds-cardBehind 1ms ${Math.round(b.travel * b.behind)}ms forwards`
      : modus === 'bump' && k.top ? `DynamicBackgrounds-cardBump ${STAPEL_BUMP_MS}ms var(--dbm-ease-out)`
      : undefined,
    transition: reduziert || k.traveling ? 'none'
      : `transform ${b.shift}ms ${b.ease} ${verz}ms, opacity ${b.shift}ms ease ${verz}ms, box-shadow ${b.shift}ms ease ${verz}ms`
  };
}

// Diashow und Übergang fehlen mit Absicht, ein Zurücksetzen soll nichts abschalten.
const BEREICHE = {
  playback:   [['slideshow', 'interval'], ['slideshow', 'shuffle'], ['slideshow', 'favoritesOnly'], ['slideshow', 'categoryFilters']],
  transition: [['transition', 'duration'], ['transition', 'type']],
  ambient:    [['transition', 'ambient'], ['transition', 'ambientSpeed'], ['transition', 'atmosphere'], ['transition', 'atmosphereStrength'], ['transition', 'atmosphereSpeed'], [null, 'atmospherePause']],
  image:      [['adjustment', 'dimming'], ['adjustment', 'autoDimming'], ['adjustment', 'blur'], ['adjustment', 'grayscale'], ['adjustment', 'saturate'], ['adjustment', 'contrast'], ['adjustment', 'xPosition'], ['adjustment', 'yPosition'], ['adjustment', 'parallax']],
  ember:      [['ember', 'glow'], ['ember', 'exhale'], ['ember', 'sparks']],
  hover:      [[null, 'hoverEffect']],
  photo:      [[null, 'photoKey']],
  privacy:    [[null, 'privacyAuto'], [null, 'privacyKey']],
  achievements: [['achievements', 'popups']]
};

const ANPASSUNGEN = {
  dimming:   { variable: '--dynbg-dimming',    einheit: '',   min: 0,   max: 1,   nachkomma: 2 },
  blur:      { variable: '--dynbg-blur',       einheit: 'px', min: 0,   max: 100, nachkomma: 0 },
  grayscale: { variable: '--dynbg-grayscale',  einheit: '%',  min: 0,   max: 100, nachkomma: 0 },
  saturate:  { variable: '--dynbg-saturation', einheit: '%',  min: 0,   max: 300, nachkomma: 0 },
  contrast:  { variable: '--dynbg-contrast',   einheit: '%',  min: 0,   max: 300, nachkomma: 0 },
  xPosition: { variable: '--dynbg-position-x', einheit: '%',  min: -50, max: 50,  nachkomma: 0 },
  yPosition: { variable: '--dynbg-position-y', einheit: '%',  min: -50, max: 50,  nachkomma: 0 },
  parallax:  { variable: '--dynbg-parallax',   einheit: '%',  min: 0,   max: 100, nachkomma: 0 }
};

function begrenzeAnpassung(schluessel, wert) {
  const a = ANPASSUNGEN[schluessel];
  const n = typeof wert === 'string' && wert.trim() === '' ? NaN : Number(wert);
  if (!a || !Number.isFinite(n)) return null;
  return Number(Math.min(a.max, Math.max(a.min, n)).toFixed(a.nachkomma));
}

const GRUND_DUNKEL = 0.3;
const BILD_REGLER = ['xPosition', 'yPosition', 'dimming'];
const imBereich = (wert, max) => Number.isFinite(wert) && wert >= 0 && wert <= max;

function bildWerte(bild, settings) {
  const a = settings?.adjustment;
  const regler = (name, standard) => a?.[name] == null ? standard : begrenzeAnpassung(name, a[name]) ?? standard;
  const x = imBereich(bild?.fokusX, 100) ? bild.fokusX : 50 - regler('xPosition', 0);
  const y = imBereich(bild?.fokusY, 100) ? bild.fokusY : 50 - regler('yPosition', 0);
  const mehr = a?.autoDimming === true && imBereich(bild?.hell, 1)
    ? 0.25 * Math.max(0, (bild.hell - 0.6) / 0.4) : 0;
  const dunkel = imBereich(bild?.dunkel, 1) ? bild.dunkel : Math.min(1, regler('dimming', GRUND_DUNKEL) + mehr);
  return { x, y, dunkel };
}

function ausschnitt(bildmass, flaeche, x = 50, y = 50) {
  const bildSeite = bildmass.width / bildmass.height;
  const seite = flaeche.width / flaeche.height;
  if (!(bildSeite > 0) || !(seite > 0) || !Number.isFinite(bildSeite) || !Number.isFinite(seite)) {
    return { x: 0, y: 0, width: 1, height: 1 };
  }
  const width = Math.min(1, seite / bildSeite);
  const height = Math.min(1, bildSeite / seite);
  return { x: (1 - width) * x / 100, y: (1 - height) * y / 100, width, height };
}

function punktImBild(klick, bildmass, flaeche, x, y) {
  const teil = ausschnitt(bildmass, flaeche, x, y);
  return { x: teil.x + klick.x * teil.width, y: teil.y + klick.y * teil.height };
}

function setzeBildStil(element, werte) {
  element.style.setProperty('--dynbg-layer-x', werte.x + '%');
  element.style.setProperty('--dynbg-layer-y', werte.y + '%');
  element.style.setProperty('--dynbg-layer-dimming', String(werte.dunkel));
}

function begrenzeZahl(wert, min, max, standard) {
  if (typeof wert !== 'number' || !Number.isFinite(wert)) return standard;
  return Math.round(Math.min(max, Math.max(min, wert)));
}

// Unter dem Hash der Bilddaten abgelegt, weil ids neu vergeben werden können.
const GLUT_GRENZEN = {
  strength: { min: 10, max: 100, standard: 80 },
  interval: { min: 8, max: 90, standard: 18 },
  linger:   { min: 3, max: 600, standard: 120 },
  spread:   { min: 0, max: 300, standard: 100 },
  speed:    { min: 10, max: 300, standard: 100 }
};
const GLUT_BILD = {
  strength: { ...GLUT_GRENZEN.strength, name: 'Smoke strength', suffix: ' %' },
  linger:   { ...GLUT_GRENZEN.linger, name: 'Smoke stays', suffix: ' s' },
  spread:   { ...GLUT_GRENZEN.spread, name: 'Smoke spreads', suffix: ' %' },
  interval: { ...GLUT_GRENZEN.interval, name: 'Time between puffs', suffix: ' s' }
};
const GLUT_FIGUR = {
  size:       { min: 10, max: 300, standard: 100, name: 'Size', suffix: ' %', feld: 'groesse', teil: 'mund' },
  amount:     { min: 10, max: 250, standard: 100, name: 'Amount', suffix: ' %', feld: 'menge', teil: 'mund' },
  breath:     { min: 1, max: 60, standard: 3.2, step: 0.1, name: 'Breath length', suffix: ' s', feld: 'dauer', teiler: 1, teil: 'mund' },
  width:      { min: 20, max: 300, standard: 100, name: 'Smoke width', suffix: ' %', feld: 'breite', teil: 'mund' },
  cloud:      { min: 0, max: 300, standard: 100, name: 'Cloud size', suffix: ' %', feld: 'wolke', teil: 'mund', blow: true },
  viewer:     { min: 0, max: 100, standard: 0, name: 'Toward viewer', suffix: ' %', feld: 'zu', teil: 'mund', blow: true, ring: true },
  speed:      { min: 10, max: 300, standard: 100, name: 'Smoke speed', suffix: ' %', feld: 'tempoMund', teil: 'mund' },
  emberSize:  { min: 10, max: 300, standard: 100, name: 'Size', suffix: ' %', feld: 'glutGroesse', teil: 'glut' },
  emberSmoke: { min: 0, max: 400, standard: 100, name: 'Smoke', suffix: ' %', feld: 'rauch', teil: 'glut' },
  emberRise:  { min: 10, max: 300, standard: 100, name: 'Rise', suffix: ' %', feld: 'steigen', teil: 'glut' },
  emberWidth: { min: 50, max: 400, standard: 100, name: 'Smoke width', suffix: ' %', feld: 'dicke', teil: 'glut' },
  emberBase:  { min: 50, max: 2500, standard: 100, step: 10, name: 'Base width', suffix: ' %', feld: 'fuss', teil: 'glut' },
  emberSpeed: { min: 10, max: 300, standard: 100, name: 'Smoke speed', suffix: ' %', feld: 'tempoGlut', teil: 'glut' },
  emberGlow:  { min: 0, max: 250, standard: 100, name: 'Glow', suffix: ' %', feld: 'licht', teil: 'glut' }
};
const GLUT_FARBEN = { '#ff6fb5': 'Pink', '#b98cff': 'Lilac', '#6f9dff': 'Blue', '#5fe3e8': 'Turquoise', '#7dffa0': 'Green', '#ffd166': 'Gold', '#ff8a4c': 'Orange', '#ff4d4d': 'Red' };
const GLUT_NATUR = { mund: [1, 0.975, 0.93], glut: [0.76, 0.86, 1] };
const glutFarben = { natural: 'Natural', white: 'White', accent: 'Image color', custom: 'Custom' };
const GLUT_FARBEN_ERFOLG = { rainbow: 'Rainbow', galaxy: 'Galaxy' };
function bereinigeGlut(ember) {
  const e = { enabled: ember?.enabled !== false, glow: ember?.glow !== false, exhale: ember?.exhale !== false, sparks: ember?.sparks === true };
  for (const [k, g] of Object.entries(GLUT_GRENZEN)) e[k] = begrenzeZahl(ember?.[k], g.min, g.max, g.standard);
  e.color = typeof ember?.color === 'string' && (Object.hasOwn(glutFarben, ember.color) || Object.hasOwn(GLUT_FARBEN_ERFOLG, ember.color)) ? ember.color : 'natural';
  e.custom = typeof ember?.custom === 'string' && /^#[0-9a-f]{6}$/i.test(ember.custom) ? ember.custom : '#ff8fc0';
  return e;
}
const istStelle = p => Array.isArray(p) && p.length === 2 && p.every(z => Number.isFinite(z) && z >= -0.5 && z <= 1.5);
function leseGlutOptionen(o, nurFigur) {
  const aus = {};
  if (o?.style === 'blow' || o?.style === 'drift' || o?.style === 'rings') aus.style = o.style;
  const istFarbe = f => f === 'natural' || f === 'white' || f === 'accent' || (typeof f === 'string' && Object.hasOwn(GLUT_FARBEN_ERFOLG, f)) || (typeof f === 'string' && /^#[0-9a-f]{6}$/i.test(f));
  if (!nurFigur) for (const k of ['color', 'emberColor']) if (istFarbe(o?.[k])) aus[k] = o[k];
  if (typeof o?.sync === 'boolean') aus.sync = o.sync;
  for (const [k, g] of Object.entries(nurFigur ? GLUT_FIGUR : { ...GLUT_BILD, ...GLUT_FIGUR })) if (Number.isFinite(o?.[k])) aus[k] = Math.min(g.max, Math.max(g.min, o[k]));
  return aus;
}
function leseGlut(eintrag) {
  if (!eintrag || !(eintrag.seite > 0.05 && eintrag.seite < 20) || !Array.isArray(eintrag.punkte)) return null;
  const mitO = o => Object.keys(o).length ? { o } : {};
  const punkte = [];
  for (const p of eintrag.punkte) {
    const g = istStelle(p?.g), m = istStelle(p?.m) && istStelle(p?.w);
    if (!g && !m) continue;
    punkte.push({
      ...(g ? { g: p.g, ...(istStelle(p.e) ? { e: p.e } : {}) } : {}),
      ...(m ? { m: p.m, w: p.w } : {}),
      ...mitO(leseGlutOptionen(p?.o, true))
    });
    if (punkte.length === 8) break;
  }
  return punkte.length ? { seite: eintrag.seite, punkte, ...mitO(leseGlutOptionen(eintrag.o)) } : null;
}
function glutAufFlaeche(eintrag, seite, x = 50, y = 50, pusten = true, takt = 18, glimmen = true, frei = {}) {
  const teil = ausschnitt({ width: eintrag.seite, height: 1 }, { width: seite, height: 1 }, x, y);
  const um = p => [(p[0] - teil.x) / teil.width, (p[1] - teil.y) / teil.height];
  const imTakt = p => !!p.m && !!{ ...eintrag.o, ...p.o }.sync, erster = eintrag.punkte.findIndex(imTakt);
  return eintrag.punkte.map((p, i) => {
    const o = { ...eintrag.o, ...p.o }, aus = { ab: 1.5 + (imTakt(p) ? erster : i) * (eintrag.o?.interval ?? takt) / eintrag.punkte.length };
    const g = glimmen && p.g ? um(p.g) : null, m = pusten && p.m ? um(p.m) : null;
    if (m && o.sync) aus.sync = true;
    for (const [k, f] of Object.entries(GLUT_FIGUR)) if (o[k] != null && (f.teil === 'glut' ? g : m)) aus[f.feld] = o[k] / (f.teiler ?? 100);
    aus.groesse = (o.size ?? 100) / 100 / teil.height;
    aus.glutGroesse = (o.emberSize ?? 100) / 100 / teil.height;
    if (g) {
      aus.gx = g[0]; aus.gy = 1 - g[1];
      if (frei.funken) aus.funken = true;
      if (p.e) { const e = um(p.e); aus.ex = (e[0] - g[0]) * seite; aus.ey = g[1] - e[1]; }
    }
    if (m) {
      const w = um(p.w);
      aus.mx = m[0]; aus.my = 1 - m[1]; aus.dx = (w[0] - m[0]) * seite; aus.dy = m[1] - w[1];
      if (o.style === 'rings' && frei.ringe) aus.ringe = true;
      else if (o.style !== 'blow') aus.quillt = true;
    }
    return aus;
  }).filter(q => q.gx != null || q.mx != null);
}
function rauchTon(farbe) {
  const hex = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(String(farbe).trim());
  const z = hex ? hex.slice(1).map(h => parseInt(h, 16)) : (/^rgba?[(]/.test(String(farbe).trim()) ? String(farbe).split('(')[1].split(/[, /]+/).slice(0, 3).map(parseFloat) : null);
  if (!z || z.length !== 3 || z.some(n => !Number.isFinite(n))) return [1, 1, 1];
  const hoch = Math.max(...z, 1);
  return z.map(n => +(0.3 + 0.7 * n / hoch).toFixed(3));
}

function bereinigeEffekte(settings) {
  const g = ATMOSPHERE_GRENZEN;
  const t = { ...(settings?.transition || {}) };
  if (typeof t.atmosphere !== 'string' || !Object.hasOwn(atmosphereTypes, t.atmosphere)) t.atmosphere = 'none';
  t.atmosphereStrength = begrenzeZahl(t.atmosphereStrength, g.strength.min, g.strength.max, g.strength.standard);
  t.atmosphereSpeed = begrenzeZahl(t.atmosphereSpeed, g.speed.min, g.speed.max, g.speed.standard);
  const a = { ...(settings?.adjustment || {}) };
  a.parallax = begrenzeZahl(a.parallax, ANPASSUNGEN.parallax.min, ANPASSUNGEN.parallax.max, 0);
  a.autoDimming = a.autoDimming === true;
  return { ...settings, transition: t, adjustment: a, ember: bereinigeGlut(settings?.ember), atmospherePause: settings?.atmospherePause === true };
}

function atmospherePausiert({ sichtbar, fokus, pauseOhneFokus }) {
  return !sichtbar || (!!pauseOhneFokus && !fokus);
}

function parallaxVersatz(staerke, nx, ny) {
  const s = Math.min(100, Math.max(0, Number.isFinite(staerke) ? staerke : 0));
  const m = (s / 100) * PARALLAX_MAX;
  const kl = v => Math.min(1, Math.max(-1, Number.isFinite(v) ? v : 0));
  return { dx: kl(nx) * m, dy: kl(ny) * m, skala: 1 + 2 * m };
}

function zufall(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const glatt = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

let herzCache = null;
function herzPunkte(n = 160) {
  if (herzCache?.length === n) return herzCache;
  const M = 3200, dicht = [], laenge = [0];
  for (let i = 0; i < M; i++) {
    const t = (i / M) * 2 * Math.PI;
    dicht.push([16 * Math.pow(Math.sin(t), 3), -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]);
  }
  for (let i = 0; i < M; i++) laenge.push(laenge[i] + Math.hypot(dicht[(i + 1) % M][0] - dicht[i][0], dicht[(i + 1) % M][1] - dicht[i][1]));
  const roh = [];
  let j = 0;
  for (let k = 0; k < n; k++) {
    const ziel = laenge[M] * k / n;
    while (laenge[j + 1] < ziel) j++;
    const p = dicht[j], q = dicht[(j + 1) % M], f = (ziel - laenge[j]) / ((laenge[j + 1] - laenge[j]) || 1);
    roh.push([p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]);
  }
  let flaeche = 0, cx = 0, cy = 0;
  for (let i = 0; i < n; i++) {
    const [x0, y0] = roh[i], [x1, y1] = roh[(i + 1) % n], c = x0 * y1 - x1 * y0;
    flaeche += c; cx += (x0 + x1) * c; cy += (y0 + y1) * c;
  }
  cx /= 3 * flaeche; cy /= 3 * flaeche;
  herzCache = roh.map(([x, y]) => [(x - cx) / 16, (y - cy) / 16]);
  return herzCache;
}

function imPolygon(x, y, poly) {
  let innen = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) innen = !innen;
  }
  return innen;
}

function herzEndgroesse(breite, hoehe) {
  const poly = herzPunkte();
  const w = Math.max(1, breite) / 2, h = Math.max(1, hoehe) / 2, N = 24, rand = [];
  for (let i = 0; i <= N; i++) {
    const f = -1 + 2 * i / N;
    rand.push([f * w, -h], [f * w, h], [-w, f * h], [w, f * h]);
  }
  let lo = 0, hi = Math.hypot(w, h) * 4;
  for (let i = 0; i < 36; i++) {
    const mitte = (lo + hi) / 2;
    if (rand.every(([x, y]) => imPolygon(x / mitte, y / mitte, poly))) hi = mitte; else lo = mitte;
  }
  return Math.ceil(hi * 1.03 + 2);
}

function herzBeschnitt() {
  const poly = herzPunkte();
  const zahl = v => String(Math.round(v * 10000) / 10000);
  const voll = 'polygon(' + poly.map(([x, y]) => 'calc(50% + ' + zahl(x) + ' * var(--bm-herz-r, 100vmax)) calc(50% + ' + zahl(y) + ' * var(--bm-herz-r, 100vmax))').join(', ') + ')';
  const zu = 'polygon(' + poly.map(() => '50% 50%').join(', ') + ')';
  return { voll, zu };
}

function bluetenPlan(anzahl, seed) {
  const z = zufall(seed);
  const stufen = [
    { s: [26, 38], d: [19, 25], o: 0.62, sw: 4 },
    { s: [42, 58], d: [13, 17], o: 0.8, sw: 6 },
    { s: [66, 90], d: [8.5, 11.5], o: 0.95, sw: 9 }
  ];
  const zw = (a, b) => a + z() * (b - a);
  return Array.from({ length: anzahl }, (_, i) => {
    const st = stufen[i % 3];
    const d = zw(st.d[0], st.d[1]);
    const vorz = z() < 0.5 ? -1 : 1;
    return {
      x: Math.round(zw(-2, 102) * 10) / 10,
      y0: Math.round(zw(2, 96)),
      s: Math.round(zw(st.s[0], st.s[1])),
      d: Math.round(d * 10) / 10,
      v: -Math.round(z() * d * 10) / 10,
      sw: Math.round(vorz * zw(st.sw * 0.5, st.sw)),
      rot: Math.round(vorz * zw(360, 900)),
      flip: Math.round(-vorz * zw(60, 150)),
      o: st.o,
      bild: i % 3 === 1 ? (z() < 0.5 ? 1 : 2) : (z() < 0.7 ? 0 : 2)
    };
  });
}

function atmoElemente(art, seed = 3) {
  const z = zufall(seed);
  const zw = (a, b) => a + z() * (b - a);
  const r1 = v => Math.round(v * 10) / 10;
  if (art === 'fireflies') {
    const stufen = [
      { n: 9, s: [40, 56], o: 0.8, ax: 2.2, ay: 3, dm: [26, 34] },
      { n: 8, s: [62, 84], o: 1, ax: 3.4, ay: 4.4, dm: [20, 28] },
      { n: 5, s: [96, 124], o: 1, ax: 4.6, ay: 5.6, dm: [16, 22] }
    ];
    return stufen.flatMap((st, k) => Array.from({ length: st.n }, () => {
      const dm = zw(st.dm[0], st.dm[1]), dp = zw(3.8, 8.5);
      const vz = z() < 0.5 ? -1 : 1, vy = z() < 0.5 ? -1 : 1;
      return {
        kinder: [],
        stil: '--x:' + r1(zw(2, 98)) + '%;--y0:' + r1(zw(6, 94)) + '%;--s:' + Math.round(zw(st.s[0], st.s[1])) + 'px;--ax:' + r1(vz * zw(st.ax * 0.5, st.ax)) + 'vw;--ay:' + r1(vy * zw(st.ay * 0.5, st.ay)) + 'vh;--dm:' + r1(dm) + 's;--dp:' + r1(dp) + 's;--vm:-' + r1(z() * dm) + 's;--vp:-' + r1(z() * dp) + 's;--o:' + st.o + ';background-image:var(--bm-tex-leucht' + (z() < 0.6 ? 'A' : 'B') + ')'
      };
    }));
  }
  if (art === 'hearts') {
    const stufen = [
      { n: 6, s: [16, 24], o: 0.55, sw: 1.4, d: [26, 34] },
      { n: 6, s: [28, 40], o: 0.75, sw: 2.4, d: [19, 25] },
      { n: 4, s: [46, 64], o: 0.9, sw: 3.4, d: [14, 18] }
    ];
    return stufen.flatMap(st => Array.from({ length: st.n }, (_, i) => {
      const d = zw(st.d[0], st.d[1]), dw = zw(4.5, 8);
      return {
        kinder: [],
        stil: '--x:' + r1(zw(3, 97)) + '%;--y0:' + r1(zw(8, 92)) + '%;--s:' + Math.round(zw(st.s[0], st.s[1])) + 'px;--d:' + r1(d) + 's;--v:-' + r1(z() * d) + 's;--sw:' + r1(zw(st.sw * 0.6, st.sw)) + 'vw;--rot:' + Math.round(zw(6, 14)) + 'deg;--dw:' + r1(dw) + 's;--vw:-' + r1(z() * dw) + 's;--o:' + st.o + ';background-image:var(--bm-tex-herz' + (i % 3) + ')'
      };
    }));
  }
  if (art === 'shootingstars') {
    return Array.from({ length: 5 }, (_, i) => {
      const d = zw(15, 30);
      const neigung = zw(14, 32), links = i % 2 === 1;
      return {
        kinder: [],
        stil: '--x:' + r1(links ? zw(50, 96) : zw(2, 46)) + '%;--y0:' + r1(zw(4, 46)) + '%;--w:' + r1(zw(13, 21)) + 'vw;--len:' + r1(zw(42, 68)) + 'vw;--ang:' + r1(links ? 180 - neigung : neigung) + 'deg;--d:' + r1(d) + 's;--v:' + (i === 0 ? '1.5' : '-' + r1(z() * d)) + 's'
      };
    });
  }
  if (art === 'rain') {
    return Array.from({ length: 8 }, () => {
      const d = zw(20, 36), s = zw(13, 22), y0 = zw(4, 42);
      return {
        kinder: ['DynamicBackgrounds-spur', 'DynamicBackgrounds-tropfen'],
        stil: '--x:' + r1(zw(4, 96)) + '%;--y0:' + r1(y0) + '%;--s:' + r1(s) + 'px;--tw:' + r1(Math.max(2, s * 0.26)) + 'px;--L:' + r1(Math.min(zw(20, 46), 94 - y0)) + 'vh;--d:' + r1(d) + 's;--v:-' + r1(z() * d) + 's'
      };
    });
  }
  return [];
}

function rauschfeld(b, h, zx, zy, oktaven, seed, bestand = 0.5) {
  const z = zufall(seed), aus = new Float32Array(b * h);
  let amp = 1, summe = 0;
  for (let o = 0; o < oktaven; o++) {
    const fx = zx * Math.pow(2, o), fy = zy * Math.pow(2, o);
    const gb = Math.ceil(fx) + 2, gh = Math.ceil(fy) + 2, gitter = new Float32Array(gb * gh);
    for (let i = 0; i < gitter.length; i++) gitter[i] = z();
    for (let y = 0; y < h; y++) {
      const gy = y / h * fy, y0 = Math.floor(gy), ty = glatt(0, 1, gy - y0);
      for (let x = 0; x < b; x++) {
        const gx = x / b * fx, x0 = Math.floor(gx), tx = glatt(0, 1, gx - x0);
        const a = gitter[y0 * gb + x0], c = gitter[y0 * gb + x0 + 1], d = gitter[(y0 + 1) * gb + x0], e = gitter[(y0 + 1) * gb + x0 + 1];
        aus[y * b + x] += amp * ((a + (c - a) * tx) * (1 - ty) + (d + (e - d) * tx) * ty);
      }
    }
    summe += amp; amp *= bestand;
  }
  for (let i = 0; i < aus.length; i++) aus[i] /= summe;
  return aus;
}

// Darf auf nichts außerhalb zugreifen, weil der Quelltext als Ganzes in einen Worker geht.
function rauchMotor(canvas, { hoehe: DH = 420, gitter: GH = 128, druck: DRUCK = 28, takt: TAKT = 1 / 45 } = {}) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'low-power' });
  if (!gl || !gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return null;
  const vs = '#version 300 es\nin vec2 p;out vec2 u;void main(){u=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
  const kopf = '#version 300 es\nprecision highp float;in vec2 u;out vec4 o;uniform sampler2D a,b;uniform vec2 t,r;uniform float s,d,k;';
  const shader = (art, text) => { const x = gl.createShader(art); gl.shaderSource(x, text); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
  const vert = shader(gl.VERTEX_SHADER, vs);
  const programm = text => {
    const p = gl.createProgram();
    gl.attachShader(p, vert); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, kopf + text)); gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
    const ort = {};
    for (const n of ['a', 'b', 't', 'r', 's', 'd', 'k', 'm', 'v', 'f']) ort[n] = gl.getUniformLocation(p, n);
    return { p, ort };
  };
  const P = {
    trage: programm('void main(){vec2 v=texture(b,u).xy;o=texture(a,u-d*v/vec2(s,1.))*k;}'),
    trageDicht: programm('vec4 cr(vec2 q){vec2 x=q/t-.5,f=fract(x),c=floor(x)+.5;vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2;vec2 p0=(c-1.)*t,p1=(c+w2/w)*t,p2=(c+2.)*t;float S=w.x*w0.y+w0.x*w.y+w.x*w.y+w3.x*w.y+w.x*w3.y;return (texture(a,vec2(p1.x,p0.y))*w.x*w0.y+texture(a,vec2(p0.x,p1.y))*w0.x*w.y+texture(a,p1)*w.x*w.y+texture(a,vec2(p2.x,p1.y))*w3.x*w.y+texture(a,vec2(p1.x,p2.y))*w.x*w3.y)/S;}void main(){vec2 v=texture(b,u).xy,q=u-d*v/vec2(s,1.);vec2 h=t*.5;vec4 A=texture(a,q-h),B=texture(a,q+h),C=texture(a,q+vec2(h.x,-h.y)),D=texture(a,q+vec2(-h.x,h.y));vec2 w=t*2.2;vec4 M=(texture(a,q+vec2(w.x,0.))+texture(a,q-vec2(w.x,0.))+texture(a,q+vec2(0.,w.y))+texture(a,q-vec2(0.,w.y)))*.25;o=mix(clamp(cr(q),min(min(A,B),min(C,D)),max(max(A,B),max(C,D))),M,1.-exp(-d*.3))*k*step(0.,q.x)*step(q.x,1.)*step(0.,q.y)*step(q.y,1.);}'),
    spritze: programm('uniform vec3 m;uniform vec4 v;void main(){vec2 q=(u-m.xy)*vec2(s,1.);float g=exp(-dot(q,q)/(m.z*m.z));o=texture(a,u)+v*g;}'),
    auftrieb: programm('uniform float f;uniform vec3 m;vec2 g2(vec2 p){float n=sin(dot(p,vec2(127.1,311.7)))*43758.5453;float w=fract(n)*6.2832+m.x*(.6+fract(n*7.3)*1.2);return vec2(cos(w),sin(w));}float N(vec2 p){vec2 i=floor(p),q=fract(p),w=q*q*q*(q*(q*6.-15.)+10.);return mix(mix(dot(g2(i),q),dot(g2(i+vec2(1.,0.)),q-vec2(1.,0.)),w.x),mix(dot(g2(i+vec2(0.,1.)),q-vec2(0.,1.)),dot(g2(i+vec2(1.,1.)),q-vec2(1.,1.)),w.x),w.y);}vec2 K(vec2 p){float e=.04;return vec2(N(p+vec2(0.,e))-N(p-vec2(0.,e)),N(p-vec2(e,0.))-N(p+vec2(e,0.)))/(2.*e);}void main(){vec2 v=texture(a,u).xy;float c=texture(b,u).x;vec2 q=u*vec2(s,1.);vec2 w=K(q*4.)*.55+K(q*9.+3.)*.6+K(q*19.+9.)*.5,W=K(q*1.7+5.);o=vec4(v+(vec2(0.,min(c,1.5)*f)+W*.11+w*smoothstep(0.,.6,c)*k)*d,0.,1.);}'),
    wirbel: programm('void main(){float l=texture(a,u-vec2(t.x,0.)).y,r2=texture(a,u+vec2(t.x,0.)).y,n=texture(a,u+vec2(0.,t.y)).x,m2=texture(a,u-vec2(0.,t.y)).x;o=vec4((r2-l-n+m2)*.5/t.y,0.,0.,1.);}'),
    verstaerke: programm('void main(){float l=abs(texture(b,u-vec2(t.x,0.)).x),r2=abs(texture(b,u+vec2(t.x,0.)).x),n=abs(texture(b,u+vec2(0.,t.y)).x),m2=abs(texture(b,u-vec2(0.,t.y)).x),c=texture(b,u).x;vec2 g=vec2(n-m2,l-r2);g/=length(g)+1e-3;o=vec4(texture(a,u).xy+g*vec2(1.,1.)*c*k*t.y*d,0.,1.);}'),
    divergenz: programm('void main(){float l=texture(a,u-vec2(t.x,0.)).x,r2=texture(a,u+vec2(t.x,0.)).x,m2=texture(a,u-vec2(0.,t.y)).y,n=texture(a,u+vec2(0.,t.y)).y;o=vec4((r2-l+n-m2)*.5/t.y,0.,0.,1.);}'),
    loese: programm('float Q(vec2 q){return texture(a,q).x*step(0.,q.x)*step(q.x,1.)*step(0.,q.y)*step(q.y,1.);}void main(){float l=Q(u-vec2(t.x,0.)),r2=Q(u+vec2(t.x,0.)),m2=Q(u-vec2(0.,t.y)),n=Q(u+vec2(0.,t.y));o=vec4((l+r2+m2+n-texture(b,u).x*t.y*t.y)*.25,0.,0.,1.);}'),
    ziehe: programm('float Q(vec2 q){return texture(b,q).x*step(0.,q.x)*step(q.x,1.)*step(0.,q.y)*step(q.y,1.);}void main(){float l=Q(u-vec2(t.x,0.)),r2=Q(u+vec2(t.x,0.)),m2=Q(u-vec2(0.,t.y)),n=Q(u+vec2(0.,t.y));o=vec4(texture(a,u).xy-vec2(r2-l,n-m2)*.5/t.y,0.,1.);}'),
    zeige: programm('float h(vec2 q){return texture(a,q).x;}void main(){float c=h(u);vec2 e=t*7.;float w=(h(u+vec2(e.x,0.))+h(u-vec2(e.x,0.))+h(u+vec2(0.,e.y))+h(u-vec2(0.,e.y)))*.25;float li=clamp((h(u+vec2(e.x,-e.y)*1.5)-h(u+vec2(-e.x,e.y)*1.5))*.55,-1.,1.);float A=(1.-exp(-pow(c*.7+w*.4+1e-5,.72)*1.75))*k;vec3 F=mix(vec3(.66,.69,.76),vec3(.95,.96,1.),clamp(.5+li*.5+c*.22,0.,1.));float z=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;A=clamp(A+z/255.*step(.002,A),0.,.92);o=vec4(F*A,A);}')
  };
  const puffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, puffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const feld = (b, h, zwei) => {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    for (const [n, w] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, n, w);
    gl.texImage2D(gl.TEXTURE_2D, 0, zwei ? gl.RG16F : gl.R16F, b, h, 0, zwei ? gl.RG : gl.RED, gl.HALF_FLOAT, null);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    return { tex, fb, b, h };
  };
  const paar = (b, h, zwei) => { const x = { vorn: feld(b, h, zwei), hinten: feld(b, h, zwei), tausche() { [x.vorn, x.hinten] = [x.hinten, x.vorn]; } }; return x; };
  let v, c, dr, di, wi, seite = 0, staerke = 0.6, zeit = 0, dt = TAKT;
  function baue() {
    for (const f of [v?.vorn, v?.hinten, c?.vorn, c?.hinten, dr?.vorn, dr?.hinten, di, wi]) if (f) { gl.deleteTexture(f.tex); gl.deleteFramebuffer(f.fb); }
    const gb = Math.round(GH * seite), db = Math.round(DH * seite);
    v = paar(gb, GH, true); dr = paar(gb, GH, false); di = feld(gb, GH, false); wi = feld(gb, GH, false); c = paar(db, DH, false);
  }
  function male(prog, ziel, A, B, werte = {}) {
    gl.useProgram(prog.p);
    const bez = ziel || { fb: null, b: canvas.width, h: canvas.height };
    gl.bindFramebuffer(gl.FRAMEBUFFER, bez.fb); gl.viewport(0, 0, bez.b, bez.h);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, A.tex); gl.uniform1i(prog.ort.a, 0);
    if (B) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, B.tex); gl.uniform1i(prog.ort.b, 1); }
    const raster = A;
    gl.uniform2f(prog.ort.t, 1 / raster.b, 1 / raster.h); gl.uniform1f(prog.ort.s, seite); gl.uniform1f(prog.ort.d, dt); gl.uniform1f(prog.ort.k, werte.k ?? 1);
    if (werte.m) gl.uniform3f(prog.ort.m, ...werte.m);
    if (werte.v) gl.uniform4f(prog.ort.v, ...werte.v);
    if (werte.f != null) gl.uniform1f(prog.ort.f, werte.f);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  const muender = [
    { x: 0.025, y: 0.2, w: 0.5, alle: 19, dauer: 4.2, ab: 0.2, kraft: 1 },
    { x: 0.975, y: 0.26, w: Math.PI - 0.45, alle: 22, dauer: 4.4, ab: 6.5, kraft: 1 },
    { x: 0.42, y: 0.03, w: 1.25, alle: 26, dauer: 3.8, ab: 12.5, kraft: 0.85 },
    { x: 0.74, y: 0.03, w: 2.0, alle: 31, dauer: 3.4, ab: 18, kraft: 0.75 }
  ];
  function atme(m) {
    const t = zeit - m.ab;
    if (t < 0) return;
    const p = (t % m.alle) / m.dauer, nr = Math.floor(t / m.alle);
    if (p >= 1) return;
    const druck = Math.sin(Math.PI * Math.pow(p, 0.6)) * m.kraft;
    const w = m.w + 0.16 * Math.sin(nr * 2.4 + m.x * 9) + 0.26 * Math.sin(zeit * 1.9 + m.x * 7) + 0.13 * Math.sin(zeit * 4.7);
    const breit = 0.03 + 0.034 * p, ort = [m.x + 0.006 * Math.sin(zeit * 3.7), m.y + 0.008 * Math.sin(zeit * 4.9), breit];
    male(P.spritze, v.hinten, v.vorn, null, { m: ort, v: [Math.cos(w) * druck * 3.7 * dt, Math.sin(w) * druck * 3.7 * dt, 0, 0] }); v.tausche();
    const stoss = 0.8 + 0.2 * Math.sin(zeit * 8.5 + nr);
    male(P.spritze, c.hinten, c.vorn, null, { m: [ort[0], ort[1], breit * 1.05], v: [druck * stoss * 21 * dt, 0, 0, 0] }); c.tausche();
  }
  function schritt() {
    zeit += dt;
    male(P.trage, v.hinten, v.vorn, v.vorn, { k: Math.exp(-0.62 * dt) }); v.tausche();
    for (const m of muender) atme(m);
    male(P.spritze, v.hinten, v.vorn, null, { m: [0.5 + 0.4 * Math.sin(zeit * 0.23), 0.5 + 0.35 * Math.sin(zeit * 0.31 + 1), 0.22], v: [Math.cos(zeit * 0.37) * 0.05 * dt, Math.sin(zeit * 0.29) * 0.04 * dt, 0, 0] }); v.tausche();
    male(P.auftrieb, v.hinten, v.vorn, c.vorn, { f: 0.022, k: 1.25, m: [zeit, 0, 0] }); v.tausche();
    male(P.wirbel, wi, v.vorn);
    male(P.verstaerke, v.hinten, v.vorn, wi, { k: 5 }); v.tausche();
    male(P.divergenz, di, v.vorn);
    for (let i = 0; i < DRUCK; i++) { male(P.loese, dr.hinten, dr.vorn, di); dr.tausche(); }
    male(P.ziehe, v.hinten, v.vorn, dr.vorn); v.tausche();
    male(P.trageDicht, c.hinten, c.vorn, v.vorn, { k: Math.exp(-0.03 * dt) }); c.tausche();
  }
  function zeichne() { male(P.zeige, null, c.vorn, null, { k: staerke }); }
  return {
    groesse(b, h) { canvas.width = b; canvas.height = h; const s = b / h; if (Math.abs(s - seite) > 0.01) { seite = s; baue(); } },
    staerke(s) { staerke = s; },
    weiter(echt) { const sekunden = echt * 0.75, n = Math.max(1, Math.ceil(sekunden / TAKT - 1e-6)); if (sekunden > 0) { dt = sekunden / n; for (let i = 0; i < n; i++) schritt(); } zeichne(); },
    ende() { gl.getExtension('WEBGL_lose_context')?.loseContext(); }
  };
}

// Darf auf nichts außerhalb zugreifen, weil der Quelltext als Ganzes in einen Worker geht.
function glutMotor(canvas, { gitter: GH = 150, druck: DRUCK = 26, takt: TAKT = 1 / 60 } = {}) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'low-power' });
  if (!gl || !gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return null;
  const genau = gl.getExtension('EXT_color_buffer_float') && gl.getExtension('OES_texture_float_linear') && gl.getExtension('EXT_float_blend');
  const kopf = '#version 300 es\nprecision highp float;in vec2 u;out vec4 o;uniform sampler2D a,b;uniform vec2 t;uniform float s,d,k,f,z;uniform vec3 m;uniform vec4 v;';
  const shader = (art, text) => { const x = gl.createShader(art); gl.shaderSource(x, text); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
  const vert = shader(gl.VERTEX_SHADER, '#version 300 es\nin vec2 p;out vec2 u;void main(){u=p*.5+.5;gl_Position=vec4(p,0.,1.);}');
  const programm = text => {
    const p = gl.createProgram();
    gl.attachShader(p, vert); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, kopf + text)); gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
    const ort = {};
    for (const n of ['a', 'b', 't', 's', 'd', 'k', 'f', 'z', 'm', 'v', 'n', 'i', 'j']) ort[n] = gl.getUniformLocation(p, n);
    return { p, ort };
  };
  const ortVon = (p, namen) => Object.fromEntries(namen.map(n => [n, gl.getUniformLocation(p, n)]));
  const RAUM = '.3', LUFT = 230;
  const FAHNE = 96, FL = 300, FQ = 64;
  const baueFahne = abgabe => {
    const p = gl.createProgram(), vtext = '#version 300 es\nprecision highp float;uniform vec4 K[96];uniform vec4 w,h,r,zi;uniform vec3 v;uniform float s;out float G,A,D;vec4 k(int i){return K[clamp(i,0,95)];}vec3 F(float y,float g){int i=int(floor(y));float f=y-float(i);vec4 p0=k(i-1),p1=k(i),p2=k(i+1),p3=k(i+2);vec4 P=.5*(2.*p1+(p2-p0)*f+(2.*p0-5.*p1+4.*p2-p3)*f*f+(3.*p1-p0-3.*p2+p3)*f*f*f);float a=max(v.x-P.z,0.);vec2 d=normalize(mix(r.xy,r.zw,smoothstep(0.,1.6,a)));vec2 o=vec2(d.y,-d.x);float t=P.z*v.z+w.z,m=smoothstep(.0,w.w,a),W=max(P.w,.0004);float S=sin(t*2.1+g*2.2)*.46+sin(t*3.7+g*3.9+1.7)*.3+sin(t*6.1-g*5.3+.6)*.17*m+sin(t*9.7+g*7.1+2.2)*.04*m;float H=sin(t*2.9+g*2.7+4.)*.5+sin(t*5.3-g*4.6+.9)*.3+sin(t*8.3+g*6.4)*.16*m;vec2 X=P.xy*vec2(s,1.)+o*W*mix(g*.9,S+g*.32,m)+d*W*H*.85*m*m;return vec3(X,P.z);}void main(){int c=gl_VertexID/6,n=gl_VertexID-c*6,N=int(h.y),a=c/N,b=c-a*N;int da=(n==1||n==2||n==4)?1:0,db=(n==2||n==4||n==5)?1:0;float y=float(a+da)/h.x*v.y,g=float(b+db)/h.y*2.-1.;vec3 X=F(y,g),g1=F(y,g+.025),g0=F(y,g-.025),y1=F(y+.3,g),y0=F(max(y-.3,0.),g);vec2 dg=(g1-g0).xy/.05,dt=(y1-y0).xy/max(y0.z-y1.z,.012);D=1./(abs(dg.x*dt.y-dg.y*dt.x)+w.x+w.y*smoothstep(.1,3.,v.x-X.z));A=max(v.x-X.z,0.);if(h.w>0.){float E=(X.z-h.z)/h.w;D*=E<=0.||E>=1.?0.:smoothstep(0.,.06,E)*(1.-.25*E)*(1.-smoothstep(.6,1.,E));}G=g;gl_Position=vec4(X.xy*zi.xy+zi.zw,0.,1.);}';
    const ftext = abgabe ? '#version 300 es\nprecision highp float;in float G,A,D;out vec4 o;uniform vec3 n,u;void main(){float x=clamp((A-.33*u.x)/(.67*u.x),0.,1.),d=D*u.y*smoothstep(0.,.3,1.-G*G)*6.*x*(1.-x)/(.67*u.x)*u.z;o=vec4(n.xy*min(d,.5),0.,0.);}' : '#version 300 es\nprecision highp float;in float G,A,D;out vec4 o;uniform vec3 n,u;void main(){float d=D*u.y*smoothstep(0.,.3,1.-G*G)*(1.-smoothstep(.33*u.x,u.x,A))*smoothstep(0.,.05,A);float a=clamp(1.-exp(-d),0.,.85)*u.z;vec3 C=mix(vec3(.76,.8,.87),vec3(1.),clamp(.2+d*.9,0.,1.))*n;o=vec4(C*a,a);}';
    gl.attachShader(p, shader(gl.VERTEX_SHADER, vtext)); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, ftext)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return { p, ort: ortVon(p, ['K', 'w', 'h', 'r', 'zi', 'v', 's', 'n', 'u']) };
  };
  const fahnenBild = baueFahne(false), fahnenAbgabe = baueFahne(true);
  const RING_N = 96, RING_Q = 8;
  const baueRing = abgabe => {
    const p = gl.createProgram(), von = abgabe ? fahnenAbgabe : fahnenBild;
    const vtext = '#version 300 es\nprecision highp float;uniform vec4 c,e,q,zi;out float G,A,D;vec2 P(float f){float w=1.+c.w*(.6*sin(3.*f+q.z)+.4*sin(5.*f-q.z*1.3+1.7)+.25*sin(2.*f+q.z*.7+4.));return(e.xy*cos(f)+e.zw*sin(f))*w;}void main(){int h=gl_VertexID/6,n=gl_VertexID-h*6,a=h/' + RING_Q + ',b=h-a*' + RING_Q + ';int da=(n==1||n==2||n==4)?1:0,db=(n==2||n==4||n==5)?1:0;float f=float(a+da)/' + RING_N + '.*6.2831853,g=float(b+db)/' + RING_Q + '.*2.-1.;vec2 T=(P(f+.02)-P(f-.02))/.04;vec2 N=vec2(T.y,-T.x)/(length(T)+1e-4)*sign(e.x*e.w-e.y*e.z);float W=c.z*(1.+.3*sin(2.*f+q.z*.8+2.)+.15*sin(4.*f-q.z));vec2 X=c.xy+P(f)+N*W*g;D=(1.+.3*sin(3.*f+q.z*1.1)+.2*sin(7.*f-q.z*.7))/(W+.004);A=q.y;G=g;gl_Position=vec4(X*zi.xy+zi.zw,0.,1.);}';
    gl.attachShader(p, shader(gl.VERTEX_SHADER, vtext));
    gl.attachShader(p, gl.getAttachedShaders(von.p).find(s => gl.getShaderParameter(s, gl.SHADER_TYPE) === gl.FRAGMENT_SHADER));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return { p, ort: ortVon(p, ['c', 'e', 'q', 'zi', 'n', 'u']) };
  };
  const ringBild = baueRing(false), ringAbgabe = baueRing(true);
  const FUNKEN = 48;
  const funkenProg = (() => {
    const p = gl.createProgram();
    gl.attachShader(p, shader(gl.VERTEX_SHADER, '#version 300 es\nprecision highp float;uniform vec4 S[' + FUNKEN + '];out float B;void main(){vec4 q=S[gl_VertexID];B=q.w;gl_PointSize=q.z;gl_Position=vec4(q.x*2.-1.,q.y*2.-1.,0.,1.);}'));
    gl.attachShader(p, shader(gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float;in float B;out vec4 o;void main(){vec2 c=gl_PointCoord*2.-1.;float r=dot(c,c),a=exp(-r*4.5)*smoothstep(1.,.6,r);vec3 C=mix(vec3(1.,.3,.06),vec3(1.,.88,.45),clamp(B*B,0.,1.));o=vec4(C*a*B,0.);}'));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return { p, ort: ortVon(p, ['S']) };
  })();
  const funkenFeld = new Float32Array(FUNKEN * 4);
  const N = 'vec2 g2(vec2 p){float n=sin(dot(p,vec2(127.1,311.7)))*43758.5453;float w=fract(n)*6.2832+z*(.6+fract(n*7.3)*1.2);return vec2(cos(w),sin(w));}float N(vec2 p){vec2 i=floor(p),q=fract(p),w=q*q*q*(q*(q*6.-15.)+10.);return mix(mix(dot(g2(i),q),dot(g2(i+vec2(1.,0.)),q-vec2(1.,0.)),w.x),mix(dot(g2(i+vec2(0.,1.)),q-vec2(0.,1.)),dot(g2(i+vec2(1.,1.)),q-vec2(1.,1.)),w.x),w.y);}';
  const K = N + 'vec2 K(vec2 p){float e=.05;return vec2(N(p+vec2(0.,e))-N(p-vec2(0.,e)),N(p-vec2(e,0.))-N(p+vec2(e,0.)))/(2.*e);}';
  const STROM = K + 'uniform vec3 n,j;float E(float a){return a<=0.||a>=1.?0.:smoothstep(0.,.07,a)*(1.-.22*a)*(1.-smoothstep(.62,1.,a));}float alter(float x){float q=clamp(x/m.z,0.,1.22);return v.z*q/(1.25-q);}float breit(float x,float t){return v.w+k*max(x,0.)+j.x*t*t/(t*t+1.2);}float S(out float t){vec2 p=(u-m.xy)*vec2(s,1.),Q=vec2(-v.y,v.x);float x=dot(p,v.xy);t=alter(x);float b=breit(x,min(t,4.)),a=smoothstep(.02,.45,x/m.z);p.y-=j.y*min(t,3.)*min(t,3.);vec2 g=p-v.xy*z*.12*m.z;p+=(K(g/(b*2.6+.02)+n.z)*.62+K(g/(b*1.1+.012)+n.z*1.7)*.3+K(g/(b*.45+.008)+n.z*.6)*.12)*b*.5*a;x=dot(p,v.xy);float y=dot(p,Q);t=alter(x);b=breit(x,min(t,4.));float h=y/b;vec2 l=vec2((f-t)*3.4+n.z,h*.9+n.z*.3);l+=vec2(N(l*.9),N(l*.9+7.))*.6*a;float r=.55+N(l*vec2(1.,1.2))*1.0+N(l*vec2(2.1,2.6)+3.)*.55+N(l*vec2(4.2,5.6)+9.)*.28;float c=exp(-h*h*mix(1.9,1.15,a));return E((f-t)/n.x)*c*mix(1.,smoothstep(.02,1.02,r),a*j.z)*pow(v.w/b,.36)*smoothstep(-v.w,v.w*.6,x)*n.y;}';
  const P = {
    trage: programm('void main(){vec2 w=texture(b,u).xy;o=vec4(texture(a,u-d*w/vec2(s,1.)).xy*k,0.,1.);}'),
    strahl: programm(K + 'uniform vec3 n;void main(){vec4 w=texture(a,u);vec2 p=(u-m.xy)*vec2(s,1.);float x=dot(p,v.xy),y=dot(p,vec2(-v.y,v.x)),q=clamp(x/m.z,0.,1.),b=v.w+k*max(x,0.);float U=v.z*(1.-.9*pow(q,1.25)),g=smoothstep(-b,b*.3,x)*(1.-smoothstep(f*.75,f+b,x))*(1.-smoothstep(.7,1.12,x/m.z));float h=g*exp(-y*y/(b*b)),j=g*exp(-y*y/(b*b*2.5));vec2 l=p*(1./(v.w*2.+k*m.z*.6+.03)),o2=p*17.;l=K(l+n.z)*.5+K(o2+n.z*.7)*.5;o=vec4(mix(w.xy,v.xy*U,h*(1.-exp(-d*n.x)))+l*j*v.z*q*n.y*d,w.z,1.);}'),
    quelle: programm('void main(){vec4 w=texture(a,u);vec2 p=(u-m.xy)*vec2(s,1.);w.z+=k*exp(-dot(p,p)/(m.z*m.z));o=w;}'),
    trageDunst: programm(K + 'vec4 cr(vec2 q){vec2 x=q/t-.5,f=fract(x),c=floor(x)+.5;vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2;vec2 p0=(c-1.)*t,p1=(c+w2/w)*t,p2=(c+2.)*t;float S=w.x*w0.y+w0.x*w.y+w.x*w.y+w3.x*w.y+w.x*w3.y;return (texture(a,vec2(p1.x,p0.y))*w.x*w0.y+texture(a,vec2(p0.x,p1.y))*w0.x*w.y+texture(a,p1)*w.x*w.y+texture(a,vec2(p2.x,p1.y))*w3.x*w.y+texture(a,vec2(p1.x,p2.y))*w.x*w3.y)/S;}void main(){vec2 F=vec2(s,1.)+2.*' + RAUM + ',p=u*F-' + RAUM + ',S=p/vec2(s,1.);vec2 w=texture(b,clamp(S,0.,1.)).xy*step(0.,S.x)*step(S.x,1.)*step(0.,S.y)*step(S.y,1.)+(K(p*1.15+3.)*.026+K(p*2.9)*.017+K(p*6.7+8.)*.012+K(p*14.)*.007)*(.25+.75*f)+(max(-p,0.)-max(p-vec2(s,1.),0.))*.16;vec2 q=clamp(u-d*w/F,t*.5,1.-t*.5),h=t*.5;vec4 A=texture(a,q-h),B=texture(a,q+h),C=texture(a,q+vec2(h.x,-h.y)),D=texture(a,q+vec2(-h.x,h.y));vec2 e=t*2.6,g=t*6.;vec4 M=(texture(a,q+vec2(e.x,0.))+texture(a,q-vec2(e.x,0.))+texture(a,q+vec2(0.,e.y))+texture(a,q-vec2(0.,e.y)))*.25;o=mix(clamp(cr(q),min(min(A,B),min(C,D)),max(max(A,B),max(C,D))),mix(M,(texture(a,q+vec2(g.x,g.y))+texture(a,q-vec2(g.x,g.y))+texture(a,q+vec2(g.x,-g.y))+texture(a,q+vec2(-g.x,g.y)))*.25,.35),1.-exp(-d*(.28+.62*f)))*k;}'),
    schiebe: programm('void main(){vec4 w=texture(a,u);vec2 p=(u-m.xy)*vec2(s,1.);w.xy+=v.xy*exp(-dot(p,p)/(m.z*m.z));o=w;}'),
    wirbel: programm('void main(){o=vec4((texture(a,u+vec2(t.x,0.)).y-texture(a,u-vec2(t.x,0.)).y-texture(a,u+vec2(0.,t.y)).x+texture(a,u-vec2(0.,t.y)).x)*.5/t.y,0.,0.,1.);}'),
    verstaerke: programm('void main(){vec4 w=texture(a,u);float l=abs(texture(b,u-vec2(t.x,0.)).x),r=abs(texture(b,u+vec2(t.x,0.)).x),n=abs(texture(b,u+vec2(0.,t.y)).x),q=abs(texture(b,u-vec2(0.,t.y)).x),c=texture(b,u).x;vec2 g=vec2(n-q,l-r);g/=length(g)+1e-3;o=vec4(w.xy+g*c*k*t.y*d,w.z,1.);}'),
    divergenz: programm('void main(){o=vec4((texture(a,u+vec2(t.x,0.)).x-texture(a,u-vec2(t.x,0.)).x+texture(a,u+vec2(0.,t.y)).y-texture(a,u-vec2(0.,t.y)).y)*.5/t.y-texture(a,u).z,0.,0.,1.);}'),
    loese: programm('void main(){o=vec4((texture(a,u-vec2(t.x,0.)).x+texture(a,u+vec2(t.x,0.)).x+texture(a,u-vec2(0.,t.y)).x+texture(a,u+vec2(0.,t.y)).x-texture(b,u).x*t.y*t.y)*.25,0.,0.,1.);}'),
    ziehe: programm('void main(){vec4 w=texture(a,u);o=vec4(w.xy-vec2(texture(b,u+vec2(t.x,0.)).x-texture(b,u-vec2(t.x,0.)).x,texture(b,u+vec2(0.,t.y)).x-texture(b,u-vec2(0.,t.y)).x)*.5/t.y,w.z,1.);}'),
    wand: programm('void main(){vec4 w=texture(a,u);vec2 q=smoothstep(vec2(0.),1.5*t,min(u,1.-u)-t*.5);o=vec4(w.xy*q,w.z,1.);}'),
    glut: programm('void main(){vec2 p=(u-m.xy)*vec2(s,1.);float r=length(p)/m.z,n=fract(sin(dot(floor(p*900.),vec2(12.9,78.2)))*43758.5);float e=exp(-r*r*2.2)*(.75+.35*n),g=exp(-r*1.05)*.34+exp(-r*.22)*.07;o=vec4((vec3(1.,.42,.1)*e+vec3(1.,.2,.04)*g+vec3(1.,.85,.5)*pow(e,4.)*.7)*k,0.);}'),
    zeige: programm('uniform vec3 n;vec2 R(vec2 q){return (q*vec2(s,1.)+' + RAUM + ')/(vec2(s,1.)+2.*' + RAUM + ');}void main(){vec2 q=R(u),e=t*1.1,l=t*2.5;vec4 T=texture(a,q)*.4+(texture(a,q+e)+texture(a,q-e)+texture(a,q+vec2(e.x,-e.y))+texture(a,q+vec2(-e.x,e.y)))*.15;vec2 L=texture(a,q+vec2(-l.x,l.y)).xy-texture(a,q+vec2(l.x,-l.y)).xy;vec2 i=clamp(L*-.9,-1.,1.);float A=1.-exp(-T.x*1.1),B=1.-exp(-T.y*1.1);vec3 F=mix(vec3(.72,.75,.81),vec3(.97,.98,1.),clamp(.6+i.x*.45+T.x*.2,0.,1.))*m,G=mix(vec3(.72,.75,.81),vec3(.97,.98,1.),clamp(.6+i.y*.45+T.y*.2,0.,1.))*n;float S=1.-(1.-A)*(1.-B);vec3 C=F*A*(1.-B)+G*B;float y=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;S=clamp(S*k+y/255.*step(.002,S),0.,.94);o=vec4(C*k,S);}'),
    strom: programm(STROM + 'uniform vec3 i;void main(){float t,D=S(t);D*=1.-smoothstep(.28,.95,t);float A=1.-exp(-D*2.1);float h=clamp(.55+D*.32,0.,1.);o=vec4(mix(vec3(.6,.63,.71),vec3(.98,.985,1.),h)*i*A,A);}'),
    kopie: programm('void main(){o=texture(a,u);}'),
    ueber: programm('void main(){vec2 e=t*.9;o=texture(a,u)*.28+(texture(a,u+vec2(e.x,0.))+texture(a,u-vec2(e.x,0.))+texture(a,u+vec2(0.,e.y))+texture(a,u-vec2(0.,e.y)))*.12+(texture(a,u+e)+texture(a,u-e)+texture(a,u+vec2(e.x,-e.y))+texture(a,u+vec2(-e.x,e.y)))*.06;}')
  };
  const puffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, puffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const feld = (b, h, art) => {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    for (const [n, w] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, n, w);
    const [innen, form] = art === 1 ? [gl.R16F, gl.RED] : art === 2 ? [gl.RG16F, gl.RG] : art === 32 ? [gl.RG32F, gl.RG] : art === 8 ? [gl.RGBA8, gl.RGBA] : [gl.RGBA16F, gl.RGBA];
    gl.texImage2D(gl.TEXTURE_2D, 0, innen, b, h, 0, form, art === 8 ? gl.UNSIGNED_BYTE : art === 32 ? gl.FLOAT : gl.HALF_FLOAT, null);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    return { tex, fb, b, h };
  };
  const paar = (b, h, art) => { const x = { vorn: feld(b, h, art), hinten: feld(b, h, art), tausche() { [x.vorn, x.hinten] = [x.hinten, x.vorn]; } }; return x; };
  let v, du, dr, di, wi, wo, akku, glatt, bildDauer = 1 / 60, seite = 0, staerke = 0.8, dt = TAKT;
  let artMund = null, artGlut = null;
  let punkte = [], aktiv = false, uhr = 0, glueh = 0, farbe = [1, 1, 1], farbeGlut = [0.78, 0.87, 1], abstand = 18, verweilen = 120, verteilen = 1, tempo = 1, uhrEcht = 0, vollGlut = 0, vollMund = 0;
  const felder = () => [v?.vorn, v?.hinten, du?.vorn, du?.hinten, dr?.vorn, dr?.hinten, di, wi, wo, akku].filter(Boolean);
  function baue() {
    for (const x of felder()) { gl.deleteTexture(x.tex); gl.deleteFramebuffer(x.fb); }
    const gb = Math.round(GH * seite);
    v = paar(gb, GH, 4); dr = paar(gb, GH, 1); di = feld(gb, GH, 1); wi = feld(gb, GH, 1);
    // Volle Genauigkeit: Mit halber wäre der Rauch nach einer Minute weg.
    du = paar(Math.round((seite + 2 * RAUM) * LUFT), Math.round((1 + 2 * RAUM) * LUFT), genau ? 32 : 2);
    wo = feld(Math.round(720 * seite), 720, 8);
    akku = feld(wo.b, wo.h, 4);
    if (glatt) { gl.deleteRenderbuffer(glatt.rb); gl.deleteFramebuffer(glatt.fb); }
    glatt = { rb: gl.createRenderbuffer(), fb: gl.createFramebuffer() };
    gl.bindRenderbuffer(gl.RENDERBUFFER, glatt.rb);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), gl.RGBA8, wo.b, wo.h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, glatt.fb);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, glatt.rb);
  }
  function male(prog, ziel, A, B, w = {}) {
    gl.useProgram(prog.p);
    const bez = ziel || { fb: null, b: canvas.width, h: canvas.height };
    gl.bindFramebuffer(gl.FRAMEBUFFER, bez.fb); gl.viewport(0, 0, bez.b, bez.h);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, A.tex); gl.uniform1i(prog.ort.a, 0);
    if (B) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, B.tex); gl.uniform1i(prog.ort.b, 1); }
    gl.uniform2f(prog.ort.t, 1 / A.b, 1 / A.h); gl.uniform1f(prog.ort.s, seite); gl.uniform1f(prog.ort.d, dt);
    gl.uniform1f(prog.ort.k, w.k ?? 1); gl.uniform1f(prog.ort.f, w.f ?? 0); gl.uniform1f(prog.ort.z, w.z ?? 0);
    if (w.m) gl.uniform3f(prog.ort.m, ...w.m);
    if (w.v) gl.uniform4f(prog.ort.v, ...w.v);
    for (const x of ['n', 'i', 'j']) if (w[x]) gl.uniform3f(prog.ort[x], ...w[x]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function inLuft(prog, w) { male(prog, v.hinten, v.vorn, null, w); v.tausche(); }
  const weich = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const zufall = (a, b) => a + (b - a) * Math.random();
  // Höher schaukeln sich Zacken in Rastergröße auf.
  const VERSTAERKEN = 0.6;
  const ZUG = 2.1, HALTEN = 1.1;
  function eigen(q) {
    return { saat: zufall(0, 1000), w1: zufall(0.5, 1), w2: zufall(1.3, 2.4), w3: zufall(3, 5.5), tempo: zufall(0.85, 1.15), beginn: uhrEcht + q.ab, uG: uhr, uM: uhr, runde: 0, kraft: 1, lang: 1, weit: 0, marken: [], naechsteMarke: 0, atem: [], funken: [], funkenRest: 0 };
  }
  const atemDauer = (q, e) => (q.dauer ?? 3.2) * e.lang;
  function lage(q) {
    const e = q.e, t = uhrEcht - e.beginn;
    if (q.mx == null || t < 0) return { zug: 0, aus: 0, a: -1 };
    const a = (t - ZUG - HALTEN) / atemDauer(q, e);
    return {
      zug: t < ZUG + 0.7 ? weich(0, ZUG * 0.6, t) * (1 - weich(ZUG * 0.75, ZUG + 0.7, t)) : 0,
      aus: a > 0 && a < 1 ? weich(0, 0.07, a) * (1 - 0.22 * a) * (1 - weich(0.62, 1, a)) : 0, a
    };
  }
  const fertig = q => uhrEcht - q.e.beginn >= ZUG + HALTEN + atemDauer(q, q.e) + 1.2;
  function runde(q) {
    if (q.mx == null) return;
    const zusammen = q.sync ? punkte.filter(p => p.sync && p.mx != null) : [q], e = zusammen[0].e;
    if (zusammen[0] !== q || uhrEcht - e.beginn < abstand * (e.warte ?? 1) || !zusammen.every(fertig)) return;
    const warte = zufall(0.75, 1.25);
    for (const p of zusammen) Object.assign(p.e, { beginn: uhrEcht, runde: p.e.runde + 1, warte, kraft: zufall(0.85, 1.1), lang: zufall(0.85, 1.15), weit: 0 });
  }
  const atemTempo = L => 0.32 + 1.5 * L;
  function atemWeg(L, a) { const kern = L / atemTempo(L); return a < kern ? a / kern * L : L * Math.pow(1 + 2 * (a - kern) / kern, 0.42); }
  const tM = q => q.tempoMund ?? 1, tG = q => q.tempoGlut ?? 1;
  function rand(x, y, seit) {
    const E = -0.28, w = 0.05, sp = d => d > 12 * w ? 0 : d < -12 * w ? -d : w * Math.log1p(Math.exp(-d / w)), zur = o => 0.3 * (1 - Math.exp(-o * 0.8));
    let l = sp(x - E), r = sp(seite - E - x), u = sp(y - E), o = sp(1 - E - y);
    x += l + zur(l) - r - zur(r); y += u + zur(u) - o - zur(o);
    x += seit * 0.7 * (u + o); y += seit * 0.7 * (l + r);
    l = sp(x - E); r = sp(seite - E - x); u = sp(y - E); o = sp(1 - E - y);
    return [x + l - r, y + u - o];
  }
  const seitAb = (e, t) => Math.sin(t * 0.8 + e.saat) + 0.35 * Math.sin(t * 1.9 + e.saat * 2);
  function wind(x, y) {
    let wx = 0, wy = 0;
    for (const q of punkte) {
      if (q.mx == null || q.ringe) continue;
      const l = q.lage, weg = Math.hypot(q.dx, q.dy) || 1e-4, rx = q.dx / weg, ry = q.dy / weg, px = (x - q.mx) * seite, py = y - q.my;
      if (!l || l.aus <= 0.01) continue;
      const a = px * rx + py * ry, n = -px * ry + py * rx, zu = q.quillt ? 0 : q.zu ?? 0, g = q.groesse ?? 1;
      if (a > -0.02 && a < weg * 5) {
        const aus = Math.max(0, a - weg), b = 0.02 * g + 0.05 * Math.max(0, a) + 0.2 * aus, U = (q.quillt ? 0.1 + 0.3 * weg : atemTempo(weg)) * l.aus * tM(q) * (1 - 0.75 * zu) / (1 + 1.6 * aus / weg), s = Math.exp(-n * n / (b * b));
        wx += rx * U * s; wy += ry * U * s;
        wx += -ry * n * U * s * 2; wy += rx * n * U * s * 2;
      }
      if (zu > 0) { const d = Math.hypot(px, py) + 0.02, s = 0.5 * zu * l.aus * tM(q) * Math.exp(-d * d / 0.09); wx += px / d * s; wy += py / d * s; }
    }
    return [wx, wy];
  }
  function fahneStroemt(q, l) {
    const e = q.e, g = q.glutGroesse ?? q.groesse ?? 1, weg = Math.hypot(q.ex ?? 0, q.ey ?? 0), steigen = q.steigen ?? 1;
    const rx = weg > 0.004 ? q.ex / weg : 0, ry = weg > 0.004 ? q.ey / weg : 1, U = 0.17 * Math.sqrt(g) * steigen, trag = Math.min(1.6, Math.max(0.12, weg / U));
    if (e.uG >= e.naechsteMarke) {
      e.naechsteMarke = Math.max(e.uG, e.naechsteMarke + (fahnenZeit() + 0.4) / (FAHNE - 1));
      const z = (e.uG + e.saat) * e.tempo, w = 0.1 * Math.sin(z * e.w2) + 0.07 * Math.sin(z * e.w1 + 2);
      e.marken.unshift({ x: q.gx, y: q.gy, t: e.uG, vx: (rx * Math.cos(w) - ry * Math.sin(w)) * U, vy: (rx * Math.sin(w) + ry * Math.cos(w)) * U, k: (q.rauch ?? 1) * (1 - 0.6 * l.zug) });
      if (e.marken.length > FAHNE - 1) e.marken.length = FAHNE - 1;
    }
    const k = tG(q);
    for (const m of e.marken) {
      const a = e.uG - m.t, h = m.y * 5.2 - e.uG * 0.7 * e.tempo + e.saat, stark = Math.min(1, a / 1.3) * 0.17 * Math.sqrt(g) * (0.45 + 0.55 * Math.sqrt(verteilen));
      const quer = stark * (Math.sin(h * e.w1 * 1.6) * 0.65 + Math.sin(h * 1.7 + e.saat) * 0.5 + Math.sin(h * 2.4 + e.saat * 2) * 0.12);
      const auf = U * (0.9 + 0.35 * Math.min(a, 1)) / (1 + 0.16 * a), [wx, wy] = wind(m.x, m.y), f = 1 - Math.exp(-dt * k / trag);
      m.vx += (quer * 0.62 - m.vx) * f; m.vy += (auf - m.vy) * f;
      m.wx = (m.wx ?? 0) + (wx - (m.wx ?? 0)) * (1 - Math.exp(-dt / (Math.hypot(wx, wy) > Math.hypot(m.wx ?? 0, m.wy ?? 0) ? 0.06 : 0.7)));
      m.wy = (m.wy ?? 0) + (wy - (m.wy ?? 0)) * (1 - Math.exp(-dt / (Math.hypot(wx, wy) > Math.hypot(m.wx ?? 0, m.wy ?? 0) ? 0.06 : 0.7)));
      m.x += (m.vx * k + m.wx) * dt / seite; m.y += (m.vy * k + m.wy) * dt;
    }
  }
  const fahnenZeit = () => 1.8 + 10 * Math.pow(Math.min(1, Math.max(0, Math.log(verweilen / 3) / Math.log(200))), 2.6);
  const fahnenBreite = q => { const g = q.glutGroesse ?? q.groesse ?? 1, d = Math.sqrt(q.dicke ?? 1); return [Math.max(0.0012, 0.0026 * g * d) * (q.fuss ?? 1), 0.026 * Math.pow(g, 0.8) * d * (0.3 + 0.7 * Math.pow(verteilen, 0.8))]; };
  const insBild = () => [2 / seite, 2, -1, -1], inDieLuft = () => [2 / (seite + 2 * RAUM), 2 / (1 + 2 * RAUM), 2 * RAUM / (seite + 2 * RAUM) - 1, 2 * RAUM / (1 + 2 * RAUM) - 1];
  function fahneZeichne(q, ab) {
    const fahne = ab ? fahnenAbgabe : fahnenBild;
    const e = q.e, n = e.marken.length;
    if (n < 2) return;
    const K = new Float32Array(FAHNE * 4), b = fahnenBreite(q);
    const weg = Math.hypot(q.ex ?? 0, q.ey ?? 0), rx = weg > 0.004 ? q.ex / weg : 0, ry = weg > 0.004 ? q.ey / weg : 1;
    const breit = a => b[0] * (1 + a * 1.5) + b[1] * a * (0.35 + 0.65 * Math.min(a, 3) / 3), M = e.marken, alt = Math.min(e.uG - M[n - 1].t, fahnenZeit());
    const kopf = { x: q.gx, y: q.gy, t: e.uG }, bei = i => i < 0 ? kopf : M[Math.min(i, n - 1)];
    let i = 0;
    for (let k = 0; k < FAHNE; k++) {
      const t = e.uG - alt * k / (FAHNE - 1);
      while (i < n && M[i].t > t) i++;
      const p0 = bei(i - 2), p1 = bei(i - 1), p2 = bei(i), p3 = bei(i + 1), d = p1.t - p2.t, f = d > 1e-5 ? Math.min(1, Math.max(0, (p1.t - t) / d)) : 0;
      const s1 = p0.t - p2.t > 1e-5 ? d / (p0.t - p2.t) : 0, s2 = p1.t - p3.t > 1e-5 ? d / (p1.t - p3.t) : 0, f2 = f * f, f3 = f2 * f;
      const mische = (a, b1, c, e2) => (2 * f3 - 3 * f2 + 1) * b1 + (f3 - 2 * f2 + f) * (c - a) * s1 + (3 * f2 - 2 * f3) * c + (f3 - f2) * (e2 - b1) * s2;
      const [x, y] = rand(mische(p0.x, p1.x, p2.x, p3.x) * seite, mische(p0.y, p1.y, p2.y, p3.y), seitAb(e, t));
      K[k * 4] = x / seite; K[k * 4 + 1] = y; K[k * 4 + 2] = t; K[k * 4 + 3] = breit(e.uG - t);
    }
    gl.useProgram(fahne.p);
    gl.uniform4fv(fahne.ort.K, K); gl.uniform1f(fahne.ort.s, seite); gl.uniform4f(fahne.ort.zi, ...(ab ? inDieLuft() : insBild())); gl.uniform3f(fahne.ort.n, ...(ab ? [0, 1, 0] : farbeGlut));
    const m = Math.pow(q.rauch ?? 1, 0.7) * 0.0029 * Math.pow(q.glutGroesse ?? q.groesse ?? 1, 1.2) * Math.sqrt(q.fuss ?? 1);
    for (const [z, k] of [[0, 1], [37.7, 0.7]]) {
      gl.uniform4f(fahne.ort.w, 0.0008, 0.0034, (e.saat + z) % 100, 2.4);
      const fl = ab ? FL / 2 : FL, fq = ab ? FQ / 2 : FQ;
      gl.uniform4f(fahne.ort.h, fl, fq, 0, 0);
      gl.uniform4f(fahne.ort.r, rx, ry, rx * 0.12, 1);
      gl.uniform3f(fahne.ort.v, e.uG, FAHNE - 1, e.tempo);
      gl.uniform3f(fahne.ort.u, fahnenZeit(), m * k, ab ? ab * tempo * tG(q) * Math.max(0, 1 - vollGlut / VOLL) : staerke * Math.min(1, glueh * 1.5));
      gl.drawArrays(gl.TRIANGLES, 0, fl * fq * 6);
    }
  }
  const ATEM = 11, AL = 130, AQ = 30, Ka = new Float32Array(FAHNE * 4);
  const atemLebt = q => (q.quillt ? 6.5 : q.ringe ? 5.4 : 4.4) * (0.55 + 0.45 * Math.min(2, fahnenZeit() / 5.7));
  function merkeAtem(q, l) {
    const e = q.e, T = atemDauer(q, e);
    if (l.a > 0 && l.a < 1 && e.atem[0]?.runde !== e.runde) { const f = tempo * tM(q); e.atem.unshift({ runde: e.runde, beginn: e.uM - l.a * T * f, T: T * f, kraft: e.kraft }); }
    while (e.atem.length && e.uM - e.atem.at(-1).beginn > e.atem.at(-1).T + atemLebt(q)) e.atem.pop();
  }
  function atemZeichne(q, ab) {
    if (q.mx != null) for (let i = q.e.atem.length - 1; i >= 0; i--) (q.ringe ? ringeZeichne : zugZeichne)(q, q.e.atem[i], ab);
  }
  const zf = x => { const s = Math.sin(x) * 43758.5453; return s - Math.floor(s); };
  function ringeZeichne(q, zug, ab) {
    const prog = ab ? ringAbgabe : ringBild, e = q.e, T = zug.T, zeit = e.uM - zug.beginn, lebt = atemLebt(q);
    const g = (q.groesse ?? 1) * Math.sqrt(q.breite ?? 1), zu = q.zu ?? 0, weg = Math.hypot(q.dx, q.dy) || 1e-4, rx = q.dx / weg, ry = q.dy / weg;
    const L = Math.max(0.05, weg * zug.kraft), tau = 0.3 + 1.2 * L, zahl = 1 + Math.floor(zf(e.saat + zug.runde * 5.7) * 3), z0 = e.saat + zug.runde * 7.3;
    gl.useProgram(prog.p);
    gl.uniform4f(prog.ort.zi, ...(ab ? inDieLuft() : insBild())); gl.uniform3f(prog.ort.n, ...(ab ? [1, 0, 0] : farbe));
    for (let k = 0; k < zahl; k++) {
      const a = zeit - k * T * 0.2;
      if (a <= 0 || a >= lebt) continue;
      const h = a / lebt, z = z0 + k * 2.3 + a * 0.6, sk = 1 + 0.08 * k, Lk = L * (1 - 0.28 * k);
      const s = Lk * (1 - Math.exp(-a / tau)) + (0.008 + 0.05 * L) * a, vor = s * (1 - zu) + zu * Math.min(s, L * 1.2) * 0.45;
      const R = g * sk * (0.018 + 0.05 * (1 - Math.exp(-a / 2.4)) + 0.004 * a) * (1 + 1.1 * zu * (1 - Math.exp(-a / 1.4)));
      const w = 0.05 * (k - (zahl - 1) / 2) + 0.05 * Math.sin(z0 + k) + 0.09 * h * Math.sin(a * 0.8 + z0 * 1.7), cw = Math.cos(w), sw = Math.sin(w);
      const dx = rx * cw - ry * sw, dy = rx * sw + ry * cw, ratio = (0.5 + 0.5 * zu) * (1 + 0.1 * Math.sin(a * 0.9 + z0 + k));
      const [x, y] = rand(q.mx * seite + dx * vor, q.my + dy * vor + 0.004 * g * a * a * (1 - zu), 0.6 * Math.sin(z0 + k * 1.9 + a * 0.4));
      gl.uniform4f(prog.ort.c, x, y, R * (0.2 + 0.25 * h), 0.02 + 0.1 * h);
      gl.uniform4f(prog.ort.e, -dy * R, dx * R, dx * R * ratio, dy * R * ratio);
      gl.uniform4f(prog.ort.q, seite, a, z, 0);
      gl.uniform3f(prog.ort.u, lebt, 0.0085 * (q.menge ?? 1) * Math.sqrt(q.groesse ?? 1) * (1 - 0.12 * k), ab ? ab * tempo * tM(q) * Math.max(0, 1 - vollMund / VOLL) : staerke * Math.min(1, glueh * 2) * (1 - 0.25 * zu));
      gl.drawArrays(gl.TRIANGLES, 0, RING_N * RING_Q * 6);
    }
  }
  function funkenSchritt(q, l) {
    const e = q.e, g = q.glutGroesse ?? q.groesse ?? 1, ds = dt / tempo;
    if (q.funken) {
      e.funkenRest += ds * (2.2 + 6 * l.zug) * Math.sqrt(g) * zufall(0.6, 1.4);
      while (e.funkenRest >= 1) {
        e.funkenRest -= 1;
        if (e.funken.length >= 16) continue;
        const w = zufall(0, 6.2832), r = 0.003 * g * Math.sqrt(zufall(0, 1));
        e.funken.push({ x: q.gx * seite + Math.cos(w) * r, y: q.gy + Math.sin(w) * r, vx: zufall(-0.035, 0.035) * g, vy: zufall(0.05, 0.13) * g * (1 + 0.6 * l.zug), a: 0, L: zufall(0.25, 1.05), s: zufall(0.8, 1.3), ph: zufall(0, 6.28), f: zufall(18, 34) });
      }
    }
    for (const f of e.funken) {
      f.a += ds;
      f.vx += Math.sin(f.a * f.f * 0.4 + f.ph) * 0.2 * g * ds; f.vy *= Math.exp(-1.8 * ds);
      f.x += f.vx * ds; f.y += f.vy * ds;
    }
    e.funken = e.funken.filter(f => f.a < f.L);
  }
  function funkenZeichne() {
    let n = 0;
    for (const q of punkte) {
      if (q.gx == null || !q.funken) continue;
      const g = q.glutGroesse ?? q.groesse ?? 1, licht = Math.min(1.2, q.licht ?? 1);
      for (const f of q.e.funken) {
        if (n >= FUNKEN) break;
        const t = f.a / f.L, hell = Math.pow(1 - t, 1.3) * weich(0, 0.06, f.a) * (0.55 + 0.45 * Math.sin(f.a * f.f + f.ph)) * 1.25 * licht * glueh;
        funkenFeld[n * 4] = f.x / seite; funkenFeld[n * 4 + 1] = f.y; funkenFeld[n * 4 + 2] = Math.max(5, 0.0095 * g * f.s * (1 - 0.4 * t) * canvas.height); funkenFeld[n * 4 + 3] = hell;
        n++;
      }
    }
    if (!n) return;
    gl.useProgram(funkenProg.p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform4fv(funkenProg.ort.S, funkenFeld);
    gl.drawArrays(gl.POINTS, 0, n);
  }
  function zugZeichne(q, zug, ab) {
    const fahne = ab ? fahnenAbgabe : fahnenBild;
    const e = q.e, T = zug.T, zeit = e.uM - zug.beginn, lebt = atemLebt(q);
    const g = q.groesse ?? 1, zu = q.quillt ? 0 : q.zu ?? 0, weg = Math.hypot(q.dx, q.dy) || 1e-4, rx = q.dx / weg, ry = q.dy / weg, breite = q.breite ?? 1, wolke = q.wolke ?? 1;
    const L = q.quillt ? Math.max(0.05, weg) : Math.max(0.04, weg * zug.kraft), brems = 1.7, kern = L / atemTempo(L), mund = (q.quillt ? 0.017 * breite : 0.0065 * Math.sqrt(breite)) * g, beginn = zug.beginn, von = Math.max(0, e.uM - beginn - T);
    gl.useProgram(fahne.p);
    gl.uniform1f(fahne.ort.s, seite); gl.uniform4f(fahne.ort.zi, ...(ab ? inDieLuft() : insBild())); gl.uniform3f(fahne.ort.n, ...(ab ? [1, 0, 0] : farbe)); gl.uniform4f(fahne.ort.r, rx, ry, rx, ry);
    for (let j = 0; j < ATEM; j++) {
      const u = ATEM > 1 ? j / (ATEM - 1) * 2 - 1 : 0, z = e.saat + zug.runde * 7.3 + j * 12.9, w0 = u * (q.quillt ? 0.16 : 0.15 * breite + 0.35 * zu) + 0.05 * Math.sin(z), zx = Math.cos(z * 2.4), zy = Math.sin(z * 2.4);
      const bis = Math.min(lebt, zeit);
      if (bis <= von) continue;
      for (let i = 0; i < FAHNE; i++) {
        const a = von + (bis - von) * i / (FAHNE - 1), t = zeit - a, h = a / lebt;
        const druck = t <= 0 || t >= T ? 0 : weich(0, 0.06, t / T) * (1 - 0.25 * t / T) * (1 - weich(0.6, 1, t / T));
        const s = q.quillt ? L * (1 - Math.exp(-a / brems)) + (0.015 + 0.09 * L) * a : atemWeg(L, a) * (0.62 + 0.38 * druck), f = q.quillt ? Math.min(1, s / L) : weich(0.45, 2.1, s / L), aus = Math.max(0, s - 0.75 * L);
        const B = mund + (q.quillt ? 0.16 * s : 0.04 * s + 0.2 * aus) * Math.sqrt(breite) + wolke * (0.015 * g + 0.05 * Math.min(0.6, s)) * h * 2, k = B * (q.quillt ? Math.min(1, f * 1.6) : 0.12 + 0.88 * f);
        const quer = k * (0.75 * Math.sin(t * 2.6 + z + a * 0.16) + 0.5 * Math.sin(t * 5.2 + z * 1.7 - a * 0.2) + 0.2 * Math.sin(t * 9.7 + z * 2.3)), laengs = k * (0.7 * Math.sin(t * 3.3 + z * 1.3 + a * 0.18) + 0.5 * Math.sin(t * 6.1 + z * 0.7 - a * 0.15));
        const w = w0 * (q.quillt ? 0.35 + 0.65 * f : 0.22 + 0.78 * f) + 0.04 * Math.sin(t * 1.7 + e.saat), cw = Math.cos(w), sw = Math.sin(w), tief = 1 / Math.max(0.14, 1 - 0.88 * zu * (1 - Math.pow(1 - h, 1.8)));
        const sx = rx * cw - ry * sw, sy = rx * sw + ry * cw, v0 = u * mund * (q.quillt ? 0.8 * (0.45 + 0.55 * weich(0, 0.45, a)) : 0.6);
        const vor = s * (1 - zu) + zu * Math.min(s, L * 1.2) * 0.45;
        let x = sx * (vor + laengs) - ry * (quer + v0), y = sy * (vor + laengs) + rx * (quer + v0);
        x = (x + zx * zu * 0.05 * f) * tief; y = (y + zy * zu * 0.05 * f) * tief + (q.quillt ? 0.022 : 0.009) * g * a * a * (1 - zu);
        [x, y] = rand(q.mx * seite + x, q.my + y, u * 1.3 + 0.35 * Math.sin(t * 2.1 + z));
        Ka[i * 4] = x / seite; Ka[i * 4 + 1] = y; Ka[i * 4 + 2] = e.uM - a; Ka[i * 4 + 3] = (mund * 0.7 * (q.quillt ? 0.25 + 0.75 * weich(0, 0.45, a) : 1) + (B - mund) * 0.62) * tief;
      }
      gl.uniform4fv(fahne.ort.K, Ka);
      gl.uniform4f(fahne.ort.w, 0.0014, 0.02, z % 100, q.quillt ? 1.3 : kern * 2.4 + 0.2);
      const al = ab ? AL / 2 : AL, aq = ab ? AQ / 2 : AQ;
      gl.uniform4f(fahne.ort.h, al, aq, beginn, T);
      gl.uniform3f(fahne.ort.v, e.uM, FAHNE - 1, q.quillt ? 0.9 : 1.6);
      gl.uniform3f(fahne.ort.u, lebt, (q.quillt ? 0.0022 : 0.0041) * (q.menge ?? 1) * Math.sqrt(g) * (1 - 0.2 * Math.abs(u)), ab ? ab * tempo * tM(q) * Math.max(0, 1 - vollMund / VOLL) : staerke * Math.min(1, glueh * 2) * (1 - 0.35 * zu));
      gl.drawArrays(gl.TRIANGLES, 0, al * aq * 6);
    }
  }
  function quelle(q, l) {
    const e = q.e, g = q.groesse ?? 1, weg = Math.hypot(q.dx, q.dy) || 1e-4, rx = q.dx / weg, ry = q.dy / weg, z = (e.uM + e.saat) * e.tempo;
    const a = Math.min(1, Math.max(0, l.a)), druck = weich(0, 0.12, a) * (1 - weich(0.7, 1, a)), L = Math.max(0.05, weg), w = 0.16 * Math.sin(z * 0.9) * Math.sin(z * 0.37 + 2) + 0.06 * Math.sin(z * 2.1);
    const dx = rx * Math.cos(w) - ry * Math.sin(w), dy = rx * Math.sin(w) + ry * Math.cos(w), U = (0.09 + 0.36 * L) * (0.35 + 0.65 * druck);
    const mund = 0.02 * g * (q.breite ?? 1);
    inLuft(P.strahl, { m: [q.mx, q.my, L * 1.1], v: [dx, dy, U, Math.max(0.011, mund * 1.5)], k: 0.12, f: L * 1.3, z: z * 0.7, n: [7, 4, e.saat % 89] });
  }
  function puste(q, l) {
    const e = q.e, g = q.groesse ?? 1, zu = q.zu ?? 0, menge = q.menge ?? 1, weg = Math.hypot(q.dx, q.dy) || 1e-4;
    const rx = q.dx / weg, ry = q.dy / weg, flach = 1 - 0.75 * zu;
    const L = Math.max(0.02, weg * e.kraft);
    const druck = l.aus, b = Math.max(0.0085, 0.0095 * g), U = atemTempo(L) * druck * flach;
    const breite = 0.09 * (q.breite ?? 1), z = e.uM * e.tempo + e.saat, w = 0.035 * Math.sin(z * 2.3) + 0.02 * Math.sin(z * 5.9);
    const dx = rx * Math.cos(w) - ry * Math.sin(w), dy = rx * Math.sin(w) + ry * Math.cos(w);
    const Lj = Math.max(0.02, 2.2 * L * (0.35 + 0.65 * Math.pow(druck, 0.6)));
    e.weit = Math.min(Lj, e.weit + Math.max(0.03, U / (1 + e.weit / L)) * dt);
    inLuft(P.strahl, { m: [q.mx, q.my, Lj], v: [dx, dy, U, b], k: breite, f: Math.min(e.weit, Lj), z: z * 3, n: [2.2, 6, e.saat + e.beginn % 89] });
    if (zu > 0) {
      inLuft(P.quelle, { m: [q.mx + rx * L * 0.3 / seite, q.my + ry * L * 0.3, 0.05 + 0.12 * L], k: 3.2 * zu * druck });
    }
  }
  function strom(q) {
    const e = q.e, l = lage(q), g = q.groesse ?? 1, T = atemDauer(q, e) * tempo * tM(q), t = l.a * T;
    if (q.mx == null || q.quillt || q.ringe || l.a <= 0 || t > T + 3) return null;
    const zu = q.zu ?? 0, weg = Math.hypot(q.dx, q.dy) || 1e-4, L = Math.max(0.03, weg * e.kraft);
    if (zu >= 1) return null;
    const z = e.uM * e.tempo + e.saat, w = 0.03 * Math.sin(z * 1.9) + 0.015 * Math.sin(z * 4.3), rx = q.dx / weg, ry = q.dy / weg;
    return {
      m: [q.mx, q.my, 2.4 * L], v: [rx * Math.cos(w) - ry * Math.sin(w), rx * Math.sin(w) + ry * Math.cos(w), 3 * L / atemTempo(L), Math.max(0.0045, 0.0078 * g * Math.sqrt(q.breite ?? 1))],
      n: [T, 1.5 * (q.menge ?? 1) * (1 - zu), (e.saat + e.beginn) % 61], k: 0.06 * (q.breite ?? 1), f: t, z: t,
      j: [(0.025 * g + 0.1 * L) * (q.wolke ?? 1), 0.006 * g, 1]
    };
  }
  const VOLL = 0.9;
  let offen = 0;
  function gibAb(dazu) {
    offen += dazu;
    if (offen < 1 / 25) return;
    const sekunden = offen; offen = 0;
    const halb = Math.exp(-(aktiv ? Math.LN2 / verweilen : 1.1) * sekunden), flaeche = (seite + 2 * RAUM) * (1 + 2 * RAUM);
    vollGlut *= halb; vollMund *= halb;
    if (!aktiv) return;
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, du.vorn.fb); gl.viewport(0, 0, du.vorn.b, du.vorn.h);
    for (const q of punkte) {
      if (q.gx != null) { fahneZeichne(q, sekunden); vollGlut += 0.0035 * Math.pow(q.rauch ?? 1, 0.7) * Math.pow(q.glutGroesse ?? q.groesse ?? 1, 1.2) * Math.sqrt(q.fuss ?? 1) * Math.max(0, 1 - vollGlut / VOLL) * sekunden * tempo * tG(q) / flaeche; }
      atemZeichne(q, sekunden);
      if (q.mx != null && q.lage?.aus > 0) vollMund += (q.ringe ? 0.02 : 0.05) * (q.menge ?? 1) * Math.sqrt(q.groesse ?? 1) * q.lage.aus * Math.max(0, 1 - vollMund / VOLL) * sekunden * tempo * tM(q) / flaeche;
    }
    gl.disable(gl.BLEND);
  }
  function schritt() {
    uhr += dt; uhrEcht += dt / tempo;
    for (const q of punkte) { q.e.uG += dt * tG(q); q.e.uM += dt * tM(q); }
    male(P.trage, v.hinten, v.vorn, v.vorn, { k: Math.exp(-0.8 * dt) }); v.tausche();
    if (aktiv) for (const q of punkte) {
      runde(q);
      const l = lage(q);
      q.lage = l;
      if (q.mx != null) merkeAtem(q, l);
      if (q.gx != null) { fahneStroemt(q, l); funkenSchritt(q, l); }
      if (q.quillt) { if (l.a > 0 && l.a < 1) quelle(q, l); } else if (!q.ringe && l.aus > 0.01) puste(q, l);
    }
    male(P.trageDunst, du.hinten, du.vorn, v.vorn, { k: Math.exp(-(aktiv ? Math.LN2 / verweilen : 1.1) * dt / tempo), f: verteilen, z: uhr * 0.2 }); du.tausche();
    male(P.wirbel, wi, v.vorn);
    male(P.verstaerke, v.hinten, v.vorn, wi, { k: VERSTAERKEN }); v.tausche();
    inLuft(P.wand, {});
    male(P.divergenz, di, v.vorn);
    for (let i = 0; i < DRUCK; i++) { male(P.loese, dr.hinten, dr.vorn, di); dr.tausche(); }
    male(P.ziehe, v.hinten, v.vorn, dr.vorn); v.tausche();
    inLuft(P.wand, {});
  }
  function zeichne() {
    if (!du) return;
    male(P.zeige, null, du.vorn, null, { k: staerke, m: farbe, n: farbeGlut });
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const stroeme = punkte.map(strom).filter(Boolean);
    if (punkte.length) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, glatt.fb); gl.viewport(0, 0, wo.b, wo.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      for (const q of punkte) { if (q.gx != null) fahneZeichne(q); atemZeichne(q); }
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, glatt.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, wo.fb);
      gl.blitFramebuffer(0, 0, wo.b, wo.h, 0, 0, wo.b, wo.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      for (const w of stroeme) male(P.strom, wo, di, null, { ...w, n: [w.n[0], w.n[1] * 0.6 * staerke * Math.min(1, glueh * 2), w.n[2]], i: farbe });
      const neu = 1 - Math.exp(-bildDauer * 38);
      gl.blendColor(neu, neu, neu, neu); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA);
      male(P.ueber, akku, wo, null);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      male(P.kopie, null, akku, null);
    }
    if (glueh >= 0.004) {
      gl.blendFunc(gl.ONE, gl.ONE);
      for (const q of punkte) {
        if (q.gx == null) continue;
        const e = q.e, z = (uhrEcht + e.saat) * e.tempo, l = lage(q), ruhig = 0.5 + 0.5 * Math.sin(z * e.w2) * Math.sin(z * e.w1), zittern = 0.04 * Math.sin(z * 13) + 0.03 * Math.sin(z * 29);
        male(P.glut, null, di, null, { m: [q.gx, q.gy, (0.0105 + 0.004 * l.zug) * (q.glutGroesse ?? q.groesse ?? 1)], k: (0.28 + (q.mx == null ? 0.34 : 0.12) * ruhig + zittern + l.zug) * glueh * (q.licht ?? 1) });
      }
      funkenZeichne();
    }
    gl.disable(gl.BLEND);
  }
  function wische() {
    vollGlut = vollMund = 0;
    gl.clearColor(0, 0, 0, 0);
    for (const x of felder()) { gl.bindFramebuffer(gl.FRAMEBUFFER, x.fb); gl.clear(gl.COLOR_BUFFER_BIT); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.clear(gl.COLOR_BUFFER_BIT);
  }
  const WANDER = { rainbow: 40, galaxy: 36 };
  const STOPPS = [[139, 92, 246], [48, 82, 235], [255, 111, 181]];
  const hell = z => { const hoch = Math.max(...z, 1); return z.map(n => +(0.3 + 0.7 * n / hoch).toFixed(3)); };
  function farbeZu(art, t) {
    const p = ((t / WANDER[art]) % 1 + 1) % 1;
    if (art === 'rainbow') {
      const h = p * 6, f = n => { const k = (n + h) % 6; return 255 * (1 - Math.max(0, Math.min(k, 4 - k, 1))); };
      return hell([f(5), f(3), f(1)]);
    }
    const s = p * STOPPS.length, i = Math.floor(s), w = (1 - Math.cos(Math.PI * (s - i))) / 2, a = STOPPS[i], b = STOPPS[(i + 1) % STOPPS.length];
    return hell(a.map((n, j) => n + (b[j] - n) * w));
  }
  return {
    farbeZu,
    groesse(b, h) { canvas.width = b; canvas.height = h; const s = b / h; if (Math.abs(s - seite) > 0.01) { seite = s; baue(); } },
    staerke(x) { staerke = x; },
    punkte(liste, sofort) {
      aktiv = liste.length > 0;
      if (aktiv) punkte = liste.map(q => ({ ...q, e: eigen(q) }));
      if (sofort) { glueh = 0; if (!aktiv) punkte = []; if (du) wische(); }
    },
    verschiebe(liste) { if (punkte.length === liste.length) punkte = punkte.map((q, i) => ({ ...liste[i], e: q.e })); },
    werte(w) {
      if (w.farbe) { farbe = w.farbe; artMund = Object.hasOwn(WANDER, w.farbeArt) ? w.farbeArt : null; if (artMund) farbe = farbeZu(artMund, uhrEcht); }
      if (w.farbeGlut) { farbeGlut = w.farbeGlut; artGlut = Object.hasOwn(WANDER, w.farbeGlutArt) ? w.farbeGlutArt : null; if (artGlut) farbeGlut = farbeZu(artGlut, uhrEcht); }
      if (w.abstand) abstand = w.abstand; if (w.verweilen) verweilen = w.verweilen; if (w.verteilen != null) verteilen = w.verteilen;
      if (w.tempo > 0) tempo = w.tempo;
     },
    weiter(sekunden) { if (sekunden > 0) bildDauer = sekunden; const n = Math.max(1, Math.ceil(sekunden * Math.max(1, tempo) / TAKT - 1e-6)); if (sekunden > 0) { dt = sekunden * tempo / n; for (let i = 0; i < n; i++) schritt(); gibAb(sekunden); glueh += ((aktiv ? 1 : 0) - glueh) * (1 - Math.exp(-sekunden * 2.2)); } if (artMund) farbe = farbeZu(artMund, uhrEcht); if (artGlut) farbeGlut = farbeZu(artGlut, uhrEcht); zeichne(); },
    ende() { gl.getExtension('WEBGL_lose_context')?.loseContext(); }
  };
}

function rauchLaeufer(motorBau, planen, abbrechen, melde) {
  let motor = null, raf = 0, zuletzt = 0, tempo = 1, pause = true;
  function bild(jetzt) {
    raf = planen(bild);
    if (jetzt - zuletzt < 12) return;
    const dt = Math.min(0.1, (jetzt - zuletzt) / 1000);
    zuletzt = jetzt;
    motor.weiter(dt * tempo);
  }
  function stelle() {
    if (pause && raf) { abbrechen(raf); raf = 0; }
    if (!pause && !raf && motor) { zuletzt = 0; raf = planen(t => { zuletzt = t; raf = planen(bild); }); }
  }
  return function befehl(m) {
    if (m.canvas) {
      motor = motorBau(m.canvas);
      if (!motor) melde?.('unmoeglich');
      m.canvas.addEventListener?.('webglcontextlost', () => { if (motor) melde?.('verloren'); });
    }
    if (m.tempo != null) tempo = m.tempo;
    if (m.pause != null) pause = m.pause;
    if (!motor) return;
    if (m.b) motor.groesse(m.b, m.h);
    if (m.staerke != null) motor.staerke(m.staerke);
    if (m.werte) motor.werte(m.werte);
    if (m.punkte) motor.punkte(m.punkte, m.sofort);
    if (m.verschiebe) motor.verschiebe(m.verschiebe);
    if (m.standbild) { pause = true; for (let i = 0; i < 14; i++) motor.weiter(1); }
    else if (pause && (m.b || m.staerke != null)) motor.weiter(0);
    if (m.ende) { const alt = motor; pause = true; motor = null; stelle(); alt.ende(); return; }
    stelle();
  };
}


// Der Worker bekommt nur den Motor und ausschnitt als Quelltext.
function bildRauchMotor(canvas, { hoehe: DH = 560, gitter: GH = 144, druck: DRUCK = 22, takt: TAKT = 1 / 50 } = {}) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
  if (!gl || !gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return null;
  const vs = '#version 300 es\nin vec2 p;out vec2 u;void main(){u=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
  const kopf = '#version 300 es\nprecision highp float;in vec2 u;out vec4 o;uniform sampler2D a,b,c;uniform vec2 t;uniform vec4 q;uniform float s,d,k,f,g,z;'
    + 'float in1(vec2 p){return step(0.,p.x)*step(p.x,1.)*step(0.,p.y)*step(p.y,1.);}'
    + 'vec2 g2(vec2 p){float n=sin(dot(p,vec2(127.1,311.7)))*43758.5453,w=fract(n)*6.2832+z*(.6+fract(n*7.3)*1.2);return vec2(cos(w),sin(w));}'
    + 'float N(vec2 p){vec2 i=floor(p),r=fract(p),w=r*r*r*(r*(r*6.-15.)+10.);return mix(mix(dot(g2(i),r),dot(g2(i+vec2(1.,0.)),r-vec2(1.,0.)),w.x),mix(dot(g2(i+vec2(0.,1.)),r-vec2(0.,1.)),dot(g2(i+vec2(1.,1.)),r-vec2(1.,1.)),w.x),w.y);}'
    + 'vec4 B(sampler2D m,vec2 p){vec2 w=vec2(p.x,1.-p.y);return vec4(texture(m,w*q.xy+q.zw).rgb,1.);}'
    + 'float T(vec2 p){vec2 r=p*vec2(s,1.);float n=.5+.62*(N(r*2.3+f)+.5*N(r*5.1+f*1.7)+.28*N(r*11.+f*2.3));return p.y*.5+n*.5;}'
    + 'float M(vec2 p,float w){return smoothstep(w-.035,w+.035,T(p));}';
  const shader = (art, text) => { const x = gl.createShader(art); gl.shaderSource(x, text); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
  const vert = shader(gl.VERTEX_SHADER, vs);
  const programm = text => {
    const p = gl.createProgram();
    gl.attachShader(p, vert); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, kopf + text)); gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
    const ort = {};
    for (const n of ['a', 'b', 'c', 't', 'q', 's', 'd', 'k', 'f', 'g', 'z']) ort[n] = gl.getUniformLocation(p, n);
    return { p, ort };
  };
  const P = {
    trage: programm('void main(){o=texture(a,u-d*texture(b,u).xy/vec2(s,1.))*k;}'),
    loeseAus: programm('void main(){float r=max(0.,M(u,g)-M(u,k));o=texture(a,u)+vec4(B(b,u).rgb*r*(1.-d),r);}'),
    treibe: programm('vec2 K(vec2 p){float e=.04;return vec2(N(p+vec2(0.,e))-N(p-vec2(0.,e)),N(p-vec2(e,0.))-N(p+vec2(e,0.)))/(2.*e);}void main(){float r=texture(b,u).a,w=smoothstep(0.,.5,r);vec2 p=u*vec2(s,1.);vec2 x=K(p*2.1)*.5+K(p*5.+3.)*.6+K(p*12.+9.)*.75;o=vec4(texture(a,u).xy+(vec2(.12,.62)*w+x*w*1.5)*d,0.,1.);}'),
    wirbel: programm('void main(){o=vec4((texture(a,u+vec2(t.x,0.)).y-texture(a,u-vec2(t.x,0.)).y-texture(a,u+vec2(0.,t.y)).x+texture(a,u-vec2(0.,t.y)).x)*.5/t.y,0.,0.,1.);}'),
    verstaerke: programm('void main(){vec2 x=vec2(abs(texture(b,u+vec2(0.,t.y)).x)-abs(texture(b,u-vec2(0.,t.y)).x),abs(texture(b,u-vec2(t.x,0.)).x)-abs(texture(b,u+vec2(t.x,0.)).x));x/=length(x)+1e-3;o=vec4(texture(a,u).xy+x*texture(b,u).x*k*t.y*d,0.,1.);}'),
    divergenz: programm('void main(){o=vec4((texture(a,u+vec2(t.x,0.)).x-texture(a,u-vec2(t.x,0.)).x+texture(a,u+vec2(0.,t.y)).y-texture(a,u-vec2(0.,t.y)).y)*.5/t.y,0.,0.,1.);}'),
    loese: programm('float Q(vec2 p){return texture(a,p).x*in1(p);}void main(){o=vec4((Q(u-vec2(t.x,0.))+Q(u+vec2(t.x,0.))+Q(u-vec2(0.,t.y))+Q(u+vec2(0.,t.y))-texture(b,u).x*t.y*t.y)*.25,0.,0.,1.);}'),
    ziehe: programm('float Q(vec2 p){return texture(b,p).x*in1(p);}void main(){o=vec4(texture(a,u).xy-vec2(Q(u+vec2(t.x,0.))-Q(u-vec2(t.x,0.)),Q(u+vec2(0.,t.y))-Q(u-vec2(0.,t.y)))*.5/t.y,0.,1.);}'),
    trageRauch: programm('void main(){vec2 p=u-d*texture(b,u).xy/vec2(s,1.);vec2 w=t*2.6;vec4 x=texture(a,p),y=(texture(a,p+vec2(w.x,0.))+texture(a,p-vec2(w.x,0.))+texture(a,p+vec2(0.,w.y))+texture(a,p-vec2(0.,w.y)))*.25;x=mix(x,y,(1.-exp(-d*7.))*(1.-.6*smoothstep(.3,1.,x.a)))*in1(p);float l=dot(x.rgb,vec3(.3,.59,.11));o=vec4(mix(x.rgb,vec3(l*.2)+x.a*vec3(.81,.815,.825),g),x.a)*k;}'),
    zeige: programm('void main(){float m=M(u,k);vec4 x=texture(b,u);float A=(1.-exp(-x.a*2.5))*g*.96;vec2 e=t*5.;float li=clamp((texture(b,u+vec2(e.x,-e.y)).a-texture(b,u+vec2(-e.x,e.y)).a)*.45,-.5,.5);vec3 R=x.rgb/max(x.a,1e-3)*(1.+li*.5*(1.-m))+smoothstep(.0,.5,1.-m)*smoothstep(0.,.15,x.a)*.05;A*=1.-m;o=vec4(B(a,u).rgb*m*(1.-d)+min(R,vec3(1.))*A,m+A);}')
  };
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const textur = () => {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    for (const [n, w] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, n, w);
    return tex;
  };
  const feld = (b, h, art) => {
    const tex = textur();
    const [innen, form] = { 1: [gl.R16F, gl.RED], 2: [gl.RG16F, gl.RG], 4: [gl.RGBA16F, gl.RGBA] }[art];
    gl.texImage2D(gl.TEXTURE_2D, 0, innen, b, h, 0, form, gl.HALF_FLOAT, null);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, fb, b, h };
  };
  const paar = (b, h, art) => { const x = { vorn: feld(b, h, art), hinten: feld(b, h, art), tausche() { [x.vorn, x.hinten] = [x.hinten, x.vorn]; } }; return x; };
  let v, c, dr, di, wi, seite = 0, dt = TAKT, zeit = 0, anteil = 1, dauer = 1, samen = 0, dunkel = 0, vorher = 0;
  let bild = null, sichtfeld = [1, 1, 0, 0];
  const alle = () => [v?.vorn, v?.hinten, c?.vorn, c?.hinten, dr?.vorn, dr?.hinten, di, wi].filter(Boolean);
  function baue() {
    for (const f of alle()) { gl.deleteTexture(f.tex); gl.deleteFramebuffer(f.fb); }
    const gb = Math.round(GH * seite), db = Math.round(DH * seite);
    v = paar(gb, GH, 2); dr = paar(gb, GH, 1); di = feld(gb, GH, 1); wi = feld(gb, GH, 1); c = paar(db, DH, 4);
    wische();
  }
  function wische() {
    gl.clearColor(0, 0, 0, 0);
    for (const f of alle()) { gl.bindFramebuffer(gl.FRAMEBUFFER, f.fb); gl.clear(gl.COLOR_BUFFER_BIT); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.clear(gl.COLOR_BUFFER_BIT);
  }
  function male(prog, ziel, A, B, w = {}) {
    gl.useProgram(prog.p);
    const z = ziel || { fb: null, b: canvas.width, h: canvas.height }, raster = w.raster || A;
    gl.bindFramebuffer(gl.FRAMEBUFFER, z.fb); gl.viewport(0, 0, z.b, z.h);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, A.tex); gl.uniform1i(prog.ort.a, 0);
    if (B) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, B.tex); gl.uniform1i(prog.ort.b, 1); }
    gl.uniform2f(prog.ort.t, 1 / raster.b, 1 / raster.h); gl.uniform4f(prog.ort.q, ...sichtfeld);
    gl.uniform1f(prog.ort.s, seite); gl.uniform1f(prog.ort.d, w.d ?? dt); gl.uniform1f(prog.ort.k, w.k ?? 1); gl.uniform1f(prog.ort.g, w.g ?? 0); gl.uniform1f(prog.ort.f, samen); gl.uniform1f(prog.ort.z, w.z ?? 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  const front = () => 0.1 + 0.86 * Math.min(1, anteil / 0.64);
  function schritt() {
    zeit += dt;
    male(P.trage, v.hinten, v.vorn, v.vorn, { k: Math.exp(-0.5 * dt) }); v.tausche();
    const jetzt = front();
    male(P.loeseAus, c.hinten, c.vorn, bild, { k: jetzt, g: vorher, d: dunkel }); c.tausche();
    vorher = jetzt;
    male(P.treibe, v.hinten, v.vorn, c.vorn, { z: zeit * 0.9 }); v.tausche();
    male(P.wirbel, wi, v.vorn);
    male(P.verstaerke, v.hinten, v.vorn, wi, { k: 5 }); v.tausche();
    male(P.divergenz, di, v.vorn);
    for (let i = 0; i < DRUCK; i++) { male(P.loese, dr.hinten, dr.vorn, di); dr.tausche(); }
    male(P.ziehe, v.hinten, v.vorn, dr.vorn); v.tausche();
    male(P.trageRauch, c.hinten, c.vorn, v.vorn, { k: Math.exp(-0.28 * dt), g: 1 - Math.exp(-2 * dt) }); c.tausche();
  }
  function zeichne() {
    const x = Math.min(1, Math.max(0, (anteil - 0.7) / 0.3));
    male(P.zeige, null, bild, c.vorn, { k: front(), g: 1 - x * x * (3 - 2 * x), d: dunkel, raster: c.vorn });
  }
  return {
    groesse(b, h) { canvas.width = b; canvas.height = h; const s = b / h; if (Math.abs(s - seite) > 0.01) { seite = s; baue(); this.halt(); } else if (bild && anteil < 1) zeichne(); },
    beginne({ bild: quelle, dauer: sekunden, dunkel: ab = 0, x = 50, y = 50 }) {
      if (!bild) bild = { tex: textur(), b: 1, h: 1 };
      gl.bindTexture(gl.TEXTURE_2D, bild.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, quelle);
      bild.b = quelle.width; bild.h = quelle.height;
      const teil = ausschnitt(quelle, { width: seite, height: 1 }, x, y);
      sichtfeld = [teil.width, teil.height, teil.x, teil.y];
      dauer = Math.max(0.05, sekunden); dunkel = ab; anteil = 0; vorher = 0; samen = Math.random() * 50; zeit = 0;
      wische();
      zeichne();
    },
    weiter(sekunden) {
      if (anteil >= 1 || !bild) return false;
      const ganz = sekunden / dauer * 5, n = Math.max(1, Math.ceil(ganz / TAKT - 1e-6)), je = sekunden / dauer / n;
      dt = ganz / n;
      for (let i = 0; i < n && anteil < 1; i++) { anteil = Math.min(1, anteil + je); schritt(); }
      if (anteil >= 1) { this.halt(); return false; }
      zeichne();
      return true;
    },
    dunkel(d) { dunkel = d; },
    halt() { anteil = 1; if (bild) { gl.deleteTexture(bild.tex); bild = null; } if (c) wische(); },
    ende() { gl.getExtension('WEBGL_lose_context')?.loseContext(); }
  };
}

// "bild" erst nach zwei Bildern melden, vorher ist die Fläche noch unsichtbar.
function bildRauchLaeufer(motorBau, planen, abbrechen, melde) {
  let motor = null, raf = 0, zuletzt = 0, nr = 0;
  const stopp = () => { if (raf) abbrechen(raf); raf = 0; };
  function bild(jetzt) {
    raf = planen(bild);
    if (jetzt - zuletzt < 6) return;
    const dt = Math.min(0.1, (jetzt - zuletzt) / 1000);
    zuletzt = jetzt;
    if (!motor.weiter(dt)) { stopp(); melde({ nr, was: 'fertig' }); }
  }
  return function befehl(m) {
    if (m.canvas) {
      motor = motorBau(m.canvas);
      if (!motor) return melde({ was: 'unmoeglich' });
      m.canvas.addEventListener?.('webglcontextlost', () => melde({ was: 'verloren' }));
    }
    if (!motor) return;
    if (m.b) motor.groesse(m.b, m.h);
    if (m.dunkel != null) motor.dunkel(m.dunkel);
    if (m.halt) { stopp(); motor.halt(); }
    if (m.beginne) {
      stopp();
      nr = m.nr;
      motor.beginne(m.beginne);
      m.beginne.bild.close?.();
      raf = planen(() => { raf = planen(t => { melde({ nr, was: 'bild' }); zuletzt = t; raf = planen(bild); }); });
    }
  };
}

function zeichneRauchbild(ctx, b, h) {
  const c = document.createElement('canvas');
  const m = rauchMotor(c, { hoehe: h, gitter: 64, druck: 10, takt: 1 / 30 });
  if (!m) return;
  m.groesse(b, h); m.staerke(0.9);
  m.weiter(5.2);
  ctx.drawImage(c, 0, 0);
  m.ende();
}

function zeichneRauchmaske(ctx, b, h) {
  const grob = rauschfeld(b, h, 3, 9, 5, 5, 0.58);
  const fein = rauschfeld(b, h, 9, 27, 3, 9, 0.5);
  const bild = ctx.createImageData(b, h);
  for (let y = 0; y < h; y++) {
    const v = y / h;
    const w = Math.min(1, Math.max(0, (0.25 - Math.abs(v - 0.5)) / 0.12));
    for (let x = 0; x < b; x++) {
      const i = y * b + x;
      const n = Math.min(1, Math.max(0, 0.5 + (0.7 * grob[i] + 0.3 * fein[i] - 0.5) * 3));
      const g = 0.5 + (0.5 - v) * 4 + (n - 0.5) * 2.6 * w;
      bild.data[i * 4 + 3] = Math.round(glatt(0, 1, g) * 255);
    }
  }
  ctx.putImageData(bild, 0, 0);
}

function zeichneFunken(ctx, b, h, art, seed) {
  const z = zufall(seed);
  const spez = { A: { n: 1500, r: [0.9, 1.9], stern: false }, B: { n: 520, r: [1.8, 3.6], stern: false },
    C: { n: 55, r: [4, 8], stern: true }, D: { n: 10, r: [9, 15], stern: true } }[art];
  const farben = ['255,250,235', '255,236,190', '215,235,255', '255,222,235'];
  const kreis = (x, y, r, stops) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    stops.forEach(([p, c]) => g.addColorStop(p, c));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill();
  };
  for (let i = 0; i < spez.n; i++) {
    const x = z() * b, y = z() * h, r = spez.r[0] + z() * (spez.r[1] - spez.r[0]);
    const f = farben[Math.floor(z() * farben.length)], a = 0.6 + z() * 0.4;
    kreis(x, y, r * 3.4, [[0, 'rgba(40,30,70,0.32)'], [1, 'rgba(40,30,70,0)']]);
    kreis(x, y, r * 2.6, [[0, 'rgba(' + f + ',' + a + ')'], [0.3, 'rgba(' + f + ',' + a * 0.5 + ')'], [1, 'rgba(' + f + ',0)']]);
    if (spez.stern) {
      const L = r * 3.8, w = r * 0.3;
      ctx.save(); ctx.translate(x, y); ctx.rotate((z() - 0.5) * 0.5);
      ctx.fillStyle = 'rgba(' + f + ',' + a + ')';
      for (const [dx, dy] of [[0, 1], [1, 0]]) {
        ctx.beginPath(); ctx.moveTo(-dx * L, -dy * L); ctx.lineTo(dy * w, dx * w); ctx.lineTo(dx * L, dy * L); ctx.lineTo(-dy * w, -dx * w); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
    kreis(x, y, r * 0.7, [[0, 'rgba(255,255,255,1)'], [1, 'rgba(255,255,255,0.7)']]);
  }
}

function zeichneSchnee(ctx, b, h, art, seed) {
  const z = zufall(seed);
  const spez = { fern: { n: 620, r: [1.0, 1.9], a: 0.75 }, mitte: { n: 260, r: [1.9, 3.4], a: 0.85 }, nah: { n: 55, r: [4.5, 8.5], a: 0.8 } }[art];
  const flocke = (x, y, r, a) => {
    const mal = (rr, stops) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, rr);
      stops.forEach(([p, c]) => g.addColorStop(p, c));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, rr, 0, 6.2832); ctx.fill();
    };
    mal(r * 1.9, [[0, 'rgba(70,95,140,0.26)'], [1, 'rgba(70,95,140,0)']]);
    mal(r, [[0, 'rgba(255,255,255,' + a + ')'], [0.55, 'rgba(255,255,255,' + a * 0.8 + ')'], [1, 'rgba(255,255,255,0)']]);
  };
  for (let i = 0; i < spez.n; i++) {
    const x = z() * b, y = z() * h, r = spez.r[0] + z() * (spez.r[1] - spez.r[0]), a = spez.a * (0.7 + z() * 0.3);
    for (const dy of [0, -h, h]) if (y + dy > -r * 2 && y + dy < h + r * 2) flocke(x, y + dy, r, a);
  }
}

function zeichneBlatt(ctx, g, variante) {
  const farben = [['#fff6f8', '#ffc4d6'], ['#ffe4ec', '#ff9db9'], ['#ffd9e5', '#f58cae']][variante] || ['#fff6f8', '#ffc4d6'];
  ctx.clearRect(0, 0, g, g);
  ctx.save(); ctx.translate(g / 2, g / 2);
  const grad = ctx.createLinearGradient(0, -g * 0.45, 0, g * 0.46);
  grad.addColorStop(0, farben[0]); grad.addColorStop(1, farben[1]);
  ctx.beginPath();
  ctx.moveTo(0, g * 0.46);
  ctx.bezierCurveTo(g * 0.5, g * 0.3, g * 0.42, -g * 0.36, g * 0.09, -g * 0.45);
  ctx.lineTo(0, -g * 0.33);
  ctx.lineTo(-g * 0.09, -g * 0.45);
  ctx.bezierCurveTo(-g * 0.42, -g * 0.36, -g * 0.5, g * 0.3, 0, g * 0.46);
  ctx.closePath();
  ctx.fillStyle = grad; ctx.fill();
  ctx.lineWidth = g * 0.018; ctx.strokeStyle = 'rgba(200,80,115,0.4)'; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, g * 0.4); ctx.lineTo(0, -g * 0.18);
  ctx.lineWidth = g * 0.02; ctx.strokeStyle = 'rgba(225,110,145,0.35)'; ctx.stroke();
  ctx.restore();
}

function zeichneLeuchtkaefer(ctx, g, variante) {
  const f = [['255,226,130', '255,190,64'], ['228,255,140', '170,230,86']][variante] || ['255,226,130', '255,190,64'];
  const kreis = (r, stops) => {
    const gr = ctx.createRadialGradient(g / 2, g / 2, 0, g / 2, g / 2, r);
    stops.forEach(([p, c]) => gr.addColorStop(p, c));
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(g / 2, g / 2, r, 0, 6.2832); ctx.fill();
  };
  ctx.clearRect(0, 0, g, g);
  kreis(g * 0.5, [[0, 'rgba(50,30,60,0.24)'], [1, 'rgba(50,30,60,0)']]);
  kreis(g * 0.5, [[0, 'rgba(' + f[0] + ',0.6)'], [0.16, 'rgba(' + f[1] + ',0.45)'], [0.42, 'rgba(' + f[1] + ',0.14)'], [1, 'rgba(' + f[1] + ',0)']]);
  kreis(g * 0.1, [[0, 'rgba(255,255,246,1)'], [0.6, 'rgba(' + f[0] + ',0.92)'], [1, 'rgba(' + f[0] + ',0)']]);
}

function zeichneHerz(ctx, g, variante) {
  const f = [['#ffc2d4', '#ff4f86'], ['#ffd9e3', '#ff7aa8'], ['#ffffff', '#ffb2d0']][variante] || ['#ffc2d4', '#ff4f86'];
  const s = g * 0.4;
  ctx.clearRect(0, 0, g, g);
  ctx.save(); ctx.translate(g / 2, g / 2 + g * 0.03);
  const pfad = () => {
    ctx.beginPath();
    ctx.moveTo(0, s * 0.92);
    ctx.bezierCurveTo(-s * 0.25, s * 0.68, -s * 1.12, s * 0.12, -s * 1.04, -s * 0.4);
    ctx.bezierCurveTo(-s * 0.98, -s * 0.98, -s * 0.3, -s * 1.1, 0, -s * 0.48);
    ctx.bezierCurveTo(s * 0.3, -s * 1.1, s * 0.98, -s * 0.98, s * 1.04, -s * 0.4);
    ctx.bezierCurveTo(s * 1.12, s * 0.12, s * 0.25, s * 0.68, 0, s * 0.92);
    ctx.closePath();
  };
  ctx.shadowColor = 'rgba(70,10,45,0.4)'; ctx.shadowBlur = g * 0.07;
  const grad = ctx.createLinearGradient(-s * 0.6, -s, s * 0.6, s);
  grad.addColorStop(0, f[0]); grad.addColorStop(1, f[1]);
  pfad(); ctx.fillStyle = grad; ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.lineWidth = g * 0.018; ctx.strokeStyle = 'rgba(255,255,255,0.55)'; pfad(); ctx.stroke();
  const gl = ctx.createRadialGradient(-s * 0.5, -s * 0.52, 0, -s * 0.5, -s * 0.52, s * 0.42);
  gl.addColorStop(0, 'rgba(255,255,255,0.9)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.save(); pfad(); ctx.clip(); ctx.fillStyle = gl; ctx.fillRect(-s * 1.2, -s * 1.2, s * 2.4, s * 2.4); ctx.restore();
  ctx.restore();
}

function zeichneSternschnuppe(ctx, b, h) {
  const m = h / 2, kopf = b * 0.94;
  ctx.clearRect(0, 0, b, h);
  const keil = (halb, stops) => {
    const gr = ctx.createLinearGradient(0, 0, b, 0);
    stops.forEach(([p, c]) => gr.addColorStop(p, c));
    ctx.fillStyle = gr;
    ctx.beginPath(); ctx.moveTo(0, m); ctx.lineTo(kopf, m - halb); ctx.lineTo(kopf, m + halb); ctx.closePath(); ctx.fill();
  };
  keil(h * 0.34, [[0, 'rgba(30,40,90,0)'], [1, 'rgba(30,40,90,0.2)']]);
  keil(h * 0.22, [[0, 'rgba(170,200,255,0)'], [0.6, 'rgba(190,210,255,0.16)'], [1, 'rgba(220,232,255,0.34)']]);
  keil(h * 0.085, [[0, 'rgba(210,225,255,0)'], [0.5, 'rgba(225,236,255,0.4)'], [0.9, 'rgba(255,255,255,0.92)'], [1, 'rgba(255,255,255,1)']]);
  ctx.save(); ctx.translate(kopf, m); ctx.scale(1, 0.55);
  const sch = ctx.createRadialGradient(0, 0, 0, 0, 0, h * 0.9);
  sch.addColorStop(0, 'rgba(255,255,255,0.8)'); sch.addColorStop(0.25, 'rgba(210,225,255,0.3)'); sch.addColorStop(1, 'rgba(210,225,255,0)');
  ctx.fillStyle = sch; ctx.beginPath(); ctx.arc(0, 0, h * 0.9, 0, 6.2832); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(kopf, m, h * 0.075, 0, 6.2832); ctx.fill();
}

function zeichneWassertropfen(ctx, x, y, r, dehn = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(1, dehn);
  const kreis = (cx, cy, rr, stops) => {
    const gr = ctx.createRadialGradient(cx, cy, 0, cx, cy, rr);
    stops.forEach(([p, c]) => gr.addColorStop(p, c));
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(cx, cy, rr, 0, 6.2832); ctx.fill();
  };
  kreis(r * 0.1, r * 0.34, r * 1.55, [[0.55, 'rgba(0,0,0,0.26)'], [1, 'rgba(0,0,0,0)']]);
  kreis(0, -r * 0.15, r, [[0, 'rgba(255,255,255,0.03)'], [0.65, 'rgba(255,255,255,0.08)'], [0.92, 'rgba(255,255,255,0.2)'], [1, 'rgba(255,255,255,0.3)']]);
  ctx.save(); ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.2832); ctx.clip();
  kreis(r * 0.05, r * 0.62, r * 0.75, [[0, 'rgba(255,255,255,0.42)'], [1, 'rgba(255,255,255,0)']]);
  ctx.restore();
  const rand = ctx.createLinearGradient(-r, -r, r, r);
  rand.addColorStop(0, 'rgba(0,0,0,0.38)'); rand.addColorStop(0.5, 'rgba(255,255,255,0.08)'); rand.addColorStop(1, 'rgba(255,255,255,0.7)');
  ctx.lineWidth = Math.max(0.8, r * 0.13); ctx.strokeStyle = rand;
  ctx.beginPath(); ctx.arc(0, 0, r * 0.93, 0, 6.2832); ctx.stroke();
  ctx.save(); ctx.translate(-r * 0.36, -r * 0.42); ctx.rotate(-0.6); ctx.scale(1, 0.58);
  kreis(0, 0, r * 0.3, [[0, 'rgba(255,255,255,0.98)'], [0.6, 'rgba(255,255,255,0.6)'], [1, 'rgba(255,255,255,0)']]);
  ctx.restore();
  kreis(r * 0.4, r * 0.45, r * 0.1, [[0, 'rgba(255,255,255,0.65)'], [1, 'rgba(255,255,255,0)']]);
  ctx.restore();
}

function zeichneRegen(ctx, b, h, art, seed) {
  const z = zufall(seed);
  const spez = { A: { dichte: 430, r: [1.3, 2.8], dehn: [1, 1.12] }, B: { dichte: 58, r: [3.6, 8.2], dehn: [1, 1.34] } }[art];
  const n = Math.round(spez.dichte * b * h / 1e6);
  for (let i = 0; i < n; i++) {
    zeichneWassertropfen(ctx, z() * b, z() * h, spez.r[0] + z() * (spez.r[1] - spez.r[0]), spez.dehn[0] + z() * (spez.dehn[1] - spez.dehn[0]));
  }
}

const PIXEL_B = 160, PIXEL_H = 90, PIXEL_BILDER = 28;

function pixelFolge(seed = 17) {
  const z = zufall(seed), N = PIXEL_B * PIXEL_H, steht = new Uint8Array(N).fill(1), folge = [Uint8Array.from(steht)];
  const baueReihe = g => {
    const l = [];
    for (let y = 0; y < PIXEL_H; y += g) for (let x = 0; x < PIXEL_B; x += g) if (steht[y * PIXEL_B + x]) l.push(y * PIXEL_B + x);
    for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(z() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
    return l;
  };
  let weg = 0, g = 0, reihe = [];
  for (let k = 1; k < PIXEL_BILDER - 1; k++) {
    const p = k / (PIXEL_BILDER - 1), ziel = Math.round(N * p), neu = p < 0.45 ? 4 : p < 0.8 ? 2 : 1;
    if (neu !== g) { g = neu; reihe = baueReihe(g); }
    while (weg < ziel && reihe.length) {
      const i = reihe.pop(), x0 = i % PIXEL_B, y0 = (i / PIXEL_B) | 0;
      for (let y = y0; y < Math.min(y0 + g, PIXEL_H); y++) for (let x = x0; x < Math.min(x0 + g, PIXEL_B); x++) if (steht[y * PIXEL_B + x]) { steht[y * PIXEL_B + x] = 0; weg++; }
    }
    folge.push(Uint8Array.from(steht));
  }
  folge.push(new Uint8Array(N));
  return folge;
}

function zeichnePixelmaske(ctx, b, h) {
  const bild = ctx.createImageData(b, h), d = bild.data;
  pixelFolge().forEach((karte, f) => { for (let i = 0; i < karte.length; i++) d[(f * karte.length + i) * 4 + 3] = karte[i] ? 255 : 0; });
  ctx.putImageData(bild, 0, 0);
}

const pixelTexel = (breite, hoehe) => Math.round(Math.max(breite / PIXEL_B, hoehe / PIXEL_H, 1) * 100) / 100;

const TINTE_FLECKEN = 6;
const TINTE_TEXTUREN = ['tinteA', 'tinteB', 'tinteC', 'tinteB', 'tinteC', 'tinteA'];
const TINTE_VERZUG = [0, 0.06, 0.11, 0.17, 0.22, 0.28];

function tintenPlan(seed = 3) {
  const z = zufall(seed), l = [];
  for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) l.push({ x: (i + 0.2 + z() * 0.6) / 3, y: (j + 0.2 + z() * 0.6) / 2 });
  for (let i = l.length - 1; i > 0; i--) { const k = Math.floor(z() * (i + 1)); [l[i], l[k]] = [l[k], l[i]]; }
  return l;
}

function zeichneTinte(ctx, b, h, seed) {
  const z = zufall(seed), m = b / 2, zw = (lo, hi) => lo + z() * (hi - lo), ZWEI_PI = 6.2832;
  const wellen = Array.from({ length: 6 }, (_, i) => ({ k: i + 2, a: 0.1 / (1 + i * 0.5) * zw(0.6, 1.4), p: zw(0, ZWEI_PI) }));
  const roh = w => wellen.reduce((s, q) => s + q.a * Math.sin(q.k * w + q.p), 1);
  let hoch = 1, tief = 1;
  for (let i = 0; i < 720; i++) { const r = roh(i / 720 * ZWEI_PI); hoch = Math.max(hoch, r); tief = Math.min(tief, r); }
  const f = Math.min(1, 0.2 / Math.max(hoch - 1, 1 - tief, 1e-6)), R = 0.46 * b / 1.2;
  const rad = w => R * (1 + f * (roh(w) - 1));
  ctx.clearRect(0, 0, b, h);
  ctx.filter = 'blur(' + (b * 0.008).toFixed(1) + 'px)';
  ctx.fillStyle = '#000';
  ctx.beginPath();
  for (let i = 0; i <= 360; i++) { const w = i / 360 * ZWEI_PI, r = rad(w); i ? ctx.lineTo(m + Math.cos(w) * r, m + Math.sin(w) * r) : ctx.moveTo(m + r, m); }
  ctx.closePath(); ctx.fill();
  const n = 4 + Math.floor(z() * 3);
  for (let i = 0; i < n; i++) {
    const w = (i + zw(0.1, 0.9)) / n * ZWEI_PI, br = zw(0.1, 0.17), r0 = rad(w) * 0.9, spitze = b * zw(0.43, 0.485), bog = zw(-0.35, 0.35);
    const pt = (ww, r) => [m + Math.cos(ww) * r, m + Math.sin(ww) * r];
    const [ax, ay] = pt(w - br, r0), [cx, cy] = pt(w + br, r0), [sx, sy] = pt(w + bog * 0.3, spitze), [kx, ky] = pt(w + bog * 0.5 - br * 0.4, (r0 + spitze) / 2), [lx, ly] = pt(w + bog * 0.5 + br * 0.4, (r0 + spitze) / 2);
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo(kx, ky, sx, sy); ctx.quadraticCurveTo(lx, ly, cx, cy); ctx.closePath(); ctx.fill();
  }
  for (let i = 0, t = 5 + Math.floor(z() * 5); i < t; i++) {
    const w = zw(0, ZWEI_PI), r = Math.min(rad(w) * zw(1.04, 1.18), b * 0.46), tr = b * zw(0.012, 0.03);
    ctx.beginPath(); ctx.arc(m + Math.cos(w) * r, m + Math.sin(w) * r, tr, 0, ZWEI_PI); ctx.fill();
  }
  ctx.filter = 'none';
}

function schneidePolygon(pts, b, h) {
  let aus = pts;
  const kante = (innen, schnitt) => {
    const eing = aus; aus = [];
    eing.forEach((p, i) => {
      const q = eing[(i + 1) % eing.length], pin = innen(p), qin = innen(q);
      if (pin) aus.push(p);
      if (pin !== qin) aus.push(schnitt(p, q));
    });
  };
  kante(p => p[0] >= 0, (p, q) => [0, p[1] + (q[1] - p[1]) * (0 - p[0]) / (q[0] - p[0])]);
  if (aus.length) kante(p => p[0] <= b, (p, q) => [b, p[1] + (q[1] - p[1]) * (b - p[0]) / (q[0] - p[0])]);
  if (aus.length) kante(p => p[1] >= 0, (p, q) => [p[0] + (q[0] - p[0]) * (0 - p[1]) / (q[1] - p[1]), 0]);
  if (aus.length) kante(p => p[1] <= h, (p, q) => [p[0] + (q[0] - p[0]) * (h - p[1]) / (q[1] - p[1]), h]);
  return aus;
}
const polygonFlaeche = pts => Math.abs(pts.reduce((s, p, i) => { const q = pts[(i + 1) % pts.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;

function scherbenPlan(b, h, seed = 9) {
  const z = zufall(seed), zw = (lo, hi) => lo + z() * (hi - lo), ZWEI_PI = 6.2832;
  const ix = b * zw(0.3, 0.7), iy = h * zw(0.28, 0.62);
  const dmax = Math.max(Math.hypot(ix, iy), Math.hypot(b - ix, iy), Math.hypot(ix, h - iy), Math.hypot(b - ix, h - iy));
  const RINGE = [0.06, 0.14, 0.25, 0.38, 0.53, 0.7, 0.88, 1.08, 1.3], STRAHLEN = 11, a0 = zw(0, ZWEI_PI);
  const punkt = RINGE.map(rr => Array.from({ length: STRAHLEN }, (_, i) => {
    const w = a0 + (i + zw(-0.3, 0.3)) / STRAHLEN * ZWEI_PI, r = rr * dmax * zw(0.88, 1.12);
    return [ix + Math.cos(w) * r, iy + Math.sin(w) * r];
  }));
  const zellen = [];
  for (let i = 0; i < STRAHLEN; i++) {
    const j = (i + 1) % STRAHLEN;
    zellen.push([[ix, iy], punkt[0][i], punkt[0][j]]);
    for (let k = 1; k < RINGE.length; k++) zellen.push([punkt[k - 1][i], punkt[k][i], punkt[k][j], punkt[k - 1][j]]);
  }
  const plan = [];
  for (const zelle of zellen) {
    const pts = schneidePolygon(zelle, b, h);
    if (pts.length < 3 || polygonFlaeche(pts) < 40) continue;
    const sx = pts.reduce((s, p) => s + p[0], 0) / pts.length, sy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    const gross = pts.map(p => { const d = Math.hypot(p[0] - sx, p[1] - sy) || 1; return [p[0] + (p[0] - sx) / d * 0.8, p[1] + (p[1] - sy) / d * 0.8]; });
    const x0 = Math.floor(Math.min(...gross.map(p => p[0]))), y0 = Math.floor(Math.min(...gross.map(p => p[1])));
    const x1 = Math.ceil(Math.max(...gross.map(p => p[0]))), y1 = Math.ceil(Math.max(...gross.map(p => p[1])));
    const abstand = Math.min(1, Math.hypot(sx - ix, sy - iy) / dmax);
    plan.push({
      pts: gross.map(p => [Math.round((p[0] - x0) * 10) / 10, Math.round((p[1] - y0) * 10) / 10]),
      x: x0, y: y0, w: x1 - x0, h: y1 - y0, ox: Math.round(sx - x0), oy: Math.round(sy - y0),
      dx: Math.round((sx - ix) / dmax * b * 0.14 + zw(-0.05, 0.05) * b), dy: Math.round(h * zw(0.5, 1.1)),
      dr: Math.round((z() < 0.5 ? -1 : 1) * zw(25, 140)),
      beginn: Math.round((0.04 + 0.34 * Math.pow(abstand, 0.9) + zw(0, 0.03)) * 1000) / 1000, dauer: 0.58
    });
  }
  return plan;
}

const TEXTUR_BAU = {
  rauchMaske: () => ({ b: 256, h: 768, zeichne: zeichneRauchmaske }),
  pixelMaske: () => ({ b: PIXEL_B, h: PIXEL_H * PIXEL_BILDER, zeichne: zeichnePixelmaske }),
  tinteA: () => ({ b: 512, h: 512, zeichne: (c, b, h) => zeichneTinte(c, b, h, 71) }),
  tinteB: () => ({ b: 512, h: 512, zeichne: (c, b, h) => zeichneTinte(c, b, h, 72) }),
  tinteC: () => ({ b: 512, h: 512, zeichne: (c, b, h) => zeichneTinte(c, b, h, 73) }),
  rauchBild: () => ({ b: 360, h: 226, zeichne: zeichneRauchbild }),
  glitzerA: m => ({ b: m.b, h: m.h, zeichne: (c, b, h) => zeichneFunken(c, b, h, 'A', 11) }),
  glitzerB: m => ({ b: m.b, h: m.h, zeichne: (c, b, h) => zeichneFunken(c, b, h, 'B', 23) }),
  glitzerC: m => ({ b: m.b, h: m.h, zeichne: (c, b, h) => zeichneFunken(c, b, h, 'C', 37) }),
  glitzerD: m => ({ b: m.b, h: m.h, zeichne: (c, b, h) => zeichneFunken(c, b, h, 'D', 51) }),
  schneeFern: m => ({ b: m.b, h: Math.round(m.h * 0.6), zeichne: (c, b, h) => zeichneSchnee(c, b, h, 'fern', 5) }),
  schneeMitte: m => ({ b: m.b, h: Math.round(m.h * 0.6), zeichne: (c, b, h) => zeichneSchnee(c, b, h, 'mitte', 6) }),
  schneeNah: m => ({ b: m.b, h: Math.round(m.h * 0.6), zeichne: (c, b, h) => zeichneSchnee(c, b, h, 'nah', 7) }),
  blatt0: () => ({ b: 96, h: 96, zeichne: (c, b) => zeichneBlatt(c, b, 0) }),
  blatt1: () => ({ b: 96, h: 96, zeichne: (c, b) => zeichneBlatt(c, b, 1) }),
  blatt2: () => ({ b: 96, h: 96, zeichne: (c, b) => zeichneBlatt(c, b, 2) }),
  leuchtA: () => ({ b: 128, h: 128, zeichne: (c, b) => zeichneLeuchtkaefer(c, b, 0) }),
  leuchtB: () => ({ b: 128, h: 128, zeichne: (c, b) => zeichneLeuchtkaefer(c, b, 1) }),
  herz0: () => ({ b: 128, h: 128, zeichne: (c, b) => zeichneHerz(c, b, 0) }),
  herz1: () => ({ b: 128, h: 128, zeichne: (c, b) => zeichneHerz(c, b, 1) }),
  herz2: () => ({ b: 128, h: 128, zeichne: (c, b) => zeichneHerz(c, b, 2) }),
  sternschnuppe: () => ({ b: 512, h: 32, zeichne: zeichneSternschnuppe }),
  regenA: m => ({ b: m.b, h: m.h, zeichne: (c, b, h) => zeichneRegen(c, b, h, 'A', 41) }),
  regenB: m => ({ b: m.b, h: m.h, zeichne: (c, b, h) => zeichneRegen(c, b, h, 'B', 43) }),
  regenTropfen: () => ({ b: 96, h: 96, zeichne: c => zeichneWassertropfen(c, 48, 48, 24, 1) })
};

function bereichWerte(settings, bereich) {
  return BEREICHE[bereich].map(([gruppe, schluessel]) =>
    schluessel === 'categoryFilters' ? diashowKategorien(settings?.slideshow)
      : gruppe ? settings?.[gruppe]?.[schluessel] : settings?.[schluessel]);
}

function bereichGeaendert(settings, bereich, standard) {
  return JSON.stringify(bereichWerte(settings, bereich)) !== JSON.stringify(bereichWerte(standard, bereich));
}

function bereichZuruecksetzen(settings, bereich, standard) {
  const neu = { ...settings };
  for (const [gruppe, schluessel] of BEREICHE[bereich]) {
    if (schluessel === 'categoryFilters') neu.slideshow = mitKategorienFilter(neu.slideshow, diashowKategorien(standard.slideshow));
    else if (gruppe) neu[gruppe] = { ...neu[gruppe], [schluessel]: standard[gruppe][schluessel] };
    else neu[schluessel] = standard[schluessel];
  }
  if (neu.photoKey && neu.photoKey === neu.privacyKey) {
    const k = bereich === 'photo' ? 'photoKey' : 'privacyKey';
    neu[k] = settings[k];
  }
  return neu;
}

// Ist der Streamer-Modus nicht lesbar, gilt im Zweifel "verborgen".
function fortschrittText(k) {
  if (k.verdeckt) return 'Locked';
  if (k.ziel == null) return 'Complete';
  const f = (x, einheit) => einheit === 'percent' ? Math.floor(x) + '%' : einheit === 'hours' ? Math.floor(x * 10) / 10 + ' h' : String(Math.floor(x));
  return f(k.wert, k.einheit) + ' / ' + f(k.ziel, k.einheit);
}

function trophaeenAnsicht(karten) {
  const liste = Array.isArray(karten) ? karten : [];
  const gruppen = [];
  for (const k of liste) {
    let g = gruppen.find(x => x.bereich === k.bereich);
    if (!g) gruppen.push(g = { bereich: k.bereich, karten: [] });
    g.karten.push({ ...k, fortschritt: fortschrittText(k) });
  }
  return {
    gruppen,
    stufen: liste.reduce((s, k) => s + k.stufe, 0),
    stufenGesamt: liste.reduce((s, k) => s + k.stufenZahl, 0),
    erreicht: liste.filter(k => k.stufe > 0).length,
    gesamt: liste.length
  };
}

const STUFEN_NAMEN = ['Bronze', 'Silver', 'Gold', 'Rainbow'];
const TROPHAEEN_FILTER = [['all', 'All'], ['unlocked', 'Unlocked'], ['open', 'Open'], ['reward', 'With reward']];

function trophaeenReiter(karten) {
  const liste = Array.isArray(karten) ? karten : [];
  const bereiche = [...new Set(liste.map(k => k.bereich))];
  return [
    { id: 'all', text: 'All', anzahl: liste.length },
    ...bereiche.map(b => ({ id: 'b:' + b, text: b, anzahl: liste.filter(k => k.bereich === b).length })),
    { id: 'secret', text: 'Secret', anzahl: liste.filter(k => k.geheim).length },
    { id: 'rewards', text: 'Rewards', anzahl: null }
  ];
}

function trophaeenSeite(karten, { reiter = 'all', filter = 'all', suche = '' } = {}) {
  const liste = Array.isArray(karten) ? karten : [];
  const reiterListe = trophaeenReiter(liste);
  const aktiv = reiterListe.some(r => r.id === reiter) ? reiter : 'all';
  const aktivFilter = TROPHAEEN_FILTER.some(f => f[0] === filter) ? filter : 'all';
  const nadel = String(suche ?? '').trim().toLowerCase();
  const imReiter = k => aktiv === 'all' || (aktiv === 'secret' ? k.geheim : aktiv.startsWith('b:') && k.bereich === aktiv.slice(2));
  const imFilter = k => aktivFilter === 'all' || (aktivFilter === 'unlocked' ? k.stufe > 0 : aktivFilter === 'open' ? k.stufe === 0 : k.hatBelohnung && !k.verdeckt);
  const gezeigt = aktiv === 'rewards' ? [] : liste.filter(k => imReiter(k) && imFilter(k) && (!nadel || String(k.name).toLowerCase().includes(nadel)));
  return { reiter: reiterListe, aktiv, filter: aktivFilter, suche: nadel, gruppen: trophaeenAnsicht(gezeigt).gruppen, anzahl: gezeigt.length };
}

function lohnText(k) {
  const l = k && !k.verdeckt && Array.isArray(k.belohnungen) ? k.belohnungen : [];
  return l.length ? 'Unlocks ' + l.map(b => b.name + (k.einmalig ? '' : ' (' + STUFEN_NAMEN[b.stufe - 1] + ')')).join(', ') : '';
}

const gewaehlterTitel = (titel, gewaehlt) => (Array.isArray(titel) ? titel : []).find(t => t.id === gewaehlt)?.name ?? null;

const MANAGER_NEUTRAL = { frame: 'none', shine: 'none', scheme: 'default' };
function managerExtras(achievements, erlaubt) {
  const aus = {};
  for (const [k, neutral] of Object.entries(MANAGER_NEUTRAL)) {
    const w = achievements?.[k];
    aus[k] = typeof w === 'string' && w !== neutral && erlaubt('achievements', k, w) ? w : undefined;
  }
  return aus;
}

function trophaeenKopf(karten, level, belohnungen, titel, gewaehlt) {
  const a = trophaeenAnsicht(karten), l = level || {}, punkte = l.punkte || 0, von = l.von || 0;
  const extras = (Array.isArray(belohnungen) ? belohnungen : []).filter(b => !b.startfrei);
  return {
    level: l.level || 0, naechstes: (l.level || 0) + 1, punkte, von, bis: l.bis ?? 5, bisNaechstes: l.bisNaechstes ?? 0,
    anteil: Math.min(1, Math.max(0, (punkte - von) / Math.max(1, (l.bis ?? 5) - von))),
    titel: gewaehlterTitel(titel, gewaehlt),
    stufen: a.stufen, stufenGesamt: a.stufenGesamt, erreicht: a.erreicht, gesamt: a.gesamt,
    extras: extras.filter(b => b.frei).length, extrasGesamt: extras.length
  };
}

const BELOHNUNGS_ARTEN = [
  ['popup', 'Pop-up styles'], ['scheme', 'Manager color schemes'], ['frame', 'Tile frames'], ['shine', 'Tile shine'], ['title', 'Titles'],
  ['atmosphere', 'Atmospheres'], ['transition', 'Transitions'], ['ambient', 'Ambient effects'], ['ember', 'Ember and smoke']
];
const extraHinweis = b => b.status === 'free' ? '' : b.status === 'soon' ? 'Coming soon' : b.bedingung;

function belohnungsGruppen(belohnungen, titel, settings) {
  const liste = Array.isArray(belohnungen) ? belohnungen : [];
  const gewaehlt = b => !!b.feld && settings?.[b.feld[0]]?.[b.feld[1]] === b.wert;
  return BELOHNUNGS_ARTEN.map(([art, text]) => {
    const eintraege = [];
    for (const b of liste.filter(x => x.art === art)) {
      if (art === 'title' && Array.isArray(titel) && titel.length) {
        for (const t of titel) eintraege.push({ id: 'title:' + t.id, art, name: t.name, status: b.status, hinweis: extraHinweis(b), bedingung: 'Gold in "' + t.name + '"', wert: t.id, feld: b.feld, standard: b.standard, gewaehlt: settings?.achievements?.title === t.id, anwendbar: b.status === 'free' });
      } else {
        eintraege.push({ id: b.id, art, name: b.name, status: b.status, hinweis: extraHinweis(b), bedingung: b.bedingung, wert: b.wert, feld: b.feld, standard: b.standard, gewaehlt: gewaehlt(b), anwendbar: b.status === 'free' && !!b.feld && b.wert != null && !b.proBild });
      }
    }
    return { art, text, eintraege, freigeschaltet: eintraege.filter(e => e.status !== 'locked').length, gesamt: eintraege.length };
  }).filter(g => g.eintraege.length);
}

function gesperrteExtras(belohnungen, art, namen, schluessel) {
  return (Array.isArray(belohnungen) ? belohnungen : []).filter(b => b.art === art && b.feld && (!schluessel || b.feld[1] === schluessel) && b.status !== 'free' && !(namen || []).includes(b.wert))
    .map(b => ({ id: b.id, wert: b.wert, name: b.name, status: b.status, hinweis: extraHinweis(b) }));
}

function waehlbareArten(typen, belohnungen, art) {
  const zu = new Set((Array.isArray(belohnungen) ? belohnungen : []).filter(b => b.art === art && b.feld && b.status !== 'free').map(b => b.wert));
  return Object.entries(typen).filter(([name]) => !zu.has(name));
}

function freieExtras(belohnungen, art, namen, schluessel) {
  return (Array.isArray(belohnungen) ? belohnungen : []).filter(b => b.art === art && b.feld && (!schluessel || b.feld[1] === schluessel) && b.status === 'free' && b.wert != null && !(namen || []).includes(b.wert))
    .map(b => ({ id: b.id, wert: b.wert, name: b.name }));
}

function entscheideVerbergen({ schalter, auto, streamerAn, streamerLesbar }) {
  const unsicher = !schalter && !!auto && !streamerLesbar;
  const ueberStreamer = !!auto && !!streamerLesbar && !!streamerAn;
  return { verborgen: !!schalter || ueberStreamer || unsicher, unsicher };
}

function istPrivateKategorie(settings, kategorie) {
  const liste = settings?.privateCategories;
  return Array.isArray(liste) && liste.includes(kategorie || FALLBACK_CATEGORY);
}

function mitPrivaterKategorie(settings, kategorie, privat) {
  const alt = Array.isArray(settings?.privateCategories) ? settings.privateCategories : [];
  const ohne = alt.filter(c => c !== kategorie);
  return { ...settings, privateCategories: privat ? [...ohne, kategorie] : ohne };
}

function anzeigeEinstellungen(settings, verborgen) {
  if (!verborgen) return settings;
  const privat = k => istPrivateKategorie(settings, k);
  const sl = settings.slideshow || {};
  return {
    ...settings,
    categories: (settings.categories || []).filter(c => !privat(c)),
    selectedCategory: settings.selectedCategory && privat(settings.selectedCategory) ? null : settings.selectedCategory,
    slideshow: mitKategorienFilter(sl, diashowKategorien(sl).filter(c => !privat(c)))
  };
}

function bereinigeDatenschutz(s) {
  const liste = Array.isArray(s.privateCategories) ? [...new Set(s.privateCategories.filter(c => typeof c === 'string' && c))] : [];
  let foto = typeof s.photoKey === 'string' ? s.photoKey : TASTEN_STANDARD.photoKey;
  let privat = typeof s.privacyKey === 'string' ? s.privacyKey : TASTEN_STANDARD.privacyKey;
  if (!pruefeTaste(foto).ok) foto = TASTEN_STANDARD.photoKey;
  if (!pruefeTaste(privat).ok) privat = TASTEN_STANDARD.privacyKey;
  if (foto && foto === privat) { foto = TASTEN_STANDARD.photoKey; privat = TASTEN_STANDARD.privacyKey; }
  return { ...s, privateCategories: liste, privacyHidden: !!s.privacyHidden, privacyAuto: s.privacyAuto !== false, photoKey: foto, privacyKey: privat };
}

function sichtbareBilder(images, settings, verborgen) {
  return verborgen ? images.filter(i => !istPrivateKategorie(settings, i.category)) : images;
}
function waehleExportBilder(images, kategorie) {
  return kategorie ? images.filter(i => (i.category || FALLBACK_CATEGORY) === kategorie) : images;
}

function kategorieEntfernt(prev, kategorie) {
  return {
    ...prev,
    categories: prev.categories.filter(c => c !== kategorie),
    privateCategories: (prev.privateCategories || []).filter(c => c !== kategorie),
    selectedCategory: prev.selectedCategory === kategorie ? null : prev.selectedCategory,
    slideshow: mitKategorienFilter(prev.slideshow, diashowKategorien(prev.slideshow).filter(c => c !== kategorie))
  };
}

// Verborgen keine Gesamtzahl zeigen, sie enthielte die privaten Bilder.
function standBeschriftung(wann, anzahl, verborgen) {
  return verborgen ? wann : wann + ' (' + anzahl + ' image' + (anzahl === 1 ? '' : 's') + ')';
}
function wiederherstellenFrage(beschriftung, anzahlSammlung, verborgen) {
  const alle = verborgen
    ? 'All images in the collection, including any in private categories, are'
    : `All ${anzahlSammlung} images in the manager are`;
  return `Replace the current collection with the backup from ${beschriftung}?\n\n${alle} removed and cannot be brought back. Categories and favorites are restored from the backup.`;
}

const TASTEN_STANDARD = { photoKey: 'F8', privacyKey: 'F9' };
const TASTEN_MODIFIKATOREN = ['Ctrl', 'Alt', 'Shift', 'Meta'];
const TASTEN_RESERVIERT = new Set(['KeyC', 'KeyV', 'KeyX', 'KeyA', 'KeyZ', 'KeyY'].flatMap(c => ['Ctrl+' + c, 'Meta+' + c]));

// code statt key, damit die Belegung nicht vom Tastaturlayout abhängt.
function tastenKombi(e) {
  if (!e || !e.code || e.code === 'Unidentified') return null;
  if (['Control', 'Shift', 'Alt', 'Meta', 'AltGraph', 'OS'].includes(e.key)) return null;
  const teile = [];
  if (e.ctrlKey) teile.push('Ctrl');
  if (e.altKey) teile.push('Alt');
  if (e.shiftKey) teile.push('Shift');
  if (e.metaKey) teile.push('Meta');
  teile.push(e.code);
  return teile.join('+');
}

const istFunktionstaste = code => /^F([1-9]|1\d|2[0-4])$/.test(code || '');

// Ctrl mit Alt ist AltGr, unter macOS tippt auch Alt allein Zeichen.
const istMacOS = () => typeof navigator !== 'undefined' && /mac|iphone|ipad/i.test(String(navigator.platform || navigator.userAgent || ''));
function pruefeTaste(kombi, andere, mac = istMacOS()) {
  if (kombi === '' || kombi == null) return { ok: true };
  const teile = String(kombi).split('+');
  const code = teile.pop();
  if (!code || teile.some(m => !TASTEN_MODIFIKATOREN.includes(m))) return { ok: false, grund: 'This is not a valid key.' };
  if (!istFunktionstaste(code)) {
    if (!teile.some(m => m !== 'Shift')) return { ok: false, grund: 'Use a function key, or hold Ctrl, Alt or Meta together with the key. Other keys would get in the way of typing.' };
    if (teile.includes('Ctrl') && teile.includes('Alt')) return { ok: false, grund: 'Ctrl together with Alt types characters on many keyboards. Pick another combination.' };
    if (mac && teile.includes('Alt') && !teile.includes('Ctrl') && !teile.includes('Meta')) return { ok: false, grund: 'On macOS, Option types characters. Add Ctrl or Cmd, or use a function key.' };
    if (TASTEN_RESERVIERT.has(kombi)) return { ok: false, grund: 'This combination is needed for editing text.' };
  }
  if (andere && kombi === andere) return { ok: false, grund: 'This key is already used for the other function.' };
  return { ok: true };
}

function tastenText(kombi) {
  if (!kombi) return 'Not set';
  return String(kombi).split('+').map(t => t.replace(/^Key([A-Z])$/, '$1').replace(/^Digit(\d)$/, '$1')).join('+');
}

const FALLBACK_CATEGORY = 'Uncategorized';

// Gegen Dekompressionsbomben: Die Größenangaben im ZIP können lügen.
const ZIP_MAX_ENTRY_BYTES = 100 * 1024 * 1024;
const ZIP_MAX_TOTAL_BYTES = 4 * 1024 * 1024 * 1024;

const ZIP_MAX_BYTES = 0xFFFFFFFF;
const ZIP_MAX_EINTRAEGE = 0xFFFF;
const ZIP_EINTRAG_PUFFER = 512;

const KACHEL_ZIEHEN = 'application/x-dynamicbackgrounds-image-id';

// Bis 3.4.3 hieß die Auffang-Kategorie so, der Name steht an jedem Bild in der Datenbank.
const LEGACY_FALLBACK_CATEGORY = 'Standard';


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

const ZEIT_MAX = 4;
const SERVER_WARTE_MS = 300;
const istServerId = id => typeof id === 'string' && /^\d{1,25}$/.test(id);

function leseUhrzeit(text) {
  const teile = /^\s*(\d{1,2})(?::?(\d{2}))?\s*$/.exec(String(text ?? ''));
  if (!teile || Number(teile[1]) > 23 || Number(teile[2] || 0) > 59) return null;
  return teile[1].padStart(2, '0') + ':' + (teile[2] || '00');
}

const minutenVon = ab => Number(ab.slice(0, 2)) * 60 + Number(ab.slice(3));

function bereinigeZiel(ziel, standardOffen) {
  const art = ziel?.art, ref = ziel?.ref;
  if (art === 'kategorie' && typeof ref === 'string' && ref.trim()) {
    return { art, ref: standardOffen && ref === LEGACY_FALLBACK_CATEGORY ? FALLBACK_CATEGORY : ref };
  }
  return (art === 'profil' || art === 'bild') && istBildUid(ref) ? { art, ref } : null;
}

function bereinigeRegeln(roh, standardOffen = false) {
  const regeln = { v: 1, zeit: { an: false, liste: [] }, server: { an: false, liste: {} } };
  if (roh?.v !== 1) return regeln;
  const zeiten = new Set();
  for (const regel of Array.isArray(roh.zeit?.liste) ? roh.zeit.liste : []) {
    const ab = typeof regel?.ab === 'string' ? leseUhrzeit(regel.ab) : null;
    const ziel = bereinigeZiel(regel?.ziel, standardOffen);
    if (!ab || !ziel || zeiten.has(ab) || zeiten.size === ZEIT_MAX) continue;
    zeiten.add(ab);
    regeln.zeit.liste.push({ ab, ziel });
  }
  regeln.zeit.liste.sort((a, b) => minutenVon(a.ab) - minutenVon(b.ab));
  regeln.zeit.an = roh.zeit?.an === true;
  const server = roh.server?.liste;
  for (const [id, roherWert] of Object.entries(server && !Array.isArray(server) ? server : {})) {
    const ziel = bereinigeZiel(roherWert, standardOffen);
    if (ziel && istServerId(id)) regeln.server.liste[id] = ziel;
  }
  regeln.server.an = roh.server?.an === true;
  return regeln;
}

// 'ok', 'weg' (deleted or empty) or 'verborgen' (hidden by privacy).
function zielZustand(ziel, { bilder, profile, gesperrt }) {
  if (ziel.art === 'profil') return profile?.liste?.some(p => p.uid === ziel.ref) ? 'ok' : 'weg';
  if (ziel.art === 'kategorie') {
    if (gesperrt?.(ziel.ref)) return 'verborgen';
    return bilder?.some(bild => bildKategorie(bild) === ziel.ref) ? 'ok' : 'weg';
  }
  const bild = bilder?.find(b => b.uid === ziel.ref);
  if (!bild) return 'weg';
  return gesperrt?.(bildKategorie(bild)) ? 'verborgen' : 'ok';
}

function entscheide({ jetzt, serverId, regeln, bilder, profile, gesperrt }) {
  const nutzbar = ziel => zielZustand(ziel, { bilder, profile, gesperrt }) === 'ok';
  const server = regeln?.server?.an && serverId ? regeln.server.liste[serverId] : null;
  if (server && nutzbar(server)) {
    return { schluessel: ['server', serverId, server.art, server.ref].join('|'), art: 'server', ziel: server, grund: { serverId } };
  }
  const liste = regeln?.zeit?.an ? regeln.zeit.liste.filter(regel => nutzbar(regel.ziel)) : [];
  if (liste.length) {
    const minute = jetzt.getHours() * 60 + jetzt.getMinutes();
    let i = liste.findLastIndex(regel => minutenVon(regel.ab) <= minute);
    if (i < 0) i = liste.length - 1;
    const { ab, ziel } = liste[i];
    const bis = liste.length > 1 ? liste[(i + 1) % liste.length].ab : null;
    return { schluessel: ['zeit', ab, ziel.art, ziel.ref].join('|'), art: 'zeit', ziel, grund: { ab, bis } };
  }
  return { schluessel: 'normal', art: 'normal', ziel: null, grund: null };
}

const zeitpunkte = (jetzt, regeln, versatz) => (regeln?.zeit?.an ? regeln.zeit.liste : []).map(({ ab }) => {
  const punkt = new Date(jetzt);
  punkt.setHours(Number(ab.slice(0, 2)), Number(ab.slice(3)), 0, 0);
  if (versatz < 0 ? punkt > jetzt : punkt <= jetzt) punkt.setDate(punkt.getDate() + versatz);
  return punkt.getTime();
});
const letzteGrenze = (jetzt, regeln) => Math.max(0, ...zeitpunkte(jetzt, regeln, -1));
const naechsteGrenze = (jetzt, regeln) => Math.min(Infinity, ...zeitpunkte(jetzt, regeln, 1));

module.exports = meta => {
  'use strict';
  const defaultSettings = {
    enableDrop: false,
    ember: bereinigeGlut(),
    achievements: {
      enabled: true,
      popups: true,
      popupStyle: 'default',
      scheme: 'default',
      frame: 'none',
      shine: 'none',
      title: 'none'
    },
    transition: {
      enabled: true,
      duration: 1000,
      type: 'fade',
      ambient: 'none',
      ambientSpeed: 100,
      atmosphere: 'none',
      atmosphereStrength: ATMOSPHERE_GRENZEN.strength.standard,
      atmosphereSpeed: ATMOSPHERE_GRENZEN.speed.standard
    },
    slideshow: {
      enabled: false,
      interval: 10000,
      shuffle: true,
      favoritesOnly: false,
      categoryFilter: null,
      categoryFilters: []
    },
    overwriteCSS: false,
    adjustment: {
      xPosition: 0,
      yPosition: 0,
      dimming: GRUND_DUNKEL,
      autoDimming: false,
      blur: 0,
      grayscale: 0,
      saturate: 100,
      contrast: 100,
      parallax: 0
    },
    atmospherePause: false,
    addContextMenu: true,
    hoverEffect: HOVER_STANDARD,
    categories: [FALLBACK_CATEGORY],
    selectedCategory: null,
    privateCategories: [],
    privacyHidden: false,
    privacyAuto: true,
    photoKey: TASTEN_STANDARD.photoKey,
    privacyKey: TASTEN_STANDARD.privacyKey
  };

  function mergeSettings(stored) {
    const asObject = value => value && typeof value === 'object' && !Array.isArray(value) ? value : {};
    const defaults = structuredClone(defaultSettings);
    const saved = asObject(stored);
    const merged = { ...defaults, ...saved };
    for (const group of ['transition', 'slideshow', 'adjustment', 'achievements']) {
      merged[group] = { ...defaults[group], ...asObject(saved[group]) };
    }
    return merged;
  }

  const runtime = {};
  let vollSchreibsperre = false;

  function ensureObjectURL(item) {
    try {
      if (!item) return null;
      if (item.src) return item.src;
      if (item._bgObjectURL) return item._bgObjectURL;
      if (item.image) {
        const url = URL.createObjectURL(item.image);
        item._bgObjectURL = url;
        item.src = url;
        return url;
      }
    } catch (e) { }
    return null;
  }

  function setObjectURL(target, blob) {
    try {
      if (!target) return null;
      if (target._bgObjectURL) {
        try { URL.revokeObjectURL(target._bgObjectURL); } catch (e) {}
        target._bgObjectURL = null;
      }
      if (!blob) {
        target.src = null;
        return null;
      }
      const url = URL.createObjectURL(blob);
      target._bgObjectURL = url;
      target.src = url;
      return url;
    } catch (e) { return null; }
  }

  function clearObjectURL(target) {
    try {
      if (!target) return;
      if (target._bgObjectURL) {
        try { URL.revokeObjectURL(target._bgObjectURL); } catch (e) {}
        target._bgObjectURL = null;
      }
      if (target._thumbObjectURL) {
        try { URL.revokeObjectURL(target._thumbObjectURL); } catch (e) {}
        target._thumbObjectURL = null;
      }
      if (target.src && (!target.image || target.src !== target.image)) target.src = null;
    } catch (e) { }
  }

  function ensureSlideSrc(item) {
    if (!item.src && item.image) {
      item._slideURL = URL.createObjectURL(item.image);
      item.src = item._slideURL;
    }
    return item.src;
  }
  function releaseSlideSrc(item) {
    if (!item._slideURL) return;
    try { URL.revokeObjectURL(item._slideURL); } catch (e) {}
    if (item.src === item._slideURL) item.src = null;
    item._slideURL = null;
  }

  const THUMB_WIDTH = 480;

  function ensureThumbURL(item) {
    try {
      if (!item) return null;
      if (item._thumbObjectURL) return item._thumbObjectURL;
      if (item.thumb instanceof Blob) {
        const url = URL.createObjectURL(item.thumb);
        item._thumbObjectURL = url;
        return url;
      }
    } catch (e) { }
    return item?.src || ensureObjectURL(item);
  }

  const settingsStore = function () {
    const hoerer = new Set();
    function setze(neu) {
      const alt = runtime.settings;
      if (vollSchreibsperre) return alt;
      const stand = neu instanceof Function ? neu(alt) : neu;
      if (stand === alt) return alt;
      Data.save(meta.slug, 'settings', stand);
      return uebernehme(stand);
    }
    function uebernehme(stand, zaehlen = true) {
      const alt = runtime.settings;
      runtime.settings = stand;
      if (zaehlen) erfolge.einstellung(alt, stand);
      if ((alt?.categories || []).join('\n') !== (stand?.categories || []).join('\n')) sicherung.planen();
      hoerer.forEach(fn => { try { fn(stand); } catch (err) { console.error(err); } });
      return stand;
    }
    function abonniere(fn) { hoerer.add(fn); return () => hoerer.delete(fn); }
    return { setze, uebernehme, abonniere };
  }();

  function useSettings() {
    const [, setRevision] = useState(0);
    useEffect(() => {
      const redraw = () => setRevision(revision => revision + 1);
      const unsubscribe = settingsStore.abonniere(redraw);
      redraw();
      return unsubscribe;
    }, []);
    return [runtime.settings, settingsStore.setze];
  }

  function setzeEinstellung(gruppe, schluessel, wert) {
    if (!erfolge.erlaubt(gruppe, schluessel, wert)) return;
    if (vollSchreibsperre) {
      if (!gruppe && schluessel === 'privacyHidden') {
        runtime.settings = { ...runtime.settings, privacyHidden: wert };
        privacy.pruefe();
      }
      return;
    }
    settingsStore.setze(prev => gruppe
      ? { ...prev, [gruppe]: { ...prev[gruppe], [schluessel]: wert } }
      : { ...prev, [schluessel]: wert });
    wirkeEin(gruppe, schluessel);
    erfolge.art(gruppe, schluessel, wert);
  }

  function bereinigeExtras(settings, nurStruktur) {
    if (nurStruktur) return settings;
    try { return erfolge.bereinigeGeladene(settings); } catch (err) { console.error('[DynamicBackgrounds] Achievement extras could not be checked:', err); return settings; }
  }

  function setzeKategorienFilter(kategorien) {
    settingsStore.setze(prev => ({ ...prev, slideshow: mitKategorienFilter(prev.slideshow, kategorien) }));
    wirkeEin('slideshow', 'categoryFilters');
  }

  function setzeBereichZurueck(bereich) {
    settingsStore.setze(prev => bereichZuruecksetzen(prev, bereich, defaultSettings));
    for (const [gruppe, schluessel] of BEREICHE[bereich]) wirkeEin(gruppe, schluessel);
  }

  function wirkeEin(gruppe, schluessel) {
    const s = runtime.settings;
    const box = backgroundLayer.bgContainer();
    if (gruppe === 'transition') {
      if (schluessel === 'enabled' || schluessel === 'duration') {
        backgroundStage.applyDuration();
        if (schluessel === 'enabled') backgroundLayer.bereiteRauchVor();
      } else if (schluessel === 'type') {
        box?.setAttribute('data-transition', s.transition.type || 'fade');
        uebergangsTextur.anwenden();
        backgroundLayer.bereiteRauchVor();
      } else if (schluessel === 'ambient') {
        box?.setAttribute('data-ambient', s.transition.ambient || 'none');
      } else if (schluessel === 'ambientSpeed') {
        applyAmbientSpeed(s.transition.ambientSpeed);
      } else if (schluessel === 'atmosphere' || schluessel === 'atmosphereStrength' || schluessel === 'atmosphereSpeed') {
        atmosphaere.anwenden();
      }
    } else if (gruppe === 'slideshow') {
      if (schluessel === 'enabled') s.slideshow.enabled ? slideshowClock.start() : slideshowClock.stop();
      else if ((schluessel === 'interval' || schluessel === 'categoryFilters') && s.slideshow.enabled) slideshowClock.start();
    } else if (gruppe === 'ember') {
      glut.erneuere(schluessel !== 'enabled' && schluessel !== 'glow' && schluessel !== 'exhale' && schluessel !== 'sparks');
    } else if (gruppe === 'adjustment') {
      zeigeAnpassung(schluessel, s.adjustment[schluessel]);
    } else if (schluessel === 'overwriteCSS') {
      s.overwriteCSS ? (themeOverride.start(), themeOverride.refresh()) : themeOverride.stop();
    } else if (schluessel === 'addContextMenu') {
      for (const menue of [imageMenu, serverMenue]) s.addContextMenu ? menue.enable() : menue.disable();
    } else if (schluessel === 'atmospherePause') {
      atmosphaere.anwenden();
    }
  }

  let anpassenTimer = null;
  function zeigeAnpassung(schluessel, wert) {
    const a = ANPASSUNGEN[schluessel];
    const box = backgroundLayer.bgContainer();
    if (schluessel === 'autoDimming') return backgroundStage.aktualisiereBild();
    if (!a || !box) return;
    if (schluessel === 'parallax') return parallax.setze(wert);
    box.setAttribute('data-adjusting', '');
    clearTimeout(anpassenTimer);
    anpassenTimer = setTimeout(() => box.removeAttribute('data-adjusting'), 250);
    box.style.setProperty(a.variable, wert + a.einheit);
    if (BILD_REGLER.includes(schluessel)) backgroundStage.aktualisiereBild();
    if (schluessel === 'xPosition' || schluessel === 'yPosition') glut.passeAn();
    backgroundLayer.setFxFlags();
  }

  const OEFFNEN_ZEITLIMIT_MS = 15000;
  let neuAngelegtZaehler = 0;

  function openDB(storeName) {
    return new Promise((resolve, reject) => {
      let blocked = false;
      let expired = false;
      const timer = setTimeout(() => {
        expired = true;
        const error = new Error(blocked
          ? 'The image database is blocked by another connection. Restart Discord and try again.'
          : 'The image database did not respond in time. Restart Discord and try again.');
        error.name = blocked ? 'BlockedError' : 'TimeoutError';
        reject(error);
      }, OEFFNEN_ZEITLIMIT_MS);
      const fail = error => {
        clearTimeout(timer);
        reject(error);
      };

      const attempt = version => {
        try {
          const request = version ? indexedDB.open(DB_NAME, version) : indexedDB.open(DB_NAME);
          let created = false;
          request.onupgradeneeded = () => {
            const db = request.result;
            if (db.objectStoreNames.contains(storeName)) return;
            db.createObjectStore(storeName, { keyPath: 'id', autoIncrement: true });
            created = true;
          };
          request.onblocked = () => { blocked = true; };
          request.onerror = () => fail(request.error);
          request.onsuccess = () => {
            const db = request.result;
            if (created) neuAngelegtZaehler++;
            if (expired) {
              db.close();
              return;
            }
            if (!db.objectStoreNames.contains(storeName)) {
              db.close();
              attempt(db.version + 1);
              return;
            }
            db.onversionchange = () => db.close();
            clearTimeout(timer);
            resolve(db);
          };
        } catch (error) {
          fail(error);
        }
      };
      attempt();
    });
  }

  function getAllItems(db, storeName) {
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(storeName, 'readonly');
      const request = transaction.objectStore(storeName).getAll();
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error || request.error);
    });
  }

  function schreibeInTransaktion(db, storeName, puts, loeschIds) {
    return new Promise((resolve, reject) => {
      let tx;
      try {
        tx = db.transaction([storeName], 'readwrite');
        tx.oncomplete = () => resolve();
        // Ohne preventDefault führt ein Request-Fehler zum Abbruch, der Grund kommt dann hier an.
        tx.onabort = () => reject(tx.error || new DOMException('The transaction was aborted.', 'AbortError'));
        const store = tx.objectStore(storeName);
        puts.forEach(rec => store.put(rec));
        loeschIds.forEach(id => store.delete(id));
      } catch (err) {
        try { tx?.abort(); } catch (e) { }
        reject(err);
      }
    });
  }

  const letzteMeldung = new Map();
  function meldeEinmal(art, text, typ = 'error', timeout) {
    const jetzt = Date.now();
    if (jetzt - (letzteMeldung.get(art) || 0) < 20000) return;
    letzteMeldung.set(art, jetzt);
    UI.showToast(text, timeout ? { type: typ, timeout } : { type: typ });
  }

  let offenerManager = null;
  let pluginLaeuft = false;

  // Kann noch als Hintergrund stehen, deshalb erst beim Abschalten widerrufen.
  const abgeloesteQuellen = new Set();
  function cacheAktualisieren(items) {
    const alt = new Map((runtime._cachedImages || []).map(e => [e.id, e]));
    runtime._cachedImages = items.map(e => ({ ...e, _slideURL: alt.get(e.id)?._slideURL ?? null }));
    const weiter = new Set(runtime._cachedImages.map(e => e._bgObjectURL));
    alt.forEach(e => { if (e._bgObjectURL && !weiter.has(e._bgObjectURL)) abgeloesteQuellen.add(e._bgObjectURL); });
  }

  const wechsleBild = (id, optionen = {}) => {
    if (vollSchreibsperre) return false;
    const images = runtime._cachedImages;
    const target = images?.find((bild) => bild.id === id);
    if (!target) return false;
    const category = target.category || FALLBACK_CATEGORY;
    if (privacy.sperre(category)) return false;

    const managerOpen = offenerManager !== null;
    for (const bild of images) {
      bild.selected = bild === target;
      if (bild === target) continue;
      releaseSlideSrc(bild);
      if (!managerOpen) clearObjectURL(bild);
    }

    if (!managerOpen && !target.src && target.image) setObjectURL(target, target.image);
    backgroundLayer.setImage(ensureSlideSrc(target), category, { ...optionen, bild: target });
    backgroundLayer.commitPreview?.();
    merkeAuswahl(id);
    if (!optionen.ohneZaehlen) erfolge.wechsel();
    return true;
  };

  let ablauf;
  let rundeWartet;

  function ladeAblauf() {
    rundeWartet = null;
    ablauf = bereinigeAblauf(Data.load(meta.slug, 'ablauf'));
  }

  function speichereRunde(schluessel, runde, uid) {
    const runden = { ...ablauf.runden };
    delete runden[schluessel];
    runden[schluessel] = [...new Set([...runde, uid])];
    const aelteste = Object.keys(runden);
    if (aelteste.length > MAX_RUNDEN) delete runden[aelteste[0]];
    ablauf = { ...ablauf, runden };
    try {
      Data.save(meta.slug, 'ablauf', ablauf);
    } catch (error) {
      console.error('[DynamicBackgrounds] Saving the slideshow round failed:', error);
      meldeEinmal('ablauf', 'Could not save the slideshow round.');
    }
  }

  function wechsleDiashowBild(liste, settings = runtime.settings.slideshow) {
    const pool = diashowBilder(liste, settings, privacy.sperre);
    if (!pool.length) return null;
    if (!settings.shuffle) return wechsleBild(waehleNaechstes(pool, false).id);
    if (rundeWartet) return false;
    if (!ablauf) ladeAblauf();
    const schluessel = rundenSchluessel(settings);
    const vorhandeneUids = new Set(liste.map(bild => bild.uid).filter(istBildUid));
    const bisher = (ablauf.runden[schluessel] || []).filter(uid => vorhandeneUids.has(uid));
    const aktuelleId = (runtime._cachedImages || liste).find(b => b.selected)?.id;
    const { bild, runde } = naechstesBild(pool, bisher, aktuelleId);
    const vorlaeufigeUid = bild.uid;
    const merkeRunde = uid => speichereRunde(schluessel, runde.filter(e => vorlaeufigeUid === uid || e !== vorlaeufigeUid), uid);
    if (!wechsleBild(bild.id)) return false;
    const uid = speicher.gespeicherteUid(bild);
    if (uid) {
      merkeRunde(uid);
      return true;
    }
    const token = rundeWartet = {};
    speicher.sichereUid(bild).then(uid => {
      if (rundeWartet === token && uid) merkeRunde(uid);
    }).catch(error => {
      console.error('[DynamicBackgrounds] Could not assign an image identifier:', error);
      const { art, text } = beschreibeSpeicherfehler(error);
      meldeEinmal(art, text);
    }).finally(() => {
      if (rundeWartet === token) rundeWartet = null;
    });
    return true;
  }

  function sammlungAendern(aendere) {
    if (vollSchreibsperre) return false;
    if (offenerManager) {
      if (!offenerManager.istGeladen()) return false;
      offenerManager.setImages(aendere);
      return true;
    }
    if (!speicher.istGeladen() || !Array.isArray(runtime._cachedImages)) return false;
    runtime._cachedImages = aendere(runtime._cachedImages);
    speicher.schreiben(() => runtime._cachedImages);
    return true;
  }

  // Nur zum Testen, muss vor dem Release false sein.
  const ERFOLGE_ALLES_FREI = false;
  const erfolge = function () {
    const SCHLUESSEL = 'achievements';
    const FORMAT = 2;
    const GEHEIMNIS = 'DynamicBackgrounds.achievements.v1.7f3c0b9e5a21';
    const TAKT_MS = 60000;
    const TAKT_MAX_MS = 70000;
    const SCHREIBEN_MS = 30000;
    const WECHSEL_MIN_MS = 900;
    const GLEICHES_BILD_H = 24;
    const FENSTER_MS = 60000;
    const STUFEN = ['bronze', 'silver', 'gold', 'rainbow'];
    const STUFE_TEXT = { bronze: 'Bronze', silver: 'Silver', gold: 'Gold', rainbow: 'Rainbow' };
    const PUNKTE = [1, 2, 3, 5], PUNKTE_EINMALIG = 3;
    const schwelle = n => 5 * n * (n + 1) / 2;
    // Feste Listen: Ein neuer Effekt soll den Anteil bestehender Karten nicht nachträglich senken.
    const FEST = {
      transition: ['fade', 'slide', 'slideup', 'zoom', 'zoomout', 'blur', 'spin', 'curtain', 'wipe', 'iris', 'heart', 'smoke'],
      ambient: ['kenburns', 'drift', 'pulse', 'grain', 'scanlines', 'glitch'],
      atmosphere: ['smoke', 'glitter', 'snow', 'blossoms'],
      hover: ['shuffle', 'fan', 'peek', 'spotlight', 'hop', 'jelly']
    };
    const ART_ZU_GRUPPE = { type: 'transition', ambient: 'ambient', atmosphere: 'atmosphere' };
    const anteil = g => s => s.arten[g].length * 100 / FEST[g].length;
    const bilder = () => Array.isArray(runtime._cachedImages) ? runtime._cachedImages.length : 0;
    const kategorien = () => Array.isArray(runtime.settings?.categories) ? runtime.settings.categories.length : 0;
    const liste = () => Array.isArray(runtime._cachedImages) ? runtime._cachedImages : [];
    const proKategorie = () => { const m = new Map(); for (const e of liste()) { const c = e.category || FALLBACK_CATEGORY; m.set(c, (m.get(c) || 0) + 1); } return [...m.values()]; };
    const stunden = feld => s => s.z[feld] / 3600;

    const EREIGNIS_MIN = {
      besuch: 2000, einstellungen: 1000, pokal: 1000, viewer: 1000, chat: 1000, paste: 500, drop: 150, zip: 100,
      geloescht: 300, umsortiert: 500, verschoben: 500, weiter: 300, zoom: 1000, streamer: 5000, halten: 500,
      export: 2000, restore: 2000, auto: 1000, regler: 1000, rahmen: 1000, verbergen: 400, typ: 300
    };
    const FLAGGEN = ['gefiltert', 'sprint', 'antwort', 'traege', 'flink', 'herz', 'unentschlossen', 'schichten', 'gruselig', 'gemuetlich', 'satt', 'traum', 'dunkel',
      'belichtet', 'szenisch', 'rauchshow', 'privat', 'guckguck', 'tasten', 'konami', 'wochenende', 'frueh', 'neujahr', 'fest', 'freitag', 'schalt'];
    const ZAEHLER = ['wechsel', 'laufSek', 'foto', 'nacht', 'sicher', 'zufall', 'favwechsel', 'geduldSek', 'sternSek', 'sturmSek', 'parallaxSek', 'noirSek', 'dunstSek',
      ...Object.keys(EREIGNIS_MIN), ...FLAGGEN,
      ...FEST.transition.map(a => 'ta_' + a), ...FEST.ambient.map(a => 'am_' + a), ...FEST.atmosphere.map(a => 'at_' + a)];

    const K = (id, name, bereich, einheit, schwellen, text, wert, extra) => ({ id, name, bereich, einheit, schwellen, text, wert, ...extra });
    const GEHEIM = hinweis => ({ geheim: true, hinweis });
    const ARTEN_KARTEN = {
      transition: FEST.transition.map(a => K('fan-transition-' + a, transitionTypes[a] + ' fan', 'Transitions', 'count', [25, 100, 500, 2000], 'Background changes with the ' + transitionTypes[a] + ' transition', s => s.z['ta_' + a])),
      ambient: FEST.ambient.map(a => K('fan-ambient-' + a, ambientTypes[a] + ' devotee', 'Motion and atmosphere', 'hours', [1, 10, 50, 200], 'Hours with the ' + ambientTypes[a] + ' ambient effect', stunden('am_' + a))),
      atmosphere: FEST.atmosphere.map(a => K('fan-atmosphere-' + a, atmosphereTypes[a] + ' watcher', 'Motion and atmosphere', 'hours', [1, 10, 50, 200], 'Hours with the ' + atmosphereTypes[a] + ' atmosphere', stunden('at_' + a)))
    };
    const KATALOG = [
      K('collector', 'Collector', 'Collection', 'count', [10, 50, 250, 1000], 'Images in your collection', () => bilder()),
      K('curator', 'Curator', 'Collection', 'count', [3, 10, 25, 50], 'Categories in your collection', () => kategorien()),
      K('favorites', 'Favorite finder', 'Collection', 'count', [1, 10, 50, 200], 'Images marked as favorite', () => liste().filter(e => e.favorite).length),
      K('gifs', 'GIF fan', 'Collection', 'count', [1, 10, 50], 'GIF images in your collection', () => liste().filter(e => e.ext === 'gif' || e.image?.type === 'image/gif').length),
      K('hoard', 'Hoard', 'Collection', 'count', [25, 100, 250, 500], 'Images in your largest category', () => Math.max(0, ...proKategorie())),
      K('spread', 'Well spread', 'Collection', 'count', [3, 8, 15, 30], 'Categories with at least 10 images', () => proKategorie().filter(n => n >= 10).length),
      K('dropper', 'Dropper', 'Collection', 'count', [1, 25, 100, 500], 'Images added by drag and drop', s => s.z.drop),
      K('chatpicker', 'Chat picker', 'Collection', 'count', [1, 10, 50, 200], 'Images taken over from a chat', s => s.z.chat),
      K('paster', 'Paster', 'Collection', 'count', [1], 'Add an image by pasting it', s => s.z.paste),
      K('importer', 'Importer', 'Collection', 'count', [10, 100, 500], 'Images imported from a ZIP file', s => s.z.zip),
      K('tidy', 'Tidy', 'Collection', 'count', [10, 50, 200], 'Images deleted', s => s.z.geloescht),
      K('arranger', 'Arranger', 'Collection', 'count', [10, 100, 500], 'Images moved to a new place in the order', s => s.z.umsortiert),
      K('mover', 'Mover', 'Collection', 'count', [10, 100, 500], 'Images moved to another category', s => s.z.verschoben),
      K('slideshow', 'Slideshow', 'Slideshow', 'count', [100, 1000, 10000, 50000], 'Background changes', s => s.z.wechsel),
      K('longrun', 'Long run', 'Slideshow', 'hours', [10, 100, 500, 2000], 'Hours of slideshow with Discord in view', stunden('laufSek')),
      K('shuffler', 'Shuffler', 'Slideshow', 'count', [500, 5000, 25000], 'Background changes with Shuffle on', s => s.z.zufall),
      K('favfan', 'Favorite fan', 'Slideshow', 'count', [100, 1000, 10000], 'Background changes with Favorites only on', s => s.z.favwechsel),
      K('filtered', 'Filtered', 'Slideshow', 'count', [1], 'Limit the slideshow to chosen categories', s => s.z.gefiltert),
      K('skipper', 'Skipper', 'Slideshow', 'count', [10, 100, 1000], 'Times you used "Next background"', s => s.z.weiter),
      K('sprinter', 'Sprinter', 'Slideshow', 'count', [1], 'Set the slideshow interval to its minimum', s => s.z.sprint),
      K('snail', 'Snail', 'Slideshow', 'hours', [24], 'Hours of slideshow at the longest interval', stunden('geduldSek')),
      K('tour', 'World tour', 'Slideshow', 'percent', [25, 50, 75, 100], 'Share of your categories that showed an image', s => { const n = kategorien(); return n ? s.kat.filter(c => runtime.settings.categories.includes(c)).length * 100 / n : 0; }),
      K('steadfast', 'Steadfast', 'Slideshow', 'hours', [GLEICHES_BILD_H], 'Keep one image on screen for 24 hours', s => s.bildSek / 3600, GEHEIM('Some views are worth keeping for a whole day.')),
      K('nightowl', 'Night owl', 'Slideshow', 'count', [1], 'Change the background between 3 and 4 in the morning', s => s.z.nacht, GEHEIM('Some pictures only change while the world sleeps.')),
      K('binge', 'Binge', 'Slideshow', 'count', [1000], 'Change the background 1000 times in one day', s => s.tage.wMax, GEHEIM('A very long day for a single slideshow.')),
      K('answer', 'The answer', 'Slideshow', 'count', [1], 'Set the slideshow interval to 42 seconds', s => s.z.antwort, GEHEIM('The answer to everything, measured in seconds.')),
      K('transitions', 'Transitions', 'Transitions', 'percent', [25, 50, 75, 100], 'Share of transition types you have tried', anteil('transition')),
      ...ARTEN_KARTEN.transition,
      K('slowmo', 'Slow motion', 'Transitions', 'count', [1], 'Set the transition duration to its maximum', s => s.z.traege),
      K('snappy', 'Snappy', 'Transitions', 'count', [1], 'Set the transition duration to zero', s => s.z.flink),
      K('sweetheart', 'Sweetheart', 'Transitions', 'count', [1], 'Change the background with the Heart transition on February 14', s => s.z.herz, GEHEIM('Love is in the air, but only for one day a year.')),
      K('indecisive', 'Indecisive', 'Transitions', 'count', [1], 'Change the transition type ten times within a minute', s => s.z.unentschlossen, GEHEIM('So many looks, so little time.')),
      K('motion', 'Motion', 'Motion and atmosphere', 'percent', [25, 50, 75, 100], 'Share of ambient effects you have tried', anteil('ambient')),
      K('atmospheres', 'Atmospheres', 'Motion and atmosphere', 'percent', [25, 50, 75, 100], 'Share of atmospheres you have tried', anteil('atmosphere')),
      ...ARTEN_KARTEN.ambient,
      ...ARTEN_KARTEN.atmosphere,
      K('stargazer', 'Stargazer', 'Motion and atmosphere', 'hours', [10, 100, 500], 'Hours with any atmosphere running', stunden('sternSek')),
      K('storm', 'Storm', 'Motion and atmosphere', 'hours', [1], 'Run an atmosphere at full strength for an hour', stunden('sturmSek')),
      K('parallax', 'Parallax', 'Motion and atmosphere', 'hours', [1, 10, 100], 'Hours with Parallax on', stunden('parallaxSek')),
      K('layered', 'Layered', 'Motion and atmosphere', 'count', [1], 'Run an atmosphere, an ambient effect and Parallax together', s => s.z.schichten),
      K('spooky', 'Spooky', 'Motion and atmosphere', 'count', [1], 'Run the Smoke atmosphere on October 31', s => s.z.gruselig, GEHEIM('Something stirs on the last night of the tenth month.')),
      K('cozy', 'Cozy', 'Motion and atmosphere', 'count', [1], 'Run the Snow atmosphere in December', s => s.z.gemuetlich, GEHEIM('When the year turns cold, let something fall.')),
      K('noir', 'Noir', 'Look', 'hours', [1], 'Run full grayscale for an hour', stunden('noirSek')),
      K('vivid', 'Vivid', 'Look', 'count', [1], 'Set saturation to its maximum', s => s.z.satt),
      K('dreamy', 'Dreamy', 'Look', 'count', [1], 'Set the blur to 50 or more', s => s.z.traum),
      K('dimmed', 'Dimmed', 'Look', 'count', [1], 'Set the dimming to 80 percent or more', s => s.z.dunkel),
      K('tinkerer', 'Tinkerer', 'Look', 'count', [10, 100, 500], 'Times you moved an image slider', s => s.z.regler),
      K('framer', 'Framer', 'Look', 'count', [10, 100], 'Times you moved the image position', s => s.z.rahmen),
      K('hovers', 'Hover hero', 'Look', 'percent', [25, 50, 75, 100], 'Share of hover effects you have tried', anteil('hover')),
      K('photographer', 'Photographer', 'Photo mode', 'count', [1, 10, 50, 200], 'Times you entered Photo Mode', s => s.z.foto),
      K('holder', 'Holder', 'Photo mode', 'count', [10, 100], 'Times you entered Photo Mode with the hold key', s => s.z.halten),
      K('exposure', 'Long exposure', 'Photo mode', 'count', [1], 'Stay in Photo Mode for five minutes in a row', s => s.z.belichtet),
      K('scenic', 'Scenic', 'Photo mode', 'count', [1], 'Enter Photo Mode while an atmosphere runs', s => s.z.szenisch),
      K('smoke', 'Smoke signals', 'Ember and smoke', 'count', [1, 10, 50, 200], 'Ember and smoke figures placed across your images', () => glutDaten.figuren()),
      K('exhaler', 'Exhaler', 'Ember and smoke', 'count', [1, 10, 50], 'Exhaling mouths placed across your images', () => glutDaten.zahlen().mund),
      K('blower', 'Blower', 'Ember and smoke', 'count', [1, 10, 25], 'Images set to Blow out', () => glutDaten.zahlen().blow),
      K('choir', 'Choir', 'Ember and smoke', 'count', [3], 'Three or more figures exhaling in sync in one image', () => glutDaten.zahlen().chor),
      K('crowd', 'Crowd', 'Ember and smoke', 'count', [8], 'Put eight figures into one image', () => glutDaten.zahlen().dichte),
      K('painter', 'Painter', 'Ember and smoke', 'count', [1], 'Use your own smoke color', () => glutDaten.zahlen().eigen ? 1 : 0),
      K('zoomer', 'Zoomer', 'Ember and smoke', 'count', [1], 'Zoom the ember editor to 400 percent or more', s => s.z.zoom),
      K('smoky', 'Smoky', 'Ember and smoke', 'count', [1, 10, 50, 100], 'Images with ember and smoke', () => glutDaten.zahlen().bilder),
      K('haze', 'Haze', 'Ember and smoke', 'hours', [1, 10, 100], 'Hours with an image that has ember and smoke', stunden('dunstSek')),
      K('smokeshow', 'Smoke show', 'Ember and smoke', 'count', [1], 'Smoke transition, Smoke atmosphere and an image with ember at once', s => s.z.rauchshow, GEHEIM('Three kinds of smoke in one picture.')),
      K('private', 'Private', 'Privacy and safety', 'count', [1], 'Make a category private', s => s.z.privat),
      K('hider', 'Hider', 'Privacy and safety', 'count', [10, 100], 'Times you used the Privacy Switch', s => s.z.verbergen),
      K('streamer', 'Streamer', 'Privacy and safety', 'count', [1], 'Have private categories hidden automatically by Streamer Mode', s => s.z.streamer),
      K('safe', 'Safe and sound', 'Privacy and safety', 'count', [1], 'Export, import, restore or back up your collection', s => s.z.sicher),
      K('exporter', 'Exporter', 'Privacy and safety', 'count', [1, 5, 25], 'Exports of your collection', s => s.z.export),
      K('restorer', 'Restorer', 'Privacy and safety', 'count', [1], 'Restore a backup', s => s.z.restore),
      K('backups', 'Backup keeper', 'Privacy and safety', 'count', [10, 100, 500], 'Automatic backups made', s => s.z.auto),
      K('keys', 'Key binder', 'Privacy and safety', 'count', [1], 'Set your own key for Photo Mode or the Privacy Switch', s => s.z.tasten),
      K('peekaboo', 'Peekaboo', 'Privacy and safety', 'count', [1], 'Use the Privacy Switch 20 times within a minute', s => s.z.guckguck, GEHEIM('Now you see it, now you do not.')),
      K('visitor', 'Visitor', 'Manager', 'count', [10, 100, 1000], 'Times you opened the manager', s => s.z.besuch),
      K('settings', 'Settings explorer', 'Manager', 'count', [1], 'Visit the settings page', s => s.z.einstellungen),
      K('viewer', 'Viewer', 'Manager', 'count', [1], 'Open an image in Discord\'s image viewer', s => s.z.viewer),
      K('trophyhunter', 'Trophy hunter', 'Manager', 'count', [1], 'Open the trophy page', s => s.z.pokal),
      K('konami', 'Old school', 'Manager', 'count', [1], 'Enter the Konami code in the manager', s => s.z.konami, GEHEIM('An old arcade cheat, a manager that listens.')),
      K('regular', 'Regular', 'Time', 'count', [7, 30, 100, 365], 'Days you used the plugin, not in a row', s => s.tage.n),
      K('streak', 'Streak', 'Time', 'count', [3, 7, 30, 100], 'Days in a row you used the plugin', s => s.tage.beste),
      K('anniversary', 'Anniversary', 'Time', 'count', [1], 'Use the plugin for a year', s => s.tage.erster && tagVon(Date.now()) >= (Number(s.tage.erster.slice(0, 4)) + 1) + s.tage.erster.slice(4) ? 1 : 0),
      K('weekender', 'Weekender', 'Time', 'count', [1], 'Use the plugin on a Saturday and the Sunday after', s => s.z.wochenende),
      K('earlybird', 'Early bird', 'Time', 'count', [1], 'Change the background between 5 and 7 in the morning', s => s.z.frueh),
      K('seasons', 'Seasons', 'Time', 'percent', [25, 50, 75, 100], 'Share of the months of the year you used the plugin', s => s.mon.length * 100 / 12),
      K('newyear', 'New year', 'Time', 'count', [1], 'Change the background in the first minute of the year', s => s.z.neujahr, GEHEIM('Be there when the clock starts over.')),
      K('festive', 'Festive', 'Time', 'count', [1], 'Use the plugin between December 24 and 26', s => s.z.fest, GEHEIM('Three days in winter, and you still stopped by.')),
      K('friday13', 'Friday the 13th', 'Time', 'count', [1], 'Use the plugin on a Friday the 13th', s => s.z.freitag, GEHEIM('Superstition has a weekday and a number.')),
      K('leap', 'Leap', 'Time', 'count', [1], 'Use the plugin on February 29', s => s.z.schalt, GEHEIM('It waits for a day that rarely comes.')),
      K('level', 'Trophy level', 'Meta', 'count', [3, 6, 10, 14], 'Your trophy level', s => levelVon(s)),
      K('platinum', 'Platinum', 'Meta', 'count', [1], 'Reach Gold on every visible card', s => platin(s) ? 1 : 0)
    ];
    const KARTE = Object.fromEntries(KATALOG.map(k => [k.id, k]));
    const stufeName = (k, s) => k.schwellen.length === 1 ? 'gold' : STUFEN[s - 1];
    const goldStufe = k => k.schwellen.length === 1 ? 1 : 3;
    const kartenPunkte = (k, st) => k.schwellen.length === 1 ? (st ? PUNKTE_EINMALIG : 0) : PUNKTE.slice(0, st).reduce((a, b) => a + b, 0);
    const punkteVon = s => KATALOG.reduce((n, k) => n + kartenPunkte(k, s.stufen[k.id]?.s || 0), 0);
    function levelVon(s) { const p = punkteVon(s); let n = 0; while (schwelle(n + 1) <= p) n++; return n; }
    function platin(s) { return KATALOG.every(k => k.geheim || k.id === 'platinum' || (s.stufen[k.id]?.s || 0) >= Math.min(3, k.schwellen.length)); }

    const B = (id, art, name, wert, bedingung, feld, standard) => ({ id, art, name, wert, ...bedingung, feld, standard });
    const BELOHNUNGEN = [
      B('atmosphere-fireflies', 'atmosphere', 'Fireflies', 'fireflies', { karte: 'nightowl', stufe: 1 }, ['transition', 'atmosphere'], 'none'),
      B('atmosphere-hearts', 'atmosphere', 'Hearts', 'hearts', { karte: 'sweetheart', stufe: 1 }, ['transition', 'atmosphere'], 'none'),
      B('atmosphere-shootingstars', 'atmosphere', 'Shooting stars', 'shootingstars', { karte: 'stargazer', stufe: 3 }, ['transition', 'atmosphere'], 'none'),
      B('atmosphere-rain', 'atmosphere', 'Rain on glass', 'rain', { level: 6 }, ['transition', 'atmosphere'], 'none'),
      B('transition-pixel', 'transition', 'Pixel dissolve', 'pixel', { karte: 'slideshow', stufe: 3 }, ['transition', 'type'], 'fade'),
      B('transition-shatter', 'transition', 'Shatter', 'shatter', { level: 8 }, ['transition', 'type'], 'fade'),
      B('transition-ink', 'transition', 'Ink', 'ink', { karte: 'transitions', stufe: 4 }, ['transition', 'type'], 'fade'),
      B('ambient-sway', 'ambient', 'Sway', 'sway', { karte: 'motion', stufe: 3 }, ['transition', 'ambient'], 'none'),
      B('ambient-dream', 'ambient', 'Dream', 'dream', { level: 10 }, ['transition', 'ambient'], 'none'),
      B('frame-golden', 'frame', 'Golden frame', 'golden', { karte: 'collector', stufe: 3 }, ['achievements', 'frame'], 'none'),
      B('frame-rainbow', 'frame', 'Rainbow frame', 'rainbow', { karte: 'collector', stufe: 4 }, ['achievements', 'frame'], 'none'),
      B('frame-neon', 'frame', 'Neon frame', 'neon', { level: 4 }, ['achievements', 'frame'], 'none'),
      B('shine-glitter', 'shine', 'Glitter shine', 'glitter', { karte: 'favorites', stufe: 3 }, ['achievements', 'shine'], 'none'),
      B('shine-aurora', 'shine', 'Aurora shine', 'aurora', { level: 12 }, ['achievements', 'shine'], 'none'),
      B('scheme-midnight', 'scheme', 'Midnight', 'midnight', { karte: 'longrun', stufe: 2 }, ['achievements', 'scheme'], 'default'),
      B('scheme-sakura', 'scheme', 'Sakura', 'sakura', { karte: 'fan-atmosphere-blossoms', stufe: 3 }, ['achievements', 'scheme'], 'default'),
      B('scheme-neon', 'scheme', 'Neon', 'neon', { level: 15 }, ['achievements', 'scheme'], 'default'),
      B('title', 'title', 'Titles', null, { titel: true }, ['achievements', 'title'], 'none'),
      B('ember-sparks', 'ember', 'Sparks', true, { karte: 'smoke', stufe: 2 }, ['ember', 'sparks'], false),
      B('ember-rings', 'ember', 'Smoke rings', 'rings', { karte: 'blower', stufe: 3, proBild: true }, ['ember', 'style'], 'drift'),
      B('ember-rainbow', 'ember', 'Rainbow smoke', 'rainbow', { level: 9 }, ['ember', 'color'], 'natural'),
      B('ember-galaxy', 'ember', 'Galaxy smoke', 'galaxy', { karte: 'smokeshow', stufe: 1 }, ['ember', 'color'], 'natural'),
      B('popup-holo', 'popup', 'Holo', 'holo', { level: 3 }, ['achievements', 'popupStyle'], 'default'),
      B('popup-neon', 'popup', 'Neon', 'neon', { level: 7 }, ['achievements', 'popupStyle'], 'default'),
      B('popup-retro', 'popup', 'Retro', 'retro', { karte: 'konami', stufe: 1 }, ['achievements', 'popupStyle'], 'default'),
      B('popup-minimal', 'popup', 'Minimal', 'minimal', { frei: true }, ['achievements', 'popupStyle'], 'default')
    ];
    const GEBAUT = new Set(BELOHNUNGEN.filter(b => ['popup', 'scheme', 'frame', 'shine', 'title', 'atmosphere', 'transition', 'ambient', 'ember'].includes(b.art)).map(b => b.id));
    const FELDER = [...new Map(BELOHNUNGEN.filter(b => b.feld).map(b => [b.feld.join('.'), { gruppe: b.feld[0], schluessel: b.feld[1], standard: b.standard }])).values()];

    let stand = null, gelesen = null, startet = false, epoche = 0, bereit = false;
    let taktTimer = null, schreibTimer = null, schmutzig = false, kette = Promise.resolve();
    let letzterTakt = 0, letzterWechsel = -Infinity, fotoSeit = null;
    let managerOffen = false, konamiAc = null, konamiPos = 0;
    const letzte = {}, fenster = { verbergen: [], typ: [] };
    const hoerer = new Set();
    const lauscher = new Set();
    const geaendert = () => lauscher.forEach(fn => { try { fn(); } catch (err) { console.error(err); } });
    const rohStand = () => stand || gelesen;

    const nullen = () => Object.fromEntries(ZAEHLER.map(n => [n, 0]));
    const frisch = () => ({
      v: FORMAT, iid: [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join(''),
      z: nullen(),
      arten: { transition: [], ambient: [], atmosphere: [], hover: [] },
      tage: { n: 0, zuletzt: '', serie: 0, beste: 0, erster: '', sa: '', so: '', wTag: '', wN: 0, wMax: 0 },
      mon: [], kat: [], bildSek: 0, stufen: {}
    });
    function bereinige(r) {
      if (!r || typeof r !== 'object' || (r.v !== 1 && r.v !== FORMAT) || typeof r.iid !== 'string' || !/^[0-9a-f]{32}$/.test(r.iid)) return null;
      const zahl = x => Number.isFinite(x) && x >= 0 ? x : 0;
      const tag = x => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) ? x : '';
      const s = frisch();
      s.iid = r.iid;
      for (const k of Object.keys(s.z)) s.z[k] = zahl(r.z?.[k]);
      for (const g of Object.keys(FEST)) { const l = Array.isArray(r.arten?.[g]) ? r.arten[g] : []; s.arten[g] = FEST[g].filter(k => l.includes(k)); }
      const t = r.tage || {};
      s.tage = { n: zahl(t.n), zuletzt: tag(t.zuletzt), serie: zahl(t.serie), beste: zahl(t.beste), erster: tag(t.erster), sa: tag(t.sa), so: tag(t.so), wTag: tag(t.wTag), wN: zahl(t.wN), wMax: zahl(t.wMax) };
      s.mon = (Array.isArray(r.mon) ? r.mon : []).filter((m, i, a) => Number.isInteger(m) && m >= 1 && m <= 12 && a.indexOf(m) === i);
      s.kat = (Array.isArray(r.kat) ? r.kat : []).filter((c, i, a) => typeof c === 'string' && c.length <= 200 && a.indexOf(c) === i).slice(0, 300);
      s.bildSek = zahl(r.bildSek);
      for (const k of KATALOG) { const e = r.stufen?.[k.id]; if (e && Number.isInteger(e.s) && e.s > 0) s.stufen[k.id] = { s: Math.min(e.s, k.schwellen.length), t: zahl(e.t) }; }
      return s;
    }

    const stabil = v => JSON.stringify(v, (k, w) => w && typeof w === 'object' && !Array.isArray(w)
      ? Object.fromEntries(Object.entries(w).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)) : w);
    async function signiere(inhalt) {
      const kodiere = t => new TextEncoder().encode(t);
      const basis = await crypto.subtle.digest('SHA-256', kodiere(GEHEIMNIS + ':' + inhalt.iid));
      const schluessel = await crypto.subtle.importKey('raw', basis, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
      const mac = await crypto.subtle.sign('HMAC', schluessel, kodiere(stabil(inhalt)));
      return [...new Uint8Array(mac)].map(b => b.toString(16).padStart(2, '0')).join('');
    }

    function markiere() {
      schmutzig = true;
      if (!vollSchreibsperre && !schreibTimer) schreibTimer = setTimeout(() => { schreibTimer = null; schreibe(); }, SCHREIBEN_MS);
    }
    // Sofort ablichten, der Reihe nach schreiben, damit kein früherer Stand einen späteren überholt.
    function schreibe() {
      if (!stand) return kette;
      clearTimeout(schreibTimer); schreibTimer = null; schmutzig = false;
      const inhalt = JSON.parse(stabil(stand));
      kette = kette.then(async () => {
        const sum = await signiere(inhalt);
        if (vollSchreibsperre) { schmutzig = true; return; }
        Data.save(meta.slug, SCHLUESSEL, { ...inhalt, sum });
      })
        .catch(err => console.error('[DynamicBackgrounds] Achievements could not be saved:', err));
      return kette;
    }

    const zweistellig = n => String(n).padStart(2, '0');
    const tagVon = ms => { const d = new Date(ms); return d.getFullYear() + '-' + zweistellig(d.getMonth() + 1) + '-' + zweistellig(d.getDate()); };
    // Mittags gerechnet, damit eine Zeitumstellung den Tag nicht verschiebt.
    const tagPlus = (t, n) => { const [y, m, d] = t.split('-').map(Number); return tagVon(new Date(y, m - 1, d + n, 12).getTime()); };
    const setze = feld => { if (stand && !stand.z[feld]) { stand.z[feld] = 1; markiere(); } };
    function zaehleEreignis(name) {
      const jetzt = Date.now(), abstand = jetzt - (letzte[name] ?? -Infinity);
      if (abstand < 0) { letzte[name] = jetzt; return false; }
      if (abstand < EREIGNIS_MIN[name]) return false;
      letzte[name] = jetzt;
      stand.z[name]++;
      markiere();
      return true;
    }
    function haeuftSich(l, jetzt, anzahl) {
      if (l.length && jetzt < l[l.length - 1]) l.length = 0;
      l.push(jetzt);
      while (l.length && jetzt - l[0] > FENSTER_MS) l.shift();
      return l.length >= anzahl;
    }

    function zaehleTag(jetzt) {
      const t = tagVon(jetzt), g = stand.tage;
      if (!(t > g.zuletzt)) return;
      const d = new Date(jetzt), serie = g.zuletzt && tagPlus(g.zuletzt, 1) === t ? g.serie + 1 : 1;
      stand.tage = { ...g, n: g.n + 1, zuletzt: t, serie, beste: Math.max(g.beste, serie), erster: g.erster || t, sa: d.getDay() === 6 ? t : g.sa, so: d.getDay() === 0 ? t : g.so };
      if (!stand.mon.includes(d.getMonth() + 1)) stand.mon.push(d.getMonth() + 1);
      if (stand.tage.sa && stand.tage.so === tagPlus(stand.tage.sa, 1)) setze('wochenende');
      if (d.getMonth() === 11 && d.getDate() >= 24 && d.getDate() <= 26) setze('fest');
      if (d.getDay() === 5 && d.getDate() === 13) setze('freitag');
      if (d.getMonth() === 1 && d.getDate() === 29) setze('schalt');
      markiere();
    }

    const kurz = b => ({ id: b.id, art: b.art, name: b.name });
    function freigeschaltet(k, alt, neu) {
      const r = BELOHNUNGEN.filter(b => b.karte === k.id && b.stufe > alt && b.stufe <= neu).map(kurz);
      if (alt < goldStufe(k) && neu >= goldStufe(k)) r.push({ id: 'title-' + k.id, art: 'title', name: 'Title: ' + k.name });
      return r;
    }
    const beschreibe = (k, s, alt) => ({ id: k.id, name: k.name, bereich: k.bereich, stufe: s, stufeName: stufeName(k, s), belohnungen: freigeschaltet(k, alt, s) });
    function melde(l, sammel) {
      hoerer.forEach(fn => { try { fn(l, { sammel }); } catch (err) { console.error(err); } });
    }
    function pruefe({ sammel = false, still = false } = {}) {
      if (!stand) return [];
      const jetzt = Date.now(), vorher = {}, levelVor = levelVon(stand);
      for (let runde = 0, geaendert = true; geaendert && runde < 6; runde++) {
        geaendert = false;
        for (const k of KATALOG) {
          const w = k.wert(stand), s = k.schwellen.filter(x => w >= x).length, alt = stand.stufen[k.id]?.s || 0;
          if (s > alt) { vorher[k.id] ??= alt; stand.stufen[k.id] = { s, t: jetzt }; markiere(); geaendert = true; }
        }
      }
      const neu = KATALOG.filter(k => k.id in vorher).map(k => beschreibe(k, stand.stufen[k.id].s, vorher[k.id]));
      const levelNach = levelVon(stand);
      if (levelNach > levelVor) neu.push({ level: levelNach, id: 'level-up', name: 'Trophy level ' + levelNach, bereich: 'Meta', stufe: 0, stufeName: null, belohnungen: BELOHNUNGEN.filter(b => b.level > levelVor && b.level <= levelNach).map(kurz) });
      if (neu.length) geaendert();
      if (neu.length && !still) melde(neu, sammel);
      return neu;
    }

    const diashowLaeuft = () => slideshowClock.getTiming()?.running === true;
    const bildGezeigt = () => liste().some(e => e.selected);
    const sichtbar = () => document.visibilityState === 'visible';
    function laufendeAtmosphaere() {
      const s = runtime.settings || {}, a = s.transition?.atmosphere;
      if (!Object.hasOwn(atmosphereTypes, a) || a === 'none') return null;
      return atmospherePausiert({ sichtbar: sichtbar(), fokus: document.hasFocus(), pauseOhneFokus: s.atmospherePause === true }) ? null : a;
    }
    function zeitzaehler(sek) {
      const z = stand.z, s = runtime.settings || {}, t = s.transition || {};
      if (bildGezeigt()) stand.bildSek += sek;
      if (!sichtbar()) return;
      if (diashowLaeuft()) { z.laufSek += sek; if ((s.slideshow?.interval ?? 0) >= 600000) z.geduldSek += sek; }
      const a = laufendeAtmosphaere();
      if (a) { z.sternSek += sek; if (FEST.atmosphere.includes(a)) z['at_' + a] += sek; if (t.atmosphereStrength >= 100) z.sturmSek += sek; }
      if (FEST.ambient.includes(t.ambient)) z['am_' + t.ambient] += sek;
      if (s.adjustment?.parallax > 0) z.parallaxSek += sek;
      if (s.adjustment?.grayscale >= 100) z.noirSek += sek;
      if (glut.stand().laeuft) z.dunstSek += sek;
    }
    function bedingungen(jetzt) {
      const s = runtime.settings || {}, t = s.transition || {}, a = laufendeAtmosphaere(), d = new Date(jetzt);
      if (a === 'smoke' && d.getMonth() === 9 && d.getDate() === 31) setze('gruselig');
      if (a === 'snow' && d.getMonth() === 11) setze('gemuetlich');
      if (a && Object.hasOwn(ambientTypes, t.ambient) && t.ambient !== 'none' && s.adjustment?.parallax > 0) setze('schichten');
      if (a === 'smoke' && t.type === 'smoke' && glut.stand().laeuft) setze('rauchshow');
    }
    function belichtung(jetzt) {
      if (fotoSeit == null) return;
      if (!fotoModus.art()) fotoSeit = null;
      else if (jetzt < fotoSeit) fotoSeit = jetzt;
      else if (jetzt - fotoSeit >= 300000) { setze('belichtet'); fotoSeit = null; }
    }
    function takt() {
      if (!stand) return;
      const jetzt = Date.now(), vergangen = jetzt - letzterTakt;
      letzterTakt = jetzt;
      if (vergangen > 0) { zeitzaehler(Math.min(vergangen, TAKT_MAX_MS) / 1000); markiere(); }
      zaehleTag(jetzt);
      belichtung(jetzt);
      bedingungen(jetzt);
      pruefe();
    }

    const sicher = (name, fn) => (...args) => {
      if (vollSchreibsperre) return;
      try { return fn(...args); } catch (err) { console.error('[DynamicBackgrounds] Achievements (' + name + ') failed:', err); }
    };
    const wechsel = sicher('change', () => {
      if (!stand) return;
      stand.bildSek = 0;
      const jetzt = Date.now(), abstand = jetzt - letzterWechsel;
      if (abstand < 0) letzterWechsel = jetzt;
      else if (abstand >= WECHSEL_MIN_MS) {
        letzterWechsel = jetzt;
        const z = stand.z, s = runtime.settings || {}, t = s.transition || {}, d = new Date(jetzt), tg = tagVon(jetzt);
        z.wechsel++;
        if (d.getHours() === 3) z.nacht++;
        if (d.getHours() === 5 || d.getHours() === 6) setze('frueh');
        if (d.getMonth() === 0 && d.getDate() === 1 && d.getHours() === 0 && d.getMinutes() === 0) setze('neujahr');
        if (t.enabled !== false && t.type === 'heart' && d.getMonth() === 1 && d.getDate() === 14) setze('herz');
        if (t.enabled !== false && FEST.transition.includes(t.type)) z['ta_' + t.type]++;
        if (s.slideshow?.enabled && s.slideshow.shuffle) z.zufall++;
        if (s.slideshow?.enabled && s.slideshow.favoritesOnly) z.favwechsel++;
        const w = stand.tage;
        stand.tage = { ...w, wTag: tg, wN: w.wTag === tg ? w.wN + 1 : 1, wMax: Math.max(w.wMax, w.wTag === tg ? w.wN + 1 : 1) };
        const gezeigt = liste().find(e => e.selected), kat = gezeigt ? gezeigt.category || FALLBACK_CATEGORY : null;
        if (kat && !stand.kat.includes(kat) && stand.kat.length < 300) stand.kat.push(kat);
      }
      markiere();
      pruefe();
    });
    const taktSicher = sicher('tick', takt);
    const foto = sicher('photo', modus => {
      if (!stand) return;
      stand.z.foto++;
      if (modus === 'halten') zaehleEreignis('halten');
      fotoSeit = Date.now();
      if (laufendeAtmosphaere()) setze('szenisch');
      markiere(); pruefe();
    });
    const sicherung = sicher('backup', art => {
      if (!stand) return;
      stand.z.sicher++;
      if (['export', 'restore', 'auto'].includes(art)) zaehleEreignis(art);
      markiere(); pruefe();
    });
    const art = sicher('type', (gruppe, schluessel, wert) => {
      const g = gruppe === 'transition' && Object.hasOwn(ART_ZU_GRUPPE, schluessel) ? ART_ZU_GRUPPE[schluessel] : gruppe == null && schluessel === 'hoverEffect' ? 'hover' : null;
      if (!stand || !g || !FEST[g].includes(wert) || stand.arten[g].includes(wert)) return;
      stand.arten[g].push(wert);
      markiere();
      pruefe();
    });
    const ereignis = sicher('event', name => {
      if (!stand || !Object.hasOwn(EREIGNIS_MIN, name)) return;
      zaehleEreignis(name);
      pruefe();
    });
    const hinzugefuegt = sicher('added', herkunft => {
      if (!stand) return;
      if (Object.hasOwn(EREIGNIS_MIN, herkunft)) zaehleEreignis(herkunft);
      pruefe();
    });
    const REGLER = ['dimming', 'blur', 'grayscale', 'saturate', 'contrast', 'parallax'];
    const einstellung = sicher('settings', (alt, neu) => {
      if (!stand || !alt || !neu) return;
      const jetzt = Date.now(), a = alt.adjustment || {}, n = neu.adjustment || {};
      if (REGLER.some(k => a[k] !== n[k])) zaehleEreignis('regler');
      if (a.xPosition !== n.xPosition || a.yPosition !== n.yPosition) zaehleEreignis('rahmen');
      if (n.saturate >= 300 && a.saturate !== n.saturate) setze('satt');
      if (n.blur >= 50 && a.blur !== n.blur) setze('traum');
      if (n.dimming >= 0.8 && a.dimming !== n.dimming) setze('dunkel');
      const si = alt.slideshow?.interval, ni = neu.slideshow?.interval;
      if (si !== ni) { if (ni === 1000) setze('sprint'); if (ni === 42000) setze('antwort'); }
      const sd = alt.transition?.duration, nd = neu.transition?.duration;
      if (sd !== nd) { if (nd === 10000) setze('traege'); if (nd === 0) setze('flink'); }
      const filter = x => (x.slideshow?.categoryFilters || []).length;
      if (filter(neu) > 0 && filter(neu) !== filter(alt)) setze('gefiltert');
      if ((neu.privateCategories?.length || 0) > (alt.privateCategories?.length || 0)) setze('privat');
      if (!!alt.privacyHidden !== !!neu.privacyHidden && zaehleEreignis('verbergen') && haeuftSich(fenster.verbergen, jetzt, 20)) setze('guckguck');
      if (alt.transition?.type !== neu.transition?.type && zaehleEreignis('typ') && haeuftSich(fenster.typ, jetzt, 10)) setze('unentschlossen');
      const eigeneTaste = k => !!neu[k] && neu[k] !== alt[k] && neu[k] !== TASTEN_STANDARD[k];
      if (eigeneTaste('photoKey') || eigeneTaste('privacyKey')) setze('tasten');
      bedingungen(jetzt);
      pruefe();
    });

    const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
    const beiTaste = sicher('key', e => {
      if (!stand || e.repeat) return;
      const t = String(e.key).length === 1 ? String(e.key).toLowerCase() : e.key;
      konamiPos = t === KONAMI[konamiPos] ? konamiPos + 1 : t === KONAMI[0] ? 1 : 0;
      if (konamiPos < KONAMI.length) return;
      konamiPos = 0;
      setze('konami');
      pruefe();
    });
    function pflegeKonami() {
      if (managerOffen && stand && !konamiAc) {
        konamiPos = 0;
        konamiAc = new AbortController();
        document.addEventListener('keydown', beiTaste, { capture: true, signal: konamiAc.signal });
      } else if (!(managerOffen && stand) && konamiAc) { konamiAc.abort(); konamiAc = null; }
    }
    const managerAuf = sicher('open', () => { managerOffen = true; pflegeKonami(); ereignis('besuch'); });
    const managerZu = sicher('close', () => { managerOffen = false; pflegeKonami(); });

    function vergiss() { for (const k of Object.keys(letzte)) delete letzte[k]; fenster.verbergen.length = fenster.typ.length = 0; fotoSeit = null; }
    async function starte(nurLaden = false) {
      if (stand || startet || vollSchreibsperre) return;
      startet = true;
      const nr = ++epoche;
      try {
        const roh = Data.load(meta.slug, SCHLUESSEL);
        let neu = null, alt = false;
        const erster = roh == null;
        if (!erster && typeof roh === 'object' && !Array.isArray(roh) && typeof roh.sum === 'string') {
          const { sum, ...inhalt } = roh;
          if (sum === await signiere(inhalt)) { neu = bereinige(inhalt); alt = !!neu && inhalt.v !== FORMAT; }
        }
        if (nr !== epoche || vollSchreibsperre) return;
        const extras = () => {
          if (nurLaden) runtime.settings = bereinigeGeladene(runtime.settings);
          else nachZuruecksetzen();
        };
        if (!runtime.settings?.achievements?.enabled) { gelesen = neu; bereit = true; extras(); geaendert(); return; }
        const verworfen = !erster && !neu;
        gelesen = null;
        stand = neu || frisch();
        letzterTakt = Date.now(); letzterWechsel = -Infinity; vergiss();
        if (verworfen) UI.showToast('Achievement progress was changed outside the plugin and has been reset.', { type: 'warning' });
        if (!nurLaden) {
          zaehleTag(letzterTakt);
          pruefe({ sammel: erster || alt, still: verworfen });
          if (erster || verworfen || alt) schreibe();
        }
        taktTimer = setInterval(taktSicher, TAKT_MS);
        pflegeKonami();
        bereit = true; extras(); geaendert();
      } finally {
        startet = false;
      }
    }
    function beende() {
      epoche++;
      clearInterval(taktTimer); taktTimer = null;
      clearTimeout(schreibTimer); schreibTimer = null;
      if (stand && schmutzig && !vollSchreibsperre) schreibe();
      if (stand) gelesen = stand;
      stand = null;
      pflegeKonami();
      geaendert();
    }
    function stoppe() { beende(); gelesen = null; schmutzig = false; bereit = false; managerOffen = false; hoerer.clear(); lauscher.clear(); }

    const pruefung = sicher('check', () => { pruefe(); });

    const frei = (b, s) => {
      if (b.frei || ERFOLGE_ALLES_FREI) return true;
      if (!s) return false;
      if (b.titel) return KATALOG.some(k => (s.stufen[k.id]?.s || 0) >= goldStufe(k));
      if (b.karte) return (s.stufen[b.karte]?.s || 0) >= b.stufe;
      return levelVon(s) >= b.level;
    };
    function bedingungText(b) {
      if (b.frei) return 'Available from the start';
      if (b.titel) return 'Reach Gold in any achievement';
      if (b.level) return 'Reach trophy level ' + b.level;
      const k = KARTE[b.karte];
      return k.schwellen.length === 1 ? 'Complete "' + k.name + '"' : STUFE_TEXT[STUFEN[b.stufe - 1]] + ' in "' + k.name + '"';
    }
    const titelListe = s => ERFOLGE_ALLES_FREI ? KATALOG.map(k => ({ id: k.id, name: k.name })) : s ? KATALOG.filter(k => (s.stufen[k.id]?.s || 0) >= goldStufe(k)).map(k => ({ id: k.id, name: k.name })) : [];
    const statusVon = (b, r) => !frei(b, r) ? 'locked' : GEBAUT.has(b.id) ? 'free' : 'soon';
    // nachsichtig: Vor dem Laden bleibt ein Extra stehen, damit die Wahl den Start überlebt.
    function pruefeWert(gruppe, schluessel, wert, nachsichtig) {
      const bs = BELOHNUNGEN.filter(b => b.feld && b.feld[0] === gruppe && b.feld[1] === schluessel);
      if (!bs.length || wert === bs[0].standard) return true;
      const offen = nachsichtig && !bereit, r = rohStand();
      if (gruppe === 'achievements' && schluessel === 'title') return typeof wert === 'string' && GEBAUT.has('title') && (offen || titelListe(r).some(t => t.id === wert));
      const b = bs.find(x => x.wert === wert);
      if (!b) return gruppe !== 'achievements';
      return GEBAUT.has(b.id) && (offen || statusVon(b, r) === 'free');
    }
    const erlaubt = (gruppe, schluessel, wert) => { try { return pruefeWert(gruppe, schluessel, wert, false); } catch (err) { console.error(err); return false; } };
    function bereinigeGeladene(s, nachsichtig = true) {
      const r = { ...s };
      for (const f of FELDER) {
        const g = r[f.gruppe];
        if (!g || typeof g !== 'object' || pruefeWert(f.gruppe, f.schluessel, g[f.schluessel], nachsichtig)) continue;
        r[f.gruppe] = { ...g, [f.schluessel]: f.standard };
      }
      return r;
    }
    function gesperrteWahl() {
      const s = runtime.settings || {}, aus = [];
      for (const f of FELDER) {
        const wert = s[f.gruppe]?.[f.schluessel];
        if (wert !== undefined && !pruefeWert(f.gruppe, f.schluessel, wert, false)) aus.push({ gruppe: f.gruppe, schluessel: f.schluessel, standard: f.standard, wert });
      }
      return aus;
    }
    const nachZuruecksetzen = sicher('afterReset', () => { for (const w of gesperrteWahl()) setzeEinstellung(w.gruppe, w.schluessel, w.standard); });

    return {
      starte, beende, stoppe, pruefe, pruefung, takt: taktSicher, wechsel, foto, sicherung, art, ereignis, hinzugefuegt, einstellung, managerAuf, managerZu, nachZuruecksetzen,
      warteAufSchreiben() {
        clearTimeout(schreibTimer); schreibTimer = null;
        return kette;
      },
      async fuerVollsicherung() {
        const aktuell = rohStand();
        if (!aktuell) return Data.load(meta.slug, SCHLUESSEL);
        const inhalt = JSON.parse(stabil(aktuell));
        return { ...inhalt, sum: await signiere(inhalt) };
      },
      weiterNachVollsicherung() {
        letzterTakt = Date.now();
        if (stand && schmutzig) markiere();
        else if (!bereit) return starte();
      },
      laeuft: () => !!stand,
      schalte(an) {
        if (vollSchreibsperre) return;
        settingsStore.setze(prev => ({ ...prev, achievements: { ...prev.achievements, enabled: !!an } }));
        if (an) return starte();
        beende();
        return Promise.resolve();
      },
      abonniere(fn) { hoerer.add(fn); return () => hoerer.delete(fn); },
      karten() {
        if (!stand) return [];
        return KATALOG.map(k => {
          const e = stand.stufen[k.id], s = e?.s || 0, verdeckt = !!k.geheim && s === 0;
          const w = verdeckt ? 0 : k.wert(stand), ziel = verdeckt ? null : k.schwellen[s] ?? null;
          const lohn = BELOHNUNGEN.filter(b => b.karte === k.id);
          return {
            id: k.id, bereich: k.bereich, einheit: k.einheit, geheim: !!k.geheim, verdeckt, einmalig: k.schwellen.length === 1,
            name: verdeckt ? 'Secret' : k.name, text: verdeckt ? k.hinweis : k.text,
            stufe: s, stufenZahl: k.schwellen.length, stufeName: s ? stufeName(k, s) : null, erreichtAm: e?.t ?? null,
            wert: w, ziel, anteil: verdeckt ? 0 : ziel == null ? 1 : Math.min(1, w / ziel),
            hatBelohnung: lohn.length > 0, liefertTitel: goldStufe(k) <= k.schwellen.length, belohnungen: verdeckt ? [] : lohn.map(b => ({ ...kurz(b), stufe: b.stufe }))
          };
        });
      },
      belohnungen() {
        const r = rohStand();
        return BELOHNUNGEN.map(b => {
          const f = frei(b, r), geheim = !!KARTE[b.karte]?.geheim;
          return { id: b.id, art: b.art, name: b.name, wert: b.wert, frei: f, startfrei: !!b.frei, geheim, status: statusVon(b, r), feld: b.feld, standard: b.standard, proBild: !!b.proBild, bedingung: geheim && !f ? 'Secret achievement' : bedingungText(b) };
        });
      },
      istFrei: id => { const b = BELOHNUNGEN.find(x => x.id === id); return !!b && frei(b, rohStand()); },
      erlaubt,
      bereinigeGeladene,
      gebaut: GEBAUT,
      beiAenderung(fn) { lauscher.add(fn); return () => lauscher.delete(fn); },
      level() {
        const r = rohStand(), p = r ? punkteVon(r) : 0, n = r ? levelVon(r) : 0;
        return { level: n, punkte: p, bisNaechstes: schwelle(n + 1) - p, von: schwelle(n), bis: schwelle(n + 1) };
      },
      titel: () => titelListe(rohStand()),
      gesperrteWahl,
      zuruecksetzen() {
        if (!stand || vollSchreibsperre) return;
        stand = frisch();
        letzterTakt = Date.now(); letzterWechsel = -Infinity; vergiss();
        zaehleTag(letzterTakt);
        pruefe({ still: true });
        schreibe();
        geaendert();
        nachZuruecksetzen();
      }
    };
  }();

  const PROFIL_MAX = 20;
  const PROFIL_NAME_MAX = 60;
  const STANDARD_PROFIL = '00000000000000000000000000000000';
  const profilName = wert => typeof wert === 'string'
    ? wert.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, PROFIL_NAME_MAX).trimEnd() : '';

  function profilWerte(roh, standardOffen = false) {
    const { transition, adjustment, slideshow, ember, atmospherePause } = mergeSettings(roh);
    const tr = migrateTransition(transition);
    const zahl = (wert, min, max, standard) => Number.isFinite(wert) ? Math.min(max, Math.max(min, wert)) : standard;
    const bool = (wert, standard) => typeof wert === 'boolean' ? wert : standard;
    const kategorien = diashowKategorien(slideshow)
      .filter(name => typeof name === 'string' && name.trim())
      .map(name => standardOffen && name === LEGACY_FALLBACK_CATEGORY ? FALLBACK_CATEGORY : name);
    return bereinigeEffekte({
      slideshow: mitKategorienFilter({
        enabled: bool(slideshow.enabled, false),
        interval: zahl(slideshow.interval, 1000, Number.MAX_SAFE_INTEGER, defaultSettings.slideshow.interval),
        shuffle: bool(slideshow.shuffle, true),
        favoritesOnly: bool(slideshow.favoritesOnly, false)
      }, [...new Set(kategorien)]),
      transition: {
        enabled: bool(tr.enabled, true),
        duration: zahl(tr.duration, 0, 10000, defaultSettings.transition.duration),
        type: tr.type,
        ambient: tr.ambient,
        ambientSpeed: tr.ambientSpeed,
        atmosphere: tr.atmosphere,
        atmosphereStrength: tr.atmosphereStrength,
        atmosphereSpeed: tr.atmosphereSpeed
      },
      adjustment: {
        ...Object.fromEntries(Object.keys(ANPASSUNGEN).map(key => [key, Number.isFinite(adjustment[key])
          ? begrenzeAnpassung(key, adjustment[key]) : defaultSettings.adjustment[key]])),
        autoDimming: adjustment.autoDimming
      },
      atmospherePause,
      ember
    });
  }

  function bereinigeProfilstand(roh, settings, standardOffen = false) {
    const liste = [], uids = new Set(), namen = new Set();
    if (roh?.v === 1 && Array.isArray(roh.liste)) for (const eintrag of roh.liste) {
      if (!istBildUid(eintrag?.uid) || uids.has(eintrag.uid) || !vollObjekt(eintrag.werte)) continue;
      const name = profilName(eintrag.name);
      const key = name.toLowerCase();
      if (!name || namen.has(key)) continue;
      liste.push({ uid: eintrag.uid, name, werte: profilWerte(eintrag.werte, standardOffen) });
      uids.add(eintrag.uid);
      namen.add(key);
      if (liste.length === PROFIL_MAX) break;
    }
    if (!liste.length) {
      const werte = profilWerte(settings, standardOffen);
      liste.push({ uid: STANDARD_PROFIL, name: 'Default', werte });
      return {
        profile: { v: 1, gewaehlt: STANDARD_PROFIL, liste },
        settings: { ...settings, ...(roh == null ? {} : werte), profil: STANDARD_PROFIL }
      };
    }
    const basis = liste.find(p => p.uid === roh.gewaehlt) || liste[0];
    const aktiv = liste.find(p => p.uid === settings.profil);
    if (aktiv) aktiv.werte = profilWerte(settings, standardOffen);
    const aktuell = aktiv || basis;
    return {
      profile: { v: 1, gewaehlt: basis.uid, liste },
      settings: { ...settings, ...aktuell.werte, profil: aktuell.uid }
    };
  }

  const aktivesProfil = () => runtime.profile.liste.find(p => p.uid === runtime.settings.profil);
  let profilSpeichert = false;

  async function ladeProfile(standardOffen) {
    const roh = Data.load(meta.slug, 'profile');
    const stand = bereinigeProfilstand(roh, runtime.settings, standardOffen);
    runtime.profile = stand.profile;
    runtime.settings = bereinigeExtras(stand.settings, false);
    if (runtime.settings.profil !== stand.profile.gewaehlt || (roh?.v === 1 && standardOffen)) {
      try {
        await wendeProfilAn(stand.profile.gewaehlt, { start: true });
      } catch (error) {
        console.error('[DynamicBackgrounds] Could not restore the base profile:', error);
        UI.showToast(error.code === 'PROFIL_RELOAD' ? error.message : 'Could not save the base profile.', { type: 'error' });
      }
    }
  }

  function profilMitAktuellenWerten() {
    const { profile, settings } = runtime;
    return { ...profile, liste: profile.liste.map(p => p.uid === settings.profil ? { ...p, werte: profilWerte(settings) } : p) };
  }

  function filtereProfilKategorien(behalten) {
    if (vollSchreibsperre) return;
    const liste = runtime.profile.liste.map(p => {
      const { slideshow } = p.werte;
      const filter = diashowKategorien(slideshow).filter(behalten);
      return { ...p, werte: { ...p.werte, slideshow: mitKategorienFilter(slideshow, filter) } };
    });
    const profile = { ...runtime.profile, liste };
    Data.save(meta.slug, 'profile', profile);
    runtime.profile = profile;
  }

  function pruefeProfilName(wert, uid) {
    const name = profilName(wert);
    if (!name) return 'Enter a profile name.';
    const doppelt = runtime.profile.liste.find(p => p.uid !== uid && p.name.toLowerCase() === name.toLowerCase());
    return doppelt ? `You already have a profile called ${doppelt.name}.` : '';
  }

  async function speichereProfilstand(profile, settings) {
    if (vollSchreibsperre || profilSpeichert) throw new Error('Profile storage is busy.');
    if (typeof Data.recache !== 'function') throw new Error('This BetterDiscord version cannot reload the profile configuration.');
    profilSpeichert = true;
    try {
      const config = liesVollKonfig() || {};
      if (Object.hasOwn(config, 'einspielen')) throw new Error('A full backup restore still needs recovery.');
      // BetterDiscord saves both keys in one file. Commit the snapshot and its live owner together.
      schreibeVollKonfig({ ...config, profile, settings });
      try {
        await recacheVollKonfig();
      } catch (error) {
        vollSchreibsperre = true;
        throw Object.assign(new Error('The profile was saved. Restart Discord to reload it.', { cause: error }), { code: 'PROFIL_RELOAD' });
      }
      runtime.profile = profile;
      settingsStore.uebernehme(settings, false);
    } finally {
      profilSpeichert = false;
    }
  }

  async function wendeProfilAn(uid, { basis = false, profile = profilMitAktuellenWerten(), start = false } = {}) {
    const ziel = profile.liste.find(p => p.uid === uid);
    if (!ziel) return false;
    const wechseln = runtime.settings.profil !== uid;
    const settings = wechseln
      ? erfolge.bereinigeGeladene({ ...runtime.settings, ...ziel.werte, profil: uid }, start)
      : runtime.settings;
    await speichereProfilstand(basis ? { ...profile, gewaehlt: uid } : profile, settings);
    if (wechseln && !start && pluginLaeuft) {
      try {
        backgroundStage.profilAnwenden();
        glut.erneuere(false);
        settings.slideshow.enabled ? slideshowClock.start() : slideshowClock.stop();
      } catch (error) {
        console.error('[DynamicBackgrounds] The saved profile could not be applied:', error);
        UI.showToast('The profile was saved. Restart Discord to apply it.', { type: 'error' });
      }
    }
    return true;
  }

  async function neuesProfil(wert) {
    const profile = profilMitAktuellenWerten();
    if (profile.liste.length >= PROFIL_MAX || pruefeProfilName(wert)) throw new Error('Cannot create the profile.');
    const uid = neueBildUid();
    const kopie = profile.liste.find(p => p.uid === runtime.settings.profil);
    profile.liste.push({ uid, name: profilName(wert), werte: kopie.werte });
    await wendeProfilAn(uid, { basis: true, profile });
  }

  async function benenneProfilUm(uid, wert) {
    if (pruefeProfilName(wert, uid)) throw new Error('Cannot rename the profile.');
    const profile = profilMitAktuellenWerten();
    profile.liste = profile.liste.map(p => p.uid === uid ? { ...p, name: profilName(wert) } : p);
    await speichereProfilstand(profile, runtime.settings);
  }

  async function loescheProfil(uid) {
    const profile = profilMitAktuellenWerten();
    if (profile.liste.length <= 1) return false;
    profile.liste = profile.liste.filter(p => p.uid !== uid);
    if (profile.gewaehlt === uid) profile.gewaehlt = profile.liste[0].uid;
    return wendeProfilAn(runtime.settings.profil === uid ? profile.gewaehlt : runtime.settings.profil, { profile });
  }

  function profilHatRegel(uid) {
    const regeln = Data.load(meta.slug, 'regeln');
    const passt = ziel => ziel?.art === 'profil' && ziel.ref === uid;
    return (Array.isArray(regeln?.zeit?.liste) && regeln.zeit.liste.some(regel => passt(regel?.ziel)))
      || (vollObjekt(regeln?.server?.liste) && Object.values(regeln.server.liste).some(passt));
  }
  // The only way the image changes by itself.
  const steuerung = (() => {
    let aktiv = false, lauf = 0, kette = Promise.resolve();
    let regeln = null, angewandt = null, grenze = null, geklickt = false;
    let takter = null, wecker = null;
    let store = null, serverId = null, entschieden = null, serverWarten = null;
    const hoerer = new Set();

    const benachrichtige = () => hoerer.forEach(fn => { try { fn(); } catch (error) { console.error(error); } });
    const abonniere = fn => { hoerer.add(fn); return () => hoerer.delete(fn); };
    const lies = (standardOffen) => bereinigeRegeln(Data.load(meta.slug, 'regeln'), standardOffen);
    const aktuelleRegeln = () => regeln ||= lies(false);
    const bilderJetzt = () => runtime._cachedImages || [];
    const kontext = (bilder = bilderJetzt()) => ({
      jetzt: new Date(), serverId, regeln: aktuelleRegeln(), bilder, profile: runtime.profile, gesperrt: privacy.sperre
    });
    const schluesselAngewandt = () => angewandt?.schluessel ?? 'normal';

    const offenerServer = () => {
      try {
        const id = store?.getGuildId();
        return istServerId(id) ? id : null;
      } catch (error) {
        console.error('[DynamicBackgrounds] Reading the open server failed:', error);
        return null;
      }
    };

    function beiServer() {
      clearTimeout(serverWarten);
      serverWarten = null;
      if (offenerServer() === serverId) return;
      serverWarten = setTimeout(() => {
        serverId = offenerServer();
        melde('server');
      }, SERVER_WARTE_MS);
    }

    function verbindeServer() {
      if (store || !aktiv) return store;
      try {
        const gefunden = Webpack.getStore?.('SelectedGuildStore');
        if (typeof gefunden?.getGuildId !== 'function' || typeof gefunden.addChangeListener !== 'function') return null;
        gefunden.addChangeListener(beiServer);
        store = gefunden;
        beiServer();
      } catch (error) {
        console.error('[DynamicBackgrounds] Watching the open server failed:', error);
      }
      return store;
    }

    // The category is cut out first: favorites elsewhere must not empty it.
    const kategoriePool = (liste, name) => [liste.filter(b => bildKategorie(b) === name), {
      favoritesOnly: !!runtime.settings.slideshow.favoritesOnly, categoryFilters: [name], shuffle: !!runtime.settings.slideshow.shuffle
    }];

    function zeige(uid) {
      const bild = bilderJetzt().find(b => b.uid === uid);
      if (!bild || (bild.selected && backgroundLayer.zeigtBild())) return false;
      return wechsleBild(bild.id, { ohneZaehlen: true });
    }

    function zeigeKategorie(name) {
      const gewaehlt = bilderJetzt().find(b => b.selected);
      if (gewaehlt && bildKategorie(gewaehlt) === name) return;
      const [liste, filter] = kategoriePool(bilderJetzt(), name);
      const bild = waehleNaechstes(diashowBilder(liste, filter, privacy.sperre), filter.shuffle);
      if (bild) wechsleBild(bild.id, { ohneZaehlen: true });
    }

    const basisUid = () => { if (!ablauf) ladeAblauf(); return ablauf.basis || null; };

    function setzeBasis(uid) {
      if (basisUid() === uid) return;
      const { basis, ...rest } = ablauf;
      ablauf = uid ? { ...rest, basis: uid } : rest;
      Data.save(meta.slug, 'ablauf', ablauf);
    }

    // Saved before the first change, so a crash during the rule still finds the way back.
    async function sichereBasis() {
      if (basisUid()) return;
      const bild = bilderJetzt().find(b => b.selected);
      if (!bild) return;
      const uid = speicher.gespeicherteUid(bild) || await speicher.sichereUid(bild);
      if (uid) setzeBasis(uid);
    }

    async function wende(neu, mein) {
      const profil = async uid => {
        if (mein === lauf && runtime.settings.profil !== uid) await wendeProfilAn(uid);
      };
      if (neu.art === 'normal') {
        await profil(runtime.profile.gewaehlt);
        const basis = basisUid();
        if (mein !== lauf || !basis) return;
        zeige(basis);
        setzeBasis(null);
        return;
      }
      await sichereBasis();
      const { art, ref } = neu.ziel;
      await profil(art === 'profil' ? ref : runtime.profile.gewaehlt);
      if (mein !== lauf) return;
      if (art === 'bild') zeige(ref);
      else if (art === 'kategorie') zeigeKategorie(ref);
      else if (angewandt && angewandt.ziel.art !== 'profil' && basisUid()) zeige(basisUid());
    }

    async function entscheideNeu(art, mein) {
      if (offenerManager && art !== 'privat') return;
      const stand = letzteGrenze(new Date(), aktuelleRegeln());
      const server = serverId;
      const erreicht = (grenze !== null && stand > grenze)
        || (aktuelleRegeln().server.an && server !== entschieden);
      const neu = entscheide(kontext());
      if (neu.schluessel === schluesselAngewandt() && !erreicht && art !== 'start') {
        grenze = stand;
        entschieden = server;
        benachrichtige();
        return;
      }
      await wende(neu, mein);
      if (mein !== lauf) return;
      angewandt = neu.art === 'normal' ? null : neu;
      grenze = stand;
      entschieden = server;
      geklickt = false;
      benachrichtige();
    }

    function einreihen(art) {
      const mein = lauf;
      kette = kette.then(() => mein === lauf ? entscheideNeu(art, mein) : null)
        .catch(error => console.error('[DynamicBackgrounds] A rule could not be applied:', error));
    }

    const weiter = liste => angewandt?.ziel.art === 'kategorie'
      ? wechsleDiashowBild(...kategoriePool(liste, angewandt.ziel.ref))
      : wechsleDiashowBild(liste);

    function takt() {
      const offen = offenerManager !== null;
      if (aktiv && !offen) {
        const faellig = entscheide(kontext()).schluessel !== schluesselAngewandt()
          || (grenze !== null && letzteGrenze(new Date(), aktuelleRegeln()) > grenze);
        const fremdesProfil = angewandt?.ziel.art === 'profil' && runtime.settings.profil !== angewandt.ziel.ref;
        if (faellig || fremdesProfil) {
          if (fremdesProfil) angewandt = null;
          einreihen('uhr');
          return false;
        }
      }
      if (offen && geklickt && angewandt) return false;
      geklickt = false;
      const ziel = angewandt?.ziel;
      const gewechselt = ziel?.art === 'bild' ? zeige(ziel.ref)
        : weiter(bilderJetzt());
      benachrichtige();
      return gewechselt;
    }

    // Events: takt, klick, uhr, zu, sichtbar, regeln, server, privat.
    function melde(art) {
      if (art === 'takt') return takt();
      if (art === 'klick') { geklickt = true; benachrichtige(); return true; }
      // Privacy does not wait for a pending server switch.
      if (art === 'privat') {
        clearTimeout(serverWarten);
        serverWarten = null;
        serverId = offenerServer();
      }
      if (aktiv) einreihen(art);
      benachrichtige();
      return aktiv;
    }

    function planeWecker() {
      wecker?.abbrechen();
      wecker = null;
      const naechste = naechsteGrenze(new Date(), aktuelleRegeln());
      if (!aktiv || naechste === Infinity) return;
      wecker = planeLang(() => { melde('uhr'); planeWecker(); }, naechste - Date.now() + 200);
    }

    function speichere(neu) {
      if (vollSchreibsperre) return false;
      const sauber = bereinigeRegeln(neu);
      try {
        Data.save(meta.slug, 'regeln', sauber);
      } catch (error) {
        console.error('[DynamicBackgrounds] Saving the rules failed:', error);
        return false;
      }
      regeln = sauber;
      planeWecker();
      benachrichtige();
      melde('regeln');
      return true;
    }

    const beiSichtbar = () => { if (!document.hidden) melde('sichtbar'); };

    function stoppe() {
      aktiv = false;
      lauf++;
      clearInterval(takter);
      wecker?.abbrechen();
      clearTimeout(serverWarten);
      try {
        store?.removeChangeListener(beiServer);
      } catch (error) {
        console.error('[DynamicBackgrounds] Releasing the server listener failed:', error);
      }
      store = serverId = entschieden = serverWarten = null;
      takter = wecker = regeln = angewandt = grenze = null;
      geklickt = false;
      document.removeEventListener('visibilitychange', beiSichtbar);
    }

    function starte(standardOffen) {
      stoppe();
      aktiv = true;
      regeln = lies(standardOffen);
      if (standardOffen && Data.load(meta.slug, 'regeln')) Data.save(meta.slug, 'regeln', regeln);
      document.addEventListener('visibilitychange', beiSichtbar);
      verbindeServer();
      serverId = offenerServer();
      takter = setInterval(() => {
        verbindeServer();
        melde('uhr');
      }, 30000);
      planeWecker();
      einreihen('start');
    }

    return {
      starte, stoppe, melde, speichere, abonniere, weiter,
      serverLesbar: () => !aktiv || !!verbindeServer(),
      regeln: aktuelleRegeln,
      stand: bilder => ({
        angewandt, geklickt,
        jetzt: entscheide(kontext(bilder)),
        wartet: aktiv && offenerManager !== null && entscheide(kontext(bilder)).schluessel !== schluesselAngewandt()
      }),
      warte: () => kette
    };
  })();

  const privacy = function () {
    let store = null, verbunden = null, letzterVersuch = 0, signatur = null, epoche = 0;
    let unsicherGemeldet = false, aufgehoben = null, poll = null, meldeTimer = null;
    const UNSICHER_MELDUNG_MS = 5000;
    const hoerer = new Set();
    const beiStreamer = () => pruefe();

    function streamerStore() {
      if (store) return store;
      if (Date.now() - letzterVersuch < 2000) return null;
      letzterVersuch = Date.now();
      try { store = Webpack.getStore?.('StreamerModeStore') || null; } catch (err) { store = null; }
      if (store && !verbunden) {
        try { store.addChangeListener(beiStreamer); verbunden = store; } catch (err) { }
      }
      return store;
    }
    function streamer() {
      const s = streamerStore();
      try {
        const roh = typeof s?.enabled === 'function' ? s.enabled() : s?.enabled;
        if (typeof roh === 'boolean') return { lesbar: true, an: roh };
      } catch (err) { }
      return { lesbar: false, an: false };
    }
    function zustand() {
      const s = runtime.settings || {};
      const st = streamer();
      return entscheideVerbergen({ schalter: s.privacyHidden, auto: s.privacyAuto, streamerAn: st.an, streamerLesbar: st.lesbar });
    }
    const verborgen = () => zustand().verborgen;
    const sperre = kategorie => verborgen() && istPrivateKategorie(runtime.settings, kategorie);

    function meldeUnsicher(z) {
      const liste = runtime.settings?.privateCategories;
      if (!z.unsicher || unsicherGemeldet || !Array.isArray(liste) || !liste.length) {
        if (!z.unsicher) { clearTimeout(meldeTimer); meldeTimer = null; }
        return;
      }
      if (meldeTimer) return;
      meldeTimer = setTimeout(() => {
        meldeTimer = null;
        if (!pluginLaeuft || unsicherGemeldet || !zustand().unsicher) return;
        unsicherGemeldet = true;
        console.warn('[DynamicBackgrounds] The state of Streamer Mode cannot be read; private categories are hidden to be safe.');
        UI.showToast('Streamer Mode could not be read, so private categories are hidden to be safe. You can turn off "Hide automatically in Streamer Mode" in the settings.', { type: 'warning', timeout: 15000 });
      }, UNSICHER_MELDUNG_MS);
    }
    function signaturJetzt() {
      const z = zustand();
      const liste = runtime.settings?.privateCategories;
      return { z, sig: (z.verborgen ? '1' : '0') + '|' + (streamer().an ? '1' : '0') + '|' + (Array.isArray(liste) ? liste.join('\n') : '') };
    }
    function pollAbgleichen() {
      const noetig = runtime.settings?.privacyAuto !== false;
      if (noetig && !poll) poll = setInterval(pruefe, 2000);
      else if (!noetig && poll) { clearInterval(poll); poll = null; }
    }
    function pruefe() {
      if (!pluginLaeuft) return;
      pollAbgleichen();
      const { z, sig } = signaturJetzt();
      meldeUnsicher(z);
      if (sig === signatur) return;
      const warVerborgen = signatur?.[0] === '1';
      signatur = sig;
      if (z.verborgen && !warVerborgen && !z.unsicher && !runtime.settings?.privacyHidden && runtime.settings?.privateCategories?.length) erfolge.ereignis('streamer');
      epoche++;
      try { anzeigeAbgleichen(); } catch (err) { console.error(err); }
      steuerung.melde('privat');
      hoerer.forEach(fn => { try { fn(); } catch (err) { console.error(err); } });
    }
    function start() {
      stop(true);
      unsicherGemeldet = false;
      streamerStore();
      aufgehoben = settingsStore.abonniere(() => pruefe());
      signatur = signaturJetzt().sig;
      meldeUnsicher(zustand());
      pollAbgleichen();
    }
    function stop(behalteHoerer = false) {
      aufgehoben?.(); aufgehoben = null;
      clearInterval(poll); poll = null;
      clearTimeout(meldeTimer); meldeTimer = null;
      try { verbunden?.removeChangeListener(beiStreamer); } catch (err) { }
      verbunden = null; store = null; letzterVersuch = 0; signatur = null;
      if (!behalteHoerer) hoerer.clear();
    }
    function abonniere(fn) { hoerer.add(fn); return () => hoerer.delete(fn); }
    return { start, stop, pruefe, verborgen, sperre, abonniere, epoche: () => epoche, zustand, streamerAn: () => streamer().an };
  }();

  function usePrivacy() {
    const [, setN] = useState(0);
    useEffect(() => privacy.abonniere(() => setN(n => n + 1)), []);
    return { verborgen: privacy.verborgen(), epoche: privacy.epoche() };
  }

  function anzeigeAbgleichen() {
    if (!pluginLaeuft) return;
    const gezeigt = backgroundLayer.gezeigteKategorie();
    if (gezeigt != null && privacy.sperre(gezeigt)) backgroundLayer.leere();
    backgroundLayer.saeubere();
    emberEditor.pruefe();
    if (privacy.verborgen()) { glut.saeubere(); accentVerwerfungen++; accentCache.clear(); quellenNetz.durchsuche(); }
    else quellenNetz.gibAlleFrei();
    const liste = Array.isArray(runtime._cachedImages) ? runtime._cachedImages : [];
    const gewaehlt = liste.find(e => e.selected);
    if (!gewaehlt) return;
    if (privacy.sperre(gewaehlt.category || FALLBACK_CATEGORY)) {
      const slideshow = runtime.settings.slideshow;
      let pool = diashowBilder(liste, slideshow, privacy.sperre);
      if (!pool.length) pool = diashowBilder(liste, {}, privacy.sperre);
      const ersatz = waehleNaechstes(pool, slideshow.shuffle);
      if (ersatz) wechsleBild(ersatz.id, { sofort: true });
      return;
    }
    if (!backgroundLayer.zeigtBild()) wechsleBild(gewaehlt.id);
  }

  const quellenNetz = function () {
    const gemerkt = new Map();
    const urlsAus = text => [...String(text || '').matchAll(/url\(\s*(["']?)(.*?)\1\s*\)/g)].map(m => m[2]);

    function privateAdressen() {
      const adressen = new Set();
      const listen = [runtime._cachedImages, offenerManager?.bilder?.()];
      for (const liste of listen) {
        if (!Array.isArray(liste)) continue;
        for (const e of liste) {
          if (!e || !istPrivateKategorie(runtime.settings, e.category)) continue;
          for (const k of ['src', '_bgObjectURL', '_slideURL', '_thumbObjectURL']) if (typeof e[k] === 'string' && e[k]) adressen.add(e[k]);
        }
      }
      return adressen;
    }
    function gibFrei(el, e) {
      if (!el.isConnected) return;
      for (const [name, wert] of Object.entries(e.attrs || {})) {
        try { if (!el.getAttribute(name)) el.setAttribute(name, wert); } catch (err) { }
      }
      if (e.attrs && el.matches?.('video, source')) { try { (el.matches('source') ? el.parentElement : el)?.load?.(); } catch (err) { } }
      if (e.bg != null && !el.style.backgroundImage) el.style.backgroundImage = e.bg;
      if (e.anzeige != null) el.style.display = e.anzeige;
    }
    function gibAlleFrei() {
      beendeNachsuche();
      for (const [el, e] of gemerkt) gibFrei(el, e);
      gemerkt.clear();
    }
    const VIEWER_SCHLUESSEL = 'Media Viewer Modal';
    function schliesseViewer(el) {
      try { Webpack.getModule(Filters.byStrings('onCloseCallback', '.find(', '.filter(', '.setState('), { searchExports: true })?.(VIEWER_SCHLUESSEL); } catch (err) { }
      // Verzögert: Eine sofort versteckte Ebene bliebe auch für spätere Dialoge versteckt.
      setTimeout(() => { if (privacy.verborgen() && el.isConnected) versteckeEbene(el); }, 900);
    }
    function versteckeEbene(el) {
      const klasse = runtime.layerContainerClass?.layerContainer;
      let ebene = el;
      while (ebene && !(klasse && ebene.parentElement?.classList?.contains(klasse))) ebene = ebene.parentElement;
      if (!ebene) return;
      const e = gemerkt.get(ebene) || { adressen: new Set() };
      if (e.anzeige == null) e.anzeige = ebene.style.display;
      e.adressen = new Set([...e.adressen, ...(gemerkt.get(el)?.adressen || [])]);
      ebene.style.display = 'none';
      gemerkt.set(ebene, e);
    }
    let nachsuche = null;
    function beendeNachsuche() {
      nachsuche?.forEach(clearTimeout);
      nachsuche = null;
    }
    function durchsuche() {
      nachsuche ??= [400, 1200, 3000, 6000].map(ms => setTimeout(durchsuche, ms));
      const privat = privateAdressen();
      for (const [el, e] of gemerkt) {
        if (!el.isConnected) { gemerkt.delete(el); continue; }
        if (![...e.adressen].some(a => privat.has(a))) { gibFrei(el, e); gemerkt.delete(el); }
      }
      if (!privat.size) return;
      const draussen = [];
      for (const el of document.querySelectorAll('img, video, source, [style*="url("]')) {
        if (el.closest?.('.DynamicBackgrounds-bgContainer')) continue;
        const e = gemerkt.get(el) || { adressen: new Set() };
        let treffer = false;
        if (el.matches?.('img, video, source')) {
          for (const name of ['src', 'poster']) {
            const wert = el.getAttribute(name);
            if (!wert || !privat.has(wert)) continue;
            (e.attrs ||= {})[name] ??= wert;
            e.adressen.add(wert);
            el.removeAttribute(name);
            treffer = true;
          }
          if (treffer && el.matches('video, source')) { try { (el.matches('source') ? el.parentElement : el)?.load?.(); } catch (err) { } }
        }
        const bg = el.style?.backgroundImage;
        if (bg) {
          const urls = urlsAus(bg).filter(u => privat.has(u));
          if (urls.length) {
            e.bg ??= bg;
            urls.forEach(u => e.adressen.add(u));
            el.style.backgroundImage = '';
            treffer = true;
          }
        }
        if (!treffer) continue;
        gemerkt.set(el, e);
        if (!el.closest?.('.DynamicBackgrounds-popoutInner')) draussen.push(el);
      }
      if (draussen.length) schliesseViewer(draussen[0]);
    }
    return { durchsuche, gibAlleFrei, anzahl: () => gemerkt.size };
  }();

  const fotoModus = function () {
    let art = null, markiert = [], rasten = null, nachlauf = null;
    const hoerer = new Set();
    const melde = () => hoerer.forEach(fn => { try { fn(art); } catch (err) { console.error(err); } });

    function verschluckeNachfolger(typen, endeTypen, loslassTypen = []) {
      nachlauf?.abort();
      const ac = new AbortController();
      nachlauf = ac;
      let timer = null;
      const zuEnde = ms => { clearTimeout(timer); timer = setTimeout(() => ac.abort(), ms); };
      const stopp = ev => {
        ev.preventDefault();
        ev.stopImmediatePropagation();
        if (endeTypen.includes(ev.type)) zuEnde(ev.type === 'keyup' ? 0 : 30);
        else if (loslassTypen.includes(ev.type) && !timer) zuEnde(800);
      };
      typen.forEach(t => window.addEventListener(t, stopp, { capture: true, signal: ac.signal }));
      window.addEventListener('blur', () => ac.abort(), { signal: ac.signal });
      ac.signal.addEventListener('abort', () => clearTimeout(timer));
    }
    function raste() {
      rasten?.abort();
      const ac = new AbortController();
      rasten = ac;
      const ende = ev => {
        ev.preventDefault();
        ev.stopImmediatePropagation();
        beende();
        verschluckeNachfolger(['mousedown', 'mouseup', 'pointerup', 'pointercancel', 'click', 'auxclick', 'contextmenu'], ['click', 'auxclick'], ['mouseup', 'pointerup', 'pointercancel']);
      };
      window.addEventListener('pointerdown', ende, { capture: true, signal: ac.signal });
      window.addEventListener('mousedown', ende, { capture: true, signal: ac.signal });
    }
    function beginne(neueArt) {
      if (art) {
        if (neueArt === 'rasten' && art === 'halten') { art = 'rasten'; raste(); melde(); }
        return true;
      }
      const ebene = backgroundLayer.bgContainer()?.parentElement;
      if (!ebene) return false;
      art = neueArt;
      erfolge.foto(neueArt);
      ebene.setAttribute('data-db-photo', 'bild');
      markiert.push(ebene);
      for (let el = ebene.parentElement; el && el !== document.documentElement; el = el.parentElement) {
        el.setAttribute('data-db-photo', 'kette');
        markiert.push(el);
      }
      if (art === 'rasten') raste();
      melde();
      return true;
    }
    function beende() {
      if (!art) return;
      art = null;
      rasten?.abort(); rasten = null;
      markiert.forEach(el => el.removeAttribute('data-db-photo'));
      markiert = [];
      melde();
    }
    function verarbeiteTaste(e) {
      if (art !== 'rasten') return false;
      const kombi = tastenKombi(e);
      if (!kombi || e.repeat) return true;
      // Die Taste zum Verbergen darf nie verschluckt werden.
      if (kombi === runtime.settings?.privacyKey) { beende(); return false; }
      e.preventDefault();
      e.stopImmediatePropagation();
      beende();
      verschluckeNachfolger(['keyup'], ['keyup']);
      return true;
    }
    function stoppe() {
      beende();
      nachlauf?.abort(); nachlauf = null;
      hoerer.clear();
    }
    function abonniere(fn) { hoerer.add(fn); return () => hoerer.delete(fn); }
    return { beginne, beende, verarbeiteTaste, stoppe, abonniere, art: () => art };
  }();

  const tasten = function () {
    let ac = null, zeile = null;
    const zeilenHoerer = new Set();
    function waehleZeile(z) {
      if (z === zeile) return;
      zeile = z;
      zeilenHoerer.forEach(fn => { try { fn(); } catch (err) { console.error(err); } });
    }
    function beiTaste(e) {
      if (zeile !== null || e.isComposing) return;
      if (fotoModus.verarbeiteTaste(e)) return;
      const kombi = tastenKombi(e);
      if (!kombi) return;
      const s = runtime.settings || {};
      const foto = !!s.photoKey && kombi === s.photoKey;
      const umschalten = !foto && !!s.privacyKey && kombi === s.privacyKey;
      if (!foto && !umschalten) return;
      if (!document.hasFocus()) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.repeat) return;
      if (foto) fotoModus.beginne('halten');
      else setzeEinstellung(null, 'privacyHidden', !runtime.settings.privacyHidden);
    }
    function beiLoslassen(e) {
      if (fotoModus.art() !== 'halten') return;
      const teile = String(runtime.settings?.photoKey || '').split('+');
      const code = teile.pop();
      const modifikator = { Control: 'Ctrl', Alt: 'Alt', Shift: 'Shift', Meta: 'Meta' }[e.key];
      if (!code || e.code === code || (modifikator && teile.includes(modifikator))) fotoModus.beende();
    }
    function start() {
      stop();
      ac = new AbortController();
      const opt = { capture: true, signal: ac.signal };
      window.addEventListener('keydown', beiTaste, opt);
      window.addEventListener('keyup', beiLoslassen, opt);
      window.addEventListener('blur', () => fotoModus.beende(), { signal: ac.signal });
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') fotoModus.beende(); }, { signal: ac.signal });
    }
    function stop() { ac?.abort(); ac = null; waehleZeile(null); }
    return { start, stop, beiTaste, waehleZeile, zeile: () => zeile, abonniereZeile: fn => { zeilenHoerer.add(fn); return () => zeilenHoerer.delete(fn); } };
  }();

  // Nie alles löschen, was in der Liste fehlt, das hat schon Bilder verloren.
  const speicher = (() => {
    const STORE = 'images';
    let kette = Promise.resolve();
    const basis = new Map();
    const geloescht = new Set();
    let geladen = false;
    let hatteBilderMerker;
    let verlustGemeldet = false;

    function einreihen(schritt) {
      if (vollSchreibsperre) return Promise.reject(new Error('Collection changes are paused for full backup recovery.'));
      const lauf = kette.then(schritt);
      kette = lauf.catch(() => {});
      return lauf;
    }

    function hatteBilder() {
      if (hatteBilderMerker === undefined) hatteBilderMerker = !!Data.load(meta.slug, 'hatteBilder');
      return hatteBilderMerker;
    }
    function merkeBilder() {
      if (hatteBilder()) return;
      hatteBilderMerker = true;
      Data.save(meta.slug, 'hatteBilder', true);
    }

    function melde(err) {
      console.error('[DynamicBackgrounds] Saving failed:', err);
      const { art, text } = beschreibeSpeicherfehler(err);
      meldeEinmal(art, text);
    }
    function meldeLadefehler(err) {
      console.error('[DynamicBackgrounds] Loading failed:', err);
      meldeEinmal('laden', 'Could not load the images: ' + (err?.message || err));
    }

    function lade({ standard = false, mitOffenem = false } = {}) {
      return einreihen(async () => {
        const zaehlerVorher = neuAngelegtZaehler;
        const db = await openDB(STORE);
        try {
          const records = await getAllItems(db, STORE);
          // Muss vor dem Neusetzen der Basis passieren.
          const dbAnzahl = records.length;
          const neuAngelegt = neuAngelegtZaehler !== zaehlerVorher;
          const hatZwischenspeicher = mitOffenem && geladen && Array.isArray(runtime._cachedImages);
          const rettung = hatZwischenspeicher && neuAngelegt && dbAnzahl === 0;
          const offen = !hatZwischenspeicher ? []
            : rettung ? runtime._cachedImages.filter(e => e && e.id != null && !geloescht.has(e.id)).map(fuerDatenbank)
              : planeSchreiben(runtime._cachedImages, basis, geloescht).puts.map(p => p.abbild);
          const offeneLoeschungen = mitOffenem ? new Set(geloescht) : new Set();
          records.forEach(r => { r.src = null; });
          const vorStand = records.map(fuerDatenbank);
          const { geaendert, verschoben } = migriereSammlung(records, { standard });
          let geschrieben = true;
          if (geaendert.length) {
            try {
              await schreibeInTransaktion(db, STORE, geaendert.map(fuerDatenbank), []);
            } catch (err) {
              // Als Basis gilt der alte Stand, damit das nächste Speichern die Umstellung nachholt.
              geschrieben = false;
              console.warn('[DynamicBackgrounds] Could not store the migrated records, will retry with the next save:', err);
            }
          }
          basis.clear();
          records.forEach((r, i) => basis.set(r.id, geschrieben ? fuerDatenbank(r) : vorStand[i]));
          for (let i = records.length - 1; i >= 0; i--) if (offeneLoeschungen.has(records[i].id)) records.splice(i, 1);
          for (const abbild of offen) {
            const rec = { ...abbild, src: null };
            const i = records.findIndex(r => r.id === rec.id);
            if (i >= 0) records[i] = rec; else records.push(rec);
          }
          records.sort((a, b) => reihenfolgeVon(a) - reihenfolgeVon(b) || (a.id ?? 0) - (b.id ?? 0));
          geladen = true;
          if (dbAnzahl) {
            merkeBilder();
          } else if (neuAngelegt && (hatteBilder() || (rettung && offen.length))) {
            sicherung.sperren();
            if (rettung && offen.length) {
              verlustGemeldet = true;
              UI.showToast('The image database was empty and had to be recreated (Discord may have cleared its storage). ' + offen.length + ' image(s) were rescued from memory and are written back now. Automatic backups stay paused until you restore a backup or restart Discord.', { type: 'warning', timeout: 15000 });
            } else if (!verlustGemeldet) {
              verlustGemeldet = true;
              UI.showToast('The image database was empty and had to be recreated (Discord may have cleared its storage). Automatic backups are paused until you restore a backup or restart Discord. Use "Restore backup" in the manager menu to get your images back.', { type: 'warning', timeout: 15000 });
            }
          }
          return { records, verschoben, migrationGeschrieben: geschrieben };
        } finally {
          db.close();
        }
      });
    }

    function schreiben(holeListe) {
      return einreihen(async () => {
        if (!geladen) return console.warn('[DynamicBackgrounds] Images were not loaded, saving skipped to protect the stored collection.');
        const liste = holeListe();
        if (!Array.isArray(liste)) return;
        const { puts, loeschIds } = planeSchreiben(liste, basis, geloescht);
        if (!puts.length && !loeschIds.length) return;
        const zaehlerVorher = neuAngelegtZaehler;
        const db = await openDB(STORE);
        try {
          if (neuAngelegtZaehler !== zaehlerVorher && basis.size) {
            // Nur die Änderungen zu schreiben würde den Verlust verdecken.
            basis.clear();
            sicherung.sperren();
            const verloren = new Error('The image database was recreated.');
            verloren.name = 'DatabaseRecreated';
            throw verloren;
          }
          await schreibeInTransaktion(db, STORE, puts.map(p => p.abbild), loeschIds);
        } finally {
          db.close();
        }
        puts.forEach(p => basis.set(p.abbild.id, p.abbild));
        loeschIds.forEach(id => { basis.delete(id); geloescht.delete(id); });
        if (puts.length) merkeBilder();
        if (betrifftSicherung(puts, loeschIds)) sicherung.planen();
      }).catch(melde);
    }

    function gespeicherteUid(bild) {
      const alt = basis.get(bild.id);
      if (!geladen || geloescht.has(bild.id) || !istBildUid(alt?.uid)) return null;
      return alt.image === bild.image || alt.uid === bild.uid ? alt.uid : null;
    }

    function bearbeiteBild(bild, aenderungen, verfuegbar, uebernehmen) {
      return einreihen(async () => {
        const { id } = bild;
        const alt = basis.get(id);
        const pruefe = () => {
          if (!geladen || !alt || geloescht.has(id) || !verfuegbar()) throw new Error('The image is no longer available.');
        };
        pruefe();
        const neu = bearbeiteBildfelder(alt, aenderungen);
        if (gleicheFelder(alt, neu)) return;
        const zaehlerVorher = neuAngelegtZaehler;
        const db = await openDB(STORE);
        try {
          if (neuAngelegtZaehler !== zaehlerVorher) {
            basis.clear();
            sicherung.sperren();
            const verloren = new Error('The image database was recreated.');
            verloren.name = 'DatabaseRecreated';
            throw verloren;
          }
          pruefe();
          await schreibeInTransaktion(db, STORE, [neu], []);
        } finally {
          db.close();
        }
        basis.set(id, neu);
        uebernehmen();
        sicherung.planen();
      });
    }

    function sichereUid(bild) {
      return einreihen(async () => {
        const { id } = bild;
        const alt = basis.get(id);
        if (!geladen || geloescht.has(id) || !alt) return null;
        let uid = gespeicherteUid(bild);
        if (!uid) {
          if (alt.image !== bild.image) return null;
          const zaehlerVorher = neuAngelegtZaehler;
          const db = await openDB(STORE);
          try {
            if (neuAngelegtZaehler !== zaehlerVorher) {
              basis.clear();
              sicherung.sperren();
              const verloren = new Error('The image database was recreated.');
              verloren.name = 'DatabaseRecreated';
              throw verloren;
            }
            uid = await new Promise((resolve, reject) => {
              const tx = db.transaction(STORE, 'readwrite');
              const store = tx.objectStore(STORE);
              const request = store.get(id);
              let neu = null, fehler;
              tx.oncomplete = () => resolve(neu);
              tx.onabort = () => reject(fehler || tx.error || new DOMException('The transaction was aborted.', 'AbortError'));
              request.onsuccess = () => {
                const record = request.result;
                if (!record || geloescht.has(id)) return;
                try {
                  neu = istBildUid(record.uid) ? record.uid : neueBildUid();
                  if (neu !== record.uid) store.put({ ...record, uid: neu });
                } catch (error) {
                  fehler = error;
                  tx.abort();
                }
              };
            });
          } finally {
            db.close();
          }
          if (!uid) return null;
          basis.set(id, { ...alt, uid });
          sicherung.beiUid();
        }
        if (geloescht.has(id)) return null;
        if (pluginLaeuft) {
          bild.uid = uid;
          for (const liste of [runtime._cachedImages, offenerManager?.bilder?.()]) {
            const aktuell = liste?.find(e => e.id === id && e.image === bild.image);
            if (aktuell) aktuell.uid = uid;
          }
        }
        return uid;
      });
    }

    // Alte ids bleiben gemerkt, sonst bringt ein veraltetes Schreiben sie zurück.
    function ersetzen(vorlagen, alteIds, uebernehmen) {
      return einreihen(async () => {
        if (!geladen) throw new Error('The images are not loaded, nothing was changed.');
        const zwischenspeicher = Array.isArray(runtime._cachedImages) ? runtime._cachedImages.map(e => e.id) : [];
        const bekannt = new Set([...basis.keys(), ...geloescht, ...alteIds, ...zwischenspeicher].filter(id => id != null));
        let id = Math.max(0, ...bekannt);
        const neu = vorlagen.map(v => ({ ...v, id: ++id }));
        const abbilder = neu.map(fuerDatenbank);
        const db = await openDB(STORE);
        try {
          await schreibeInTransaktion(db, STORE, abbilder, [...bekannt]);
        } finally {
          db.close();
        }
        basis.clear();
        abbilder.forEach(a => basis.set(a.id, a));
        geloescht.clear();
        bekannt.forEach(b => geloescht.add(b));
        merkeBilder();
        sicherung.planen();
        uebernehmen(neu);
        return neu;
      });
    }

    function merkeLoeschung(ids) {
      if (vollSchreibsperre) return;
      ids.forEach(id => geloescht.add(id));
    }

    function loesche(ids) {
      if (vollSchreibsperre) return;
      merkeLoeschung(ids);
      // Sonst schreibt das nächste Schreiben die Bilder aus dem Zwischenspeicher zurück.
      if (Array.isArray(runtime._cachedImages)) {
        const weg = new Set(ids);
        runtime._cachedImages.filter(e => weg.has(e.id)).forEach(e => { releaseSlideSrc(e); clearObjectURL(e); });
        runtime._cachedImages = runtime._cachedImages.filter(e => !weg.has(e.id));
      }
      return schreiben(() => []);
    }

    function zuruecksetzen() {
      basis.clear();
      geloescht.clear();
      hatteBilderMerker = false;
      Data.save(meta.slug, 'hatteBilder', false);
    }

    function leeren({ geleert, blockiert, fehler }) {
      if (vollSchreibsperre) return fehler(new Error('Collection changes are paused for full backup recovery.'));
      return einreihen(() => new Promise(fertig => {
        const req = indexedDB.deleteDatabase(DB_NAME);
        const bisherige = () => new Set([...basis.keys(), ...(runtime._cachedImages || []).map(e => e.id)]);
        let alte = null;
        req.onsuccess = () => {
          alte ??= bisherige();
          zuruecksetzen();
          alte.forEach(id => geloescht.add(id));
          (runtime._cachedImages || []).forEach(e => { if (alte.has(e.id)) { releaseSlideSrc(e); clearObjectURL(e); } });
          runtime._cachedImages = (runtime._cachedImages || []).filter(e => !alte.has(e.id));
          geleert(alte);
          fertig();
          if (runtime._cachedImages.length) schreiben(() => runtime._cachedImages);
        };
        req.onblocked = () => { alte = bisherige(); blockiert(); };
        req.onerror = e => { fehler(e.target?.error); fertig(); };
      }));
    }

    const naechsteNachGeloeschten = () => Math.max(0, ...geloescht) + 1;
    const abmelden = () => { geladen = false; };
    function neuerStand() {
      abmelden();
      basis.clear();
      geloescht.clear();
      hatteBilderMerker = undefined;
      verlustGemeldet = false;
    }

    return { lade, schreiben, bearbeiteBild, sichereUid, gespeicherteUid, ersetzen, loesche, merkeLoeschung, zuruecksetzen, leeren, naechsteNachGeloeschten, abmelden, neuerStand, warte: () => kette, istGeladen: () => geladen, meldeLadefehler };
  })();

  // Discords IndexedDB kann von allein leer werden, deshalb die Kopie als Datei.
  const SICHERUNG_ORDNER = 'DynamicBackgrounds-backup';
  const sicherung = (() => {
    const MAX_STAENDE = 3;
    const RUHEZEIT_MS = 60 * 1000;
    const START_VERZOEGERUNG_MS = 20 * 1000;
    const RESERVE_BYTES = 512 * 1024 * 1024;
    const merker = new WeakMap();
    let timer = null, auftrag = null, nochmal = false, gestoppt = false, gesperrt = false;
    let staendeCache = [];
    let werkzeug;

    function dateisystem() {
      if (werkzeug === undefined) {
        try {
          // fs.promises gibt es im Renderer nicht.
          werkzeug = { fs: require('fs'), path: require('path') };
        } catch (e) {
          werkzeug = null;
          console.warn('[DynamicBackgrounds] No file access, backups are disabled:', e);
        }
      }
      return werkzeug;
    }
    function wurzel() {
      const { path } = dateisystem();
      return path.join(path.dirname(BdApi.Plugins.folder), SICHERUNG_ORDNER);
    }
    const aufruf = (fn, ...args) => new Promise((ok, fehler) => fn(...args, (err, res) => err ? fehler(err) : ok(res)));
    const hex = buffer => Array.from(new Uint8Array(buffer), b => b.toString(16).padStart(2, '0')).join('');
    // BetterDiscords fs liefert Fehler ohne code, ENOENT steht nur am Anfang der Meldung.
    const fehlt = e => e?.code === 'ENOENT' || /^ENOENT\b/.test(e?.message || '');

    async function liesVerzeichnis(verz) {
      try {
        return await aufruf(dateisystem().fs.readdir, verz);
      } catch (e) {
        if (fehlt(e)) return [];
        throw e;
      }
    }
    async function entferne(datei) {
      try {
        await aufruf(dateisystem().fs.unlink, datei);
      } catch (e) {
        if (!fehlt(e)) console.warn('[DynamicBackgrounds] Could not delete ' + datei + ':', e.message);
      }
    }

    // Defekte Stände werden verschoben, nie gelöscht.
    async function liesStaende() {
      const { fs, path } = dateisystem();
      const verz = path.join(wurzel(), 'stands');
      const namen = (await liesVerzeichnis(verz)).filter(n => /^stand-\d+\.json$/.test(n)).sort();
      const out = [];
      let unlesbar = 0;
      const leseEinmal = async datei => {
        const text = await aufruf(fs.readFile, path.join(verz, datei), 'utf8');
        let stand = null;
        try { stand = JSON.parse(text); } catch (e) { }
        return stand && Array.isArray(stand.images) ? stand : null;
      };
      let verschoben = 0;
      for (const datei of namen) {
        try {
          let stand = await leseEinmal(datei);
          // Leer oder gekürzt kann auch nur ein Virenscanner sein, deshalb noch einmal lesen.
          if (!stand) { await new Promise(r => setTimeout(r, 300)); stand = await leseEinmal(datei); }
          if (stand) { out.push({ ...stand, datei }); continue; }
        } catch (e) {
          if (fehlt(e)) continue;
          unlesbar++;
          console.warn('[DynamicBackgrounds] Backup state could not be read, nothing will be cleaned up:', datei, e.message);
          continue;
        }
        if (await verschiebeDefekt(datei)) verschoben++; else unlesbar++;
      }
      staendeCache = out.slice().reverse();
      return { staende: out, unlesbar, verschoben };
    }

    async function verschiebeDefekt(datei) {
      const { fs, path } = dateisystem();
      const defektVerz = path.join(wurzel(), 'stands-defekt');
      try {
        await aufruf(fs.mkdir, defektVerz, { recursive: true });
        await aufruf(fs.rename, path.join(wurzel(), 'stands', datei), path.join(defektVerz, Date.now() + '-' + datei));
        console.warn('[DynamicBackgrounds] Defective backup state moved to ' + defektVerz + ':', datei);
        return true;
      } catch (e) {
        if (fehlt(e)) return true;
        console.warn('[DynamicBackgrounds] Could not move the defective backup state ' + datei + ':', e.message);
        return false;
      }
    }

    async function intakteDateien(bilderVerz, nachName) {
      const { fs, path } = dateisystem();
      const intakt = new Set();
      for (const [name, item] of nachName) {
        try {
          const s = await aufruf(fs.stat, path.join(bilderVerz, name));
          if (s.isFile() && s.size === item.image.size) intakt.add(name);
        } catch (e) {
          if (!fehlt(e)) throw e;
        }
      }
      return intakt;
    }

    async function pruefsumme(blob) {
      let m = merker.get(blob);
      if (m) return m;
      const bytes = new Uint8Array(await blob.arrayBuffer());
      m = { hash: hex(await crypto.subtle.digest('SHA-256', bytes)), ext: endungFuer(detectImageType(bytes) || blob.type) };
      merker.set(blob, m);
      return m;
    }

    async function beschreibe(liste) {
      const sortiert = liste.filter(e => e?.image instanceof Blob)
        .sort((a, b) => reihenfolgeVon(a) - reihenfolgeVon(b) || (a.id ?? 0) - (b.id ?? 0));
      const out = [];
      for (let i = 0; i < sortiert.length; i++) {
        const e = sortiert[i];
        const { hash, ext } = await pruefsumme(e.image);
        out.push({
          item: e,
          eintrag: { hash, ext, size: e.image.size, name: e.origName || e.image.name || '', origSize: e.origSize,
            origHash: e.origHash, category: e.category || FALLBACK_CATEGORY, favorite: !!e.favorite, order: i + 1, ...bildZusatzfelder(e) }
        });
      }
      return out;
    }

    function kategorienFuer(eintraege) {
      return [...new Set([FALLBACK_CATEGORY, ...(runtime.settings?.categories || []), ...eintraege.map(e => e.category)])].filter(Boolean);
    }

    async function freierPlatz(verz) {
      const { fs } = dateisystem();
      if (typeof fs.statfs === 'function') {
        try {
          const s = await aufruf(fs.statfs, verz);
          return Number(s.bavail) * Number(s.bsize);
        } catch (e) {
          console.warn('[DynamicBackgrounds] statfs failed, trying the storage estimate:', e.message);
        }
      }
      try {
        const s = await navigator.storage?.estimate?.();
        if (s && Number.isFinite(s.quota) && Number.isFinite(s.usage)) return s.quota - s.usage;
      } catch (e) {
        console.warn('[DynamicBackgrounds] storage.estimate failed:', e.message);
      }
      return null;
    }

    async function lauf() {
      if (gesperrt || !dateisystem() || !speicher.istGeladen()) return;
      // Eine leere Sammlung nie sichern, sie verdrängt sonst die guten Stände.
      const liste = runtime._cachedImages;
      if (!Array.isArray(liste) || !liste.length) return;
      const { fs, path } = dateisystem();

      const beschr = await beschreibe(liste);
      if (!beschr.length) return;
      const eintraege = beschr.map(b => b.eintrag);
      const kategorien = kategorienFuer(eintraege);
      const { staende, unlesbar, verschoben } = await liesStaende();
      const bilderVerz = path.join(wurzel(), 'images');
      const standVerz = path.join(wurzel(), 'stands');
      const nachName = new Map();
      for (const b of beschr) { const n = bildDateiName(b.eintrag); if (!nachName.has(n)) nachName.set(n, b.item); }

      const intakt = await intakteDateien(bilderVerz, nachName);
      const letzterStand = staende.at(-1);
      const passt = standPasst(letzterStand, eintraege, kategorien);
      if (passt && intakt.size === nachName.size) return;

      await aufruf(fs.mkdir, bilderVerz, { recursive: true });
      await aufruf(fs.mkdir, standVerz, { recursive: true });
      const bilderDateien = await liesVerzeichnis(bilderVerz);
      for (const n of bilderDateien) if (n.endsWith('.tmp')) await entferne(path.join(bilderVerz, n));
      for (const n of await liesVerzeichnis(standVerz)) if (n.endsWith('.tmp')) await entferne(path.join(standVerz, n));

      const vorhandeneBilder = new Set(bilderDateien.filter(n => !n.endsWith('.tmp') && (!nachName.has(n) || intakt.has(n))));
      const nurUid = !passt && standPasst(letzterStand, eintraege, kategorien, { ohneUid: true });
      const neuerStand = passt ? null : {
        datei: nurUid ? letzterStand.datei : 'stand-' + Date.now() + '.json',
        format: 1, created: nurUid ? letzterStand.created : new Date().toISOString(),
        categories: kategorien, images: eintraege
      };
      const plan = neuerStand && !nurUid
        ? planeSicherung({ neuerStand, staende, vorhandeneBilder, max: MAX_STAENDE })
        : { schreibeBilder: [...nachName.keys()].filter(n => !intakt.has(n)), loescheStaende: [], loescheBilder: [] };

      const benoetigt = plan.schreibeBilder.reduce((s, n) => s + (nachName.get(n)?.image.size || 0), 0);
      const frei = await freierPlatz(wurzel());
      if (frei === null) {
        console.log('[DynamicBackgrounds] Free disk space cannot be measured, writing the backup without the check.');
      } else if (frei < benoetigt + RESERVE_BYTES) {
        console.warn('[DynamicBackgrounds] Backup skipped: needs ' + formatNumber(benoetigt) + ' plus reserve, ' + formatNumber(Math.max(0, frei)) + ' free.');
        return meldeEinmal('sicherungPlatz', 'Backup skipped: not enough free disk space for the backup folder (' + formatNumber(Math.max(0, frei)) + ' free).', 'warning');
      }

      // Der Stand zuletzt, damit ein Abbruch nie einen Stand mit fehlenden Dateien hinterlässt.
      for (const name of plan.schreibeBilder) {
        const bytes = new Uint8Array(await nachName.get(name).image.arrayBuffer());
        const ziel = path.join(bilderVerz, name);
        await aufruf(fs.writeFile, ziel + '.tmp', bytes);
        await aufruf(fs.rename, ziel + '.tmp', ziel);
      }
      if (neuerStand) {
        const { datei, ...inhalt } = neuerStand;
        const standZiel = path.join(standVerz, datei);
        await aufruf(fs.writeFile, standZiel + '.tmp', JSON.stringify(inhalt, null, 1), 'utf8');
        await aufruf(fs.rename, standZiel + '.tmp', standZiel);
        erfolge.sicherung('auto');
      }

      for (const n of plan.loescheStaende) await entferne(path.join(standVerz, n));
      if (!unlesbar && !verschoben) for (const n of plan.loescheBilder) await entferne(path.join(bilderVerz, n));
      await liesStaende();
      console.log('[DynamicBackgrounds] Backup ' + (neuerStand ? 'written' : 'repaired') + ': ' + eintraege.length + ' image(s), ' + plan.schreibeBilder.length + ' new file(s).');
    }

    function starte() {
      timer = null;
      if (auftrag) { nochmal = true; return; }
      auftrag = lauf().catch(err => {
        console.error('[DynamicBackgrounds] Backup failed:', err);
        meldeEinmal('sicherungFehler', 'Backup failed: ' + (err?.message || err), 'error');
      }).finally(() => {
        auftrag = null;
        if (nochmal) { nochmal = false; planen(); }
      });
    }

    function planen(verzoegerung = RUHEZEIT_MS) {
      if (gestoppt) return;
      clearTimeout(timer);
      timer = setTimeout(starte, verzoegerung);
    }

    async function ladeStand(stand) {
      if (!dateisystem()) throw new Error('No file access.');
      const { fs, path } = dateisystem();
      const verz = path.join(wurzel(), 'images');
      const out = [];
      let fehlt = 0;
      for (const eintrag of stand.images) {
        const name = bildDateiName(eintrag);
        try {
          // Ohne encoding: null liefert readFile einen String und zerstört die Bytes.
          const bytes = new Uint8Array(await aufruf(fs.readFile, path.join(verz, name), { encoding: null }));
          if (hex(await crypto.subtle.digest('SHA-256', bytes)) !== eintrag.hash) throw new Error('damaged');
          out.push({ eintrag, datei: new File([bytes], eintrag.name || name, { type: detectImageType(bytes) || 'application/octet-stream' }) });
        } catch (e) {
          console.warn('[DynamicBackgrounds] Backup file unusable:', name, e.message);
          fehlt++;
        }
      }
      if (fehlt) throw new Error(fehlt + ' image file(s) of this backup are missing or damaged, nothing was changed');
      return out;
    }

    return {
      planen,
      beiUid: () => { if (timer === null) planen(); },
      beimStart: () => { gestoppt = false; planen(START_VERZOEGERUNG_MS); },
      sperren: () => { gesperrt = true; },
      entsperren: () => { gesperrt = false; },
      stopp: () => { gestoppt = true; clearTimeout(timer); timer = null; return auftrag; },
      staende: () => staendeCache,
      aktualisiereStaende: () => { if (dateisystem()) liesStaende().catch(e => console.warn('[DynamicBackgrounds] Could not read the backups:', e.message)); },
      ladeStand
    };
  })();

  function useImageStore(storeName = 'images') {
    const [items, setShown] = useState([]);
    const [ready, setReady] = useState(false);
    const state = useRef({ items: [], loaded: false, closed: false });

    const setItems = useCallback(update => {
      if (vollSchreibsperre) return;
      const current = state.current;
      // Vor dem Laden würde eine Teilliste den gespeicherten Bestand ersetzen.
      if (!current.loaded || current.closed) return;
      const next = typeof update === 'function' ? update(current.items) : update;
      if (next === current.items) return;
      current.items = next;
      setShown(next);
      if (pluginLaeuft) {
        cacheAktualisieren(next);
        erfolge.pruefung();
      }
      speicher.schreiben(() => current.items);
    }, []);

    const saveEdit = useCallback((bild, aenderungen) => {
      const current = state.current;
      const passt = e => e.id === bild.id && e.image === bild.image;
      const verfuegbar = () => {
        const eintrag = current.items.find(passt);
        return !current.closed && eintrag && !privacy.sperre(bildKategorie(eintrag));
      };
      return speicher.bearbeiteBild(bild, aenderungen, verfuegbar, () => {
        const uebernehme = liste => liste.map(e => passt(e) ? bearbeiteBildfelder(e, aenderungen) : e);
        if (current.closed) current.items = uebernehme(current.items);
        else setItems(uebernehme);
        if (!pluginLaeuft) return;
        if (current.closed && runtime._cachedImages) runtime._cachedImages = uebernehme(runtime._cachedImages);
        const gespeichert = current.items.find(passt);
        if (gespeichert && ['fokusX', 'fokusY', 'dunkel'].some(feld => Object.hasOwn(aenderungen, feld))) {
          backgroundLayer.aktualisiereBild(gespeichert);
        }
      });
    }, [setItems]);

    useEffect(() => {
      const current = state.current;
      current.closed = false;
      const handle = {
        setImages: setItems,
        istGeladen: () => current.loaded,
        bilder: () => current.items,
        uebernehme: items => {
          current.items = items;
          current.loaded = true;
          setShown(items);
          setReady(true);
        }
      };
      offenerManager = handle;
      erfolge.managerAuf();
      sicherung.aktualisiereStaende();

      speicher.lade({ mitOffenem: true }).then(({ records }) => {
        if (current.closed) return;
        records.forEach(item => ensureObjectURL(item));
        current.loaded = true;
        setReady(true);
        setItems(records);
        backfillThumbs(records, () => setItems(list => [...list]));
      }).catch(error => {
        console.error('[DynamicBackgrounds] Loading images failed', error);
        speicher.meldeLadefehler(error);
      });

      return () => {
        current.closed = true;
        const owner = offenerManager === handle;
        if (owner) {
          offenerManager = null;
          erfolge.managerZu();
        }
        if (!current.loaded) return;
        current.items.forEach(item => {
          if (!pluginLaeuft || !item.selected) clearObjectURL(item);
        });
        // Ein abgelöster Manager kennt spätere Änderungen nicht und darf sie nicht überschreiben.
        if (!owner) return;
        if (pluginLaeuft) cacheAktualisieren(current.items);
        speicher.schreiben(() => current.items);
        steuerung.melde('zu');
      };
    }, []);

    return [items, setItems, ready, saveEdit];
  }

  async function stelleWiederHer(stand, alteIds = []) {
    const epoche = vollImportEpoche;
    if (vollImportBlockiert(epoche)) throw new Error('A full backup restore is in progress.');
    const dateien = await sicherung.ladeStand(stand);
    if (!dateien.length) throw new Error('This backup contains no images, nothing was changed.');
    const vorlagen = [];
    for (const { eintrag, datei } of dateien) {
      const vorlage = { order: eintrag.order, image: datei, thumb: await makeThumb(datei), selected: false,
        favorite: !!eintrag.favorite, category: eintrag.category || FALLBACK_CATEGORY, ...bildZusatzfelder(eintrag) };
      if (typeof eintrag.name === 'string' && eintrag.name) vorlage.origName = eintrag.name;
      if (Number.isSafeInteger(eintrag.origSize) && eintrag.origSize > 0) vorlage.origSize = eintrag.origSize;
      if (typeof eintrag.origHash === 'string' && /^[a-f0-9]{64}$/.test(eintrag.origHash)) vorlage.origHash = eintrag.origHash;
      vorlagen.push(vorlage);
    }
    if (vollImportBlockiert(epoche)) throw new Error('A full backup restore interrupted the import.');
    return speicher.ersetzen(vorlagen, alteIds, neu => {
      sicherung.entsperren();
      if (pluginLaeuft && Array.isArray(runtime._cachedImages)) runtime._cachedImages.forEach(e => { releaseSlideSrc(e); clearObjectURL(e); });
      if (offenerManager) {
        neu.forEach(e => ensureObjectURL(e));
        if (pluginLaeuft) cacheAktualisieren(neu);
        offenerManager.setImages(neu);
      } else if (pluginLaeuft) {
        runtime._cachedImages = neu;
      }
      const kategorien = [...new Set([FALLBACK_CATEGORY, ...(stand.categories || []), ...neu.map(i => i.category)])];
      settingsStore.setze(prev => ({
        ...prev,
        categories: kategorien,
        selectedCategory: null,
        slideshow: mitKategorienFilter(prev.slideshow, diashowKategorien(prev.slideshow).filter(c => kategorien.includes(c)))
      }));
      filtereProfilKategorien(c => kategorien.includes(c));
    });
  }

  const VOLL_EINSPIELEN_LAUF = Symbol.for('DynamicBackgrounds.Vollsicherung');
  const VOLL_KONFIG_NEU_LADEN = Symbol.for('DynamicBackgrounds.Vollsicherung.Konfiguration');
  let vollRecoveryFehlgeschlagen = false;
  let vollImportEpoche = 0;
  const vollImportBlockiert = epoche => vollSchreibsperre || !!globalThis[VOLL_EINSPIELEN_LAUF] || epoche !== vollImportEpoche;

  function vollKonfigPfad() {
    return require('path').join(BdApi.Plugins.folder, meta.slug + '.config.json');
  }
  const vollTempPfad = () => vollKonfigPfad() + '.einspielen.tmp';

  function entferneVollTemp() {
    const fs = require('fs');
    const temp = vollTempPfad();
    try {
      if (fs.existsSync(temp)) fs.unlinkSync(temp);
    } catch (error) {
      console.warn('[DynamicBackgrounds] Could not remove the temporary restore file:', error);
    }
  }

  function liesVollKonfig() {
    const fs = require('fs');
    let text;
    try {
      text = fs.readFileSync(vollKonfigPfad(), 'utf8');
    } catch (error) {
      if (error?.code === 'ENOENT' || /^ENOENT\b/.test(error?.message || '')) return null;
      throw error;
    }
    const inhalt = JSON.parse(text);
    if (!vollObjekt(inhalt)) throw new Error('Invalid DynamicBackgrounds configuration.');
    return inhalt;
  }

  function schreibeVollKonfig(inhalt) {
    const fs = require('fs');
    const ziel = vollKonfigPfad();
    const temp = vollTempPfad();
    // BdApi.Data überschreibt die ganze Datei direkt, der Rückrollstand muss atomar sichtbar sein.
    try {
      fs.writeFileSync(temp, JSON.stringify(inhalt), { encoding: 'utf8', flush: true });
      fs.renameSync(temp, ziel);
    } catch (error) {
      entferneVollTemp();
      throw error;
    }
  }

  async function vollBildTransaktion(arbeit) {
    const db = await openDB('images');
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction('images', 'readwrite', { durability: 'strict' });
        const store = tx.objectStore('images');
        let fehler, ergebnis;
        const absichern = fn => () => {
          try { ergebnis = fn(); }
          catch (error) { fehler = error; tx.abort(); }
        };
        tx.oncomplete = () => resolve(ergebnis);
        tx.onabort = () => reject(fehler || tx.error || new DOMException('The restore transaction was aborted.', 'AbortError'));
        absichern(() => arbeit(store, absichern))();
      });
    } finally {
      db.close();
    }
  }

  function schreibeVollBilder(images, journal, melde) {
    let bilder = 0, bytes = 0;
    const gesamt = images.reduce((summe, { image }) => summe + image.size, 0);
    const fortschritt = () => melde?.({ bilder, anzahl: images.length, bytes, gesamt });
    fortschritt();
    return vollBildTransaktion((store, absichern) => {
      const anzahl = store.count();
      anzahl.onsuccess = absichern(() => {
        if (anzahl.result !== 0) return false;
        for (const bild of images) {
          const anfrage = store.add({ ...bild, _vollEinspielen: journal.id });
          if (melde) anfrage.addEventListener('success', () => {
            bilder++;
            bytes += bild.image.size;
            fortschritt();
          });
        }
        return true;
      });
    });
  }

  async function vollSammlungLeer() {
    const db = await openDB('images');
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction('images', 'readonly');
        const anzahl = tx.objectStore('images').count();
        tx.oncomplete = () => resolve(anzahl.result === 0);
        tx.onabort = () => reject(tx.error || anzahl.error);
      });
    } finally {
      db.close();
    }
  }

  async function rolleVollsicherungZurueck(journal) {
    if (!istBildUid(journal?.id) || !vollObjekt(journal.vorher) || Object.hasOwn(journal.vorher, 'einspielen') ||
        !Array.isArray(journal.uids) || !journal.uids.every(istBildUid)) throw new Error('The full backup recovery record is invalid.');
    const uids = new Set(journal.uids);
    if (uids.size) await vollBildTransaktion((store, absichern) => {
      const loeschen = [];
      const anfrage = store.openCursor();
      anfrage.onsuccess = absichern(() => {
        const cursor = anfrage.result;
        if (!cursor) {
          for (const id of loeschen) store.delete(id);
          return;
        }
        const bild = cursor.value;
        // Eine bereits vorhandene UID allein ist kein Nachweis, dass dieses Einspielen ihr Bild geschrieben hat.
        if (bild._vollEinspielen === journal.id && uids.has(bild.uid)) loeschen.push(cursor.primaryKey);
        cursor.continue();
      });
    });
    try {
      schreibeVollKonfig(journal.vorher);
    } catch (error) {
      if (JSON.stringify(liesVollKonfig()) !== JSON.stringify(journal.vorher)) throw error;
    }
  }

  async function recacheVollKonfig() {
    globalThis[VOLL_KONFIG_NEU_LADEN] = true;
    if (!await Data.recache(meta.slug)) throw new Error('BetterDiscord could not reload the restored configuration.');
    delete globalThis[VOLL_KONFIG_NEU_LADEN];
  }

  function pruefeOffeneVollsicherung() {
    const konfig = liesVollKonfig();
    if (konfig && Object.hasOwn(konfig, 'einspielen')) return (async () => {
      await rolleVollsicherungZurueck(konfig.einspielen);
      await recacheVollKonfig();
    })();
    entferneVollTemp();
    if (globalThis[VOLL_KONFIG_NEU_LADEN]) return recacheVollKonfig();
  }

  function pruefeVollZugriff(epoche) {
    if (!pluginLaeuft || privacy.verborgen() || privacy.streamerAn() || privacy.epoche() !== epoche) {
      throw Object.assign(new Error('Full backups are unavailable while privacy is active or has changed.'), { code: 'VOLL_PRIVACY' });
    }
  }

  async function exportiereVollsicherung({ pruefe = () => {}, melde } = {}) {
    if (vollSchreibsperre || profilSpeichert || globalThis[VOLL_EINSPIELEN_LAUF] || !speicher.istGeladen()) {
      throw new Error('The collection is not ready for a full backup.');
    }
    const epoche = privacy.epoche(), importEpoche = vollImportEpoche;
    const zugriff = () => {
      pruefe();
      pruefeVollZugriff(epoche);
      if (vollSchreibsperre || vollImportEpoche !== importEpoche) throw new Error('The collection changed during the full backup.');
    };
    zugriff();
    await speicher.warte();
    const db = await openDB('images');
    let images;
    try { images = await getAllItems(db, 'images'); }
    finally { db.close(); }
    const daten = Object.fromEntries(VOLL_DATEN_FELDER.map(key => [key, structuredClone(Data.load(meta.slug, key))]));
    if (daten.profile?.v === 1) {
      daten.profile = profilMitAktuellenWerten();
      daten.settings = structuredClone(runtime.settings);
    }
    daten.achievements = await erfolge.fuerVollsicherung();
    const datei = await baueVollsicherung({ ...daten, version: meta.version, images }, { pruefe: zugriff, melde });
    zugriff();
    return datei;
  }

  async function pruefeVollDatei(datei, { pruefe = () => {}, melde } = {}) {
    const epoche = privacy.epoche();
    const zugriff = () => { pruefe(); pruefeVollZugriff(epoche); };
    zugriff();
    const ergebnis = await pruefeVollsicherung(datei, { pruefe: zugriff, melde });
    const leer = !!ergebnis.stand && await vollSammlungLeer();
    zugriff();
    return { ...ergebnis, epoche, leer };
  }

  function sperreNachVollFehler(error) {
    vollRecoveryFehlgeschlagen = true;
    vollSchreibsperre = true;
    console.error('[DynamicBackgrounds] Full backup recovery failed:', error);
    UI.showToast('Full backup recovery could not finish. Storage is read-only. Free disk space if needed and restart Discord.', { type: 'error', timeout: 15000 });
  }

  async function schreibeVollstand(stand, pruefeZugriff, melde) {
    const vorher = liesVollKonfig() || {};
    if (Object.hasOwn(vorher, 'einspielen')) {
      const error = new Error('An earlier full backup restore still needs recovery.');
      sperreNachVollFehler(error);
      throw error;
    }
    const migrationen = { ...vorher.migrationen, standardKategorie: true };
    const neu = { ...vorher, hatteBilder: true, migrationen };
    for (const key of VOLL_DATEN_FELDER) {
      if (stand[key] === null) delete neu[key];
      else neu[key] = stand[key];
    }
    if (neu.settings || neu.profile) neu.settings = bereinigeEinstellungen(neu.settings, migrationen, true).settings;
    if (neu.profile) Object.assign(neu, bereinigeProfilstand(neu.profile, neu.settings));
    const journal = { id: neueBildUid(), vorher, uids: stand.images.map(bild => bild.uid) };
    let commitVersucht = false;
    try {
      pruefeZugriff();
      schreibeVollKonfig({ ...vorher, einspielen: journal });
      if (!await schreibeVollBilder(stand.images, journal, melde)) {
        schreibeVollKonfig(vorher);
        return false;
      }
      pruefeZugriff();
      schreibeVollKonfig({ ...neu, einspielen: journal });
      commitVersucht = true;
      schreibeVollKonfig(neu);
    } catch (error) {
      try {
        const aktuell = liesVollKonfig();
        if (aktuell?.einspielen?.id === journal.id) await rolleVollsicherungZurueck(aktuell.einspielen);
        else if (commitVersucht && JSON.stringify(aktuell) === JSON.stringify(neu)) return true;
      } catch (rollbackError) {
        sperreNachVollFehler(rollbackError);
        throw new AggregateError([error, rollbackError], 'The full backup restore and its rollback failed.');
      }
      throw error;
    }
    return true;
  }

  async function fuehreVollsicherungEin(datei, { geprueft, melde }) {
    const { stand, fehler, epoche, leer } = geprueft ?? await pruefeVollDatei(datei);
    const pruefeZugriff = () => pruefeVollZugriff(epoche);
    pruefeZugriff();
    if (!stand) return { status: 'invalid', fehler };
    if (!leer) return { status: 'not-empty' };
    vollSchreibsperre = true;
    rundeWartet = null;
    let neuStarten = false;
    try {
      clearTimeout(patchNotesTimer);
      slideshowClock.pause();
      await Promise.all([speicher.warte(), erfolge.warteAufSchreiben(), sicherung.stopp()]);
      if (!await vollSammlungLeer()) {
        pruefeZugriff();
        return { status: 'not-empty' };
      }
      if (!await schreibeVollstand(stand, pruefeZugriff, melde)) return { status: 'not-empty' };
      try {
        await recacheVollKonfig();
      } catch (error) {
        sperreNachVollFehler(error);
        throw Object.assign(error, { code: 'VOLL_RELOAD' });
      }
      neuStarten = pluginLaeuft;
      if (neuStarten) lifecycle.stop(true);
    } finally {
      if (!vollRecoveryFehlgeschlagen) {
        vollSchreibsperre = false;
        if (pluginLaeuft) {
          sicherung.beimStart();
          slideshowClock.resume();
          schedulePatchNotes();
          await erfolge.weiterNachVollsicherung();
        }
      }
    }
    if (neuStarten) {
      speicher.neuerStand();
      glutDaten.neuLesen();
      await lifecycle.start(true);
      if (!pluginLaeuft || !speicher.istGeladen()) {
        throw Object.assign(new Error('The full backup was written, but its collection could not be reloaded.'), { code: 'VOLL_RELOAD' });
      }
      offenerManager?.uebernehme(runtime._cachedImages);
    }
    return { status: 'restored', anzahl: stand.images.length };
  }

  async function spieleVollsicherungEin(datei, optionen = {}) {
    if (vollSchreibsperre || profilSpeichert || globalThis[VOLL_EINSPIELEN_LAUF] || !speicher.istGeladen()) {
      throw new Error('The collection is not ready for a full backup restore.');
    }
    if (typeof Data.recache !== 'function') throw new Error('This BetterDiscord version cannot reload the restored configuration.');
    vollImportEpoche++;
    const lauf = fuehreVollsicherungEin(datei, optionen);
    globalThis[VOLL_EINSPIELEN_LAUF] = lauf;
    try { return await lauf; }
    finally { delete globalThis[VOLL_EINSPIELEN_LAUF]; }
  }

  function ManagerComponent({ onRequestClose }) {
    const extras = useManagerExtras();
    const frameRef = useRef(null);
    const closeRef = useRef(onRequestClose);
    closeRef.current = onRequestClose;

    const findContainer = (frame) => {
      const known = runtime.layerContainerClass?.layerContainer;
      const selectors = [known && `.${known.split(' ')[0]}`, '[class*="layerContainer"]'];
      for (const selector of selectors.filter(Boolean)) {
        try {
          const container = frame.closest(selector);
          if (container) return container;
        } catch {
        }
      }
      return frame;
    };

    useLayoutEffect(() => {
      if (!runtime.settings.enableDrop) return undefined;
      const container = findContainer(frameRef.current);
      const previous = container.style.zIndex;
      container.style.zIndex = '2002';
      return () => {
        container.style.zIndex = previous;
      };
    }, []);

    useEffect(() => {
      const frame = frameRef.current;
      let pressedOutside = false;

      const isOutside = (target) => {
        if (frame.querySelector('.DynamicBackgrounds-backup')) return false;
        if (target.isConnected === false) return false;
        if (findContainer(frame).contains(target)) return false;
        if (target.closest(`[id="${meta.slug}"]`)) return false;
        if (target.closest('[role="menu"], [role="listbox"], [role="dialog"]')) return false;
        const base = document.querySelector('[class*="baseLayer"]');
        return !base || base.contains(target);
      };

      const reset = () => {
        pressedOutside = false;
      };
      const press = (event) => {
        pressedOutside = isOutside(event.target);
      };
      const release = (event) => {
        const close = pressedOutside && isOutside(event.target);
        pressedOutside = false;
        if (close) closeRef.current();
      };
      const keydown = (event) => {
        if (event.key !== 'Escape') return;
        if (frame.querySelector('.DynamicBackgrounds-backup')) return;
        if (document.querySelector('.DynamicBackgrounds-confirm, .DynamicBackgrounds-settingsView, .DynamicBackgrounds-moreMenu, .DynamicBackgrounds-emberEditor, .DynamicBackgrounds-focusEditor, .DynamicBackgrounds-rename, .DynamicBackgrounds-searchBox')) return;
        if (event.target?.closest?.('[role="menu"], [role="dialog"]') && !frame.contains(event.target)) return;
        const container = findContainer(frame);
        if (container !== frame && container.children.length > 1) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        closeRef.current();
      };

      const listeners = [
        ['mousedown', reset, true],
        ['mousedown', press, false],
        ['mouseup', release, false],
        ['keydown', keydown, true],
      ];
      for (const [type, listener, capture] of listeners) window.addEventListener(type, listener, capture);
      return () => {
        for (const [type, listener, capture] of listeners) window.removeEventListener(type, listener, capture);
      };
    }, []);

    return jsx(
      'div',
      {
        ref: frameRef,
        className: ['DynamicBackgrounds-popoutWrap', runtime.messagesPopoutClasses?.messagesPopoutWrap].filter(Boolean).join(' '),
        role: 'dialog',
        'aria-modal': true,
        tabIndex: -1,
        style: { overflow: 'visible' },
        'data-frame': extras.frame, 'data-shine': extras.shine, 'data-scheme': extras.scheme,
      },
      jsx('div', { className: 'DynamicBackgrounds-popoutInner' }, jsx(ManagerBody, { frameRef })),
    );
  }

  const HEAD_ICONS = {
    play: 'M8 5v14l11-7z',
    pause: 'M6 5h4v14H6zM14 5h4v14h-4z',
    next: 'M5 4l10 8-10 8zM17 4h3v16h-3z',
    photo: 'M12 15.2a3.2 3.2 0 100-6.4 3.2 3.2 0 000 6.4zM9 2L7.17 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2h-3.17L15 2H9zm3 15c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5z',
    visible: 'M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z',
    hidden: 'M12 7c2.76 0 5 2.24 5 5 0 .65-.13 1.26-.36 1.83l2.92 2.92c1.51-1.26 2.7-2.89 3.43-4.75-1.73-4.39-6-7.5-11-7.5-1.4 0-2.74.25-3.98.7l2.16 2.16C10.74 7.13 11.35 7 12 7zM2 4.27l2.28 2.28.46.46C3.08 8.3 1.78 10.02 1 12c1.73 4.39 6 7.5 11 7.5 1.55 0 3.03-.3 4.38-.84l.42.42L19.73 22 21 20.73 3.27 3 2 4.27zM7.53 9.8l1.55 1.55c-.05.21-.08.43-.08.65 0 1.66 1.34 3 3 3 .22 0 .44-.03.65-.08l1.55 1.55c-.67.33-1.41.53-2.2.53-2.76 0-5-2.24-5-5 0-.79.2-1.53.53-2.2zm4.31-.78l3.15 3.15.02-.16c0-1.66-1.34-3-3-3l-.17.01z',
    shuffle: 'M10.59 9.17L5.41 4 4 5.41l5.17 5.17 1.42-1.41zM14.5 4l2.04 2.04L4 18.59 5.41 20 17.96 7.46 20 9.5V4h-5.5zm.33 9.41l-1.41 1.41 3.13 3.13L14.5 20H20v-5.5l-2.04 2.04-3.13-3.13z'
  };

  const RING_PFAD = 'M36 1.5H40.5A30 30 0 0 1 70.5 31.5V67.5A3 3 0 0 1 67.5 70.5H31.5A30 30 0 0 1 1.5 40.5V4.5A3 3 0 0 1 4.5 1.5Z';

  function HeadBackdrop({ url }) {
    const [st, setSt] = useState({ urls: [url || null, null], front: 0, n: 0 });
    useEffect(() => {
      if (!url || url === st.urls[st.front]) return;
      let aus = false;
      const img = new Image();
      img.src = url;
      (img.decode ? img.decode() : Promise.resolve()).catch(() => {}).then(() => {
        if (aus) return;
        setSt(s => {
          if (s.urls[s.front] === url) return s;
          const hinten = 1 - s.front;
          const urls = s.urls.slice();
          urls[hinten] = url;
          return { urls, front: hinten, n: s.n + 1 };
        });
      });
      return () => { aus = true; };
    }, [url]);
    const zustand = i => st.front === i ? ' on' + (st.n ? ' deal' : '') : (st.n ? ' out' : '');
    const ebenen = klasse => [0, 1].map(i => jsx('div', {
      key: i,
      'aria-hidden': 'true',
      className: klasse + zustand(i),
      style: st.urls[i] ? { backgroundImage: `url("${st.urls[i]}")` } : undefined
    }));
    return jsx(Fragment, null, [
      jsx(Fragment, { key: 'bg' }, ebenen('DynamicBackgrounds-headBg')),
      st.urls[st.front] ? jsx('div', { key: 'cards', className: 'DynamicBackgrounds-headCards', 'aria-hidden': 'true' }, ebenen('DynamicBackgrounds-headCard')) : null
    ]);
  }

  function useMagnet(headRef) {
    useEffect(() => {
      const head = headRef.current;
      const inner = head?.closest('.DynamicBackgrounds-popoutInner');
      if (!inner || prefersReducedMotion()) return;
      const ziele = head.querySelectorAll('.DynamicBackgrounds-headControls > .DynamicBackgrounds-headBtn, .DynamicBackgrounds-playWrap');
      let pos = null, frame = 0;
      const setzen = () => {
        frame = 0;
        for (const el of ziele) {
          let dx = 0, dy = 0;
          if (pos) {
            const r = el.getBoundingClientRect();
            // Ohne Abzug der eigenen Verschiebung schaukelt sich der Zug auf.
            const cx = r.left + r.width / 2 - (el._mx || 0), cy = r.top + r.height / 2 - (el._my || 0);
            const ax = pos.x - cx, ay = pos.y - cy;
            const d = Math.hypot(ax, ay), radius = r.width * 1.5;
            if (d < radius && d > 0) {
              const zug = Math.min(7, d * 0.22) * (1 - d / radius * 0.5);
              dx = ax / d * zug; dy = ay / d * zug;
            }
          }
          el._mx = dx; el._my = dy;
          el.style.translate = dx || dy ? `${dx.toFixed(1)}px ${dy.toFixed(1)}px` : '';
        }
      };
      const planen = () => { if (!frame) frame = requestAnimationFrame(setzen); };
      const onMove = e => { pos = { x: e.clientX, y: e.clientY }; planen(); };
      const onLeave = () => { pos = null; planen(); };
      inner.addEventListener('mousemove', onMove);
      inner.addEventListener('mouseleave', onLeave);
      return () => {
        inner.removeEventListener('mousemove', onMove);
        inner.removeEventListener('mouseleave', onLeave);
        cancelAnimationFrame(frame);
        for (const el of ziele) { el._mx = el._my = 0; el.style.translate = ''; }
      };
    }, []);
  }

  function ColorWave({ onDone }) {
    const ref = useRef(null);
    useLayoutEffect(() => {
      const el = ref.current;
      const inner = el?.closest('.DynamicBackgrounds-popoutInner');
      const play = inner?.querySelector('.DynamicBackgrounds-playWrap');
      if (!inner || !play) { onDone(); return; }
      const a = inner.getBoundingClientRect(), p = play.getBoundingClientRect();
      const x = p.left + p.width / 2 - a.left, y = p.top + p.height / 2 - a.top;
      const weit = Math.max(Math.hypot(x, y), Math.hypot(a.width - x, y), Math.hypot(x, a.height - y), Math.hypot(a.width - x, a.height - y));
      el.style.setProperty('--wave-x', x + 'px');
      el.style.setProperty('--wave-y', y + 'px');
      el.style.setProperty('--wave-r', Math.round(weit * 1.2) + 'px');
      const t = setTimeout(onDone, 1600);
      return () => clearTimeout(t);
    }, []);
    return jsx('div', { ref, className: 'DynamicBackgrounds-wave', 'aria-hidden': 'true' },
      jsx('div', { className: 'DynamicBackgrounds-waveRing', onAnimationEnd: onDone }));
  }

  function formatInterval(ms) {
    const s = Math.round(ms / 1000);
    return s >= 60 && s % 60 === 0 ? `${s / 60} min` : `${s} s`;
  }

  function ManagerHead({ images, settings, currentId, clock, epoche, verborgen, onToggleRun, onNext, onToggleShuffle }) {
    const slideshow = settings.slideshow || {};
    const current = images.find(i => i.id === currentId) || null;
    const filters = diashowKategorien(slideshow);

    const title = !images.length ? 'No images yet'
      : slideshow.favoritesOnly ? 'Favorites'
      : filters.length === 1 ? filters[0]
      : filters.length > 1 ? `${filters.length} categories`
      : 'All images';

    const meta = useMemo(() => {
      if (!images.length) return '';
      const pool = diashowBilder(images, runtime.settings.slideshow, privacy.sperre);
      const teile = [];
      const pos = pool.findIndex(i => i.id === currentId);
      if (pos >= 0) teile.push(`${pos + 1} of ${pool.length}`);
      else if (pool.length) teile.push(`${pool.length} in rotation`);
      if (slideshow.interval) teile.push(`every ${formatInterval(slideshow.interval)}`);
      return teile.join(' · ');
    }, [images, currentId, slideshow, verborgen]);

    const running = !!slideshow.enabled;
    const ringStyle = { '--ring-from': clock ? Math.min(1, clock.remaining / clock.total) : 1 };
    const ringRunning = !!(clock && clock.running);
    if (ringRunning) ringStyle['--ring-ms'] = Math.round(clock.remaining) + 'ms';

    const headRef = useRef(null);
    useMagnet(headRef);

    return jsx('div', { ref: headRef, className: 'DynamicBackgrounds-head' + (current ? ' hasCard' : '') }, [
      jsx(HeadBackdrop, { key: 'bg' + epoche, url: current ? ensureThumbURL(current) : null }),
      jsx('div', { key: 'shade', className: 'DynamicBackgrounds-headShade' }),
      jsx('div', { key: 'logo', className: 'DynamicBackgrounds-headLogo', role: 'img', 'aria-label': 'Lewdelle' }),
      jsx('div', { key: 'text', className: 'DynamicBackgrounds-headText' }, [
        jsx('div', { key: 'e', className: 'DynamicBackgrounds-headEyebrow' }, !current ? 'Nothing playing' : running ? 'Now playing' : 'Paused'),
        jsx('div', { key: 't', className: 'DynamicBackgrounds-headTitle', title }, title),
        jsx('div', { key: 'm', className: 'DynamicBackgrounds-headMeta' }, meta)
      ]),
      jsx('div', { key: 'controls', className: 'DynamicBackgrounds-headControls' }, [
        jsx(HeadButton, {
          key: 'shuffle', icon: 'shuffle', label: 'Shuffle',
          tooltip: slideshow.shuffle ? 'Shuffle is on' : 'Shuffle is off',
          'aria-pressed': !!slideshow.shuffle, onClick: onToggleShuffle
        }),
        jsx('div', { key: 'play', className: 'DynamicBackgrounds-playWrap' }, [
          jsx('svg', { key: 'ring', className: 'DynamicBackgrounds-ring', viewBox: '0 0 72 72', 'aria-hidden': 'true' }, [
            jsx('linearGradient', { key: 'g', id: 'DynamicBackgrounds-rimStroke', x1: 0, y1: 0, x2: 1, y2: 1 }, [['0', '#5fe6f2'], ['0.5', '#b9a0ff'], ['1', '#ff5fae']].map(([offset, farbe]) => jsx('stop', { key: offset, offset, stopColor: farbe }))),
            jsx('path', { key: 't', className: 'DynamicBackgrounds-ringTrack', d: RING_PFAD }),
            jsx('path', {
              key: 'b' + (clock ? clock.stamp : 0),
              className: 'DynamicBackgrounds-ringBar' + (ringRunning ? ' running' : ''),
              d: RING_PFAD, pathLength: 1, style: ringStyle
            })
          ]),
          jsx(HeadButton, {
            icon: running ? 'pause' : 'play', size: 26, className: 'play',
            label: running ? 'Pause the slideshow' : 'Start the slideshow',
            onClick: onToggleRun
          })
        ]),
        jsx(HeadButton, { key: 'next', icon: 'next', label: 'Show the next background now', onClick: onNext }),
        jsx(HeadButton, {
          key: 'privacy', icon: verborgen ? 'hidden' : 'visible', label: 'Privacy switch',
          tooltip: runtime.settings.privacyHidden ? 'Private categories are hidden. Click to show them.'
            : privacy.zustand().unsicher ? 'Private categories are hidden because Streamer Mode cannot be read. Click to keep them hidden.'
            : verborgen ? 'Private categories are hidden while Streamer Mode is on. Click to keep them hidden.'
            : 'Hide private categories',
          'aria-pressed': !!verborgen,
          onClick: () => setzeEinstellung(null, 'privacyHidden', !runtime.settings.privacyHidden)
        }),
        jsx(HeadButton, {
          key: 'photo', icon: 'photo', label: 'Photo mode',
          tooltip: 'Hide Discord and show only the background. The next click or key press ends it.',
          onClick: () => fotoModus.beginne('rasten')
        })
      ])
    ]);
  }

  // Keine CSS-Variable, sie würde bei jeder Mausbewegung alle Karten neu berechnen.
  function makeTilt(maxY, maxX, frontCard) {
    return {
      onMouseMove(e) {
        if (prefersReducedMotion()) return;
        const el = e.currentTarget;
        el._tiltPos = { x: e.clientX, y: e.clientY };
        if (el._tiltFrame) return;
        el._tiltFrame = requestAnimationFrame(() => {
          el._tiltFrame = 0;
          const p = el._tiltPos;
          if (!p) return;
          const r = el.getBoundingClientRect();
          const karten = frontCard ? [...el.querySelectorAll('.DynamicBackgrounds-stackCard.is-top, .DynamicBackgrounds-stackCard.is-travel')] : [el];
          const kaesten = karten.map(karte => karte === el ? r : karte.getBoundingClientRect());
          const nx = Math.max(-1, Math.min(1, ((p.x - r.left) / r.width - 0.5) * 2));
          const ny = Math.max(-1, Math.min(1, ((p.y - r.top) / r.height - 0.5) * 2));
          const tiltY = (nx * maxY).toFixed(2) + 'deg', tiltX = (-ny * maxX).toFixed(2) + 'deg';
          if (frontCard) {
            const faecher = el.querySelector('.DynamicBackgrounds-stackFan');
            if (faecher) faecher.style.transform = `perspective(760px) rotateX(${tiltX}) rotateY(${tiltY})`;
          } else {
            el.style.setProperty('--tilt-y', tiltY);
            el.style.setProperty('--tilt-x', tiltX);
          }
          karten.forEach((karte, i) => {
            const box = kaesten[i];
            if (!box.width || !box.height) return;
            const hx = (p.x - box.left) / box.width, hy = (p.y - box.top) / box.height;
            karte.style.setProperty('--holo-x', (Math.max(-0.2, Math.min(1.2, hx)) * 100).toFixed(1) + '%');
            karte.style.setProperty('--holo-y', (Math.max(-0.2, Math.min(1.2, hy)) * 100).toFixed(1) + '%');
          });
        });
      },
      onMouseLeave(e) {
        const el = e.currentTarget;
        el._tiltPos = null;
        cancelAnimationFrame(el._tiltFrame);
        el._tiltFrame = 0;
        if (frontCard) {
          const faecher = el.querySelector('.DynamicBackgrounds-stackFan');
          if (faecher) faecher.style.transform = '';
          return;
        }
        el.style.setProperty('--tilt-x', '0deg');
        el.style.setProperty('--tilt-y', '0deg');
      }
    };
  }
  const stackTilt = makeTilt(7, 6, true);
  const tileTilt = makeTilt(3.5, 3, false);

  const HEART_OUTLINE_PATH = 'M16.5 3c-1.74 0-3.41.81-4.5 2.09C10.91 3.81 9.24 3 7.5 3 4.42 3 2 5.42 2 8.5c0 3.78 3.4 6.86 8.55 11.54L12 21.35l1.45-1.32C18.6 15.36 22 12.28 22 8.5 22 5.42 19.58 3 16.5 3zm-4.4 15.55l-.1.1-.1-.1C7.14 14.24 4 11.39 4 8.5 4 6.5 5.5 5 7.5 5c1.54 0 3.04.99 3.57 2.36h1.87C13.46 5.99 14.96 5 16.5 5c2 0 3.5 1.5 3.5 3.5 0 2.89-3.14 5.74-7.9 10.05z';
  const CLOSE_PATH = 'M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z';

  const HEART_PATH = 'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z';
  function heartConfetti(originEl, count) {
    const r = originEl.getBoundingClientRect();
    const cs = getComputedStyle(originEl);
    const colors = [cs.getPropertyValue('--dbm-accent').trim() || '#ff4f9a', cs.getPropertyValue('--dbm-accent-2').trim() || '#8b5cf6'];
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    for (let i = 0; i < count; i++) {
      const size = 12 + Math.random() * 10;
      const p = document.createElement('div');
      p.className = 'DynamicBackgrounds-confetti';
      p.style.cssText = `position:fixed;left:${cx - size / 2}px;top:${cy - size / 2}px;width:${size}px;height:${size}px;pointer-events:none;z-index:2147483000;filter:drop-shadow(0 1px 3px rgba(0,0,0,0.55));color:${colors[i % 2]};`;
      p.innerHTML = `<svg viewBox="0 0 24 24" width="100%" height="100%"><path fill="currentColor" d="${HEART_PATH}"/></svg>`;
      document.body.appendChild(p);
      const ang = (-90 + (Math.random() - 0.5) * 150) * Math.PI / 180;
      const dist = 55 + Math.random() * 70;
      const dx = Math.cos(ang) * dist, dy = Math.sin(ang) * dist;
      const rot = (Math.random() - 0.5) * 220;
      const dur = 650 + Math.random() * 250;
      const remove = () => p.remove();
      try {
        const anim = p.animate([
          { transform: 'translate(0px, 0px) rotate(0deg) scale(0.3)', opacity: 1 },
          { transform: `translate(${dx}px, ${dy}px) rotate(${rot * 0.5}deg) scale(1)`, opacity: 1, offset: 0.45, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)' },
          { transform: `translate(${dx * 1.4}px, ${dy + 70 + Math.random() * 30}px) rotate(${rot}deg) scale(0.6)`, opacity: 0 }
        ], { duration: dur, easing: 'cubic-bezier(0.1, 0.7, 0.3, 1)', fill: 'forwards' });
        anim.onfinish = remove;
      } catch (err) { remove(); }
      setTimeout(remove, dur + 400);
    }
  }

  function boxGeometry(el) {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    const m = new DOMMatrix(cs.transform === 'none' ? undefined : cs.transform);
    return {
      id: el.dataset.imgId,
      cx: r.left + r.width / 2, cy: r.top + r.height / 2,
      w: el.offsetWidth || r.width, h: el.offsetHeight || r.height,
      e: m.e, f: m.f, ang: Math.atan2(m.b, m.a) * 180 / Math.PI,
      matrix: cs.transform === 'none' ? 'translate(0px, 0px) rotate(0deg) scale(1, 1)' : cs.transform,
      filter: cs.filter === 'none' ? 'brightness(1)' : cs.filter
    };
  }

  function stackCardsOf(grid, cat) {
    const stack = Array.from(grid.querySelectorAll('[data-cat]')).find(e => e.dataset.cat === cat);
    return stack ? Array.from(stack.querySelectorAll('.DynamicBackgrounds-stackCard:not(.is-queued)')) : [];
  }

  function flyBetween(el, from, to, delay, fadeIn) {
    const dx = from.cx - (to.cx - to.e), dy = from.cy - (to.cy - to.f);
    const start = `translate(${dx}px, ${dy}px) rotate(${from.ang}deg) scale(${from.w / to.w}, ${from.h / to.h})`;
    return el.animate([
      { transform: start, opacity: fadeIn ? 0 : 1, filter: from.filter },
      { transform: to.matrix, opacity: 1, filter: to.filter }
    ], { duration: FLIGHT_MS, delay, easing: FLIGHT_EASE, fill: 'backwards' });
  }

  function revealElement(el, delay) {
    return el.animate([
      { opacity: 0, transform: 'translateY(10px)' },
      { opacity: 1, transform: 'translateY(0px)' }
    ], { duration: 340, delay, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' });
  }

  function runFlight(grid, f, reduced) {
    const anims = [];
    if (reduced) {
      anims.push(grid.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: 'ease-out' }));
      return anims;
    }
    const kids = Array.from(grid.children);
    const topOf = el => { let k = el; while (k && k.parentElement !== grid) k = k.parentElement; return k; };
    const flown = new Set();
    const source = f.source;
    if (f.cat) {
      const front = source[source.length - 1];
      const tiles = Array.from(grid.querySelectorAll('.DynamicBackgrounds-imageWrapper')).slice(0, FLIGHT_MAX_TILES);
      if (front) tiles.forEach((tile, i) => {
        const from = source.find(g => g.id === tile.dataset.imgId);
        anims.push(flyBetween(tile, from || { ...front, w: front.w * 0.5, h: front.h * 0.5 }, boxGeometry(tile), i * FLIGHT_STAGGER_MS, !from));
        flown.add(topOf(tile));
      });
      const bar = grid.parentElement?.querySelector('.DynamicBackgrounds-categoryBar');
      if (bar) anims.push(revealElement(bar, 0));
    } else {
      const first = source[0];
      const cards = stackCardsOf(grid, f.from);
      if (first && cards.length) {
        cards.forEach((card, i) => {
          const from = source.find(g => g.id === card.dataset.imgId);
          anims.push(flyBetween(card, from || { ...first, w: first.w * 0.6, h: first.h * 0.6, ang: 0 }, boxGeometry(card), i * FLIGHT_STAGGER_MS, !from));
        });
        const stack = topOf(cards[0]);
        flown.add(stack);
        stack.querySelectorAll('.DynamicBackgrounds-categoryLabel, .DynamicBackgrounds-stackBadge').forEach(el => anims.push(revealElement(el, 160)));
      }
    }
    kids.filter(k => !flown.has(k)).forEach((k, i) => anims.push(revealElement(k, 120 + Math.min(i, 12) * 32)));
    return anims;
  }

  const discordClasses = (...names) => names.filter(Boolean).join(' ').split(/\s+/).filter(Boolean).join(' ');

  const contentClassName = () => {
    const { markupStyles, messagesPopoutClasses } = runtime;
    return discordClasses(
      'DynamicBackgrounds-content',
      markupStyles?.markup,
      messagesPopoutClasses?.messageGroupWrapper,
      messagesPopoutClasses?.messagesPopout,
    );
  };

  const gridClassName = () => discordClasses('DynamicBackgrounds-gridWrapper', runtime.scrollbar?.thin);

  const PROFIL_ICONS = {
    pencil: 'M3 17.25V21h3.75l11-11-3.75-3.75-11 11zM20.71 7.04a1 1 0 000-1.42l-2.33-2.33a1 1 0 00-1.42 0l-1.83 1.83 3.75 3.75z',
    clock: 'M12 2a10 10 0 100 20 10 10 0 000-20zm1 5v4.6l3.3 2-.8 1.3-4-2.4V7z',
    alert: 'M12 2a10 10 0 100 20 10 10 0 000-20zm-1.2 5h2.4v7h-2.4zm0 8.5h2.4V18h-2.4z',
    warn: 'M12 2.5L1 21.5h22zM10.9 10h2.2v5h-2.2zm0 6.5h2.2v2.2h-2.2z'
  };
  function profilIcon(d, key, size = 16) {
    return jsx('svg', { key, width: size, height: size, viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true' }, jsx('path', { d }));
  }

  function ProfilePicker() {
    const [ansicht, setAnsicht] = useState(null);
    const [name, setName] = useState('');
    const [fehler, setFehler] = useState('');
    const [speichert, setSpeichert] = useState(false);
    const wrap = useRef(null), panel = useRef(null), knopf = useRef(null), oeffner = useRef(null);
    const { liste, gewaehlt } = runtime.profile;
    const aktiv = aktivesProfil();
    const basis = liste.find(p => p.uid === gewaehlt);
    const voruebergehend = aktiv.uid !== gewaehlt;
    const menu = ansicht?.art === 'menu';
    const form = ansicht?.art === 'new' || ansicht?.art === 'rename';
    const nameFehler = form && name.trim() ? pruefeProfilName(name, ansicht.profil?.uid) : '';
    const amLimit = liste.length >= PROFIL_MAX;
    const letzter = liste.length === 1;
    const id = 'DynamicBackgrounds-profilePanel';
    const fehlId = id + '-error';
    const zeit = menu ? steuerung.regeln().zeit : null;

    function schliessen(fokus = true) {
      oeffner.current = null;
      setAnsicht(null);
      if (fokus) knopf.current?.focus();
    }

    function zurueck() {
      setFehler('');
      setAnsicht({ art: 'menu' });
    }

    useLayoutEffect(() => {
      if (!ansicht) return;
      if (menu) {
        const element = oeffner.current && panel.current?.querySelector(`[data-action="${oeffner.current}"]`);
        oeffner.current = null;
        const ziel = element && !element.disabled ? element : panel.current?.querySelector('[aria-checked="true"]');
        ziel?.focus();
      } else {
        const feld = panel.current?.querySelector('input');
        (feld || panel.current?.querySelector('[data-initial]'))?.focus();
        feld?.select();
      }
    }, [ansicht, menu]);

    useEffect(() => {
      if (!ansicht) return;
      const aussen = event => {
        if (menu && !speichert && !wrap.current?.contains(event.target)) schliessen(false);
      };
      const taste = event => {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        event.stopImmediatePropagation();
        if (speichert) return;
        if (menu) schliessen();
        else zurueck();
      };
      document.addEventListener('mousedown', aussen, true);
      document.addEventListener('keydown', taste, true);
      return () => {
        document.removeEventListener('mousedown', aussen, true);
        document.removeEventListener('keydown', taste, true);
      };
    }, [ansicht, menu, speichert]);

    function menuTasten(event) {
      if (speichert) return;
      if (event.key === 'Tab') {
        schliessen();
        return;
      }
      const zeile = event.target.closest('.DynamicBackgrounds-profileRow');
      const wahlen = Array.from(panel.current.querySelectorAll('[data-profile-choice]:not(:disabled)'));
      const start = wahlen.indexOf(zeile?.querySelector('[data-profile-choice]') || event.target);
      let ziel;
      if (event.key === 'ArrowDown') ziel = wahlen[(start + 1) % wahlen.length];
      else if (event.key === 'ArrowUp') ziel = wahlen[(start - 1 + wahlen.length) % wahlen.length];
      else if (event.key === 'Home') ziel = wahlen[0];
      else if (event.key === 'End') ziel = wahlen.at(-1);
      else if (zeile && (event.key === 'ArrowRight' || event.key === 'ArrowLeft')) {
        const knoepfe = Array.from(zeile.querySelectorAll('button:not(:disabled)'));
        ziel = knoepfe[knoepfe.indexOf(event.target) + (event.key === 'ArrowRight' ? 1 : -1)];
      } else return;
      event.preventDefault();
      event.stopPropagation();
      ziel?.focus();
    }

    function dialogTasten(event) {
      if (event.key !== 'Tab') return;
      const knoepfe = Array.from(panel.current.querySelectorAll('input:not(:disabled),button:not(:disabled)'));
      const grenze = event.shiftKey ? knoepfe[0] : knoepfe.at(-1);
      if (document.activeElement !== grenze && knoepfe.length) return;
      event.preventDefault();
      (event.shiftKey ? knoepfe.at(-1) : knoepfe[0])?.focus();
    }

    function zeige(art, profil, event) {
      oeffner.current = event.currentTarget.dataset.action;
      setName(art === 'rename' ? profil.name : '');
      setFehler('');
      setAnsicht({ art, profil });
    }

    async function speichern(arbeit, text, wechsel) {
      if (speichert) return;
      setSpeichert(true);
      setFehler('');
      try {
        await arbeit();
        schliessen();
      } catch (error) {
        console.error('[DynamicBackgrounds] ' + text, error);
        if (wechsel) setAnsicht({ art: 'error', retry: arbeit, reload: error.code === 'PROFIL_RELOAD' });
        else panel.current?.querySelector('input, [data-initial]')?.focus();
        setFehler(error.code === 'PROFIL_RELOAD' ? error.message : text);
      } finally {
        setSpeichert(false);
      }
    }

    const wechselFehler = 'Couldn’t switch profiles';
    const waehle = (profil, event) => {
      if (!voruebergehend && profil.uid === aktiv.uid) return schliessen();
      oeffner.current = event.currentTarget.dataset.action;
      speichern(() => wendeProfilAn(profil.uid, { basis: true }), wechselFehler, true);
    };
    const knopfText = (key, text, onClick, klasse = '', extras = {}) => jsx('button', {
      key, type: 'button', className: 'DynamicBackgrounds-profileButton' + klasse, onClick, disabled: speichert, ...extras
    }, text);
    const profilWerkzeug = (profil, art, d, disabled = false) => jsx('button', {
      key: art, type: 'button', role: 'menuitem', tabIndex: -1,
      'aria-label': (art === 'rename' ? 'Rename ' : 'Delete ') + profil.name,
      title: art === 'rename' ? 'Rename profile' : letzter ? 'The last profile can’t be deleted.' : 'Delete profile',
      className: 'DynamicBackgrounds-profileTool', disabled: disabled || speichert,
      'data-action': art + profil.uid, onClick: event => zeige(art, profil, event)
    }, profilIcon(d));
    const hinweis = (key, text, alarm = false) => jsx('p', {
      key, className: 'DynamicBackgrounds-profileNote' + (alarm ? ' error' : ''),
      id: alarm ? fehlId : undefined, role: alarm ? 'alert' : undefined
    }, alarm ? [profilIcon(PROFIL_ICONS.alert, 'icon', 14), text] : text);
    const zeilen = menu && liste.map(profil => {
      const zeiten = zeit.an ? zeit.liste.filter(({ ziel }) => ziel.art === 'profil' && ziel.ref === profil.uid).map(({ ab }) => ab) : [];
      const regelText = zeiten.length === 1 ? 'from ' + zeiten[0] : zeiten.length + ' times';
      return jsx('div', {
        key: profil.uid, role: 'group', 'aria-label': profil.name,
        className: 'DynamicBackgrounds-profileRow' + (profil.uid === aktiv.uid ? ' on' : '')
      }, [
        jsx('button', {
          key: 'pick', type: 'button', role: 'menuitemradio', tabIndex: -1, 'aria-checked': profil.uid === aktiv.uid,
          className: 'DynamicBackgrounds-moreItem', disabled: speichert, 'data-profile-choice': true,
          'data-action': 'pick' + profil.uid, onClick: event => waehle(profil, event)
        }, [
          jsx('span', { key: 'mark', className: 'DynamicBackgrounds-profileMark' }, profil.uid === aktiv.uid ? profilIcon(BAR_ICONS.check) : null),
          jsx('span', { key: 'name', className: 'DynamicBackgrounds-moreText', title: profil.name }, profil.name),
          zeiten.length ? jsx('span', {
            key: 'rule', className: 'DynamicBackgrounds-profileRule', title: 'Starts at ' + zeiten.join(', ')
          }, profilIcon(PROFIL_ICONS.clock, null, 13), regelText) : null
        ]),
        profilWerkzeug(profil, 'rename', PROFIL_ICONS.pencil),
        profilWerkzeug(profil, 'delete', BAR_ICONS.trash, letzter)
      ]);
    });
    const satz = ansicht?.art === 'delete' ? `Delete ${ansicht.profil.name}?`
      : ansicht?.art === 'error' ? wechselFehler
      : ansicht?.art === 'new' ? 'New profile' : 'Rename profile';

    return jsx('div', { ref: wrap, className: 'DynamicBackgrounds-profileWrap' }, [
      jsx('button', {
        key: 'trigger', ref: knopf, type: 'button',
        className: 'DynamicBackgrounds-profileChip' + (ansicht ? ' open' : ''),
        'aria-haspopup': 'menu', 'aria-expanded': !!ansicht, 'aria-controls': ansicht ? id : undefined,
        onClick: () => { if (!ansicht) setAnsicht({ art: 'menu' }); else if (!speichert) schliessen(); },
        onKeyDown: event => {
          if (ansicht || (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')) return;
          event.preventDefault();
          setAnsicht({ art: 'menu' });
        }
      }, [
        voruebergehend ? profilIcon(PROFIL_ICONS.clock, 'clock') : null,
        jsx('span', { key: 'label' }, 'Profile'),
        jsx('b', { key: 'name', title: aktiv.name }, aktiv.name),
        profilIcon(BAR_ICONS.chevron, 'chevron', 18)
      ]),
      menu ? jsx('div', {
        key: 'menu', id, ref: panel, role: 'menu', 'aria-label': 'Profiles',
        className: 'DynamicBackgrounds-moreMenu DynamicBackgrounds-profilePanel', onKeyDown: menuTasten
      }, [
        voruebergehend ? hinweis('rule', `Editing ${aktiv.name}. Your base profile is ${basis.name}.`) : null,
        ...zeilen,
        jsx('div', { key: 'sep', role: 'separator', className: 'DynamicBackgrounds-moreSep' }),
        jsx('button', {
          key: 'new', role: 'menuitem', type: 'button', tabIndex: -1, 'data-profile-choice': true, 'data-action': 'new',
          className: 'DynamicBackgrounds-moreItem', disabled: amLimit || speichert,
          onClick: event => zeige('new', null, event)
        }, [profilIcon(BAR_ICONS.plus, 'plus'), jsx('span', { key: 'label' }, 'New profile')]),
        letzter ? hinweis('last', 'The last profile can’t be deleted.') : null,
        amLimit ? hinweis('limit', '20 of 20 profiles. Delete one to make room.') : null
      ]) : ansicht ? jsx('div', {
        key: 'dialog', id, ref: panel, role: 'dialog', 'aria-labelledby': id + '-title',
        'aria-busy': speichert, className: 'DynamicBackgrounds-moreMenu DynamicBackgrounds-profilePanel profileDialog',
        onKeyDown: dialogTasten
      }, [
        jsx('strong', { key: 'title', id: id + '-title', className: 'DynamicBackgrounds-profileTitle ' + ansicht.art }, [
        ansicht.art === 'delete' ? profilIcon(PROFIL_ICONS.warn, 'icon', 18) : ansicht.art === 'error' ? profilIcon(PROFIL_ICONS.alert, 'icon', 18) : null,
        satz
      ]),
        form ? jsx('form', {
          key: ansicht.art, className: 'DynamicBackgrounds-profileForm',
          onSubmit: event => {
            event.preventDefault();
            if (!profilName(name) || nameFehler) return;
            speichern(
              () => ansicht.art === 'new' ? neuesProfil(name) : benenneProfilUm(ansicht.profil.uid, name),
              'Couldn’t save the profile.'
            );
          }
        }, [
          jsx('input', {
            key: 'name', 'aria-label': 'Profile name', type: 'text', value: name, maxLength: PROFIL_NAME_MAX,
            'aria-invalid': !!nameFehler, 'aria-describedby': nameFehler || fehler ? fehlId : undefined,
            readOnly: speichert, onChange: event => { setName(event.target.value); setFehler(''); }
          }),
          nameFehler || fehler ? hinweis('error', nameFehler || fehler, true) : hinweis('note', ansicht.art === 'new'
            ? `Starts as a copy of ${aktiv.name}.` : 'Rules that use it keep working.'),
          jsx('div', { key: 'actions', className: 'DynamicBackgrounds-profileActions' }, [
            knopfText('save', ansicht.art === 'new' ? 'Create' : 'Save', undefined, ' primary', {
              type: 'submit', disabled: speichert || !profilName(name) || !!nameFehler
            }),
            knopfText('cancel', 'Cancel', zurueck)
          ])
        ]) : jsx(Fragment, { key: 'actions' }, [
          ansicht.art === 'error'
            ? jsx('p', { key: 'note', className: 'DynamicBackgrounds-profileNote', role: 'alert' }, ansicht.reload ? fehler : `${aktiv.name} is still active.`)
            : fehler ? hinweis('error', fehler, true) : hinweis('note', profilHatRegel(ansicht.profil.uid)
              ? 'Rules that use this profile will rest. Your images stay.' : 'Your images stay.'),
          jsx('div', { key: 'buttons', className: 'DynamicBackgrounds-profileActions' }, ansicht.art === 'error' ? [
            ansicht.reload ? null : knopfText('retry', 'Try again', () => speichern(ansicht.retry, wechselFehler, true), ' primary', { 'data-initial': true }),
            knopfText('close', 'Close', zurueck, '', { 'data-initial': ansicht.reload || undefined })
          ] : [
            knopfText('delete', 'Delete', () => speichern(() => loescheProfil(ansicht.profil.uid), 'Couldn’t delete the profile.'), ' danger'),
            knopfText('keep', 'Keep', zurueck, '', { 'data-initial': true })
          ])
        ])
      ]) : null
    ]);
  }
  const vollAnzahl = (n, name) => n.toLocaleString('en') + ' ' + name + (n === 1 ? '' : 's');
  const vollLimitText = (VOLL_MAX / 1024 ** 2).toLocaleString('en') + ' MiB';
  const vollLimitApprox = Math.round(VOLL_MAX / 1000 ** 3) + ' GB';

  function VollKnopf({ children, action, primary = false, disabled = false, icon, first = false }) {
    return jsx('button', {
      type: 'button', className: 'DynamicBackgrounds-fullBtn' + (primary ? ' primary' : ''),
      onClick: action, disabled, 'data-backup-focus': first ? '' : undefined
    }, icon ? jsx('svg', { width: 16, height: 16, viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': true }, jsx('path', { d: icon })) : null, children);
  }

  function VollStatus({ type, title, detail }) {
    const icon = { warn: PROFIL_ICONS.warn, bad: PROFIL_ICONS.alert, good: BAR_ICONS.check, info: REGEL_ICONS.info }[type];
    return jsx('div', { className: 'DynamicBackgrounds-fullStatus ' + type },
      profilIcon(icon),
      jsx('div', null, jsx('strong', null, title), detail ? jsx('div', null, detail) : null));
  }

  function VollPaket({ title, detail, thumbs = [], preview }) {
    const [previewURL, setPreviewURL] = useState(null);
    useLayoutEffect(() => {
      if (!preview) return;
      const url = URL.createObjectURL(preview);
      setPreviewURL(url);
      return () => URL.revokeObjectURL(url);
    }, [preview]);
    const cards = preview && previewURL ? [previewURL] : thumbs;
    return jsx('div', { className: 'DynamicBackgrounds-fullPack' },
      jsx('div', { className: 'DynamicBackgrounds-fullFan' + (cards.length ? '' : ' empty'), 'aria-hidden': true },
        [0, 1, 2].map(i => jsx('span', { key: i }, cards.length ? jsx('img', { alt: '', src: cards[i % cards.length] }) : null))),
      jsx('div', null, jsx('b', null, title), jsx('div', null, detail)));
  }

  function VollFortschritt({ progress, title, checking }) {
    const { bilder = 0, anzahl, bytes = 0, gesamt } = progress;
    const ratio = gesamt ? bytes / gesamt : anzahl ? bilder / anzahl : 0;
    return jsx('div', { className: 'DynamicBackgrounds-fullProgress' },
      jsx('div', {
        role: 'progressbar', 'aria-label': title, 'aria-valuemin': 0, 'aria-valuemax': 100,
        'aria-valuenow': anzahl === undefined ? undefined : Math.round(100 * ratio),
        className: 'DynamicBackgrounds-fullTrack', style: { '--full-progress': ratio * 100 + '%' }
      }, jsx('i'), jsx('b')),
      jsx('div', null,
        checking ? jsx('span', null, 'Nothing has changed yet') : null,
        anzahl !== undefined ? jsx('span', null, bilder.toLocaleString('en') + ' of ' + vollAnzahl(anzahl, 'image')) : null,
        gesamt !== undefined ? jsx('span', null, formatNumber(bytes) + ' of ' + formatNumber(gesamt)) : null));
  }

  function vollDownload(datei, pruefe) {
    const url = URL.createObjectURL(datei);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'DynamicBackgrounds-full-backup-' + new Date().toISOString().slice(0, 10) + '.zip';
    try {
      document.body.appendChild(a);
      pruefe();
      a.click();
    } finally {
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  }

  function FullBackupDialog({ images, settings, imagesReady, busy, epoche, onClose }) {
    const [state, setState] = useState({ step: 'overview' });
    const [progress, setProgress] = useState({});
    const dialog = useRef(null);
    const input = useRef(null);
    const running = useRef(null);
    const selectionEpoch = useRef(null);
    const titleId = useId();
    const privateNow = privacy.verborgen() || privacy.streamerAn();
    const writing = state.step === 'writing';
    const stale = state.epoch !== undefined && state.epoch !== epoche;
    const finished = state.step === 'saved' || state.step === 'done' || state.step === 'reload' || state.step === 'recovery';
    const step = !writing && !finished && (stale || privateNow) ? 'privacy' : state.step;
    const ready = imagesReady && !busy && !vollSchreibsperre;

    useLayoutEffect(() => {
      const element = dialog.current;
      element.showModal();
      return () => {
        running.current?.abort();
        element.close();
      };
    }, []);
    useLayoutEffect(() => {
      const element = dialog.current;
      (element.querySelector('[data-backup-focus]:not(:disabled)') || element.querySelector('button:not(:disabled)') ||
        element.querySelector('.DynamicBackgrounds-fullHeading'))?.focus();
    }, [step]);
    useLayoutEffect(() => {
      if (step === 'privacy' && state.step !== 'privacy') {
        running.current?.abort();
        setState({ step: 'privacy' });
      }
    }, [step, state.step]);

    const run = async (phase, epoch, work) => {
      if (running.current) return;
      const controller = new AbortController();
      running.current = controller;
      const pruefe = () => {
        controller.signal.throwIfAborted();
        pruefeVollZugriff(epoch);
      };
      let lastPaint = -Infinity;
      const melde = value => {
        const now = performance.now();
        if (now - lastPaint < 80 && value.bilder !== value.anzahl) return;
        lastPaint = now;
        if (!controller.signal.aborted) setProgress(value);
      };
      setProgress({});
      setState({ step: phase, epoch });
      try {
        pruefe();
        const next = await work({ pruefe, melde });
        if (!controller.signal.aborted) setState(next);
      } catch (error) {
        if (controller.signal.aborted) return;
        const { code, name } = error;
        const next = code === 'VOLL_PRIVACY' ? 'privacy'
          : code === 'VOLL_SIZE' ? (phase === 'saving' ? 'library-size' : 'file-size')
          : code === 'VOLL_RELOAD' ? 'reload'
          : vollRecoveryFehlgeschlagen ? 'recovery'
          : phase === 'writing' && (code === 'ENOSPC' || name === 'QuotaExceededError' || /no space|disk full/i.test(error.message)) ? 'storage'
          : phase === 'writing' ? 'write-error'
          : phase === 'checking' ? 'check-error' : 'save-error';
        setState({ step: next, bytes: error.bytes, plan: next === 'storage' ? state.plan : null });
      } finally {
        if (running.current === controller) running.current = null;
      }
    };

    const cancel = () => {
      running.current?.abort();
      running.current = null;
      setState({ step: 'overview' });
    };
    const close = () => {
      if (writing) return;
      running.current?.abort();
      onClose();
    };
    const save = () => run('saving', epoche, async options => {
      let count = 0;
      const datei = await exportiereVollsicherung({ ...options, melde: value => {
        count = value.anzahl;
        options.melde(value);
      } });
      vollDownload(datei, options.pruefe);
      return { step: 'saved', bytes: datei.size, count };
    });
    const choose = () => {
      selectionEpoch.current = privacy.epoche();
      input.current.click();
    };
    const selected = event => {
      const file = event.currentTarget.files[0];
      event.currentTarget.value = '';
      if (!file) return;
      return run('checking', selectionEpoch.current, async options => {
        const plan = await pruefeVollDatei(file, options);
        if (!plan.stand) {
          return {
            step: plan.code === 'VOLL_NEW_FORMAT' ? 'new-format' : plan.code === 'VOLL_SIZE' ? 'file-size' : 'damaged',
            epoch: plan.epoche, bytes: plan.bytes, detail: plan.fehler
          };
        }
        return { step: plan.leer ? 'confirm' : 'checked', epoch: plan.epoche, plan, modified: file.lastModified };
      });
    };
    const restore = () => run('writing', state.plan.epoche, async ({ melde }) => {
      const result = await spieleVollsicherungEin(null, { geprueft: state.plan, melde });
      return result.status === 'restored' ? { step: 'done' } : { step: 'checked', epoch: state.plan.epoche, plan: state.plan };
    });

    const closeButton = jsx(VollKnopf, { action: close }, 'Close');
    const chooseButton = jsx(VollKnopf, { action: choose, disabled: !ready, icon: BAR_ICONS.upload }, 'Choose backup');
    const saveButton = jsx(VollKnopf, { action: save, primary: true, first: true, disabled: !ready, icon: BAR_ICONS.download }, 'Save backup');
    const cancelButton = jsx(VollKnopf, { action: cancel }, 'Cancel');
    const line = text => jsx('p', { className: 'DynamicBackgrounds-fullLine' }, text);
    const status = (type, title, detail) => jsx(VollStatus, { type, title, detail });
    const actions = (...buttons) => jsx('div', { className: 'DynamicBackgrounds-fullActions' }, ...buttons);
    const retryFile = jsx(VollKnopf, { action: choose, primary: true, disabled: !ready }, 'Choose another file');
    const sizeDetail = (bytes, detail) => status('bad', formatNumber(bytes) + ' · limit ' + vollLimitText, detail);
    const packageInfo = (list, config) => {
      const categories = new Set([...(config?.categories || []), ...list.map(bildKategorie)]);
      return categories.size.toLocaleString('en') + (categories.size === 1 ? ' category' : ' categories');
    };
    const previewImage = list => list.find(bild => bild.image instanceof Blob && bild.image.size <= 8 * 1024 ** 2)?.image;
    let title = 'Full backup';
    let content;
    switch (step) {
      case 'overview': {
        const bytes = images.reduce((total, bild) => total + (bild.image?.size || 0), 0);
        const minimum = vollMindestgroesse(images);
        const tooLarge = minimum > VOLL_MAX;
        const thumbs = images.filter(bild => bild.thumb instanceof Blob).slice(0, 3).map(ensureThumbURL);
        const card = (name, ...children) => jsx('section', { className: 'DynamicBackgrounds-fullCard' }, jsx('h3', null, name), ...children);
        content = jsx('div', { className: 'DynamicBackgrounds-fullColumns' },
          card('Save everything',
            jsx(VollPaket, { title: formatNumber(bytes), detail: vollAnzahl(images.length, 'image') + ', ' + packageInfo(images, settings), thumbs }),
            line('Images, categories, profiles, rules, settings and achievements in one ZIP file.'),
            status('warn', 'Private images are included, unencrypted', 'Anyone who opens the file can see them.'),
            tooLarge ? sizeDetail(minimum, 'This library is too large. Export single categories as ZIP instead.')
              : line('The ZIP can be smaller if you have duplicate images. The file limit is about ' + vollLimitApprox + '.'),
            tooLarge ? jsx(VollKnopf, { disabled: true }, 'Save backup') : saveButton),
          card('Restore',
            jsx(VollPaket, { title: 'Check a file', detail: 'Nothing changes yet' }),
            line('Restoring works only while the plugin has no images. It replaces settings and achievements.'),
            images.length ? status('info', 'You have ' + vollAnzahl(images.length, 'image'), 'The file will be checked, not restored.') : null,
            chooseButton));
        break;
      }
      case 'saving':
      case 'checking':
      case 'writing':
        title = { saving: 'Preparing your backup', checking: 'Checking the file', writing: 'Restoring' }[step];
        content = jsx(Fragment, null, privateNow || stale ? null : jsx(VollFortschritt, { progress, title, checking: step === 'checking' }),
          writing ? line('Please leave Discord open.') : actions(cancelButton));
        break;
      case 'saved':
        title = 'Backup handed to the save dialog';
        content = jsx(Fragment, null, privateNow ? null : status('good', vollAnzahl(state.count, 'image') + ', ' + formatNumber(state.bytes)),
          line('We can’t see whether the file was saved. Choose it under “Restore” to check it.'),
          actions(jsx(VollKnopf, { action: choose, primary: true }, 'Check the file'), closeButton));
        break;
      case 'confirm': {
        title = 'Restore this backup?';
        const { images: restored, settings: config } = state.plan.stand;
        const modified = Number.isFinite(state.modified) ? ' · File dated ' + new Date(state.modified).toLocaleDateString('en', { dateStyle: 'medium' }) : '';
        content = jsx(Fragment, null, jsx(VollPaket, {
          title: vollAnzahl(restored.length, 'image'), detail: packageInfo(restored, config) + modified, preview: previewImage(restored)
        }),
          status('warn', 'Settings and achievements are replaced'),
          actions(cancelButton, jsx(VollKnopf, { action: restore, primary: true, disabled: !ready }, 'Restore')));
        break;
      }
      case 'checked':
        title = 'This backup is fine';
        content = jsx(Fragment, null, status('good', vollAnzahl(state.plan.stand.images.length, 'image') + ', nothing missing'),
          line('Nothing was changed, because this plugin already has images.'), actions(jsx(VollKnopf, { action: close, primary: true }, 'Done')));
        break;
      case 'done':
        title = 'Everything is back';
        content = jsx(Fragment, null,
          privateNow ? null : jsx(VollPaket, {
            title: vollAnzahl(images.length, 'image'), detail: packageInfo(images, settings), preview: previewImage(images)
          }),
          status('good', 'Settings and achievements restored'),
          actions(jsx(VollKnopf, { action: close, primary: true }, 'Show my images')));
        break;
      case 'privacy':
        title = 'Backup stopped';
        content = jsx(Fragment, null, status('warn', privateNow ? 'Privacy is on' : 'Privacy changed',
          'Nothing was saved or restored by this operation. Turn off the privacy switch or Streamer Mode to use full backups.'),
          actions(jsx(VollKnopf, { action: cancel, disabled: privateNow }, 'Back'), closeButton));
        break;
      case 'library-size':
      case 'file-size':
        title = step === 'library-size' ? 'This library is too large' : 'This backup is too large';
        content = jsx(Fragment, null, sizeDetail(state.bytes, step === 'library-size' ? 'No file was created. Export single categories as ZIP instead.' : 'Nothing was changed.'),
          actions(step === 'library-size' ? chooseButton : retryFile, closeButton));
        break;
      case 'new-format':
        title = 'This backup is from a newer version';
        content = jsx(Fragment, null, status('bad', 'This plugin can’t read it yet', 'Nothing was changed.'),
          line('Update DynamicBackgrounds, then choose the file again.'), actions(closeButton));
        break;
      case 'damaged':
        title = 'This file is damaged';
        content = jsx(Fragment, null, status('bad', 'Nothing was changed.', state.detail), actions(retryFile, closeButton));
        break;
      case 'storage':
        title = 'Not enough storage';
        content = jsx(Fragment, null, status('bad', 'The restore was undone', 'Your plugin is as it was before.'),
          line('Free disk space and try again.'),
          actions(jsx(VollKnopf, { action: restore, primary: true }, 'Try again'), closeButton));
        break;
      default: {
        const messages = {
          reload: ['Backup restored', 'Restart Discord to reload your restored collection.'],
          recovery: ['Restore recovery needs attention', 'Free disk space if needed and restart Discord.'],
          'write-error': ['Couldn’t restore the backup', 'The collection and settings are as they were before.'],
          'check-error': ['Couldn’t check the backup', 'Nothing was changed. Choose the file again to retry.'],
          'save-error': ['Couldn’t prepare the backup', 'Your collection was not changed.']
        };
        const [heading, detail] = messages[step];
        title = heading;
        content = jsx(Fragment, null, status('bad', detail), actions(step === 'check-error' ? retryFile : null, closeButton));
      }
    }

    return jsx('dialog', {
      ref: dialog, className: 'DynamicBackgrounds-backup', role: 'dialog', 'aria-modal': true, 'aria-labelledby': titleId,
      'data-step': step,
      onCancel: event => {
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        event.stopPropagation();
        close();
      }
    }, jsx('header', { className: 'DynamicBackgrounds-fullHead' },
      jsx('h2', { id: titleId, className: 'DynamicBackgrounds-fullHeading', tabIndex: -1 }, title),
      step === 'overview' ? closeButton : null),
    jsx('input', { ref: input, type: 'file', accept: '.zip,application/zip', hidden: true, onChange: selected }),
    step === 'overview' ? content : jsx('div', { className: 'DynamicBackgrounds-fullState' }, content));
  }
  function ManagerBody({ frameRef }) {
    const [images, setImages, imagesReady, saveEdit] = useImageStore();
    const [roheEinstellungen, setSettings] = useSettings();
    const { verborgen, epoche } = usePrivacy();
    const settings = useMemo(() => anzeigeEinstellungen(roheEinstellungen, verborgen), [roheEinstellungen, verborgen]);
    const sichtbar = useMemo(() => sichtbareBilder(images, roheEinstellungen, verborgen), [images, roheEinstellungen, verborgen]);
    const sichtbarRef = useRef(sichtbar);
    sichtbarRef.current = sichtbar;
    useEffect(() => {
      const gespeichert = roheEinstellungen.selectedCategory;
      if (gespeichert && settings.selectedCategory !== gespeichert) {
        setSettings(prev => prev.selectedCategory === gespeichert ? { ...prev, selectedCategory: null } : prev);
      }
    }, [roheEinstellungen.selectedCategory, settings.selectedCategory]);
    const [stackOffsets, setStackOffsets] = useState({});
    const [stackAnimating, setStackAnimating] = useState({});
    const gridRef = useRef(null);
    const flightRef = useRef(null);
    const flightAnims = useRef([]);
    const stackLock = useRef({});
    const stackLen = useRef({});
    const stackEffect = useRef({});
    const rotateStack = useCallback((cat, dir) => {
      const st = stackLock.current[cat] || (stackLock.current[cat] = { busy: false, pending: 0 });
      if (st.busy) { st.pending = dir; return; }
      const m = stackLen.current[cat] || 0;
      if (m < 1) return;
      st.busy = true;
      setStackAnimating(prev => ({ ...prev, [cat]: m === 1 ? 'bump' : dir > 0 ? true : 'back' }));
      if (m > 1) setStackOffsets(prev => ({ ...prev, [cat]: (((prev[cat] || 0) + dir) % m + m) % m }));
      setTimeout(() => {
        st.busy = false;
        setStackAnimating(prev => ({ ...prev, [cat]: false }));
        if (st.pending) { const d = st.pending; st.pending = 0; rotateStack(cat, d); }
      }, stapelDauer(stackEffect.current[cat], m, dir < 0));
    }, []);
    const cancelFlight = () => {
      flightAnims.current.forEach(a => a.cancel());
      flightAnims.current = [];
    };
    const [showCategoryInput, setShowCategoryInput] = useState(false);
    const [newCategoryName, setNewCategoryName] = useState('');
    const categoryInputRef = useRef(null);

    const [showExportOverlay, setShowExportOverlay] = useState(false);
    const [backupOpener, setBackupOpener] = useState(null);
    const [showSettings, setShowSettings] = useState(false);
    const [showTrophies, setShowTrophies] = useState(false);
    const [showRules, setShowRules] = useState(false);
    const rulesOpened = useRef(false);
    const [searchOpen, setSearchOpen] = useState(false);
    const [search, setSearch] = useState('');
    const searchRef = useRef(null);
    const [imageEdit, setImageEdit] = useState(null);
    const editOpener = useRef(null);
    const restoreSearchFocus = useRef(false);
    const [moreOffen, setMoreOffen] = useState(false);
    const moreRef = useRef(null);
    const schliesseMore = useCallback(zumKnopf => {
      setMoreOffen(false);
      if (zumKnopf) moreRef.current?.querySelector('button')?.focus();
    }, []);
    const openFullBackup = opener => {
      setBackupOpener(opener || moreRef.current?.querySelector('button') || frameRef.current);
    };
    const closeFullBackup = () => {
      setBackupOpener(null);
      requestAnimationFrame(() => (backupOpener?.isConnected ? backupOpener : frameRef.current)?.focus());
    };
    const hoverZufall = useRef(new Map());
    const hoverEinstellung = settings.hoverEffect;
    const [zipProgress, setZipProgress] = useState(null);
    const [importProgress, setImportProgress] = useState(null);

    const [clock, setClock] = useState(() => {
      const t = slideshowClock.getTiming();
      return t && { ...t, endAt: Date.now() + t.remaining, stamp: 0 };
    });
    const imagesRef = useRef(images);
    imagesRef.current = images;
    const restoringRef = useRef(false);
    useEffect(() => {
      let zaehler = 0;
      const lesen = () => {
        const t = slideshowClock.getTiming();
        // Die Diashow meldet jeden Wechsel zweimal, die zweite Meldung würde den Ring neu starten.
        setClock(prev => {
          if (!t) return null;
          const endAt = Date.now() + t.remaining;
          if (prev && prev.running === t.running && prev.total === t.total && Math.abs(prev.endAt - endAt) < 150) return prev;
          return { ...t, endAt, stamp: ++zaehler };
        });
      };
      return slideshowClock.subscribe(lesen);
    }, []);
    const filteredImages = useMemo(() => {
      let imgs = sichtbar;
      if (settings.selectedCategory) imgs = imgs.filter(img => (img.category || FALLBACK_CATEGORY) === settings.selectedCategory);
      return imgs;
    }, [sichtbar, settings.selectedCategory]);
    const searchPattern = useMemo(() => bildSuchmuster(search), [search]);
    const results = useMemo(() => sucheBilder(sichtbar, searchPattern), [sichtbar, searchPattern]);
    const tileImages = searchOpen ? results : filteredImages;
    const editedImage = imageEdit && (imageEdit.kind === 'rename' ? tileImages : sichtbar).find(bild => bild.id === imageEdit.id);
    const restoreEditFocus = useCallback(() => {
      const opener = editOpener.current;
      editOpener.current = null;
      requestAnimationFrame(() => (opener?.isConnected ? opener : searchRef.current || frameRef.current)?.focus({ preventScroll: true }));
    }, [frameRef]);
    const closeEdit = useCallback(() => {
      setImageEdit(null);
      restoreEditFocus();
    }, [restoreEditFocus]);
    const openEdit = useCallback((kind, id, opener) => {
      const bild = sichtbarRef.current.find(e => e.id === id);
      if (!bild || privacy.sperre(bildKategorie(bild))) return;
      backgroundLayer.endPreview();
      editOpener.current = opener;
      setImageEdit({ kind, id });
    }, []);
    useLayoutEffect(() => {
      if (imageEdit && (!editedImage || showSettings || showTrophies || showExportOverlay)) closeEdit();
    }, [imageEdit, editedImage, showSettings, showTrophies, showExportOverlay, closeEdit]);

    const startSearch = useCallback(() => {
      if (searchRef.current) searchRef.current.focus();
      else setSearchOpen(true);
    }, []);
    const clearSearch = useCallback(() => {
      setSearch('');
      searchRef.current?.focus();
    }, []);
    const closeSearch = useCallback(() => {
      restoreSearchFocus.current = true;
      setSearchOpen(false);
      setSearch('');
    }, []);
    useLayoutEffect(() => {
      if (searchOpen) searchRef.current?.focus();
      else if (restoreSearchFocus.current) {
        restoreSearchFocus.current = false;
        (frameRef.current?.querySelector('.DynamicBackgrounds-searchToggle') || frameRef.current)?.focus();
      }
    }, [searchOpen, frameRef]);
    useEffect(() => {
      const keydown = event => {
        if (event.isComposing || showSettings || showTrophies || showExportOverlay || backupOpener || imageEdit || moreOffen) return;
        if (event.target?.closest?.('[role="menu"], [role="listbox"], .DynamicBackgrounds-profileWrap') ||
            document.querySelector('.DynamicBackgrounds-confirm, .DynamicBackgrounds-emberEditor')) return;
        if (!event.target?.closest || !frameRef.current?.contains(event.target)) return;
        if (event.ctrlKey && !event.altKey && !event.shiftKey && !event.metaKey && event.key?.toLowerCase() === 'f' && (searchOpen || sichtbar.length)) {
          startSearch();
        } else if (event.key === 'Escape' && searchOpen) {
          if (search) clearSearch();
          else closeSearch();
        } else return;
        event.preventDefault();
        event.stopImmediatePropagation();
      };
      window.addEventListener('keydown', keydown, true);
      return () => window.removeEventListener('keydown', keydown, true);
    }, [frameRef, showSettings, showTrophies, showExportOverlay, backupOpener, imageEdit, moreOffen, searchOpen, search, sichtbar.length, startSearch, clearSearch, closeSearch]);
    // Der Export nimmt auch Verborgenes mit, sonst wäre das ZIP eine unvollständige Sicherung.
    const exportBilder = useMemo(() => waehleExportBilder(images, settings.selectedCategory), [images, settings.selectedCategory]);

    const groupedByCategory = useMemo(() => {
      const map = {};
      (settings.categories || []).forEach(c => map[c] = []);
      for (const img of sichtbar) {
        const c = img.category || FALLBACK_CATEGORY;
        if (!map[c]) map[c] = [];
        map[c].push(img);
      }
      return map;
    }, [sichtbar, settings.categories]);

    const allCategories = useMemo(() => {
      const seen = new Set();
      const out = [];
      for (const c of [...(settings.categories || []), ...Object.keys(groupedByCategory)]) {
        if (c && !seen.has(c)) { seen.add(c); out.push(c); }
      }
      return out.sort(vergleicheKategorien);
    }, [settings.categories, groupedByCategory]);

    useEffect(() => {
      const known = new Set(settings.categories || []);
      const orphans = Object.keys(groupedByCategory)
        .filter(c => c && !known.has(c) && (groupedByCategory[c] || []).length > 0);
      if (!orphans.length) return;
      console.log('[DynamicBackgrounds] Orphaned categories restored:', orphans);
      setSettings(prev => ({ ...prev, categories: [...(prev.categories || []), ...orphans] }));
    }, [groupedByCategory, settings.categories]);

    const preloadCache = useRef(new Set());
    useEffect(() => ladeVor(sichtbar.filter(it => it && it.src && !preloadCache.current.has(it.id)), preloadCache.current), [sichtbar]);

    useEffect(() => {
      const kandidaten = [];
      Object.keys(stackOffsets).forEach(cat => {
        const items = groupedByCategory[cat] || [];
        const m = items.length;
        if (!m) return;
        const offset = stackOffsets[cat] || 0;
        for (let i = 0; i < Math.min(6, m); i++) {
          const it = items[(offset + i) % m];
          if (it && it.src && !preloadCache.current.has(it.id)) kandidaten.push(it);
        }
      });
      return ladeVor(kandidaten, preloadCache.current);
    }, [stackOffsets, groupedByCategory, images]);

    const getImages = useCallback(() => sichtbarRef.current, []);
    const showNextImage = useCallback(() => {
      const gewechselt = steuerung.weiter(imagesRef.current);
      if (gewechselt === null) return UI.showToast('No images match the slideshow selection.', { type: 'info' });
      if (!gewechselt) return;
      steuerung.melde('klick');
      erfolge.ereignis('weiter');
      runtime.settings.slideshow.enabled ? slideshowClock.start() : slideshowClock.stop();
    }, []);

    const sortedCategories = useMemo(() => [...(settings.categories || [])].sort(vergleicheKategorien), [settings.categories]);
    const handleCategoryChange = useCallback((imageId, category) => {
      const alt = imagesRef.current.find(i => i.id === imageId);
      setImages(prev => prev.map(img => img.id === imageId ? { ...img, category } : img));
      if ((alt?.category || FALLBACK_CATEGORY) !== category) erfolge.ereignis('verschoben');
    }, [setImages]);

    const openTileMenu = useCallback((e, item) => openImageMenu(e, item, { categories: sortedCategories, onCategoryChange: handleCategoryChange, getImages, openEdit }),
      [sortedCategories, handleCategoryChange, getImages, openEdit]);

    const handleAddCategory = useCallback(() => {
      if (newCategoryName.trim() && !roheEinstellungen.categories.includes(newCategoryName.trim())) {
        setSettings(prev => ({ ...prev, categories: [...prev.categories, newCategoryName.trim()] }));
        setNewCategoryName('');
        setShowCategoryInput(false);
        erfolge.pruefung();
      }
    }, [newCategoryName, roheEinstellungen.categories, setSettings]);

    const handleDeleteCategory = useCallback((categoryToDelete) => {
      if (categoryToDelete === FALLBACK_CATEGORY) return;

      const affected = images.filter(img => (img.category || FALLBACK_CATEGORY) === categoryToDelete).length;
      const privatHinweis = istPrivateKategorie(runtime.settings, categoryToDelete) ? '\n\nThis category is private. Its images will no longer be private.' : '';
      if (affected > 0) {
        const message = affected === 1
          ? `Delete the category "${categoryToDelete}"?\n\n1 image will be moved to "${FALLBACK_CATEGORY}". No images are deleted.${privatHinweis}`
          : `Delete the category "${categoryToDelete}"?\n\n${affected} images will be moved to "${FALLBACK_CATEGORY}". No images are deleted.${privatHinweis}`;
        if (!confirm(message)) return;
      }

      setImages(prev => prev.map(img => img.category === categoryToDelete ? { ...img, category: FALLBACK_CATEGORY } : img));
      setSettings(prev => kategorieEntfernt(prev, categoryToDelete));
      filtereProfilKategorien(c => c !== categoryToDelete);
    }, [images, setImages, setSettings]);

    const handleDownloadImage = useCallback(async (img) => {
      try {
        let blob;

        if (img.image && img.image instanceof Blob) {
          blob = img.image;
        } else if (img.src) {
          const response = await fetch(img.src);
          blob = await response.blob();
        } else {
          console.error('No image data available for download');
          UI.showToast("Image cannot be downloaded - no data available", { type: 'error' });
          return;
        }
        
        const fileName = exportDateiname(img, await bildEndung(blob));

        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        UI.showToast(`"${fileName}" downloaded`, { type: 'success' });
      } catch (error) {
        console.error('Download failed:', error);
        UI.showToast("Download failed: " + error.message, { type: 'error' });
      }
    }, []);

    const handleDownloadAllZip = useCallback(async () => {
      try {
        const entries = [];
        const usedNames = new Set();

        const geschaetzt = exportBilder.reduce((s, i) => s + (i.image?.size || 0) + ZIP_EINTRAG_PUFFER, 0);
        if (geschaetzt > ZIP_MAX_BYTES || exportBilder.length > ZIP_MAX_EINTRAEGE) {
          return UI.showToast('This export is larger than 4 GiB, which the ZIP format used here cannot hold. Open a single category and export that instead.', { type: 'error' });
        }
        setZipProgress(0);

        for (const img of exportBilder) {
          let blob;
          if (img.image) {
            blob = img.image;
          } else if (img.src) {
            const response = await fetch(img.src);
            blob = await response.blob();
          } else {
            continue;
          }

          const folder = String(img.category || FALLBACK_CATEGORY).replace(/[\\/:*?"<>|]/g, '_');
          const name = eindeutigerName(folder + '/' + exportDateiname(img, await bildEndung(blob)), usedNames);

          entries.push({ name, data: new Uint8Array(await blob.arrayBuffer()) });
          setZipProgress(entries.length / exportBilder.length);
        }

        if (!entries.length) return UI.showToast('No images to export', { type: 'info' });

        const content = createZipBlob(entries);

        const url = URL.createObjectURL(content);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'backgrounds.zip';
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        UI.showToast("ZIP file downloaded", { type: 'success' });
        erfolge.sicherung('export');
      } catch (error) {
        console.error('ZIP Download failed:', error);
        UI.showToast("Could not create the ZIP file: " + error.message, { type: 'error' });
      } finally {
        setTimeout(() => setZipProgress(null), 400);
      }
    }, [exportBilder]);

    const currentItem = sichtbar.find(i => i.selected);
    const currentId = currentItem?.id ?? null;
    const currentCat = currentItem ? (currentItem.category || FALLBACK_CATEGORY) : null;
    const currentPos = currentCat == null ? -1 : (groupedByCategory[currentCat] || []).findIndex(i => i.id === currentId);

    const groupedRef = useRef(groupedByCategory);
    groupedRef.current = groupedByCategory;
    const offsetsRef = useRef(stackOffsets);
    offsetsRef.current = stackOffsets;
    const bringeNachOben = useCallback(id => {
      const bild = imagesRef.current.find(i => i.id === id);
      if (!bild) return;
      const cat = bild.category || FALLBACK_CATEGORY;
      const items = groupedRef.current[cat] || [];
      const m = items.length;
      const ziel = items.findIndex(i => i.id === id);
      if (ziel < 0) return;
      const delta = ((ziel - (offsetsRef.current[cat] || 0)) % m + m) % m;
      if (!delta) return;
      const sichtbar = !!gridRef.current && stackCardsOf(gridRef.current, cat).length > 0;
      if (sichtbar && (delta === 1 || delta === m - 1)) {
        stackLen.current[cat] = m;
        rotateStack(cat, delta === 1 ? 1 : -1);
      } else {
        const sperre = stackLock.current[cat];
        if (sperre) sperre.pending = 0;
        setStackOffsets(prev => ({ ...prev, [cat]: ziel }));
      }
    }, [rotateStack]);
    useEffect(() => {
      if (imagesReady && currentId != null) bringeNachOben(currentId);
    }, [imagesReady, currentId, currentCat, currentPos]);

    const [waveKey, setWaveKey] = useState(0);
    const letzteId = useRef(currentId);
    useEffect(() => {
      const vorher = letzteId.current;
      letzteId.current = currentId;
      if (vorher != null && currentId != null && vorher !== currentId && !prefersReducedMotion()) setWaveKey(k => k + 1);
    }, [currentId]);

    const upload = useUploader(settings.selectedCategory);
    const uploadRef = useRef(upload);
    uploadRef.current = upload;

    const handleImportZip = async () => {
      const epoche = vollImportEpoche;
      if (importProgress !== null || vollImportBlockiert(epoche)) return;
      let files;
      try {
        files = await DiscordNative.fileManager.openFiles({
          properties: ['openFile'],
          filters: [{ name: 'ZIP', extensions: ['zip'] }]
        });
      } catch (error) {
        console.error('ZIP import failed:', error);
        return UI.showToast('Could not open the file dialog: ' + error.message, { type: 'error' });
      }
      if (!files?.length || !files[0].data || vollImportBlockiert(epoche)) return;

      try {
        setImportProgress(0);
        const bytes = files[0].data instanceof Uint8Array ? files[0].data : new Uint8Array(files[0].data);
        const candidates = [];
        for (const entry of readZipEntries(bytes)) {
          const parts = entry.name.replace(/\\/g, '/').split('/').filter(Boolean);
          const base = parts[parts.length - 1];
          if (!base || entry.encrypted || parts[0] === '__MACOSX' || base.startsWith('.')) continue;
          if (!isSupportedImageName(base)) continue;
          candidates.push({ entry, base, category: parts.length > 1 ? parts[0] : FALLBACK_CATEGORY });
        }
        if (!candidates.length) return UI.showToast('The ZIP file contains no images', { type: 'info' });

        const known = [...imagesRef.current];
        const importedHashes = new Map();
        let imported = 0, skipped = 0, failed = 0;
        for (let n = 0; n < candidates.length; n++) {
          const { entry, base, category } = candidates[n];
          try {
            const data = await entry.read();
            const type = detectImageType(data);
            if (!type) { failed++; continue; }
            const file = new File([data], base, { type });
            const hash = await bildHash(file);
            if (!importedHashes.has(category)) importedHashes.set(category, new Set());
            const hashes = importedHashes.get(category);
            if (hashes.has(hash) || await istZipDublette(known, category, hash, file.size, base)) { skipped++; continue; }
            if (vollImportBlockiert(epoche)) return;
            const ok = await upload.addFile(file, { category, origName: base, origSize: data.length, origHash: hash, herkunft: 'zip' });
            if (ok) { imported++; hashes.add(hash); } else failed++;
          } catch (error) {
            console.error('Could not import ' + entry.name + ':', error);
            failed++;
          } finally {
            setImportProgress((n + 1) / candidates.length);
          }
        }
        UI.showToast(`Imported ${imported} image${imported === 1 ? '' : 's'}, skipped ${skipped} already present` + (failed ? `, ${failed} failed` : ''), { type: failed ? 'warning' : 'success' });
        if (imported) erfolge.sicherung('import');
      } catch (error) {
        console.error('ZIP import failed:', error);
        UI.showToast('Could not import the ZIP file: ' + error.message, { type: 'error' });
      } finally {
        setTimeout(() => setImportProgress(null), 400);
      }
    };

    const formatStand = s => {
      const d = new Date(s.created);
      const wann = isNaN(d) ? s.datei : d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
      return standBeschriftung(wann, s.images.length, privacy.verborgen());
    };

    const handleRestoreBackup = async stand => {
      if (restoringRef.current) return;
      if (!imagesReady) return UI.showToast('The collection is still loading.', { type: 'info' });
      if (!confirm(wiederherstellenFrage(formatStand(stand), imagesRef.current.length, privacy.verborgen()))) return;
      restoringRef.current = true;
      try {
        UI.showToast('Restoring the backup...', { type: 'info' });
        const neu = await stelleWiederHer(stand, imagesRef.current.map(i => i.id));
        UI.showToast(`Restored ${neu.length} image${neu.length === 1 ? '' : 's'} from the backup.`, { type: 'success' });
        erfolge.sicherung('restore');
      } catch (error) {
        console.error('Restoring the backup failed:', error);
        UI.showToast('Could not restore the backup: ' + error.message, { type: 'error' });
      } finally {
        restoringRef.current = false;
      }
    };

    const contentRef = useRef(null);
    const [dragging, setDragging] = useState(false);
    useEffect(() => {
      const inner = contentRef.current?.closest('.DynamicBackgrounds-popoutInner');
      if (!inner) return;
      let tiefe = 0;
      const relevant = e => {
        const t = e.dataTransfer?.types;
        return !!t && (t.includes('Files') || t.includes('text/uri-list')) && !inner.querySelector('.DynamicBackgrounds-imageWrapper.dragging, .DynamicBackgrounds-backup');
      };
      const onEnter = e => { if (!relevant(e)) return; e.preventDefault(); tiefe++; setDragging(true); };
      const onOver = e => { if (!relevant(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; };
      const onLeave = e => { if (!relevant(e)) return; tiefe = Math.max(0, tiefe - 1); if (!tiefe) setDragging(false); };
      const onMove = () => { if (tiefe) { tiefe = 0; setDragging(false); } };
      const onDrop = e => { if (!relevant(e)) return; e.preventDefault(); tiefe = 0; setDragging(false); uploadRef.current.takeDrop(e); };
      const onPaste = e => {
        if (e.target?.closest?.('input, textarea, [contenteditable="true"], .DynamicBackgrounds-backup')) return;
        e.preventDefault();
        uploadRef.current.takePaste(e);
      };
      // Ohne "Enable drop area" nimmt Discords Ablagefläche die Datei für den Kanal an.
      const ziehenAn = !!runtime.settings.enableDrop;
      if (ziehenAn) {
        inner.addEventListener('dragenter', onEnter);
        inner.addEventListener('dragover', onOver);
        inner.addEventListener('dragleave', onLeave);
        inner.addEventListener('drop', onDrop);
      }
      inner.addEventListener('paste', onPaste);
      inner.addEventListener('mousemove', onMove);
      inner.closest('[role="dialog"]')?.focus({ preventScroll: true });
      return () => {
        inner.removeEventListener('dragenter', onEnter);
        inner.removeEventListener('dragover', onOver);
        inner.removeEventListener('dragleave', onLeave);
        inner.removeEventListener('drop', onDrop);
        inner.removeEventListener('paste', onPaste);
        inner.removeEventListener('mousemove', onMove);
      };
    }, []);

    useEffect(() => {
      const inner = contentRef.current?.closest('.DynamicBackgrounds-popoutInner');
      if (!inner || prefersReducedMotion()) return;
      let klammer = null, pos = null, frame = 0;
      const setzen = () => {
        frame = 0;
        if (!klammer || !pos) return;
        const r = inner.getBoundingClientRect();
        klammer.style.setProperty('--glow-x', (pos.x - r.left - 220).toFixed(0) + 'px');
        klammer.style.setProperty('--glow-y', (pos.y - r.top - 220).toFixed(0) + 'px');
      };
      const onMove = e => {
        pos = { x: e.clientX, y: e.clientY };
        if (!klammer) {
          klammer = document.createElement('div');
          klammer.className = 'DynamicBackgrounds-glowClip';
          klammer.setAttribute('aria-hidden', 'true');
          klammer.appendChild(document.createElement('div')).className = 'DynamicBackgrounds-glow';
          inner.insertBefore(klammer, inner.firstChild);
        }
        if (!frame) frame = requestAnimationFrame(setzen);
      };
      const weg = () => {
        cancelAnimationFrame(frame); frame = 0; pos = null;
        klammer?.remove(); klammer = null;
      };
      inner.addEventListener('mousemove', onMove);
      inner.addEventListener('mouseleave', weg);
      return () => {
        inner.removeEventListener('mousemove', onMove);
        inner.removeEventListener('mouseleave', weg);
        weg();
      };
    }, []);

    useEffect(() => { if (showCategoryInput && !showSettings && !showTrophies) categoryInputRef.current?.focus(); }, [showCategoryInput, showSettings, showTrophies]);
    useEffect(() => {
      if (!showSettings && !showTrophies && !showCategoryInput) contentRef.current?.closest('[role="dialog"]')?.focus({ preventScroll: true });
    }, [showSettings, showTrophies]);
    useEffect(() => { if (showTrophies && settings.achievements?.enabled === false) setShowTrophies(false); }, [showTrophies, settings.achievements?.enabled]);

    const switchCategory = (cat) => {
      cancelFlight();
      const grid = gridRef.current;
      const from = settings.selectedCategory;
      flightRef.current = grid ? {
        t: Date.now(), cat, from,
        source: (cat ? stackCardsOf(grid, cat) : Array.from(grid.querySelectorAll('.DynamicBackgrounds-imageWrapper')).slice(0, FLIGHT_MAX_TILES)).map(boxGeometry)
      } : null;
      setSettings(prev => ({ ...prev, selectedCategory: cat }));
    };
    useLayoutEffect(() => {
      const f = flightRef.current;
      flightRef.current = null;
      const grid = gridRef.current;
      if (!f || !grid || Date.now() - f.t > 1000) return;
      try { flightAnims.current = runFlight(grid, f, prefersReducedMotion()); }
      catch (err) { console.warn('DynamicBackgrounds: category flight failed', err); }
    }, [settings.selectedCategory]);
    useEffect(() => cancelFlight, []);

    const plusIcon = jsx('svg', { width: 36, height: 36, viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true', children: jsx('path', { d: BAR_ICONS.plus }) });
    const addTile = settings.selectedCategory
      ? jsx('button', {
          key: 'add-tile',
          type: 'button',
          className: 'DynamicBackgrounds-addTile',
          'aria-label': `Add images to ${settings.selectedCategory}`,
          onClick: upload.openDialog,
          children: jsx('span', { className: 'DynamicBackgrounds-addFace' }, plusIcon)
        })
      : jsx('button', {
          key: 'add-tile',
          type: 'button',
          className: 'DynamicBackgrounds-addTile stack',
          'aria-label': 'New category',
          onMouseMove: stackTilt.onMouseMove,
          onMouseLeave: stackTilt.onMouseLeave,
          onClick: () => setShowCategoryInput(s => !s),
          children: [
            jsx('div', { key: 'fan', className: 'DynamicBackgrounds-stackFan' },
              jsx('span', { className: 'DynamicBackgrounds-addFace stack' }, plusIcon)),
            jsx('div', { key: 'label', className: 'DynamicBackgrounds-categoryLabel' },
              jsx('span', { className: 'DynamicBackgrounds-categoryName' }, 'New category'))
          ]
        });

    const emptyHint = runtime.settings.enableDrop
      ? 'Drop images anywhere in this window or paste them'
      : 'Paste images or use the add button';
    const emptyView = !imagesReady ? null : searchOpen
      ? (!results.length ? jsx(EmptyState, {
        key: 'no-match', title: search.trim() ? `No match for “${search.trim()}”` : 'No images to show',
        hint: 'Search looks at image names and categories.', onClear: clearSearch
      }) : null)
      : (!settings.selectedCategory && !sichtbar.length)
        ? jsx(EmptyState, {
          key: 'empty', title: images.length ? 'No backgrounds yet' : 'Your stage is empty', hint: emptyHint,
          onAdd: upload.openDialog, onFullBackup: !images.length ? openFullBackup : null
        })
        : (settings.selectedCategory && !filteredImages.length)
          ? jsx(EmptyState, { key: 'empty-category', title: 'This category is empty', hint: emptyHint, onAdd: upload.openDialog })
          : null;

    return jsx(Fragment, {
      children: [
        jsx(ManagerHead, {
          key: 'head',
          images: sichtbar, settings, currentId, clock, epoche, verborgen,
          onNext: showNextImage,
          onToggleRun: () => setzeEinstellung('slideshow', 'enabled', !runtime.settings.slideshow?.enabled),
          onToggleShuffle: () => setzeEinstellung('slideshow', 'shuffle', !runtime.settings.slideshow?.shuffle)
        }),
        runtime.profile ? jsx(ProfilePicker, { key: 'profile' }) : null,
        waveKey ? jsx(ColorWave, { key: 'wave' + waveKey, onDone: () => setWaveKey(k => (k === waveKey ? 0 : k)) }) : null,
        showSettings ? jsx(SettingsView, { key: 'settingsView', categories: allCategories, onBack: () => setShowSettings(false) })
          : showTrophies ? jsx(TrophyView, { key: 'trophyView', onBack: () => setShowTrophies(false) })
          : showRules ? jsx(RulesView, { key: 'rulesView', images, categories: allCategories, onBack: () => setShowRules(false) }) : jsx('div', {
          ref: contentRef,
          className: contentClassName(),
          children: [
            jsx('div', {
              key: 'toolbar',
              className: 'DynamicBackgrounds-toolbar',
              children: [
                searchOpen ? jsx(ImageSearch, { key: 'search', searchRef, search, setSearch, clearSearch, closeSearch, gridRef }) : [
                  jsx(SegmentSwitch, {
                    key: 'seg',
                    label: 'Images used by the slideshow',
                    value: !!settings.slideshow?.favoritesOnly,
                    onChange: next => setzeEinstellung('slideshow', 'favoritesOnly', next),
                    options: [
                      { value: false, label: 'All images', tooltip: 'Slideshow uses all images' },
                      { value: true, label: 'Favorites', icon: BAR_ICONS.star, tooltip: 'Slideshow uses favorites only' }
                    ]
                  }),
                  jsx(CategoryQuickButton, {
                    key: 'cats',
                    categories: allCategories,
                    value: diashowKategorien(settings.slideshow),
                    onChange: arr => {
                      const verdeckt = verborgen ? diashowKategorien(runtime.settings.slideshow).filter(c => istPrivateKategorie(runtime.settings, c)) : [];
                      setzeKategorienFilter(arr.length ? [...verdeckt, ...arr] : []);
                    },
                  })
                ],

                jsx('div', {
                  key: 'end',
                  className: 'DynamicBackgrounds-toolEnd',
                  children: [
                    !searchOpen && sichtbar.length ? jsx(BarButton, {
                      key: 'search-toggle', className: 'DynamicBackgrounds-searchToggle', label: 'Search images', path: BAR_ICONS.search,
                      'aria-keyshortcuts': 'Control+F', onClick: startSearch
                    }) : null,
                    jsx(BarButton, {
                      key: 'add',
                      className: 'primary',
                      label: 'Add images',
                      tooltip: settings.selectedCategory ? `Add images to ${settings.selectedCategory}` : 'Add images',
                      path: BAR_ICONS.addImage,
                      onClick: upload.openDialog
                    }),
                    jsx('span', { key: 'more', ref: moreRef, className: 'DynamicBackgrounds-moreWrap' }, [
                      jsx(BarButton, {
                        key: 'btn',
                        label: 'More actions',
                        path: 'M5 10.3a1.7 1.7 0 100 3.4 1.7 1.7 0 000-3.4zm7 0a1.7 1.7 0 100 3.4 1.7 1.7 0 000-3.4zm7 0a1.7 1.7 0 100 3.4 1.7 1.7 0 000-3.4z',
                        'aria-haspopup': 'menu',
                        'aria-expanded': moreOffen,
                        className: moreOffen ? 'open' : undefined,
                        onClick: e => { e.preventDefault(); setMoreOffen(o => !o); }
                      }),
                      moreOffen ? jsx(ActionMenu, {
                        key: 'menu',
                        wrapRef: moreRef,
                        onClose: schliesseMore,
                        items: (() => {
                          const cats = allCategories;
                          const gesamt = sichtbar.reduce((p, c) => p + (c.image?.size || 0) + (c.thumb?.size || 0), 0);
                          return [
                            { label: 'New category', icon: BAR_ICONS.newFolder, action: () => setShowCategoryInput(s => !s) },
                            { label: 'Export ZIP', icon: BAR_ICONS.download, action: () => setShowExportOverlay(true) },
                            { label: 'Import ZIP', icon: BAR_ICONS.upload, action: handleImportZip },
                            { label: 'Full backup…', icon: BAR_ICONS.restore, action: () => openFullBackup() },
                            {
                              label: 'Restore backup',
                              icon: BAR_ICONS.restore,
                              type: 'submenu',
                              items: sicherung.staende().length
                                ? sicherung.staende().map(s => ({ label: formatStand(s), action: () => handleRestoreBackup(s) }))
                                : [{ label: 'No backups yet', disabled: true }]
                            },
                            { type: 'separator' },
                            {
                              label: 'Open category',
                              icon: BAR_ICONS.folderOpen,
                              type: 'submenu',
                              items: [
                                { label: 'All categories', action: () => setSettings(prev => ({ ...prev, selectedCategory: null })) },
                                { type: 'separator' },
                                ...cats.map(cat => ({
                                  label: cat + (groupedByCategory[cat] && groupedByCategory[cat].length
                                    ? ' (' + groupedByCategory[cat].length + ')' : ' (empty)'),
                                  action: () => setSettings(prev => ({ ...prev, selectedCategory: cat }))
                                }))
                              ]
                            },
                            { type: 'separator' },
                            {
                              label: 'Remove all favorites',
                              icon: BAR_ICONS.starOff,
                              danger: true,
                              action: () => {
                                try {
                                  if (!sichtbar.some(i => i.favorite)) return UI.showToast('No favorites present.', { type: 'info' });
                                  if (confirm('Remove all favorites?')) {
                                    const betroffen = new Set(sichtbar.map(i => i.id));
                                    setImages(prev => prev.map(i => betroffen.has(i.id) ? { ...i, favorite: false } : i));
                                    UI.showToast('All favorites removed.', { type: 'success' });
                                  }
                                } catch (err) { console.error(err); UI.showToast('Error removing favorites.', { type: 'error' }); }
                              }
                            },
                            { type: 'separator' },
                            {
                              label: 'Total storage size: ' + formatNumber(gesamt) + (settings.selectedCategory ? ` (${filteredImages.length} of ${sichtbar.length})` : ''),
                              icon: BAR_ICONS.storage,
                              disabled: true
                            }
                          ];
                        })()
                      }) : null
                    ]),
                    settings.achievements?.enabled ? jsx(TrophyButton, { key: 'trophies', onClick: () => { setShowTrophies(true); erfolge.ereignis('pokal'); } }) : null,
                    jsx(BarButton, {
                      key: 'settings',
                      label: 'Open Settings',
                      path: BAR_ICONS.gear,
                      onClick: () => { setShowSettings(true); erfolge.ereignis('einstellungen'); }
                    })
                  ]
                })
              ]
            }),
            importProgress !== null ? jsx('div', {
              key: 'importProgress',
              className: 'DynamicBackgrounds-importProgress',
              role: 'progressbar',
              'aria-label': 'Importing ZIP',
              'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(importProgress * 100),
              children: jsx('div', { className: 'DynamicBackgrounds-exportProgressFill', style: { transform: 'scaleX(' + importProgress + ')' } })
            }) : null,
            !searchOpen && settings.selectedCategory ? jsx('div', {
              key: 'categoryBar',
              className: 'DynamicBackgrounds-categoryBar',
              'data-open': settings.selectedCategory,
              children: [
                jsx('button', {
                  key: 'back',
                  type: 'button',
                  className: 'DynamicBackgrounds-chip back',
                  title: 'Back to the category overview',
                  onClick: () => switchCategory(null),
                  children: [
                    jsx('svg', { key: 'i', width: 16, height: 16, viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true' }, jsx('path', { d: BAR_ICONS.back })),
                    jsx('span', { key: 't' }, 'Back')
                  ]
                }),
                (() => {
                  const privat = istPrivateKategorie(roheEinstellungen, settings.selectedCategory);
                  return jsx('button', {
                    key: 'private',
                    type: 'button',
                    className: 'DynamicBackgrounds-chip private',
                    'aria-label': 'Private category',
                    'aria-pressed': privat,
                    title: privat ? 'This category is private: it is hidden whenever private categories are hidden. Click to make it public.' : 'Mark this category as private, so it can be hidden',
                    onClick: () => {
                      const kat = settings.selectedCategory;
                      settingsStore.setze(prev => mitPrivaterKategorie(prev, kat, !istPrivateKategorie(prev, kat)));
                    },
                    children: [
                      jsx('svg', { key: 'i', width: 16, height: 16, viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true' }, jsx('path', { d: HEAD_ICONS.hidden })),
                      jsx('span', { key: 't' }, 'Private')
                    ]
                  });
                })(),
                settings.selectedCategory !== FALLBACK_CATEGORY ? jsx('button', {
                  key: 'delete',
                  type: 'button',
                  className: 'DynamicBackgrounds-chip delete',
                  title: 'Delete this category. Its images are kept.',
                  onClick: () => handleDeleteCategory(settings.selectedCategory),
                  children: [
                    jsx('svg', { key: 'i', width: 16, height: 16, viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true' }, jsx('path', { d: BAR_ICONS.trash })),
                    jsx('span', { key: 't' }, 'Delete category')
                  ]
                }) : null
              ]
            }) : null,
            showCategoryInput ? jsx('div', {
              key: 'categoryInput',
              className: 'DynamicBackgrounds-categoryInputRow',
              children: [
                jsx('input', {
                  ref: categoryInputRef,
                  type: 'text',
                  className: 'DynamicBackgrounds-categoryInput',
                  placeholder: 'Category name...',
                  value: newCategoryName,
                  onChange: (e) => setNewCategoryName(e.target.value),
                  onKeyDown: (e) => e.key === 'Enter' && handleAddCategory()
                }),
                jsx('button', {
                  className: 'DynamicBackgrounds-categoryButton',
                  title: 'Create category',
                  'aria-label': 'Create category',
                  onClick: handleAddCategory,
                  children: '✓'
                })
              ]
            }) : null,
                searchOpen ? jsx('div', {
                  key: 'matches', role: 'status', className: 'DynamicBackgrounds-searchInfo' + (results.length ? '' : ' empty'),
                  children: [jsx('b', { key: 'count' }, `${results.length} ${results.length === 1 ? 'match' : 'matches'}`), ' in all categories']
                }) : null,
                jsx('div', {
                  ref: gridRef,
                  className: gridClassName(),
                  children: [emptyView, (searchOpen || settings.selectedCategory ? tileImages.map(e => jsx(ImageTile, {
                    key: e.id,
                    item: e,
                    isCurrent: e.id === currentId,
                    setImages,
                    onMenu: openTileMenu,
                    searching: searchOpen,
                    searchPattern,
                    renaming: imageEdit?.kind === 'rename' && e === editedImage,
                    closeEdit,
                    saveEdit
                  })) : allCategories.map(cat => {
                      const items = groupedByCategory[cat] || [];
                      const previews = items;
                      stackLen.current[cat] = items.length;
                      const hasActive = currentId != null && cat === currentCat;
                      const hoverEffekt = hoverEffektFuer(hoverEinstellung, cat, hoverZufall.current);
                      stackEffect.current[cat] = hoverEffekt;
                      return jsx('div', {
                      key: cat,
                      className: 'DynamicBackgrounds-categoryStack' + (items.length ? '' : ' is-empty'),
                      'data-cat': cat,
                      'data-hover': hoverEffekt,
                      onMouseMove: stackTilt.onMouseMove,
                      onMouseLeave: e => { stackTilt.onMouseLeave(e); if (hasActive) bringeNachOben(currentId); },
                      role: 'button',
                      tabIndex: 0,
                      'aria-label': `Category ${cat}`,
                      onKeyDown: (e) => { if (e && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); switchCategory(cat); } },
                        onClick: () => switchCategory(cat),
                        children: [jsx('div', {
                          key: 'stack',
                          className: 'DynamicBackgrounds-stackFan',
                          onMouseEnter: () => rotateStack(cat, 1),
                          children: [jsx('div', { key: 'cards', className: 'DynamicBackgrounds-stackCards', children: (() => {
                            const m = previews.length;
                            const offset = stackOffsets[cat] || 0;
                            if (m === 0) return jsx('span', { key: 'ghost', className: 'DynamicBackgrounds-addFace stack' });
                            const modus = stackAnimating[cat] === true ? 'vor' : stackAnimating[cat] === 'back' ? 'zurueck' : stackAnimating[cat] === 'bump' ? 'bump' : 'ruhe';
                            const reduziert = prefersReducedMotion();
                            const plan = stapelPlan(m, offset, modus === 'vor' && !reduziert);
                            const eintraege = plan.map(k => {
                              const p = previews[k.index];
                              if (!p) return null;
                              const zielOpacity = k.visible ? 1 : 0;
                              return { k, p, stil: stapelKartenStil(hoverEffekt, k, modus, reduziert), opacity: k.traveling ? 1 : (preloadCache.current.has(p.id) ? zielOpacity : 0), zielOpacity };
                            }).filter(Boolean);
                            const ringe = eintraege.map(({ p, stil, opacity }) => jsx('div', {
                              key: 'ring' + p.id,
                              className: 'DynamicBackgrounds-stackRing',
                              'aria-hidden': 'true',
                              style: { ...stil, filter: 'none', zIndex: 0, opacity }
                            }));
                            const karten = eintraege.map(({ k, p, stil, opacity, zielOpacity }) => {
                              const istJetzt = hasActive && p.id === currentId;
                              return jsx('div', {
                                key: p.id,
                                'data-img-id': p.id,
                                className: 'DynamicBackgrounds-stackCard' + (k.visible ? '' : ' is-queued') + (k.top ? ' is-top' : '') + (k.traveling ? ' is-travel' : ''),
                                style: { ...stil, opacity },
                                children: [
                                  jsx('img', {
                                    key: 'img',
                                    className: 'DynamicBackgrounds-stackImg',
                                    src: ensureThumbURL(p),
                                    alt: '',
                                    draggable: false,
                                    onLoad: e => {
                                      try {
                                        e.currentTarget.parentNode.style.opacity = String(k.traveling ? 1 : zielOpacity);
                                        preloadCache.current.add(p.id);
                                      } catch (err) {}
                                    }
                                  }),
                                  istJetzt ? jsx('div', { key: 'now' + currentId, className: 'DynamicBackgrounds-stackNow', 'aria-hidden': 'true' },
                                    jsx('span', { className: 'DynamicBackgrounds-nowBadge' }, 'Now')) : null
                                ]
                              });
                            });
                            return [...ringe, ...karten];
                          })() }),
                          jsx('span', { key: 'badge', className: 'DynamicBackgrounds-stackBadge' }, String(items.length))]
                        }),
                        jsx('div', {
                          key: 'label',
                          className: 'DynamicBackgrounds-categoryLabel',
                          children: [
                            jsx('span', { key: 'n', className: 'DynamicBackgrounds-categoryName', children: cat }),
                            istPrivateKategorie(roheEinstellungen, cat) ? jsx('svg', { key: 'p', className: 'DynamicBackgrounds-privateMark', width: 14, height: 14, viewBox: '0 0 24 24', fill: 'currentColor', role: 'img', 'aria-label': 'Private category' }, jsx('path', { d: HEAD_ICONS.hidden })) : null
                          ]
                        })]
                    })
                  })), searchOpen || (settings.selectedCategory && !filteredImages.length) ? null : addTile]
                }),
                imagesReady ? jsx(WhyLine, {
                  key: 'why', images, sichtbar, settings, autoFocus: rulesOpened.current,
                  onRules: () => { rulesOpened.current = true; setShowRules(true); }
                }) : null,
                jsx(DropOverlay, { key: 'drop', active: dragging, category: settings.selectedCategory || FALLBACK_CATEGORY })
          ]
        }),
        imageEdit?.kind === 'focus' && editedImage ? jsx(ImageFocusEditor, {
          key: 'focus-' + editedImage.id, item: editedImage, settings, closeEdit, saveEdit
        }) : null,
        showExportOverlay ?
        jsx('div', {
          className: 'DynamicBackgrounds-exportOverlay',
          children: [
            jsx('div', {
              className: 'DynamicBackgrounds-exportHead',
              children: [
                jsx('h2', { className: 'DynamicBackgrounds-exportTitle', children: 'Download images' }),
                jsx('div', {
                  className: 'DynamicBackgrounds-exportActions',
                  children: [
                    jsx('button', {
                      className: 'DynamicBackgrounds-exportButton primary',
                      onClick: handleDownloadAllZip,
                      disabled: zipProgress !== null,
                      children: zipProgress !== null ? 'Creating ZIP...' : 'All as ZIP'
                    }),
                    jsx('button', {
                      className: 'DynamicBackgrounds-exportButton secondary',
                      onClick: () => setShowExportOverlay(false),
                      children: 'Back'
                    })
                  ]
                }),
                images.length !== sichtbar.length ? jsx('p', { key: 'note', className: 'DynamicBackgrounds-exportNote' }, 'The ZIP also contains the images of private categories, which are not listed here.') : null,
                zipProgress !== null ? jsx('div', {
                  key: 'progress',
                  className: 'DynamicBackgrounds-exportProgress',
                  role: 'progressbar',
                  'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(zipProgress * 100),
                  children: jsx('div', { className: 'DynamicBackgrounds-exportProgressFill', style: { transform: 'scaleX(' + zipProgress + ')' } })
                }) : null
              ]
            }),
            jsx('div', {
              className: 'DynamicBackgrounds-exportGrid',
              children: filteredImages.map(img => jsx('div', {
                key: img.id,
                className: 'DynamicBackgrounds-exportCard',
                children: [
                  jsx('img', {
                    src: ensureThumbURL(img),
                    alt: img.name,
                    className: 'DynamicBackgrounds-exportThumb'
                  }),
                  jsx('span', {
                    className: 'DynamicBackgrounds-exportName',
                    children: img.name || `Image ${img.id}`
                  }),
                  jsx('button', {
                    className: 'DynamicBackgrounds-exportButton',
                    onClick: () => handleDownloadImage(img),
                    children: 'Download'
                  })
                ]
              }))
            })
          ]
        }) : null,
        backupOpener ? jsx(FullBackupDialog, {
          key: 'full-backup', images, settings: roheEinstellungen, imagesReady,
          busy: importProgress !== null || restoringRef.current, epoche, onClose: closeFullBackup
        }) : null
      ]
    })
  }

  function watchReflow(grid, gone) {
    if (!grid) return;
    const before = Array.from(grid.children).filter(k => k !== gone).map(k => [k, k.getBoundingClientRect()]);
    const obs = new MutationObserver(() => {
      obs.disconnect();
      try {
        before.forEach(([k, r0]) => {
          if (!k.isConnected) return;
          const r1 = k.getBoundingClientRect();
          const dx = r0.left - r1.left, dy = r0.top - r1.top;
          if (!dx && !dy) return;
          k.animate([{ translate: dx + 'px ' + dy + 'px' }, { translate: '0px 0px' }],
            { duration: 560, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' });
        });
      } catch (err) { }
    });
    obs.observe(grid, { childList: true });
    setTimeout(() => obs.disconnect(), 1500);
  }

  function imageMenuIsHidden(category) {
    return privacy.sperre(category || FALLBACK_CATEGORY);
  }

  function imageMenuFail(text, error) {
    console.error(`[DynamicBackgrounds] ${text}`, error);
    UI.showToast(text, { type: 'error' });
  }

  async function imageMenuBytes(blob) {
    return new Uint8Array(await blob.arrayBuffer());
  }

  async function imageMenuToPng(blob) {
    const bitmap = await createImageBitmap(blob);
    const canvas = document.createElement('canvas');
    try {
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      canvas.getContext('2d').drawImage(bitmap, 0, 0);
      const png = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (!png) throw new Error('PNG conversion failed');
      return png;
    } finally {
      bitmap.close();
      canvas.width = 0;
      canvas.height = 0;
    }
  }

  async function imageMenuCopy(item, isHidden) {
    if (isHidden()) return;
    try {
      if (await istAnimiertesBild(item.image)) {
        UI.showToast('Animated images cannot be copied', { type: 'info' });
        return;
      }
      const extension = (await bildEndung(item.image)).toLowerCase();
      const keep = ['png', 'jpg', 'jpeg'].includes(extension);
      const bytes = await imageMenuBytes(keep ? item.image : await imageMenuToPng(item.image));
      if (isHidden()) return;
      await DiscordNative.clipboard.copyImage(bytes, ensureObjectURL(item));
      UI.showToast('Image copied', { type: 'success' });
    } catch (error) {
      imageMenuFail('Could not copy image', error);
    }
  }

  async function imageMenuSave(item, isHidden) {
    if (isHidden()) return;
    try {
      const name = exportDateiname(item, await bildEndung(item.image));
      const bytes = await imageMenuBytes(item.image);
      if (isHidden()) return;
      const folder = await DiscordNative.fileManager.saveWithDialog(bytes, name);
      if (folder === null) UI.showToast('Image was not saved', { type: 'warning' });
      else UI.showToast('Image saved', { type: 'success' });
    } catch (error) {
      if (String(error?.message).includes('Save dialog was canceled by user')) return;
      imageMenuFail('Could not save image', error);
    }
  }

  function imageMenuFileEntries(item, isHidden, animiert) {
    const entries = [];
    if (!animiert) {
      entries.push({ label: 'Copy image', action: () => imageMenuCopy(item, isHidden) });
    }
    entries.push({ label: 'Save image', action: () => imageMenuSave(item, isHidden) });
    return entries;
  }

  async function imageMenuSize(item) {
    if (item.width && item.height) return { width: item.width, height: item.height };
    try {
      const bitmap = await createImageBitmap(item.image);
      const size = { width: bitmap.width, height: bitmap.height };
      bitmap.close();
      return size;
    } catch (error) {
      console.warn('[DynamicBackgrounds] Could not read image size', error);
      return { width: 0, height: 0 };
    }
  }

  function imageMenuFileName(item) {
    if (item.origName || item.image.name) return item.origName || item.image.name;
    const subtype = item.image.type.split('/')[1] || 'png';
    return exportDateiname(item, subtype.replace('jpeg', 'jpg').replace('+xml', ''));
  }

  function imageMenuViewerContext(event, shown) {
    const element = event.target?.closest?.('img');
    if (!element) return;
    const match = shown.find(({ url }) => url === element.getAttribute('src') || url === element.src);
    if (!match) return;
    event.preventDefault();
    event.stopPropagation();
    const isHidden = () => imageMenuIsHidden(match.item.category);
    ContextMenu.open(event, ContextMenu.buildMenu(imageMenuFileEntries(match.item, isHidden, match.animiert)));
  }

  async function imageMenuView(id, getImages, isHidden) {
    if (isHidden()) return;
    try {
      const entries = [];
      for (const item of getImages()) {
        if (imageMenuIsHidden(item.category)) continue;
        const [size, animiert] = await Promise.all([imageMenuSize(item), istAnimiertesBild(item.image)]);
        entries.push({ item, size, animiert });
      }
      if (isHidden()) return;

      const shown = entries.filter(({ item }) => !imageMenuIsHidden(item.category));
      const startingIndex = shown.findIndex(({ item }) => item.id === id);
      if (startingIndex < 0) return;
      for (const entry of shown) entry.url = ensureObjectURL(entry.item);

      await runtime.lazyCarousel({
        items: shown.map(({ item, size, animiert, url }) => ({
          contentType: item.image.type,
          height: size.height,
          original: '',
          sourceMetadata: {
            identifier: { filename: imageMenuFileName(item), size: item.image.size, type: 'attachment' },
          },
          srcIsAnimated: animiert,
          type: 'IMAGE',
          url,
          width: size.width,
          zoomThumbnailPlaceholder: ensureThumbURL(item),
        })),
        location: 'Media Mosaic',
        onContextMenu: (event) => imageMenuViewerContext(event, shown),
        startingIndex,
      });
      erfolge.ereignis('viewer');
    } catch (error) {
      imageMenuFail('Could not open image viewer', error);
    }
  }

  let imageMenuRequest = 0;

  async function openImageMenu(event, item, { categories, onCategoryChange, getImages, openEdit }) {
    const request = ++imageMenuRequest;
    const { type, target, currentTarget, pageX, pageY, clientX, clientY, screenX, screenY } = event;
    const menuEvent = {
      type, target, currentTarget, pageX, pageY, clientX, clientY, screenX, screenY,
      preventDefault: event.preventDefault.bind(event),
      stopPropagation: event.stopPropagation.bind(event),
    };
    const manager = currentTarget.closest('.DynamicBackgrounds-popoutInner');
    menuEvent.preventDefault();
    menuEvent.stopPropagation();
    let category = item.category || FALLBACK_CATEGORY;
    let animiert;
    const isHidden = () => imageMenuIsHidden(category);

    async function choose(name) {
      if (name === category) return;
      try {
        await onCategoryChange(item.id, name);
      } catch (error) {
        imageMenuFail('Could not change category', error);
        return;
      }
      category = name;
      // Discord schliesst das alte Menue nach der Auswahl, und die Kachel kann verschwinden.
      setTimeout(() => {
        if (!manager?.isConnected) return;
        show({ ...menuEvent, target: manager, currentTarget: manager });
      }, 50);
    }

    function show(anchorEvent) {
      if (request !== imageMenuRequest || !anchorEvent.currentTarget.isConnected || isHidden()) return;
      const edit = kind => () => {
        if (!isHidden() && manager?.isConnected) openEdit(kind, item.id, currentTarget);
      };
      const entries = [
        { label: 'Rename…', action: edit('rename') },
        { label: 'Focus and dimming…', action: edit('focus') },
        { type: 'separator' },
      ];
      if (runtime.lazyCarousel) {
        entries.push({ label: 'View image', action: () => imageMenuView(item.id, getImages, isHidden) });
      }
      entries.push(
        {
          label: 'Place ember and smoke',
          action: () => {
            if (!isHidden()) emberEditor.oeffne({ ...item, category });
          },
        },
        ...imageMenuFileEntries(item, isHidden, animiert),
        { type: 'separator' },
        {
          type: 'submenu',
          label: 'Category',
          items: categories.map((name) => ({
            type: 'radio',
            label: name,
            checked: name === category,
            action: () => choose(name),
          })),
        },
      );
      try {
        ContextMenu.open(anchorEvent, ContextMenu.buildMenu(entries));
      } catch (error) {
        imageMenuFail('Could not open image menu', error);
      }
    }

    try {
      animiert = await istAnimiertesBild(item.image);
      show(menuEvent);
    } catch (error) {
      imageMenuFail('Could not open image menu', error);
    }
  }

  const imagePills = (bild) => {
    const { width, height, image } = bild;
    return [
      width && height ? `${width} x ${height}` : '',
      Number.isFinite(image?.size) ? formatNumber(image.size) : '',
      formatName(image?.type),
    ].filter(Boolean);
  };

  function EmptyState({ title, hint, onAdd, onClear, onFullBackup }) {
    return jsx('div', {
      className: 'DynamicBackgrounds-empty',
      children: [
        jsx('div', { key: 'cards', className: 'DynamicBackgrounds-emptyCards', 'aria-hidden': 'true' },
          jsx('span', { key: 'a' }), jsx('span', { key: 'b' }), jsx('span', { key: 'c' })),
        jsx('div', { key: 'title', className: 'DynamicBackgrounds-emptyTitle' }, title),
        jsx('div', { key: 'hint', className: 'DynamicBackgrounds-emptyHint' }, hint),
        jsx('div', { key: 'actions', className: 'DynamicBackgrounds-emptyActions' },
          jsx('button', {
            type: 'button', className: onClear ? 'DynamicBackgrounds-confirmCancel' : 'DynamicBackgrounds-emptyButton', onClick: onClear || onAdd,
            children: onClear ? 'Clear search' : [
              jsx('svg', { key: 'i', width: 18, height: 18, viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true' }, jsx('path', { d: BAR_ICONS.plus })),
              jsx('span', { key: 't' }, 'Add images')
            ]
          }),
          onFullBackup ? jsx('button', {
            type: 'button', className: 'DynamicBackgrounds-fullBtn',
            onClick: event => onFullBackup(event.currentTarget)
          }, 'Restore a full backup') : null)
      ]
    });
  }

  function useHoverPreview(item) {
    const previewTimer = useRef(null);
    const cancel = () => {
      previewTimer.current && clearTimeout(previewTimer.current);
      previewTimer.current = null;
    };
    const start = () => {
      cancel();
      previewTimer.current = setTimeout(() => backgroundLayer.previewImage?.(item.src, item.category || FALLBACK_CATEGORY, item), 450);
    };
    const stop = () => {
      cancel();
      backgroundLayer.endPreview?.();
    };
    useEffect(() => stop, []);
    return { start, stop, cancel };
  }

  function useTileSorting(item, setImages) {
    const [dragging, setDragging] = useState(false);
    const [over, setOver] = useState(false);
    const handlers = {
      onDragStart: e => {
        setDragging(true);
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', String(item.id));
        e.dataTransfer.setData(KACHEL_ZIEHEN, String(item.id));
      },
      onDragEnd: () => setDragging(false),
      onDragOver: e => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        setOver(true);
      },
      onDragLeave: () => setOver(false),
      onDrop: e => {
        e.preventDefault();
        setOver(false);
        const vonId = parseInt(e.dataTransfer.getData(KACHEL_ZIEHEN), 10);
        if (!isNaN(vonId) && vonId !== item.id) {
          setImages(prev => {
            const von = prev.findIndex(img => img.id === vonId);
            const nach = prev.findIndex(img => img.id === item.id);
            if (von < 0 || nach < 0) return prev;
            const newItems = [...prev];
            const [movedItem] = newItems.splice(von, 1);
            newItems.splice(nach, 0, movedItem);
            return newItems.map((img, i) => img.order === i + 1 ? img : { ...img, order: i + 1 });
          });
          erfolge.ereignis('umsortiert');
        }
      }
    };
    return { dragging, over, handlers };
  }

  function animateRemoval(el, fertig) {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      try { watchReflow(el.parentElement.parentElement, el.parentElement); } catch (err) { }
      fertig();
    };
    if (!el || prefersReducedMotion()) return finish();
    try {
      el.style.pointerEvents = 'none';
      const anim = el.animate([
        { transform: 'rotate(0deg) translateY(0px)', opacity: 1, offset: 0 },
        { transform: 'rotate(-9deg) translateY(-8px)', opacity: 1, offset: 0.22, easing: 'cubic-bezier(0.55, 0, 0.9, 0.5)' },
        { transform: 'rotate(26deg) translateY(280px) scale(0.85)', opacity: 0, offset: 1 }
      ], { duration: 620, easing: 'ease-out', fill: 'forwards' });
      anim.onfinish = finish;
      setTimeout(finish, 900);
    } catch (err) { finish(); }
  }

  function popFavorite(tile, willBe) {
    if (prefersReducedMotion()) return;
    setTimeout(() => {
      try {
        const btn = tile?.querySelector('.DynamicBackgrounds-favoriteButton');
        const svg = btn?.querySelector('svg');
        if (!svg) return;
        svg.animate(willBe
          ? [{ transform: 'scale(0.4)' }, { transform: 'scale(1.55)', offset: 0.45 }, { transform: 'scale(0.92)', offset: 0.75 }, { transform: 'scale(1)' }]
          : [{ transform: 'scale(1)' }, { transform: 'scale(0.7)', offset: 0.5 }, { transform: 'scale(1)' }],
          { duration: willBe ? 480 : 220, easing: 'ease-out' });
        if (willBe) heartConfetti(btn, 8 + Math.floor(Math.random() * 5));
      } catch (err) { }
    }, 0);
  }

  function imageEditIcon(path, size = 16) {
    return jsx('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true' }, jsx('path', { d: path }));
  }

  function markImageMatch(text, pattern) {
    return !pattern ? text : text.split(pattern).map((part, i) => i % 2
      ? jsx('mark', { key: i, className: 'DynamicBackgrounds-hit' }, part) : part);
  }

  function ImageSearch({ searchRef, search, setSearch, clearSearch, closeSearch, gridRef }) {
    return jsx('div', { className: 'DynamicBackgrounds-searchBox', role: 'search' }, [
      jsx(Fragment, { key: 'icon' }, imageEditIcon(BAR_ICONS.search)),
      jsx('input', {
        key: 'input', ref: searchRef, type: 'text', 'aria-label': 'Search images', placeholder: 'Search images…',
        value: search, onChange: e => setSearch(e.target.value),
        onKeyDown: e => {
          if (e.key !== 'ArrowDown' || e.nativeEvent.isComposing) return;
          const first = gridRef.current?.querySelector('.DynamicBackgrounds-imageWrapper');
          if (!first) return;
          e.preventDefault();
          e.stopPropagation();
          first.focus();
        }
      }),
      jsx('button', {
        key: 'clear', type: 'button', className: 'DynamicBackgrounds-searchClose',
        'aria-label': search ? 'Clear search' : 'Close search', onClick: search ? clearSearch : closeSearch
      }, imageEditIcon(CLOSE_PATH))
    ]);
  }

  function useImageEditSave(item, saveEdit, closeEdit) {
    const pending = useRef(false);
    const mounted = useRef(false);
    const [busy, setBusy] = useState(false);
    const [failed, setFailed] = useState(false);
    useLayoutEffect(() => {
      mounted.current = true;
      return () => { mounted.current = false; };
    }, []);
    const save = async changes => {
      if (pending.current) return;
      pending.current = true;
      setBusy(true);
      setFailed(false);
      try {
        await saveEdit(item, changes);
        if (mounted.current) closeEdit();
      } catch (error) {
        console.error('[DynamicBackgrounds] Could not update the image:', error);
        if (mounted.current) setFailed(true);
      } finally {
        pending.current = false;
        if (mounted.current) setBusy(false);
      }
    };
    return { busy, failed, save, reset: () => setFailed(false) };
  }

  function ImageRename({ item, saveEdit, closeEdit }) {
    const [name, setName] = useState(() => bildName(item));
    const input = useRef(null);
    const note = useId();
    const { busy, failed, save, reset } = useImageEditSave(item, saveEdit, closeEdit);
    const extra = name.length - BILD_TITEL_MAX;
    useLayoutEffect(() => {
      input.current.focus();
      input.current.select();
    }, []);
    useEffect(() => {
      const onEscape = event => {
        if (event.key !== 'Escape' || event.isComposing || event.target?.closest?.('[role="menu"]') ||
            document.querySelector('.DynamicBackgrounds-confirm, .DynamicBackgrounds-emberEditor')) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        if (!busy) closeEdit();
      };
      window.addEventListener('keydown', onEscape, true);
      return () => window.removeEventListener('keydown', onEscape, true);
    }, [busy, closeEdit]);

    return jsx('form', {
      className: 'DynamicBackgrounds-rename', 'aria-label': 'Rename image',
      onSubmit: event => {
        event.preventDefault();
        if (extra <= 0) save({ titel: name.trim() === bildOriginalname(item) ? '' : name });
      }
    }, [
      jsx('input', {
        key: 'name', ref: input, type: 'text', 'aria-label': 'Image name', 'aria-describedby': note,
        'aria-invalid': extra > 0, className: 'DynamicBackgrounds-textInput' + (extra > 0 ? ' bad' : ''),
        value: name, readOnly: busy, onChange: event => { reset(); setName(event.target.value); },
        onKeyDown: event => { if (event.key === 'Enter' && event.nativeEvent.isComposing) event.preventDefault(); }
      }),
      jsx('p', {
        key: 'note', id: note, role: 'status', className: 'DynamicBackgrounds-fieldNote' + (extra > 0 || failed ? ' bad' : '')
      }, extra > 0 ? (extra === 1 ? 'One character too long.' : extra + ' characters too long.')
        : failed ? 'Not saved. The old name stays.' : 'Leave empty to use the file name.'),
      jsx('div', { key: 'buttons', className: 'DynamicBackgrounds-confirmButtons' }, [
        jsx('button', { key: 'save', type: 'submit', className: 'DynamicBackgrounds-save', disabled: busy || extra > 0 },
          busy ? 'Saving…' : failed ? 'Try again' : 'Save'),
        jsx('button', { key: 'cancel', type: 'button', className: 'DynamicBackgrounds-confirmCancel', disabled: busy, onClick: closeEdit }, 'Cancel')
      ]),
      name.length >= 100 ? jsx('span', { key: 'count', className: 'DynamicBackgrounds-renameCount' }, name.length + ' / ' + BILD_TITEL_MAX) : null
    ]);
  }

  function ImageFocusEditor({ item, settings, closeEdit, saveEdit }) {
    const dialog = useRef(null), cancel = useRef(null), stage = useRef(null);
    const titleId = useId(), hintId = useId();
    const [load, setLoad] = useState({ status: 'loading' });
    const [attempt, retry] = useState(0);
    const [draft, setDraft] = useState(() => ({ fokusX: item.fokusX, fokusY: item.fokusY, dunkel: item.dunkel }));
    const [brightness, setBrightness] = useState(item.hell);
    const { busy, failed, save, reset } = useImageEditSave(item, saveEdit, closeEdit);
    const autoDimming = settings.adjustment?.autoDimming === true;
    const general = bildWerte(null, settings);
    const values = bildWerte({ ...draft, hell: brightness }, settings);
    const ownFocus = imBereich(draft.fokusX, 100) || imBereich(draft.fokusY, 100);
    const ownDimming = imBereich(draft.dunkel, 1);
    const percent = value => Math.round(value * 100) + ' %';

    useLayoutEffect(() => {
      const element = dialog.current;
      element.showModal();
      cancel.current.focus();
      return () => element.close();
    }, []);
    useEffect(() => {
      let active = true;
      let url;
      setLoad({ status: 'loading' });
      (async () => {
        try {
          url = URL.createObjectURL(item.image);
          const image = new Image();
          image.src = url;
          await image.decode();
          if (!image.naturalWidth || !image.naturalHeight) throw new Error('Empty image.');
          if (active) setLoad({ status: 'ready', url, width: image.naturalWidth, height: image.naturalHeight });
        } catch (error) {
          if (active) setLoad({ status: 'error' });
        }
      })();
      return () => { active = false; if (url) URL.revokeObjectURL(url); };
    }, [item.image, attempt]);
    useEffect(() => {
      if (load.status === 'ready' && document.activeElement === cancel.current) stage.current?.focus();
    }, [load.status]);
    useEffect(() => {
      if (!autoDimming || load.status !== 'ready' || imBereich(item.hell, 1)) return;
      let active = true;
      bildHelligkeit(item.image).then(value => { if (active) setBrightness(value); })
        .catch(error => console.warn('[DynamicBackgrounds] Could not measure the image brightness:', error));
      return () => { active = false; };
    }, [item.image, item.hell, load.status, autoDimming]);

    const update = changes => {
      reset();
      setDraft(prev => ({ ...prev, ...changes }));
    };
    const moveHeart = (x, y) => update({ fokusX: begrenzeZahl(x, 0, 100, 50), fokusY: begrenzeZahl(y, 0, 100, 50) });
    const point = e => {
      const box = e.currentTarget.getBoundingClientRect();
      if (!box.width || !box.height || (e.detail === 0 && !e.clientX && !e.clientY)) return;
      const click = { x: (e.clientX - box.left) / box.width, y: (e.clientY - box.top) / box.height };
      const match = punktImBild(click, load, box, values.x, values.y);
      moveHeart(match.x * 100, match.y * 100);
    };
    const arrows = e => {
      const step = e.shiftKey ? 10 : 1;
      const offset = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
      if (!offset) return;
      e.preventDefault();
      e.stopPropagation();
      moveHeart(values.x + offset[0], values.y + offset[1]);
    };
    const button = (key, label, onClick, options = {}) => jsx('button', {
      key, type: 'button', className: 'DynamicBackgrounds-editButton' + (options.className || ''),
      disabled: options.disabled || busy, 'aria-label': options.ariaLabel, ref: options.ref, onClick
    }, label);
    const heading = (label, value, own, onClick) => jsx('div', { key: 'heading', className: 'DynamicBackgrounds-valueTop' }, [
      jsx('strong', { key: 'label' }, label),
      jsx('span', { key: 'value' }, own ? value : 'General · ' + value),
      button('reset', '↶  Use general', onClick, { className: ' small', ariaLabel: 'Use general ' + label.toLowerCase(), disabled: !own })
    ]);
    const cut = (label, ratio) => jsx('div', { key: label, className: 'DynamicBackgrounds-cutWrap', style: { '--ratio': ratio } }, [
      jsx('div', {
        key: 'preview', className: 'DynamicBackgrounds-cut', 'aria-hidden': 'true',
        style: { backgroundImage: `url("${load.url}")`, backgroundPosition: `${values.x}% ${values.y}%` }
      }, ['rail', 'line', 'composer'].map(key => jsx('i', { key, className: key }))),
      jsx('div', { key: 'label', className: 'DynamicBackgrounds-cutName' }, label)
    ]);
    const ready = load.status === 'ready';
    const unreadable = load.status === 'error';
    return jsx('dialog', {
      ref: dialog, className: 'DynamicBackgrounds-focusEditor', 'aria-labelledby': titleId,
      onCancel: e => { e.preventDefault(); if (!busy) closeEdit(); },
      onKeyDown: e => {
        if (e.key !== 'Escape') return;
        e.preventDefault();
        e.stopPropagation();
        if (!busy) closeEdit();
      },
      style: { '--dim': values.dunkel }
    }, [
      jsx('header', { key: 'head', className: 'DynamicBackgrounds-focusHead' }, [
        jsx('h2', { key: 'title', id: titleId }, 'Focus and dimming'),
        jsx('span', { key: 'name', title: bildName(item) }, bildName(item))
      ]),
      ready ? jsx('div', { key: 'layout', className: 'DynamicBackgrounds-focusLayout' }, [
        jsx('button', {
          key: 'stage', ref: stage, type: 'button', className: 'DynamicBackgrounds-focusStage',
          'aria-label': 'Focus point: ' + percent(values.x / 100) + ' across, ' + percent(values.y / 100) + ' down',
          'aria-describedby': hintId, onClick: point, onKeyDown: arrows, disabled: busy,
          style: { '--ratio': load.width / load.height }
        }, [
          jsx('img', { key: 'img', src: load.url, alt: '', draggable: false }),
          jsx('span', {
            key: 'point', className: 'DynamicBackgrounds-focusPoint', 'aria-hidden': 'true',
            style: { left: values.x + '%', top: values.y + '%' }
          }, imageEditIcon(HEART_PATH, 30))
        ]),
        jsx('aside', { key: 'side', className: 'DynamicBackgrounds-focusSide' }, [
          jsx('h3', { key: 'title' }, 'How Discord will crop it'),
          cut('Ultrawide window', 3),
          jsx('div', { key: 'cuts', className: 'DynamicBackgrounds-cuts' }, [cut('Normal window', 1.6), cut('Narrow window', 0.72)]),
          jsx('div', { key: 'focus', className: 'DynamicBackgrounds-valueCard' }, [
            heading('Focus', percent(values.x / 100) + ' · ' + percent(values.y / 100), ownFocus, () => update({ fokusX: undefined, fokusY: undefined })),
            jsx('p', { key: 'hint', id: hintId, className: 'DynamicBackgrounds-fieldNote' }, 'Click on what must stay visible, or move the heart with the arrow keys.')
          ]),
          jsx('div', { key: 'dimming', className: 'DynamicBackgrounds-valueCard' }, [
            heading('Dimming', percent(values.dunkel), ownDimming, () => update({ dunkel: undefined })),
            jsx('input', {
              key: 'range', type: 'range', className: 'DynamicBackgrounds-range', 'aria-label': 'Dimming',
              'aria-valuetext': percent(values.dunkel), min: 0, max: 100, step: 1, value: Math.round(values.dunkel * 100),
              disabled: busy, style: { '--fill': values.dunkel * 100 + '%' },
              onChange: e => update({ dunkel: Number(e.target.value) / 100 })
            }),
            jsx('p', { key: 'hint', className: 'DynamicBackgrounds-fieldNote' },
              'General setting: ' + percent(general.dunkel) + (autoDimming ? ' and automatic dimming.' : '.'))
          ])
        ])
      ]) : jsx('div', { key: 'placeholder', className: 'DynamicBackgrounds-focusPlaceholder' + (unreadable ? ' bad' : '') },
        imageEditIcon(unreadable ? TILE_WARNING_PATH : BAR_ICONS.addImage, 28)),
      jsx('footer', { key: 'footer', className: 'DynamicBackgrounds-focusBar' }, [
        jsx('span', { key: 'status', role: failed || unreadable ? 'alert' : 'status', className: 'DynamicBackgrounds-fieldNote' + (failed || unreadable ? ' bad' : '') },
          unreadable ? 'This image can’t be opened. Its focus and dimming stay as they were.'
          : failed ? 'Couldn’t save the focus. Your settings are still here. Discord shows the old version.'
          : ready ? 'Only this image changes. The preview is live, Discord follows when you save.' : 'Loading image…'),
        button('cancel', unreadable ? 'Close' : 'Cancel', closeEdit, { ref: cancel }),
        button('save', unreadable || failed ? 'Try again' : busy ? 'Saving…' : 'Save',
          unreadable ? () => { setLoad({ status: 'loading' }); retry(n => n + 1); } : () => save(draft),
          { className: ' primary', disabled: !ready && !unreadable })
      ])
    ]);
  }
  const TILE_WARNING_PATH = 'M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z';

  const ImageTile = memo(function ImageTile({ item, isCurrent, setImages, onMenu, searching, searchPattern, renaming, closeEdit, saveEdit }) {
    const [ready] = useState(() => Boolean(item._thumbObjectURL));
    const [url, setUrl] = useState(() => ensureThumbURL(item));
    const [status, setStatus] = useState(() => (!url ? 'error' : ready ? 'loaded' : 'loading'));
    const [confirming, setConfirming] = useState(false);
    const tileRef = useRef(null);
    const cancelRef = useRef(null);
    const retriedRef = useRef(false);
    const removingRef = useRef(false);
    const latestRef = useRef(null);
    latestRef.current = { item, isCurrent, setImages };

    const preview = useHoverPreview(item);
    const sorting = useTileSorting(item, setImages);
    const sortable = !searching && !renaming && !confirming;
    const name = bildName(item), original = bildOriginalname(item), category = bildKategorie(item);
    const incomplete = !item.width || !item.height;

    useEffect(() => {
      if (!incomplete || !item.image) return;
      const id = item.id;
      const failed = (error) => console.warn('Could not read image size', error);
      try {
        if (!item.src) setObjectURL(item, item.image);
      } catch (error) {
        failed(error);
        return;
      }
      messeBild(item.src).then((size) => {
        if (!size) return;
        const { width, height } = size;
        latestRef.current.setImages((list) => {
          if (!list.some((entry) => entry.id === id)) return list;
          return list.map((entry) => (entry.id === id ? { ...entry, width, height } : entry));
        });
      }, failed);
    }, [item.id, incomplete]);

    const closeConfirm = () => {
      setConfirming(false);
      tileRef.current.focus();
    };

    useEffect(() => {
      if (!confirming) return;
      cancelRef.current.focus();

      const onKeyDown = (event) => {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        event.stopImmediatePropagation();
        if (!removingRef.current) closeConfirm();
      };
      const onMouseDown = (event) => {
        if (removingRef.current || tileRef.current.contains(event.target)) return;
        setConfirming(false);
      };

      window.addEventListener('keydown', onKeyDown, true);
      window.addEventListener('mousedown', onMouseDown, true);
      return () => {
        window.removeEventListener('keydown', onKeyDown, true);
        window.removeEventListener('mousedown', onMouseDown, true);
      };
    }, [confirming]);

    const handleError = () => {
      if (retriedRef.current || !item.image) {
        setStatus('error');
        return;
      }
      retriedRef.current = true;
      try {
        setObjectURL(item, item.image);
      } catch (error) {
        console.warn('Could not recreate image address', error);
        setStatus('error');
        return;
      }
      setStatus(item.src ? 'loading' : 'error');
      setUrl(item.src);
    };

    const switchToThis = () => {
      if (confirming) return;
      preview.cancel();
      if (wechsleBild(item.id)) steuerung.melde('klick');
    };

    const toggleFavorite = (event) => {
      event?.stopPropagation();
      const id = item.id;
      setImages((list) => list.map((entry) => (entry.id === id ? { ...entry, favorite: !entry.favorite } : entry)));
      popFavorite(tileRef.current, !item.favorite);
    };

    const askDelete = (event) => {
      event?.stopPropagation();
      preview.cancel();
      setConfirming(true);
    };

    const remove = () => {
      const current = latestRef.current;
      const id = current.item.id;
      speicher.loesche([id]);
      clearObjectURL(current.item);
      erfolge.ereignis('geloescht');
      if (current.isCurrent) backgroundLayer.removeImage();
      current.setImages((list) => (list.some((entry) => entry.id === id) ? list.filter((entry) => entry.id !== id) : list));
    };

    const confirmDelete = () => {
      if (removingRef.current) return;
      removingRef.current = true;
      animateRemoval(tileRef.current, remove);
    };

    const className = [
      'DynamicBackgrounds-imageWrapper',
      isCurrent && 'selected',
      confirming && 'confirming',
      sorting.dragging && 'dragging',
      sorting.over && 'drag-over',
    ].filter(Boolean).join(' ');

    const tile = jsx(runtime.nativeUI.FocusRing, { key: 'tile' }, jsx('div', {
      ...(sortable ? sorting.handlers : null),
      ref: tileRef,
      className,
      'data-img-id': item.id,
      tabIndex: 0,
      role: 'button',
      'aria-label': [name, searching && category, isCurrent && 'current background'].filter(Boolean).join(', '),
      draggable: sortable,
      onClick: (event) => {
        if (!renaming && !event.target.closest('button, [role="alertdialog"]')) switchToThis();
      },
      onKeyDown: (event) => {
        if (!renaming && event.key === 'Enter' && !event.repeat && event.target === event.currentTarget) switchToThis();
      },
      onContextMenu: (event) => {
        if (renaming || confirming) return;
        preview.stop();
        return onMenu(event, item);
      },
      onMouseEnter: () => {
        if (!confirming && !renaming) preview.start();
      },
      onMouseLeave: (event) => {
        preview.stop();
        tileTilt.onMouseLeave(event);
      },
      onMouseMove: (event) => { if (!renaming) tileTilt.onMouseMove(event); },
    },
    status !== 'error' && url ? jsx('img', {
      key: url,
      className: !ready && status === 'loaded' ? 'DynamicBackgrounds-image late' : 'DynamicBackgrounds-image',
      src: url,
      alt: '',
      draggable: false,
      onLoad: () => setStatus('loaded'),
      onError: handleError,
    }) : null,
    status === 'loading' ? jsx('div', { key: 'skeleton', className: 'DynamicBackgrounds-imageSkeleton' }) : null,
    status === 'error' ? jsx('div', { key: 'error', className: 'DynamicBackgrounds-imageError' },
      jsx('svg', { viewBox: '0 0 24 24', width: 24, height: 24, fill: 'currentColor', 'aria-hidden': true },
        jsx('path', { d: TILE_WARNING_PATH })),
      jsx('span', null, 'Could not load image')) : null,
    jsx('div', { key: 'data', className: 'DynamicBackgrounds-imageData' },
      imagePills(item).map((text, index) => jsx('span', { key: index }, text))),
    isCurrent ? jsx('div', { key: 'now', className: 'DynamicBackgrounds-nowBadge' }, 'Now') : null,
    imBereich(item.fokusX, 100) || imBereich(item.fokusY, 100) || imBereich(item.dunkel, 1)
      ? jsx('span', { key: 'own', className: 'DynamicBackgrounds-ownMark' },
        imageEditIcon(HEART_PATH, 12), imBereich(item.fokusX, 100) || imBereich(item.fokusY, 100) ? 'Own focus' : 'Own dimming') : null,
    renaming ? jsx(ImageRename, { key: 'rename', item, saveEdit, closeEdit }) : null,
    jsx(IconButton, {
      key: 'favorite',
      label: item.favorite ? 'Remove favorite' : 'Mark as favorite',
      path: item.favorite ? HEART_PATH : HEART_OUTLINE_PATH,
      size: 16,
      className: item.favorite ? 'DynamicBackgrounds-favoriteButton active' : 'DynamicBackgrounds-favoriteButton',
      position: 'top',
      focusRing: true,
      onClick: toggleFavorite,
    }),
    jsx(IconButton, {
      key: 'delete',
      label: 'Delete image',
      path: CLOSE_PATH,
      size: 16,
      className: 'DynamicBackgrounds-deleteButton',
      position: 'top',
      focusRing: true,
      onClick: askDelete,
    }),
    confirming ? jsx('div', { key: 'confirm', className: 'DynamicBackgrounds-confirm', role: 'alertdialog', 'aria-label': 'Delete this image?' },
      jsx('span', { className: 'DynamicBackgrounds-confirmText' }, 'Delete this image?'),
      jsx('div', { className: 'DynamicBackgrounds-confirmButtons' },
        jsx('button', { type: 'button', className: 'DynamicBackgrounds-confirmDelete', onClick: confirmDelete }, 'Delete'),
        jsx('button', {
          type: 'button',
          ref: cancelRef,
          className: 'DynamicBackgrounds-confirmCancel',
          onClick: () => {
            if (!removingRef.current) closeConfirm();
          },
        }, 'Cancel'))) : null));
    const originalMatch = searchPattern && original !== name && searchPattern.test(original) && !searchPattern.test(name);
    return jsx('div', { className: 'DynamicBackgrounds-figure' }, [
      tile,
      jsx('div', { key: 'caption', className: 'DynamicBackgrounds-figureName' }, [
        jsx('b', { key: 'name', title: name }, markImageMatch(name, searchPattern)),
        searching ? jsx('span', { key: 'category', title: category }, markImageMatch(category, searchPattern)) : null
      ]),
      originalMatch ? jsx('span', { key: 'original', className: 'DynamicBackgrounds-figureOriginal', title: original }, markImageMatch(original, searchPattern)) : null
    ]);
  });

  function merkeAuswahl(id) {
    if (offenerManager && !offenerManager.istGeladen()) return;

    if (!offenerManager) {
      if (runtime._cachedImages) speicher.schreiben(() => runtime._cachedImages);
      return;
    }

    offenerManager.setImages((list) => {
      if (!list.some((entry) => entry.id === id)) return list;
      let changed = false;
      const next = list.map((entry) => {
        const selected = entry.id === id;
        if (Boolean(entry.selected) === selected) return entry;
        changed = true;
        return { ...entry, selected };
      });
      return changed ? next : list;
    });
  }

  function messeBild(url) {
    return new Promise(resolve => {
      const img = new Image();
      img.onload = () => resolve({ width: img.width, height: img.height });
      img.onerror = () => resolve(null);
      img.src = url;
    });
  }

  async function istBilddatei(datei) {
    if (!datei) return false;
    if (typeof datei.type === 'string' && datei.type.startsWith('image/')) return true;
    try {
      return !!detectImageType(new Uint8Array(await datei.slice(0, IMAGE_HEAD_BYTES).arrayBuffer()));
    } catch (e) {
      return false;
    }
  }

  async function importImage(blob, optionen = {}) {
    const { herkunft, ...extra } = optionen;
    const epoche = vollImportEpoche;
    if (vollImportBlockiert(epoche) || !(blob instanceof Blob)) return false;
    const optimized = await optimizeNewUpload(blob, blob.name);
    if (optimized !== blob && !extra.origHash) extra.origHash = await bildHash(blob);
    const thumb = await makeThumb(optimized);
    const url = URL.createObjectURL(optimized);
    const mass = await messeBild(url);
    if (!mass || vollImportBlockiert(epoche)) { URL.revokeObjectURL(url); return false; }
    const offen = !!offenerManager;
    const felder = { image: optimized, thumb, width: mass.width, height: mass.height, selected: false, src: offen ? url : null, category: FALLBACK_CATEGORY, ...extra, uid: neueBildUid() };
    if (offen) felder._bgObjectURL = url; else URL.revokeObjectURL(url);
    // Die id erst im Updater vergeben, damit gleichzeitige Aufnahmen verschiedene bekommen.
    const angenommen = sammlungAendern(prev => [...prev, { ...felder, id: Math.max(naechsteId(prev), speicher.naechsteNachGeloeschten()), order: naechsteReihenfolge(prev) }]);
    if (!angenommen && offen) URL.revokeObjectURL(url);
    if (angenommen) erfolge.hinzugefuegt(herkunft);
    return angenommen;
  }

  async function istZipDublette(images, category, hash, size, name) {
    for (const item of images) {
      if ((item.category || FALLBACK_CATEGORY) !== category) continue;
      if (item.origHash === hash || (!item.origHash && item.origSize === size && item.origName === name)) return true;
      if (item.image?.size === size && await bildHash(item.image) === hash) return true;
    }
    return false;
  }

  function reportRejected(names, single, several) {
    if (!names.length) return;
    const text = names.length === 1 ? `"${names[0]}" ${single}` : `${names.length} ${several}`;
    UI.showToast(text, { type: "error" });
  }

  function nameFromAddress(address) {
    if (!/^https?:/i.test(address)) return "image";
    try {
      const segment = new URL(address).pathname.split("/").pop();
      return decodeURIComponent(segment) || "image";
    } catch {
      return "image";
    }
  }

  async function fileFromBytes(source, name) {
    const head = new Uint8Array(await source.slice(0, IMAGE_HEAD_BYTES).arrayBuffer());
    return new File([source], name, { type: detectImageType(head) || "" });
  }

  async function downloadImage(address) {
    try {
      const response = await fetch(address);
      if (!response.ok) {
        UI.showToast(`Could not load the image (HTTP ${response.status}).`, { type: "error" });
        return null;
      }
      return await fileFromBytes(await response.blob(), nameFromAddress(address));
    } catch (error) {
      console.error("[DynamicBackgrounds] Could not load the image", error);
      UI.showToast("Could not load the image.", { type: "error" });
      return null;
    }
  }

  function droppedAddress(transfer) {
    const text = transfer.getData("text/uri-list") || transfer.getData("text/plain") || "";
    const line = text.split(/\r?\n/).map(entry => entry.trim()).find(entry => entry && !entry.startsWith("#"));
    return line && /^(https?:|blob:|data:image\/)/i.test(line) ? line : "";
  }

  function useUploader(currentCategory) {
    const queue = useRef(Promise.resolve());

    const addFile = useCallback((datei, angaben) => importImage(datei, {
      category: currentCategory || FALLBACK_CATEGORY,
      ...angaben
    }), [currentCategory]);

    const enqueue = useCallback(job => {
      const epoche = vollImportEpoche;
      if (vollImportBlockiert(epoche)) return Promise.resolve();
      queue.current = queue.current
        .then(() => { if (!vollImportBlockiert(epoche)) return job(epoche); })
        .catch(error => console.error("[DynamicBackgrounds] Adding images failed", error));
      return queue.current;
    }, []);

    const receive = useCallback(async (entries, angaben, epoche) => {
      const notImages = [];
      const unreadable = [];
      for (const { name, open } of entries) {
        try {
          const file = await open();
          const istBild = await istBilddatei(file);
          if (vollImportBlockiert(epoche)) return;
          if (!istBild) notImages.push(name);
          else if (!await addFile(file, angaben)) unreadable.push(name);
        } catch (error) {
          console.error(`[DynamicBackgrounds] Could not read ${name}`, error);
          unreadable.push(name);
        }
      }
      reportRejected(notImages, "is not an image.", "files are not images.");
      reportRejected(unreadable, "could not be read.", "files could not be read.");
    }, [addFile]);

    const receiveFiles = useCallback((files, angaben) => {
      const entries = files.map(file => ({ name: file.name, open: () => file }));
      return enqueue(epoche => receive(entries, angaben, epoche));
    }, [enqueue, receive]);

    const openDialog = useCallback(async () => {
      const epoche = vollImportEpoche;
      if (vollImportBlockiert(epoche)) return;
      let picked;
      try {
        picked = await DiscordNative.fileManager.openFiles({
          properties: ["openFile", "multiSelections"],
          filters: UPLOAD_FILTERS
        });
      } catch (error) {
        console.error("[DynamicBackgrounds] File dialog failed", error);
        UI.showToast("Could not open the file dialog.", { type: "error" });
        return;
      }
      if (vollImportBlockiert(epoche)) return;
      const entries = picked.map(({ filename, data }) => {
        const name = filename.split(/[\\/]/).pop();
        return { name, open: () => fileFromBytes(new Blob([data]), name) };
      });
      return enqueue(aktuell => receive(entries, undefined, aktuell));
    }, [enqueue, receive]);

    const takeDrop = useCallback(event => {
      const transfer = event.dataTransfer;
      // Sofort kopieren, nach dem Ereignis ist die Liste leer.
      const files = Array.from(transfer.files);
      if (files.length) return receiveFiles(files, { herkunft: "drop" });

      const address = droppedAddress(transfer);
      if (!address) return;
      return enqueue(async epoche => {
        const file = await downloadImage(address);
        if (file) await receive([{ name: file.name, open: () => file }], { herkunft: "drop" }, epoche);
      });
    }, [enqueue, receive, receiveFiles]);

    const takePaste = useCallback(event => {
      const file = event.clipboardData.files[0];
      if (file) return receiveFiles([file], { herkunft: "paste" });
    }, [receiveFiles]);

    return useMemo(
      () => ({ openDialog, takeDrop, takePaste, addFile }),
      [openDialog, takeDrop, takePaste, addFile]
    );
  }

  const BAR_ICONS = {
    search: 'M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z',
    plus: 'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6z',
    addImage: 'M19 7v2.99s-1.99.01-2 0V7h-3s.01-1.99 0-2h3V2h2v3h3v2zm-3 4V8h-3V5H5c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2v-8zM5 19l3-4 2 3 3-4 4 5z',
    back: 'M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20z',
    trash: 'M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z',
    folder: 'M10 4H2v16h20V6H12l-2-2z',
    chevron: 'M7 10l5 5 5-5z',
    chevronRight: 'M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z',
    newFolder: 'M20 6h-8l-2-2H4c-1.11 0-1.99.89-1.99 2L2 18c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V8c0-1.11-.89-2-2-2zm-1 8h-3v3h-2v-3h-3v-2h3V9h2v3h3v2z',
    download: 'M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z',
    upload: 'M9 16h6v-6h4l-7-7-7 7h4zm-4 2h14v2H5z',
    restore: 'M13 3a9 9 0 00-9 9H1l3.89 3.89.07.14L9 12H6c0-3.87 3.13-7 7-7s7 3.13 7 7-3.13 7-7 7c-1.93 0-3.68-.79-4.94-2.06l-1.42 1.42A8.954 8.954 0 0013 21a9 9 0 000-18zm-1 5v5l4.28 2.54.72-1.21-3.5-2.08V8H12z',
    folderOpen: 'M20 6h-8l-2-2H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm0 12H4V8h16v10z',
    starOff: 'M22 9.24l-7.19-.62L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21 12 17.27 18.18 21l-1.63-7.03L22 9.24zM12 15.4l-3.76 2.27 1-4.28-3.32-2.88 4.38-.38L12 6.1l1.71 4.04 4.38.38-3.32 2.88 1 4.28L12 15.4z',
    storage: 'M2 20h20v-4H2v4zm2-3h2v2H4v-2zM2 4v4h20V4H2zm4 3H4V5h2v2zm-4 7h20v-4H2v4zm2-3h2v2H4v-2z',
    reset: 'M12.5 8c-2.65 0-5.05.99-6.9 2.6L2 7v9h9l-3.62-3.62c1.39-1.16 3.16-1.88 5.12-1.88 3.54 0 6.55 2.31 7.6 5.5l2.37-.78C21.08 11.03 17.15 8 12.5 8z',
    check: 'M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z',
    trophy: 'M19 5h-2V3H7v2H5c-1.1 0-2 .9-2 2v1c0 2.55 1.92 4.63 4.39 4.94.63 1.5 1.98 2.63 3.61 2.96V19H7v2h10v-2h-4v-3.1c1.63-.33 2.98-1.46 3.61-2.96C19.08 12.63 21 10.55 21 8V7c0-1.1-.9-2-2-2zM5 8V7h2v3.82C5.84 10.4 5 9.3 5 8zm14 0c0 1.3-.84 2.4-2 2.82V7h2v1z',
    lock: 'M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z',
    gift: 'M20 6h-2.18c.11-.31.18-.65.18-1 0-1.66-1.34-3-3-3-1.05 0-1.96.54-2.5 1.35l-.5.67-.5-.68C10.96 2.54 10.05 2 9 2 7.34 2 6 3.34 6 5c0 .35.07.69.18 1H4c-1.11 0-1.99.89-1.99 2L2 19c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V8c0-1.11-.89-2-2-2zm-5-2c.55 0 1 .45 1 1s-.45 1-1 1-1-.45-1-1 .45-1 1-1zM9 4c.55 0 1 .45 1 1s-.45 1-1 1-1-.45-1-1 .45-1 1-1zm11 15H4v-2h16v2zm0-5H4V8h5.08L7 10.83 8.62 12 11 8.76l1-1.36 1 1.36L15.38 12 17 10.83 14.92 8h5.08v6z',
    star: 'M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z',
    gear: 'M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6'
  };

  function DropOverlay({ active, category }) {
    return jsx('div', { className: 'DynamicBackgrounds-dropOverlay' + (active ? ' on' : ''), 'aria-hidden': 'true' }, [
      jsx('svg', { key: 'frame', className: 'DynamicBackgrounds-dropFrame' },
        jsx('rect', { x: 1.5, y: 1.5, rx: 22, ry: 22 })),
      jsx('div', { key: 'msg', className: 'DynamicBackgrounds-dropMsg' }, [
        jsx('svg', { key: 'plus', className: 'DynamicBackgrounds-dropPlus', width: 64, height: 64, viewBox: '0 0 24 24', fill: 'currentColor' },
          jsx('path', { d: BAR_ICONS.plus })),
        jsx('div', { key: 't', className: 'DynamicBackgrounds-dropText' }, 'Drop to add to ' + category)
      ])
    ]);
  }

  function ActionMenu({ items, onClose, wrapRef }) {
    const [stufe, setStufe] = useState(null);
    const [grenze, setGrenze] = useState(null);
    const menuRef = useRef(null);
    const closeRef = useRef(onClose);
    closeRef.current = onClose;

    useLayoutEffect(() => {
      const wrap = wrapRef.current;
      if (!wrap) return;
      const rahmen = (wrap.closest('.DynamicBackgrounds-popoutWrap') || document.documentElement).getBoundingClientRect();
      const knopf = wrap.getBoundingClientRect();
      setGrenze({
        maxHeight: Math.max(160, Math.min(rahmen.bottom, window.innerHeight) - knopf.bottom - 20),
        maxWidth: Math.max(200, Math.min(340, knopf.right - Math.max(rahmen.left, 0) - 8))
      });
    }, [stufe]);

    useEffect(() => {
      menuRef.current?.querySelector('[role="menuitem"]:not([aria-disabled="true"])')?.focus();
    }, [stufe]);

    useEffect(() => {
      const aussen = e => { if (!wrapRef.current?.contains(e.target)) closeRef.current(false); };
      const taste = e => {
        if (e.key !== 'Escape') return;
        e.preventDefault();
        e.stopPropagation();
        closeRef.current(true);
      };
      document.addEventListener('mousedown', aussen, true);
      document.addEventListener('keydown', taste, true);
      return () => {
        document.removeEventListener('mousedown', aussen, true);
        document.removeEventListener('keydown', taste, true);
      };
    }, []);

    const onKeyDown = e => {
      const liste = Array.from(menuRef.current?.querySelectorAll('[role="menuitem"]:not([aria-disabled="true"])') || []);
      if (e.key === 'Tab') { closeRef.current(false); return; }
      if (!liste.length) return;
      const i = liste.indexOf(document.activeElement);
      let ziel = null;
      if (e.key === 'ArrowDown') ziel = liste[(i + 1) % liste.length];
      else if (e.key === 'ArrowUp') ziel = liste[(i - 1 + liste.length) % liste.length];
      else if (e.key === 'Home') ziel = liste[0];
      else if (e.key === 'End') ziel = liste[liste.length - 1];
      else if (e.key === 'ArrowRight' && document.activeElement?.getAttribute('aria-haspopup')) document.activeElement.click();
      else if (e.key === 'ArrowLeft' && stufe !== null) setStufe(null);
      else return;
      e.preventDefault();
      e.stopPropagation();
      ziel?.focus();
    };

    const eintraege = stufe === null ? items
      : [{ label: 'Back', icon: BAR_ICONS.back, zurueck: true }, { type: 'separator' }, ...(items[stufe]?.items || [])];
    const symbol = (pfad, key) => jsx('svg', { key, className: 'DynamicBackgrounds-moreIcon', width: 18, height: 18, viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true' }, jsx('path', { d: pfad }));
    return jsx('div', {
      ref: menuRef,
      role: 'menu',
      'aria-label': stufe === null ? 'More actions' : items[stufe]?.label,
      tabIndex: -1,
      className: 'DynamicBackgrounds-moreMenu',
      style: grenze || undefined,
      onKeyDown
    }, eintraege.map((it, i) => {
      if (it.type === 'separator') return jsx('div', { key: i, role: 'separator', className: 'DynamicBackgrounds-moreSep' });
      const untermenue = it.type === 'submenu';
      return jsx('button', {
        key: i,
        type: 'button',
        role: 'menuitem',
        tabIndex: -1,
        'aria-disabled': !!it.disabled,
        'aria-haspopup': untermenue ? 'menu' : undefined,
        className: 'DynamicBackgrounds-moreItem' + (it.danger ? ' danger' : '') + (it.disabled ? ' disabled' : ''),
        onClick: () => {
          if (it.disabled) return;
          if (it.zurueck) return setStufe(null);
          if (untermenue) return setStufe(i);
          closeRef.current(true);
          it.action && it.action();
        },
        children: [
          it.icon ? symbol(it.icon, 'i') : jsx('span', { key: 'i', className: 'DynamicBackgrounds-moreIcon' }),
          jsx('span', { key: 't', className: 'DynamicBackgrounds-moreText' }, it.label),
          untermenue ? symbol(BAR_ICONS.chevronRight, 'c') : null
        ]
      });
    }));
  }

  function SegmentSwitch({ label, value, onChange, options }) {
    const pos = options.findIndex(o => o.value === value);
    return jsx('div', { className: 'DynamicBackgrounds-seg', role: 'radiogroup', 'aria-label': label, 'data-pos': Math.max(0, pos) }, [
      jsx('span', { key: 'thumb', className: 'DynamicBackgrounds-segThumb', 'aria-hidden': 'true' }),
      ...options.map(o => jsx(runtime.nativeUI.Tooltip, {
        key: String(o.value),
        spacing: 8, position: 'bottom', color: 'primary', hideOnClick: true,
        text: o.tooltip,
        children: ({ onContextMenu, ...tip }) => jsx('button', {
          ...tip,
          type: 'button',
          role: 'radio',
          'aria-checked': o.value === value,
          className: 'DynamicBackgrounds-segBtn' + (o.value === value ? ' on' : ''),
          onClick: () => o.value !== value && onChange(o.value),
          children: [
            o.icon ? jsx('svg', { key: 'i', width: 14, height: 14, viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true', children: jsx('path', { d: o.icon }) }) : null,
            jsx('span', { key: 't' }, o.label)
          ]
        })
      }))
    ]);
  }

  function CategoryQuickButton({ categories, value, onChange }) {
    const [open, setOpen] = useState(false);
    const btnRef = useRef();
    const selected = value || [];
    useEffect(() => {
      if (!open) return;
      function handle(e) {
        if (!btnRef.current?.parentElement.contains(e.target)) setOpen(false);
      }
      document.addEventListener('mousedown', handle);
      return () => document.removeEventListener('mousedown', handle);
    }, [open]);
    const labelText = selected.length === 1 ? selected[0] : (selected.length ? selected.length + ' categories' : 'All categories');
    const item = (key, text, on, onClick) => jsx('div', {
      key,
      role: 'option',
      'aria-selected': on,
      tabIndex: 0,
      className: 'DynamicBackgrounds-quickMenuItem' + (on ? ' on' : ''),
      onClick,
      onKeyDown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); } },
      children: [
        jsx('span', { key: 't', className: 'DynamicBackgrounds-quickMenuText' }, text),
        jsx('svg', { key: 'c', className: 'DynamicBackgrounds-quickCheck', width: 16, height: 16, viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true', children: jsx('path', { d: BAR_ICONS.check }) })
      ]
    });
    return jsx('div', { className: 'DynamicBackgrounds-quickWrap' }, [
      jsx(runtime.nativeUI.Tooltip, {
        key: 'field',
        spacing: 8, position: 'bottom', color: 'primary', hideOnClick: true,
        text: selected.length ? `Slideshow categories: ${selected.join(', ')}` : 'Choose which categories the slideshow uses',
        children: ({ onContextMenu, ...tip }) => jsx('button', {
          ...tip,
          ref: btnRef,
          type: 'button',
          'aria-haspopup': 'listbox',
          'aria-expanded': open,
          className: 'DynamicBackgrounds-field' + (open ? ' open' : '') + (selected.length ? ' filtered' : ''),
          onClick: () => setOpen(o => !o),
          children: [
            jsx('svg', { key: 'i', className: 'DynamicBackgrounds-fieldIcon', width: 18, height: 18, viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true', children: jsx('path', { d: BAR_ICONS.folder }) }),
            jsx('span', { key: 't', className: 'DynamicBackgrounds-fieldText' }, labelText),
            jsx('svg', { key: 'v', className: 'DynamicBackgrounds-fieldArrow', width: 18, height: 18, viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true', children: jsx('path', { d: BAR_ICONS.chevron }) })
          ]
        })
      }),
      open && jsx('div', {
        key: 'menu',
        role: 'listbox',
        className: 'DynamicBackgrounds-quickMenu',
        children: [
          item('all', 'All categories', selected.length === 0, () => { onChange([]); setOpen(false); }),
          ...categories.map(cat => item(cat, cat, selected.includes(cat), () => {
            const next = selected.includes(cat) ? selected.filter(c => c !== cat) : [...selected, cat];
            onChange(next);
            setOpen(false);
          }))
        ]
      })
    ]);
  }

  const TOOLBAR_ICON_PATH = 'M7 2H19a3 3 0 0 1 3 3V17a1 1 0 0 1-2 0V5a1 1 0 0 0-1-1H7a1 1 0 0 1 0-2Z'
    + 'M5 6H15a3 3 0 0 1 3 3V19a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3ZM10.5 9.5C11 11.5 14 12.6 14 15.5C14 17.7 12.2 19 10 19C7.8 19 6 17.6 6 15.5C6 14 6.8 13 7.8 12.2C7.9 13.2 8.4 13.8 9.1 14C8.8 12.2 9.4 10.6 10.5 9.5Z';

  const CLOSE_DELAY = 200;
  const POPOUT_PLACEMENT = { position: 'bottom', align: 'right', spacing: 8, autoInvert: false, animation: '1' };

  function joinClasses(...names) {
    return names.filter(Boolean).join(' ');
  }

  function mergeHandlers(first, second) {
    const merged = { ...first, ...second };
    for (const name of Object.keys(first)) {
      if (!name.startsWith('on') || typeof first[name] !== 'function' || typeof second[name] !== 'function') continue;
      merged[name] = (event) => {
        first[name](event);
        second[name](event);
      };
    }
    return merged;
  }

  function IconButton(props) {
    const {
      label, tooltip, path, size, className, position, focusRing, extra,
      buttonRef, showTooltip, iconClassName, fillRule, ...rest
    } = props;
    const { Tooltip, FocusRing } = runtime.nativeUI;

    return jsx(Tooltip, {
      text: tooltip || label,
      position: position || 'bottom',
      color: 'primary',
      spacing: 8,
      hideOnClick: true,
      shouldShow: showTooltip !== false
    }, (triggerProps) => {
      const { onContextMenu, className: triggerClass, ...trigger } = triggerProps;
      const attributes = {
        ...mergeHandlers(trigger, rest),
        type: 'button',
        className: joinClasses(triggerClass, className),
        'aria-label': label
      };
      if (buttonRef) attributes.ref = buttonRef;

      const button = jsx('button', attributes,
        jsx('svg', {
          className: iconClassName,
          width: size,
          height: size,
          viewBox: '0 0 24 24',
          fill: 'currentColor',
          'aria-hidden': true,
          focusable: 'false'
        }, jsx('path', { d: path, fillRule })),
        extra);

      return focusRing ? jsx(FocusRing, null, button) : button;
    });
  }

  function HeadButton(props) {
    const { icon, size, className, ...rest } = props;
    return jsx(IconButton, {
      ...rest,
      path: HEAD_ICONS[icon],
      size: size || 18,
      className: joinClasses('DynamicBackgrounds-headBtn', className),
      focusRing: false
    });
  }

  function BarButton(props) {
    const { badge, sub, className, ...rest } = props;
    const hasBadge = badge !== undefined && badge !== null && badge !== '';
    return jsx(IconButton, {
      ...rest,
      size: 20,
      className: joinClasses('DynamicBackgrounds-barBtn', className),
      focusRing: false,
      extra: [
        hasBadge ? jsx('span', { key: 'badge', className: 'DynamicBackgrounds-barBadge', 'aria-hidden': true }, badge) : null,
        sub ? jsx('span', { key: 'sub', className: 'DynamicBackgrounds-barSub', 'aria-hidden': true }, sub) : null
      ]
    });
  }

  function ToolbarEntry() {
    const [open, setOpen] = useState(false);
    const buttonRef = useRef(null);
    const closeTimer = useRef(null);

    const close = useCallback(() => {
      if (closeTimer.current !== null) return;
      const frame = document.querySelector('.DynamicBackgrounds-popoutWrap');
      if (!frame || prefersReducedMotion()) {
        setOpen(false);
        return;
      }
      frame.classList.add('closing');
      closeTimer.current = setTimeout(() => {
        closeTimer.current = null;
        setOpen(false);
      }, CLOSE_DELAY);
    }, []);

    useEffect(() => () => {
      clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }, []);

    const classes = runtime.toolbarClasses || {};
    return jsx(runtime.nativeUI.Popout, {
      shouldShow: open,
      targetElementRef: buttonRef,
      renderPopout: () => jsx(ManagerComponent, { onRequestClose: close }),
      ...POPOUT_PLACEMENT
    }, (triggerProps, { isShown }) => jsx(IconButton, {
      ...triggerProps,
      id: meta.slug,
      label: meta.slug,
      path: TOOLBAR_ICON_PATH,
      fillRule: 'evenodd',
      size: 24,
      position: 'bottom',
      focusRing: true,
      buttonRef,
      showTooltip: !(open || isShown),
      className: joinClasses(classes.iconWrapper, classes.clickable, open && classes.selected),
      iconClassName: classes.icon,
      'aria-haspopup': 'dialog',
      'aria-expanded': open,
      onClick: () => {
        if (open) close();
        else setOpen(true);
      },
      onKeyDown: (event) => {
        if (event.key !== 'Enter' && event.key !== ' ') {
          triggerProps.onKeyDown?.(event);
          return;
        }
        event.preventDefault();
        if (!event.repeat) event.currentTarget.click();
      },
      onKeyUp: (event) => {
        if (event.key === ' ') event.preventDefault();
        else triggerProps.onKeyUp?.(event);
      }
    }));
  }

  class ErrorBoundary extends React.Component {
    constructor(props) {
      super(props);
      this.state = { failed: false };
    }

    static getDerivedStateFromError() {
      return { failed: true };
    }

    componentDidCatch(error, info) {
      console.error('[DynamicBackgrounds] A component failed to render.', error, info?.componentStack);
    }

    render() {
      if (!this.state.failed) return this.props.children;
      return jsx('span', { role: 'alert', style: { color: 'var(--text-danger, #f23f42)' } }, 'DynamicBackgrounds failed to load.');
    }
  }

  // Keine Tiefengrenze: Eine zu kleine ließe Knopf und Hintergrund unbemerkt ausbleiben.
  const rerenderArea = (selector) => {
    try {
      const element = document.querySelector(selector);
      if (!element) return false;
      const seen = new Set();
      for (let fiber = BdApi.ReactUtils.getInternalInstance(element); fiber && !seen.has(fiber); fiber = fiber.return) {
        seen.add(fiber);
        if (typeof fiber.stateNode?.forceUpdate === 'function') {
          fiber.stateNode.forceUpdate();
          return true;
        }
      }
      return false;
    } catch (error) {
      console.error(`[DynamicBackgrounds] Could not redraw ${selector}.`, error);
      return false;
    }
  };

  function isHeaderBar(value) {
    return typeof value === 'function' && Boolean(value.Icon) && Boolean(value.Title)
      && value.toString().includes('section');
  }

  const toolbarButton = {
    unpatch: null,
    reported: false,

    add() {
      if (this.unpatch) return;
      this.reported = false;
      try {
        const headerModule = Webpack.getModule((candidate) => {
          try {
            return Object.values(candidate).some(isHeaderBar);
          } catch {
            return false;
          }
        });
        const key = headerModule && Object.keys(headerModule).find((name) => isHeaderBar(headerModule[name]));
        if (!key) {
          console.warn('[DynamicBackgrounds] Toolbar button not added: header bar module not found.');
          return;
        }
        this.unpatch = Patcher.before(meta.slug + '-toolbar', headerModule, key, (thisArg, args) => this.insert(args));
      } catch (error) {
        console.error('[DynamicBackgrounds] Toolbar button not added: header bar lookup failed.', error);
        return;
      }
      this.redraw();
    },

    remove() {
      const unpatch = this.unpatch;
      if (!unpatch) return;
      this.unpatch = null;
      try {
        unpatch();
      } catch (error) {
        console.error('[DynamicBackgrounds] Could not remove the toolbar patch.', error);
      }
      this.redraw();
    },

    redraw() {
      const toolbarClass = runtime.toolbarClasses?.toolbar;
      if (toolbarClass) rerenderArea(`.${toolbarClass.split(' ')[0]}`);
    },

    // Discords Objekte nicht verändern, sonst bleibt der Knopf nach dem Abschalten stehen.
    insert(args) {
      try {
        const toolbar = args[0]?.toolbar;
        const entries = toolbar?.props?.children;
        if (!Array.isArray(entries)) {
          if (!this.reported) console.warn('[DynamicBackgrounds] Toolbar button not added: toolbar entries not found in header bar.');
          this.reported = true;
          return;
        }
        if (entries.some((entry) => entry?.key === meta.slug)) return;
        const children = entries.slice();
        children.splice(Math.max(0, children.length - 2), 0,
          jsx(ErrorBoundary, { key: meta.slug }, jsx(ToolbarEntry)));
        args[0] = { ...args[0], toolbar: React.cloneElement(toolbar, { children }) };
      } catch (error) {
        if (!this.reported) console.error('[DynamicBackgrounds] Toolbar button not added: header bar has an unexpected shape.', error);
        this.reported = true;
      }
    }
  };

  function SettingsIntervalRow({ interval, disabled }) {
    const e = React.createElement;
    const [draft, setDraft] = React.useState(null);
    const standard = defaultSettings.slideshow.interval;

    const commit = () => {
      if (draft === null) return;
      setDraft(null);
      const seconds = draft.trim() === "" ? NaN : Number(draft);
      if (!Number.isFinite(seconds) || draft === String(interval / 1000)) return;
      setzeEinstellung("slideshow", "interval", Math.max(1, seconds) * 1000);
    };

    return e("div", { className: "DynamicBackgrounds-row" + (disabled ? " is-disabled" : "") },
      e("span", { className: "DynamicBackgrounds-rowLabel" }, "Interval"),
      e("span", { className: "DynamicBackgrounds-settings-interval" },
        e("input", {
          type: "number",
          className: "DynamicBackgrounds-numField",
          "aria-label": "Slideshow interval in seconds",
          min: 1,
          step: "any",
          disabled,
          value: draft ?? String(interval / 1000),
          onChange: event => setDraft(event.target.value),
          onBlur: commit,
          onKeyDown: event => {
            if (event.key === "Enter") commit();
          }
        }),
        e("span", null, "s"),
        e("button", {
          type: "button",
          className: "DynamicBackgrounds-valueReset",
          "aria-label": "Reset interval",
          title: "Reset",
          disabled: disabled || interval === standard,
          onClick: () => {
            setDraft(null);
            setzeEinstellung("slideshow", "interval", standard);
          }
        }, e("svg", { viewBox: "0 0 24 24", width: 14, height: 14, fill: "currentColor", "aria-hidden": true },
          e("path", { d: BAR_ICONS.reset })))
      )
    );
  }

  function SettingsCategoryRow({ settings, disabled }) {
    const e = React.createElement;
    const categories = settings.categories.filter(category => !privacy.sperre(category)).sort(vergleicheKategorien);
    const selected = diashowKategorien(settings.slideshow);

    const chip = (key, label, active, onClick) => e("button", {
      key,
      type: "button",
      className: "DynamicBackgrounds-filterChip" + (active ? " active" : ""),
      "aria-pressed": active,
      disabled,
      onClick
    }, label);

    const toggle = category => setzeKategorienFilter(selected.includes(category)
      ? selected.filter(other => other !== category)
      : [...selected, category]);

    return e("div", { className: "DynamicBackgrounds-row stacked" + (disabled ? " is-disabled" : "") },
      e("span", { className: "DynamicBackgrounds-rowLabel" }, "Categories"),
      e("span", { className: "DynamicBackgrounds-rowNote" },
        categories.length ? "The slideshow only uses the selected categories." : "No categories yet."),
      categories.length > 0 && e("div", { className: "DynamicBackgrounds-filterChips" },
        chip("all", "All", selected.length === 0, () => setzeKategorienFilter([])),
        categories.map(category => chip("category-" + category, category, selected.includes(category), () => toggle(category))))
    );
  }

  function SettingsDeleteRow() {
    const e = React.createElement;
    const [status, setStatus] = React.useState({ state: "idle" });
    const describe = (state, reason) => ({
      deleting: "Deleting...",
      done: "The database has been deleted.",
      blocked: "Another connection to the database is still open. Restart Discord and try again.",
      failed: "Deleting the database failed" + (reason ? ": " + reason : ".")
    })[state];

    const finish = (state, type, reason) => {
      setStatus({ state, reason });
      UI.showToast(describe(state, reason), { type });
    };

    const clear = () => {
      setStatus({ state: "deleting" });
      backgroundLayer.removeImage();
      slideshowClock.stop();
      setzeEinstellung("slideshow", "enabled", false);
      speicher.leeren({
        geleert: oldIds => {
          offenerManager?.setImages(previous => previous.filter(image => !oldIds.has(image.id)));
          finish("done", "success");
        },
        blockiert: () => finish("blocked", "warning"),
        fehler: error => {
          console.error(error);
          finish("failed", "error", error?.message);
        }
      });
    };

    const confirm = () => UI.showConfirmationModal(
      "Delete database",
      "Every saved image will be permanently deleted. Your backup is kept.",
      { danger: true, confirmText: "Delete", onConfirm: clear }
    );

    const problem = status.state === "blocked" || status.state === "failed";

    return e("div", { className: "DynamicBackgrounds-row" },
      e("span", { className: "DynamicBackgrounds-rowLabel" }, "Delete database"),
      e("span", {
        className: "DynamicBackgrounds-rowNote" + (problem ? " DynamicBackgrounds-settings-problem" : ""),
        role: "status"
      }, describe(status.state, status.reason) ?? "Removes all saved images."),
      e("button", {
        type: "button",
        className: "DynamicBackgrounds-settings-danger",
        disabled: status.state === "deleting",
        onClick: confirm
      }, "Delete")
    );
  }

  function SettingsPage() {
    const e = React.createElement;
    const [settings] = useSettings();
    usePrivacy();
    const { belohnungen } = useErfolge();
    const { transition, slideshow } = settings;

    const effectGrid = (label, kind, types, value, key, disabled) => {
      const effects = waehlbareArten(types, belohnungen, kind);
      return e("fieldset", { className: "DynamicBackgrounds-settings-lock", disabled },
        e(EffectGrid, {
          label,
          kind,
          effects,
          value,
          gesperrt: gesperrteExtras(belohnungen, kind, effects.map(([name]) => name)),
          onSelect: name => setzeEinstellung("transition", key, name)
        }));
    };

    const switchRow = (group, key, label, note, disabled) => e(SwitchRow, {
      label,
      note,
      disabled,
      checked: group ? settings[group][key] : settings[key],
      onChange: value => setzeEinstellung(group, key, value)
    });

    const section = (id, title, ...children) => e(SettingsSection, { id, title, settings }, ...children);

    return e("div", { className: "DynamicBackgrounds-settings" },
      section("transitions", "Transitions",
        switchRow("transition", "enabled", "Enable transitions", "Animate the change between two backgrounds."),
        e(SliderRow, {
          label: "Duration",
          value: transition.duration,
          min: 0,
          max: 10000,
          step: 100,
          suffix: " ms",
          standard: defaultSettings.transition.duration,
          disabled: !transition.enabled,
          onCommit: value => setzeEinstellung("transition", "duration", value)
        }),
        effectGrid("Effect", "transition", transitionTypes, transition.type, "type", !transition.enabled)
      ),
      section("ambient", "Ambient effect",
        effectGrid("Ambient effect", "ambient", ambientTypes, transition.ambient, "ambient", false),
        e(SliderRow, {
          label: "Speed",
          value: transition.ambientSpeed,
          min: 10,
          max: 600,
          step: 10,
          suffix: " %",
          standard: defaultSettings.transition.ambientSpeed,
          disabled: transition.ambient === "none",
          onCommit: value => setzeEinstellung("transition", "ambientSpeed", value)
        })
      ),
      section("slideshow", "Slideshow",
        switchRow("slideshow", "enabled", "Enable slideshow", "Change the background automatically."),
        e(SettingsIntervalRow, { interval: slideshow.interval, disabled: !slideshow.enabled }),
        switchRow("slideshow", "shuffle", "Shuffle", "Show each image once per shuffle round.", !slideshow.enabled),
        e(SettingsCategoryRow, { settings, disabled: !slideshow.enabled })
      ),
      section("appearance", "Manager and theme",
        e(EffectGrid, {
          label: "Stack hover effect",
          kind: "hover",
          effects: [...Object.entries(hoverEffects), [HOVER_RANDOM, "Random"]],
          value: settings.hoverEffect ?? HOVER_STANDARD,
          onSelect: name => setzeEinstellung(null, "hoverEffect", name)
        }),
        switchRow(null, "enableDrop", "Drop area",
          "Places the manager window in front of Discord's own drop area so you can drag images into it."),
        switchRow(null, "overwriteCSS", "Override theme variable",
          "Gives another theme's background variable the current image. Without a matching variable the theme stays as it is."),
        switchRow(null, "addContextMenu", "Context menu entry", "Adds entries to Discord's image and server menus.")
      ),
      section("data", "Data", e(SettingsDeleteRow)),
      e(HelpSection, { settings })
    );
  }

  function ContactRow({ label, note, template, address }) {
    const version = encodeURIComponent(meta.version);
    const form = `${meta.website}/issues/new?template=${template}&version=${version}`;
    const mail = `mailto:${address}?subject=${encodeURIComponent(`${meta.name} ${meta.version}: ${label}`)}`;
    const link = (key, href, text) => jsx('a', {
      key, href, target: '_blank', rel: 'noreferrer', 'aria-label': `${label}: ${text}`,
      className: 'DynamicBackgrounds-filterChip'
    }, text);
    const copy = async () => {
      try {
        await DiscordNative.clipboard.copy(address);
        UI.showToast('E-mail address copied', { type: 'success' });
      } catch (error) {
        console.error('[DynamicBackgrounds] Copying the address failed:', error);
        UI.showToast('The address could not be copied: ' + address, { type: 'error' });
      }
    };
    return jsx('div', { className: 'DynamicBackgrounds-row stacked' }, [
      jsx('div', { key: 't', className: 'DynamicBackgrounds-rowText' }, [
        jsx('span', { key: 'l', className: 'DynamicBackgrounds-rowLabel' }, label),
        jsx('span', { key: 'n', className: 'DynamicBackgrounds-rowNote' }, note),
        jsx('span', { key: 'a', className: 'DynamicBackgrounds-rowNote' }, address)
      ]),
      jsx('div', { key: 'k', className: 'DynamicBackgrounds-filterChips' }, [
        link('form', form, 'GitHub form'),
        link('mail', mail, 'E-mail'),
        jsx('button', {
          key: 'copy', type: 'button', 'aria-label': `${label}: Copy address`,
          className: 'DynamicBackgrounds-filterChip', onClick: copy
        }, 'Copy address')
      ])
    ]);
  }

  function HelpSection({ settings }) {
    return jsx(SettingsSection, {
      id: 'help', title: 'Help and feedback', settings,
      hint: 'Nothing is sent by the plugin itself. The GitHub form needs an account and is public, an e-mail is private.'
    }, [
      jsx(ContactRow, { key: 'bug', label: 'Report a bug', note: 'Something does not work as it should.', template: 'bug_report.yml', address: 'peaches@lewdelle.de' }),
      jsx(ContactRow, { key: 'idea', label: 'Ideas and feedback', note: 'Suggestions, questions and everything else.', template: 'feature_request.yml', address: 'ideas@lewdelle.de' }),
      jsx('div', { key: 'notes', className: 'DynamicBackgrounds-row' }, [
        jsx('div', { key: 't', className: 'DynamicBackgrounds-rowText' },
          jsx('span', { className: 'DynamicBackgrounds-rowLabel' }, 'Patch notes')),
        jsx('button', {
          key: 'open', type: 'button', className: 'DynamicBackgrounds-filterChip', onClick: () => showPatchNotes()
        }, 'Show')
      ]),
      jsx('div', { key: 'support', className: 'DynamicBackgrounds-row' }, [
        jsx('div', { key: 't', className: 'DynamicBackgrounds-rowText' }, [
          jsx('span', { key: 'l', className: 'DynamicBackgrounds-rowLabel' }, 'Support Lewdelle'),
          jsx('span', { key: 'n', className: 'DynamicBackgrounds-rowNote' }, 'The plugin is free. A tip on Ko-fi is welcome.')
        ]),
        jsx('a', {
          key: 'kofi', href: 'https://ko-fi.com/lewdelle', target: '_blank', rel: 'noreferrer',
          className: 'DynamicBackgrounds-btn primary'
        }, [profilIcon(HEART_PATH, 'heart'), jsx('span', { key: 't' }, 'Support on Ko-fi')])
      ])
    ]);
  }

  function SwitchRow({ label, note, checked, onChange, disabled }) {
    return jsx('div', { className: 'DynamicBackgrounds-row' + (disabled ? ' is-disabled' : '') }, [
      jsx('div', { key: 't', className: 'DynamicBackgrounds-rowText' }, [
        jsx('span', { key: 'l', className: 'DynamicBackgrounds-rowLabel' }, label),
        note ? jsx('span', { key: 'n', className: 'DynamicBackgrounds-rowNote' }, note) : null
      ]),
      jsx('button', {
        key: 's',
        type: 'button',
        role: 'switch',
        'aria-checked': !!checked,
        'aria-label': label,
        disabled,
        className: 'DynamicBackgrounds-switch' + (checked ? ' on' : ''),
        onClick: () => onChange(!checked)
      }, jsx('span', { className: 'DynamicBackgrounds-switchKnob' }))
    ]);
  }

  function SliderRow({ label, value, min, max, step = 1, suffix = '', standard, disabled, onLive, onCommit, freiesFeld = false }) {
    const nachkomma = (String(step).split('.')[1] || '').length;
    const runde = v => Number(Math.min(max, Math.max(min, v)).toFixed(nachkomma));
    const [live, setLive] = useState(value);
    const [text, setText] = useState(String(value));
    const timer = useRef(0);
    const offen = useRef(null);
    const commitRef = useRef(onCommit);
    commitRef.current = onCommit;
    const speichere = useCallback(() => {
      clearTimeout(timer.current);
      timer.current = 0;
      if (offen.current === null) return;
      const v = offen.current;
      offen.current = null;
      commitRef.current(v);
    }, []);
    useEffect(() => {
      if (offen.current !== null) return;
      setLive(value);
      setText(String(value));
    }, [value]);
    useEffect(() => speichere, []);
    const setze = v => {
      setLive(v);
      setText(String(v));
      onLive?.(v);
      offen.current = v;
      clearTimeout(timer.current);
      timer.current = setTimeout(speichere, 300);
    };
    const ausFeld = n => freiesFeld ? Math.max(min, n) : runde(n);
    const uebernimmText = () => {
      const n = text.trim() === '' ? NaN : Number(text);
      if (!Number.isFinite(n)) return setText(String(live));
      if (offen.current === null && ausFeld(n) === value) return setText(String(value));
      setze(ausFeld(n));
      speichere();
    };
    const hatStandard = standard !== undefined;
    const aufStandard = hatStandard && runde(live) === runde(standard);
    const zuruecksetzen = () => {
      if (!hatStandard) return;
      clearTimeout(timer.current);
      timer.current = 0;
      offen.current = null;
      const v = runde(standard);
      setLive(v);
      setText(String(v));
      onLive?.(v);
      commitRef.current(v);
    };
    const anteil = max > min ? Math.min(100, (live - min) / (max - min) * 100) : 0;
    return jsx('div', { className: 'DynamicBackgrounds-row slider' + (disabled ? ' is-disabled' : '') }, [
      jsx('span', { key: 'l', className: 'DynamicBackgrounds-rowLabel' }, label),
      jsx('input', {
        key: 'r',
        type: 'range',
        className: 'DynamicBackgrounds-range',
        'aria-label': label,
        min, max, step, disabled,
        value: live,
        style: { '--fill': anteil + '%' },
        onChange: e => setze(runde(Number(e.target.value))),
        onPointerUp: speichere,
        onBlur: speichere
      }),
      jsx('span', { key: 'v', className: 'DynamicBackgrounds-rowValue' }, [
        jsx('input', {
          key: 'i',
          type: 'number',
          className: 'DynamicBackgrounds-numField',
          'aria-label': label + ' value',
          min, disabled,
          max: freiesFeld ? undefined : max,
          step: freiesFeld ? 'any' : step,
          value: text,
          onChange: e => setText(e.target.value),
          onBlur: uebernimmText,
          onKeyDown: e => { if (e.key === 'Enter') e.target.blur(); }
        }),
        jsx('span', { key: 's', className: 'DynamicBackgrounds-rowUnit' }, suffix.trim())
      ]),
      hatStandard ? jsx('button', {
        key: 'x',
        type: 'button',
        className: 'DynamicBackgrounds-valueReset',
        disabled: disabled || aufStandard,
        title: aufStandard ? 'Already the default' : 'Reset to default (' + runde(standard) + suffix + ')',
        'aria-label': 'Reset ' + label + ' to default',
        onMouseDown: e => e.preventDefault(),
        onClick: zuruecksetzen
      }, jsx('svg', { width: 14, height: 14, viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true' }, jsx('path', { d: BAR_ICONS.reset }))) : jsx('span', { key: 'x', 'aria-hidden': 'true' })
    ]);
  }

  function SettingsSection({ id, title, hint, bereich, settings, children }) {
    const geaendert = !!bereich && bereichGeaendert(settings, bereich, defaultSettings);
    return jsx('section', { className: 'DynamicBackgrounds-settingsSection', 'aria-labelledby': 'DynamicBackgrounds-sec-' + id }, [
      jsx('header', { key: 'h', className: 'DynamicBackgrounds-sectionHead' }, [
        jsx('h3', { key: 't', id: 'DynamicBackgrounds-sec-' + id, className: 'DynamicBackgrounds-sectionTitle' }, title),
        bereich && jsx('button', {
          key: 'r',
          type: 'button',
          className: 'DynamicBackgrounds-sectionReset',
          disabled: !geaendert,
          title: geaendert ? 'Reset this section to its defaults' : 'Already at the defaults',
          'aria-label': 'Reset ' + title + ' to defaults',
          onClick: () => setzeBereichZurueck(bereich)
        }, [
          jsx('span', { key: 'i', 'aria-hidden': 'true' }, '↺'),
          jsx('span', { key: 't' }, 'Reset')
        ])
      ]),
      hint ? jsx('p', { key: 'p', className: 'DynamicBackgrounds-sectionHint' }, hint) : null,
      jsx('div', { key: 'b', className: 'DynamicBackgrounds-sectionBody' }, children)
    ]);
  }

  const SCHERBEN_KACHEL = [
    ['0 0, 40% 0, 46% 48%', -10, 22, -24, '20% 16%'],
    ['0 0, 46% 48%, 0 60%', -14, 30, 18, '12% 40%'],
    ['40% 0, 100% 0, 100% 45%, 46% 48%', 12, 26, 22, '70% 25%'],
    ['46% 48%, 100% 45%, 100% 100%', 16, 40, -16, '80% 70%'],
    ['46% 48%, 100% 100%, 60% 100%', 6, 44, 20, '60% 85%'],
    ['0 60%, 46% 48%, 60% 100%, 0 100%', -8, 42, -20, '25% 80%']
  ];

  function EffectTile({ kind, name, label, selected, onSelect }) {
    const [frisch, setFrisch] = useState(false);
    const [fokus, setFokus] = useState(false);
    const [lauf, setLauf] = useState(0);
    const timer = useRef(0);
    useEffect(() => () => clearTimeout(timer.current), []);
    useEffect(() => {
      const namen = kind === 'transition' ? UEBERGANG_TEXTUREN[name] : kind === 'atmosphere' ? ATMOSPHERE_TEXTUREN[name] : null;
      return namen ? texturen.nimm(namen) : undefined;
    }, [kind, name]);
    const waehle = () => {
      onSelect(name);
      setFrisch(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => { setFrisch(false); setLauf(n => n + 1); }, 2000);
    };
    const [maus, setMaus] = useState(false);
    const an = frisch || fokus || maus;
    const [stapel, setStapel] = useState({ offset: 0, rot: false });
    useEffect(() => {
      if (kind !== 'hover' || name === HOVER_RANDOM || !an || prefersReducedMotion()) return undefined;
      const dauer = stapelDauer(name, 3, false);
      let tm = 0;
      const schritt = () => {
        setStapel(p => ({ offset: (p.offset + 1) % 3, rot: true }));
        tm = setTimeout(() => { setStapel(p => ({ ...p, rot: false })); tm = setTimeout(schritt, 450); }, dauer);
      };
      tm = setTimeout(schritt, 150);
      return () => { clearTimeout(tm); setStapel({ offset: 0, rot: false }); };
    }, [an, kind, name]);
    let vorschau;
    if (kind === 'hover' && name !== HOVER_RANDOM) {
      vorschau = jsx('div', { className: 'DynamicBackgrounds-categoryStack DynamicBackgrounds-fxStack' + (an ? ' is-fresh' : ''), 'data-hover': name },
        jsx('div', { className: 'DynamicBackgrounds-stackFan' },
          stapelPlan(3, stapel.offset, stapel.rot).map(k => jsx('div', {
            key: k.index,
            className: 'DynamicBackgrounds-stackCard DynamicBackgrounds-fxCard c' + k.index,
            style: { ...stapelKartenStil(name, k, stapel.rot ? 'vor' : 'ruhe', prefersReducedMotion()), opacity: 1 }
          }))));
    } else if (kind === 'hover') {
      vorschau = jsx('span', { className: 'DynamicBackgrounds-fxDice', 'aria-hidden': 'true' },
        jsx('svg', { width: 34, height: 34, viewBox: '0 0 24 24', fill: 'currentColor' },
          jsx('path', { d: 'M5 3h14a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2zm3 4a1.4 1.4 0 100 2.8A1.4 1.4 0 008 7zm8 0a1.4 1.4 0 100 2.8A1.4 1.4 0 0016 7zm-4 4.6a1.4 1.4 0 100 2.8 1.4 1.4 0 000-2.8zM8 14.2a1.4 1.4 0 100 2.8 1.4 1.4 0 000-2.8zm8 0a1.4 1.4 0 100 2.8 1.4 1.4 0 000-2.8z' })));
    } else if (kind === 'transition') {
      vorschau = name === 'shatter'
        ? [jsx('span', { key: 'b', className: 'DynamicBackgrounds-pv b' }), ...SCHERBEN_KACHEL.map(([umriss, tx, ty, tr, o], i) => jsx('span', { key: 'a' + i, className: 'DynamicBackgrounds-pv a', style: { clipPath: 'polygon(' + umriss + ')', transformOrigin: o, '--tx': tx + 'px', '--ty': ty + 'px', '--tr': tr + 'deg' } }))]
        : [jsx('span', { key: 'a', className: 'DynamicBackgrounds-pv a' }), jsx('span', { key: 'b', className: 'DynamicBackgrounds-pv b' })];
    } else {
      vorschau = [jsx('span', { key: 'a', className: 'DynamicBackgrounds-pv a' }), name === 'none' ? null : jsx('span', { key: 'o', className: 'DynamicBackgrounds-pv over' })];
    }
    return jsx('button', {
      type: 'button',
      role: 'radio',
      'aria-checked': !!selected,
      className: 'DynamicBackgrounds-fxTile' + (selected ? ' on' : '') + (frisch ? ' is-fresh' : ''),
      'data-kind': kind,
      'data-fx': name,
      onClick: waehle,
      onMouseEnter: () => setMaus(true),
      onMouseLeave: () => setMaus(false),
      onFocus: e => setFokus(!!e.target.matches?.(':focus-visible')),
      onBlur: () => setFokus(false)
    }, [
      jsx('span', {
        key: 's' + (kind === 'hover' ? '' : lauf),
        className: 'DynamicBackgrounds-fxStage',
        style: kind === 'transition' ? { '--pv': 'DynamicBackgrounds-pv-' + name }
          : kind === 'ambient' ? {
              '--pv': ['kenburns', 'drift', 'pulse', 'glitch', 'sway', 'dream'].includes(name) ? 'DynamicBackgrounds-pva-' + name : 'none',
              '--pvo': ['grain', 'scanlines'].includes(name) ? 'DynamicBackgrounds-pva-' + name : 'none'
            }
          : undefined
      }, vorschau),
      jsx('span', { key: 'l', className: 'DynamicBackgrounds-fxLabel' }, label),
      selected ? jsx('svg', { key: 'c', className: 'DynamicBackgrounds-fxCheck', width: 16, height: 16, viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true' }, jsx('path', { d: BAR_ICONS.check })) : null
    ]);
  }

  function LockedTile({ kind, name, label, hinweis }) {
    return jsx('button', {
      type: 'button', role: 'radio', 'aria-checked': false, 'aria-disabled': true, disabled: true, title: hinweis,
      className: 'DynamicBackgrounds-fxTile locked', 'data-kind': kind, 'data-fx': name
    }, [
      jsx('span', { key: 's', className: 'DynamicBackgrounds-fxStage DynamicBackgrounds-fxLocked' }, symbol(BAR_ICONS.lock, 22)),
      jsx('span', { key: 'l', className: 'DynamicBackgrounds-fxLabel' }, label),
      jsx('span', { key: 'h', className: 'DynamicBackgrounds-fxHint' }, hinweis)
    ]);
  }

  function EffectGrid({ label, kind, effects, value, onSelect, gesperrt }) {
    return jsx('div', { className: 'DynamicBackgrounds-fxGrid', role: 'radiogroup', 'aria-label': label }, [
      ...effects.map(([name, text]) => jsx(EffectTile, { key: name, kind, name, label: text, selected: value === name, onSelect })),
      ...(gesperrt || []).map(g => jsx(LockedTile, { key: 'x-' + g.id, kind, name: g.wert, label: g.name, hinweis: g.hinweis }))
    ]);
  }

  function ExtraAuswahl({ label, art, neutral, belohnungen, titel, settings }) {
    const eintraege = belohnungen.filter(b => b.art === art && b.feld);
    if (!eintraege.length) return null;
    const [gruppe, schluessel] = eintraege[0].feld, standard = eintraege[0].standard;
    const aktuell = settings[gruppe]?.[schluessel] ?? standard;
    const knopf = (key, text, wert, hinweis) => jsx('button', {
      key, type: 'button', disabled: !!hinweis, 'aria-pressed': !hinweis && aktuell === wert, title: hinweis || undefined,
      className: 'DynamicBackgrounds-filterChip' + (hinweis ? ' locked' : '') + (!hinweis && aktuell === wert ? ' active' : ''),
      onClick: () => setzeEinstellung(gruppe, schluessel, wert)
    }, hinweis ? [
      jsx('span', { key: 'n', className: 'DynamicBackgrounds-extraName' }, [symbol(BAR_ICONS.lock, 12, 'l'), text]),
      jsx('small', { key: 'h', className: 'DynamicBackgrounds-extraHint' }, hinweis)
    ] : text);
    const knoepfe = [knopf('standard', neutral, standard)];
    for (const b of eintraege) {
      if (art === 'title') {
        if (b.status !== 'free') knoepfe.push(knopf(b.id, 'Titles', b.wert, extraHinweis(b)));
        else for (const t of titel) knoepfe.push(knopf('t-' + t.id, t.name, t.id));
      } else knoepfe.push(knopf(b.id, b.name, b.wert, extraHinweis(b)));
    }
    return jsx('div', { className: 'DynamicBackgrounds-row stacked' }, [
      jsx('div', { key: 't', className: 'DynamicBackgrounds-rowText' }, [
        jsx('span', { key: 'l', className: 'DynamicBackgrounds-rowLabel' }, label)
      ]),
      jsx('div', { key: 'c', className: 'DynamicBackgrounds-filterChips' + (art === 'title' ? ' scroll' : ''), role: 'group', 'aria-label': label }, knoepfe)
    ]);
  }

  function KeyRow({ label, name, note, schluessel, anderer }) {
    const [settings] = useSettings();
    const wert = settings[schluessel] ?? '';
    const standard = TASTEN_STANDARD[schluessel];
    const [aktiv, setAktiv] = useState(tasten.zeile());
    useEffect(() => { setAktiv(tasten.zeile()); return tasten.abonniereZeile(() => setAktiv(tasten.zeile())); }, []);
    const nimmtAuf = aktiv === schluessel;
    const setNimmtAuf = neu => {
      if (neu) tasten.waehleZeile(schluessel);
      else if (tasten.zeile() === schluessel) tasten.waehleZeile(null);
    };
    const [fehler, setFehler] = useState('');
    useEffect(() => {
      if (!nimmtAuf) return undefined;
      const taste = e => {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        if (e.key === 'Escape' && !e.ctrlKey && !e.altKey && !e.shiftKey && !e.metaKey) return setNimmtAuf(false);
        const kombi = tastenKombi(e);
        if (!kombi) return;
        const urteil = pruefeTaste(kombi, runtime.settings[anderer]);
        if (!urteil.ok) { setFehler(urteil.grund); return setNimmtAuf(false); }
        setFehler('');
        setzeEinstellung(null, schluessel, kombi);
        setNimmtAuf(false);
      };
      const ab = () => setNimmtAuf(false);
      window.addEventListener('keydown', taste, true);
      window.addEventListener('blur', ab);
      return () => {
        window.removeEventListener('keydown', taste, true);
        window.removeEventListener('blur', ab);
        if (tasten.zeile() === schluessel) tasten.waehleZeile(null);
      };
    }, [nimmtAuf, schluessel, anderer]);
    const setzeWert = v => { setFehler(''); setzeEinstellung(null, schluessel, v); };
    return jsx('div', { className: 'DynamicBackgrounds-row' }, [
      jsx('div', { key: 't', className: 'DynamicBackgrounds-rowText' }, [
        jsx('span', { key: 'l', className: 'DynamicBackgrounds-rowLabel' }, label),
        fehler || note ? jsx('span', { key: 'n', className: 'DynamicBackgrounds-rowNote', role: fehler ? 'alert' : undefined }, fehler || note) : null
      ]),
      jsx('div', { key: 'c', className: 'DynamicBackgrounds-keyControls' }, [
        jsx('button', {
          key: 'k',
          type: 'button',
          className: 'DynamicBackgrounds-keyBtn' + (nimmtAuf ? ' recording' : '') + (wert ? '' : ' empty'),
          'aria-label': name + ' key: ' + (nimmtAuf ? 'press a key' : tastenText(wert)),
          title: nimmtAuf ? 'Press the new key, Esc cancels' : 'Click, then press the new key',
          onClick: () => setNimmtAuf(!nimmtAuf)
        }, nimmtAuf ? 'Press a key...' : tastenText(wert)),
        jsx('button', {
          key: 'x',
          type: 'button',
          className: 'DynamicBackgrounds-keyClear',
          disabled: !wert,
          'aria-label': 'Clear the ' + name + ' key',
          title: wert ? 'Turn this key off' : 'Already off',
          onClick: () => setzeWert('')
        }, 'Clear'),
        jsx('button', {
          key: 'r',
          type: 'button',
          className: 'DynamicBackgrounds-valueReset',
          disabled: wert === standard,
          title: wert === standard ? 'Already the default' : 'Reset to default (' + tastenText(standard) + ')',
          'aria-label': 'Reset the ' + name + ' key to default',
          onClick: () => {
            const urteil = pruefeTaste(standard, runtime.settings[anderer]);
            if (!urteil.ok) return setFehler(urteil.grund);
            setzeWert(standard);
          }
        }, jsx('svg', { width: 14, height: 14, viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true' }, jsx('path', { d: BAR_ICONS.reset })))
      ])
    ]);
  }

  const LEERES_LEVEL = { level: 0, punkte: 0, bisNaechstes: 5, von: 0, bis: 5 };
  function useErfolge() {
    const lies = () => {
      try { return { karten: erfolge.karten(), level: erfolge.level(), belohnungen: erfolge.belohnungen(), titel: erfolge.titel() }; }
      catch (err) { console.error(err); return { karten: [], level: LEERES_LEVEL, belohnungen: [], titel: [] }; }
    };
    const [daten, setDaten] = useState(lies);
    useEffect(() => {
      setDaten(lies());
      return erfolge.beiAenderung(() => setDaten(lies()));
    }, []);
    return daten;
  }

  function useManagerExtras() {
    const [settings] = useSettings();
    useErfolge();
    return managerExtras(settings.achievements, erfolge.erlaubt);
  }

  const symbol = (pfad, groesse, key) => jsx('svg', { key, className: 'DynamicBackgrounds-miniIcon', width: groesse, height: groesse, viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true' }, jsx('path', { d: pfad }));

  const REGEL_ICONS = {
    chat: 'M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z',
    info: 'M12 2a10 10 0 100 20 10 10 0 000-20zm1 15h-2v-6h2zm0-8h-2V7h2z',
    warn: 'M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z',
    image: 'M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3 3.5-4.5 4.5 6H5z',
    sliders: 'M3 17v2h6v-2H3zM3 5v2h10V5H3zm10 16v-2h8v-2h-8v-2h-2v6h2zM7 9v2H3v2h4v2h2V9H7zm14 4v-2H11v2h10zm-6-4h2V7h4V5h-4V3h-2v6z'
  };
  const ZEIT_VORSCHLAEGE = ['07:00', '18:00', '21:00', '23:00', '12:00'];
  const ZIEL_ARTEN = { profil: 'Profile', kategorie: 'Category', bild: 'Image' };

  const regelIcon = (d, key, size = 16) => profilIcon(d, key, size);
  // The safety state "hidden" without private categories hides nothing.
  const privatGreift = verborgen => verborgen && !!runtime.settings.privateCategories?.length;

  function zielName(ziel, bilder) {
    if (ziel.art === 'profil') return runtime.profile.liste.find(p => p.uid === ziel.ref)?.name || '';
    if (ziel.art === 'kategorie') return ziel.ref;
    const bild = bilder.find(b => b.uid === ziel.ref);
    return bild ? bildName(bild) : '';
  }

  function useRegelStand(images) {
    const [, setN] = useState(0);
    useEffect(() => steuerung.abonniere(() => setN(n => n + 1)), []);
    return { regeln: steuerung.regeln(), ...steuerung.stand(images) };
  }

  function WhyLine({ images, sichtbar, settings, autoFocus, onRules }) {
    const { verborgen } = usePrivacy();
    const { regeln, angewandt, geklickt, jetzt, wartet } = useRegelStand(images);
    const knopf = useRef(null);
    useEffect(() => { if (autoFocus) knopf.current?.focus(); }, []);
    const slideshow = settings.slideshow || {};
    const aendert = slideshow.enabled || (regeln.zeit.an && regeln.zeit.liste.length > 0)
      || (regeln.server.an && Object.keys(regeln.server.liste).length > 0);
    const gewaehlt = ['heart', HEART_PATH, 'You picked it', aendert ? 'until the next change' : ''];

    let zeile;
    if (!sichtbar.length) zeile = ['image', REGEL_ICONS.image, 'No images yet', ''];
    else if (privatGreift(verborgen)) zeile = ['lock', BAR_ICONS.lock, 'Privacy is on', ''];
    else if (wartet) zeile = ['pause', HEAD_ICONS.pause, 'Waiting: ' + (jetzt.ziel ? zielName(jetzt.ziel, images) : 'your usual setup'), 'starts when you close this window'];
    else if (geklickt) zeile = gewaehlt;
    else if (angewandt?.art === 'server') {
      const name = serverInfo(angewandt.grund.serverId)?.name || 'This server';
      zeile = ['chat', REGEL_ICONS.chat, name, 'server rule: ' + zielName(angewandt.ziel, images)];
    } else if (angewandt?.art === 'zeit') {
      const { ab, bis } = (jetzt.schluessel === angewandt.schluessel ? jetzt : angewandt).grund;
      zeile = ['clock', PROFIL_ICONS.clock, zielName(angewandt.ziel, images), `since ${ab}` + (bis ? `, until ${bis}` : '')];
    } else if (slideshow.enabled) {
      const filter = diashowKategorien(slideshow);
      const pool = slideshow.favoritesOnly ? 'Favorites'
        : filter.length === 1 ? filter[0]
        : filter.length ? `${filter.length} categories` : 'All images';
      zeile = ['play', HEAD_ICONS.play, 'Slideshow', `${pool}, every ${formatInterval(slideshow.interval)}`];
    } else zeile = gewaehlt;

    const [art, icon, stark, rest] = zeile;
    return jsx('div', { className: 'DynamicBackgrounds-why', 'data-why': art }, [
      regelIcon(icon, 'i'),
      jsx('span', { key: 'l', className: 'DynamicBackgrounds-whyLabel' }, 'Why this image'),
      jsx('span', { key: 't', className: 'DynamicBackgrounds-whyText', title: rest ? `${stark} ${rest}` : stark }, [
        stark, rest ? jsx('span', { key: 'r' }, ' ' + rest) : null
      ]),
      jsx('button', { key: 'b', ref: knopf, type: 'button', className: 'DynamicBackgrounds-btn small', onClick: onRules }, 'Rules')
    ]);
  }

  function DayRibbon({ liste, images, jetzt }) {
    const uhr = new Date();
    const minute = uhr.getHours() * 60 + uhr.getMinutes();
    const kontext = { bilder: images, profile: runtime.profile, gesperrt: privacy.sperre };
    const teile = liste.map((regel, i) => ({ regel, von: minutenVon(regel.ab), bis: i + 1 < liste.length ? minutenVon(liste[i + 1].ab) : 1440 }));
    if (teile[0].von > 0) teile.unshift({ regel: liste[liste.length - 1], von: 0, bis: teile[0].von });

    return jsx('div', { className: 'DynamicBackgrounds-day', 'aria-hidden': 'true' }, [
      jsx('div', { key: 'now', className: 'DynamicBackgrounds-dayNow', style: { left: (minute / 14.4) + '%' } },
        String(uhr.getHours()).padStart(2, '0') + ':' + String(uhr.getMinutes()).padStart(2, '0')),
      jsx('div', { key: 'track', className: 'DynamicBackgrounds-dayTrack' }, teile.map(({ regel, von, bis }) => {
        const zustand = zielZustand(regel.ziel, kontext);
        const aktiv = jetzt.art === 'zeit' && jetzt.grund.ab === regel.ab && minute >= von && minute < bis;
        return jsx('div', {
          key: von,
          className: 'DynamicBackgrounds-daySeg' + (aktiv ? ' on' : '') + (zustand === 'ok' ? '' : ' rest'),
          style: { flex: `${bis - von} 1 0` }
        }, jsx('span', null, zustand === 'ok' ? zielName(regel.ziel, images) : zustand === 'verborgen' ? 'Hidden' : 'Resting'));
      })),
      jsx('div', { key: 'ticks', className: 'DynamicBackgrounds-dayTicks' },
        ['00:00', '06:00', '12:00', '18:00', '24:00'].map(t => jsx('span', { key: t }, t)))
    ]);
  }

  function speicherFehler(titel, text, erneut, zurueck, zurueckText) {
    return jsx('div', { key: 'fail', className: 'DynamicBackgrounds-saveFail' }, [
      jsx('div', { key: 's', className: 'DynamicBackgrounds-status bad', role: 'alert' }, [
        regelIcon(PROFIL_ICONS.alert, 'i', 18),
        jsx('div', { key: 't' }, [jsx('b', { key: 'b' }, titel), jsx('span', { key: 's' }, text)])
      ]),
      jsx('div', { key: 'k', className: 'DynamicBackgrounds-buttons' }, [
        jsx('button', { key: 'a', type: 'button', className: 'DynamicBackgrounds-btn primary small', onClick: erneut }, 'Try again'),
        jsx('button', { key: 'b', type: 'button', className: 'DynamicBackgrounds-btn small', onClick: zurueck }, zurueckText)
      ])
    ]);
  }

  function RuleRow({ regel, images, aktiv, belegt, fehlschlag, onZeit, onZiel, onRemove }) {
    const [text, setText] = useState(regel.ab);
    const [fehler, setFehler] = useState('');
    useEffect(() => { setText(regel.ab); setFehler(''); }, [regel.ab]);
    const zustand = zielZustand(regel.ziel, { bilder: images, profile: runtime.profile, gesperrt: privacy.sperre });
    const art = regel.ziel.art;

    const uebernimm = () => {
      const ab = leseUhrzeit(text);
      if (!ab) return setFehler('Enter a time like 07:30.');
      setText(ab);
      if (ab !== regel.ab && belegt.includes(ab)) return setFehler(`${ab} is already used. Pick another time.`);
      setFehler('');
      if (ab !== regel.ab) onZeit(ab);
    };

    return jsx('div', { className: 'DynamicBackgrounds-rule' }, [
      jsx('input', {
        key: 'zeit', type: 'text', 'aria-label': 'From', inputMode: 'numeric', maxLength: 5, value: text,
        'aria-invalid': !!fehler,
        className: 'DynamicBackgrounds-textInput DynamicBackgrounds-timeInput' + (fehler ? ' bad' : ''),
        onChange: e => setText(e.target.value),
        onBlur: uebernimm,
        onKeyDown: e => { if (e.key === 'Enter') uebernimm(); }
      }),
      jsx('span', { key: 'arrow', className: 'DynamicBackgrounds-arrow' }, regelIcon(BAR_ICONS.chevronRight, 'i', 20)),
      jsx(ZielKnopf, { key: 'ziel', ziel: regel.ziel, images, zustand, aktiv, satz: `From ${regel.ab} show`, onClick: onZiel }),
      entfernKnopf(onRemove),
      fehler ? jsx('p', { key: 'f', className: 'DynamicBackgrounds-fieldNote bad', role: 'alert' }, fehler)
        : zustand !== 'ok' ? ruheNotiz(ruheGrund(regel.ziel, zustand)) : null,
      fehlschlag
    ]);
  }

  const ruheGrund = (ziel, zustand) => zustand === 'verborgen' ? 'Resting. Its target is hidden by privacy.'
    : ziel.art === 'profil' ? 'Resting. The profile was deleted.'
    : ziel.art === 'bild' ? 'Resting. The image was deleted.' : 'Resting. The category has no images.';
  const ruheNotiz = text => jsx('p', { key: 'r', className: 'DynamicBackgrounds-fieldNote' }, [regelIcon(HEAD_ICONS.pause, 'i', 12), ' ' + text]);
  const entfernKnopf = onClick => jsx('button', {
    key: 'weg', type: 'button', className: 'DynamicBackgrounds-rowTool', 'aria-label': 'Remove rule', title: 'Remove rule', onClick
  }, regelIcon(BAR_ICONS.trash, 'i', 18));

  function ZielKnopf({ ziel, images, zustand, ruht, aktiv, satz, onClick }) {
    const art = ziel.art;
    let bild = null;
    if (zustand === 'ok' && art !== 'profil') {
      bild = art === 'bild' ? images.find(b => b.uid === ziel.ref) : images.find(b => bildKategorie(b) === ziel.ref);
    }
    const name = zustand === 'ok' ? zielName(ziel, images) : zustand === 'verborgen' ? 'Hidden right now' : 'Choose a new target';
    return jsx('button', {
      type: 'button', onClick,
      className: 'DynamicBackgrounds-target' + (zustand !== 'ok' || ruht ? ' rest' : aktiv ? ' on' : ''),
      'aria-label': `${satz} ${name}, ${ZIEL_ARTEN[art]}. Change target`
    }, [
      jsx('i', { key: 'i', style: bild ? { backgroundImage: `url("${ensureThumbURL(bild)}")` } : undefined },
        bild ? null : regelIcon(art === 'profil' ? REGEL_ICONS.sliders : REGEL_ICONS.image, 'i', 18)),
      jsx('b', { key: 'b', title: name }, name),
      zustand === 'verborgen' ? null : jsx('span', { key: 'k' }, ZIEL_ARTEN[art]),
      aktiv && zustand === 'ok' ? jsx('em', { key: 'n', className: 'DynamicBackgrounds-tag' }, [regelIcon(HEART_PATH, 'h', 11), 'Now']) : null,
      regelIcon(BAR_ICONS.chevron, 'c', 18)
    ]);
  }

  function TargetPicker({ titel, ziel, start = 'profil', eigenstaendig, images, categories, onPick, onClose }) {
    const [art, setArt] = useState(ziel?.art || start);
    const [suche, setSuche] = useState('');
    const [fehler, setFehler] = useState('');
    const [wartet, setWartet] = useState(false);
    usePrivacy();
    const dialog = useRef(null);
    const suchfeld = useRef(null);
    useEffect(() => {
      const d = dialog.current;
      if (d && !d.open) d.showModal();
      suchfeld.current?.focus();
    }, []);

    const sichtbar = images.filter(b => !privacy.sperre(bildKategorie(b)));
    const suchLabel = { profil: 'Search profiles', kategorie: 'Search categories', bild: 'Search images and categories' }[art];
    const passt = (...texte) => !suche.trim() || texte.some(t => t.toLowerCase().includes(suche.trim().toLowerCase()));
    const eintraege = art === 'profil'
      ? runtime.profile.liste.filter(p => passt(p.name)).map(p => ({ ref: p.uid, name: p.name, klein: 'Profile' }))
      : art === 'kategorie'
        ? categories.filter(c => !privacy.sperre(c) && passt(c)).flatMap(c => {
          const inhalt = sichtbar.filter(b => bildKategorie(b) === c);
          return inhalt.length ? [{ ref: c, name: c, klein: inhalt.length === 1 ? '1 image' : `${inhalt.length} images`, bild: inhalt[0] }] : [];
        })
        : sichtbar.filter(b => passt(bildName(b), bildKategorie(b))).map(b => ({ ref: b.uid, id: b.id, name: bildName(b), klein: bildKategorie(b), bild: b }));

    const waehle = async eintrag => {
      if (wartet) return;
      let ref = eintrag.ref;
      if (art === 'bild' && !ref) {
        setWartet(true);
        try {
          ref = await speicher.sichereUid(eintrag.bild);
        } catch (error) {
          console.error('[DynamicBackgrounds] Could not assign an image identifier:', error);
        }
        setWartet(false);
        if (!ref) return setFehler('Couldn’t use this image. Try again.');
      }
      onPick({ art, ref });
    };

    return jsx('dialog', {
      ref: dialog,
      className: 'DynamicBackgrounds-backup DynamicBackgrounds-picker' + (eigenstaendig ? ' standalone' : ''),
      'aria-label': titel,
      // Keeps Discord from acting on keys typed into the dialog.
      onKeyDown: eigenstaendig ? e => e.stopPropagation() : undefined,
      onCancel: e => { e.preventDefault(); onClose(); }
    }, [
      jsx('div', { key: 'head', className: 'DynamicBackgrounds-fullHead' }, [
        jsx('h2', { key: 'h' }, titel),
        jsx('button', { key: 'x', type: 'button', className: 'DynamicBackgrounds-btn small', onClick: onClose }, 'Cancel')
      ]),
      jsx('div', { key: 'bar', className: 'DynamicBackgrounds-pickerBar' }, [
        jsx(SegmentSwitch, {
          key: 'seg', label: 'Kind of target', value: art, onChange: setArt,
          options: [
            { value: 'profil', label: 'Profile', tooltip: 'Start a profile' },
            { value: 'kategorie', label: 'Category', tooltip: 'Show a category' },
            { value: 'bild', label: 'Image', tooltip: 'Show one image' }
          ]
        }),
        jsx('div', { key: 's', className: 'DynamicBackgrounds-searchBox', role: 'search' }, [
          regelIcon(BAR_ICONS.search, 'i'),
          jsx('input', {
            key: 'f', ref: suchfeld, type: 'text', 'aria-label': suchLabel, placeholder: suchLabel,
            value: suche, onChange: e => setSuche(e.target.value)
          }),
          suche ? jsx('button', {
            key: 'c', type: 'button', className: 'DynamicBackgrounds-searchClose', 'aria-label': 'Clear search',
            onClick: () => { setSuche(''); suchfeld.current?.focus(); }
          }, '×') : null
        ])
      ]),
      fehler ? jsx('p', { key: 'e', className: 'DynamicBackgrounds-fieldNote bad DynamicBackgrounds-pickerNote', role: 'alert' }, fehler) : null,
      jsx('div', { key: 'grid', className: 'DynamicBackgrounds-pickGrid' }, eintraege.length ? eintraege.map(e => {
        const an = ziel?.art === art && ziel.ref === e.ref;
        return jsx('button', {
          key: art + (e.id ?? e.ref), type: 'button', className: 'DynamicBackgrounds-pick', 'aria-pressed': an, onClick: () => waehle(e)
        }, [
          jsx('span', { key: 'w', className: 'DynamicBackgrounds-imageWrapper' + (an ? ' selected' : '') },
            e.bild ? jsx('img', { className: 'DynamicBackgrounds-image', src: ensureThumbURL(e.bild), alt: '', loading: 'lazy' })
              : regelIcon(REGEL_ICONS.sliders, 'i', 28)),
          jsx('span', { key: 'n', className: 'DynamicBackgrounds-figureName' }, [
            jsx('b', { key: 'b', title: e.name }, e.name), jsx('span', { key: 's' }, e.klein)
          ])
        ]);
      }) : jsx('p', { className: 'DynamicBackgrounds-sectionHint DynamicBackgrounds-pickNone' }, suche ? 'No matches.' : 'Nothing to show yet.'))
    ]);
  }

  function RulesView({ images, categories, onBack }) {
    const { verborgen } = usePrivacy();
    const { regeln, jetzt } = useRegelStand(images);
    const [wahl, setWahl] = useState(null);
    const [fehlschlag, setFehlschlag] = useState(null);
    const zurueck = useRef(null), oeffner = useRef(null);
    const wahlOffen = useRef(false);
    wahlOffen.current = !!wahl;
    const { an, liste } = regeln.zeit;

    useEffect(() => { zurueck.current?.focus(); }, []);
    useEffect(() => {
      const onKey = e => {
        if (e.key !== 'Escape' || wahlOffen.current) return;
        e.stopPropagation();
        onBack();
      };
      document.addEventListener('keydown', onKey);
      return () => document.removeEventListener('keydown', onKey);
    }, [onBack]);

    const speichere = (zeit, ab) => {
      const ok = steuerung.speichere({ ...steuerung.regeln(), zeit });
      setFehlschlag(ok ? null : { zeit, ab });
    };
    const speichereServer = server => {
      const ok = steuerung.speichere({ ...steuerung.regeln(), server });
      setFehlschlag(ok ? null : { server });
    };
    const oeffneWahl = neu => {
      oeffner.current = document.activeElement;
      setWahl(neu);
    };
    const schliesseWahl = () => {
      setWahl(null);
      requestAnimationFrame(() => (oeffner.current?.isConnected ? oeffner.current : zurueck.current)?.focus());
    };
    const fuegeHinzu = () => oeffneWahl({ ab: ZEIT_VORSCHLAEGE.find(ab => !liste.some(r => r.ab === ab)), neu: true });
    const waehle = ziel => {
      if (wahl.server) {
        speichereServer(mitServerZiel(steuerung.regeln().server, wahl.server.id, ziel));
        return schliesseWahl();
      }
      const aktuell = steuerung.regeln().zeit;
      const neueListe = wahl.neu
        ? [...aktuell.liste, { ab: wahl.ab, ziel }]
        : aktuell.liste.map(r => r.ab === wahl.ab ? { ab: r.ab, ziel } : r);
      speichere({ an: aktuell.liste.length ? aktuell.an : true, liste: neueListe });
      schliesseWahl();
    };

    const bestimmt = privatGreift(verborgen) ? 'Privacy' : jetzt.art === 'server' ? 'Server' : jetzt.art === 'zeit' ? 'Clock time' : 'Slideshow';
    const plus = text => [regelIcon(BAR_ICONS.plus, 'i'), jsx('span', { key: 't' }, text)];
    const allgemein = fehlschlag?.zeit && !fehlschlag.ab
      ? speicherFehler('Couldn’t save the change', 'Your rules are unchanged.',
        () => speichere(fehlschlag.zeit), () => setFehlschlag(null), 'Discard') : null;

    return jsx('div', { className: 'DynamicBackgrounds-settingsView DynamicBackgrounds-rules' }, [
      jsx('div', { key: 'top', className: 'DynamicBackgrounds-settingsTop' }, [
        jsx('button', {
          key: 'back', ref: zurueck, type: 'button', className: 'DynamicBackgrounds-chip back', title: 'Back to the collection', onClick: onBack
        }, [regelIcon(BAR_ICONS.back, 'i'), jsx('span', { key: 't' }, 'Back')]),
        jsx('h2', { key: 'h', className: 'DynamicBackgrounds-settingsHeading' }, 'Rules'),
        jsx('ol', { key: 'o', className: 'DynamicBackgrounds-order', 'aria-label': 'What decides' },
          ['Privacy', 'Server', 'Clock time', 'Slideshow'].map(name => jsx('li', {
            key: name, className: name === bestimmt ? 'on' : undefined, 'aria-current': name === bestimmt ? 'true' : undefined
          }, [name === bestimmt ? regelIcon(HEART_PATH, 'h', 13) : null, name])))
      ]),
      jsx('div', { key: 'body', className: ['DynamicBackgrounds-settingsBody', runtime.scrollbar?.thin].filter(Boolean).join(' ') }, [
        jsx(ServerSection, {
          key: 'server', images, regeln, jetzt,
          onSave: speichereServer,
          onAdd: () => oeffneWahl({ serverListe: true }),
          onZiel: (server, ziel) => oeffneWahl({ server, ziel }),
          onRemoved: () => zurueck.current?.focus(),
          fehlschlag: fehlschlag?.server
            ? speicherFehler('Couldn’t save the change', 'Your rules are unchanged.',
              () => speichereServer(fehlschlag.server), () => setFehlschlag(null), 'Discard') : null
        }),
        jsx('section', { key: 'clock', className: 'DynamicBackgrounds-settingsSection', 'aria-labelledby': 'DynamicBackgrounds-sec-clock' }, [
          jsx('header', { key: 'h', className: 'DynamicBackgrounds-sectionHead' }, [
            jsx('h3', { key: 't', id: 'DynamicBackgrounds-sec-clock', className: 'DynamicBackgrounds-sectionTitle' }, 'Clock time'),
            jsx('button', {
              key: 's', type: 'button', role: 'switch', 'aria-checked': an, 'aria-label': 'Clock time rules',
              className: 'DynamicBackgrounds-switch' + (an ? ' on' : ''),
              onClick: () => speichere({ an: !an, liste })
            }, jsx('span', { className: 'DynamicBackgrounds-switchKnob' }))
          ]),
          liste.length ? jsx('div', { key: 'b', className: 'DynamicBackgrounds-sectionBody' }, [
            jsx(DayRibbon, { key: 'day', liste, images, jetzt }),
            jsx('div', { key: 'list', className: 'DynamicBackgrounds-ruleList' }, liste.map(regel => jsx(RuleRow, {
              key: regel.ab,
              regel,
              images,
              aktiv: jetzt.art === 'zeit' && jetzt.grund.ab === regel.ab,
              belegt: liste.map(r => r.ab),
              onZeit: ab => speichere({ an, liste: liste.map(r => r.ab === regel.ab ? { ...r, ab } : r) }, regel.ab),
              onZiel: () => oeffneWahl({ ab: regel.ab, ziel: regel.ziel }),
              onRemove: () => {
                const rest = liste.filter(r => r.ab !== regel.ab);
                speichere({ an: an && rest.length > 0, liste: rest });
                zurueck.current?.focus();
              },
              fehlschlag: fehlschlag?.ab === regel.ab
                ? speicherFehler('Couldn’t save the new time', `${regel.ab} still applies.`,
                  () => speichere(fehlschlag.zeit, regel.ab), () => setFehlschlag(null), `Back to ${regel.ab}`) : null
            }))),
            allgemein,
            jsx('div', { key: 'a', className: 'DynamicBackgrounds-sectionActions' }, [
              jsx('button', {
                key: 'b', type: 'button', className: 'DynamicBackgrounds-btn small', disabled: liste.length >= ZEIT_MAX, onClick: fuegeHinzu
              }, plus('Add time')),
              jsx('span', { key: 'n' }, liste.length >= ZEIT_MAX
                ? `${ZEIT_MAX} of ${ZEIT_MAX} times. Remove one to add another.` : `${liste.length} of ${ZEIT_MAX}`)
            ])
          ]) : jsx('div', { key: 'b' }, [
            jsx('p', { key: 'p', className: 'DynamicBackgrounds-sectionHint' }, 'Let a profile, a category or one image start at a time of day.'),
            allgemein,
            jsx('button', {
              key: 'b', type: 'button', className: 'DynamicBackgrounds-btn primary DynamicBackgrounds-firstTime', onClick: fuegeHinzu
            }, plus('Add your first time'))
          ])
        ])
      ]),
      wahl?.serverListe ? jsx(ServerPicker, {
        key: 'servers', belegt: Object.keys(regeln.server.liste), onPick: server => setWahl({ server }), onClose: schliesseWahl
      }) : wahl ? jsx(TargetPicker, {
        key: 'picker', titel: wahl.server ? `On ${wahl.server.name}, show…` : `From ${wahl.ab}, show…`,
        ziel: wahl.ziel, images, categories, onPick: waehle, onClose: schliesseWahl
      }) : null
    ]);
  }

  function gildenStore() {
    try {
      const store = Webpack.getStore?.('GuildStore');
      return typeof store?.getGuild === 'function' && typeof store.getGuilds === 'function' ? store : null;
    } catch (error) {
      console.error('[DynamicBackgrounds] Reading the server list failed:', error);
      return null;
    }
  }

  function serverAus(guild) {
    const id = guild?.id, name = guild?.name;
    if (!istServerId(id) || typeof name !== 'string' || !name) return null;
    let bild = null;
    try {
      bild = guild.getIconURL?.(80, false)
        || (typeof guild.icon === 'string' ? `https://cdn.discordapp.com/icons/${id}/${encodeURIComponent(guild.icon)}.png?size=80` : null);
    } catch (error) {
      console.error('[DynamicBackgrounds] Reading a server icon failed:', error);
    }
    return { id, name, bild: typeof bild === 'string' && /^https:\/\/[^"\\\s]+$/.test(bild) ? bild : null };
  }

  const serverInfo = id => serverAus(gildenStore()?.getGuild(id));

  // null: Discord offers no list. Empty: it has not loaded yet.
  function alleServer() {
    const store = gildenStore();
    return store ? Object.values(store.getGuilds() || {}).map(serverAus).filter(Boolean).sort((a, b) => a.name.localeCompare(b.name)) : null;
  }

  // The first assignment switches server rules on, removing the last one switches them off.
  function mitServerZiel({ an, liste }, id, ziel) {
    const neu = { ...liste };
    if (ziel) neu[id] = ziel;
    else delete neu[id];
    const anzahl = Object.keys(neu).length;
    return { an: Object.keys(liste).length ? an && anzahl > 0 : anzahl > 0, liste: neu };
  }

  const serverMenue = (() => {
    const GRUPPE = 'DynamicBackgrounds-server';
    let entfernen = null, knoten = null, wurzel = null;

    const haken = ({ className }) => jsx('svg', { className, width: 16, height: 16, viewBox: '0 0 24 24', fill: 'currentColor', 'aria-label': 'Selected', role: 'img' },
      jsx('path', { d: 'M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z' }));

    function schliesse() {
      wurzel?.unmount();
      knoten?.remove();
      wurzel = knoten = null;
    }

    function weise(server, ziel) {
      const neu = mitServerZiel(steuerung.regeln().server, server.id, ziel);
      if (!steuerung.speichere({ ...steuerung.regeln(), server: neu })) {
        UI.showToast(`Couldn’t save the server rule for ${server.name}.`, { type: 'error' });
        return;
      }
      if (!ziel) UI.showToast(`Removed the rule for ${server.name}.`, { type: 'success' });
      else if (!neu.an) UI.showToast(`Saved for ${server.name}. Server rules are switched off.`, { type: 'warning' });
      else UI.showToast(`${server.name} now shows ${zielName(ziel, runtime._cachedImages || [])}.`, { type: 'success' });
    }

    function waehleBild(server) {
      schliesse();
      knoten = document.createElement('div');
      document.body.appendChild(knoten);
      wurzel = BdApi.ReactDOM.createRoot(knoten);
      const images = runtime._cachedImages || [];
      const alt = steuerung.regeln().server.liste[server.id];
      wurzel.render(jsx(ErrorBoundary, null, jsx(TargetPicker, {
        titel: `On ${server.name}, show…`, ziel: alt?.art === 'bild' ? alt : null, start: 'bild', eigenstaendig: true,
        images, categories: [...new Set(images.map(bildKategorie))].sort(vergleicheKategorien),
        onPick: ziel => { schliesse(); weise(server, ziel); },
        onClose: schliesse
      })));
    }

    function eintraege(server) {
      const regel = steuerung.regeln().server.liste[server.id];
      const punkt = (id, label, art, ref) => ({
        type: 'text', id, label, icon: regel?.art === art && regel.ref === ref ? haken : undefined,
        action: () => weise(server, { art, ref })
      });
      const bilder = (runtime._cachedImages || []).filter(bild => !privacy.sperre(bildKategorie(bild)));
      const kategorien = [...new Set(bilder.map(bildKategorie))].sort(vergleicheKategorien);
      return [
        {
          type: 'submenu', id: `${GRUPPE}-profile`, label: 'Profile',
          items: runtime.profile.liste.map(p => punkt(`${GRUPPE}-profile-${p.uid}`, p.name, 'profil', p.uid))
        },
        {
          type: 'submenu', id: `${GRUPPE}-category`, label: 'Category', disabled: !kategorien.length,
          items: kategorien.map((name, i) => punkt(`${GRUPPE}-category-${i}`, name, 'kategorie', name))
        },
        {
          type: 'text', id: `${GRUPPE}-image`, label: 'Choose image…', disabled: !bilder.length,
          icon: regel?.art === 'bild' ? haken : undefined, action: () => waehleBild(server)
        },
        ...(regel ? [
          { type: 'separator' },
          { type: 'text', id: `${GRUPPE}-remove`, label: 'Remove rule', danger: true, action: () => weise(server, null) }
        ] : [])
      ];
    }

    // Discord runs this several times per right-click, and a failure must not take its menu down.
    function patch(tree, props) {
      try {
        const id = props?.guild?.id;
        const items = tree?.props?.children;
        if (!istServerId(id) || !Array.isArray(items) || items.some(item => item?.key === GRUPPE)) return;
        const server = { id, name: typeof props.guild.name === 'string' && props.guild.name || 'this server' };
        items.splice(Math.min(2, items.length), 0, jsx(ContextMenu.Group, { key: GRUPPE }, ContextMenu.buildItem({
          type: 'submenu', id: GRUPPE, label: 'Dynamic Background', items: eintraege(server)
        })));
      } catch (error) {
        console.error('[DynamicBackgrounds] Extending the server menu failed:', error);
      }
    }

    return {
      enable() {
        entfernen ||= ContextMenu.patch('guild-context', patch);
      },
      disable() {
        entfernen?.();
        entfernen = null;
        schliesse();
      }
    };
  })();

  function useServerListe() {
    const [, setN] = useState(0);
    useEffect(() => {
      const store = gildenStore();
      const neu = () => setN(n => n + 1);
      store?.addChangeListener?.(neu);
      return () => store?.removeChangeListener?.(neu);
    }, []);
    return alleServer();
  }

  function serverBild(server) {
    if (!server) return jsx('span', { className: 'DynamicBackgrounds-serverIcon unknown', 'aria-hidden': 'true' }, '?');
    const kuerzel = server.name.split(/\s+/).filter(Boolean).slice(0, 2).map(wort => [...wort][0]).join('');
    return jsx('span', {
      className: 'DynamicBackgrounds-serverIcon', 'aria-hidden': 'true',
      style: server.bild ? { backgroundImage: `url("${server.bild}")` } : { backgroundColor: `hsl(${Number(server.id.slice(-6)) % 360} 45% 42%)` }
    }, server.bild ? null : kuerzel);
  }

  const serverStatus = (art, icon, titel, text) => jsx('div', { key: art, className: 'DynamicBackgrounds-status ' + art, role: 'status' }, [
    regelIcon(icon, 'i', 18),
    jsx('div', { key: 't' }, [jsx('b', { key: 'b' }, titel), jsx('span', { key: 's' }, text)])
  ]);

  function ServerSection({ images, regeln, jetzt, onSave, onAdd, onZiel, onRemoved, fehlschlag }) {
    const server = useServerListe();
    const { an, liste } = regeln.server;
    const ids = Object.keys(liste);
    const lesbar = steuerung.serverLesbar();
    const laedt = lesbar && server !== null && !server.length;
    const leer = !ids.length && lesbar && !laedt && server !== null;

    const zeile = id => {
      const ziel = liste[id];
      const info = server?.find(s => s.id === id) || null;
      const verlassen = server !== null && !info;
      const name = info?.name || (verlassen ? 'Unknown server' : 'Server ' + id.slice(-4));
      const zustand = zielZustand(ziel, { bilder: images, profile: runtime.profile, gesperrt: privacy.sperre });
      return jsx('div', { key: id, className: 'DynamicBackgrounds-rule server' }, [
        jsx('div', { key: 's', className: 'DynamicBackgrounds-server' }, [
          jsx(React.Fragment, { key: 'i' }, serverBild(info)),
          jsx('b', { key: 'n', title: name }, name)
        ]),
        jsx('span', { key: 'arrow', className: 'DynamicBackgrounds-arrow' }, regelIcon(BAR_ICONS.chevronRight, 'i', 20)),
        jsx(ZielKnopf, {
          key: 'ziel', ziel, images, zustand, ruht: !lesbar || verlassen, satz: `On ${name} show`,
          aktiv: lesbar && !verlassen && jetzt.art === 'server' && jetzt.grund.serverId === id,
          onClick: () => onZiel({ id, name }, ziel)
        }),
        entfernKnopf(() => { onSave(mitServerZiel(regeln.server, id, null)); onRemoved(); }),
        verlassen ? ruheNotiz('Resting. You are no longer on this server.')
          : zustand !== 'ok' ? ruheNotiz(ruheGrund(ziel, zustand)) : null
      ]);
    };

    const hinzu = (className, text, disabled) => jsx('button', {
      key: 'add', type: 'button', className, disabled, onClick: onAdd
    }, [regelIcon(BAR_ICONS.plus, 'i'), jsx('span', { key: 't' }, text)]);

    let inhalt;
    if (laedt) {
      inhalt = [
        serverStatus('info', REGEL_ICONS.info, 'Loading your servers…', 'Rules start as soon as Discord is ready.'),
        jsx('div', { key: 'a', className: 'DynamicBackgrounds-sectionActions' }, hinzu('DynamicBackgrounds-btn small', 'Add server', true))
      ];
    } else if (leer) {
      inhalt = [
        jsx('p', { key: 'p', className: 'DynamicBackgrounds-sectionHint' }, 'Give a server its own profile, category or image.' + (runtime.settings.addContextMenu ? ' You can also right-click its icon.' : '')),
        fehlschlag,
        hinzu('DynamicBackgrounds-btn primary DynamicBackgrounds-firstTime', 'Add your first server')
      ];
    } else {
      const uhr = regeln.zeit.an && regeln.zeit.liste.length;
      inhalt = [
        lesbar ? null : serverStatus('warn', REGEL_ICONS.warn, 'Discord doesn’t tell us the open server', 'Your server rules are resting. Clock time and slideshow keep working.'),
        ids.length ? jsx('div', { key: 'list', className: 'DynamicBackgrounds-ruleList' }, ids.map(zeile)) : null,
        fehlschlag,
        lesbar ? jsx('div', { key: 'a', className: 'DynamicBackgrounds-sectionActions' }, [
          server ? hinzu('DynamicBackgrounds-btn small', 'Add server', false) : null,
          jsx('span', { key: 'n' }, server ? `Other servers and DMs ${uhr ? 'follow the clock' : 'keep your usual setup'}.` : runtime.settings.addContextMenu ? 'Right-click a server icon to add one.' : '')
        ]) : null
      ];
    }

    return jsx('section', { className: 'DynamicBackgrounds-settingsSection', 'aria-labelledby': 'DynamicBackgrounds-sec-server' }, [
      jsx('header', { key: 'h', className: 'DynamicBackgrounds-sectionHead' }, [
        jsx('h3', { key: 't', id: 'DynamicBackgrounds-sec-server', className: 'DynamicBackgrounds-sectionTitle' }, 'Servers'),
        jsx('button', {
          key: 's', type: 'button', role: 'switch', 'aria-checked': an, 'aria-label': 'Server rules',
          className: 'DynamicBackgrounds-switch' + (an ? ' on' : ''),
          onClick: () => onSave({ an: !an, liste })
        }, jsx('span', { className: 'DynamicBackgrounds-switchKnob' }))
      ]),
      jsx('div', { key: 'b', className: 'DynamicBackgrounds-sectionBody' }, inhalt)
    ]);
  }

  function ServerPicker({ belegt, onPick, onClose }) {
    const server = useServerListe() || [];
    const [suche, setSuche] = useState('');
    const dialog = useRef(null);
    useEffect(() => {
      const d = dialog.current;
      if (d && !d.open) d.showModal();
      d?.querySelector('input')?.focus();
    }, []);
    const frei = server.filter(s => !belegt.includes(s.id));
    const treffer = frei.filter(s => s.name.toLowerCase().includes(suche.trim().toLowerCase()));

    return jsx('dialog', {
      ref: dialog,
      className: 'DynamicBackgrounds-backup DynamicBackgrounds-picker',
      'aria-label': 'Choose a server',
      onCancel: e => { e.preventDefault(); onClose(); }
    }, [
      jsx('div', { key: 'head', className: 'DynamicBackgrounds-fullHead' }, [
        jsx('h2', { key: 'h' }, 'Choose a server'),
        jsx('button', { key: 'x', type: 'button', className: 'DynamicBackgrounds-btn small', onClick: onClose }, 'Cancel')
      ]),
      jsx('div', { key: 'bar', className: 'DynamicBackgrounds-pickerBar' },
        jsx('div', { className: 'DynamicBackgrounds-searchBox', role: 'search' }, [
          regelIcon(BAR_ICONS.search, 'i'),
          jsx('input', { key: 'f', type: 'text', 'aria-label': 'Search servers', placeholder: 'Search servers', value: suche, onChange: e => setSuche(e.target.value) })
        ])),
      jsx('div', { key: 'grid', className: 'DynamicBackgrounds-pickGrid' }, treffer.length ? treffer.map(s =>
        jsx('button', { key: s.id, type: 'button', className: 'DynamicBackgrounds-pick', onClick: () => onPick({ id: s.id, name: s.name }) }, [
          jsx('span', { key: 'w', className: 'DynamicBackgrounds-imageWrapper' }, serverBild(s)),
          jsx('span', { key: 'n', className: 'DynamicBackgrounds-figureName' }, jsx('b', { title: s.name }, s.name))
        ])) : jsx('p', { className: 'DynamicBackgrounds-sectionHint DynamicBackgrounds-pickNone' }, frei.length ? 'No matches.' : 'Every server has a rule already.'))
    ]);
  }

  function TrophyButton({ onClick }) {
    const { level, titel } = useErfolge(), [settings] = useSettings();
    const stufe = level.level, name = gewaehlterTitel(titel, settings.achievements?.title);
    return jsx(BarButton, {
      label: 'Achievements',
      tooltip: (stufe ? 'Achievements (level ' + stufe + ')' : 'Achievements') + (name ? ', ' + name : ''),
      path: BAR_ICONS.trophy,
      badge: stufe || null,
      sub: name,
      onClick
    });
  }

  const trophyTilt = makeTilt(0, 0, false);

  function TrophyView({ onBack }) {
    const { karten, level, belohnungen, titel } = useErfolge();
    const [settings] = useSettings();
    const [reiter, setReiter] = useState('all');
    const [filter, setFilter] = useState('all');
    const [suche, setSuche] = useState('');
    const seite = trophaeenSeite(karten, { reiter, filter, suche });
    const kopf = trophaeenKopf(karten, level, belohnungen, titel, settings.achievements?.title);
    const istRewards = seite.aktiv === 'rewards';

    useEffect(() => {
      const onKey = e => { if (e.key === 'Escape') { e.stopPropagation(); onBack(); } };
      document.addEventListener('keydown', onKey);
      return () => document.removeEventListener('keydown', onKey);
    }, [onBack]);

    const karte = k => jsx('div', {
      key: k.id,
      className: 'DynamicBackgrounds-trophyCard' + (k.verdeckt ? ' secret' : ''),
      'data-tier': k.stufeName || undefined,
      ...(k.stufe ? trophyTilt : {})
    }, [
      jsx('div', { key: 'h', className: 'DynamicBackgrounds-trophyHead' }, [
        jsx('span', { key: 'n', className: 'DynamicBackgrounds-trophyName' }, k.name),
        lohnText(k) ? jsx('button', { key: 'g', type: 'button', className: 'DynamicBackgrounds-trophyGift', 'aria-label': lohnText(k), 'data-tip': lohnText(k) }, symbol(BAR_ICONS.gift, 14)) : null,
        jsx('span', { key: 't', className: 'DynamicBackgrounds-trophyTier' }, k.stufeName ? k.stufeName.charAt(0).toUpperCase() + k.stufeName.slice(1) : 'Locked')
      ]),
      jsx('p', { key: 'x', className: 'DynamicBackgrounds-trophyText' }, k.text),
      k.verdeckt ? null : jsx('div', {
        key: 'bar', className: 'DynamicBackgrounds-trophyBar', role: 'progressbar', 'aria-label': k.name,
        'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(k.anteil * 100)
      }, jsx('div', { className: 'DynamicBackgrounds-trophyFill', style: { transform: 'scaleX(' + k.anteil + ')' } })),
      jsx('span', { key: 'f', className: 'DynamicBackgrounds-trophyProgress' }, k.fortschritt)
    ]);

    return jsx('div', { className: 'DynamicBackgrounds-settingsView DynamicBackgrounds-trophyView' }, [
      jsx('div', { key: 'top', className: 'DynamicBackgrounds-settingsTop' }, [
        jsx('button', { key: 'back', type: 'button', className: 'DynamicBackgrounds-chip back', title: 'Back to the collection', onClick: onBack }, [
          jsx('svg', { key: 'i', width: 16, height: 16, viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true' }, jsx('path', { d: BAR_ICONS.back })),
          jsx('span', { key: 't' }, 'Back')
        ]),
        jsx('h2', { key: 'h', className: 'DynamicBackgrounds-settingsHeading' }, 'Achievements')
      ]),
      jsx('div', { key: 'body', className: ['DynamicBackgrounds-settingsBody', runtime.scrollbar?.thin].filter(Boolean).join(' ') }, kopf.gesamt ? [
        jsx('div', { key: 'head', className: 'DynamicBackgrounds-settingsSection DynamicBackgrounds-trophyHeader' }, [
          jsx('div', { key: 'lv', className: 'DynamicBackgrounds-trophyLevel' }, [
            jsx('span', { key: 'n', className: 'DynamicBackgrounds-trophyLevelNum' }, 'Level ' + kopf.level),
            jsx('div', {
              key: 'bar', className: 'DynamicBackgrounds-trophyBar DynamicBackgrounds-trophyLevelBar', role: 'progressbar', 'aria-label': 'Progress to level ' + kopf.naechstes,
              'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(kopf.anteil * 100)
            }, jsx('div', { className: 'DynamicBackgrounds-trophyFill', style: { transform: 'scaleX(' + kopf.anteil + ')' } })),
            jsx('span', { key: 'p', className: 'DynamicBackgrounds-trophyProgress' }, kopf.bisNaechstes + (kopf.bisNaechstes === 1 ? ' point' : ' points') + ' to level ' + kopf.naechstes)
          ]),
          jsx('div', { key: 'sum', className: 'DynamicBackgrounds-trophySummary' }, [
            kopf.titel ? jsx('span', { key: 't', className: 'DynamicBackgrounds-trophyTitle' }, ['Title: ', jsx('strong', { key: 'n' }, kopf.titel)]) : null,
            jsx('span', { key: 'a' }, [jsx('strong', { key: 'n' }, kopf.stufen), ' of ' + kopf.stufenGesamt + ' levels reached']),
            jsx('span', { key: 'b' }, [jsx('strong', { key: 'n' }, kopf.erreicht), ' of ' + kopf.gesamt + ' achievements unlocked']),
            jsx('span', { key: 'x' }, [jsx('strong', { key: 'n' }, kopf.extras), ' of ' + kopf.extrasGesamt + ' extras unlocked'])
          ])
        ]),
        jsx('div', { key: 'tabs', role: 'tablist', 'aria-label': 'Achievement groups', className: 'DynamicBackgrounds-trophyTabs' }, seite.reiter.map(r => jsx('button', {
          key: r.id, type: 'button', role: 'tab', 'aria-selected': r.id === seite.aktiv,
          className: 'DynamicBackgrounds-trophyTab' + (r.id === seite.aktiv ? ' active' : ''),
          onClick: () => setReiter(r.id)
        }, r.anzahl == null ? r.text : [r.text, jsx('span', { key: 'c', className: 'DynamicBackgrounds-trophyTabCount' }, r.anzahl)]))),
        istRewards ? null : jsx('div', { key: 'ctl', className: 'DynamicBackgrounds-trophyControls' }, [
          jsx('div', { key: 'f', className: 'DynamicBackgrounds-filterChips', role: 'group', 'aria-label': 'Filter' }, TROPHAEEN_FILTER.map(([id, text]) => jsx('button', {
            key: id, type: 'button', 'aria-pressed': id === seite.filter,
            className: 'DynamicBackgrounds-filterChip' + (id === seite.filter ? ' active' : ''),
            onClick: () => setFilter(id)
          }, text))),
          jsx('input', {
            key: 's', type: 'search', className: 'DynamicBackgrounds-trophySearch', placeholder: 'Search by name', 'aria-label': 'Search achievements by name', value: suche,
            onChange: e => setSuche(e.target.value),
            onKeyDown: e => { if (e.key === 'Escape' && suche) { e.stopPropagation(); setSuche(''); } }
          })
        ]),
        ...(istRewards ? belohnungsAnsicht(belohnungen, titel, settings) : seite.gruppen.length ? seite.gruppen.map(g => jsx('section', { key: g.bereich, className: 'DynamicBackgrounds-settingsSection' }, [
          jsx('h3', { key: 't', className: 'DynamicBackgrounds-sectionTitle' }, g.bereich),
          jsx('div', { key: 'g', className: 'DynamicBackgrounds-trophyGrid' }, g.karten.map(karte))
        ])) : [jsx('p', { key: 'leer', className: 'DynamicBackgrounds-sectionHint' }, 'No achievements match.')])
      ] : [jsx('p', { key: 'leer', className: 'DynamicBackgrounds-sectionHint' }, 'Achievements are loading.')])
    ]);
  }

  function belohnungsAnsicht(belohnungen, titel, settings) {
    const statusText = e => e.status === 'free' ? 'Unlocked' : e.status === 'soon' ? 'Unlocked, coming soon' : 'Locked';
    const eintrag = e => jsx('div', { key: e.id, className: 'DynamicBackgrounds-rewardItem' + (e.gewaehlt ? ' on' : ''), 'data-status': e.status }, [
      jsx('div', { key: 'h', className: 'DynamicBackgrounds-rewardHead' }, [
        e.status === 'locked' ? symbol(BAR_ICONS.lock, 13, 'l') : null,
        jsx('span', { key: 'n', className: 'DynamicBackgrounds-rewardName' }, e.name),
        jsx('span', { key: 's', className: 'DynamicBackgrounds-rewardStatus' }, statusText(e))
      ]),
      jsx('p', { key: 'b', className: 'DynamicBackgrounds-trophyText' }, e.bedingung),
      e.anwendbar ? jsx('button', {
        key: 'a', type: 'button', 'aria-pressed': e.gewaehlt, className: 'DynamicBackgrounds-filterChip' + (e.gewaehlt ? ' active' : ''),
        onClick: () => setzeEinstellung(e.feld[0], e.feld[1], e.gewaehlt ? e.standard : e.wert)
      }, e.gewaehlt ? 'Applied' : 'Apply') : null
    ]);
    return [
      jsx('p', { key: 'note', className: 'DynamicBackgrounds-sectionHint' }, 'Unlocked extras can be applied here. Extras marked "coming soon" are unlocked, but their effect is still to come.'),
      ...belohnungsGruppen(belohnungen, titel, settings).map(g => jsx('section', { key: g.art, className: 'DynamicBackgrounds-settingsSection' }, [
        jsx('h3', { key: 't', className: 'DynamicBackgrounds-sectionTitle' }, g.text + ' (' + g.freigeschaltet + ' of ' + g.gesamt + ')'),
        jsx('div', { key: 'g', className: 'DynamicBackgrounds-rewardGrid' }, g.eintraege.map(eintrag))
      ]))
    ];
  }

  function SettingsView({ categories, onBack }) {
    const [settings] = useSettings();
    const { verborgen } = usePrivacy();
    const tr = settings.transition || {};
    const sl = settings.slideshow || {};
    const adj = settings.adjustment || {};
    const ach = settings.achievements || {};
    const { belohnungen, titel } = useErfolge();
    const funken = (() => { const b = (belohnungen || []).find(x => x.id === 'ember-sparks'); return { status: b?.status || 'locked', hinweis: b ? extraHinweis(b) : '' }; })();
    const filter = diashowKategorien(sl);
    const profil = runtime.profile && aktivesProfil();
    const scope = (key, text, detail) => jsx('h3', {
      key, className: 'DynamicBackgrounds-profileScope'
    }, [jsx('strong', { key: 'text' }, text), jsx('span', { key: 'detail', title: detail }, detail)]);

    useEffect(() => {
      const onKey = e => { if (e.key === 'Escape') { e.stopPropagation(); onBack(); } };
      document.addEventListener('keydown', onKey);
      return () => document.removeEventListener('keydown', onKey);
    }, [onBack]);

    const regler = (schluessel, label) => {
      const a = ANPASSUNGEN[schluessel];
      return jsx(SliderRow, {
        key: schluessel,
        label,
        value: adj[schluessel] ?? defaultSettings.adjustment[schluessel],
        min: a.min, max: a.max, step: a.nachkomma ? Math.pow(10, -a.nachkomma) : 1,
        suffix: a.einheit ? ' ' + a.einheit : '',
        standard: defaultSettings.adjustment[schluessel],
        onLive: v => zeigeAnpassung(schluessel, v),
        onCommit: v => setzeEinstellung('adjustment', schluessel, v)
      });
    };
    const kategorienChip = (key, text, aktiv, onClick) => jsx('button', {
      key, type: 'button', 'aria-pressed': aktiv,
      className: 'DynamicBackgrounds-filterChip' + (aktiv ? ' active' : ''),
      onClick
    }, text);

    return jsx('div', { className: 'DynamicBackgrounds-settingsView' }, [
      jsx('div', { key: 'top', className: 'DynamicBackgrounds-settingsTop' }, [
        jsx('button', {
          key: 'back',
          type: 'button',
          className: 'DynamicBackgrounds-chip back',
          title: 'Back to the collection',
          onClick: onBack
        }, [
          jsx('svg', { key: 'i', width: 16, height: 16, viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true' }, jsx('path', { d: BAR_ICONS.back })),
          jsx('span', { key: 't' }, 'Back')
        ]),
        jsx('h2', { key: 'h', className: 'DynamicBackgrounds-settingsHeading' }, 'Settings')
      ]),
      jsx('div', { key: 'body', className: ['DynamicBackgrounds-settingsBody', runtime.scrollbar?.thin].filter(Boolean).join(' ') }, [
        profil && profil.uid !== runtime.profile.gewaehlt ? jsx('p', {
          key: 'temporary', className: 'DynamicBackgrounds-profileEditing'
        }, [profilIcon(PROFIL_ICONS.clock, 'clock'), jsx('span', { key: 'note' }, `You are editing ${profil.name}. Changes stay in this profile.`)]) : null,
        scope('profileScope', 'In this profile', profil?.name),
        jsx(SettingsSection, { key: 'playback', id: 'playback', title: 'Slideshow', bereich: 'playback', settings }, [
          jsx(SwitchRow, { key: 'on', label: 'Change images automatically', checked: !!sl.enabled, onChange: v => setzeEinstellung('slideshow', 'enabled', v) }),
          jsx(SliderRow, { key: 'int', label: 'Interval', value: (sl.interval ?? defaultSettings.slideshow.interval) / 1000, min: 1, max: 600, suffix: ' s', freiesFeld: true, standard: defaultSettings.slideshow.interval / 1000, onCommit: v => setzeEinstellung('slideshow', 'interval', v * 1000) }),
          jsx(SwitchRow, { key: 'shuf', label: 'Shuffle', note: 'Shows each image once per shuffle round.', checked: !!sl.shuffle, onChange: v => setzeEinstellung('slideshow', 'shuffle', v) }),
          jsx(SwitchRow, { key: 'fav', label: 'Favorites only', note: 'Uses all images while none is marked as favorite.', checked: !!sl.favoritesOnly, onChange: v => setzeEinstellung('slideshow', 'favoritesOnly', v) }),
          jsx('div', { key: 'cat', className: 'DynamicBackgrounds-row stacked' }, [
            jsx('span', { key: 'l', className: 'DynamicBackgrounds-rowLabel' }, 'Categories used'),
            jsx('div', { key: 'c', className: 'DynamicBackgrounds-filterChips' }, [
              kategorienChip('all', 'All categories', !filter.length, () => setzeKategorienFilter([])),
              ...[...categories].sort(vergleicheKategorien).map(cat => kategorienChip(cat, cat, filter.includes(cat),
                () => setzeKategorienFilter(filter.includes(cat) ? filter.filter(c => c !== cat) : [...filter, cat])))
            ])
          ])
        ]),
        jsx(SettingsSection, { key: 'image', id: 'image', title: 'Adjustments', hint: 'Position only moves the image where it is larger than the screen. Parallax makes the image follow the mouse a little; 0 turns it off and it stays off while reduced motion is requested.', bereich: 'image', settings }, [
          regler('dimming', 'Dimming'),
          jsx(SwitchRow, { key: 'autoDimming', label: 'Auto-dim bright images', checked: adj.autoDimming === true, onChange: v => setzeEinstellung('adjustment', 'autoDimming', v) }),
          regler('blur', 'Blur'),
          regler('grayscale', 'Grayscale'),
          regler('saturate', 'Saturation'),
          regler('contrast', 'Contrast'),
          regler('xPosition', 'Position X'),
          regler('yPosition', 'Position Y'),
          regler('parallax', 'Parallax')
        ]),
        jsx(SettingsSection, { key: 'transition', id: 'transition', title: 'Transition', hint: 'How the background changes from one image to the next.', bereich: 'transition', settings }, [
          jsx(SwitchRow, { key: 'on', label: 'Animate image changes', checked: !!tr.enabled, onChange: v => setzeEinstellung('transition', 'enabled', v) }),
          jsx(SliderRow, { key: 'dur', label: 'Duration', value: tr.duration ?? defaultSettings.transition.duration, min: 0, max: 10000, step: 50, suffix: ' ms', standard: defaultSettings.transition.duration, disabled: !tr.enabled, onCommit: v => setzeEinstellung('transition', 'duration', v) }),
          jsx(EffectGrid, { key: 'fx', label: 'Transition effect', kind: 'transition', effects: waehlbareArten(transitionTypes, belohnungen, 'transition'), value: tr.type || 'fade', onSelect: n => setzeEinstellung('transition', 'type', n), gesperrt: gesperrteExtras(belohnungen, 'transition', waehlbareArten(transitionTypes, belohnungen, 'transition').map(([n]) => n)) })
        ]),
        jsx(SettingsSection, { key: 'ambient', id: 'ambient', title: 'Ambient', hint: 'Slow motion that stays on the image. It works with every transition, even when transitions are off. Atmosphere adds smoke, glitter, snow, blossoms and more above the image and combines with any ambient effect.', bereich: 'ambient', settings }, [
          jsx(EffectGrid, { key: 'fx', label: 'Ambient effect', kind: 'ambient', effects: waehlbareArten(ambientTypes, belohnungen, 'ambient'), value: tr.ambient || 'none', onSelect: n => setzeEinstellung('transition', 'ambient', n), gesperrt: gesperrteExtras(belohnungen, 'ambient', waehlbareArten(ambientTypes, belohnungen, 'ambient').map(([n]) => n)) }),
          jsx(SliderRow, {
            key: 'speed', label: 'Speed', value: tr.ambientSpeed ?? defaultSettings.transition.ambientSpeed, min: 10, max: 600, step: 5, suffix: ' %', standard: defaultSettings.transition.ambientSpeed,
            disabled: (tr.ambient || 'none') === 'none',
            onLive: v => backgroundLayer.bgContainer()?.style.setProperty('--dynbg-ambient-factor', String(100 / (v || 100))),
            onCommit: v => setzeEinstellung('transition', 'ambientSpeed', v)
          }),
          jsx('div', { key: 'atl', className: 'DynamicBackgrounds-row stacked' }, jsx('span', { className: 'DynamicBackgrounds-rowLabel' }, 'Atmosphere')),
          jsx(EffectGrid, { key: 'atfx', label: 'Atmosphere effect', kind: 'atmosphere', effects: waehlbareArten(atmosphereTypes, belohnungen, 'atmosphere'), value: tr.atmosphere || 'none', onSelect: n => setzeEinstellung('transition', 'atmosphere', n), gesperrt: gesperrteExtras(belohnungen, 'atmosphere', waehlbareArten(atmosphereTypes, belohnungen, 'atmosphere').map(([n]) => n)) }),
          jsx(SliderRow, {
            key: 'atst', label: 'Atmosphere strength', value: tr.atmosphereStrength ?? defaultSettings.transition.atmosphereStrength, min: ATMOSPHERE_GRENZEN.strength.min, max: ATMOSPHERE_GRENZEN.strength.max, step: 1, suffix: ' %', standard: defaultSettings.transition.atmosphereStrength,
            disabled: (tr.atmosphere || 'none') === 'none',
            onLive: v => atmosphaere.zeigeWert('strength', v),
            onCommit: v => setzeEinstellung('transition', 'atmosphereStrength', v)
          }),
          jsx(SliderRow, {
            key: 'atsp', label: 'Atmosphere speed', value: tr.atmosphereSpeed ?? defaultSettings.transition.atmosphereSpeed, min: ATMOSPHERE_GRENZEN.speed.min, max: ATMOSPHERE_GRENZEN.speed.max, step: 5, suffix: ' %', standard: defaultSettings.transition.atmosphereSpeed,
            disabled: (tr.atmosphere || 'none') === 'none',
            onLive: v => atmosphaere.zeigeWert('speed', v),
            onCommit: v => setzeEinstellung('transition', 'atmosphereSpeed', v)
          }),
          jsx(SwitchRow, { key: 'atp', label: 'Pause when Discord is not focused', note: 'The atmosphere always stands still while the window is hidden.', checked: settings.atmospherePause === true, onChange: v => setzeEinstellung(null, 'atmospherePause', v) })
        ]),
        jsx(SettingsSection, { key: 'ember', id: 'ember', title: 'Ember and smoke', hint: 'Lets the cigarette in an image glow and smoke. Right-click an image in a category and choose "Place ember and smoke" to set the places. The image itself is never changed. Look and timing are set per image in the ember editor.', bereich: 'ember', settings }, [
          jsx(SwitchRow, { key: 'on', label: 'Show ember and smoke', checked: settings.ember.enabled, onChange: v => setzeEinstellung('ember', 'enabled', v) }),
          jsx(SwitchRow, { key: 'gl', label: 'Ember', note: 'Off: smoke is only exhaled, no ember glows or smokes.', checked: settings.ember.glow, disabled: !settings.ember.enabled, onChange: v => setzeEinstellung('ember', 'glow', v) }),
          jsx(SwitchRow, { key: 'ex', label: 'Exhale', note: 'Off: only the ember glows and smokes, nobody blows out smoke.', checked: settings.ember.exhale, disabled: !settings.ember.enabled, onChange: v => setzeEinstellung('ember', 'exhale', v) }),
          jsx(SwitchRow, { key: 'sp0', label: 'Sparks', note: funken.status === 'free' ? 'Tiny sparks now and then lift off the ember, more when it is drawn on.' : 'Locked: ' + funken.hinweis, checked: settings.ember.sparks === true && funken.status === 'free', disabled: !settings.ember.enabled || !settings.ember.glow || funken.status !== 'free', onChange: v => setzeEinstellung('ember', 'sparks', v) })
        ]),
        scope('sharedScope', 'For all profiles', 'Images, privacy, shortcuts'),
        jsx(SettingsSection, { key: 'privacy', id: 'privacy', title: 'Privacy', hint: 'Mark categories as private, then hide them with one switch. Hidden categories disappear from the manager and are never shown as background. Only the display is filtered: saving, backups and exports always include every image.', bereich: 'privacy', settings }, [
          jsx(SwitchRow, { key: 'hide', label: 'Hide private categories', note: 'The same switch as in the header of the manager.', checked: !!settings.privacyHidden, onChange: v => setzeEinstellung(null, 'privacyHidden', v) }),
          jsx(SwitchRow, { key: 'auto', label: 'Hide automatically in Streamer Mode', note: 'Private categories are hidden while Discord\'s Streamer Mode is on, or when its state cannot be read.', checked: settings.privacyAuto !== false, onChange: v => setzeEinstellung(null, 'privacyAuto', v) }),
          jsx(KeyRow, { key: 'key', label: 'Switch key', name: 'Privacy switch', schluessel: 'privacyKey', anderer: 'photoKey' }),
          jsx('div', { key: 'cat', className: 'DynamicBackgrounds-row stacked' }, [
            jsx('span', { key: 'l', className: 'DynamicBackgrounds-rowLabel' }, 'Private categories'),
            verborgen
              ? jsx('span', { key: 'n', className: 'DynamicBackgrounds-rowNote' }, 'Private categories are hidden right now. Show them to change this list.')
              : jsx('div', { key: 'c', className: 'DynamicBackgrounds-filterChips' }, [...categories].sort(vergleicheKategorien).map(cat =>
                  kategorienChip(cat, cat, istPrivateKategorie(settings, cat),
                    () => settingsStore.setze(prev => mitPrivaterKategorie(prev, cat, !istPrivateKategorie(prev, cat))))))
          ])
        ]),
        jsx(SettingsSection, { key: 'points', id: 'ember-points', title: 'Ember and smoke points', settings }, [
          jsx('div', { key: 'weg', className: 'DynamicBackgrounds-row' }, [
            jsx('span', { key: 'l', className: 'DynamicBackgrounds-rowLabel' }, 'Points of all images'),
            kategorienChip('wegKnopf', 'Remove all', false, () => {
              if (!glutDaten.hatWelche()) return UI.showToast('There are no points to remove.', { type: 'info' });
              UI.showConfirmationModal('Remove all points', 'This removes the ember and smoke of every image, including hidden ones. The images themselves stay untouched.', {
                danger: true,
                confirmText: 'Remove all',
                onConfirm: () => { emberEditor.schliesse(); glutDaten.leereAlle(); glut.erneuere(); UI.showToast('All points removed.', { type: 'success' }); }
              });
            })
          ])
        ]),
        jsx(SettingsSection, { key: 'hover', id: 'hover', title: 'Category hover', hint: 'What a category stack does when the mouse moves over it. Random gives every category its own effect until the manager is closed.', bereich: 'hover', settings }, [
          jsx(EffectGrid, { key: 'fx', label: 'Category hover effect', kind: 'hover', effects: [...Object.entries(hoverEffects), [HOVER_RANDOM, 'Random']], value: settings.hoverEffect || HOVER_STANDARD, onSelect: n => setzeEinstellung(null, 'hoverEffect', n) })
        ]),
        jsx(SettingsSection, { key: 'photo', id: 'photo', title: 'Photo mode', hint: 'Hold the key to hide Discord and see only the background. Dimming and blur are off while it is active. The key works only while Discord has focus and never types into text fields. Private categories stay hidden while they are hidden.', bereich: 'photo', settings }, [
          jsx(KeyRow, { key: 'key', label: 'Hold key', name: 'Photo mode', schluessel: 'photoKey', anderer: 'privacyKey', note: 'A key without Ctrl, Alt or Meta must be a function key.' })
        ]),
        jsx(SettingsSection, { key: 'achievements', id: 'achievements', title: 'Achievements', hint: 'Cards with levels for collecting, sorting and trying things out. They only change how things look and never lock a feature. Progress stays on this computer. Pop-ups never show images or category names.', bereich: 'achievements', settings }, [
          jsx(SwitchRow, { key: 'on', label: 'Achievements', note: 'Off: nothing is counted, no pop-ups, no trophy page. Progress is kept.', checked: !!ach.enabled, onChange: v => schalteErfolge(v) }),
          jsx(SwitchRow, { key: 'pop', label: 'Pop-ups', note: 'A small card appears when you reach a level. Hidden while Streamer Mode or the privacy switch is on.', checked: ach.popups !== false, disabled: !ach.enabled, onChange: v => setzeEinstellung('achievements', 'popups', v) }),
          ...[['popup', 'Popup style', 'Default'], ['scheme', 'Manager scheme', 'Default'], ['frame', 'Tile frame', 'None'], ['shine', 'Tile shine', 'None'], ['title', 'Title', 'None']].map(([art, text, neutral]) =>
            jsx(ExtraAuswahl, { key: 'x-' + art, label: text, art, neutral, belohnungen, titel, settings })),
          jsx('div', { key: 'reset', className: 'DynamicBackgrounds-row' }, [
            jsx('span', { key: 'l', className: 'DynamicBackgrounds-rowLabel' }, 'Progress'),
            jsx(ResetErfolgeKnopf, { key: 'k', disabled: !ach.enabled })
          ])
        ]),
        jsx(HelpSection, { key: 'help', settings })
      ])
    ]);
  }

  function schalteErfolge(an) {
    return Promise.resolve().then(() => erfolge.schalte(an)).catch(err => console.error('[DynamicBackgrounds] Achievements could not be switched:', err));
  }

  function setzeErfolgeZurueck() {
    try {
      erfolge.zuruecksetzen();
      UI.showToast('Achievements reset.', { type: 'success' });
      return true;
    } catch (err) {
      console.error('[DynamicBackgrounds] Achievements could not be reset:', err);
      UI.showToast('Achievements could not be reset.', { type: 'error' });
      return false;
    }
  }

  function ResetErfolgeKnopf({ disabled }) {
    const [sicher, setSicher] = useState(false);
    useEffect(() => {
      if (!sicher) return undefined;
      const t = setTimeout(() => setSicher(false), 4000);
      return () => clearTimeout(t);
    }, [sicher]);
    return jsx('button', {
      type: 'button', disabled,
      className: 'DynamicBackgrounds-filterChip' + (sicher ? ' active' : ''),
      onBlur: () => setSicher(false),
      onClick: () => {
        if (!sicher) return setSicher(true);
        setSicher(false);
        setzeErfolgeZurueck();
      }
    }, sicher ? 'Sure? Click again' : 'Reset achievements');
  }

  const imageMenu = (() => {
    let removers = [];

    // Als Text gefiltert, weil eine Neukodierung signierte Adressen ungültig machen kann.
    const originalUrl = (address) => {
      let url;
      try {
        url = new URL(address);
      } catch {
        return address;
      }
      const isMediaServer = url.hostname === "media.discordapp.net";
      if (url.hostname === "cdn.discordapp.com") return address;

      const dropped = isMediaServer ? ["size", "width", "height", "quality", "format"] : ["width", "height"];
      const parts = url.search.slice(1).split("&");
      const kept = parts.filter((part) => !dropped.includes(part.split("=")[0]));
      if (!isMediaServer && kept.length === parts.length) return address;

      if (isMediaServer) url.hostname = "cdn.discordapp.com";
      url.search = kept.join("&");
      return url.href;
    };

    const fileName = (address) => {
      const segment = new URL(address).pathname.split("/").filter(Boolean).pop() || "image";
      try {
        return decodeURIComponent(segment);
      } catch {
        return segment;
      }
    };

    const addImage = async (source) => {
      try {
        const address = originalUrl(source);
        const response = await fetch(address);
        if (!response.ok) throw new Error(`Download failed (HTTP ${response.status})`);

        const blob = await response.blob();
        const head = new Uint8Array(await blob.slice(0, IMAGE_HEAD_BYTES).arrayBuffer());
        const type = detectImageType(head);
        if (!type) throw new Error("The file is not a supported image");

        const file = new File([blob], fileName(address), { type });
        if (!await importImage(file, { herkunft: "chat" })) {
          throw new Error("The image could not be read or the collection is not loaded");
        }
        UI.showToast("Image added to DynamicBackgrounds", { type: "success" });
      } catch (error) {
        console.error("[DynamicBackgrounds] Adding the image failed:", error);
        UI.showToast(`Could not add the image: ${error?.message || error}`, { type: "error" });
      }
    };

    const messageSource = ({ target, mediaItem, message }) => {
      if (mediaItem?.url && mediaItem.contentType) {
        return mediaItem.contentType.startsWith("image/") ? mediaItem.url : null;
      }
      if (target?.getAttribute?.("data-role") !== "img") return null;

      const href = target.getAttribute("href");
      if (!href) return null;
      const clicked = originalUrl(href);
      const isClicked = (address) => Boolean(address) && originalUrl(address) === clicked;

      for (const part of [message, message?.messageSnapshots?.[0]?.message]) {
        const embed = part?.embeds?.find(({ image }) => isClicked(image?.url) || isClicked(image?.proxyURL));
        if (embed) return embed.image.proxyURL || null;

        const attachments = Array.from(part?.attachments ?? []);
        const attachment = attachments.find((file) => isClicked(file.url) || isClicked(file.proxy_url));
        if (attachment) return attachment.url || attachment.proxy_url;
      }
      return null;
    };

    const icon = ({ className }) => jsx(
      "svg",
      {
        className,
        width: 18,
        height: 18,
        viewBox: "0 0 24 24",
        fill: "none",
        stroke: "currentColor",
        strokeWidth: 2,
        strokeLinecap: "round",
        strokeLinejoin: "round",
        "aria-hidden": true
      },
      jsx("path", { d: "M12 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6" }),
      jsx("path", { d: "M3 17l5-5 7 8M13 16l2-2 4 4" }),
      jsx("path", { d: "M19 2v6M16 5h6" })
    );

    const menuEntry = (source) => jsx(
      ContextMenu.Group,
      { key: "DynamicBackgrounds-group" },
      jsx(ContextMenu.Item, {
        id: "DynamicBackgrounds-add-image",
        label: "Add to DynamicBackgrounds",
        icon,
        action: () => addImage(source)
      })
    );

    // Ein Fehler im Patch würde Discords ganzes Menü mitreißen.
    const guarded = (patch) => (tree, props) => {
      try {
        patch(tree, props);
      } catch (error) {
        console.error("[DynamicBackgrounds] Extending the context menu failed:", error);
      }
    };

    const patchImageMenu = guarded((tree, props) => {
      const items = tree?.props?.children;
      if (props?.src && Array.isArray(items)) items.push(menuEntry(props.src));
    });

    const patchMessageMenu = guarded((tree, props) => {
      const items = tree?.props?.children?.props?.children;
      if (!Array.isArray(items)) return;
      const source = messageSource(props);
      if (source) items.splice(-1, 0, menuEntry(source));
    });

    return {
      enable() {
        if (removers.length) return;
        removers = [
          ContextMenu.patch("image-context", patchImageMenu),
          ContextMenu.patch("message", patchMessageMenu)
        ];
      },
      disable() {
        removers.forEach((remove) => remove());
        removers = [];
      }
    };
  })();

  const PATCH_NOTES = [
    { version: '5.5.1', items: [
      'Fixed: Image badges and details stay hidden while you rename an image.',
      'Fixed: Primary backup and profile buttons follow your background colour.',
      'Fixed: The disabled Create button stays readable.',
      'Fixed: The manager says when no background is playing.',
      'Fixed: Backup messages use clear icons and explain the file size limit.',
      'Fixed: The profile menu shows which profiles have scheduled start times.',
      'Fixed: Profile fields show a clear focus ring and the time ribbon works in high contrast.',
      'Fixed: Rule warnings use the same amber as backup warnings.',
      'Fixed: The rule picker names what you can search and clears the query without closing.',
    ] },
    { version: '5.5.0', items: [
      'New: You can search your images by name and category.',
      'New: You can give every image its own name.',
      'New: You can set the focus point and dimming of each image.',
      'New: Bright images can be dimmed automatically once you switch it on.',
      'New: A full backup saves your collection and settings in one file.',
      'New: Profiles keep several looks and slideshows ready to switch.',
      'New: Clock time rules change the background at times you choose.',
      'New: Servers can have their own profile, category or image.',
      'New: The manager tells you why you see the current image.',
      'New: A Ko-fi button in the settings lets you support Lewdelle.',
      'Changed: Shuffle shows every image once before one repeats.',
      'Changed: Images become WebP only when that makes them smaller.',
      'Changed: Accent colours match your image better and stay visible.',
      'Changed: The manager shows the new Lewdelle logo.',
      'Changed: Updates are checked before they replace the plugin.',
      'Fixed: Animated WebP, PNG and AVIF images keep their animation.',
      'Fixed: ZIP import no longer skips different images of the same size.',
      'Fixed: The image menu reopens properly after you change a category.',
    ] },
    { version: '5.4.1', items: [
      'Fixed: Help and feedback showed outdated email addresses.',
    ] },
    { version: '5.4.0', items: [
      'Changed: Patch notes are grouped into features, changes and fixes.',
      'Changed: The patch notes window has a new, dark look.',
      'Fixed: The patch notes window is readable in light mode with Lewdelle Theme.',
    ] },
    { version: '5.3.0', items: [
      'New: A window shows the patch notes after an update.',
      'New: You can reopen the patch notes under Help and feedback.',
    ] },
    { version: '5.2.0', items: [
      'New: The category bar shows the name of the open category.',
      'Changed: The manager has a new look with the Lewdelle logo.',
    ] },
    { version: '5.1.0', items: [
      'New: You can report bugs and send ideas from the settings.',
    ] },
  ];

  const NOTE_GROUPS = [
    { prefix: 'Info: ', label: 'Infos', type: 'progress', tone: 'info',
      icon: 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18zM12 11v5M12 8h.01' },
    { prefix: 'New: ', label: 'Features', type: 'added', tone: 'new',
      icon: 'M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z' },
    { prefix: 'Changed: ', label: 'Changes', type: 'improved', tone: 'changed',
      icon: 'M20 11a8 8 0 0 0-14.6-3.5M5 3v5h5M4 13a8 8 0 0 0 14.6 3.5M19 21v-5h-5' },
    { prefix: 'Fixed: ', label: 'Fixes', type: 'fixed', tone: 'fixed',
      icon: 'M14.5 6a4.5 4.5 0 0 0-4.3 5.8L4 18l2 2 6.2-6.2A4.5 4.5 0 0 0 18 9.5l-3 2.5-3-1-1-3z' },
  ];

  let patchNotesTimer = null;

  const noteIcon = d => jsx('svg', {
    width: 16, height: 16, viewBox: '0 0 24 24', 'aria-hidden': true,
    fill: 'none', stroke: 'currentColor', strokeWidth: 2,
    strokeLinecap: 'round', strokeLinejoin: 'round'
  }, jsx('path', { d }));

  function showPatchNotes(notes = PATCH_NOTES) {
    const sections = ({ version, items }) => {
      const groups = NOTE_GROUPS
        .map(({ prefix, label, type, tone, icon }) => ({
          title: jsx('span', { className: 'DynamicBackgrounds-noteGroup is-' + tone }, noteIcon(icon), label),
          type,
          items: items.filter(i => i.startsWith(prefix)).map(i => i.slice(prefix.length))
        }))
        .filter(s => s.items.length);
      // BetterDiscord kennt nur Überschrift mit Liste, die Version bekommt deshalb eine leere.
      const heading = jsx('span', { className: 'DynamicBackgrounds-noteVersion' }, `${meta.name} ${version}`);
      return groups.length ? [{ title: heading, type: 'improved', items: [] }, ...groups] : [];
    };
    UI.showChangelogModal({
      title: 'Patch notes',
      subtitle: meta.name,
      changes: notes.flatMap(sections)
    });
  }

  function schedulePatchNotes() {
    clearTimeout(patchNotesTimer);
    const seen = Data.load(meta.slug, 'patchNotesSeen');
    if (seen === meta.version) return;
    const usedBefore = seen || Data.load(meta.slug, 'settings') || Data.load(meta.slug, 'hatteBilder');
    patchNotesTimer = setTimeout(() => {
      Data.save(meta.slug, 'patchNotesSeen', meta.version);
      if (!usedBefore) return;
      const unseen = seen ? PATCH_NOTES.filter(n => istNeuer(n.version, seen)) : PATCH_NOTES.slice(0, 1);
      if (unseen.length) showPatchNotes(unseen);
    }, 3000);
  }

  function planeUpdatePruefung() {
    nachFehlstart = false;
    clearTimeout(updateTimer);
    updateTimer = setTimeout(() => { pruefeAufUpdates(); }, UPDATE_VERZOEGERUNG);
  }

  function stoppeUpdatePruefung() {
    if (nachFehlstart) {
      nachFehlstart = false;
      return;
    }
    clearTimeout(updateTimer);
    updateTimer = null;
  }

  function bereinigeEinstellungen(roh, migrationen, nurStruktur = false) {
    const configs = vollObjekt(roh) ? structuredClone(roh) : null;
    if (configs?.transition) configs.transition = migrateTransition(configs.transition);
    const standardOffen = !migrationen.standardKategorie;
    const umbenannt = name => name === LEGACY_FALLBACK_CATEGORY ? FALLBACK_CATEGORY : name;
    const slideshow = configs?.slideshow;
    if (standardOffen) {
      if (Array.isArray(configs?.categories) && configs.categories.includes(LEGACY_FALLBACK_CATEGORY)) {
        configs.categories = [...new Set(configs.categories.map(umbenannt))];
      }
      if (configs?.selectedCategory === LEGACY_FALLBACK_CATEGORY) configs.selectedCategory = FALLBACK_CATEGORY;
      if (Array.isArray(slideshow?.categoryFilters)) slideshow.categoryFilters = slideshow.categoryFilters.map(umbenannt);
      if (slideshow?.categoryFilter === LEGACY_FALLBACK_CATEGORY) slideshow.categoryFilter = FALLBACK_CATEGORY;
    }
    if (slideshow && slideshow.categoryFilter && !slideshow.categoryFilters) slideshow.categoryFilters = [slideshow.categoryFilter];
    return {
      settings: bereinigeExtras(bereinigeEffekte(bereinigeDatenschutz(mergeSettings(configs))), nurStruktur),
      vorhanden: !!configs,
      migrationen,
      standardOffen
    };
  }

  function ladeEinstellungen() {
    return bereinigeEinstellungen(Data.load(meta.slug, 'settings'), Data.load(meta.slug, 'migrationen') || {});
  }

  async function ladeSammlung({ vorhanden, migrationen, standardOffen }, nochAktuell) {
    sicherung.entsperren();
    speicher.abmelden();
    try {
      const { records, verschoben, migrationGeschrieben } = await speicher.lade({ standard: standardOffen });
      if (!nochAktuell()) return false;
      records.forEach(e => {
        clearObjectURL(e);
        e.src = e.selected && !privacy.sperre(e.category || FALLBACK_CATEGORY) ? ensureObjectURL(e) : null;
      });
      runtime._cachedImages = records;
      if (verschoben) console.log('[DynamicBackgrounds] ' + verschoben + ' image(s) moved from "' + LEGACY_FALLBACK_CATEGORY + '" to "' + FALLBACK_CATEGORY + '".');
      // Merker immer setzen, die Umstellung darf nie ein zweites Mal laufen.
      if (standardOffen) {
        Data.save(meta.slug, 'migrationen', { ...migrationen, standardKategorie: true });
        if (vorhanden) Data.save(meta.slug, 'settings', { ...runtime.settings });
        if (!migrationGeschrieben) speicher.schreiben(() => runtime._cachedImages);
      }
      sicherung.beimStart();
      return true;
    } catch (err) {
      if (nochAktuell()) speicher.meldeLadefehler(err);
      return false;
    }
  }

  function gibBildadressenFrei() {
    accentCache.clear();
    letzteAccentQuelle = null;
    quellenNetz.gibAlleFrei();
    runtime._cachedImages?.forEach(e => { releaseSlideSrc(e); clearObjectURL(e); });
    runtime._cachedImages = null;
    abgeloesteQuellen.forEach(url => URL.revokeObjectURL(url));
    abgeloesteQuellen.clear();
  }

  function readZipEntries(bytes) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const decoder = new TextDecoder();

    let end = -1;
    for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 22 - 65535); i--) {
      if (view.getUint32(i, true) === 0x06054b50) { end = i; break; }
    }
    if (end < 0) throw new Error('This is not a valid ZIP file');
    const count = view.getUint16(end + 10, true);
    const dirOffset = view.getUint32(end + 16, true);
    if (count === 0xFFFF || dirOffset === 0xFFFFFFFF) throw new Error('ZIP64 archives are not supported');

    const entries = [];
    let total = 0;
    let pos = dirOffset;
    for (let n = 0; n < count; n++) {
      if (pos + 46 > bytes.length || view.getUint32(pos, true) !== 0x02014b50) throw new Error('The ZIP file is damaged');
      const flags = view.getUint16(pos + 8, true);
      const method = view.getUint16(pos + 10, true);
      const compSize = view.getUint32(pos + 20, true);
      const size = view.getUint32(pos + 24, true);
      const nameLen = view.getUint16(pos + 28, true);
      const extraLen = view.getUint16(pos + 30, true);
      const commentLen = view.getUint16(pos + 32, true);
      const localOffset = view.getUint32(pos + 42, true);
      const name = decoder.decode(bytes.subarray(pos + 46, pos + 46 + nameLen));
      pos += 46 + nameLen + extraLen + commentLen;

      if (name.endsWith('/')) continue;
      total += size;
      if (total > ZIP_MAX_TOTAL_BYTES) throw new Error('The ZIP file claims to contain more than ' + (ZIP_MAX_TOTAL_BYTES / 1024 ** 3) + ' GB of data, so it is not imported');
      entries.push({
        name, method, size, encrypted: (flags & 1) === 1,
        read: async () => {
          if (size > ZIP_MAX_ENTRY_BYTES) throw new Error('"' + name + '" is larger than ' + (ZIP_MAX_ENTRY_BYTES / 1024 ** 2) + ' MB and is skipped');
          if (view.getUint32(localOffset, true) !== 0x04034b50) throw new Error('The ZIP file is damaged');
          const start = localOffset + 30 + view.getUint16(localOffset + 26, true) + view.getUint16(localOffset + 28, true);
          const raw = bytes.subarray(start, start + compSize);
          if (method === 0) {
            if (raw.length !== size) throw new Error('"' + name + '" does not match its stated size');
            return raw;
          }
          if (method !== 8) throw new Error('Unsupported compression method ' + method);
          // Streamen und abbrechen, arrayBuffer() würde erst alles entpacken.
          const reader = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
          const out = new Uint8Array(size);
          let got = 0;
          for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            if (got + value.length > size) {
              await reader.cancel();
              throw new Error('"' + name + '" contains more data than it states');
            }
            out.set(value, got);
            got += value.length;
          }
          if (got !== size) throw new Error('"' + name + '" does not match its stated size');
          return out;
        }
      });
    }
    return entries;
  }

  const GLITCH_BURST_MS = 450;
  const GLITCH_BASE_PERIOD_MS = 6000;

  function updateGlitchKeyframes(speed) {
    const periodMs = GLITCH_BASE_PERIOD_MS * (100 / (speed || 100));
    const burstPct = Math.min(60, Math.max(0.2, (GLITCH_BURST_MS / periodMs) * 100));
    const start = 100 - burstPct;
    const at = fraction => (start + burstPct * fraction).toFixed(3);

    DOM.addStyle(meta.slug + '-glitch', `
@keyframes bm-glitch {
  0%, ${start.toFixed(3)}% { transform: none; filter: none; }
  ${at(0.15)}% { transform: translate3d(-7px, 0, 0); filter: saturate(1.5) hue-rotate(8deg); }
  ${at(0.45)}% { transform: translate3d(6px, -2px, 0); filter: saturate(0.7); }
  ${at(0.70)}% { transform: translate3d(-3px, 1px, 0); filter: none; }
  ${at(1)}%, 100% { transform: none; filter: none; }
}`);
  }

  function applyAmbientSpeed(speed) {
    const value = speed || 100;
    backgroundLayer.bgContainer()?.style.setProperty('--dynbg-ambient-factor', String(100 / value));
    updateGlitchKeyframes(value);
  }

  function addStyles() {
    DOM.removeStyle(meta.slug + '-style');
    const herz = herzBeschnitt();
    const herzVorschau = herzEndgroesse(400, 96);
    const tinteReihe = (f, trenn = ', ') => Array.from({ length: TINTE_FLECKEN }, (_, i) => f(i + 1)).join(trenn);
    const tinteDauer = 'var(--dynbg-transition-duration, 0ms)', tinteZeit = 'cubic-bezier(0.3, 0.15, 0.55, 0.9)';
    const tinteMaske = `mask-image: ${TINTE_TEXTUREN.map(n => 'var(--bm-tex-' + n + ')').join(', ')};
  mask-repeat: no-repeat;
  mask-size: ${tinteReihe(i => `var(--bm-ink${i}) var(--bm-ink${i})`)};
  mask-position: ${tinteReihe(i => `calc(var(--bm-ix${i}, 50vw) - var(--bm-ink${i}) / 2) calc(var(--bm-iy${i}, 50vh) - var(--bm-ink${i}) / 2)`)};`;
    DOM.addStyle(meta.slug + '-style', `

@property --dbm-accent { syntax: '<color>'; inherits: true; initial-value: #ff4f9a; }
@property --dbm-accent-2 { syntax: '<color>'; inherits: true; initial-value: #8b5cf6; }
@property --dbm-on-accent { syntax: '<color>'; inherits: true; initial-value: #020204; }

:where(#DynamicBackgrounds) {
  background: none;
  border: none;
  padding: 0;
  color: inherit;
  font: inherit;
  cursor: pointer;
}

.bd-changelog-modal:has(.DynamicBackgrounds-noteVersion) {
  --text-default: #f8f4fb;
  --text-strong: #f8f4fb;
  --text-muted: #cbc2da;
  --interactive-text-default: #cbc2da;
  --interactive-text-hover: #f8f4fb;
  --scrollbar-thin-thumb: #383047;
  --scrollbar-thin-track: transparent;
  color-scheme: dark;
  overflow: hidden;
  color: #f8f4fb;
  border: 1px solid transparent;
  border-radius: 3px 28px;
  background: linear-gradient(#181422, #181422) padding-box, linear-gradient(135deg, #5fe6f2, #b9a0ff 50%, #ff5fae) border-box;
  box-shadow: -5px -4px 16px -5px rgba(95, 230, 242, 0.8), 5px 4px 16px -5px rgba(255, 95, 174, 0.85);
}
.bd-changelog-modal h1.bd-changelog-title:has(> .DynamicBackgrounds-noteVersion) {
  margin-top: 30px;
  padding-bottom: 6px;
  border-bottom: 2px solid transparent;
  border-image: linear-gradient(90deg, var(--glow-blue, #5fe6f2), var(--glow-pink, #ff5fae)) 1;
}
.bd-changelog-modal h1.bd-changelog-title.bd-changelog-first:has(> .DynamicBackgrounds-noteVersion) { margin-top: 4px; }
.bd-changelog-modal h1.bd-changelog-title:has(> .DynamicBackgrounds-noteGroup) { margin-top: 14px; }
.bd-changelog-modal h1.bd-changelog-title:has(> span[class^="DynamicBackgrounds-note"])::after { display: none; }
.bd-changelog-modal h1:has(> .DynamicBackgrounds-noteVersion) + ul { display: none; }
.bd-changelog-modal h1:has(> .DynamicBackgrounds-noteGroup) + ul { margin: 8px 0 0 24px; }
.bd-changelog-modal .bd-modal-content h1:has(> .DynamicBackgrounds-noteGroup) + ul li { color: #cbc2da; }
.bd-changelog-modal .bd-modal-content h1:has(> .DynamicBackgrounds-noteGroup) + ul li::before { background-color: #cbc2da; }
.DynamicBackgrounds-noteVersion { color: #f8f4fb; font-size: 17px; text-transform: none; }
.DynamicBackgrounds-noteGroup { display: flex; align-items: center; gap: 8px; font-size: 14px; text-transform: none; }
.DynamicBackgrounds-noteGroup.is-info { color: #5fe6f2; }
.DynamicBackgrounds-noteGroup.is-new { color: #ff5fae; }
.DynamicBackgrounds-noteGroup.is-changed { color: #b9a0ff; }
.DynamicBackgrounds-noteGroup.is-fixed { color: #7fe0a8; }
@media (forced-colors: active) {
  .bd-changelog-modal:has(.DynamicBackgrounds-noteVersion) { border-color: CanvasText; }
  .bd-changelog-modal h1.bd-changelog-title:has(> .DynamicBackgrounds-noteVersion) { border-image: none; border-bottom-color: CanvasText; }
}

/* Feste Farben: Discords Hintergrundvariablen sind hier transparent. */
.DynamicBackgrounds-popoutWrap,
.DynamicBackgrounds-settings,
.DynamicBackgrounds-picker.standalone {
  --dbm-surface: #131119;
  --dbm-surface-raised: #262033;
  --dbm-surface-hover: #342c46;
  --dbm-field: #08060d;
  --dbm-line: #383047;
  --dbm-edge: #8e82a8;
  --dbm-text: #f8f4fb;
  --dbm-text-muted: #cbc2da;
  --dbm-cyan: #5fe6f2;
  --dbm-rose: #ff5fae;
  --dbm-rim: linear-gradient(135deg, var(--dbm-cyan), #b9a0ff 50%, var(--dbm-rose));
  --dbm-glow: -5px -4px 16px -5px rgba(95, 230, 242, 0.8), 5px 4px 16px -5px rgba(255, 95, 174, 0.85);
  --dbm-glow-rest: -2px -2px 7px rgba(95, 230, 242, 0.35), 2px 2px 7px rgba(255, 95, 174, 0.35);
  --dbm-heart: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='-52 -48 104 92'%3E%3Cpath fill='%23fff' d='M0 42C-24 24-50 6-50-18C-50-36-37-46-24-46C-12-46-4-39 0-28C4-39 12-46 24-46C37-46 50-36 50-18C50 6 24 24 0 42Z'/%3E%3C/svg%3E");

  --dbm-radius-lg: 3px 32px;
  --dbm-radius-md: 2px 16px;
  --dbm-radius-sm: 1px 9px;
  --dbm-radius-ctl: 2px 14px;
  --dbm-radius-swap: 14px 2px;
  --dbm-radius-card: 3px 28px;

  --dbm-danger: #e0626b;
  --dbm-danger-text: #ff9098;
  --dbm-accent: var(--db-accent-1, #ff4f9a);
  --dbm-accent-2: var(--db-accent-2, #8b5cf6);
  --dbm-on-accent: var(--db-accent-1-contrast, #020204);

  --dbm-ease-spring: cubic-bezier(0.34, 1.56, 0.64, 1);
  --dbm-ease-out: cubic-bezier(0.22, 1, 0.36, 1);
  --dbm-dur-fast: 180ms;
  --dbm-dur: 300ms;

  transition: --dbm-accent 1.2s ease, --dbm-accent-2 1.2s ease, --dbm-on-accent 1.2s ease;
}

.DynamicBackgrounds-popoutWrap {
  display: flex;
  align-items: flex-start;
  justify-content: flex-end;
  padding: 12px 12px 8px 12px;
  pointer-events: none;
  background: none;
  box-shadow: none;
}
.DynamicBackgrounds-popoutWrap[class*="messagesPopoutWrap"] {
  background: none !important;
  box-shadow: none !important;
  backdrop-filter: none !important;
  width: max-content;
  max-width: calc(100vw - 16px);
}

.DynamicBackgrounds-popoutInner {
  position: relative;
  width: min(760px, 92vw);
  max-height: min(calc(100vh - 96px), 80vh);
  background:
    radial-gradient(ellipse 110% 90% at 0% 0%, color-mix(in srgb, var(--dbm-accent) 18%, transparent), transparent 56%),
    radial-gradient(ellipse 100% 80% at 100% 100%, color-mix(in srgb, var(--dbm-accent-2) 10%, transparent), transparent 56%),
    var(--dbm-surface);
  color: var(--dbm-text);
  border-radius: var(--dbm-radius-lg);
  padding: 0 10px 18px 10px;
  box-shadow: 0 0 0 1px var(--dbm-line), 0 24px 60px rgba(0, 0, 0, 0.8);
  overflow: visible;
  display: flex;
  flex-direction: column;
  pointer-events: auto;
}

.DynamicBackgrounds-popoutInner::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 3;
  border-radius: inherit;
  pointer-events: none;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14);
}

/* Selektor doppelt, weil Discords Klassen sonst gleichauf liegen. */
.DynamicBackgrounds-popoutInner .DynamicBackgrounds-content {
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: visible;
  border: 0;
  background: none;
}

.DynamicBackgrounds-popoutInner .DynamicBackgrounds-head {
  position: relative;
  flex: 0 0 auto;
  height: 152px;
  margin: 0 -10px 10px -10px;
  padding: 0 24px 0 26px;
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  overflow: hidden;
  border-radius: 3px 32px 0 0;
  background: var(--dbm-surface);
  color: var(--dbm-text);
  box-sizing: border-box;
  padding-bottom: 20px;
}

.DynamicBackgrounds-headBg {
  position: absolute;
  inset: -40px;
  z-index: 0;
  background-position: center;
  background-size: cover;
  filter: blur(22px) saturate(1.5) brightness(1.25);
  opacity: 0;
}
.DynamicBackgrounds-headBg.on {
  z-index: 1;
  opacity: 1;
}
.DynamicBackgrounds-headBg.deal,
.DynamicBackgrounds-headCard.deal { animation: DynamicBackgrounds-dealIn 640ms var(--dbm-ease-spring); }
.DynamicBackgrounds-headBg.out,
.DynamicBackgrounds-headCard.out { animation: DynamicBackgrounds-dealOut 420ms var(--dbm-ease-out); }
@keyframes DynamicBackgrounds-dealIn {
  from { opacity: 0; transform: translateX(110px) rotate(5deg) scale(1.04); }
}
@keyframes DynamicBackgrounds-dealOut {
  from { opacity: 1; transform: none; }
  to { opacity: 0; transform: translateX(-70px) rotate(-4deg) scale(0.97); }
}

.DynamicBackgrounds-popoutInner .DynamicBackgrounds-head.hasCard { padding-left: 154px; }
.DynamicBackgrounds-headCards {
  position: absolute;
  left: 26px;
  bottom: 20px;
  z-index: 3;
  width: 104px;
  height: 66px;
  pointer-events: none;
}
.DynamicBackgrounds-headCard {
  position: absolute;
  inset: 0;
  border-radius: 2px 18px;
  background-position: center;
  background-size: cover;
  box-shadow: var(--dbm-glow), 0 10px 22px -6px rgba(0, 0, 0, 0.7);
  rotate: -5deg;
  opacity: 0;
}
.DynamicBackgrounds-headCard.on { opacity: 1; }
.DynamicBackgrounds-headCard::after {
  content: '';
  position: absolute;
  inset: 0;
  padding: 2px;
  box-sizing: border-box;
  border-radius: inherit;
  background: var(--dbm-rim);
  mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  mask-composite: exclude;
  pointer-events: none;
}
.DynamicBackgrounds-headCard.deal { animation-name: DynamicBackgrounds-cardIn; }
@keyframes DynamicBackgrounds-cardIn {
  from { opacity: 0; transform: translateX(150px) rotate(16deg) scale(0.8); }
}

.DynamicBackgrounds-popoutInner {
  isolation: isolate;
  transform-origin: 100% 0;
  animation: DynamicBackgrounds-unfold 420ms var(--dbm-ease-spring) backwards;
}
@keyframes DynamicBackgrounds-unfold {
  from { opacity: 0; transform: scale(0.72); }
}
.DynamicBackgrounds-popoutWrap.closing .DynamicBackgrounds-popoutInner {
  pointer-events: none;
  animation: DynamicBackgrounds-fold 200ms cubic-bezier(0.5, 0, 0.75, 0) forwards;
}
@keyframes DynamicBackgrounds-fold {
  to { opacity: 0; transform: scale(0.72); }
}
.DynamicBackgrounds-popoutInner .DynamicBackgrounds-head { animation: DynamicBackgrounds-rise 380ms var(--dbm-ease-out) 110ms backwards; }
.DynamicBackgrounds-popoutInner .DynamicBackgrounds-toolbar { animation: DynamicBackgrounds-rise 380ms var(--dbm-ease-out) 190ms backwards; }
.DynamicBackgrounds-categoryStack { animation: DynamicBackgrounds-rise 380ms var(--dbm-ease-out) calc(250ms + var(--rise-i, 0) * 45ms) backwards; }
.DynamicBackgrounds-categoryStack:nth-child(2) { --rise-i: 1; }
.DynamicBackgrounds-categoryStack:nth-child(3) { --rise-i: 2; }
.DynamicBackgrounds-categoryStack:nth-child(4) { --rise-i: 3; }
.DynamicBackgrounds-categoryStack:nth-child(5) { --rise-i: 4; }
.DynamicBackgrounds-categoryStack:nth-child(6) { --rise-i: 5; }
.DynamicBackgrounds-categoryStack:nth-child(n+7) { --rise-i: 6; }
@keyframes DynamicBackgrounds-rise {
  from { opacity: 0; translate: 0 14px; }
}

.DynamicBackgrounds-wave {
  position: absolute;
  inset: 0;
  z-index: 4;
  overflow: hidden;
  border-radius: inherit;
  pointer-events: none;
}
.DynamicBackgrounds-waveRing {
  position: absolute;
  left: var(--wave-x);
  top: var(--wave-y);
  width: calc(var(--wave-r) * 2);
  height: calc(var(--wave-r) * 2);
  margin: calc(var(--wave-r) * -1) 0 0 calc(var(--wave-r) * -1);
  border-radius: 50%;
  background: radial-gradient(circle closest-side,
    color-mix(in srgb, var(--db-accent-1, #ff4f9a) 10%, transparent) 40%,
    color-mix(in srgb, var(--db-accent-1, #ff4f9a) 60%, transparent) 82%,
    transparent 100%);
  animation: DynamicBackgrounds-wave 900ms cubic-bezier(0.22, 0.7, 0.3, 1) forwards;
}
@keyframes DynamicBackgrounds-wave {
  from { transform: scale(0.03); opacity: 1; }
  to { transform: scale(1); opacity: 0; }
}

.DynamicBackgrounds-glowClip {
  position: absolute;
  inset: 0;
  z-index: -1;
  overflow: hidden;
  border-radius: inherit;
  pointer-events: none;
}
.DynamicBackgrounds-glow {
  position: absolute;
  left: 0;
  top: 0;
  width: 440px;
  height: 440px;
  background: radial-gradient(circle closest-side, color-mix(in srgb, var(--dbm-accent) 22%, transparent), transparent);
  transform: translate3d(var(--glow-x, -600px), var(--glow-y, -600px), 0);
  animation: DynamicBackgrounds-glowIn 200ms ease-out;
}
@keyframes DynamicBackgrounds-glowIn {
  from { opacity: 0; }
}

.DynamicBackgrounds-playWrap { transition: translate 320ms var(--dbm-ease-spring); }
.DynamicBackgrounds-headControls > .DynamicBackgrounds-headBtn { transition: transform var(--dbm-dur-fast) var(--dbm-ease-spring), border-radius 250ms var(--dbm-ease-out), box-shadow var(--dbm-dur-fast) ease, color var(--dbm-dur-fast) ease, translate 320ms var(--dbm-ease-spring); }

.DynamicBackgrounds-headLogo {
  position: absolute; top: 3px; left: 17px; z-index: 3;
  width: 111px; height: 54px; pointer-events: none;
  background: url("data:image/webp;base64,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") left center / contain no-repeat;
  filter: drop-shadow(0 0 5px rgba(0, 0, 0, 0.6));
}
.DynamicBackgrounds-headShade {
  position: absolute;
  inset: 0;
  z-index: 2;
  pointer-events: none;
  background:
    linear-gradient(90deg, rgba(8, 9, 14, 0.42) 0%, rgba(8, 9, 14, 0) 55%),
    linear-gradient(180deg, rgba(8, 9, 14, 0) 0%, rgba(8, 9, 14, 0.2) 45%, var(--dbm-surface) 100%);
}

.DynamicBackgrounds-headText,
.DynamicBackgrounds-headControls {
  position: relative;
  z-index: 3;
}

.DynamicBackgrounds-headText {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.DynamicBackgrounds-headEyebrow {
  font-size: 11px;
  font-weight: 700;
  line-height: 1;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--dbm-text);
  opacity: 0.8;
  text-shadow: 0 1px 8px rgba(0, 0, 0, 0.5);
}
.DynamicBackgrounds-headTitle {
  margin: 0;
  font-size: 30px;
  font-weight: 800;
  line-height: 1.12;
  letter-spacing: -0.01em;
  color: var(--dbm-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  text-shadow: 0 2px 14px rgba(0, 0, 0, 0.55);
}
.DynamicBackgrounds-headMeta {
  min-height: 18px;
  font-size: 13px;
  line-height: 18px;
  color: var(--dbm-text-muted);
  text-shadow: 0 1px 8px rgba(0, 0, 0, 0.5);
}

.DynamicBackgrounds-headControls {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 12px;
}

.DynamicBackgrounds-headBtn {
  appearance: none;
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  padding: 0;
  border: 1px solid var(--dbm-edge);
  border-radius: var(--dbm-radius-ctl);
  background: var(--dbm-surface-raised);
  color: var(--dbm-text);
  cursor: pointer;
  transition: transform var(--dbm-dur-fast) var(--dbm-ease-spring), border-radius 250ms var(--dbm-ease-out), box-shadow var(--dbm-dur-fast) ease, color var(--dbm-dur-fast) ease;
}
.DynamicBackgrounds-headBtn:hover { transform: scale(1.1); border-radius: var(--dbm-radius-swap); border-color: transparent; background: linear-gradient(var(--dbm-surface-raised), var(--dbm-surface-raised)) padding-box, var(--dbm-rim) border-box; box-shadow: var(--dbm-glow); }
.DynamicBackgrounds-headBtn:active { transform: scale(0.93); }
.DynamicBackgrounds-headBtn:focus-visible { outline: 2px solid #fff; outline-offset: 3px; }
.DynamicBackgrounds-headBtn[aria-pressed="true"] { border: 2px solid transparent; background: linear-gradient(var(--dbm-accent), var(--dbm-accent)) padding-box, var(--dbm-rim) border-box; color: var(--dbm-on-accent); box-shadow: var(--dbm-glow); }

.DynamicBackgrounds-headBtn.play {
  width: 56px;
  height: 56px;
  border: 2px solid #0e0b14;
  border-radius: 3px 24px;
  background: var(--dbm-accent);
  color: var(--dbm-on-accent);
  box-shadow: none;
}
.DynamicBackgrounds-headBtn.play:hover { transform: scale(1.08); border-radius: 3px 24px; border-color: var(--dbm-text); background: var(--dbm-accent); box-shadow: none; }
.DynamicBackgrounds-headBtn.play:focus-visible { outline-offset: 10px; }

.DynamicBackgrounds-playWrap {
  position: relative;
  width: 72px;
  height: 72px;
  display: grid;
  place-items: center;
  border-radius: 3px 30px;
  box-shadow: var(--dbm-glow);
}
.DynamicBackgrounds-ring {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  overflow: visible;
}
.DynamicBackgrounds-ring path {
  fill: none;
  stroke-width: 3;
}
.DynamicBackgrounds-ringTrack { stroke: rgba(255, 255, 255, 0.45); }
.DynamicBackgrounds-ringBar {
  stroke: url(#DynamicBackgrounds-rimStroke);
  stroke-linecap: butt;
  stroke-dasharray: 1 1;
  stroke-dashoffset: var(--ring-from, 1);
}
.DynamicBackgrounds-ringBar.running {
  animation: DynamicBackgrounds-ring var(--ring-ms, 10000ms) linear forwards;
}
@keyframes DynamicBackgrounds-ring {
  from { stroke-dashoffset: var(--ring-from, 1); }
  to { stroke-dashoffset: 0; }
}

@media (prefers-reduced-motion: reduce) {
  .DynamicBackgrounds-headBtn { transition: none; }
  .DynamicBackgrounds-headBtn:hover,
  .DynamicBackgrounds-headBtn:active { transform: none; }
  .DynamicBackgrounds-popoutInner { animation: DynamicBackgrounds-fadeIn 150ms linear backwards; }
  .DynamicBackgrounds-popoutInner .DynamicBackgrounds-head,
  .DynamicBackgrounds-popoutInner .DynamicBackgrounds-toolbar,
  .DynamicBackgrounds-categoryStack { animation: none; }
  .DynamicBackgrounds-headBg.deal,
  .DynamicBackgrounds-headCard.deal { animation: DynamicBackgrounds-fadeIn 400ms linear; }
  .DynamicBackgrounds-headBg.out,
  .DynamicBackgrounds-headCard.out { animation: DynamicBackgrounds-fadeOut 400ms linear; }
  .DynamicBackgrounds-headControls > .DynamicBackgrounds-headBtn,
  .DynamicBackgrounds-playWrap { transition: none; }
}
@keyframes DynamicBackgrounds-fadeIn { from { opacity: 0; } }
@keyframes DynamicBackgrounds-fadeOut { to { opacity: 0; } }

.DynamicBackgrounds-toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 4px 0 4px;
  padding: 0 12px 16px 2px;
  border-bottom: 1px solid var(--dbm-line);
}

.DynamicBackgrounds-seg {
  position: relative;
  flex: 0 0 auto;
  display: grid;
  grid-template-columns: 1fr 1fr;
  padding: 2px;
  border-radius: var(--dbm-radius-md);
  background: var(--dbm-field);
  box-shadow: inset 0 0 0 1px var(--dbm-line);
}
.DynamicBackgrounds-segThumb {
  position: absolute;
  top: 2px;
  bottom: 2px;
  left: 2px;
  width: calc(50% - 2px);
  box-sizing: border-box;
  border: 1px solid transparent;
  border-radius: var(--dbm-radius-ctl);
  background: linear-gradient(var(--dbm-surface-raised), var(--dbm-surface-raised)) padding-box, var(--dbm-rim) border-box;
  box-shadow: var(--dbm-glow);
  transform: translateX(0);
  transition: transform 420ms var(--dbm-ease-spring);
}
.DynamicBackgrounds-seg[data-pos="1"] .DynamicBackgrounds-segThumb {
  transform: translateX(100%);
}
.DynamicBackgrounds-segBtn {
  position: relative;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 34px;
  padding: 0 16px;
  border: 0;
  border-radius: var(--dbm-radius-ctl);
  background: none;
  color: var(--dbm-text-muted);
  font-size: 13px;
  font-weight: 700;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  transition: color var(--dbm-dur-fast) ease;
}
.DynamicBackgrounds-segBtn:hover { color: var(--dbm-text); }
.DynamicBackgrounds-segBtn.on,
.DynamicBackgrounds-segBtn.on:hover { color: var(--dbm-text); }
.DynamicBackgrounds-segBtn.on::before { content: "\\2713" / ""; color: var(--dbm-rose); }

.DynamicBackgrounds-quickWrap {
  position: relative;
  flex: 1 1 0;
  min-width: 130px;
  max-width: 280px;
}
.DynamicBackgrounds-field {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  height: 38px;
  padding: 0 10px 0 14px;
  border: 1px solid var(--dbm-edge);
  border-radius: var(--dbm-radius-ctl);
  background: var(--dbm-field);
  color: var(--dbm-text);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color var(--dbm-dur-fast) ease, box-shadow var(--dbm-dur-fast) ease;
}
.DynamicBackgrounds-field:hover,
.DynamicBackgrounds-field.open { border-color: transparent; background: linear-gradient(var(--dbm-field), var(--dbm-field)) padding-box, var(--dbm-rim) border-box; box-shadow: var(--dbm-glow); }
.DynamicBackgrounds-field.filtered .DynamicBackgrounds-fieldIcon { color: var(--dbm-accent); }
.DynamicBackgrounds-fieldIcon { flex: 0 0 auto; color: var(--dbm-text-muted); }
.DynamicBackgrounds-fieldText {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  text-align: left;
}
.DynamicBackgrounds-fieldArrow {
  flex: 0 0 auto;
  color: var(--dbm-text-muted);
  transition: transform var(--dbm-dur) var(--dbm-ease-spring);
}
.DynamicBackgrounds-field.open .DynamicBackgrounds-fieldArrow { transform: rotate(180deg); }

.DynamicBackgrounds-quickMenu {
  position: absolute;
  top: calc(100% + 8px);
  left: 0;
  min-width: 100%;
  max-width: 340px;
  max-height: 280px;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: rgba(255, 255, 255, 0.22) transparent;
  padding: 6px;
  box-sizing: border-box;
  border-radius: var(--dbm-radius-lg);
  background: var(--dbm-surface-raised);
  color: var(--dbm-text);
  box-shadow: 0 0 0 1px var(--dbm-edge), 0 18px 40px -8px rgba(0, 0, 0, 0.75);
  z-index: 30;
  font-size: 14px;
  transform-origin: 24px 0;
  animation: DynamicBackgrounds-menuIn 260ms var(--dbm-ease-out);
}
@keyframes DynamicBackgrounds-menuIn {
  from { opacity: 0; transform: translateY(-8px) scale(0.97); }
  to { opacity: 1; transform: none; }
}
.DynamicBackgrounds-quickMenuItem {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 9px 12px;
  border-radius: var(--dbm-radius-md);
  cursor: pointer;
  outline: none;
  transition: background-color var(--dbm-dur-fast) ease;
}
.DynamicBackgrounds-quickMenuItem:hover,
.DynamicBackgrounds-quickMenuItem:focus-visible { background: var(--dbm-surface-hover); }
.DynamicBackgrounds-quickMenuItem:focus-visible { box-shadow: inset 0 0 0 2px var(--dbm-accent); }
.DynamicBackgrounds-quickMenuText { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.DynamicBackgrounds-quickCheck { flex: 0 0 auto; color: var(--dbm-accent); opacity: 0; }
.DynamicBackgrounds-quickMenuItem.on { color: color-mix(in srgb, var(--dbm-accent) 40%, var(--dbm-text)); font-weight: 700; }
.DynamicBackgrounds-quickMenuItem.on .DynamicBackgrounds-quickCheck { opacity: 1; }

.DynamicBackgrounds-moreWrap { position: relative; display: inline-flex; }
.DynamicBackgrounds-barBtn.open { border-color: transparent; background: linear-gradient(var(--dbm-surface-raised), var(--dbm-surface-raised)) padding-box, var(--dbm-rim) border-box; color: var(--dbm-text); box-shadow: var(--dbm-glow); }
.DynamicBackgrounds-moreMenu {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  min-width: 232px;
  max-width: 340px;
  max-height: 360px;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: rgba(255, 255, 255, 0.22) transparent;
  padding: 6px;
  box-sizing: border-box;
  border-radius: var(--dbm-radius-lg);
  background: var(--dbm-surface-raised);
  color: var(--dbm-text);
  box-shadow: 0 0 0 1px var(--dbm-edge), 0 18px 40px -8px rgba(0, 0, 0, 0.75);
  z-index: 40;
  font-size: 14px;
  outline: none;
  transform-origin: calc(100% - 19px) 0;
  animation: DynamicBackgrounds-menuIn 260ms var(--dbm-ease-out);
}
.DynamicBackgrounds-moreItem {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 9px 12px;
  border: 0;
  border-radius: var(--dbm-radius-md);
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
  outline: none;
  transition: background-color var(--dbm-dur-fast) ease, color var(--dbm-dur-fast) ease;
}
.DynamicBackgrounds-moreItem:hover,
.DynamicBackgrounds-moreItem:focus-visible { background: var(--dbm-surface-hover); }
.DynamicBackgrounds-moreItem:focus-visible { box-shadow: inset 0 0 0 2px var(--dbm-accent); }
.DynamicBackgrounds-moreIcon { flex: 0 0 18px; width: 18px; height: 18px; color: var(--dbm-text-muted); }
.DynamicBackgrounds-moreItem:is(:hover, :focus-visible) .DynamicBackgrounds-moreIcon { color: var(--dbm-accent); }
.DynamicBackgrounds-moreText { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.DynamicBackgrounds-moreItem[aria-haspopup] > svg:last-child { color: var(--dbm-text-muted); }
.DynamicBackgrounds-moreItem.danger,
.DynamicBackgrounds-moreItem.danger .DynamicBackgrounds-moreIcon { color: var(--dbm-danger-text); }
.DynamicBackgrounds-moreItem.danger:is(:hover, :focus-visible) { background: rgba(209, 83, 83, 0.18); }
.DynamicBackgrounds-moreItem.disabled { cursor: default; opacity: 0.6; }
.DynamicBackgrounds-moreItem.disabled:hover { background: transparent; }
.DynamicBackgrounds-moreItem.disabled .DynamicBackgrounds-moreIcon { color: var(--dbm-text-muted); }
.DynamicBackgrounds-moreSep { height: 1px; margin: 6px 8px; background: var(--dbm-line); }

.DynamicBackgrounds-toolEnd {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}
.DynamicBackgrounds-barBtn {
  flex: 0 0 auto;
  width: 38px;
  height: 38px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 1px solid var(--dbm-edge);
  border-radius: var(--dbm-radius-ctl);
  background: var(--dbm-surface-raised);
  color: var(--dbm-text-muted);
  cursor: pointer;
  transition: transform var(--dbm-dur) var(--dbm-ease-spring), border-radius 250ms var(--dbm-ease-out), box-shadow var(--dbm-dur-fast) ease, color var(--dbm-dur-fast) ease;
}
.DynamicBackgrounds-barBtn:hover {
  border-radius: var(--dbm-radius-swap);
  border-color: transparent;
  background: linear-gradient(var(--dbm-surface-raised), var(--dbm-surface-raised)) padding-box, var(--dbm-rim) border-box;
  box-shadow: var(--dbm-glow);
  color: var(--dbm-text);
  transform: scale(1.1);
}
.DynamicBackgrounds-barBtn:active { transform: scale(0.92); }
.DynamicBackgrounds-barBtn.primary {
  border-color: var(--dbm-accent);
  background: var(--dbm-accent);
  color: var(--dbm-on-accent);
}
.DynamicBackgrounds-barBtn.primary:hover { border-color: var(--dbm-text); background: var(--dbm-accent); color: var(--dbm-on-accent); }
.DynamicBackgrounds-barSub {
  position: absolute;
  top: calc(100% + 2px);
  left: 50%;
  max-width: 96px;
  overflow: hidden;
  transform: translateX(-50%);
  color: var(--dbm-text-muted);
  font-size: 10px;
  font-weight: 700;
  line-height: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
  pointer-events: none;
}
.DynamicBackgrounds-barBtn { position: relative; }
.DynamicBackgrounds-barBadge {
  position: absolute;
  top: -3px;
  right: -3px;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  box-sizing: border-box;
  border-radius: 1px 8px;
  background: var(--dbm-accent);
  color: var(--dbm-on-accent);
  font-size: 10px;
  font-weight: 800;
  line-height: 16px;
  text-align: center;
  pointer-events: none;
}

.DynamicBackgrounds-barBtn:focus-visible,
.DynamicBackgrounds-field:focus-visible,
.DynamicBackgrounds-segBtn:focus-visible,
.DynamicBackgrounds-chip:focus-visible,
.DynamicBackgrounds-addTile:focus-visible {
  outline: 2px solid var(--dbm-text);
  outline-offset: 2px;
}

.DynamicBackgrounds-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 14px;
  border: 1px solid var(--dbm-edge);
  border-radius: var(--dbm-radius-ctl);
  background: var(--dbm-surface-raised);
  color: var(--dbm-text);
  font-size: 13px;
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  transition: transform var(--dbm-dur) var(--dbm-ease-spring), border-radius 250ms var(--dbm-ease-out), box-shadow var(--dbm-dur-fast) ease;
}
.DynamicBackgrounds-chip svg { flex: none; }
.DynamicBackgrounds-chip:hover {
  border-radius: var(--dbm-radius-swap);
  border-color: transparent;
  background: linear-gradient(var(--dbm-surface-raised), var(--dbm-surface-raised)) padding-box, var(--dbm-rim) border-box;
  box-shadow: var(--dbm-glow);
  transform: translateX(-2px);
}
.DynamicBackgrounds-chip.delete {
  margin-left: auto;
}
.DynamicBackgrounds-chip.delete:hover,
.DynamicBackgrounds-chip.delete:focus-visible {
  background: var(--dbm-danger-text);
  color: #170712;
  transform: none;
}

.DynamicBackgrounds-chip.private[aria-pressed="true"] {
  border: 2px solid transparent;
  background: linear-gradient(var(--dbm-accent), var(--dbm-accent)) padding-box, var(--dbm-rim) border-box;
  color: var(--dbm-on-accent);
  box-shadow: var(--dbm-glow);
}
.DynamicBackgrounds-chip.private[aria-pressed="true"]:hover { background: linear-gradient(var(--dbm-accent), var(--dbm-accent)) padding-box, var(--dbm-rim) border-box; }
.DynamicBackgrounds-privateMark {
  flex: none;
  margin-left: 6px;
  vertical-align: -2px;
  color: var(--dbm-text-muted);
}

.DynamicBackgrounds-categoryBar {
  display: flex;
  gap: 8px;
  padding: 0 12px 6px 2px;
  align-items: center;
}
.DynamicBackgrounds-categoryBar[data-open]::before {
  content: attr(data-open);
  order: 1;
  min-width: 0;
  overflow: hidden;
  color: var(--dbm-text);
  font-size: 13px;
  font-weight: 700;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.DynamicBackgrounds-categoryBar[data-open]::after {
  content: '';
  order: 1;
  flex: none;
  width: 14px;
  height: 14px;
  background: var(--dbm-rose);
  mask: var(--dbm-heart) center / contain no-repeat;
}
.DynamicBackgrounds-categoryBar > .DynamicBackgrounds-chip.delete { order: 2; }

.DynamicBackgrounds-categoryButton {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: none;
  border-radius: var(--dbm-radius-ctl);
  background: var(--dbm-surface-raised);
  color: var(--dbm-text);
  font-size: 18px;
  cursor: pointer;
  transition: transform var(--dbm-dur) var(--dbm-ease-spring), background-color var(--dbm-dur-fast) ease;
}
.DynamicBackgrounds-categoryButton:hover {
  background: var(--dbm-surface-hover);
  transform: scale(1.1);
}
.DynamicBackgrounds-categoryInputRow {
  display: flex;
  gap: 8px;
  padding: 0 12px 10px 2px;
}
.DynamicBackgrounds-categoryInput {
  flex: 1;
  height: 36px;
  padding: 0 14px;
  border-radius: var(--dbm-radius-ctl);
  border: 1px solid var(--dbm-edge);
  background: var(--dbm-field);
  color: var(--dbm-text);
  font-size: 14px;
  outline: none;
}
.DynamicBackgrounds-categoryInput:focus {
  border-color: transparent;
  background: linear-gradient(var(--dbm-field), var(--dbm-field)) padding-box, var(--dbm-rim) border-box;
  box-shadow: var(--dbm-glow);
}


.DynamicBackgrounds-gridWrapper {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  grid-auto-rows: max-content;
  align-content: start;
  gap: 12px;
  padding: 12px;
  margin-bottom: 0.5rem;
  flex: 1 1 auto;
  min-height: 0;
  max-height: min(60vh, calc(100vh - 216px));
  overflow-y: auto;
  scrollbar-gutter: stable;
  scroll-behavior: smooth;
  transform: translateZ(0);
  mask-image: linear-gradient(to bottom, transparent, #000 12px, #000 calc(100% - 12px), transparent), linear-gradient(#000, #000);
  mask-size: calc(100% - 10px) 100%, 10px 100%;
  mask-position: left top, right top;
  mask-repeat: no-repeat;
}

.DynamicBackgrounds-gridWrapper > * {
  padding: 6px;
  box-sizing: border-box;
  min-height: 100px;
  margin-bottom: 12px;
}

.DynamicBackgrounds-gridWrapper::-webkit-scrollbar {
  width: 10px;
}
.DynamicBackgrounds-gridWrapper::-webkit-scrollbar-track {
  background: rgba(0,0,0,0.12);
  border-radius: 10px;
}
.DynamicBackgrounds-gridWrapper::-webkit-scrollbar-thumb {
  background: rgba(255,255,255,0.06);
  border-radius: 10px;
  border: 2px solid rgba(0,0,0,0.18);
}
.DynamicBackgrounds-gridWrapper::-webkit-scrollbar-thumb:hover {
  background: rgba(255,255,255,0.12);
}

.DynamicBackgrounds-profileWrap {
  position: absolute;
  top: 12px;
  right: 24px;
  z-index: 8;
}
.DynamicBackgrounds-profileChip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  max-width: min(300px, 52vw);
  height: 32px;
  padding: 0 10px 0 13px;
  border: 1px solid var(--dbm-edge);
  border-radius: var(--dbm-radius-ctl);
  background: rgba(14, 11, 20, .88);
  color: var(--dbm-text);
  font: inherit;
  font-size: 13px;
  cursor: pointer;
}
.DynamicBackgrounds-profileChip span, .DynamicBackgrounds-profileChip svg { color: var(--dbm-text-muted); flex: none; }
.DynamicBackgrounds-profileChip b { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.DynamicBackgrounds-profileChip.open, .DynamicBackgrounds-profileChip:hover {
  border-color: transparent;
  background: linear-gradient(#0e0b14, #0e0b14) padding-box, var(--dbm-rim) border-box;
  box-shadow: var(--dbm-glow);
}
.DynamicBackgrounds-profileWrap button:focus-visible {
  outline: 2px solid var(--dbm-text);
  outline-offset: -2px;
}
.DynamicBackgrounds-profilePanel {
  width: min(316px, calc(92vw - 48px));
  min-width: 0;
  max-height: min(360px, calc(80vh - 60px));
  animation: none;
}
.DynamicBackgrounds-profileRow {
  display: flex;
  align-items: center;
  gap: 4px;
}
.DynamicBackgrounds-profileRow .DynamicBackgrounds-moreItem { flex: 1; min-width: 0; border: 1px solid transparent; }
.DynamicBackgrounds-profileRow.on .DynamicBackgrounds-moreItem {
  background: linear-gradient(var(--dbm-surface-raised), var(--dbm-surface-raised)) padding-box, var(--dbm-rim) border-box;
  box-shadow: var(--dbm-glow);
  font-weight: 700;
}
.DynamicBackgrounds-profileMark { width: 16px; height: 16px; flex: none; color: var(--dbm-rose); }
.DynamicBackgrounds-profileRule { flex: none; display: inline-flex; align-items: center; gap: 4px; color: var(--dbm-text-muted); font-size: 12px; font-weight: 600; }
.DynamicBackgrounds-profileTool {
  flex: none;
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 0;
  border-radius: var(--dbm-radius-ctl);
  background: transparent;
  color: var(--dbm-text-muted);
  cursor: pointer;
}
.DynamicBackgrounds-profileTool:hover:not(:disabled) { background: var(--dbm-surface-hover); color: var(--dbm-text); }
.DynamicBackgrounds-profilePanel button:disabled { cursor: default; }
.DynamicBackgrounds-profilePanel button:disabled:not(.DynamicBackgrounds-profileButton) { opacity: .6; }
.DynamicBackgrounds-profilePanel.profileDialog { padding: 14px 16px 16px; }
.DynamicBackgrounds-profilePanel strong { overflow-wrap: anywhere; }
.DynamicBackgrounds-profileForm { margin-top: 8px; }
.DynamicBackgrounds-profileForm input {
  width: 100%;
  box-sizing: border-box;
  padding: 7px 10px;
  border: 1px solid var(--dbm-edge);
  border-radius: var(--dbm-radius-ctl);
  color: var(--dbm-text);
  background: var(--dbm-field);
  font: inherit;
}
.DynamicBackgrounds-profileForm input:focus-visible { outline: 2px solid var(--dbm-text); outline-offset: 3px; }
.DynamicBackgrounds-profileForm input[aria-invalid="true"] { border-color: var(--dbm-danger-text); outline-color: var(--dbm-danger-text); }
.DynamicBackgrounds-profileNote {
  margin: 8px 8px 6px;
  color: var(--dbm-text-muted);
  font-size: 13px;
  overflow-wrap: anywhere;
}
.DynamicBackgrounds-profilePanel.profileDialog .DynamicBackgrounds-profileNote { margin-left: 0; }
.DynamicBackgrounds-profileNote.error { color: var(--dbm-danger-text); }
.DynamicBackgrounds-profileNote.error svg { margin-right: 6px; vertical-align: -2px; }
.DynamicBackgrounds-profileTitle { display: flex; align-items: flex-start; gap: 8px; }
.DynamicBackgrounds-profileTitle svg { flex: none; }
.DynamicBackgrounds-profileTitle.delete svg { color: #f0bc5e; }
.DynamicBackgrounds-profileTitle.error svg { color: var(--dbm-danger-text); }
.DynamicBackgrounds-profileActions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px; }
.DynamicBackgrounds-profileButton {
  padding: 6px 12px;
  border: 1px solid var(--dbm-edge);
  border-radius: var(--dbm-radius-ctl);
  background: var(--dbm-surface-raised);
  color: var(--dbm-text);
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}
.DynamicBackgrounds-profileButton.primary { background: var(--dbm-accent); color: var(--dbm-on-accent); border-color: var(--dbm-accent); }
.DynamicBackgrounds-profileButton.danger { background: var(--dbm-danger-text); color: #170712; border-color: transparent; }
.DynamicBackgrounds-profileButton:hover:not(:disabled) { border-color: var(--dbm-text); border-radius: var(--dbm-radius-swap); }
.DynamicBackgrounds-profileButton:disabled { border: 1px dashed var(--dbm-edge); color: var(--dbm-text-muted); background: transparent; }
.DynamicBackgrounds-profileScope {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 2px 2px -4px;
  color: var(--dbm-text);
  font-size: 15px;
}
.DynamicBackgrounds-profileScope strong { flex: none; }
.DynamicBackgrounds-profileScope span {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  color: var(--dbm-text-muted);
  font-size: 12px;
  font-weight: 500;
}
.DynamicBackgrounds-profileScope::after { content: ''; flex: 1; min-width: 12px; height: 1px; background: var(--dbm-line); }
.DynamicBackgrounds-profileEditing {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  padding: 10px 12px;
  border-radius: var(--dbm-radius-md);
  background: var(--dbm-surface-raised);
  color: var(--dbm-text);
  overflow-wrap: anywhere;
}
.DynamicBackgrounds-profileEditing svg { flex: none; }
@media (forced-colors: active) {
  .DynamicBackgrounds-profilePanel, .DynamicBackgrounds-profileRow.on .DynamicBackgrounds-moreItem { border: 1px solid ButtonText; }
}
.DynamicBackgrounds-why { display: flex; flex: 0 0 auto; align-items: center; gap: 10px; min-height: 46px; margin: 0 2px -6px; padding: 10px 12px 0 2px; box-sizing: border-box; border-top: 1px solid var(--dbm-line); font-size: 13px; }
.DynamicBackgrounds-why > svg { flex: none; color: var(--dbm-rose); }
.DynamicBackgrounds-whyLabel { flex: none; color: var(--dbm-text-muted); }
.DynamicBackgrounds-whyText { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--dbm-text); font-weight: 700; }
.DynamicBackgrounds-whyText span { color: var(--dbm-text-muted); font-weight: 500; }

.DynamicBackgrounds-btn {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 36px;
  padding: 0 18px;
  border: 1px solid var(--dbm-edge);
  border-radius: var(--dbm-radius-md);
  background: var(--dbm-surface-raised);
  color: var(--dbm-text);
  font: inherit;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}
a.DynamicBackgrounds-btn { box-sizing: border-box; text-decoration: none; }
.DynamicBackgrounds-btn.small { min-height: 30px; padding: 0 13px; font-size: 12px; }
.DynamicBackgrounds-btn.primary { border-color: var(--dbm-accent); background: var(--dbm-accent); color: var(--dbm-on-accent); }
.DynamicBackgrounds-btn:hover:not(:disabled) { border-radius: var(--dbm-radius-swap); border-color: var(--dbm-text); box-shadow: var(--dbm-glow); }
.DynamicBackgrounds-btn:disabled { border: 1px dashed var(--dbm-edge); background: none; color: var(--dbm-text-muted); cursor: default; }
.DynamicBackgrounds-btn:focus-visible,
.DynamicBackgrounds-target:focus-visible,
.DynamicBackgrounds-rowTool:focus-visible,
.DynamicBackgrounds-pick:focus-visible,
.DynamicBackgrounds-rules .DynamicBackgrounds-switch:focus-visible { outline: 2px solid var(--dbm-text); outline-offset: 3px; }

.DynamicBackgrounds-order { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 0; padding: 0; list-style: none; color: var(--dbm-text-muted); font-size: 13px; }
.DynamicBackgrounds-order li { display: inline-flex; align-items: center; gap: 6px; }
.DynamicBackgrounds-order li + li::before { content: '\\203A' / ''; margin-right: 2px; font-size: 16px; }
.DynamicBackgrounds-order li.on { color: var(--dbm-text); font-weight: 700; }
.DynamicBackgrounds-order li.on svg { color: var(--dbm-rose); }

.DynamicBackgrounds-day { position: relative; padding-top: 30px; }
.DynamicBackgrounds-dayTrack { display: flex; gap: 3px; height: 46px; }
.DynamicBackgrounds-daySeg { container-type: inline-size; position: relative; min-width: 0; display: flex; align-items: center; box-sizing: border-box; border: 1px solid var(--dbm-line); border-radius: 2px 14px; background: var(--dbm-field); color: var(--dbm-text-muted); font-size: 12px; font-weight: 700; white-space: nowrap; }
.DynamicBackgrounds-daySeg span { min-width: 0; padding: 0 10px; overflow: hidden; text-overflow: ellipsis; }
@container (max-width: 57px) { .DynamicBackgrounds-daySeg span { display: none; } }
.DynamicBackgrounds-daySeg.on { border: 2px solid transparent; background: linear-gradient(var(--dbm-surface-hover), var(--dbm-surface-hover)) padding-box, var(--dbm-rim) border-box; box-shadow: var(--dbm-glow); color: var(--dbm-text); }
.DynamicBackgrounds-daySeg.rest { border: 1px dashed var(--dbm-edge); background: none; }
.DynamicBackgrounds-dayNow { position: absolute; top: 0; z-index: 2; display: flex; align-items: center; gap: 5px; transform: translateX(-9px); color: var(--dbm-text); font-size: 12px; font-weight: 800; font-variant-numeric: tabular-nums; }
.DynamicBackgrounds-dayNow::before { content: ''; width: 18px; height: 16px; background: var(--dbm-rose); mask: var(--dbm-heart) center / contain no-repeat; }
.DynamicBackgrounds-dayNow::after { content: ''; position: absolute; left: 8px; top: 19px; width: 2px; height: 57px; background: var(--dbm-text); }
.DynamicBackgrounds-dayTicks { display: flex; justify-content: space-between; margin-top: 6px; color: var(--dbm-text-muted); font-size: 11px; font-variant-numeric: tabular-nums; }

.DynamicBackgrounds-ruleList { display: flex; flex-direction: column; gap: 10px; }
.DynamicBackgrounds-rule { display: grid; grid-template-columns: 92px 20px minmax(0, 1fr) 32px; align-items: center; gap: 6px 10px; }
.DynamicBackgrounds-arrow { display: grid; place-items: center; color: var(--dbm-text-muted); }
.DynamicBackgrounds-rule > .DynamicBackgrounds-fieldNote,
.DynamicBackgrounds-rule > .DynamicBackgrounds-saveFail { grid-column: 3 / -1; }
.DynamicBackgrounds-rule .DynamicBackgrounds-fieldNote svg { vertical-align: -1px; }
.DynamicBackgrounds-textInput.DynamicBackgrounds-timeInput { width: 92px; height: 44px; text-align: center; font-size: 15px; font-variant-numeric: tabular-nums; }
.DynamicBackgrounds-target { display: flex; align-items: center; gap: 11px; min-width: 0; height: 44px; padding: 3px 12px 3px 4px; box-sizing: border-box; border: 1px solid var(--dbm-edge); border-radius: var(--dbm-radius-md); background: var(--dbm-field); color: var(--dbm-text); font: inherit; font-size: 13px; text-align: left; cursor: pointer; }
.DynamicBackgrounds-target > i { flex: none; display: grid; place-items: center; width: 56px; height: 34px; border-radius: 1px 12px; background: var(--dbm-surface-raised) center / cover; color: var(--dbm-text-muted); }
.DynamicBackgrounds-target > b { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 700; }
.DynamicBackgrounds-target > span { flex: none; color: var(--dbm-text-muted); }
.DynamicBackgrounds-target > svg { flex: none; margin-left: auto; color: var(--dbm-text-muted); }
.DynamicBackgrounds-target.on { border: 2px solid transparent; background: linear-gradient(var(--dbm-surface-hover), var(--dbm-surface-hover)) padding-box, var(--dbm-rim) border-box; box-shadow: var(--dbm-glow); }
.DynamicBackgrounds-target.rest { border: 1px dashed var(--dbm-edge); background: none; }
.DynamicBackgrounds-tag { flex: none; display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border-radius: var(--dbm-radius-sm); background: var(--dbm-text); color: #170712; font-style: normal; font-size: 11px; font-weight: 800; line-height: 16px; }
.DynamicBackgrounds-rowTool { display: grid; place-items: center; width: 32px; height: 32px; padding: 0; border: 0; border-radius: var(--dbm-radius-ctl); background: none; color: var(--dbm-text-muted); cursor: pointer; }
.DynamicBackgrounds-rowTool:hover { background: var(--dbm-surface-hover); color: var(--dbm-text); }
.DynamicBackgrounds-sectionActions { display: flex; align-items: center; gap: 12px; }
.DynamicBackgrounds-sectionActions span { color: var(--dbm-text-muted); font-size: 12px; }
.DynamicBackgrounds-firstTime { margin-top: 14px; }
.DynamicBackgrounds-sectionBody > .DynamicBackgrounds-firstTime { align-self: flex-start; margin-top: 0; }
.DynamicBackgrounds-saveFail { display: flex; flex-direction: column; gap: 10px; }
.DynamicBackgrounds-status { display: flex; align-items: flex-start; gap: 9px; color: var(--dbm-text); font-size: 13px; }
.DynamicBackgrounds-status.bad > svg { flex: none; color: var(--dbm-danger-text); }
.DynamicBackgrounds-status b { display: block; }
.DynamicBackgrounds-status span { color: var(--dbm-text-muted); }
.DynamicBackgrounds-buttons { display: flex; flex-wrap: wrap; gap: 10px; }

.DynamicBackgrounds-rule.server { grid-template-columns: 214px 20px minmax(0, 1fr) 32px; }
.DynamicBackgrounds-server { display: flex; align-items: center; gap: 10px; min-width: 0; color: var(--dbm-text); font-size: 13px; font-weight: 700; }
.DynamicBackgrounds-server b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.DynamicBackgrounds-serverIcon { flex: none; display: grid; place-items: center; width: 40px; height: 40px; border-radius: 2px 14px; background: center / cover; color: #fff; font-size: 14px; font-weight: 800; }
.DynamicBackgrounds-serverIcon.unknown { box-sizing: border-box; border: 1px dashed var(--dbm-edge); color: var(--dbm-text); }
.DynamicBackgrounds-status.warn > svg { flex: none; color: #f0bc5e; }
.DynamicBackgrounds-status.info > svg { flex: none; color: var(--dbm-cyan); }
.DynamicBackgrounds-pick .DynamicBackgrounds-imageWrapper .DynamicBackgrounds-serverIcon { width: 64px; height: 64px; font-size: 20px; }

.DynamicBackgrounds-pickerBar { display: flex; align-items: center; gap: 12px; padding: 4px 22px; }
.DynamicBackgrounds-pickerBar .DynamicBackgrounds-seg { grid-template-columns: repeat(3, 1fr); }
.DynamicBackgrounds-pickerBar .DynamicBackgrounds-segThumb { width: calc(33.333% - 1.333px); }
.DynamicBackgrounds-pickerBar .DynamicBackgrounds-seg[data-pos="2"] .DynamicBackgrounds-segThumb { transform: translateX(200%); }
.DynamicBackgrounds-pickerNote { padding: 6px 22px 0; }
.DynamicBackgrounds-pickGrid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); align-content: start; gap: 16px; height: min(420px, calc(100vh - 180px)); overflow-y: auto; padding: 14px 22px 22px; box-sizing: border-box; }
.DynamicBackgrounds-pick { display: flex; flex-direction: column; gap: 6px; min-width: 0; padding: 0; border: 0; background: none; color: var(--dbm-text); font: inherit; text-align: left; cursor: pointer; }
.DynamicBackgrounds-pick .DynamicBackgrounds-imageWrapper { flex: none; width: 100%; color: var(--dbm-text-muted); }
.DynamicBackgrounds-pickNone { grid-column: 1 / -1; }
@media (forced-colors: active) {
  .DynamicBackgrounds-daySeg { background: Canvas; color: CanvasText; border-color: CanvasText; forced-color-adjust: none; }
  .DynamicBackgrounds-daySeg.on, .DynamicBackgrounds-target.on { border-color: Highlight; }
  .DynamicBackgrounds-daySeg.on { background: Canvas; color: CanvasText; box-shadow: none; }
  .DynamicBackgrounds-daySeg.rest { border-color: GrayText; }
  .DynamicBackgrounds-dayNow::before { background: Highlight; forced-color-adjust: none; }
  .DynamicBackgrounds-dayNow::after { background: Highlight; forced-color-adjust: none; }
  .DynamicBackgrounds-tag { background: Highlight; color: HighlightText; forced-color-adjust: none; }
}

.DynamicBackgrounds-categoryStack {
  position: relative;
  overflow: visible;
  min-height: 0;
  cursor: pointer;
  border-radius: var(--dbm-radius-card);
  transition: transform 180ms cubic-bezier(0.22,0.61,0.36,1), background-color 180ms ease;
}

.DynamicBackgrounds-stackFan {
  position: relative;
  display: block;
  height: 176px;
  box-sizing: border-box;
  pointer-events: none;
  transform: perspective(760px) rotateX(0deg) rotateY(0deg);
  transform-origin: 50% 85%;
  transition: transform 620ms var(--dbm-ease-spring);
}
.DynamicBackgrounds-stackCards {
  position: absolute;
  inset: 0;
}
.DynamicBackgrounds-stackRing {
  display: none;
  position: absolute;
  left: 50%;
  bottom: 0;
  width: 190px;
  height: 120px;
  border-radius: var(--dbm-radius-card);
  pointer-events: none;
  will-change: transform;
  backface-visibility: hidden;
  transform-style: preserve-3d;
}
.DynamicBackgrounds-categoryStack:hover .DynamicBackgrounds-stackFan,
.DynamicBackgrounds-addTile:hover .DynamicBackgrounds-stackFan {
  transition: transform 140ms var(--dbm-ease-out);
}

.DynamicBackgrounds-stackFan::before {
  content: '';
  position: absolute;
  left: 50%;
  bottom: -18px;
  width: 250px;
  height: 84px;
  margin-left: -125px;
  background: radial-gradient(closest-side, color-mix(in srgb, var(--dbm-accent) 62%, transparent), transparent);
  opacity: 0;
  transform: scale(0.7);
  transition: opacity 320ms var(--dbm-ease-out), transform 420ms var(--dbm-ease-spring);
  pointer-events: none;
}
.DynamicBackgrounds-categoryStack:hover .DynamicBackgrounds-stackFan::before,
.DynamicBackgrounds-addTile:hover .DynamicBackgrounds-stackFan::before {
  opacity: 0.85;
  transform: scale(1);
}

.DynamicBackgrounds-stackBadge {
  position: absolute;
  top: -6px;
  left: calc(50% + 103px);
  transform: translateX(-100%);
  z-index: 500;
  min-width: 22px;
  box-sizing: border-box;
  padding: 2px 8px;
  border-radius: var(--dbm-radius-sm);
  background: #0e0b14;
  border: 1px solid var(--dbm-edge);
  color: var(--dbm-text);
  font-size: 11px;
  font-weight: 700;
  line-height: 16px;
  text-align: center;
  font-variant-numeric: tabular-nums;
  pointer-events: none;
  transition: background-color var(--dbm-dur-fast) ease, color var(--dbm-dur-fast) ease, border-color var(--dbm-dur-fast) ease;
}
.DynamicBackgrounds-categoryStack:hover .DynamicBackgrounds-stackBadge {
  background: var(--dbm-accent);
  border-color: transparent;
  color: var(--dbm-on-accent);
}

.DynamicBackgrounds-stackCard {
  position: absolute;
  left: 50%;
  bottom: 0;
  display: block;
  width: 190px;
  height: 120px;
  border-radius: var(--dbm-radius-card);
  box-shadow: var(--dbm-glow-rest), 0 10px 26px rgba(0,0,0,0.45);
  pointer-events: auto;
  will-change: transform;
  backface-visibility: hidden;
  transform-style: preserve-3d;
}
.DynamicBackgrounds-stackImg {
  display: block;
  width: 100%;
  height: 100%;
  box-sizing: border-box;
  object-fit: cover;
  border-radius: inherit;
  border: 2px solid transparent;
  background: linear-gradient(var(--dbm-surface), var(--dbm-surface)) padding-box, var(--dbm-rim) border-box;
}
.DynamicBackgrounds-stackCard.is-queued {
  box-shadow: 0 4px 12px rgba(0,0,0,0.3);
}
:is(.DynamicBackgrounds-popoutWrap[data-frame="golden"], .DynamicBackgrounds-popoutWrap[data-frame="rainbow"]) .DynamicBackgrounds-stackImg {
  border: 1px solid rgba(255, 255, 255, 0.13);
  background: none;
}

.DynamicBackgrounds-categoryLabel {
  display: flex;
  align-items: baseline;
  justify-content: center;
  color: var(--dbm-text);
  gap: 8px;
  margin-top: 10px;
  padding: 0 2px;
  font-size: 13px;
  line-height: 1.3;
}

.DynamicBackgrounds-categoryName {
  color: var(--dbm-text);
  font-weight: 700;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.DynamicBackgrounds-imageWrapper {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  aspect-ratio: 16 / 9;
  overflow: hidden;
  border-radius: var(--dbm-radius-md);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
  outline: 2px solid transparent;
  outline-offset: 0;
  cursor: grab;
  transform: perspective(700px) rotateX(0deg) rotateY(0deg);
  transition: outline-color 400ms, box-shadow 300ms, translate 360ms var(--dbm-ease-spring), transform 620ms var(--dbm-ease-spring);
}

.DynamicBackgrounds-imageWrapper:active {
  cursor: grabbing;
}

.DynamicBackgrounds-imageWrapper::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 2;
  border-radius: inherit;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.14);
  pointer-events: none;
}
.DynamicBackgrounds-imageWrapper:is(:hover, .selected, :focus-visible)::before {
  padding: 2px;
  box-sizing: border-box;
  background: var(--dbm-rim);
  box-shadow: none;
  mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  mask-composite: exclude;
}

.DynamicBackgrounds-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.DynamicBackgrounds-image.late {
  animation: DynamicBackgrounds-imageFadeIn 250ms cubic-bezier(0.4, 0, 0.2, 1);
}

@keyframes DynamicBackgrounds-imageFadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

.DynamicBackgrounds-imageWrapper:hover {
  translate: 0 -3px;
  transform: perspective(700px) rotateX(var(--tilt-x, 0deg)) rotateY(var(--tilt-y, 0deg));
  box-shadow: var(--dbm-glow), 0 14px 28px rgba(0, 0, 0, 0.55);
  transition: outline-color 400ms, box-shadow 300ms, translate 360ms var(--dbm-ease-spring), transform 140ms var(--dbm-ease-out);
}

.DynamicBackgrounds-imageWrapper.selected {
  box-shadow: var(--dbm-glow), 0 4px 12px rgba(0, 0, 0, 0.3);
}

.DynamicBackgrounds-imageWrapper.selected:hover {
  box-shadow: var(--dbm-glow), 0 14px 28px rgba(0, 0, 0, 0.55);
}

.DynamicBackgrounds-imageWrapper:focus-visible {
  outline-color: #fff;
  outline-offset: 2px;
}

.DynamicBackgrounds-imageWrapper.dragging {
  opacity: 0.5;
  scale: 0.95;
}

.DynamicBackgrounds-imageWrapper.drag-over {
  outline-color: var(--green-430, #43b581);
  scale: 1.02;
}

.DynamicBackgrounds-imageWrapper .DynamicBackgrounds-favoriteButton,
.DynamicBackgrounds-imageWrapper .DynamicBackgrounds-deleteButton {
  position: absolute;
  top: 8px;
  z-index: 3;
  display: flex;
  padding: 4px;
  border: none;
  border-radius: var(--dbm-radius-ctl);
  color: #fff;
  cursor: pointer;
  opacity: 0;
  transition: background-color var(--dbm-dur-fast), color var(--dbm-dur-fast), opacity var(--dbm-dur) var(--dbm-ease-out), scale var(--dbm-dur) var(--dbm-ease-spring);
}

.DynamicBackgrounds-imageWrapper .DynamicBackgrounds-favoriteButton {
  left: 8px;
  background-color: rgba(8, 9, 18, 0.62);
}

.DynamicBackgrounds-imageWrapper .DynamicBackgrounds-deleteButton {
  right: 8px;
  background-color: var(--dbm-danger);
}

.DynamicBackgrounds-imageWrapper:hover .DynamicBackgrounds-favoriteButton,
.DynamicBackgrounds-imageWrapper:hover .DynamicBackgrounds-deleteButton,
.DynamicBackgrounds-imageWrapper:focus-within .DynamicBackgrounds-favoriteButton,
.DynamicBackgrounds-imageWrapper:focus-within .DynamicBackgrounds-deleteButton,
.DynamicBackgrounds-imageWrapper .DynamicBackgrounds-favoriteButton:focus-visible,
.DynamicBackgrounds-imageWrapper .DynamicBackgrounds-deleteButton:focus-visible {
  opacity: 1;
}

.DynamicBackgrounds-imageWrapper .DynamicBackgrounds-favoriteButton.active {
  opacity: 1;
  background-color: rgba(8, 9, 18, 0.78);
  color: var(--dbm-accent);
}

.DynamicBackgrounds-imageWrapper .DynamicBackgrounds-favoriteButton.active svg {
  filter: drop-shadow(0 0 4px color-mix(in srgb, var(--dbm-accent) 70%, transparent));
}

.DynamicBackgrounds-imageWrapper .DynamicBackgrounds-favoriteButton:hover,
.DynamicBackgrounds-imageWrapper .DynamicBackgrounds-favoriteButton:focus-visible {
  scale: 1.12;
  background-color: rgba(8, 9, 18, 0.88);
  color: var(--dbm-accent);
}

.DynamicBackgrounds-imageWrapper .DynamicBackgrounds-deleteButton:hover,
.DynamicBackgrounds-imageWrapper .DynamicBackgrounds-deleteButton:focus-visible {
  scale: 1.12;
  background-color: color-mix(in srgb, var(--dbm-danger) 82%, #000);
}

.DynamicBackgrounds-imageWrapper .DynamicBackgrounds-favoriteButton:focus-visible,
.DynamicBackgrounds-imageWrapper .DynamicBackgrounds-deleteButton:focus-visible {
  outline: 2px solid #fff;
  outline-offset: 1px;
}

.DynamicBackgrounds-imageWrapper.confirming .DynamicBackgrounds-favoriteButton,
.DynamicBackgrounds-imageWrapper.confirming .DynamicBackgrounds-deleteButton {
  visibility: hidden;
}

.DynamicBackgrounds-nowBadge {
  position: absolute;
  top: 8px;
  left: 50%;
  translate: -50% 0;
  z-index: 3;
  padding: 2px 9px;
  border-radius: var(--dbm-radius-sm);
  background-color: var(--dbm-text);
  color: #170712;
  font-size: 11px;
  font-weight: 800;
  line-height: 16px;
  pointer-events: none;
}

.DynamicBackgrounds-nowBadge::before { content: "\\25B6\\00A0" / ""; }
.DynamicBackgrounds-stackNow > .DynamicBackgrounds-nowBadge {
  top: auto;
  bottom: 8px;
  left: 8px;
  translate: none;
}

.DynamicBackgrounds-imageData {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 1;
  display: flex;
  align-items: flex-end;
  gap: 4px;
  padding: 24px 8px 8px;
  background: linear-gradient(to bottom, rgba(6, 7, 14, 0), rgba(6, 7, 14, 0.72));
  opacity: 0;
  transform: translateY(5px);
  pointer-events: none;
  transition: opacity var(--dbm-dur-fast), transform var(--dbm-dur-fast) var(--dbm-ease-out);
}

.DynamicBackgrounds-imageWrapper:hover .DynamicBackgrounds-imageData,
.DynamicBackgrounds-imageWrapper:focus-within .DynamicBackgrounds-imageData {
  opacity: 1;
  transform: translateY(0);
}

.DynamicBackgrounds-imageData span {
  padding: 1px 8px;
  border-radius: var(--dbm-radius-ctl);
  background: color-mix(in srgb, var(--dbm-surface) 90%, transparent);
  color: var(--dbm-text-muted);
  font-size: 11px;
  font-weight: 600;
  line-height: 16px;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.DynamicBackgrounds-imageSkeleton {
  position: absolute;
  inset: 0;
  overflow: hidden;
  background: var(--dbm-surface-raised);
}
.DynamicBackgrounds-imageSkeleton::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(100deg, transparent 30%, rgba(255, 255, 255, 0.07) 50%, transparent 70%);
  transform: translateX(-100%);
  animation: DynamicBackgrounds-sheen 1100ms var(--dbm-ease-out) 1 forwards;
}
@keyframes DynamicBackgrounds-sheen {
  to { transform: translateX(100%); }
}

.DynamicBackgrounds-imageError {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  background: var(--dbm-surface-raised);
  color: var(--dbm-text-muted);
  font-size: 12px;
  font-weight: 600;
}
.DynamicBackgrounds-imageError svg { color: var(--dbm-danger-text); }

.DynamicBackgrounds-confirm {
  position: absolute;
  inset: 0;
  z-index: 6;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  border-radius: inherit;
  background: rgba(6, 7, 14, 0.84);
  cursor: default;
  animation: DynamicBackgrounds-confirmIn 200ms var(--dbm-ease-out);
}
.DynamicBackgrounds-confirmText {
  color: var(--dbm-text);
  font-size: 13px;
  font-weight: 700;
}
.DynamicBackgrounds-confirmButtons {
  display: flex;
  gap: 8px;
}
.DynamicBackgrounds-confirmDelete,
.DynamicBackgrounds-confirmCancel {
  border: 0;
  padding: 6px 14px;
  border-radius: var(--dbm-radius-ctl);
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  transition: transform var(--dbm-dur-fast) var(--dbm-ease-spring), background-color var(--dbm-dur-fast) ease;
}
.DynamicBackgrounds-confirmDelete {
  background: var(--dbm-danger-text);
  color: #170712;
}
.DynamicBackgrounds-confirmCancel {
  background: var(--dbm-surface-raised);
  color: var(--dbm-text);
}
.DynamicBackgrounds-confirmDelete:hover,
.DynamicBackgrounds-confirmCancel:hover {
  transform: scale(1.07);
  box-shadow: var(--dbm-glow);
}
.DynamicBackgrounds-confirmDelete:focus-visible,
.DynamicBackgrounds-confirmCancel:focus-visible {
  outline: 2px solid #fff;
  outline-offset: 2px;
}
@keyframes DynamicBackgrounds-confirmIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

.DynamicBackgrounds-categoryStack:hover {
  transform: translateY(-3px);
}

.DynamicBackgrounds-categoryStack:hover .DynamicBackgrounds-categoryName {
  color: var(--dbm-text);
}

.DynamicBackgrounds-categoryStack:hover .DynamicBackgrounds-stackCard {
  box-shadow: var(--dbm-glow), 0 10px 26px rgba(0, 0, 0, 0.45);
}

.DynamicBackgrounds-stackNow {
  position: absolute;
  inset: 0;
  z-index: 2;
  box-sizing: border-box;
  border-radius: inherit;
  box-shadow: var(--dbm-glow);
  pointer-events: none;
  animation: DynamicBackgrounds-stackNowIn var(--dbm-dur) var(--dbm-ease-out) 320ms backwards;
}
@keyframes DynamicBackgrounds-stackNowIn {
  from { opacity: 0; transform: scale(1.05); }
}
.DynamicBackgrounds-stackNow::after {
  content: '';
  position: absolute;
  inset: 0;
  padding: 3px;
  box-sizing: border-box;
  border-radius: inherit;
  background: var(--dbm-rim);
  mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  mask-composite: exclude;
  pointer-events: none;
}

.DynamicBackgrounds-categoryStack[data-hover="jelly"]:is(:hover, .is-fresh) > .DynamicBackgrounds-stackFan {
  animation: DynamicBackgrounds-jelly 780ms var(--dbm-ease-out);
}
@keyframes DynamicBackgrounds-jelly {
  0%, 100% { scale: 1 1; }
  16%      { scale: 1.1 0.88; }
  34%      { scale: 0.94 1.08; }
  52%      { scale: 1.04 0.97; }
  72%      { scale: 0.99 1.01; }
}

@keyframes DynamicBackgrounds-cardBump {
  0%, 100% { scale: 1; rotate: 0deg; }
  35%      { scale: 1.05; rotate: -1.6deg; }
  70%      { scale: 0.98; rotate: 0.8deg; }
}

@media (prefers-reduced-motion: reduce) {
  .DynamicBackgrounds-categoryStack[data-hover] :is(.DynamicBackgrounds-stackCard, .DynamicBackgrounds-stackNow, .DynamicBackgrounds-stackFan) {
    translate: none !important;
    rotate: none !important;
    scale: none !important;
    animation: none !important;
  }
}

.DynamicBackgrounds-categoryStack:focus {
  outline: 2px solid var(--dbm-text);
  outline-offset: 2px;
}

.DynamicBackgrounds-imageWrapper:hover::after,
.DynamicBackgrounds-trophyCard[data-tier]:hover::after,
.DynamicBackgrounds-categoryStack:hover .DynamicBackgrounds-stackCard:is(.is-top, .is-travel)::after {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 4;
  border-radius: inherit;
  pointer-events: none;
  background:
    radial-gradient(circle at var(--holo-x, 50%) var(--holo-y, 50%), rgba(255, 255, 255, 0.34), rgba(255, 255, 255, 0) 55%),
    linear-gradient(115deg, rgba(255, 255, 255, 0) 18%, rgba(255, 90, 170, 0.16) 36%, rgba(255, 226, 90, 0.14) 45%, rgba(90, 235, 200, 0.16) 54%, rgba(120, 140, 255, 0.16) 63%, rgba(255, 255, 255, 0) 82%);
  background-size: 100% 100%, 260% 260%;
  background-position: 0 0, var(--holo-x, 50%) var(--holo-y, 50%);
  animation: DynamicBackgrounds-holoIn 220ms ease-out;
}
@keyframes DynamicBackgrounds-holoIn {
  from { opacity: 0; }
  to { opacity: 1; }
}
@media (prefers-reduced-motion: reduce) {
  .DynamicBackgrounds-imageWrapper:hover { translate: none; }
}

.DynamicBackgrounds-searchBox {
  display: flex;
  flex: 1 1 0;
  align-items: center;
  gap: 8px;
  min-width: 0;
  height: 38px;
  padding: 0 5px 0 14px;
  box-sizing: border-box;
  border: 1px solid transparent;
  border-radius: var(--dbm-radius-ctl);
  background: linear-gradient(var(--dbm-field), var(--dbm-field)) padding-box, var(--dbm-rim) border-box;
  box-shadow: var(--dbm-glow);
}
.DynamicBackgrounds-searchBox > svg { flex: none; color: var(--dbm-text-muted); }
.DynamicBackgrounds-searchBox input {
  flex: 1 1 auto;
  min-width: 0;
  height: 100%;
  padding: 0;
  border: 0;
  outline: 0;
  background: none;
  color: var(--dbm-text);
  font: inherit;
  font-size: 14px;
  font-weight: 600;
}
.DynamicBackgrounds-searchBox input::placeholder { color: var(--dbm-text-muted); }
.DynamicBackgrounds-searchClose {
  display: grid;
  flex: none;
  place-items: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 1px solid transparent;
  border-radius: var(--dbm-radius-ctl);
  background: var(--dbm-surface-raised);
  color: var(--dbm-text);
  cursor: pointer;
}
.DynamicBackgrounds-searchBox:focus-within,
.DynamicBackgrounds-searchClose:focus-visible,
.DynamicBackgrounds-textInput:focus-visible,
.DynamicBackgrounds-editButton:focus-visible,
.DynamicBackgrounds-save:focus-visible,
.DynamicBackgrounds-focusStage:focus-visible { outline: 2px solid var(--dbm-text); outline-offset: 3px; }
.DynamicBackgrounds-searchInfo {
  display: flex;
  align-items: baseline;
  gap: 8px;
  padding: 10px 12px 0;
  color: var(--dbm-text-muted);
  font-size: 13px;
}
.DynamicBackgrounds-searchInfo b { color: var(--dbm-text); }
.DynamicBackgrounds-searchInfo.empty {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  overflow: hidden;
  clip-path: inset(50%);
}
.DynamicBackgrounds-emptyTitle { overflow-wrap: anywhere; }
.DynamicBackgrounds-gridWrapper > .DynamicBackgrounds-figure {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  min-height: 0;
  margin-bottom: 4px;
}
.DynamicBackgrounds-figure > .DynamicBackgrounds-imageWrapper { flex: none; }
.DynamicBackgrounds-figureName {
  display: flex;
  align-items: baseline;
  gap: 8px;
  font-size: 13px;
  line-height: 1.4;
  color: var(--dbm-text);
}
.DynamicBackgrounds-figureName b,
.DynamicBackgrounds-figureName span,
.DynamicBackgrounds-figureOriginal { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.DynamicBackgrounds-figureName span { max-width: 43%; margin-left: auto; }
.DynamicBackgrounds-figureName span,
.DynamicBackgrounds-figureOriginal { color: var(--dbm-text-muted); font-size: 12px; }
.DynamicBackgrounds-hit { background: none; color: inherit; text-decoration: underline 2px var(--dbm-rose); text-underline-offset: 2px; }
.DynamicBackgrounds-ownMark {
  position: absolute;
  right: 8px;
  bottom: 8px;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 6px;
  border-radius: var(--dbm-radius-sm);
  background: #0e0b14;
  color: var(--dbm-text);
  font-size: 11px;
  font-weight: 700;
}
.DynamicBackgrounds-ownMark svg { color: var(--dbm-rose); }
.DynamicBackgrounds-rename {
  position: absolute;
  inset: 0;
  z-index: 6;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 6px;
  padding: 8px 10px;
  box-sizing: border-box;
  border-radius: inherit;
  background: var(--dbm-surface);
  cursor: default;
}
.DynamicBackgrounds-imageWrapper:has(.DynamicBackgrounds-rename) { min-height: 120px; transform: none; translate: none; }
.DynamicBackgrounds-textInput {
  width: 100%;
  min-height: 30px;
  padding: 0 8px;
  box-sizing: border-box;
  border: 1px solid var(--dbm-edge);
  border-radius: var(--dbm-radius-ctl);
  background: var(--dbm-field);
  color: var(--dbm-text);
  font: inherit;
  font-size: 13px;
  font-weight: 600;
}
.DynamicBackgrounds-textInput.bad { border-color: var(--dbm-danger-text); }
.DynamicBackgrounds-fieldNote {
  margin: 0;
  color: var(--dbm-text-muted);
  font-size: 12px;
  line-height: 1.4;
}
.DynamicBackgrounds-fieldNote.bad { color: var(--dbm-danger-text); font-weight: 600; }
.DynamicBackgrounds-rename .DynamicBackgrounds-confirmButtons { justify-content: flex-start; }
.DynamicBackgrounds-renameCount { color: var(--dbm-text-muted); font-size: 11px; text-align: right; }
.DynamicBackgrounds-save,
.DynamicBackgrounds-editButton.primary {
  border: 1px solid var(--dbm-accent);
  border-radius: var(--dbm-radius-ctl);
  background: var(--dbm-accent);
  color: var(--dbm-on-accent);
  font: inherit;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}
.DynamicBackgrounds-save { padding: 5px 12px; }
.DynamicBackgrounds-editButton {
  min-height: 36px;
  padding: 0 16px;
  border: 1px solid var(--dbm-edge);
  border-radius: var(--dbm-radius-md);
  background: var(--dbm-surface-raised);
  color: var(--dbm-text);
  font: inherit;
  font-size: 13px;
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
}
.DynamicBackgrounds-editButton.small { min-height: 30px; padding: 0 10px; font-size: 12px; }
.DynamicBackgrounds-editButton:hover:not(:disabled),
.DynamicBackgrounds-save:hover:not(:disabled),
.DynamicBackgrounds-searchClose:hover { border-color: var(--dbm-text); box-shadow: var(--dbm-glow); }
.DynamicBackgrounds-editButton:disabled,
.DynamicBackgrounds-save:disabled {
  border: 1px dashed var(--dbm-edge);
  background: none;
  color: var(--dbm-text-muted);
  cursor: default;
}
.DynamicBackgrounds-focusEditor {
  position: fixed;
  inset: 0;
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  max-width: none;
  max-height: none;
  margin: 0;
  padding: clamp(16px, 2.4vw, 32px);
  overflow: auto;
  border: 0;
  background: #080910;
  color: var(--dbm-text);
  font: inherit;
  font-size: 14px;
  color-scheme: dark;
}
.DynamicBackgrounds-focusHead {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 14px;
  margin-bottom: 18px;
}
.DynamicBackgrounds-focusHead h2 { margin: 0; font-size: 22px; font-weight: 800; }
.DynamicBackgrounds-focusHead span { color: var(--dbm-text-muted); overflow-wrap: anywhere; }
.DynamicBackgrounds-focusLayout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(280px, 26%);
  align-items: start;
  gap: 20px 26px;
}
.DynamicBackgrounds-focusStage {
  position: relative;
  justify-self: center;
  width: min(100%, calc(68vh * var(--ratio)));
  aspect-ratio: var(--ratio);
  padding: 0;
  border: 0;
  border-radius: var(--dbm-radius-lg);
  background: var(--dbm-surface);
  box-shadow: var(--dbm-glow-rest), 0 0 0 1px var(--dbm-edge);
  cursor: crosshair;
}
.DynamicBackgrounds-focusStage img,
.DynamicBackgrounds-focusStage::after {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  border-radius: inherit;
  pointer-events: none;
}
.DynamicBackgrounds-focusStage::after,
.DynamicBackgrounds-cut::before { content: ''; background: #000; opacity: var(--dim); }
.DynamicBackgrounds-focusPoint {
  position: absolute;
  z-index: 1;
  display: grid;
  place-items: center;
  width: 46px;
  height: 46px;
  box-sizing: border-box;
  translate: -50% -50%;
  border: 2px solid #fff;
  border-radius: var(--dbm-radius-md);
  box-shadow: 0 0 0 2px #0e0b14, var(--dbm-glow);
  color: var(--dbm-rose);
  pointer-events: none;
}
.DynamicBackgrounds-focusPoint svg { filter: drop-shadow(0 1px 2px #0e0b14); }
.DynamicBackgrounds-focusSide { display: flex; flex-direction: column; gap: 12px; min-width: 0; }
.DynamicBackgrounds-focusSide h3 { margin: 0; color: var(--dbm-text-muted); font-size: 13px; font-weight: 700; }
.DynamicBackgrounds-cuts { display: grid; grid-template-columns: 1.6fr 0.72fr; gap: 12px; }
.DynamicBackgrounds-cut {
  position: relative;
  overflow: hidden;
  aspect-ratio: var(--ratio);
  border-radius: var(--dbm-radius-md);
  background-size: cover;
  box-shadow: 0 0 0 1px var(--dbm-edge);
}
.DynamicBackgrounds-cut::before { position: absolute; inset: 0; }
.DynamicBackgrounds-cut i { position: absolute; background: rgba(248, 244, 251, 0.33); border-radius: 1px 5px; }
.DynamicBackgrounds-cut .rail { inset: 0 auto 0 0; width: 5%; }
.DynamicBackgrounds-cut .line { inset: 8% auto auto 7%; width: 16%; height: 4%; }
.DynamicBackgrounds-cut .composer { inset: auto 5% 7% 22%; height: 9%; }
.DynamicBackgrounds-cutName { margin-top: 5px; color: var(--dbm-text-muted); font-size: 12px; }
.DynamicBackgrounds-valueCard {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  border-radius: var(--dbm-radius-md);
  background: var(--dbm-surface-raised);
  box-shadow: inset 0 0 0 1px var(--dbm-line);
}
.DynamicBackgrounds-valueTop { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; }
.DynamicBackgrounds-valueTop > span { color: var(--dbm-text-muted); font-size: 12px; }
.DynamicBackgrounds-valueTop button { margin-left: auto; }
.DynamicBackgrounds-focusBar { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin-top: 16px; }
.DynamicBackgrounds-focusBar > span { flex: 1 1 220px; }
.DynamicBackgrounds-focusPlaceholder {
  display: grid;
  place-items: center;
  min-height: 120px;
  border: 1px solid var(--dbm-line);
  border-radius: var(--dbm-radius-lg);
  background: var(--dbm-surface-raised);
  color: var(--dbm-text-muted);
}
.DynamicBackgrounds-focusPlaceholder.bad { border: 1px dashed var(--dbm-danger-text); color: var(--dbm-danger-text); }
@media (max-width: 1099px) {
  .DynamicBackgrounds-focusLayout { grid-template-columns: minmax(0, 1fr); }
  .DynamicBackgrounds-focusSide { width: min(100%, 430px); justify-self: center; }
}
@media (forced-colors: active) {
  .DynamicBackgrounds-searchBox,
  .DynamicBackgrounds-focusStage,
  .DynamicBackgrounds-focusPoint,
  .DynamicBackgrounds-cut { border: 1px solid CanvasText; }
}

@supports (mask-composite: exclude) {
  .DynamicBackgrounds-popoutWrap[data-frame] .DynamicBackgrounds-imageWrapper::before {
    padding: 2px;
    box-sizing: border-box;
    box-shadow: none;
    mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
    mask-composite: exclude;
  }
  .DynamicBackgrounds-popoutWrap[data-frame="golden"] .DynamicBackgrounds-imageWrapper::before {
    background: linear-gradient(135deg, #fff1b3 0%, #ffd166 22%, #a8741a 48%, #ffd166 74%, #fff1b3 100%);
  }
  .DynamicBackgrounds-popoutWrap[data-frame="rainbow"] .DynamicBackgrounds-imageWrapper::before {
    background: linear-gradient(90deg, #ff5e7e, #ffd166, #5eead4, #7c8cff, #ff5e7e) 0 0 / 200% 100% repeat-x;
  }
  .DynamicBackgrounds-popoutWrap[data-frame="neon"] .DynamicBackgrounds-imageWrapper::before {
    background: linear-gradient(135deg, #3cf4ff, #b46bff 50%, #ff3fd2);
  }
}
@media (prefers-reduced-motion: no-preference) {
  @supports (mask-composite: exclude) {
    .DynamicBackgrounds-popoutWrap[data-frame="rainbow"] .DynamicBackgrounds-imageWrapper:is(:hover, :focus-visible, .selected)::before {
      animation: DynamicBackgrounds-frameFlow 3s linear infinite;
    }
  }
}
@keyframes DynamicBackgrounds-frameFlow {
  from { background-position: 0 0; }
  to { background-position: 200% 0; }
}
.DynamicBackgrounds-popoutWrap[data-frame="neon"] .DynamicBackgrounds-imageWrapper {
  box-shadow: -3px -3px 12px 0 rgba(60, 244, 255, 0.55), 3px 3px 12px 0 rgba(255, 63, 210, 0.55), 0 4px 12px rgba(0, 0, 0, 0.3);
}
.DynamicBackgrounds-popoutWrap[data-frame="neon"] .DynamicBackgrounds-imageWrapper:hover {
  box-shadow: -4px -4px 20px 1px rgba(60, 244, 255, 0.75), 4px 4px 20px 1px rgba(255, 63, 210, 0.75), 0 14px 28px rgba(0, 0, 0, 0.55);
}

.DynamicBackgrounds-popoutWrap[data-frame] .DynamicBackgrounds-stackRing {
  display: block;
  box-shadow: var(--ring-umriss), 0 10px 26px rgba(0, 0, 0, 0.45), var(--ring-glow, 0 0 0 0 transparent);
}
.DynamicBackgrounds-popoutWrap[data-frame] .DynamicBackgrounds-stackCard,
.DynamicBackgrounds-popoutWrap[data-frame] .DynamicBackgrounds-categoryStack:hover .DynamicBackgrounds-stackCard {
  box-shadow: none;
}
.DynamicBackgrounds-popoutWrap[data-frame] .DynamicBackgrounds-categoryStack:hover .DynamicBackgrounds-stackRing {
  --ring-glow: 0 0 16px 0 color-mix(in srgb, var(--dbm-accent) 30%, transparent);
}
.DynamicBackgrounds-popoutWrap[data-frame="golden"] .DynamicBackgrounds-stackRing {
  --ring-umriss: -2px -2px 0 #fff1b3, 2px 2px 0 #a8741a, 0 0 8px rgba(255, 209, 102, 0.55);
}
.DynamicBackgrounds-popoutWrap[data-frame="rainbow"] .DynamicBackgrounds-stackRing {
  --ring-umriss: -2px -2px 0 #5eead4, 2px -2px 0 #ffd166, 2px 2px 0 #ff5e7e, -2px 2px 0 #7c8cff;
}
.DynamicBackgrounds-popoutWrap[data-frame="neon"] .DynamicBackgrounds-stackRing {
  --ring-umriss: -2px -2px 0 #3cf4ff, 2px 2px 0 #ff3fd2, -4px -4px 14px rgba(60, 244, 255, 0.85), 4px 4px 14px rgba(255, 63, 210, 0.85);
}

.DynamicBackgrounds-popoutWrap[data-shine="glitter"] .DynamicBackgrounds-imageWrapper:hover::after,
.DynamicBackgrounds-popoutWrap[data-shine="glitter"] .DynamicBackgrounds-categoryStack:hover .DynamicBackgrounds-stackCard:is(.is-top, .is-travel)::after {
  background:
    radial-gradient(circle at var(--holo-x, 50%) var(--holo-y, 50%), rgba(255, 255, 255, 0.22), rgba(255, 255, 255, 0) 50%),
    radial-gradient(circle, rgba(255, 255, 255, 0.95) 0 0.5px, transparent 0.9px),
    radial-gradient(circle, rgba(255, 231, 160, 0.9) 0 0.5px, transparent 0.9px),
    radial-gradient(circle, rgba(191, 227, 255, 0.9) 0 0.6px, transparent 1px);
  background-size: 100% 100%, 9px 11px, 13px 15px, 17px 19px;
  background-position: 0 0, 0 0, 7px 11px, 13px 5px;
  mask-image: radial-gradient(circle at var(--holo-x, 50%) var(--holo-y, 50%), #000 0, rgba(0, 0, 0, 0.2) 60%, transparent 100%);
}
@media (prefers-reduced-motion: no-preference) {
  .DynamicBackgrounds-popoutWrap[data-shine="glitter"] .DynamicBackgrounds-imageWrapper:hover::after,
  .DynamicBackgrounds-popoutWrap[data-shine="glitter"] .DynamicBackgrounds-categoryStack:hover .DynamicBackgrounds-stackCard:is(.is-top, .is-travel)::after {
    animation: DynamicBackgrounds-holoIn 220ms ease-out, DynamicBackgrounds-glitter 1.2s step-end infinite;
  }
}
@keyframes DynamicBackgrounds-glitter {
  0% { background-position: 0 0, 0 0, 5px 7px, 9px 3px; }
  33% { background-position: 0 0, 4px 2px, 8px 1px, 2px 11px; }
  66% { background-position: 0 0, 2px 7px, 11px 9px, 13px 6px; }
}
.DynamicBackgrounds-popoutWrap[data-shine="aurora"] .DynamicBackgrounds-imageWrapper:hover::after,
.DynamicBackgrounds-popoutWrap[data-shine="aurora"] .DynamicBackgrounds-categoryStack:hover .DynamicBackgrounds-stackCard:is(.is-top, .is-travel)::after {
  background:
    radial-gradient(circle at var(--holo-x, 50%) var(--holo-y, 50%), rgba(255, 255, 255, 0.14), rgba(255, 255, 255, 0) 55%),
    linear-gradient(115deg, rgba(0, 0, 0, 0) 6%, rgba(70, 255, 170, 0.26) 26%, rgba(120, 90, 255, 0.3) 46%, rgba(70, 230, 200, 0.22) 62%, rgba(176, 92, 255, 0.26) 78%, rgba(0, 0, 0, 0) 94%);
  background-size: 100% 100%, 280% 280%;
  background-position: 0 0, var(--holo-x, 50%) var(--holo-y, 50%);
}

.DynamicBackgrounds-popoutWrap[data-scheme="midnight"] {
  --dbm-surface: hsl(224 52% 6%);
  --dbm-surface-raised: hsl(224 42% 10%);
  --dbm-surface-hover: hsl(224 38% 15%);
  --dbm-line: rgba(140, 170, 255, 0.12);
  --dbm-text: #e9eeff;
  --dbm-text-muted: rgba(233, 238, 255, 0.62);
  --db-accent-1: #7a97ff;
  --db-accent-2: #3d5bd9;
  --db-accent-1-contrast: #050a1f;
}
.DynamicBackgrounds-popoutWrap[data-scheme="sakura"] {
  --dbm-surface: hsl(335 26% 9%);
  --dbm-surface-raised: hsl(335 22% 14%);
  --dbm-surface-hover: hsl(335 20% 19%);
  --dbm-line: rgba(255, 200, 225, 0.14);
  --dbm-text: #fff5f9;
  --dbm-text-muted: rgba(255, 245, 249, 0.66);
  --db-accent-1: #ff9ec4;
  --db-accent-2: #ffd1e3;
  --db-accent-1-contrast: #3b0d24;
}
.DynamicBackgrounds-popoutWrap[data-scheme="neon"] {
  --dbm-surface: hsl(265 50% 5%);
  --dbm-surface-raised: hsl(265 40% 9%);
  --dbm-surface-hover: hsl(265 36% 14%);
  --dbm-line: rgba(0, 240, 255, 0.16);
  --dbm-text: #f1fdff;
  --dbm-text-muted: rgba(241, 253, 255, 0.62);
  --db-accent-1: #21f0ff;
  --db-accent-2: #ff2bd6;
  --db-accent-1-contrast: #031014;
}


.DynamicBackgrounds-gridWrapper > .DynamicBackgrounds-addTile {
  display: block;
  position: relative;
  width: 100%;
  border: 0;
  background: none;
  color: var(--dbm-text-muted);
  font: inherit;
  text-align: left;
  cursor: pointer;
  border-radius: var(--dbm-radius-md);
  transition: transform var(--dbm-dur) var(--dbm-ease-spring), color var(--dbm-dur-fast) ease;
}
.DynamicBackgrounds-gridWrapper > .DynamicBackgrounds-addTile:not(.stack) {
  aspect-ratio: 16 / 9;
  align-self: start;
}
.DynamicBackgrounds-addTile:hover { transform: translateY(-3px); color: var(--dbm-accent); }
.DynamicBackgrounds-addFace {
  display: grid;
  place-items: center;
  width: 100%;
  height: 100%;
  box-sizing: border-box;
  border: 2px dashed var(--dbm-edge);
  border-radius: var(--dbm-radius-md);
  transition: border-color var(--dbm-dur-fast) ease, background-color var(--dbm-dur-fast) ease;
}
.DynamicBackgrounds-addTile:hover .DynamicBackgrounds-addFace,
.DynamicBackgrounds-categoryStack.is-empty:hover .DynamicBackgrounds-addFace {
  border-color: var(--dbm-accent);
  background: color-mix(in srgb, var(--dbm-accent) 8%, transparent);
}
.DynamicBackgrounds-addTile .DynamicBackgrounds-addFace.stack,
.DynamicBackgrounds-categoryStack.is-empty .DynamicBackgrounds-addFace.stack {
  position: absolute;
  border-radius: var(--dbm-radius-card);
  left: 50%;
  bottom: 0;
  width: 190px;
  height: 120px;
  transform: translateX(-50%);
  overflow: visible;
}
.DynamicBackgrounds-addFace.stack::before,
.DynamicBackgrounds-addFace.stack::after {
  content: '';
  position: absolute;
  inset: -2px;
  border: 2px dashed var(--dbm-line);
  border-radius: var(--dbm-radius-card);
  transition: border-color var(--dbm-dur-fast) ease;
  pointer-events: none;
}
.DynamicBackgrounds-addFace.stack::before { transform: translate(-11px, -26px) rotate(-2.6deg); }
.DynamicBackgrounds-addFace.stack::after { transform: translate(-22px, -52px) rotate(-5.2deg); opacity: 0.6; }
.DynamicBackgrounds-addTile:hover .DynamicBackgrounds-addFace.stack::before,
.DynamicBackgrounds-addTile:hover .DynamicBackgrounds-addFace.stack::after,
.DynamicBackgrounds-categoryStack.is-empty:hover .DynamicBackgrounds-addFace.stack::before,
.DynamicBackgrounds-categoryStack.is-empty:hover .DynamicBackgrounds-addFace.stack::after {
  border-color: color-mix(in srgb, var(--dbm-accent) 55%, transparent);
}
.DynamicBackgrounds-addTile .DynamicBackgrounds-categoryName { color: inherit; }
.DynamicBackgrounds-gridWrapper > .DynamicBackgrounds-empty {
  grid-column: 1 / -1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 18px 0 6px;
  text-align: center;
  min-height: 0;
}
.DynamicBackgrounds-emptyCards {
  position: relative;
  width: 190px;
  height: 132px;
  margin-bottom: 16px;
}
.DynamicBackgrounds-emptyCards > span {
  position: absolute;
  inset: 6px 0 0;
  border: 2px dashed var(--dbm-edge);
  border-radius: var(--dbm-radius-card);
  background: color-mix(in srgb, var(--dbm-accent) 4%, transparent);
  transition: transform 520ms var(--dbm-ease-spring), border-color var(--dbm-dur-fast) ease;
}
.DynamicBackgrounds-emptyCards > span:nth-child(1) { transform: translate(-22px, -8px) rotate(-8deg); opacity: 0.55; }
.DynamicBackgrounds-emptyCards > span:nth-child(2) { transform: translate(-11px, -4px) rotate(-4deg); opacity: 0.8; }
.DynamicBackgrounds-empty:hover .DynamicBackgrounds-emptyCards > span:nth-child(1) { transform: translate(-38px, -10px) rotate(-12deg); }
.DynamicBackgrounds-empty:hover .DynamicBackgrounds-emptyCards > span:nth-child(2) { transform: translate(-19px, -5px) rotate(-6deg); }
.DynamicBackgrounds-empty:hover .DynamicBackgrounds-emptyCards > span:nth-child(3) { border-color: color-mix(in srgb, var(--dbm-accent) 60%, transparent); }
.DynamicBackgrounds-emptyTitle {
  color: var(--dbm-text);
  font-size: 17px;
  font-weight: 800;
}
.DynamicBackgrounds-emptyHint {
  max-width: 420px;
  color: var(--dbm-text-muted);
  font-size: 13px;
  line-height: 1.4;
}
.DynamicBackgrounds-emptyButton {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-top: 12px;
  padding: 8px 18px 8px 14px;
  border: 1px solid var(--dbm-accent);
  border-radius: var(--dbm-radius-ctl);
  background: var(--dbm-accent);
  color: var(--dbm-on-accent);
  font: inherit;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  transition: transform var(--dbm-dur-fast) var(--dbm-ease-spring);
}
.DynamicBackgrounds-emptyButton:hover { transform: translateY(-2px) scale(1.04); border-color: var(--dbm-text); box-shadow: var(--dbm-glow); }
.DynamicBackgrounds-emptyButton:active { transform: scale(0.97); }
.DynamicBackgrounds-emptyButton:focus-visible {
  outline: 2px solid var(--dbm-text);
  outline-offset: 2px;
}

.DynamicBackgrounds-popoutInner .DynamicBackgrounds-content { position: relative; }
.DynamicBackgrounds-dropOverlay {
  position: absolute;
  inset: 0 -10px -18px -10px;
  z-index: 40;
  display: grid;
  place-items: center;
  border-radius: 0 0 3px 32px;
  background: rgba(6, 7, 12, 0.88);
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transition: opacity 260ms var(--dbm-ease-out), visibility 0s 260ms;
}
.DynamicBackgrounds-dropOverlay.on {
  opacity: 1;
  visibility: visible;
  pointer-events: auto;
  transition: opacity 200ms var(--dbm-ease-out), visibility 0s;
}
.DynamicBackgrounds-dropFrame {
  position: absolute;
  inset: 16px 22px 24px 22px;
  width: calc(100% - 44px);
  height: calc(100% - 40px);
  overflow: visible;
}
.DynamicBackgrounds-dropFrame rect {
  width: calc(100% - 3px);
  height: calc(100% - 3px);
  fill: color-mix(in srgb, var(--dbm-accent) 7%, transparent);
  stroke: var(--dbm-accent);
  stroke-width: 3;
  stroke-linecap: round;
  stroke-dasharray: 12 12;
}
.DynamicBackgrounds-dropOverlay.on .DynamicBackgrounds-dropFrame rect {
  animation: DynamicBackgrounds-dropDash 1.2s linear infinite;
}
@keyframes DynamicBackgrounds-dropDash {
  to { stroke-dashoffset: -24; }
}
.DynamicBackgrounds-dropMsg {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  color: var(--dbm-text);
}
.DynamicBackgrounds-dropPlus { color: var(--dbm-accent); }
.DynamicBackgrounds-dropOverlay.on .DynamicBackgrounds-dropPlus {
  animation: DynamicBackgrounds-dropPop 520ms var(--dbm-ease-spring) both;
}
@keyframes DynamicBackgrounds-dropPop {
  from { transform: scale(0.4); opacity: 0; }
  to { transform: scale(1); opacity: 1; }
}
.DynamicBackgrounds-dropText {
  font-size: 18px;
  font-weight: 800;
  max-width: 420px;
  text-align: center;
  overflow-wrap: anywhere;
}

.DynamicBackgrounds-popoutWrap:focus { outline: none; }

@media (prefers-reduced-motion: reduce) {
  .DynamicBackgrounds-stackFan { transform: none !important; transition: none !important; }
  .DynamicBackgrounds-stackFan::before { transform: none; transition: opacity 120ms linear; }
  .DynamicBackgrounds-seg .DynamicBackgrounds-segThumb,
  .DynamicBackgrounds-barBtn,
  .DynamicBackgrounds-chip,
  .DynamicBackgrounds-addTile,
  .DynamicBackgrounds-emptyCards > span,
  .DynamicBackgrounds-emptyButton,
  .DynamicBackgrounds-imageData { transition: none; }
  .DynamicBackgrounds-imageSkeleton::after,
  .DynamicBackgrounds-stackNow { animation: none; }
  .DynamicBackgrounds-quickMenu,
  .DynamicBackgrounds-dropOverlay.on .DynamicBackgrounds-dropFrame rect,
  .DynamicBackgrounds-dropOverlay.on .DynamicBackgrounds-dropPlus { animation: none; }
}

.DynamicBackgrounds-backup {
  position: fixed;
  inset: 0;
  box-sizing: border-box;
  width: min(760px, calc(100vw - 32px));
  max-height: calc(100vh - 32px);
  margin: auto;
  padding: 0;
  border: 1px solid var(--dbm-line);
  border-radius: var(--dbm-radius-lg);
  background: var(--dbm-surface);
  color: var(--dbm-text);
  box-shadow: 0 24px 60px rgba(0, 0, 0, .8);
  font: inherit;
}
.DynamicBackgrounds-backup::backdrop { background: rgba(8, 6, 13, .66); }
.DynamicBackgrounds-fullHead {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 22px 12px;
}
.DynamicBackgrounds-fullHead h2,
.DynamicBackgrounds-fullCard h3 { margin: 0; color: inherit; font-weight: 800; }
.DynamicBackgrounds-fullHead h2 { font-size: 22px; }
.DynamicBackgrounds-fullCard h3 { font-size: 17px; }
.DynamicBackgrounds-fullColumns { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; padding: 6px 22px 22px; }
.DynamicBackgrounds-fullCard,
.DynamicBackgrounds-fullState { display: flex; flex-direction: column; gap: 14px; }
.DynamicBackgrounds-fullState { padding: 6px 22px 22px; }
.DynamicBackgrounds-fullCard {
  padding: 18px;
  border-radius: var(--dbm-radius-card);
  background: var(--dbm-surface-raised);
  box-shadow: inset 0 0 0 1px var(--dbm-line);
}
.DynamicBackgrounds-fullCard > button { margin-top: auto; align-self: flex-start; }
.DynamicBackgrounds-fullBtn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 36px;
  padding: 6px 16px;
  border: 1px solid var(--dbm-edge);
  border-radius: var(--dbm-radius-ctl);
  background: var(--dbm-surface-raised);
  color: var(--dbm-text);
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}
.DynamicBackgrounds-fullHead .DynamicBackgrounds-fullBtn { min-height: 30px; }
.DynamicBackgrounds-fullBtn.primary { border-color: var(--dbm-accent); background: var(--dbm-accent); color: var(--dbm-on-accent); }
.DynamicBackgrounds-fullBtn:hover:enabled { border-color: var(--dbm-text); border-radius: var(--dbm-radius-swap); box-shadow: var(--dbm-glow); }
.DynamicBackgrounds-fullBtn:focus-visible { outline: 2px solid var(--dbm-text); outline-offset: 3px; }
.DynamicBackgrounds-fullBtn:disabled { border-style: dashed; color: var(--dbm-text-muted); background: var(--dbm-surface); cursor: default; }
.DynamicBackgrounds-emptyActions { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin-top: 12px; }
.DynamicBackgrounds-emptyActions .DynamicBackgrounds-emptyButton { margin-top: 0; }
.DynamicBackgrounds-fullPack { display: flex; align-items: center; gap: 18px; color: var(--dbm-text-muted); font-size: 13px; }
.DynamicBackgrounds-fullPack b { color: var(--dbm-text); font-size: 22px; font-weight: 800; line-height: 1.15; }
.DynamicBackgrounds-fullFan { position: relative; flex: none; width: 104px; height: 74px; }
.DynamicBackgrounds-fullFan span {
  position: absolute;
  inset: 10px 0 0 12px;
  overflow: hidden;
  border: 2px solid transparent;
  border-radius: var(--dbm-radius-md);
  background: var(--dbm-rim) border-box;
  box-shadow: var(--dbm-glow-rest);
}
.DynamicBackgrounds-fullFan img { display: block; width: 100%; height: 100%; object-fit: cover; border-radius: inherit; }
.DynamicBackgrounds-fullFan span:nth-child(1) { transform: translate(-12px, 2px) rotate(-7deg); }
.DynamicBackgrounds-fullFan span:nth-child(2) { transform: translate(-6px, -4px) rotate(-3deg); }
.DynamicBackgrounds-fullFan span:nth-child(3) { transform: translateY(-10px); }
.DynamicBackgrounds-fullFan.empty span { border: 2px dashed var(--dbm-edge); background: var(--dbm-surface-raised); box-shadow: none; }
.DynamicBackgrounds-fullLine,
.DynamicBackgrounds-fullStatus { margin: 0; color: var(--dbm-text-muted); font-size: 13px; line-height: 1.45; }
.DynamicBackgrounds-fullStatus { display: flex; gap: 10px; }
.DynamicBackgrounds-fullStatus strong { color: var(--dbm-text); }
.DynamicBackgrounds-fullStatus > svg { flex: none; margin-top: 1px; }
.DynamicBackgrounds-fullStatus.warn > svg { color: #f0bc5e; }
.DynamicBackgrounds-fullStatus.bad > svg { color: var(--dbm-danger-text); }
.DynamicBackgrounds-fullStatus.good > svg { color: #7fe0a8; }
.DynamicBackgrounds-fullStatus.info > svg { color: var(--dbm-cyan); }
.DynamicBackgrounds-fullActions { display: flex; flex-wrap: wrap; gap: 10px; }
.DynamicBackgrounds-fullProgress > div:last-child {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  margin-top: 8px;
  color: var(--dbm-text-muted);
  font-size: 13px;
  font-variant-numeric: tabular-nums;
}
.DynamicBackgrounds-fullTrack { position: relative; height: 8px; margin: 5px 0; border-radius: 1px 5px; background: var(--dbm-field); box-shadow: 0 0 0 1px var(--dbm-line); }
.DynamicBackgrounds-fullTrack i { display: block; width: var(--full-progress); height: 100%; border-radius: inherit; background: var(--dbm-rim); box-shadow: var(--dbm-glow-rest); }
.DynamicBackgrounds-fullTrack b { position: absolute; top: -6px; left: var(--full-progress); width: 20px; height: 20px; transform: translateX(-50%); background: var(--dbm-text); mask: var(--dbm-heart) center / contain no-repeat; }
.DynamicBackgrounds-fullTrack:not([aria-valuenow]) b { display: none; }
@media (max-width: 580px) {
  .DynamicBackgrounds-fullColumns { grid-template-columns: 1fr; }
}
@media (forced-colors: active) {
  .DynamicBackgrounds-fullTrack i { background: Highlight; forced-color-adjust: none; }
}

.DynamicBackgrounds-exportOverlay {
  position: absolute;
  inset: 0;
  z-index: 100;
  display: grid;
  grid-template-rows: auto 1fr;
  overflow: hidden;
  border-radius: var(--dbm-radius-lg);
  background: var(--dbm-surface);
  color: var(--dbm-text);
}
.DynamicBackgrounds-exportHead {
  position: relative;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding: 14px 20px;
  background: var(--dbm-surface-raised);
  border-bottom: 1px solid var(--dbm-line);
}
.DynamicBackgrounds-exportTitle {
  margin: 0;
  color: var(--dbm-text);
  font-size: 17px;
  font-weight: 800;
}
.DynamicBackgrounds-exportActions {
  display: flex;
  gap: 8px;
}
.DynamicBackgrounds-exportButton {
  border: 1px solid var(--dbm-edge);
  border-radius: var(--dbm-radius-ctl);
  padding: 7px 16px;
  background: var(--dbm-surface-raised);
  color: var(--dbm-text);
  font: inherit;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  transition: transform var(--dbm-dur-fast) var(--dbm-ease-spring), background-color var(--dbm-dur-fast) ease, opacity var(--dbm-dur-fast) ease;
}
.DynamicBackgrounds-exportButton:hover { transform: translateY(-1px) scale(1.03); border-color: transparent; background: linear-gradient(var(--dbm-surface-raised), var(--dbm-surface-raised)) padding-box, var(--dbm-rim) border-box; box-shadow: var(--dbm-glow); }
.DynamicBackgrounds-exportButton:active { transform: scale(0.97); }
.DynamicBackgrounds-exportButton:focus-visible {
  outline: 2px solid var(--dbm-text);
  outline-offset: 2px;
}
.DynamicBackgrounds-exportButton:disabled { opacity: 0.6; cursor: default; transform: none; }
.DynamicBackgrounds-exportButton.primary {
  border-color: var(--dbm-accent);
  background: var(--dbm-accent);
  color: var(--dbm-on-accent);
}
.DynamicBackgrounds-exportButton.primary:hover { border-color: var(--dbm-text); background: var(--dbm-accent); }
.DynamicBackgrounds-exportButton:disabled:hover { box-shadow: none; }
.DynamicBackgrounds-exportNote {
  margin: 8px 0 0;
  color: var(--dbm-text-muted);
  font-size: 12px;
}
.DynamicBackgrounds-exportProgress {
  position: absolute;
  inset: auto 0 -1px;
  height: 3px;
  overflow: hidden;
  background: var(--dbm-line);
}
.DynamicBackgrounds-importProgress {
  height: 3px;
  overflow: hidden;
  margin: -8px 12px 12px 2px;
  background: var(--dbm-line);
}
.DynamicBackgrounds-exportProgressFill {
  height: 100%;
  background: var(--dbm-rim);
  transform-origin: left center;
  transition: transform 320ms var(--dbm-ease-out);
}
.DynamicBackgrounds-exportGrid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
  gap: 12px;
  padding: 20px;
  overflow-y: auto;
  align-content: start;
}
.DynamicBackgrounds-exportCard {
  display: flex;
  flex-direction: column;
  align-items: center;
  background: var(--dbm-surface-raised);
  border-radius: var(--dbm-radius-md);
  padding: 10px;
  border: 1px solid var(--dbm-line);
}
.DynamicBackgrounds-exportThumb {
  width: 100%;
  height: 100px;
  object-fit: cover;
  border-radius: var(--dbm-radius-sm);
  margin-bottom: 8px;
}
.DynamicBackgrounds-exportName {
  font-size: 12px;
  text-align: center;
  margin-bottom: 8px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 100%;
  color: var(--dbm-text-muted);
}
.DynamicBackgrounds-exportCard .DynamicBackgrounds-exportButton {
  padding: 5px 12px;
  font-size: 12px;
  width: 100%;
}

.DynamicBackgrounds-settings {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.DynamicBackgrounds-settings-lock {
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

.DynamicBackgrounds-settings-lock:disabled {
  opacity: 0.5;
}

.DynamicBackgrounds-settings-interval {
  display: flex;
  align-items: center;
  gap: 6px;
}

.DynamicBackgrounds-settings-interval .DynamicBackgrounds-numField {
  width: 9ch;
}

.DynamicBackgrounds-settings-danger {
  padding: 8px 16px;
  border: 0;
  border-radius: var(--dbm-radius-ctl);
  background: var(--dbm-danger-text);
  color: #170712;
  font: inherit;
  cursor: pointer;
}

.DynamicBackgrounds-settings-danger:disabled {
  opacity: 0.5;
  cursor: default;
}

.DynamicBackgrounds-settings-problem {
  color: var(--text-danger, #f23f43);
}

.DynamicBackgrounds-filterChips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.DynamicBackgrounds-filterChip {
  padding: 5px 12px;
  border: 1px solid var(--dbm-line);
  border-radius: var(--dbm-radius-ctl);
  background: var(--dbm-surface-raised);
  color: var(--dbm-text-muted);
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color var(--dbm-dur-fast) ease, color var(--dbm-dur-fast) ease, border-color var(--dbm-dur-fast) ease;
}
a.DynamicBackgrounds-filterChip { text-decoration: none; }
.DynamicBackgrounds-filterChip:hover {
  border-color: transparent;
  background: linear-gradient(var(--dbm-surface-hover), var(--dbm-surface-hover)) padding-box, var(--dbm-rim) border-box;
  color: var(--dbm-text);
}
.DynamicBackgrounds-filterChip.active {
  border-color: transparent;
  background: linear-gradient(var(--dbm-surface-raised), var(--dbm-surface-raised)) padding-box, var(--dbm-rim) border-box;
  color: var(--dbm-text);
  box-shadow: var(--dbm-glow);
}
.DynamicBackgrounds-filterChip:focus-visible {
  outline: 2px solid var(--dbm-accent);
  outline-offset: 2px;
}
.DynamicBackgrounds-filterChip:disabled {
  opacity: 0.5;
  cursor: default;
}

.DynamicBackgrounds-trophySummary {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 28px;
  color: var(--dbm-text-muted);
  font-size: 13px;
}
.DynamicBackgrounds-trophySummary strong {
  color: var(--dbm-text);
  font-size: 18px;
  font-weight: 800;
}
.DynamicBackgrounds-trophyGrid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
  gap: 12px;
  margin-top: 12px;
}
.DynamicBackgrounds-trophyCard {
  --tc: var(--dbm-line);
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 6px;
  box-sizing: border-box;
  padding: 12px 14px;
  border: 2px solid var(--tc);
  border-radius: var(--dbm-radius-md);
  background: var(--dbm-surface);
  color: var(--dbm-text);
}
.DynamicBackgrounds-trophyCard.secret { border-style: dashed; }
.DynamicBackgrounds-trophyCard[data-tier] { --tc: #ffd166; }
.DynamicBackgrounds-trophyCard[data-tier="bronze"] { --tc: #cd7f32; }
.DynamicBackgrounds-trophyCard[data-tier="silver"] { --tc: #c9d1d9; }
.DynamicBackgrounds-trophyCard[data-tier="rainbow"] {
  border-color: transparent;
  background:
    linear-gradient(var(--dbm-surface), var(--dbm-surface)) padding-box,
    linear-gradient(115deg, #ff5e7e, #ffd166, #5eead4, #7c8cff, #ff5e7e) border-box;
}
.DynamicBackgrounds-trophyHead {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}
.DynamicBackgrounds-trophyName { font-size: 14px; font-weight: 800; }
.DynamicBackgrounds-trophyTier {
  color: var(--tc);
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
.DynamicBackgrounds-trophyCard:not([data-tier]) .DynamicBackgrounds-trophyTier { color: var(--dbm-text-muted); }
.DynamicBackgrounds-trophyText {
  margin: 0;
  color: var(--dbm-text-muted);
  font-size: 12px;
  line-height: 1.4;
}
.DynamicBackgrounds-trophyBar {
  height: 6px;
  overflow: hidden;
  border-radius: 1px 5px;
  background: var(--dbm-field);
}
.DynamicBackgrounds-trophyFill {
  height: 100%;
  border-radius: 1px 5px;
  background: var(--dbm-rim);
  transform-origin: 0 50%;
}
.DynamicBackgrounds-trophyProgress {
  color: var(--dbm-text-muted);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}
.DynamicBackgrounds-trophyCard:is(:hover, :focus-within) { z-index: 3; }

.DynamicBackgrounds-trophyHeader {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.DynamicBackgrounds-trophyLevel {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-width: 420px;
}
.DynamicBackgrounds-trophyLevelNum {
  color: var(--dbm-text);
  font-size: 22px;
  font-weight: 800;
}
.DynamicBackgrounds-trophyLevelBar { height: 8px; }
.DynamicBackgrounds-trophyTabs {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.DynamicBackgrounds-trophyTab {
  padding: 5px 12px;
  border: 1px solid var(--dbm-line);
  border-radius: var(--dbm-radius-ctl);
  background: var(--dbm-surface-raised);
  color: var(--dbm-text-muted);
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}
.DynamicBackgrounds-trophyTab:hover {
  border-color: transparent;
  background: linear-gradient(var(--dbm-surface-hover), var(--dbm-surface-hover)) padding-box, var(--dbm-rim) border-box;
  color: var(--dbm-text);
}
.DynamicBackgrounds-trophyTab.active {
  border-color: transparent;
  background: linear-gradient(var(--dbm-surface-raised), var(--dbm-surface-raised)) padding-box, var(--dbm-rim) border-box;
  color: var(--dbm-text);
  box-shadow: var(--dbm-glow);
}
.DynamicBackgrounds-trophyTab:focus-visible {
  outline: 2px solid var(--dbm-accent);
  outline-offset: 2px;
}
.DynamicBackgrounds-trophyTabCount {
  margin-left: 6px;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  opacity: 0.7;
}
.DynamicBackgrounds-trophyControls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 16px;
}
.DynamicBackgrounds-trophySearch {
  flex: 1 1 180px;
  min-width: 0;
  max-width: 280px;
  box-sizing: border-box;
  padding: 6px 10px;
  border: 1px solid var(--dbm-edge);
  border-radius: var(--dbm-radius-md);
  background: var(--dbm-field);
  color: var(--dbm-text);
  font: inherit;
  font-size: 13px;
}
.DynamicBackgrounds-trophySearch:focus-visible {
  outline: 2px solid var(--dbm-accent);
  outline-offset: 2px;
}

.DynamicBackgrounds-trophyGift {
  position: relative;
  display: inline-flex;
  align-items: center;
  margin-left: auto;
  padding: 0;
  border: 0;
  background: none;
  color: var(--dbm-accent);
  cursor: default;
}
.DynamicBackgrounds-trophyGift:focus-visible {
  outline: 2px solid var(--dbm-accent);
  outline-offset: 2px;
}
.DynamicBackgrounds-trophyGift::after {
  content: attr(data-tip);
  position: absolute;
  right: -6px;
  bottom: calc(100% + 8px);
  z-index: 6;
  width: max-content;
  max-width: 200px;
  padding: 6px 9px;
  border-radius: 1px 9px;
  background: #232428;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.5);
  color: #f2f3f5;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.35;
  pointer-events: none;
  visibility: hidden;
}
.DynamicBackgrounds-trophyGift:is(:hover, :focus-visible)::after { visibility: visible; }

.DynamicBackgrounds-rewardGrid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
  gap: 10px;
  margin-top: 12px;
}
.DynamicBackgrounds-rewardItem {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  box-sizing: border-box;
  padding: 10px 12px;
  border-radius: var(--dbm-radius-md);
  background: var(--dbm-surface);
  box-shadow: inset 0 0 0 1px var(--dbm-line);
  color: var(--dbm-text);
}
.DynamicBackgrounds-rewardItem.on { border: 2px solid transparent;
  padding: 8px 10px;
  background: linear-gradient(var(--dbm-surface), var(--dbm-surface)) padding-box, var(--dbm-rim) border-box;
  box-shadow: var(--dbm-glow); }
.DynamicBackgrounds-rewardItem[data-status="locked"] { opacity: 0.6; }
.DynamicBackgrounds-rewardHead {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  min-width: 0;
}
.DynamicBackgrounds-rewardName {
  min-width: 0;
  font-size: 14px;
  font-weight: 800;
  overflow-wrap: anywhere;
}
.DynamicBackgrounds-rewardStatus {
  margin-left: auto;
  color: var(--dbm-text-muted);
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  white-space: nowrap;
}
.DynamicBackgrounds-miniIcon { flex: none; }

.DynamicBackgrounds-filterChip.locked {
  display: inline-flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 1px;
  border-radius: var(--dbm-radius-md);
  text-align: left;
}
.DynamicBackgrounds-extraName {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.DynamicBackgrounds-extraHint {
  font-size: 11px;
  font-weight: 500;
  line-height: 1.3;
}
.DynamicBackgrounds-filterChips.scroll {
  max-height: 8.5rem;
  overflow-y: auto;
  align-content: flex-start;
}

.DynamicBackgrounds-settingsView {
  display: flex;
  flex-direction: column;
  min-height: 0;
  animation: DynamicBackgrounds-rise 320ms var(--dbm-ease-out) backwards;
}
.DynamicBackgrounds-settingsTop {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 4px 12px 12px 2px;
}
.DynamicBackgrounds-settingsHeading {
  margin: 0;
  color: var(--dbm-text);
  font-size: 17px;
  font-weight: 800;
}
.DynamicBackgrounds-settingsBody {
  display: flex;
  flex-direction: column;
  gap: 14px;
  box-sizing: border-box;
  max-height: min(calc(100vh - 216px), 64vh);
  overflow-y: auto;
  padding: 2px 12px 12px 2px;
}
.DynamicBackgrounds-settingsSection {
  padding: 14px 16px 16px;
  border-radius: var(--dbm-radius-md);
  background: var(--dbm-surface-raised);
  box-shadow: inset 0 0 0 1px var(--dbm-line);
}
.DynamicBackgrounds-sectionHead {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.DynamicBackgrounds-sectionTitle {
  margin: 0;
  color: color-mix(in srgb, var(--dbm-accent) 40%, var(--dbm-text));
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.DynamicBackgrounds-sectionHint {
  margin: 6px 0 0;
  color: var(--dbm-text-muted);
  font-size: 12px;
  line-height: 1.4;
}
.DynamicBackgrounds-sectionBody {
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin-top: 14px;
}
.DynamicBackgrounds-sectionReset {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 11px;
  border: 0;
  border-radius: var(--dbm-radius-ctl);
  background: var(--dbm-surface);
  box-shadow: inset 0 0 0 1px var(--dbm-line);
  color: var(--dbm-text-muted);
  font: inherit;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  transition: background-color var(--dbm-dur-fast) ease, color var(--dbm-dur-fast) ease;
}
.DynamicBackgrounds-sectionReset:hover:not(:disabled) {
  background: var(--dbm-surface-hover);
  color: var(--dbm-text);
}
.DynamicBackgrounds-sectionReset:disabled { opacity: 0.4; cursor: default; }

.DynamicBackgrounds-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}
.DynamicBackgrounds-row.is-disabled { opacity: 0.45; }
.DynamicBackgrounds-row.stacked { flex-direction: column; align-items: stretch; gap: 8px; }
.DynamicBackgrounds-row.slider { display: grid; grid-template-columns: 104px minmax(0, 1fr) 118px 26px; gap: 14px; }
.DynamicBackgrounds-rowText { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.DynamicBackgrounds-rowLabel { color: var(--dbm-text); font-size: 14px; font-weight: 600; }
.DynamicBackgrounds-rowNote { color: var(--dbm-text-muted); font-size: 12px; line-height: 1.35; }
.DynamicBackgrounds-rowValue { display: flex; align-items: center; justify-content: flex-end; gap: 6px; }
.DynamicBackgrounds-rowUnit { flex: 0 0 22px; width: 22px; color: var(--dbm-text-muted); font-size: 12px; }
.DynamicBackgrounds-valueReset {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  padding: 0;
  border: 0;
  border-radius: var(--dbm-radius-sm);
  background: var(--dbm-surface);
  box-shadow: inset 0 0 0 1px var(--dbm-line);
  color: var(--dbm-text-muted);
  cursor: pointer;
  transition: background-color var(--dbm-dur-fast) ease, color var(--dbm-dur-fast) ease;
}
.DynamicBackgrounds-valueReset:hover:not(:disabled) { background: var(--dbm-surface-hover); color: var(--dbm-accent); }
.DynamicBackgrounds-valueReset:disabled { opacity: 0.3; cursor: default; }
.DynamicBackgrounds-valueReset:focus-visible { outline: 2px solid var(--dbm-accent); outline-offset: 2px; }

.DynamicBackgrounds-keyControls { display: flex; align-items: center; gap: 8px; flex: none; }
.DynamicBackgrounds-keyBtn,
.DynamicBackgrounds-keyClear {
  height: 28px;
  padding: 0 12px;
  border: 0;
  border-radius: var(--dbm-radius-ctl);
  background: var(--dbm-surface);
  box-shadow: inset 0 0 0 1px var(--dbm-line);
  color: var(--dbm-text);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color var(--dbm-dur-fast) ease, color var(--dbm-dur-fast) ease;
}
.DynamicBackgrounds-keyBtn { min-width: 96px; }
.DynamicBackgrounds-keyBtn.empty { color: var(--dbm-text-muted); }
.DynamicBackgrounds-keyBtn.recording { background: var(--dbm-accent); color: var(--dbm-on-accent); box-shadow: var(--dbm-glow); }
.DynamicBackgrounds-keyBtn:hover:not(.recording),
.DynamicBackgrounds-keyClear:hover:not(:disabled) { background: var(--dbm-surface-hover); box-shadow: var(--dbm-glow); }
.DynamicBackgrounds-keyClear:disabled { opacity: 0.3; cursor: default; }
.DynamicBackgrounds-keyBtn:focus-visible,
.DynamicBackgrounds-keyClear:focus-visible { outline: 2px solid var(--dbm-accent); outline-offset: 2px; }

.DynamicBackgrounds-switch {
  position: relative;
  flex: none;
  width: 44px;
  height: 26px;
  padding: 0;
  box-sizing: border-box;
  border: 1px solid var(--dbm-edge);
  border-radius: 2px 11px;
  background: var(--dbm-field);
  cursor: pointer;
  transition: box-shadow var(--dbm-dur-fast) ease;
}
.DynamicBackgrounds-switch.on { border-color: transparent; background: linear-gradient(var(--dbm-surface-raised), var(--dbm-surface-raised)) padding-box, var(--dbm-rim) border-box; box-shadow: var(--dbm-glow); }
.DynamicBackgrounds-switch:hover:not(:disabled) { border-color: var(--dbm-text); box-shadow: var(--dbm-glow); }
.DynamicBackgrounds-switch:disabled { cursor: default; }
.DynamicBackgrounds-switchKnob {
  position: absolute;
  top: 4px;
  left: 4px;
  box-sizing: border-box;
  width: 16px;
  height: 16px;
  border: 2px solid var(--dbm-text-muted);
  border-radius: 1px 7px;
  transition: transform var(--dbm-dur) var(--dbm-ease-spring);
}
.DynamicBackgrounds-switch.on .DynamicBackgrounds-switchKnob { transform: translateX(18px); border-color: var(--dbm-rose); background: var(--dbm-rose); }

input.DynamicBackgrounds-range {
  -webkit-appearance: none;
  appearance: none;
  width: 100%;
  height: 22px;
  margin: 0;
  background: transparent;
  cursor: pointer;
}
input.DynamicBackgrounds-range::-webkit-slider-runnable-track {
  height: 6px;
  border-radius: 1px 5px;
  background: linear-gradient(to right, transparent var(--fill, 0%), var(--dbm-field) var(--fill, 0%)), var(--dbm-rim);
}
input.DynamicBackgrounds-range::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 22px;
  height: 20px;
  margin-top: -7px;
  border: 0;
  background: var(--dbm-heart) center / contain no-repeat;
  transition: transform var(--dbm-dur-fast) var(--dbm-ease-spring);
}
input.DynamicBackgrounds-range:hover::-webkit-slider-thumb { transform: scale(1.14); filter: drop-shadow(-3px -2px 4px #5fe6f2) drop-shadow(3px 2px 4px #ff5fae); }
input.DynamicBackgrounds-range:disabled { cursor: default; }
input.DynamicBackgrounds-numField {
  width: 66px;
  box-sizing: border-box;
  padding: 5px 8px;
  border: 1px solid var(--dbm-edge);
  border-radius: var(--dbm-radius-sm);
  background: var(--dbm-field);
  color: var(--dbm-text);
  font: inherit;
  font-size: 13px;
  font-variant-numeric: tabular-nums;
  text-align: right;
}
.DynamicBackgrounds-switch:focus-visible,
.DynamicBackgrounds-sectionReset:focus-visible,
.DynamicBackgrounds-fxTile:focus-visible,
input.DynamicBackgrounds-range:focus-visible,
input.DynamicBackgrounds-numField:focus-visible {
  outline: 2px solid var(--dbm-accent);
  outline-offset: 2px;
}

.DynamicBackgrounds-fxGrid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(112px, 1fr));
  gap: 10px;
}
.DynamicBackgrounds-fxTile {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  padding: 4px 4px 6px;
  border: 2px solid transparent;
  border-radius: var(--dbm-radius-md);
  background: var(--dbm-surface);
  box-shadow: inset 0 0 0 1px var(--dbm-line);
  color: var(--dbm-text);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: transform var(--dbm-dur) var(--dbm-ease-spring), box-shadow var(--dbm-dur-fast) ease, background-color var(--dbm-dur-fast) ease;
}
.DynamicBackgrounds-fxTile:hover { transform: translateY(-2px); background: linear-gradient(var(--dbm-surface-hover), var(--dbm-surface-hover)) padding-box, var(--dbm-rim) border-box; box-shadow: var(--dbm-glow); }
.DynamicBackgrounds-fxTile.on {
  background: linear-gradient(var(--dbm-surface-raised), var(--dbm-surface-raised)) padding-box, var(--dbm-rim) border-box;
  box-shadow: var(--dbm-glow);
}
.DynamicBackgrounds-fxStage {
  position: relative;
  display: block;
  height: 76px;
  overflow: hidden;
  isolation: isolate;
  border-radius: var(--dbm-radius-sm);
  background: #05060d;
}
.DynamicBackgrounds-fxTile[data-kind="hover"] .DynamicBackgrounds-fxStage { height: 96px; }
.DynamicBackgrounds-fxLabel { padding: 0 4px; font-size: 12.5px; font-weight: 700; }
.DynamicBackgrounds-fxTile.locked { opacity: 0.55; cursor: default; color: var(--dbm-text); }
.DynamicBackgrounds-fxTile.locked:hover { transform: none; background: var(--dbm-surface); box-shadow: inset 0 0 0 1px var(--dbm-line); }
.DynamicBackgrounds-fxLocked {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--dbm-text-muted);
}
.DynamicBackgrounds-fxHint {
  padding: 0 4px;
  color: var(--dbm-text-muted);
  font-size: 11px;
  line-height: 1.3;
}
.DynamicBackgrounds-fxCheck {
  position: absolute;
  top: 11px;
  right: 11px;
  box-sizing: content-box;
  padding: 3px;
  border-radius: 1px 8px;
  background: var(--dbm-accent);
  color: var(--dbm-on-accent);
}

.DynamicBackgrounds-pv { position: absolute; inset: 0; display: block; }
.DynamicBackgrounds-pv.a {
  background: radial-gradient(circle at 72% 30%, rgba(255, 255, 255, 0.9) 0 6%, transparent 7%), linear-gradient(135deg, #3b2a7a, #12123a 72%);
}
.DynamicBackgrounds-pv.b {
  background: radial-gradient(circle at 28% 62%, rgba(255, 255, 255, 0.9) 0 8%, transparent 9%), linear-gradient(135deg, var(--dbm-accent), #ffb347);
  opacity: 0;
}
.DynamicBackgrounds-fxTile[data-kind="transition"] .DynamicBackgrounds-pv.b {
  animation: var(--pv) 1400ms ease-in-out -560ms infinite alternate both paused;
}
.DynamicBackgrounds-fxTile[data-kind="ambient"] .DynamicBackgrounds-pv.a {
  animation: var(--pv, none) 1700ms ease-in-out -500ms infinite alternate both paused;
}
.DynamicBackgrounds-fxTile[data-kind="ambient"] .DynamicBackgrounds-pv.over {
  animation: var(--pvo, none) 1700ms linear -300ms infinite both paused;
}
.DynamicBackgrounds-fxTile:is(:hover, :focus-visible, .is-fresh) .DynamicBackgrounds-pv {
  animation-play-state: running !important;
}
.DynamicBackgrounds-fxTile[data-fx="grain"] .DynamicBackgrounds-pv.over {
  background-image: radial-gradient(rgba(255, 255, 255, 0.8) 0.7px, transparent 0.8px), radial-gradient(rgba(0, 0, 0, 0.7) 0.7px, transparent 0.8px);
  background-size: 4px 4px, 5px 5px;
  opacity: 0.55;
  animation-timing-function: steps(5);
}
.DynamicBackgrounds-fxTile[data-fx="scanlines"] .DynamicBackgrounds-pv.over {
  background-image: repeating-linear-gradient(to bottom, rgba(0, 0, 0, 0.5) 0 2px, transparent 2px 6px);
}
.DynamicBackgrounds-fxTile[data-fx="none"] .DynamicBackgrounds-pv.a { background: linear-gradient(135deg, #2a2d4a, #12123a 72%); }

@keyframes DynamicBackgrounds-pv-fade     { 0%, 8% { opacity: 0; } 70%, 100% { opacity: 1; } }
@keyframes DynamicBackgrounds-pv-slide    { 0%, 8% { opacity: 0; transform: translateX(-100%); } 70%, 100% { opacity: 1; transform: none; } }
@keyframes DynamicBackgrounds-pv-slideup  { 0%, 8% { opacity: 0; transform: translateY(100%); } 70%, 100% { opacity: 1; transform: none; } }
@keyframes DynamicBackgrounds-pv-zoom     { 0%, 8% { opacity: 0; transform: scale(1.25); } 70%, 100% { opacity: 1; transform: none; } }
@keyframes DynamicBackgrounds-pv-zoomout  { 0%, 8% { opacity: 0; transform: scale(0.75); } 70%, 100% { opacity: 1; transform: none; } }
@keyframes DynamicBackgrounds-pv-blur     { 0%, 8% { opacity: 0; filter: blur(8px); } 70%, 100% { opacity: 1; filter: blur(0); } }
@keyframes DynamicBackgrounds-pv-spin     { 0%, 8% { opacity: 0; transform: rotate(-14deg) scale(1.4); } 70%, 100% { opacity: 1; transform: none; } }
@keyframes DynamicBackgrounds-pv-curtain  { 0%, 8% { opacity: 0; clip-path: inset(0 50% 0 50%); } 70%, 100% { opacity: 1; clip-path: inset(0 0 0 0); } }
@keyframes DynamicBackgrounds-pv-wipe     { 0%, 8% { opacity: 0; clip-path: inset(0 100% 0 0); } 70%, 100% { opacity: 1; clip-path: inset(0 0 0 0); } }
@keyframes DynamicBackgrounds-pv-iris     { 0%, 8% { opacity: 0; clip-path: circle(0% at 50% 50%); } 70%, 100% { opacity: 1; clip-path: circle(80% at 50% 50%); } }
@keyframes DynamicBackgrounds-pv-heart    { 0%, 8% { opacity: 1; clip-path: ${herz.zu}; } 70%, 100% { opacity: 1; clip-path: ${herz.voll}; } }
@keyframes DynamicBackgrounds-pv-smoke    { 0%, 8% { mask-position: 0 0; } 70%, 100% { mask-position: 0 100%; } }
.DynamicBackgrounds-fxTile[data-kind="transition"][data-fx="heart"] .DynamicBackgrounds-fxStage { --bm-herz-r: ${herzVorschau}px; }
.DynamicBackgrounds-fxTile[data-kind="transition"][data-fx="heart"] .DynamicBackgrounds-pv.b { animation-delay: -320ms; }
.DynamicBackgrounds-fxTile[data-kind="transition"][data-fx="smoke"] .DynamicBackgrounds-pv.b { opacity: 1; animation: none; }
.DynamicBackgrounds-fxTile[data-kind="transition"][data-fx="smoke"] .DynamicBackgrounds-pv.a {
  z-index: 1;
  mask-image: var(--bm-tex-rauchMaske);
  mask-size: 100% 400%;
  mask-repeat: no-repeat;
  animation: DynamicBackgrounds-pv-smoke 1400ms ease-in-out -560ms infinite alternate both paused;
}
.DynamicBackgrounds-fxTile[data-kind="transition"][data-fx="pixel"] .DynamicBackgrounds-pv.b { opacity: 1; animation: none; }
.DynamicBackgrounds-fxTile[data-kind="transition"][data-fx="pixel"] .DynamicBackgrounds-pv.a {
  z-index: 1;
  image-rendering: pixelated;
  mask-image: var(--bm-tex-pixelMaske);
  mask-size: ${PIXEL_B * 2}px ${PIXEL_H * PIXEL_BILDER * 2}px;
  mask-repeat: no-repeat;
  animation: DynamicBackgrounds-pv-pixel 1400ms steps(${PIXEL_BILDER - 1}, end) -560ms infinite alternate both paused;
}
@keyframes DynamicBackgrounds-pv-pixel { 0%, 8% { mask-position: 50% 0; } 70%, 100% { mask-position: 50% -${PIXEL_H * (PIXEL_BILDER - 1) * 2}px; } }
.DynamicBackgrounds-fxTile[data-kind="transition"][data-fx="ink"] .DynamicBackgrounds-pv.b {
  opacity: 1;
  z-index: 1;
  --bm-ink1: 0px; --bm-ink2: 0px; --bm-ink3: 0px;
  mask-image: var(--bm-tex-tinteA), var(--bm-tex-tinteB), var(--bm-tex-tinteC);
  mask-repeat: no-repeat;
  mask-size: var(--bm-ink1) var(--bm-ink1), var(--bm-ink2) var(--bm-ink2), var(--bm-ink3) var(--bm-ink3);
  mask-position: calc(26px - var(--bm-ink1) / 2) calc(20px - var(--bm-ink1) / 2), calc(78px - var(--bm-ink2) / 2) calc(54px - var(--bm-ink2) / 2), calc(52px - var(--bm-ink3) / 2) calc(40px - var(--bm-ink3) / 2);
}
@keyframes DynamicBackgrounds-pv-ink { 0%, 8% { --bm-ink1: 0px; --bm-ink2: 0px; --bm-ink3: 0px; } 70%, 100% { --bm-ink1: 440px; --bm-ink2: 440px; --bm-ink3: 440px; } }
.DynamicBackgrounds-fxTile[data-kind="transition"][data-fx="shatter"] .DynamicBackgrounds-pv.b { opacity: 1; animation: none; }
.DynamicBackgrounds-fxTile[data-kind="transition"][data-fx="shatter"] .DynamicBackgrounds-pv.a {
  z-index: 1;
  animation: DynamicBackgrounds-pv-shatter 1400ms ease-in -560ms infinite alternate both paused;
}
@keyframes DynamicBackgrounds-pv-shatter { 0%, 8% { opacity: 1; transform: none; } 70%, 100% { opacity: 0; transform: translate(var(--tx), var(--ty)) rotate(var(--tr)); } }

.DynamicBackgrounds-fxTile[data-kind="atmosphere"] .DynamicBackgrounds-pv.over { background-repeat: no-repeat; animation: var(--pvo, none) 2600ms ease-in-out -900ms infinite alternate both paused; }
.DynamicBackgrounds-fxTile[data-fx="smoke"][data-kind="atmosphere"] .DynamicBackgrounds-pv.over { --pvo: DynamicBackgrounds-pva-smoke; background-image: var(--bm-tex-rauchBild); background-size: 100% 100%; }
.DynamicBackgrounds-fxTile[data-fx="glitter"][data-kind="atmosphere"] .DynamicBackgrounds-pv.over { --pvo: DynamicBackgrounds-pva-glitter; background-image: var(--bm-tex-glitzerC), var(--bm-tex-glitzerB); background-size: 320% auto, 320% auto; background-position: 30% 40%, 70% 60%; animation-duration: 1500ms; }
.DynamicBackgrounds-fxTile[data-fx="snow"][data-kind="atmosphere"] .DynamicBackgrounds-pv.over { --pvo: DynamicBackgrounds-pva-snow; background-image: var(--bm-tex-schneeNah), var(--bm-tex-schneeMitte); background-size: 420px auto, 300px auto; background-repeat: repeat; animation-timing-function: linear; }
.DynamicBackgrounds-fxTile[data-fx="blossoms"][data-kind="atmosphere"] .DynamicBackgrounds-pv.over { --pvo: DynamicBackgrounds-pva-blossoms; background-image: var(--bm-tex-blatt0), var(--bm-tex-blatt1), var(--bm-tex-blatt2), var(--bm-tex-blatt0); background-size: 22px 22px, 30px 30px, 18px 18px, 26px 26px; background-position: 15% 20%, 45% 60%, 75% 30%, 88% 75%; }
.DynamicBackgrounds-fxTile[data-fx="fireflies"][data-kind="atmosphere"] .DynamicBackgrounds-pv.over { --pvo: DynamicBackgrounds-pva-glitter; background-image: var(--bm-tex-leuchtA), var(--bm-tex-leuchtB), var(--bm-tex-leuchtA), var(--bm-tex-leuchtB); background-size: 26px 26px, 40px 40px, 20px 20px, 32px 32px; background-position: 18% 28%, 52% 62%, 78% 24%, 86% 74%; animation-duration: 1800ms; }
.DynamicBackgrounds-fxTile[data-fx="hearts"][data-kind="atmosphere"] .DynamicBackgrounds-pv.over { --pvo: DynamicBackgrounds-pva-hearts; background-image: var(--bm-tex-herz0), var(--bm-tex-herz1), var(--bm-tex-herz2), var(--bm-tex-herz0); background-size: 18px 18px, 28px 28px, 16px 16px, 22px 22px; background-position: 14% 22%, 44% 58%, 72% 26%, 88% 70%; }
.DynamicBackgrounds-fxTile[data-fx="shootingstars"][data-kind="atmosphere"] .DynamicBackgrounds-pv.over { --pvo: DynamicBackgrounds-pva-stern; background-image: var(--bm-tex-sternschnuppe); background-size: 80% auto; background-position: center; }
.DynamicBackgrounds-fxTile[data-fx="rain"][data-kind="atmosphere"] .DynamicBackgrounds-pv.over { --pvo: DynamicBackgrounds-pva-regen; background-image: linear-gradient(to bottom, rgba(255,255,255,0), rgba(255,255,255,0.4)), var(--bm-tex-regenTropfen), var(--bm-tex-regenTropfen), var(--bm-tex-regenTropfen), var(--bm-tex-regenTropfen); background-size: 2px 22px, 34px 34px, 22px 22px, 26px 26px, 18px 18px; background-position: 32% 34%, 32% 66%, 70% 30%, 14% 24%, 84% 72%; animation-timing-function: ease-in-out; }
@keyframes DynamicBackgrounds-pva-hearts { from { transform: translate3d(0, 10px, 0) rotate(-6deg); } to { transform: translate3d(0, -10px, 0) rotate(6deg); } }
@keyframes DynamicBackgrounds-pva-stern { from { transform: rotate(24deg) translateX(-34%); opacity: 0.2; } 30%, 70% { opacity: 1; } to { transform: rotate(24deg) translateX(34%); opacity: 0.2; } }
@keyframes DynamicBackgrounds-pva-regen { from { transform: translate3d(0, -3px, 0); } to { transform: translate3d(0, 9px, 0); } }
@keyframes DynamicBackgrounds-pva-smoke { from { transform: translate3d(-6%, 2%, 0) scale(1.05); } to { transform: translate3d(6%, -3%, 0) scale(1.18); } }
@keyframes DynamicBackgrounds-pva-glitter { 0%, 100% { opacity: 0.35; } 50% { opacity: 1; } }
@keyframes DynamicBackgrounds-pva-snow { from { background-position: 0 0, 40px 0; } to { background-position: 0 90px, 40px 140px; } }
@keyframes DynamicBackgrounds-pva-blossoms { from { transform: translate3d(0, -9px, 0) rotate(-20deg); } to { transform: translate3d(0, 12px, 0) rotate(26deg); } }

@keyframes DynamicBackgrounds-pva-kenburns { 0% { transform: scale(1.05); } 100% { transform: scale(1.35) translate(-6%, -5%); } }
@keyframes DynamicBackgrounds-pva-drift    { 0% { transform: scale(1.16) translateX(-8%); } 100% { transform: scale(1.16) translateX(8%); } }
@keyframes DynamicBackgrounds-pva-pulse    { 0% { transform: scale(1); } 100% { transform: scale(1.14); } }
@keyframes DynamicBackgrounds-pva-sway     { 0% { transform: rotate(-6deg) scale(1.3); } 100% { transform: rotate(6deg) scale(1.3); } }
@keyframes DynamicBackgrounds-pva-dream    { 0% { filter: hue-rotate(-70deg) saturate(1.2); } 100% { filter: hue-rotate(70deg) saturate(1.2); } }
@keyframes DynamicBackgrounds-pva-glitch {
  0%, 50% { transform: translate(0, 0); }
  56% { transform: translate(-7px, 0); }
  62% { transform: translate(6px, 2px); }
  68% { transform: translate(-3px, -2px); }
  74%, 100% { transform: translate(0, 0); }
}
@keyframes DynamicBackgrounds-pva-grain    { 0% { background-position: 0 0, 1px 2px; } 100% { background-position: 9px 6px, 4px 8px; } }
@keyframes DynamicBackgrounds-pva-scanlines { 0% { background-position-y: 0; } 100% { background-position-y: 6px; } }

.DynamicBackgrounds-fxStack {
  position: absolute;
  inset: 0;
  min-height: 0;
  border-radius: 0;
  animation: none;
  cursor: inherit;
}
.DynamicBackgrounds-fxStack:hover { transform: none; }
.DynamicBackgrounds-fxStack .DynamicBackgrounds-stackFan { zoom: 0.46; margin-top: 12px; }
.DynamicBackgrounds-fxCard {
  background: #2a2c3a;
}
.DynamicBackgrounds-fxCard.c0 { background: linear-gradient(135deg, var(--dbm-accent), var(--dbm-accent-2)); }
.DynamicBackgrounds-fxCard.c1 { background: linear-gradient(135deg, #2dd4bf, #3b82f6); }
.DynamicBackgrounds-fxCard.c2 { background: linear-gradient(135deg, #f59e0b, #ef4444); }
.DynamicBackgrounds-fxDice {
  display: grid;
  place-items: center;
  height: 100%;
  color: var(--dbm-accent);
}
.DynamicBackgrounds-fxTile:is(:hover, :focus-visible, .is-fresh) .DynamicBackgrounds-fxDice svg {
  animation: DynamicBackgrounds-pvDice 700ms ease-in-out infinite;
}
@keyframes DynamicBackgrounds-pvDice {
  0%, 100% { transform: rotate(0deg); }
  25% { transform: rotate(-14deg); }
  75% { transform: rotate(14deg); }
}

@media (prefers-reduced-motion: reduce) {
  .DynamicBackgrounds-settingsView,
  .DynamicBackgrounds-fxTile .DynamicBackgrounds-pv,
  .DynamicBackgrounds-fxDice svg,
  .DynamicBackgrounds-fxStack .DynamicBackgrounds-fxCard { animation: none !important; }
  .DynamicBackgrounds-switchKnob,
  .DynamicBackgrounds-fxTile,
  input.DynamicBackgrounds-range::-webkit-slider-thumb { transition: none; }
}

/* z-index getrennt animiert, sonst ruckelt die Reise. */
@keyframes DynamicBackgrounds-cardFront {
  from, to { z-index: 400; }
}
@keyframes DynamicBackgrounds-cardBehind {
  from, to { z-index: 1; }
}
@keyframes DynamicBackgrounds-cardToBack-shuffle {
  0% {
    transform: translate3d(calc(-50% + var(--bm-x-from)), var(--bm-y-from), 0) rotate(0deg) scale(1);
    opacity: 1;
    animation-timing-function: cubic-bezier(0.16, 0.9, 0.3, 1);
  }
  34% {
    transform: translate3d(calc(-50% + var(--bm-x-from) + 16px), calc(var(--bm-y-from) - 74px), 0) rotate(6deg) scale(1.07);
    opacity: 1;
    animation-timing-function: cubic-bezier(0.55, 0, 0.35, 1);
  }
  66% {
    transform: translate3d(calc(-50% + var(--bm-x-to)), calc(var(--bm-y-to) + 9px), 0) rotate(calc(var(--bm-rot-to, 0deg) - 1.5deg)) scale(0.96);
    opacity: 1;
    animation-timing-function: ease-out;
  }
  82% {
    transform: translate3d(calc(-50% + var(--bm-x-to)), calc(var(--bm-y-to) - 4px), 0) rotate(calc(var(--bm-rot-to, 0deg) + 0.6deg)) scale(1.01);
    opacity: 1;
    animation-timing-function: ease-in-out;
  }
  100% {
    transform: translate3d(calc(-50% + var(--bm-x-to)), var(--bm-y-to), 0) rotate(var(--bm-rot-to, 0deg)) scale(1);
    opacity: var(--bm-op-end, 0);
  }
}

@keyframes DynamicBackgrounds-cardToBack-fan {
  0% {
    transform: translate3d(calc(-50% + var(--bm-x-from)), calc(var(--bm-y-from)), 0) rotate(0deg) scale(1);
    opacity: 1;
    animation-timing-function: cubic-bezier(0.2, 0.8, 0.3, 1);
  }
  30% {
    transform: translate3d(calc(-50% + var(--bm-x-from) + 84px), calc(var(--bm-y-from) + -14px), 0) rotate(24deg) scale(1.03);
    opacity: 1;
    animation-timing-function: ease-in-out;
  }
  70% {
    transform: translate3d(calc(-50% + var(--bm-x-to) + 34px), calc(var(--bm-y-to) + 6px), 0) rotate(calc(var(--bm-rot-to, 0deg) + 12deg)) scale(0.97);
    opacity: 1;
    animation-timing-function: ease-out;
  }
  84% {
    transform: translate3d(calc(-50% + var(--bm-x-to)), calc(var(--bm-y-to)), 0) rotate(calc(var(--bm-rot-to, 0deg))) scale(1);
    opacity: 1;
  }
  100% {
    transform: translate3d(calc(-50% + var(--bm-x-to)), calc(var(--bm-y-to)), 0) rotate(calc(var(--bm-rot-to, 0deg))) scale(1);
    opacity: var(--bm-op-end, 0);
  }
}

@keyframes DynamicBackgrounds-cardToBack-peek {
  0% {
    transform: translate3d(calc(-50% + var(--bm-x-from)), calc(var(--bm-y-from)), 0) rotate(0deg) scale(1);
    opacity: 1;
    animation-timing-function: cubic-bezier(0.3, 0, 0.3, 1);
  }
  40% {
    transform: translate3d(calc(-50% + var(--bm-x-from) + 66px), calc(var(--bm-y-from) + 44px), 0) rotate(3deg) scale(1);
    opacity: 1;
    animation-timing-function: ease-in-out;
  }
  75% {
    transform: translate3d(calc(-50% + var(--bm-x-to) + -6px), calc(var(--bm-y-to)), 0) rotate(calc(var(--bm-rot-to, 0deg))) scale(0.98);
    opacity: 1;
    animation-timing-function: ease-out;
  }
  88% {
    transform: translate3d(calc(-50% + var(--bm-x-to)), calc(var(--bm-y-to)), 0) rotate(calc(var(--bm-rot-to, 0deg))) scale(1);
    opacity: 1;
  }
  100% {
    transform: translate3d(calc(-50% + var(--bm-x-to)), calc(var(--bm-y-to)), 0) rotate(calc(var(--bm-rot-to, 0deg))) scale(1);
    opacity: var(--bm-op-end, 0);
  }
}

@keyframes DynamicBackgrounds-cardToBack-spotlight {
  0% {
    transform: translate3d(calc(-50% + var(--bm-x-from)), calc(var(--bm-y-from)), 0) rotate(0deg) scale(1);
    opacity: 1;
    animation-timing-function: cubic-bezier(0.22, 1, 0.36, 1);
  }
  30% {
    transform: translate3d(calc(-50% + var(--bm-x-from)), calc(var(--bm-y-from) + -84px), 0) rotate(0deg) scale(1.18);
    opacity: 1;
    animation-timing-function: linear;
  }
  36% {
    transform: translate3d(calc(-50% + var(--bm-x-from)), calc(var(--bm-y-from) + -84px), 0) rotate(0deg) scale(1.18);
    opacity: 1;
    animation-timing-function: cubic-bezier(0.55, 0, 0.35, 1);
  }
  70% {
    transform: translate3d(calc(-50% + var(--bm-x-to)), calc(var(--bm-y-to) + 6px), 0) rotate(calc(var(--bm-rot-to, 0deg))) scale(0.92);
    opacity: 1;
    animation-timing-function: ease-out;
  }
  86% {
    transform: translate3d(calc(-50% + var(--bm-x-to)), calc(var(--bm-y-to)), 0) rotate(calc(var(--bm-rot-to, 0deg))) scale(1);
    opacity: 1;
  }
  100% {
    transform: translate3d(calc(-50% + var(--bm-x-to)), calc(var(--bm-y-to)), 0) rotate(calc(var(--bm-rot-to, 0deg))) scale(1);
    opacity: var(--bm-op-end, 0);
  }
}

@keyframes DynamicBackgrounds-cardToBack-hop {
  0% {
    transform: translate3d(calc(-50% + var(--bm-x-from)), calc(var(--bm-y-from)), 0) rotate(0deg) scale(1);
    opacity: 1;
    animation-timing-function: cubic-bezier(0.2, 0.8, 0.4, 1);
  }
  22% {
    transform: translate3d(calc(-50% + var(--bm-x-from)), calc(var(--bm-y-from) + -72px), 0) rotate(-4deg) scale(1.02);
    opacity: 1;
    animation-timing-function: cubic-bezier(0.6, 0, 0.9, 0.5);
  }
  58% {
    transform: translate3d(calc(-50% + var(--bm-x-to)), calc(var(--bm-y-to) + 8px), 0) rotate(calc(var(--bm-rot-to, 0deg))) scale(1.06, 0.9);
    opacity: 1;
    animation-timing-function: ease-out;
  }
  72% {
    transform: translate3d(calc(-50% + var(--bm-x-to)), calc(var(--bm-y-to) + -14px), 0) rotate(calc(var(--bm-rot-to, 0deg))) scale(0.97, 1.05);
    opacity: 1;
    animation-timing-function: ease-in;
  }
  86% {
    transform: translate3d(calc(-50% + var(--bm-x-to)), calc(var(--bm-y-to) + 2px), 0) rotate(calc(var(--bm-rot-to, 0deg))) scale(1.02, 0.98);
    opacity: 1;
    animation-timing-function: ease-out;
  }
  100% {
    transform: translate3d(calc(-50% + var(--bm-x-to)), calc(var(--bm-y-to)), 0) rotate(calc(var(--bm-rot-to, 0deg))) scale(1);
    opacity: var(--bm-op-end, 0);
  }
}

@keyframes DynamicBackgrounds-cardToBack-jelly {
  0% {
    transform: translate3d(calc(-50% + var(--bm-x-from)), calc(var(--bm-y-from)), 0) rotate(0deg) scale(1);
    opacity: 1;
    animation-timing-function: ease-out;
  }
  10% {
    transform: translate3d(calc(-50% + var(--bm-x-from)), calc(var(--bm-y-from) + 8px), 0) rotate(0deg) scale(1.14, 0.86);
    opacity: 1;
    animation-timing-function: cubic-bezier(0.2, 0.8, 0.3, 1);
  }
  28% {
    transform: translate3d(calc(-50% + var(--bm-x-from) + -10px), calc(var(--bm-y-from) + -96px), 0) rotate(-8deg) scale(0.86, 1.2);
    opacity: 1;
    animation-timing-function: ease-in-out;
  }
  56% {
    transform: translate3d(calc(-50% + var(--bm-x-to)), calc(var(--bm-y-to) + 14px), 0) rotate(calc(var(--bm-rot-to, 0deg) + 4deg)) scale(1.14, 0.84);
    opacity: 1;
    animation-timing-function: ease-out;
  }
  72% {
    transform: translate3d(calc(-50% + var(--bm-x-to)), calc(var(--bm-y-to) + -6px), 0) rotate(calc(var(--bm-rot-to, 0deg) + -2deg)) scale(0.94, 1.08);
    opacity: 1;
    animation-timing-function: ease-in-out;
  }
  88% {
    transform: translate3d(calc(-50% + var(--bm-x-to)), calc(var(--bm-y-to)), 0) rotate(calc(var(--bm-rot-to, 0deg))) scale(1.02, 0.99);
    opacity: 1;
    animation-timing-function: ease-out;
  }
  100% {
    transform: translate3d(calc(-50% + var(--bm-x-to)), calc(var(--bm-y-to)), 0) rotate(calc(var(--bm-rot-to, 0deg))) scale(1);
    opacity: var(--bm-op-end, 0);
  }
}

#app-mount .${runtime.baseLayer.bg} {
  display: block;
  isolation: isolate;
  overflow: hidden;
}
[data-db-photo="kette"] > :not([data-db-photo]) {
  opacity: 0 !important;
  pointer-events: none !important;
  transition: none !important;
}
[data-db-photo="bild"] > .DynamicBackgrounds-bgContainer { --dynbg-dimming: 0 !important; --dynbg-photo-dimming: 0; }
[data-db-photo="bild"] > .DynamicBackgrounds-bgContainer::after { backdrop-filter: none !important; }
.DynamicBackgrounds-bgContainer {
  --dynbg-filter: grayscale(var(--dynbg-grayscale, 0%)) contrast(var(--dynbg-contrast, 100%)) saturate(var(--dynbg-saturation, 100%));
  position: absolute;
  inset: 0;
  z-index: -1;
  isolation: isolate;
}

.DynamicBackgrounds-bgContainer::after {
  content: "";
  position: absolute;
  inset: 0;
}

.DynamicBackgrounds-bgContainer[data-blur]::after {
  backdrop-filter: blur(var(--dynbg-blur, 0px));
}

.DynamicBackgrounds-bg {
  position: absolute;
  inset: 0;
  opacity: 0;
  transform: translate(0, 0) scale(1);
  background-size: cover;
  background-repeat: no-repeat;
  background-position: var(--dynbg-layer-x, calc(50% - var(--dynbg-position-x, 0%))) var(--dynbg-layer-y, calc(50% - var(--dynbg-position-y, 0%)));
  transition:
    opacity var(--dynbg-transition-duration, 0ms) ease-out,
    transform var(--dynbg-transition-duration, 0ms) ease-out,
    filter 0s;
}

.DynamicBackgrounds-bg.active {
  opacity: 1;
}

.DynamicBackgrounds-bgContainer[data-adjusting] > .DynamicBackgrounds-bg {
  transition-duration: 0s;
}

.DynamicBackgrounds-bgContainer[data-fx] > .DynamicBackgrounds-bg {
  filter: var(--dynbg-filter);
}

.DynamicBackgrounds-bgContainer[data-fading] > .DynamicBackgrounds-bg {
  mix-blend-mode: plus-lighter;
}

.DynamicBackgrounds-bgContainer:not([data-fading]) > .DynamicBackgrounds-bg:not(.active) {
  display: none;
}

.DynamicBackgrounds-bgContainer[data-transition="fade"] .DynamicBackgrounds-bg {
  transition-property: opacity;
}

.DynamicBackgrounds-bgContainer[data-transition="slide"] .DynamicBackgrounds-bg {
  transform: translateX(-100%);
  transition-property: transform;
}
.DynamicBackgrounds-bgContainer[data-transition="slide"] .DynamicBackgrounds-bg.active {
  transform: translateX(0);
}
.DynamicBackgrounds-bgContainer[data-transition="slide"][data-fading] .DynamicBackgrounds-bg[data-raus] {
  inset: 0 -1px;
  transform: translateX(calc(100% - 2px));
}

.DynamicBackgrounds-bgContainer[data-transition="slideup"] .DynamicBackgrounds-bg {
  transform: translateY(100%);
  transition-property: transform;
}
.DynamicBackgrounds-bgContainer[data-transition="slideup"] .DynamicBackgrounds-bg.active {
  transform: translateY(0);
}
.DynamicBackgrounds-bgContainer[data-transition="slideup"][data-fading] .DynamicBackgrounds-bg[data-raus] {
  inset: -1px 0;
  transform: translateY(calc(-100% + 2px));
}
/* Deckend und 1px überlappend: Die Ebenen grenzen aneinander, sonst schiene der Grund durch. */
.DynamicBackgrounds-bgContainer[data-transition="slide"][data-fading] .DynamicBackgrounds-bg,
.DynamicBackgrounds-bgContainer[data-transition="slideup"][data-fading] .DynamicBackgrounds-bg {
  opacity: 1;
  mix-blend-mode: normal;
}

.DynamicBackgrounds-bgContainer[data-transition="zoom"] .DynamicBackgrounds-bg {
  transform: scale(1.25);
}
.DynamicBackgrounds-bgContainer[data-transition="zoom"] .DynamicBackgrounds-bg.active {
  transform: scale(1);
}

.DynamicBackgrounds-bgContainer[data-transition="zoomout"] .DynamicBackgrounds-bg {
  transform: scale(0.75);
}
.DynamicBackgrounds-bgContainer[data-transition="zoomout"] .DynamicBackgrounds-bg.active {
  transform: scale(1);
}

/* filter lässt sich nicht teilweise überschreiben, deshalb müssen die Regler-Variablen mit. */
.DynamicBackgrounds-bgContainer[data-transition="blur"] .DynamicBackgrounds-bg {
  filter: var(--dynbg-filter) blur(24px);
  transition-property: opacity, filter;
}
.DynamicBackgrounds-bgContainer[data-transition="blur"] .DynamicBackgrounds-bg.active {
  filter: var(--dynbg-filter) blur(0px);
}

.DynamicBackgrounds-bgContainer[data-transition="spin"] .DynamicBackgrounds-bg {
  transform: rotate(-14deg) scale(1.4);
}
.DynamicBackgrounds-bgContainer[data-transition="spin"] .DynamicBackgrounds-bg.active {
  transform: rotate(0deg) scale(1);
}

/* transition-property muss opacity mitführen, sonst verschwindet das alte Bild schlagartig. */
.DynamicBackgrounds-bgContainer[data-transition="curtain"] .DynamicBackgrounds-bg {
  clip-path: inset(0 50% 0 50%);
  transition-property: opacity, clip-path;
}
.DynamicBackgrounds-bgContainer[data-transition="curtain"] .DynamicBackgrounds-bg.active {
  clip-path: inset(0 0 0 0);
}

.DynamicBackgrounds-bgContainer[data-transition="wipe"] .DynamicBackgrounds-bg {
  clip-path: inset(0 100% 0 0);
  transition-property: opacity, clip-path;
}
.DynamicBackgrounds-bgContainer[data-transition="wipe"] .DynamicBackgrounds-bg.active {
  clip-path: inset(0 0 0 0);
}

.DynamicBackgrounds-bgContainer[data-transition="iris"] .DynamicBackgrounds-bg {
  clip-path: circle(0% at 50% 50%);
  transition-property: opacity, clip-path;
}
.DynamicBackgrounds-bgContainer[data-transition="iris"] .DynamicBackgrounds-bg.active {
  clip-path: circle(80% at 50% 50%);
}

/* Transitions behalten ihre Dauer, wenn die Variable auf 0 springt. */

.DynamicBackgrounds-bgContainer[data-transition="heart"] .DynamicBackgrounds-bg {
  z-index: -1;
  transition: none;
}
.DynamicBackgrounds-bgContainer[data-transition="heart"] .DynamicBackgrounds-bg.active {
  z-index: 0;
}
.DynamicBackgrounds-bgContainer[data-transition="heart"][data-fading] .DynamicBackgrounds-bg {
  mix-blend-mode: normal;
}
.DynamicBackgrounds-bgContainer[data-transition="heart"][data-fading] .DynamicBackgrounds-bg.active {
  clip-path: ${herz.voll};
  transition: clip-path var(--dynbg-transition-duration, 0ms) cubic-bezier(0.35, 0.05, 0.65, 0.95);
}
/* Größeres Ziel als bei der aktiven Ebene, sonst läuft die alte lange Transition weiter. */
.DynamicBackgrounds-bgContainer[data-transition="heart"][data-fading] .DynamicBackgrounds-bg:not(.active) {
  clip-path: ${herz.voll.split('var(--bm-herz-r, 100vmax)').join('calc(var(--bm-herz-r, 100vmax) * 1.5)')};
  transition: clip-path min(280ms, var(--dynbg-transition-duration, 0ms)) ease-out, opacity 0s linear var(--dynbg-transition-duration, 0ms);
}

.DynamicBackgrounds-bgContainer[data-transition="smoke"] .DynamicBackgrounds-bg {
  z-index: -1;
  transform: none;
  transition: none;
  mask-repeat: no-repeat;
  mask-size: max(100%, 130vh) 370%;
  mask-position: 50% 0;
}
.DynamicBackgrounds-bgContainer[data-transition="smoke"] .DynamicBackgrounds-bg:not(.active) {
  z-index: 0;
}
.DynamicBackgrounds-bgContainer[data-transition="smoke"][data-fading] .DynamicBackgrounds-bg {
  mix-blend-mode: normal;
}
.DynamicBackgrounds-bgContainer[data-transition="smoke"][data-fading] .DynamicBackgrounds-bg:not(.active) {
  mask-image: var(--bm-tex-rauchMaske);
  mask-position: 50% 100%;
  transform: translate3d(0, -3%, 0) scale(1.05);
  transition: mask-position var(--dynbg-transition-duration, 0ms) linear, transform var(--dynbg-transition-duration, 0ms) ease-in, opacity 0s linear var(--dynbg-transition-duration, 0ms);
}

.DynamicBackgrounds-bgContainer[data-transition="pixel"] .DynamicBackgrounds-bg {
  z-index: -1;
  transform: none;
  transition: none;
  image-rendering: pixelated;
  mask-repeat: no-repeat;
  mask-size: calc(var(--bm-px-t, 12px) * ${PIXEL_B}) calc(var(--bm-px-t, 12px) * ${PIXEL_H * PIXEL_BILDER});
  mask-position: 50% 0;
}
.DynamicBackgrounds-bgContainer[data-transition="pixel"] .DynamicBackgrounds-bg:not(.active) {
  z-index: 0;
}
.DynamicBackgrounds-bgContainer[data-transition="pixel"][data-fading] .DynamicBackgrounds-bg {
  mix-blend-mode: normal;
}
.DynamicBackgrounds-bgContainer[data-transition="pixel"][data-fading] .DynamicBackgrounds-bg:not(.active) {
  mask-image: var(--bm-tex-pixelMaske);
  mask-position: 50% calc(var(--bm-px-t, 12px) * -${PIXEL_H * (PIXEL_BILDER - 1)});
  transition: mask-position ${tinteDauer} steps(${PIXEL_BILDER - 1}, end), opacity 0s linear ${tinteDauer};
}

@property --bm-ink1 { syntax: '<length>'; inherits: false; initial-value: 0px; }
@property --bm-ink2 { syntax: '<length>'; inherits: false; initial-value: 0px; }
@property --bm-ink3 { syntax: '<length>'; inherits: false; initial-value: 0px; }
@property --bm-ink4 { syntax: '<length>'; inherits: false; initial-value: 0px; }
@property --bm-ink5 { syntax: '<length>'; inherits: false; initial-value: 0px; }
@property --bm-ink6 { syntax: '<length>'; inherits: false; initial-value: 0px; }
.DynamicBackgrounds-bgContainer[data-transition="ink"] {
  --bm-ink-end: calc(max(100vw, 100vh) * 4);
}
.DynamicBackgrounds-bgContainer[data-transition="ink"] .DynamicBackgrounds-bg {
  z-index: -1;
  transform: none;
  transition: none;
  ${tinteReihe(i => `--bm-ink${i}: var(--bm-ink-end);`, '\n  ')}
}
.DynamicBackgrounds-bgContainer[data-transition="ink"] .DynamicBackgrounds-bg.active {
  z-index: 0;
}
.DynamicBackgrounds-bgContainer[data-transition="ink"][data-fading] .DynamicBackgrounds-bg {
  mix-blend-mode: normal;
  ${tinteMaske}
}
.DynamicBackgrounds-bgContainer[data-transition="ink"][data-fading] .DynamicBackgrounds-bg.active {
  transition: ${tinteReihe(i => `--bm-ink${i} calc(${tinteDauer} * ${1 - TINTE_VERZUG[i - 1]}) ${tinteZeit} calc(${tinteDauer} * ${TINTE_VERZUG[i - 1]})`)};
}
.DynamicBackgrounds-bgContainer[data-transition="ink"][data-fading] .DynamicBackgrounds-bg:not(.active) {
  transition: ${tinteReihe(i => `--bm-ink${i} min(280ms, ${tinteDauer}) ease-out`)}, opacity 0s linear ${tinteDauer};
}

.DynamicBackgrounds-bgContainer[data-transition="shatter"][data-scherben] .DynamicBackgrounds-bg {
  transition: none;
  mix-blend-mode: normal;
}
.DynamicBackgrounds-scherben {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
}
.DynamicBackgrounds-bgContainer[data-fx] .DynamicBackgrounds-scherben {
  filter: var(--dynbg-filter);
}
.DynamicBackgrounds-scherbe {
  position: absolute;
  overflow: hidden;
  will-change: transform, opacity;
  animation: DynamicBackgrounds-scherbe-fall var(--dt) cubic-bezier(0.45, 0, 0.9, 0.55) var(--dl) both,
             DynamicBackgrounds-scherbe-weg var(--dt) linear var(--dl) both;
}
.DynamicBackgrounds-scherbe > i {
  position: absolute;
  display: block;
  background-image: var(--bm-sch-bild);
  background-position: var(--dynbg-layer-x, calc(50% - var(--dynbg-position-x, 0%))) var(--dynbg-layer-y, calc(50% - var(--dynbg-position-y, 0%)));
  background-size: cover;
  background-repeat: no-repeat;
}
@keyframes DynamicBackgrounds-scherbe-fall { from { transform: translate3d(0, 0, 0) rotate(0deg); } to { transform: translate3d(var(--dx), var(--dy), 0) rotate(var(--dr)); } }
@keyframes DynamicBackgrounds-scherbe-weg { 0%, 40% { opacity: 1; } 100% { opacity: 0; } }


.DynamicBackgrounds-trophyToasts {
  position: fixed;
  top: 44px;
  right: 16px;
  z-index: 10001;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  pointer-events: none;
}
.DynamicBackgrounds-trophyToast {
  --tc: #ffd166;
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  box-sizing: border-box;
  min-width: 230px;
  max-width: 320px;
  padding: 10px 18px 10px 12px;
  overflow: hidden;
  border: 2px solid var(--tc);
  border-radius: 12px;
  background: #232428;
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.5), 0 0 14px color-mix(in srgb, var(--tc) 35%, transparent);
  color: #f4f5fa;
  cursor: pointer;
  pointer-events: auto;
}
.DynamicBackgrounds-trophyToast[data-tier="bronze"] { --tc: #cd7f32; }
.DynamicBackgrounds-trophyToast[data-tier="silver"] { --tc: #c9d1d9; }
.DynamicBackgrounds-trophyToast[data-tier="rainbow"] {
  border-color: transparent;
  background:
    linear-gradient(#232428, #232428) padding-box,
    linear-gradient(90deg, #ff5e7e, #ffd166, #5eead4, #7c8cff, #ff5e7e) border-box;
  background-size: 100% 100%, 200% 100%;
  background-repeat: no-repeat, repeat-x;
  background-origin: padding-box, border-box;
}
.DynamicBackgrounds-trophyToast[data-motion] { animation: DynamicBackgrounds-toastIn 320ms ease-out backwards; }
.DynamicBackgrounds-trophyToast[data-tier="rainbow"][data-motion] {
  animation: DynamicBackgrounds-toastIn 320ms ease-out backwards, DynamicBackgrounds-toastFlow 4s linear infinite;
}
.DynamicBackgrounds-trophyToast[data-leaving] {
  opacity: 0;
  transform: translateX(14px);
  transition: opacity 220ms ease, transform 220ms ease;
}
.DynamicBackgrounds-trophyToastIcon {
  flex: none;
  display: inline-flex;
  color: var(--tc);
}
.DynamicBackgrounds-trophyToast[data-tier="rainbow"] .DynamicBackgrounds-trophyToastIcon { color: #ffd166; }
.DynamicBackgrounds-trophyToastText {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.DynamicBackgrounds-trophyToastName {
  font-size: 14px;
  font-weight: 800;
  overflow-wrap: anywhere;
}
.DynamicBackgrounds-trophyToastTier {
  color: var(--tc);
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
.DynamicBackgrounds-trophyToast[data-tier="rainbow"] .DynamicBackgrounds-trophyToastTier { color: #c9d1d9; }
.DynamicBackgrounds-trophyToastReward {
  margin-top: 2px;
  color: #dbdee1;
  font-size: 12px;
  font-weight: 600;
  overflow-wrap: anywhere;
}
.DynamicBackgrounds-trophyToastShine {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: linear-gradient(105deg, rgba(255, 255, 255, 0) 35%, rgba(255, 255, 255, 0.32) 50%, rgba(255, 255, 255, 0) 65%);
  transform: translateX(-120%);
  animation: DynamicBackgrounds-toastShine 900ms ease-out 350ms 1 forwards;
}
@keyframes DynamicBackgrounds-toastIn {
  from { opacity: 0; transform: translateX(24px); }
  to { opacity: 1; transform: translateX(0); }
}
@keyframes DynamicBackgrounds-toastShine {
  from { transform: translateX(-120%); }
  to { transform: translateX(120%); }
}
@keyframes DynamicBackgrounds-toastFlow {
  from { background-position: 0 0, 0 0; }
  to { background-position: 0 0, 200% 0; }
}

.DynamicBackgrounds-trophyToast[data-style="holo"]::after {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: linear-gradient(115deg, rgba(255, 255, 255, 0) 15%, rgba(255, 90, 170, 0.22) 34%, rgba(255, 226, 90, 0.2) 44%, rgba(90, 235, 200, 0.22) 54%, rgba(120, 140, 255, 0.22) 64%, rgba(255, 255, 255, 0) 84%);
  background-size: 260% 100%;
  background-position: 20% 0;
}
.DynamicBackgrounds-trophyToast[data-style="holo"][data-motion]::after { animation: DynamicBackgrounds-toastHolo 3.2s ease-in-out infinite alternate; }
@keyframes DynamicBackgrounds-toastHolo {
  from { background-position: 0% 0; }
  to { background-position: 100% 0; }
}
.DynamicBackgrounds-trophyToast[data-style="neon"][data-tier] {
  border-color: #5ff3ff;
  background: #080a12;
  box-shadow: 0 0 0 1px rgba(95, 243, 255, 0.35), 0 0 16px rgba(95, 243, 255, 0.65), 0 0 34px rgba(255, 64, 216, 0.35), inset 0 0 14px rgba(95, 243, 255, 0.22);
}
.DynamicBackgrounds-trophyToast[data-style="neon"][data-tier][data-motion] { animation: DynamicBackgrounds-toastIn 320ms ease-out backwards; }
.DynamicBackgrounds-trophyToast[data-style="neon"] .DynamicBackgrounds-trophyToastName { text-shadow: 0 0 8px rgba(95, 243, 255, 0.6); }
.DynamicBackgrounds-trophyToast[data-style="retro"][data-tier] {
  border: 4px solid var(--tc);
  border-radius: 0;
  background: #1b1f33;
  box-shadow: none;
  clip-path: polygon(0 4px, 4px 4px, 4px 0, calc(100% - 4px) 0, calc(100% - 4px) 4px, 100% 4px, 100% calc(100% - 4px), calc(100% - 4px) calc(100% - 4px), calc(100% - 4px) 100%, 4px 100%, 4px calc(100% - 4px), 0 calc(100% - 4px));
  font-family: "Lucida Console", "Courier New", monospace;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}
.DynamicBackgrounds-trophyToast[data-style="retro"][data-tier][data-motion] { animation: DynamicBackgrounds-toastIn 400ms steps(5) backwards; }
.DynamicBackgrounds-trophyToast[data-style="minimal"][data-tier] {
  border: 1px solid color-mix(in srgb, var(--tc) 60%, transparent);
  border-radius: 8px;
  background: #232428;
  box-shadow: none;
}

.DynamicBackgrounds-emberCanvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  z-index: 0;
  pointer-events: none;
}
.DynamicBackgrounds-emberEditor {
  position: fixed;
  inset: 0;
  z-index: 10000;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
  padding-top: 2.5vh;
  gap: 12px;
  background: rgba(6, 7, 14, 0.94);
  color: #f4f5fa;
  font-size: 14px;
}
.DynamicBackgrounds-emberStage {
  position: relative;
  overflow: hidden;
  border-radius: 3px 32px;
  box-shadow: 0 18px 60px rgba(0, 0, 0, 0.6), 0 0 0 1px rgba(244, 245, 250, 0.12);
}
.DynamicBackgrounds-emberStage.waiting { cursor: crosshair; }
.DynamicBackgrounds-emberZoom {
  position: absolute;
  inset: 0;
  transform-origin: 0 0;
}
.DynamicBackgrounds-emberZoomInfo {
  position: absolute;
  left: 10px;
  bottom: 8px;
  padding: 2px 8px;
  border-radius: 1px 9px;
  background: rgba(6, 7, 14, 0.7);
  color: #f4f5fa;
  font-size: 12px;
  pointer-events: none;
}
.DynamicBackgrounds-emberStage.panning { cursor: grabbing; }
.DynamicBackgrounds-emberImage {
  display: block;
  width: 100%;
  height: 100%;
  user-select: none;
}
.DynamicBackgrounds-emberMarks {
  position: absolute;
  inset: 0;
  pointer-events: none;
}
.DynamicBackgrounds-emberMark {
  position: absolute;
  width: 16px;
  height: 16px;
  margin: -8px 0 0 -8px;
  box-sizing: border-box;
  border: 2px solid #fff;
  border-radius: 50%;
  box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.55);
  font: 700 9px/12px sans-serif;
  text-align: center;
  color: #fff;
  transform: scale(var(--ember-unzoom, 1));
}
.DynamicBackgrounds-emberMark::after { content: ""; position: absolute; inset: -8px; border-radius: 50%; }
.DynamicBackgrounds-emberStage:not(.waiting) .DynamicBackgrounds-emberMark { pointer-events: auto; cursor: grab; touch-action: none; }
.DynamicBackgrounds-emberMark.rise { border-color: #ffd166; border-style: dashed; }
.DynamicBackgrounds-emberLines { position: absolute; inset: 0; width: 100%; height: 100%; }
.DynamicBackgrounds-emberLines line { stroke: rgba(255, 255, 255, 0.55); stroke-width: 1.5; stroke-dasharray: 4 5; vector-effect: non-scaling-stroke; }
.DynamicBackgrounds-emberStage:not(.waiting) .DynamicBackgrounds-emberLines { opacity: 0.35; }
.DynamicBackgrounds-emberStage:hover:not(.waiting) .DynamicBackgrounds-emberMark { opacity: 0.8; }
.DynamicBackgrounds-emberStage .DynamicBackgrounds-emberMark.chosen { opacity: 1 !important; box-shadow: 0 0 0 2px var(--db-accent-1, #ff4f9a); }
.DynamicBackgrounds-emberMark.ember { border-color: #ff9a4a; }
.DynamicBackgrounds-emberMark.lips { border-color: #ff6fae; }
.DynamicBackgrounds-emberMark.aim { border-style: dashed; }
.DynamicBackgrounds-emberStage:not(.waiting) .DynamicBackgrounds-emberMark { opacity: 0.35; }
.DynamicBackgrounds-emberBar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 10px 18px;
  max-width: 94vw;
  padding: 10px 18px;
  border-radius: 3px 32px;
  background: #181422;
  border: 1px solid rgba(244, 245, 250, 0.12);
}
.DynamicBackgrounds-emberText { font-weight: 700; }
.DynamicBackgrounds-emberOptions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
  max-width: min(94vw, 1500px);
  max-height: 31vh;
  overflow-y: auto;
  font-size: 13px;
}
.DynamicBackgrounds-emberChoice { flex: 1 0 100%; display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; }
.DynamicBackgrounds-emberCard {
  flex: 1 1 360px;
  max-width: 700px;
  padding: 10px 14px;
  border-radius: 2px 16px;
  background: #181422;
  border: 1px solid rgba(244, 245, 250, 0.1);
}
.DynamicBackgrounds-emberHead { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-bottom: 8px; }
.DynamicBackgrounds-emberTitle { font-size: 15px; font-weight: 800; margin-right: auto; }
.DynamicBackgrounds-emberRows { display: grid; grid-template-columns: repeat(auto-fit, minmax(290px, 1fr)); gap: 5px 18px; }
.DynamicBackgrounds-emberGroup {
  display: flex;
  align-items: center;
  gap: 7px;
}
.DynamicBackgrounds-emberGroup.wide { grid-column: 1 / -1; flex-wrap: wrap; }
.DynamicBackgrounds-emberGroup:not(.wide) .DynamicBackgrounds-emberLabel { flex: 0 0 118px; }
.DynamicBackgrounds-emberLabel { font-weight: 700; opacity: 0.8; }
.DynamicBackgrounds-emberLabel:empty { display: none; }
.DynamicBackgrounds-emberValue { min-width: 48px; font-variant-numeric: tabular-nums; }
.DynamicBackgrounds-emberRange { flex: 1; min-width: 70px; accent-color: var(--db-accent-1, #ff4f9a); cursor: pointer; }
.DynamicBackgrounds-emberOptions .DynamicBackgrounds-emberButton { padding: 5px 11px; }
.DynamicBackgrounds-emberOptions .DynamicBackgrounds-emberButton[aria-pressed="true"] {
  background: var(--db-accent-1, #ff4f9a);
  color: var(--db-accent-1-contrast, #020204);
}
.DynamicBackgrounds-emberSwatch {
  width: 22px;
  height: 22px;
  padding: 0;
  border: 2px solid transparent;
  border-radius: 50%;
  cursor: pointer;
}
.DynamicBackgrounds-emberSwatch[aria-pressed="true"] { border-color: #fff; }
.DynamicBackgrounds-emberSwatch:focus-visible, .DynamicBackgrounds-emberRange:focus-visible {
  outline: 2px solid #fff;
  outline-offset: 2px;
}
.DynamicBackgrounds-emberButtons {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.DynamicBackgrounds-emberButton {
  border: 0;
  border-radius: 2px 14px;
  padding: 7px 16px;
  background: #262033;
  color: inherit;
  font: inherit;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}
.DynamicBackgrounds-emberButton[hidden] { display: none; }
.DynamicBackgrounds-emberButton:hover { background: #342c46; box-shadow: -5px -4px 16px -5px rgba(95, 230, 242, 0.8), 5px 4px 16px -5px rgba(255, 95, 174, 0.85); }
.DynamicBackgrounds-emberButton.primary {
  background: var(--db-accent-1, #ff4f9a);
  color: var(--db-accent-1-contrast, #020204);
}
.DynamicBackgrounds-emberButton.danger:hover { background: #d6403f; }
.DynamicBackgrounds-emberButton:disabled {
  opacity: 0.45;
  cursor: default;
}
.DynamicBackgrounds-emberButton:focus-visible {
  outline: 2px solid #fff;
  outline-offset: 2px;
}
.DynamicBackgrounds-emberButton.locked svg { width: 11px; height: 11px; margin-right: 5px; vertical-align: -1px; }
.DynamicBackgrounds-colorField {
  width: 38px;
  height: 30px;
  padding: 2px;
  border: 1px solid rgba(244, 245, 250, 0.2);
  border-radius: 2px 14px;
  background: transparent;
  cursor: pointer;
}

.DynamicBackgrounds-smokeCanvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  z-index: 0;
  pointer-events: none;
}
.DynamicBackgrounds-bgContainer[data-rauch="laeuft"] > .DynamicBackgrounds-smokeCanvas {
  filter: var(--dynbg-filter);
}
.DynamicBackgrounds-bgContainer:not([data-rauch="laeuft"]) > .DynamicBackgrounds-smokeCanvas {
  visibility: hidden;
}
.DynamicBackgrounds-bgContainer[data-transition="smoke"][data-rauch][data-fading] .DynamicBackgrounds-bg:not(.active) {
  mask-image: none;
  transform: none;
  transition: none;
  opacity: 1;
}
.DynamicBackgrounds-bgContainer[data-transition="smoke"][data-rauch="laeuft"][data-fading] .DynamicBackgrounds-bg:not(.active) {
  opacity: 0;
}

.DynamicBackgrounds-bgContainer[data-ambient="kenburns"] {
  animation: bm-kenburns calc(40s * var(--dynbg-ambient-factor, 1)) ease-in-out infinite;
}
@keyframes bm-kenburns {
  0%   { transform: scale(1.06) translate3d(0, 0, 0); }
  50%  { transform: scale(1.14) translate3d(-2.5%, -1.8%, 0); }
  100% { transform: scale(1.06) translate3d(0, 0, 0); }
}

.DynamicBackgrounds-bgContainer[data-ambient="drift"] {
  animation: bm-drift calc(26s * var(--dynbg-ambient-factor, 1)) ease-in-out infinite;
}
@keyframes bm-drift {
  0%   { transform: scale(1.05) translate3d(-1.2%, 0, 0); }
  50%  { transform: scale(1.05) translate3d(1.2%, -0.8%, 0); }
  100% { transform: scale(1.05) translate3d(-1.2%, 0, 0); }
}

.DynamicBackgrounds-bgContainer[data-ambient="pulse"] {
  animation: bm-pulse calc(14s * var(--dynbg-ambient-factor, 1)) ease-in-out infinite;
}
@keyframes bm-pulse {
  0%, 100% { transform: scale(1.02); filter: brightness(1); }
  50%      { transform: scale(1.05); filter: brightness(1.08); }
}

.DynamicBackgrounds-bgContainer[data-ambient="sway"] {
  animation: bm-sway calc(22s * var(--dynbg-ambient-factor, 1)) ease-in-out infinite;
}
@keyframes bm-sway {
  0%, 100% { transform: rotate(-2deg) scale(1.1); }
  50%      { transform: rotate(2deg) scale(1.1); }
}

.DynamicBackgrounds-bgContainer[data-ambient="dream"]::before {
  content: '';
  position: absolute;
  inset: -50%;
  z-index: 1;
  pointer-events: none;
  opacity: 0.26;
  background: linear-gradient(135deg, #ff7ab8, #9b7bff 28%, #5ad1ff 52%, #7dffc6 74%, #ffd37a);
  animation: bm-dream calc(70s * var(--dynbg-ambient-factor, 1)) linear infinite;
}
@keyframes bm-dream {
  to { transform: rotate(360deg); }
}

.DynamicBackgrounds-bgContainer[data-ambient="glitch"] {
  animation: bm-glitch calc(6s * var(--dynbg-ambient-factor, 1)) steps(1) infinite;
}
/* Die Keyframes für bm-glitch erzeugt updateGlitchKeyframes(). */

.DynamicBackgrounds-bgContainer[data-ambient="grain"]::before,
.DynamicBackgrounds-bgContainer[data-ambient="scanlines"]::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: none;
}

.DynamicBackgrounds-bgContainer[data-ambient="grain"]::before {
  background-image:
    radial-gradient(rgba(255,255,255,0.55) 0.5px, transparent 0.6px),
    radial-gradient(rgba(0,0,0,0.45) 0.5px, transparent 0.6px);
  background-size: 3px 3px, 4px 4px;
  background-position: 0 0, 1px 2px;
  opacity: 0.16;
  mix-blend-mode: overlay;
  animation: bm-grain calc(0.7s * var(--dynbg-ambient-factor, 1)) steps(4) infinite;
}
@keyframes bm-grain {
  0%   { background-position: 0 0, 1px 2px; }
  25%  { background-position: 1px 2px, 2px 0; }
  50%  { background-position: 2px 1px, 0 1px; }
  75%  { background-position: 0 2px, 2px 2px; }
  100% { background-position: 0 0, 1px 2px; }
}

.DynamicBackgrounds-bgContainer[data-ambient="scanlines"]::before {
  background-image: repeating-linear-gradient(
    to bottom,
    rgba(0,0,0,0.22) 0 1px,
    transparent 1px 3px
  );
  opacity: 0.5;
  animation: bm-scanroll calc(8s * var(--dynbg-ambient-factor, 1)) linear infinite;
}
@keyframes bm-scanroll {
  0%   { background-position-y: 0; }
  100% { background-position-y: 3px; }
}

@media (prefers-reduced-motion: reduce) {
  .DynamicBackgrounds-bgContainer[data-ambient] { animation: none !important; }
  .DynamicBackgrounds-bgContainer[data-ambient]::before { animation: none !important; }
  .DynamicBackgrounds-bgContainer[data-transition="heart"][data-fading] .DynamicBackgrounds-bg,
  .DynamicBackgrounds-bgContainer[data-transition="smoke"][data-fading] .DynamicBackgrounds-bg,
  .DynamicBackgrounds-bgContainer[data-transition="pixel"][data-fading] .DynamicBackgrounds-bg,
  .DynamicBackgrounds-bgContainer[data-transition="ink"][data-fading] .DynamicBackgrounds-bg { transition: none !important; }
}

.DynamicBackgrounds-bgContainer[data-parallax] {
  transition: translate 0.7s cubic-bezier(0.2, 0.8, 0.2, 1), scale 0.4s ease-out;
}

.DynamicBackgrounds-atmo {
  position: absolute;
  inset: 0;
  z-index: 0;
  overflow: hidden;
  pointer-events: none;
  contain: strict;
}
.DynamicBackgrounds-atmo[data-paused] * { animation-play-state: paused !important; }
.DynamicBackgrounds-atmoLayer {
  position: absolute;
  background-repeat: no-repeat;
  background-size: 100% 100%;
}

.DynamicBackgrounds-atmo[data-atmo="smoke"] .DynamicBackgrounds-atmoCanvas { position: absolute; inset: 0; width: 100%; height: 100%; }

.DynamicBackgrounds-atmo[data-atmo="glitter"] .DynamicBackgrounds-atmoLayer { inset: -3%; }
.DynamicBackgrounds-atmo[data-atmo="glitter"] .l1 { background-image: var(--bm-tex-glitzerA); opacity: calc(var(--bm-atmo-st, 0.6) * 0.7); animation: bm-funkeln-1 calc(3.4s * var(--bm-atmo-f, 1)) ease-in-out infinite, bm-schweben-1 calc(46s * var(--bm-atmo-f, 1)) ease-in-out infinite alternate; }
.DynamicBackgrounds-atmo[data-atmo="glitter"] .l2 { background-image: var(--bm-tex-glitzerB); opacity: calc(var(--bm-atmo-st, 0.6) * 0.7); animation: bm-funkeln-2 calc(4.7s * var(--bm-atmo-f, 1)) ease-in-out -1.9s infinite, bm-schweben-2 calc(38s * var(--bm-atmo-f, 1)) ease-in-out infinite alternate; }
.DynamicBackgrounds-atmo[data-atmo="glitter"] .l3 { background-image: var(--bm-tex-glitzerC); opacity: calc(var(--bm-atmo-st, 0.6) * 0.65); animation: bm-funkeln-3 calc(6.1s * var(--bm-atmo-f, 1)) ease-in-out -3s infinite, bm-schweben-1 calc(31s * var(--bm-atmo-f, 1)) ease-in-out -9s infinite alternate; }
.DynamicBackgrounds-atmo[data-atmo="glitter"] .l4 { background-image: var(--bm-tex-glitzerD); opacity: calc(var(--bm-atmo-st, 0.6) * 0.75); animation: bm-funkeln-3 calc(8.3s * var(--bm-atmo-f, 1)) ease-in-out -5s infinite, bm-schweben-2 calc(52s * var(--bm-atmo-f, 1)) ease-in-out -14s infinite alternate; }
@keyframes bm-funkeln-1 { 0%, 100% { opacity: calc(var(--bm-atmo-st, 0.6) * 0.25); } 45% { opacity: calc(var(--bm-atmo-st, 0.6) * 0.9); } 70% { opacity: calc(var(--bm-atmo-st, 0.6) * 0.45); } }
@keyframes bm-funkeln-2 { 0%, 100% { opacity: calc(var(--bm-atmo-st, 0.6) * 0.85); } 35% { opacity: calc(var(--bm-atmo-st, 0.6) * 0.2); } 65% { opacity: calc(var(--bm-atmo-st, 0.6) * 0.7); } }
@keyframes bm-funkeln-3 { 0%, 100% { opacity: calc(var(--bm-atmo-st, 0.6) * 0.15); } 50% { opacity: calc(var(--bm-atmo-st, 0.6) * 1); } }
@keyframes bm-schweben-1 { from { transform: translate3d(-0.8%, 1%, 0); } to { transform: translate3d(0.8%, -1.2%, 0); } }
@keyframes bm-schweben-2 { from { transform: translate3d(1%, -0.6%, 0) scale(1); } to { transform: translate3d(-1%, 0.8%, 0) scale(1.02); } }

.DynamicBackgrounds-atmo[data-atmo="snow"] .DynamicBackgrounds-atmoLayer { left: 0; top: -60%; width: 100%; height: 160%; background-repeat: repeat-y; background-size: 100% 37.5%; }
.DynamicBackgrounds-atmo[data-atmo="snow"] .l1 { background-image: var(--bm-tex-schneeFern); opacity: calc(var(--bm-atmo-st, 0.6) * 0.85); animation: bm-schnee-1 calc(52s * var(--bm-atmo-f, 1)) linear infinite; }
.DynamicBackgrounds-atmo[data-atmo="snow"] .l2 { background-image: var(--bm-tex-schneeMitte); opacity: calc(var(--bm-atmo-st, 0.6) * 0.9); animation: bm-schnee-2 calc(30s * var(--bm-atmo-f, 1)) linear infinite; }
.DynamicBackgrounds-atmo[data-atmo="snow"] .l3 { background-image: var(--bm-tex-schneeNah); opacity: calc(var(--bm-atmo-st, 0.6) * 0.9); animation: bm-schnee-3 calc(16s * var(--bm-atmo-f, 1)) linear infinite; }
@keyframes bm-schnee-1 { 0% { transform: translate3d(0, 0, 0); } 25% { transform: translate3d(0.6%, 9.375%, 0); } 50% { transform: translate3d(0, 18.75%, 0); } 75% { transform: translate3d(-0.6%, 28.125%, 0); } 100% { transform: translate3d(0, 37.5%, 0); } }
@keyframes bm-schnee-2 { 0% { transform: translate3d(0, 0, 0); } 25% { transform: translate3d(1.2%, 9.375%, 0); } 50% { transform: translate3d(0, 18.75%, 0); } 75% { transform: translate3d(-1.2%, 28.125%, 0); } 100% { transform: translate3d(0, 37.5%, 0); } }
@keyframes bm-schnee-3 { 0% { transform: translate3d(0, 0, 0); } 25% { transform: translate3d(2.2%, 9.375%, 0); } 50% { transform: translate3d(0, 18.75%, 0); } 75% { transform: translate3d(-2.2%, 28.125%, 0); } 100% { transform: translate3d(0, 37.5%, 0); } }

.DynamicBackgrounds-atmo[data-atmo="blossoms"] .DynamicBackgrounds-petal {
  position: absolute;
  left: var(--x);
  top: 0;
  width: var(--s);
  height: var(--s);
  background-size: contain;
  background-position: center;
  background-repeat: no-repeat;
  opacity: calc(var(--bm-atmo-st, 0.6) * var(--o, 0.9));
  animation: bm-blatt calc(var(--d, 12s) * var(--bm-atmo-f, 1)) linear var(--v, 0s) infinite;
}
@keyframes bm-blatt {
  0%   { transform: translate3d(0, -15vh, 0) rotate(0deg) rotateY(0deg); }
  25%  { transform: translate3d(var(--sw), 22vh, 0) rotate(calc(var(--rot) * 0.25)) rotateY(calc(var(--flip) * 0.25)); }
  50%  { transform: translate3d(calc(var(--sw) * -0.6), 52vh, 0) rotate(calc(var(--rot) * 0.5)) rotateY(calc(var(--flip) * 0.5)); }
  75%  { transform: translate3d(var(--sw), 84vh, 0) rotate(calc(var(--rot) * 0.75)) rotateY(calc(var(--flip) * 0.75)); }
  100% { transform: translate3d(0, 115vh, 0) rotate(var(--rot)) rotateY(var(--flip)); }
}

.DynamicBackgrounds-atmo .DynamicBackgrounds-mote {
  position: absolute;
  background-repeat: no-repeat;
  background-size: 100% 100%;
}

.DynamicBackgrounds-atmo[data-atmo="fireflies"] .DynamicBackgrounds-mote {
  left: var(--x);
  top: var(--y0);
  width: var(--s);
  height: var(--s);
  margin: calc(var(--s) / -2) 0 0 calc(var(--s) / -2);
  opacity: calc(var(--bm-atmo-st, 0.6) * var(--o) * 0.6);
  animation: bm-kaefer-bahn calc(var(--dm) * var(--bm-atmo-f, 1)) ease-in-out var(--vm) infinite, bm-kaefer-glut calc(var(--dp) * var(--bm-atmo-f, 1)) ease-in-out var(--vp) infinite;
}
@keyframes bm-kaefer-bahn {
  0%, 100% { transform: translate3d(0, 0, 0); }
  28%      { transform: translate3d(var(--ax), calc(var(--ay) * -0.6), 0); }
  55%      { transform: translate3d(calc(var(--ax) * 0.25), var(--ay), 0); }
  80%      { transform: translate3d(calc(var(--ax) * -0.8), calc(var(--ay) * 0.35), 0); }
}
@keyframes bm-kaefer-glut {
  0%, 100% { opacity: calc(var(--bm-atmo-st, 0.6) * var(--o) * 0.06); }
  22%      { opacity: calc(var(--bm-atmo-st, 0.6) * var(--o)); }
  34%      { opacity: calc(var(--bm-atmo-st, 0.6) * var(--o) * 0.42); }
  46%      { opacity: calc(var(--bm-atmo-st, 0.6) * var(--o) * 0.95); }
  66%      { opacity: calc(var(--bm-atmo-st, 0.6) * var(--o) * 0.08); }
}

.DynamicBackgrounds-atmo[data-atmo="hearts"] .DynamicBackgrounds-mote {
  left: var(--x);
  top: 0;
  width: var(--s);
  height: var(--s);
  margin-left: calc(var(--s) / -2);
  opacity: calc(var(--bm-atmo-st, 0.6) * var(--o));
  animation: bm-herz-auf calc(var(--d) * var(--bm-atmo-f, 1)) linear var(--v) infinite, bm-herz-wiegen calc(var(--dw) * var(--bm-atmo-f, 1)) ease-in-out var(--vw) infinite alternate;
}
@keyframes bm-herz-auf {
  0%   { translate: 0 108vh; opacity: 0; }
  9%   { opacity: calc(var(--bm-atmo-st, 0.6) * var(--o)); }
  78%  { opacity: calc(var(--bm-atmo-st, 0.6) * var(--o)); }
  100% { translate: 0 -14vh; opacity: 0; }
}
@keyframes bm-herz-wiegen {
  from { transform: translateX(calc(var(--sw) * -1)) rotate(calc(var(--rot) * -1)); }
  to   { transform: translateX(var(--sw)) rotate(var(--rot)); }
}

.DynamicBackgrounds-atmo[data-atmo="shootingstars"] .DynamicBackgrounds-mote {
  left: var(--x);
  top: var(--y0);
  width: var(--w);
  aspect-ratio: 16 / 1;
  margin-top: calc(var(--w) / -32);
  rotate: var(--ang);
  opacity: 0;
  background-image: var(--bm-tex-sternschnuppe);
  animation: bm-stern calc(var(--d) * var(--bm-atmo-f, 1)) linear var(--v) infinite;
}
@keyframes bm-stern {
  0%   { opacity: 0; transform: translateX(0); animation-timing-function: cubic-bezier(0.25, 0.6, 0.45, 1); }
  0.7% { opacity: calc(var(--bm-atmo-st, 0.6) * 1.4); }
  4%   { opacity: calc(var(--bm-atmo-st, 0.6) * 1.1); }
  6.5% { opacity: 0; transform: translateX(var(--len)); }
  100% { opacity: 0; transform: translateX(var(--len)); }
}

.DynamicBackgrounds-atmo[data-atmo="rain"] .DynamicBackgrounds-atmoLayer { inset: 0; }
.DynamicBackgrounds-atmo[data-atmo="rain"] .l1 { background-image: var(--bm-tex-regenA); opacity: min(1, calc(var(--bm-atmo-st, 0.6) * 1.5)); }
.DynamicBackgrounds-atmo[data-atmo="rain"] .l2 { background-image: var(--bm-tex-regenB); opacity: min(1, calc(var(--bm-atmo-st, 0.6) * 1.5)); }
.DynamicBackgrounds-atmo[data-atmo="rain"] .DynamicBackgrounds-mote {
  left: var(--x);
  top: var(--y0);
  width: var(--s);
  height: var(--s);
  margin-left: calc(var(--s) / -2);
  opacity: min(1, calc(var(--bm-atmo-st, 0.6) * 1.5));
}
.DynamicBackgrounds-tropfen {
  position: absolute;
  inset: calc(var(--s) / -2);
  background: var(--bm-tex-regenTropfen) center / 100% 100% no-repeat;
  animation: bm-regen-lauf calc(var(--d) * var(--bm-atmo-f, 1)) ease-in-out var(--v) infinite;
}
.DynamicBackgrounds-spur {
  position: absolute;
  left: calc(var(--s) / 2 - var(--tw) / 2);
  top: calc(var(--s) / 2);
  width: var(--tw);
  height: var(--L);
  transform-origin: 50% 0;
  transform: scaleY(0);
  opacity: 0;
  border-radius: var(--tw);
  background: linear-gradient(to right, rgba(255, 255, 255, 0), rgba(255, 255, 255, 0.14) 32%, rgba(255, 255, 255, 0.3) 50%, rgba(255, 255, 255, 0.1) 70%, rgba(255, 255, 255, 0));
  animation: bm-regen-spur calc(var(--d) * var(--bm-atmo-f, 1)) ease-in-out var(--v) infinite;
}
@keyframes bm-regen-lauf {
  0%   { transform: translate3d(0, 0, 0); opacity: 0; }
  5%   { transform: translate3d(0, 0, 0); opacity: 1; }
  13%  { transform: translate3d(0, 0, 0); }
  18%  { transform: translate3d(0, calc(var(--L) * 0.14), 0); }
  25%  { transform: translate3d(0, calc(var(--L) * 0.14), 0); }
  32%  { transform: translate3d(0, calc(var(--L) * 0.5), 0); }
  37%  { transform: translate3d(0, calc(var(--L) * 0.5), 0); }
  44%  { transform: translate3d(0, calc(var(--L) * 0.82), 0); }
  48%  { transform: translate3d(0, calc(var(--L) * 0.82), 0); }
  54%  { transform: translate3d(0, var(--L), 0); opacity: 1; }
  60%  { transform: translate3d(0, var(--L), 0); opacity: 0; }
  100% { transform: translate3d(0, var(--L), 0); opacity: 0; }
}
@keyframes bm-regen-spur {
  0%, 13% { transform: scaleY(0); opacity: 0; }
  18%  { transform: scaleY(0.14); opacity: 1; }
  25%  { transform: scaleY(0.14); }
  32%  { transform: scaleY(0.5); }
  37%  { transform: scaleY(0.5); }
  44%  { transform: scaleY(0.82); }
  48%  { transform: scaleY(0.82); }
  54%  { transform: scaleY(1); opacity: 1; }
  62%  { transform: scaleY(1); opacity: 0.8; }
  86%  { transform: scaleY(1); opacity: 0; }
  100% { transform: scaleY(1); opacity: 0; }
}

@media (prefers-reduced-motion: reduce) {
  .DynamicBackgrounds-atmo * { animation: none !important; }
  .DynamicBackgrounds-petal { top: var(--y0, 50%); }
  .DynamicBackgrounds-atmo[data-atmo="hearts"] .DynamicBackgrounds-mote { top: var(--y0, 50%); }
  .DynamicBackgrounds-atmo[data-atmo="shootingstars"] .DynamicBackgrounds-mote { opacity: calc(var(--bm-atmo-st, 0.6) * 0.8); transform: translateX(calc(var(--len) * 0.35)); }
}
`);
  }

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

  const MAX_TIMEOUT = 2147483647;

  const planeLang = (callback, ms) => {
    const delay = Math.max(Number(ms) || 0, 0);
    // Nicht Date.now: Eine verstellte Systemuhr würde die Wartezeit verschieben.
    const target = performance.now() + delay;
    let timer;
    const check = () => {
      const rest = target - performance.now();
      if (rest > 0) timer = setTimeout(check, Math.min(rest, MAX_TIMEOUT));
      else callback();
    };
    timer = setTimeout(check, Math.min(delay, MAX_TIMEOUT));
    return { abbrechen: () => clearTimeout(timer) };
  };

  const slideshowClock = (() => {
    const listeners = new Set();
    let timer = null;
    let total = 0;
    let deadline = 0;
    let pausedRemaining = null;
    let changedWhileHidden = false;

    const readInterval = () => {
      const value = Number(runtime.settings.slideshow.interval);
      return value > 0 ? Math.max(1000, value) : 10000;
    };

    const notify = () => {
      for (const listener of [...listeners]) {
        try {
          listener();
        } catch (error) {
          console.error("[DynamicBackgrounds] Slideshow listener failed:", error);
        }
      }
    };

    const onVisibilityChange = () => {
      if (!document.hidden) changedWhileHidden = false;
    };

    const schedule = (delay) => {
      deadline = performance.now() + delay;
      timer = planeLang(tick, delay);
    };

    const tick = () => {
      // Erst neu planen: Ein Fehler beim Wechsel darf den Takt nicht beenden.
      total = readInterval();
      schedule(total);
      const scheduled = timer;
      notify();
      if (timer !== scheduled) return;
      if (document.hidden && changedWhileHidden) return;

      if (!steuerung.melde('takt')) return;

      changedWhileHidden = document.hidden;
      notify();
    };

    const reset = () => {
      timer?.abbrechen();
      timer = null;
      pausedRemaining = null;
      changedWhileHidden = false;
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };

    const isActive = () => timer !== null || pausedRemaining !== null;

    return {
      start() {
        reset();
        document.addEventListener("visibilitychange", onVisibilityChange);
        total = readInterval();
        schedule(total);
        notify();
      },

      stop() {
        if (!isActive()) return;
        reset();
        notify();
      },

      pause() {
        if (timer === null) return;
        timer?.abbrechen();
        timer = null;
        pausedRemaining = Math.max(0, deadline - performance.now());
        notify();
      },

      resume() {
        if (pausedRemaining === null) return;
        if (!runtime.settings.slideshow.enabled) {
          this.stop();
          return;
        }
        schedule(pausedRemaining);
        pausedRemaining = null;
        notify();
      },

      getTiming() {
        if (!isActive()) return null;
        const running = timer !== null;
        const remaining = running ? Math.max(0, deadline - performance.now()) : pausedRemaining;
        return { total, remaining, running };
      },

      subscribe(fn) {
        listeners.add(fn);
        return () => {
          listeners.delete(fn);
        };
      }
    };
  })();

  const texturen = function () {
    const belegt = new Map();
    const STIL = meta.slug + '-texturen';
    let warteschlange = Promise.resolve();
    function schreibeStil() {
      const teile = [];
      belegt.forEach((e, name) => { if (e.url) teile.push('--bm-tex-' + name + ': url(' + e.url + ');'); });
      teile.length ? DOM.addStyle(STIL, ':root{' + teile.join('') + '}') : DOM.removeStyle(STIL);
    }
    function fensterMass() {
      const iw = window.innerWidth || 1920, ih = window.innerHeight || 1080;
      const b = Math.min(2048, Math.max(1024, iw));
      return { b, h: Math.max(256, Math.round(b * ih / iw)) };
    }
    const massSchluessel = (name, m) => { const bau = Object.hasOwn(TEXTUR_BAU, name) ? TEXTUR_BAU[name](m) : null; return bau ? bau.b + 'x' + bau.h : ''; };
    function zeichne(name, mass) {
      return new Promise((ok, fehl) => {
        const bau = Object.hasOwn(TEXTUR_BAU, name) ? TEXTUR_BAU[name](mass) : null;
        if (!bau) return fehl(new Error('Unknown texture ' + name));
        const c = document.createElement('canvas');
        c.width = bau.b; c.height = bau.h;
        bau.zeichne(c.getContext('2d'), bau.b, bau.h);
        c.toBlob(blob => {
          c.width = c.height = 0;
          blob ? ok(URL.createObjectURL(blob)) : fehl(new Error('Texture ' + name + ' could not be encoded'));
        }, 'image/png');
      });
    }
    function starte(name, e) {
      warteschlange = warteschlange
        .then(() => new Promise(r => setTimeout(r, 0)))
        .then(async () => {
          if (belegt.get(name) !== e) return;
          const mass = fensterMass(), schluessel = massSchluessel(name, mass);
          if (e.url && e.mass === schluessel) return;
          const url = await zeichne(name, mass);
          if (belegt.get(name) !== e) { URL.revokeObjectURL(url); return; }
          const alt = e.url;
          e.url = url; e.mass = schluessel;
          schreibeStil();
          alt && URL.revokeObjectURL(alt);
        })
        .catch(err => console.warn('[DynamicBackgrounds] Texture "' + name + '" failed, the effect shows without it:', err));
    }
    let ac = null, resizeTimer = null;
    function neuZeichnen() {
      resizeTimer = null;
      belegt.forEach((e, name) => starte(name, e));
    }
    function beiGroesse() {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(neuZeichnen, 400);
    }
    function pflegeZuhoerer() {
      if (belegt.size && !ac) {
        ac = new AbortController();
        window.addEventListener('resize', beiGroesse, { signal: ac.signal });
      } else if (!belegt.size && ac) {
        ac.abort(); ac = null;
        clearTimeout(resizeTimer); resizeTimer = null;
      }
    }
    function nimm(namen) {
      const eintraege = namen.map(name => {
        let e = belegt.get(name);
        if (!e) { e = { zaehler: 0, url: null, mass: null }; belegt.set(name, e); starte(name, e); }
        e.zaehler++;
        return [name, e];
      });
      pflegeZuhoerer();
      let frei = false;
      return () => {
        if (frei) return;
        frei = true;
        eintraege.forEach(([name, e]) => {
          if (--e.zaehler > 0) return;
          if (belegt.get(name) === e) belegt.delete(name);
          e.url && URL.revokeObjectURL(e.url);
          e.url = null;
        });
        pflegeZuhoerer();
        schreibeStil();
      };
    }
    function alleFrei() {
      belegt.forEach(e => { e.url && URL.revokeObjectURL(e.url); e.url = null; e.zaehler = 0; });
      belegt.clear();
      pflegeZuhoerer();
      schreibeStil();
    }
    return { nimm, alleFrei, anzahl: () => belegt.size, bereit: () => [...belegt.values()].every(e => e.url) };
  }();

  const uebergangsTextur = function () {
    let frei = null, art = null;
    function anwenden() {
      const typ = runtime.settings?.transition?.type;
      const noetig = Object.hasOwn(UEBERGANG_TEXTUREN, typ) ? typ : null;
      if (noetig === art) return;
      frei?.();
      frei = noetig ? texturen.nimm(UEBERGANG_TEXTUREN[noetig]) : null;
      art = noetig;
    }
    function stoppe() { frei?.(); frei = null; art = null; }
    return { anwenden, stoppe };
  }();

  const bildHashes = new WeakMap();
  function bildHash(blob) {
    if (!bildHashes.has(blob)) {
      const auftrag = blob.arrayBuffer().then(d => crypto.subtle.digest('SHA-256', d))
        .then(d => [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join(''));
      bildHashes.set(blob, auftrag);
      auftrag.catch(() => bildHashes.delete(blob));
    }
    return bildHashes.get(blob);
  }

  const glutDaten = function () {
    let alle = null;
    function lies() {
      if (alle) return alle;
      const neu = {};
      for (const [k, v] of Object.entries(Data.load(meta.slug, 'ember') || {})) { const e = leseGlut(v); if (e) neu[k] = e; }
      return alle = neu;
    }
    return {
      hash: bildHash,
      hatWelche: () => Object.keys(lies()).length > 0,
      figuren: () => Object.values(lies()).reduce((n, e) => n + e.punkte.length, 0),
      zahlen() {
        const z = { bilder: 0, figuren: 0, mund: 0, blow: 0, chor: 0, dichte: 0, eigen: false };
        const eigene = f => typeof f === 'string' && /^#[0-9a-f]{6}$/i.test(f) && !Object.hasOwn(GLUT_FARBEN, f.toLowerCase());
        for (const e of Object.values(lies())) {
          z.bilder++; z.figuren += e.punkte.length; z.dichte = Math.max(z.dichte, e.punkte.length);
          z.mund += e.punkte.filter(p => p.m).length;
          if (e.o?.style === 'blow' || e.punkte.some(p => p.m && p.o?.style === 'blow')) z.blow++;
          z.chor = Math.max(z.chor, e.punkte.filter(p => p.m && { ...e.o, ...p.o }.sync).length);
          if ([e.o, ...e.punkte.map(p => p.o)].some(o => eigene(o?.color) || eigene(o?.emberColor))) z.eigen = true;
        }
        return z;
      },
      fuer: h => lies()[h] || null,
      setze(h, eintrag) {
        if (vollSchreibsperre) return;
        alle = null;
        const e = leseGlut(eintrag), neu = { ...lies() };
        if (!e && neu[h]) Data.save(meta.slug, 'emberRemoved', { ...Data.load(meta.slug, 'emberRemoved'), [h]: neu[h] });
        if (e) neu[h] = e; else delete neu[h];
        Data.save(meta.slug, 'ember', neu);
        alle = neu;
      },
      leereAlle() {
        if (vollSchreibsperre) return;
        alle = null;
        Data.save(meta.slug, 'emberRemoved', { ...Data.load(meta.slug, 'emberRemoved'), ...lies() });
        Data.save(meta.slug, 'ember', {});
        alle = {};
      },
      reglerFuerAlle(o) {
        if (vollSchreibsperre) return;
        alle = null;
        const alt = lies(), neu = {};
        Data.save(meta.slug, 'emberBefore', alt);
        for (const [h, v] of Object.entries(alt)) neu[h] = leseGlut({ ...v, o: { ...o, style: v.o?.style, color: v.o?.color, emberColor: v.o?.emberColor, size: v.o?.size, emberSize: v.o?.emberSize, emberBase: v.o?.emberBase, viewer: v.o?.viewer, sync: v.o?.sync } });
        Data.save(meta.slug, 'ember', neu);
        alle = neu;
      },
      neuLesen() { alle = null; }
    };
  }();

  function glutExtras() {
    const e = runtime.settings?.ember;
    return { funken: e?.sparks === true && erfolge.erlaubt('ember', 'sparks', true), ringe: erfolge.erlaubt('ember', 'style', 'rings') };
  }

  const glut = function () {
    let ac = null, flaeche = null, box = null, mass = '', nr = 0, eintrag = null, warte = null, ruhe = null, quelle = null, beob = null, schlug = 0, frei = 0;
    const wahl = () => runtime.settings?.ember || bereinigeGlut();
    const moeglich = () => wahl().enabled && !prefersReducedMotion() && glutDaten.hatWelche();
    function werte(o = {}) {
      const G = GLUT_GRENZEN, alle = 'natural';
      const wandert = f => Object.hasOwn(GLUT_FARBEN_ERFOLG, f);
      const gilt = f => wandert(f) && !erfolge.erlaubt('ember', 'color', f) ? 'natural' : f;
      const ton = (f, natur) => f === 'natural' || wandert(f) ? natur : f === 'white' ? [1, 1, 1] : rauchTon(f === 'accent' ? getComputedStyle(document.documentElement).getPropertyValue('--db-accent-1') : f);
      const fm = gilt(o.color ?? alle), fg = gilt(o.emberColor ?? o.color ?? alle);
      return { staerke: (o.strength ?? G.strength.standard) / 100, werte: {
        abstand: o.interval ?? G.interval.standard, verweilen: o.linger ?? G.linger.standard, verteilen: (o.spread ?? G.spread.standard) / 100, tempo: 1,
        farbe: ton(fm, GLUT_NATUR.mund), farbeGlut: ton(fg, GLUT_NATUR.glut),
        ...(wandert(fm) ? { farbeArt: fm } : {}), ...(wandert(fg) ? { farbeGlutArt: fg } : {})
      } };
    }
    function setzeWerte() { if (eintrag) flaeche?.sende(werte(eintrag.o)); }
    function punkte() {
      const { x, y } = backgroundStage.aktiveWerte(), e = wahl();
      return glutAufFlaeche(eintrag, (box.clientWidth || 16) / (box.clientHeight || 9), x, y, e.exhale, GLUT_GRENZEN.interval.standard, e.glow, glutExtras());
    }
    function melde() { flaeche?.sende({ pause: document.visibilityState !== 'visible' || (!eintrag && !ruhe) }); }
    function passeAn() {
      if (!flaeche || !box) return;
      const b = box.clientWidth || window.innerWidth || 1920, h = box.clientHeight || window.innerHeight || 1080, f = Math.min(1, 1600 / b);
      const neu = { b: Math.max(1, Math.round(b * f)), h: Math.max(1, Math.round(h * f)) };
      if (mass !== neu.b + 'x' + neu.h) { mass = neu.b + 'x' + neu.h; flaeche.sende(neu); }
      if (eintrag) flaeche.sende({ verschiebe: punkte() });
    }
    function baue(ziel) {
      box = ziel;
      ac = new AbortController();
      const meins = ac;
      flaeche = baueRauch(ac.signal, () => setTimeout(() => { if (ac === meins) { const q = quelle; haengeAb(); if (q) zeige(q, 0); } }, 5000), 'DynamicBackgrounds-emberCanvas', false, glutMotor);
      box.appendChild(flaeche.canvas);
      document.addEventListener('visibilitychange', melde, { signal: ac.signal });
      beob = typeof ResizeObserver === 'function' ? new ResizeObserver(passeAn) : null;
      beob?.observe(box);
      passeAn();
      setzeWerte();
    }
    function haengeAb() {
      nr++;
      clearTimeout(warte); clearTimeout(ruhe); clearTimeout(schlug); warte = ruhe = null;
      beob?.disconnect(); beob = null;
      ac?.abort(); ac = null;
      flaeche?.canvas.remove(); flaeche = null;
      box = null; eintrag = null; mass = '';
    }
    function loesche(sofort) {
      clearTimeout(warte); warte = null;
      const lief = eintrag;
      eintrag = null;
      if (!flaeche) return;
      if (sofort) flaeche.canvas.style.visibility = 'hidden';
      flaeche.sende({ punkte: [], sofort });
      clearTimeout(ruhe);
      frei = sofort ? 0 : lief ? Date.now() + 2500 : frei;
      if (lief || ruhe) ruhe = setTimeout(() => { ruhe = null; melde(); }, sofort ? 50 : 9000);
      melde();
    }
    function zeige(src, dauerMs) {
      const meine = ++nr;
      quelle = src;
      loesche(!(dauerMs > 0));
      if (!src || !moeglich() || !backgroundLayer.bgContainer()) return;
      const beginn = Date.now();
      fetch(src).then(a => a.blob()).then(glutDaten.hash).then(h => {
        if (meine !== nr) return;
        const e = glutDaten.fuer(h);
        if (!e) return;
        warte = setTimeout(() => {
          const ziel = backgroundLayer.bgContainer();
          const w = wahl();
          if (meine !== nr || !ziel || !moeglich()) return;
          if (!e.punkte.some(p => (p.g && w.glow) || (p.m && w.exhale))) return;
          if (box !== ziel || flaeche?.canvas.parentElement !== ziel) { haengeAb(); nr = meine; quelle = src; baue(ziel); }
          eintrag = e;
          clearTimeout(ruhe); ruhe = null;
          flaeche.canvas.style.visibility = '';
          passeAn();
          setzeWerte();
          flaeche.sende({ punkte: punkte() });
          melde();
          clearTimeout(schlug); schlug = setTimeout(setzeWerte, 1500);
        }, Math.max(0, Math.min(dauerMs * 0.6, 6000) - (Date.now() - beginn), frei - Date.now()));
      }).catch(err => console.warn('[DynamicBackgrounds] The ember of this image could not be shown:', err));
    }
    function erneuere(nurWerte) {
      if (nurWerte && flaeche && eintrag) return setzeWerte();
      if (!moeglich()) { const q = quelle; haengeAb(); quelle = q; return; }
      if (quelle) zeige(quelle, 0);
    }
    function leere() { nr++; quelle = null; loesche(true); }
    function saeubere() {
      if (!flaeche || eintrag) return;
      flaeche.canvas.style.visibility = 'hidden';
      flaeche.sende({ punkte: [], sofort: true });
    }
    return { zeige, leere, saeubere, werte, erneuere, passeAn, haengeAb, stoppe() { haengeAb(); quelle = null; }, stand: () => ({ laeuft: !!eintrag, flaeche: !!flaeche, quelle }) };
  }();

  const emberEditor = function () {
    let offen = null, zuletzt = { style: 'blow', color: 'natural', emberColor: 'natural' };
    const TEXT = {
      g: 'Click the ember, the glowing tip of the cigarette. Or choose "Exhale only" if there is none.',
      e: 'Where does its smoke rise to? Click there, or choose "Straight up".',
      nur: 'Click the lips.',
      m: 'Now click the lips. Or choose "Ember only" if nobody should exhale.',
      w: 'How strong is the breath? The stream holds together up to this point, then it fans out and moves on.',
      fertig: 'Drag a mark to move it, click it to adjust only that ember or exhale.'
    };
    function schliesse() {
      const o = offen;
      if (!o) return;
      offen = null;
      o.ac.abort();
      o.wurzel.remove();
      try { URL.revokeObjectURL(o.url); } catch (err) { }
    }
    function pruefe() { if (offen && privacy.sperre(offen.item.category || FALLBACK_CATEGORY)) schliesse(); }
    const el = (tag, klasse, text) => { const e = document.createElement(tag); if (klasse) e.className = 'DynamicBackgrounds-' + klasse; if (text) e.textContent = text; return e; };

    async function oeffne(item) {
      if (!item?.image || privacy.sperre(item.category || FALLBACK_CATEGORY)) return;
      schliesse();
      const o = offen = { item, ac: new AbortController(), url: URL.createObjectURL(item.image), wurzel: el('div', 'emberEditor'), liste: [], akt: {}, wahl: null, hash: null };
      const { signal } = o.ac;
      o.wurzel.setAttribute('role', 'dialog');
      o.wurzel.setAttribute('aria-modal', 'true');
      o.wurzel.setAttribute('aria-label', 'Place ember and smoke');
      const buehne = el('div', 'emberStage'), bild = el('img', 'emberImage'), marken = el('div', 'emberMarks'), leiste = el('div', 'emberBar'), pult = el('div', 'emberOptions'), text = el('div', 'emberText'), knoepfe = el('div', 'emberButtons');
      text.setAttribute('aria-live', 'polite');
      bild.alt = ''; bild.draggable = false; bild.src = o.url;
      const ebene = el('div', 'emberZoom'), zoomInfo = el('div', 'emberZoomInfo');
      ebene.append(bild, marken); buehne.append(ebene, zoomInfo); leiste.append(text, knoepfe); o.wurzel.append(buehne, leiste, pult);
      document.body.appendChild(o.wurzel);
      const taste = (name, klasse, fn) => { const k = el('button', 'emberButton' + (klasse ? ' ' + klasse : ''), name); k.type = 'button'; k.addEventListener('click', fn, { signal }); knoepfe.appendChild(k); return k; };
      const schritt = () => !o.akt ? 'fertig' : o.akt.g === undefined ? 'g' : o.akt.g && o.akt.e === undefined ? 'e' : !o.akt.m ? 'm' : 'w';
      const seite = () => (bild.naturalWidth || 16) / (bild.naturalHeight || 9);
      let flaeche = null;
      function masse() {
        const s = seite(), b = Math.min(window.innerWidth * 0.94, window.innerHeight * 0.53 * s);
        buehne.style.width = Math.round(b) + 'px'; buehne.style.height = Math.round(b / s) + 'px';
        zoome(1);
        flaeche?.sende({ b: Math.max(1, Math.round(b)), h: Math.max(1, Math.round(b / s)) });
      }
      const alleFiguren = () => o.akt?.g ? [...o.liste, { g: o.akt.g, e: o.akt.e, o: o.akt.o }] : o.liste;
      const aufBuehne = () => { const e = leseGlut({ seite: seite(), punkte: alleFiguren(), o: { ...o.optionen, interval: 9 } }); return e ? glutAufFlaeche(e, seite(), 50, 50, true, 9, true, glutExtras()) : []; };
      function vorschau() { flaeche?.sende({ punkte: aufBuehne(), sofort: true }); }
      function wirke() {
        if (!flaeche) return;
        const w = glut.werte(o.optionen);
        flaeche.sende({ ...w, werte: { ...w.werte, abstand: 9 } });
        flaeche.sende({ verschiebe: aufBuehne() });
      }
      const teilVon = k => k === 'style' || k === 'sync' ? 'mund' : GLUT_FIGUR[k]?.teil;
      const fuerEine = k => o.wahl != null && teilVon(k) === o.wahl.teil;
      const hole = k => (fuerEine(k) ? o.liste[o.wahl.i].o?.[k] : undefined) ?? o.optionen[k];
      function setze(k, wert) {
        if (fuerEine(k)) { o.liste[o.wahl.i].o = { ...o.liste[o.wahl.i].o, [k]: wert }; return; }
        if (wert == null) delete o.optionen[k]; else o.optionen[k] = wert;
        for (const p of [...o.liste, ...(o.akt ? [o.akt] : [])]) if (p.o) { p.o = { ...p.o }; delete p.o[k]; }
      }
      function stelle(k, wert) { setze(k, wert); baueOptionen(); wirke(); }
      function waehle(i, teil) { o.wahl = i == null ? null : { i, teil }; zeichne(); baueOptionen(); }
      function baueOptionen() {
        const taster = (g, name, an, fn) => { const k = el('button', 'emberButton', name); k.type = 'button'; k.setAttribute('aria-pressed', String(an)); k.addEventListener('click', fn, { signal }); g.append(k); };
        const karte = titel => { const k = el('div', 'emberCard'), kopf = el('div', 'emberHead'), reihen = el('div', 'emberRows'); kopf.append(el('span', 'emberTitle', titel)); k.append(kopf, reihen); pult.append(k); return { kopf, reihen }; };
        const regler = (ort, vor, k, g) => {
          const z = el('div', 'emberGroup'), r = el('input', 'emberRange'), zahl = el('span', 'emberValue');
          r.type = 'range'; r.min = g.min; r.max = g.max; r.step = g.step || 1; r.value = hole(k) ?? g.standard; r.setAttribute('aria-label', vor + g.name);
          zahl.textContent = r.value + g.suffix;
          r.addEventListener('input', () => { setze(k, +r.value); zahl.textContent = r.value + g.suffix; wirke(); }, { signal });
          z.append(el('span', 'emberLabel', g.name), r, zahl);
          ort.append(z);
        };
        const farben = (ort, vor, k) => {
          const f = el('div', 'emberGroup wide'), an = o.optionen[k];
          f.append(el('span', 'emberLabel', 'Color'));
          if (k === 'emberColor') taster(f, 'Like exhale', !an, () => stelle(k, null));
          for (const [w, name] of [['natural', 'Natural'], ['white', 'White'], ['accent', 'Image color']]) taster(f, name, an === w || (w === 'natural' && !an && k === 'color'), () => stelle(k, w));
          try {
            const lohn = erfolge.belohnungen();
            for (const g of freieExtras(lohn, 'ember', Object.keys(glutFarben), 'color')) taster(f, g.name, an === g.wert, () => stelle(k, g.wert));
            if (k === 'color') for (const g of gesperrteExtras(erfolge.belohnungen(), 'ember', Object.keys(glutFarben), 'color')) {
              const b = el('button', 'emberButton locked', g.name); b.type = 'button'; b.disabled = true; b.title = g.hinweis; b.setAttribute('aria-label', vor + g.name + ': ' + g.hinweis);
              f.append(b);
            }
          } catch (err) { console.error(err); }
          for (const [hex, name] of Object.entries(GLUT_FARBEN)) {
            const b = el('button', 'emberSwatch'); b.type = 'button'; b.title = name; b.style.background = hex;
            b.setAttribute('aria-label', vor + name); b.setAttribute('aria-pressed', String(an === hex));
            b.addEventListener('click', () => stelle(k, hex), { signal }); f.append(b);
          }
          const eigene = el('input', 'colorField'); eigene.type = 'color'; eigene.title = 'Your own color'; eigene.setAttribute('aria-label', vor + 'Your own color');
          eigene.value = /^#/.test(an || '') ? an : '#ff8fc0';
          eigene.addEventListener('input', () => { o.optionen[k] = eigene.value; wirke(); }, { signal });
          eigene.addEventListener('change', () => stelle(k, eigene.value), { signal });
          f.append(eigene);
          ort.append(f);
        };
        pult.replaceChildren();
        const teile = o.liste.flatMap((p, i) => [...(p.m ? [[i, 'mund', 'Exhale']] : []), ...(p.g ? [[i, 'glut', 'Ember']] : [])]);
        if (teile.length > 1) {
          const w = el('div', 'emberChoice');
          taster(w, 'All', !o.wahl, () => waehle(null));
          for (const [i, teil, name] of teile) taster(w, name + (o.liste.length > 1 ? ' ' + (i + 1) : ''), o.wahl?.i === i && o.wahl.teil === teil, () => waehle(i, teil));
          pult.append(w);
        }
        const nummer = o.wahl && o.liste.length > 1 ? ' ' + (o.wahl.i + 1) : '', figuren = [...o.liste, ...(o.akt ? [o.akt] : [])];
        const extra = id => { try { return erfolge.belohnungen().find(b => b.id === id) || null; } catch (err) { console.error(err); return null; } };
        const sperre = (g, name, b) => {
          const k = el('button', 'emberButton locked'), hinweis = extraHinweis(b), svgNs = 'http://www.w3.org/2000/svg', ikon = document.createElementNS(svgNs, 'svg'), pfad = document.createElementNS(svgNs, 'path');
          ikon.setAttribute('viewBox', '0 0 24 24'); ikon.setAttribute('aria-hidden', 'true'); pfad.setAttribute('d', BAR_ICONS.lock); pfad.setAttribute('fill', 'currentColor'); ikon.append(pfad);
          k.append(ikon, name); k.type = 'button'; k.disabled = true; k.title = hinweis; k.setAttribute('aria-label', name + ': ' + hinweis); g.append(k);
        };
        const ringeB = extra('ember-rings'), funkenB = extra('ember-sparks'), stil = hole('style');
        const blow = stil === 'blow', ringe = stil === 'rings' && ringeB?.status === 'free';
        const hat = t => o.wahl ? o.wahl.teil === t : t === 'mund' ? !!o.akt || figuren.some(p => p.m) : figuren.some(p => p.g);
        for (const [teil, name] of [['mund', 'Exhale'], ['glut', 'Ember']]) {
          if (!hat(teil)) continue;
          const { kopf, reihen } = karte(name + nummer);
          if (teil === 'mund') {
            taster(kopf, 'Blow out', blow, () => stelle('style', 'blow'));
            taster(kopf, 'Drift', !blow && !ringe, () => stelle('style', 'drift'));
            if (ringeB?.status === 'free') taster(kopf, ringeB.name, ringe, () => stelle('style', 'rings'));
            else if (ringeB) sperre(kopf, ringeB.name, ringeB);
            if (figuren.filter(p => p.m).length > 1) taster(kopf, 'In sync', !!hole('sync'), () => stelle('sync', !hole('sync')));
          } else if (funkenB?.status === 'free') {
            const an = runtime.settings?.ember?.sparks === true;
            taster(kopf, funkenB.name, an, () => { setzeEinstellung('ember', 'sparks', !an); baueOptionen(); wirke(); });
          } else if (funkenB) sperre(kopf, funkenB.name, funkenB);
          for (const [k, g] of Object.entries(GLUT_FIGUR)) if (g.teil === teil && (!g.blow || blow || (ringe && g.ring))) regler(reihen, name + ' ', k, g);
          if (!o.wahl) farben(reihen, name + ' ', teil === 'mund' ? 'color' : 'emberColor');
          if (o.wahl) taster(kopf, 'Same as all', false, () => {
            const p = o.liste[o.wahl.i], rest = Object.fromEntries(Object.entries(p.o || {}).filter(([k]) => teilVon(k) !== teil));
            if (Object.keys(rest).length) p.o = rest; else delete p.o;
            baueOptionen(); wirke();
          });
        }
        if (o.wahl) return;
        const { kopf, reihen } = karte('Whole image');
        for (const [k, g] of Object.entries(GLUT_BILD)) regler(reihen, '', k, g);
        taster(kopf, 'Reset look', false, () => { o.optionen = { style: o.optionen.style || 'drift' }; for (const p of o.liste) delete p.o; baueOptionen(); wirke(); });
        taster(kopf, o.sicher ? 'Sure? Click again' : 'Sliders for all images', false, () => {
          if (!o.sicher) {
            o.sicher = true; baueOptionen();
            text.textContent = 'Every image with points gets these sliders. Points, sizes, color, Blow out or Drift and Toward viewer stay as they are.';
            return;
          }
          o.sicher = false;
          glutDaten.reglerFuerAlle(o.optionen);
          zuletzt = { ...o.optionen };
          glut.erneuere();
          baueOptionen();
          text.textContent = 'All images use these sliders now.';
        });
      }
      const SVG = 'http://www.w3.org/2000/svg';
      function linien() {
        const svg = document.createElementNS(SVG, 'svg');
        svg.setAttribute('class', 'DynamicBackgrounds-emberLines'); svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('preserveAspectRatio', 'none');
        for (const p of [...o.liste, ...(o.akt ? [o.akt] : [])]) for (const [von, bis] of [[p.g, p.e], [p.m, p.w]]) {
          if (!von || !bis) continue;
          const l = document.createElementNS(SVG, 'line');
          l.setAttribute('x1', von[0] * 100); l.setAttribute('y1', von[1] * 100); l.setAttribute('x2', bis[0] * 100); l.setAttribute('y2', bis[1] * 100);
          svg.append(l);
        }
        marken.querySelector('svg')?.remove();
        marken.prepend(svg);
      }
      const stelleAuf = e => { const r = ebene.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height].map(z => +Math.min(1, Math.max(0, z)).toFixed(4)); };
      function ziehbar(m, p, k, i) {
        let an = false;
        m.addEventListener('pointerdown', e => { if (o.akt) return; e.preventDefault(); an = true; m.setPointerCapture?.(e.pointerId); }, { signal });
        m.addEventListener('pointermove', e => {
          if (!an) return;
          p[k] = stelleAuf(e);
          m.style.left = p[k][0] * 100 + '%'; m.style.top = p[k][1] * 100 + '%';
          linien(); wirke();
        }, { signal });
        for (const t of ['pointerup', 'pointercancel']) m.addEventListener(t, () => { an = false; }, { signal });
        m.addEventListener('click', e => { if (o.akt) return; e.stopPropagation(); waehle(i, k === 'g' || k === 'e' ? 'glut' : 'mund'); }, { signal });
      }
      function zeichne() {
        const s = schritt();
        o.sicher = false;
        if (s !== 'fertig' || o.wahl && !o.liste[o.wahl.i]?.[o.wahl.teil === 'mund' ? 'm' : 'g']) o.wahl = null;
        text.textContent = TEXT[o.akt?.g === null && !o.akt.m ? 'nur' : s];
        marken.replaceChildren();
        linien();
        [...o.liste, ...(o.akt ? [o.akt] : [])].forEach((p, i) => {
          for (const [k, art] of [['g', 'ember'], ['e', 'rise'], ['m', 'lips'], ['w', 'aim']]) {
            if (!p[k]) continue;
            const m = el('i', 'emberMark ' + art + (o.wahl?.i === i && o.wahl.teil === (k === 'g' || k === 'e' ? 'glut' : 'mund') ? ' chosen' : ''), o.liste.length > 1 && (k === 'g' || k === 'm') ? String(i + 1) : '');
            m.style.left = p[k][0] * 100 + '%'; m.style.top = p[k][1] * 100 + '%';
            ziehbar(m, p, k, i);
            marken.appendChild(m);
          }
        });
        o.gerade.hidden = s !== 'e';
        o.nur.hidden = s !== 'm' || !o.akt.g;
        o.mund.hidden = s !== 'g';
        o.zurueck.hidden = s === 'g' && !o.liste.length;
        o.mehr.hidden = s !== 'fertig' || o.liste.length >= 8;
        o.eine.hidden = o.wahl == null;
        o.entferne.hidden = !o.gespeichert;
        o.passt.hidden = blick.z === 1;
        o.sichern.disabled = (s !== 'fertig' && s !== 'g') || !o.liste.length;
        buehne.classList.toggle('waiting', s !== 'fertig');
      }
      function fertigPunkt(p) { o.liste.push({ ...p, ...(o.akt?.o ? { o: o.akt.o } : {}) }); o.akt = null; zeichne(); baueOptionen(); vorschau(); }
      const glutTeil = () => o.akt.g ? { g: o.akt.g, ...(o.akt.e ? { e: o.akt.e } : {}) } : {};
      o.zurueck = taste('Undo', '', () => {
        o.wahl = null;
        if (o.akt?.m) delete o.akt.m;
        else if (o.akt?.g && o.akt.e !== undefined) delete o.akt.e;
        else if (o.akt && o.akt.g !== undefined) o.akt = { ...(o.akt.o ? { o: o.akt.o } : {}) };
        else {
          const p = o.liste.pop();
          if (p) o.akt = { g: p.g ?? null, ...(p.g ? { e: p.e ?? null } : {}), ...(p.m ? { m: p.m } : {}), ...(p.o ? { o: p.o } : {}) };
          else o.akt = {};
        }
        zeichne(); baueOptionen(); vorschau();
      });
      o.gerade = taste('Straight up', '', () => { if (o.akt?.g) { o.akt.e = null; zeichne(); wirke(); } });
      o.nur = taste('Ember only', '', () => { if (o.akt?.g) fertigPunkt(glutTeil()); });
      o.mund = taste('Exhale only', '', () => { if (o.hash) { o.akt = { ...o.akt, g: null }; zeichne(); } });
      o.mehr = taste('Add another', '', () => { o.akt = {}; o.wahl = null; zeichne(); baueOptionen(); });
      o.eine = taste('Remove this one', 'danger', () => {
        if (!o.wahl) return;
        const p = o.liste[o.wahl.i];
        if (o.wahl.teil === 'mund') { delete p.m; delete p.w; } else { delete p.g; delete p.e; }
        if (!p.m && !p.g) o.liste.splice(o.wahl.i, 1);
        o.wahl = null;
        if (!o.liste.length) o.akt = {};
        zeichne(); baueOptionen(); vorschau();
      });
      o.entferne = taste('Remove all', 'danger', () => { glutDaten.setze(o.hash, null); glut.erneuere(); UI.showToast('Ember and smoke removed.', { type: 'success' }); schliesse(); });
      o.passt = taste('Fit', '', () => zoome(1));
      o.naechstes = taste('Next without points', '', () => weiter(o));
      taste('Cancel', '', schliesse);
      o.sichern = taste('Save', 'primary', () => speichere(o));
      buehne.addEventListener('click', e => {
        if (!o.hash) return;
        if (!o.akt) { if (o.wahl != null) waehle(null); return; }
        const p = stelleAuf(e), s = schritt();
        if (s === 'w') return fertigPunkt({ ...glutTeil(), m: o.akt.m, w: p });
        o.akt[s] = p;
        zeichne();
        if (s === 'g') { baueOptionen(); vorschau(); } else if (s === 'e') wirke();
      }, { signal });
      const blick = { z: 1, x: 0, y: 0 };
      function zoome(z, cx = 0, cy = 0) {
        const B = buehne.clientWidth, H = buehne.clientHeight, neu = Math.min(8, Math.max(1, z));
        blick.x = Math.min(0, Math.max(B * (1 - neu), cx - (cx - blick.x) * neu / blick.z));
        blick.y = Math.min(0, Math.max(H * (1 - neu), cy - (cy - blick.y) * neu / blick.z));
        blick.z = neu;
        if (neu >= 4) erfolge.ereignis('zoom');
        ebene.style.transform = neu === 1 ? '' : `translate(${blick.x}px, ${blick.y}px) scale(${neu})`;
        ebene.style.setProperty('--ember-unzoom', String(1 / neu));
        zoomInfo.textContent = neu === 1 ? 'Scroll to zoom' : Math.round(neu * 100) + ' %  ·  right-drag to move';
        if (o.passt) o.passt.hidden = neu === 1;
      }
      buehne.addEventListener('wheel', e => {
        e.preventDefault();
        const r = buehne.getBoundingClientRect();
        zoome(blick.z * Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top);
      }, { passive: false, signal });
      let zug = null;
      buehne.addEventListener('pointerdown', e => {
        if (e.button !== 1 && e.button !== 2) return;
        e.preventDefault();
        zug = { x: e.clientX - blick.x, y: e.clientY - blick.y };
        buehne.setPointerCapture?.(e.pointerId); buehne.classList.add('panning');
      }, { signal });
      buehne.addEventListener('pointermove', e => {
        if (!zug) return;
        const B = buehne.clientWidth, H = buehne.clientHeight;
        blick.x = Math.min(0, Math.max(B * (1 - blick.z), e.clientX - zug.x)); blick.y = Math.min(0, Math.max(H * (1 - blick.z), e.clientY - zug.y));
        zoome(blick.z);
      }, { signal });
      for (const t of ['pointerup', 'pointercancel']) buehne.addEventListener(t, () => { zug = null; buehne.classList.remove('panning'); }, { signal });
      buehne.addEventListener('contextmenu', e => e.preventDefault(), { signal });
      buehne.addEventListener('mousedown', e => { if (e.button === 1) e.preventDefault(); }, { signal });
      window.addEventListener('keydown', e => { if (e.key !== 'Escape') return; e.preventDefault(); e.stopImmediatePropagation(); schliesse(); }, { capture: true, signal });
      window.addEventListener('resize', masse, { signal });
      for (const t of ['mousedown', 'mouseup', 'pointerdown', 'pointerup', 'contextmenu']) o.wurzel.addEventListener(t, e => e.stopPropagation(), { signal });
      o.optionen = {};
      o.speichere = () => ({ seite: +seite().toFixed(5), punkte: o.liste, o: o.optionen });
      zeichne();
      masse();
      try { o.hash = await glutDaten.hash(item.image); } catch (err) {
        console.error('[DynamicBackgrounds] Could not read the image for the ember editor:', err);
        UI.showToast('This image could not be read.', { type: 'error' });
        if (offen === o) schliesse();
        return;
      }
      if (offen !== o) return;
      const alt = glutDaten.fuer(o.hash);
      o.gespeichert = !!alt;
      o.liste = alt ? alt.punkte.map(p => ({ ...p, ...(p.o ? { o: { ...p.o } } : {}) })) : [];
      if (alt) o.akt = null;
      o.optionen = { ...(alt ? alt.o : zuletzt) };
      baueOptionen();
      zeichne();
      try { await bild.decode(); } catch (err) { }
      if (offen !== o) return;
      if (!prefersReducedMotion()) {
        flaeche = baueRauch(signal, () => {}, 'DynamicBackgrounds-emberCanvas', false, glutMotor);
        ebene.insertBefore(flaeche.canvas, marken);
        flaeche.sende({ pause: false });
        wirke();
      }
      masse();
      vorschau();
      o.sichern.focus();
    }
    function speichere(o) {
      if (!o.hash) return;
      glutDaten.setze(o.hash, o.speichere());
      zuletzt = { ...o.optionen };
      glut.erneuere();
      erfolge.pruefung();
      UI.showToast('Ember and smoke saved.', { type: 'success' });
      schliesse();
    }
    async function weiter(o) {
      if (o.akt && o.akt.g !== undefined) { o.wurzel.querySelector('.DynamicBackgrounds-emberText').textContent = 'Finish this smoker first, or undo it.'; return; }
      if (o.hash && o.liste.length) { zuletzt = { ...o.optionen }; glutDaten.setze(o.hash, o.speichere()); glut.erneuere(); erfolge.pruefung(); }
      const kat = b => b.category || FALLBACK_CATEGORY;
      const alle = (offenerManager?.bilder?.() || runtime._cachedImages || []).filter(b => b.image && !privacy.sperre(kat(b)));
      const geordnet = [...alle].sort((a, b) => (kat(a) !== kat(o.item)) - (kat(b) !== kat(o.item)) || vergleicheNachKategorie(a, b));
      const ab = geordnet.findIndex(b => b.id === o.item.id);
      for (const b of [...geordnet.slice(ab + 1), ...geordnet.slice(0, Math.max(0, ab))]) {
        const h = await glutDaten.hash(b.image).catch(() => null);
        if (offen !== o) return;
        if (h && !glutDaten.fuer(h)) return oeffne(b);
      }
      UI.showToast('Every visible image has its points.', { type: 'info' });
    }
    return { oeffne, schliesse, pruefe, offen: () => offen };
  }();

  // Zeigt nie Bild oder Kategorienamen, weil es vor Publikum aufgehen kann.
  const erfolgePopup = function () {
    const SICHT_MS = 5000, LUECKE_MS = 350, ABGANG_MS = 220;
    const STUFE_TEXT = { bronze: 'Bronze', silver: 'Silver', gold: 'Gold', rainbow: 'Rainbow' };
    const SYMBOL = '<svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="' + 'M19 5h-2V3H7v2H5c-1.1 0-2 .9-2 2v1c0 2.55 1.92 4.63 4.39 4.94.63 1.5 1.98 2.63 3.61 2.96V19H7v2h10v-2h-4v-3.1c1.63-.33 2.98-1.46 3.61-2.96C19.08 12.63 21 10.55 21 8V7c0-1.1-.9-2-2-2zM5 8V7h2v3.82C5.84 10.4 5 9.3 5 8zm14 0c0 1.3-.84 2.4-2 2.82V7h2v1z' + '"/></svg>';
    const schlange = [];
    let wurzel = null, karte = null, abmelden = null, schlussTimer = null, abgangTimer = null, weiterTimer = null;
    const el = (tag, klasse, text) => { const e = document.createElement(tag); if (klasse) e.className = 'DynamicBackgrounds-' + klasse; if (text) e.textContent = text; return e; };
    const unterdrueckt = () => runtime.settings?.achievements?.popups === false || privacy.streamerAn() || privacy.verborgen();
    const popupStil = () => { const w = runtime.settings?.achievements?.popupStyle; return typeof w === 'string' && w !== 'default' && erfolge.erlaubt('achievements', 'popupStyle', w) ? w : null; };

    function entferne(k) {
      clearTimeout(schlussTimer); schlussTimer = null;
      clearTimeout(abgangTimer); abgangTimer = null;
      k.remove();
      if (karte === k) karte = null;
      if (schlange.length) weiterTimer = setTimeout(zeigeNaechste, LUECKE_MS);
    }
    function schliesse(k) {
      if (k !== karte || abgangTimer) return;
      clearTimeout(schlussTimer); schlussTimer = null;
      if (k.getAttribute('data-motion') == null) return entferne(k);
      k.setAttribute('data-leaving', '');
      abgangTimer = setTimeout(() => entferne(k), ABGANG_MS);
    }
    function zeigeNaechste() {
      weiterTimer = null;
      if (karte || !schlange.length) return;
      if (unterdrueckt()) { schlange.length = 0; return; }
      const eintrag = schlange.shift();
      if (!wurzel) {
        wurzel = el('div', 'trophyToasts');
        wurzel.setAttribute('role', 'status');
        document.body.appendChild(wurzel);
      }
      const k = el('div', 'trophyToast'), symbol = el('span', 'trophyToastIcon'), text = el('span', 'trophyToastText');
      const stil = popupStil(), bewegt = !prefersReducedMotion() && stil !== 'minimal';
      k.setAttribute('data-tier', eintrag.tier);
      if (stil) k.setAttribute('data-style', stil);
      if (bewegt) k.setAttribute('data-motion', '');
      symbol.setAttribute('aria-hidden', 'true');
      symbol.innerHTML = SYMBOL;
      text.append(el('span', 'trophyToastName', eintrag.name), el('span', 'trophyToastTier', eintrag.stufe));
      if (eintrag.belohnung) text.append(el('span', 'trophyToastReward', eintrag.belohnung));
      k.append(symbol, text);
      if (bewegt && stil !== 'retro' && stil !== 'holo') k.appendChild(el('span', 'trophyToastShine'));
      k.addEventListener('click', () => schliesse(k));
      wurzel.appendChild(k);
      karte = k;
      schlussTimer = setTimeout(() => schliesse(k), SICHT_MS);
    }
    function beiNeu(liste, { sammel } = {}) {
      if (!liste?.length || unterdrueckt()) return;
      const lohn = e => e.belohnungen?.length ? 'Unlocked: ' + e.belohnungen.map(b => b.name).join(', ') : null;
      if (sammel) {
        const karten = liste.filter(e => !e.level), n = liste.reduce((a, e) => a + (e.belohnungen?.length || 0), 0);
        if (karten.length) schlange.push({ name: karten.length + (karten.length === 1 ? ' achievement unlocked' : ' achievements unlocked'), stufe: 'From your collection', tier: 'gold', belohnung: n ? 'Unlocked: ' + n + (n === 1 ? ' reward' : ' rewards') : null });
      } else for (const e of liste) {
        if (e.level) schlange.push({ name: 'Trophy level ' + e.level, stufe: 'Level up', tier: 'gold', belohnung: lohn(e) });
        else schlange.push({ name: e.name, stufe: STUFE_TEXT[e.stufeName] || 'Unlocked', tier: STUFE_TEXT[e.stufeName] ? e.stufeName : 'gold', belohnung: lohn(e) });
      }
      if (!karte && !weiterTimer) zeigeNaechste();
    }
    function start() { abmelden?.(); abmelden = erfolge.abonniere(beiNeu); }
    function stoppe() {
      abmelden?.(); abmelden = null;
      clearTimeout(schlussTimer); clearTimeout(abgangTimer); clearTimeout(weiterTimer);
      schlussTimer = abgangTimer = weiterTimer = null;
      schlange.length = 0; karte = null;
      wurzel?.remove(); wurzel = null;
    }
    return { start, stoppe, wurzel: () => wurzel, wartend: () => schlange.length };
  }();

  // Fläche und Bitmap sind Kopien des Bildes und müssen beim Verbergen sofort weg.
  const bildRauch = function () {
    const ANLAUF_MS = 600;
    let ac = null, canvas = null, worker = null, box = null, nr = 0, unmoeglich = false;
    let bereit = null;
    let ladeNr = 0, laufKat = null, anlauf = null, folge = null;
    const abdunklung = dunkel => box?.parentElement?.getAttribute('data-db-photo') === 'bild' ? 0 : dunkel;
    const gewaehlt = () => {
      const t = runtime.settings?.transition;
      return !unmoeglich && !!t?.enabled && t.type === 'smoke' && !prefersReducedMotion();
    };
    function hoere(m) {
      if (m.was === 'unmoeglich' || m.was === 'fehler') {
        unmoeglich = true;
        console.warn('[DynamicBackgrounds] The smoke transition falls back to its simple form: ' + (m.text || 'WebGL 2 is not available.'));
        return stoppe();
      }
      if (m.was === 'verloren') { const b = box; haengeAb(); setTimeout(() => { if (b === backgroundLayer.bgContainer()) anwenden(b); }, 5000); return; }
      if (m.nr !== nr || laufKat === null) return;
      if (m.was === 'bild') { clearTimeout(anlauf); anlauf = null; box?.setAttribute('data-rauch', 'laeuft'); }
      if (m.was === 'fertig') raeume();
    }
    function raeume() {
      clearTimeout(anlauf); anlauf = null;
      clearInterval(folge); folge = null;
      laufKat = null;
      box?.removeAttribute('data-rauch');
    }
    let mass = '';
    function passeAn() {
      if (!worker || !box) return;
      const p = window.devicePixelRatio || 1, b = (box.clientWidth || window.innerWidth || 1920) * p, h = (box.clientHeight || window.innerHeight || 1080) * p, f = Math.min(1, 2880 / b);
      const neu = { b: Math.max(1, Math.round(b * f)), h: Math.max(1, Math.round(h * f)) };
      if (mass === neu.b + 'x' + neu.h) return;
      mass = neu.b + 'x' + neu.h;
      worker.postMessage(neu);
    }
    function baue(ziel) {
      box = ziel;
      canvas = document.createElement('canvas');
      canvas.className = 'DynamicBackgrounds-smokeCanvas';
      ac = new AbortController();
      try {
        const quelle = 'const ausschnitt=' + ausschnitt + ';const befehl=(' + bildRauchLaeufer + ')(' + bildRauchMotor + ',f=>requestAnimationFrame(f),i=>cancelAnimationFrame(i),m=>postMessage(m));onmessage=e=>befehl(e.data);';
        const url = URL.createObjectURL(new Blob([quelle], { type: 'text/javascript' }));
        try { worker = new Worker(url); } finally { URL.revokeObjectURL(url); }
        const meiner = worker;
        worker.onmessage = e => { if (worker === meiner) hoere(e.data); };
        worker.onerror = e => { if (worker === meiner) hoere({ was: 'fehler', text: e.message || 'worker error' }); };
        const flaeche = canvas.transferControlToOffscreen();
        worker.postMessage({ canvas: flaeche }, [flaeche]);
      } catch (err) {
        return hoere({ was: 'fehler', text: String(err?.message || err) });
      }
      let timer = 0;
      const signal = ac.signal;
      window.addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(() => { if (!signal.aborted) passeAn(); }, 300); }, { signal });
      passeAn();
      box.appendChild(canvas);
    }
    function haengeAb() {
      raeume();
      ac?.abort(); ac = null;
      worker?.terminate(); worker = null;
      canvas?.remove(); canvas = null;
      box = null;
      mass = '';
    }
    function vergiss() {
      ladeNr++;
      bereit?.bitmap.close?.();
      bereit = null;
    }
    function stoppe() { haengeAb(); vergiss(); }
    function anwenden(ziel = backgroundLayer.bgContainer()) {
      if (!gewaehlt()) return stoppe();
      if (!ziel) return haengeAb();
      if (box === ziel && canvas?.parentElement === ziel) return;
      haengeAb();
      baue(ziel);
    }
    function merke(src, kat) {
      vergiss();
      if (!src || !gewaehlt() || !worker || privacy.sperre(kat)) return;
      const meine = ladeNr;
      const passend = async bitmap => {
        const gross = Math.max(bitmap.width, bitmap.height);
        if (!(gross > 4096)) return bitmap;
        const klein = await createImageBitmap(bitmap, { resizeWidth: Math.max(1, Math.round(bitmap.width * 4096 / gross)), resizeHeight: Math.max(1, Math.round(bitmap.height * 4096 / gross)), resizeQuality: 'medium' });
        bitmap.close?.();
        return klein;
      };
      fetch(src).then(a => a.blob()).then(b => createImageBitmap(b)).then(passend).then(bitmap => {
        if (meine !== ladeNr || privacy.sperre(kat)) return bitmap.close?.();
        bereit = { src, kat, bitmap };
      }).catch(err => console.warn('[DynamicBackgrounds] The image could not be prepared for the smoke transition:', err));
    }
    function beginne(alt, dauerMs) {
      if (!worker || !box || !alt || !gewaehlt() || !(dauerMs > 0) || bereit?.src !== alt || document.visibilityState !== 'visible' || privacy.sperre(bereit.kat)) return halt();
      const { bitmap, kat } = bereit;
      bereit = null;
      const werte = backgroundStage.aktiveWerte();
      raeume();
      passeAn();
      laufKat = kat ?? FALLBACK_CATEGORY;
      box.setAttribute('data-rauch', 'wartet');
      let dunkel = abdunklung(werte.dunkel);
      folge = setInterval(() => { const d = abdunklung(werte.dunkel); if (d !== dunkel) worker?.postMessage({ dunkel: dunkel = d }); }, 50);
      worker.postMessage({ nr: ++nr, beginne: { bild: bitmap, dauer: dauerMs / 1000, dunkel, x: werte.x, y: werte.y } }, [bitmap]);
      anlauf = setTimeout(halt, Math.min(ANLAUF_MS, dauerMs));
    }
    function halt() {
      if (laufKat === null) return;
      nr++;
      raeume();
      worker?.postMessage({ halt: true });
    }
    function saeubere() {
      if (laufKat !== null && privacy.sperre(laufKat)) halt();
      if (bereit && privacy.sperre(bereit.kat)) vergiss();
    }
    function leere() { halt(); vergiss(); }
    return { anwenden, merke, beginne, saeubere, leere, haengeAb, stoppe, stand: () => ({ bereit: bereit?.src ?? null, laufKat, box: !!box }) };
  }();

  // Jede Scherbe hält eine Kopie des Bildes, deshalb räumt das Verbergen sie mit ab.
  const scherben = function () {
    const laeufe = new Set();
    function raeume(lauf) {
      clearTimeout(lauf.timer);
      lauf.wurzel.remove();
      laeufe.delete(lauf);
      if (!laeufe.size) lauf.box.removeAttribute('data-scherben');
    }
    function beginne(box, bild, kat, dauerMs, werte) {
      if (!box || !bild || !(dauerMs > 0) || prefersReducedMotion() || document.visibilityState !== 'visible') return false;
      const b = box.clientWidth, h = box.clientHeight;
      if (!b || !h) return false;
      const wurzel = document.createElement('div');
      wurzel.className = 'DynamicBackgrounds-scherben';
      wurzel.setAttribute('aria-hidden', 'true');
      setzeBildStil(wurzel, werte);
      wurzel.style.setProperty('--bm-sch-bild', bild);
      let ende = 0;
      for (const s of scherbenPlan(b, h, Math.floor(Math.random() * 1e9))) {
        const el = document.createElement('div'), kind = document.createElement('i'), beginn = Math.round(s.beginn * dauerMs), lang = Math.round(s.dauer * dauerMs);
        el.className = 'DynamicBackgrounds-scherbe';
        el.style.cssText = 'left:' + s.x + 'px;top:' + s.y + 'px;width:' + s.w + 'px;height:' + s.h + 'px;clip-path:polygon(' + s.pts.map(p => p[0] + 'px ' + p[1] + 'px').join(',') + ');transform-origin:' + s.ox + 'px ' + s.oy + 'px;--dx:' + s.dx + 'px;--dy:' + s.dy + 'px;--dr:' + s.dr + 'deg;--dt:' + lang + 'ms;--dl:' + beginn + 'ms';
        kind.style.cssText = 'left:' + (-s.x) + 'px;top:' + (-s.y) + 'px;width:' + b + 'px;height:' + h + 'px';
        el.appendChild(kind);
        wurzel.appendChild(el);
        ende = Math.max(ende, beginn + lang);
      }
      box.setAttribute('data-scherben', '');
      box.appendChild(wurzel);
      const lauf = { wurzel, box, kat: kat ?? FALLBACK_CATEGORY, timer: 0 };
      lauf.timer = setTimeout(() => raeume(lauf), ende + 150);
      laeufe.add(lauf);
      return true;
    }
    return {
      beginne,
      saeubere() { for (const l of [...laeufe]) if (privacy.sperre(l.kat)) raeume(l); },
      leere() { for (const l of [...laeufe]) raeume(l); },
      anzahl: () => laeufe.size
    };
  }();

  function baueRauch(signal, beiVerlust, klasse = 'DynamicBackgrounds-atmoCanvas', nachFenster = true, motor = rauchMotor) {
    const canvas = document.createElement('canvas');
    canvas.className = klasse;
    let sende, worker;
    function hoere(text) {
      if (signal.aborted) return;
      if (text === 'verloren') return beiVerlust();
      console.warn('[DynamicBackgrounds] Smoke cannot be drawn: ' + (text === 'unmoeglich' ? 'WebGL 2 is not available.' : text));
    }
    try {
      const quelle = 'const befehl=(' + rauchLaeufer + ')(' + motor + ',f=>requestAnimationFrame(f),i=>cancelAnimationFrame(i),t=>postMessage(t));onmessage=e=>befehl(e.data);';
      const url = URL.createObjectURL(new Blob([quelle], { type: 'text/javascript' }));
      try { worker = new Worker(url); } finally { URL.revokeObjectURL(url); }
      const flaeche = canvas.transferControlToOffscreen();
      worker.onmessage = e => hoere(e.data);
      worker.onerror = e => hoere(e.message || 'worker error');
      worker.postMessage({ canvas: flaeche }, [flaeche]);
      signal.addEventListener('abort', () => worker.terminate());
      sende = m => worker.postMessage(m);
    } catch (err) {
      worker?.terminate();
      console.warn('[DynamicBackgrounds] Smoke runs without a worker:', err);
      sende = rauchLaeufer(motor, f => requestAnimationFrame(f), i => cancelAnimationFrame(i), hoere);
      sende({ canvas });
      signal.addEventListener('abort', () => sende({ ende: true }));
    }
    if (!nachFenster) return { canvas, sende };
    const ruhig = prefersReducedMotion();
    function passeAn() {
      const iw = window.innerWidth || 1920, ih = window.innerHeight || 1080, f = Math.min(1, 1600 / iw);
      sende({ b: Math.max(1, Math.round(iw * f)), h: Math.max(1, Math.round(ih * f)), standbild: ruhig });
    }
    let timer = 0;
    window.addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(() => { if (!signal.aborted) passeAn(); }, 200); }, { signal });
    passeAn();
    return { canvas, sende: m => sende(ruhig ? { ...m, pause: true } : m) };
  }

  const atmosphaere = function () {
    let wurzel = null, frei = null, ac = null, art = 'none', rauch = null;
    const wahl = () => {
      const a = runtime.settings?.transition?.atmosphere;
      return Object.hasOwn(atmosphereTypes, a) ? a : 'none';
    };
    function melde() {
      if (!wurzel) return;
      const pause = atmospherePausiert({
        sichtbar: document.visibilityState === 'visible',
        fokus: document.hasFocus(),
        pauseOhneFokus: runtime.settings?.atmospherePause === true
      });
      wurzel.toggleAttribute('data-paused', pause);
      rauch?.sende({ pause });
    }
    function setzeWerte() {
      const t = runtime.settings?.transition || {};
      zeigeWert('strength', t.atmosphereStrength);
      zeigeWert('speed', t.atmosphereSpeed);
    }
    function zeigeWert(was, wert) {
      if (!wurzel) return;
      const g = ATMOSPHERE_GRENZEN[was];
      const v = begrenzeZahl(wert, g.min, g.max, g.standard);
      if (was === 'strength') wurzel.style.setProperty('--bm-atmo-st', String(v / 100));
      else wurzel.style.setProperty('--bm-atmo-f', String(100 / v));
      rauch?.sende(was === 'strength' ? { staerke: v / 100 } : { tempo: v / 100 });
    }
    function baue() {
      wurzel = document.createElement('div');
      wurzel.className = 'DynamicBackgrounds-atmo';
      wurzel.setAttribute('data-atmo', art);
      wurzel.setAttribute('aria-hidden', 'true');
      if (art === 'blossoms') {
        for (const p of bluetenPlan(BLUETEN_ANZAHL, 7)) {
          const el = document.createElement('div');
          el.className = 'DynamicBackgrounds-petal';
          el.style.cssText = '--x:' + p.x + '%;--y0:' + p.y0 + '%;--s:' + p.s + 'px;--d:' + p.d + 's;--v:' + p.v + 's;--sw:' + p.sw + 'vw;--rot:' + p.rot + 'deg;--flip:' + p.flip + 'deg;--o:' + p.o + ';background-image:var(--bm-tex-blatt' + p.bild + ')';
          wurzel.appendChild(el);
        }
      } else {
        for (let i = 1; i <= ATMOSPHERE_EBENEN[art]; i++) {
          const el = document.createElement('div');
          el.className = 'DynamicBackgrounds-atmoLayer l' + i;
          wurzel.appendChild(el);
        }
        for (const e of atmoElemente(art)) {
          const el = document.createElement('div');
          el.className = 'DynamicBackgrounds-mote';
          el.style.cssText = e.stil;
          for (const k of e.kinder) { const kind = document.createElement('div'); kind.className = k; el.appendChild(kind); }
          wurzel.appendChild(el);
        }
      }
      ac = new AbortController();
      const opt = { signal: ac.signal };
      if (art === 'smoke') {
        const meins = ac;
        rauch = baueRauch(ac.signal, () => setTimeout(() => { if (ac === meins) { haengeAb(); anwenden(); } }, 5000));
        wurzel.appendChild(rauch.canvas);
      }
      document.addEventListener('visibilitychange', melde, opt);
      window.addEventListener('focus', melde, opt);
      window.addEventListener('blur', melde, opt);
    }
    function haengeAb() {
      ac?.abort(); ac = null;
      rauch = null;
      wurzel?.remove(); wurzel = null;
    }
    function stoppe() {
      haengeAb();
      frei?.(); frei = null;
      art = 'none';
    }
    function anwenden(box = backgroundLayer.bgContainer()) {
      const neu = wahl();
      if (neu === 'none') return stoppe();
      if (!box?.parentElement) return haengeAb();
      if (neu !== art) {
        stoppe();
        art = neu;
        frei = art === 'smoke' ? null : texturen.nimm(ATMOSPHERE_TEXTUREN[art]);
      }
      if (!wurzel) baue();
      if (wurzel.parentElement !== box.parentElement) box.after(wurzel);
      setzeWerte();
      melde();
    }
    return { anwenden, stoppe, haengeAb, zeigeWert, aktiv: () => !!wurzel };
  }();

  const parallax = function () {
    let ac = null, box = null, raf = 0, nx = 0, ny = 0, staerke = 0;
    function schreibe() {
      raf = 0;
      if (!box) return;
      const v = parallaxVersatz(staerke, nx, ny);
      box.style.translate = (v.dx * 100).toFixed(3) + '% ' + (v.dy * 100).toFixed(3) + '%';
      box.style.scale = v.skala.toFixed(5);
    }
    function plane() { if (!raf) raf = requestAnimationFrame(schreibe); }
    function beiMaus(e) {
      nx = e.clientX / (window.innerWidth || 1) * 2 - 1;
      ny = e.clientY / (window.innerHeight || 1) * 2 - 1;
      plane();
    }
    function zurMitte() { nx = 0; ny = 0; plane(); }
    function stoppe() {
      ac?.abort(); ac = null;
      if (raf) cancelAnimationFrame(raf);
      raf = 0; nx = 0; ny = 0;
      if (box) {
        box.style.removeProperty('translate');
        box.style.removeProperty('scale');
        box.removeAttribute('data-parallax');
      }
      box = null;
    }
    function anwenden(wert = runtime.settings?.adjustment?.parallax) {
      const s = begrenzeAnpassung('parallax', wert) ?? 0;
      const neu = backgroundLayer.bgContainer();
      if (!(s > 0) || prefersReducedMotion() || !neu) return stoppe();
      if (box && box !== neu) stoppe();
      box = neu;
      staerke = s;
      box.setAttribute('data-parallax', '');
      if (!ac) {
        ac = new AbortController();
        window.addEventListener('mousemove', beiMaus, { passive: true, signal: ac.signal });
        window.addEventListener('blur', zurMitte, { signal: ac.signal });
        document.documentElement.addEventListener('mouseleave', zurMitte, { signal: ac.signal });
      }
      schreibe();
    }
    return { setze: anwenden, anwenden, stoppe, aktiv: () => !!ac };
  }();

  function tintenStart(ebene, b, h) {
    if (!ebene) return;
    const st = ebene.style;
    st.transition = 'none';
    tintenPlan(Math.floor(Math.random() * 1e9)).forEach((p, i) => {
      st.setProperty('--bm-ink' + (i + 1), '0px');
      st.setProperty('--bm-ix' + (i + 1), Math.round(p.x * b) + 'px');
      st.setProperty('--bm-iy' + (i + 1), Math.round(p.y * h) + 'px');
    });
    void ebene.offsetWidth;
    st.transition = '';
    for (let i = 1; i <= TINTE_FLECKEN; i++) st.removeProperty('--bm-ink' + i);
  }

  // Stilabgleich im geschlossenen Zustand erzwingen, sonst startet der Browser kein Wachstum.
  let herzZu = null;
  function herzStart(ebene) {
    if (!ebene) return;
    herzZu ??= herzBeschnitt().zu;
    ebene.style.transition = 'none';
    ebene.style.clipPath = herzZu;
    void ebene.offsetWidth;
    ebene.style.transition = '';
    ebene.style.clipPath = '';
  }

  function setFxFlags() {
    const bgContainer = backgroundStage.container();
    if (!bgContainer) return;
    const s = bgContainer.style;
    const zahl = (name, standard) => {
      const v = parseFloat(s.getPropertyValue(name));
      return Number.isNaN(v) ? standard : v;
    };
    const hatFilter = zahl('--dynbg-grayscale', 0) !== 0
      || zahl('--dynbg-saturation', 100) !== 100
      || zahl('--dynbg-contrast', 100) !== 100;
    bgContainer.toggleAttribute('data-fx', hatFilter);
    bgContainer.toggleAttribute('data-blur', zahl('--dynbg-blur', 0) > 0);
  }

  const themeOverride = (() => {
    const STYLE_ID = 'DynamicBackgrounds-background';
    const COLLECT_MS = 200;
    const HINTS = [['background', 'bg', 'wallpaper', 'backdrop'], ['image', 'img']];

    let themes = null;
    let shown = null;
    let cleared = false;
    let observer = null;
    let showTimer = null;
    let changeTimer = null;
    let written = false;

    const enabled = () => Boolean(runtime.settings.overwriteCSS);
    const hidden = (image) => privacy.sperre(image.category ?? FALLBACK_CATEGORY);

    function collect(rules, found) {
      for (const rule of rules) {
        if (rule.selectorText && rule.style) {
          for (const name of rule.style) {
            if (!name.startsWith('--') || found.has(name)) continue;
            if (rule.style.getPropertyValue(name).trim().startsWith('url')) {
              found.set(name, rule.selectorText);
            }
          }
        }
        if (rule.cssRules) collect(rule.cssRules, found);
      }
    }

    function choose(found) {
      const names = [...found.keys()];
      if (names.length === 1) return names[0];
      for (const hints of HINTS) {
        const match = names.find((name) => hints.some((hint) => name.toLowerCase().includes(hint)));
        if (match) return match;
      }
      return null;
    }

    function read() {
      const sheets = [...document.styleSheets];
      const result = [];
      for (const element of document.querySelectorAll('bd-head bd-themes style')) {
        const sheet = sheets.find((entry) => entry.ownerNode === element);
        if (!sheet) continue;
        const found = new Map();
        try {
          collect(sheet.cssRules, found);
        } catch (error) {
          console.warn('[DynamicBackgrounds] Could not read a theme stylesheet, skipping it.', error);
          continue;
        }
        const name = choose(found);
        if (name) result.push({ selector: found.get(name), name });
      }
      return result;
    }

    function restore() {
      if (!written) return;
      DOM.removeStyle(STYLE_ID);
      written = false;
    }

    function cancelShow() {
      clearTimeout(showTimer);
      showTimer = null;
    }

    function currentImage() {
      if (shown || cleared) return shown;
      return runtime._cachedImages?.find((entry) => entry.selected) ?? null;
    }

    function apply() {
      const image = currentImage();
      // Die Sperre erst beim Schreiben prüfen, sie kann sich während der Wartezeit ändern.
      if (!enabled() || !image?.src || hidden(image) || !themes?.length) {
        restore();
        return;
      }
      const src = String(image.src).replace(/['\\\n\r\f]/g, (c) => `\\${c.charCodeAt(0).toString(16)} `);
      const css = themes
        .map(({ selector, name }) => `${selector} {${name}: url('${src}') !important;}`)
        .join('\n');
      DOM.addStyle(STYLE_ID, css);
      written = true;
    }

    function refresh() {
      cancelShow();
      themes = read();
      apply();
    }

    function show(src, category) {
      const first = !shown;
      shown = { src, category };
      cleared = false;
      cancelShow();
      if (!enabled()) return;
      themes ??= read();
      if (first && !hidden(shown)) {
        showTimer = setTimeout(() => {
          showTimer = null;
          apply();
        }, backgroundStage.duration());
      } else {
        apply();
      }
    }

    function onThemeChange() {
      clearTimeout(changeTimer);
      changeTimer = setTimeout(() => {
        changeTimer = null;
        themes = read();
        if (showTimer === null) apply();
      }, COLLECT_MS);
    }

    function start() {
      if (observer) return;
      const target = document.querySelector('bd-head bd-themes');
      if (!target) {
        console.warn('[DynamicBackgrounds] Theme container not found, theme changes are not watched.');
        return;
      }
      observer = new MutationObserver(onThemeChange);
      observer.observe(target, { childList: true, subtree: true, characterData: true, attributes: true });
    }

    function stop() {
      observer?.disconnect();
      observer = null;
      clearTimeout(changeTimer);
      changeTimer = null;
      cancelShow();
      themes = null;
      restore();
    }

    function clear() {
      cancelShow();
      shown = null;
      cleared = true;
      restore();
    }

    return { start, stop, refresh, show, clear };
  })();

  const backgroundStage = (() => {
    const NEEDLE = '"disable-adaptive-theme":';
    const FADE_MARGIN = 80;
    const layerBild = new WeakMap();
    const helligkeiten = new WeakMap();

    let container = null;
    let current = { src: '', category: null };
    let bildInMessung = null;
    let held = false;
    let fadeTimer = null;
    let restoreTimer = null;
    let unpatch = null;
    const heldLayers = new Set();

    const duration = () => {
      const { enabled, duration: ms } = runtime.settings.transition;
      return enabled ? ms : 0;
    };

    const activeDuration = () => (held || restoreTimer !== null ? 0 : duration());

    const applyDuration = () => {
      container?.style.setProperty('--dynbg-transition-duration', `${activeDuration()}ms`);
    };

    const layers = () => [container.children[0], container.children[1]];
    const aktiveEbene = () => container && layers().find(layer => layer.classList.contains('active'));

    const imageValue = (src) => {
      const shade = 'rgba(0, 0, 0, var(--dynbg-photo-dimming, var(--dynbg-layer-dimming, var(--dynbg-dimming, 0))))';
      const url = String(src).replace(/["\\]/g, '\\$&').replace(/\r\n?|\n|\f/g, '\\a ');
      return `linear-gradient(${shade}, ${shade}), url("${url}")`;
    };

    const werteFuer = bild => {
      const adjustment = { ...runtime.settings?.adjustment };
      for (const key of BILD_REGLER) {
        const wert = parseFloat(container?.style.getPropertyValue(ANPASSUNGEN[key].variable));
        if (Number.isFinite(wert)) adjustment[key] = wert;
      }
      const gemessen = helligkeiten.get(bild?.image);
      return bildWerte(gemessen == null ? bild : { ...bild, hell: gemessen }, { adjustment });
    };

    const aktiveWerte = () => layerBild.get(aktiveEbene())?.werte ?? werteFuer(null);

    function aktualisiereBild(bild) {
      if (bild && current.bild?.id !== bild.id) return;
      if (bild) current.bild = bild;
      const layer = aktiveEbene();
      if (!current.src || layerBild.get(layer) !== current || privacy.sperre(current.category)) return;
      current.werte = werteFuer(current.bild);
      setzeBildStil(layer, current.werte);
      if (bild) glut.passeAn();
      messeBild();
    }

    function messeBild() {
      const bild = current.bild, datei = bild?.image;
      if (!container || !current.src || runtime.settings.adjustment.autoDimming !== true || privacy.sperre(current.category) ||
          imBereich(bild?.dunkel, 1) || imBereich(bild?.hell, 1) ||
          !(datei instanceof Blob) || bildInMessung || helligkeiten.has(datei)) return;
      bildInMessung = datei;
      bildHelligkeit(datei).catch(() => null).then(hell => {
        helligkeiten.set(datei, hell);
        bildInMessung = null;
        if (current.bild?.image === datei && runtime.settings.adjustment.autoDimming === true) aktualisiereBild();
        else messeBild();
      });
    }

    const fillLayer = (layer, ansicht) => {
      ansicht.werte = werteFuer(ansicht.bild);
      setzeBildStil(layer, ansicht.werte);
      layer.style.backgroundImage = imageValue(ansicht.src);
      layerBild.set(layer, ansicht);
    };

    const emptyLayer = layer => {
      layer.style.backgroundImage = '';
      layer.classList.remove('active');
      layer.style.removeProperty('--dynbg-layer-x');
      layer.style.removeProperty('--dynbg-layer-y');
      layer.style.removeProperty('--dynbg-layer-dimming');
      layerBild.delete(layer);
    };

    const stopRestore = () => {
      clearTimeout(restoreTimer);
      restoreTimer = null;
    };

    const stopFade = () => {
      clearTimeout(fadeTimer);
      fadeTimer = null;
      container?.removeAttribute('data-fading');
    };

    const dropHeld = (locked = () => true) => {
      for (const copy of heldLayers) {
        if (!locked(copy)) continue;
        copy.remove();
        heldLayers.delete(copy);
      }
    };

    const holdLayer = layer => {
      const copy = layer.cloneNode(false);
      const { transform, opacity } = getComputedStyle(layer);
      copy.classList.remove('active');
      Object.assign(copy.style, { transform, opacity, transition: 'none', zIndex: '-1' });
      const ansicht = layerBild.get(layer);
      if (ansicht) layerBild.set(copy, ansicht);
      heldLayers.add(copy);
      container.appendChild(copy);
    };

    const prepareSmoke = () => {
      if (!container) return;
      bildRauch.anwenden(container);
      const { src, category } = current;
      if (src && bildRauch.stand().bereit !== src) bildRauch.merke(src, category);
    };

    const applyValues = () => {
      for (const [key, { variable, einheit }] of Object.entries(ANPASSUNGEN)) {
        const value = runtime.settings.adjustment[key];
        if (key === 'parallax' || value === undefined) continue;
        container.style.setProperty(variable, `${value}${einheit ?? ''}`);
      }
      const { type, ambient } = runtime.settings.transition;
      container.setAttribute('data-transition', type || 'fade');
      container.setAttribute('data-ambient', ambient || 'none');
      applyDuration();
    };

    const attach = node => {
      container = node;
      if (current.src && privacy.sperre(current.category)) {
        current = { src: '', category: null };
        verwerfeAccents();
        themeOverride.clear();
      }
      const { src, category } = current;
      // Bild vor allem anderen setzen: Sobald der Stil berechnet ist, würde es eingeblendet.
      if (src) {
        const [first] = layers();
        fillLayer(first, current);
        first.classList.add('active');
      }
      applyValues();
      applyAmbientSpeed(runtime.settings.transition.ambientSpeed);
      setFxFlags();
      uebergangsTextur.anwenden();
      prepareSmoke();
      if (src) {
        glut.zeige(src, 0);
        messeBild();
      }
      atmosphaere.anwenden(container);
      parallax.anwenden();
    };

    const detach = node => {
      if (!container || node !== container) return;
      stopFade();
      dropHeld();
      stopRestore();
      parallax.stoppe();
      bildRauch.haengeAb();
      scherben.leere();
      glut.haengeAb();
      atmosphaere.haengeAb();
      container = null;
    };

    const Stage = () => {
      const ref = useRef(null);
      useLayoutEffect(() => {
        const node = ref.current;
        attach(node);
        return () => detach(node);
      }, []);
      // Lewdelle Theme erkennt das Plugin an dieser Klasse, ein neuer Name muss auch ins Theme.
      return jsx(
        'div',
        { ref, className: 'DynamicBackgrounds-bgContainer' },
        jsx('div', { className: 'DynamicBackgrounds-bg' }),
        jsx('div', { className: 'DynamicBackgrounds-bg' })
      );
    };

    const paint = (src, category, previous, ms, profilwechsel = false) => {
      const fresh = src !== previous;
      const type = container.getAttribute('data-transition');
      const width = container.clientWidth;
      const height = container.clientHeight;
      const sized = width > 0 && height > 0;
      const hidden = document.hidden;
      const [first, second] = layers();
      const active = [first, second].find(layer => layer.classList.contains('active'));

      if (sized && type === 'heart') {
        container.style.setProperty('--bm-herz-r', `${herzEndgroesse(width, height)}px`);
      }
      if (fresh || (profilwechsel && ms > 0)) bildRauch.beginne(previous, ms);
      if (sized && type === 'pixel') {
        container.style.setProperty('--bm-px-t', `${pixelTexel(width, height)}px`);
      }
      if (sized && type === 'shatter' && (fresh || (profilwechsel && ms > 0)) && previous && active) {
        const ansicht = layerBild.get(active);
        if (ansicht) scherben.beginne(container, active.style.backgroundImage, ansicht.category, ms, ansicht.werte);
      }

      const slides = !hidden && ms > 0 && (type === 'slide' || type === 'slideup');
      const interrupted = slides && fadeTimer !== null && Boolean(active);
      if (interrupted) holdLayer(active === first ? second : first);
      else dropHeld();

      stopFade();
      if (hidden) {
        const target = active ?? first;
        fillLayer(target, current);
        target.classList.add('active');
      } else {
        const next = active === first ? second : first;
        if (ms > 0) container.setAttribute('data-fading', '');
        if (sized && type === 'heart') herzStart(next);
        if (sized && type === 'ink') tintenStart(next, width, height);
        fillLayer(next, current);
        if (interrupted) next.style.transition = 'none';
        next.removeAttribute('data-raus');
        // Erzwingt den Ausgangsstil, ohne ihn gäbe es keinen Übergang.
        void next.offsetWidth;
        if (interrupted) next.style.transition = '';
        active?.setAttribute('data-raus', '');
        active?.classList.remove('active');
        next.classList.add('active');
        if (ms > 0) fadeTimer = setTimeout(() => { stopFade(); dropHeld(); }, ms + FADE_MARGIN);
      }

      if (fresh) glut.zeige(src, ms);
      else glut.passeAn();
      messeBild();
      if (ms > 0 && bildRauch.stand().bereit !== src) bildRauch.merke(src, category);
    };

    const show = (src, category = FALLBACK_CATEGORY, options = {}) => {
      category ??= FALLBACK_CATEGORY;
      if (!src || privacy.sperre(category)) return;
      const previous = current.src;
      current = { src, category, bild: options.bild };
      publishAccents(src);

      if (container) {
        stopRestore();
        const ms = options.sofort || held ? 0 : duration();
        container.style.setProperty('--dynbg-transition-duration', `${ms}ms`);
        paint(src, category, previous, ms);
        // Der Timer allein genügt nicht: Hängt der Renderer, wäre die Dauer 0 nie berechnet.
        if (options.sofort) void container.offsetWidth;
        if (options.sofort && !held) {
          restoreTimer = setTimeout(() => {
            restoreTimer = null;
            if (held) return;
            applyDuration();
            prepareSmoke();
          }, FADE_MARGIN);
        }
      }
      themeOverride.show(src, category);
    };

    function profilAnwenden() {
      if (!container) return;
      clearTimeout(anpassenTimer);
      container.removeAttribute('data-adjusting');
      applyValues();
      applyAmbientSpeed(runtime.settings.transition.ambientSpeed);
      setFxFlags();
      uebergangsTextur.anwenden();
      prepareSmoke();
      if (current.src && !privacy.sperre(current.category)) {
        // Keep the outgoing layer's focus and dimming while the new layer comes in.
        const vorher = current;
        current = { ...vorher };
        paint(current.src, current.category, vorher.src, prefersReducedMotion() ? 0 : activeDuration(), true);
      }
      atmosphaere.anwenden(container);
      parallax.anwenden();
    }

    const remove = () => {
      current = { src: '', category: null };
      stopRestore();
      stopFade();
      dropHeld();
      if (container) layers().forEach(emptyLayer);
      applyDuration();
      bildRauch.leere();
      scherben.leere();
      glut.leere();
      verwerfeAccents();
      themeOverride.clear();
    };

    const clearLocked = () => {
      if (container) {
        for (const layer of layers()) {
          const ansicht = layerBild.get(layer);
          if (ansicht && privacy.sperre(ansicht.category)) emptyLayer(layer);
        }
        dropHeld(copy => privacy.sperre(layerBild.get(copy)?.category));
      }
      if (current.src && privacy.sperre(current.category)) current = { src: '', category: null };
      bildRauch.saeubere();
      scherben.saeubere();
    };

    const holdDuration = hold => {
      held = hold;
      applyDuration();
    };

    const rerender = () => rerenderArea(`.${runtime.baseLayer.bg}`);

    const install = () => {
      const module = Webpack.getBySource(NEEDLE);
      const key = module && Object.keys(module).find(name =>
        typeof module[name] === 'function' && module[name].toString().includes(NEEDLE));
      if (!key) {
        const message = '[DynamicBackgrounds] Could not find the place to insert the background layer.';
        console.error(message);
        throw new Error(message);
      }
      unpatch?.();
      unpatch = Patcher.after(meta.slug, module, key, (_, args, result) => {
        const child = result?.props?.children;
        if (child?.props?.className?.split(' ').includes(runtime.baseLayer.bg)) {
          child.props.children = jsx(Stage);
        }
      });
      rerender();
    };

    const destroy = () => {
      const patched = unpatch !== null;
      unpatch?.();
      unpatch = null;
      detach(container);
      stopRestore();
      current = { src: '', category: null };
      held = false;
      themeOverride.clear();
      if (patched) rerender();
    };

    return {
      install,
      destroy,
      show,
      remove,
      container: () => container,
      currentSrc: () => current.src,
      currentCategory: () => current.category,
      currentView: () => current,
      aktiveWerte,
      aktualisiereBild,
      clearLocked,
      holdDuration,
      applyDuration,
      profilAnwenden,
      duration,
      prepareSmoke
    };
  })();

  const backgroundLayer = function () {
    let previewBackup = null;

    function previewImage(src, kat, bild) {
      if (!src || src === backgroundStage.currentSrc()) return;
      if (privacy.sperre(kat)) return;
      if (previewBackup === null) {
        previewBackup = backgroundStage.currentView();
        backgroundStage.holdDuration(true);
        try { slideshowClock.pause(); } catch (err) {}
      }
      backgroundStage.show(src, kat, { bild });
    }

    function restoreAfterPreview() {
      backgroundStage.holdDuration(false);
      backgroundStage.prepareSmoke();
      try { slideshowClock.resume(); } catch (err) {}
    }

    function endPreview() {
      if (previewBackup === null) return;
      const { src, category, bild } = previewBackup;
      previewBackup = null;
      if (!src || privacy.sperre(category)) leere(); else backgroundStage.show(src, category, { bild });
      restoreAfterPreview();
    }

    function commitPreview() {
      if (previewBackup === null) return;
      previewBackup = null;
      restoreAfterPreview();
    }

    function aktualisiereBild(bild) {
      if (previewBackup?.bild?.id === bild.id) previewBackup.bild = bild;
      backgroundStage.aktualisiereBild(bild);
    }

    function leere() {
      const warVorschau = previewBackup !== null;
      previewBackup = null;
      if (warVorschau) backgroundStage.holdDuration(false);
      backgroundStage.remove();
      if (warVorschau) { try { slideshowClock.resume(); } catch (err) {} }
    }

    function destroy() {
      previewBackup = null;
      backgroundStage.holdDuration(false);
      backgroundStage.destroy();
    }

    return {
      create: backgroundStage.install, setImage: backgroundStage.show, removeImage: leere, destroy,
      bereiteRauchVor: backgroundStage.prepareSmoke, bgContainer: backgroundStage.container,
      setProperty: themeOverride.refresh, previewImage, endPreview, commitPreview, aktualisiereBild, setFxFlags, leere,
      saeubere: backgroundStage.clearLocked, gezeigteKategorie: backgroundStage.currentCategory,
      zeigtBild: () => !!backgroundStage.currentSrc()
    }
  }();

  // Discords CSP blockt fetch(), BdApi.Net.fetch geht daran vorbei.

  const UPDATE_VERZOEGERUNG = 8000;
  let updateTimer = null;
  let nachFehlstart = false;
  let updateLaeuft = false;

  function versionAus(text) {
    const kopf = /^\uFEFF?\/\*\*([\s\S]*?)\*\//.exec(text)?.[1];
    if (!kopf) return null;
    const namen = [...kopf.matchAll(/^[ \t]*\*[ \t]+@name\b([^\r\n]*)/gm)];
    const versionen = [...kopf.matchAll(/^[ \t]*\*[ \t]+@version\b([^\r\n]*)/gm)];
    if (namen.length !== 1 || namen[0][1].trim() !== DB_NAME || versionen.length !== 1) return null;
    const version = versionen[0][1].trim();
    return /^(?:0|[1-9]\d*)(?:\.(?:0|[1-9]\d*)){2}$/.test(version)
      && version.split('.').every(n => Number.isSafeInteger(Number(n))) ? version : null;
  }

  function istNeuer(fern, lokal) {
    const teile = v => String(v ?? '').split('.').map(n => parseInt(n, 10) || 0);
    const a = teile(fern);
    const b = teile(lokal);
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      const x = a[i] ?? 0;
      const y = b[i] ?? 0;
      if (x !== y) return x > y;
    }
    return false;
  }

  async function installiereUpdate(inhalt) {
    const fs = require('fs');
    const path = require('path');
    if (path.basename(meta.filename) !== meta.filename || !meta.filename.endsWith('.plugin.js')) {
      throw new Error('Invalid plugin filename');
    }
    const ziel = path.join(BdApi.Plugins.folder, meta.filename);
    const temp = ziel + '.' + crypto.randomUUID();
    const updateDatei = temp + '.update.tmp';
    const backupDatei = temp + '.backup.tmp';
    const aufruf = (fn, ...args) => new Promise((ok, fehler) => fn(...args, (err, res) => err ? fehler(err) : ok(res)));
    const lesen = datei => aufruf(fs.readFile, datei, { encoding: null });
    const gleich = (a, b) => a.length === b.length && a.every((byte, i) => byte === b[i]);
    let updateOffen = false;
    let backupOffen = false;
    try {
      const vorher = await lesen(ziel);
      const lokal = versionAus(new TextDecoder().decode(vorher));
      if (lokal !== meta.version) throw new Error('Installed plugin changed. Reload it before updating.');
      const backup = ziel + '.' + lokal + '.bak';

      updateOffen = true;
      await aufruf(fs.writeFile, updateDatei, inhalt, 'utf8');
      const geprueft = await aufruf(fs.readFile, updateDatei, 'utf8');
      if (geprueft !== inhalt) throw new Error('Incomplete staged update');

      backupOffen = true;
      await aufruf(fs.writeFile, backupDatei, vorher);
      if (!gleich(vorher, await lesen(backupDatei))) throw new Error('Incomplete staged backup');
      await aufruf(fs.rename, backupDatei, backup);
      backupOffen = false;
      const praefix = meta.filename + '.';
      const backupMuster = /^(?:0|[1-9]\d*)(?:\.(?:0|[1-9]\d*)){2}\.bak$/;
      let alteBackups = [];
      try {
        alteBackups = (await aufruf(fs.readdir, BdApi.Plugins.folder)).filter(datei =>
          datei !== path.basename(backup) && datei.startsWith(praefix) && backupMuster.test(datei.slice(praefix.length)));
      } catch (e) {
        console.warn('[DynamicBackgrounds] Could not list older update backups:', e);
      }
      if (!gleich(vorher, await lesen(ziel))) throw new Error('Installed plugin changed during the update');
      try {
        // BetterDiscord laedt bei change neu, bei rename entlaedt es nur.
        await aufruf(fs.writeFile, ziel, geprueft, 'utf8');
        if (await aufruf(fs.readFile, ziel, 'utf8') !== geprueft) throw new Error('Incomplete installed update');
      } catch (updateFehler) {
        try {
          const kopie = await lesen(backup);
          if (!gleich(vorher, kopie)) throw new Error('The saved backup differs from the original plugin');
          await aufruf(fs.writeFile, ziel, kopie);
          if (!gleich(kopie, await lesen(ziel))) throw new Error('Incomplete plugin restoration');
        } catch (backupFehler) {
          throw new AggregateError([updateFehler, backupFehler], 'Update and backup restoration failed: ' + backup);
        }
        throw updateFehler;
      }

      for (const datei of alteBackups) {
        try {
          await aufruf(fs.unlink, path.join(BdApi.Plugins.folder, datei));
        } catch (e) {
          console.warn('[DynamicBackgrounds] Could not remove older update backup ' + datei + ':', e);
        }
      }
    } finally {
      for (const datei of [updateOffen && updateDatei, backupOffen && backupDatei].filter(Boolean)) {
        try {
          await aufruf(fs.unlink, datei);
        } catch (e) {
          if (e?.code !== 'ENOENT' && !/^ENOENT\b/.test(e?.message || '')) {
            console.warn('[DynamicBackgrounds] Could not remove temporary update file:', e);
          }
        }
      }
    }
  }

  async function pruefeAufUpdates({ leise = true } = {}) {
    if (!meta.updateUrl || !meta.filename) return 0;

    let inhalt, fern;
    try {
      // Cache-Buster, raw.githubusercontent liefert sonst minutenlang die alte Fassung.
      const trenner = meta.updateUrl.includes('?') ? '&' : '?';
      const antwort = await BdApi.Net.fetch(meta.updateUrl + trenner + 't=' + Date.now(),
        { headers: { 'Cache-Control': 'no-cache' } });
      if (!antwort.ok) throw new Error('HTTP ' + antwort.status);

      inhalt = await antwort.text();
      fern = versionAus(inhalt);
      if (!fern || !/^module\.exports\s*=\s*meta\s*=>\s*\{/m.test(inhalt)) {
        throw new Error('Response is not a DynamicBackgrounds plugin');
      }
      if (istNeuer(fern, meta.version)) new Function('require', 'module', 'exports', '__filename', '__dirname', inhalt);
    } catch (e) {
      console.warn('[DynamicBackgrounds] Update check failed:', e.message);
      return 0;
    }

    if (!istNeuer(fern, meta.version)) {
      if (!leise) UI.showToast('Everything is up to date.', { type: 'success' });
      return 0;
    }

    UI.showNotice(meta.name + ' ' + fern + ' is available (installed: ' + meta.version + ').', {
      type: 'info',
      buttons: [{
        label: 'Update',
        onClick: async (schliessen) => {
          if (updateLaeuft) return;
          updateLaeuft = true;
          try {
            await installiereUpdate(inhalt);
            schliessen?.();
            UI.showToast(meta.name + ' updated to ' + fern + '.', { type: 'success' });
          } catch (e) {
            console.error('[DynamicBackgrounds] Update failed:', e);
            UI.showToast('Update failed - see console.', { type: 'error' });
          } finally {
            updateLaeuft = false;
          }
        }
      }]
    });
    return 1;
  }

  const lifecycle = (() => {
    const lazyRetryMs = 2000;
    let activeRun = null;

    const report = (message, error) => console.error(`[DynamicBackgrounds] ${message}`, error);

    const attempt = (label, action) => {
      try {
        return action();
      } catch (error) {
        report(`${label} failed`, error);
      }
    };

    const searchText = (text) => Webpack.getModule(Filters.byStrings(text), { searchExports: true });

    const defineLazy = (key, search) => {
      let value;
      let lastTry = -Infinity;
      Object.defineProperty(runtime, key, {
        configurable: true,
        enumerable: true,
        get() {
          if (value || Date.now() - lastTry < lazyRetryMs) return value;
          lastTry = Date.now();
          value = attempt(`Search for ${key}`, search);
          if (!value) console.warn(`[DynamicBackgrounds] Discord module not available yet: ${key}`);
          return value;
        },
      });
    };

    const findModules = () => {
      const missingRequired = [];
      const missingOptional = [];
      const find = (name, missing, search) => {
        const found = attempt(`Search for ${name}`, search);
        if (!found) missing.push(name);
        return found;
      };
      const required = (name, search) => find(name, missingRequired, search);
      const optional = (name, search) => find(name, missingOptional, search);

      runtime.baseLayer = required("baseLayer", () => Webpack.getByKeys("baseLayer", "bg"));
      runtime.nativeUI = {
        Popout: required("Popout", () => searchText("Unsupported animation config:")),
        Tooltip: required("Tooltip", () => searchText("this.renderTooltip()]")),
        FocusRing: required("FocusRing", () => searchText("FocusRing was given a focusTarget")),
      };
      runtime.toolbarClasses = optional("toolbarClasses", () => Webpack.getByKeys("iconWrapper", "toolbar"));
      runtime.scrollbar = optional("scrollbar", () => Webpack.getByKeys("thin"));
      runtime.markupStyles = optional("markupStyles", () => Webpack.getByKeys("markup"));
      runtime.layerContainerClass = optional("layerContainerClass",
        () => Webpack.getByKeys("layerContainer") || Webpack.getByKeys("trapClicks"));

      defineLazy("messagesPopoutClasses", () => Webpack.getByKeys("messagesPopout"));
      defineLazy("lazyCarousel", () => Object.values(
        Webpack.getBySource('"Media Viewer Modal"', "startingIndex") ?? {},
      ).find((entry) => typeof entry === "function"));

      if (missingOptional.length) {
        console.warn(`[DynamicBackgrounds] Missing Discord modules: ${missingOptional.join(", ")}`);
      }
      if (missingRequired.length) {
        throw new Error(`Missing required Discord modules: ${missingRequired.join(", ")}`);
      }
    };

    const showSelectedImage = () => {
      const selected = runtime._cachedImages?.find((image) => image.selected);
      if (!selected) return;
      const category = selected.category ?? FALLBACK_CATEGORY;
      if (privacy.sperre(category)) anzeigeAbgleichen();
      else backgroundLayer.setImage(selected.src, category, { bild: selected });
    };

    const startAchievements = async (run, nurLaden = false) => {
      try {
        await erfolge.starte(nurLaden);
        if (activeRun === run) erfolge.beiAenderung(() => glut.erneuere(true));
      } catch (error) {
        report("Achievements failed to start", error);
      }
    };

    const start = async (nachEinspielen = false) => {
      if (activeRun) return;
      const run = {};
      activeRun = run;
      const isCurrent = () => activeRun === run;

      try {
        const lauf = globalThis[VOLL_EINSPIELEN_LAUF];
        if (lauf && !nachEinspielen) {
          try { await lauf; } catch (error) { console.warn('[DynamicBackgrounds] Previous restore did not finish:', error); }
          if (!isCurrent()) return;
        }
        vollSchreibsperre = true;
        const offen = pruefeOffeneVollsicherung();
        if (offen) await offen;
        if (!isCurrent()) return;
        vollSchreibsperre = vollRecoveryFehlgeschlagen = false;
      } catch (error) {
        if (!isCurrent()) return;
        pluginLaeuft = false;
        activeRun = null;
        sperreNachVollFehler(error);
        return;
      }

      try {
        planeUpdatePruefung();
        schedulePatchNotes();
        const stand = ladeEinstellungen();
        runtime.settings = stand.settings;
        await ladeProfile(stand.standardOffen);
        if (!isCurrent() || vollSchreibsperre) return;
        ladeAblauf();
        findModules();
        addStyles();
        // Muss vor jedem Zeigen laufen, sonst erschiene eine verborgene Kategorie.
        privacy.start();
        pluginLaeuft = true;
        const loaded = await ladeSammlung(stand, isCurrent);
        if (!isCurrent()) return;
        if (loaded && nachEinspielen) {
          await startAchievements(run, true);
          if (!isCurrent()) return;
        }

        const hasLayer = attempt("Background layer", () => {
          backgroundLayer.create();
          return true;
        });
        if (hasLayer) applySurfaceTransparency();
        const { overwriteCSS, slideshow, addContextMenu } = runtime.settings;
        if (overwriteCSS) themeOverride.refresh();
        if (loaded) attempt("Showing the image", showSelectedImage);
        tasten.start();
        if (slideshow.enabled) slideshowClock.start();
        attempt("Achievement popup", () => erfolgePopup.start());
        const freigeschaltet = loaded && !nachEinspielen ? startAchievements(run) : null;
        // Rules check locked rewards, so they wait for the achievements.
        if (loaded) Promise.resolve(freigeschaltet).then(() => {
          if (!isCurrent()) return;
          steuerung.starte(stand.standardOffen);
          if (runtime.settings.addContextMenu) attempt("Server menu", () => serverMenue.enable());
        });
        if (ERFOLGE_ALLES_FREI) {
          UI.showToast("Test mode: every achievement reward is unlocked.", { type: "warning" });
        }
        if (overwriteCSS) themeOverride.start();
        if (addContextMenu) imageMenu.enable();
        toolbarButton.add();
      } catch (error) {
        if (!isCurrent()) return;
        report("Could not start", error);
        UI.showToast("Could not start DynamicBackgrounds", { type: "error" });
        nachFehlstart = true;
        BdApi.Plugins.disable(meta.id);
      }
    };

    // Reihenfolge nicht ändern: Merker, Patches, Leiste, zuletzt die Bildadressen.
    const stop = (nachEinspielen = false) => {
      activeRun = null;
      pluginLaeuft = false;
      rundeWartet = null;
      const steps = {
        updateCheck: () => stoppeUpdatePruefung(),
        patchNotes: () => clearTimeout(patchNotesTimer),
        resizeTimer: () => clearTimeout(anpassenTimer),
        photoMode: () => fotoModus.stoppe(),
        keys: () => tasten.stop(),
        privacy: () => privacy.stop(nachEinspielen),
        atmosphere: () => atmosphaere.stoppe(),
        parallax: () => parallax.stoppe(),
        imageSmoke: () => bildRauch.stoppe(),
        shards: () => scherben.leere(),
        glow: () => glut.stoppe(),
        emberEditor: () => emberEditor.schliesse(),
        transitionTexture: () => uebergangsTextur.stoppe(),
        textures: () => texturen.alleFrei(),
        backup: () => sicherung.stopp(),
        achievementPopup: () => erfolgePopup.stoppe(),
        achievements: () => erfolge.stoppe(),
        rules: () => steuerung.stoppe(),
        serverMenu: () => serverMenue.disable(),
        slideshow: () => slideshowClock.stop(),
        themeOverride: () => themeOverride.stop(),
        background: () => backgroundLayer.destroy(),
        patches: () => Patcher.unpatchAll(meta.slug),
        imageMenu: () => imageMenu.disable(),
        toolbarButton: () => { if (!nachEinspielen) toolbarButton.remove(); },
      };
      for (const id of [
        `${meta.slug}-style`,
        `${meta.slug}-glitch`,
        "DynamicBackgrounds-background",
        "DynamicBackgrounds-accent",
        "DynamicBackgrounds-surfaces",
      ]) {
        steps[`style ${id}`] = () => DOM.removeStyle(id);
      }
      steps.imageAddresses = () => gibBildadressenFrei();

      for (const [label, action] of Object.entries(steps)) attempt(`Stopping ${label}`, action);
    };

    return { start, stop };
  })();

  return {
    start: async () => {
      await lifecycle.start();
    },
    stop: () => lifecycle.stop(),
    getSettingsPanel: () => jsx(ErrorBoundary, null, jsx(SettingsPage))
  }
}

module.exports.__pure = { naechstesBild, rundenSchluessel, bereinigeAblauf, istBildUid, neueBildUid, bildZusatzfelder, baueVollsicherung, pruefeVollsicherung, createZipBlob, crc32, bildWerte, ausschnitt, punktImBild, entscheide, bereinigeRegeln, leseUhrzeit };


