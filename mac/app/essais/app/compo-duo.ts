// La fenêtre à deux modes devant le vrai moteur et deux faux appareils : ouvrirCompo (compo.ts) avec les faux ports de
// faux-ports.ts, et de quoi entendre les huit pistes. Aucun vrai port ne s'ouvre.
import { expect } from 'vitest';

import { reglage, type IdReglage } from '../../src/gen/registre';
import { CADRE } from '../../src/interface/textes/cadre';
import { FENETRE } from '../../src/interface/textes/fenetre';
import type { Lampes, Envoi, Qui } from '../unitaires/duo';
import { ouvrirCompo, PORTABLE, type Compo, type DepartDeCompo } from './compo';
import { attendreUnFait, fauxPorts, type Arrive, type FauxPorts } from './faux-ports';
import { MUETTE, s, SONNE } from './parcours';

export interface CompoDuo extends Compo {
  readonly faux: FauxPorts;
  jouer(...l: readonly Envoi[]): void;
  /** Branche ces appareils, et attend qu'ils soient allumés et que la barre le dise. */
  brancher(...qui: readonly Qui[]): Promise<void>;
  jusqua(quoi: string, vrai: () => boolean | Promise<boolean>): Promise<void>;
  lampes(): Lampes;
  /** Ce qu'a mis chaque « geste », du dernier message de l'appareil à celui que l'app en fait, arrivé au moteur (ms). */
  readonly retards: number[];
  /** Joue ces messages, puis attend le message au moteur qu'ils font partir. */
  geste(l: readonly Envoi[], quoi: string, est: (m: Arrive) => boolean): Promise<Arrive>;
  /** Vingt relevés neufs : cette piste s'y entend, ou s'y tait. Les huit, les tranches de plus comprises. */
  entendre(tranche: number, oui: boolean): Promise<void>;
  /** Annule tant de fois, et vérifie qu'il ne reste rien à annuler. */
  annulerTout(fois: number): Promise<void>;
  /** Rien à annuler. */
  rienAAnnuler(): Promise<void>;
}

/** Un réglage de cette tranche est arrivé au moteur. */
export const regle_ =
  (id: IdReglage, tranche: number, rang = 0) =>
  (m: Arrive): boolean =>
    m.type === 'reglage' && m.id === reglage(id).code && m.tranche === tranche && m.rang === rang;
/** Quelque chose de cette piste a changé. */
export const ecrit =
  (tranche: number) =>
  (m: Arrive): boolean =>
    (m.type === 'reglages' || m.type === 'reglage') && m.tranche === tranche;

/** parcours.ts ne relève que les huit premières tranches : ici, celles d'après aussi, à leur rang. */
const TOUTES = `(() => {
  window.toutes = [];
  let [premieres, suite] = [Array(8).fill(-200), [-200, -200, -200]];
  const crete = (t) => Math.max(t.crete_g, t.crete_d);
  window.atelier.moteur.recevoir((lot) => {
    for (const m of lot) if (m.type === 'niveaux_suite') suite = m.tranches.map(crete);
    for (const m of lot) if (m.type === 'niveaux') window.toutes.push([...(premieres = m.tranches.map(crete)), ...suite]);
  });
})()`;
const annulable = `window.elements(${s(CADRE.barre.annuler)}).some((b) => !b.disabled)`;

export async function ouvrirCompoDuo(
  nom: string,
  taille: readonly [number, number] = PORTABLE,
  { qui = ['apc', 'minilab'], ...depart }: DepartDeCompo & { qui?: readonly Qui[] } = {},
): Promise<CompoDuo> {
  const faux = fauxPorts(`compo-${nom}`);
  const c = await ouvrirCompo(`compo-duo-${nom}`, taille, { ...depart, env: { ...faux.env, ...depart.env } });
  await c.app.page(TOUTES);
  const T = FENETRE.barre;
  const d: CompoDuo = {
    ...c,
    faux,
    jouer: faux.jouer,
    lampes: faux.lampes,
    retards: [],
    jusqua: attendreUnFait,
    brancher: async (...l) => {
      const depuis = faux.dits().length;
      faux.brancher(...l);
      const [apc, minilab] = [l.includes('apc'), l.includes('minilab')];
      const dits = [apc ? T.branche(T.apc) : T.absent(T.apc), minilab ? T.branche(T.minilab) : T.absent(T.minilab)];
      await c.attendre(
        `branchés : ${l.join(', ')}`,
        `${s(dits)}.every((x) => document.querySelector('header .manettes[title]').title.includes(x))`,
      );
      // La barre le montre avant que l'appareil ne s'allume.
      await attendreUnFait('les lumières de ce qui est branché', () => {
        const vus = faux.dits().slice(depuis);
        const la = (port: string): boolean =>
          vus.some((x) => x.quoi === 'envoi' && x.port === port && x.octets.length > 100);
        return (!apc || la('apc-s')) && (!minilab || la('mini-s'));
      });
    },
    geste: async (l, quoi, est) => {
      const [avant, joues] = [faux.arrives().length, faux.dits().length];
      faux.jouer(...l);
      let m: Arrive | undefined;
      await attendreUnFait(quoi, () => (m = faux.arrives().slice(avant).find(est)) !== undefined);
      const joue = faux.dits().slice(joues).filter((x) => x.quoi === 'joue').at(l.length - 1); // prettier-ignore
      d.retards.push(((m as Arrive | undefined)?.heure ?? NaN) - (joue?.heure ?? NaN));
      return m as Arrive;
    },
    entendre: async (tranche, oui) => {
      await c.app.page('window.toutes.length = 0');
      const haut = `Math.max(...window.toutes.slice(-20).map((l) => l[${tranche}]))`;
      await c.attendre(
        `la tranche ${tranche} ${oui ? 's’entend' : 'se tait'}`,
        `window.toutes.length >= 20 && ${haut} ${oui ? `> ${SONNE}` : `< ${MUETTE}`}`,
      );
    },
    annulerTout: async (fois) => {
      for (let i = 0; i < fois; i++) {
        expect(await c.app.page(annulable), `l'annulation ${i + 1} sur ${fois}`).toBe(true);
        await c.annuler();
      }
      await c.attendre(`plus rien à annuler après ${fois}`, `!(${annulable})`);
    },
    rienAAnnuler: async () => expect(await c.app.page(annulable), 'rien à annuler').toBe(false),
  };
  await d.jusqua('les ports ouverts', () => faux.dits().some((x) => x.quoi === 'ouvert'));
  await d.brancher(...qui);
  return d;
}
