// La reprise d'un morceau de la DS (mac/PLAN-SIMPLE.md, S217) : il s'ouvre du côté de l'Atelier, et « DS original » le
// fait jouer par la console sans que le morceau ni l'annulation n'en sachent rien. Devant un faux pont, et un faux
// moteur qui tient ce que les messages lui disent. Avec le vrai : essais/app/simple-reprise.test.ts.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Atelier } from '../../src/interface/etat/atelier.svelte';
import { FauxPont } from '../../src/interface/etat/faux';
import { Magasin } from '../../src/interface/etat/magasin.svelte';
import { Original } from '../../src/interface/etat/original.svelte';
import { REPRISE } from '../../src/interface/textes/simple-reprise';
import {
  aLaConsole,
  BATTERIE,
  compiler,
  ecrireProjet,
  importerProjet,
  lireProjet,
  projetNeuf,
  type Messages,
  type Projet,
} from '../../src/modele';
import { FauxMoteur } from '../../src/modele/essais/faux_moteur';
import { Hasard, operationAuHasard } from '../../src/modele/essais/hasard';
import { DEMO, DEMO_SDS } from './demo';
import { FausseHorloge } from './horloge';

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('requestAnimationFrame', () => 1);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const reprise = importerProjet(DEMO, DEMO_SDS);
const cote = (tranche: number) => ({ tranche, rang: 0, id: 'piste.cote' }) as const;
const CONTINU = { tranche: 7, rang: 0, id: 'general.continu' } as const;
/** Ce que le protocole dit du projet et du son ; le transport, les claviers et ce qu'on regarde n'en sont pas. */
const DU_PROJET =
  /^(projet_debut|projet_fin|ds_projet|reglage|reglages|effet|effet_deplacer|scene_deplacer|fil|lfo_dessin|verrou|verrou_frappe|verrou_scene|plugin|plugin_etat)$/;

async function monter() {
  const h = new FausseHorloge();
  const pont = new FauxPont();
  const m = new Magasin(h);
  const a = new Atelier(m);
  a.brancher(pont);
  m.brancher(pont);
  await Promise.resolve();
  pont.demarrer();
  const o = new Original(a);
  let moteur = new FauxMoteur('fil gardé');
  /** Ce que l'effet de la barre fait à chaque changement, puis tout ce qui part au moteur. */
  const partis = (): string[] => {
    o.tenir();
    h.avancer(50);
    const lot = pont.lots.splice(0).flatMap((l) => l.lot);
    moteur.recevoir(lot.filter((x) => DU_PROJET.test(x.type)) as Messages);
    return lot.map((x) => x.type);
  };
  partis();
  return {
    a,
    o,
    pont,
    partis,
    moteurNeuf: () => (moteur = new FauxMoteur('fil gardé')),
    /** Ce que joue le moteur, une fois tout parti : est-ce ce projet ? */
    joue: (p: Projet) => {
      partis();
      expect(moteur.etat()).toEqual(new FauxMoteur('fil gardé').recevoir(compiler(p)).etat());
    },
  };
}

describe('un morceau repris de la DS', () => {
  it('s’ouvre à l’Atelier sur ses cinq pistes, coupe-continu allumé, huit macros par piste, et garde son .sds', async () => {
    const { a, o, joue } = await monter();
    await a.ouvrirImporte(reprise);
    expect(a.places.map((t) => a.valeur(cote(t)))).toEqual([1, 1, 1, 1, 1]);
    expect(a.valeur(CONTINU)).toBe(1);
    for (const t of a.places) expect(a.projet.pistes[t]?.son.macros.map((m) => m.nom)).not.toContain('');
    expect(a.projet.origine?.sds).toBe(Buffer.from(DEMO_SDS).toString('base64'));
    expect([o.offert, o.coche]).toEqual([true, false]);
    joue(a.projet);
  });
});

describe('« DS original »', () => {
  it('coché : la console joue tout, et ni le morceau ni l’annulation ne changent ; décoché, l’Atelier revient', async () => {
    const { a, o, joue, partis } = await monter();
    await a.ouvrirImporte(reprise);
    partis();
    const avant = a.projet;
    o.basculer();
    expect(partis()).toEqual(Array(6).fill('reglage'));
    joue(aLaConsole(avant));
    expect([o.coche, a.annonce?.texte]).toEqual([true, REPRISE.original.allume]);
    // Rien de plus tant que rien n'y touche.
    expect(partis()).toEqual([]);
    o.basculer();
    expect(partis()).toEqual(Array(6).fill('reglage'));
    joue(avant);
    expect([o.coche, a.annonce?.texte]).toEqual([false, REPRISE.original.eteint]);
    expect([a.projet === avant, a.aAnnuler]).toEqual([true, null]);
  });

  it('n’est offert ni à un morceau neuf, ni à un morceau déjà tout entier à la console', async () => {
    const { a, o, partis } = await monter();
    expect(o.offert).toBe(false);
    o.basculer();
    expect([o.coche, partis()]).toEqual([false, []]);
    await a.ouvrirImporte(aLaConsole(reprise));
    expect(o.offert).toBe(false);
    // Une de ses pistes passée à l'Atelier : la console a de quoi la reprendre.
    a.regler(cote(1), 1);
    expect(o.offert).toBe(true);
  });

  it('tient quoi qu’on fasse au morceau : le côté, l’annulation, un essai de son', async () => {
    const { a, o, joue } = await monter();
    await a.ouvrirImporte(reprise);
    o.basculer();
    a.regler(cote(1), 0);
    joue(aLaConsole(a.projet));
    a.annuler();
    expect(a.valeur(cote(1))).toBe(1);
    joue(aLaConsole(a.projet));
    a.essayer({ op: 'regler', adresse: cote(2), valeur: 0 });
    joue(aLaConsole(a.projet));
    a.finirEssai();
    joue(aLaConsole(a.projet));
    // Une piste retirée, une autre neuve à sa tranche : la console n'a pas son son.
    a.faire({ op: 'retirer_piste', tranche: 1 });
    a.faire({ op: 'ajouter_piste', sorte: 'basse' });
    joue(aLaConsole(a.projet));
    a.annuler();
    a.annuler();
    joue(aLaConsole(a.projet));
    o.basculer();
    joue(a.projet);
  });

  it('tient trois cents opérations au hasard, annulations comprises, puis rend le morceau tel qu’il est', async () => {
    const { a, o, joue } = await monter();
    await a.ouvrirImporte(reprise);
    o.basculer();
    const h = new Hasard(217);
    for (let i = 0; i < 300; i++) {
      if (h.entier(6) === 0) a.annuler();
      else a.faire(operationAuHasard(h, a.projet));
      joue(aLaConsole(a.projet));
    }
    expect(o.coche).toBe(true);
    o.basculer();
    joue(a.projet);
  });

  it('revient après l’écoute d’un .sds et après un moteur relancé', async () => {
    const { a, o, pont, joue, partis, moteurNeuf } = await monter();
    await a.ouvrirImporte(reprise);
    o.basculer();
    partis();
    a.ecouter({ cle: 'x', projet: reprise, sds: DEMO_SDS });
    partis();
    a.finirEcoute();
    joue(aLaConsole(a.projet));
    pont.changer({ etat: 'relance', raison: 'arrete', essai: 1 });
    partis();
    moteurNeuf();
    pont.demarrer('arrete');
    joue(aLaConsole(a.projet));
  });

  it('s’en va avec le morceau, et ne s’écrit pas dans son fichier', async () => {
    const { a, o, pont, joue } = await monter();
    let ecrit = '';
    pont.fichiers.enregistrerSous = (_, texte) => {
      ecrit = texte;
      return Promise.resolve({ ok: true, chemin: '/x/a.atelier', nom: 'a' });
    };
    await a.ouvrirImporte(reprise);
    o.basculer();
    expect(await a.enregistrer()).toBe(true);
    expect(o.coche).toBe(true);
    expect(lireProjet(ecrit).places.map((t) => lireProjet(ecrit).pistes[t]?.reglages['piste.cote'])).toEqual(
      Array(BATTERIE + 1).fill(undefined),
    );
    // Rouvert, il est à l'Atelier.
    pont.fichiers.ouvrir = () => Promise.resolve({ ok: true, chemin: '/x/a.atelier', nom: 'a', texte: ecrit });
    await a.ouvrir();
    expect([o.coche, o.offert]).toEqual([false, true]);
    joue(a.projet);
    o.basculer();
    pont.fichiers.ouvrir = () =>
      Promise.resolve({ ok: true, chemin: '/x/b.atelier', nom: 'b', texte: ecrireProjet(projetNeuf('B')) });
    await a.ouvrir();
    expect([o.coche, o.offert]).toEqual([false, false]);
    joue(a.projet);
  });
});
