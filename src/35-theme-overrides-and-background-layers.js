  const themeOverride = (() => {
    const STYLE_ID = 'DynamicBackgrounds-background';
    const COLLECT_MS = 200;
    const HINTS = [['background', 'bg', 'wallpaper', 'backdrop'], ['image', 'img']];

    let themes = null;
    let shown = null;
    let cleared = false;
    let observer = null;
    let showTimer = null;
    let changeTimer = null;
    let written = false;

    const enabled = () => Boolean(runtime.settings.overwriteCSS);
    const hidden = (image) => privacy.sperre(image.category ?? FALLBACK_CATEGORY);

    function collect(rules, found) {
      for (const rule of rules) {
        if (rule.selectorText && rule.style) {
          for (const name of rule.style) {
            if (!name.startsWith('--') || found.has(name)) continue;
            if (rule.style.getPropertyValue(name).trim().startsWith('url')) {
              found.set(name, rule.selectorText);
            }
          }
        }
        if (rule.cssRules) collect(rule.cssRules, found);
      }
    }

    function choose(found) {
      const names = [...found.keys()];
      if (names.length === 1) return names[0];
      for (const hints of HINTS) {
        const match = names.find((name) => hints.some((hint) => name.toLowerCase().includes(hint)));
        if (match) return match;
      }
      return null;
    }

    function read() {
      const sheets = [...document.styleSheets];
      const result = [];
      for (const element of document.querySelectorAll('bd-head bd-themes style')) {
        const sheet = sheets.find((entry) => entry.ownerNode === element);
        if (!sheet) continue;
        const found = new Map();
        try {
          collect(sheet.cssRules, found);
        } catch (error) {
          console.warn('[DynamicBackgrounds] Could not read a theme stylesheet, skipping it.', error);
          continue;
        }
        const name = choose(found);
        if (name) result.push({ selector: found.get(name), name });
      }
      return result;
    }

    function restore() {
      if (!written) return;
      DOM.removeStyle(STYLE_ID);
      written = false;
    }

    function cancelShow() {
      clearTimeout(showTimer);
      showTimer = null;
    }

    function currentImage() {
      if (shown || cleared) return shown;
      return runtime._cachedImages?.find((entry) => entry.selected) ?? null;
    }

    function apply() {
      const image = currentImage();
      // Die Sperre erst beim Schreiben prüfen, sie kann sich während der Wartezeit ändern.
      if (!enabled() || !image?.src || hidden(image) || !themes?.length) {
        restore();
        return;
      }
      const src = String(image.src).replace(/['\\\n\r\f]/g, (c) => `\\${c.charCodeAt(0).toString(16)} `);
      const css = themes
        .map(({ selector, name }) => `${selector} {${name}: url('${src}') !important;}`)
        .join('\n');
      DOM.addStyle(STYLE_ID, css);
      written = true;
    }

    function refresh() {
      cancelShow();
      themes = read();
      apply();
    }

    function show(src, category) {
      const first = !shown;
      shown = { src, category };
      cleared = false;
      cancelShow();
      if (!enabled()) return;
      themes ??= read();
      if (first && !hidden(shown)) {
        showTimer = setTimeout(() => {
          showTimer = null;
          apply();
        }, backgroundStage.duration());
      } else {
        apply();
      }
    }

    function onThemeChange() {
      clearTimeout(changeTimer);
      changeTimer = setTimeout(() => {
        changeTimer = null;
        themes = read();
        if (showTimer === null) apply();
      }, COLLECT_MS);
    }

    function start() {
      if (observer) return;
      const target = document.querySelector('bd-head bd-themes');
      if (!target) {
        console.warn('[DynamicBackgrounds] Theme container not found, theme changes are not watched.');
        return;
      }
      observer = new MutationObserver(onThemeChange);
      observer.observe(target, { childList: true, subtree: true, characterData: true, attributes: true });
    }

    function stop() {
      observer?.disconnect();
      observer = null;
      clearTimeout(changeTimer);
      changeTimer = null;
      cancelShow();
      themes = null;
      restore();
    }

    function clear() {
      cancelShow();
      shown = null;
      cleared = true;
      restore();
    }

    return { start, stop, refresh, show, clear };
  })();

  const backgroundStage = (() => {
    const NEEDLE = '"disable-adaptive-theme":';
    const FADE_MARGIN = 80;
    const layerBild = new WeakMap();
    const helligkeiten = new WeakMap();

    let container = null;
    let current = { src: '', category: null };
    let bildInMessung = null;
    let held = false;
    let fadeTimer = null;
    let restoreTimer = null;
    let unpatch = null;
    const heldLayers = new Set();

    const duration = () => {
      const { enabled, duration: ms } = runtime.settings.transition;
      return enabled ? ms : 0;
    };

    const activeDuration = () => (held || restoreTimer !== null ? 0 : duration());

    const applyDuration = () => {
      container?.style.setProperty('--dynbg-transition-duration', `${activeDuration()}ms`);
    };

    const layers = () => [container.children[0], container.children[1]];
    const aktiveEbene = () => container && layers().find(layer => layer.classList.contains('active'));

    const imageValue = (src) => {
      const shade = 'rgba(0, 0, 0, var(--dynbg-photo-dimming, var(--dynbg-layer-dimming, var(--dynbg-dimming, 0))))';
      const url = String(src).replace(/["\\]/g, '\\$&').replace(/\r\n?|\n|\f/g, '\\a ');
      return `linear-gradient(${shade}, ${shade}), url("${url}")`;
    };

    const werteFuer = bild => {
      const adjustment = { ...runtime.settings?.adjustment };
      for (const key of BILD_REGLER) {
        const wert = parseFloat(container?.style.getPropertyValue(ANPASSUNGEN[key].variable));
        if (Number.isFinite(wert)) adjustment[key] = wert;
      }
      const gemessen = helligkeiten.get(bild?.image);
      return bildWerte(gemessen == null ? bild : { ...bild, hell: gemessen }, { adjustment });
    };

    const aktiveWerte = () => layerBild.get(aktiveEbene())?.werte ?? werteFuer(null);

    function aktualisiereBild(bild) {
      if (bild && current.bild?.id !== bild.id) return;
      if (bild) current.bild = bild;
      const layer = aktiveEbene();
      if (!current.src || layerBild.get(layer) !== current || privacy.sperre(current.category)) return;
      current.werte = werteFuer(current.bild);
      setzeBildStil(layer, current.werte);
      if (bild) glut.passeAn();
      messeBild();
    }

    function messeBild() {
      const bild = current.bild, datei = bild?.image;
      if (!container || !current.src || runtime.settings.adjustment.autoDimming !== true || privacy.sperre(current.category) ||
          imBereich(bild?.dunkel, 1) || imBereich(bild?.hell, 1) ||
          !(datei instanceof Blob) || bildInMessung || helligkeiten.has(datei)) return;
      bildInMessung = datei;
      bildHelligkeit(datei).catch(() => null).then(hell => {
        helligkeiten.set(datei, hell);
        bildInMessung = null;
        if (current.bild?.image === datei && runtime.settings.adjustment.autoDimming === true) aktualisiereBild();
        else messeBild();
      });
    }

    const fillLayer = (layer, ansicht) => {
      ansicht.werte = werteFuer(ansicht.bild);
      setzeBildStil(layer, ansicht.werte);
      layer.style.backgroundImage = imageValue(ansicht.src);
      layerBild.set(layer, ansicht);
    };

    const emptyLayer = layer => {
      layer.style.backgroundImage = '';
      layer.classList.remove('active');
      layer.style.removeProperty('--dynbg-layer-x');
      layer.style.removeProperty('--dynbg-layer-y');
      layer.style.removeProperty('--dynbg-layer-dimming');
      layerBild.delete(layer);
    };

    const stopRestore = () => {
      clearTimeout(restoreTimer);
      restoreTimer = null;
    };

    const stopFade = () => {
      clearTimeout(fadeTimer);
      fadeTimer = null;
      container?.removeAttribute('data-fading');
    };

    const dropHeld = (locked = () => true) => {
      for (const copy of heldLayers) {
        if (!locked(copy)) continue;
        copy.remove();
        heldLayers.delete(copy);
      }
    };

    const holdLayer = layer => {
      const copy = layer.cloneNode(false);
      const { transform, opacity } = getComputedStyle(layer);
      copy.classList.remove('active');
      Object.assign(copy.style, { transform, opacity, transition: 'none', zIndex: '-1' });
      const ansicht = layerBild.get(layer);
      if (ansicht) layerBild.set(copy, ansicht);
      heldLayers.add(copy);
      container.appendChild(copy);
    };

    const prepareSmoke = () => {
      if (!container) return;
      bildRauch.anwenden(container);
      const { src, category } = current;
      if (src && bildRauch.stand().bereit !== src) bildRauch.merke(src, category);
    };

    const applyValues = () => {
      for (const [key, { variable, einheit }] of Object.entries(ANPASSUNGEN)) {
        const value = runtime.settings.adjustment[key];
        if (key === 'parallax' || value === undefined) continue;
        container.style.setProperty(variable, `${value}${einheit ?? ''}`);
      }
      const { type, ambient } = runtime.settings.transition;
      container.setAttribute('data-transition', type || 'fade');
      container.setAttribute('data-ambient', ambient || 'none');
      applyDuration();
    };

    const attach = node => {
      container = node;
      if (current.src && privacy.sperre(current.category)) {
        current = { src: '', category: null };
        verwerfeAccents();
        themeOverride.clear();
      }
      const { src, category } = current;
      // Bild vor allem anderen setzen: Sobald der Stil berechnet ist, würde es eingeblendet.
      if (src) {
        const [first] = layers();
        fillLayer(first, current);
        first.classList.add('active');
      }
      applyValues();
      applyAmbientSpeed(runtime.settings.transition.ambientSpeed);
      setFxFlags();
      uebergangsTextur.anwenden();
      prepareSmoke();
      if (src) {
        glut.zeige(src, 0);
        messeBild();
      }
      atmosphaere.anwenden(container);
      parallax.anwenden();
    };

    const detach = node => {
      if (!container || node !== container) return;
      stopFade();
      dropHeld();
      stopRestore();
      parallax.stoppe();
      bildRauch.haengeAb();
      scherben.leere();
      glut.haengeAb();
      atmosphaere.haengeAb();
      container = null;
    };

    const Stage = () => {
      const ref = useRef(null);
      useLayoutEffect(() => {
        const node = ref.current;
        attach(node);
        return () => detach(node);
      }, []);
      // Lewdelle Theme erkennt das Plugin an dieser Klasse, ein neuer Name muss auch ins Theme.
      return jsx(
        'div',
        { ref, className: 'DynamicBackgrounds-bgContainer' },
        jsx('div', { className: 'DynamicBackgrounds-bg' }),
        jsx('div', { className: 'DynamicBackgrounds-bg' })
      );
    };

    const paint = (src, category, previous, ms, profilwechsel = false) => {
      const fresh = src !== previous;
      const type = container.getAttribute('data-transition');
      const width = container.clientWidth;
      const height = container.clientHeight;
      const sized = width > 0 && height > 0;
      const hidden = document.hidden;
      const [first, second] = layers();
      const active = [first, second].find(layer => layer.classList.contains('active'));

      if (sized && type === 'heart') {
        container.style.setProperty('--bm-herz-r', `${herzEndgroesse(width, height)}px`);
      }
      if (fresh || (profilwechsel && ms > 0)) bildRauch.beginne(previous, ms);
      if (sized && type === 'pixel') {
        container.style.setProperty('--bm-px-t', `${pixelTexel(width, height)}px`);
      }
      if (sized && type === 'shatter' && (fresh || (profilwechsel && ms > 0)) && previous && active) {
        const ansicht = layerBild.get(active);
        if (ansicht) scherben.beginne(container, active.style.backgroundImage, ansicht.category, ms, ansicht.werte);
      }

      const slides = !hidden && ms > 0 && (type === 'slide' || type === 'slideup');
      const interrupted = slides && fadeTimer !== null && Boolean(active);
      if (interrupted) holdLayer(active === first ? second : first);
      else dropHeld();

      stopFade();
      if (hidden) {
        const target = active ?? first;
        fillLayer(target, current);
        target.classList.add('active');
      } else {
        const next = active === first ? second : first;
        if (ms > 0) container.setAttribute('data-fading', '');
        if (sized && type === 'heart') herzStart(next);
        if (sized && type === 'ink') tintenStart(next, width, height);
        fillLayer(next, current);
        if (interrupted) next.style.transition = 'none';
        next.removeAttribute('data-raus');
        // Erzwingt den Ausgangsstil, ohne ihn gäbe es keinen Übergang.
        void next.offsetWidth;
        if (interrupted) next.style.transition = '';
        active?.setAttribute('data-raus', '');
        active?.classList.remove('active');
        next.classList.add('active');
        if (ms > 0) fadeTimer = setTimeout(() => { stopFade(); dropHeld(); }, ms + FADE_MARGIN);
      }

      if (fresh) glut.zeige(src, ms);
      else glut.passeAn();
      messeBild();
      if (ms > 0 && bildRauch.stand().bereit !== src) bildRauch.merke(src, category);
    };

    const show = (src, category = FALLBACK_CATEGORY, options = {}) => {
      category ??= FALLBACK_CATEGORY;
      if (!src || privacy.sperre(category)) return;
      const previous = current.src;
      current = { src, category, bild: options.bild };
      publishAccents(src);

      if (container) {
        stopRestore();
        const ms = options.sofort || held ? 0 : duration();
        container.style.setProperty('--dynbg-transition-duration', `${ms}ms`);
        paint(src, category, previous, ms);
        // Der Timer allein genügt nicht: Hängt der Renderer, wäre die Dauer 0 nie berechnet.
        if (options.sofort) void container.offsetWidth;
        if (options.sofort && !held) {
          restoreTimer = setTimeout(() => {
            restoreTimer = null;
            if (held) return;
            applyDuration();
            prepareSmoke();
          }, FADE_MARGIN);
        }
      }
      themeOverride.show(src, category);
    };

    function profilAnwenden() {
      if (!container) return;
      clearTimeout(anpassenTimer);
      container.removeAttribute('data-adjusting');
      applyValues();
      applyAmbientSpeed(runtime.settings.transition.ambientSpeed);
      setFxFlags();
      uebergangsTextur.anwenden();
      prepareSmoke();
      if (current.src && !privacy.sperre(current.category)) {
        // Keep the outgoing layer's focus and dimming while the new layer comes in.
        const vorher = current;
        current = { ...vorher };
        paint(current.src, current.category, vorher.src, prefersReducedMotion() ? 0 : activeDuration(), true);
      }
      atmosphaere.anwenden(container);
      parallax.anwenden();
    }

    const remove = () => {
      current = { src: '', category: null };
      stopRestore();
      stopFade();
      dropHeld();
      if (container) layers().forEach(emptyLayer);
      applyDuration();
      bildRauch.leere();
      scherben.leere();
      glut.leere();
      verwerfeAccents();
      themeOverride.clear();
    };

    const clearLocked = () => {
      if (container) {
        for (const layer of layers()) {
          const ansicht = layerBild.get(layer);
          if (ansicht && privacy.sperre(ansicht.category)) emptyLayer(layer);
        }
        dropHeld(copy => privacy.sperre(layerBild.get(copy)?.category));
      }
      if (current.src && privacy.sperre(current.category)) current = { src: '', category: null };
      bildRauch.saeubere();
      scherben.saeubere();
    };

    const holdDuration = hold => {
      held = hold;
      applyDuration();
    };

    const rerender = () => rerenderArea(`.${runtime.baseLayer.bg}`);

    const install = () => {
      const module = Webpack.getBySource(NEEDLE);
      const key = module && Object.keys(module).find(name =>
        typeof module[name] === 'function' && module[name].toString().includes(NEEDLE));
      if (!key) {
        const message = '[DynamicBackgrounds] Could not find the place to insert the background layer.';
        console.error(message);
        throw new Error(message);
      }
      unpatch?.();
      unpatch = Patcher.after(meta.slug, module, key, (_, args, result) => {
        const child = result?.props?.children;
        if (child?.props?.className?.split(' ').includes(runtime.baseLayer.bg)) {
          child.props.children = jsx(Stage);
        }
      });
      rerender();
    };

    const destroy = () => {
      const patched = unpatch !== null;
      unpatch?.();
      unpatch = null;
      detach(container);
      stopRestore();
      current = { src: '', category: null };
      held = false;
      themeOverride.clear();
      if (patched) rerender();
    };

    return {
      install,
      destroy,
      show,
      remove,
      container: () => container,
      currentSrc: () => current.src,
      currentCategory: () => current.category,
      currentView: () => current,
      aktiveWerte,
      aktualisiereBild,
      clearLocked,
      holdDuration,
      applyDuration,
      profilAnwenden,
      duration,
      prepareSmoke
    };
  })();

  const backgroundLayer = function () {
    let previewBackup = null;

    function previewImage(src, kat, bild) {
      if (!src || src === backgroundStage.currentSrc()) return;
      if (privacy.sperre(kat)) return;
      if (previewBackup === null) {
        previewBackup = backgroundStage.currentView();
        backgroundStage.holdDuration(true);
        try { slideshowClock.pause(); } catch (err) {}
      }
      backgroundStage.show(src, kat, { bild });
    }

    function restoreAfterPreview() {
      backgroundStage.holdDuration(false);
      backgroundStage.prepareSmoke();
      try { slideshowClock.resume(); } catch (err) {}
    }

    function endPreview() {
      if (previewBackup === null) return;
      const { src, category, bild } = previewBackup;
      previewBackup = null;
      if (!src || privacy.sperre(category)) leere(); else backgroundStage.show(src, category, { bild });
      restoreAfterPreview();
    }

    function commitPreview() {
      if (previewBackup === null) return;
      previewBackup = null;
      restoreAfterPreview();
    }

    function aktualisiereBild(bild) {
      if (previewBackup?.bild?.id === bild.id) previewBackup.bild = bild;
      backgroundStage.aktualisiereBild(bild);
    }

    function leere() {
      const warVorschau = previewBackup !== null;
      previewBackup = null;
      if (warVorschau) backgroundStage.holdDuration(false);
      backgroundStage.remove();
      if (warVorschau) { try { slideshowClock.resume(); } catch (err) {} }
    }

    function destroy() {
      previewBackup = null;
      backgroundStage.holdDuration(false);
      backgroundStage.destroy();
    }

    return {
      create: backgroundStage.install, setImage: backgroundStage.show, removeImage: leere, destroy,
      bereiteRauchVor: backgroundStage.prepareSmoke, bgContainer: backgroundStage.container,
      setProperty: themeOverride.refresh, previewImage, endPreview, commitPreview, aktualisiereBild, setFxFlags, leere,
      saeubere: backgroundStage.clearLocked, gezeigteKategorie: backgroundStage.currentCategory,
      zeigtBild: () => !!backgroundStage.currentSrc()
    }
  }();

