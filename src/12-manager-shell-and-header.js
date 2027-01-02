  function ManagerComponent({ onRequestClose }) {
    const extras = useManagerExtras();
    const frameRef = useRef(null);
    const closeRef = useRef(onRequestClose);
    closeRef.current = onRequestClose;

    const findContainer = (frame) => {
      const known = runtime.layerContainerClass?.layerContainer;
      const selectors = [known && `.${known.split(' ')[0]}`, '[class*="layerContainer"]'];
      for (const selector of selectors.filter(Boolean)) {
        try {
          const container = frame.closest(selector);
          if (container) return container;
        } catch {
        }
      }
      return frame;
    };

    useLayoutEffect(() => {
      if (!runtime.settings.enableDrop) return undefined;
      const container = findContainer(frameRef.current);
      const previous = container.style.zIndex;
      container.style.zIndex = '2002';
      return () => {
        container.style.zIndex = previous;
      };
    }, []);

    useEffect(() => {
      const frame = frameRef.current;
      let pressedOutside = false;

      const isOutside = (target) => {
        if (frame.querySelector('.DynamicBackgrounds-backup')) return false;
        if (target.isConnected === false) return false;
        if (findContainer(frame).contains(target)) return false;
        if (target.closest(`[id="${meta.slug}"]`)) return false;
        if (target.closest('[role="menu"], [role="listbox"], [role="dialog"]')) return false;
        const base = document.querySelector('[class*="baseLayer"]');
        return !base || base.contains(target);
      };

      const reset = () => {
        pressedOutside = false;
      };
      const press = (event) => {
        pressedOutside = isOutside(event.target);
      };
      const release = (event) => {
        const close = pressedOutside && isOutside(event.target);
        pressedOutside = false;
        if (close) closeRef.current();
      };
      const keydown = (event) => {
        if (event.key !== 'Escape') return;
        if (frame.querySelector('.DynamicBackgrounds-backup')) return;
        if (document.querySelector('.DynamicBackgrounds-confirm, .DynamicBackgrounds-settingsView, .DynamicBackgrounds-moreMenu, .DynamicBackgrounds-emberEditor, .DynamicBackgrounds-focusEditor, .DynamicBackgrounds-rename, .DynamicBackgrounds-searchBox')) return;
        if (event.target?.closest?.('[role="menu"], [role="dialog"]') && !frame.contains(event.target)) return;
        const container = findContainer(frame);
        if (container !== frame && container.children.length > 1) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        closeRef.current();
      };

      const listeners = [
        ['mousedown', reset, true],
        ['mousedown', press, false],
        ['mouseup', release, false],
        ['keydown', keydown, true],
      ];
      for (const [type, listener, capture] of listeners) window.addEventListener(type, listener, capture);
      return () => {
        for (const [type, listener, capture] of listeners) window.removeEventListener(type, listener, capture);
      };
    }, []);

    return jsx(
      'div',
      {
        ref: frameRef,
        className: ['DynamicBackgrounds-popoutWrap', runtime.messagesPopoutClasses?.messagesPopoutWrap].filter(Boolean).join(' '),
        role: 'dialog',
        'aria-modal': true,
        tabIndex: -1,
        style: { overflow: 'visible' },
        'data-frame': extras.frame, 'data-shine': extras.shine, 'data-scheme': extras.scheme,
      },
      jsx('div', { className: 'DynamicBackgrounds-popoutInner' }, jsx(ManagerBody, { frameRef })),
    );
  }

  const HEAD_ICONS = {
    play: 'M8 5v14l11-7z',
    pause: 'M6 5h4v14H6zM14 5h4v14h-4z',
    next: 'M5 4l10 8-10 8zM17 4h3v16h-3z',
    photo: 'M12 15.2a3.2 3.2 0 100-6.4 3.2 3.2 0 000 6.4zM9 2L7.17 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2h-3.17L15 2H9zm3 15c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5z',
    visible: 'M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z',
    hidden: 'M12 7c2.76 0 5 2.24 5 5 0 .65-.13 1.26-.36 1.83l2.92 2.92c1.51-1.26 2.7-2.89 3.43-4.75-1.73-4.39-6-7.5-11-7.5-1.4 0-2.74.25-3.98.7l2.16 2.16C10.74 7.13 11.35 7 12 7zM2 4.27l2.28 2.28.46.46C3.08 8.3 1.78 10.02 1 12c1.73 4.39 6 7.5 11 7.5 1.55 0 3.03-.3 4.38-.84l.42.42L19.73 22 21 20.73 3.27 3 2 4.27zM7.53 9.8l1.55 1.55c-.05.21-.08.43-.08.65 0 1.66 1.34 3 3 3 .22 0 .44-.03.65-.08l1.55 1.55c-.67.33-1.41.53-2.2.53-2.76 0-5-2.24-5-5 0-.79.2-1.53.53-2.2zm4.31-.78l3.15 3.15.02-.16c0-1.66-1.34-3-3-3l-.17.01z',
    shuffle: 'M10.59 9.17L5.41 4 4 5.41l5.17 5.17 1.42-1.41zM14.5 4l2.04 2.04L4 18.59 5.41 20 17.96 7.46 20 9.5V4h-5.5zm.33 9.41l-1.41 1.41 3.13 3.13L14.5 20H20v-5.5l-2.04 2.04-3.13-3.13z'
  };

  const RING_PFAD = 'M36 1.5H40.5A30 30 0 0 1 70.5 31.5V67.5A3 3 0 0 1 67.5 70.5H31.5A30 30 0 0 1 1.5 40.5V4.5A3 3 0 0 1 4.5 1.5Z';

  function HeadBackdrop({ url }) {
    const [st, setSt] = useState({ urls: [url || null, null], front: 0, n: 0 });
    useEffect(() => {
      if (!url || url === st.urls[st.front]) return;
      let aus = false;
      const img = new Image();
      img.src = url;
      (img.decode ? img.decode() : Promise.resolve()).catch(() => {}).then(() => {
        if (aus) return;
        setSt(s => {
          if (s.urls[s.front] === url) return s;
          const hinten = 1 - s.front;
          const urls = s.urls.slice();
          urls[hinten] = url;
          return { urls, front: hinten, n: s.n + 1 };
        });
      });
      return () => { aus = true; };
    }, [url]);
    const zustand = i => st.front === i ? ' on' + (st.n ? ' deal' : '') : (st.n ? ' out' : '');
    const ebenen = klasse => [0, 1].map(i => jsx('div', {
      key: i,
      'aria-hidden': 'true',
      className: klasse + zustand(i),
      style: st.urls[i] ? { backgroundImage: `url("${st.urls[i]}")` } : undefined
    }));
    return jsx(Fragment, null, [
      jsx(Fragment, { key: 'bg' }, ebenen('DynamicBackgrounds-headBg')),
      st.urls[st.front] ? jsx('div', { key: 'cards', className: 'DynamicBackgrounds-headCards', 'aria-hidden': 'true' }, ebenen('DynamicBackgrounds-headCard')) : null
    ]);
  }

  function useMagnet(headRef) {
    useEffect(() => {
      const head = headRef.current;
      const inner = head?.closest('.DynamicBackgrounds-popoutInner');
      if (!inner || prefersReducedMotion()) return;
      const ziele = head.querySelectorAll('.DynamicBackgrounds-headControls > .DynamicBackgrounds-headBtn, .DynamicBackgrounds-playWrap');
      let pos = null, frame = 0;
      const setzen = () => {
        frame = 0;
        for (const el of ziele) {
          let dx = 0, dy = 0;
          if (pos) {
            const r = el.getBoundingClientRect();
            // Ohne Abzug der eigenen Verschiebung schaukelt sich der Zug auf.
            const cx = r.left + r.width / 2 - (el._mx || 0), cy = r.top + r.height / 2 - (el._my || 0);
            const ax = pos.x - cx, ay = pos.y - cy;
            const d = Math.hypot(ax, ay), radius = r.width * 1.5;
            if (d < radius && d > 0) {
              const zug = Math.min(7, d * 0.22) * (1 - d / radius * 0.5);
              dx = ax / d * zug; dy = ay / d * zug;
            }
          }
          el._mx = dx; el._my = dy;
          el.style.translate = dx || dy ? `${dx.toFixed(1)}px ${dy.toFixed(1)}px` : '';
        }
      };
      const planen = () => { if (!frame) frame = requestAnimationFrame(setzen); };
      const onMove = e => { pos = { x: e.clientX, y: e.clientY }; planen(); };
      const onLeave = () => { pos = null; planen(); };
      inner.addEventListener('mousemove', onMove);
      inner.addEventListener('mouseleave', onLeave);
      return () => {
        inner.removeEventListener('mousemove', onMove);
        inner.removeEventListener('mouseleave', onLeave);
        cancelAnimationFrame(frame);
        for (const el of ziele) { el._mx = el._my = 0; el.style.translate = ''; }
      };
    }, []);
  }

  function ColorWave({ onDone }) {
    const ref = useRef(null);
    useLayoutEffect(() => {
      const el = ref.current;
      const inner = el?.closest('.DynamicBackgrounds-popoutInner');
      const play = inner?.querySelector('.DynamicBackgrounds-playWrap');
      if (!inner || !play) { onDone(); return; }
      const a = inner.getBoundingClientRect(), p = play.getBoundingClientRect();
      const x = p.left + p.width / 2 - a.left, y = p.top + p.height / 2 - a.top;
      const weit = Math.max(Math.hypot(x, y), Math.hypot(a.width - x, y), Math.hypot(x, a.height - y), Math.hypot(a.width - x, a.height - y));
      el.style.setProperty('--wave-x', x + 'px');
      el.style.setProperty('--wave-y', y + 'px');
      el.style.setProperty('--wave-r', Math.round(weit * 1.2) + 'px');
      const t = setTimeout(onDone, 1600);
      return () => clearTimeout(t);
    }, []);
    return jsx('div', { ref, className: 'DynamicBackgrounds-wave', 'aria-hidden': 'true' },
      jsx('div', { className: 'DynamicBackgrounds-waveRing', onAnimationEnd: onDone }));
  }

  function formatInterval(ms) {
    const s = Math.round(ms / 1000);
    return s >= 60 && s % 60 === 0 ? `${s / 60} min` : `${s} s`;
  }

  function ManagerHead({ images, settings, currentId, clock, epoche, verborgen, onToggleRun, onNext, onToggleShuffle }) {
    const slideshow = settings.slideshow || {};
    const current = images.find(i => i.id === currentId) || null;
    const filters = diashowKategorien(slideshow);

    const title = !images.length ? 'No images yet'
      : slideshow.favoritesOnly ? 'Favorites'
      : filters.length === 1 ? filters[0]
      : filters.length > 1 ? `${filters.length} categories`
      : 'All images';

    const meta = useMemo(() => {
      if (!images.length) return '';
      const pool = diashowBilder(images, runtime.settings.slideshow, privacy.sperre);
      const teile = [];
      const pos = pool.findIndex(i => i.id === currentId);
      if (pos >= 0) teile.push(`${pos + 1} of ${pool.length}`);
      else if (pool.length) teile.push(`${pool.length} in rotation`);
      if (slideshow.interval) teile.push(`every ${formatInterval(slideshow.interval)}`);
      return teile.join(' · ');
    }, [images, currentId, slideshow, verborgen]);

    const running = !!slideshow.enabled;
    const ringStyle = { '--ring-from': clock ? Math.min(1, clock.remaining / clock.total) : 1 };
    const ringRunning = !!(clock && clock.running);
    if (ringRunning) ringStyle['--ring-ms'] = Math.round(clock.remaining) + 'ms';

    const headRef = useRef(null);
    useMagnet(headRef);

    return jsx('div', { ref: headRef, className: 'DynamicBackgrounds-head' + (current ? ' hasCard' : '') }, [
      jsx(HeadBackdrop, { key: 'bg' + epoche, url: current ? ensureThumbURL(current) : null }),
      jsx('div', { key: 'shade', className: 'DynamicBackgrounds-headShade' }),
      jsx('div', { key: 'logo', className: 'DynamicBackgrounds-headLogo', role: 'img', 'aria-label': 'Lewdelle' }),
      jsx('div', { key: 'text', className: 'DynamicBackgrounds-headText' }, [
        jsx('div', { key: 'e', className: 'DynamicBackgrounds-headEyebrow' }, !current ? 'Nothing playing' : running ? 'Now playing' : 'Paused'),
        jsx('div', { key: 't', className: 'DynamicBackgrounds-headTitle', title }, title),
        jsx('div', { key: 'm', className: 'DynamicBackgrounds-headMeta' }, meta)
      ]),
      jsx('div', { key: 'controls', className: 'DynamicBackgrounds-headControls' }, [
        jsx(HeadButton, {
          key: 'shuffle', icon: 'shuffle', label: 'Shuffle',
          tooltip: slideshow.shuffle ? 'Shuffle is on' : 'Shuffle is off',
          'aria-pressed': !!slideshow.shuffle, onClick: onToggleShuffle
        }),
        jsx('div', { key: 'play', className: 'DynamicBackgrounds-playWrap' }, [
          jsx('svg', { key: 'ring', className: 'DynamicBackgrounds-ring', viewBox: '0 0 72 72', 'aria-hidden': 'true' }, [
            jsx('linearGradient', { key: 'g', id: 'DynamicBackgrounds-rimStroke', x1: 0, y1: 0, x2: 1, y2: 1 }, [['0', '#5fe6f2'], ['0.5', '#b9a0ff'], ['1', '#ff5fae']].map(([offset, farbe]) => jsx('stop', { key: offset, offset, stopColor: farbe }))),
            jsx('path', { key: 't', className: 'DynamicBackgrounds-ringTrack', d: RING_PFAD }),
            jsx('path', {
              key: 'b' + (clock ? clock.stamp : 0),
              className: 'DynamicBackgrounds-ringBar' + (ringRunning ? ' running' : ''),
              d: RING_PFAD, pathLength: 1, style: ringStyle
            })
          ]),
          jsx(HeadButton, {
            icon: running ? 'pause' : 'play', size: 26, className: 'play',
            label: running ? 'Pause the slideshow' : 'Start the slideshow',
            onClick: onToggleRun
          })
        ]),
        jsx(HeadButton, { key: 'next', icon: 'next', label: 'Show the next background now', onClick: onNext }),
        jsx(HeadButton, {
          key: 'privacy', icon: verborgen ? 'hidden' : 'visible', label: 'Privacy switch',
          tooltip: runtime.settings.privacyHidden ? 'Private categories are hidden. Click to show them.'
            : privacy.zustand().unsicher ? 'Private categories are hidden because Streamer Mode cannot be read. Click to keep them hidden.'
            : verborgen ? 'Private categories are hidden while Streamer Mode is on. Click to keep them hidden.'
            : 'Hide private categories',
          'aria-pressed': !!verborgen,
          onClick: () => setzeEinstellung(null, 'privacyHidden', !runtime.settings.privacyHidden)
        }),
        jsx(HeadButton, {
          key: 'photo', icon: 'photo', label: 'Photo mode',
          tooltip: 'Hide Discord and show only the background. The next click or key press ends it.',
          onClick: () => fotoModus.beginne('rasten')
        })
      ])
    ]);
  }

  // Keine CSS-Variable, sie würde bei jeder Mausbewegung alle Karten neu berechnen.
  function makeTilt(maxY, maxX, frontCard) {
    return {
      onMouseMove(e) {
        if (prefersReducedMotion()) return;
        const el = e.currentTarget;
        el._tiltPos = { x: e.clientX, y: e.clientY };
        if (el._tiltFrame) return;
        el._tiltFrame = requestAnimationFrame(() => {
          el._tiltFrame = 0;
          const p = el._tiltPos;
          if (!p) return;
          const r = el.getBoundingClientRect();
          const karten = frontCard ? [...el.querySelectorAll('.DynamicBackgrounds-stackCard.is-top, .DynamicBackgrounds-stackCard.is-travel')] : [el];
          const kaesten = karten.map(karte => karte === el ? r : karte.getBoundingClientRect());
          const nx = Math.max(-1, Math.min(1, ((p.x - r.left) / r.width - 0.5) * 2));
          const ny = Math.max(-1, Math.min(1, ((p.y - r.top) / r.height - 0.5) * 2));
          const tiltY = (nx * maxY).toFixed(2) + 'deg', tiltX = (-ny * maxX).toFixed(2) + 'deg';
          if (frontCard) {
            const faecher = el.querySelector('.DynamicBackgrounds-stackFan');
            if (faecher) faecher.style.transform = `perspective(760px) rotateX(${tiltX}) rotateY(${tiltY})`;
          } else {
            el.style.setProperty('--tilt-y', tiltY);
            el.style.setProperty('--tilt-x', tiltX);
          }
          karten.forEach((karte, i) => {
            const box = kaesten[i];
            if (!box.width || !box.height) return;
            const hx = (p.x - box.left) / box.width, hy = (p.y - box.top) / box.height;
            karte.style.setProperty('--holo-x', (Math.max(-0.2, Math.min(1.2, hx)) * 100).toFixed(1) + '%');
            karte.style.setProperty('--holo-y', (Math.max(-0.2, Math.min(1.2, hy)) * 100).toFixed(1) + '%');
          });
        });
      },
      onMouseLeave(e) {
        const el = e.currentTarget;
        el._tiltPos = null;
        cancelAnimationFrame(el._tiltFrame);
        el._tiltFrame = 0;
        if (frontCard) {
          const faecher = el.querySelector('.DynamicBackgrounds-stackFan');
          if (faecher) faecher.style.transform = '';
          return;
        }
        el.style.setProperty('--tilt-x', '0deg');
        el.style.setProperty('--tilt-y', '0deg');
      }
    };
  }
  const stackTilt = makeTilt(7, 6, true);
  const tileTilt = makeTilt(3.5, 3, false);

  const HEART_OUTLINE_PATH = 'M16.5 3c-1.74 0-3.41.81-4.5 2.09C10.91 3.81 9.24 3 7.5 3 4.42 3 2 5.42 2 8.5c0 3.78 3.4 6.86 8.55 11.54L12 21.35l1.45-1.32C18.6 15.36 22 12.28 22 8.5 22 5.42 19.58 3 16.5 3zm-4.4 15.55l-.1.1-.1-.1C7.14 14.24 4 11.39 4 8.5 4 6.5 5.5 5 7.5 5c1.54 0 3.04.99 3.57 2.36h1.87C13.46 5.99 14.96 5 16.5 5c2 0 3.5 1.5 3.5 3.5 0 2.89-3.14 5.74-7.9 10.05z';
  const CLOSE_PATH = 'M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z';

  const HEART_PATH = 'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z';
  function heartConfetti(originEl, count) {
    const r = originEl.getBoundingClientRect();
    const cs = getComputedStyle(originEl);
    const colors = [cs.getPropertyValue('--dbm-accent').trim() || '#ff4f9a', cs.getPropertyValue('--dbm-accent-2').trim() || '#8b5cf6'];
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    for (let i = 0; i < count; i++) {
      const size = 12 + Math.random() * 10;
      const p = document.createElement('div');
      p.className = 'DynamicBackgrounds-confetti';
      p.style.cssText = `position:fixed;left:${cx - size / 2}px;top:${cy - size / 2}px;width:${size}px;height:${size}px;pointer-events:none;z-index:2147483000;filter:drop-shadow(0 1px 3px rgba(0,0,0,0.55));color:${colors[i % 2]};`;
      p.innerHTML = `<svg viewBox="0 0 24 24" width="100%" height="100%"><path fill="currentColor" d="${HEART_PATH}"/></svg>`;
      document.body.appendChild(p);
      const ang = (-90 + (Math.random() - 0.5) * 150) * Math.PI / 180;
      const dist = 55 + Math.random() * 70;
      const dx = Math.cos(ang) * dist, dy = Math.sin(ang) * dist;
      const rot = (Math.random() - 0.5) * 220;
      const dur = 650 + Math.random() * 250;
      const remove = () => p.remove();
      try {
        const anim = p.animate([
          { transform: 'translate(0px, 0px) rotate(0deg) scale(0.3)', opacity: 1 },
          { transform: `translate(${dx}px, ${dy}px) rotate(${rot * 0.5}deg) scale(1)`, opacity: 1, offset: 0.45, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)' },
          { transform: `translate(${dx * 1.4}px, ${dy + 70 + Math.random() * 30}px) rotate(${rot}deg) scale(0.6)`, opacity: 0 }
        ], { duration: dur, easing: 'cubic-bezier(0.1, 0.7, 0.3, 1)', fill: 'forwards' });
        anim.onfinish = remove;
      } catch (err) { remove(); }
      setTimeout(remove, dur + 400);
    }
  }

  function boxGeometry(el) {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    const m = new DOMMatrix(cs.transform === 'none' ? undefined : cs.transform);
    return {
      id: el.dataset.imgId,
      cx: r.left + r.width / 2, cy: r.top + r.height / 2,
      w: el.offsetWidth || r.width, h: el.offsetHeight || r.height,
      e: m.e, f: m.f, ang: Math.atan2(m.b, m.a) * 180 / Math.PI,
      matrix: cs.transform === 'none' ? 'translate(0px, 0px) rotate(0deg) scale(1, 1)' : cs.transform,
      filter: cs.filter === 'none' ? 'brightness(1)' : cs.filter
    };
  }

  function stackCardsOf(grid, cat) {
    const stack = Array.from(grid.querySelectorAll('[data-cat]')).find(e => e.dataset.cat === cat);
    return stack ? Array.from(stack.querySelectorAll('.DynamicBackgrounds-stackCard:not(.is-queued)')) : [];
  }

  function flyBetween(el, from, to, delay, fadeIn) {
    const dx = from.cx - (to.cx - to.e), dy = from.cy - (to.cy - to.f);
    const start = `translate(${dx}px, ${dy}px) rotate(${from.ang}deg) scale(${from.w / to.w}, ${from.h / to.h})`;
    return el.animate([
      { transform: start, opacity: fadeIn ? 0 : 1, filter: from.filter },
      { transform: to.matrix, opacity: 1, filter: to.filter }
    ], { duration: FLIGHT_MS, delay, easing: FLIGHT_EASE, fill: 'backwards' });
  }

  function revealElement(el, delay) {
    return el.animate([
      { opacity: 0, transform: 'translateY(10px)' },
      { opacity: 1, transform: 'translateY(0px)' }
    ], { duration: 340, delay, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' });
  }

  function runFlight(grid, f, reduced) {
    const anims = [];
    if (reduced) {
      anims.push(grid.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: 'ease-out' }));
      return anims;
    }
    const kids = Array.from(grid.children);
    const topOf = el => { let k = el; while (k && k.parentElement !== grid) k = k.parentElement; return k; };
    const flown = new Set();
    const source = f.source;
    if (f.cat) {
      const front = source[source.length - 1];
      const tiles = Array.from(grid.querySelectorAll('.DynamicBackgrounds-imageWrapper')).slice(0, FLIGHT_MAX_TILES);
      if (front) tiles.forEach((tile, i) => {
        const from = source.find(g => g.id === tile.dataset.imgId);
        anims.push(flyBetween(tile, from || { ...front, w: front.w * 0.5, h: front.h * 0.5 }, boxGeometry(tile), i * FLIGHT_STAGGER_MS, !from));
        flown.add(topOf(tile));
      });
      const bar = grid.parentElement?.querySelector('.DynamicBackgrounds-categoryBar');
      if (bar) anims.push(revealElement(bar, 0));
    } else {
      const first = source[0];
      const cards = stackCardsOf(grid, f.from);
      if (first && cards.length) {
        cards.forEach((card, i) => {
          const from = source.find(g => g.id === card.dataset.imgId);
          anims.push(flyBetween(card, from || { ...first, w: first.w * 0.6, h: first.h * 0.6, ang: 0 }, boxGeometry(card), i * FLIGHT_STAGGER_MS, !from));
        });
        const stack = topOf(cards[0]);
        flown.add(stack);
        stack.querySelectorAll('.DynamicBackgrounds-categoryLabel, .DynamicBackgrounds-stackBadge').forEach(el => anims.push(revealElement(el, 160)));
      }
    }
    kids.filter(k => !flown.has(k)).forEach((k, i) => anims.push(revealElement(k, 120 + Math.min(i, 12) * 32)));
    return anims;
  }

  const discordClasses = (...names) => names.filter(Boolean).join(' ').split(/\s+/).filter(Boolean).join(' ');

  const contentClassName = () => {
    const { markupStyles, messagesPopoutClasses } = runtime;
    return discordClasses(
      'DynamicBackgrounds-content',
      markupStyles?.markup,
      messagesPopoutClasses?.messageGroupWrapper,
      messagesPopoutClasses?.messagesPopout,
    );
  };

  const gridClassName = () => discordClasses('DynamicBackgrounds-gridWrapper', runtime.scrollbar?.thin);

