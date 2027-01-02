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

