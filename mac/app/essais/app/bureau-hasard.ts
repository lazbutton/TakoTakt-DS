// Des gestes au hasard sur la nouvelle fenêtre, pour chaque page qui s'y pose : essais/app/bureau-<nom>.test.ts.
import { ICI } from './bureau';

/** Des gestes au hasard, dans la page, sur le vrai moteur : cliquer, double-cliquer, tirer, le bouton droit, la molette,
 * les touches, une fenêtre qui change de taille, la souris qu'on lui prend. Après chacun, l'écran se refait. */
export interface Bilan {
  readonly n: number;
  /** Où l'on est passé : le lieu, la feuille, le nombre de bras, ce qu'on y écrit. */
  readonly vues: string[];
  readonly dehors: string[];
  readonly erreurs: string[];
  readonly moteur: string;
  readonly fondus: number;
}
/** « dans » : une zone où revient un geste sur deux ; sans rien, partout pareil. */
export const hasard = (graine: number, combien: number, dans: string | null = null): string => `(async () => {
  const { ecran, atelier, bureau, clavier, compose, ecriture, magasin, poserUnLieu, poserUnPanneau, poserUneBande } = ${ICI};
  let g = ${graine} * 7919 + 13, t = 0;
  // Mulberry32 : l'ancien tirage, trop grand pour un nombre de JavaScript, se répétait au bout de dix mille.
  const al = () => { g = (g + 0x6d2b79f5) | 0; let t = Math.imul(g ^ (g >>> 15), 1 | g); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const erreurs = [], dehors = new Set(), vues = new Set(), gestes = [];
  // Sous « window.laPrise » (une boucle qu'on vient d'attraper), le tirage ne défait pas : il la retirerait, le geste d'après
  // viderait « refaire », et « tout défaire » rendrait le morceau d'avant elle.
  const auFond = () => window.laPrise != null && atelier.aAnnuler === window.laPrise;
  const dire = console.error;
  console.error = (...x) => { erreurs.push(x.map((y) => y?.stack ?? String(y)).join(' ').slice(0, 400)); };
  addEventListener('error', (e) => erreurs.push(String(e.message)));
  addEventListener('unhandledrejection', (e) => erreurs.push(String(e.reason?.stack ?? e.reason).slice(0, 400)));
  // De quoi aller partout : un lieu, un panneau et une bande d'essai, qui se touchent de toutes les façons (LIVE a les siens).
  const zone = (nom, b) => ({ nom, ...b, dessiner(X, l, h) {
    void X.pasEntier;
    X.cible(0, 0, l / 2, h / 2, { nom: nom + ' peinte', suivre: (x, y, d, n) => atelier.regler({ tranche: atelier.piste, rang: 0, id: 'tranche.volume' }, Math.round(-40 + 40 * Math.min(Math.max(x / l, 0), 1)), n), double: () => bureau.ouvrir('type') });
    X.cible(l / 2, 0, l / 2, h / 2, { nom: nom + ' jouée', tenir: (f) => { const n = 60; atelier.jeu.jouer(atelier.piste, n, f); return () => atelier.jeu.relacher(n); } });
    X.cible(0, h / 2, l, h / 2, { nom: nom + ' tirée', molette: true, valeur: () => atelier.valeur({ tranche: atelier.piste, rang: 0, id: 'tranche.pano' }), glisser: (d, v, q) => { bureau.croix = nom; atelier.regler({ tranche: atelier.piste, rang: 0, id: 'tranche.pano' }, Math.round(Math.min(Math.max(v + d, -100), 100)), q.numero); } });
  } });
  poserUnLieu('live', { besoins: () => ({ bras: false, droite: false, bas: 0 }), zones: (b) => [zone('la scène', b)] });
  poserUnPanneau('essai', { zones: (b) => [zone('le panneau', b)] });
  poserUneBande('essai', { zones: (b) => [zone('la bande', b)] });
  const TOUCHES = ['ArrowUp', 'ArrowLeft', 'ArrowRight', 'ArrowDown', 'Backspace', '⌘a', '⌘c', '⌘x', '⌘v', '⌘d', ' ', 'Tab', 'Escape', 'Digit1', 'Digit5', 'KeyA', 'KeyF', 'KeyX', 'KeyZ'];
  const { l, h } = ecran.mesure;
  let n = 0;
  for (; n < ${combien} && erreurs.length === 0; n++) {
    // On reste sur son morceau : la feuille des morceaux en ouvrirait un autre, que défaire ne rendrait pas. L'essai du socle
    // seul y va (« peutPartir »).
    if (window.peutPartir !== true && bureau.feuille === 'songs') bureau.fermer();
    ecran.image();
    t += 40 + al() * 500;
    const C = ecran.cibles, { L, H } = ecran.place;
    if (C.length === 0) erreurs.push('aucune cible');
    const ici = bureau.lieu === 'compose' ? [compose.etage, compose.banque ? 'banque' : '', compose.accord === null ? '' : 'accord'] : [];
    vues.add([bureau.lieu, ...ici, bureau.feuille, atelier.places.length, ecriture.sorte].join(' '));
    const nb = atelier.valeur({ tranche: 255, rang: 0, id: 'morceau.nb_scenes' });
    if (!(compose.section >= 0 && compose.section < nb)) erreurs.push('la section ' + compose.section + ' sur ' + nb);
    for (const q of C) if (!(q.x >= -0.5 && q.y >= -0.5 && q.x + q.l <= L + 0.5 && q.y + q.h <= H + 0.5)) dehors.add(q.nom);
    let q = C[Math.floor(al() * C.length)];
    if (${JSON.stringify(dans)} !== null && al() < 0.5) q = C.find((x) => x.nom === ${JSON.stringify(dans)}) ?? q;
    // Sans cela, il ne resterait bientôt qu'un bras.
    if (q.nom === 'REMOVE' && al() < 0.25) q = C[0];
    if (q.nom === 'défaire' && auFond()) q = C[0];
    gestes.push(n + ' ' + q.nom);
    const [x, y] = [q.x + al() * q.l, q.y + al() * q.h], touches = { maj: al() < 0.2, alt: false, cmd: false };
    ecran.survoler({ x, y });
    const quoi = al();
    if (quoi < 0.08) for (let i = 0; i < 3; i++) ecran.souris.rouler(x, y, 0, (al() - 0.5) * 200, t + i, touches);
    else if (quoi < 0.16) {
      const t0 = TOUCHES[Math.floor(al() * TOUCHES.length)], cmd = t0[0] === '⌘', k = cmd ? t0.slice(1) : t0, e = { metaKey: cmd, key: k, code: k === ' ' ? 'Space' : k, shiftKey: al() < 0.3 };
      const ev = (quoi) => new KeyboardEvent(quoi, e);
      clavier.enfoncer(ev('keydown'));
      if (al() < 0.5) ecran.image();
      clavier.lever(ev('keyup'));
    } else {
      const droit = al() < 0.08, fois = al() < 0.25 ? 2 : 1;
      for (let f = 0; f < fois && !(q.nom === 'défaire' && auFond()); f++) {
        ecran.souris.appuyer(x, y, t + f * 90, touches, droit);
        if (f === fois - 1 && al() < 0.5) for (let k = 0; k < 4; k++) { ecran.souris.bouger((al() * 1.4 - 0.2) * L, (al() * 1.4 - 0.2) * H, touches); if (al() < 0.2) ecran.image(); }
        if (al() < 0.05) ecran.souris.toutLacher(); else ecran.souris.lacher(false);
      }
    }
    if (ecran.souris.tient !== null) erreurs.push('elle tient encore');
    if (atelier.places.length > 0 && !atelier.places.includes(atelier.piste)) erreurs.push('le bras choisi n’existe plus');
    // Ce qu'on fait entendre à l'arrêt dure 260 ms, l'aperçu d'un son qu'on change 700 ; passé cela, plus rien ne sonne.
    if (n % 500 === 499) { await new Promise((ok) => setTimeout(ok, 1000)); if (atelier.jeu.notes.length + atelier.jeu.futs.length !== 0) erreurs.push('une note est restée'); }
    if (bureau.saisie !== null && al() < 0.6) { bureau.ecrire('N ' + n, 1, 2); ecran.image(); if (al() < 0.5) bureau.poserLaSaisie(); else bureau.saisie = null; }
    if (al() < 0.02 && !auFond()) atelier.annuler();
    if (al() < 0.004) { ecran.mesure = al() < 0.5 ? { l: 1180 + al() * 1400, h: 760 + al() * 700 } : { l, h }; }
    if (n % 20 === 0) await new Promise((ok) => setTimeout(ok, 0));
  }
  await new Promise((ok) => setTimeout(ok, 1000));
  if (atelier.jeu.notes.length + atelier.jeu.futs.length !== 0) erreurs.push('une note est restée');
  ecran.mesure = { l, h };
  console.error = dire;
  if (erreurs.length > 0) erreurs.push('les derniers gestes : ' + gestes.slice(-12).join(', '));
  return { n, vues: [...vues], dehors: [...dehors], erreurs, moteur: magasin.moteur.etat, bras: atelier.places.length, fondus: ecran.fondus };
})()`;
