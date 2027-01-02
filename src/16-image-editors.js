  function imageEditIcon(path, size = 16) {
    return jsx('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true' }, jsx('path', { d: path }));
  }

  function markImageMatch(text, pattern) {
    return !pattern ? text : text.split(pattern).map((part, i) => i % 2
      ? jsx('mark', { key: i, className: 'DynamicBackgrounds-hit' }, part) : part);
  }

  function ImageSearch({ searchRef, search, setSearch, clearSearch, closeSearch, gridRef }) {
    return jsx('div', { className: 'DynamicBackgrounds-searchBox', role: 'search' }, [
      jsx(Fragment, { key: 'icon' }, imageEditIcon(BAR_ICONS.search)),
      jsx('input', {
        key: 'input', ref: searchRef, type: 'text', 'aria-label': 'Search images', placeholder: 'Search images…',
        value: search, onChange: e => setSearch(e.target.value),
        onKeyDown: e => {
          if (e.key !== 'ArrowDown' || e.nativeEvent.isComposing) return;
          const first = gridRef.current?.querySelector('.DynamicBackgrounds-imageWrapper');
          if (!first) return;
          e.preventDefault();
          e.stopPropagation();
          first.focus();
        }
      }),
      jsx('button', {
        key: 'clear', type: 'button', className: 'DynamicBackgrounds-searchClose',
        'aria-label': search ? 'Clear search' : 'Close search', onClick: search ? clearSearch : closeSearch
      }, imageEditIcon(CLOSE_PATH))
    ]);
  }

  function useImageEditSave(item, saveEdit, closeEdit) {
    const pending = useRef(false);
    const mounted = useRef(false);
    const [busy, setBusy] = useState(false);
    const [failed, setFailed] = useState(false);
    useLayoutEffect(() => {
      mounted.current = true;
      return () => { mounted.current = false; };
    }, []);
    const save = async changes => {
      if (pending.current) return;
      pending.current = true;
      setBusy(true);
      setFailed(false);
      try {
        await saveEdit(item, changes);
        if (mounted.current) closeEdit();
      } catch (error) {
        console.error('[DynamicBackgrounds] Could not update the image:', error);
        if (mounted.current) setFailed(true);
      } finally {
        pending.current = false;
        if (mounted.current) setBusy(false);
      }
    };
    return { busy, failed, save, reset: () => setFailed(false) };
  }

  function ImageRename({ item, saveEdit, closeEdit }) {
    const [name, setName] = useState(() => bildName(item));
    const input = useRef(null);
    const note = useId();
    const { busy, failed, save, reset } = useImageEditSave(item, saveEdit, closeEdit);
    const extra = name.length - BILD_TITEL_MAX;
    useLayoutEffect(() => {
      input.current.focus();
      input.current.select();
    }, []);
    useEffect(() => {
      const onEscape = event => {
        if (event.key !== 'Escape' || event.isComposing || event.target?.closest?.('[role="menu"]') ||
            document.querySelector('.DynamicBackgrounds-confirm, .DynamicBackgrounds-emberEditor')) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        if (!busy) closeEdit();
      };
      window.addEventListener('keydown', onEscape, true);
      return () => window.removeEventListener('keydown', onEscape, true);
    }, [busy, closeEdit]);

    return jsx('form', {
      className: 'DynamicBackgrounds-rename', 'aria-label': 'Rename image',
      onSubmit: event => {
        event.preventDefault();
        if (extra <= 0) save({ titel: name.trim() === bildOriginalname(item) ? '' : name });
      }
    }, [
      jsx('input', {
        key: 'name', ref: input, type: 'text', 'aria-label': 'Image name', 'aria-describedby': note,
        'aria-invalid': extra > 0, className: 'DynamicBackgrounds-textInput' + (extra > 0 ? ' bad' : ''),
        value: name, readOnly: busy, onChange: event => { reset(); setName(event.target.value); },
        onKeyDown: event => { if (event.key === 'Enter' && event.nativeEvent.isComposing) event.preventDefault(); }
      }),
      jsx('p', {
        key: 'note', id: note, role: 'status', className: 'DynamicBackgrounds-fieldNote' + (extra > 0 || failed ? ' bad' : '')
      }, extra > 0 ? (extra === 1 ? 'One character too long.' : extra + ' characters too long.')
        : failed ? 'Not saved. The old name stays.' : 'Leave empty to use the file name.'),
      jsx('div', { key: 'buttons', className: 'DynamicBackgrounds-confirmButtons' }, [
        jsx('button', { key: 'save', type: 'submit', className: 'DynamicBackgrounds-save', disabled: busy || extra > 0 },
          busy ? 'Saving…' : failed ? 'Try again' : 'Save'),
        jsx('button', { key: 'cancel', type: 'button', className: 'DynamicBackgrounds-confirmCancel', disabled: busy, onClick: closeEdit }, 'Cancel')
      ]),
      name.length >= 100 ? jsx('span', { key: 'count', className: 'DynamicBackgrounds-renameCount' }, name.length + ' / ' + BILD_TITEL_MAX) : null
    ]);
  }

  function ImageFocusEditor({ item, settings, closeEdit, saveEdit }) {
    const dialog = useRef(null), cancel = useRef(null), stage = useRef(null);
    const titleId = useId(), hintId = useId();
    const [load, setLoad] = useState({ status: 'loading' });
    const [attempt, retry] = useState(0);
    const [draft, setDraft] = useState(() => ({ fokusX: item.fokusX, fokusY: item.fokusY, dunkel: item.dunkel }));
    const [brightness, setBrightness] = useState(item.hell);
    const { busy, failed, save, reset } = useImageEditSave(item, saveEdit, closeEdit);
    const autoDimming = settings.adjustment?.autoDimming === true;
    const general = bildWerte(null, settings);
    const values = bildWerte({ ...draft, hell: brightness }, settings);
    const ownFocus = imBereich(draft.fokusX, 100) || imBereich(draft.fokusY, 100);
    const ownDimming = imBereich(draft.dunkel, 1);
    const percent = value => Math.round(value * 100) + ' %';

    useLayoutEffect(() => {
      const element = dialog.current;
      element.showModal();
      cancel.current.focus();
      return () => element.close();
    }, []);
    useEffect(() => {
      let active = true;
      let url;
      setLoad({ status: 'loading' });
      (async () => {
        try {
          url = URL.createObjectURL(item.image);
          const image = new Image();
          image.src = url;
          await image.decode();
          if (!image.naturalWidth || !image.naturalHeight) throw new Error('Empty image.');
          if (active) setLoad({ status: 'ready', url, width: image.naturalWidth, height: image.naturalHeight });
        } catch (error) {
          if (active) setLoad({ status: 'error' });
        }
      })();
      return () => { active = false; if (url) URL.revokeObjectURL(url); };
    }, [item.image, attempt]);
    useEffect(() => {
      if (load.status === 'ready' && document.activeElement === cancel.current) stage.current?.focus();
    }, [load.status]);
    useEffect(() => {
      if (!autoDimming || load.status !== 'ready' || imBereich(item.hell, 1)) return;
      let active = true;
      bildHelligkeit(item.image).then(value => { if (active) setBrightness(value); })
        .catch(error => console.warn('[DynamicBackgrounds] Could not measure the image brightness:', error));
      return () => { active = false; };
    }, [item.image, item.hell, load.status, autoDimming]);

    const update = changes => {
      reset();
      setDraft(prev => ({ ...prev, ...changes }));
    };
    const moveHeart = (x, y) => update({ fokusX: begrenzeZahl(x, 0, 100, 50), fokusY: begrenzeZahl(y, 0, 100, 50) });
    const point = e => {
      const box = e.currentTarget.getBoundingClientRect();
      if (!box.width || !box.height || (e.detail === 0 && !e.clientX && !e.clientY)) return;
      const click = { x: (e.clientX - box.left) / box.width, y: (e.clientY - box.top) / box.height };
      const match = punktImBild(click, load, box, values.x, values.y);
      moveHeart(match.x * 100, match.y * 100);
    };
    const arrows = e => {
      const step = e.shiftKey ? 10 : 1;
      const offset = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
      if (!offset) return;
      e.preventDefault();
      e.stopPropagation();
      moveHeart(values.x + offset[0], values.y + offset[1]);
    };
    const button = (key, label, onClick, options = {}) => jsx('button', {
      key, type: 'button', className: 'DynamicBackgrounds-editButton' + (options.className || ''),
      disabled: options.disabled || busy, 'aria-label': options.ariaLabel, ref: options.ref, onClick
    }, label);
    const heading = (label, value, own, onClick) => jsx('div', { key: 'heading', className: 'DynamicBackgrounds-valueTop' }, [
      jsx('strong', { key: 'label' }, label),
      jsx('span', { key: 'value' }, own ? value : 'General · ' + value),
      button('reset', '↶  Use general', onClick, { className: ' small', ariaLabel: 'Use general ' + label.toLowerCase(), disabled: !own })
    ]);
    const cut = (label, ratio) => jsx('div', { key: label, className: 'DynamicBackgrounds-cutWrap', style: { '--ratio': ratio } }, [
      jsx('div', {
        key: 'preview', className: 'DynamicBackgrounds-cut', 'aria-hidden': 'true',
        style: { backgroundImage: `url("${load.url}")`, backgroundPosition: `${values.x}% ${values.y}%` }
      }, ['rail', 'line', 'composer'].map(key => jsx('i', { key, className: key }))),
      jsx('div', { key: 'label', className: 'DynamicBackgrounds-cutName' }, label)
    ]);
    const ready = load.status === 'ready';
    const unreadable = load.status === 'error';
    return jsx('dialog', {
      ref: dialog, className: 'DynamicBackgrounds-focusEditor', 'aria-labelledby': titleId,
      onCancel: e => { e.preventDefault(); if (!busy) closeEdit(); },
      onKeyDown: e => {
        if (e.key !== 'Escape') return;
        e.preventDefault();
        e.stopPropagation();
        if (!busy) closeEdit();
      },
      style: { '--dim': values.dunkel }
    }, [
      jsx('header', { key: 'head', className: 'DynamicBackgrounds-focusHead' }, [
        jsx('h2', { key: 'title', id: titleId }, 'Focus and dimming'),
        jsx('span', { key: 'name', title: bildName(item) }, bildName(item))
      ]),
      ready ? jsx('div', { key: 'layout', className: 'DynamicBackgrounds-focusLayout' }, [
        jsx('button', {
          key: 'stage', ref: stage, type: 'button', className: 'DynamicBackgrounds-focusStage',
          'aria-label': 'Focus point: ' + percent(values.x / 100) + ' across, ' + percent(values.y / 100) + ' down',
          'aria-describedby': hintId, onClick: point, onKeyDown: arrows, disabled: busy,
          style: { '--ratio': load.width / load.height }
        }, [
          jsx('img', { key: 'img', src: load.url, alt: '', draggable: false }),
          jsx('span', {
            key: 'point', className: 'DynamicBackgrounds-focusPoint', 'aria-hidden': 'true',
            style: { left: values.x + '%', top: values.y + '%' }
          }, imageEditIcon(HEART_PATH, 30))
        ]),
        jsx('aside', { key: 'side', className: 'DynamicBackgrounds-focusSide' }, [
          jsx('h3', { key: 'title' }, 'How Discord will crop it'),
          cut('Ultrawide window', 3),
          jsx('div', { key: 'cuts', className: 'DynamicBackgrounds-cuts' }, [cut('Normal window', 1.6), cut('Narrow window', 0.72)]),
          jsx('div', { key: 'focus', className: 'DynamicBackgrounds-valueCard' }, [
            heading('Focus', percent(values.x / 100) + ' · ' + percent(values.y / 100), ownFocus, () => update({ fokusX: undefined, fokusY: undefined })),
            jsx('p', { key: 'hint', id: hintId, className: 'DynamicBackgrounds-fieldNote' }, 'Click on what must stay visible, or move the heart with the arrow keys.')
          ]),
          jsx('div', { key: 'dimming', className: 'DynamicBackgrounds-valueCard' }, [
            heading('Dimming', percent(values.dunkel), ownDimming, () => update({ dunkel: undefined })),
            jsx('input', {
              key: 'range', type: 'range', className: 'DynamicBackgrounds-range', 'aria-label': 'Dimming',
              'aria-valuetext': percent(values.dunkel), min: 0, max: 100, step: 1, value: Math.round(values.dunkel * 100),
              disabled: busy, style: { '--fill': values.dunkel * 100 + '%' },
              onChange: e => update({ dunkel: Number(e.target.value) / 100 })
            }),
            jsx('p', { key: 'hint', className: 'DynamicBackgrounds-fieldNote' },
              'General setting: ' + percent(general.dunkel) + (autoDimming ? ' and automatic dimming.' : '.'))
          ])
        ])
      ]) : jsx('div', { key: 'placeholder', className: 'DynamicBackgrounds-focusPlaceholder' + (unreadable ? ' bad' : '') },
        imageEditIcon(unreadable ? TILE_WARNING_PATH : BAR_ICONS.addImage, 28)),
      jsx('footer', { key: 'footer', className: 'DynamicBackgrounds-focusBar' }, [
        jsx('span', { key: 'status', role: failed || unreadable ? 'alert' : 'status', className: 'DynamicBackgrounds-fieldNote' + (failed || unreadable ? ' bad' : '') },
          unreadable ? 'This image can’t be opened. Its focus and dimming stay as they were.'
          : failed ? 'Couldn’t save the focus. Your settings are still here. Discord shows the old version.'
          : ready ? 'Only this image changes. The preview is live, Discord follows when you save.' : 'Loading image…'),
        button('cancel', unreadable ? 'Close' : 'Cancel', closeEdit, { ref: cancel }),
        button('save', unreadable || failed ? 'Try again' : busy ? 'Saving…' : 'Save',
          unreadable ? () => { setLoad({ status: 'loading' }); retry(n => n + 1); } : () => save(draft),
          { className: ' primary', disabled: !ready && !unreadable })
      ])
    ]);
  }
