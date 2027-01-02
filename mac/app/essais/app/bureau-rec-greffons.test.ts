// REC et la fenêtre d'un plugin (la règle voulue par l'utilisateur, après S622), sur COMPOSE (S834), devant le vrai moteur et les plugins d'essai du
// dépôt : ce qu'on y tourne s'écrit pas après pas, un bouton qui n'était pas dans les huit y vient, un neuvième sans place ne
// s'écrit pas et se dit, ce que le plugin bouge de lui-même jamais ; un seul « défaire ».
import { mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { appliquer, ecrireCible, idDeLaPlace, pasDe, projetNeuf, type Operation, type Projet } from '../../src/modele';
import { GAIN, gainDe, preset } from '../unitaires/plugin-gain';
import { ICI, ouvrirLeBureau, TAILLES, toutFermer, type BureauOuvert } from './bureau';
import { MOTEUR } from './lancer';
import { MELODIE, s } from './parcours';

afterEach(toutFermer);

const PLUGINS = join(dirname(MOTEUR), 'plugins');
const BUILD = join(import.meta.dirname, '../../../build');
const A = `${ICI}.atelier`;
const BOUTONS = { id: '54414B4F4553534149424F5500000001', nom: 'Essai Buttons', editeur: 'TakoTakt' } as const;
const numero = (r: number): number => 0x40000000 + r * 7919;
const PLACE = { tranche: MELODIE, rang: 0, id: idDeLaPlace(0) } as const;
const cible = (k: number): string => ecrireCible(idDeLaPlace(k), 0);
const morceau = (b: BureauOuvert): Promise<string> =>
  b.app
    .page(`(() => { const r = (x) => Array.isArray(x) ? x.map(r) : x !== null && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, r(x[k])])) : x;
    const { ecran, ...p } = ${A}.projet; return JSON.stringify(r(p)); })()`);
/** Ce que chaque pas dit de cette place ; null : rien. */
const verrous = (b: BureauOuvert, k = 0): Promise<(number | null)[]> =>
  b.app.page(`${A}.projet.pistes[${MELODIE}].pas.slice(0, 16).map((x) => x.verrous[${s(cible(k))}] ?? null)`);

/** Où en est ce qu'on entend, et une main dans la fenêtre du plugin : ce que le moteur en dirait. */
const OUTILS = `(() => {
  const { magasin } = ${ICI};
  let zero = -Infinity;
  magasin.entendre((m) => { if (m.type === 'position') zero = m.lecture === 0 ? -Infinity : Math.max(zero, m.pas_morceau - performance.now() * m.tempo / 15000); });
  window.ou = () => zero + performance.now() * magasin.position.tempo / 15000;
  window.jusqua = async (pas) => { while (!(window.ou() >= pas)) await new Promise((ok) => setTimeout(ok, 1)); };
  window.tourner = (bouton, valeur, place = 0, geste = 1) => magasin.recevoir([{ type: 'plugin_tourne', tranche: ${MELODIE}, emplacement: 0,
    id: ${s(BOUTONS.id)}, bouton, nom: 'Knob', unite: '', defaut: 0, crans: 0, valeur, texte: '', geste, place }]);
})()`;

let n = 0;
async function ouvrir(
  nom: string,
  plugin: { id: string; nom: string; editeur: string },
  etat: string,
  ...plus: Operation[]
): Promise<BureauOuvert> {
  const la = join(BUILD, 'essais-app', `rec-greffons-${process.pid}-${++n}`);
  rmSync(la, { recursive: true, force: true });
  const [garde, icloud] = [join(la, 'garde'), join(la, 'icloud')];
  for (const d of [garde, icloud]) mkdirSync(d, { recursive: true });
  const pas = Array.from({ length: 16 }, () => pasDe({ 'pas.actif': 1, 'pas.note': 60 }));
  const operations: Operation[] = [
    { op: 'poser_pas', tranche: MELODIE, rang: 0, pas },
    {
      op: 'poser_effet',
      tranche: MELODIE,
      emplacement: 0,
      effet: { sorte: 'plugin', reglages: {}, plugin: { ...plugin, etat } },
    },
    ...plus,
  ];
  const projet = operations.reduce<Projet>((p, o) => appliquer(p, o).projet, projetNeuf('REC'));
  const env = {
    ATELIER_PLUGINS: ['essai', 'boutons'].map((d) => join(PLUGINS, d)).join(':'),
    ATELIER_PLUGINS_GARDE: garde,
    ATELIER_DOSSIER: icloud,
  };
  const b = await ouvrirLeBureau(nom, TAILLES.portable, { projet, env, lieu: 'compose' });
  await b.app.page(`(${OUTILS}, ${ICI}.bureau.choisir(${MELODIE}))`);
  await b.attendre('il est là', `${A}.plugins.etat(${MELODIE}, 0, ${s(plugin.id)}) === 'la'`);
  await b.attendre('son état', `${A}.projet.pistes[${MELODIE}].effets[0].plugin.etat !== ''`);
  await b.image();
  return b;
}
const tenir = (place: number, bouton: number): Operation => ({
  op: 'tenir_bouton',
  tranche: MELODIE,
  emplacement: 0,
  place,
  bouton: { bouton, nom: `Knob ${place}` },
  valeur: 0.2,
});
const enregistrer = async (b: BureauOuvert): Promise<void> => {
  await b.cliquer('REC');
  await b.cliquer('lecture');
  await b.attendre('la prise', `${ICI}.prise.ouverte`);
};
/** L'arrête, laisse au plugin le temps de redire son état, puis défait une fois. */
const arreterEtDefaire = async (b: BureauOuvert): Promise<void> => {
  await b.cliquer('lecture');
  await b.attendre('fermée', `!${ICI}.prise.ouverte`);
  await b.app.page('new Promise((ok) => setTimeout(ok, 1500))');
  await b.cliquer('défaire');
};

describe('REC et la fenêtre d’un plugin', () => {
  it('un bouton des huit s’écrit pas après pas, puis revient ; ce que le plugin change de lui-même ne s’écrit pas', async () => {
    const b = await ouvrir('rec-greffon-tourne', BOUTONS, '', tenir(0, numero(10)));
    const neuf = await morceau(b);
    await enregistrer(b);
    const vus = await b.app.page<[number, number][]>(`(async () => {
      const vus = [];
      await window.jusqua(18.3);
      while (window.ou() < 26.4) {
        const v = 0.3 + (window.ou() - 18.3) / 20;
        window.tourner(${numero(10)}, v);
        vus.push([window.ou(), v]);
        await new Promise((ok) => setTimeout(ok, 30));
      }
      await window.jusqua(31);
      return vus;
    })()`);
    const lus = await verrous(b);
    for (let k = 3; k <= 10; k++) {
      const alors = vus.filter(([x]) => x > 16 + k - 0.8 && x < 16 + k + 0.8).map(([, v]) => v);
      expect(lus[k], `pas ${k}`).toBeGreaterThanOrEqual(Math.min(...alors));
      expect(lus[k], `pas ${k}`).toBeLessThanOrEqual(Math.max(...alors));
    }
    expect([lus[0], lus[1], lus[14], lus[15]]).toEqual([null, null, null, null]);
    expect(await b.valeur(PLACE)).toBe(0.2);
    // Un réglage tout fait, choisi chez lui : au morceau, pas dans les pas.
    await b.app.page(`(async () => { window.tourner(${numero(10)}, 0.9, 0, 0); await window.jusqua(37); })()`);
    expect(await verrous(b)).toEqual(lus);
    expect(await b.valeur(PLACE)).toBe(0.9);
    await arreterEtDefaire(b);
    expect(await morceau(b)).toBe(neuf);
    await b.sansReproche();
  });

  it('un bouton qui n’y était pas y vient, le son pas ouvert en grand, s’écrit, et le son revient ; un seul « défaire »', async () => {
    // La vraie fenêtre, cachée : sa case se coche seule et met le gain de 0,5 à 0,25.
    const etat = preset(GAIN.id, new Uint8Array(new Float64Array([0.5, 0, 0.015]).buffer));
    const b = await ouvrir('rec-greffon-vient', GAIN, etat);
    const neuf = await morceau(b);
    expect(await b.app.page(`${ICI}.bureau.lieu`)).toBe('compose');
    await enregistrer(b);
    await b.app.page(`(async () => { await window.jusqua(20.2); ${A}.plugins.ouvrir(${MELODIE}, 0); })()`);
    await b.attendre('il est venu', `${A}.projet.pistes[${MELODIE}].effets[0].plugin.boutons?.[0]?.bouton === 0`);
    await b.app.page('window.jusqua(30)');
    const lus = await verrous(b);
    const ecrits = lus.flatMap((v, k) => (v === null ? [] : [[k, v]]));
    expect(ecrits.length).toBeGreaterThan(0);
    expect(ecrits.length).toBeLessThan(6);
    for (const [, v] of ecrits) expect(v).toBe(0.25);
    await b.cliquer('REC');
    await b.attendre('fermée', `!${ICI}.prise.ouverte`);
    // La case a sauté d'un coup : le son est revenu où il était avant elle.
    expect(await b.valeur(PLACE)).toBe(0.5);
    const defait = await b.app.page<number>(`(async () => {
      await new Promise((ok) => setTimeout(ok, 1500));
      let n = 0;
      while (${A}.aAnnuler !== null && n < 9) { ${A}.annuler(); n++; }
      return n;
    })()`);
    expect(defait).toBe(1);
    // L'état de sa fenêtre, qu'on relit quand elle s'ouvre, n'est pas de la prise ; son gain, lui, n'a pas bougé.
    const sansEtat = (t: string): string => t.replace(/"etat":"[^"]*"/, '');
    const apres = await morceau(b);
    expect(sansEtat(apres)).toBe(sansEtat(neuf));
    const etatApres = await b.app.page<string>(`${A}.projet.pistes[${MELODIE}].effets[0].plugin.etat`);
    expect(gainDe(etatApres)).toBe(0.5);
    await b.sansReproche();
  });

  it('les huit prises et menées : un neuvième ne s’écrit pas, et la pieuvre le dit une fois', async () => {
    const pleines = Array.from({ length: 8 }, (_, k): Operation[] => [
      tenir(k, numero(10 + k)),
      { op: 'verrouiller', tranche: MELODIE, pas: k, cible: cible(k), valeur: 0.5 },
    ]).flat();
    const b = await ouvrir('rec-greffon-plein', BOUTONS, '', ...pleines);
    const neuf = await morceau(b);
    await enregistrer(b);
    await b.app.page(`(async () => {
      window.dits = [];
      const { briques } = ${ICI}, passer = briques.passer.bind(briques);
      briques.passer = (d, e, ...x) => { if (d === 'annonce-oups') window.dits.push(e.quoi); return passer(d, e, ...x); };
      await window.jusqua(18);
      for (let k = 0; k < 20; k++) { window.tourner(${numero(30)}, k / 20, 255); await new Promise((ok) => setTimeout(ok, 30)); }
      await window.jusqua(28);
    })()`);
    expect(await b.app.page('window.dits')).toEqual(['Eight knobs at most']);
    expect(await morceau(b)).toBe(neuf);
    await b.sansReproche();
  });
});
