// Ce que montrent la règle et la ligne HARMONY, tenu à jour par son texte : le moteur dit soixante fois par seconde où il en est, et
// la même règle ne se redessine pas. Une proposition qu'on écoute s'y voit, en pointillé ; rien ne s'écrit jamais d'ici.
import { untrack } from 'svelte';

import { NOMBRES, reglage } from '../../../../gen/registre';
import { auMorceau, IMPULSIONS, placeDeSuite, suiteDeLaScene, tempsDeLaSuite, type Projet } from '../../../../modele';
import { atelier } from '../../../etat/atelier.svelte';
import { magasin } from '../../../etat/magasin.svelte';
import { CHORDS } from '../../../textes/bras-chords';
import { ecriture } from '../../compo/etat.svelte';
import { moment } from '../../compo/reperes/moment.svelte';
import { accord } from '../../harmonie/accord.svelte';
import { ACCORDS, pincer, tracer } from '../../mouvement';
import { carte } from '../carte/etat.svelte';
import { compose } from '../etat.svelte';
import { lecture } from '../lecture.svelte';
import { dits, lesLignes, type Dit, type LigneVue } from './lire';
import { quiJouentLesMemes, regle, type Regle } from './loi';

const TONIQUES = reglage('morceau.tonique').choix;

const PAS_PAR_TEMPS = 4;
export interface RegleVue extends Regle {
  readonly dits: readonly Dit[];
  /** L'app la propose : elle n'est pas écrite. */
  readonly propose: boolean;
}
class Vue {
  /** Le temps du morceau où l'on est, entier ; −1 : on n'entend pas la section qu'on montre. Un accord ne change qu'au temps. */
  private readonly temps = $derived(
    lecture.joue === null || lecture.joue !== compose.section || magasin.position === null
      ? -1
      : Math.floor(magasin.position.pas_morceau / PAS_PAR_TEMPS),
  );
  /** Un tour de la grille, en temps. */
  private readonly phrase = $derived.by((): number => {
    const v = ecriture.vue;
    if (v === null) return tempsDeLaSuite(atelier.projet, suiteDeLaScene(atelier.projet, compose.section));
    return (v.lus * moment.d) / IMPULSIONS.noire;
  });
  private readonly regleEcrite = $derived.by((): string => {
    const { section } = compose;
    const { temps, phrase } = this;
    const depuis = temps < 0 ? 0 : (magasin.tours?.depuis ?? 0);
    const lue = (p: Projet): Omit<RegleVue, 'propose'> => {
      const r = regle(p, section, phrase, temps < 0 ? null : { ou: placeDeSuite(p, section, depuis), temps });
      return { ...r, dits: dits(p, r.suite) };
    };
    const ecrite = lue(atelier.projet);
    if (atelier.essai === null) return JSON.stringify({ ...ecrite, propose: false });
    const essayee = lue(atelier.essai);
    const pareille = (['accords', 'dits'] as const).every(
      (c) => JSON.stringify(ecrite[c]) === JSON.stringify(essayee[c]),
    );
    return JSON.stringify({ ...essayee, propose: !pareille });
  });
  /** La règle de la section qu'on montre. */
  readonly regle = $derived(JSON.parse(this.regleEcrite) as RegleVue);
  /** Le temps de la règle où passe la lecture ; −1 : à l'arrêt. */
  private readonly ou = $derived(this.temps < 0 ? -1 : this.temps - this.regle.debut);
  /** Celui qui joue, à son rang dans la règle ; −1 : aucun. */
  readonly joue = $derived(this.ou < 0 ? -1 : this.regle.accords.findIndex((x) => this.ou >= x.de && this.ou < x.a));
  /** Quand la suite dure plus que la phrase : le tour que montre la grille. */
  readonly tour = $derived(this.ou < 0 ? 0 : Math.floor(this.ou / this.regle.phrase));

  private readonly ligneEcrite = $derived(
    JSON.stringify(lesLignes(carte.propose?.projet ?? atelier.essai ?? atelier.projet)),
  );
  /** La ligne HARMONY, une section après l'autre : du morceau, ou de celui qu'on propose. */
  readonly ligne = $derived(JSON.parse(this.ligneEcrite) as readonly LigneVue[]);
  /** La place de l'accord qu'on entend dans la suite de sa section, d'après le moteur ; −1 : aucun. */
  readonly entendu = $derived(lecture.joue === null ? -1 : (magasin.position?.accord ?? -1) % NOMBRES.accords);
  /** Celles qui jouent les mêmes accords que la section qu'on montre. */
  /** La tonalité, telle qu'elle s'écrit. */
  readonly tonalite = $derived(
    `${TONIQUES[atelier.valeur(auMorceau('morceau.tonique'))] ?? ''} ${CHORDS.gammes[atelier.valeur(auMorceau('morceau.mode'))] ?? ''}`,
  );
  private readonly memesEcrites = $derived(quiJouentLesMemes(atelier.projet, compose.section).join(' '));
  readonly memes = $derived(this.memesEcrites === '' ? [] : this.memesEcrites.split(' ').map(Number));
}
export const vue = new Vue();

$effect.root(() => {
  // On arrive sur une section : sa règle s'écrit de gauche à droite.
  $effect(() => {
    const { section } = compose;
    untrack(() => tracer(`règle ${section}`, vue.regle.accords.length * 8, ACCORDS));
  });
  // Celle qui part se pince, avec son nom (../carte/).
  $effect(() => {
    const { joue } = lecture;
    if (joue !== null) untrack(() => pincer(`harmonie ${joue}`, 1.2));
  });
  // ALSO IN : toutes celles qui vont changer vibrent ensemble.
  $effect(() => {
    if (!accord.avec) return;
    untrack(() => [compose.section, ...vue.memes].forEach((s) => pincer(`harmonie ${s}`, 0.8)));
  });
});
