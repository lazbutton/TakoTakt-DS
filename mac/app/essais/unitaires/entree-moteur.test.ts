// L'entrée son, avec le vrai moteur lancé sans son : son entrée est un câble qui ramène ce qu'il joue (materiel/entree_essai.h).
// De `entree.ouvrir()` à la prise, par le vrai protocole : deux mesures d'un morceau qui joue reviennent à leur place.
import { join } from 'node:path';

import { afterEach, expect, it } from 'vitest';

import { EntreeDuSon } from '../../src/interface/etat/entree.svelte';
import { Magasin } from '../../src/interface/etat/magasin.svelte';
import { compiler, projetNeuf, appliquer } from '../../src/modele';
import { Moteur } from '../../src/principal/moteur';
import type { EtatMoteur, MessageDeLInterface, MessageDuMoteur, Pont } from '../../src/pont/api';
import { BUILD } from './dossier';

let moteur: Moteur | null = null;
afterEach(async () => {
  await moteur?.arreter();
  moteur = null;
});

async function quand(voir: () => boolean, quoi: string, secondes = 20): Promise<void> {
  for (let t = 0; !voir(); t++) {
    if (t > secondes * 200) throw new Error(`rien ne vient : ${quoi}`);
    await new Promise((suite) => setTimeout(suite, 5));
  }
}

/** Un magasin et le vrai moteur, sans fenêtre : ce que fait le processus principal entre les deux. */
async function relier(): Promise<Magasin> {
  const etats: ((e: EtatMoteur) => void)[] = [];
  const oreilles: ((lot: MessageDuMoteur[]) => void)[] = [];
  const vrai = new Moteur({
    programme: join(BUILD, 'moteur', 'atelier-moteur'),
    versionApp: '1',
    sansSon: true,
    change: (e) => etats.forEach((f) => f(e)),
    recu: (m) => oreilles.forEach((f) => f([m])),
  });
  moteur = vrai;
  const m = new Magasin();
  const pont: Pick<Pont, 'moteur'> = {
    moteur: {
      etat: () => Promise.resolve(vrai.etat),
      suivre: (f) => (etats.push(f), () => undefined),
      envoyer: (_lancement, lot) => (vrai.envoyer([...lot]), Promise.resolve([])),
      recevoir: (f) => (oreilles.push(f), () => undefined),
      relancer: () => undefined,
    },
  };
  m.brancher(pont as Pont);
  vrai.lancer();
  await quand(() => m.pret, 'le moteur');
  return m;
}

it('deux mesures de ce qui joue reviennent à leur place, et un WAV les range', { timeout: 60_000 }, async () => {
  const m = await relier();
  const e = new EntreeDuSon(m, () => ({}));
  e.brancher();
  // À 240, une mesure dure une seconde : un coup de grosse caisse sur la première noire de chacune.
  let p = projetNeuf('');
  for (const [adresse, valeur] of [
    [{ tranche: 255, rang: 0, id: 'morceau.tempo' }, 240],
    [{ tranche: 4, rang: 0, id: 'frappe.actif' }, 1],
  ] as const)
    p = appliquer(p, { op: 'regler', adresse, valeur }).projet;
  m.envoyer(...(compiler(p) as MessageDeLInterface[]));
  e.lire();
  await quand(() => e.choix.length > 0, 'les entrées');
  expect(e.choix.map((x) => x.id)).toEqual(['cable', 'cable-mono']);
  expect(await e.ouvrir()).toBe(true);
  expect(e.ouverte?.canaux).toBe(2);

  m.envoyer({ type: 'transport', lecture: 1, mesure: 0 });
  await quand(() => e.niveau > 0.05, 'le niveau');
  e.mesures = 2;
  e.depart = 'bar';
  expect(await e.commencer()).toBe(true);
  await quand(() => e.etat === 'prete', 'la prise');
  const { prise } = e;
  if (prise === null) throw new Error('aucune prise');
  expect([prise.mesures, prise.tempo, prise.trames, prise.frequence]).toEqual([2, 240, 96_000, 48_000]);
  expect((prise.noire ?? -1) % 4).toBe(0);
  // Le coup de chaque mesure commence à sa barre, à deux millisecondes près.
  const cote = prise.cotes[0] ?? new Float32Array();
  for (const mesure of [0, 1]) {
    const de = mesure * 48_000;
    const seuil = 0.1 * prise.crete;
    let i = Math.max(de - 2400, 0);
    while (i < cote.length && Math.abs(cote[i] ?? 0) < seuil) i++;
    console.info(`    mesure ${mesure} : le coup à ${((i - de) / 48).toFixed(2)} ms de sa barre`);
    expect(Math.abs(i - de)).toBeLessThan(96 + 96); // le coup met jusqu'à deux millisecondes à monter
  }
  e.fermer();
  m.envoyer({ type: 'transport', lecture: 0, mesure: 0 });
});
