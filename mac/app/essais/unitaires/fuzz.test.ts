// Des fichiers hostiles, inventés (S44). De vrais fichiers sont abîmés, un geste après l'autre, et donnés au modèle :
// un .atelier, un son, « Mes sons », la réponse de l'import. Chacun se relit ou se refuse avec les mots du modèle
// (ErreurProjet), jamais autrement ; relu, il s'écrit et se relit pareil, et tout ce qu'il ferait envoyer au moteur
// passe la porte du processus principal (pont/valider.ts).
//
// Dans « npm test », un passage court et semé. Dix minutes, sur un seul fil :
//   ATELIER_FUZZ=600 npx vitest run essais/unitaires/fuzz.test.ts --testTimeout=0
// (ATELIER_FUZZ_GRAINE=n part d'ailleurs). Un défaut écrit son fichier dans mac/build/fuzz/modele/ et dit son tour.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { coder } from '../../src/gen/protocole';
import { ajouter, CLE, lireMiens, type Rangement } from '../../src/interface/ecrans/sonotheque/miens';
import {
  avecLeContinu,
  chargerSon,
  compiler,
  croiser,
  ecrireFichierSon,
  ecrireProjet,
  ErreurOperation,
  ErreurProjet,
  Historique,
  importerProjet,
  lireFichierSon,
  lireProjet,
  projetNeuf,
  SORTES,
  varier,
  type FichierSon,
  type Messages,
  type Operation,
  type Projet,
} from '../../src/modele';
import { Hasard, pisteAuHasard } from '../../src/modele/essais/hasard';
import { valider } from '../../src/pont/valider';
import { Corpus } from './abimer';

const SECONDES = Number(process.env['ATELIER_FUZZ'] ?? 0);
const GRAINE = Number(process.env['ATELIER_FUZZ_GRAINE'] ?? 44);
const MAC = join(import.meta.dirname, '..', '..', '..');
const VECTEURS = join(MAC, 'contrats', 'vecteurs');
const TROUVES = join(import.meta.dirname, 'fuzz-trouves');

const lire = (...ou: string[]): string => readFileSync(join(...ou), 'utf8');

/** Tout ce que le projet fait envoyer passe la porte du principal, et tient dans une trame. */
function envoyable(p: Projet): void {
  for (const m of compiler(p)) coder(valider(m));
}

function unProjet(texte: string): void {
  const p = lireProjet(texte);
  const ecrit = ecrireProjet(p);
  if (ecrireProjet(lireProjet(ecrit)) !== ecrit) throw new Error('un projet réécrit a changé');
  envoyable(p);
}

/** Ce qu'on fait des pistes d'un projet relu, aussi abîmé soit-il, s'écrit, se relit, part au moteur et s'annule. */
function sesPistes(p: Projet, h: Hasard): void {
  const [histoire, depart] = [new Historique(p), ecrireProjet(p)];
  const dire = (messages: Messages): void => {
    for (const m of messages) coder(valider(m));
  };
  for (let i = 0; i < 4; i++) {
    const q = histoire.projet;
    const o: Operation = q.places.length === 0 ? { op: 'ajouter_piste', sorte: h.un(SORTES) } : pisteAuHasard(h, q);
    dire(histoire.faire(avecLeContinu(q, o)));
    unProjet(ecrireProjet(histoire.projet));
  }
  while (histoire.aAnnuler !== null) dire(histoire.annuler());
  if (ecrireProjet(histoire.projet) !== depart) throw new Error('les pistes annulées ne rendent pas le projet');
}

const NEUF = projetNeuf('Fuzz');
function unSon(s: FichierSon): void {
  const ecrit = ecrireFichierSon(s);
  if (ecrireFichierSon(lireFichierSon(ecrit)) !== ecrit) throw new Error('un son réécrit a changé');
  for (const piste of [0, 4]) {
    const h = new Historique(NEUF);
    try {
      h.faire(chargerSon(NEUF, piste, 'miens/x', s));
    } catch (e) {
      // Un son ne va pas partout (un kit sur une piste) : le modèle le dit.
      if (e instanceof ErreurProjet || e instanceof ErreurOperation) continue;
      throw e;
    }
    envoyable(h.projet);
  }
}

interface Cible {
  nom: string;
  depart: readonly string[];
  /** Lève une ErreurProjet, ou va au bout. */
  /** « tout » : sans rien laisser au hasard. */
  jouer(texte: string, h: Hasard, tout: boolean): void;
  /** Le nombre de tours du passage court. */
  tours: number;
}

const projets = readdirSync(join(VECTEURS, 'projets'))
  .filter((f) => f.endsWith('.atelier'))
  .map((f) => lire(VECTEURS, 'projets', f));
const imports = [lire(VECTEURS, 'import', 'demo.json'), lire(VECTEURS, 'projets', 'import_a_la_main.json')];
const sons = readdirSync(join(MAC, 'sons'), { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .flatMap((d) =>
    readdirSync(join(MAC, 'sons', d.name))
      .filter((f) => f.endsWith('.json'))
      .slice(0, 3)
      .map((f) => lire(MAC, 'sons', d.name, f)),
  );
const lus = sons.map(lireFichierSon);
const bonSon = lus.find((s) => s.futs === null) as FichierSon;
const bonKit = lus.find((s) => s.futs !== null) as FichierSon;
const SDS = new Uint8Array(readFileSync(join(VECTEURS, 'import', 'demo.sds')));

/** « Mes sons », tels que le localStorage les garde. */
function rangement(contenu: string): Rangement & { contenu: string } {
  return {
    contenu,
    getItem(cle) {
      return cle === CLE ? this.contenu : null;
    },
    setItem(_, v) {
      this.contenu = v;
    },
  };
}
const miens = ((): string => {
  const r = rangement('[]');
  for (const s of sons.slice(0, 3)) ajouter(r, lireFichierSon(s));
  return r.contenu;
})();

const CIBLES: readonly Cible[] = [
  {
    nom: 'projet',
    depart: projets,
    jouer: (t, h, tout) => {
      unProjet(t);
      if (tout || h.chance(0.3)) sesPistes(lireProjet(t), h);
    },
    tours: 1500,
  },
  {
    nom: 'son',
    depart: sons,
    jouer: (t, h, tout) => {
      const s = lireFichierSon(t);
      unSon(s);
      // Varier et Croiser partent d'un son qu'on a reçu : ce qu'ils en font va au moteur aussi.
      if (!tout && !h.chance(0.02)) return;
      for (const v of varier(s, h.entier(1000)).slice(0, 2)) unSon(v);
      // Un kit ne se croise qu'avec des kits.
      const autre = s.futs === null ? bonSon : bonKit;
      unSon(croiser([s, autre, s, autre], h.part(), h.part()));
    },
    tours: 1500,
  },
  {
    nom: 'import',
    depart: imports,
    jouer: (t) => {
      let v: unknown;
      try {
        v = JSON.parse(t);
      } catch {
        return;
      }
      const p = importerProjet(v, SDS);
      unProjet(ecrireProjet(p));
    },
    tours: 600,
  },
  {
    nom: 'mes-sons',
    depart: [miens],
    jouer: (t) => {
      // Ne lève jamais : ce qui ne se relit pas ne se montre pas, et reste où il est.
      const r = rangement(t);
      for (const m of lireMiens(r)) unSon(m.son);
      ajouter(r, bonSon);
      if (lireMiens(r).length === 0) throw new Error('un son gardé ne se retrouve pas');
    },
    tours: 300,
  },
];

function essayer(c: Cible, texte: string, h: Hasard, tout = false): boolean {
  try {
    c.jouer(texte, h, tout);
    return true;
  } catch (e) {
    if (e instanceof ErreurProjet && c.nom !== 'mes-sons') return false;
    throw e;
  }
}

describe('le fuzz du modèle', () => {
  it.each(CIBLES)('$nom : relu, ou refusé avec ses mots', { timeout: SECONDES > 0 ? 0 : 120_000 }, (c) => {
    const avertir = console.warn;
    console.warn = () => undefined; // « Mes sons » nomme chacun de ceux qui ne se relisent pas
    try {
      const h = new Hasard(GRAINE);
      const corpus = new Corpus(h, c.depart, [...projets, ...sons, ...imports]);
      const fin = SECONDES > 0 ? performance.now() + SECONDES * 1000 : Infinity;
      let [tour, relus] = [0, 0];
      for (; SECONDES > 0 ? performance.now() < fin : tour < c.tours; tour++) {
        const texte = corpus.suivant();
        try {
          if (essayer(c, texte, h)) {
            relus++;
            corpus.garder(texte);
          }
        } catch (e) {
          const ou = join(MAC, 'build', 'fuzz', 'modele');
          mkdirSync(ou, { recursive: true });
          writeFileSync(join(ou, `${c.nom}-${tour}.json`), texte);
          throw new Error(`${c.nom}, graine ${GRAINE}, tour ${tour} : ${(e as Error).stack ?? String(e)}`, {
            cause: e,
          });
        }
      }
      if (SECONDES > 0)
        writeFileSync(
          join(MAC, 'build', 'fuzz', `modele-${c.nom}.txt`),
          `${c.nom} : ${tour} fichiers en ${SECONDES} s, ${relus} relus\n`,
        );
      // Sinon il ne passerait que la porte.
      expect(relus).toBeGreaterThan(tour / 50);
    } finally {
      console.warn = avertir;
    }
  });

  it.each(CIBLES)('$nom : ce que le fuzz a déjà trouvé', (c) => {
    const ou = join(TROUVES, c.nom);
    if (!existsSync(ou)) return;
    for (const f of readdirSync(ou)) expect(() => essayer(c, lire(ou, f), new Hasard(1), true), f).not.toThrow();
  });
});
