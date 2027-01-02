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

