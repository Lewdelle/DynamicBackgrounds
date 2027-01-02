  function ManagerBody({ frameRef }) {
    const [images, setImages, imagesReady, saveEdit] = useImageStore();
    const [roheEinstellungen, setSettings] = useSettings();
    const { verborgen, epoche } = usePrivacy();
    const settings = useMemo(() => anzeigeEinstellungen(roheEinstellungen, verborgen), [roheEinstellungen, verborgen]);
    const sichtbar = useMemo(() => sichtbareBilder(images, roheEinstellungen, verborgen), [images, roheEinstellungen, verborgen]);
    const sichtbarRef = useRef(sichtbar);
    sichtbarRef.current = sichtbar;
    useEffect(() => {
      const gespeichert = roheEinstellungen.selectedCategory;
      if (gespeichert && settings.selectedCategory !== gespeichert) {
        setSettings(prev => prev.selectedCategory === gespeichert ? { ...prev, selectedCategory: null } : prev);
      }
    }, [roheEinstellungen.selectedCategory, settings.selectedCategory]);
    const [stackOffsets, setStackOffsets] = useState({});
    const [stackAnimating, setStackAnimating] = useState({});
    const gridRef = useRef(null);
    const flightRef = useRef(null);
    const flightAnims = useRef([]);
    const stackLock = useRef({});
    const stackLen = useRef({});
    const stackEffect = useRef({});
    const rotateStack = useCallback((cat, dir) => {
      const st = stackLock.current[cat] || (stackLock.current[cat] = { busy: false, pending: 0 });
      if (st.busy) { st.pending = dir; return; }
      const m = stackLen.current[cat] || 0;
      if (m < 1) return;
      st.busy = true;
      setStackAnimating(prev => ({ ...prev, [cat]: m === 1 ? 'bump' : dir > 0 ? true : 'back' }));
      if (m > 1) setStackOffsets(prev => ({ ...prev, [cat]: (((prev[cat] || 0) + dir) % m + m) % m }));
      setTimeout(() => {
        st.busy = false;
        setStackAnimating(prev => ({ ...prev, [cat]: false }));
        if (st.pending) { const d = st.pending; st.pending = 0; rotateStack(cat, d); }
      }, stapelDauer(stackEffect.current[cat], m, dir < 0));
    }, []);
    const cancelFlight = () => {
      flightAnims.current.forEach(a => a.cancel());
      flightAnims.current = [];
    };
    const [showCategoryInput, setShowCategoryInput] = useState(false);
    const [newCategoryName, setNewCategoryName] = useState('');
    const categoryInputRef = useRef(null);

    const [showExportOverlay, setShowExportOverlay] = useState(false);
    const [backupOpener, setBackupOpener] = useState(null);
    const [showSettings, setShowSettings] = useState(false);
    const [showTrophies, setShowTrophies] = useState(false);
    const [showRules, setShowRules] = useState(false);
    const rulesOpened = useRef(false);
    const [searchOpen, setSearchOpen] = useState(false);
    const [search, setSearch] = useState('');
    const searchRef = useRef(null);
    const [imageEdit, setImageEdit] = useState(null);
    const editOpener = useRef(null);
    const restoreSearchFocus = useRef(false);
    const [moreOffen, setMoreOffen] = useState(false);
    const moreRef = useRef(null);
    const schliesseMore = useCallback(zumKnopf => {
      setMoreOffen(false);
      if (zumKnopf) moreRef.current?.querySelector('button')?.focus();
    }, []);
    const openFullBackup = opener => {
      setBackupOpener(opener || moreRef.current?.querySelector('button') || frameRef.current);
    };
    const closeFullBackup = () => {
      setBackupOpener(null);
      requestAnimationFrame(() => (backupOpener?.isConnected ? backupOpener : frameRef.current)?.focus());
    };
    const hoverZufall = useRef(new Map());
    const hoverEinstellung = settings.hoverEffect;
    const [zipProgress, setZipProgress] = useState(null);
    const [importProgress, setImportProgress] = useState(null);

    const [clock, setClock] = useState(() => {
      const t = slideshowClock.getTiming();
      return t && { ...t, endAt: Date.now() + t.remaining, stamp: 0 };
    });
    const imagesRef = useRef(images);
    imagesRef.current = images;
    const restoringRef = useRef(false);
    useEffect(() => {
      let zaehler = 0;
      const lesen = () => {
        const t = slideshowClock.getTiming();
        // Die Diashow meldet jeden Wechsel zweimal, die zweite Meldung würde den Ring neu starten.
        setClock(prev => {
          if (!t) return null;
          const endAt = Date.now() + t.remaining;
          if (prev && prev.running === t.running && prev.total === t.total && Math.abs(prev.endAt - endAt) < 150) return prev;
          return { ...t, endAt, stamp: ++zaehler };
        });
      };
      return slideshowClock.subscribe(lesen);
    }, []);
    const filteredImages = useMemo(() => {
      let imgs = sichtbar;
      if (settings.selectedCategory) imgs = imgs.filter(img => (img.category || FALLBACK_CATEGORY) === settings.selectedCategory);
      return imgs;
    }, [sichtbar, settings.selectedCategory]);
    const searchPattern = useMemo(() => bildSuchmuster(search), [search]);
    const results = useMemo(() => sucheBilder(sichtbar, searchPattern), [sichtbar, searchPattern]);
    const tileImages = searchOpen ? results : filteredImages;
    const editedImage = imageEdit && (imageEdit.kind === 'rename' ? tileImages : sichtbar).find(bild => bild.id === imageEdit.id);
    const restoreEditFocus = useCallback(() => {
      const opener = editOpener.current;
      editOpener.current = null;
      requestAnimationFrame(() => (opener?.isConnected ? opener : searchRef.current || frameRef.current)?.focus({ preventScroll: true }));
    }, [frameRef]);
    const closeEdit = useCallback(() => {
      setImageEdit(null);
      restoreEditFocus();
    }, [restoreEditFocus]);
    const openEdit = useCallback((kind, id, opener) => {
      const bild = sichtbarRef.current.find(e => e.id === id);
      if (!bild || privacy.sperre(bildKategorie(bild))) return;
      backgroundLayer.endPreview();
      editOpener.current = opener;
      setImageEdit({ kind, id });
    }, []);
    useLayoutEffect(() => {
      if (imageEdit && (!editedImage || showSettings || showTrophies || showExportOverlay)) closeEdit();
    }, [imageEdit, editedImage, showSettings, showTrophies, showExportOverlay, closeEdit]);

    const startSearch = useCallback(() => {
      if (searchRef.current) searchRef.current.focus();
      else setSearchOpen(true);
    }, []);
    const clearSearch = useCallback(() => {
      setSearch('');
      searchRef.current?.focus();
    }, []);
    const closeSearch = useCallback(() => {
      restoreSearchFocus.current = true;
      setSearchOpen(false);
      setSearch('');
    }, []);
    useLayoutEffect(() => {
      if (searchOpen) searchRef.current?.focus();
      else if (restoreSearchFocus.current) {
        restoreSearchFocus.current = false;
        (frameRef.current?.querySelector('.DynamicBackgrounds-searchToggle') || frameRef.current)?.focus();
      }
    }, [searchOpen, frameRef]);
    useEffect(() => {
      const keydown = event => {
        if (event.isComposing || showSettings || showTrophies || showExportOverlay || backupOpener || imageEdit || moreOffen) return;
        if (event.target?.closest?.('[role="menu"], [role="listbox"], .DynamicBackgrounds-profileWrap') ||
            document.querySelector('.DynamicBackgrounds-confirm, .DynamicBackgrounds-emberEditor')) return;
        if (!event.target?.closest || !frameRef.current?.contains(event.target)) return;
        if (event.ctrlKey && !event.altKey && !event.shiftKey && !event.metaKey && event.key?.toLowerCase() === 'f' && (searchOpen || sichtbar.length)) {
          startSearch();
        } else if (event.key === 'Escape' && searchOpen) {
          if (search) clearSearch();
          else closeSearch();
        } else return;
        event.preventDefault();
        event.stopImmediatePropagation();
      };
      window.addEventListener('keydown', keydown, true);
      return () => window.removeEventListener('keydown', keydown, true);
    }, [frameRef, showSettings, showTrophies, showExportOverlay, backupOpener, imageEdit, moreOffen, searchOpen, search, sichtbar.length, startSearch, clearSearch, closeSearch]);
    // Der Export nimmt auch Verborgenes mit, sonst wäre das ZIP eine unvollständige Sicherung.
    const exportBilder = useMemo(() => waehleExportBilder(images, settings.selectedCategory), [images, settings.selectedCategory]);

    const groupedByCategory = useMemo(() => {
      const map = {};
      (settings.categories || []).forEach(c => map[c] = []);
      for (const img of sichtbar) {
        const c = img.category || FALLBACK_CATEGORY;
        if (!map[c]) map[c] = [];
        map[c].push(img);
      }
      return map;
    }, [sichtbar, settings.categories]);

    const allCategories = useMemo(() => {
      const seen = new Set();
      const out = [];
      for (const c of [...(settings.categories || []), ...Object.keys(groupedByCategory)]) {
        if (c && !seen.has(c)) { seen.add(c); out.push(c); }
      }
      return out.sort(vergleicheKategorien);
    }, [settings.categories, groupedByCategory]);

    useEffect(() => {
      const known = new Set(settings.categories || []);
      const orphans = Object.keys(groupedByCategory)
        .filter(c => c && !known.has(c) && (groupedByCategory[c] || []).length > 0);
      if (!orphans.length) return;
      console.log('[DynamicBackgrounds] Orphaned categories restored:', orphans);
      setSettings(prev => ({ ...prev, categories: [...(prev.categories || []), ...orphans] }));
    }, [groupedByCategory, settings.categories]);

    const preloadCache = useRef(new Set());
    useEffect(() => ladeVor(sichtbar.filter(it => it && it.src && !preloadCache.current.has(it.id)), preloadCache.current), [sichtbar]);

    useEffect(() => {
      const kandidaten = [];
      Object.keys(stackOffsets).forEach(cat => {
        const items = groupedByCategory[cat] || [];
        const m = items.length;
        if (!m) return;
        const offset = stackOffsets[cat] || 0;
        for (let i = 0; i < Math.min(6, m); i++) {
          const it = items[(offset + i) % m];
          if (it && it.src && !preloadCache.current.has(it.id)) kandidaten.push(it);
        }
      });
      return ladeVor(kandidaten, preloadCache.current);
    }, [stackOffsets, groupedByCategory, images]);

    const getImages = useCallback(() => sichtbarRef.current, []);
    const showNextImage = useCallback(() => {
      const gewechselt = steuerung.weiter(imagesRef.current);
      if (gewechselt === null) return UI.showToast('No images match the slideshow selection.', { type: 'info' });
      if (!gewechselt) return;
      steuerung.melde('klick');
      erfolge.ereignis('weiter');
      runtime.settings.slideshow.enabled ? slideshowClock.start() : slideshowClock.stop();
    }, []);

    const sortedCategories = useMemo(() => [...(settings.categories || [])].sort(vergleicheKategorien), [settings.categories]);
    const handleCategoryChange = useCallback((imageId, category) => {
      const alt = imagesRef.current.find(i => i.id === imageId);
      setImages(prev => prev.map(img => img.id === imageId ? { ...img, category } : img));
      if ((alt?.category || FALLBACK_CATEGORY) !== category) erfolge.ereignis('verschoben');
    }, [setImages]);

    const openTileMenu = useCallback((e, item) => openImageMenu(e, item, { categories: sortedCategories, onCategoryChange: handleCategoryChange, getImages, openEdit }),
      [sortedCategories, handleCategoryChange, getImages, openEdit]);

    const handleAddCategory = useCallback(() => {
      if (newCategoryName.trim() && !roheEinstellungen.categories.includes(newCategoryName.trim())) {
        setSettings(prev => ({ ...prev, categories: [...prev.categories, newCategoryName.trim()] }));
        setNewCategoryName('');
        setShowCategoryInput(false);
        erfolge.pruefung();
      }
    }, [newCategoryName, roheEinstellungen.categories, setSettings]);

    const handleDeleteCategory = useCallback((categoryToDelete) => {
      if (categoryToDelete === FALLBACK_CATEGORY) return;

      const affected = images.filter(img => (img.category || FALLBACK_CATEGORY) === categoryToDelete).length;
      const privatHinweis = istPrivateKategorie(runtime.settings, categoryToDelete) ? '\n\nThis category is private. Its images will no longer be private.' : '';
      if (affected > 0) {
        const message = affected === 1
          ? `Delete the category "${categoryToDelete}"?\n\n1 image will be moved to "${FALLBACK_CATEGORY}". No images are deleted.${privatHinweis}`
          : `Delete the category "${categoryToDelete}"?\n\n${affected} images will be moved to "${FALLBACK_CATEGORY}". No images are deleted.${privatHinweis}`;
        if (!confirm(message)) return;
      }

      setImages(prev => prev.map(img => img.category === categoryToDelete ? { ...img, category: FALLBACK_CATEGORY } : img));
      setSettings(prev => kategorieEntfernt(prev, categoryToDelete));
      filtereProfilKategorien(c => c !== categoryToDelete);
    }, [images, setImages, setSettings]);

    const handleDownloadImage = useCallback(async (img) => {
      try {
        let blob;

        if (img.image && img.image instanceof Blob) {
          blob = img.image;
        } else if (img.src) {
          const response = await fetch(img.src);
          blob = await response.blob();
        } else {
          console.error('No image data available for download');
          UI.showToast("Image cannot be downloaded - no data available", { type: 'error' });
          return;
        }
        
        const fileName = exportDateiname(img, await bildEndung(blob));

        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        UI.showToast(`"${fileName}" downloaded`, { type: 'success' });
      } catch (error) {
        console.error('Download failed:', error);
        UI.showToast("Download failed: " + error.message, { type: 'error' });
      }
    }, []);

    const handleDownloadAllZip = useCallback(async () => {
      try {
        const entries = [];
        const usedNames = new Set();

        const geschaetzt = exportBilder.reduce((s, i) => s + (i.image?.size || 0) + ZIP_EINTRAG_PUFFER, 0);
        if (geschaetzt > ZIP_MAX_BYTES || exportBilder.length > ZIP_MAX_EINTRAEGE) {
          return UI.showToast('This export is larger than 4 GiB, which the ZIP format used here cannot hold. Open a single category and export that instead.', { type: 'error' });
        }
        setZipProgress(0);

        for (const img of exportBilder) {
          let blob;
          if (img.image) {
            blob = img.image;
          } else if (img.src) {
            const response = await fetch(img.src);
            blob = await response.blob();
          } else {
            continue;
          }

          const folder = String(img.category || FALLBACK_CATEGORY).replace(/[\\/:*?"<>|]/g, '_');
          const name = eindeutigerName(folder + '/' + exportDateiname(img, await bildEndung(blob)), usedNames);

          entries.push({ name, data: new Uint8Array(await blob.arrayBuffer()) });
          setZipProgress(entries.length / exportBilder.length);
        }

        if (!entries.length) return UI.showToast('No images to export', { type: 'info' });

        const content = createZipBlob(entries);

        const url = URL.createObjectURL(content);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'backgrounds.zip';
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        UI.showToast("ZIP file downloaded", { type: 'success' });
        erfolge.sicherung('export');
      } catch (error) {
        console.error('ZIP Download failed:', error);
        UI.showToast("Could not create the ZIP file: " + error.message, { type: 'error' });
      } finally {
        setTimeout(() => setZipProgress(null), 400);
      }
    }, [exportBilder]);

    const currentItem = sichtbar.find(i => i.selected);
    const currentId = currentItem?.id ?? null;
    const currentCat = currentItem ? (currentItem.category || FALLBACK_CATEGORY) : null;
    const currentPos = currentCat == null ? -1 : (groupedByCategory[currentCat] || []).findIndex(i => i.id === currentId);

    const groupedRef = useRef(groupedByCategory);
    groupedRef.current = groupedByCategory;
    const offsetsRef = useRef(stackOffsets);
    offsetsRef.current = stackOffsets;
    const bringeNachOben = useCallback(id => {
      const bild = imagesRef.current.find(i => i.id === id);
      if (!bild) return;
      const cat = bild.category || FALLBACK_CATEGORY;
      const items = groupedRef.current[cat] || [];
      const m = items.length;
      const ziel = items.findIndex(i => i.id === id);
      if (ziel < 0) return;
      const delta = ((ziel - (offsetsRef.current[cat] || 0)) % m + m) % m;
      if (!delta) return;
      const sichtbar = !!gridRef.current && stackCardsOf(gridRef.current, cat).length > 0;
      if (sichtbar && (delta === 1 || delta === m - 1)) {
        stackLen.current[cat] = m;
        rotateStack(cat, delta === 1 ? 1 : -1);
      } else {
        const sperre = stackLock.current[cat];
        if (sperre) sperre.pending = 0;
        setStackOffsets(prev => ({ ...prev, [cat]: ziel }));
      }
    }, [rotateStack]);
    useEffect(() => {
      if (imagesReady && currentId != null) bringeNachOben(currentId);
    }, [imagesReady, currentId, currentCat, currentPos]);

    const [waveKey, setWaveKey] = useState(0);
    const letzteId = useRef(currentId);
    useEffect(() => {
      const vorher = letzteId.current;
      letzteId.current = currentId;
      if (vorher != null && currentId != null && vorher !== currentId && !prefersReducedMotion()) setWaveKey(k => k + 1);
    }, [currentId]);

    const upload = useUploader(settings.selectedCategory);
    const uploadRef = useRef(upload);
    uploadRef.current = upload;

    const handleImportZip = async () => {
      const epoche = vollImportEpoche;
      if (importProgress !== null || vollImportBlockiert(epoche)) return;
      let files;
      try {
        files = await DiscordNative.fileManager.openFiles({
          properties: ['openFile'],
          filters: [{ name: 'ZIP', extensions: ['zip'] }]
        });
      } catch (error) {
        console.error('ZIP import failed:', error);
        return UI.showToast('Could not open the file dialog: ' + error.message, { type: 'error' });
      }
      if (!files?.length || !files[0].data || vollImportBlockiert(epoche)) return;

      try {
        setImportProgress(0);
        const bytes = files[0].data instanceof Uint8Array ? files[0].data : new Uint8Array(files[0].data);
        const candidates = [];
        for (const entry of readZipEntries(bytes)) {
          const parts = entry.name.replace(/\\/g, '/').split('/').filter(Boolean);
          const base = parts[parts.length - 1];
          if (!base || entry.encrypted || parts[0] === '__MACOSX' || base.startsWith('.')) continue;
          if (!isSupportedImageName(base)) continue;
          candidates.push({ entry, base, category: parts.length > 1 ? parts[0] : FALLBACK_CATEGORY });
        }
        if (!candidates.length) return UI.showToast('The ZIP file contains no images', { type: 'info' });

        const known = [...imagesRef.current];
        const importedHashes = new Map();
        let imported = 0, skipped = 0, failed = 0;
        for (let n = 0; n < candidates.length; n++) {
          const { entry, base, category } = candidates[n];
          try {
            const data = await entry.read();
            const type = detectImageType(data);
            if (!type) { failed++; continue; }
            const file = new File([data], base, { type });
            const hash = await bildHash(file);
            if (!importedHashes.has(category)) importedHashes.set(category, new Set());
            const hashes = importedHashes.get(category);
            if (hashes.has(hash) || await istZipDublette(known, category, hash, file.size, base)) { skipped++; continue; }
            if (vollImportBlockiert(epoche)) return;
            const ok = await upload.addFile(file, { category, origName: base, origSize: data.length, origHash: hash, herkunft: 'zip' });
            if (ok) { imported++; hashes.add(hash); } else failed++;
          } catch (error) {
            console.error('Could not import ' + entry.name + ':', error);
            failed++;
          } finally {
            setImportProgress((n + 1) / candidates.length);
          }
        }
        UI.showToast(`Imported ${imported} image${imported === 1 ? '' : 's'}, skipped ${skipped} already present` + (failed ? `, ${failed} failed` : ''), { type: failed ? 'warning' : 'success' });
        if (imported) erfolge.sicherung('import');
      } catch (error) {
        console.error('ZIP import failed:', error);
        UI.showToast('Could not import the ZIP file: ' + error.message, { type: 'error' });
      } finally {
        setTimeout(() => setImportProgress(null), 400);
      }
    };

    const formatStand = s => {
      const d = new Date(s.created);
      const wann = isNaN(d) ? s.datei : d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
      return standBeschriftung(wann, s.images.length, privacy.verborgen());
    };

    const handleRestoreBackup = async stand => {
      if (restoringRef.current) return;
      if (!imagesReady) return UI.showToast('The collection is still loading.', { type: 'info' });
      if (!confirm(wiederherstellenFrage(formatStand(stand), imagesRef.current.length, privacy.verborgen()))) return;
      restoringRef.current = true;
      try {
        UI.showToast('Restoring the backup...', { type: 'info' });
        const neu = await stelleWiederHer(stand, imagesRef.current.map(i => i.id));
        UI.showToast(`Restored ${neu.length} image${neu.length === 1 ? '' : 's'} from the backup.`, { type: 'success' });
        erfolge.sicherung('restore');
      } catch (error) {
        console.error('Restoring the backup failed:', error);
        UI.showToast('Could not restore the backup: ' + error.message, { type: 'error' });
      } finally {
        restoringRef.current = false;
      }
    };

