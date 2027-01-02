  function gildenStore() {
    try {
      const store = Webpack.getStore?.('GuildStore');
      return typeof store?.getGuild === 'function' && typeof store.getGuilds === 'function' ? store : null;
    } catch (error) {
      console.error('[DynamicBackgrounds] Reading the server list failed:', error);
      return null;
    }
  }

  function serverAus(guild) {
    const id = guild?.id, name = guild?.name;
    if (!istServerId(id) || typeof name !== 'string' || !name) return null;
    let bild = null;
    try {
      bild = guild.getIconURL?.(80, false)
        || (typeof guild.icon === 'string' ? `https://cdn.discordapp.com/icons/${id}/${encodeURIComponent(guild.icon)}.png?size=80` : null);
    } catch (error) {
      console.error('[DynamicBackgrounds] Reading a server icon failed:', error);
    }
    return { id, name, bild: typeof bild === 'string' && /^https:\/\/[^"\\\s]+$/.test(bild) ? bild : null };
  }

  const serverInfo = id => serverAus(gildenStore()?.getGuild(id));

  // null: Discord offers no list. Empty: it has not loaded yet.
  function alleServer() {
    const store = gildenStore();
    return store ? Object.values(store.getGuilds() || {}).map(serverAus).filter(Boolean).sort((a, b) => a.name.localeCompare(b.name)) : null;
  }

  // The first assignment switches server rules on, removing the last one switches them off.
  function mitServerZiel({ an, liste }, id, ziel) {
    const neu = { ...liste };
    if (ziel) neu[id] = ziel;
    else delete neu[id];
    const anzahl = Object.keys(neu).length;
    return { an: Object.keys(liste).length ? an && anzahl > 0 : anzahl > 0, liste: neu };
  }

