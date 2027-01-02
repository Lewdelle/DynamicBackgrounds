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

