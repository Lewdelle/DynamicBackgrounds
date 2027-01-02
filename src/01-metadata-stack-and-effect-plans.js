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

