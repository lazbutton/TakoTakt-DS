// Une fausse entrée dans la page, qui répond comme le moteur (les messages 57230 à 57245) : on y débranche la carte, et le temps
// n'y passe que quand on le dit. « entree » : où la page la montre.

// prettier-ignore
/** Une carte d'un seul son, un coup à chaque noire. « window.carte » : passer(s), debrancher(), et sa force. */
export const fausseCarte = (entree: string): string => `(() => {
  const m = ${entree}.m, envoyer = m.envoyer.bind(m);
  const dire = (...l) => m.recevoir(l);
  const F = 48000;
  const c = (window.carte = { force: 0.25, duree: 0, s: 0, jeton: -1, attend: false, ouverte: false,
    liste: [{ id: 'a', nom: 'Microphone', canaux: 1, frequences: [F] }, { id: 'b', nom: 'Desk 2 in', canaux: 2, frequences: [F] }],
    suite: (etat) => ({ type: 'entree_suite', jeton: c.jeton, etat, reste: 2, secondes: c.s, duree: c.duree }),
    ferme: (pourquoi) => { c.ouverte = false; return { type: 'entree_ouverte', ouverte: 0, pourquoi, id: '', nom: '', frequence: 0, canaux: 0, retard: 0, texte: '' }; },
    passer(s) { c.attend = false; c.s = c.duree > 0 ? Math.min(c.s + s, c.duree) : c.s + s;
      dire({ type: 'entree_niveau', gauche: c.force, droite: c.force }, c.suite(1));
      if (c.duree > 0 && c.s >= c.duree) c.finir(); },
    finir() { if (c.jeton < 0) return; const n = Math.round(c.s * F), o = new Uint8Array(3 * n), v = new DataView(o.buffer);
      for (let i = 0; i < n; i++) { const t = (i % (F / 2)) / F, x = Math.round(c.force * Math.sin(2 * Math.PI * 220 * t) * Math.exp(-9 * t) * 8388607);
        v.setUint16(3 * i, x & 65535, true); v.setUint8(3 * i + 2, (x >> 16) & 255); }
      const jeton = c.jeton, compte = c.duree > 0 && c.s >= c.duree ? c.mesures : 0;
      dire(c.suite(2), { type: 'entree_prise', jeton, canaux: 1, frequence: F, trames: n, mesures: compte, tempo: 120, noire: 0, crete: c.force });
      c.jeton = -1;
      for (let i = 0; i < o.length; i += 65536) dire({ type: 'entree_prise_son', jeton, octets: o.slice(i, i + 65536) }); },
    debrancher() { c.finir(); c.liste.pop(); dire(c.ferme(3)); } });
  m.envoyer = (...l) => envoyer(...l.filter((x) => {
    if (!x.type.startsWith('entree')) return true;
    queueMicrotask(() => {
      if (x.type === 'entrees_lire') dire({ type: 'entrees', liste: [...c.liste], id: 'a' });
      else if (x.type === 'entree_ouvrir') { c.ouverte = true; const e = c.liste.find((y) => y.id === x.id) ?? c.liste[0]; dire({ ...c.ferme(0), ouverte: 1, id: e.id, nom: e.nom, frequence: F, canaux: 1, retard: 12 }); c.ouverte = true; }
      else if (x.type === 'entree_fermer') { c.finir(); dire(c.ferme(0)); }
      else if (x.type === 'entree_prendre') { c.jeton = x.jeton; c.mesures = x.mesures; c.duree = x.mesures * 2; c.s = 0; c.attend = x.depart > 0; dire(c.suite(c.attend ? 0 : 1)); }
      else if (x.type === 'entree_arreter') { if (c.attend) { dire(c.suite(3)); c.jeton = -1; } else c.finir(); }
    });
    return false;
  })) || true;
})()`;
