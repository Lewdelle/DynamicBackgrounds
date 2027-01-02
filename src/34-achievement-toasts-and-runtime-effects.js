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

