  // The only way the image changes by itself.
  const steuerung = (() => {
    let aktiv = false, lauf = 0, kette = Promise.resolve();
    let regeln = null, angewandt = null, grenze = null, geklickt = false;
    let takter = null, wecker = null;
    let store = null, serverId = null, entschieden = null, serverWarten = null;
    const hoerer = new Set();

    const benachrichtige = () => hoerer.forEach(fn => { try { fn(); } catch (error) { console.error(error); } });
    const abonniere = fn => { hoerer.add(fn); return () => hoerer.delete(fn); };
    const lies = (standardOffen) => bereinigeRegeln(Data.load(meta.slug, 'regeln'), standardOffen);
    const aktuelleRegeln = () => regeln ||= lies(false);
    const bilderJetzt = () => runtime._cachedImages || [];
    const kontext = (bilder = bilderJetzt()) => ({
      jetzt: new Date(), serverId, regeln: aktuelleRegeln(), bilder, profile: runtime.profile, gesperrt: privacy.sperre
    });
    const schluesselAngewandt = () => angewandt?.schluessel ?? 'normal';

    const offenerServer = () => {
      try {
        const id = store?.getGuildId();
        return istServerId(id) ? id : null;
      } catch (error) {
        console.error('[DynamicBackgrounds] Reading the open server failed:', error);
        return null;
      }
    };

    function beiServer() {
      clearTimeout(serverWarten);
      serverWarten = null;
      if (offenerServer() === serverId) return;
      serverWarten = setTimeout(() => {
        serverId = offenerServer();
        melde('server');
      }, SERVER_WARTE_MS);
    }

    function verbindeServer() {
      if (store || !aktiv) return store;
      try {
        const gefunden = Webpack.getStore?.('SelectedGuildStore');
        if (typeof gefunden?.getGuildId !== 'function' || typeof gefunden.addChangeListener !== 'function') return null;
        gefunden.addChangeListener(beiServer);
        store = gefunden;
        beiServer();
      } catch (error) {
        console.error('[DynamicBackgrounds] Watching the open server failed:', error);
      }
      return store;
    }

    // The category is cut out first: favorites elsewhere must not empty it.
    const kategoriePool = (liste, name) => [liste.filter(b => bildKategorie(b) === name), {
      favoritesOnly: !!runtime.settings.slideshow.favoritesOnly, categoryFilters: [name], shuffle: !!runtime.settings.slideshow.shuffle
    }];

    function zeige(uid) {
      const bild = bilderJetzt().find(b => b.uid === uid);
      if (!bild || (bild.selected && backgroundLayer.zeigtBild())) return false;
      return wechsleBild(bild.id, { ohneZaehlen: true });
    }

    function zeigeKategorie(name) {
      const gewaehlt = bilderJetzt().find(b => b.selected);
      if (gewaehlt && bildKategorie(gewaehlt) === name) return;
      const [liste, filter] = kategoriePool(bilderJetzt(), name);
      const bild = waehleNaechstes(diashowBilder(liste, filter, privacy.sperre), filter.shuffle);
      if (bild) wechsleBild(bild.id, { ohneZaehlen: true });
    }

    const basisUid = () => { if (!ablauf) ladeAblauf(); return ablauf.basis || null; };

    function setzeBasis(uid) {
      if (basisUid() === uid) return;
      const { basis, ...rest } = ablauf;
      ablauf = uid ? { ...rest, basis: uid } : rest;
      Data.save(meta.slug, 'ablauf', ablauf);
    }

    // Saved before the first change, so a crash during the rule still finds the way back.
    async function sichereBasis() {
      if (basisUid()) return;
      const bild = bilderJetzt().find(b => b.selected);
      if (!bild) return;
      const uid = speicher.gespeicherteUid(bild) || await speicher.sichereUid(bild);
      if (uid) setzeBasis(uid);
    }

    async function wende(neu, mein) {
      const profil = async uid => {
        if (mein === lauf && runtime.settings.profil !== uid) await wendeProfilAn(uid);
      };
      if (neu.art === 'normal') {
        await profil(runtime.profile.gewaehlt);
        const basis = basisUid();
        if (mein !== lauf || !basis) return;
        zeige(basis);
        setzeBasis(null);
        return;
      }
      await sichereBasis();
      const { art, ref } = neu.ziel;
      await profil(art === 'profil' ? ref : runtime.profile.gewaehlt);
      if (mein !== lauf) return;
      if (art === 'bild') zeige(ref);
      else if (art === 'kategorie') zeigeKategorie(ref);
      else if (angewandt && angewandt.ziel.art !== 'profil' && basisUid()) zeige(basisUid());
    }

    async function entscheideNeu(art, mein) {
      if (offenerManager && art !== 'privat') return;
      const stand = letzteGrenze(new Date(), aktuelleRegeln());
      const server = serverId;
      const erreicht = (grenze !== null && stand > grenze)
        || (aktuelleRegeln().server.an && server !== entschieden);
      const neu = entscheide(kontext());
      if (neu.schluessel === schluesselAngewandt() && !erreicht && art !== 'start') {
        grenze = stand;
        entschieden = server;
        benachrichtige();
        return;
      }
      await wende(neu, mein);
      if (mein !== lauf) return;
      angewandt = neu.art === 'normal' ? null : neu;
      grenze = stand;
      entschieden = server;
      geklickt = false;
      benachrichtige();
    }

    function einreihen(art) {
      const mein = lauf;
      kette = kette.then(() => mein === lauf ? entscheideNeu(art, mein) : null)
        .catch(error => console.error('[DynamicBackgrounds] A rule could not be applied:', error));
    }

    const weiter = liste => angewandt?.ziel.art === 'kategorie'
      ? wechsleDiashowBild(...kategoriePool(liste, angewandt.ziel.ref))
      : wechsleDiashowBild(liste);

    function takt() {
      const offen = offenerManager !== null;
      if (aktiv && !offen) {
        const faellig = entscheide(kontext()).schluessel !== schluesselAngewandt()
          || (grenze !== null && letzteGrenze(new Date(), aktuelleRegeln()) > grenze);
        const fremdesProfil = angewandt?.ziel.art === 'profil' && runtime.settings.profil !== angewandt.ziel.ref;
        if (faellig || fremdesProfil) {
          if (fremdesProfil) angewandt = null;
          einreihen('uhr');
          return false;
        }
      }
      if (offen && geklickt && angewandt) return false;
      geklickt = false;
      const ziel = angewandt?.ziel;
      const gewechselt = ziel?.art === 'bild' ? zeige(ziel.ref)
        : weiter(bilderJetzt());
      benachrichtige();
      return gewechselt;
    }

    // Events: takt, klick, uhr, zu, sichtbar, regeln, server, privat.
    function melde(art) {
      if (art === 'takt') return takt();
      if (art === 'klick') { geklickt = true; benachrichtige(); return true; }
      // Privacy does not wait for a pending server switch.
      if (art === 'privat') {
        clearTimeout(serverWarten);
        serverWarten = null;
        serverId = offenerServer();
      }
      if (aktiv) einreihen(art);
      benachrichtige();
      return aktiv;
    }

    function planeWecker() {
      wecker?.abbrechen();
      wecker = null;
      const naechste = naechsteGrenze(new Date(), aktuelleRegeln());
      if (!aktiv || naechste === Infinity) return;
      wecker = planeLang(() => { melde('uhr'); planeWecker(); }, naechste - Date.now() + 200);
    }

    function speichere(neu) {
      if (vollSchreibsperre) return false;
      const sauber = bereinigeRegeln(neu);
      try {
        Data.save(meta.slug, 'regeln', sauber);
      } catch (error) {
        console.error('[DynamicBackgrounds] Saving the rules failed:', error);
        return false;
      }
      regeln = sauber;
      planeWecker();
      benachrichtige();
      melde('regeln');
      return true;
    }

    const beiSichtbar = () => { if (!document.hidden) melde('sichtbar'); };

    function stoppe() {
      aktiv = false;
      lauf++;
      clearInterval(takter);
      wecker?.abbrechen();
      clearTimeout(serverWarten);
      try {
        store?.removeChangeListener(beiServer);
      } catch (error) {
        console.error('[DynamicBackgrounds] Releasing the server listener failed:', error);
      }
      store = serverId = entschieden = serverWarten = null;
      takter = wecker = regeln = angewandt = grenze = null;
      geklickt = false;
      document.removeEventListener('visibilitychange', beiSichtbar);
    }

    function starte(standardOffen) {
      stoppe();
      aktiv = true;
      regeln = lies(standardOffen);
      if (standardOffen && Data.load(meta.slug, 'regeln')) Data.save(meta.slug, 'regeln', regeln);
      document.addEventListener('visibilitychange', beiSichtbar);
      verbindeServer();
      serverId = offenerServer();
      takter = setInterval(() => {
        verbindeServer();
        melde('uhr');
      }, 30000);
      planeWecker();
      einreihen('start');
    }

    return {
      starte, stoppe, melde, speichere, abonniere, weiter,
      serverLesbar: () => !aktiv || !!verbindeServer(),
      regeln: aktuelleRegeln,
      stand: bilder => ({
        angewandt, geklickt,
        jetzt: entscheide(kontext(bilder)),
        wartet: aktiv && offenerManager !== null && entscheide(kontext(bilder)).schluessel !== schluesselAngewandt()
      }),
      warte: () => kette
    };
  })();

