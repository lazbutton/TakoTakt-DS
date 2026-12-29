// Une app qui écrit sans arrêt dans le dossier des morceaux, dans son propre processus (morceaux.test.ts en lance deux sur
// le même dossier, ou en tue une au milieu). Elle fait ce que fait la vraie page : elle tient un morceau et sa marque, y
// ajoute une ligne à elle, et l'enregistre. Ce qu'on lui a dit écrit part sur sa sortie, une ligne chacun.
//
//   node marteau.mjs <iCloud> <données> <atelier-moteur> <appareil> <graine> <combien>
import { mkdir, rename } from 'node:fs/promises';
import { basename, join } from 'node:path';

import type { FichierLu } from '../../src/pont/api';
import { Morceaux } from '../../src/principal/morceaux';

const [icloud = '', donnees = '', programme = '', appareil = '', graine = '1', combien = '100'] = process.argv.slice(2);
let h = Number(graine) * 7919 + 17;
/** Un tirage de 0 à 1 (mulberry32), le même pour la même graine. */
const hasard = (): number => {
  h = (h + 0x6d2b79f5) | 0;
  let t = Math.imul(h ^ (h >>> 15), 1 | h);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
};
const un = <T>(l: readonly T[]): T | undefined => l[Math.floor(hasard() * l.length)];

const m = new Morceaux({
  endroits: [{ sorte: 'icloud', dans: icloud }],
  donnees,
  programme,
  appareil: () => Promise.resolve(appareil),
  jeter: async (chemin) => {
    const corbeille = join(donnees, 'corbeille');
    await mkdir(corbeille, { recursive: true });
    await rename(chemin, join(corbeille, `${process.hrtime.bigint()} ${basename(chemin)}`));
  },
  journal: (t) => void process.stderr.write(t),
});

const lignesDe = (texte: string): string[] => (JSON.parse(texte) as { lignes: string[] }).lignes;
interface Ouvert {
  chemin: string | null;
  marque?: string;
  lignes: string[];
}
let ici: Ouvert = { chemin: null, lignes: [] };
const tenir = (lu: Pick<FichierLu, 'chemin' | 'texte' | 'marque'>): void => {
  ici = {
    chemin: lu.chemin,
    lignes: lignesDe(lu.texte),
    ...(lu.marque === undefined ? {} : { marque: lu.marque }),
  };
};
const dire = (quoi: object): void => void process.stdout.write(`${JSON.stringify(quoi)}\n`);

const repris = await m.reprendre();
dire({ pret: true, repris });
let [ecrits, separes, relus] = [0, 0, 0];
for (let n = 0; ecrits < Number(combien); n++) {
  const quoi = hasard();
  if (quoi < 0.18) {
    // Ouvrir un autre morceau, ou en commencer un. Souvent l'un des trois derniers : c'est là que l'autre app est aussi.
    const la = await m.lister();
    const choisi = la.ok && la.morceaux.length > 0 && hasard() < 0.93 ? un(la.morceaux.slice(0, 3)) : undefined;
    if (choisi === undefined) ici = { chemin: null, lignes: [] };
    else {
      const lu = await m.lire(choisi.chemin);
      if (lu.ok) tenir(lu);
    }
  } else if (quoi < 0.3) {
    if (ici.chemin === null || ici.marque === undefined) continue;
    const r = await m.relire(ici.chemin, ici.marque);
    if (r.ok && r.lu !== null) {
      relus++;
      tenir(r.lu);
    }
  } else if (quoi < 0.33) {
    if (ici.chemin === null) continue;
    const r = await m.renommer(ici.chemin, un(['Night Bus', 'night bus', 'Kelp', 'Low Tide', 'Harbour']) ?? 'Kelp');
    if (r.ok) ici = { ...ici, chemin: r.chemin };
  } else if (quoi < 0.35) {
    if (ici.chemin === null) continue;
    await m.jeter(ici.chemin);
  } else {
    const ligne = `${appareil}.${graine}.${n}`;
    const lignes = [...ici.lignes, ligne];
    const texte = JSON.stringify({ lignes });
    const r = await (ici.chemin === null ? m.ranger('Techno', texte) : m.ecrire(ici.chemin, texte, ici.marque));
    if (!r.ok) {
      dire({ rate: r.raison, detail: r.detail });
      continue;
    }
    ici = { chemin: r.chemin, marque: r.marque, lignes };
    ecrits++;
    if (r.separe) separes++;
    dire({ ecrit: ligne });
  }
}
dire({ fini: true, ecrits, separes, relus });
