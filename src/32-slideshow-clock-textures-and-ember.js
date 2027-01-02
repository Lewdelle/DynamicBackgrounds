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

