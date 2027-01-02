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

