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

