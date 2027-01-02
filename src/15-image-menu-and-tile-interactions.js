  function watchReflow(grid, gone) {
    if (!grid) return;
    const before = Array.from(grid.children).filter(k => k !== gone).map(k => [k, k.getBoundingClientRect()]);
    const obs = new MutationObserver(() => {
      obs.disconnect();
      try {
        before.forEach(([k, r0]) => {
          if (!k.isConnected) return;
          const r1 = k.getBoundingClientRect();
          const dx = r0.left - r1.left, dy = r0.top - r1.top;
          if (!dx && !dy) return;
          k.animate([{ translate: dx + 'px ' + dy + 'px' }, { translate: '0px 0px' }],
            { duration: 560, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' });
        });
      } catch (err) { }
    });
    obs.observe(grid, { childList: true });
    setTimeout(() => obs.disconnect(), 1500);
  }

  function imageMenuIsHidden(category) {
    return privacy.sperre(category || FALLBACK_CATEGORY);
  }

  function imageMenuFail(text, error) {
    console.error(`[DynamicBackgrounds] ${text}`, error);
    UI.showToast(text, { type: 'error' });
  }

  async function imageMenuBytes(blob) {
    return new Uint8Array(await blob.arrayBuffer());
  }

  async function imageMenuToPng(blob) {
    const bitmap = await createImageBitmap(blob);
    const canvas = document.createElement('canvas');
    try {
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      canvas.getContext('2d').drawImage(bitmap, 0, 0);
      const png = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (!png) throw new Error('PNG conversion failed');
      return png;
    } finally {
      bitmap.close();
      canvas.width = 0;
      canvas.height = 0;
    }
  }

  async function imageMenuCopy(item, isHidden) {
    if (isHidden()) return;
    try {
      if (await istAnimiertesBild(item.image)) {
        UI.showToast('Animated images cannot be copied', { type: 'info' });
        return;
      }
      const extension = (await bildEndung(item.image)).toLowerCase();
      const keep = ['png', 'jpg', 'jpeg'].includes(extension);
      const bytes = await imageMenuBytes(keep ? item.image : await imageMenuToPng(item.image));
      if (isHidden()) return;
      await DiscordNative.clipboard.copyImage(bytes, ensureObjectURL(item));
      UI.showToast('Image copied', { type: 'success' });
    } catch (error) {
      imageMenuFail('Could not copy image', error);
    }
  }

  async function imageMenuSave(item, isHidden) {
    if (isHidden()) return;
    try {
      const name = exportDateiname(item, await bildEndung(item.image));
      const bytes = await imageMenuBytes(item.image);
      if (isHidden()) return;
      const folder = await DiscordNative.fileManager.saveWithDialog(bytes, name);
      if (folder === null) UI.showToast('Image was not saved', { type: 'warning' });
      else UI.showToast('Image saved', { type: 'success' });
    } catch (error) {
      if (String(error?.message).includes('Save dialog was canceled by user')) return;
      imageMenuFail('Could not save image', error);
    }
  }

  function imageMenuFileEntries(item, isHidden, animiert) {
    const entries = [];
    if (!animiert) {
      entries.push({ label: 'Copy image', action: () => imageMenuCopy(item, isHidden) });
    }
    entries.push({ label: 'Save image', action: () => imageMenuSave(item, isHidden) });
    return entries;
  }

  async function imageMenuSize(item) {
    if (item.width && item.height) return { width: item.width, height: item.height };
    try {
      const bitmap = await createImageBitmap(item.image);
      const size = { width: bitmap.width, height: bitmap.height };
      bitmap.close();
      return size;
    } catch (error) {
      console.warn('[DynamicBackgrounds] Could not read image size', error);
      return { width: 0, height: 0 };
    }
  }

  function imageMenuFileName(item) {
    if (item.origName || item.image.name) return item.origName || item.image.name;
    const subtype = item.image.type.split('/')[1] || 'png';
    return exportDateiname(item, subtype.replace('jpeg', 'jpg').replace('+xml', ''));
  }

  function imageMenuViewerContext(event, shown) {
    const element = event.target?.closest?.('img');
    if (!element) return;
    const match = shown.find(({ url }) => url === element.getAttribute('src') || url === element.src);
    if (!match) return;
    event.preventDefault();
    event.stopPropagation();
    const isHidden = () => imageMenuIsHidden(match.item.category);
    ContextMenu.open(event, ContextMenu.buildMenu(imageMenuFileEntries(match.item, isHidden, match.animiert)));
  }

  async function imageMenuView(id, getImages, isHidden) {
    if (isHidden()) return;
    try {
      const entries = [];
      for (const item of getImages()) {
        if (imageMenuIsHidden(item.category)) continue;
        const [size, animiert] = await Promise.all([imageMenuSize(item), istAnimiertesBild(item.image)]);
        entries.push({ item, size, animiert });
      }
      if (isHidden()) return;

      const shown = entries.filter(({ item }) => !imageMenuIsHidden(item.category));
      const startingIndex = shown.findIndex(({ item }) => item.id === id);
      if (startingIndex < 0) return;
      for (const entry of shown) entry.url = ensureObjectURL(entry.item);

      await runtime.lazyCarousel({
        items: shown.map(({ item, size, animiert, url }) => ({
          contentType: item.image.type,
          height: size.height,
          original: '',
          sourceMetadata: {
            identifier: { filename: imageMenuFileName(item), size: item.image.size, type: 'attachment' },
          },
          srcIsAnimated: animiert,
          type: 'IMAGE',
          url,
          width: size.width,
          zoomThumbnailPlaceholder: ensureThumbURL(item),
        })),
        location: 'Media Mosaic',
        onContextMenu: (event) => imageMenuViewerContext(event, shown),
        startingIndex,
      });
      erfolge.ereignis('viewer');
    } catch (error) {
      imageMenuFail('Could not open image viewer', error);
    }
  }

  let imageMenuRequest = 0;

  async function openImageMenu(event, item, { categories, onCategoryChange, getImages, openEdit }) {
    const request = ++imageMenuRequest;
    const { type, target, currentTarget, pageX, pageY, clientX, clientY, screenX, screenY } = event;
    const menuEvent = {
      type, target, currentTarget, pageX, pageY, clientX, clientY, screenX, screenY,
      preventDefault: event.preventDefault.bind(event),
      stopPropagation: event.stopPropagation.bind(event),
    };
    const manager = currentTarget.closest('.DynamicBackgrounds-popoutInner');
    menuEvent.preventDefault();
    menuEvent.stopPropagation();
    let category = item.category || FALLBACK_CATEGORY;
    let animiert;
    const isHidden = () => imageMenuIsHidden(category);

    async function choose(name) {
      if (name === category) return;
      try {
        await onCategoryChange(item.id, name);
      } catch (error) {
        imageMenuFail('Could not change category', error);
        return;
      }
      category = name;
      // Discord schliesst das alte Menue nach der Auswahl, und die Kachel kann verschwinden.
      setTimeout(() => {
        if (!manager?.isConnected) return;
        show({ ...menuEvent, target: manager, currentTarget: manager });
      }, 50);
    }

    function show(anchorEvent) {
      if (request !== imageMenuRequest || !anchorEvent.currentTarget.isConnected || isHidden()) return;
      const edit = kind => () => {
        if (!isHidden() && manager?.isConnected) openEdit(kind, item.id, currentTarget);
      };
      const entries = [
        { label: 'Rename…', action: edit('rename') },
        { label: 'Focus and dimming…', action: edit('focus') },
        { type: 'separator' },
      ];
      if (runtime.lazyCarousel) {
        entries.push({ label: 'View image', action: () => imageMenuView(item.id, getImages, isHidden) });
      }
      entries.push(
        {
          label: 'Place ember and smoke',
          action: () => {
            if (!isHidden()) emberEditor.oeffne({ ...item, category });
          },
        },
        ...imageMenuFileEntries(item, isHidden, animiert),
        { type: 'separator' },
        {
          type: 'submenu',
          label: 'Category',
          items: categories.map((name) => ({
            type: 'radio',
            label: name,
            checked: name === category,
            action: () => choose(name),
          })),
        },
      );
      try {
        ContextMenu.open(anchorEvent, ContextMenu.buildMenu(entries));
      } catch (error) {
        imageMenuFail('Could not open image menu', error);
      }
    }

    try {
      animiert = await istAnimiertesBild(item.image);
      show(menuEvent);
    } catch (error) {
      imageMenuFail('Could not open image menu', error);
    }
  }

  const imagePills = (bild) => {
    const { width, height, image } = bild;
    return [
      width && height ? `${width} x ${height}` : '',
      Number.isFinite(image?.size) ? formatNumber(image.size) : '',
      formatName(image?.type),
    ].filter(Boolean);
  };

  function EmptyState({ title, hint, onAdd, onClear, onFullBackup }) {
    return jsx('div', {
      className: 'DynamicBackgrounds-empty',
      children: [
        jsx('div', { key: 'cards', className: 'DynamicBackgrounds-emptyCards', 'aria-hidden': 'true' },
          jsx('span', { key: 'a' }), jsx('span', { key: 'b' }), jsx('span', { key: 'c' })),
        jsx('div', { key: 'title', className: 'DynamicBackgrounds-emptyTitle' }, title),
        jsx('div', { key: 'hint', className: 'DynamicBackgrounds-emptyHint' }, hint),
        jsx('div', { key: 'actions', className: 'DynamicBackgrounds-emptyActions' },
          jsx('button', {
            type: 'button', className: onClear ? 'DynamicBackgrounds-confirmCancel' : 'DynamicBackgrounds-emptyButton', onClick: onClear || onAdd,
            children: onClear ? 'Clear search' : [
              jsx('svg', { key: 'i', width: 18, height: 18, viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true' }, jsx('path', { d: BAR_ICONS.plus })),
              jsx('span', { key: 't' }, 'Add images')
            ]
          }),
          onFullBackup ? jsx('button', {
            type: 'button', className: 'DynamicBackgrounds-fullBtn',
            onClick: event => onFullBackup(event.currentTarget)
          }, 'Restore a full backup') : null)
      ]
    });
  }

  function useHoverPreview(item) {
    const previewTimer = useRef(null);
    const cancel = () => {
      previewTimer.current && clearTimeout(previewTimer.current);
      previewTimer.current = null;
    };
    const start = () => {
      cancel();
      previewTimer.current = setTimeout(() => backgroundLayer.previewImage?.(item.src, item.category || FALLBACK_CATEGORY, item), 450);
    };
    const stop = () => {
      cancel();
      backgroundLayer.endPreview?.();
    };
    useEffect(() => stop, []);
    return { start, stop, cancel };
  }

  function useTileSorting(item, setImages) {
    const [dragging, setDragging] = useState(false);
    const [over, setOver] = useState(false);
    const handlers = {
      onDragStart: e => {
        setDragging(true);
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', String(item.id));
        e.dataTransfer.setData(KACHEL_ZIEHEN, String(item.id));
      },
      onDragEnd: () => setDragging(false),
      onDragOver: e => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        setOver(true);
      },
      onDragLeave: () => setOver(false),
      onDrop: e => {
        e.preventDefault();
        setOver(false);
        const vonId = parseInt(e.dataTransfer.getData(KACHEL_ZIEHEN), 10);
        if (!isNaN(vonId) && vonId !== item.id) {
          setImages(prev => {
            const von = prev.findIndex(img => img.id === vonId);
            const nach = prev.findIndex(img => img.id === item.id);
            if (von < 0 || nach < 0) return prev;
            const newItems = [...prev];
            const [movedItem] = newItems.splice(von, 1);
            newItems.splice(nach, 0, movedItem);
            return newItems.map((img, i) => img.order === i + 1 ? img : { ...img, order: i + 1 });
          });
          erfolge.ereignis('umsortiert');
        }
      }
    };
    return { dragging, over, handlers };
  }

  function animateRemoval(el, fertig) {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      try { watchReflow(el.parentElement.parentElement, el.parentElement); } catch (err) { }
      fertig();
    };
    if (!el || prefersReducedMotion()) return finish();
    try {
      el.style.pointerEvents = 'none';
      const anim = el.animate([
        { transform: 'rotate(0deg) translateY(0px)', opacity: 1, offset: 0 },
        { transform: 'rotate(-9deg) translateY(-8px)', opacity: 1, offset: 0.22, easing: 'cubic-bezier(0.55, 0, 0.9, 0.5)' },
        { transform: 'rotate(26deg) translateY(280px) scale(0.85)', opacity: 0, offset: 1 }
      ], { duration: 620, easing: 'ease-out', fill: 'forwards' });
      anim.onfinish = finish;
      setTimeout(finish, 900);
    } catch (err) { finish(); }
  }

  function popFavorite(tile, willBe) {
    if (prefersReducedMotion()) return;
    setTimeout(() => {
      try {
        const btn = tile?.querySelector('.DynamicBackgrounds-favoriteButton');
        const svg = btn?.querySelector('svg');
        if (!svg) return;
        svg.animate(willBe
          ? [{ transform: 'scale(0.4)' }, { transform: 'scale(1.55)', offset: 0.45 }, { transform: 'scale(0.92)', offset: 0.75 }, { transform: 'scale(1)' }]
          : [{ transform: 'scale(1)' }, { transform: 'scale(0.7)', offset: 0.5 }, { transform: 'scale(1)' }],
          { duration: willBe ? 480 : 220, easing: 'ease-out' });
        if (willBe) heartConfetti(btn, 8 + Math.floor(Math.random() * 5));
      } catch (err) { }
    }, 0);
  }

