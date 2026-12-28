// Les boutons des plugins (S640), vus de l'app, sans Svelte : ce que le moteur dit des huit places d'un emplacement, la liste
// des boutons d'un plugin, celui qu'on touche dans sa fenêtre. Ce qu'une place tient et ce qu'elle vaut est au morceau (modele/) ;
// le reste n'est qu'ici, et se redemande. Ce que l'écran en lit : plugins.svelte.ts. Essayé dans
// essais/unitaires/simple-plugins-boutons.test.ts.
import type { MsgPluginBoutons, MsgPluginPlaces, MsgPluginTourne, PluginBouton } from '../../gen/protocole';
import { reglage } from '../../gen/registre';
import { idDeLaPlace, PLACES_DE_PLUGIN, valeurParmi, type Effet, type Operation } from '../../modele';

export type GarderBouton = Extract<Operation, { op: 'garder_bouton' }>;

/** plugin_tourne.place : aucune place ne le tient. */
export const AUCUNE_PLACE = 255;

/** Une place d'un plugin, telle que l'écran la montre. */
export interface PlaceMontree {
  /** De 0 à 7 ; son réglage : idDeLaPlace. */
  readonly place: number;
  readonly bouton: number;
  readonly nom: string;
  /** De 0 à 1, sans ce qui la mène. */
  readonly valeur: number;
  /** Faux : le plugin n'a plus ce bouton ; il reste au morceau, et rien n'en joue. Rien : le moteur n'en a encore rien dit. */
  readonly la: boolean | undefined;
  readonly unite: string;
  readonly defaut: number;
  /** 0 : continu ; sinon les pas entre le bas et le haut (1 : allumé ou éteint). */
  readonly crans: number;
}

/** Les huit places de cet effet ; null : libre. « dites » : ce que le moteur a dit de cet emplacement. */
export function placesMontrees(e: Effet, dites: MsgPluginPlaces | undefined): readonly (PlaceMontree | null)[] {
  return Array.from({ length: PLACES_DE_PLUGIN }, (_, place) => {
    const tenu = e.plugin?.boutons?.[place] ?? null;
    if (tenu === null) return null;
    const d = dites?.id === e.plugin?.id ? dites?.places.find((x) => x.place === place) : undefined;
    const dite = d?.bouton === tenu.bouton ? d : undefined;
    return {
      place,
      bouton: tenu.bouton,
      nom: dite?.nom || tenu.nom,
      valeur: valeurParmi(e.reglages, reglage(idDeLaPlace(place))),
      la: dite === undefined ? undefined : dite.la === 1,
      unite: dite?.unite ?? '',
      defaut: dite?.defaut ?? 0,
      crans: dite?.crans ?? 0,
    };
  });
}

/** La liste des boutons d'un plugin, telle qu'elle est arrivée jusqu'ici. */
export interface ListeDeBoutons {
  readonly id: string;
  readonly boutons: readonly PluginBouton[];
  readonly entiere: boolean;
}

/** Un morceau de plus. Le premier repart de rien ; un morceau d'un autre plugin que celui qu'on lisait se perd. */
export function avecLeMorceau(avant: ListeDeBoutons | undefined, m: MsgPluginBoutons): ListeDeBoutons | undefined {
  if (m.debut !== 1 && avant?.id !== m.id) return avant;
  const deja = m.debut === 1 ? [] : (avant?.boutons ?? []);
  return { id: m.id, boutons: [...deja, ...m.boutons], entiere: m.faits >= m.total };
}

/** Le dernier bouton touché dans la fenêtre d'un plugin. */
export interface BoutonTouche extends PluginBouton {
  readonly texte: string;
  /** La place qui le tient, de 0 à 7 ; null : aucune. */
  readonly place: number | null;
}
export const boutonTouche = (m: MsgPluginTourne): BoutonTouche => ({
  bouton: m.bouton,
  nom: m.nom,
  unite: m.unite,
  defaut: m.defaut,
  crans: m.crans,
  valeur: m.valeur,
  texte: m.texte,
  place: m.place === AUCUNE_PLACE ? null : m.place,
});

/** La première place libre de ce plugin ; null : les huit sont prises. */
export function placeLibre(e: Effet): number | null {
  const boutons = e.plugin?.boutons ?? [];
  const k = Array.from({ length: PLACES_DE_PLUGIN }, (_, i) => boutons[i] ?? null).indexOf(null);
  return k < 0 ? null : k;
}

/** Un plugin qui ne dit pas ce que vaut un bouton : on ne l'attend pas davantage. */
const VALEUR_MS = 1500;
/** Ce que le moteur dit d'une place qu'on vient de régler ici était peut-être déjà en route : on le lui redemande. */
const EN_ROUTE_MS = 200;

/** Ce qu'on attend du moteur : la valeur d'un bouton, et ce que valent vraiment les places réglées d'ici à l'instant. */
export class Attentes {
  private readonly valeurs = new Map<string, ((valeur: number | null) => void)[]>();
  private readonly reglees = new Map<string, number>();
  private readonly aVerifier = new Map<string, number>();

  /** « demander » envoie la question ; faux : elle n'est pas partie. null : pas de réponse. */
  valeur(bouton: string, demander: () => boolean): Promise<number | null> {
    return new Promise((ok) => {
      const finir = (v: number | null): void => {
        clearTimeout(minuterie);
        ok(v);
      };
      const minuterie = setTimeout(() => {
        this.dite(bouton, null);
      }, VALEUR_MS);
      this.valeurs.set(bouton, [...(this.valeurs.get(bouton) ?? []), finir]);
      if (!demander()) this.dite(bouton, null);
    });
  }
  /** Le moteur a répondu, ou ne le fera plus. */
  dite(bouton: string, valeur: number | null): void {
    const attentes = this.valeurs.get(bouton) ?? [];
    this.valeurs.delete(bouton);
    for (const finir of attentes) finir(valeur);
  }

  /** Cette place vient d'être réglée d'ici. */
  reglee(place: string): void {
    this.reglees.set(place, performance.now());
  }
  /** Ce qu'on nous en dit a pu partir avant : à redemander. */
  enRoute(place: string): boolean {
    const ici = performance.now();
    if (ici - (this.reglees.get(place) ?? -Infinity) >= EN_ROUTE_MS) return false;
    this.aVerifier.set(place, ici);
    return true;
  }
  /** La réponse à ce qu'on redemandait ; vraie si l'on n'y a pas retouché depuis. */
  verifiee(place: string): boolean {
    const depuis = this.aVerifier.get(place);
    this.aVerifier.delete(place);
    return depuis !== undefined && (this.reglees.get(place) ?? -Infinity) <= depuis;
  }

  oublier(): void {
    this.reglees.clear();
    this.aVerifier.clear();
    for (const bouton of [...this.valeurs.keys()]) this.dite(bouton, null);
  }
}
