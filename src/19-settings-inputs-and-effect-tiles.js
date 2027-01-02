  function SliderRow({ label, value, min, max, step = 1, suffix = '', standard, disabled, onLive, onCommit, freiesFeld = false }) {
    const nachkomma = (String(step).split('.')[1] || '').length;
    const runde = v => Number(Math.min(max, Math.max(min, v)).toFixed(nachkomma));
    const [live, setLive] = useState(value);
    const [text, setText] = useState(String(value));
    const timer = useRef(0);
    const offen = useRef(null);
    const commitRef = useRef(onCommit);
    commitRef.current = onCommit;
    const speichere = useCallback(() => {
      clearTimeout(timer.current);
      timer.current = 0;
      if (offen.current === null) return;
      const v = offen.current;
      offen.current = null;
      commitRef.current(v);
    }, []);
    useEffect(() => {
      if (offen.current !== null) return;
      setLive(value);
      setText(String(value));
    }, [value]);
    useEffect(() => speichere, []);
    const setze = v => {
      setLive(v);
      setText(String(v));
      onLive?.(v);
      offen.current = v;
      clearTimeout(timer.current);
      timer.current = setTimeout(speichere, 300);
    };
    const ausFeld = n => freiesFeld ? Math.max(min, n) : runde(n);
    const uebernimmText = () => {
      const n = text.trim() === '' ? NaN : Number(text);
      if (!Number.isFinite(n)) return setText(String(live));
      if (offen.current === null && ausFeld(n) === value) return setText(String(value));
      setze(ausFeld(n));
      speichere();
    };
    const hatStandard = standard !== undefined;
    const aufStandard = hatStandard && runde(live) === runde(standard);
    const zuruecksetzen = () => {
      if (!hatStandard) return;
      clearTimeout(timer.current);
      timer.current = 0;
      offen.current = null;
      const v = runde(standard);
      setLive(v);
      setText(String(v));
      onLive?.(v);
      commitRef.current(v);
    };
    const anteil = max > min ? Math.min(100, (live - min) / (max - min) * 100) : 0;
    return jsx('div', { className: 'DynamicBackgrounds-row slider' + (disabled ? ' is-disabled' : '') }, [
      jsx('span', { key: 'l', className: 'DynamicBackgrounds-rowLabel' }, label),
      jsx('input', {
        key: 'r',
        type: 'range',
        className: 'DynamicBackgrounds-range',
        'aria-label': label,
        min, max, step, disabled,
        value: live,
        style: { '--fill': anteil + '%' },
        onChange: e => setze(runde(Number(e.target.value))),
        onPointerUp: speichere,
        onBlur: speichere
      }),
      jsx('span', { key: 'v', className: 'DynamicBackgrounds-rowValue' }, [
        jsx('input', {
          key: 'i',
          type: 'number',
          className: 'DynamicBackgrounds-numField',
          'aria-label': label + ' value',
          min, disabled,
          max: freiesFeld ? undefined : max,
          step: freiesFeld ? 'any' : step,
          value: text,
          onChange: e => setText(e.target.value),
          onBlur: uebernimmText,
          onKeyDown: e => { if (e.key === 'Enter') e.target.blur(); }
        }),
        jsx('span', { key: 's', className: 'DynamicBackgrounds-rowUnit' }, suffix.trim())
      ]),
      hatStandard ? jsx('button', {
        key: 'x',
        type: 'button',
        className: 'DynamicBackgrounds-valueReset',
        disabled: disabled || aufStandard,
        title: aufStandard ? 'Already the default' : 'Reset to default (' + runde(standard) + suffix + ')',
        'aria-label': 'Reset ' + label + ' to default',
        onMouseDown: e => e.preventDefault(),
        onClick: zuruecksetzen
      }, jsx('svg', { width: 14, height: 14, viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true' }, jsx('path', { d: BAR_ICONS.reset }))) : jsx('span', { key: 'x', 'aria-hidden': 'true' })
    ]);
  }

  function SettingsSection({ id, title, hint, bereich, settings, children }) {
    const geaendert = !!bereich && bereichGeaendert(settings, bereich, defaultSettings);
    return jsx('section', { className: 'DynamicBackgrounds-settingsSection', 'aria-labelledby': 'DynamicBackgrounds-sec-' + id }, [
      jsx('header', { key: 'h', className: 'DynamicBackgrounds-sectionHead' }, [
        jsx('h3', { key: 't', id: 'DynamicBackgrounds-sec-' + id, className: 'DynamicBackgrounds-sectionTitle' }, title),
        bereich && jsx('button', {
          key: 'r',
          type: 'button',
          className: 'DynamicBackgrounds-sectionReset',
          disabled: !geaendert,
          title: geaendert ? 'Reset this section to its defaults' : 'Already at the defaults',
          'aria-label': 'Reset ' + title + ' to defaults',
          onClick: () => setzeBereichZurueck(bereich)
        }, [
          jsx('span', { key: 'i', 'aria-hidden': 'true' }, '↺'),
          jsx('span', { key: 't' }, 'Reset')
        ])
      ]),
      hint ? jsx('p', { key: 'p', className: 'DynamicBackgrounds-sectionHint' }, hint) : null,
      jsx('div', { key: 'b', className: 'DynamicBackgrounds-sectionBody' }, children)
    ]);
  }

  const SCHERBEN_KACHEL = [
    ['0 0, 40% 0, 46% 48%', -10, 22, -24, '20% 16%'],
    ['0 0, 46% 48%, 0 60%', -14, 30, 18, '12% 40%'],
    ['40% 0, 100% 0, 100% 45%, 46% 48%', 12, 26, 22, '70% 25%'],
    ['46% 48%, 100% 45%, 100% 100%', 16, 40, -16, '80% 70%'],
    ['46% 48%, 100% 100%, 60% 100%', 6, 44, 20, '60% 85%'],
    ['0 60%, 46% 48%, 60% 100%, 0 100%', -8, 42, -20, '25% 80%']
  ];

  function EffectTile({ kind, name, label, selected, onSelect }) {
    const [frisch, setFrisch] = useState(false);
    const [fokus, setFokus] = useState(false);
    const [lauf, setLauf] = useState(0);
    const timer = useRef(0);
    useEffect(() => () => clearTimeout(timer.current), []);
    useEffect(() => {
      const namen = kind === 'transition' ? UEBERGANG_TEXTUREN[name] : kind === 'atmosphere' ? ATMOSPHERE_TEXTUREN[name] : null;
      return namen ? texturen.nimm(namen) : undefined;
    }, [kind, name]);
    const waehle = () => {
      onSelect(name);
      setFrisch(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => { setFrisch(false); setLauf(n => n + 1); }, 2000);
    };
    const [maus, setMaus] = useState(false);
    const an = frisch || fokus || maus;
    const [stapel, setStapel] = useState({ offset: 0, rot: false });
    useEffect(() => {
      if (kind !== 'hover' || name === HOVER_RANDOM || !an || prefersReducedMotion()) return undefined;
      const dauer = stapelDauer(name, 3, false);
      let tm = 0;
      const schritt = () => {
        setStapel(p => ({ offset: (p.offset + 1) % 3, rot: true }));
        tm = setTimeout(() => { setStapel(p => ({ ...p, rot: false })); tm = setTimeout(schritt, 450); }, dauer);
      };
      tm = setTimeout(schritt, 150);
      return () => { clearTimeout(tm); setStapel({ offset: 0, rot: false }); };
    }, [an, kind, name]);
    let vorschau;
    if (kind === 'hover' && name !== HOVER_RANDOM) {
      vorschau = jsx('div', { className: 'DynamicBackgrounds-categoryStack DynamicBackgrounds-fxStack' + (an ? ' is-fresh' : ''), 'data-hover': name },
        jsx('div', { className: 'DynamicBackgrounds-stackFan' },
          stapelPlan(3, stapel.offset, stapel.rot).map(k => jsx('div', {
            key: k.index,
            className: 'DynamicBackgrounds-stackCard DynamicBackgrounds-fxCard c' + k.index,
            style: { ...stapelKartenStil(name, k, stapel.rot ? 'vor' : 'ruhe', prefersReducedMotion()), opacity: 1 }
          }))));
    } else if (kind === 'hover') {
      vorschau = jsx('span', { className: 'DynamicBackgrounds-fxDice', 'aria-hidden': 'true' },
        jsx('svg', { width: 34, height: 34, viewBox: '0 0 24 24', fill: 'currentColor' },
          jsx('path', { d: 'M5 3h14a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2zm3 4a1.4 1.4 0 100 2.8A1.4 1.4 0 008 7zm8 0a1.4 1.4 0 100 2.8A1.4 1.4 0 0016 7zm-4 4.6a1.4 1.4 0 100 2.8 1.4 1.4 0 000-2.8zM8 14.2a1.4 1.4 0 100 2.8 1.4 1.4 0 000-2.8zm8 0a1.4 1.4 0 100 2.8 1.4 1.4 0 000-2.8z' })));
    } else if (kind === 'transition') {
      vorschau = name === 'shatter'
        ? [jsx('span', { key: 'b', className: 'DynamicBackgrounds-pv b' }), ...SCHERBEN_KACHEL.map(([umriss, tx, ty, tr, o], i) => jsx('span', { key: 'a' + i, className: 'DynamicBackgrounds-pv a', style: { clipPath: 'polygon(' + umriss + ')', transformOrigin: o, '--tx': tx + 'px', '--ty': ty + 'px', '--tr': tr + 'deg' } }))]
        : [jsx('span', { key: 'a', className: 'DynamicBackgrounds-pv a' }), jsx('span', { key: 'b', className: 'DynamicBackgrounds-pv b' })];
    } else {
      vorschau = [jsx('span', { key: 'a', className: 'DynamicBackgrounds-pv a' }), name === 'none' ? null : jsx('span', { key: 'o', className: 'DynamicBackgrounds-pv over' })];
    }
    return jsx('button', {
      type: 'button',
      role: 'radio',
      'aria-checked': !!selected,
      className: 'DynamicBackgrounds-fxTile' + (selected ? ' on' : '') + (frisch ? ' is-fresh' : ''),
      'data-kind': kind,
      'data-fx': name,
      onClick: waehle,
      onMouseEnter: () => setMaus(true),
      onMouseLeave: () => setMaus(false),
      onFocus: e => setFokus(!!e.target.matches?.(':focus-visible')),
      onBlur: () => setFokus(false)
    }, [
      jsx('span', {
        key: 's' + (kind === 'hover' ? '' : lauf),
        className: 'DynamicBackgrounds-fxStage',
        style: kind === 'transition' ? { '--pv': 'DynamicBackgrounds-pv-' + name }
          : kind === 'ambient' ? {
              '--pv': ['kenburns', 'drift', 'pulse', 'glitch', 'sway', 'dream'].includes(name) ? 'DynamicBackgrounds-pva-' + name : 'none',
              '--pvo': ['grain', 'scanlines'].includes(name) ? 'DynamicBackgrounds-pva-' + name : 'none'
            }
          : undefined
      }, vorschau),
      jsx('span', { key: 'l', className: 'DynamicBackgrounds-fxLabel' }, label),
      selected ? jsx('svg', { key: 'c', className: 'DynamicBackgrounds-fxCheck', width: 16, height: 16, viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true' }, jsx('path', { d: BAR_ICONS.check })) : null
    ]);
  }

  function LockedTile({ kind, name, label, hinweis }) {
    return jsx('button', {
      type: 'button', role: 'radio', 'aria-checked': false, 'aria-disabled': true, disabled: true, title: hinweis,
      className: 'DynamicBackgrounds-fxTile locked', 'data-kind': kind, 'data-fx': name
    }, [
      jsx('span', { key: 's', className: 'DynamicBackgrounds-fxStage DynamicBackgrounds-fxLocked' }, symbol(BAR_ICONS.lock, 22)),
      jsx('span', { key: 'l', className: 'DynamicBackgrounds-fxLabel' }, label),
      jsx('span', { key: 'h', className: 'DynamicBackgrounds-fxHint' }, hinweis)
    ]);
  }

  function EffectGrid({ label, kind, effects, value, onSelect, gesperrt }) {
    return jsx('div', { className: 'DynamicBackgrounds-fxGrid', role: 'radiogroup', 'aria-label': label }, [
      ...effects.map(([name, text]) => jsx(EffectTile, { key: name, kind, name, label: text, selected: value === name, onSelect })),
      ...(gesperrt || []).map(g => jsx(LockedTile, { key: 'x-' + g.id, kind, name: g.wert, label: g.name, hinweis: g.hinweis }))
    ]);
  }

  function ExtraAuswahl({ label, art, neutral, belohnungen, titel, settings }) {
    const eintraege = belohnungen.filter(b => b.art === art && b.feld);
    if (!eintraege.length) return null;
    const [gruppe, schluessel] = eintraege[0].feld, standard = eintraege[0].standard;
    const aktuell = settings[gruppe]?.[schluessel] ?? standard;
    const knopf = (key, text, wert, hinweis) => jsx('button', {
      key, type: 'button', disabled: !!hinweis, 'aria-pressed': !hinweis && aktuell === wert, title: hinweis || undefined,
      className: 'DynamicBackgrounds-filterChip' + (hinweis ? ' locked' : '') + (!hinweis && aktuell === wert ? ' active' : ''),
      onClick: () => setzeEinstellung(gruppe, schluessel, wert)
    }, hinweis ? [
      jsx('span', { key: 'n', className: 'DynamicBackgrounds-extraName' }, [symbol(BAR_ICONS.lock, 12, 'l'), text]),
      jsx('small', { key: 'h', className: 'DynamicBackgrounds-extraHint' }, hinweis)
    ] : text);
    const knoepfe = [knopf('standard', neutral, standard)];
    for (const b of eintraege) {
      if (art === 'title') {
        if (b.status !== 'free') knoepfe.push(knopf(b.id, 'Titles', b.wert, extraHinweis(b)));
        else for (const t of titel) knoepfe.push(knopf('t-' + t.id, t.name, t.id));
      } else knoepfe.push(knopf(b.id, b.name, b.wert, extraHinweis(b)));
    }
    return jsx('div', { className: 'DynamicBackgrounds-row stacked' }, [
      jsx('div', { key: 't', className: 'DynamicBackgrounds-rowText' }, [
        jsx('span', { key: 'l', className: 'DynamicBackgrounds-rowLabel' }, label)
      ]),
      jsx('div', { key: 'c', className: 'DynamicBackgrounds-filterChips' + (art === 'title' ? ' scroll' : ''), role: 'group', 'aria-label': label }, knoepfe)
    ]);
  }

  function KeyRow({ label, name, note, schluessel, anderer }) {
    const [settings] = useSettings();
    const wert = settings[schluessel] ?? '';
    const standard = TASTEN_STANDARD[schluessel];
    const [aktiv, setAktiv] = useState(tasten.zeile());
    useEffect(() => { setAktiv(tasten.zeile()); return tasten.abonniereZeile(() => setAktiv(tasten.zeile())); }, []);
    const nimmtAuf = aktiv === schluessel;
    const setNimmtAuf = neu => {
      if (neu) tasten.waehleZeile(schluessel);
      else if (tasten.zeile() === schluessel) tasten.waehleZeile(null);
    };
    const [fehler, setFehler] = useState('');
    useEffect(() => {
      if (!nimmtAuf) return undefined;
      const taste = e => {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        if (e.key === 'Escape' && !e.ctrlKey && !e.altKey && !e.shiftKey && !e.metaKey) return setNimmtAuf(false);
        const kombi = tastenKombi(e);
        if (!kombi) return;
        const urteil = pruefeTaste(kombi, runtime.settings[anderer]);
        if (!urteil.ok) { setFehler(urteil.grund); return setNimmtAuf(false); }
        setFehler('');
        setzeEinstellung(null, schluessel, kombi);
        setNimmtAuf(false);
      };
      const ab = () => setNimmtAuf(false);
      window.addEventListener('keydown', taste, true);
      window.addEventListener('blur', ab);
      return () => {
        window.removeEventListener('keydown', taste, true);
        window.removeEventListener('blur', ab);
        if (tasten.zeile() === schluessel) tasten.waehleZeile(null);
      };
    }, [nimmtAuf, schluessel, anderer]);
    const setzeWert = v => { setFehler(''); setzeEinstellung(null, schluessel, v); };
    return jsx('div', { className: 'DynamicBackgrounds-row' }, [
      jsx('div', { key: 't', className: 'DynamicBackgrounds-rowText' }, [
        jsx('span', { key: 'l', className: 'DynamicBackgrounds-rowLabel' }, label),
        fehler || note ? jsx('span', { key: 'n', className: 'DynamicBackgrounds-rowNote', role: fehler ? 'alert' : undefined }, fehler || note) : null
      ]),
      jsx('div', { key: 'c', className: 'DynamicBackgrounds-keyControls' }, [
        jsx('button', {
          key: 'k',
          type: 'button',
          className: 'DynamicBackgrounds-keyBtn' + (nimmtAuf ? ' recording' : '') + (wert ? '' : ' empty'),
          'aria-label': name + ' key: ' + (nimmtAuf ? 'press a key' : tastenText(wert)),
          title: nimmtAuf ? 'Press the new key, Esc cancels' : 'Click, then press the new key',
          onClick: () => setNimmtAuf(!nimmtAuf)
        }, nimmtAuf ? 'Press a key...' : tastenText(wert)),
        jsx('button', {
          key: 'x',
          type: 'button',
          className: 'DynamicBackgrounds-keyClear',
          disabled: !wert,
          'aria-label': 'Clear the ' + name + ' key',
          title: wert ? 'Turn this key off' : 'Already off',
          onClick: () => setzeWert('')
        }, 'Clear'),
        jsx('button', {
          key: 'r',
          type: 'button',
          className: 'DynamicBackgrounds-valueReset',
          disabled: wert === standard,
          title: wert === standard ? 'Already the default' : 'Reset to default (' + tastenText(standard) + ')',
          'aria-label': 'Reset the ' + name + ' key to default',
          onClick: () => {
            const urteil = pruefeTaste(standard, runtime.settings[anderer]);
            if (!urteil.ok) return setFehler(urteil.grund);
            setzeWert(standard);
          }
        }, jsx('svg', { width: 14, height: 14, viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true' }, jsx('path', { d: BAR_ICONS.reset })))
      ])
    ]);
  }

  const LEERES_LEVEL = { level: 0, punkte: 0, bisNaechstes: 5, von: 0, bis: 5 };
  function useErfolge() {
    const lies = () => {
      try { return { karten: erfolge.karten(), level: erfolge.level(), belohnungen: erfolge.belohnungen(), titel: erfolge.titel() }; }
      catch (err) { console.error(err); return { karten: [], level: LEERES_LEVEL, belohnungen: [], titel: [] }; }
    };
    const [daten, setDaten] = useState(lies);
    useEffect(() => {
      setDaten(lies());
      return erfolge.beiAenderung(() => setDaten(lies()));
    }, []);
    return daten;
  }

  function useManagerExtras() {
    const [settings] = useSettings();
    useErfolge();
    return managerExtras(settings.achievements, erfolge.erlaubt);
  }

  const symbol = (pfad, groesse, key) => jsx('svg', { key, className: 'DynamicBackgrounds-miniIcon', width: groesse, height: groesse, viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true' }, jsx('path', { d: pfad }));

