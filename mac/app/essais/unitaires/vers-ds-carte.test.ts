// Un morceau posé sur la carte d'une DS (principal/vers-ds.ts, S652), avec le vrai moteur et une fausse carte dans un dossier,
// sans l'app. Ce que la carte garde quand on l'arrache ou qu'elle est pleine : moteur/essais/outils/carte.cpp.
import {
  chmodSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';

import { afterAll, afterEach, expect, it } from 'vitest';

import { importerProjet, versDs } from '../../src/modele';
import type { EtatVersDs } from '../../src/pont/api';
import { relireParLeMoteur } from '../../src/principal/ds';
import { VersDs, type OptionsVersDs } from '../../src/principal/vers-ds';
import { BUILD, dossierDEssai } from './dossier';
import { VECTEURS } from './fausse-ds';

const MOTEUR = join(BUILD, 'moteur', 'atelier-moteur');
const DOSSIER = dossierDEssai('vers-ds-carte');
afterAll(() => rmSync(DOSSIER, { recursive: true, force: true }));
const ouverts: VersDs[] = [];
afterEach(() => Promise.all(ouverts.splice(0).map((v) => v.fermer())));

interface Monte {
  v: VersDs;
  etats: EtatVersDs[];
  volumes: string;
  travail: string;
  /** Branche une carte de ce nom ; rend son dossier takotakt/. */
  brancher(nom: string): string;
}
let n = 0;
function monter(options: Partial<OptionsVersDs> = {}): Monte {
  const la = join(DOSSIER, String(++n));
  const [volumes, travail] = [join(la, 'volumes'), join(la, 'travail')];
  for (const d of [volumes, travail]) mkdirSync(d, { recursive: true });
  const etats: EtatVersDs[] = [];
  const v = new VersDs({
    programme: MOTEUR,
    travail,
    volumes,
    change: (e) => etats.push(e),
    arret: new AbortController().signal,
    ...options,
  });
  ouverts.push(v);
  const brancher = (nom: string): string => {
    const t = join(volumes, nom, 'takotakt');
    mkdirSync(join(t, 'projets'), { recursive: true });
    return t;
  };
  return { v, etats, volumes, travail, brancher };
}
/** Un morceau repris de la DS, avec son sample. */
async function demande(): Promise<string> {
  const sds = join(VECTEURS, 'samples.sds');
  const lu = await relireParLeMoteur(MOTEUR, sds);
  if (!lu.ok) throw new Error(lu.detail);
  const essai = new Uint8Array(readFileSync(join(VECTEURS, 'essai.son')));
  return versDs(importerProjet(JSON.stringify(lu.projet), new Uint8Array(readFileSync(sds)), { essai })).demande;
}

it('écrit, il part sur la carte ; renvoyé, il prend un autre nom', async () => {
  const m = monter();
  const carte = m.brancher('NO NAME');
  expect((await m.v.chercher(false)).destinations).toEqual([]);
  const [la] = (await m.v.chercher(true)).destinations;
  expect(la).toEqual({ id: 'carte:NO NAME', sorte: 'carte', nom: 'NO NAME' });

  const pret = await m.v.preparer(await demande());
  if (!pret.ok) throw new Error(pret.detail);
  expect(pret.octets).toBeGreaterThan(3632);
  // Préparé, rien n'est encore sur la carte.
  expect(readdirSync(join(carte, 'projets'))).toEqual([]);

  const nom = pret.reponse.fichier ?? '';
  expect(await m.v.envoyer(pret.pret, la?.id ?? '')).toEqual({ ok: true, fichier: nom });
  expect(readFileSync(join(carte, 'projets', `${nom}.sds`)).equals(readFileSync(join(VECTEURS, 'samples.sds')))).toBe(
    true,
  );
  expect(readdirSync(join(carte, 'sons'))).toEqual(['essai.son']);
  const parts = m.etats.flatMap((e) => (e.envoi === null ? [] : [e.envoi.part]));
  expect(parts[0]).toBe(0);
  expect(parts.at(-1)).toBe(1);
  expect(parts).toEqual([...parts].sort((a, b) => a - b));
  expect(m.etats.at(-1)?.envoi).toBeNull();

  expect(await m.v.envoyer(pret.pret, la?.id ?? '')).toEqual({ ok: true, fichier: `${nom}_2` });
  expect(readdirSync(join(carte, 'projets')).sort()).toEqual([`${nom}.sds`, `${nom}_2.sds`]);
  expect(readdirSync(join(carte, 'sons'))).toEqual(['essai.son']);

  await m.v.fermer();
  expect(readdirSync(m.travail)).toEqual([]);
});

it('la page ne nomme aucun endroit que l’app ne lui a pas donné', async () => {
  const m = monter();
  const ailleurs = join(DOSSIER, 'ailleurs', 'takotakt');
  mkdirSync(join(ailleurs, 'projets'), { recursive: true });
  m.brancher('A');
  const pret = await m.v.preparer(await demande());
  if (!pret.ok) throw new Error(pret.detail);
  // Tant qu'on n'a pas cherché, aucune ; puis aucune autre que celles de la liste.
  expect(await m.v.envoyer(pret.pret, 'carte:A')).toMatchObject({ ok: false, raison: 'partie' });
  await m.v.chercher(true);
  for (const vers of [ailleurs, `carte:${ailleurs}`, 'carte:../../ailleurs', 'carte:B', '', 'undefined'])
    expect(await m.v.envoyer(pret.pret, vers)).toMatchObject({ ok: false, raison: 'partie' });
  expect(readdirSync(join(ailleurs, 'projets'))).toEqual([]);
  expect(await m.v.envoyer('un autre', 'carte:A')).toMatchObject({ ok: false, raison: 'oublie' });
  // Un second morceau préparé prend la place du premier.
  const second = await m.v.preparer(await demande());
  expect(await m.v.envoyer(pret.pret, 'carte:A')).toMatchObject({ ok: false, raison: 'oublie' });
  expect(second.ok && (await m.v.envoyer(second.pret, 'carte:A')).ok).toBe(true);
});

it('les cartes vont et viennent ; retirée ou protégée, cela se dit', async () => {
  const m = monter();
  const a = m.brancher('A');
  await m.v.chercher(true);
  m.brancher('B');
  await m.v.volumesChangent();
  expect(m.etats.at(-1)?.destinations.map((d) => d.nom)).toEqual(['A', 'B']);
  const pret = await m.v.preparer(await demande());
  if (!pret.ok) throw new Error(pret.detail);

  chmodSync(join(a, 'projets'), 0o500);
  chmodSync(a, 0o500);
  expect(await m.v.envoyer(pret.pret, 'carte:A')).toMatchObject({ ok: false, raison: 'protegee' });
  chmodSync(a, 0o700);
  chmodSync(join(a, 'projets'), 0o700);
  expect(readdirSync(a)).toEqual(['projets']);

  // Partie avant que la liste ne le sache.
  renameSync(join(m.volumes, 'B'), join(m.travail, 'B'));
  expect(await m.v.envoyer(pret.pret, 'carte:B')).toMatchObject({ ok: false, raison: 'partie' });
  expect(existsSync(join(m.volumes, 'B'))).toBe(false);
  await m.v.volumesChangent();
  expect(m.etats.at(-1)?.destinations.map((d) => d.nom)).toEqual(['A']);
  expect((await m.v.chercher(false)).destinations).toEqual([]);
});

it('une demande qui se tient mal ne laisse rien', async () => {
  const m = monter();
  expect(await m.v.preparer('{ pas du JSON')).toMatchObject({ ok: false, raison: 'moteur' });
  expect(await m.v.preparer('{}')).toMatchObject({ ok: false, raison: 'moteur' });
  expect(readdirSync(m.travail)).toEqual([]);
  const absent = monter({ programme: join(DOSSIER, 'rien') });
  expect(await absent.v.preparer('{}')).toMatchObject({ ok: false, raison: 'moteur' });
});

it('un seul envoi à la fois, qu’on arrête ; une carte qui ne répond plus ne retient pas l’app', async () => {
  // Un moteur qui écrit sans fin, et range quand on l'arrête ; ou qui ne dit plus rien.
  const faux = join(DOSSIER, 'faux.sh');
  writeFileSync(
    faux,
    `#!/bin/sh
if [ "$1" = --vers-ds ]; then mkdir -p "$3/projets" && : > "$3/projets/x.sds" && echo '{"fichier":"x"}'; exit 0; fi
trap 'echo "{\\"refus\\":\\"arret\\"}"; exit 1' TERM
echo 'avance 0.25'
while :; do sleep 0.05; done
`,
    { mode: 0o700 },
  );
  const m = monter({ programme: faux, patience: { carte: 300 } });
  m.brancher('A');
  await m.v.chercher(true);
  const pret = await m.v.preparer('{}');
  if (!pret.ok) throw new Error(pret.detail);
  const envoi = m.v.envoyer(pret.pret, 'carte:A');
  expect(await m.v.envoyer(pret.pret, 'carte:A')).toMatchObject({ raison: 'occupe' });
  m.v.arreter();
  expect(await envoi).toMatchObject({ ok: false, raison: 'arret' });
  // Sans un mot du moteur, on l'arrête : ce n'est pas l'utilisateur, mais la carte est comme avant.
  expect(await m.v.envoyer(pret.pret, 'carte:A')).toMatchObject({ ok: false, raison: 'partie' });
  expect(m.etats.at(-1)?.envoi).toBeNull();
});
