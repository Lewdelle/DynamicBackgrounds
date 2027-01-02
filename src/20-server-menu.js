  const serverMenue = (() => {
    const GRUPPE = 'DynamicBackgrounds-server';
    let entfernen = null, knoten = null, wurzel = null;

    const haken = ({ className }) => jsx('svg', { className, width: 16, height: 16, viewBox: '0 0 24 24', fill: 'currentColor', 'aria-label': 'Selected', role: 'img' },
      jsx('path', { d: 'M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z' }));

    function schliesse() {
      wurzel?.unmount();
      knoten?.remove();
      wurzel = knoten = null;
    }

    function weise(server, ziel) {
      const neu = mitServerZiel(steuerung.regeln().server, server.id, ziel);
      if (!steuerung.speichere({ ...steuerung.regeln(), server: neu })) {
        UI.showToast(`Couldn’t save the server rule for ${server.name}.`, { type: 'error' });
        return;
      }
      if (!ziel) UI.showToast(`Removed the rule for ${server.name}.`, { type: 'success' });
      else if (!neu.an) UI.showToast(`Saved for ${server.name}. Server rules are switched off.`, { type: 'warning' });
      else UI.showToast(`${server.name} now shows ${zielName(ziel, runtime._cachedImages || [])}.`, { type: 'success' });
    }

    function waehleBild(server) {
      schliesse();
      knoten = document.createElement('div');
      document.body.appendChild(knoten);
      wurzel = BdApi.ReactDOM.createRoot(knoten);
      const images = runtime._cachedImages || [];
      const alt = steuerung.regeln().server.liste[server.id];
      wurzel.render(jsx(ErrorBoundary, null, jsx(TargetPicker, {
        titel: `On ${server.name}, show…`, ziel: alt?.art === 'bild' ? alt : null, start: 'bild', eigenstaendig: true,
        images, categories: [...new Set(images.map(bildKategorie))].sort(vergleicheKategorien),
        onPick: ziel => { schliesse(); weise(server, ziel); },
        onClose: schliesse
      })));
    }

    function eintraege(server) {
      const regel = steuerung.regeln().server.liste[server.id];
      const punkt = (id, label, art, ref) => ({
        type: 'text', id, label, icon: regel?.art === art && regel.ref === ref ? haken : undefined,
        action: () => weise(server, { art, ref })
      });
      const bilder = (runtime._cachedImages || []).filter(bild => !privacy.sperre(bildKategorie(bild)));
      const kategorien = [...new Set(bilder.map(bildKategorie))].sort(vergleicheKategorien);
      return [
        {
          type: 'submenu', id: `${GRUPPE}-profile`, label: 'Profile',
          items: runtime.profile.liste.map(p => punkt(`${GRUPPE}-profile-${p.uid}`, p.name, 'profil', p.uid))
        },
        {
          type: 'submenu', id: `${GRUPPE}-category`, label: 'Category', disabled: !kategorien.length,
          items: kategorien.map((name, i) => punkt(`${GRUPPE}-category-${i}`, name, 'kategorie', name))
        },
        {
          type: 'text', id: `${GRUPPE}-image`, label: 'Choose image…', disabled: !bilder.length,
          icon: regel?.art === 'bild' ? haken : undefined, action: () => waehleBild(server)
        },
        ...(regel ? [
          { type: 'separator' },
          { type: 'text', id: `${GRUPPE}-remove`, label: 'Remove rule', danger: true, action: () => weise(server, null) }
        ] : [])
      ];
    }

    // Discord runs this several times per right-click, and a failure must not take its menu down.
    function patch(tree, props) {
      try {
        const id = props?.guild?.id;
        const items = tree?.props?.children;
        if (!istServerId(id) || !Array.isArray(items) || items.some(item => item?.key === GRUPPE)) return;
        const server = { id, name: typeof props.guild.name === 'string' && props.guild.name || 'this server' };
        items.splice(Math.min(2, items.length), 0, jsx(ContextMenu.Group, { key: GRUPPE }, ContextMenu.buildItem({
          type: 'submenu', id: GRUPPE, label: 'Dynamic Background', items: eintraege(server)
        })));
      } catch (error) {
        console.error('[DynamicBackgrounds] Extending the server menu failed:', error);
      }
    }

    return {
      enable() {
        entfernen ||= ContextMenu.patch('guild-context', patch);
      },
      disable() {
        entfernen?.();
        entfernen = null;
        schliesse();
      }
    };
  })();

