// Juger l'iPhone debout à toutes ses tailles (S541) : ouvre une à une ses pages et ses feuilles, et relève, dans la page, ce
// qui se coupe, ce qui se chevauche, ce qui sort de l'écran et ce qu'un doigt manquerait.
import { appliquer, attraper, auMorceau, versBase64, type Boucle, type Operation, type Projet } from '../../src/modele';
import { ETAT, type BrasOuverts, type IPhone } from './bras';
import { laDemoReprise } from './parcours';

/** Les six tailles d'iPhone, et ce que chacun garde en haut et en bas. */
export const TAILLES = {
  '375x667': { l: 375, h: 667, haut: 20, bas: 0 },
  '375x812': { l: 375, h: 812, haut: 50, bas: 34 },
  '393x852': { l: 393, h: 852, haut: 59, bas: 34 },
  '402x874': { l: 402, h: 874, haut: 62, bas: 34 },
  '430x932': { l: 430, h: 932, haut: 59, bas: 34 },
  '440x956': { l: 440, h: 956, haut: 62, bas: 34 },
} as const satisfies Record<string, IPhone>;

const faire = (p: Projet, ...l: readonly Operation[]): Projet => l.reduce((q, o) => appliquer(q, o).projet, p);
const silence = (): Boucle => ({
  mesures: 2,
  mesure: 0,
  tempo: 120,
  frequence: 48_000,
  canaux: 2,
  gain: 0,
  tranches: Array.from({ length: 8 }, () => versBase64(new Uint8Array(4 * 24_048))),
});
/** Huit bras, des six sortes, et huit scènes : l'écran le plus plein. */
export function plein(): Projet {
  let p = laDemoReprise();
  for (const sorte of ['melodie', 'basse'] as const) p = faire(p, { op: 'ajouter_piste', sorte });
  p = faire(p, attraper(p, silence()), { op: 'nommer', cible: { quoi: 'piste', tranche: 3 }, nom: 'Contrechant doux' });
  return faire(
    p,
    { op: 'regler', adresse: auMorceau('morceau.nb_scenes'), valeur: 8 },
    { op: 'nommer', cible: { quoi: 'scene', rang: 1 }, nom: 'Second breakdown' },
  );
}
/** Un seul bras, une seule scène. */
export const vide = (): Projet => {
  const p = laDemoReprise();
  return faire(p, ...p.places.slice(1).map((tranche): Operation => ({ op: 'retirer_piste', tranche })), {
    op: 'regler',
    adresse: auMorceau('morceau.nb_scenes'),
    valeur: 1,
  });
};

export interface Jugement {
  readonly ou: string;
  readonly quoi: 'coupé' | 'mots' | 'cibles' | 'dehors' | 'cadres' | 'erreur';
  readonly dit: string;
}
export interface Petite {
  readonly ou: string;
  readonly nom: string;
  readonly l: number;
  readonly h: number;
}
export interface Releve {
  readonly ecrans: string[];
  readonly fautes: Jugement[];
  readonly petites: Petite[];
}

/** Pose dans la page de quoi juger un écran : « window.juger(ou) », et « window.releve » ;
 * « window.mots » : ce qui est écrit sur le dernier. */
export const poserLeJuge = (b: BrasOuverts, bas: number): Promise<unknown> =>
  b.page(`(async () => {
    const { ecran: e, atelier, bras } = ${ETAT};
    const images = async (n = 3) => { for (let i = 0; i < n; i++) await new Promise((ok) => requestAnimationFrame(ok)); };
    window.images = images;
    window.releve = { ecrans: [], fautes: [], petites: [] };
    // Chaque mot de l'interface, à sa place à l'écran, avec la bande où il s'est écrit : elle coupe ce qui en sort.
    let mots = [], bande = null, noter = false;
    const T = e.toile, proto = Object.getPrototypeOf(T.crayon), finir = proto.finir, faireBande = T.bande.bind(T);
    T.bande = (y, h, faire) => { bande = [y, h]; mots = mots.filter((m) => m.bande?.[0] !== y); // Redessinée, elle repart de rien.
      try { faireBande(y, h, faire); } finally { bande = null; } };
    proto.finir = function () {
      if (noter && this === T.crayon) for (const m of this.textes ?? [])
        if (m.s.trim() !== '') mots.push({ s: m.s, x: this.ox + m.x * this.z, y: this.oy + m.y * this.z, l: m.l * this.z, h: m.h * this.z, bande });
      return finir.apply(this, arguments);
    };
    const croise = (a, b) => [Math.min(a.x + a.l, b.x + b.l) - Math.max(a.x, b.x), Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)];
    window.juger = async (ou) => {
      const dire = (quoi, dit) => window.releve.fautes.push({ ou, quoi, dit });
      await images();
      mots = []; noter = true; T.cadres = 0;
      for (const x of e.bandes) x.sale = true;
      e.salir(); await images();
      noter = false;
      window.releve.ecrans.push(ou);
      const l = mots;
      window.mots = l.map((m) => m.s);
      for (const m of l) {
        if (m.x < 0 || m.x + m.l > 256) dire('coupé', m.s + ' : ' + m.x.toFixed(1) + ' à ' + (m.x + m.l).toFixed(1));
        if (m.bande && (m.y < m.bande[0] - 0.3 || m.y + m.h > m.bande[0] + m.bande[1] + 0.3)) dire('coupé', m.s + ' par sa bande');
      }
      for (let i = 0; i < l.length; i++) for (let k = 0; k < i; k++) {
        const [dx, dy] = croise(l[i], l[k]);
        if (dx > 0.3 && dy > 0.3) dire('mots', l[k].s + ' et ' + l[i].s);
      }
      const p = e.place, C = e.cibles, H = innerHeight - ${bas};
      for (const q of C) {
        const [x, y, L, h] = [(q.x + p.x0) * p.s, (q.y + p.y0) * p.s, q.l * p.s, q.h * p.s];
        if (x < -0.5 || y < 0 || x + L > innerWidth + 0.5 || y + h > H + 0.5) dire('dehors', q.nom);
        if (Math.min(L, h) < 43.5) window.releve.petites.push({ ou, nom: q.nom, l: L, h });
      }
      for (let i = 0; i < C.length; i++) for (let k = 0; k < i; k++) {
        const [dx, dy] = croise(C[i], C[k]);
        // Une touche noire est posée sur ses blanches, exprès.
        if (dx > 0.5 && dy > 0.5 && !(C[i].nom.startsWith('touche') && C[k].nom.startsWith('touche'))) dire('cibles', C[k].nom + ' et ' + C[i].nom);
      }
    };
    // Un toucher, sur la cible de ce nom ; faux : elle n'y est pas.
    window.taper = async (nom) => {
      const q = e.cibles.findLast((c) => c.nom === nom); if (!q) return false;
      e.doigts.poser(77, q.x + q.l / 2, q.y + q.h / 2); e.doigts.lever(77); await images(); return true;
    };
  })()`);

/** Passe par tous les écrans, et rend ce qu'on y a relevé. */
export const toutVoir = (b: BrasOuverts): Promise<Releve> =>
  b.page<Releve>(`(async () => {
    const { atelier, bras, ici, etabli } = ${ETAT}, { juger, taper, images } = window;
    const aller = async (o) => { bras.fermer(); bras.aller(o); await images(); };
    const essayer = async (ou, faire) => { try { await faire(); } catch (x) { window.releve.fautes.push({ ou, quoi: 'erreur', dit: String(x) }); } };
    const cibles = (debut) => ${ETAT}.ecran.cibles.map((q) => q.nom).filter((n) => n.startsWith(debut));
    const sortes = atelier.places.map((t, i) => [t, i + 1]);
    await aller('tracks'); await juger('TRACKS');
    for (const [t, i] of sortes) await essayer('STEPS ' + i, async () => {
      bras.choisir(t); await aller('steps'); await juger('STEPS, bras ' + i);
      if (await taper('IDEA')) { if (cibles('KEEP').length) { await juger('STEPS, IDEA, bras ' + i); await taper('BACK'); } }
      if (cibles('pas ').length) { ici.tenir?.(2); await juger('STEPS, un pas, bras ' + i); ici.lacher?.(); }
      await aller('sound'); await juger('SOUND, bras ' + i);
      for (const g of cibles('groupe ')) {
        await taper(g);
        for (let p = 0; p < 4; p++) { await juger('SOUND, ' + g + ' ' + (p + 1) + ', bras ' + i); await taper(g); }
      }
      if (await taper('groupe fx')) { await taper('effet 8'); await juger('SOUND, fx, une place vide, bras ' + i); }
      for (const f of ['type', 'neuf', 'sons', 'effets', 'fichiers', 'enregistrer']) { bras.ouvrir(f); await images(); await juger('feuille ' + f + ', bras ' + i); bras.fermer(); }
    });
    bras.choisir(atelier.places[0]);
    await aller('chords'); await juger('CHORDS');
    await taper('degré 4'); await juger('CHORDS, un degré posé');
    for (let k = 0; k < 13; k++) await taper('un accord de plus');
    await juger('CHORDS, seize accords');
    await aller('scenes'); await juger('SCENES');
    for (const s of ['case 1.1', 'scène 1']) if (cibles(s).length) { const q = ${ETAT}.ecran.cibles.find((c) => c.nom === s); q.long?.(); await images(); await juger('feuille scène, ' + s); bras.fermer(); }
    await aller('touch');
    for (const g of ['FILTER', 'ECHO', 'CRUSH', 'SPACE']) { await taper('geste ' + g); await juger('TOUCH, ' + g); }
    await aller('mix'); await juger('MIX');
    await taper('MASTER'); await juger('MASTER');
    await taper('réglage niveau general'); await juger('MASTER, VOLUME');
    for (const s of ['echo', 'reverbe']) { await taper('sortie ' + s); await juger('MASTER, ' + s); }
    await taper('effet 1'); await taper('effet 1'); await juger('MASTER, la liste des effets'); await taper('fini');
    await aller('view'); await juger('VIEW');
    etabli.ouvrir('panne'); await images(); await juger('feuille panne'); etabli.fermer(); await images();
    // En jouant : une scène et une lettre qui attendent.
    atelier.lire(); await images(20);
    for (const o of ['tracks', 'steps', 'scenes', 'mix']) { await aller(o); if (o === 'scenes') { await taper('scène 2'); await taper('case 1.1'); } await juger(o.toUpperCase() + ', en jouant'); }
    atelier.arreter();
    return window.releve;
  })()`);
