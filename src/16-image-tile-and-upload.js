  const TILE_WARNING_PATH = 'M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z';

  const ImageTile = memo(function ImageTile({ item, isCurrent, setImages, onMenu, searching, searchPattern, renaming, closeEdit, saveEdit }) {
    const [ready] = useState(() => Boolean(item._thumbObjectURL));
    const [url, setUrl] = useState(() => ensureThumbURL(item));
    const [status, setStatus] = useState(() => (!url ? 'error' : ready ? 'loaded' : 'loading'));
    const [confirming, setConfirming] = useState(false);
    const tileRef = useRef(null);
    const cancelRef = useRef(null);
    const retriedRef = useRef(false);
    const removingRef = useRef(false);
    const latestRef = useRef(null);
    latestRef.current = { item, isCurrent, setImages };

    const preview = useHoverPreview(item);
    const sorting = useTileSorting(item, setImages);
    const sortable = !searching && !renaming && !confirming;
    const name = bildName(item), original = bildOriginalname(item), category = bildKategorie(item);
    const incomplete = !item.width || !item.height;

    useEffect(() => {
      if (!incomplete || !item.image) return;
      const id = item.id;
      const failed = (error) => console.warn('Could not read image size', error);
      try {
        if (!item.src) setObjectURL(item, item.image);
      } catch (error) {
        failed(error);
        return;
      }
      messeBild(item.src).then((size) => {
        if (!size) return;
        const { width, height } = size;
        latestRef.current.setImages((list) => {
          if (!list.some((entry) => entry.id === id)) return list;
          return list.map((entry) => (entry.id === id ? { ...entry, width, height } : entry));
        });
      }, failed);
    }, [item.id, incomplete]);

    const closeConfirm = () => {
      setConfirming(false);
      tileRef.current.focus();
    };

    useEffect(() => {
      if (!confirming) return;
      cancelRef.current.focus();

      const onKeyDown = (event) => {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        event.stopImmediatePropagation();
        if (!removingRef.current) closeConfirm();
      };
      const onMouseDown = (event) => {
        if (removingRef.current || tileRef.current.contains(event.target)) return;
        setConfirming(false);
      };

      window.addEventListener('keydown', onKeyDown, true);
      window.addEventListener('mousedown', onMouseDown, true);
      return () => {
        window.removeEventListener('keydown', onKeyDown, true);
        window.removeEventListener('mousedown', onMouseDown, true);
      };
    }, [confirming]);

    const handleError = () => {
      if (retriedRef.current || !item.image) {
        setStatus('error');
        return;
      }
      retriedRef.current = true;
      try {
        setObjectURL(item, item.image);
      } catch (error) {
        console.warn('Could not recreate image address', error);
        setStatus('error');
        return;
      }
      setStatus(item.src ? 'loading' : 'error');
      setUrl(item.src);
    };

    const switchToThis = () => {
      if (confirming) return;
      preview.cancel();
      if (wechsleBild(item.id)) steuerung.melde('klick');
    };

    const toggleFavorite = (event) => {
      event?.stopPropagation();
      const id = item.id;
      setImages((list) => list.map((entry) => (entry.id === id ? { ...entry, favorite: !entry.favorite } : entry)));
      popFavorite(tileRef.current, !item.favorite);
    };

    const askDelete = (event) => {
      event?.stopPropagation();
      preview.cancel();
      setConfirming(true);
    };

    const remove = () => {
      const current = latestRef.current;
      const id = current.item.id;
      speicher.loesche([id]);
      clearObjectURL(current.item);
      erfolge.ereignis('geloescht');
      if (current.isCurrent) backgroundLayer.removeImage();
      current.setImages((list) => (list.some((entry) => entry.id === id) ? list.filter((entry) => entry.id !== id) : list));
    };

    const confirmDelete = () => {
      if (removingRef.current) return;
      removingRef.current = true;
      animateRemoval(tileRef.current, remove);
    };

    const className = [
      'DynamicBackgrounds-imageWrapper',
      isCurrent && 'selected',
      confirming && 'confirming',
      sorting.dragging && 'dragging',
      sorting.over && 'drag-over',
    ].filter(Boolean).join(' ');

    const tile = jsx(runtime.nativeUI.FocusRing, { key: 'tile' }, jsx('div', {
      ...(sortable ? sorting.handlers : null),
      ref: tileRef,
      className,
      'data-img-id': item.id,
      tabIndex: 0,
      role: 'button',
      'aria-label': [name, searching && category, isCurrent && 'current background'].filter(Boolean).join(', '),
      draggable: sortable,
      onClick: (event) => {
        if (!renaming && !event.target.closest('button, [role="alertdialog"]')) switchToThis();
      },
      onKeyDown: (event) => {
        if (!renaming && event.key === 'Enter' && !event.repeat && event.target === event.currentTarget) switchToThis();
      },
      onContextMenu: (event) => {
        if (renaming || confirming) return;
        preview.stop();
        return onMenu(event, item);
      },
      onMouseEnter: () => {
        if (!confirming && !renaming) preview.start();
      },
      onMouseLeave: (event) => {
        preview.stop();
        tileTilt.onMouseLeave(event);
      },
      onMouseMove: (event) => { if (!renaming) tileTilt.onMouseMove(event); },
    },
    status !== 'error' && url ? jsx('img', {
      key: url,
      className: !ready && status === 'loaded' ? 'DynamicBackgrounds-image late' : 'DynamicBackgrounds-image',
      src: url,
      alt: '',
      draggable: false,
      onLoad: () => setStatus('loaded'),
      onError: handleError,
    }) : null,
    status === 'loading' ? jsx('div', { key: 'skeleton', className: 'DynamicBackgrounds-imageSkeleton' }) : null,
    status === 'error' ? jsx('div', { key: 'error', className: 'DynamicBackgrounds-imageError' },
      jsx('svg', { viewBox: '0 0 24 24', width: 24, height: 24, fill: 'currentColor', 'aria-hidden': true },
        jsx('path', { d: TILE_WARNING_PATH })),
      jsx('span', null, 'Could not load image')) : null,
    jsx('div', { key: 'data', className: 'DynamicBackgrounds-imageData' },
      imagePills(item).map((text, index) => jsx('span', { key: index }, text))),
    isCurrent ? jsx('div', { key: 'now', className: 'DynamicBackgrounds-nowBadge' }, 'Now') : null,
    imBereich(item.fokusX, 100) || imBereich(item.fokusY, 100) || imBereich(item.dunkel, 1)
      ? jsx('span', { key: 'own', className: 'DynamicBackgrounds-ownMark' },
        imageEditIcon(HEART_PATH, 12), imBereich(item.fokusX, 100) || imBereich(item.fokusY, 100) ? 'Own focus' : 'Own dimming') : null,
    renaming ? jsx(ImageRename, { key: 'rename', item, saveEdit, closeEdit }) : null,
    jsx(IconButton, {
      key: 'favorite',
      label: item.favorite ? 'Remove favorite' : 'Mark as favorite',
      path: item.favorite ? HEART_PATH : HEART_OUTLINE_PATH,
      size: 16,
      className: item.favorite ? 'DynamicBackgrounds-favoriteButton active' : 'DynamicBackgrounds-favoriteButton',
      position: 'top',
      focusRing: true,
      onClick: toggleFavorite,
    }),
    jsx(IconButton, {
      key: 'delete',
      label: 'Delete image',
      path: CLOSE_PATH,
      size: 16,
      className: 'DynamicBackgrounds-deleteButton',
      position: 'top',
      focusRing: true,
      onClick: askDelete,
    }),
    confirming ? jsx('div', { key: 'confirm', className: 'DynamicBackgrounds-confirm', role: 'alertdialog', 'aria-label': 'Delete this image?' },
      jsx('span', { className: 'DynamicBackgrounds-confirmText' }, 'Delete this image?'),
      jsx('div', { className: 'DynamicBackgrounds-confirmButtons' },
        jsx('button', { type: 'button', className: 'DynamicBackgrounds-confirmDelete', onClick: confirmDelete }, 'Delete'),
        jsx('button', {
          type: 'button',
          ref: cancelRef,
          className: 'DynamicBackgrounds-confirmCancel',
          onClick: () => {
            if (!removingRef.current) closeConfirm();
          },
        }, 'Cancel'))) : null));
    const originalMatch = searchPattern && original !== name && searchPattern.test(original) && !searchPattern.test(name);
    return jsx('div', { className: 'DynamicBackgrounds-figure' }, [
      tile,
      jsx('div', { key: 'caption', className: 'DynamicBackgrounds-figureName' }, [
        jsx('b', { key: 'name', title: name }, markImageMatch(name, searchPattern)),
        searching ? jsx('span', { key: 'category', title: category }, markImageMatch(category, searchPattern)) : null
      ]),
      originalMatch ? jsx('span', { key: 'original', className: 'DynamicBackgrounds-figureOriginal', title: original }, markImageMatch(original, searchPattern)) : null
    ]);
  });

  function merkeAuswahl(id) {
    if (offenerManager && !offenerManager.istGeladen()) return;

    if (!offenerManager) {
      if (runtime._cachedImages) speicher.schreiben(() => runtime._cachedImages);
      return;
    }

    offenerManager.setImages((list) => {
      if (!list.some((entry) => entry.id === id)) return list;
      let changed = false;
      const next = list.map((entry) => {
        const selected = entry.id === id;
        if (Boolean(entry.selected) === selected) return entry;
        changed = true;
        return { ...entry, selected };
      });
      return changed ? next : list;
    });
  }

  function messeBild(url) {
    return new Promise(resolve => {
      const img = new Image();
      img.onload = () => resolve({ width: img.width, height: img.height });
      img.onerror = () => resolve(null);
      img.src = url;
    });
  }

  async function istBilddatei(datei) {
    if (!datei) return false;
    if (typeof datei.type === 'string' && datei.type.startsWith('image/')) return true;
    try {
      return !!detectImageType(new Uint8Array(await datei.slice(0, IMAGE_HEAD_BYTES).arrayBuffer()));
    } catch (e) {
      return false;
    }
  }

  async function importImage(blob, optionen = {}) {
    const { herkunft, ...extra } = optionen;
    const epoche = vollImportEpoche;
    if (vollImportBlockiert(epoche) || !(blob instanceof Blob)) return false;
    const optimized = await optimizeNewUpload(blob, blob.name);
    if (optimized !== blob && !extra.origHash) extra.origHash = await bildHash(blob);
    const thumb = await makeThumb(optimized);
    const url = URL.createObjectURL(optimized);
    const mass = await messeBild(url);
    if (!mass || vollImportBlockiert(epoche)) { URL.revokeObjectURL(url); return false; }
    const offen = !!offenerManager;
    const felder = { image: optimized, thumb, width: mass.width, height: mass.height, selected: false, src: offen ? url : null, category: FALLBACK_CATEGORY, ...extra, uid: neueBildUid() };
    if (offen) felder._bgObjectURL = url; else URL.revokeObjectURL(url);
    // Die id erst im Updater vergeben, damit gleichzeitige Aufnahmen verschiedene bekommen.
    const angenommen = sammlungAendern(prev => [...prev, { ...felder, id: Math.max(naechsteId(prev), speicher.naechsteNachGeloeschten()), order: naechsteReihenfolge(prev) }]);
    if (!angenommen && offen) URL.revokeObjectURL(url);
    if (angenommen) erfolge.hinzugefuegt(herkunft);
    return angenommen;
  }

  async function istZipDublette(images, category, hash, size, name) {
    for (const item of images) {
      if ((item.category || FALLBACK_CATEGORY) !== category) continue;
      if (item.origHash === hash || (!item.origHash && item.origSize === size && item.origName === name)) return true;
      if (item.image?.size === size && await bildHash(item.image) === hash) return true;
    }
    return false;
  }

  function reportRejected(names, single, several) {
    if (!names.length) return;
    const text = names.length === 1 ? `"${names[0]}" ${single}` : `${names.length} ${several}`;
    UI.showToast(text, { type: "error" });
  }

  function nameFromAddress(address) {
    if (!/^https?:/i.test(address)) return "image";
    try {
      const segment = new URL(address).pathname.split("/").pop();
      return decodeURIComponent(segment) || "image";
    } catch {
      return "image";
    }
  }

  async function fileFromBytes(source, name) {
    const head = new Uint8Array(await source.slice(0, IMAGE_HEAD_BYTES).arrayBuffer());
    return new File([source], name, { type: detectImageType(head) || "" });
  }

  async function downloadImage(address) {
    try {
      const response = await fetch(address);
      if (!response.ok) {
        UI.showToast(`Could not load the image (HTTP ${response.status}).`, { type: "error" });
        return null;
      }
      return await fileFromBytes(await response.blob(), nameFromAddress(address));
    } catch (error) {
      console.error("[DynamicBackgrounds] Could not load the image", error);
      UI.showToast("Could not load the image.", { type: "error" });
      return null;
    }
  }

  function droppedAddress(transfer) {
    const text = transfer.getData("text/uri-list") || transfer.getData("text/plain") || "";
    const line = text.split(/\r?\n/).map(entry => entry.trim()).find(entry => entry && !entry.startsWith("#"));
    return line && /^(https?:|blob:|data:image\/)/i.test(line) ? line : "";
  }

  function useUploader(currentCategory) {
    const queue = useRef(Promise.resolve());

    const addFile = useCallback((datei, angaben) => importImage(datei, {
      category: currentCategory || FALLBACK_CATEGORY,
      ...angaben
    }), [currentCategory]);

    const enqueue = useCallback(job => {
      const epoche = vollImportEpoche;
      if (vollImportBlockiert(epoche)) return Promise.resolve();
      queue.current = queue.current
        .then(() => { if (!vollImportBlockiert(epoche)) return job(epoche); })
        .catch(error => console.error("[DynamicBackgrounds] Adding images failed", error));
      return queue.current;
    }, []);

    const receive = useCallback(async (entries, angaben, epoche) => {
      const notImages = [];
      const unreadable = [];
      for (const { name, open } of entries) {
        try {
          const file = await open();
          const istBild = await istBilddatei(file);
          if (vollImportBlockiert(epoche)) return;
          if (!istBild) notImages.push(name);
          else if (!await addFile(file, angaben)) unreadable.push(name);
        } catch (error) {
          console.error(`[DynamicBackgrounds] Could not read ${name}`, error);
          unreadable.push(name);
        }
      }
      reportRejected(notImages, "is not an image.", "files are not images.");
      reportRejected(unreadable, "could not be read.", "files could not be read.");
    }, [addFile]);

    const receiveFiles = useCallback((files, angaben) => {
      const entries = files.map(file => ({ name: file.name, open: () => file }));
      return enqueue(epoche => receive(entries, angaben, epoche));
    }, [enqueue, receive]);

    const openDialog = useCallback(async () => {
      const epoche = vollImportEpoche;
      if (vollImportBlockiert(epoche)) return;
      let picked;
      try {
        picked = await DiscordNative.fileManager.openFiles({
          properties: ["openFile", "multiSelections"],
          filters: UPLOAD_FILTERS
        });
      } catch (error) {
        console.error("[DynamicBackgrounds] File dialog failed", error);
        UI.showToast("Could not open the file dialog.", { type: "error" });
        return;
      }
      if (vollImportBlockiert(epoche)) return;
      const entries = picked.map(({ filename, data }) => {
        const name = filename.split(/[\\/]/).pop();
        return { name, open: () => fileFromBytes(new Blob([data]), name) };
      });
      return enqueue(aktuell => receive(entries, undefined, aktuell));
    }, [enqueue, receive]);

    const takeDrop = useCallback(event => {
      const transfer = event.dataTransfer;
      // Sofort kopieren, nach dem Ereignis ist die Liste leer.
      const files = Array.from(transfer.files);
      if (files.length) return receiveFiles(files, { herkunft: "drop" });

      const address = droppedAddress(transfer);
      if (!address) return;
      return enqueue(async epoche => {
        const file = await downloadImage(address);
        if (file) await receive([{ name: file.name, open: () => file }], { herkunft: "drop" }, epoche);
      });
    }, [enqueue, receive, receiveFiles]);

    const takePaste = useCallback(event => {
      const file = event.clipboardData.files[0];
      if (file) return receiveFiles([file], { herkunft: "paste" });
    }, [receiveFiles]);

    return useMemo(
      () => ({ openDialog, takeDrop, takePaste, addFile }),
      [openDialog, takeDrop, takePaste, addFile]
    );
  }

