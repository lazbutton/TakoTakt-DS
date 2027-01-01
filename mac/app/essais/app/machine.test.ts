// Un bras joue une machine, à l'écran, devant le vrai moteur : on la branche, on choisit sa sortie et son canal, ses notes y
// partent, son dessin vit et sa voix se tait ; on revient. Sur le Mac, la machine est un faux port (faux-ports.ts) : aucun
// vrai port ne s'ouvre. Les photos : mac/build/bureau-photos/machine-… et bras-photos/machine-…
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { ETAT, IPHONES, ouvrirLesBras, toutFermerLesCoques } from './bras';
import { ICI, ouvrirLeBureau, TAILLES, toutFermer } from './bureau';
import { attendreUnFait, fauxPorts } from './faux-ports';
import { BUILD } from './parcours';

afterEach(async () => {
  await toutFermerLesCoques();
  await toutFermer();
});

const [BASSE, KIT] = [1, 4];
const dossierDe = (quoi: string): string => {
  const d = join(BUILD, '..', quoi);
  mkdirSync(d, { recursive: true });
  return d;
};
const BRANCHES = { type: 'midi_ports', entrees: [], sorties: [{ id: 'synthe', nom: 'Synthe' }, { id: 'autre', nom: 'Autre' }], sortie: '' }; // prettier-ignore

describe('sur l’iPhone', () => {
  for (const [nom, iphone] of [
    ['pro', IPHONES.pro],
    ['petit', IPHONES.petit],
  ] as const)
    // prettier-ignore
    it(`on branche, on règle, on revient : ${nom}`, async () => {
      const b = await ouvrirLesBras(`machine-${nom}`, iphone);
      const photo = async (quoi: string): Promise<void> => {
        await b.image();
        copyFileSync(await b.photo(`machine-${quoi}`), join(dossierDe('bras-photos'), `machine-${nom}-${quoi}.png`));
      };
      const juger = async (ou: string): Promise<void> => {
        expect(await b.hors(), ou).toEqual([]);
        expect(await b.petites(/^touche/), ou).toEqual([]);
      };
      await b.page(`${ETAT}.bras.choisir(${BASSE})`);
      await b.toucher('onglet sound');
      await b.toucher('la liste des sons');
      await photo('liste');
      await juger('la liste');
      await b.toucher('famille 11');
      expect(await b.valeur({ tranche: BASSE, rang: 0, id: 'piste.machine' })).toBe(1);
      // Rien de branché : il le dit.
      await photo('rien');
      await juger('rien');
      await b.page(`${ETAT}.atelier.claviers.prendre(${JSON.stringify(BRANCHES)})`);
      await b.image();
      await b.toucher('sortie 1');
      await b.toucher('réglage piste.canal@0');
      await b.glisser('réglage piste.canal@0', 40);
      expect(await b.valeur({ tranche: BASSE, rang: 0, id: 'piste.canal' })).toBeGreaterThan(1);
      await photo('sortie');
      await juger('la sortie');
      await b.toucher('groupe machine');
      await photo('controles');
      await juger('les contrôles');
      await b.toucher('groupe main');
      await photo('molettes');
      // Il joue : sa voix se tait, son dessin vit.
      await b.page(`${ETAT}.atelier.faireJouer()`);
      await b.attendre('son dessin vit', `${ETAT}.atelier.claviers.force(${BASSE}) > 0.3`);
      expect(await b.page(`Math.max(...(${ETAT}.atelier.niveaux.tranches[${BASSE}] ?? [-120]))`)).toBeLessThan(-90);
      await b.page(`${ETAT}.atelier.faire({ op: 'regler', adresse: { tranche: ${BASSE}, rang: 0, id: 'motif.octave' }, valeur: 1 })`);
      await b.toucher('la sortie');
      await photo('joue');
      await b.toucher('jouer ici');
      expect(await b.valeur({ tranche: BASSE, rang: 0, id: 'piste.machine' })).toBe(0);
      // Un kit aussi.
      await b.page(`${ETAT}.bras.choisir(${KIT})`);
      await b.image();
      await b.toucher('la liste des sons');
      await photo('kit-liste');
      await juger('la liste d’un kit');
      await b.toucher('une machine');
      await photo('kit');
      await juger('un kit');
    });
});

it('sur le Mac : on branche, ses notes arrivent au port, on revient', async () => {
  const faux = fauxPorts('machine');
  const ports = join(BUILD, `ports-machine-${process.pid}`, 'ports.txt');
  writeFileSync(ports, 's\tsynthe\tSynthe\ns\tautre\tAutre\n');
  const b = await ouvrirLeBureau('machine', TAILLES.portable, { env: faux.env });
  const photo = async (quoi: string): Promise<void> => {
    await b.souris('mouseMoved', 4, 4, { button: 'none' });
    await new Promise((ok) => setTimeout(ok, 220));
    await b.image();
    copyFileSync(await b.photo(`machine-${quoi}`), join(dossierDe('bureau-photos'), `machine-${quoi}.png`));
  };
  const machine = (tranche = BASSE): Promise<number> => b.valeur({ tranche, rang: 0, id: 'piste.machine' });
  await b.app.page(`${ICI}.bureau.choisir(${BASSE})`);
  await b.cliquer('SOUND');
  await photo('avant');
  await b.cliquer('une machine');
  expect([await machine(), await b.app.page(`${ICI}.son.etape`)]).toEqual([1, 'machine']);
  await b.attendre('les sorties', `${ICI}.atelier.claviers.sortiesDeMachine.length === 2`);
  await b.image();
  await b.cliquer('sortie 1');
  await photo('bras');
  expect([await b.hors(), await b.petites()]).toEqual([[], []]);
  await b.cliquer('page 2');
  await photo('controles');
  await b.cliquer('page 1');
  await b.app.page(`${ICI}.atelier.faireJouer()`);
  const notes = (etat: number): number => faux.dits().filter((d) => d.quoi === 'envoi' && d.port === 'synthe' && d.octets.length === 3 && (d.octets[0] ?? 0) >> 4 === etat && (d.octets[2] ?? 0) !== 64).length; // prettier-ignore
  await attendreUnFait('des notes au port', () => notes(9) > 8);
  await b.attendre('son dessin vit', `${ICI}.atelier.claviers.force(${BASSE}) > 0.3`);
  await photo('joue');
  // Une molette tournée part en contrôle.
  await b.app.page(`${ICI}.atelier.regler({ tranche: ${BASSE}, rang: 0, id: 'macro.valeur' }, 100)`);
  await attendreUnFait('un contrôle au port', () =>
    faux.dits().some((d) => d.port === 'synthe' && d.octets[0] === 0xb0 && d.octets[1] === 74 && d.octets[2] === 127),
  );
  // Revenu à ses voix en pleine lecture, rien ne reste tenu au bout du câble.
  await b.cliquer('jouer ici');
  expect(await machine()).toBe(0);
  const tenues = (): number => {
    const la = new Set<number>();
    for (const d of faux.dits()) {
      if (d.quoi !== 'envoi' || d.port !== 'synthe') continue;
      for (let i = 0; i + 2 < d.octets.length; i += 3) {
        const [e = 0, n = 0] = d.octets.slice(i);
        if (e >> 4 === 9) la.add(n);
        if (e >> 4 === 8) la.delete(n);
      }
    }
    return la.size;
  };
  await attendreUnFait('plus rien de tenu', () => tenues() === 0);
  await b.app.page(`${ICI}.bureau.choisir(${KIT})`);
  await b.cliquer('étape kit');
  await b.cliquer('une machine');
  expect(await machine(KIT)).toBe(1);
  await photo('kit');
  expect([await b.hors(), await b.petites()]).toEqual([[], []]);
  expect(await b.plaintes()).toEqual([]);
});
