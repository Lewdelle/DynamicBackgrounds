  const BAR_ICONS = {
    search: 'M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z',
    plus: 'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6z',
    addImage: 'M19 7v2.99s-1.99.01-2 0V7h-3s.01-1.99 0-2h3V2h2v3h3v2zm-3 4V8h-3V5H5c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2v-8zM5 19l3-4 2 3 3-4 4 5z',
    back: 'M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20z',
    trash: 'M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z',
    folder: 'M10 4H2v16h20V6H12l-2-2z',
    chevron: 'M7 10l5 5 5-5z',
    chevronRight: 'M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z',
    newFolder: 'M20 6h-8l-2-2H4c-1.11 0-1.99.89-1.99 2L2 18c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V8c0-1.11-.89-2-2-2zm-1 8h-3v3h-2v-3h-3v-2h3V9h2v3h3v2z',
    download: 'M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z',
    upload: 'M9 16h6v-6h4l-7-7-7 7h4zm-4 2h14v2H5z',
    restore: 'M13 3a9 9 0 00-9 9H1l3.89 3.89.07.14L9 12H6c0-3.87 3.13-7 7-7s7 3.13 7 7-3.13 7-7 7c-1.93 0-3.68-.79-4.94-2.06l-1.42 1.42A8.954 8.954 0 0013 21a9 9 0 000-18zm-1 5v5l4.28 2.54.72-1.21-3.5-2.08V8H12z',
    folderOpen: 'M20 6h-8l-2-2H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm0 12H4V8h16v10z',
    starOff: 'M22 9.24l-7.19-.62L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21 12 17.27 18.18 21l-1.63-7.03L22 9.24zM12 15.4l-3.76 2.27 1-4.28-3.32-2.88 4.38-.38L12 6.1l1.71 4.04 4.38.38-3.32 2.88 1 4.28L12 15.4z',
    storage: 'M2 20h20v-4H2v4zm2-3h2v2H4v-2zM2 4v4h20V4H2zm4 3H4V5h2v2zm-4 7h20v-4H2v4zm2-3h2v2H4v-2z',
    reset: 'M12.5 8c-2.65 0-5.05.99-6.9 2.6L2 7v9h9l-3.62-3.62c1.39-1.16 3.16-1.88 5.12-1.88 3.54 0 6.55 2.31 7.6 5.5l2.37-.78C21.08 11.03 17.15 8 12.5 8z',
    check: 'M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z',
    trophy: 'M19 5h-2V3H7v2H5c-1.1 0-2 .9-2 2v1c0 2.55 1.92 4.63 4.39 4.94.63 1.5 1.98 2.63 3.61 2.96V19H7v2h10v-2h-4v-3.1c1.63-.33 2.98-1.46 3.61-2.96C19.08 12.63 21 10.55 21 8V7c0-1.1-.9-2-2-2zM5 8V7h2v3.82C5.84 10.4 5 9.3 5 8zm14 0c0 1.3-.84 2.4-2 2.82V7h2v1z',
    lock: 'M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z',
    gift: 'M20 6h-2.18c.11-.31.18-.65.18-1 0-1.66-1.34-3-3-3-1.05 0-1.96.54-2.5 1.35l-.5.67-.5-.68C10.96 2.54 10.05 2 9 2 7.34 2 6 3.34 6 5c0 .35.07.69.18 1H4c-1.11 0-1.99.89-1.99 2L2 19c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V8c0-1.11-.89-2-2-2zm-5-2c.55 0 1 .45 1 1s-.45 1-1 1-1-.45-1-1 .45-1 1-1zM9 4c.55 0 1 .45 1 1s-.45 1-1 1-1-.45-1-1 .45-1 1-1zm11 15H4v-2h16v2zm0-5H4V8h5.08L7 10.83 8.62 12 11 8.76l1-1.36 1 1.36L15.38 12 17 10.83 14.92 8h5.08v6z',
    star: 'M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z',
    gear: 'M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6'
  };

  function DropOverlay({ active, category }) {
    return jsx('div', { className: 'DynamicBackgrounds-dropOverlay' + (active ? ' on' : ''), 'aria-hidden': 'true' }, [
      jsx('svg', { key: 'frame', className: 'DynamicBackgrounds-dropFrame' },
        jsx('rect', { x: 1.5, y: 1.5, rx: 22, ry: 22 })),
      jsx('div', { key: 'msg', className: 'DynamicBackgrounds-dropMsg' }, [
        jsx('svg', { key: 'plus', className: 'DynamicBackgrounds-dropPlus', width: 64, height: 64, viewBox: '0 0 24 24', fill: 'currentColor' },
          jsx('path', { d: BAR_ICONS.plus })),
        jsx('div', { key: 't', className: 'DynamicBackgrounds-dropText' }, 'Drop to add to ' + category)
      ])
    ]);
  }

  function ActionMenu({ items, onClose, wrapRef }) {
    const [stufe, setStufe] = useState(null);
    const [grenze, setGrenze] = useState(null);
    const menuRef = useRef(null);
    const closeRef = useRef(onClose);
    closeRef.current = onClose;

    useLayoutEffect(() => {
      const wrap = wrapRef.current;
      if (!wrap) return;
      const rahmen = (wrap.closest('.DynamicBackgrounds-popoutWrap') || document.documentElement).getBoundingClientRect();
      const knopf = wrap.getBoundingClientRect();
      setGrenze({
        maxHeight: Math.max(160, Math.min(rahmen.bottom, window.innerHeight) - knopf.bottom - 20),
        maxWidth: Math.max(200, Math.min(340, knopf.right - Math.max(rahmen.left, 0) - 8))
      });
    }, [stufe]);

    useEffect(() => {
      menuRef.current?.querySelector('[role="menuitem"]:not([aria-disabled="true"])')?.focus();
    }, [stufe]);

    useEffect(() => {
      const aussen = e => { if (!wrapRef.current?.contains(e.target)) closeRef.current(false); };
      const taste = e => {
        if (e.key !== 'Escape') return;
        e.preventDefault();
        e.stopPropagation();
        closeRef.current(true);
      };
      document.addEventListener('mousedown', aussen, true);
      document.addEventListener('keydown', taste, true);
      return () => {
        document.removeEventListener('mousedown', aussen, true);
        document.removeEventListener('keydown', taste, true);
      };
    }, []);

    const onKeyDown = e => {
      const liste = Array.from(menuRef.current?.querySelectorAll('[role="menuitem"]:not([aria-disabled="true"])') || []);
      if (e.key === 'Tab') { closeRef.current(false); return; }
      if (!liste.length) return;
      const i = liste.indexOf(document.activeElement);
      let ziel = null;
      if (e.key === 'ArrowDown') ziel = liste[(i + 1) % liste.length];
      else if (e.key === 'ArrowUp') ziel = liste[(i - 1 + liste.length) % liste.length];
      else if (e.key === 'Home') ziel = liste[0];
      else if (e.key === 'End') ziel = liste[liste.length - 1];
      else if (e.key === 'ArrowRight' && document.activeElement?.getAttribute('aria-haspopup')) document.activeElement.click();
      else if (e.key === 'ArrowLeft' && stufe !== null) setStufe(null);
      else return;
      e.preventDefault();
      e.stopPropagation();
      ziel?.focus();
    };

    const eintraege = stufe === null ? items
      : [{ label: 'Back', icon: BAR_ICONS.back, zurueck: true }, { type: 'separator' }, ...(items[stufe]?.items || [])];
    const symbol = (pfad, key) => jsx('svg', { key, className: 'DynamicBackgrounds-moreIcon', width: 18, height: 18, viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true' }, jsx('path', { d: pfad }));
    return jsx('div', {
      ref: menuRef,
      role: 'menu',
      'aria-label': stufe === null ? 'More actions' : items[stufe]?.label,
      tabIndex: -1,
      className: 'DynamicBackgrounds-moreMenu',
      style: grenze || undefined,
      onKeyDown
    }, eintraege.map((it, i) => {
      if (it.type === 'separator') return jsx('div', { key: i, role: 'separator', className: 'DynamicBackgrounds-moreSep' });
      const untermenue = it.type === 'submenu';
      return jsx('button', {
        key: i,
        type: 'button',
        role: 'menuitem',
        tabIndex: -1,
        'aria-disabled': !!it.disabled,
        'aria-haspopup': untermenue ? 'menu' : undefined,
        className: 'DynamicBackgrounds-moreItem' + (it.danger ? ' danger' : '') + (it.disabled ? ' disabled' : ''),
        onClick: () => {
          if (it.disabled) return;
          if (it.zurueck) return setStufe(null);
          if (untermenue) return setStufe(i);
          closeRef.current(true);
          it.action && it.action();
        },
        children: [
          it.icon ? symbol(it.icon, 'i') : jsx('span', { key: 'i', className: 'DynamicBackgrounds-moreIcon' }),
          jsx('span', { key: 't', className: 'DynamicBackgrounds-moreText' }, it.label),
          untermenue ? symbol(BAR_ICONS.chevronRight, 'c') : null
        ]
      });
    }));
  }

  function SegmentSwitch({ label, value, onChange, options }) {
    const pos = options.findIndex(o => o.value === value);
    return jsx('div', { className: 'DynamicBackgrounds-seg', role: 'radiogroup', 'aria-label': label, 'data-pos': Math.max(0, pos) }, [
      jsx('span', { key: 'thumb', className: 'DynamicBackgrounds-segThumb', 'aria-hidden': 'true' }),
      ...options.map(o => jsx(runtime.nativeUI.Tooltip, {
        key: String(o.value),
        spacing: 8, position: 'bottom', color: 'primary', hideOnClick: true,
        text: o.tooltip,
        children: ({ onContextMenu, ...tip }) => jsx('button', {
          ...tip,
          type: 'button',
          role: 'radio',
          'aria-checked': o.value === value,
          className: 'DynamicBackgrounds-segBtn' + (o.value === value ? ' on' : ''),
          onClick: () => o.value !== value && onChange(o.value),
          children: [
            o.icon ? jsx('svg', { key: 'i', width: 14, height: 14, viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true', children: jsx('path', { d: o.icon }) }) : null,
            jsx('span', { key: 't' }, o.label)
          ]
        })
      }))
    ]);
  }

  function CategoryQuickButton({ categories, value, onChange }) {
    const [open, setOpen] = useState(false);
    const btnRef = useRef();
    const selected = value || [];
    useEffect(() => {
      if (!open) return;
      function handle(e) {
        if (!btnRef.current?.parentElement.contains(e.target)) setOpen(false);
      }
      document.addEventListener('mousedown', handle);
      return () => document.removeEventListener('mousedown', handle);
    }, [open]);
    const labelText = selected.length === 1 ? selected[0] : (selected.length ? selected.length + ' categories' : 'All categories');
    const item = (key, text, on, onClick) => jsx('div', {
      key,
      role: 'option',
      'aria-selected': on,
      tabIndex: 0,
      className: 'DynamicBackgrounds-quickMenuItem' + (on ? ' on' : ''),
      onClick,
      onKeyDown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); } },
      children: [
        jsx('span', { key: 't', className: 'DynamicBackgrounds-quickMenuText' }, text),
        jsx('svg', { key: 'c', className: 'DynamicBackgrounds-quickCheck', width: 16, height: 16, viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true', children: jsx('path', { d: BAR_ICONS.check }) })
      ]
    });
    return jsx('div', { className: 'DynamicBackgrounds-quickWrap' }, [
      jsx(runtime.nativeUI.Tooltip, {
        key: 'field',
        spacing: 8, position: 'bottom', color: 'primary', hideOnClick: true,
        text: selected.length ? `Slideshow categories: ${selected.join(', ')}` : 'Choose which categories the slideshow uses',
        children: ({ onContextMenu, ...tip }) => jsx('button', {
          ...tip,
          ref: btnRef,
          type: 'button',
          'aria-haspopup': 'listbox',
          'aria-expanded': open,
          className: 'DynamicBackgrounds-field' + (open ? ' open' : '') + (selected.length ? ' filtered' : ''),
          onClick: () => setOpen(o => !o),
          children: [
            jsx('svg', { key: 'i', className: 'DynamicBackgrounds-fieldIcon', width: 18, height: 18, viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true', children: jsx('path', { d: BAR_ICONS.folder }) }),
            jsx('span', { key: 't', className: 'DynamicBackgrounds-fieldText' }, labelText),
            jsx('svg', { key: 'v', className: 'DynamicBackgrounds-fieldArrow', width: 18, height: 18, viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true', children: jsx('path', { d: BAR_ICONS.chevron }) })
          ]
        })
      }),
      open && jsx('div', {
        key: 'menu',
        role: 'listbox',
        className: 'DynamicBackgrounds-quickMenu',
        children: [
          item('all', 'All categories', selected.length === 0, () => { onChange([]); setOpen(false); }),
          ...categories.map(cat => item(cat, cat, selected.includes(cat), () => {
            const next = selected.includes(cat) ? selected.filter(c => c !== cat) : [...selected, cat];
            onChange(next);
            setOpen(false);
          }))
        ]
      })
    ]);
  }

  const TOOLBAR_ICON_PATH = 'M7 2H19a3 3 0 0 1 3 3V17a1 1 0 0 1-2 0V5a1 1 0 0 0-1-1H7a1 1 0 0 1 0-2Z'
    + 'M5 6H15a3 3 0 0 1 3 3V19a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3ZM10.5 9.5C11 11.5 14 12.6 14 15.5C14 17.7 12.2 19 10 19C7.8 19 6 17.6 6 15.5C6 14 6.8 13 7.8 12.2C7.9 13.2 8.4 13.8 9.1 14C8.8 12.2 9.4 10.6 10.5 9.5Z';

  const CLOSE_DELAY = 200;
  const POPOUT_PLACEMENT = { position: 'bottom', align: 'right', spacing: 8, autoInvert: false, animation: '1' };

  function joinClasses(...names) {
    return names.filter(Boolean).join(' ');
  }

  function mergeHandlers(first, second) {
    const merged = { ...first, ...second };
    for (const name of Object.keys(first)) {
      if (!name.startsWith('on') || typeof first[name] !== 'function' || typeof second[name] !== 'function') continue;
      merged[name] = (event) => {
        first[name](event);
        second[name](event);
      };
    }
    return merged;
  }

  function IconButton(props) {
    const {
      label, tooltip, path, size, className, position, focusRing, extra,
      buttonRef, showTooltip, iconClassName, fillRule, ...rest
    } = props;
    const { Tooltip, FocusRing } = runtime.nativeUI;

    return jsx(Tooltip, {
      text: tooltip || label,
      position: position || 'bottom',
      color: 'primary',
      spacing: 8,
      hideOnClick: true,
      shouldShow: showTooltip !== false
    }, (triggerProps) => {
      const { onContextMenu, className: triggerClass, ...trigger } = triggerProps;
      const attributes = {
        ...mergeHandlers(trigger, rest),
        type: 'button',
        className: joinClasses(triggerClass, className),
        'aria-label': label
      };
      if (buttonRef) attributes.ref = buttonRef;

      const button = jsx('button', attributes,
        jsx('svg', {
          className: iconClassName,
          width: size,
          height: size,
          viewBox: '0 0 24 24',
          fill: 'currentColor',
          'aria-hidden': true,
          focusable: 'false'
        }, jsx('path', { d: path, fillRule })),
        extra);

      return focusRing ? jsx(FocusRing, null, button) : button;
    });
  }

  function HeadButton(props) {
    const { icon, size, className, ...rest } = props;
    return jsx(IconButton, {
      ...rest,
      path: HEAD_ICONS[icon],
      size: size || 18,
      className: joinClasses('DynamicBackgrounds-headBtn', className),
      focusRing: false
    });
  }

  function BarButton(props) {
    const { badge, sub, className, ...rest } = props;
    const hasBadge = badge !== undefined && badge !== null && badge !== '';
    return jsx(IconButton, {
      ...rest,
      size: 20,
      className: joinClasses('DynamicBackgrounds-barBtn', className),
      focusRing: false,
      extra: [
        hasBadge ? jsx('span', { key: 'badge', className: 'DynamicBackgrounds-barBadge', 'aria-hidden': true }, badge) : null,
        sub ? jsx('span', { key: 'sub', className: 'DynamicBackgrounds-barSub', 'aria-hidden': true }, sub) : null
      ]
    });
  }

  function ToolbarEntry() {
    const [open, setOpen] = useState(false);
    const buttonRef = useRef(null);
    const closeTimer = useRef(null);

    const close = useCallback(() => {
      if (closeTimer.current !== null) return;
      const frame = document.querySelector('.DynamicBackgrounds-popoutWrap');
      if (!frame || prefersReducedMotion()) {
        setOpen(false);
        return;
      }
      frame.classList.add('closing');
      closeTimer.current = setTimeout(() => {
        closeTimer.current = null;
        setOpen(false);
      }, CLOSE_DELAY);
    }, []);

    useEffect(() => () => {
      clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }, []);

    const classes = runtime.toolbarClasses || {};
    return jsx(runtime.nativeUI.Popout, {
      shouldShow: open,
      targetElementRef: buttonRef,
      renderPopout: () => jsx(ManagerComponent, { onRequestClose: close }),
      ...POPOUT_PLACEMENT
    }, (triggerProps, { isShown }) => jsx(IconButton, {
      ...triggerProps,
      id: meta.slug,
      label: meta.slug,
      path: TOOLBAR_ICON_PATH,
      fillRule: 'evenodd',
      size: 24,
      position: 'bottom',
      focusRing: true,
      buttonRef,
      showTooltip: !(open || isShown),
      className: joinClasses(classes.iconWrapper, classes.clickable, open && classes.selected),
      iconClassName: classes.icon,
      'aria-haspopup': 'dialog',
      'aria-expanded': open,
      onClick: () => {
        if (open) close();
        else setOpen(true);
      },
      onKeyDown: (event) => {
        if (event.key !== 'Enter' && event.key !== ' ') {
          triggerProps.onKeyDown?.(event);
          return;
        }
        event.preventDefault();
        if (!event.repeat) event.currentTarget.click();
      },
      onKeyUp: (event) => {
        if (event.key === ' ') event.preventDefault();
        else triggerProps.onKeyUp?.(event);
      }
    }));
  }

  class ErrorBoundary extends React.Component {
    constructor(props) {
      super(props);
      this.state = { failed: false };
    }

    static getDerivedStateFromError() {
      return { failed: true };
    }

    componentDidCatch(error, info) {
      console.error('[DynamicBackgrounds] A component failed to render.', error, info?.componentStack);
    }

    render() {
      if (!this.state.failed) return this.props.children;
      return jsx('span', { role: 'alert', style: { color: 'var(--text-danger, #f23f42)' } }, 'DynamicBackgrounds failed to load.');
    }
  }

  // Keine Tiefengrenze: Eine zu kleine ließe Knopf und Hintergrund unbemerkt ausbleiben.
  const rerenderArea = (selector) => {
    try {
      const element = document.querySelector(selector);
      if (!element) return false;
      const seen = new Set();
      for (let fiber = BdApi.ReactUtils.getInternalInstance(element); fiber && !seen.has(fiber); fiber = fiber.return) {
        seen.add(fiber);
        if (typeof fiber.stateNode?.forceUpdate === 'function') {
          fiber.stateNode.forceUpdate();
          return true;
        }
      }
      return false;
    } catch (error) {
      console.error(`[DynamicBackgrounds] Could not redraw ${selector}.`, error);
      return false;
    }
  };

  function isHeaderBar(value) {
    return typeof value === 'function' && Boolean(value.Icon) && Boolean(value.Title)
      && value.toString().includes('section');
  }

  const toolbarButton = {
    unpatch: null,
    reported: false,

    add() {
      if (this.unpatch) return;
      this.reported = false;
      try {
        const headerModule = Webpack.getModule((candidate) => {
          try {
            return Object.values(candidate).some(isHeaderBar);
          } catch {
            return false;
          }
        });
        const key = headerModule && Object.keys(headerModule).find((name) => isHeaderBar(headerModule[name]));
        if (!key) {
          console.warn('[DynamicBackgrounds] Toolbar button not added: header bar module not found.');
          return;
        }
        this.unpatch = Patcher.before(meta.slug + '-toolbar', headerModule, key, (thisArg, args) => this.insert(args));
      } catch (error) {
        console.error('[DynamicBackgrounds] Toolbar button not added: header bar lookup failed.', error);
        return;
      }
      this.redraw();
    },

    remove() {
      const unpatch = this.unpatch;
      if (!unpatch) return;
      this.unpatch = null;
      try {
        unpatch();
      } catch (error) {
        console.error('[DynamicBackgrounds] Could not remove the toolbar patch.', error);
      }
      this.redraw();
    },

    redraw() {
      const toolbarClass = runtime.toolbarClasses?.toolbar;
      if (toolbarClass) rerenderArea(`.${toolbarClass.split(' ')[0]}`);
    },

    // Discords Objekte nicht verändern, sonst bleibt der Knopf nach dem Abschalten stehen.
    insert(args) {
      try {
        const toolbar = args[0]?.toolbar;
        const entries = toolbar?.props?.children;
        if (!Array.isArray(entries)) {
          if (!this.reported) console.warn('[DynamicBackgrounds] Toolbar button not added: toolbar entries not found in header bar.');
          this.reported = true;
          return;
        }
        if (entries.some((entry) => entry?.key === meta.slug)) return;
        const children = entries.slice();
        children.splice(Math.max(0, children.length - 2), 0,
          jsx(ErrorBoundary, { key: meta.slug }, jsx(ToolbarEntry)));
        args[0] = { ...args[0], toolbar: React.cloneElement(toolbar, { children }) };
      } catch (error) {
        if (!this.reported) console.error('[DynamicBackgrounds] Toolbar button not added: header bar has an unexpected shape.', error);
        this.reported = true;
      }
    }
  };

