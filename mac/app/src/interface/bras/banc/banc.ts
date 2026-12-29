// Le banc de l'app entière (S541) : le son, la page et le téléphone ensemble, sans personne devant. L'app autour ouvre sa propre
// page, et y appelle, dans l'ordre :
//
//   const b = await window.bancDeLApp();
//   await b.preparer();                    le morceau plein, et il joue
//   await b.phase('song', 60);             puis 'touch', 'loop' ; pour 'view', elle couche le téléphone d'abord
//   b.dire(releves);                       le texte du fichier, et la ligne simple
//
// Le morceau de l'utilisateur n'y risque rien : avant toute chose, cette page perd le droit d'écrire (un fichier, ses
// préférences). Elle ne sert qu'au banc, et se jette après.
import type { Pont } from '../../../pont/api';
import { atelier } from '../../etat/atelier.svelte';
import { magasin } from '../../etat/magasin.svelte';
import { sonotheque } from '../../ecrans/sonotheque/sonotheque.svelte';
import { capture } from '../boucle/capture.svelte';
import { ecran } from '../ecran.svelte';
import { bras } from '../etat.svelte';
import { typeDe } from '../gestes';
import { DOIGTS } from '../live/loi';
import { surface, seVise } from '../live/tenus.svelte';
import { couche, VUES } from '../spectacle/couche.svelte';
import { morceauPlein, PISTES } from './morceau';
import { texte, verdict, type Mesure, type Phase, type Releves } from '../../textes/bras-banc';

const IMAGE = 1000 / 60;
/** Le doigt du banc : aucun vrai n'a ce numéro. */
const DOIGT = 9001;

const attendre = (ms: number): Promise<void> => new Promise((ok) => setTimeout(ok, ms));
async function quand(quoi: string, fait: () => boolean, ms = 20_000): Promise<void> {
  const fin = performance.now() + ms;
  while (!fait()) {
    if (performance.now() > fin) throw new Error(`never: ${quoi}`);
    await attendre(30);
  }
}

/** Rien de ce que fait le banc ne reste. */
function neRienEcrire(pont: Pont): void {
  const refus = (): Promise<{ ok: false; raison: 'refuse'; detail: string }> =>
    Promise.resolve({ ok: false, raison: 'refuse', detail: 'the bench writes nothing' });
  Object.assign(pont.fichiers, { enregistrer: refus, enregistrerSous: refus, enregistrerTous: refus });
  // L'enregistrement tout seul (pont-coque/poser.ts) appelle ce qu'on lui a donné en dernier.
  pont.document.suivreFermeture(() => Promise.resolve(false));
  const rien = (): void => undefined;
  Object.assign(Storage.prototype, { setItem: rien, removeItem: rien, clear: rien });
}

let posee = false;
export async function preparer(): Promise<void> {
  const pont = window.atelier;
  if (pont === undefined || posee) throw new Error('the bench needs a page of its own');
  posee = true;
  neRienEcrire(pont);
  mesurerLesImages();
  await quand('the engine', () => magasin.moteur.etat === 'pret');
  const sons = new Map<string, NonNullable<Awaited<ReturnType<typeof sonotheque.fichier>>>>();
  for (const { son } of PISTES) {
    const lu = await sonotheque.fichier(son);
    if (lu === null) throw new Error(`no sound: ${son}`);
    sons.set(son, lu);
  }
  if (!(await atelier.nouveau(() => Promise.resolve(morceauPlein(sons)), true)))
    throw new Error('the song did not open');
  await quand('the music', () => magasin.position?.lecture === 1 && magasin.position.pas_morceau > 8);
}

// --- Les images ------------------------------------------------------------------------------------------------

/** Ce que coûtent, dans une image, tous ceux qui l'ont demandée : la page entière, sauf nous. */
let cout = 0;
let demander: typeof requestAnimationFrame;
function mesurerLesImages(): void {
  demander = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (faire) =>
    demander((t) => {
      const de = performance.now();
      faire(t);
      cout += performance.now() - de;
    });
}

/** Mesure jusqu'à ce que « fin » ait passé ; « image » : à chaque image, ce que fait le banc. */
async function mesurer(secondes: number, faire: () => Promise<string>, image: (s: number) => void): Promise<Mesure> {
  const parts: number[] = [];
  let [pire, trous] = [0, 0];
  let dits = magasin.charge?.decrochages ?? null;
  const finEcoute = magasin.entendre((m) => {
    if (m.type !== 'charge') return;
    parts.push(m.part);
    pire = Math.max(pire, m.crete);
    trous += dits === null ? 0 : m.decrochages - dits;
    dits = m.decrochages;
  });
  cout = 0;
  const de = performance.now();
  let [images, manquees, attente, avant, encore] = [0, 0, 0, -1, true];
  const chaque = (t: number): void => {
    if (!encore) return;
    if (avant >= 0) {
      const d = t - avant;
      images++;
      manquees += Math.max(Math.round(d / IMAGE) - 1, 0);
      attente = Math.max(attente, d);
    }
    avant = t;
    image((performance.now() - de) / 1000);
    demander(chaque);
  };
  demander(chaque);
  const temps = attendre(secondes * 1000);
  const rate = await faire().catch((e: unknown) => (e instanceof Error ? e.message : String(e)));
  await temps;
  // La charge se dit deux fois par seconde : la dernière est encore en route.
  await attendre(600);
  encore = false;
  finEcoute();
  return {
    secondes: (performance.now() - de) / 1000,
    part: parts.reduce((s, x) => s + x, 0) / Math.max(parts.length, 1),
    pire,
    trous,
    images,
    manquees,
    attente,
    cout: cout / Math.max(images, 1),
    rate: parts.length === 0 ? 'the engine said nothing' : rate,
  };
}

// --- Les phases ------------------------------------------------------------------------------------------------

const rien = (): Promise<string> => Promise.resolve('');
const PHASE: Readonly<Record<Phase, (secondes: number) => Promise<Mesure>>> = {
  async song(secondes) {
    bras.aller('tracks');
    await attendre(300);
    return mesurer(secondes, rien, () => undefined);
  },
  /** Un doigt qui tourne sur TOUCH, deux bras visés, un effet après l'autre. */
  async touch(secondes) {
    bras.aller('touch');
    await quand('TOUCH', () => ecran.cibles.some((q) => q.nom === 'surface'));
    for (const t of atelier.places.filter(seVise).slice(0, 2)) surface.viser(t);
    const chacun = secondes / DOIGTS.length;
    let pose = false;
    const m = await mesurer(secondes, rien, (s) => {
      const q = ecran.cibles.find((c) => c.nom === 'surface');
      if (q === undefined) return;
      surface.choisir(DOIGTS[Math.floor(s / chacun) % DOIGTS.length] ?? 'filter');
      const x = q.x + q.l * (0.5 + 0.4 * Math.sin(1.9 * s));
      const y = q.y + q.h * (0.5 + 0.4 * Math.cos(1.3 * s));
      if (pose) ecran.doigts.bouger(DOIGT, x, y);
      else ecran.doigts.poser(DOIGT, x, y);
      pose = true;
    });
    const tenue = surface.place !== null && surface.vises.length === 2;
    ecran.doigts.lever(DOIGT);
    return tenue ? m : { ...m, rate: 'the finger let go' };
  },
  /** CATCH : deux mesures de ce qu'on entend deviennent une boucle, à la place d'un instrument. */
  async loop(secondes) {
    const tranche = atelier.places.at(-1) ?? 0;
    bras.choisir(tranche);
    bras.aller('steps');
    await attendre(300);
    return mesurer(
      secondes,
      async () => {
        capture.demander(tranche);
        await quand('the loop', () => typeDe(tranche) === 'boucle' || (capture.mot !== null && !capture.ecoute));
        if (typeDe(tranche) !== 'boucle') return `no loop (${capture.mot ?? ''})`;
        // CATCH fait taire ce qu'il vient de prendre : le banc veut le morceau plein, et la boucle avec.
        const muets = atelier.places.filter((t) => atelier.valeur({ tranche: t, rang: 0, id: 'tranche.muet' }) !== 0);
        for (const t of muets) atelier.regler({ tranche: t, rang: 0, id: 'tranche.muet' }, 0);
        return '';
      },
      () => undefined,
    );
  },
  /** Le téléphone est couché : chaque vue à son tour. */
  async view(secondes) {
    couche.montrer('spectacle');
    await quand('the phone on its side', () => 'spectacleOuvert' in window && window.spectacleOuvert !== undefined);
    const chacune = secondes / VUES.length;
    return mesurer(secondes, rien, (s) => {
      const vue = VUES[Math.floor(s / chacune) % VUES.length];
      if (vue !== undefined && vue !== couche.vue) couche.choisir(vue);
    });
  },
};
export const phase = (nom: Phase, secondes: number): Promise<Mesure> => PHASE[nom](secondes);

export const dire = (r: Releves): { texte: string; verdict: string } => ({
  texte: texte(r),
  verdict: verdict(r.phases),
});
