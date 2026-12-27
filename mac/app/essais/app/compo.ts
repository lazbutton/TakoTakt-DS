// De quoi mener la fenêtre dans un essai de l'app entière : l'ouvrir devant le vrai moteur (ou le faux)
// avec le morceau des planches de Compo, à la taille qu'on veut, puis la manier avec ce que parcours.ts donne déjà
// (toucher, touche, frapper, regler, lire, sonne, tait, crete, annuler, taille…), qui trouve tout par son aria-label.
// Le mode d'emploi : src/interface/modes/LISEZMOI.md, « Dans un essai ».
import { CLE_EXPERT, type Mode } from '../../src/interface/etat/modes.svelte';
import { taille as miseEnPage, type Place, type Taille } from '../../src/interface/modes/taille';
import { COMPO_GRILLE } from '../../src/interface/textes/compo-grille';
import { FUTS_LIVE } from '../../src/interface/textes/futs-live';
import { FUTS_MIXAGE } from '../../src/interface/textes/futs-mixage';
import { FUTS_PANNEAU } from '../../src/interface/textes/futs-panneau';
import { MODES_TEXTES } from '../../src/interface/textes/modes';
import { SCULPTER } from '../../src/interface/textes/sculpter';
import type { Projet } from '../../src/modele';
import { morceauCompo } from '../unitaires/compo-morceau';
import { FAUX_MOTEUR } from './lancer';
import { BASSE, BATTERIE, partir, s, type Depart, type Parcours } from './parcours';

export { morceauCompo };

/** Les trois tailles où une fenêtre se photographie : le portable, un écran moyen, le 27 pouces. */
export const PORTABLE = [1440, 900] as const;
export const MOYEN = [1920, 1080] as const;
export const GRAND = [2560, 1440] as const;

/** Ce que la fenêtre dit d'elle. */
export interface Ou {
  /** « Expert » est-il allumé ? */
  expert: boolean;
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
  /** Déplie le son en grand s'il ne l'est pas, à cette page (le nom de son étage dans le fil) ; allume Expert, qui seul
   * montre le fil (S213). */
  etage(nom: string, page: string): Promise<void>;
  /** Clique le premier élément de ce sélecteur, une fois qu'il est là. */
  cliquer(selecteur: string): Promise<void>;
  /** Choisit cette ligne d'une liste ouverte. */
  option(nom: string): Promise<void>;
  /** Attend cette feuille, ou aucune. */
  feuille(nom: string | null): Promise<void>;
  /** Allume ou éteint « Expert » (S200), sans annonce, et attend que la fenêtre l'ait suivi. Un essai qui touche ce
   * qu'Expert cache l'allume d'abord. (L'interrupteur, lui, se touche par SIMPLE.expert.nom ; le menu : « expert ».) */
  expert(oui: boolean): Promise<void>;
  ou(): Promise<Ou>;
}

export interface DepartDeCompo extends Omit<Depart, 'projet'> {
  /** Le projet à ouvrir ; sans rien : le morceau des planches. null : le projet neuf de l'app. */
  projet?: Projet | null;
  /** Devant le faux moteur (essais/app/faux-moteur.ts) : il parle le protocole mais ne joue rien. Sans projet. */
  faux?: boolean;
  /** « Expert » allumé dès l'ouverture ; sans rien : éteint, comme au premier lancement. */
  expert?: boolean;
}

/** Ce que la fenêtre dit d'elle, lu dans la page. */
export const OU = `(() => {
  const f = document.querySelector('.fenetre.modes');
  const place = (e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, largeur: r.width, hauteur: r.height }; };
  return {
    expert: f.dataset.expert === 'oui',
    mode: f.dataset.mode,
    bande: f.dataset.bande,
    tiroir: document.querySelector('section[data-tiroir]')?.dataset.tiroir ?? null,
    feuille: document.querySelector('[data-feuille]')?.dataset.feuille ?? null,
    zones: Object.fromEntries([...document.querySelectorAll('section[data-zone]')].map((z) => [z.dataset.zone, place(z)])),
  };
})()`;

/** Les gestes de la fenêtre, sur un parcours déjà parti. */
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
    etage: async (nom, page) => {
      if (!(await c.ou()).expert) await c.expert(true);
      if ((await c.ou()).tiroir !== 'son') await c.tiroir('son');
      await p.app.page(
        `[...document.querySelectorAll('.fil button, .fil [role=button]')].find((b) => window.nom(b).startsWith(${s(nom)})).click()`,
      );
      await p.attendre(
        `la page ${page}`,
        `document.querySelector('.sculpter[data-page]')?.dataset.page === ${s(page)}`,
      );
    },
    cliquer: async (selecteur) => {
      await p.attendre(selecteur, `document.querySelector(${s(selecteur)}) !== null`);
      await p.app.page(`document.querySelector(${s(selecteur)}).click()`);
    },
    option: async (nom) => {
      const ligne = `[...document.querySelectorAll('[role=option]')].find((o) => o.innerText.trim().split('\\n')[0] === ${s(nom)})`;
      await p.attendre(`« ${nom} » dans la liste`, `${ligne} !== undefined`);
      await p.app.page(`${ligne}.click()`);
    },
    feuille: async (nom) =>
      void (await p.attendre(
        `la feuille ${nom}`,
        `(document.querySelector('[data-feuille]')?.dataset.feuille ?? null) === ${s(nom)}`,
      )),
    expert: async (oui) => {
      // Comme le ferait un autre document de l'app : le réglage écrit, et l'événement qui le dit (modes.relireExpert).
      const v = oui ? 'oui' : 'non';
      await p.app.page(
        `void (localStorage.setItem(${s(CLE_EXPERT)}, ${s(v)}), window.dispatchEvent(new StorageEvent('storage', { key: ${s(CLE_EXPERT)}, newValue: ${s(v)} })))`,
      );
      await p.attendre(
        `Expert ${oui ? 'allumé' : 'éteint'}`,
        `document.querySelector('.fenetre.modes').dataset.expert === ${s(v)}`,
      );
    },
    ou: () => p.app.page(OU),
  };
  return c;
}

/** L'app telle qu'elle s'ouvre sans projet : au départ. */
export async function auDepartDeCompo(nom: string, depart: Omit<Depart, 'projet'> = {}): Promise<Compo> {
  const c = enCompo(await partir(nom, depart));
  await c.feuille('depart');
  return c;
}

/** Ouvre l'app avec son projet, à cette taille (sans rien : 1440 × 900) : */
export async function ouvrirCompo(
  nom: string,
  taille: readonly [number, number] = PORTABLE,
  depart: DepartDeCompo = {},
): Promise<Compo> {
  const { projet, faux = false, expert = false, env, ...reste } = depart;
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
  const c = enCompo(p);
  if (expert) await c.expert(true);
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

/** Ce qu'une liste ou une page a fait défiler hors de sa vue (ou sous son bouton collant) se rattrape en la
 * défilant : ce n'est pas hors d'atteinte. */
const DEFILE = `(e) => {
  const r = e.getBoundingClientRect();
  const [x, y] = [r.x + r.width / 2, r.y + r.height / 2];
  for (let p = e.parentElement; p !== null; p = p.parentElement) {
    if (!/auto|scroll/.test(getComputedStyle(p).overflow)) continue;
    const c = p.getBoundingClientRect();
    if (x < c.left || x > c.right || y < c.top || y > c.bottom) return true;
    for (let v = document.elementFromPoint(x, y); v !== null && v !== p && p.contains(v); v = v.parentElement)
      if (getComputedStyle(v).position === 'sticky') return true;
  }
  return false;
}`;
/** HORS_D_ATTEINTE, sans ce qui a seulement défilé. */
export const A_PORTEE = HORS_D_ATTEINTE.replace(
  '.filter((e) => e.checkVisibility',
  `.filter((e) => !(${DEFILE})(e) && e.checkVisibility`,
);

/** Le nom du son dans la tête du son en grand. Il ouvre la feuille des sons, et c'est la seule voie d'un kit : son nom à
 * lui, au centre comme au panneau, ouvre la vue des kits. */
export const SON_EN_GRAND = 'section[data-tiroir="son"] .tete .choisi';

/** Le tiroir du son d'un kit : sans Expert, la commande du menu mène à Shape ; « Effects », de l'onglet « Kit », l'ouvre. */
export async function tiroirDuKit(c: Compo): Promise<void> {
  const onglet = `document.querySelectorAll('section[data-zone="fut"] .tete [role=radio]')[1]`;
  await c.attendre('le panneau du kit', `${onglet} !== undefined`);
  await c.app.page(`${onglet}.click()`);
  await c.cliquer(`section[data-zone="fut"] [title=${s(FUTS_PANNEAU.effetsDit)}]`);
  await c.attendre('le tiroir du son', `document.querySelector('section[data-tiroir="son"]') !== null`);
}

/** Partout où mène la batterie choisie (mac/PLAN-BATTERIE.md) : l'onglet « Kit », les kits en huit par huit, Shape, le
 * mixage des fûts, et leur Live des deux côtés. Tout est rendu comme c'était : le fût au panneau, les lignes, Compo. */
async function partoutDansLeKit(c: Compo, faire: (ou: string) => Promise<void>): Promise<void> {
  /** Un choix d'un groupe, par son rang, une fois qu'il est là. */
  const prendre = async (groupe: string, rang: number): Promise<void> => {
    const la = `document.querySelectorAll(${s(`${groupe} [role=radio]`)})[${rang}]`;
    await c.attendre(groupe, `${la} !== undefined`);
    await c.app.page(`${la}.click()`);
    await c.attendre(`${groupe}, ${rang}`, `${la}.ariaChecked === 'true'`);
  };
  const vue = (nom: string): Promise<unknown> =>
    c.attendre(`la pièce « ${nom} »`, `document.querySelector('[data-piece="${nom}"]') !== null`);
  await prendre('section[data-zone="fut"] .tete', 1);
  await faire('futs-kit');
  await prendre('section[data-zone="fut"] .tete', 0);
  await c.cliquer('[data-piece="tete"] [data-aide="futs-nom-du-kit"]');
  await vue('kits');
  await faire('futs-kits');
  await c.cliquer('[data-piece="tete"] [data-aide="futs-nom-du-kit"]');
  await vue('loupe');
  await c.cliquer('[data-aide="futs-loupe-forme"]');
  await vue('forme');
  await faire('futs-shape');
  await c.cliquer('[data-aide="futs-forme-retour"]');
  await vue('loupe');
  const mixage = `[role=radiogroup][aria-label=${s(FUTS_MIXAGE.quoi)}]`;
  // La bande d'une grande fenêtre porte déjà les tranches : le tiroir ne s'y déplie pas.
  if ((await c.ou()).bande !== 'tranches') await c.tiroir('mixage');
  await prendre(mixage, 1);
  await faire('futs-mixage');
  await prendre(mixage, 0);
  await c.tiroir(null);
  await c.mode('live');
  await c.cliquer('section[data-zone="scenes"] [data-aide="futs-live-ouvrir"]');
  await prendre(`[data-lequel] [role=radiogroup][aria-label=${s(FUTS_LIVE.lequel)}]`, 1);
  await c.attendre('les scènes par fût', `document.querySelector('section[data-zone="scenes-futs"]') !== null`);
  await faire('futs-live');
  await prendre(`[data-lequel] [role=radiogroup][aria-label=${s(FUTS_LIVE.lequel)}]`, 0);
  await c.cliquer('section[data-zone="scenes-futs"] [data-aide="futs-live-pistes"]');
  await c.attendre('les pistes', `document.querySelector('section[data-zone="scenes"]') !== null`);
  await c.mode('compo');
}

/** Partout où cette fenêtre mène : chaque sorte de piste dans la grille, le rouleau, chaque tiroir et chaque page du son,
 * Live, et tout ce qui est aux fûts de la batterie ; le son en grand hors Expert aussi (sa page unique, un kit), puis Expert allumé, rendu comme il était. Le projet a une Basse et une Batterie, sous ces tranches-là ; « faire » reçoit le nom de l'endroit. */
export async function partoutEnCompo(c: Compo, faire: (ou: string) => Promise<void>): Promise<void> {
  const choisir = async (tranche: number): Promise<void> => {
    const bouton = `section [data-tranche="${tranche}"] .choisir`;
    await c.cliquer(bouton);
    await c.attendre(`la piste ${tranche} choisie`, `document.querySelector(${s(bouton)}).ariaPressed === 'true'`);
  };
  /** « Voir 1 · 2 · 4 ». */
  const voir = (rang: number): Promise<unknown> =>
    c.app.page(
      `document.querySelectorAll('section[data-zone="grille"] [role=radiogroup][aria-label=${s(COMPO_GRILLE.voir)}] [role=radio]')[${rang}].click()`,
    );
  const expert = (await c.ou()).expert;
  await c.app.demander({ faire: 'menu', id: 'composer' });
  await c.attendre('Compo', `document.querySelector('.fenetre.modes').dataset.mode === 'compo'`);
  const tranches = await c.app.page<number[]>(
    `[...document.querySelectorAll('section[data-zone="pistes"] [data-tranche] .choisir')].map((e) => Number(e.closest('[data-tranche]').dataset.tranche))`,
  );
  for (const t of tranches) {
    await choisir(t);
    await faire(`compo-piste-${t}`);
  }
  // Un projet sans aucune piste n'a pas de grille, ni donc de « Voir » ; un kit a la sienne, au pied de ses lignes.
  if (tranches.includes(BASSE)) {
    await choisir(BASSE);
    await voir(2);
    await faire('compo-quatre-mesures');
    await voir(0);
  }
  if (tranches.includes(BATTERIE)) {
    await choisir(BATTERIE);
    await partoutDansLeKit(c, faire);
  }
  // Hors Expert : une page, ses effets dedans.
  await c.expert(false);
  if (tranches.includes(BASSE)) {
    await choisir(BASSE);
    await c.tiroir('son');
    await c.attendre('la rangée des effets', `document.querySelector('[data-rangee-effets]') !== null`);
    await faire(`compo-son-simple-${BASSE}`);
  }
  await c.tiroir(null);
  // Celui d'un kit est la forme de la frappe (S320), au centre ; Échap revient aux lignes.
  if (tranches.includes(BATTERIE)) {
    await choisir(BATTERIE);
    await c.app.demander({ faire: 'menu', id: 'sculpter' });
    await c.attendre('la forme', `document.querySelector('[data-piece="forme"]') !== null`);
    await faire('compo-kit-forme');
    await c.touche('Escape');
    await c.attendre('les lignes', `document.querySelector('[data-piece="forme"]') === null`);
    await tiroirDuKit(c);
    await c.attendre('la rangée des effets', `document.querySelector('[data-rangee-effets]') !== null`);
    await faire(`compo-son-simple-${BATTERIE}`);
    await c.tiroir(null);
  }
  await c.expert(true);
  if (tranches.includes(BASSE)) {
    await choisir(BASSE);
    for (const [etage, page] of [
      [SCULPTER.fil.etages.essentiel, 'essentiel'],
      [SCULPTER.fil.etages.source, 'source'],
      [SCULPTER.fil.etages.filtres, 'filtres'],
      [SCULPTER.fil.etages.mouvement, 'mouvement'],
      [SCULPTER.fil.etages.effets, 'effets'],
    ] as const) {
      await c.etage(etage, page);
      await faire(`compo-son-${page}`);
    }
  }
  if (tranches.includes(BATTERIE)) {
    await choisir(BATTERIE);
    await c.tiroir('son');
    await c.cliquer(`[aria-label=${s(SCULPTER.fil.kit)}] [aria-label="Kick"]`);
    await c.attendre('le fût', `document.querySelector('.sculpter[data-page]').dataset.page === 'fut'`);
    await faire('compo-son-fut');
  }
  await c.tiroir(null);
  await c.app.demander({ faire: 'menu', id: 'accords' });
  await c.attendre('les accords', `document.querySelector('section[data-tiroir="accords"]') !== null`);
  await faire('compo-accords');
  await c.app.demander({ faire: 'menu', id: 'mixer' });
  await c.attendre('le mixage', `document.querySelector('.tranche-de-bus') !== null`);
  await faire('compo-mixage');
  await c.app.demander({ faire: 'menu', id: 'jouer' });
  await c.attendre('Live', `document.querySelector('.fenetre.modes').dataset.mode === 'live'`);
  await faire('live');
  await c.mode('compo');
  await c.expert(expert);
}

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
