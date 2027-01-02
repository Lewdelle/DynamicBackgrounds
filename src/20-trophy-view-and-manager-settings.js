  function TrophyButton({ onClick }) {
    const { level, titel } = useErfolge(), [settings] = useSettings();
    const stufe = level.level, name = gewaehlterTitel(titel, settings.achievements?.title);
    return jsx(BarButton, {
      label: 'Achievements',
      tooltip: (stufe ? 'Achievements (level ' + stufe + ')' : 'Achievements') + (name ? ', ' + name : ''),
      path: BAR_ICONS.trophy,
      badge: stufe || null,
      sub: name,
      onClick
    });
  }

  const trophyTilt = makeTilt(0, 0, false);

  function TrophyView({ onBack }) {
    const { karten, level, belohnungen, titel } = useErfolge();
    const [settings] = useSettings();
    const [reiter, setReiter] = useState('all');
    const [filter, setFilter] = useState('all');
    const [suche, setSuche] = useState('');
    const seite = trophaeenSeite(karten, { reiter, filter, suche });
    const kopf = trophaeenKopf(karten, level, belohnungen, titel, settings.achievements?.title);
    const istRewards = seite.aktiv === 'rewards';

    useEffect(() => {
      const onKey = e => { if (e.key === 'Escape') { e.stopPropagation(); onBack(); } };
      document.addEventListener('keydown', onKey);
      return () => document.removeEventListener('keydown', onKey);
    }, [onBack]);

    const karte = k => jsx('div', {
      key: k.id,
      className: 'DynamicBackgrounds-trophyCard' + (k.verdeckt ? ' secret' : ''),
      'data-tier': k.stufeName || undefined,
      ...(k.stufe ? trophyTilt : {})
    }, [
      jsx('div', { key: 'h', className: 'DynamicBackgrounds-trophyHead' }, [
        jsx('span', { key: 'n', className: 'DynamicBackgrounds-trophyName' }, k.name),
        lohnText(k) ? jsx('button', { key: 'g', type: 'button', className: 'DynamicBackgrounds-trophyGift', 'aria-label': lohnText(k), 'data-tip': lohnText(k) }, symbol(BAR_ICONS.gift, 14)) : null,
        jsx('span', { key: 't', className: 'DynamicBackgrounds-trophyTier' }, k.stufeName ? k.stufeName.charAt(0).toUpperCase() + k.stufeName.slice(1) : 'Locked')
      ]),
      jsx('p', { key: 'x', className: 'DynamicBackgrounds-trophyText' }, k.text),
      k.verdeckt ? null : jsx('div', {
        key: 'bar', className: 'DynamicBackgrounds-trophyBar', role: 'progressbar', 'aria-label': k.name,
        'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(k.anteil * 100)
      }, jsx('div', { className: 'DynamicBackgrounds-trophyFill', style: { transform: 'scaleX(' + k.anteil + ')' } })),
      jsx('span', { key: 'f', className: 'DynamicBackgrounds-trophyProgress' }, k.fortschritt)
    ]);

    return jsx('div', { className: 'DynamicBackgrounds-settingsView DynamicBackgrounds-trophyView' }, [
      jsx('div', { key: 'top', className: 'DynamicBackgrounds-settingsTop' }, [
        jsx('button', { key: 'back', type: 'button', className: 'DynamicBackgrounds-chip back', title: 'Back to the collection', onClick: onBack }, [
          jsx('svg', { key: 'i', width: 16, height: 16, viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true' }, jsx('path', { d: BAR_ICONS.back })),
          jsx('span', { key: 't' }, 'Back')
        ]),
        jsx('h2', { key: 'h', className: 'DynamicBackgrounds-settingsHeading' }, 'Achievements')
      ]),
      jsx('div', { key: 'body', className: ['DynamicBackgrounds-settingsBody', runtime.scrollbar?.thin].filter(Boolean).join(' ') }, kopf.gesamt ? [
        jsx('div', { key: 'head', className: 'DynamicBackgrounds-settingsSection DynamicBackgrounds-trophyHeader' }, [
          jsx('div', { key: 'lv', className: 'DynamicBackgrounds-trophyLevel' }, [
            jsx('span', { key: 'n', className: 'DynamicBackgrounds-trophyLevelNum' }, 'Level ' + kopf.level),
            jsx('div', {
              key: 'bar', className: 'DynamicBackgrounds-trophyBar DynamicBackgrounds-trophyLevelBar', role: 'progressbar', 'aria-label': 'Progress to level ' + kopf.naechstes,
              'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(kopf.anteil * 100)
            }, jsx('div', { className: 'DynamicBackgrounds-trophyFill', style: { transform: 'scaleX(' + kopf.anteil + ')' } })),
            jsx('span', { key: 'p', className: 'DynamicBackgrounds-trophyProgress' }, kopf.bisNaechstes + (kopf.bisNaechstes === 1 ? ' point' : ' points') + ' to level ' + kopf.naechstes)
          ]),
          jsx('div', { key: 'sum', className: 'DynamicBackgrounds-trophySummary' }, [
            kopf.titel ? jsx('span', { key: 't', className: 'DynamicBackgrounds-trophyTitle' }, ['Title: ', jsx('strong', { key: 'n' }, kopf.titel)]) : null,
            jsx('span', { key: 'a' }, [jsx('strong', { key: 'n' }, kopf.stufen), ' of ' + kopf.stufenGesamt + ' levels reached']),
            jsx('span', { key: 'b' }, [jsx('strong', { key: 'n' }, kopf.erreicht), ' of ' + kopf.gesamt + ' achievements unlocked']),
            jsx('span', { key: 'x' }, [jsx('strong', { key: 'n' }, kopf.extras), ' of ' + kopf.extrasGesamt + ' extras unlocked'])
          ])
        ]),
        jsx('div', { key: 'tabs', role: 'tablist', 'aria-label': 'Achievement groups', className: 'DynamicBackgrounds-trophyTabs' }, seite.reiter.map(r => jsx('button', {
          key: r.id, type: 'button', role: 'tab', 'aria-selected': r.id === seite.aktiv,
          className: 'DynamicBackgrounds-trophyTab' + (r.id === seite.aktiv ? ' active' : ''),
          onClick: () => setReiter(r.id)
        }, r.anzahl == null ? r.text : [r.text, jsx('span', { key: 'c', className: 'DynamicBackgrounds-trophyTabCount' }, r.anzahl)]))),
        istRewards ? null : jsx('div', { key: 'ctl', className: 'DynamicBackgrounds-trophyControls' }, [
          jsx('div', { key: 'f', className: 'DynamicBackgrounds-filterChips', role: 'group', 'aria-label': 'Filter' }, TROPHAEEN_FILTER.map(([id, text]) => jsx('button', {
            key: id, type: 'button', 'aria-pressed': id === seite.filter,
            className: 'DynamicBackgrounds-filterChip' + (id === seite.filter ? ' active' : ''),
            onClick: () => setFilter(id)
          }, text))),
          jsx('input', {
            key: 's', type: 'search', className: 'DynamicBackgrounds-trophySearch', placeholder: 'Search by name', 'aria-label': 'Search achievements by name', value: suche,
            onChange: e => setSuche(e.target.value),
            onKeyDown: e => { if (e.key === 'Escape' && suche) { e.stopPropagation(); setSuche(''); } }
          })
        ]),
        ...(istRewards ? belohnungsAnsicht(belohnungen, titel, settings) : seite.gruppen.length ? seite.gruppen.map(g => jsx('section', { key: g.bereich, className: 'DynamicBackgrounds-settingsSection' }, [
          jsx('h3', { key: 't', className: 'DynamicBackgrounds-sectionTitle' }, g.bereich),
          jsx('div', { key: 'g', className: 'DynamicBackgrounds-trophyGrid' }, g.karten.map(karte))
        ])) : [jsx('p', { key: 'leer', className: 'DynamicBackgrounds-sectionHint' }, 'No achievements match.')])
      ] : [jsx('p', { key: 'leer', className: 'DynamicBackgrounds-sectionHint' }, 'Achievements are loading.')])
    ]);
  }

  function belohnungsAnsicht(belohnungen, titel, settings) {
    const statusText = e => e.status === 'free' ? 'Unlocked' : e.status === 'soon' ? 'Unlocked, coming soon' : 'Locked';
    const eintrag = e => jsx('div', { key: e.id, className: 'DynamicBackgrounds-rewardItem' + (e.gewaehlt ? ' on' : ''), 'data-status': e.status }, [
      jsx('div', { key: 'h', className: 'DynamicBackgrounds-rewardHead' }, [
        e.status === 'locked' ? symbol(BAR_ICONS.lock, 13, 'l') : null,
        jsx('span', { key: 'n', className: 'DynamicBackgrounds-rewardName' }, e.name),
        jsx('span', { key: 's', className: 'DynamicBackgrounds-rewardStatus' }, statusText(e))
      ]),
      jsx('p', { key: 'b', className: 'DynamicBackgrounds-trophyText' }, e.bedingung),
      e.anwendbar ? jsx('button', {
        key: 'a', type: 'button', 'aria-pressed': e.gewaehlt, className: 'DynamicBackgrounds-filterChip' + (e.gewaehlt ? ' active' : ''),
        onClick: () => setzeEinstellung(e.feld[0], e.feld[1], e.gewaehlt ? e.standard : e.wert)
      }, e.gewaehlt ? 'Applied' : 'Apply') : null
    ]);
    return [
      jsx('p', { key: 'note', className: 'DynamicBackgrounds-sectionHint' }, 'Unlocked extras can be applied here. Extras marked "coming soon" are unlocked, but their effect is still to come.'),
      ...belohnungsGruppen(belohnungen, titel, settings).map(g => jsx('section', { key: g.art, className: 'DynamicBackgrounds-settingsSection' }, [
        jsx('h3', { key: 't', className: 'DynamicBackgrounds-sectionTitle' }, g.text + ' (' + g.freigeschaltet + ' of ' + g.gesamt + ')'),
        jsx('div', { key: 'g', className: 'DynamicBackgrounds-rewardGrid' }, g.eintraege.map(eintrag))
      ]))
    ];
  }

  function SettingsView({ categories, onBack }) {
    const [settings] = useSettings();
    const { verborgen } = usePrivacy();
    const tr = settings.transition || {};
    const sl = settings.slideshow || {};
    const adj = settings.adjustment || {};
    const ach = settings.achievements || {};
    const { belohnungen, titel } = useErfolge();
    const funken = (() => { const b = (belohnungen || []).find(x => x.id === 'ember-sparks'); return { status: b?.status || 'locked', hinweis: b ? extraHinweis(b) : '' }; })();
    const filter = diashowKategorien(sl);
    const profil = runtime.profile && aktivesProfil();
    const scope = (key, text, detail) => jsx('h3', {
      key, className: 'DynamicBackgrounds-profileScope'
    }, [jsx('strong', { key: 'text' }, text), jsx('span', { key: 'detail', title: detail }, detail)]);

    useEffect(() => {
      const onKey = e => { if (e.key === 'Escape') { e.stopPropagation(); onBack(); } };
      document.addEventListener('keydown', onKey);
      return () => document.removeEventListener('keydown', onKey);
    }, [onBack]);

    const regler = (schluessel, label) => {
      const a = ANPASSUNGEN[schluessel];
      return jsx(SliderRow, {
        key: schluessel,
        label,
        value: adj[schluessel] ?? defaultSettings.adjustment[schluessel],
        min: a.min, max: a.max, step: a.nachkomma ? Math.pow(10, -a.nachkomma) : 1,
        suffix: a.einheit ? ' ' + a.einheit : '',
        standard: defaultSettings.adjustment[schluessel],
        onLive: v => zeigeAnpassung(schluessel, v),
        onCommit: v => setzeEinstellung('adjustment', schluessel, v)
      });
    };
    const kategorienChip = (key, text, aktiv, onClick) => jsx('button', {
      key, type: 'button', 'aria-pressed': aktiv,
      className: 'DynamicBackgrounds-filterChip' + (aktiv ? ' active' : ''),
      onClick
    }, text);

    return jsx('div', { className: 'DynamicBackgrounds-settingsView' }, [
      jsx('div', { key: 'top', className: 'DynamicBackgrounds-settingsTop' }, [
        jsx('button', {
          key: 'back',
          type: 'button',
          className: 'DynamicBackgrounds-chip back',
          title: 'Back to the collection',
          onClick: onBack
        }, [
          jsx('svg', { key: 'i', width: 16, height: 16, viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true' }, jsx('path', { d: BAR_ICONS.back })),
          jsx('span', { key: 't' }, 'Back')
        ]),
        jsx('h2', { key: 'h', className: 'DynamicBackgrounds-settingsHeading' }, 'Settings')
      ]),
      jsx('div', { key: 'body', className: ['DynamicBackgrounds-settingsBody', runtime.scrollbar?.thin].filter(Boolean).join(' ') }, [
        profil && profil.uid !== runtime.profile.gewaehlt ? jsx('p', {
          key: 'temporary', className: 'DynamicBackgrounds-profileEditing'
        }, [profilIcon(PROFIL_ICONS.clock, 'clock'), jsx('span', { key: 'note' }, `You are editing ${profil.name}. Changes stay in this profile.`)]) : null,
        scope('profileScope', 'In this profile', profil?.name),
        jsx(SettingsSection, { key: 'playback', id: 'playback', title: 'Slideshow', bereich: 'playback', settings }, [
          jsx(SwitchRow, { key: 'on', label: 'Change images automatically', checked: !!sl.enabled, onChange: v => setzeEinstellung('slideshow', 'enabled', v) }),
          jsx(SliderRow, { key: 'int', label: 'Interval', value: (sl.interval ?? defaultSettings.slideshow.interval) / 1000, min: 1, max: 600, suffix: ' s', freiesFeld: true, standard: defaultSettings.slideshow.interval / 1000, onCommit: v => setzeEinstellung('slideshow', 'interval', v * 1000) }),
          jsx(SwitchRow, { key: 'shuf', label: 'Shuffle', note: 'Shows each image once per shuffle round.', checked: !!sl.shuffle, onChange: v => setzeEinstellung('slideshow', 'shuffle', v) }),
          jsx(SwitchRow, { key: 'fav', label: 'Favorites only', note: 'Uses all images while none is marked as favorite.', checked: !!sl.favoritesOnly, onChange: v => setzeEinstellung('slideshow', 'favoritesOnly', v) }),
          jsx('div', { key: 'cat', className: 'DynamicBackgrounds-row stacked' }, [
            jsx('span', { key: 'l', className: 'DynamicBackgrounds-rowLabel' }, 'Categories used'),
            jsx('div', { key: 'c', className: 'DynamicBackgrounds-filterChips' }, [
              kategorienChip('all', 'All categories', !filter.length, () => setzeKategorienFilter([])),
              ...[...categories].sort(vergleicheKategorien).map(cat => kategorienChip(cat, cat, filter.includes(cat),
                () => setzeKategorienFilter(filter.includes(cat) ? filter.filter(c => c !== cat) : [...filter, cat])))
            ])
          ])
        ]),
        jsx(SettingsSection, { key: 'image', id: 'image', title: 'Adjustments', hint: 'Position only moves the image where it is larger than the screen. Parallax makes the image follow the mouse a little; 0 turns it off and it stays off while reduced motion is requested.', bereich: 'image', settings }, [
          regler('dimming', 'Dimming'),
          jsx(SwitchRow, { key: 'autoDimming', label: 'Auto-dim bright images', checked: adj.autoDimming === true, onChange: v => setzeEinstellung('adjustment', 'autoDimming', v) }),
          regler('blur', 'Blur'),
          regler('grayscale', 'Grayscale'),
          regler('saturate', 'Saturation'),
          regler('contrast', 'Contrast'),
          regler('xPosition', 'Position X'),
          regler('yPosition', 'Position Y'),
          regler('parallax', 'Parallax')
        ]),
        jsx(SettingsSection, { key: 'transition', id: 'transition', title: 'Transition', hint: 'How the background changes from one image to the next.', bereich: 'transition', settings }, [
          jsx(SwitchRow, { key: 'on', label: 'Animate image changes', checked: !!tr.enabled, onChange: v => setzeEinstellung('transition', 'enabled', v) }),
          jsx(SliderRow, { key: 'dur', label: 'Duration', value: tr.duration ?? defaultSettings.transition.duration, min: 0, max: 10000, step: 50, suffix: ' ms', standard: defaultSettings.transition.duration, disabled: !tr.enabled, onCommit: v => setzeEinstellung('transition', 'duration', v) }),
          jsx(EffectGrid, { key: 'fx', label: 'Transition effect', kind: 'transition', effects: waehlbareArten(transitionTypes, belohnungen, 'transition'), value: tr.type || 'fade', onSelect: n => setzeEinstellung('transition', 'type', n), gesperrt: gesperrteExtras(belohnungen, 'transition', waehlbareArten(transitionTypes, belohnungen, 'transition').map(([n]) => n)) })
        ]),
        jsx(SettingsSection, { key: 'ambient', id: 'ambient', title: 'Ambient', hint: 'Slow motion that stays on the image. It works with every transition, even when transitions are off. Atmosphere adds smoke, glitter, snow, blossoms and more above the image and combines with any ambient effect.', bereich: 'ambient', settings }, [
          jsx(EffectGrid, { key: 'fx', label: 'Ambient effect', kind: 'ambient', effects: waehlbareArten(ambientTypes, belohnungen, 'ambient'), value: tr.ambient || 'none', onSelect: n => setzeEinstellung('transition', 'ambient', n), gesperrt: gesperrteExtras(belohnungen, 'ambient', waehlbareArten(ambientTypes, belohnungen, 'ambient').map(([n]) => n)) }),
          jsx(SliderRow, {
            key: 'speed', label: 'Speed', value: tr.ambientSpeed ?? defaultSettings.transition.ambientSpeed, min: 10, max: 600, step: 5, suffix: ' %', standard: defaultSettings.transition.ambientSpeed,
            disabled: (tr.ambient || 'none') === 'none',
            onLive: v => backgroundLayer.bgContainer()?.style.setProperty('--dynbg-ambient-factor', String(100 / (v || 100))),
            onCommit: v => setzeEinstellung('transition', 'ambientSpeed', v)
          }),
          jsx('div', { key: 'atl', className: 'DynamicBackgrounds-row stacked' }, jsx('span', { className: 'DynamicBackgrounds-rowLabel' }, 'Atmosphere')),
          jsx(EffectGrid, { key: 'atfx', label: 'Atmosphere effect', kind: 'atmosphere', effects: waehlbareArten(atmosphereTypes, belohnungen, 'atmosphere'), value: tr.atmosphere || 'none', onSelect: n => setzeEinstellung('transition', 'atmosphere', n), gesperrt: gesperrteExtras(belohnungen, 'atmosphere', waehlbareArten(atmosphereTypes, belohnungen, 'atmosphere').map(([n]) => n)) }),
          jsx(SliderRow, {
            key: 'atst', label: 'Atmosphere strength', value: tr.atmosphereStrength ?? defaultSettings.transition.atmosphereStrength, min: ATMOSPHERE_GRENZEN.strength.min, max: ATMOSPHERE_GRENZEN.strength.max, step: 1, suffix: ' %', standard: defaultSettings.transition.atmosphereStrength,
            disabled: (tr.atmosphere || 'none') === 'none',
            onLive: v => atmosphaere.zeigeWert('strength', v),
            onCommit: v => setzeEinstellung('transition', 'atmosphereStrength', v)
          }),
          jsx(SliderRow, {
            key: 'atsp', label: 'Atmosphere speed', value: tr.atmosphereSpeed ?? defaultSettings.transition.atmosphereSpeed, min: ATMOSPHERE_GRENZEN.speed.min, max: ATMOSPHERE_GRENZEN.speed.max, step: 5, suffix: ' %', standard: defaultSettings.transition.atmosphereSpeed,
            disabled: (tr.atmosphere || 'none') === 'none',
            onLive: v => atmosphaere.zeigeWert('speed', v),
            onCommit: v => setzeEinstellung('transition', 'atmosphereSpeed', v)
          }),
          jsx(SwitchRow, { key: 'atp', label: 'Pause when Discord is not focused', note: 'The atmosphere always stands still while the window is hidden.', checked: settings.atmospherePause === true, onChange: v => setzeEinstellung(null, 'atmospherePause', v) })
        ]),
        jsx(SettingsSection, { key: 'ember', id: 'ember', title: 'Ember and smoke', hint: 'Lets the cigarette in an image glow and smoke. Right-click an image in a category and choose "Place ember and smoke" to set the places. The image itself is never changed. Look and timing are set per image in the ember editor.', bereich: 'ember', settings }, [
          jsx(SwitchRow, { key: 'on', label: 'Show ember and smoke', checked: settings.ember.enabled, onChange: v => setzeEinstellung('ember', 'enabled', v) }),
          jsx(SwitchRow, { key: 'gl', label: 'Ember', note: 'Off: smoke is only exhaled, no ember glows or smokes.', checked: settings.ember.glow, disabled: !settings.ember.enabled, onChange: v => setzeEinstellung('ember', 'glow', v) }),
          jsx(SwitchRow, { key: 'ex', label: 'Exhale', note: 'Off: only the ember glows and smokes, nobody blows out smoke.', checked: settings.ember.exhale, disabled: !settings.ember.enabled, onChange: v => setzeEinstellung('ember', 'exhale', v) }),
          jsx(SwitchRow, { key: 'sp0', label: 'Sparks', note: funken.status === 'free' ? 'Tiny sparks now and then lift off the ember, more when it is drawn on.' : 'Locked: ' + funken.hinweis, checked: settings.ember.sparks === true && funken.status === 'free', disabled: !settings.ember.enabled || !settings.ember.glow || funken.status !== 'free', onChange: v => setzeEinstellung('ember', 'sparks', v) })
        ]),
        scope('sharedScope', 'For all profiles', 'Images, privacy, shortcuts'),
        jsx(SettingsSection, { key: 'privacy', id: 'privacy', title: 'Privacy', hint: 'Mark categories as private, then hide them with one switch. Hidden categories disappear from the manager and are never shown as background. Only the display is filtered: saving, backups and exports always include every image.', bereich: 'privacy', settings }, [
          jsx(SwitchRow, { key: 'hide', label: 'Hide private categories', note: 'The same switch as in the header of the manager.', checked: !!settings.privacyHidden, onChange: v => setzeEinstellung(null, 'privacyHidden', v) }),
          jsx(SwitchRow, { key: 'auto', label: 'Hide automatically in Streamer Mode', note: 'Private categories are hidden while Discord\'s Streamer Mode is on, or when its state cannot be read.', checked: settings.privacyAuto !== false, onChange: v => setzeEinstellung(null, 'privacyAuto', v) }),
          jsx(KeyRow, { key: 'key', label: 'Switch key', name: 'Privacy switch', schluessel: 'privacyKey', anderer: 'photoKey' }),
          jsx('div', { key: 'cat', className: 'DynamicBackgrounds-row stacked' }, [
            jsx('span', { key: 'l', className: 'DynamicBackgrounds-rowLabel' }, 'Private categories'),
            verborgen
              ? jsx('span', { key: 'n', className: 'DynamicBackgrounds-rowNote' }, 'Private categories are hidden right now. Show them to change this list.')
              : jsx('div', { key: 'c', className: 'DynamicBackgrounds-filterChips' }, [...categories].sort(vergleicheKategorien).map(cat =>
                  kategorienChip(cat, cat, istPrivateKategorie(settings, cat),
                    () => settingsStore.setze(prev => mitPrivaterKategorie(prev, cat, !istPrivateKategorie(prev, cat))))))
          ])
        ]),
        jsx(SettingsSection, { key: 'points', id: 'ember-points', title: 'Ember and smoke points', settings }, [
          jsx('div', { key: 'weg', className: 'DynamicBackgrounds-row' }, [
            jsx('span', { key: 'l', className: 'DynamicBackgrounds-rowLabel' }, 'Points of all images'),
            kategorienChip('wegKnopf', 'Remove all', false, () => {
              if (!glutDaten.hatWelche()) return UI.showToast('There are no points to remove.', { type: 'info' });
              UI.showConfirmationModal('Remove all points', 'This removes the ember and smoke of every image, including hidden ones. The images themselves stay untouched.', {
                danger: true,
                confirmText: 'Remove all',
                onConfirm: () => { emberEditor.schliesse(); glutDaten.leereAlle(); glut.erneuere(); UI.showToast('All points removed.', { type: 'success' }); }
              });
            })
          ])
        ]),
        jsx(SettingsSection, { key: 'hover', id: 'hover', title: 'Category hover', hint: 'What a category stack does when the mouse moves over it. Random gives every category its own effect until the manager is closed.', bereich: 'hover', settings }, [
          jsx(EffectGrid, { key: 'fx', label: 'Category hover effect', kind: 'hover', effects: [...Object.entries(hoverEffects), [HOVER_RANDOM, 'Random']], value: settings.hoverEffect || HOVER_STANDARD, onSelect: n => setzeEinstellung(null, 'hoverEffect', n) })
        ]),
        jsx(SettingsSection, { key: 'photo', id: 'photo', title: 'Photo mode', hint: 'Hold the key to hide Discord and see only the background. Dimming and blur are off while it is active. The key works only while Discord has focus and never types into text fields. Private categories stay hidden while they are hidden.', bereich: 'photo', settings }, [
          jsx(KeyRow, { key: 'key', label: 'Hold key', name: 'Photo mode', schluessel: 'photoKey', anderer: 'privacyKey', note: 'A key without Ctrl, Alt or Meta must be a function key.' })
        ]),
        jsx(SettingsSection, { key: 'achievements', id: 'achievements', title: 'Achievements', hint: 'Cards with levels for collecting, sorting and trying things out. They only change how things look and never lock a feature. Progress stays on this computer. Pop-ups never show images or category names.', bereich: 'achievements', settings }, [
          jsx(SwitchRow, { key: 'on', label: 'Achievements', note: 'Off: nothing is counted, no pop-ups, no trophy page. Progress is kept.', checked: !!ach.enabled, onChange: v => schalteErfolge(v) }),
          jsx(SwitchRow, { key: 'pop', label: 'Pop-ups', note: 'A small card appears when you reach a level. Hidden while Streamer Mode or the privacy switch is on.', checked: ach.popups !== false, disabled: !ach.enabled, onChange: v => setzeEinstellung('achievements', 'popups', v) }),
          ...[['popup', 'Popup style', 'Default'], ['scheme', 'Manager scheme', 'Default'], ['frame', 'Tile frame', 'None'], ['shine', 'Tile shine', 'None'], ['title', 'Title', 'None']].map(([art, text, neutral]) =>
            jsx(ExtraAuswahl, { key: 'x-' + art, label: text, art, neutral, belohnungen, titel, settings })),
          jsx('div', { key: 'reset', className: 'DynamicBackgrounds-row' }, [
            jsx('span', { key: 'l', className: 'DynamicBackgrounds-rowLabel' }, 'Progress'),
            jsx(ResetErfolgeKnopf, { key: 'k', disabled: !ach.enabled })
          ])
        ]),
        jsx(HelpSection, { key: 'help', settings })
      ])
    ]);
  }

  function schalteErfolge(an) {
    return Promise.resolve().then(() => erfolge.schalte(an)).catch(err => console.error('[DynamicBackgrounds] Achievements could not be switched:', err));
  }

  function setzeErfolgeZurueck() {
    try {
      erfolge.zuruecksetzen();
      UI.showToast('Achievements reset.', { type: 'success' });
      return true;
    } catch (err) {
      console.error('[DynamicBackgrounds] Achievements could not be reset:', err);
      UI.showToast('Achievements could not be reset.', { type: 'error' });
      return false;
    }
  }

  function ResetErfolgeKnopf({ disabled }) {
    const [sicher, setSicher] = useState(false);
    useEffect(() => {
      if (!sicher) return undefined;
      const t = setTimeout(() => setSicher(false), 4000);
      return () => clearTimeout(t);
    }, [sicher]);
    return jsx('button', {
      type: 'button', disabled,
      className: 'DynamicBackgrounds-filterChip' + (sicher ? ' active' : ''),
      onBlur: () => setSicher(false),
      onClick: () => {
        if (!sicher) return setSicher(true);
        setSicher(false);
        setzeErfolgeZurueck();
      }
    }, sicher ? 'Sure? Click again' : 'Reset achievements');
  }

