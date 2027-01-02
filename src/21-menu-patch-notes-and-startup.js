  const imageMenu = (() => {
    let removers = [];

    // Als Text gefiltert, weil eine Neukodierung signierte Adressen ungültig machen kann.
    const originalUrl = (address) => {
      let url;
      try {
        url = new URL(address);
      } catch {
        return address;
      }
      const isMediaServer = url.hostname === "media.discordapp.net";
      if (url.hostname === "cdn.discordapp.com") return address;

      const dropped = isMediaServer ? ["size", "width", "height", "quality", "format"] : ["width", "height"];
      const parts = url.search.slice(1).split("&");
      const kept = parts.filter((part) => !dropped.includes(part.split("=")[0]));
      if (!isMediaServer && kept.length === parts.length) return address;

      if (isMediaServer) url.hostname = "cdn.discordapp.com";
      url.search = kept.join("&");
      return url.href;
    };

    const fileName = (address) => {
      const segment = new URL(address).pathname.split("/").filter(Boolean).pop() || "image";
      try {
        return decodeURIComponent(segment);
      } catch {
        return segment;
      }
    };

    const addImage = async (source) => {
      try {
        const address = originalUrl(source);
        const response = await fetch(address);
        if (!response.ok) throw new Error(`Download failed (HTTP ${response.status})`);

        const blob = await response.blob();
        const head = new Uint8Array(await blob.slice(0, IMAGE_HEAD_BYTES).arrayBuffer());
        const type = detectImageType(head);
        if (!type) throw new Error("The file is not a supported image");

        const file = new File([blob], fileName(address), { type });
        if (!await importImage(file, { herkunft: "chat" })) {
          throw new Error("The image could not be read or the collection is not loaded");
        }
        UI.showToast("Image added to DynamicBackgrounds", { type: "success" });
      } catch (error) {
        console.error("[DynamicBackgrounds] Adding the image failed:", error);
        UI.showToast(`Could not add the image: ${error?.message || error}`, { type: "error" });
      }
    };

    const messageSource = ({ target, mediaItem, message }) => {
      if (mediaItem?.url && mediaItem.contentType) {
        return mediaItem.contentType.startsWith("image/") ? mediaItem.url : null;
      }
      if (target?.getAttribute?.("data-role") !== "img") return null;

      const href = target.getAttribute("href");
      if (!href) return null;
      const clicked = originalUrl(href);
      const isClicked = (address) => Boolean(address) && originalUrl(address) === clicked;

      for (const part of [message, message?.messageSnapshots?.[0]?.message]) {
        const embed = part?.embeds?.find(({ image }) => isClicked(image?.url) || isClicked(image?.proxyURL));
        if (embed) return embed.image.proxyURL || null;

        const attachments = Array.from(part?.attachments ?? []);
        const attachment = attachments.find((file) => isClicked(file.url) || isClicked(file.proxy_url));
        if (attachment) return attachment.url || attachment.proxy_url;
      }
      return null;
    };

    const icon = ({ className }) => jsx(
      "svg",
      {
        className,
        width: 18,
        height: 18,
        viewBox: "0 0 24 24",
        fill: "none",
        stroke: "currentColor",
        strokeWidth: 2,
        strokeLinecap: "round",
        strokeLinejoin: "round",
        "aria-hidden": true
      },
      jsx("path", { d: "M12 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6" }),
      jsx("path", { d: "M3 17l5-5 7 8M13 16l2-2 4 4" }),
      jsx("path", { d: "M19 2v6M16 5h6" })
    );

    const menuEntry = (source) => jsx(
      ContextMenu.Group,
      { key: "DynamicBackgrounds-group" },
      jsx(ContextMenu.Item, {
        id: "DynamicBackgrounds-add-image",
        label: "Add to DynamicBackgrounds",
        icon,
        action: () => addImage(source)
      })
    );

    // Ein Fehler im Patch würde Discords ganzes Menü mitreißen.
    const guarded = (patch) => (tree, props) => {
      try {
        patch(tree, props);
      } catch (error) {
        console.error("[DynamicBackgrounds] Extending the context menu failed:", error);
      }
    };

    const patchImageMenu = guarded((tree, props) => {
      const items = tree?.props?.children;
      if (props?.src && Array.isArray(items)) items.push(menuEntry(props.src));
    });

    const patchMessageMenu = guarded((tree, props) => {
      const items = tree?.props?.children?.props?.children;
      if (!Array.isArray(items)) return;
      const source = messageSource(props);
      if (source) items.splice(-1, 0, menuEntry(source));
    });

    return {
      enable() {
        if (removers.length) return;
        removers = [
          ContextMenu.patch("image-context", patchImageMenu),
          ContextMenu.patch("message", patchMessageMenu)
        ];
      },
      disable() {
        removers.forEach((remove) => remove());
        removers = [];
      }
    };
  })();

  const PATCH_NOTES = [
    { version: '5.5.1', items: [
      'Fixed: Image badges and details stay hidden while you rename an image.',
      'Fixed: Primary backup and profile buttons follow your background colour.',
      'Fixed: The disabled Create button stays readable.',
      'Fixed: The manager says when no background is playing.',
      'Fixed: Backup messages use clear icons and explain the file size limit.',
      'Fixed: The profile menu shows which profiles have scheduled start times.',
      'Fixed: Profile fields show a clear focus ring and the time ribbon works in high contrast.',
      'Fixed: Rule warnings use the same amber as backup warnings.',
      'Fixed: The rule picker names what you can search and clears the query without closing.',
    ] },
    { version: '5.5.0', items: [
      'New: You can search your images by name and category.',
      'New: You can give every image its own name.',
      'New: You can set the focus point and dimming of each image.',
      'New: Bright images can be dimmed automatically once you switch it on.',
      'New: A full backup saves your collection and settings in one file.',
      'New: Profiles keep several looks and slideshows ready to switch.',
      'New: Clock time rules change the background at times you choose.',
      'New: Servers can have their own profile, category or image.',
      'New: The manager tells you why you see the current image.',
      'New: A Ko-fi button in the settings lets you support Lewdelle.',
      'Changed: Shuffle shows every image once before one repeats.',
      'Changed: Images become WebP only when that makes them smaller.',
      'Changed: Accent colours match your image better and stay visible.',
      'Changed: The manager shows the new Lewdelle logo.',
      'Changed: Updates are checked before they replace the plugin.',
      'Fixed: Animated WebP, PNG and AVIF images keep their animation.',
      'Fixed: ZIP import no longer skips different images of the same size.',
      'Fixed: The image menu reopens properly after you change a category.',
    ] },
    { version: '5.4.1', items: [
      'Fixed: Help and feedback showed outdated email addresses.',
    ] },
    { version: '5.4.0', items: [
      'Changed: Patch notes are grouped into features, changes and fixes.',
      'Changed: The patch notes window has a new, dark look.',
      'Fixed: The patch notes window is readable in light mode with Lewdelle Theme.',
    ] },
    { version: '5.3.0', items: [
      'New: A window shows the patch notes after an update.',
      'New: You can reopen the patch notes under Help and feedback.',
    ] },
    { version: '5.2.0', items: [
      'New: The category bar shows the name of the open category.',
      'Changed: The manager has a new look with the Lewdelle logo.',
    ] },
    { version: '5.1.0', items: [
      'New: You can report bugs and send ideas from the settings.',
    ] },
  ];

  const NOTE_GROUPS = [
    { prefix: 'Info: ', label: 'Infos', type: 'progress', tone: 'info',
      icon: 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18zM12 11v5M12 8h.01' },
    { prefix: 'New: ', label: 'Features', type: 'added', tone: 'new',
      icon: 'M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z' },
    { prefix: 'Changed: ', label: 'Changes', type: 'improved', tone: 'changed',
      icon: 'M20 11a8 8 0 0 0-14.6-3.5M5 3v5h5M4 13a8 8 0 0 0 14.6 3.5M19 21v-5h-5' },
    { prefix: 'Fixed: ', label: 'Fixes', type: 'fixed', tone: 'fixed',
      icon: 'M14.5 6a4.5 4.5 0 0 0-4.3 5.8L4 18l2 2 6.2-6.2A4.5 4.5 0 0 0 18 9.5l-3 2.5-3-1-1-3z' },
  ];

  let patchNotesTimer = null;

  const noteIcon = d => jsx('svg', {
    width: 16, height: 16, viewBox: '0 0 24 24', 'aria-hidden': true,
    fill: 'none', stroke: 'currentColor', strokeWidth: 2,
    strokeLinecap: 'round', strokeLinejoin: 'round'
  }, jsx('path', { d }));

  function showPatchNotes(notes = PATCH_NOTES) {
    const sections = ({ version, items }) => {
      const groups = NOTE_GROUPS
        .map(({ prefix, label, type, tone, icon }) => ({
          title: jsx('span', { className: 'DynamicBackgrounds-noteGroup is-' + tone }, noteIcon(icon), label),
          type,
          items: items.filter(i => i.startsWith(prefix)).map(i => i.slice(prefix.length))
        }))
        .filter(s => s.items.length);
      // BetterDiscord kennt nur Überschrift mit Liste, die Version bekommt deshalb eine leere.
      const heading = jsx('span', { className: 'DynamicBackgrounds-noteVersion' }, `${meta.name} ${version}`);
      return groups.length ? [{ title: heading, type: 'improved', items: [] }, ...groups] : [];
    };
    UI.showChangelogModal({
      title: 'Patch notes',
      subtitle: meta.name,
      changes: notes.flatMap(sections)
    });
  }

  function schedulePatchNotes() {
    clearTimeout(patchNotesTimer);
    const seen = Data.load(meta.slug, 'patchNotesSeen');
    if (seen === meta.version) return;
    const usedBefore = seen || Data.load(meta.slug, 'settings') || Data.load(meta.slug, 'hatteBilder');
    patchNotesTimer = setTimeout(() => {
      Data.save(meta.slug, 'patchNotesSeen', meta.version);
      if (!usedBefore) return;
      const unseen = seen ? PATCH_NOTES.filter(n => istNeuer(n.version, seen)) : PATCH_NOTES.slice(0, 1);
      if (unseen.length) showPatchNotes(unseen);
    }, 3000);
  }

  function planeUpdatePruefung() {
    nachFehlstart = false;
    clearTimeout(updateTimer);
    updateTimer = setTimeout(() => { pruefeAufUpdates(); }, UPDATE_VERZOEGERUNG);
  }

  function stoppeUpdatePruefung() {
    if (nachFehlstart) {
      nachFehlstart = false;
      return;
    }
    clearTimeout(updateTimer);
    updateTimer = null;
  }

  function bereinigeEinstellungen(roh, migrationen, nurStruktur = false) {
    const configs = vollObjekt(roh) ? structuredClone(roh) : null;
    if (configs?.transition) configs.transition = migrateTransition(configs.transition);
    const standardOffen = !migrationen.standardKategorie;
    const umbenannt = name => name === LEGACY_FALLBACK_CATEGORY ? FALLBACK_CATEGORY : name;
    const slideshow = configs?.slideshow;
    if (standardOffen) {
      if (Array.isArray(configs?.categories) && configs.categories.includes(LEGACY_FALLBACK_CATEGORY)) {
        configs.categories = [...new Set(configs.categories.map(umbenannt))];
      }
      if (configs?.selectedCategory === LEGACY_FALLBACK_CATEGORY) configs.selectedCategory = FALLBACK_CATEGORY;
      if (Array.isArray(slideshow?.categoryFilters)) slideshow.categoryFilters = slideshow.categoryFilters.map(umbenannt);
      if (slideshow?.categoryFilter === LEGACY_FALLBACK_CATEGORY) slideshow.categoryFilter = FALLBACK_CATEGORY;
    }
    if (slideshow && slideshow.categoryFilter && !slideshow.categoryFilters) slideshow.categoryFilters = [slideshow.categoryFilter];
    return {
      settings: bereinigeExtras(bereinigeEffekte(bereinigeDatenschutz(mergeSettings(configs))), nurStruktur),
      vorhanden: !!configs,
      migrationen,
      standardOffen
    };
  }

  function ladeEinstellungen() {
    return bereinigeEinstellungen(Data.load(meta.slug, 'settings'), Data.load(meta.slug, 'migrationen') || {});
  }

  async function ladeSammlung({ vorhanden, migrationen, standardOffen }, nochAktuell) {
    sicherung.entsperren();
    speicher.abmelden();
    try {
      const { records, verschoben, migrationGeschrieben } = await speicher.lade({ standard: standardOffen });
      if (!nochAktuell()) return false;
      records.forEach(e => {
        clearObjectURL(e);
        e.src = e.selected && !privacy.sperre(e.category || FALLBACK_CATEGORY) ? ensureObjectURL(e) : null;
      });
      runtime._cachedImages = records;
      if (verschoben) console.log('[DynamicBackgrounds] ' + verschoben + ' image(s) moved from "' + LEGACY_FALLBACK_CATEGORY + '" to "' + FALLBACK_CATEGORY + '".');
      // Merker immer setzen, die Umstellung darf nie ein zweites Mal laufen.
      if (standardOffen) {
        Data.save(meta.slug, 'migrationen', { ...migrationen, standardKategorie: true });
        if (vorhanden) Data.save(meta.slug, 'settings', { ...runtime.settings });
        if (!migrationGeschrieben) speicher.schreiben(() => runtime._cachedImages);
      }
      sicherung.beimStart();
      return true;
    } catch (err) {
      if (nochAktuell()) speicher.meldeLadefehler(err);
      return false;
    }
  }

  function gibBildadressenFrei() {
    accentCache.clear();
    letzteAccentQuelle = null;
    quellenNetz.gibAlleFrei();
    runtime._cachedImages?.forEach(e => { releaseSlideSrc(e); clearObjectURL(e); });
    runtime._cachedImages = null;
    abgeloesteQuellen.forEach(url => URL.revokeObjectURL(url));
    abgeloesteQuellen.clear();
  }

  function readZipEntries(bytes) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const decoder = new TextDecoder();

    let end = -1;
    for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 22 - 65535); i--) {
      if (view.getUint32(i, true) === 0x06054b50) { end = i; break; }
    }
    if (end < 0) throw new Error('This is not a valid ZIP file');
    const count = view.getUint16(end + 10, true);
    const dirOffset = view.getUint32(end + 16, true);
    if (count === 0xFFFF || dirOffset === 0xFFFFFFFF) throw new Error('ZIP64 archives are not supported');

    const entries = [];
    let total = 0;
    let pos = dirOffset;
    for (let n = 0; n < count; n++) {
      if (pos + 46 > bytes.length || view.getUint32(pos, true) !== 0x02014b50) throw new Error('The ZIP file is damaged');
      const flags = view.getUint16(pos + 8, true);
      const method = view.getUint16(pos + 10, true);
      const compSize = view.getUint32(pos + 20, true);
      const size = view.getUint32(pos + 24, true);
      const nameLen = view.getUint16(pos + 28, true);
      const extraLen = view.getUint16(pos + 30, true);
      const commentLen = view.getUint16(pos + 32, true);
      const localOffset = view.getUint32(pos + 42, true);
      const name = decoder.decode(bytes.subarray(pos + 46, pos + 46 + nameLen));
      pos += 46 + nameLen + extraLen + commentLen;

      if (name.endsWith('/')) continue;
      total += size;
      if (total > ZIP_MAX_TOTAL_BYTES) throw new Error('The ZIP file claims to contain more than ' + (ZIP_MAX_TOTAL_BYTES / 1024 ** 3) + ' GB of data, so it is not imported');
      entries.push({
        name, method, size, encrypted: (flags & 1) === 1,
        read: async () => {
          if (size > ZIP_MAX_ENTRY_BYTES) throw new Error('"' + name + '" is larger than ' + (ZIP_MAX_ENTRY_BYTES / 1024 ** 2) + ' MB and is skipped');
          if (view.getUint32(localOffset, true) !== 0x04034b50) throw new Error('The ZIP file is damaged');
          const start = localOffset + 30 + view.getUint16(localOffset + 26, true) + view.getUint16(localOffset + 28, true);
          const raw = bytes.subarray(start, start + compSize);
          if (method === 0) {
            if (raw.length !== size) throw new Error('"' + name + '" does not match its stated size');
            return raw;
          }
          if (method !== 8) throw new Error('Unsupported compression method ' + method);
          // Streamen und abbrechen, arrayBuffer() würde erst alles entpacken.
          const reader = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
          const out = new Uint8Array(size);
          let got = 0;
          for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            if (got + value.length > size) {
              await reader.cancel();
              throw new Error('"' + name + '" contains more data than it states');
            }
            out.set(value, got);
            got += value.length;
          }
          if (got !== size) throw new Error('"' + name + '" does not match its stated size');
          return out;
        }
      });
    }
    return entries;
  }

  const GLITCH_BURST_MS = 450;
  const GLITCH_BASE_PERIOD_MS = 6000;

  function updateGlitchKeyframes(speed) {
    const periodMs = GLITCH_BASE_PERIOD_MS * (100 / (speed || 100));
    const burstPct = Math.min(60, Math.max(0.2, (GLITCH_BURST_MS / periodMs) * 100));
    const start = 100 - burstPct;
    const at = fraction => (start + burstPct * fraction).toFixed(3);

    DOM.addStyle(meta.slug + '-glitch', `
@keyframes bm-glitch {
  0%, ${start.toFixed(3)}% { transform: none; filter: none; }
  ${at(0.15)}% { transform: translate3d(-7px, 0, 0); filter: saturate(1.5) hue-rotate(8deg); }
  ${at(0.45)}% { transform: translate3d(6px, -2px, 0); filter: saturate(0.7); }
  ${at(0.70)}% { transform: translate3d(-3px, 1px, 0); filter: none; }
  ${at(1)}%, 100% { transform: none; filter: none; }
}`);
  }

  function applyAmbientSpeed(speed) {
    const value = speed || 100;
    backgroundLayer.bgContainer()?.style.setProperty('--dynbg-ambient-factor', String(100 / value));
    updateGlitchKeyframes(value);
  }

