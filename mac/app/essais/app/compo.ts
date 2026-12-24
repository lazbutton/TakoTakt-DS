// De quoi mener la fenêtre à deux modes dans un essai de l'app entière : l'ouvrir devant le vrai moteur (ou le faux)
// avec le morceau des planches de Compo, à la taille qu'on veut, puis la manier avec ce que parcours.ts donne déjà
// (toucher, touche, frapper, regler, lire, sonne, tait, crete, annuler, taille…), qui trouve tout par son aria-label.
// Le mode d'emploi : src/interface/modes/LISEZMOI.md, « Dans un essai ».
import type { Mode } from '../../src/interface/etat/modes.svelte';
import { taille as miseEnPage, type Place, type Taille } from '../../src/interface/modes/taille';
import { MODES_TEXTES } from '../../src/interface/textes/modes';
import type { Projet } from '../../src/modele';
import { morceauCompo } from '../unitaires/compo-morceau';
import { FAUX_MOTEUR } from './lancer';
import { partir, s, type Depart, type Parcours } from './parcours';

export { morceauCompo };

/** Les trois tailles où une fenêtre se photographie : le portable, un écran moyen, le 27 pouces. */
export const PORTABLE = [1440, 900] as const;
export const MOYEN = [1920, 1080] as const;
export const GRAND = [2560, 1440] as const;

/** Ce que la fenêtre dit d'elle. */
export interface Ou {
  mode: string;
  /** Le tiroir déplié, la feuille ouverte : le nom de leur dossier. */
  tiroir: string | null;
  feuille: string | null;
  /** « places » ou « tranches ». */
  bande: string;
  /** Les zones montrées, dans l'ordre, et la place de chacune. */
  zones: Record<string, Place>;
}

export interface Compo extends Parcours {
  /** Passe à ce mode par la barre, et attend qu'il se montre. */
  mode(mode: Mode): Promise<void>;
  /** Donne cette taille à la fenêtre, et attend que la mise en page l'ait suivie ; rend la mise en page attendue. */
  aLaTaille(largeur: number, hauteur: number): Promise<Taille>;
  /** Déplie le tiroir du son ou du mixage (par le menu), ou replie celui qui est ouvert (null), et attend. */
  tiroir(nom: 'son' | 'mixage' | null): Promise<void>;
  /** Vingt relevés neufs : cette piste s'y entend, ou s'y tait ; les huit, les tranches 8 à 10 comprises. */
  entendre(tranche: number, oui: boolean): Promise<void>;
  /** Attend cette feuille, ou aucune. */
  feuille(nom: string | null): Promise<void>;
  ou(): Promise<Ou>;
}

export interface DepartDeCompo extends Omit<Depart, 'projet'> {
  /** Le projet à ouvrir ; sans rien : le morceau des planches. null : le projet neuf de l'app. */
  projet?: Projet | null;
  /** Devant le faux moteur (essais/app/faux-moteur.ts) : il parle le protocole mais ne joue rien. Sans projet. */
  faux?: boolean;
}

/** Ce que la fenêtre dit d'elle, lu dans la page. */
export const OU = `(() => {
  const f = document.querySelector('.fenetre.modes');
  const place = (e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, largeur: r.width, hauteur: r.height }; };
  return {
    mode: f.dataset.mode,
    bande: f.dataset.bande,
    tiroir: document.querySelector('section[data-tiroir]')?.dataset.tiroir ?? null,
    feuille: document.querySelector('[data-feuille]')?.dataset.feuille ?? null,
    zones: Object.fromEntries([...document.querySelectorAll('section[data-zone]')].map((z) => [z.dataset.zone, place(z)])),
  };
})()`;

/** Les gestes de la fenêtre à deux modes, sur un parcours déjà parti et déjà dans cette fenêtre. */
export function enCompo(p: Parcours): Compo {
  const c: Compo = {
    ...p,
    mode: async (mode) => {
      const nom = MODES_TEXTES.modes.noms[mode];
      await p.app.page(
        `[...document.querySelectorAll('header [role=radiogroup] [role=radio]')].find((b) => b.innerText.trim().toLowerCase() === ${s(nom.toLowerCase())}).click()`,
      );
      await p.attendre(`le mode ${mode}`, `document.querySelector('.fenetre.modes').dataset.mode === ${s(mode)}`);
    },
    aLaTaille: async (largeur, hauteur) => {
      await p.taille(largeur, hauteur);
      const t = miseEnPage(largeur, hauteur);
      const pistes = t.zones.pistes;
      await p.attendre(
        `la mise en page de ${largeur} × ${hauteur}`,
        `((r) => r.x === ${pistes.x} && r.y === ${pistes.y} && r.width === ${pistes.largeur} && r.height === ${pistes.hauteur})(document.querySelector('section[data-zone="pistes"]').getBoundingClientRect())`,
      );
      return t;
    },
    tiroir: async (nom) => {
      // Tant que rien à l'écran ne les ouvre (« Sculpter », « Mixage » viennent avec leurs zones), le menu le fait.
      if (nom === null) {
        if ((await c.ou()).tiroir !== null) await p.touche('Escape');
        await p.attendre('aucun tiroir', `document.querySelector('section[data-tiroir]') === null`);
        return;
      }
      const commande = { son: 'sculpter', mixage: 'mixer' }[nom];
      if (commande === undefined) throw new Error(`le tiroir « ${nom} » s'ouvre par ce qui l'ouvre à l'écran`);
      await p.app.demander({ faire: 'menu', id: commande });
      await p.attendre(`le tiroir ${nom}`, `document.querySelector('section[data-tiroir=${s(nom)}]') !== null`);
    },
    entendre: async (tranche, oui) => {
      await p.oublier();
      await (oui ? p.sonne(tranche, 20) : p.tait(tranche, 20));
    },
    feuille: async (nom) =>
      void (await p.attendre(
        `la feuille ${nom}`,
        `(document.querySelector('[data-feuille]')?.dataset.feuille ?? null) === ${s(nom)}`,
      )),
    ou: () => p.app.page(OU),
  };
  return c;
}

/** L'app telle qu'elle s'ouvre sans projet, dans cette fenêtre : au départ. */
export async function auDepartDeCompo(nom: string, depart: Omit<Depart, 'projet'> = {}): Promise<Compo> {
  const c = enCompo(await partir(nom, depart));
  await c.feuille('depart');
  if (!(await c.app.page(`document.querySelector('.fenetre.modes') !== null`)))
    await c.app.demander({ faire: 'menu', id: 'fenetre' });
  await c.attendre('la fenêtre à deux modes', `document.querySelector('.fenetre.modes') !== null`);
  await c.feuille('depart');
  return c;
}

/**
 * Ouvre l'app dans la fenêtre à deux modes, avec son projet, à cette taille (sans rien : 1440 × 900). Elle y passe
 * comme on le fait à la main : par le menu Présentation.
 */
export async function ouvrirCompo(
  nom: string,
  taille: readonly [number, number] = PORTABLE,
  depart: DepartDeCompo = {},
): Promise<Compo> {
  const { projet, faux = false, env, ...reste } = depart;
  const aOuvrir = faux || projet === null ? undefined : (projet ?? morceauCompo());
  const p = await partir(nom, {
    ...reste,
    ...(aOuvrir === undefined ? {} : { projet: aOuvrir }),
    env: { ...(faux ? { ATELIER_MOTEUR: FAUX_MOTEUR } : {}), ...env },
  });
  // Sans projet, le départ s'ouvre au lancement : Échap revient à celui de l'app.
  if (aOuvrir === undefined && (await p.app.page(`document.querySelector('[data-feuille="depart"]') !== null`)))
    await p.touche('Escape', {}, '[data-feuille]');
  await p.attendre('aucune feuille', `document.querySelector('[data-feuille]') === null`);
  await p.app.demander({ faire: 'menu', id: 'fenetre' });
  await p.attendre('la fenêtre à deux modes', `document.querySelector('.fenetre.modes') !== null`);
  const c = enCompo(p);
  if (taille[0] !== PORTABLE[0] || taille[1] !== PORTABLE[1]) await c.aLaTaille(taille[0], taille[1]);
  return c;
}

/** Ce qui se touche et qu'on ne peut pas atteindre : hors de la fenêtre, ou sous autre chose. L'annonce ne compte pas. */
export const HORS_D_ATTEINTE = `[...document.querySelectorAll('button, [role=button], [role=slider], [role=radio], input')]
  .filter((e) => e.checkVisibility({ opacityProperty: true }) && e.closest('[inert]') === null && e.closest('.annonce, .annonces') === null)
  .filter((e) => {
    const r = e.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return false;
    if (r.left < -0.5 || r.top < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) return true;
    const vu = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    return !(e.contains(vu) || vu?.contains(e)) && vu?.closest('.annonce, .annonces') == null;
  }).map((e) => e.getAttribute('aria-label') ?? e.innerText)`;

/** Un WAV exporté, tel qu'on l'entend : sa durée, et sa plus haute crête en dBFS. */
export function lireWav(octets: Buffer): { secondes: number; crete: number } {
  let forme = { codage: 0, canaux: 0, hz: 0, bits: 0 };
  for (let i = 12; i + 8 <= octets.length;) {
    const [nom, taille] = [octets.toString('latin1', i, i + 4), octets.readUInt32LE(i + 4)];
    const la = i + 8;
    if (nom === 'fmt ')
      forme = {
        codage: octets.readUInt16LE(la),
        canaux: octets.readUInt16LE(la + 2),
        hz: octets.readUInt32LE(la + 4),
        bits: octets.readUInt16LE(la + 14),
      };
    if (nom === 'data') {
      const { codage, canaux, hz, bits } = forme;
      const n = bits / 8;
      let haut = 0;
      for (let o = la; o + n <= la + taille; o += n)
        haut = Math.max(
          haut,
          Math.abs(codage === 3 ? octets.readFloatLE(o) : octets.readIntLE(o, n) / 2 ** (bits - 1)),
        );
      return { secondes: taille / n / canaux / hz, crete: 20 * Math.log10(haut + 1e-12) };
    }
    i = la + taille + (taille % 2);
  }
  throw new Error('pas de son dans ce fichier');
}
