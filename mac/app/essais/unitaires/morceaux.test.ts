// Le dossier des morceaux (S650) : deux apps et iCloud y écrivent, l'app meurt au milieu, et aucun morceau ne se perd. Sur de
// vrais fichiers, avec le vrai atelier-moteur (et sans lui). L'échange lui-même : moteur/essais/outils/morceaux.cpp.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs';
import { rename, rm } from 'node:fs/promises';
import { join } from 'node:path';

import { build } from 'vite';
import { beforeAll, describe, expect, it } from 'vitest';

import type { FichierEcrit, Resultat } from '../../src/pont/api';
import { estUnSecond, nomDuSecond } from '../../src/pont/partage';
import { marqueDe, Morceaux, VERSIONS_MAX, type OptionsDesMorceaux } from '../../src/principal/morceaux';
import { BUILD, dossierDEssai } from './dossier';

const MOTEUR = join(BUILD, 'moteur', 'atelier-moteur');
let numero = 0;

/** Un Mac : son iCloud Drive (partagé si on le donne), ses données, son app. */
function monter(options: Partial<OptionsDesMorceaux> & { icloud?: string; sansICloud?: boolean } = {}) {
  const racine = dossierDEssai(`morceaux-${++numero}`);
  const { icloud = join(racine, 'icloud'), sansICloud = false, ...reste } = options;
  const [donnees, documents] = [join(racine, 'donnees'), join(racine, 'documents')];
  for (const d of [...(sansICloud ? [] : [icloud]), donnees, documents]) mkdirSync(d, { recursive: true });
  const jetes: string[] = [];
  const m = new Morceaux({
    endroits: [
      { sorte: 'icloud', dans: icloud },
      { sorte: 'documents', dans: documents },
    ],
    donnees,
    programme: MOTEUR,
    appareil: () => Promise.resolve('Studio'),
    jeter: async (c) => {
      jetes.push(c);
      await rename(c, `${c}.jete`);
    },
    ...reste,
  });
  const dossier = join(icloud, 'TakoTakt');
  return { m, racine, icloud, donnees, documents, dossier, jetes, dans: () => lister(dossier) };
}
const lister = (d: string): string[] => (existsSync(d) ? readdirSync(d).sort() : []);
const lire = (chemin: string): string => readFileSync(chemin, 'utf8');
/** Celui d'un autre appareil, posé comme iCloud le pose. */
const poser = (chemin: string, texte: string): void => writeFileSync(chemin, texte);
async function bon<T>(r: Promise<Resultat<T>>): Promise<T> {
  const x = await r;
  if (!x.ok) throw new Error(`${x.raison} : ${x.detail}`);
  return x;
}
const enRoute = (donnees: string): string[] => lister(join(donnees, 'enregistrements'));

describe.each([
  ['avec atelier-moteur', MOTEUR],
  ['sans lui', join(BUILD, 'pas-de-moteur')],
])('%s', (_, programme) => {
  it('un morceau neuf va dans le dossier, sous un nom libre ; il s’y réécrit, sans rien laisser derrière', async () => {
    const { m, dans, dossier, donnees } = monter({ programme });
    const a = await bon(m.ranger('Techno', 'un'));
    expect(a).toMatchObject({ chemin: join(dossier, 'Techno.atelier'), nom: 'Techno', separe: false });
    expect((await bon(m.ranger('Techno', 'autre'))).nom).toBe('Techno 2');
    expect((await bon(m.ranger('../a/b:c', 'x'))).nom).toBe('a b c');
    const b = await bon(m.ecrire(a.chemin, 'deux', a.marque));
    expect([b.chemin, lire(b.chemin), b.marque]).toEqual([a.chemin, 'deux', marqueDe('deux')]);
    expect(dans()).toEqual(['Techno 2.atelier', 'Techno.atelier', 'a b c.atelier']);
    expect(enRoute(donnees)).toEqual([]);
  });

  it('changé ailleurs aussi : l’autre garde son nom, le nôtre va à côté, au nom de ce Mac', async () => {
    const { m, dans, dossier } = monter({ programme });
    const a = await bon(m.ranger('Night Bus', 'un'));
    poser(a.chemin, 'du téléphone');
    const b = await bon(m.ecrire(a.chemin, 'du Mac', a.marque));
    expect(b).toMatchObject({ nom: 'Night Bus (Studio)', separe: true });
    expect([lire(a.chemin), lire(b.chemin)]).toEqual(['du téléphone', 'du Mac']);
    // La suite s'écrit là, sans faire un troisième morceau.
    const c = await bon(m.ecrire(b.chemin, 'du Mac, encore', b.marque));
    expect([c.chemin, c.separe]).toEqual([b.chemin, false]);
    // De nouveau des deux côtés : un numéro, pas deux fois le nom de l'appareil.
    poser(b.chemin, 'du téléphone aussi');
    expect((await bon(m.ecrire(b.chemin, 'et du Mac', c.marque))).nom).toBe('Night Bus (Studio) 2');
    expect(dans()).toEqual(['Night Bus (Studio) 2.atelier', 'Night Bus (Studio).atelier', 'Night Bus.atelier']);
    expect(lire(join(dossier, 'Night Bus.atelier'))).toBe('du téléphone');
  });

  it('le même changement des deux côtés n’en fait qu’un ; effacé ailleurs et changé ici, il revient', async () => {
    const { m, dans } = monter({ programme });
    const a = await bon(m.ranger('Kelp', 'un'));
    poser(a.chemin, 'deux');
    expect(await bon(m.ecrire(a.chemin, 'deux', a.marque))).toMatchObject({ nom: 'Kelp', separe: false });
    await rename(a.chemin, `${a.chemin}.parti`);
    const b = await bon(m.ecrire(a.chemin, 'trois', marqueDe('deux')));
    expect([b.nom, b.separe, lire(b.chemin)]).toEqual(['Kelp', false, 'trois']);
    expect(dans()).toEqual(['Kelp.atelier', 'Kelp.atelier.parti']);
  });

  it('relu quand il a changé ailleurs, et pas autrement', async () => {
    const { m } = monter({ programme });
    const a = await bon(m.ranger('Low Tide', 'un'));
    expect(await m.relire(a.chemin, a.marque)).toEqual({ ok: true, lu: null });
    poser(a.chemin, 'deux');
    const { lu } = await bon(m.relire(a.chemin, a.marque));
    expect(lu).toMatchObject({ texte: 'deux', nom: 'Low Tide', marque: marqueDe('deux') });
    expect(await m.relire(join(a.chemin, 'rien.atelier'), a.marque)).toMatchObject({ ok: false, raison: 'absent' });
  });

  it('renommé : le nom libre d’après, une capitale de plus, et ses versions le suivent', async () => {
    const { m, dans } = monter({ programme });
    const a = await bon(m.ranger('harbour', 'un'));
    await bon(m.ranger('Kelp', 'x'));
    await m.garderAvant(a.chemin, 'zéro');
    const b = await bon(m.renommer(a.chemin, 'Harbour'));
    expect([b.nom, dans()]).toEqual(['Harbour', ['Harbour.atelier', 'Kelp.atelier']]);
    const c = await bon(m.renommer(b.chemin, 'Kelp'));
    expect([c.nom, lire(c.chemin)]).toEqual(['Kelp 2', 'un']);
    expect((await bon(m.lister())).morceaux.find((x) => x.nom === 'Kelp 2')?.avant).toEqual(expect.any(Number));
    expect(await m.renommer(a.chemin, 'x')).toMatchObject({ ok: false, raison: 'absent' });
  });
});

describe('la version d’avant', () => {
  it('celle qu’on a ouverte se garde, pas ce qu’on écrit à chaque geste ; on y revient, et l’on en revient', async () => {
    let t = Date.now();
    const { m, dossier, donnees } = monter({ maintenant: () => t });
    const versions = (): string[] => {
      const racine = join(donnees, 'versions');
      return lister(join(racine, lister(racine)[0] ?? ''));
    };
    mkdirSync(dossier, { recursive: true });
    const chemin = join(dossier, 'Paper Boat.atelier');
    poser(chemin, 'hier');
    const avant = async (): Promise<number | null> => (await bon(m.lister())).morceaux[0]?.avant ?? null;
    let { marque } = await bon(m.lire(chemin));
    expect(await avant()).toBeNull();
    for (let i = 0; i < 6; i++) {
      t += 60_000;
      ({ marque } = await bon(m.ecrire(chemin, `aujourd'hui ${i}`, marque)));
    }
    // Une seule, à l'heure où elle avait été écrite.
    expect(versions().map((v) => Number.parseInt(v, 10))).toEqual([await avant()]);
    const la = await bon(m.revenir(chemin));
    expect([la.texte, lire(chemin), la.marque]).toEqual(['hier', 'hier', marqueDe('hier')]);
    t += 1000;
    expect((await bon(m.revenir(chemin))).texte).toBe("aujourd'hui 5");
    t += 1000;
    expect((await bon(m.revenir(chemin))).texte).toBe('hier');
    // Un long travail en garde une par demi-heure, et cinq en tout.
    marque = marqueDe('hier');
    for (let i = 0; i < 10; i++) {
      t += 31 * 60_000;
      ({ marque } = await bon(m.ecrire(chemin, `long ${i}`, marque)));
    }
    expect(versions()).toHaveLength(VERSIONS_MAX);
  });
  it('un morceau sans version ne revient pas ; un second garde la sienne', async () => {
    const { m } = monter();
    const a = await bon(m.ranger('Eight Arms', 'un'));
    expect(await m.revenir(a.chemin)).toMatchObject({ ok: false, raison: 'absent' });
  });
});

describe('le dossier', () => {
  it('sans iCloud Drive, dans Documents, et la liste le dit ; ceux d’ailleurs y sont, à leur place', async () => {
    const { m, documents } = monter({ sansICloud: true });
    const ailleurs = join(documents, 'Vieux.atelier');
    poser(ailleurs, 'x');
    utimesSync(ailleurs, 1000, 1000);
    await bon(m.ranger('Neuf', 'y'));
    const la = await bon(m.lister([ailleurs, join(documents, 'parti.atelier')]));
    expect([la.sorte, la.refuse]).toEqual(['documents', false]);
    expect(la.morceaux.map((x) => [x.nom, x.dedans, x.ou, x.la])).toEqual([
      ['Neuf', true, 'TakoTakt', true],
      ['Vieux', false, 'documents', true],
    ]);
    // Il s'enregistre où il est.
    expect(await bon(m.ecrire(ailleurs, 'xx', marqueDe('x')))).toMatchObject({ chemin: ailleurs, separe: false });
  });

  it('copié à côté ; jeté à la corbeille, et rien d’autre que des morceaux', async () => {
    const { m, jetes, dans, documents } = monter();
    const a = await bon(m.ranger('Kelp', 'un'));
    expect((await bon(m.copier(a.chemin))).nom).toBe('Kelp 2');
    await bon(m.jeter(a.chemin));
    expect([jetes, dans()]).toEqual([[a.chemin], ['Kelp 2.atelier', 'Kelp.atelier.jete']]);
    expect(await m.jeter(join(documents, 'photo.jpg'))).toMatchObject({ ok: false, raison: 'refuse' });
    expect(await m.jeter(a.chemin)).toMatchObject({ ok: false, raison: 'absent' });
  });

  it('un alias reste un alias', async () => {
    const { m, documents, dossier } = monter();
    mkdirSync(dossier, { recursive: true });
    const vrai = join(documents, 'vrai.atelier');
    poser(vrai, 'un');
    const alias = join(dossier, 'Alias.atelier');
    symlinkSync(vrai, alias);
    const e = await bon(m.ecrire(alias, 'deux', marqueDe('un')));
    expect([e.chemin, lire(vrai)]).toEqual([alias, 'deux']);
  });

  it('prévient quand quelque chose y bouge', async () => {
    let avis = 0;
    const { m, dossier } = monter({ change: () => avis++ });
    await bon(m.lister());
    await new Promise((ok) => setTimeout(ok, 100));
    poser(join(dossier, 'Arrivé.atelier'), 'x');
    await expect.poll(() => avis, { timeout: 5000 }).toBeGreaterThan(0);
    m.fermer();
    // Dès le lancement, sans attendre la feuille ; mais le dossier ne se fait pas pour cela.
    const b = monter({ change: () => avis++ });
    await b.m.commencer();
    expect(existsSync(b.dossier)).toBe(false);
    mkdirSync(b.dossier);
    await b.m.commencer();
    await new Promise((ok) => setTimeout(ok, 500));
    avis = 0;
    poser(join(b.dossier, 'Arrivé.atelier'), 'x');
    await expect.poll(() => avis, { timeout: 5000 }).toBeGreaterThan(0);
    b.m.fermer();
  });

  it('ce qu’iCloud a mis de côté prend sa place, au nom de l’autre appareil, une seule fois', async () => {
    // Un vrai conflit d'iCloud ne se fabrique pas ici : un faux atelier-moteur en dit un, comme le vrai le dirait.
    const racine = dossierDEssai('morceaux-conflit');
    const faux = join(racine, 'faux-moteur.sh');
    const journal = join(racine, 'appels.txt');
    writeFileSync(
      faux,
      `#!/bin/sh
echo "$1 $(basename "$2") $3" >> '${journal}'
case "$1" in
  --conflits) if [ ! -e '${racine}/resolu' ]; then printf 'du téléphone' > "$3/conflit-1"
    echo '{"morceau":"Night Bus.atelier","appareil":"iPhone","fichier":"conflit-1","empreinte":"${marqueDe('du téléphone')}"}'; fi ;;
  --resolus) touch '${racine}/resolu' ;;
  *) exec '${MOTEUR}' "$@" ;;
esac
`,
      { mode: 0o755 },
    );
    const { m, dans, dossier, donnees } = monter({ programme: faux });
    await bon(m.ranger('Night Bus', 'du Mac'));
    for (let i = 0; i < 2; i++) await bon(m.lister());
    expect(dans()).toEqual(['Night Bus (iPhone).atelier', 'Night Bus.atelier']);
    expect(lire(join(dossier, 'Night Bus (iPhone).atelier'))).toBe('du téléphone');
    expect(lire(journal)).toContain(`--resolus Night Bus.atelier ${marqueDe('du téléphone')}`);
    expect(enRoute(donnees)).toEqual([]);
  });
  // Un appareil sans réseau : iCloud garde le sien sous son nom, et met le nôtre de côté. « conflit » : ce que le faux dit alors.
  function deCote(nom: string) {
    const racine = dossierDEssai(nom);
    const faux = join(racine, 'faux-moteur.sh');
    writeFileSync(
      faux,
      `#!/bin/sh
case "$1" in
  --conflits) [ -e '${racine}/mis' ] && cat '${racine}/mis' > "$3/conflit-1" && echo "{\\"morceau\\":\\"Kelp.atelier\\",\\"appareil\\":\\"MacBook\\",\\"fichier\\":\\"conflit-1\\",\\"empreinte\\":\\"$(shasum -a 256 < '${racine}/mis' | cut -d' ' -f1)\\"}" ;;
  --resolus) rm -f '${racine}/mis' ;;
  *) exec '${MOTEUR}' "$@" ;;
esac
exit 0
`,
      { mode: 0o755 },
    );
    return { programme: faux, mettre: (contenu: string) => writeFileSync(join(racine, 'mis'), contenu) };
  }
  it('ce qu’iCloud a mis de côté et qu’on continue ici ne fait qu’un morceau de plus, dans un ordre ou dans l’autre', async () => {
    for (const listerDabord of [true, false]) {
      const f = deCote(`morceaux-continue-${listerDabord ? 1 : 2}`);
      const { m, dans, dossier, donnees } = monter({ programme: f.programme });
      const a = await bon(m.ranger('Kelp', 'un'));
      const b = await bon(m.ecrire(a.chemin, 'deux, sans réseau', a.marque));
      // Le réseau revient : celui du téléphone gagne la place, le nôtre est de côté, et la page y travaille toujours.
      poser(a.chemin, 'du téléphone');
      f.mettre('deux, sans réseau');
      if (listerDabord) {
        await bon(m.lister());
        if (dans().length === 1) throw new Error('rien n’a été rangé');
      }
      const c = await bon(m.ecrire(a.chemin, 'trois', b.marque));
      const d = await bon(m.ecrire(c.chemin, 'quatre', c.marque));
      await bon(m.lister());
      expect([c.separe, d.separe, dans().length], `la liste ${listerDabord ? 'avant' : 'après'}`).toEqual([
        true,
        false,
        2,
      ]);
      expect([lire(a.chemin), lire(d.chemin)]).toEqual(['du téléphone', 'quatre']);
      expect([d.chemin.startsWith(join(dossier, 'Kelp (')), enRoute(donnees)]).toEqual([true, []]);
    }
  });
  it('le vrai atelier-moteur ne trouve aucun conflit dans un dossier ordinaire', async () => {
    const plaintes: string[] = [];
    const { m } = monter({ journal: (t) => plaintes.push(t) });
    await bon(m.ranger('Kelp', 'x'));
    expect((await bon(m.lister())).morceaux).toHaveLength(1);
    expect(plaintes).toEqual([]);
  });
});

describe('un enregistrement après l’autre', () => {
  it('le même morceau ouvert sur deux appareils, quarante enregistrements chacun : un seul de plus, pas un par fois', async () => {
    const un = monter();
    const deux = monter({ icloud: un.icloud, appareil: () => Promise.resolve('iPhone') });
    const depart = await bon(un.m.ranger('Kelp', '0'));
    const ici = [un, deux].map(({ m }) => ({ m, chemin: depart.chemin, marque: depart.marque, separes: 0 }));
    for (let i = 1; i <= 40; i++)
      for (const [k, x] of ici.entries()) {
        const r = await bon(x.m.ecrire(x.chemin, `${k}.${i}`, x.marque));
        Object.assign(x, { chemin: r.chemin, marque: r.marque, separes: x.separes + (r.separe ? 1 : 0) });
      }
    expect(un.dans()).toEqual(['Kelp (iPhone).atelier', 'Kelp.atelier']);
    expect(ici.map((x) => [lire(x.chemin), x.separes])).toEqual([['0.40', 0], ['1.40', 1]]); // prettier-ignore
  });
});

describe('le dossier ne répond pas', () => {
  /** « lent » : --poser ne rend rien ; « pose » : il a posé, et ne le dit pas. */
  function muet(nom: string, quoi: 'lent' | 'pose') {
    const racine = dossierDEssai(nom);
    const faux = join(racine, 'faux-moteur.sh');
    const avant = quoi === 'pose' ? `'${MOTEUR}' "$@" > /dev/null; ` : '';
    writeFileSync(
      faux,
      `#!/bin/sh
if [ "$1" = --poser ] && [ -e '${racine}/muet' ]; then ${avant}exec sleep 30; fi
exec '${MOTEUR}' "$@"
`,
      { mode: 0o755 },
    );
    const temoin = join(racine, 'muet');
    return { programme: faux, taire: () => writeFileSync(temoin, ''), rendre: () => rm(temoin) };
  }
  it('le morceau attend dans l’app, entier ; le dossier revenu, il y va, une seule fois', async () => {
    const f = muet('morceaux-muet', 'lent');
    const { m, dans, donnees } = monter({ programme: f.programme, patience: 400 });
    const a = await bon(m.ranger('Kelp', 'un'));
    f.taire();
    for (const texte of ['deux', 'trois']) expect(await m.ecrire(a.chemin, texte, a.marque)).toMatchObject({ ok: false, raison: 'attend' }); // prettier-ignore
    // Le plus neuf seul, avec son billet ; et celui du dossier n'a pas bougé.
    expect(enRoute(donnees)).toHaveLength(2);
    expect(enRoute(donnees).map((n) => lire(join(donnees, 'enregistrements', n)))).toContain('trois');
    expect(lire(a.chemin)).toBe('un');
    // Rouvert pendant ce temps, c'est notre dernière version qui revient, pas celle que montre encore le dossier.
    expect(await m.lire(a.chemin)).toMatchObject({ ok: true, nom: 'Kelp', texte: 'trois', marque: a.marque });
    await f.rendre();
    const b = await bon(m.ecrire(a.chemin, 'quatre', a.marque));
    expect([b.separe, lire(a.chemin), dans(), enRoute(donnees)]).toEqual([false, 'quatre', ['Kelp.atelier'], []]);
  });
  it('un autre morceau ouvert depuis, ou l’app quittée : ce qui attendait se range quand même', async () => {
    const f = muet('morceaux-muet-ferme', 'lent');
    const x = monter({ programme: f.programme, patience: 400 });
    const a = await bon(x.m.ranger('Kelp', 'un'));
    f.taire();
    expect(await x.m.ecrire(a.chemin, 'deux', a.marque)).toMatchObject({ raison: 'attend' });
    await f.rendre();
    await bon(x.m.ranger('Autre', 'x'));
    expect([lire(a.chemin), enRoute(x.donnees)]).toEqual(['deux', []]);
    // Renommer, copier, jeter, revenir : pas tant que sa dernière version n'est pas à sa place, sans quoi elle reviendrait
    // sous l'ancien nom. Et rien ne se bloque.
    f.taire();
    expect(await x.m.ecrire(a.chemin, 'deux et demi', marqueDe('deux'))).toMatchObject({ raison: 'attend' });
    for (const geste of [
      () => x.m.renommer(a.chemin, 'Algue'),
      () => x.m.copier(a.chemin),
      () => x.m.jeter(a.chemin),
      () => x.m.revenir(a.chemin),
    ])
      expect(await geste()).toMatchObject({ ok: false, raison: 'attend' });
    expect(await x.m.lire(a.chemin)).toMatchObject({ texte: 'deux et demi' });
    await f.rendre();
    const copie = await bon(x.m.copier(a.chemin));
    expect([copie.nom, lire(copie.chemin), lire(a.chemin)]).toEqual(['Kelp 2', 'deux et demi', 'deux et demi']);
    await rm(copie.chemin);
    // Quittée : son billet est au lancement d'après.
    f.taire();
    expect(await x.m.ecrire(a.chemin, 'trois', marqueDe('deux et demi'))).toMatchObject({ raison: 'attend' });
    await f.rendre();
    const [billet] = enRoute(x.donnees).filter((n) => n.endsWith('.json'));
    const chemin = join(x.donnees, 'enregistrements', billet ?? '');
    writeFileSync(chemin, lire(chemin).replace(/"pid":\d+/, '"pid":999999'));
    const apres = new Morceaux({ endroits: [{ sorte: 'icloud', dans: x.icloud }], donnees: x.donnees, programme: MOTEUR, appareil: () => Promise.resolve('Studio'), jeter: () => Promise.resolve() }); // prettier-ignore
    expect([await apres.reprendre(), lire(a.chemin), x.dans()]).toEqual([
      1,
      'trois',
      ['Autre.atelier', 'Kelp.atelier'],
    ]);
  });
  it('posé sans qu’on l’ait su : la suite prend sa place, sans faire un second', async () => {
    const f = muet('morceaux-muet-pose', 'pose');
    const { m, dans } = monter({ programme: f.programme, patience: 700 });
    const a = await bon(m.ranger('Kelp', 'un'));
    f.taire();
    expect(await m.ecrire(a.chemin, 'deux', a.marque)).toMatchObject({ raison: 'attend' });
    await f.rendre();
    const b = await bon(m.ecrire(a.chemin, 'trois', a.marque));
    expect([b.separe, lire(a.chemin), dans()]).toEqual([false, 'trois', ['Kelp.atelier']]);
  });
  it('une lecture qui ne vient pas n’arrête pas ce qui suit', async () => {
    const { m, dossier, donnees, dans } = monter({ patience: 400 });
    await bon(m.ranger('Kelp', 'un'));
    // Un tube nommé retient qui le lit, comme un fichier qu'iCloud ne descend pas.
    const tube = join(dossier, 'Loin.atelier');
    execFileSync('mkfifo', [tube]);
    expect(await m.ecrire(tube, 'le nôtre')).toMatchObject({ raison: 'attend' });
    expect((await bon(m.ranger('Autre', 'x'))).nom).toBe('Autre');
    // Quelqu'un y écrit : le fil qui lisait est rendu.
    execFileSync('sh', ['-c', `: > '${tube}'`], { timeout: 5000 });
    await rm(tube, { force: true });
    expect(enRoute(donnees).length).toBeGreaterThan(0);
    expect(dans()).toContain('Autre.atelier');
  });
});

describe('le nom du second', () => {
  it('ne grandit pas à chaque fois, et tient dans un nom de fichier', () => {
    expect(nomDuSecond('Night Bus', 'MacBook de Laz')).toBe('Night Bus (MacBook de Laz)');
    expect(nomDuSecond('Night Bus (Studio)', 'Studio')).toBe('Night Bus (Studio)');
    expect(nomDuSecond('Night Bus', 'a/b:c')).toBe('Night Bus (a b c)');
    expect(nomDuSecond('Night Bus', '')).toBe('Night Bus (copy)');
    const long = nomDuSecond('é'.repeat(300), 'Studio');
    expect(new TextEncoder().encode(long).length).toBeLessThanOrEqual(200);
    expect(long.endsWith(' (Studio)')).toBe(true);
  });
  it('se reconnaît, et une copie qu’on a voulue n’en est pas un', () => {
    expect(estUnSecond('Kelp (Studio).atelier', 'Kelp')).toBe(true);
    for (const non of [
      'Kelp.atelier',
      'Kelp 2.atelier',
      'Kelp (Studio) 2.atelier',
      'Kelp (a) (b).atelier',
      'Kelpie (a).atelier',
    ])
      expect(estUnSecond(non, 'Kelp'), non).toBe(false);
  });
});

describe('l’app tuée au milieu', () => {
  /** Ce qu'elle laisse : un morceau écrit à part, et son billet. */
  function laisser(donnees: string, billet: object, contenu: string | null): string {
    const la = join(donnees, 'enregistrements');
    mkdirSync(la, { recursive: true });
    const fichier = join(la, '999999-abc');
    if (contenu !== null) writeFileSync(fichier, contenu);
    writeFileSync(`${fichier}.json`, JSON.stringify({ ...billet, pid: 999_999, fichier }));
    return fichier;
  }
  const neuf = async (): Promise<ReturnType<typeof monter> & { a: FichierEcrit }> => {
    const x = monter();
    return { ...x, a: await bon(x.m.ranger('Kelp', 'un')) };
  };

  it('avant de le poser : c’est fait au lancement d’après', async () => {
    const { m, a, donnees, dans } = await neuf();
    laisser(donnees, { cible: a.chemin, base: marqueDe('un'), marque: marqueDe('deux') }, 'deux');
    expect([await m.reprendre(), lire(a.chemin), dans(), enRoute(donnees)]).toEqual([1, 'deux', ['Kelp.atelier'], []]);
  });
  it('avant de le poser, et changé ailleurs depuis : les deux', async () => {
    const { m, a, donnees, dossier, dans } = await neuf();
    laisser(donnees, { cible: a.chemin, base: marqueDe('un'), marque: marqueDe('deux') }, 'deux');
    poser(a.chemin, 'du téléphone');
    expect([await m.reprendre(), dans()]).toEqual([1, ['Kelp (Studio).atelier', 'Kelp.atelier']]);
    expect(lire(join(dossier, 'Kelp (Studio).atelier'))).toBe('deux');
  });
  it('un morceau neuf, avant de le poser', async () => {
    const { m, donnees, dossier, dans } = await neuf();
    laisser(donnees, { cible: join(dossier, 'Neuf.atelier'), base: null, marque: marqueDe('x') }, 'x');
    expect([await m.reprendre(), dans(), enRoute(donnees)]).toEqual([1, ['Kelp.atelier', 'Neuf.atelier'], []]);
  });
  it('une fois posé : ce qu’il remplaçait devient la version d’avant', async () => {
    const { m, a, donnees, dans } = await neuf();
    laisser(donnees, { cible: a.chemin, base: marqueDe('zéro'), marque: marqueDe('un') }, 'zéro');
    expect([await m.reprendre(), lire(a.chemin), dans(), enRoute(donnees)]).toEqual([0, 'un', ['Kelp.atelier'], []]);
    expect((await bon(m.lister())).morceaux[0]?.avant).toEqual(expect.any(Number));
  });
  it('ce qu’un troisième avait écrit entre-temps a sa place', async () => {
    const { m, a, donnees, dossier, dans } = await neuf();
    laisser(donnees, { cible: a.chemin, base: marqueDe('zéro'), marque: marqueDe('un') }, 'd’un autre');
    await m.reprendre();
    expect(dans()).toEqual(['Kelp (Studio).atelier', 'Kelp.atelier']);
    expect([lire(join(dossier, 'Kelp (Studio).atelier')), enRoute(donnees)]).toEqual(['d’un autre', []]);
  });
  it('coupée avant d’être entière, ou un billet abîmé : le morceau n’a pas bougé, et rien ne traîne', async () => {
    const { m, a, donnees, dans } = await neuf();
    mkdirSync(join(donnees, 'enregistrements'), { recursive: true });
    writeFileSync(join(donnees, 'enregistrements', '999999-moitie'), '{"li');
    writeFileSync(join(donnees, 'enregistrements', '999999-abime.json'), '{}');
    laisser(donnees, { cible: join(a.chemin, 'x.atelier'), base: null, marque: marqueDe('x') }, null);
    expect([await m.reprendre(), lire(a.chemin), dans(), enRoute(donnees)]).toEqual([0, 'un', ['Kelp.atelier'], []]);
  });
});

// Pour de vrai : l'app dans son processus.
describe('au hasard', () => {
  const marteau = join(BUILD, 'essais-unitaires', 'marteau');
  beforeAll(async () => {
    await build({
      configFile: false,
      logLevel: 'error',
      build: {
        outDir: marteau,
        emptyOutDir: true,
        target: 'node24',
        ssr: join(import.meta.dirname, 'morceaux-marteau.ts'),
        rollupOptions: { output: { format: 'es', entryFileNames: 'marteau.mjs' } },
      },
      ssr: { noExternal: true },
    });
  }, 60_000);

  interface Bilan {
    ecrits: string[];
    fini: { separes: number; relus: number } | null;
    rates: string[];
    repris: number;
  }
  /** Lance une app ; « tuer » : au bout de ce temps après son premier morceau écrit, en millisecondes. */
  function lancer(icloud: string, donnees: string, appareil: string, graine: number, combien: number, tuer?: number) {
    mkdirSync(donnees, { recursive: true });
    const p = spawn(
      process.execPath,
      [join(marteau, 'marteau.mjs'), icloud, donnees, MOTEUR, appareil, String(graine), String(combien)],
      { stdio: ['ignore', 'pipe', 'inherit'] },
    );
    const b: Bilan = { ecrits: [], fini: null, rates: [], repris: 0 };
    let reste = '';
    p.stdout.setEncoding('utf8').on('data', (t: string) => {
      const lignes = (reste + t).split('\n');
      reste = lignes.pop() ?? '';
      for (const l of lignes) {
        const x = JSON.parse(l) as { ecrit?: string; rate?: string; detail?: string; repris?: number; fini?: true };
        if (x.ecrit !== undefined) b.ecrits.push(x.ecrit);
        if (x.ecrit !== undefined && b.ecrits.length === 1 && tuer !== undefined)
          setTimeout(() => p.kill('SIGKILL'), tuer);
        if (x.rate !== undefined) b.rates.push(`${x.rate} : ${x.detail ?? ''}`);
        if (x.repris !== undefined) b.repris = x.repris;
        if (x.fini === true) b.fini = x as unknown as Bilan['fini'];
      }
    });
    return new Promise<Bilan>((ok) => p.on('close', () => ok(b)));
  }
  /** Toutes les lignes que portent les morceaux du dossier et des corbeilles ; un morceau qui ne se lit pas le dit. */
  function toutesLesLignes(dossiers: readonly string[]): Set<string> {
    const l = new Set<string>();
    for (const d of dossiers)
      for (const f of lister(d)) {
        expect(f).toMatch(/\.atelier$/);
        for (const x of (JSON.parse(lire(join(d, f))) as { lignes: string[] }).lignes) l.add(x);
      }
    return l;
  }

  it('deux apps sur le même dossier, mille écritures : chacune se retrouve dans un morceau', async () => {
    const racine = dossierDEssai('morceaux-deux');
    const icloud = join(racine, 'icloud');
    mkdirSync(icloud);
    const bilans = await Promise.all(
      ['Studio', 'iPhone'].map((nom, i) => lancer(icloud, join(racine, nom), nom, 11 + i, 500)),
    );
    const dossiers = [join(icloud, 'TakoTakt'), join(racine, 'Studio', 'corbeille'), join(racine, 'iPhone', 'corbeille')]; // prettier-ignore
    const la = toutesLesLignes(dossiers);
    const ecrits = bilans.flatMap((b) => b.ecrits);
    expect(ecrits).toHaveLength(1000);
    expect(ecrits.filter((x) => !la.has(x))).toEqual([]);
    expect(bilans.flatMap((b) => b.rates)).toEqual([]);
    const separes = bilans.reduce((a, b) => a + (b.fini?.separes ?? 0), 0);
    const relus = bilans.reduce((a, b) => a + (b.fini?.relus ?? 0), 0);
    expect(separes).toBeGreaterThan(20);
    writeFileSync(
      join(BUILD, 'bureau-morceaux-deux-apps.txt'),
      `${ecrits.length} écritures, ${separes} fois changé des deux côtés, ${relus} relus, ${lister(dossiers[0] ?? '').length} morceaux à la fin, 0 ligne perdue\n`,
    );
  }, 300_000);

  it('tuée en pleine écriture, quarante fois : rien de ce qui était écrit ne manque, aucun morceau n’est à moitié', async () => {
    const racine = dossierDEssai('morceaux-tuee');
    const [icloud, donnees] = [join(racine, 'icloud'), join(racine, 'donnees')];
    mkdirSync(icloud);
    const ecrits: string[] = [];
    let repris = 0;
    for (let i = 0; i < 40; i++) {
      const b = await lancer(icloud, donnees, 'Studio', 100 + i, 10_000, 3 + ((i * 37) % 160));
      ecrits.push(...b.ecrits);
      repris += b.repris;
      expect(b.rates).toEqual([]);
    }
    // La dernière reprend ce qu'il reste, et finit.
    expect((await lancer(icloud, donnees, 'Studio', 999, 1)).fini).not.toBeNull();
    const la = toutesLesLignes([join(icloud, 'TakoTakt'), join(donnees, 'corbeille')]);
    expect(ecrits.filter((x) => !la.has(x))).toEqual([]);
    expect(enRoute(donnees)).toEqual([]);
    expect(ecrits.length).toBeGreaterThanOrEqual(40);
    writeFileSync(
      join(BUILD, 'bureau-morceaux-tuee.txt'),
      `40 fois tuée, ${ecrits.length} écritures, ${repris} finies au lancement d’après, 0 perdue\n`,
    );
  }, 300_000);
});
