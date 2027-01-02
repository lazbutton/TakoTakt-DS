// REC SAMPLE dans FILES, sous une vraie souris, dans COMPOSE (S834). Une fausse entrée répond dans la page comme le moteur (les messages 57230 à
// 57245), pour débrancher la carte en route ; ce qui se range est un vrai fichier, et ce qu'un bras en fait, un vrai son.
// Les photos : mac/build/bureau-photos/compose-prise-…
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { aUnKit, ecrireProjet, lireProjet, sonDuFut, sorteDe, type Projet } from '../../src/modele';
import { LUE_PAR_L_IPHONE } from '../../src/modele/ecrire';
import { wav } from '../unitaires/futs-sons';
import { ICI, ouvrirLeBureau, TAILLES, toutFermer, type BureauOuvert } from './bureau';
import { BUILD } from './parcours';

const PHOTOS = join(BUILD, '..', 'bureau-photos');
mkdirSync(PHOTOS, { recursive: true });
const photo = async (b: BureauOuvert, nom: string): Promise<void> => {
  await new Promise((ok) => setTimeout(ok, 250));
  await b.image();
  copyFileSync(await b.photo(`compose-prise-${nom}`), join(PHOTOS, `compose-prise-${nom}.png`));
};
afterEach(toutFermer);

const A = `${ICI}.atelier`;
const E = `${ICI}.entree`;
const [BASSE, KIT] = [1, 4];

/** Une carte d'un seul son, un coup à chaque noire. « window.carte » : passer(s), debrancher(), et sa force. */
const FAUSSE = `(() => {
  const m = ${E}.m, envoyer = m.envoyer.bind(m);
  const dire = (...l) => m.recevoir(l);
  const F = 48000;
  const c = (window.carte = { force: 0.25, duree: 0, s: 0, jeton: -1, attend: false, ouverte: false,
    liste: [{ id: 'a', nom: 'Microphone', canaux: 1, frequences: [F] }, { id: 'b', nom: 'Desk 2 in', canaux: 2, frequences: [F] }],
    suite: (etat) => ({ type: 'entree_suite', jeton: c.jeton, etat, reste: 2, secondes: c.s, duree: c.duree }),
    ferme: (pourquoi) => { c.ouverte = false; return { type: 'entree_ouverte', ouverte: 0, pourquoi, id: '', nom: '', frequence: 0, canaux: 0, retard: 0, texte: '' }; },
    passer(s) { c.attend = false; c.s = c.duree > 0 ? Math.min(c.s + s, c.duree) : c.s + s;
      dire({ type: 'entree_niveau', gauche: c.force, droite: c.force }, c.suite(1));
      if (c.duree > 0 && c.s >= c.duree) c.finir(); },
    finir() { if (c.jeton < 0) return; const n = Math.round(c.s * F), o = new Uint8Array(3 * n), v = new DataView(o.buffer);
      for (let i = 0; i < n; i++) { const t = (i % (F / 2)) / F, x = Math.round(c.force * Math.sin(2 * Math.PI * 220 * t) * Math.exp(-9 * t) * 8388607);
        v.setUint16(3 * i, x & 65535, true); v.setUint8(3 * i + 2, (x >> 16) & 255); }
      const jeton = c.jeton, compte = c.duree > 0 && c.s >= c.duree ? c.mesures : 0;
      dire(c.suite(2), { type: 'entree_prise', jeton, canaux: 1, frequence: F, trames: n, mesures: compte, tempo: 120, noire: 0, crete: c.force });
      c.jeton = -1;
      for (let i = 0; i < o.length; i += 65536) dire({ type: 'entree_prise_son', jeton, octets: o.slice(i, i + 65536) }); },
    debrancher() { c.finir(); c.liste.pop(); dire(c.ferme(3)); } });
  m.envoyer = (...l) => envoyer(...l.filter((x) => {
    if (!x.type.startsWith('entree')) return true;
    queueMicrotask(() => {
      if (x.type === 'entrees_lire') dire({ type: 'entrees', liste: [...c.liste], id: 'a' });
      else if (x.type === 'entree_ouvrir') { c.ouverte = true; const e = c.liste.find((y) => y.id === x.id) ?? c.liste[0]; dire({ ...c.ferme(0), ouverte: 1, id: e.id, nom: e.nom, frequence: F, canaux: 1, retard: 12 }); c.ouverte = true; }
      else if (x.type === 'entree_fermer') { c.finir(); dire(c.ferme(0)); }
      else if (x.type === 'entree_prendre') { c.jeton = x.jeton; c.mesures = x.mesures; c.duree = x.mesures * 2; c.s = 0; c.attend = x.depart > 0; dire(c.suite(c.attend ? 0 : 1)); }
      else if (x.type === 'entree_arreter') { if (c.attend) { dire(c.suite(3)); c.jeton = -1; } else c.finir(); }
    });
    return false;
  })) || true;
})()`;
const etat = (b: BureauOuvert, e: string): Promise<unknown> => b.attendre(`l'entrée : ${e}`, `${E}.etat === '${e}'`);
const projetDe = (b: BureauOuvert): Promise<Projet> => b.app.page(`JSON.parse(JSON.stringify(${A}.projet))`);
/** Les bords des sections, sur la carte, sont fins exprès : ils se tirent le long d'une ligne (S820). */
const BORDS = /^bord \d+$/;
const rienDeTravers = async (b: BureauOuvert): Promise<void> => {
  expect(await b.hors()).toEqual([]);
  expect(await b.petites(BORDS)).toEqual([]);
  expect(await b.plaintes()).toEqual([]);
};
const rangees = (b: BureauOuvert): string[] => {
  const d = join(b.app.dossier, 'donnees', 'TakoTakt', 'Samples');
  return existsSync(d) ? readdirSync(d).sort() : [];
};
async function ouvrir(
  nom: string,
  tranche = BASSE,
  taille: readonly [number, number] = TAILLES.portable,
): Promise<BureauOuvert> {
  const b = await ouvrirLeBureau(nom, taille, { lieu: 'compose' });
  await b.app.page(FAUSSE);
  await b.app.page(`${ICI}.bureau.choisir(${tranche})`);
  await b.image();
  await b.cliquer('la banque de sons');
  // Dans la bande de COMPOSE, les familles d'un bras sont derrière un mot (S809).
  if (tranche !== KIT) await b.cliquer('les familles');
  await b.cliquer(tranche === KIT ? 'FILES' : 'famille FILES');
  return b;
}

describe('REC SAMPLE', () => {
  it('une prise comptée : on la voit entrer, on la taille, on l’entend sans l’écrire, DONE la donne au bras', async () => {
    const b = await ouvrir('prise-bras');
    await photo(b, 'files');
    await b.cliquer('REC SAMPLE');
    await b.attendre('le micro écoute', `${E}.ouverte !== null`);
    await b.cliquer('mesures 2');
    await b.cliquer('départ sound');
    await rienDeTravers(b);
    await b.cliquer('le rond');
    await etat(b, 'attend');
    await photo(b, 'attend');
    await b.app.page(`(async () => { for (const f of [0.1, 0.5, 0.25, 0.02, 0.6, 0.3]) { window.carte.force = f; window.carte.passer(0.3); await new Promise((ok) => setTimeout(ok, 120)); } window.carte.force = 0.25; })()`); // prettier-ignore
    await photo(b, 'enregistre');
    await rienDeTravers(b);
    await b.app.page('window.carte.passer(9)');
    await etat(b, 'prete');
    // Le micro n'écoute plus dès qu'elle est là.
    await b.attendre('le micro se ferme', `${E}.ouverte === null`);
    await photo(b, 'prete');
    await rienDeTravers(b);
    expect(rangees(b)).toEqual([]);
    const avant = await b.app.page(`JSON.stringify(${A}.projet.pistes)`);
    await b.cliquer('SAMPLE');
    await b.attendre('elle s’entend', `${A}.essai !== null`);
    expect(await b.app.page(`JSON.stringify(${A}.projet.pistes)`)).toBe(avant);
    expect(rangees(b)).toEqual(['Take.wav']);
    await photo(b, 'entendue');
    // Son niveau est celui qui est entré : rien ne l'a monté.
    const o = readFileSync(join(b.app.dossier, 'donnees', 'TakoTakt', 'Samples', 'Take.wav'));
    let crete = 0;
    for (let i = 44; i + 3 <= 44 + 3 * 4 * 48_000; i += 3) crete = Math.max(crete, Math.abs(o.readIntLE(i, 3)) / 8_388_608); // prettier-ignore
    expect(crete).toBeGreaterThan(0.2);
    expect(crete).toBeLessThan(0.2501);
    // On tire un bout : ce qu'on entendait s'arrête, et il se pose sur un temps.
    const q = await b.ou('le ruban');
    await b.souris('mousePressed', q.x + 14, q.my);
    await b.souris('mouseMoved', q.x + q.l * 0.3, q.my);
    await b.souris('mouseMoved', q.x + q.l * 0.26, q.my);
    await b.souris('mouseReleased', q.x + q.l * 0.26, q.my);
    await b.attendre('rendu', `${A}.essai === null`);
    expect(await b.app.page(`${ICI}.enregistreur.bouts`)).toEqual({ de: 0.25, a: 1 });
    await photo(b, 'taillee');
    await b.cliquer('LOOP');
    await b.attendre('en boucle', `${A}.essai !== null`);
    // La version d'avant n'est plus à personne : il n'en reste qu'une.
    expect(rangees(b)).toHaveLength(1);
    await b.cliquer('DONE');
    await b.attendre('refermée', `${ICI}.bureau.feuille === null`);
    await b.attendre('écrite', `JSON.stringify(${A}.projet.pistes) !== ${JSON.stringify(avant)}`);
    expect((await projetDe(b)).pistes[BASSE]?.son.origine ?? '').toMatch(/^fichiers\/Samples\/\.takotakt\/Take/);
    // Le morceau l'emporte : il se rouvre sur l'iPhone, qui n'a pas ce fichier.
    const ecrit = ecrireProjet(await projetDe(b));
    expect(ecrireProjet(lireProjet(ecrit))).toBe(ecrit);
    expect((JSON.parse(ecrit) as { version: number }).version).toBeLessThanOrEqual(LUE_PAR_L_IPHONE);
    await rienDeTravers(b);
    await b.cliquer('défaire');
    await b.attendre('un seul « défaire »', `${A}.projet.pistes[${BASSE}].son.nom !== 'Take'`);
  });

  it('une carte qui s’en va arrête la prise et la garde ; KEEP la range, AGAIN la jette ; le dossier choisi ne bouge pas', async () => {
    const b = await ouvrir('prise-debranchee', BASSE, TAILLES.petite);
    const d = join(b.dossier, 'samples');
    mkdirSync(d);
    writeFileSync(join(d, 'Clap.wav'), wav([Array.from({ length: 4000 }, (_, i) => Math.sin(i / 9) * Math.exp(-i / 600))])); // prettier-ignore
    await b.app.demander({ faire: 'dialogues', chemins: [d] });
    await b.cliquer('CHOOSE FOLDER');
    await b.ou('fichier Clap');
    await b.cliquer('REC SAMPLE');
    await b.cliquer('mesures 4');
    await b.cliquer('départ now');
    await b.cliquer('le rond');
    await etat(b, 'enregistre');
    await b.app.page('window.carte.passer(1.3), window.carte.debrancher()');
    await etat(b, 'prete');
    expect(await b.app.page(`${E}.prise.trames`)).toBe(62_400);
    await photo(b, 'debranchee');
    await rienDeTravers(b);
    // Refermer la banque ne la perd pas.
    await b.frapper('Escape');
    await b.ou('fichier Clap');
    await b.cliquer('REC SAMPLE');
    await b.cliquer('KEEP');
    await b.ou('fichier Take');
    await photo(b, 'rangee');
    await rienDeTravers(b);
    expect(rangees(b)).toEqual(['Take.wav']);
    await b.cliquer('dossier ALL');
    await b.ou('fichier Clap');
    // Une autre, qu'on jette.
    await b.cliquer('REC SAMPLE');
    await b.attendre('le micro écoute', `${E}.ouverte !== null`);
    await b.cliquer('le rond');
    await etat(b, 'enregistre');
    await b.app.page('window.carte.passer(0.8)');
    await b.cliquer('le rond');
    await etat(b, 'prete');
    await b.cliquer('CHOP');
    await b.attendre('elle s’entend', `${A}.essai !== null`);
    expect(rangees(b)).toEqual(['Take 2.wav', 'Take.wav']);
    await b.cliquer('AGAIN');
    await b.ou('mesures 4');
    await b.attendre('rendu', `${A}.essai === null`);
    expect(rangees(b)).toEqual(['Take.wav']);
    await b.cliquer('BACK');
    await b.ou('fichier Clap');
    expect(readdirSync(d)).toEqual(['Clap.wav']);
    await rienDeTravers(b);
  });

  it('sur un kit, la prise va au fût choisi ; l’entrée se choisit dans SETTINGS', async () => {
    const b = await ouvrir('prise-fut', KIT);
    await b.cliquer('REC SAMPLE');
    await b.cliquer('mesures 0');
    await b.cliquer('départ now');
    await b.cliquer('le rond');
    await etat(b, 'enregistre');
    await b.app.page('window.carte.passer(0.4)');
    await b.cliquer('le rond');
    await etat(b, 'prete');
    await b.cliquer('choisir Snare');
    await b.cliquer('DRUM');
    await b.attendre('elle s’entend', `${A}.essai !== null`);
    await photo(b, 'fut');
    await rienDeTravers(b);
    await b.frapper('Enter');
    await b.attendre('refermée', `${ICI}.bureau.feuille === null`);
    const p = await projetDe(b);
    expect([aUnKit(p, KIT), sorteDe(p, KIT)]).toEqual([true, 'batterie']);
    expect(Array.from({ length: 8 }, (_, f) => sonDuFut(p, KIT, f).nom).filter((n) => n.startsWith('Take'))).toHaveLength(1); // prettier-ignore
    await b.app.page(`${ICI}.reglages.montrer('son')`);
    await b.cliquer('entrée 2');
    await photo(b, 'reglages');
    expect(await b.app.page(`${E}.choisie`)).toBe('b');
    await rienDeTravers(b);
  });
});
