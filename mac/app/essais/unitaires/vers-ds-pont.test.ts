// Envoyer un morceau à la DS, devant le faux pont (S652) : ce que l'écran S653 peut en attendre, dans l'ordre où il s'en sert.
import { expect, it } from 'vitest';

import { FauxPont } from '../../src/interface/etat/faux';
import { choixDOffice, projetNeuf, versDs } from '../../src/modele';
import type { EtatVersDs, Pont } from '../../src/pont/api';

it('dit ce qui se perd, prépare, envoie, et suit', async () => {
  const faux = new FauxPont();
  const pont: Pont = faux;
  const vers = pont.versDs;
  if (vers === undefined) throw new Error('pas de DS ici');
  const p = projetNeuf('Moon');
  const { demande, bras } = versDs(p, choixDOffice(p));
  expect(bras.map((b) => b.place)).toEqual([0, 1, 2, 3, 4]);

  const vus: EtatVersDs[] = [];
  const fin = vers.suivre((e) => vus.push(e));
  const { destinations } = await vers.chercher(true);
  expect(destinations.map((d) => d.sorte)).toEqual(['carte', 'console']);
  const pret = await vers.preparer(demande);
  if (!pret.ok) throw new Error(pret.raison);
  expect(faux.versDs.demandes).toEqual([demande]);

  // Un envoi qu'on mène à la main : il avance, puis finit sous un nom libre.
  faux.versDs.retenir = true;
  const envoi = vers.envoyer(pret.pret, 'console-1');
  faux.versDs.changer({ envoi: { vers: destinations[1] ?? raise(), part: 0.5 } });
  faux.versDs.finir({ ok: true, fichier: 'moon_2' });
  expect(await envoi).toEqual({ ok: true, fichier: 'moon_2' });
  expect(vus.map((e) => e.envoi?.part ?? null)).toEqual([null, 0, 0.5, null]);

  // Arrêté, puis une destination qui n'est plus là, puis un refus.
  const arrete = vers.envoyer(pret.pret, 'carte-1');
  vers.arreter();
  expect(await arrete).toMatchObject({ ok: false, raison: 'arret' });
  faux.versDs.changer({ destinations: [] });
  expect(await vers.envoyer(pret.pret, 'carte-1')).toMatchObject({ ok: false, raison: 'partie' });
  faux.versDs.refus = 'lourd';
  expect(await vers.preparer(demande)).toMatchObject({ ok: false, raison: 'lourd' });
  fin();
});
const raise = (): never => {
  throw new Error('aucune console');
};
