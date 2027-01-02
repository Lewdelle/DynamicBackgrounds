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

