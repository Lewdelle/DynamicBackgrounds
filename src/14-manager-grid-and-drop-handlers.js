    const contentRef = useRef(null);
    const [dragging, setDragging] = useState(false);
    useEffect(() => {
      const inner = contentRef.current?.closest('.DynamicBackgrounds-popoutInner');
      if (!inner) return;
      let tiefe = 0;
      const relevant = e => {
        const t = e.dataTransfer?.types;
        return !!t && (t.includes('Files') || t.includes('text/uri-list')) && !inner.querySelector('.DynamicBackgrounds-imageWrapper.dragging, .DynamicBackgrounds-backup');
      };
      const onEnter = e => { if (!relevant(e)) return; e.preventDefault(); tiefe++; setDragging(true); };
      const onOver = e => { if (!relevant(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; };
      const onLeave = e => { if (!relevant(e)) return; tiefe = Math.max(0, tiefe - 1); if (!tiefe) setDragging(false); };
      const onMove = () => { if (tiefe) { tiefe = 0; setDragging(false); } };
      const onDrop = e => { if (!relevant(e)) return; e.preventDefault(); tiefe = 0; setDragging(false); uploadRef.current.takeDrop(e); };
      const onPaste = e => {
        if (e.target?.closest?.('input, textarea, [contenteditable="true"], .DynamicBackgrounds-backup')) return;
        e.preventDefault();
        uploadRef.current.takePaste(e);
      };
      // Ohne "Enable drop area" nimmt Discords Ablagefläche die Datei für den Kanal an.
      const ziehenAn = !!runtime.settings.enableDrop;
      if (ziehenAn) {
        inner.addEventListener('dragenter', onEnter);
        inner.addEventListener('dragover', onOver);
        inner.addEventListener('dragleave', onLeave);
        inner.addEventListener('drop', onDrop);
      }
      inner.addEventListener('paste', onPaste);
      inner.addEventListener('mousemove', onMove);
      inner.closest('[role="dialog"]')?.focus({ preventScroll: true });
      return () => {
        inner.removeEventListener('dragenter', onEnter);
        inner.removeEventListener('dragover', onOver);
        inner.removeEventListener('dragleave', onLeave);
        inner.removeEventListener('drop', onDrop);
        inner.removeEventListener('paste', onPaste);
        inner.removeEventListener('mousemove', onMove);
      };
    }, []);

    useEffect(() => {
      const inner = contentRef.current?.closest('.DynamicBackgrounds-popoutInner');
      if (!inner || prefersReducedMotion()) return;
      let klammer = null, pos = null, frame = 0;
      const setzen = () => {
        frame = 0;
        if (!klammer || !pos) return;
        const r = inner.getBoundingClientRect();
        klammer.style.setProperty('--glow-x', (pos.x - r.left - 220).toFixed(0) + 'px');
        klammer.style.setProperty('--glow-y', (pos.y - r.top - 220).toFixed(0) + 'px');
      };
      const onMove = e => {
        pos = { x: e.clientX, y: e.clientY };
        if (!klammer) {
          klammer = document.createElement('div');
          klammer.className = 'DynamicBackgrounds-glowClip';
          klammer.setAttribute('aria-hidden', 'true');
          klammer.appendChild(document.createElement('div')).className = 'DynamicBackgrounds-glow';
          inner.insertBefore(klammer, inner.firstChild);
        }
        if (!frame) frame = requestAnimationFrame(setzen);
      };
      const weg = () => {
        cancelAnimationFrame(frame); frame = 0; pos = null;
        klammer?.remove(); klammer = null;
      };
      inner.addEventListener('mousemove', onMove);
      inner.addEventListener('mouseleave', weg);
      return () => {
        inner.removeEventListener('mousemove', onMove);
        inner.removeEventListener('mouseleave', weg);
        weg();
      };
    }, []);

    useEffect(() => { if (showCategoryInput && !showSettings && !showTrophies) categoryInputRef.current?.focus(); }, [showCategoryInput, showSettings, showTrophies]);
    useEffect(() => {
      if (!showSettings && !showTrophies && !showCategoryInput) contentRef.current?.closest('[role="dialog"]')?.focus({ preventScroll: true });
    }, [showSettings, showTrophies]);
    useEffect(() => { if (showTrophies && settings.achievements?.enabled === false) setShowTrophies(false); }, [showTrophies, settings.achievements?.enabled]);

    const switchCategory = (cat) => {
      cancelFlight();
      const grid = gridRef.current;
      const from = settings.selectedCategory;
      flightRef.current = grid ? {
        t: Date.now(), cat, from,
        source: (cat ? stackCardsOf(grid, cat) : Array.from(grid.querySelectorAll('.DynamicBackgrounds-imageWrapper')).slice(0, FLIGHT_MAX_TILES)).map(boxGeometry)
      } : null;
      setSettings(prev => ({ ...prev, selectedCategory: cat }));
    };
    useLayoutEffect(() => {
      const f = flightRef.current;
      flightRef.current = null;
      const grid = gridRef.current;
      if (!f || !grid || Date.now() - f.t > 1000) return;
      try { flightAnims.current = runFlight(grid, f, prefersReducedMotion()); }
      catch (err) { console.warn('DynamicBackgrounds: category flight failed', err); }
    }, [settings.selectedCategory]);
    useEffect(() => cancelFlight, []);

    const plusIcon = jsx('svg', { width: 36, height: 36, viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true', children: jsx('path', { d: BAR_ICONS.plus }) });
    const addTile = settings.selectedCategory
      ? jsx('button', {
          key: 'add-tile',
          type: 'button',
          className: 'DynamicBackgrounds-addTile',
          'aria-label': `Add images to ${settings.selectedCategory}`,
          onClick: upload.openDialog,
          children: jsx('span', { className: 'DynamicBackgrounds-addFace' }, plusIcon)
        })
      : jsx('button', {
          key: 'add-tile',
          type: 'button',
          className: 'DynamicBackgrounds-addTile stack',
          'aria-label': 'New category',
          onMouseMove: stackTilt.onMouseMove,
          onMouseLeave: stackTilt.onMouseLeave,
          onClick: () => setShowCategoryInput(s => !s),
          children: [
            jsx('div', { key: 'fan', className: 'DynamicBackgrounds-stackFan' },
              jsx('span', { className: 'DynamicBackgrounds-addFace stack' }, plusIcon)),
            jsx('div', { key: 'label', className: 'DynamicBackgrounds-categoryLabel' },
              jsx('span', { className: 'DynamicBackgrounds-categoryName' }, 'New category'))
          ]
        });

    const emptyHint = runtime.settings.enableDrop
      ? 'Drop images anywhere in this window or paste them'
      : 'Paste images or use the add button';
    const emptyView = !imagesReady ? null : searchOpen
      ? (!results.length ? jsx(EmptyState, {
        key: 'no-match', title: search.trim() ? `No match for “${search.trim()}”` : 'No images to show',
        hint: 'Search looks at image names and categories.', onClear: clearSearch
      }) : null)
      : (!settings.selectedCategory && !sichtbar.length)
        ? jsx(EmptyState, {
          key: 'empty', title: images.length ? 'No backgrounds yet' : 'Your stage is empty', hint: emptyHint,
          onAdd: upload.openDialog, onFullBackup: !images.length ? openFullBackup : null
        })
        : (settings.selectedCategory && !filteredImages.length)
          ? jsx(EmptyState, { key: 'empty-category', title: 'This category is empty', hint: emptyHint, onAdd: upload.openDialog })
          : null;

    return jsx(Fragment, {
      children: [
        jsx(ManagerHead, {
          key: 'head',
          images: sichtbar, settings, currentId, clock, epoche, verborgen,
          onNext: showNextImage,
          onToggleRun: () => setzeEinstellung('slideshow', 'enabled', !runtime.settings.slideshow?.enabled),
          onToggleShuffle: () => setzeEinstellung('slideshow', 'shuffle', !runtime.settings.slideshow?.shuffle)
        }),
        runtime.profile ? jsx(ProfilePicker, { key: 'profile' }) : null,
        waveKey ? jsx(ColorWave, { key: 'wave' + waveKey, onDone: () => setWaveKey(k => (k === waveKey ? 0 : k)) }) : null,
        showSettings ? jsx(SettingsView, { key: 'settingsView', categories: allCategories, onBack: () => setShowSettings(false) })
          : showTrophies ? jsx(TrophyView, { key: 'trophyView', onBack: () => setShowTrophies(false) })
          : showRules ? jsx(RulesView, { key: 'rulesView', images, categories: allCategories, onBack: () => setShowRules(false) }) : jsx('div', {
          ref: contentRef,
          className: contentClassName(),
          children: [
            jsx('div', {
              key: 'toolbar',
              className: 'DynamicBackgrounds-toolbar',
              children: [
                searchOpen ? jsx(ImageSearch, { key: 'search', searchRef, search, setSearch, clearSearch, closeSearch, gridRef }) : [
                  jsx(SegmentSwitch, {
                    key: 'seg',
                    label: 'Images used by the slideshow',
                    value: !!settings.slideshow?.favoritesOnly,
                    onChange: next => setzeEinstellung('slideshow', 'favoritesOnly', next),
                    options: [
                      { value: false, label: 'All images', tooltip: 'Slideshow uses all images' },
                      { value: true, label: 'Favorites', icon: BAR_ICONS.star, tooltip: 'Slideshow uses favorites only' }
                    ]
                  }),
                  jsx(CategoryQuickButton, {
                    key: 'cats',
                    categories: allCategories,
                    value: diashowKategorien(settings.slideshow),
                    onChange: arr => {
                      const verdeckt = verborgen ? diashowKategorien(runtime.settings.slideshow).filter(c => istPrivateKategorie(runtime.settings, c)) : [];
                      setzeKategorienFilter(arr.length ? [...verdeckt, ...arr] : []);
                    },
                  })
                ],

                jsx('div', {
                  key: 'end',
                  className: 'DynamicBackgrounds-toolEnd',
                  children: [
                    !searchOpen && sichtbar.length ? jsx(BarButton, {
                      key: 'search-toggle', className: 'DynamicBackgrounds-searchToggle', label: 'Search images', path: BAR_ICONS.search,
                      'aria-keyshortcuts': 'Control+F', onClick: startSearch
                    }) : null,
                    jsx(BarButton, {
                      key: 'add',
                      className: 'primary',
                      label: 'Add images',
                      tooltip: settings.selectedCategory ? `Add images to ${settings.selectedCategory}` : 'Add images',
                      path: BAR_ICONS.addImage,
                      onClick: upload.openDialog
                    }),
                    jsx('span', { key: 'more', ref: moreRef, className: 'DynamicBackgrounds-moreWrap' }, [
                      jsx(BarButton, {
                        key: 'btn',
                        label: 'More actions',
                        path: 'M5 10.3a1.7 1.7 0 100 3.4 1.7 1.7 0 000-3.4zm7 0a1.7 1.7 0 100 3.4 1.7 1.7 0 000-3.4zm7 0a1.7 1.7 0 100 3.4 1.7 1.7 0 000-3.4z',
                        'aria-haspopup': 'menu',
                        'aria-expanded': moreOffen,
                        className: moreOffen ? 'open' : undefined,
                        onClick: e => { e.preventDefault(); setMoreOffen(o => !o); }
                      }),
                      moreOffen ? jsx(ActionMenu, {
                        key: 'menu',
                        wrapRef: moreRef,
                        onClose: schliesseMore,
                        items: (() => {
                          const cats = allCategories;
                          const gesamt = sichtbar.reduce((p, c) => p + (c.image?.size || 0) + (c.thumb?.size || 0), 0);
                          return [
                            { label: 'New category', icon: BAR_ICONS.newFolder, action: () => setShowCategoryInput(s => !s) },
                            { label: 'Export ZIP', icon: BAR_ICONS.download, action: () => setShowExportOverlay(true) },
                            { label: 'Import ZIP', icon: BAR_ICONS.upload, action: handleImportZip },
                            { label: 'Full backup…', icon: BAR_ICONS.restore, action: () => openFullBackup() },
                            {
                              label: 'Restore backup',
                              icon: BAR_ICONS.restore,
                              type: 'submenu',
                              items: sicherung.staende().length
                                ? sicherung.staende().map(s => ({ label: formatStand(s), action: () => handleRestoreBackup(s) }))
                                : [{ label: 'No backups yet', disabled: true }]
                            },
                            { type: 'separator' },
                            {
                              label: 'Open category',
                              icon: BAR_ICONS.folderOpen,
                              type: 'submenu',
                              items: [
                                { label: 'All categories', action: () => setSettings(prev => ({ ...prev, selectedCategory: null })) },
                                { type: 'separator' },
                                ...cats.map(cat => ({
                                  label: cat + (groupedByCategory[cat] && groupedByCategory[cat].length
                                    ? ' (' + groupedByCategory[cat].length + ')' : ' (empty)'),
                                  action: () => setSettings(prev => ({ ...prev, selectedCategory: cat }))
                                }))
                              ]
                            },
                            { type: 'separator' },
                            {
                              label: 'Remove all favorites',
                              icon: BAR_ICONS.starOff,
                              danger: true,
                              action: () => {
                                try {
                                  if (!sichtbar.some(i => i.favorite)) return UI.showToast('No favorites present.', { type: 'info' });
                                  if (confirm('Remove all favorites?')) {
                                    const betroffen = new Set(sichtbar.map(i => i.id));
                                    setImages(prev => prev.map(i => betroffen.has(i.id) ? { ...i, favorite: false } : i));
                                    UI.showToast('All favorites removed.', { type: 'success' });
                                  }
                                } catch (err) { console.error(err); UI.showToast('Error removing favorites.', { type: 'error' }); }
                              }
                            },
                            { type: 'separator' },
                            {
                              label: 'Total storage size: ' + formatNumber(gesamt) + (settings.selectedCategory ? ` (${filteredImages.length} of ${sichtbar.length})` : ''),
                              icon: BAR_ICONS.storage,
                              disabled: true
                            }
                          ];
                        })()
                      }) : null
                    ]),
                    settings.achievements?.enabled ? jsx(TrophyButton, { key: 'trophies', onClick: () => { setShowTrophies(true); erfolge.ereignis('pokal'); } }) : null,
                    jsx(BarButton, {
                      key: 'settings',
                      label: 'Open Settings',
                      path: BAR_ICONS.gear,
                      onClick: () => { setShowSettings(true); erfolge.ereignis('einstellungen'); }
                    })
                  ]
                })
              ]
            }),
            importProgress !== null ? jsx('div', {
              key: 'importProgress',
              className: 'DynamicBackgrounds-importProgress',
              role: 'progressbar',
              'aria-label': 'Importing ZIP',
              'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(importProgress * 100),
              children: jsx('div', { className: 'DynamicBackgrounds-exportProgressFill', style: { transform: 'scaleX(' + importProgress + ')' } })
            }) : null,
            !searchOpen && settings.selectedCategory ? jsx('div', {
              key: 'categoryBar',
              className: 'DynamicBackgrounds-categoryBar',
              'data-open': settings.selectedCategory,
              children: [
                jsx('button', {
                  key: 'back',
                  type: 'button',
                  className: 'DynamicBackgrounds-chip back',
                  title: 'Back to the category overview',
                  onClick: () => switchCategory(null),
                  children: [
                    jsx('svg', { key: 'i', width: 16, height: 16, viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true' }, jsx('path', { d: BAR_ICONS.back })),
                    jsx('span', { key: 't' }, 'Back')
                  ]
                }),
                (() => {
                  const privat = istPrivateKategorie(roheEinstellungen, settings.selectedCategory);
                  return jsx('button', {
                    key: 'private',
                    type: 'button',
                    className: 'DynamicBackgrounds-chip private',
                    'aria-label': 'Private category',
                    'aria-pressed': privat,
                    title: privat ? 'This category is private: it is hidden whenever private categories are hidden. Click to make it public.' : 'Mark this category as private, so it can be hidden',
                    onClick: () => {
                      const kat = settings.selectedCategory;
                      settingsStore.setze(prev => mitPrivaterKategorie(prev, kat, !istPrivateKategorie(prev, kat)));
                    },
                    children: [
                      jsx('svg', { key: 'i', width: 16, height: 16, viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true' }, jsx('path', { d: HEAD_ICONS.hidden })),
                      jsx('span', { key: 't' }, 'Private')
                    ]
                  });
                })(),
                settings.selectedCategory !== FALLBACK_CATEGORY ? jsx('button', {
                  key: 'delete',
                  type: 'button',
                  className: 'DynamicBackgrounds-chip delete',
                  title: 'Delete this category. Its images are kept.',
                  onClick: () => handleDeleteCategory(settings.selectedCategory),
                  children: [
                    jsx('svg', { key: 'i', width: 16, height: 16, viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true' }, jsx('path', { d: BAR_ICONS.trash })),
                    jsx('span', { key: 't' }, 'Delete category')
                  ]
                }) : null
              ]
            }) : null,
            showCategoryInput ? jsx('div', {
              key: 'categoryInput',
              className: 'DynamicBackgrounds-categoryInputRow',
              children: [
                jsx('input', {
                  ref: categoryInputRef,
                  type: 'text',
                  className: 'DynamicBackgrounds-categoryInput',
                  placeholder: 'Category name...',
                  value: newCategoryName,
                  onChange: (e) => setNewCategoryName(e.target.value),
                  onKeyDown: (e) => e.key === 'Enter' && handleAddCategory()
                }),
                jsx('button', {
                  className: 'DynamicBackgrounds-categoryButton',
                  title: 'Create category',
                  'aria-label': 'Create category',
                  onClick: handleAddCategory,
                  children: '✓'
                })
              ]
            }) : null,
                searchOpen ? jsx('div', {
                  key: 'matches', role: 'status', className: 'DynamicBackgrounds-searchInfo' + (results.length ? '' : ' empty'),
                  children: [jsx('b', { key: 'count' }, `${results.length} ${results.length === 1 ? 'match' : 'matches'}`), ' in all categories']
                }) : null,
                jsx('div', {
                  ref: gridRef,
                  className: gridClassName(),
                  children: [emptyView, (searchOpen || settings.selectedCategory ? tileImages.map(e => jsx(ImageTile, {
                    key: e.id,
                    item: e,
                    isCurrent: e.id === currentId,
                    setImages,
                    onMenu: openTileMenu,
                    searching: searchOpen,
                    searchPattern,
                    renaming: imageEdit?.kind === 'rename' && e === editedImage,
                    closeEdit,
                    saveEdit
                  })) : allCategories.map(cat => {
                      const items = groupedByCategory[cat] || [];
                      const previews = items;
                      stackLen.current[cat] = items.length;
                      const hasActive = currentId != null && cat === currentCat;
                      const hoverEffekt = hoverEffektFuer(hoverEinstellung, cat, hoverZufall.current);
                      stackEffect.current[cat] = hoverEffekt;
                      return jsx('div', {
                      key: cat,
                      className: 'DynamicBackgrounds-categoryStack' + (items.length ? '' : ' is-empty'),
                      'data-cat': cat,
                      'data-hover': hoverEffekt,
                      onMouseMove: stackTilt.onMouseMove,
                      onMouseLeave: e => { stackTilt.onMouseLeave(e); if (hasActive) bringeNachOben(currentId); },
                      role: 'button',
                      tabIndex: 0,
                      'aria-label': `Category ${cat}`,
                      onKeyDown: (e) => { if (e && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); switchCategory(cat); } },
                        onClick: () => switchCategory(cat),
                        children: [jsx('div', {
                          key: 'stack',
                          className: 'DynamicBackgrounds-stackFan',
                          onMouseEnter: () => rotateStack(cat, 1),
                          children: [jsx('div', { key: 'cards', className: 'DynamicBackgrounds-stackCards', children: (() => {
                            const m = previews.length;
                            const offset = stackOffsets[cat] || 0;
                            if (m === 0) return jsx('span', { key: 'ghost', className: 'DynamicBackgrounds-addFace stack' });
                            const modus = stackAnimating[cat] === true ? 'vor' : stackAnimating[cat] === 'back' ? 'zurueck' : stackAnimating[cat] === 'bump' ? 'bump' : 'ruhe';
                            const reduziert = prefersReducedMotion();
                            const plan = stapelPlan(m, offset, modus === 'vor' && !reduziert);
                            const eintraege = plan.map(k => {
                              const p = previews[k.index];
                              if (!p) return null;
                              const zielOpacity = k.visible ? 1 : 0;
                              return { k, p, stil: stapelKartenStil(hoverEffekt, k, modus, reduziert), opacity: k.traveling ? 1 : (preloadCache.current.has(p.id) ? zielOpacity : 0), zielOpacity };
                            }).filter(Boolean);
                            const ringe = eintraege.map(({ p, stil, opacity }) => jsx('div', {
                              key: 'ring' + p.id,
                              className: 'DynamicBackgrounds-stackRing',
                              'aria-hidden': 'true',
                              style: { ...stil, filter: 'none', zIndex: 0, opacity }
                            }));
                            const karten = eintraege.map(({ k, p, stil, opacity, zielOpacity }) => {
                              const istJetzt = hasActive && p.id === currentId;
                              return jsx('div', {
                                key: p.id,
                                'data-img-id': p.id,
                                className: 'DynamicBackgrounds-stackCard' + (k.visible ? '' : ' is-queued') + (k.top ? ' is-top' : '') + (k.traveling ? ' is-travel' : ''),
                                style: { ...stil, opacity },
                                children: [
                                  jsx('img', {
                                    key: 'img',
                                    className: 'DynamicBackgrounds-stackImg',
                                    src: ensureThumbURL(p),
                                    alt: '',
                                    draggable: false,
                                    onLoad: e => {
                                      try {
                                        e.currentTarget.parentNode.style.opacity = String(k.traveling ? 1 : zielOpacity);
                                        preloadCache.current.add(p.id);
                                      } catch (err) {}
                                    }
                                  }),
                                  istJetzt ? jsx('div', { key: 'now' + currentId, className: 'DynamicBackgrounds-stackNow', 'aria-hidden': 'true' },
                                    jsx('span', { className: 'DynamicBackgrounds-nowBadge' }, 'Now')) : null
                                ]
                              });
                            });
                            return [...ringe, ...karten];
                          })() }),
                          jsx('span', { key: 'badge', className: 'DynamicBackgrounds-stackBadge' }, String(items.length))]
                        }),
                        jsx('div', {
                          key: 'label',
                          className: 'DynamicBackgrounds-categoryLabel',
                          children: [
                            jsx('span', { key: 'n', className: 'DynamicBackgrounds-categoryName', children: cat }),
                            istPrivateKategorie(roheEinstellungen, cat) ? jsx('svg', { key: 'p', className: 'DynamicBackgrounds-privateMark', width: 14, height: 14, viewBox: '0 0 24 24', fill: 'currentColor', role: 'img', 'aria-label': 'Private category' }, jsx('path', { d: HEAD_ICONS.hidden })) : null
                          ]
                        })]
                    })
                  })), searchOpen || (settings.selectedCategory && !filteredImages.length) ? null : addTile]
                }),
                imagesReady ? jsx(WhyLine, {
                  key: 'why', images, sichtbar, settings, autoFocus: rulesOpened.current,
                  onRules: () => { rulesOpened.current = true; setShowRules(true); }
                }) : null,
                jsx(DropOverlay, { key: 'drop', active: dragging, category: settings.selectedCategory || FALLBACK_CATEGORY })
          ]
        }),
        imageEdit?.kind === 'focus' && editedImage ? jsx(ImageFocusEditor, {
          key: 'focus-' + editedImage.id, item: editedImage, settings, closeEdit, saveEdit
        }) : null,
        showExportOverlay ?
        jsx('div', {
          className: 'DynamicBackgrounds-exportOverlay',
          children: [
            jsx('div', {
              className: 'DynamicBackgrounds-exportHead',
              children: [
                jsx('h2', { className: 'DynamicBackgrounds-exportTitle', children: 'Download images' }),
                jsx('div', {
                  className: 'DynamicBackgrounds-exportActions',
                  children: [
                    jsx('button', {
                      className: 'DynamicBackgrounds-exportButton primary',
                      onClick: handleDownloadAllZip,
                      disabled: zipProgress !== null,
                      children: zipProgress !== null ? 'Creating ZIP...' : 'All as ZIP'
                    }),
                    jsx('button', {
                      className: 'DynamicBackgrounds-exportButton secondary',
                      onClick: () => setShowExportOverlay(false),
                      children: 'Back'
                    })
                  ]
                }),
                images.length !== sichtbar.length ? jsx('p', { key: 'note', className: 'DynamicBackgrounds-exportNote' }, 'The ZIP also contains the images of private categories, which are not listed here.') : null,
                zipProgress !== null ? jsx('div', {
                  key: 'progress',
                  className: 'DynamicBackgrounds-exportProgress',
                  role: 'progressbar',
                  'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(zipProgress * 100),
                  children: jsx('div', { className: 'DynamicBackgrounds-exportProgressFill', style: { transform: 'scaleX(' + zipProgress + ')' } })
                }) : null
              ]
            }),
            jsx('div', {
              className: 'DynamicBackgrounds-exportGrid',
              children: filteredImages.map(img => jsx('div', {
                key: img.id,
                className: 'DynamicBackgrounds-exportCard',
                children: [
                  jsx('img', {
                    src: ensureThumbURL(img),
                    alt: img.name,
                    className: 'DynamicBackgrounds-exportThumb'
                  }),
                  jsx('span', {
                    className: 'DynamicBackgrounds-exportName',
                    children: img.name || `Image ${img.id}`
                  }),
                  jsx('button', {
                    className: 'DynamicBackgrounds-exportButton',
                    onClick: () => handleDownloadImage(img),
                    children: 'Download'
                  })
                ]
              }))
            })
          ]
        }) : null,
        backupOpener ? jsx(FullBackupDialog, {
          key: 'full-backup', images, settings: roheEinstellungen, imagesReady,
          busy: importProgress !== null || restoringRef.current, epoche, onClose: closeFullBackup
        }) : null
      ]
    })
  }

