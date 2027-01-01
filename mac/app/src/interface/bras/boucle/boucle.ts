// STEPS d'une boucle : ses huit cases, qui se suivent, et dans chacune la tranche qu'elle joue.
//
//   toucher      une case vide prend la tranche de sa place ; une case pleine se choisit ; la case choisie se vide
//   glisser      l'emmène : elle échange sa place avec celle où l'on arrive
//
// Dessous, la ligne A B C D, SHUFFLE à la place d'IDEA ; les réglages de la case choisie, et CATCH, qui en prend une autre.
// En haut, le ruban : la tranche de la case choisie entre deux coups de ciseaux ; un doigt dessus en choisit une autre.
import { valeurDe, valeurParmi } from '../../../modele';
import { reglage } from '../../../gen/registre';
import { atelier } from '../../etat/atelier.svelte';
import { BOUCLE as T } from '../../textes/bras-boucle';
import { bras } from '../etat.svelte';
import { sEntend } from '../gestes';
import type { Contexte, Page } from '../page';
import { DOIGT } from '../place';
import { ligne, LIGNE } from '../pas/ligne';
import { ici } from '../pas/ici.svelte';
import { luA } from '../pas/jouee';
import { dessinDuPanneau, doigtDuPanneau, panneau } from '../pas/panneau';
import { seTait } from '../pas/tours';
import { enHaut } from '../sound/haut';
import { LARGEUR } from '../sound/case';
import { BLANC, cadre, CLAIR, couleurDuBras, FAIBLE, forme, grain, lib, MOT, mot, nombre, sous, trait } from '../traits'; // prettier-ignore
import { capture } from './capture.svelte';
import { laCase, laForme, leRuban } from './cases';
import { glisserLaDuree, quoi } from './choix';
import { emmener, prendreLaTranche, toucher } from './gestes';
import { CASES, lesCases, ouEst } from './loi';
import { onde } from './tranches';

const [MARGE, L] = [4, 31];

export const boucle: Page = {
  besoins: () => ({ page: 178, bande: 54, rail: true }),
  dessiner(X, y, h) {
    const ph = Math.max(DOIGT / X.E.s, Math.min(44, h * 0.23));
    const hc = h - LIGNE - 2 * ph;
    lesHuit(X, y, hc);
    ligne(X, y + hc, LIGNE);
    panneau(X, y + hc + LIGNE, 2 * ph, 2);
    laCapture(X, MARGE + 3 * LARGEUR, y + hc + LIGNE + ph, LARGEUR, ph);
  },
  dessin: () => dessinDuPanneau() ?? enHaut(leRuban(atelier.piste, -1)),
  surLeDessin: () => doigtDuPanneau() ?? leDoigtDuRuban(atelier.piste),
};

/** Le ruban va de 8 à 119 sur la dalle. */
const leDoigtDuRuban = (tranche: number) => ({
  nom: 'dessin',
  suivre: (x: number, _y: number, _debut: boolean, numero: number): void => {
    const fut = Math.min(Math.max(Math.floor(((x - 8) / 111) * CASES), 0), CASES - 1);
    if (fut !== ici.fut) prendreLaTranche(tranche, fut, numero);
  },
});

function lesHuit(X: Contexte, y: number, h: number): void {
  const { E } = X;
  const tranche = atelier.piste;
  const p = atelier.projet;
  const piste = p.pistes[tranche];
  if (piste === undefined) return;
  const teinte = sEntend(tranche) ? couleurDuBras(bras.place) : null;
  const ou = ouEst(p, tranche, ici.variationDe(tranche));
  const formes = laForme(p, tranche);
  const la = laCase(p, tranche);
  const lu = X.joue ? (luA(p, tranche, piste, X.pasEntier) - ou.debut) / ou.ecart : -1;
  const m = y + h / 2;
  for (const [j, c] of lesCases(p, tranche, ou).entries()) {
    const x = MARGE + j * L;
    const cx = x + L / 2;
    const tete = c[0];
    const H = Math.min(h - 2, 62);
    if (j === la && bras.croix === null) cadre(E, x + 1, m - H / 2, L - 2, H);
    else if (j === la) forme(E, x + 1, m - H / 2, L - 2, H, FAIBLE, { r: 5 });
    const [haut, bas] = [m - H / 2 + 5, m + H / 2 - 6];
    if (tete === undefined) {
      grain(E, cx, m, MOT);
      sous(E, x + 7, x + L - 7, bas);
    } else {
      nombre(E, cx, haut, String(tete.fut + 1), { z: 0.95, a: 'c' });
      const ton = Math.round(valeurDe(p, { tranche, rang: tete.fut, id: 'fut_huit.accord' }));
      onde(X, formes[tete.fut] ?? [], x + 4, L - 8, m + (ton === 0 ? 6 : 3), Math.max(H * 0.2, 6), CLAIR, null);
      if (ton !== 0) lib(E, cx, bas - 9, ton > 0 ? `+${ton}` : String(ton), { a: 'c', z: 1.05, n: MOT });
      const force = valeurParmi(tete.pas.reglages, reglage('frappe.velocite'));
      const condition = valeurParmi(tete.pas.reglages, reglage('frappe.condition'));
      const sure = valeurParmi(tete.pas.reglages, reglage('frappe.chance')) >= 100 && condition === 0;
      const tu = X.joue && seTait(condition, tranche, ou.debut + j * ou.ecart + tete.a, X.pasEntier, tete.fut);
      const [n, sienne] = tu ? [FAIBLE, null] : [6 + (9 * force) / 127, teinte];
      trait(E, [[x + 6, bas], [x + L - 6, bas]], n, { gras: 1.5, teinte: sienne, tirets: sure ? null : [2.4, 2.4] }); // prettier-ignore
      // Autre chose y est frappé, ou elle roule.
      const fois = Math.max(valeurParmi(tete.pas.reglages, reglage('frappe.roulement')), c.length);
      if (fois > 1) for (let z = 0; z < Math.min(fois, 5); z++) grain(E, x + 8 + z * 4, bas + 3.4, CLAIR, 0.8, teinte);
    }
    if (Math.floor(lu) === j) grain(E, cx, m - H / 2 + 1.5, BLANC, 1.3);
    X.cible(x, y, L, h, {
      nom: `case ${j + 1}`,
      faire: () => toucher(tranche, j),
      valeur: () => j,
      glisser: (d, v0, g) => emmener(tranche, v0, Math.round(v0 + d / L), g.numero),
    });
  }
}

/** CATCH : ce qu'on vient d'entendre prend la place de cette boucle-ci. Glisser dessus change combien de mesures. */
export function laCapture(X: Contexte, x: number, y: number, l: number, h: number): void {
  const m = y + h / 2;
  const { mot: dit, ecoute } = capture;
  mot(X.E, x + l / 2, m - 9, T.attraper, { a: 'c', n: BLANC });
  lib(X.E, x + l / 2, m + 5, dit ?? quoi(), { a: 'c', n: dit === null ? FAIBLE : CLAIR, z: 1.1 });
  if (ecoute) sous(X.E, x + 12, x + l - 12, m + 15, { attend: true });
  const tranche = atelier.piste;
  X.cible(x, y, l, h, { ...glisserLaDuree(), nom: T.attraper, faire: () => capture.demander(tranche) });
}
