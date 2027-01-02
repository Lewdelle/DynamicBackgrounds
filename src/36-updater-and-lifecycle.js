  // Discords CSP blockt fetch(), BdApi.Net.fetch geht daran vorbei.

  const UPDATE_VERZOEGERUNG = 8000;
  let updateTimer = null;
  let nachFehlstart = false;
  let updateLaeuft = false;

  function versionAus(text) {
    const kopf = /^\uFEFF?\/\*\*([\s\S]*?)\*\//.exec(text)?.[1];
    if (!kopf) return null;
    const namen = [...kopf.matchAll(/^[ \t]*\*[ \t]+@name\b([^\r\n]*)/gm)];
    const versionen = [...kopf.matchAll(/^[ \t]*\*[ \t]+@version\b([^\r\n]*)/gm)];
    if (namen.length !== 1 || namen[0][1].trim() !== DB_NAME || versionen.length !== 1) return null;
    const version = versionen[0][1].trim();
    return /^(?:0|[1-9]\d*)(?:\.(?:0|[1-9]\d*)){2}$/.test(version)
      && version.split('.').every(n => Number.isSafeInteger(Number(n))) ? version : null;
  }

  function istNeuer(fern, lokal) {
    const teile = v => String(v ?? '').split('.').map(n => parseInt(n, 10) || 0);
    const a = teile(fern);
    const b = teile(lokal);
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      const x = a[i] ?? 0;
      const y = b[i] ?? 0;
      if (x !== y) return x > y;
    }
    return false;
  }

  async function installiereUpdate(inhalt) {
    const fs = require('fs');
    const path = require('path');
    if (path.basename(meta.filename) !== meta.filename || !meta.filename.endsWith('.plugin.js')) {
      throw new Error('Invalid plugin filename');
    }
    const ziel = path.join(BdApi.Plugins.folder, meta.filename);
    const temp = ziel + '.' + crypto.randomUUID();
    const updateDatei = temp + '.update.tmp';
    const backupDatei = temp + '.backup.tmp';
    const aufruf = (fn, ...args) => new Promise((ok, fehler) => fn(...args, (err, res) => err ? fehler(err) : ok(res)));
    const lesen = datei => aufruf(fs.readFile, datei, { encoding: null });
    const gleich = (a, b) => a.length === b.length && a.every((byte, i) => byte === b[i]);
    let updateOffen = false;
    let backupOffen = false;
    try {
      const vorher = await lesen(ziel);
      const lokal = versionAus(new TextDecoder().decode(vorher));
      if (lokal !== meta.version) throw new Error('Installed plugin changed. Reload it before updating.');
      const backup = ziel + '.' + lokal + '.bak';

      updateOffen = true;
      await aufruf(fs.writeFile, updateDatei, inhalt, 'utf8');
      const geprueft = await aufruf(fs.readFile, updateDatei, 'utf8');
      if (geprueft !== inhalt) throw new Error('Incomplete staged update');

      backupOffen = true;
      await aufruf(fs.writeFile, backupDatei, vorher);
      if (!gleich(vorher, await lesen(backupDatei))) throw new Error('Incomplete staged backup');
      await aufruf(fs.rename, backupDatei, backup);
      backupOffen = false;
      const praefix = meta.filename + '.';
      const backupMuster = /^(?:0|[1-9]\d*)(?:\.(?:0|[1-9]\d*)){2}\.bak$/;
      let alteBackups = [];
      try {
        alteBackups = (await aufruf(fs.readdir, BdApi.Plugins.folder)).filter(datei =>
          datei !== path.basename(backup) && datei.startsWith(praefix) && backupMuster.test(datei.slice(praefix.length)));
      } catch (e) {
        console.warn('[DynamicBackgrounds] Could not list older update backups:', e);
      }
      if (!gleich(vorher, await lesen(ziel))) throw new Error('Installed plugin changed during the update');
      try {
        // BetterDiscord laedt bei change neu, bei rename entlaedt es nur.
        await aufruf(fs.writeFile, ziel, geprueft, 'utf8');
        if (await aufruf(fs.readFile, ziel, 'utf8') !== geprueft) throw new Error('Incomplete installed update');
      } catch (updateFehler) {
        try {
          const kopie = await lesen(backup);
          if (!gleich(vorher, kopie)) throw new Error('The saved backup differs from the original plugin');
          await aufruf(fs.writeFile, ziel, kopie);
          if (!gleich(kopie, await lesen(ziel))) throw new Error('Incomplete plugin restoration');
        } catch (backupFehler) {
          throw new AggregateError([updateFehler, backupFehler], 'Update and backup restoration failed: ' + backup);
        }
        throw updateFehler;
      }

      for (const datei of alteBackups) {
        try {
          await aufruf(fs.unlink, path.join(BdApi.Plugins.folder, datei));
        } catch (e) {
          console.warn('[DynamicBackgrounds] Could not remove older update backup ' + datei + ':', e);
        }
      }
    } finally {
      for (const datei of [updateOffen && updateDatei, backupOffen && backupDatei].filter(Boolean)) {
        try {
          await aufruf(fs.unlink, datei);
        } catch (e) {
          if (e?.code !== 'ENOENT' && !/^ENOENT\b/.test(e?.message || '')) {
            console.warn('[DynamicBackgrounds] Could not remove temporary update file:', e);
          }
        }
      }
    }
  }

  async function pruefeAufUpdates({ leise = true } = {}) {
    if (!meta.updateUrl || !meta.filename) return 0;

    let inhalt, fern;
    try {
      // Cache-Buster, raw.githubusercontent liefert sonst minutenlang die alte Fassung.
      const trenner = meta.updateUrl.includes('?') ? '&' : '?';
      const antwort = await BdApi.Net.fetch(meta.updateUrl + trenner + 't=' + Date.now(),
        { headers: { 'Cache-Control': 'no-cache' } });
      if (!antwort.ok) throw new Error('HTTP ' + antwort.status);

      inhalt = await antwort.text();
      fern = versionAus(inhalt);
      if (!fern || !/^module\.exports\s*=\s*meta\s*=>\s*\{/m.test(inhalt)) {
        throw new Error('Response is not a DynamicBackgrounds plugin');
      }
      if (istNeuer(fern, meta.version)) new Function('require', 'module', 'exports', '__filename', '__dirname', inhalt);
    } catch (e) {
      console.warn('[DynamicBackgrounds] Update check failed:', e.message);
      return 0;
    }

    if (!istNeuer(fern, meta.version)) {
      if (!leise) UI.showToast('Everything is up to date.', { type: 'success' });
      return 0;
    }

    UI.showNotice(meta.name + ' ' + fern + ' is available (installed: ' + meta.version + ').', {
      type: 'info',
      buttons: [{
        label: 'Update',
        onClick: async (schliessen) => {
          if (updateLaeuft) return;
          updateLaeuft = true;
          try {
            await installiereUpdate(inhalt);
            schliessen?.();
            UI.showToast(meta.name + ' updated to ' + fern + '.', { type: 'success' });
          } catch (e) {
            console.error('[DynamicBackgrounds] Update failed:', e);
            UI.showToast('Update failed - see console.', { type: 'error' });
          } finally {
            updateLaeuft = false;
          }
        }
      }]
    });
    return 1;
  }

  const lifecycle = (() => {
    const lazyRetryMs = 2000;
    let activeRun = null;

    const report = (message, error) => console.error(`[DynamicBackgrounds] ${message}`, error);

    const attempt = (label, action) => {
      try {
        return action();
      } catch (error) {
        report(`${label} failed`, error);
      }
    };

    const searchText = (text) => Webpack.getModule(Filters.byStrings(text), { searchExports: true });

    const defineLazy = (key, search) => {
      let value;
      let lastTry = -Infinity;
      Object.defineProperty(runtime, key, {
        configurable: true,
        enumerable: true,
        get() {
          if (value || Date.now() - lastTry < lazyRetryMs) return value;
          lastTry = Date.now();
          value = attempt(`Search for ${key}`, search);
          if (!value) console.warn(`[DynamicBackgrounds] Discord module not available yet: ${key}`);
          return value;
        },
      });
    };

    const findModules = () => {
      const missingRequired = [];
      const missingOptional = [];
      const find = (name, missing, search) => {
        const found = attempt(`Search for ${name}`, search);
        if (!found) missing.push(name);
        return found;
      };
      const required = (name, search) => find(name, missingRequired, search);
      const optional = (name, search) => find(name, missingOptional, search);

      runtime.baseLayer = required("baseLayer", () => Webpack.getByKeys("baseLayer", "bg"));
      runtime.nativeUI = {
        Popout: required("Popout", () => searchText("Unsupported animation config:")),
        Tooltip: required("Tooltip", () => searchText("this.renderTooltip()]")),
        FocusRing: required("FocusRing", () => searchText("FocusRing was given a focusTarget")),
      };
      runtime.toolbarClasses = optional("toolbarClasses", () => Webpack.getByKeys("iconWrapper", "toolbar"));
      runtime.scrollbar = optional("scrollbar", () => Webpack.getByKeys("thin"));
      runtime.markupStyles = optional("markupStyles", () => Webpack.getByKeys("markup"));
      runtime.layerContainerClass = optional("layerContainerClass",
        () => Webpack.getByKeys("layerContainer") || Webpack.getByKeys("trapClicks"));

      defineLazy("messagesPopoutClasses", () => Webpack.getByKeys("messagesPopout"));
      defineLazy("lazyCarousel", () => Object.values(
        Webpack.getBySource('"Media Viewer Modal"', "startingIndex") ?? {},
      ).find((entry) => typeof entry === "function"));

      if (missingOptional.length) {
        console.warn(`[DynamicBackgrounds] Missing Discord modules: ${missingOptional.join(", ")}`);
      }
      if (missingRequired.length) {
        throw new Error(`Missing required Discord modules: ${missingRequired.join(", ")}`);
      }
    };

    const showSelectedImage = () => {
      const selected = runtime._cachedImages?.find((image) => image.selected);
      if (!selected) return;
      const category = selected.category ?? FALLBACK_CATEGORY;
      if (privacy.sperre(category)) anzeigeAbgleichen();
      else backgroundLayer.setImage(selected.src, category, { bild: selected });
    };

    const startAchievements = async (run, nurLaden = false) => {
      try {
        await erfolge.starte(nurLaden);
        if (activeRun === run) erfolge.beiAenderung(() => glut.erneuere(true));
      } catch (error) {
        report("Achievements failed to start", error);
      }
    };

    const start = async (nachEinspielen = false) => {
      if (activeRun) return;
      const run = {};
      activeRun = run;
      const isCurrent = () => activeRun === run;

      try {
        const lauf = globalThis[VOLL_EINSPIELEN_LAUF];
        if (lauf && !nachEinspielen) {
          try { await lauf; } catch (error) { console.warn('[DynamicBackgrounds] Previous restore did not finish:', error); }
          if (!isCurrent()) return;
        }
        vollSchreibsperre = true;
        const offen = pruefeOffeneVollsicherung();
        if (offen) await offen;
        if (!isCurrent()) return;
        vollSchreibsperre = vollRecoveryFehlgeschlagen = false;
      } catch (error) {
        if (!isCurrent()) return;
        pluginLaeuft = false;
        activeRun = null;
        sperreNachVollFehler(error);
        return;
      }

      try {
        planeUpdatePruefung();
        schedulePatchNotes();
        const stand = ladeEinstellungen();
        runtime.settings = stand.settings;
        await ladeProfile(stand.standardOffen);
        if (!isCurrent() || vollSchreibsperre) return;
        ladeAblauf();
        findModules();
        addStyles();
        // Muss vor jedem Zeigen laufen, sonst erschiene eine verborgene Kategorie.
        privacy.start();
        pluginLaeuft = true;
        const loaded = await ladeSammlung(stand, isCurrent);
        if (!isCurrent()) return;
        if (loaded && nachEinspielen) {
          await startAchievements(run, true);
          if (!isCurrent()) return;
        }

        const hasLayer = attempt("Background layer", () => {
          backgroundLayer.create();
          return true;
        });
        if (hasLayer) applySurfaceTransparency();
        const { overwriteCSS, slideshow, addContextMenu } = runtime.settings;
        if (overwriteCSS) themeOverride.refresh();
        if (loaded) attempt("Showing the image", showSelectedImage);
        tasten.start();
        if (slideshow.enabled) slideshowClock.start();
        attempt("Achievement popup", () => erfolgePopup.start());
        const freigeschaltet = loaded && !nachEinspielen ? startAchievements(run) : null;
        // Rules check locked rewards, so they wait for the achievements.
        if (loaded) Promise.resolve(freigeschaltet).then(() => {
          if (!isCurrent()) return;
          steuerung.starte(stand.standardOffen);
          if (runtime.settings.addContextMenu) attempt("Server menu", () => serverMenue.enable());
        });
        if (ERFOLGE_ALLES_FREI) {
          UI.showToast("Test mode: every achievement reward is unlocked.", { type: "warning" });
        }
        if (overwriteCSS) themeOverride.start();
        if (addContextMenu) imageMenu.enable();
        toolbarButton.add();
      } catch (error) {
        if (!isCurrent()) return;
        report("Could not start", error);
        UI.showToast("Could not start DynamicBackgrounds", { type: "error" });
        nachFehlstart = true;
        BdApi.Plugins.disable(meta.id);
      }
    };

    // Reihenfolge nicht ändern: Merker, Patches, Leiste, zuletzt die Bildadressen.
    const stop = (nachEinspielen = false) => {
      activeRun = null;
      pluginLaeuft = false;
      rundeWartet = null;
      const steps = {
        updateCheck: () => stoppeUpdatePruefung(),
        patchNotes: () => clearTimeout(patchNotesTimer),
        resizeTimer: () => clearTimeout(anpassenTimer),
        photoMode: () => fotoModus.stoppe(),
        keys: () => tasten.stop(),
        privacy: () => privacy.stop(nachEinspielen),
        atmosphere: () => atmosphaere.stoppe(),
        parallax: () => parallax.stoppe(),
        imageSmoke: () => bildRauch.stoppe(),
        shards: () => scherben.leere(),
        glow: () => glut.stoppe(),
        emberEditor: () => emberEditor.schliesse(),
        transitionTexture: () => uebergangsTextur.stoppe(),
        textures: () => texturen.alleFrei(),
        backup: () => sicherung.stopp(),
        achievementPopup: () => erfolgePopup.stoppe(),
        achievements: () => erfolge.stoppe(),
        rules: () => steuerung.stoppe(),
        serverMenu: () => serverMenue.disable(),
        slideshow: () => slideshowClock.stop(),
        themeOverride: () => themeOverride.stop(),
        background: () => backgroundLayer.destroy(),
        patches: () => Patcher.unpatchAll(meta.slug),
        imageMenu: () => imageMenu.disable(),
        toolbarButton: () => { if (!nachEinspielen) toolbarButton.remove(); },
      };
      for (const id of [
        `${meta.slug}-style`,
        `${meta.slug}-glitch`,
        "DynamicBackgrounds-background",
        "DynamicBackgrounds-accent",
        "DynamicBackgrounds-surfaces",
      ]) {
        steps[`style ${id}`] = () => DOM.removeStyle(id);
      }
      steps.imageAddresses = () => gibBildadressenFrei();

      for (const [label, action] of Object.entries(steps)) attempt(`Stopping ${label}`, action);
    };

    return { start, stop };
  })();

  return {
    start: async () => {
      await lifecycle.start();
    },
    stop: () => lifecycle.stop(),
    getSettingsPanel: () => jsx(ErrorBoundary, null, jsx(SettingsPage))
  }
}

module.exports.__pure = { naechstesBild, rundenSchluessel, bereinigeAblauf, istBildUid, neueBildUid, bildZusatzfelder, baueVollsicherung, pruefeVollsicherung, createZipBlob, crc32, bildWerte, ausschnitt, punktImBild, entscheide, bereinigeRegeln, leseUhrzeit };


