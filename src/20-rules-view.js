  const REGEL_ICONS = {
    chat: 'M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z',
    info: 'M12 2a10 10 0 100 20 10 10 0 000-20zm1 15h-2v-6h2zm0-8h-2V7h2z',
    warn: 'M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z',
    image: 'M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3 3.5-4.5 4.5 6H5z',
    sliders: 'M3 17v2h6v-2H3zM3 5v2h10V5H3zm10 16v-2h8v-2h-8v-2h-2v6h2zM7 9v2H3v2h4v2h2V9H7zm14 4v-2H11v2h10zm-6-4h2V7h4V5h-4V3h-2v6z'
  };
  const ZEIT_VORSCHLAEGE = ['07:00', '18:00', '21:00', '23:00', '12:00'];
  const ZIEL_ARTEN = { profil: 'Profile', kategorie: 'Category', bild: 'Image' };

  const regelIcon = (d, key, size = 16) => profilIcon(d, key, size);
  // The safety state "hidden" without private categories hides nothing.
  const privatGreift = verborgen => verborgen && !!runtime.settings.privateCategories?.length;

  function zielName(ziel, bilder) {
    if (ziel.art === 'profil') return runtime.profile.liste.find(p => p.uid === ziel.ref)?.name || '';
    if (ziel.art === 'kategorie') return ziel.ref;
    const bild = bilder.find(b => b.uid === ziel.ref);
    return bild ? bildName(bild) : '';
  }

  function useRegelStand(images) {
    const [, setN] = useState(0);
    useEffect(() => steuerung.abonniere(() => setN(n => n + 1)), []);
    return { regeln: steuerung.regeln(), ...steuerung.stand(images) };
  }

  function WhyLine({ images, sichtbar, settings, autoFocus, onRules }) {
    const { verborgen } = usePrivacy();
    const { regeln, angewandt, geklickt, jetzt, wartet } = useRegelStand(images);
    const knopf = useRef(null);
    useEffect(() => { if (autoFocus) knopf.current?.focus(); }, []);
    const slideshow = settings.slideshow || {};
    const aendert = slideshow.enabled || (regeln.zeit.an && regeln.zeit.liste.length > 0)
      || (regeln.server.an && Object.keys(regeln.server.liste).length > 0);
    const gewaehlt = ['heart', HEART_PATH, 'You picked it', aendert ? 'until the next change' : ''];

    let zeile;
    if (!sichtbar.length) zeile = ['image', REGEL_ICONS.image, 'No images yet', ''];
    else if (privatGreift(verborgen)) zeile = ['lock', BAR_ICONS.lock, 'Privacy is on', ''];
    else if (wartet) zeile = ['pause', HEAD_ICONS.pause, 'Waiting: ' + (jetzt.ziel ? zielName(jetzt.ziel, images) : 'your usual setup'), 'starts when you close this window'];
    else if (geklickt) zeile = gewaehlt;
    else if (angewandt?.art === 'server') {
      const name = serverInfo(angewandt.grund.serverId)?.name || 'This server';
      zeile = ['chat', REGEL_ICONS.chat, name, 'server rule: ' + zielName(angewandt.ziel, images)];
    } else if (angewandt?.art === 'zeit') {
      const { ab, bis } = (jetzt.schluessel === angewandt.schluessel ? jetzt : angewandt).grund;
      zeile = ['clock', PROFIL_ICONS.clock, zielName(angewandt.ziel, images), `since ${ab}` + (bis ? `, until ${bis}` : '')];
    } else if (slideshow.enabled) {
      const filter = diashowKategorien(slideshow);
      const pool = slideshow.favoritesOnly ? 'Favorites'
        : filter.length === 1 ? filter[0]
        : filter.length ? `${filter.length} categories` : 'All images';
      zeile = ['play', HEAD_ICONS.play, 'Slideshow', `${pool}, every ${formatInterval(slideshow.interval)}`];
    } else zeile = gewaehlt;

    const [art, icon, stark, rest] = zeile;
    return jsx('div', { className: 'DynamicBackgrounds-why', 'data-why': art }, [
      regelIcon(icon, 'i'),
      jsx('span', { key: 'l', className: 'DynamicBackgrounds-whyLabel' }, 'Why this image'),
      jsx('span', { key: 't', className: 'DynamicBackgrounds-whyText', title: rest ? `${stark} ${rest}` : stark }, [
        stark, rest ? jsx('span', { key: 'r' }, ' ' + rest) : null
      ]),
      jsx('button', { key: 'b', ref: knopf, type: 'button', className: 'DynamicBackgrounds-btn small', onClick: onRules }, 'Rules')
    ]);
  }

  function DayRibbon({ liste, images, jetzt }) {
    const uhr = new Date();
    const minute = uhr.getHours() * 60 + uhr.getMinutes();
    const kontext = { bilder: images, profile: runtime.profile, gesperrt: privacy.sperre };
    const teile = liste.map((regel, i) => ({ regel, von: minutenVon(regel.ab), bis: i + 1 < liste.length ? minutenVon(liste[i + 1].ab) : 1440 }));
    if (teile[0].von > 0) teile.unshift({ regel: liste[liste.length - 1], von: 0, bis: teile[0].von });

    return jsx('div', { className: 'DynamicBackgrounds-day', 'aria-hidden': 'true' }, [
      jsx('div', { key: 'now', className: 'DynamicBackgrounds-dayNow', style: { left: (minute / 14.4) + '%' } },
        String(uhr.getHours()).padStart(2, '0') + ':' + String(uhr.getMinutes()).padStart(2, '0')),
      jsx('div', { key: 'track', className: 'DynamicBackgrounds-dayTrack' }, teile.map(({ regel, von, bis }) => {
        const zustand = zielZustand(regel.ziel, kontext);
        const aktiv = jetzt.art === 'zeit' && jetzt.grund.ab === regel.ab && minute >= von && minute < bis;
        return jsx('div', {
          key: von,
          className: 'DynamicBackgrounds-daySeg' + (aktiv ? ' on' : '') + (zustand === 'ok' ? '' : ' rest'),
          style: { flex: `${bis - von} 1 0` }
        }, jsx('span', null, zustand === 'ok' ? zielName(regel.ziel, images) : zustand === 'verborgen' ? 'Hidden' : 'Resting'));
      })),
      jsx('div', { key: 'ticks', className: 'DynamicBackgrounds-dayTicks' },
        ['00:00', '06:00', '12:00', '18:00', '24:00'].map(t => jsx('span', { key: t }, t)))
    ]);
  }

  function speicherFehler(titel, text, erneut, zurueck, zurueckText) {
    return jsx('div', { key: 'fail', className: 'DynamicBackgrounds-saveFail' }, [
      jsx('div', { key: 's', className: 'DynamicBackgrounds-status bad', role: 'alert' }, [
        regelIcon(PROFIL_ICONS.alert, 'i', 18),
        jsx('div', { key: 't' }, [jsx('b', { key: 'b' }, titel), jsx('span', { key: 's' }, text)])
      ]),
      jsx('div', { key: 'k', className: 'DynamicBackgrounds-buttons' }, [
        jsx('button', { key: 'a', type: 'button', className: 'DynamicBackgrounds-btn primary small', onClick: erneut }, 'Try again'),
        jsx('button', { key: 'b', type: 'button', className: 'DynamicBackgrounds-btn small', onClick: zurueck }, zurueckText)
      ])
    ]);
  }

  function RuleRow({ regel, images, aktiv, belegt, fehlschlag, onZeit, onZiel, onRemove }) {
    const [text, setText] = useState(regel.ab);
    const [fehler, setFehler] = useState('');
    useEffect(() => { setText(regel.ab); setFehler(''); }, [regel.ab]);
    const zustand = zielZustand(regel.ziel, { bilder: images, profile: runtime.profile, gesperrt: privacy.sperre });
    const art = regel.ziel.art;

    const uebernimm = () => {
      const ab = leseUhrzeit(text);
      if (!ab) return setFehler('Enter a time like 07:30.');
      setText(ab);
      if (ab !== regel.ab && belegt.includes(ab)) return setFehler(`${ab} is already used. Pick another time.`);
      setFehler('');
      if (ab !== regel.ab) onZeit(ab);
    };

    return jsx('div', { className: 'DynamicBackgrounds-rule' }, [
      jsx('input', {
        key: 'zeit', type: 'text', 'aria-label': 'From', inputMode: 'numeric', maxLength: 5, value: text,
        'aria-invalid': !!fehler,
        className: 'DynamicBackgrounds-textInput DynamicBackgrounds-timeInput' + (fehler ? ' bad' : ''),
        onChange: e => setText(e.target.value),
        onBlur: uebernimm,
        onKeyDown: e => { if (e.key === 'Enter') uebernimm(); }
      }),
      jsx('span', { key: 'arrow', className: 'DynamicBackgrounds-arrow' }, regelIcon(BAR_ICONS.chevronRight, 'i', 20)),
      jsx(ZielKnopf, { key: 'ziel', ziel: regel.ziel, images, zustand, aktiv, satz: `From ${regel.ab} show`, onClick: onZiel }),
      entfernKnopf(onRemove),
      fehler ? jsx('p', { key: 'f', className: 'DynamicBackgrounds-fieldNote bad', role: 'alert' }, fehler)
        : zustand !== 'ok' ? ruheNotiz(ruheGrund(regel.ziel, zustand)) : null,
      fehlschlag
    ]);
  }

  const ruheGrund = (ziel, zustand) => zustand === 'verborgen' ? 'Resting. Its target is hidden by privacy.'
    : ziel.art === 'profil' ? 'Resting. The profile was deleted.'
    : ziel.art === 'bild' ? 'Resting. The image was deleted.' : 'Resting. The category has no images.';
  const ruheNotiz = text => jsx('p', { key: 'r', className: 'DynamicBackgrounds-fieldNote' }, [regelIcon(HEAD_ICONS.pause, 'i', 12), ' ' + text]);
  const entfernKnopf = onClick => jsx('button', {
    key: 'weg', type: 'button', className: 'DynamicBackgrounds-rowTool', 'aria-label': 'Remove rule', title: 'Remove rule', onClick
  }, regelIcon(BAR_ICONS.trash, 'i', 18));

  function ZielKnopf({ ziel, images, zustand, ruht, aktiv, satz, onClick }) {
    const art = ziel.art;
    let bild = null;
    if (zustand === 'ok' && art !== 'profil') {
      bild = art === 'bild' ? images.find(b => b.uid === ziel.ref) : images.find(b => bildKategorie(b) === ziel.ref);
    }
    const name = zustand === 'ok' ? zielName(ziel, images) : zustand === 'verborgen' ? 'Hidden right now' : 'Choose a new target';
    return jsx('button', {
      type: 'button', onClick,
      className: 'DynamicBackgrounds-target' + (zustand !== 'ok' || ruht ? ' rest' : aktiv ? ' on' : ''),
      'aria-label': `${satz} ${name}, ${ZIEL_ARTEN[art]}. Change target`
    }, [
      jsx('i', { key: 'i', style: bild ? { backgroundImage: `url("${ensureThumbURL(bild)}")` } : undefined },
        bild ? null : regelIcon(art === 'profil' ? REGEL_ICONS.sliders : REGEL_ICONS.image, 'i', 18)),
      jsx('b', { key: 'b', title: name }, name),
      zustand === 'verborgen' ? null : jsx('span', { key: 'k' }, ZIEL_ARTEN[art]),
      aktiv && zustand === 'ok' ? jsx('em', { key: 'n', className: 'DynamicBackgrounds-tag' }, [regelIcon(HEART_PATH, 'h', 11), 'Now']) : null,
      regelIcon(BAR_ICONS.chevron, 'c', 18)
    ]);
  }

  function TargetPicker({ titel, ziel, start = 'profil', eigenstaendig, images, categories, onPick, onClose }) {
    const [art, setArt] = useState(ziel?.art || start);
    const [suche, setSuche] = useState('');
    const [fehler, setFehler] = useState('');
    const [wartet, setWartet] = useState(false);
    usePrivacy();
    const dialog = useRef(null);
    const suchfeld = useRef(null);
    useEffect(() => {
      const d = dialog.current;
      if (d && !d.open) d.showModal();
      suchfeld.current?.focus();
    }, []);

    const sichtbar = images.filter(b => !privacy.sperre(bildKategorie(b)));
    const suchLabel = { profil: 'Search profiles', kategorie: 'Search categories', bild: 'Search images and categories' }[art];
    const passt = (...texte) => !suche.trim() || texte.some(t => t.toLowerCase().includes(suche.trim().toLowerCase()));
    const eintraege = art === 'profil'
      ? runtime.profile.liste.filter(p => passt(p.name)).map(p => ({ ref: p.uid, name: p.name, klein: 'Profile' }))
      : art === 'kategorie'
        ? categories.filter(c => !privacy.sperre(c) && passt(c)).flatMap(c => {
          const inhalt = sichtbar.filter(b => bildKategorie(b) === c);
          return inhalt.length ? [{ ref: c, name: c, klein: inhalt.length === 1 ? '1 image' : `${inhalt.length} images`, bild: inhalt[0] }] : [];
        })
        : sichtbar.filter(b => passt(bildName(b), bildKategorie(b))).map(b => ({ ref: b.uid, id: b.id, name: bildName(b), klein: bildKategorie(b), bild: b }));

    const waehle = async eintrag => {
      if (wartet) return;
      let ref = eintrag.ref;
      if (art === 'bild' && !ref) {
        setWartet(true);
        try {
          ref = await speicher.sichereUid(eintrag.bild);
        } catch (error) {
          console.error('[DynamicBackgrounds] Could not assign an image identifier:', error);
        }
        setWartet(false);
        if (!ref) return setFehler('Couldn’t use this image. Try again.');
      }
      onPick({ art, ref });
    };

    return jsx('dialog', {
      ref: dialog,
      className: 'DynamicBackgrounds-backup DynamicBackgrounds-picker' + (eigenstaendig ? ' standalone' : ''),
      'aria-label': titel,
      // Keeps Discord from acting on keys typed into the dialog.
      onKeyDown: eigenstaendig ? e => e.stopPropagation() : undefined,
      onCancel: e => { e.preventDefault(); onClose(); }
    }, [
      jsx('div', { key: 'head', className: 'DynamicBackgrounds-fullHead' }, [
        jsx('h2', { key: 'h' }, titel),
        jsx('button', { key: 'x', type: 'button', className: 'DynamicBackgrounds-btn small', onClick: onClose }, 'Cancel')
      ]),
      jsx('div', { key: 'bar', className: 'DynamicBackgrounds-pickerBar' }, [
        jsx(SegmentSwitch, {
          key: 'seg', label: 'Kind of target', value: art, onChange: setArt,
          options: [
            { value: 'profil', label: 'Profile', tooltip: 'Start a profile' },
            { value: 'kategorie', label: 'Category', tooltip: 'Show a category' },
            { value: 'bild', label: 'Image', tooltip: 'Show one image' }
          ]
        }),
        jsx('div', { key: 's', className: 'DynamicBackgrounds-searchBox', role: 'search' }, [
          regelIcon(BAR_ICONS.search, 'i'),
          jsx('input', {
            key: 'f', ref: suchfeld, type: 'text', 'aria-label': suchLabel, placeholder: suchLabel,
            value: suche, onChange: e => setSuche(e.target.value)
          }),
          suche ? jsx('button', {
            key: 'c', type: 'button', className: 'DynamicBackgrounds-searchClose', 'aria-label': 'Clear search',
            onClick: () => { setSuche(''); suchfeld.current?.focus(); }
          }, '×') : null
        ])
      ]),
      fehler ? jsx('p', { key: 'e', className: 'DynamicBackgrounds-fieldNote bad DynamicBackgrounds-pickerNote', role: 'alert' }, fehler) : null,
      jsx('div', { key: 'grid', className: 'DynamicBackgrounds-pickGrid' }, eintraege.length ? eintraege.map(e => {
        const an = ziel?.art === art && ziel.ref === e.ref;
        return jsx('button', {
          key: art + (e.id ?? e.ref), type: 'button', className: 'DynamicBackgrounds-pick', 'aria-pressed': an, onClick: () => waehle(e)
        }, [
          jsx('span', { key: 'w', className: 'DynamicBackgrounds-imageWrapper' + (an ? ' selected' : '') },
            e.bild ? jsx('img', { className: 'DynamicBackgrounds-image', src: ensureThumbURL(e.bild), alt: '', loading: 'lazy' })
              : regelIcon(REGEL_ICONS.sliders, 'i', 28)),
          jsx('span', { key: 'n', className: 'DynamicBackgrounds-figureName' }, [
            jsx('b', { key: 'b', title: e.name }, e.name), jsx('span', { key: 's' }, e.klein)
          ])
        ]);
      }) : jsx('p', { className: 'DynamicBackgrounds-sectionHint DynamicBackgrounds-pickNone' }, suche ? 'No matches.' : 'Nothing to show yet.'))
    ]);
  }

  function RulesView({ images, categories, onBack }) {
    const { verborgen } = usePrivacy();
    const { regeln, jetzt } = useRegelStand(images);
    const [wahl, setWahl] = useState(null);
    const [fehlschlag, setFehlschlag] = useState(null);
    const zurueck = useRef(null), oeffner = useRef(null);
    const wahlOffen = useRef(false);
    wahlOffen.current = !!wahl;
    const { an, liste } = regeln.zeit;

    useEffect(() => { zurueck.current?.focus(); }, []);
    useEffect(() => {
      const onKey = e => {
        if (e.key !== 'Escape' || wahlOffen.current) return;
        e.stopPropagation();
        onBack();
      };
      document.addEventListener('keydown', onKey);
      return () => document.removeEventListener('keydown', onKey);
    }, [onBack]);

    const speichere = (zeit, ab) => {
      const ok = steuerung.speichere({ ...steuerung.regeln(), zeit });
      setFehlschlag(ok ? null : { zeit, ab });
    };
    const speichereServer = server => {
      const ok = steuerung.speichere({ ...steuerung.regeln(), server });
      setFehlschlag(ok ? null : { server });
    };
    const oeffneWahl = neu => {
      oeffner.current = document.activeElement;
      setWahl(neu);
    };
    const schliesseWahl = () => {
      setWahl(null);
      requestAnimationFrame(() => (oeffner.current?.isConnected ? oeffner.current : zurueck.current)?.focus());
    };
    const fuegeHinzu = () => oeffneWahl({ ab: ZEIT_VORSCHLAEGE.find(ab => !liste.some(r => r.ab === ab)), neu: true });
    const waehle = ziel => {
      if (wahl.server) {
        speichereServer(mitServerZiel(steuerung.regeln().server, wahl.server.id, ziel));
        return schliesseWahl();
      }
      const aktuell = steuerung.regeln().zeit;
      const neueListe = wahl.neu
        ? [...aktuell.liste, { ab: wahl.ab, ziel }]
        : aktuell.liste.map(r => r.ab === wahl.ab ? { ab: r.ab, ziel } : r);
      speichere({ an: aktuell.liste.length ? aktuell.an : true, liste: neueListe });
      schliesseWahl();
    };

    const bestimmt = privatGreift(verborgen) ? 'Privacy' : jetzt.art === 'server' ? 'Server' : jetzt.art === 'zeit' ? 'Clock time' : 'Slideshow';
    const plus = text => [regelIcon(BAR_ICONS.plus, 'i'), jsx('span', { key: 't' }, text)];
    const allgemein = fehlschlag?.zeit && !fehlschlag.ab
      ? speicherFehler('Couldn’t save the change', 'Your rules are unchanged.',
        () => speichere(fehlschlag.zeit), () => setFehlschlag(null), 'Discard') : null;

    return jsx('div', { className: 'DynamicBackgrounds-settingsView DynamicBackgrounds-rules' }, [
      jsx('div', { key: 'top', className: 'DynamicBackgrounds-settingsTop' }, [
        jsx('button', {
          key: 'back', ref: zurueck, type: 'button', className: 'DynamicBackgrounds-chip back', title: 'Back to the collection', onClick: onBack
        }, [regelIcon(BAR_ICONS.back, 'i'), jsx('span', { key: 't' }, 'Back')]),
        jsx('h2', { key: 'h', className: 'DynamicBackgrounds-settingsHeading' }, 'Rules'),
        jsx('ol', { key: 'o', className: 'DynamicBackgrounds-order', 'aria-label': 'What decides' },
          ['Privacy', 'Server', 'Clock time', 'Slideshow'].map(name => jsx('li', {
            key: name, className: name === bestimmt ? 'on' : undefined, 'aria-current': name === bestimmt ? 'true' : undefined
          }, [name === bestimmt ? regelIcon(HEART_PATH, 'h', 13) : null, name])))
      ]),
      jsx('div', { key: 'body', className: ['DynamicBackgrounds-settingsBody', runtime.scrollbar?.thin].filter(Boolean).join(' ') }, [
        jsx(ServerSection, {
          key: 'server', images, regeln, jetzt,
          onSave: speichereServer,
          onAdd: () => oeffneWahl({ serverListe: true }),
          onZiel: (server, ziel) => oeffneWahl({ server, ziel }),
          onRemoved: () => zurueck.current?.focus(),
          fehlschlag: fehlschlag?.server
            ? speicherFehler('Couldn’t save the change', 'Your rules are unchanged.',
              () => speichereServer(fehlschlag.server), () => setFehlschlag(null), 'Discard') : null
        }),
        jsx('section', { key: 'clock', className: 'DynamicBackgrounds-settingsSection', 'aria-labelledby': 'DynamicBackgrounds-sec-clock' }, [
          jsx('header', { key: 'h', className: 'DynamicBackgrounds-sectionHead' }, [
            jsx('h3', { key: 't', id: 'DynamicBackgrounds-sec-clock', className: 'DynamicBackgrounds-sectionTitle' }, 'Clock time'),
            jsx('button', {
              key: 's', type: 'button', role: 'switch', 'aria-checked': an, 'aria-label': 'Clock time rules',
              className: 'DynamicBackgrounds-switch' + (an ? ' on' : ''),
              onClick: () => speichere({ an: !an, liste })
            }, jsx('span', { className: 'DynamicBackgrounds-switchKnob' }))
          ]),
          liste.length ? jsx('div', { key: 'b', className: 'DynamicBackgrounds-sectionBody' }, [
            jsx(DayRibbon, { key: 'day', liste, images, jetzt }),
            jsx('div', { key: 'list', className: 'DynamicBackgrounds-ruleList' }, liste.map(regel => jsx(RuleRow, {
              key: regel.ab,
              regel,
              images,
              aktiv: jetzt.art === 'zeit' && jetzt.grund.ab === regel.ab,
              belegt: liste.map(r => r.ab),
              onZeit: ab => speichere({ an, liste: liste.map(r => r.ab === regel.ab ? { ...r, ab } : r) }, regel.ab),
              onZiel: () => oeffneWahl({ ab: regel.ab, ziel: regel.ziel }),
              onRemove: () => {
                const rest = liste.filter(r => r.ab !== regel.ab);
                speichere({ an: an && rest.length > 0, liste: rest });
                zurueck.current?.focus();
              },
              fehlschlag: fehlschlag?.ab === regel.ab
                ? speicherFehler('Couldn’t save the new time', `${regel.ab} still applies.`,
                  () => speichere(fehlschlag.zeit, regel.ab), () => setFehlschlag(null), `Back to ${regel.ab}`) : null
            }))),
            allgemein,
            jsx('div', { key: 'a', className: 'DynamicBackgrounds-sectionActions' }, [
              jsx('button', {
                key: 'b', type: 'button', className: 'DynamicBackgrounds-btn small', disabled: liste.length >= ZEIT_MAX, onClick: fuegeHinzu
              }, plus('Add time')),
              jsx('span', { key: 'n' }, liste.length >= ZEIT_MAX
                ? `${ZEIT_MAX} of ${ZEIT_MAX} times. Remove one to add another.` : `${liste.length} of ${ZEIT_MAX}`)
            ])
          ]) : jsx('div', { key: 'b' }, [
            jsx('p', { key: 'p', className: 'DynamicBackgrounds-sectionHint' }, 'Let a profile, a category or one image start at a time of day.'),
            allgemein,
            jsx('button', {
              key: 'b', type: 'button', className: 'DynamicBackgrounds-btn primary DynamicBackgrounds-firstTime', onClick: fuegeHinzu
            }, plus('Add your first time'))
          ])
        ])
      ]),
      wahl?.serverListe ? jsx(ServerPicker, {
        key: 'servers', belegt: Object.keys(regeln.server.liste), onPick: server => setWahl({ server }), onClose: schliesseWahl
      }) : wahl ? jsx(TargetPicker, {
        key: 'picker', titel: wahl.server ? `On ${wahl.server.name}, show…` : `From ${wahl.ab}, show…`,
        ziel: wahl.ziel, images, categories, onPick: waehle, onClose: schliesseWahl
      }) : null
    ]);
  }

