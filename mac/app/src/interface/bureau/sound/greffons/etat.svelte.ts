// Ce qui se fait tout seul autour des plugins de SOUND : la liste se demande quand on l'ouvre, la fenêtre de celui qu'on
// vient de poser s'ouvre dès qu'il est là, le bouton qu'on y tourne vient dans les huit, et chaque place demande au plugin
// comment il écrit sa valeur ; et la pieuvre dit quand le morceau cesse de s'ouvrir sur l'iPhone.
import { untrack } from 'svelte';

import { effetDe, lisibleSurIPhone, SYNTHE, type Projet } from '../../../../modele';
import { atelier } from '../../../etat/atelier.svelte';
import type { PasImprime } from '../../../etat/impressions.svelte';
import { magasin } from '../../../etat/magasin.svelte';
import { briques } from '../../../etabli/briques.svelte';
import { GREFFONS } from '../../../textes/bureau-greffons';
import { dit as ligneHarmony } from '../../compose/accords/dit.svelte';
import { bureau } from '../../etat.svelte';
import { emplacementDe } from '../etapes';
import { montre, son } from '../etat.svelte';
import { lesGreffons } from '../greffons';
import { placePour } from './loi';

/** Le plugin que montre SOUND : son bras, son rang ; null : l'étape n'en est pas un. */
export function lePlugin(p: Projet = montre()): { readonly tranche: number; readonly rang: number } | null {
  if (!son.visible) return null;
  const { tranche } = son;
  const rang = son.etape === 'synthe' ? SYNTHE : emplacementDe(son.etape);
  return rang !== null && effetDe(p, tranche, rang)?.plugin !== undefined ? { tranche, rang } : null;
}
const cleDe = (tranche: number, rang: number): string => `${tranche}/${rang}`;

/** Deux valeurs que le plugin écrit pareil. */
export const PRES = 1e-4;

class Greffes {
  /** La première rangée qu'on voit de la liste. */
  haut = $state(0);
  /** Celui qu'on vient de poser : sa fenêtre s'ouvre quand il est là. */
  attendu = $state.raw<{ readonly tranche: number; readonly rang: number; readonly id: string } | null>(null);
  /** La dernière impression qui a raté ; null : aucune, ou on l'a refaite. */
  rate = $state.raw<{ readonly tranche: number; readonly raison: PasImprime } | null>(null);
  /** Quand on a touché chaque place, par plugin. */
  private readonly touchees = new Map<string, number[]>();
  private readonly vus = new WeakSet();
  private enRoute = false;

  toucher(tranche: number, rang: number, place: number): void {
    const cle = cleDe(tranche, rang);
    const l = this.touchees.get(cle) ?? Array.from({ length: 8 }, () => 0);
    l[place] = performance.now();
    this.touchees.set(cle, l);
  }

  /** Ce bouton n'est pas dans les huit, et n'a pas où aller. */
  sansPlace(tranche: number, rang: number, bouton: number): boolean {
    const tenus = effetDe(atelier.projet, tranche, rang)?.plugin?.boutons ?? [];
    return !tenus.some((b) => b?.bouton === bouton) && this.placeDe(tranche, rang, { bouton }) === null;
  }
  private placeDe(tranche: number, rang: number, b: { readonly bouton: number }): number | null {
    return placePour(atelier.projet, tranche, rang, b, this.touchees.get(cleDe(tranche, rang)) ?? []);
  }

  /** On vient de tourner un bouton dans sa fenêtre : SOUND le montre, ou REC l'écrit (../../rec/prise.svelte.ts). */
  async suivre(tranche: number, rang: number): Promise<void> {
    const b = atelier.plugins.touche(tranche, rang);
    if (b === undefined || this.vus.has(b)) return;
    this.vus.add(b);
    if (b.place !== null) return this.toucher(tranche, rang, b.place);
    // Le moteur en dit trente par seconde tant qu'on tourne : le premier suffit.
    if (this.enRoute || atelier.essai !== null) return;
    const place = this.placeDe(tranche, rang, b);
    if (place === null) return;
    this.enRoute = true;
    try {
      if (await atelier.plugins.tenir(tranche, rang, { bouton: b.bouton, nom: b.nom }, place))
        this.toucher(tranche, rang, place);
    } finally {
      this.enRoute = false;
    }
  }
}
export const greffes = new Greffes();

/** Un morceau que l'app de l'iPhone cesse de savoir lire (LUE_PAR_L_IPHONE, modele/ecrire.ts) : dit une fois, tant qu'il est ouvert.
 * Celui qu'on ouvre déjà ainsi ne dit rien, ni « défaire » qui le rend lisible. */
class SurIPhone {
  private lisible = true;
  private dit = false;

  suivre(p: Projet, neuf: boolean): void {
    const avant = this.lisible;
    this.lisible = lisibleSurIPhone(p);
    if (neuf) this.dit = false;
    else if (avant && !this.lisible && !this.dit) {
      if (bureau.lieu !== 'compose') return this.dire(ESSAIS);
      // Dans COMPOSE, la pieuvre est à côté des bras : ce qui passe sur elle couvrirait leurs noms. Un mot sur la ligne HARMONY,
      // qui est toujours là, après celui qui dit ce qui vient de changer.
      this.dit = true;
      ligneHarmony.ensuite(GREFFONS.pasSurIPhone.toUpperCase(), () => !this.lisible);
    }
  }
  /** Après ce qui passe déjà (« PRINTED »), et quand la pieuvre est là. */
  private dire(encore: number): void {
    setTimeout(() => {
      if (this.lisible || this.dit || encore === 0) return;
      const { passage } = briques;
      const fin = passage === null ? 0 : passage.debut + passage.duree;
      if (performance.now() / 1000 < fin) return this.dire(encore);
      if (briques.passer('annonce-oups', { quoi: GREFFONS.pasSurIPhone }, 2.6)) this.dit = true;
      else this.dire(encore - 1);
    }, 120);
  }
}
const ESSAIS = 40;
const surIPhone = new SurIPhone();

$effect.root(() => {
  $effect(() => {
    const { projet, aAnnuler, aRefaire } = atelier;
    // Rien à défaire ni à refaire : on vient de l'ouvrir.
    untrack(() => surIPhone.suivre(projet, aAnnuler === null && aRefaire === null));
  });
  // La liste, à chaque fois qu'on l'ouvre : un plugin installé depuis y est.
  $effect(() => {
    const quoi = son.choix;
    const ouverte = quoi === 'synthe' || (quoi !== null && son.rayon === 'plugins' && lesGreffons() !== null);
    if (ouverte && magasin.pret) untrack(() => atelier.plugins.chercher());
  });
  $effect(() => {
    void [son.cherche, son.choix, son.rayon];
    untrack(() => (greffes.haut = 0));
  });
  $effect(() => {
    const a = greffes.attendu;
    if (a === null) return;
    const etat = atelier.plugins.etat(a.tranche, a.rang, a.id);
    if (etat === 'charge') return;
    untrack(() => {
      greffes.attendu = null;
      if (etat === 'la') atelier.plugins.ouvrir(a.tranche, a.rang);
    });
  });
  $effect(() => {
    const ici = lePlugin(atelier.projet);
    if (ici === null) return;
    void atelier.plugins.touche(ici.tranche, ici.rang);
    untrack(() => void greffes.suivre(ici.tranche, ici.rang));
  });
  // Sa valeur, écrite par lui : redemandée quand elle change, jamais pendant qu'on dessine.
  $effect(() => {
    const ici = lePlugin();
    if (ici === null) return;
    const e = effetDe(montre(), ici.tranche, ici.rang);
    for (const x of atelier.plugins.places(ici.tranche, ici.rang, e)) {
      if (x?.la !== true) continue;
      const clair = atelier.plugins.enClair(ici.tranche, ici.rang, x.bouton);
      if (clair === undefined || Math.abs(clair.valeur - x.valeur) > PRES)
        untrack(() => atelier.plugins.ecrire(ici.tranche, ici.rang, x.bouton, x.valeur));
    }
  });
});
