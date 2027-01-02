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


