  function useServerListe() {
    const [, setN] = useState(0);
    useEffect(() => {
      const store = gildenStore();
      const neu = () => setN(n => n + 1);
      store?.addChangeListener?.(neu);
      return () => store?.removeChangeListener?.(neu);
    }, []);
    return alleServer();
  }

  function serverBild(server) {
    if (!server) return jsx('span', { className: 'DynamicBackgrounds-serverIcon unknown', 'aria-hidden': 'true' }, '?');
    const kuerzel = server.name.split(/\s+/).filter(Boolean).slice(0, 2).map(wort => [...wort][0]).join('');
    return jsx('span', {
      className: 'DynamicBackgrounds-serverIcon', 'aria-hidden': 'true',
      style: server.bild ? { backgroundImage: `url("${server.bild}")` } : { backgroundColor: `hsl(${Number(server.id.slice(-6)) % 360} 45% 42%)` }
    }, server.bild ? null : kuerzel);
  }

  const serverStatus = (art, icon, titel, text) => jsx('div', { key: art, className: 'DynamicBackgrounds-status ' + art, role: 'status' }, [
    regelIcon(icon, 'i', 18),
    jsx('div', { key: 't' }, [jsx('b', { key: 'b' }, titel), jsx('span', { key: 's' }, text)])
  ]);

  function ServerSection({ images, regeln, jetzt, onSave, onAdd, onZiel, onRemoved, fehlschlag }) {
    const server = useServerListe();
    const { an, liste } = regeln.server;
    const ids = Object.keys(liste);
    const lesbar = steuerung.serverLesbar();
    const laedt = lesbar && server !== null && !server.length;
    const leer = !ids.length && lesbar && !laedt && server !== null;

    const zeile = id => {
      const ziel = liste[id];
      const info = server?.find(s => s.id === id) || null;
      const verlassen = server !== null && !info;
      const name = info?.name || (verlassen ? 'Unknown server' : 'Server ' + id.slice(-4));
      const zustand = zielZustand(ziel, { bilder: images, profile: runtime.profile, gesperrt: privacy.sperre });
      return jsx('div', { key: id, className: 'DynamicBackgrounds-rule server' }, [
        jsx('div', { key: 's', className: 'DynamicBackgrounds-server' }, [
          jsx(React.Fragment, { key: 'i' }, serverBild(info)),
          jsx('b', { key: 'n', title: name }, name)
        ]),
        jsx('span', { key: 'arrow', className: 'DynamicBackgrounds-arrow' }, regelIcon(BAR_ICONS.chevronRight, 'i', 20)),
        jsx(ZielKnopf, {
          key: 'ziel', ziel, images, zustand, ruht: !lesbar || verlassen, satz: `On ${name} show`,
          aktiv: lesbar && !verlassen && jetzt.art === 'server' && jetzt.grund.serverId === id,
          onClick: () => onZiel({ id, name }, ziel)
        }),
        entfernKnopf(() => { onSave(mitServerZiel(regeln.server, id, null)); onRemoved(); }),
        verlassen ? ruheNotiz('Resting. You are no longer on this server.')
          : zustand !== 'ok' ? ruheNotiz(ruheGrund(ziel, zustand)) : null
      ]);
    };

    const hinzu = (className, text, disabled) => jsx('button', {
      key: 'add', type: 'button', className, disabled, onClick: onAdd
    }, [regelIcon(BAR_ICONS.plus, 'i'), jsx('span', { key: 't' }, text)]);

    let inhalt;
    if (laedt) {
      inhalt = [
        serverStatus('info', REGEL_ICONS.info, 'Loading your servers…', 'Rules start as soon as Discord is ready.'),
        jsx('div', { key: 'a', className: 'DynamicBackgrounds-sectionActions' }, hinzu('DynamicBackgrounds-btn small', 'Add server', true))
      ];
    } else if (leer) {
      inhalt = [
        jsx('p', { key: 'p', className: 'DynamicBackgrounds-sectionHint' }, 'Give a server its own profile, category or image.' + (runtime.settings.addContextMenu ? ' You can also right-click its icon.' : '')),
        fehlschlag,
        hinzu('DynamicBackgrounds-btn primary DynamicBackgrounds-firstTime', 'Add your first server')
      ];
    } else {
      const uhr = regeln.zeit.an && regeln.zeit.liste.length;
      inhalt = [
        lesbar ? null : serverStatus('warn', REGEL_ICONS.warn, 'Discord doesn’t tell us the open server', 'Your server rules are resting. Clock time and slideshow keep working.'),
        ids.length ? jsx('div', { key: 'list', className: 'DynamicBackgrounds-ruleList' }, ids.map(zeile)) : null,
        fehlschlag,
        lesbar ? jsx('div', { key: 'a', className: 'DynamicBackgrounds-sectionActions' }, [
          server ? hinzu('DynamicBackgrounds-btn small', 'Add server', false) : null,
          jsx('span', { key: 'n' }, server ? `Other servers and DMs ${uhr ? 'follow the clock' : 'keep your usual setup'}.` : runtime.settings.addContextMenu ? 'Right-click a server icon to add one.' : '')
        ]) : null
      ];
    }

    return jsx('section', { className: 'DynamicBackgrounds-settingsSection', 'aria-labelledby': 'DynamicBackgrounds-sec-server' }, [
      jsx('header', { key: 'h', className: 'DynamicBackgrounds-sectionHead' }, [
        jsx('h3', { key: 't', id: 'DynamicBackgrounds-sec-server', className: 'DynamicBackgrounds-sectionTitle' }, 'Servers'),
        jsx('button', {
          key: 's', type: 'button', role: 'switch', 'aria-checked': an, 'aria-label': 'Server rules',
          className: 'DynamicBackgrounds-switch' + (an ? ' on' : ''),
          onClick: () => onSave({ an: !an, liste })
        }, jsx('span', { className: 'DynamicBackgrounds-switchKnob' }))
      ]),
      jsx('div', { key: 'b', className: 'DynamicBackgrounds-sectionBody' }, inhalt)
    ]);
  }

  function ServerPicker({ belegt, onPick, onClose }) {
    const server = useServerListe() || [];
    const [suche, setSuche] = useState('');
    const dialog = useRef(null);
    useEffect(() => {
      const d = dialog.current;
      if (d && !d.open) d.showModal();
      d?.querySelector('input')?.focus();
    }, []);
    const frei = server.filter(s => !belegt.includes(s.id));
    const treffer = frei.filter(s => s.name.toLowerCase().includes(suche.trim().toLowerCase()));

    return jsx('dialog', {
      ref: dialog,
      className: 'DynamicBackgrounds-backup DynamicBackgrounds-picker',
      'aria-label': 'Choose a server',
      onCancel: e => { e.preventDefault(); onClose(); }
    }, [
      jsx('div', { key: 'head', className: 'DynamicBackgrounds-fullHead' }, [
        jsx('h2', { key: 'h' }, 'Choose a server'),
        jsx('button', { key: 'x', type: 'button', className: 'DynamicBackgrounds-btn small', onClick: onClose }, 'Cancel')
      ]),
      jsx('div', { key: 'bar', className: 'DynamicBackgrounds-pickerBar' },
        jsx('div', { className: 'DynamicBackgrounds-searchBox', role: 'search' }, [
          regelIcon(BAR_ICONS.search, 'i'),
          jsx('input', { key: 'f', type: 'text', 'aria-label': 'Search servers', placeholder: 'Search servers', value: suche, onChange: e => setSuche(e.target.value) })
        ])),
      jsx('div', { key: 'grid', className: 'DynamicBackgrounds-pickGrid' }, treffer.length ? treffer.map(s =>
        jsx('button', { key: s.id, type: 'button', className: 'DynamicBackgrounds-pick', onClick: () => onPick({ id: s.id, name: s.name }) }, [
          jsx('span', { key: 'w', className: 'DynamicBackgrounds-imageWrapper' }, serverBild(s)),
          jsx('span', { key: 'n', className: 'DynamicBackgrounds-figureName' }, jsx('b', { title: s.name }, s.name))
        ])) : jsx('p', { className: 'DynamicBackgrounds-sectionHint DynamicBackgrounds-pickNone' }, frei.length ? 'No matches.' : 'Every server has a rule already.'))
    ]);
  }

