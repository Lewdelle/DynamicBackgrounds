  const PROFIL_ICONS = {
    pencil: 'M3 17.25V21h3.75l11-11-3.75-3.75-11 11zM20.71 7.04a1 1 0 000-1.42l-2.33-2.33a1 1 0 00-1.42 0l-1.83 1.83 3.75 3.75z',
    clock: 'M12 2a10 10 0 100 20 10 10 0 000-20zm1 5v4.6l3.3 2-.8 1.3-4-2.4V7z',
    alert: 'M12 2a10 10 0 100 20 10 10 0 000-20zm-1.2 5h2.4v7h-2.4zm0 8.5h2.4V18h-2.4z',
    warn: 'M12 2.5L1 21.5h22zM10.9 10h2.2v5h-2.2zm0 6.5h2.2v2.2h-2.2z'
  };
  function profilIcon(d, key, size = 16) {
    return jsx('svg', { key, width: size, height: size, viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true' }, jsx('path', { d }));
  }

  function ProfilePicker() {
    const [ansicht, setAnsicht] = useState(null);
    const [name, setName] = useState('');
    const [fehler, setFehler] = useState('');
    const [speichert, setSpeichert] = useState(false);
    const wrap = useRef(null), panel = useRef(null), knopf = useRef(null), oeffner = useRef(null);
    const { liste, gewaehlt } = runtime.profile;
    const aktiv = aktivesProfil();
    const basis = liste.find(p => p.uid === gewaehlt);
    const voruebergehend = aktiv.uid !== gewaehlt;
    const menu = ansicht?.art === 'menu';
    const form = ansicht?.art === 'new' || ansicht?.art === 'rename';
    const nameFehler = form && name.trim() ? pruefeProfilName(name, ansicht.profil?.uid) : '';
    const amLimit = liste.length >= PROFIL_MAX;
    const letzter = liste.length === 1;
    const id = 'DynamicBackgrounds-profilePanel';
    const fehlId = id + '-error';
    const zeit = menu ? steuerung.regeln().zeit : null;

    function schliessen(fokus = true) {
      oeffner.current = null;
      setAnsicht(null);
      if (fokus) knopf.current?.focus();
    }

    function zurueck() {
      setFehler('');
      setAnsicht({ art: 'menu' });
    }

    useLayoutEffect(() => {
      if (!ansicht) return;
      if (menu) {
        const element = oeffner.current && panel.current?.querySelector(`[data-action="${oeffner.current}"]`);
        oeffner.current = null;
        const ziel = element && !element.disabled ? element : panel.current?.querySelector('[aria-checked="true"]');
        ziel?.focus();
      } else {
        const feld = panel.current?.querySelector('input');
        (feld || panel.current?.querySelector('[data-initial]'))?.focus();
        feld?.select();
      }
    }, [ansicht, menu]);

    useEffect(() => {
      if (!ansicht) return;
      const aussen = event => {
        if (menu && !speichert && !wrap.current?.contains(event.target)) schliessen(false);
      };
      const taste = event => {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        event.stopImmediatePropagation();
        if (speichert) return;
        if (menu) schliessen();
        else zurueck();
      };
      document.addEventListener('mousedown', aussen, true);
      document.addEventListener('keydown', taste, true);
      return () => {
        document.removeEventListener('mousedown', aussen, true);
        document.removeEventListener('keydown', taste, true);
      };
    }, [ansicht, menu, speichert]);

    function menuTasten(event) {
      if (speichert) return;
      if (event.key === 'Tab') {
        schliessen();
        return;
      }
      const zeile = event.target.closest('.DynamicBackgrounds-profileRow');
      const wahlen = Array.from(panel.current.querySelectorAll('[data-profile-choice]:not(:disabled)'));
      const start = wahlen.indexOf(zeile?.querySelector('[data-profile-choice]') || event.target);
      let ziel;
      if (event.key === 'ArrowDown') ziel = wahlen[(start + 1) % wahlen.length];
      else if (event.key === 'ArrowUp') ziel = wahlen[(start - 1 + wahlen.length) % wahlen.length];
      else if (event.key === 'Home') ziel = wahlen[0];
      else if (event.key === 'End') ziel = wahlen.at(-1);
      else if (zeile && (event.key === 'ArrowRight' || event.key === 'ArrowLeft')) {
        const knoepfe = Array.from(zeile.querySelectorAll('button:not(:disabled)'));
        ziel = knoepfe[knoepfe.indexOf(event.target) + (event.key === 'ArrowRight' ? 1 : -1)];
      } else return;
      event.preventDefault();
      event.stopPropagation();
      ziel?.focus();
    }

    function dialogTasten(event) {
      if (event.key !== 'Tab') return;
      const knoepfe = Array.from(panel.current.querySelectorAll('input:not(:disabled),button:not(:disabled)'));
      const grenze = event.shiftKey ? knoepfe[0] : knoepfe.at(-1);
      if (document.activeElement !== grenze && knoepfe.length) return;
      event.preventDefault();
      (event.shiftKey ? knoepfe.at(-1) : knoepfe[0])?.focus();
    }

    function zeige(art, profil, event) {
      oeffner.current = event.currentTarget.dataset.action;
      setName(art === 'rename' ? profil.name : '');
      setFehler('');
      setAnsicht({ art, profil });
    }

    async function speichern(arbeit, text, wechsel) {
      if (speichert) return;
      setSpeichert(true);
      setFehler('');
      try {
        await arbeit();
        schliessen();
      } catch (error) {
        console.error('[DynamicBackgrounds] ' + text, error);
        if (wechsel) setAnsicht({ art: 'error', retry: arbeit, reload: error.code === 'PROFIL_RELOAD' });
        else panel.current?.querySelector('input, [data-initial]')?.focus();
        setFehler(error.code === 'PROFIL_RELOAD' ? error.message : text);
      } finally {
        setSpeichert(false);
      }
    }

    const wechselFehler = 'Couldn’t switch profiles';
    const waehle = (profil, event) => {
      if (!voruebergehend && profil.uid === aktiv.uid) return schliessen();
      oeffner.current = event.currentTarget.dataset.action;
      speichern(() => wendeProfilAn(profil.uid, { basis: true }), wechselFehler, true);
    };
    const knopfText = (key, text, onClick, klasse = '', extras = {}) => jsx('button', {
      key, type: 'button', className: 'DynamicBackgrounds-profileButton' + klasse, onClick, disabled: speichert, ...extras
    }, text);
    const profilWerkzeug = (profil, art, d, disabled = false) => jsx('button', {
      key: art, type: 'button', role: 'menuitem', tabIndex: -1,
      'aria-label': (art === 'rename' ? 'Rename ' : 'Delete ') + profil.name,
      title: art === 'rename' ? 'Rename profile' : letzter ? 'The last profile can’t be deleted.' : 'Delete profile',
      className: 'DynamicBackgrounds-profileTool', disabled: disabled || speichert,
      'data-action': art + profil.uid, onClick: event => zeige(art, profil, event)
    }, profilIcon(d));
    const hinweis = (key, text, alarm = false) => jsx('p', {
      key, className: 'DynamicBackgrounds-profileNote' + (alarm ? ' error' : ''),
      id: alarm ? fehlId : undefined, role: alarm ? 'alert' : undefined
    }, alarm ? [profilIcon(PROFIL_ICONS.alert, 'icon', 14), text] : text);
    const zeilen = menu && liste.map(profil => {
      const zeiten = zeit.an ? zeit.liste.filter(({ ziel }) => ziel.art === 'profil' && ziel.ref === profil.uid).map(({ ab }) => ab) : [];
      const regelText = zeiten.length === 1 ? 'from ' + zeiten[0] : zeiten.length + ' times';
      return jsx('div', {
        key: profil.uid, role: 'group', 'aria-label': profil.name,
        className: 'DynamicBackgrounds-profileRow' + (profil.uid === aktiv.uid ? ' on' : '')
      }, [
        jsx('button', {
          key: 'pick', type: 'button', role: 'menuitemradio', tabIndex: -1, 'aria-checked': profil.uid === aktiv.uid,
          className: 'DynamicBackgrounds-moreItem', disabled: speichert, 'data-profile-choice': true,
          'data-action': 'pick' + profil.uid, onClick: event => waehle(profil, event)
        }, [
          jsx('span', { key: 'mark', className: 'DynamicBackgrounds-profileMark' }, profil.uid === aktiv.uid ? profilIcon(BAR_ICONS.check) : null),
          jsx('span', { key: 'name', className: 'DynamicBackgrounds-moreText', title: profil.name }, profil.name),
          zeiten.length ? jsx('span', {
            key: 'rule', className: 'DynamicBackgrounds-profileRule', title: 'Starts at ' + zeiten.join(', ')
          }, profilIcon(PROFIL_ICONS.clock, null, 13), regelText) : null
        ]),
        profilWerkzeug(profil, 'rename', PROFIL_ICONS.pencil),
        profilWerkzeug(profil, 'delete', BAR_ICONS.trash, letzter)
      ]);
    });
    const satz = ansicht?.art === 'delete' ? `Delete ${ansicht.profil.name}?`
      : ansicht?.art === 'error' ? wechselFehler
      : ansicht?.art === 'new' ? 'New profile' : 'Rename profile';

    return jsx('div', { ref: wrap, className: 'DynamicBackgrounds-profileWrap' }, [
      jsx('button', {
        key: 'trigger', ref: knopf, type: 'button',
        className: 'DynamicBackgrounds-profileChip' + (ansicht ? ' open' : ''),
        'aria-haspopup': 'menu', 'aria-expanded': !!ansicht, 'aria-controls': ansicht ? id : undefined,
        onClick: () => { if (!ansicht) setAnsicht({ art: 'menu' }); else if (!speichert) schliessen(); },
        onKeyDown: event => {
          if (ansicht || (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')) return;
          event.preventDefault();
          setAnsicht({ art: 'menu' });
        }
      }, [
        voruebergehend ? profilIcon(PROFIL_ICONS.clock, 'clock') : null,
        jsx('span', { key: 'label' }, 'Profile'),
        jsx('b', { key: 'name', title: aktiv.name }, aktiv.name),
        profilIcon(BAR_ICONS.chevron, 'chevron', 18)
      ]),
      menu ? jsx('div', {
        key: 'menu', id, ref: panel, role: 'menu', 'aria-label': 'Profiles',
        className: 'DynamicBackgrounds-moreMenu DynamicBackgrounds-profilePanel', onKeyDown: menuTasten
      }, [
        voruebergehend ? hinweis('rule', `Editing ${aktiv.name}. Your base profile is ${basis.name}.`) : null,
        ...zeilen,
        jsx('div', { key: 'sep', role: 'separator', className: 'DynamicBackgrounds-moreSep' }),
        jsx('button', {
          key: 'new', role: 'menuitem', type: 'button', tabIndex: -1, 'data-profile-choice': true, 'data-action': 'new',
          className: 'DynamicBackgrounds-moreItem', disabled: amLimit || speichert,
          onClick: event => zeige('new', null, event)
        }, [profilIcon(BAR_ICONS.plus, 'plus'), jsx('span', { key: 'label' }, 'New profile')]),
        letzter ? hinweis('last', 'The last profile can’t be deleted.') : null,
        amLimit ? hinweis('limit', '20 of 20 profiles. Delete one to make room.') : null
      ]) : ansicht ? jsx('div', {
        key: 'dialog', id, ref: panel, role: 'dialog', 'aria-labelledby': id + '-title',
        'aria-busy': speichert, className: 'DynamicBackgrounds-moreMenu DynamicBackgrounds-profilePanel profileDialog',
        onKeyDown: dialogTasten
      }, [
        jsx('strong', { key: 'title', id: id + '-title', className: 'DynamicBackgrounds-profileTitle ' + ansicht.art }, [
        ansicht.art === 'delete' ? profilIcon(PROFIL_ICONS.warn, 'icon', 18) : ansicht.art === 'error' ? profilIcon(PROFIL_ICONS.alert, 'icon', 18) : null,
        satz
      ]),
        form ? jsx('form', {
          key: ansicht.art, className: 'DynamicBackgrounds-profileForm',
          onSubmit: event => {
            event.preventDefault();
            if (!profilName(name) || nameFehler) return;
            speichern(
              () => ansicht.art === 'new' ? neuesProfil(name) : benenneProfilUm(ansicht.profil.uid, name),
              'Couldn’t save the profile.'
            );
          }
        }, [
          jsx('input', {
            key: 'name', 'aria-label': 'Profile name', type: 'text', value: name, maxLength: PROFIL_NAME_MAX,
            'aria-invalid': !!nameFehler, 'aria-describedby': nameFehler || fehler ? fehlId : undefined,
            readOnly: speichert, onChange: event => { setName(event.target.value); setFehler(''); }
          }),
          nameFehler || fehler ? hinweis('error', nameFehler || fehler, true) : hinweis('note', ansicht.art === 'new'
            ? `Starts as a copy of ${aktiv.name}.` : 'Rules that use it keep working.'),
          jsx('div', { key: 'actions', className: 'DynamicBackgrounds-profileActions' }, [
            knopfText('save', ansicht.art === 'new' ? 'Create' : 'Save', undefined, ' primary', {
              type: 'submit', disabled: speichert || !profilName(name) || !!nameFehler
            }),
            knopfText('cancel', 'Cancel', zurueck)
          ])
        ]) : jsx(Fragment, { key: 'actions' }, [
          ansicht.art === 'error'
            ? jsx('p', { key: 'note', className: 'DynamicBackgrounds-profileNote', role: 'alert' }, ansicht.reload ? fehler : `${aktiv.name} is still active.`)
            : fehler ? hinweis('error', fehler, true) : hinweis('note', profilHatRegel(ansicht.profil.uid)
              ? 'Rules that use this profile will rest. Your images stay.' : 'Your images stay.'),
          jsx('div', { key: 'buttons', className: 'DynamicBackgrounds-profileActions' }, ansicht.art === 'error' ? [
            ansicht.reload ? null : knopfText('retry', 'Try again', () => speichern(ansicht.retry, wechselFehler, true), ' primary', { 'data-initial': true }),
            knopfText('close', 'Close', zurueck, '', { 'data-initial': ansicht.reload || undefined })
          ] : [
            knopfText('delete', 'Delete', () => speichern(() => loescheProfil(ansicht.profil.uid), 'Couldn’t delete the profile.'), ' danger'),
            knopfText('keep', 'Keep', zurueck, '', { 'data-initial': true })
          ])
        ])
      ]) : null
    ]);
  }
