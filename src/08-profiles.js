  const PROFIL_MAX = 20;
  const PROFIL_NAME_MAX = 60;
  const STANDARD_PROFIL = '00000000000000000000000000000000';
  const profilName = wert => typeof wert === 'string'
    ? wert.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, PROFIL_NAME_MAX).trimEnd() : '';

  function profilWerte(roh, standardOffen = false) {
    const { transition, adjustment, slideshow, ember, atmospherePause } = mergeSettings(roh);
    const tr = migrateTransition(transition);
    const zahl = (wert, min, max, standard) => Number.isFinite(wert) ? Math.min(max, Math.max(min, wert)) : standard;
    const bool = (wert, standard) => typeof wert === 'boolean' ? wert : standard;
    const kategorien = diashowKategorien(slideshow)
      .filter(name => typeof name === 'string' && name.trim())
      .map(name => standardOffen && name === LEGACY_FALLBACK_CATEGORY ? FALLBACK_CATEGORY : name);
    return bereinigeEffekte({
      slideshow: mitKategorienFilter({
        enabled: bool(slideshow.enabled, false),
        interval: zahl(slideshow.interval, 1000, Number.MAX_SAFE_INTEGER, defaultSettings.slideshow.interval),
        shuffle: bool(slideshow.shuffle, true),
        favoritesOnly: bool(slideshow.favoritesOnly, false)
      }, [...new Set(kategorien)]),
      transition: {
        enabled: bool(tr.enabled, true),
        duration: zahl(tr.duration, 0, 10000, defaultSettings.transition.duration),
        type: tr.type,
        ambient: tr.ambient,
        ambientSpeed: tr.ambientSpeed,
        atmosphere: tr.atmosphere,
        atmosphereStrength: tr.atmosphereStrength,
        atmosphereSpeed: tr.atmosphereSpeed
      },
      adjustment: {
        ...Object.fromEntries(Object.keys(ANPASSUNGEN).map(key => [key, Number.isFinite(adjustment[key])
          ? begrenzeAnpassung(key, adjustment[key]) : defaultSettings.adjustment[key]])),
        autoDimming: adjustment.autoDimming
      },
      atmospherePause,
      ember
    });
  }

  function bereinigeProfilstand(roh, settings, standardOffen = false) {
    const liste = [], uids = new Set(), namen = new Set();
    if (roh?.v === 1 && Array.isArray(roh.liste)) for (const eintrag of roh.liste) {
      if (!istBildUid(eintrag?.uid) || uids.has(eintrag.uid) || !vollObjekt(eintrag.werte)) continue;
      const name = profilName(eintrag.name);
      const key = name.toLowerCase();
      if (!name || namen.has(key)) continue;
      liste.push({ uid: eintrag.uid, name, werte: profilWerte(eintrag.werte, standardOffen) });
      uids.add(eintrag.uid);
      namen.add(key);
      if (liste.length === PROFIL_MAX) break;
    }
    if (!liste.length) {
      const werte = profilWerte(settings, standardOffen);
      liste.push({ uid: STANDARD_PROFIL, name: 'Default', werte });
      return {
        profile: { v: 1, gewaehlt: STANDARD_PROFIL, liste },
        settings: { ...settings, ...(roh == null ? {} : werte), profil: STANDARD_PROFIL }
      };
    }
    const basis = liste.find(p => p.uid === roh.gewaehlt) || liste[0];
    const aktiv = liste.find(p => p.uid === settings.profil);
    if (aktiv) aktiv.werte = profilWerte(settings, standardOffen);
    const aktuell = aktiv || basis;
    return {
      profile: { v: 1, gewaehlt: basis.uid, liste },
      settings: { ...settings, ...aktuell.werte, profil: aktuell.uid }
    };
  }

  const aktivesProfil = () => runtime.profile.liste.find(p => p.uid === runtime.settings.profil);
  let profilSpeichert = false;

  async function ladeProfile(standardOffen) {
    const roh = Data.load(meta.slug, 'profile');
    const stand = bereinigeProfilstand(roh, runtime.settings, standardOffen);
    runtime.profile = stand.profile;
    runtime.settings = bereinigeExtras(stand.settings, false);
    if (runtime.settings.profil !== stand.profile.gewaehlt || (roh?.v === 1 && standardOffen)) {
      try {
        await wendeProfilAn(stand.profile.gewaehlt, { start: true });
      } catch (error) {
        console.error('[DynamicBackgrounds] Could not restore the base profile:', error);
        UI.showToast(error.code === 'PROFIL_RELOAD' ? error.message : 'Could not save the base profile.', { type: 'error' });
      }
    }
  }

  function profilMitAktuellenWerten() {
    const { profile, settings } = runtime;
    return { ...profile, liste: profile.liste.map(p => p.uid === settings.profil ? { ...p, werte: profilWerte(settings) } : p) };
  }

  function filtereProfilKategorien(behalten) {
    if (vollSchreibsperre) return;
    const liste = runtime.profile.liste.map(p => {
      const { slideshow } = p.werte;
      const filter = diashowKategorien(slideshow).filter(behalten);
      return { ...p, werte: { ...p.werte, slideshow: mitKategorienFilter(slideshow, filter) } };
    });
    const profile = { ...runtime.profile, liste };
    Data.save(meta.slug, 'profile', profile);
    runtime.profile = profile;
  }

  function pruefeProfilName(wert, uid) {
    const name = profilName(wert);
    if (!name) return 'Enter a profile name.';
    const doppelt = runtime.profile.liste.find(p => p.uid !== uid && p.name.toLowerCase() === name.toLowerCase());
    return doppelt ? `You already have a profile called ${doppelt.name}.` : '';
  }

  async function speichereProfilstand(profile, settings) {
    if (vollSchreibsperre || profilSpeichert) throw new Error('Profile storage is busy.');
    if (typeof Data.recache !== 'function') throw new Error('This BetterDiscord version cannot reload the profile configuration.');
    profilSpeichert = true;
    try {
      const config = liesVollKonfig() || {};
      if (Object.hasOwn(config, 'einspielen')) throw new Error('A full backup restore still needs recovery.');
      // BetterDiscord saves both keys in one file. Commit the snapshot and its live owner together.
      schreibeVollKonfig({ ...config, profile, settings });
      try {
        await recacheVollKonfig();
      } catch (error) {
        vollSchreibsperre = true;
        throw Object.assign(new Error('The profile was saved. Restart Discord to reload it.', { cause: error }), { code: 'PROFIL_RELOAD' });
      }
      runtime.profile = profile;
      settingsStore.uebernehme(settings, false);
    } finally {
      profilSpeichert = false;
    }
  }

  async function wendeProfilAn(uid, { basis = false, profile = profilMitAktuellenWerten(), start = false } = {}) {
    const ziel = profile.liste.find(p => p.uid === uid);
    if (!ziel) return false;
    const wechseln = runtime.settings.profil !== uid;
    const settings = wechseln
      ? erfolge.bereinigeGeladene({ ...runtime.settings, ...ziel.werte, profil: uid }, start)
      : runtime.settings;
    await speichereProfilstand(basis ? { ...profile, gewaehlt: uid } : profile, settings);
    if (wechseln && !start && pluginLaeuft) {
      try {
        backgroundStage.profilAnwenden();
        glut.erneuere(false);
        settings.slideshow.enabled ? slideshowClock.start() : slideshowClock.stop();
      } catch (error) {
        console.error('[DynamicBackgrounds] The saved profile could not be applied:', error);
        UI.showToast('The profile was saved. Restart Discord to apply it.', { type: 'error' });
      }
    }
    return true;
  }

  async function neuesProfil(wert) {
    const profile = profilMitAktuellenWerten();
    if (profile.liste.length >= PROFIL_MAX || pruefeProfilName(wert)) throw new Error('Cannot create the profile.');
    const uid = neueBildUid();
    const kopie = profile.liste.find(p => p.uid === runtime.settings.profil);
    profile.liste.push({ uid, name: profilName(wert), werte: kopie.werte });
    await wendeProfilAn(uid, { basis: true, profile });
  }

  async function benenneProfilUm(uid, wert) {
    if (pruefeProfilName(wert, uid)) throw new Error('Cannot rename the profile.');
    const profile = profilMitAktuellenWerten();
    profile.liste = profile.liste.map(p => p.uid === uid ? { ...p, name: profilName(wert) } : p);
    await speichereProfilstand(profile, runtime.settings);
  }

  async function loescheProfil(uid) {
    const profile = profilMitAktuellenWerten();
    if (profile.liste.length <= 1) return false;
    profile.liste = profile.liste.filter(p => p.uid !== uid);
    if (profile.gewaehlt === uid) profile.gewaehlt = profile.liste[0].uid;
    return wendeProfilAn(runtime.settings.profil === uid ? profile.gewaehlt : runtime.settings.profil, { profile });
  }

  function profilHatRegel(uid) {
    const regeln = Data.load(meta.slug, 'regeln');
    const passt = ziel => ziel?.art === 'profil' && ziel.ref === uid;
    return (Array.isArray(regeln?.zeit?.liste) && regeln.zeit.liste.some(regel => passt(regel?.ziel)))
      || (vollObjekt(regeln?.server?.liste) && Object.values(regeln.server.liste).some(passt));
  }
