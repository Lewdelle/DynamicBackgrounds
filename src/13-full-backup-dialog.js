  const vollAnzahl = (n, name) => n.toLocaleString('en') + ' ' + name + (n === 1 ? '' : 's');
  const vollLimitText = (VOLL_MAX / 1024 ** 2).toLocaleString('en') + ' MiB';
  const vollLimitApprox = Math.round(VOLL_MAX / 1000 ** 3) + ' GB';

  function VollKnopf({ children, action, primary = false, disabled = false, icon, first = false }) {
    return jsx('button', {
      type: 'button', className: 'DynamicBackgrounds-fullBtn' + (primary ? ' primary' : ''),
      onClick: action, disabled, 'data-backup-focus': first ? '' : undefined
    }, icon ? jsx('svg', { width: 16, height: 16, viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': true }, jsx('path', { d: icon })) : null, children);
  }

  function VollStatus({ type, title, detail }) {
    const icon = { warn: PROFIL_ICONS.warn, bad: PROFIL_ICONS.alert, good: BAR_ICONS.check, info: REGEL_ICONS.info }[type];
    return jsx('div', { className: 'DynamicBackgrounds-fullStatus ' + type },
      profilIcon(icon),
      jsx('div', null, jsx('strong', null, title), detail ? jsx('div', null, detail) : null));
  }

  function VollPaket({ title, detail, thumbs = [], preview }) {
    const [previewURL, setPreviewURL] = useState(null);
    useLayoutEffect(() => {
      if (!preview) return;
      const url = URL.createObjectURL(preview);
      setPreviewURL(url);
      return () => URL.revokeObjectURL(url);
    }, [preview]);
    const cards = preview && previewURL ? [previewURL] : thumbs;
    return jsx('div', { className: 'DynamicBackgrounds-fullPack' },
      jsx('div', { className: 'DynamicBackgrounds-fullFan' + (cards.length ? '' : ' empty'), 'aria-hidden': true },
        [0, 1, 2].map(i => jsx('span', { key: i }, cards.length ? jsx('img', { alt: '', src: cards[i % cards.length] }) : null))),
      jsx('div', null, jsx('b', null, title), jsx('div', null, detail)));
  }

  function VollFortschritt({ progress, title, checking }) {
    const { bilder = 0, anzahl, bytes = 0, gesamt } = progress;
    const ratio = gesamt ? bytes / gesamt : anzahl ? bilder / anzahl : 0;
    return jsx('div', { className: 'DynamicBackgrounds-fullProgress' },
      jsx('div', {
        role: 'progressbar', 'aria-label': title, 'aria-valuemin': 0, 'aria-valuemax': 100,
        'aria-valuenow': anzahl === undefined ? undefined : Math.round(100 * ratio),
        className: 'DynamicBackgrounds-fullTrack', style: { '--full-progress': ratio * 100 + '%' }
      }, jsx('i'), jsx('b')),
      jsx('div', null,
        checking ? jsx('span', null, 'Nothing has changed yet') : null,
        anzahl !== undefined ? jsx('span', null, bilder.toLocaleString('en') + ' of ' + vollAnzahl(anzahl, 'image')) : null,
        gesamt !== undefined ? jsx('span', null, formatNumber(bytes) + ' of ' + formatNumber(gesamt)) : null));
  }

  function vollDownload(datei, pruefe) {
    const url = URL.createObjectURL(datei);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'DynamicBackgrounds-full-backup-' + new Date().toISOString().slice(0, 10) + '.zip';
    try {
      document.body.appendChild(a);
      pruefe();
      a.click();
    } finally {
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  }

  function FullBackupDialog({ images, settings, imagesReady, busy, epoche, onClose }) {
    const [state, setState] = useState({ step: 'overview' });
    const [progress, setProgress] = useState({});
    const dialog = useRef(null);
    const input = useRef(null);
    const running = useRef(null);
    const selectionEpoch = useRef(null);
    const titleId = useId();
    const privateNow = privacy.verborgen() || privacy.streamerAn();
    const writing = state.step === 'writing';
    const stale = state.epoch !== undefined && state.epoch !== epoche;
    const finished = state.step === 'saved' || state.step === 'done' || state.step === 'reload' || state.step === 'recovery';
    const step = !writing && !finished && (stale || privateNow) ? 'privacy' : state.step;
    const ready = imagesReady && !busy && !vollSchreibsperre;

    useLayoutEffect(() => {
      const element = dialog.current;
      element.showModal();
      return () => {
        running.current?.abort();
        element.close();
      };
    }, []);
    useLayoutEffect(() => {
      const element = dialog.current;
      (element.querySelector('[data-backup-focus]:not(:disabled)') || element.querySelector('button:not(:disabled)') ||
        element.querySelector('.DynamicBackgrounds-fullHeading'))?.focus();
    }, [step]);
    useLayoutEffect(() => {
      if (step === 'privacy' && state.step !== 'privacy') {
        running.current?.abort();
        setState({ step: 'privacy' });
      }
    }, [step, state.step]);

    const run = async (phase, epoch, work) => {
      if (running.current) return;
      const controller = new AbortController();
      running.current = controller;
      const pruefe = () => {
        controller.signal.throwIfAborted();
        pruefeVollZugriff(epoch);
      };
      let lastPaint = -Infinity;
      const melde = value => {
        const now = performance.now();
        if (now - lastPaint < 80 && value.bilder !== value.anzahl) return;
        lastPaint = now;
        if (!controller.signal.aborted) setProgress(value);
      };
      setProgress({});
      setState({ step: phase, epoch });
      try {
        pruefe();
        const next = await work({ pruefe, melde });
        if (!controller.signal.aborted) setState(next);
      } catch (error) {
        if (controller.signal.aborted) return;
        const { code, name } = error;
        const next = code === 'VOLL_PRIVACY' ? 'privacy'
          : code === 'VOLL_SIZE' ? (phase === 'saving' ? 'library-size' : 'file-size')
          : code === 'VOLL_RELOAD' ? 'reload'
          : vollRecoveryFehlgeschlagen ? 'recovery'
          : phase === 'writing' && (code === 'ENOSPC' || name === 'QuotaExceededError' || /no space|disk full/i.test(error.message)) ? 'storage'
          : phase === 'writing' ? 'write-error'
          : phase === 'checking' ? 'check-error' : 'save-error';
        setState({ step: next, bytes: error.bytes, plan: next === 'storage' ? state.plan : null });
      } finally {
        if (running.current === controller) running.current = null;
      }
    };

    const cancel = () => {
      running.current?.abort();
      running.current = null;
      setState({ step: 'overview' });
    };
    const close = () => {
      if (writing) return;
      running.current?.abort();
      onClose();
    };
    const save = () => run('saving', epoche, async options => {
      let count = 0;
      const datei = await exportiereVollsicherung({ ...options, melde: value => {
        count = value.anzahl;
        options.melde(value);
      } });
      vollDownload(datei, options.pruefe);
      return { step: 'saved', bytes: datei.size, count };
    });
    const choose = () => {
      selectionEpoch.current = privacy.epoche();
      input.current.click();
    };
    const selected = event => {
      const file = event.currentTarget.files[0];
      event.currentTarget.value = '';
      if (!file) return;
      return run('checking', selectionEpoch.current, async options => {
        const plan = await pruefeVollDatei(file, options);
        if (!plan.stand) {
          return {
            step: plan.code === 'VOLL_NEW_FORMAT' ? 'new-format' : plan.code === 'VOLL_SIZE' ? 'file-size' : 'damaged',
            epoch: plan.epoche, bytes: plan.bytes, detail: plan.fehler
          };
        }
        return { step: plan.leer ? 'confirm' : 'checked', epoch: plan.epoche, plan, modified: file.lastModified };
      });
    };
    const restore = () => run('writing', state.plan.epoche, async ({ melde }) => {
      const result = await spieleVollsicherungEin(null, { geprueft: state.plan, melde });
      return result.status === 'restored' ? { step: 'done' } : { step: 'checked', epoch: state.plan.epoche, plan: state.plan };
    });

    const closeButton = jsx(VollKnopf, { action: close }, 'Close');
    const chooseButton = jsx(VollKnopf, { action: choose, disabled: !ready, icon: BAR_ICONS.upload }, 'Choose backup');
    const saveButton = jsx(VollKnopf, { action: save, primary: true, first: true, disabled: !ready, icon: BAR_ICONS.download }, 'Save backup');
    const cancelButton = jsx(VollKnopf, { action: cancel }, 'Cancel');
    const line = text => jsx('p', { className: 'DynamicBackgrounds-fullLine' }, text);
    const status = (type, title, detail) => jsx(VollStatus, { type, title, detail });
    const actions = (...buttons) => jsx('div', { className: 'DynamicBackgrounds-fullActions' }, ...buttons);
    const retryFile = jsx(VollKnopf, { action: choose, primary: true, disabled: !ready }, 'Choose another file');
    const sizeDetail = (bytes, detail) => status('bad', formatNumber(bytes) + ' · limit ' + vollLimitText, detail);
    const packageInfo = (list, config) => {
      const categories = new Set([...(config?.categories || []), ...list.map(bildKategorie)]);
      return categories.size.toLocaleString('en') + (categories.size === 1 ? ' category' : ' categories');
    };
    const previewImage = list => list.find(bild => bild.image instanceof Blob && bild.image.size <= 8 * 1024 ** 2)?.image;
    let title = 'Full backup';
    let content;
    switch (step) {
      case 'overview': {
        const bytes = images.reduce((total, bild) => total + (bild.image?.size || 0), 0);
        const minimum = vollMindestgroesse(images);
        const tooLarge = minimum > VOLL_MAX;
        const thumbs = images.filter(bild => bild.thumb instanceof Blob).slice(0, 3).map(ensureThumbURL);
        const card = (name, ...children) => jsx('section', { className: 'DynamicBackgrounds-fullCard' }, jsx('h3', null, name), ...children);
        content = jsx('div', { className: 'DynamicBackgrounds-fullColumns' },
          card('Save everything',
            jsx(VollPaket, { title: formatNumber(bytes), detail: vollAnzahl(images.length, 'image') + ', ' + packageInfo(images, settings), thumbs }),
            line('Images, categories, profiles, rules, settings and achievements in one ZIP file.'),
            status('warn', 'Private images are included, unencrypted', 'Anyone who opens the file can see them.'),
            tooLarge ? sizeDetail(minimum, 'This library is too large. Export single categories as ZIP instead.')
              : line('The ZIP can be smaller if you have duplicate images. The file limit is about ' + vollLimitApprox + '.'),
            tooLarge ? jsx(VollKnopf, { disabled: true }, 'Save backup') : saveButton),
          card('Restore',
            jsx(VollPaket, { title: 'Check a file', detail: 'Nothing changes yet' }),
            line('Restoring works only while the plugin has no images. It replaces settings and achievements.'),
            images.length ? status('info', 'You have ' + vollAnzahl(images.length, 'image'), 'The file will be checked, not restored.') : null,
            chooseButton));
        break;
      }
      case 'saving':
      case 'checking':
      case 'writing':
        title = { saving: 'Preparing your backup', checking: 'Checking the file', writing: 'Restoring' }[step];
        content = jsx(Fragment, null, privateNow || stale ? null : jsx(VollFortschritt, { progress, title, checking: step === 'checking' }),
          writing ? line('Please leave Discord open.') : actions(cancelButton));
        break;
      case 'saved':
        title = 'Backup handed to the save dialog';
        content = jsx(Fragment, null, privateNow ? null : status('good', vollAnzahl(state.count, 'image') + ', ' + formatNumber(state.bytes)),
          line('We can’t see whether the file was saved. Choose it under “Restore” to check it.'),
          actions(jsx(VollKnopf, { action: choose, primary: true }, 'Check the file'), closeButton));
        break;
      case 'confirm': {
        title = 'Restore this backup?';
        const { images: restored, settings: config } = state.plan.stand;
        const modified = Number.isFinite(state.modified) ? ' · File dated ' + new Date(state.modified).toLocaleDateString('en', { dateStyle: 'medium' }) : '';
        content = jsx(Fragment, null, jsx(VollPaket, {
          title: vollAnzahl(restored.length, 'image'), detail: packageInfo(restored, config) + modified, preview: previewImage(restored)
        }),
          status('warn', 'Settings and achievements are replaced'),
          actions(cancelButton, jsx(VollKnopf, { action: restore, primary: true, disabled: !ready }, 'Restore')));
        break;
      }
      case 'checked':
        title = 'This backup is fine';
        content = jsx(Fragment, null, status('good', vollAnzahl(state.plan.stand.images.length, 'image') + ', nothing missing'),
          line('Nothing was changed, because this plugin already has images.'), actions(jsx(VollKnopf, { action: close, primary: true }, 'Done')));
        break;
      case 'done':
        title = 'Everything is back';
        content = jsx(Fragment, null,
          privateNow ? null : jsx(VollPaket, {
            title: vollAnzahl(images.length, 'image'), detail: packageInfo(images, settings), preview: previewImage(images)
          }),
          status('good', 'Settings and achievements restored'),
          actions(jsx(VollKnopf, { action: close, primary: true }, 'Show my images')));
        break;
      case 'privacy':
        title = 'Backup stopped';
        content = jsx(Fragment, null, status('warn', privateNow ? 'Privacy is on' : 'Privacy changed',
          'Nothing was saved or restored by this operation. Turn off the privacy switch or Streamer Mode to use full backups.'),
          actions(jsx(VollKnopf, { action: cancel, disabled: privateNow }, 'Back'), closeButton));
        break;
      case 'library-size':
      case 'file-size':
        title = step === 'library-size' ? 'This library is too large' : 'This backup is too large';
        content = jsx(Fragment, null, sizeDetail(state.bytes, step === 'library-size' ? 'No file was created. Export single categories as ZIP instead.' : 'Nothing was changed.'),
          actions(step === 'library-size' ? chooseButton : retryFile, closeButton));
        break;
      case 'new-format':
        title = 'This backup is from a newer version';
        content = jsx(Fragment, null, status('bad', 'This plugin can’t read it yet', 'Nothing was changed.'),
          line('Update DynamicBackgrounds, then choose the file again.'), actions(closeButton));
        break;
      case 'damaged':
        title = 'This file is damaged';
        content = jsx(Fragment, null, status('bad', 'Nothing was changed.', state.detail), actions(retryFile, closeButton));
        break;
      case 'storage':
        title = 'Not enough storage';
        content = jsx(Fragment, null, status('bad', 'The restore was undone', 'Your plugin is as it was before.'),
          line('Free disk space and try again.'),
          actions(jsx(VollKnopf, { action: restore, primary: true }, 'Try again'), closeButton));
        break;
      default: {
        const messages = {
          reload: ['Backup restored', 'Restart Discord to reload your restored collection.'],
          recovery: ['Restore recovery needs attention', 'Free disk space if needed and restart Discord.'],
          'write-error': ['Couldn’t restore the backup', 'The collection and settings are as they were before.'],
          'check-error': ['Couldn’t check the backup', 'Nothing was changed. Choose the file again to retry.'],
          'save-error': ['Couldn’t prepare the backup', 'Your collection was not changed.']
        };
        const [heading, detail] = messages[step];
        title = heading;
        content = jsx(Fragment, null, status('bad', detail), actions(step === 'check-error' ? retryFile : null, closeButton));
      }
    }

    return jsx('dialog', {
      ref: dialog, className: 'DynamicBackgrounds-backup', role: 'dialog', 'aria-modal': true, 'aria-labelledby': titleId,
      'data-step': step,
      onCancel: event => {
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        event.stopPropagation();
        close();
      }
    }, jsx('header', { className: 'DynamicBackgrounds-fullHead' },
      jsx('h2', { id: titleId, className: 'DynamicBackgrounds-fullHeading', tabIndex: -1 }, title),
      step === 'overview' ? closeButton : null),
    jsx('input', { ref: input, type: 'file', accept: '.zip,application/zip', hidden: true, onChange: selected }),
    step === 'overview' ? content : jsx('div', { className: 'DynamicBackgrounds-fullState' }, content));
  }
