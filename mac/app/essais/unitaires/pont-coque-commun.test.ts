// Le dossier que les appareils partagent (S651), dans une coque : pont-coque/fichiers.ts sur un dossier en mémoire, qu'un
// autre appareil change aussi ; et l'app par-dessus, qui relit ce qui a changé ailleurs. La loi est celle du Mac.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Atelier } from '../../src/interface/etat/atelier.svelte';
import { FauxPont } from '../../src/interface/etat/faux';
import { Magasin } from '../../src/interface/etat/magasin.svelte';
import { appliquer, auMorceau, ecrireProjet, lireProjet, projetNeuf, valeurDe } from '../../src/modele';
import type { MessageDeLInterface } from '../../src/pont/api';
import { enCourt } from '../../src/interface/textes/etabli-vie';
import { nomDuSecond } from '../../src/pont/partage';
import { dsDeCoque } from '../../src/pont-coque/ds';
import { fichiersDeCoque } from '../../src/pont-coque/fichiers';
import { FausseHorloge } from './horloge';
import { FausseCoque, marqueDe } from './pont-coque-faux';

/** Une coque qui a déjà son dossier commun ; « sans » : elle n'en a pas encore choisi. */
function monter({ sans = false } = {}) {
  const coque = new FausseCoque();
  if (!sans) coque.partage = new Map();
  const garde = new Map<string, string>();
  const c = fichiersDeCoque({
    coque,
    envoyer: () => true,
    rangement: {
      getItem: (cle) => garde.get(cle) ?? null,
      setItem: (cle, valeur) => void garde.set(cle, valeur),
      removeItem: (cle) => void garde.delete(cle),
    },
    garderUnSds: dsDeCoque(coque).garderUnSds,
  });
  return { coque, f: c.fichiers, m: c.morceaux, la: () => [...(coque.partage?.keys() ?? [])].sort() };
}
beforeEach(() => void vi.spyOn(console, 'warn').mockImplementation(() => undefined));
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('choisir le dossier', () => {
  it('sans lui, rien ne change ; choisi, ses morceaux sont avec ceux de l’app, qui y restent ; laissé, ils sortent', async () => {
    const { coque, f, m } = monter({ sans: true });
    expect(await m.commun.ou()).toBeNull();
    await f.enregistrerSous('Ici', '{}');
    expect([...coque.fichiers.keys()]).toEqual(['Ici.atelier']);
    expect(await m.commun.choisir()).toMatchObject({ ok: false, raison: 'annule' });
    coque.aChoisir = new Map();
    coque.aChoisir.set('Du Mac.atelier', { octets: new TextEncoder().encode('{}'), modifie: 5_000_000 });
    coque.aChoisir.set('.cache.atelier', { octets: new Uint8Array(), modifie: 9_000_000 });
    coque.aChoisir.set('notes.txt', { octets: new Uint8Array(), modifie: 9_000_000 });
    expect(await m.commun.choisir()).toEqual({ ok: true, nom: 'TakoTakt' });
    expect(await m.commun.ou()).toEqual({ nom: 'TakoTakt', perdu: false });
    // Le dernier ouvert d'abord, puis le plus récent.
    expect((await m.lister()).map((r) => [r.chemin, r.nom])).toEqual([
      ['Ici.atelier', 'Ici'],
      ['commun/Du Mac.atelier', 'Du Mac'],
    ]);
    // Un morceau neuf y va ; celui de l'app se réécrit où il est.
    expect(await f.enregistrerSous('Ici', '{"v":1}')).toMatchObject({ chemin: 'commun/Ici.atelier', nom: 'Ici' });
    expect(await f.enregistrer('Ici.atelier', '{"v":2}')).toMatchObject({ chemin: 'Ici.atelier' });
    await m.commun.oublier();
    expect((await m.lister()).map((r) => r.chemin)).toEqual(['Ici.atelier']);
  });

  it('un morceau encore dans iCloud le dit, et descend quand on l’ouvre', async () => {
    const { coque, f, m } = monter();
    coque.ecrireAilleurs('Loin.atelier', '{"v":1}', 100, true);
    expect(await m.lister()).toEqual([
      { chemin: 'commun/Loin.atelier', nom: 'Loin', present: true, modifie: 100, pasLa: true },
    ]);
    expect(await f.rouvrir('commun/Loin.atelier')).toEqual({ ok: true, chemin: 'commun/Loin.atelier', nom: 'Loin', texte: '{"v":1}', marque: marqueDe('{"v":1}') }); // prettier-ignore
    expect((await m.lister())[0]).not.toHaveProperty('pasLa');
  });

  it('un nom ne sort jamais des deux dossiers', async () => {
    const { f, m } = monter();
    for (const chemin of [
      'commun/../x.atelier',
      'commun/a/b.atelier',
      'commun/.x.atelier',
      'commun/',
      'autre/x.atelier',
    ])
      for (const geste of [f.rouvrir(chemin), f.enregistrer(chemin, '{}'), m.retirer(chemin), m.dupliquer(chemin)])
        expect(await geste).toMatchObject({ ok: false, raison: 'refuse' });
  });
});

describe('à plusieurs dans le même dossier', () => {
  it('changé des deux côtés : l’autre garde son nom, le nôtre va à côté, au nom de ce téléphone', async () => {
    const { coque, f, la } = monter();
    coque.ecrireAilleurs('Kelp.atelier', 'un');
    const lu = await f.rouvrir('commun/Kelp.atelier');
    const marque = lu.ok ? lu.marque : '';
    const a = await f.enregistrer('commun/Kelp.atelier', 'du téléphone', marque);
    expect(a).toEqual({ ok: true, chemin: 'commun/Kelp.atelier', nom: 'Kelp', marque: marqueDe('du téléphone'), separe: false }); // prettier-ignore
    coque.ecrireAilleurs('Kelp.atelier', 'du Mac');
    const b = await f.enregistrer('commun/Kelp.atelier', 'du téléphone, encore', marqueDe('du téléphone'));
    expect(b).toMatchObject({ chemin: 'commun/Kelp (iPhone).atelier', nom: 'Kelp (iPhone)', separe: true });
    expect([coque.texteCommun('Kelp.atelier'), coque.texteCommun('Kelp (iPhone).atelier')]).toEqual(['du Mac', 'du téléphone, encore']); // prettier-ignore
    // Le même contenu des deux côtés n'en fait pas deux.
    coque.ecrireAilleurs('Kelp.atelier', 'pareil');
    expect(await f.enregistrer('commun/Kelp.atelier', 'pareil', marqueDe('du Mac'))).toMatchObject({ separe: false });
    expect(la()).toEqual(['Kelp (iPhone).atelier', 'Kelp.atelier']);
  });

  it('effacé ailleurs et changé ici : il revient ; un nom pris entre-temps : le suivant', async () => {
    const { coque, f, la } = monter();
    await f.enregistrerSous('Kelp', 'un');
    coque.partage?.clear();
    expect(await f.enregistrer('commun/Kelp.atelier', 'deux', marqueDe('un'))).toMatchObject({ nom: 'Kelp', separe: false }); // prettier-ignore
    // Un autre pose le sien entre la liste et l'écriture.
    let fois = 0;
    coque.avantDePoser = () => {
      if (fois++ === 0) coque.ecrireAilleurs('Neuf.atelier', 'du Mac');
    };
    expect(await f.enregistrerSous('Neuf', 'à nous')).toMatchObject({ nom: 'Neuf 2', separe: false });
    expect(la()).toEqual(['Kelp.atelier', 'Neuf 2.atelier', 'Neuf.atelier']);
  });

  it('ce qu’iCloud a mis de côté prend sa place, une seule fois', async () => {
    const { coque, m, la } = monter();
    coque.ecrireAilleurs('Kelp.atelier', 'gagnant');
    const perdu = new TextEncoder().encode('perdu');
    const version = { nom: 'Kelp.atelier', appareil: 'Studio', octets: perdu, marque: marqueDe(perdu) };
    coque.deCote.push(version);
    await m.lister();
    expect([la(), coque.texteCommun('Kelp (Studio).atelier'), coque.deCote]).toEqual([['Kelp (Studio).atelier', 'Kelp.atelier'], 'perdu', []]); // prettier-ignore
    // L'app tuée avant de l'avoir dit au système : il la redonne, et elle est déjà là.
    coque.deCote.push(version);
    await m.lister();
    expect([la().length, coque.deCote]).toEqual([2, []]);
  });

  it('le même morceau ouvert des deux côtés, quarante enregistrements chacun : un seul de plus, pas un par fois', async () => {
    const [un, deux] = [monter(), monter()];
    deux.coque.partage = un.coque.partage;
    un.coque.appareil = 'Studio';
    const depart = await un.f.enregistrerSous('Kelp', '0');
    if (!depart.ok) throw new Error(depart.detail);
    const ici = [un, deux].map(({ f }) => ({ f, chemin: depart.chemin, marque: depart.marque, separes: 0 }));
    for (let i = 1; i <= 40; i++)
      for (const [k, x] of ici.entries()) {
        const r = await x.f.enregistrer(x.chemin, `${k}.${i}`, x.marque);
        if (!r.ok) throw new Error(r.detail);
        Object.assign(x, { chemin: r.chemin, marque: r.marque, separes: x.separes + (r.separe === true ? 1 : 0) });
      }
    expect(un.la()).toEqual(['Kelp (iPhone).atelier', 'Kelp.atelier']);
    expect([un.coque.texteCommun('Kelp.atelier'), un.coque.texteCommun('Kelp (iPhone).atelier')]).toEqual(['0.40', '1.40']); // prettier-ignore
    expect(ici.map((x) => x.separes)).toEqual([0, 1]);
  });

  it('ce qu’iCloud a mis de côté et qu’on continue ici ne fait qu’un morceau de plus, dans un ordre ou dans l’autre', async () => {
    for (const listerDabord of [true, false]) {
      const { coque, f, m, la } = monter();
      await f.enregistrerSous('Kelp', 'un');
      await f.enregistrer('commun/Kelp.atelier', 'deux, sans réseau', marqueDe('un'));
      // Une copie voulue, du même contenu : personne n'y touche.
      await m.dupliquer('commun/Kelp.atelier');
      // Le réseau revient : celui du Mac gagne la place, le nôtre est de côté, et la page y travaille toujours.
      coque.ecrireAilleurs('Kelp.atelier', 'du Mac');
      const octets = new TextEncoder().encode('deux, sans réseau');
      coque.deCote.push({ nom: 'Kelp.atelier', appareil: 'iPhone', octets, marque: marqueDe(octets) });
      if (listerDabord) await m.lister();
      const c = await f.enregistrer('commun/Kelp.atelier', 'trois', marqueDe(octets));
      expect(c).toMatchObject({ separe: true, chemin: 'commun/Kelp (iPhone).atelier' });
      expect(await f.enregistrer('commun/Kelp (iPhone).atelier', 'quatre', marqueDe('trois'))).toMatchObject({ separe: false }); // prettier-ignore
      await m.lister();
      expect(la(), `la liste ${listerDabord ? 'avant' : 'après'}`).toEqual(['Kelp (iPhone).atelier', 'Kelp 2.atelier', 'Kelp.atelier']); // prettier-ignore
      expect(la().map((n) => coque.texteCommun(n))).toEqual(['quatre', 'deux, sans réseau', 'du Mac']);
      expect(coque.deCote).toEqual([]);
    }
  });

  it('le dossier parti ou refusé : le morceau continue dans celui de l’app, et le dit', async () => {
    const { coque, f } = monter();
    await f.enregistrerSous('Kelp', 'un');
    coque.communRefuse = 'interdit';
    expect(await f.enregistrer('commun/Kelp.atelier', 'deux', marqueDe('un'))).toEqual({ ok: true, chemin: 'Kelp.atelier', nom: 'Kelp', replie: true }); // prettier-ignore
    expect(coque.texteDe('Kelp.atelier')).toBe('deux');
  });

  it('iCloud ne répond pas : le morceau est dans l’app avant qu’iOS ne la fige, et la liste vient quand même', async () => {
    const { coque, f, m } = monter();
    await f.enregistrerSous('Kelp', 'un');
    coque.communMuet = true;
    vi.useFakeTimers();
    const attendu = async <T>(ms: number, quoi: Promise<T>): Promise<T> => {
      await vi.advanceTimersByTimeAsync(ms);
      return Promise.race([quoi, Promise.reject(new Error(`rien en ${ms} ms`))]);
    };
    expect(await attendu(4000, f.enregistrer('commun/Kelp.atelier', 'deux', marqueDe('un')))).toMatchObject({ chemin: 'Kelp.atelier', replie: true }); // prettier-ignore
    expect(coque.texteDe('Kelp.atelier')).toBe('deux');
    // Et il y continue, sans attendre : c'est là qu'il est.
    expect(await attendu(0, f.enregistrer('Kelp.atelier', 'trois'))).toEqual({ ok: true, chemin: 'Kelp.atelier', nom: 'Kelp' }); // prettier-ignore
    expect((await attendu(2500, m.lister())).map((r) => r.chemin)).toEqual(['Kelp.atelier']);
    expect(await attendu(4000, f.enregistrerSous('Neuf', 'x'))).toMatchObject({ chemin: 'Neuf.atelier', replie: true });
    coque.choix.push([{ nom: 'Reçu.atelier', octets: new TextEncoder().encode('{}') }]);
    expect(await attendu(8000, f.ouvrir())).toMatchObject({ ok: true, chemin: 'Reçu.atelier' });
    // Il répond de nouveau : les deux morceaux sont là, chacun chez lui.
    coque.communMuet = false;
    expect((await m.lister()).map((r) => r.chemin)).toContain('commun/Kelp.atelier');
    expect(coque.texteCommun('Kelp.atelier')).toBe('un');
  });

  it('le dossier perdu : il se dit, rien ne s’y écrit, et le choisir de nouveau rend ses morceaux', async () => {
    const { coque, f, m } = monter();
    await f.enregistrerSous('Kelp', 'un');
    Object.assign(coque, { communPerdu: true, communRefuse: 'absent' });
    expect(await m.commun.ou()).toEqual({ nom: 'TakoTakt', perdu: true });
    expect(await m.lister()).toEqual([]);
    expect(await f.enregistrerSous('Neuf', 'x')).toEqual({ ok: true, chemin: 'Neuf.atelier', nom: 'Neuf' });
    expect(await f.enregistrer('commun/Kelp.atelier', 'deux', marqueDe('un'))).toMatchObject({ chemin: 'Kelp.atelier', replie: true }); // prettier-ignore
    coque.aChoisir = coque.partage;
    Object.assign(coque, { communPerdu: false, communRefuse: null });
    await m.commun.choisir();
    expect((await m.lister()).map((r) => r.chemin).sort()).toEqual(['Kelp.atelier', 'Neuf.atelier', 'commun/Kelp.atelier']); // prettier-ignore
  });

  it('renommer, doubler, partager, jeter à la corbeille', async () => {
    const { coque, f, m, la } = monter();
    await f.enregistrerSous('Kelp', 'un');
    coque.ecrireAilleurs('Low Tide.atelier', 'x');
    expect(await m.renommer('commun/Kelp.atelier', 'Low Tide')).toMatchObject({ chemin: 'commun/Low Tide 2.atelier' });
    expect(await m.dupliquer('commun/Low Tide 2.atelier')).toMatchObject({ nom: 'Low Tide 2 2' });
    await m.partager('commun/Low Tide.atelier');
    await m.retirer('commun/Low Tide.atelier');
    expect([coque.partages, coque.partagesDuCommun, coque.jetes]).toEqual([[], ['Low Tide.atelier'], ['Low Tide.atelier']]); // prettier-ignore
    expect(la()).toEqual(['Low Tide 2 2.atelier', 'Low Tide 2.atelier']);
  });

  it('un fichier choisi ailleurs entre dans le dossier commun ; s’il y est déjà, c’est lui qui s’ouvre', async () => {
    const { coque, f, la } = monter();
    const octets = new TextEncoder().encode('{"v":1}');
    coque.choix.push([{ nom: 'Night Bus.atelier', octets }], [{ nom: 'Night Bus.atelier', octets }]);
    expect(await f.ouvrir()).toMatchObject({ ok: true, chemin: 'commun/Night Bus.atelier', marque: marqueDe(octets) });
    expect(await f.ouvrir()).toMatchObject({ ok: true, chemin: 'commun/Night Bus.atelier' });
    expect(la()).toEqual(['Night Bus.atelier']);
  });

  it('se redit quand quelque chose y bouge, et quand on revient devant', () => {
    const { coque, m } = monter();
    let avis = 0;
    const fin = m.suivre(() => avis++);
    coque.ecrireAilleurs('x.atelier', 'x');
    coque.vivre('derriere');
    coque.vivre('devant');
    expect(avis).toBe(2);
    fin();
    coque.ecrireAilleurs('x.atelier', 'y');
    coque.vivre('devant');
    expect(avis).toBe(2);
  });
});

describe('l’app par-dessus', () => {
  const TEMPO = auMorceau('morceau.tempo');
  const auTempo = (valeur: number): string =>
    ecrireProjet(appliquer(projetNeuf(''), { op: 'regler', adresse: TEMPO, valeur }).projet);
  const tempoDe = (t: string | undefined): number => valeurDe(lireProjet(t ?? ''), TEMPO);

  async function ouvrir() {
    vi.useFakeTimers();
    vi.stubGlobal('requestAnimationFrame', () => 1);
    const { coque, f, m } = monter();
    const [h, pont] = [new FausseHorloge(), new FauxPont()];
    Object.assign(pont, { fichiers: f, morceaux: m });
    coque.ecrireAilleurs('Kelp.atelier', auTempo(120));
    const magasin = new Magasin(h);
    const a = new Atelier(magasin);
    a.brancher(pont);
    magasin.brancher(pont);
    await Promise.resolve();
    pont.demarrer();
    await a.rouvrir('commun/Kelp.atelier');
    const messages = (): MessageDeLInterface[] => {
      h.avancer(50);
      return pont.lots.splice(0).flatMap((l) => l.lot);
    };
    messages();
    return { a, coque, messages, passer: () => vi.advanceTimersByTimeAsync(1) };
  }

  it('changé sur le Mac, il se relit sans arrêter la musique ; et la suite s’écrit à sa place', async () => {
    const { a, coque, messages, passer } = await ouvrir();
    coque.ecrireAilleurs('Kelp.atelier', auTempo(140));
    await passer();
    expect([a.valeur(TEMPO), a.modifie, a.titre]).toEqual([140, false, 'Kelp']);
    expect(messages().map((x) => x.type)).toEqual(['reglage']);
    a.regler(TEMPO, 141);
    expect(await a.enregistrer()).toBe(true);
    expect([...(coque.partage?.keys() ?? [])]).toEqual(['Kelp.atelier']);
    expect(tempoDe(coque.texteCommun('Kelp.atelier'))).toBe(141);
  });
  it('le dossier ne répond plus : le morceau ouvert ne bouge pas, il est dans l’app, et cela se dit', async () => {
    const { a, coque } = await ouvrir();
    a.regler(TEMPO, 130);
    coque.communMuet = true;
    const fait = a.enregistrer();
    await vi.advanceTimersByTimeAsync(4000);
    expect([await fait, a.modifie, a.fichier?.chemin, a.valeur(TEMPO)]).toEqual([true, false, 'Kelp.atelier', 130]);
    expect([a.annonce?.erreur, enCourt(a.annonce?.texte ?? '')]).toEqual([true, 'Saved here only']);
  });
  it('changé des deux côtés : les deux restent, et l’on continue dans le sien', async () => {
    const { a, coque, passer } = await ouvrir();
    a.regler(TEMPO, 130);
    coque.ecrireAilleurs('Kelp.atelier', auTempo(140));
    await passer();
    expect(a.valeur(TEMPO)).toBe(130);
    // Deux écritures de suite : la seconde sait ce qu'a laissé la première.
    const fait = [a.enregistrer(), a.enregistrer()];
    expect(await Promise.all(fait)).toEqual([true, true]);
    expect([a.titre, coque.partage?.size]).toEqual([nomDuSecond('Kelp', 'iPhone'), 2]);
    expect([tempoDe(coque.texteCommun('Kelp.atelier')), tempoDe(coque.texteCommun('Kelp (iPhone).atelier'))]).toEqual([140, 130]); // prettier-ignore
  });
});
