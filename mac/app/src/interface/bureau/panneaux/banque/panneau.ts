// Le son qu'on essaie, à droite de la banque : son étoile dans sa constellation, ses deux versions s'il en a, VARY, BLEND avec
// celui d'avant, et le garder à soi. `ficheSon` de la maquette.
import { cielEpure } from '../../../bras/sound/epure';
import { nomSansVariation } from '../../../ecrans/sonotheque/charger';
import { sonotheque } from '../../../ecrans/sonotheque/sonotheque.svelte';
import { auCiel, etoileSous, nomCourt, PAR_PAGE, sonsDe, CONSTELLATIONS } from '../../../etabli/sections/sound/ciel';
import { atelier } from '../../../etat/atelier.svelte';
import { pageDuCiel } from '../../../pupitre/pages';
import { BANQUE as T } from '../../../textes/bureau-banque';
import { banque, VARIATIONS } from '../../banque/etat.svelte';
import { poserUnDessin } from '../../dessin';
import { bureau } from '../../etat.svelte';
import type { Contexte, Panneau, Zone } from '../../page';
import type { Boite } from '../../place';
import { BLANC, bouton, champ, coupe, couleurDuBras, court, largeurMot } from '../../traits';
import { DALLE } from '../reglage/dessin';
import { dessinerUneLigne, HAUTEUR, LARGEUR } from '../reglage/ligne';
import { DESSIN, LARGE, MARGE, SOUS, ZOOM } from '../reglage/place';

/** Sous le ciel, ou sous les huit molettes. */
const [REGLAGES, GARDER] = [32, 92] as const;
const [VARIER, MELER] = ['banque.varier', 'banque.meler'] as const;
/** Le chemin de la souris pour une variation de plus, et pour tout un mélange. */
const [CRAN, COURSE] = [14, 90] as const;
/** Ce qu'on nomme, tant qu'on l'écrit. */
const NOM = 'son';
const CIEL = cielEpure();
const montre = () => atelier.essai ?? atelier.projet;

/** Ce qu'on fait du son qu'on essaie : ses deux versions s'il en a, VARY et BLEND, le garder à soi. Ici, sous son ciel ; dans
 * COMPOSE, sous les huit molettes, à la place des effets, tant que la bande est ouverte. */
export const lesGestesDuSon = (b: Boite): readonly Zone[] => [
  { ...b, nom: 'banque, ses versions', h: 28, dessiner: sesVersions },
  { ...b, nom: 'banque, ses réglages', y: b.y + REGLAGES, h: 48, dessiner: sesReglages },
  { ...b, nom: 'banque, le garder', y: b.y + GARDER, h: 34, dessiner: leGarder },
];
export const panneau: Panneau = {
  zones: (b) => [
    { ...b, nom: 'banque, le ciel', h: SOUS, dessiner: leCiel },
    ...lesGestesDuSon({ ...b, y: b.y + SOUS, h: b.h - SOUS }),
  ],
};

/** Une famille est une constellation, un son une étoile : en cliquer une fait entendre le sien. */
function leCiel(X: Contexte): void {
  const page = pageDuCiel(atelier.piste, (p) => auCiel(p, atelier.piste));
  poserUnDessin(X, { ...page, sien: CIEL }, MARGE, DESSIN, ZOOM);
  X.cible(MARGE, DESSIN, DALLE.l * ZOOM, DALLE.h * ZOOM, {
    nom: 'le ciel',
    nue: true,
    faire(g) {
      const { famille, rang } = auCiel(montre(), atelier.piste);
      const l = sonsDe(CONSTELLATIONS[famille] ?? '');
      const page_ = Math.floor(rang / PAR_PAGE) * PAR_PAGE;
      const k = etoileSous(famille, page_, l.length, (g.x - MARGE) / ZOOM, (g.y - DESSIN) / ZOOM);
      const e = k === null ? undefined : l[k];
      if (e !== undefined) void banque.essayer(e);
    },
  });
}

function sesVersions(X: Contexte, _l: number, h: number): void {
  const e = banque.ici;
  if (e === null || e.pousse === null) return;
  // Ce qu'a le bras, tant qu'on n'essaie rien ; ensuite, ce qu'on entend.
  const id = banque.tient ? sonotheque.ecoute?.id : atelier.projet.pistes[atelier.piste]?.son.origine;
  const pousse = id === e.pousse.id;
  const teinte = couleurDuBras(bureau.place);
  for (const [i, [s, oui]] of ([[T.original, false], [T.pousse, true]] as const).entries()) // prettier-ignore
    bouton(X, MARGE + (i * LARGE) / 2, 0, LARGE / 2, h, s, () => void banque.pousser(e, oui), { la: pousse === oui, teinte }); // prettier-ignore
}

function sesReglages(X: Contexte, _l: number, h: number): void {
  const teinte = couleurDuBras(bureau.place);
  const y = (h - HAUTEUR) / 2;
  const { varie, mele, avant } = banque;
  dessinerUneLigne(X, MARGE, y, LARGEUR + 8, { id: VARIER, nom: T.varier, choix: VARIATIONS + 1, place: varie, centre: 0, dit: varie === 0 ? T.telQuel : String(varie), vain: false }, teinte); // prettier-ignore
  X.cible(MARGE, 0, LARGEUR + 8, h, {
    nom: 'réglage VARY',
    curseur: 'ew-resize',
    nue: bureau.croix === VARIER,
    molette: true,
    valeur: () => varie,
    faire: () => {
      if (bureau.croix === VARIER) banque.varier((varie + 1) % (VARIATIONS + 1));
      bureau.croix = VARIER;
    },
    glisser(d, v0) {
      bureau.croix = VARIER;
      banque.varier(Math.min(Math.max(Math.round(v0 + d / CRAN), 0), VARIATIONS));
    },
    double: () => banque.varier(0),
  });
  if (avant === null) return;
  const [x, l] = [MARGE + LARGEUR + 18, LARGE - LARGEUR - 18];
  const nom = coupe(T.meler(court(nomCourt(atelier.projet, atelier.piste), 20)), l - 8, 1.5);
  dessinerUneLigne(X, x, y, l, { id: MELER, nom, choix: null, place: mele / 100, centre: 0, dit: String(mele), vain: false }, teinte); // prettier-ignore
  X.cible(x, 0, l, h, {
    nom: 'réglage BLEND',
    curseur: 'ew-resize',
    nue: bureau.croix === MELER,
    molette: true,
    valeur: () => mele,
    faire: () => void (bureau.croix = MELER),
    glisser(d, v0) {
      bureau.croix = MELER;
      banque.meler(Math.min(Math.max(Math.round(v0 + (100 * d) / COURSE), 0), 100));
    },
    double: () => banque.meler(0),
  });
}

function leGarder(X: Contexte, _l: number, h: number): void {
  const s = bureau.saisie;
  if (s?.quoi === NOM) return champ(X.E, 14, h / 2 - 5, s);
  bouton(
    X,
    0,
    0,
    largeurMot(T.garder, 1.5) + 24,
    h,
    T.garder,
    () => {
      const nom = sonotheque.ecoute !== null && banque.tient ? sonotheque.ecoute.nom : (banque.ici?.son.nom ?? '');
      // L'espace au bout : Entrée tout de suite garde sous le nom proposé, au lieu de ne rien changer.
      bureau.nommer(NOM, `${nomSansVariation(nom)} `, (x) => void banque.garder(x), 20);
    },
    { n: BLANC },
  );
}
