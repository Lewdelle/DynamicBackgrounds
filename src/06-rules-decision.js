const ZEIT_MAX = 4;
const SERVER_WARTE_MS = 300;
const istServerId = id => typeof id === 'string' && /^\d{1,25}$/.test(id);

function leseUhrzeit(text) {
  const teile = /^\s*(\d{1,2})(?::?(\d{2}))?\s*$/.exec(String(text ?? ''));
  if (!teile || Number(teile[1]) > 23 || Number(teile[2] || 0) > 59) return null;
  return teile[1].padStart(2, '0') + ':' + (teile[2] || '00');
}

const minutenVon = ab => Number(ab.slice(0, 2)) * 60 + Number(ab.slice(3));

function bereinigeZiel(ziel, standardOffen) {
  const art = ziel?.art, ref = ziel?.ref;
  if (art === 'kategorie' && typeof ref === 'string' && ref.trim()) {
    return { art, ref: standardOffen && ref === LEGACY_FALLBACK_CATEGORY ? FALLBACK_CATEGORY : ref };
  }
  return (art === 'profil' || art === 'bild') && istBildUid(ref) ? { art, ref } : null;
}

function bereinigeRegeln(roh, standardOffen = false) {
  const regeln = { v: 1, zeit: { an: false, liste: [] }, server: { an: false, liste: {} } };
  if (roh?.v !== 1) return regeln;
  const zeiten = new Set();
  for (const regel of Array.isArray(roh.zeit?.liste) ? roh.zeit.liste : []) {
    const ab = typeof regel?.ab === 'string' ? leseUhrzeit(regel.ab) : null;
    const ziel = bereinigeZiel(regel?.ziel, standardOffen);
    if (!ab || !ziel || zeiten.has(ab) || zeiten.size === ZEIT_MAX) continue;
    zeiten.add(ab);
    regeln.zeit.liste.push({ ab, ziel });
  }
  regeln.zeit.liste.sort((a, b) => minutenVon(a.ab) - minutenVon(b.ab));
  regeln.zeit.an = roh.zeit?.an === true;
  const server = roh.server?.liste;
  for (const [id, roherWert] of Object.entries(server && !Array.isArray(server) ? server : {})) {
    const ziel = bereinigeZiel(roherWert, standardOffen);
    if (ziel && istServerId(id)) regeln.server.liste[id] = ziel;
  }
  regeln.server.an = roh.server?.an === true;
  return regeln;
}

// 'ok', 'weg' (deleted or empty) or 'verborgen' (hidden by privacy).
function zielZustand(ziel, { bilder, profile, gesperrt }) {
  if (ziel.art === 'profil') return profile?.liste?.some(p => p.uid === ziel.ref) ? 'ok' : 'weg';
  if (ziel.art === 'kategorie') {
    if (gesperrt?.(ziel.ref)) return 'verborgen';
    return bilder?.some(bild => bildKategorie(bild) === ziel.ref) ? 'ok' : 'weg';
  }
  const bild = bilder?.find(b => b.uid === ziel.ref);
  if (!bild) return 'weg';
  return gesperrt?.(bildKategorie(bild)) ? 'verborgen' : 'ok';
}

function entscheide({ jetzt, serverId, regeln, bilder, profile, gesperrt }) {
  const nutzbar = ziel => zielZustand(ziel, { bilder, profile, gesperrt }) === 'ok';
  const server = regeln?.server?.an && serverId ? regeln.server.liste[serverId] : null;
  if (server && nutzbar(server)) {
    return { schluessel: ['server', serverId, server.art, server.ref].join('|'), art: 'server', ziel: server, grund: { serverId } };
  }
  const liste = regeln?.zeit?.an ? regeln.zeit.liste.filter(regel => nutzbar(regel.ziel)) : [];
  if (liste.length) {
    const minute = jetzt.getHours() * 60 + jetzt.getMinutes();
    let i = liste.findLastIndex(regel => minutenVon(regel.ab) <= minute);
    if (i < 0) i = liste.length - 1;
    const { ab, ziel } = liste[i];
    const bis = liste.length > 1 ? liste[(i + 1) % liste.length].ab : null;
    return { schluessel: ['zeit', ab, ziel.art, ziel.ref].join('|'), art: 'zeit', ziel, grund: { ab, bis } };
  }
  return { schluessel: 'normal', art: 'normal', ziel: null, grund: null };
}

const zeitpunkte = (jetzt, regeln, versatz) => (regeln?.zeit?.an ? regeln.zeit.liste : []).map(({ ab }) => {
  const punkt = new Date(jetzt);
  punkt.setHours(Number(ab.slice(0, 2)), Number(ab.slice(3)), 0, 0);
  if (versatz < 0 ? punkt > jetzt : punkt <= jetzt) punkt.setDate(punkt.getDate() + versatz);
  return punkt.getTime();
});
const letzteGrenze = (jetzt, regeln) => Math.max(0, ...zeitpunkte(jetzt, regeln, -1));
const naechsteGrenze = (jetzt, regeln) => Math.min(Infinity, ...zeitpunkte(jetzt, regeln, 1));

