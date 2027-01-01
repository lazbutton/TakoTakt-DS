// FILES, sans écran (S710) : ce que devient un fichier de son. L'onde refaite et étirée, la note qu'on y entend, une boucle qui
// tombe juste au tempo du morceau, un `.son` que le moteur de la DS relirait, et le dossier des sons à soi.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import {
  autrement,
  boucleDuFichier,
  boucleRefaite,
  ceQuIlDit,
  futDuLab,
  lireLeRelu,
  lireOrigine,
  mesuresDe,
  mesuresPour,
  origineDe,
  recoller,
  sonDuFichier,
  sonDuLab,
  tempoDuNom,
  tempsDe,
  tempsDeLEnTete,
  type Lecture,
} from '../../src/interface/bras/fichiers/loi';
import { coups, crete, etirer, force, hauteur, refaire } from '../../src/interface/bras/fichiers/onde';
import { ecartDe, horsTempo, lesCases, ouEst, refaireLesTranches } from '../../src/interface/bras/boucle/loi';
import type { Sons } from '../../src/interface/ecrans/batterie/sample';
import { enWav } from '../../src/interface/ecrans/prise/loi';
import {
  appliquer,
  attraper,
  chargerSon,
  deBase64,
  ecrireProjet,
  ecrireSonLab,
  FREQUENCE_VRAIE,
  lireProjet,
  lireSonLab,
  mesuresDeLaBoucle,
  projetNeuf,
  sampleDeLaPiste,
  valeurDe,
  type Boucle,
  type Echantillon,
  type Projet,
} from '../../src/modele';
import { NOMBRES } from '../../src/gen/registre';
import { sonsDeCoque } from '../../src/pont-coque/sons';
import { FausseCoque } from './pont-coque-faux';

const MOTEUR = join(import.meta.dirname, '..', '..', '..', 'build', 'moteur', 'atelier-moteur');
const son = (f: number, secondes: number, g: (t: number) => number): Sons => ({
  frequence: f,
  voies: [Float32Array.from({ length: Math.round(f * secondes) }, (_, i) => g(i / f))],
});
const sinus =
  (hz: number) =>
  (t: number): number =>
    0.5 * Math.sin(2 * Math.PI * hz * t);
const dent =
  (hz: number) =>
  (t: number): number =>
    0.4 * (2 * ((hz * t) % 1) - 1) * Math.exp(-t);
/** Un clic à chaque noire, à ce tempo. */
const clics =
  (tempo: number) =>
  (t: number): number => {
    const u = t % (60 / tempo);
    return 0.8 * Math.sin(2 * Math.PI * 900 * u) * Math.exp(-u * 60);
  };
/** Où tombent les attaques, en secondes. */
function attaques({ frequence, voies }: Sons): number[] {
  const x = voies[0] ?? new Float32Array();
  const l: number[] = [];
  for (let i = 0; i < x.length; i++)
    if (Math.abs(x[i] ?? 0) > 0.2 && (l.length === 0 || i / frequence - (l.at(-1) ?? 0) > 0.15)) l.push(i / frequence);
  return l;
}

describe('l’onde', () => {
  it('à une autre fréquence, la même note au même niveau, et rien ne se replie', () => {
    const a = refaire(son(44_100, 0.5, sinus(440)), 32_000);
    expect(a.voies[0]?.length).toBe(16_000);
    expect(crete({ ...a, voies: [a.voies[0]?.slice(2000, 14_000) ?? new Float32Array()] })).toBeCloseTo(0.5, 3);
    const aigu = refaire(son(48_000, 0.3, sinus(20_000)), 32_000);
    expect(20 * Math.log10(crete({ ...aigu, voies: [aigu.voies[0]?.slice(500, 9000) ?? new Float32Array()] }))).toBeLessThan(-75); // prettier-ignore
  });
  it('étirée, elle garde sa hauteur et son niveau ; ses attaques suivent le tempo', () => {
    for (const rapport of [0.8, 0.93, 1.07, 1.25]) {
      const x = son(48_000, 1, sinus(220));
      const y = etirer(x, Math.round(48_000 * rapport));
      expect(y.voies[0]?.length).toBe(Math.round(48_000 * rapport));
      expect(hauteur(y)).toBeCloseTo(57, 1);
      expect(Math.abs(force(y) - force(x))).toBeLessThan(0.5);
    }
    const y = etirer(son(48_000, 2, clics(120)), Math.round((48_000 * 2 * 120) / 130));
    for (const [i, t] of attaques(y).entries()) expect(Math.abs(t - (i * 60) / 130)).toBeLessThan(0.012);
    expect(attaques(y)).toHaveLength(4);
  });
  it('ses coups : un par noire d’une batterie, aucun dans une nappe', () => {
    const l = coups(son(44_100, 4, clics(120)));
    expect(l).toHaveLength(8);
    for (const [k, c] of l.entries()) expect(Math.abs(c / 44_100 - k / 2)).toBeLessThan(0.006);
    expect(coups(son(44_100, 4, sinus(220)))).toEqual([0]);
    expect(coups(son(44_100, 1, () => 0))).toEqual([0]);
  });
  it('étirée de moitié comme du double, chaque coup garde sa force, et rien ne claque aux coutures (S712)', () => {
    // Des clics sur une basse qui ne s'arrête pas : une couture s'entendrait sur elle.
    const x = son(44_100, 4, (t) => clics(120)(t) + 0.05 * Math.sin(2 * Math.PI * 110 * t));
    const pente = (v: Float32Array): number => v.reduce((m, y, i) => (i === 0 ? m : Math.max(m, Math.abs(y - (v[i - 1] ?? 0)))), 0); // prettier-ignore
    const avant = pente(x.voies[0] ?? new Float32Array());
    for (const rapport of [0.5, 120 / 126, 126 / 120, 2]) {
      const y = etirer(x, Math.round(x.voies[0]?.length ?? 0) * rapport).voies[0] ?? new Float32Array();
      const noire = 0.5 * 44_100 * rapport;
      for (let k = 0; k < 8; k++) {
        const coup = crete({
          frequence: 44_100,
          voies: [y.subarray(Math.round(k * noire), Math.round((k + 1) * noire))],
        });
        expect(coup).toBeGreaterThan(0.8 * 0.95);
      }
      expect(pente(y)).toBeLessThan(avant * 1.05);
    }
  });
  it('la note qu’on entend ; un bruit et une batterie n’en ont pas', () => {
    for (const note of [33, 45, 60, 71.3, 84]) {
      const hz = 440 * 2 ** ((note - 69) / 12);
      expect(hauteur(son(44_100, 0.8, sinus(hz)))).toBeCloseTo(note, 1);
      expect(hauteur(son(48_000, 0.8, dent(hz)))).toBeCloseTo(note, 1);
    }
    let g = 1;
    const bruit = (): number => ((g = (g * 16_807) % 2_147_483_647) / 2_147_483_647 - 0.5) * 0.8;
    expect(hauteur(son(44_100, 0.6, bruit))).toBeNull();
    expect(hauteur(son(44_100, 0.02, sinus(440)))).toBeNull();
  });
});

describe('combien de mesures', () => {
  const rien = { tempo: null, temps: null };
  it('ce que dit son nom', () => {
    const noms: readonly (readonly [string, number | null])[] = [
      ['break_120bpm', 120],
      ['BPM 128 top', 128],
      ['Top Loop 174 Am', 174],
      ['MA_92.5bpm_Rhodes', 92.5],
      ['TR-808 Kick', null],
      ['Kick 01', null],
      ['take 999', null],
      ['amen165', null],
    ];
    for (const [nom, t] of noms) expect([nom, tempoDuNom(nom)]).toEqual([nom, t]);
  });
  it('sinon, au plus près du tempo du morceau', () => {
    expect(mesuresDe(4, 124, rien)).toEqual({ mesures: 2, secondes: 4, fois: 1 });
    expect(mesuresDe(2, 124, rien).mesures).toBe(1);
    expect(mesuresDe(8, 124, rien).mesures).toBe(4);
    // Huit mesures : les quatre premières. Une demie : deux fois.
    expect(mesuresDe(16, 120, rien)).toEqual({ mesures: 4, secondes: 8, fois: 1 });
    expect(mesuresDe(1, 120, rien)).toEqual({ mesures: 1, secondes: 1, fois: 2 });
    // La même durée, dans un morceau deux fois plus lent, compte deux fois moins.
    expect(mesuresDe(4, 62, rien).mesures).toBe(1);
  });
  it('dite, même si elle est loin du tempo du morceau ; une queue se coupe', () => {
    expect(mesuresDe(240 / 174, 90, { tempo: 174, temps: null })).toMatchObject({ mesures: 1, fois: 1 });
    const queue = mesuresDe(8.7, 120, { tempo: 120, temps: null });
    expect(queue.mesures).toBe(4);
    expect(queue.secondes).toBeCloseTo(8, 6);
    // Trois mesures : deux.
    expect(mesuresDe(6, 120, { tempo: 120, temps: null })).toEqual({ mesures: 2, secondes: 4, fois: 1 });
  });
  it('un WAV vendu en paquet dit ses temps', () => {
    const o = new Uint8Array(12 + 8 + 24);
    const v = new DataView(o.buffer);
    const ecrire = (i: number, m: string): void => [...m].forEach((c, k) => void (o[i + k] = c.charCodeAt(0)));
    ecrire(0, 'RIFF');
    ecrire(8, 'WAVEacid');
    v.setUint32(16, 24, true);
    v.setUint32(20 + 12, 16, true);
    expect(tempsDeLEnTete(o)).toBe(16);
    v.setUint32(20, 1, true);
    expect(tempsDeLEnTete(o)).toBeNull();
    expect(tempsDeLEnTete(o.slice(0, 30))).toBeNull();
  });
});

describe('une boucle', () => {
  it('huit tranches au tempo du morceau, une, deux ou quatre mesures, et le morceau se relit', () => {
    for (const [mesures, ecart] of [
      [1, 2],
      [2, 4],
      [4, 8],
    ] as const) {
      const b = boucleDuFichier(son(44_100, (mesures * 240) / 120, clics(120)), 'Beat', 'Loops/x.wav', 128, ceQuIlDit('Beat 120', new Uint8Array())); // prettier-ignore
      expect(b).toMatchObject({ mesures, tempo: 128, canaux: 1, gain: 0 });
      expect(b.tranches).toHaveLength(8);
      const trames = b.tranches.reduce((n, t) => n + deBase64(t).length / 2, 0) - 8 * Math.round(0.001 * b.frequence);
      expect(trames).toBe(Math.round((mesures * 240 * b.frequence) / 128));
      let p = projetNeuf('');
      p = appliquer(p, { op: 'regler', adresse: { tranche: 255, rang: 0, id: 'morceau.tempo' }, valeur: 128 }).projet;
      const { projet, inverse } = appliquer(p, attraper(p, b));
      const t = projet.places.at(-1) ?? -1;
      expect(projet.pistes[t]?.son).toMatchObject({ nom: 'Beat', origine: 'fichiers/Loops/x.wav' });
      expect(mesuresDeLaBoucle(projet, t)).toBe(mesures);
      expect(ecartDe(projet, t)).toBe(ecart);
      expect(lesCases(projet, t, ouEst(projet, t, 3)).map((c) => c[0]?.fut ?? -1)).toEqual(mesures === 4 ? [0, 1, 2, 3, 4, 5, 6, 7] : [-1, -1, -1, -1, -1, -1, -1, -1]); // prettier-ignore
      expect(lesCases(projet, t, ouEst(projet, t, 0)).map((c) => c[0]?.fut)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
      expect(ecrireProjet(lireProjet(ecrireProjet(projet)))).toBe(ecrireProjet(projet));
      expect(appliquer(projet, inverse).projet).toEqual(p);
    }
  });
  it('recollées, ses tranches rendent le son sans couture', () => {
    const b = boucleDuFichier(son(48_000, 2, sinus(200)), 'a', 'b', 120, { tempo: 120, temps: null });
    const c = Math.round(0.001 * b.frequence);
    const t = b.tranches.map((x) => new Int16Array(deBase64(x).buffer));
    const pas = (t[0]?.length ?? 0) - c;
    const onde = (i: number): number => Math.sin((2 * Math.PI * 200 * i) / b.frequence);
    // Son niveau, lu loin de toute couture.
    const niveau = (t[0]?.[60] ?? 0) / onde(60);
    for (let i = 0; i < c; i++) {
      const somme = (t[0]?.[pas + i] ?? 0) + (t[1]?.[i] ?? 0);
      expect(Math.abs(somme - niveau * onde(pas + i))).toBeLessThan(30);
    }
  });
  it('trop court, muet : refusé', () => {
    const dit = { tempo: null, temps: null };
    expect(() => boucleDuFichier(son(48_000, 0.01, sinus(200)), 'a', 'b', 120, dit)).toThrow();
    expect(() =>
      boucleDuFichier(
        son(48_000, 2, () => 0),
        'a',
        'b',
        120,
        dit,
      ),
    ).toThrow();
  });
});

describe('l’allure d’une boucle (S712)', () => {
  /** Deux mesures à 120 : un clic au premier temps, et rien d'autre. */
  const UN_CLIC = son(44_100, 4, (t) => (t < 0.05 ? 0.8 * Math.sin(2 * Math.PI * 900 * t) * Math.exp(-t * 60) : 0));
  const DIT = { tempo: 120, temps: null };
  const lue = (b: Boucle): Sons | undefined => recoller(enSamples(b), b.mesures, b.gain)?.sons;
  const enSamples = (b: Boucle): Echantillon[] =>
    b.tranches.map((octets, f) => ({ nom: `${f}`, frequence: b.frequence, canaux: b.canaux, octets }));
  const auTempo = (p: Projet, tempo: number): Projet =>
    appliquer(p, { op: 'regler', adresse: { tranche: 255, rang: 0, id: 'morceau.tempo' }, valeur: tempo }).projet;

  it('d’où elle vient, et comment on la lit, tient dans son origine', () => {
    const l: Lecture = { temps: 16, depart: 3 };
    expect(origineDe('Loops/Break 174.wav')).toBe('fichiers/Loops/Break 174.wav');
    expect(lireOrigine(origineDe('Loops/Break 174.wav', l))).toEqual({ chemin: 'Loops/Break 174.wav', lecture: l });
    expect(lireOrigine(origineDe('Loops/a.wav'))).toEqual({ chemin: 'Loops/a.wav', lecture: null });
    expect(lireOrigine('fichiers/Loops/a.wav//0+2')?.lecture).toBeNull();
    expect(lireOrigine('basses/Sub')).toBeNull();
  });
  it('tant de temps dans tout le fichier : une, deux ou quatre mesures, et on les retrouve', () => {
    expect(mesuresPour(4, 8)).toEqual({ mesures: 2, secondes: 4, fois: 1 });
    expect(mesuresPour(4, 2)).toEqual({ mesures: 1, secondes: 4, fois: 2 });
    expect(mesuresPour(4, 32)).toEqual({ mesures: 4, secondes: 2, fois: 1 });
    expect(mesuresPour(4, 7.95)).toEqual({ mesures: 2, secondes: 4, fois: 1 });
    for (const temps of [1, 2, 4, 8, 16, 32, 64]) expect(tempsDe(4, mesuresPour(4, temps))).toBe(temps);
    for (const s of [1.3, 4, 7.7]) expect(tempsDe(s, mesuresDe(s, 120, { tempo: null, temps: null }))).toBe(Math.round(tempsDe(s, mesuresDe(s, 120, { tempo: null, temps: null })))); // prettier-ignore
  });
  it('/2, X2, plus tôt, plus tard : le départ reste au même endroit du fichier, et en fait le tour', () => {
    expect(autrement({ temps: 16, depart: 0 }, 2, 0)).toEqual({ temps: 8, depart: 0 });
    expect(autrement({ temps: 16, depart: 4 }, 0.5, 0)).toEqual({ temps: 32, depart: 8 });
    expect(autrement({ temps: 16, depart: 4 }, 2, 0)).toEqual({ temps: 8, depart: 2 });
    expect(autrement({ temps: 16, depart: 0 }, 1, -1)).toEqual({ temps: 16, depart: 63 });
    expect(autrement({ temps: 16, depart: 63 }, 1, 1)).toEqual({ temps: 16, depart: 0 });
    expect(autrement({ temps: 1, depart: 0 }, 2, 0).temps).toBe(1);
    expect(autrement({ temps: 256, depart: 0 }, 0.5, 0).temps).toBe(256);
  });
  it('lue autrement, elle change de mesures, part plus tard, et le dit dans son origine', () => {
    const tel = boucleDuFichier(UN_CLIC, 'Clic', 'Loops/clic.wav', 120, DIT);
    expect([tel.mesures, tel.fichier?.origine]).toEqual([2, 'fichiers/Loops/clic.wav']);
    expect(attaques(lue(tel) ?? UN_CLIC)[0]).toBeLessThan(0.01);
    const vite = boucleDuFichier(UN_CLIC, 'Clic', 'Loops/clic.wav', 120, DIT, { temps: 4, depart: 0 });
    expect([vite.mesures, vite.fichier?.origine]).toEqual([1, 'fichiers/Loops/clic.wav//4+0']);
    expect(boucleDuFichier(UN_CLIC, 'Clic', 'Loops/clic.wav', 120, DIT, { temps: 16, depart: 0 }).mesures).toBe(4);
    // Un temps plus tard : le clic est au dernier temps.
    const tard = boucleDuFichier(UN_CLIC, 'Clic', 'Loops/clic.wav', 120, DIT, { temps: 8, depart: 4 });
    const [clic] = attaques(lue(tard) ?? UN_CLIC);
    expect(Math.abs((clic ?? 0) - 3.5)).toBeLessThan(0.01);
  });
  it('attrapée, ses huit tranches se refont d’elles-mêmes : à l’identique, plus vite, à un autre tempo', () => {
    const b = boucleDuFichier(son(44_100, 4, clics(120)), 'Beat', 'Loops/b.wav', 120, DIT);
    const r = recoller(enSamples(b), b.mesures, -3);
    if (r === null) throw new Error('pas recollée');
    const pareille = boucleRefaite(r, 120);
    expect([pareille.mesures, pareille.gain, pareille.fichier]).toEqual([2, -3, undefined]);
    for (const [f, t] of b.tranches.entries()) {
      const [x, y] = [new Int16Array(deBase64(t).buffer), new Int16Array(deBase64(pareille.tranches[f] ?? '').buffer)];
      expect(y.length).toBe(x.length);
      expect(Math.max(...x.map((v, i) => Math.abs(v - (y[i] ?? 0))))).toBeLessThan(40);
    }
    expect(boucleRefaite(r, 120, 2).mesures).toBe(1);
    const lente = boucleRefaite(r, 60);
    expect(deBase64(lente.tranches[0] ?? '').length / 2 - Math.round(0.001 * lente.frequence)).toBe(Math.round((4 * 2 * 44_100) / 8)); // prettier-ignore
    expect(recoller(enSamples(b).slice(1), 2, 0)).toBeNull();
  });
  it('refaite dans le morceau, elle garde ses cases, leur hauteur, et se remet au tempo', () => {
    let p = auTempo(projetNeuf(''), 120);
    const b = boucleDuFichier(son(44_100, 4, clics(120)), 'Beat', 'Loops/b.wav', 120, DIT);
    p = appliquer(p, attraper(p, b)).projet;
    const t = p.places.at(-1) ?? -1;
    // La troisième tranche un ton plus haut.
    p = appliquer(p, { op: 'regler', adresse: { tranche: t, rang: 2, id: 'fut_huit.accord' }, valeur: 2 }).projet;
    expect(horsTempo(p, t)).toBe(false);
    const lent = auTempo(p, 100);
    expect(horsTempo(lent, t)).toBe(true);
    const o = refaireLesTranches(lent, t, boucleDuFichier(son(44_100, 4, clics(120)), 'Beat', 'Loops/b.wav', 100, DIT));
    if (o === null) throw new Error('pas refaite');
    const refaite = appliquer(lent, o);
    expect(horsTempo(refaite.projet, t)).toBe(false);
    expect(appliquer(refaite.projet, refaite.inverse).projet).toEqual(lent);
    // X2 : une seule mesure, les huit cases resserrées dans le même ordre.
    const vite = boucleDuFichier(son(44_100, 4, clics(120)), 'Beat', 'Loops/b.wav', 120, DIT, { temps: 4, depart: 0 });
    const q = appliquer(p, refaireLesTranches(p, t, vite) ?? { op: 'ensemble', nom: '', operations: [] }).projet;
    expect([mesuresDeLaBoucle(q, t), ecartDe(q, t)]).toEqual([1, 2]);
    expect(lesCases(q, t, ouEst(q, t, 0)).map((c) => c[0]?.fut)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(valeurDe(q, { tranche: t, rang: 2, id: 'fut_huit.accord' })).toBe(2);
    expect(q.pistes[t]?.son.origine).toBe('fichiers/Loops/b.wav//4+0');
    expect(valeurDe(q, { tranche: t, rang: 0, id: 'motif.longueur' })).toBe(16);
    // Un bras qui n'est pas une boucle ne se refait pas.
    expect(refaireLesTranches(p, 0, vite)).toBeNull();
  });
});

/** Huit cycles, d'un sinus à une onde de huit harmoniques. */
const TABLE = son(44_100, (8 * 2048) / 44_100, (t) => {
  const i = Math.round(t * 44_100);
  let v = 0;
  for (let h = 1; h <= 1 + Math.floor(i / 2048); h++) v += Math.sin((2 * Math.PI * h * i) / 2048) / h;
  return 0.4 * v;
});
describe('un instrument', () => {
  it('le fichier à la place de l’oscillateur, à sa note, et ce qu’il en reste se relit', () => {
    const { son: f, coupe } = sonDuFichier(son(44_100, 1, dent(220)), 'Ma voix à moi');
    expect(coupe).toBe(false);
    expect(f.note).toBe(57);
    const p = appliquer(projetNeuf(''), chargerSon(projetNeuf(''), 0, 'fichiers/x', f)).projet;
    const lu = lireSonLab(deBase64(sampleDeLaPiste(p, 0)?.octets ?? ''));
    expect(lu).toMatchObject({ nom: 'Ma voix à moi', canaux: 1, frequence: 32_728 });
    expect(Math.abs((lu?.zones[0]?.tete ?? 0) - FREQUENCE_VRAIE)).toBeLessThan(200);
    expect(ecrireProjet(lireProjet(ecrireProjet(p)))).toBe(ecrireProjet(p));
  });
  it('sans hauteur, il s’entend tel quel : au do du bras', () => {
    let g = 1;
    const bruit = son(44_100, 0.4, () => ((g = (g * 16_807) % 2_147_483_647) / 2_147_483_647 - 0.5) * 0.8);
    expect(sonDuFichier(bruit, 'Clap').son.note).toBe(60);
    expect(sonDuFichier(bruit, 'Clap', 'basse').son.note).toBe(36);
  });
  it('sa note est la bonne, à l’octave du bras', () => {
    const cloche = son(44_100, 1, dent(880));
    expect(sonDuFichier(cloche, 'Cloche', 'basse').son.note).toBe(33);
    expect(sonDuFichier(cloche, 'Cloche', 'accords').son.note).toBe(57);
    expect(sonDuFichier(cloche, 'Cloche', 'melodie').son.note).toBe(69);
  });
  it('des cycles de 2048 trames : une table d’ondes, telle quelle (S751) ; une prise de la même durée, non', () => {
    const f = sonDuFichier(TABLE, 'Table', 'basse').son;
    const lu = lireSonLab(deBase64(f.son.sample?.octets ?? ''));
    expect([lu?.table, lu?.zones[0]?.tete, f.son.reglages['nuage.lecture'], f.note]).toEqual([true, 8 * 2048, 2, 36]);
    // Son volume le met où est une note seule : ni muet, ni à fond.
    expect(f.son.reglages['ampli.volume']).toBeGreaterThan(5);
    expect(f.son.reglages['ampli.volume']).toBeLessThan(40);
    const prise = sonDuFichier(son(44_100, (8 * 2048) / 44_100, dent(231)), 'Prise').son;
    expect(prise.son.reglages['nuage.lecture']).toBeUndefined();
    expect(lireSonLab(deBase64(prise.son.sample?.octets ?? ''))?.table).toBe(false);
  });
  it('trop long, il se coupe et le dit', () => {
    const { son: f, coupe } = sonDuFichier(son(8_000, 64, sinus(110)), 'Long');
    expect(coupe).toBe(true);
    // Une minute en mono ; le moteur la serre ensuite (serre.test.ts).
    expect((f.son.sample?.octets.length ?? 0) / 1e6).toBeLessThan(5.3);
  });
});

describe.runIf(existsSync(MOTEUR))('devant le moteur', () => {
  /** Ce que rend « atelier-moteur --importer » d'un `.son`. */
  function relire(octets: Uint8Array): unknown {
    const dossier = mkdtempSync(join(tmpdir(), 'atelier-son-'));
    try {
      writeFileSync(join(dossier, 'x.son'), octets);
      return JSON.parse(execFileSync(MOTEUR, ['--importer', join(dossier, 'x.son')], { encoding: 'utf8' }));
    } finally {
      rmSync(dossier, { recursive: true });
    }
  }
  it('le .son écrit ici est celui que lit la DS, et son patch est neutre', () => {
    const octets = new Uint8Array(4 * 1000);
    const zone = { racine: 57.25, derniere: 127, tete: 1000, boucle: 0, octets };
    const relu = lireLeRelu(relire(ecrireSonLab({ nom: 'Un nom bien trop long pour la DS, avec des accents é', canaux: 2, zones: [zone] }))); // prettier-ignore
    expect(relu?.nom).toBe('Un nom bien trop long p');
    expect(relu?.sample).toBe(true);
    const r = relu?.son.reglages ?? {};
    for (const id of ['osc1.demi_tons', 'osc1.fin', 'filtre1.env', 'env_ampli.maintien', 'osc2.demi_tons'])
      expect([id, r[id]]).toEqual([id, undefined]);
    if (relu === null) throw new Error('rien');
    const f = sonDuLab(relu, octets);
    expect(f.tranche).toEqual({});
    expect(f.son.fils).toHaveLength(NOMBRES.fils);
    expect(futDuLab('x', ecrireSonLab({ nom: 'x', canaux: 2, zones: [zone] }))).toMatchObject({ canaux: 2, frequence: 32_728 }); // prettier-ignore
  });
  it('sa table d’ondes est celle que lit la DS (S751)', () => {
    const f = sonDuFichier(TABLE, 'Table').son;
    expect(relire(deBase64(f.son.sample?.octets ?? ''))).toMatchObject({ sample: 1, table: 1 });
  });
  it('ce que rend un import de morceau, ou rien : pas un son du Lab', () => {
    for (const v of [
      null,
      3,
      {},
      { format: 'takotakt-ds', nom: 'x' },
      { format: 'takotakt-lab', nom: 'x', atelier: 4 },
    ])
      expect(lireLeRelu(v)).toBeNull();
  });
});

describe('une prise, donnée à un bras', () => {
  // Faible, à −30 dB de la pleine échelle : tout autre fichier serait remonté.
  const bas = (t: number): number => 0.0316 * Math.sin(2 * Math.PI * 220 * t) * Math.exp(-(t % 0.5) * 6);
  const prise = son(48_000, 16, bas);
  const dit = { tempo: null, temps: 32 };
  it('en boucle : huit mesures, et le niveau où elle est entrée, que rend le gain de ses fûts', () => {
    const b = boucleDuFichier(prise, 'Take', 'Samples/Take.wav', 120, dit, undefined, true);
    expect(b.mesures).toBe(8);
    // Ce qu'en rend un fût : 0,7 fois son sample, et son gain.
    const e = b.tranches.map((octets): Echantillon => ({ nom: '', frequence: b.frequence, canaux: b.canaux, octets }));
    const r = recoller(e, b.mesures, b.gain)?.sons;
    const rendu = crete(r ?? prise) * 0.7 * 10 ** (b.gain / 20);
    expect(20 * Math.log10(rendu / crete(prise))).toBeCloseTo(0, 1);
    // À 240 comme à 45, et même si le nom du bras ressemble à un tempo.
    for (const secondes of [8, 42.667]) expect(mesuresDe(secondes, 120, { tempo: 90, temps: 32 }, 8).mesures).toBe(8);
    // Un fichier de la liste : quatre mesures, à hauteur des autres.
    const f = boucleDuFichier(prise, 'Take', 'Samples/Take.wav', 120, dit);
    expect([f.mesures, f.gain]).toEqual([4, 0]);
  });
  it('en instrument, le volume défait ce dont son fichier a monté', () => {
    const note = son(48_000, 1, bas);
    const { son: s } = sonDuFichier(note, 'Take', 'basse', true);
    const lu = lireSonLab(deBase64(s.son.sample?.octets ?? ''));
    const o = new DataView(Uint8Array.from(lu?.zones[0]?.octets ?? []).buffer);
    let haut = 0;
    for (let i = 0; i < o.byteLength; i += 2) haut = Math.max(haut, Math.abs(o.getInt16(i, true)) / 32_768);
    const db = 20 * Math.log10((haut * Number(s.son.reglages['ampli.volume'] ?? 100)) / 100 / crete(note));
    expect(Math.abs(db)).toBeLessThan(0.15);
  });
});

describe('le dossier des sons à soi', () => {
  const o = (n: number): Uint8Array => new Uint8Array(n).fill(7);
  it('trois rayons, un dossier de plus dans les deux premiers, et rien d’autre que du son', async () => {
    const coque = new FausseCoque();
    const sons = sonsDeCoque(coque);
    expect(await sons.lister()).toEqual([]);
    for (const f of [
      'Samples/b.wav',
      'Samples/Kit 1/a.AIF',
      'Samples/lisez.txt',
      'Loops/break.mp3',
      'takotakt/sons/ma_prise.son',
      'takotakt/sons/x.tmp',
      'Song.atelier',
    ])
      // prettier-ignore
      coque.ecrireUnFichier(f, 'x', 5);
    expect((await sons.lister()).map((s) => [s.sorte, s.nom, s.chemin])).toEqual([
      ['sample', 'a', 'Samples/Kit 1/a.AIF'],
      ['sample', 'b', 'Samples/b.wav'],
      ['boucle', 'break', 'Loops/break.mp3'],
      ['lab', 'ma prise', 'takotakt/sons/ma_prise.son'],
    ]);
  });
  it('importer : en copie, sous un nom libre ; le même deux fois n’en fait qu’un', async () => {
    const coque = new FausseCoque();
    const sons = sonsDeCoque(coque);
    expect(await sons.importer('sample')).toMatchObject({ ok: false, raison: 'annule' });
    coque.choix.push([{ nom: 'Kick.wav', octets: o(10) }, { nom: 'notes.pdf', octets: o(3) }]); // prettier-ignore
    expect(await sons.importer('sample')).toMatchObject({ ok: true, sons: [{ chemin: 'Samples/Kick.wav' }] });
    coque.choix.push([{ nom: 'Kick.wav', octets: o(10) }], [{ nom: 'kick.wav', octets: o(11) }]);
    expect(await sons.importer('sample')).toMatchObject({ ok: true, sons: [{ chemin: 'Samples/Kick.wav' }] });
    expect(await sons.importer('sample')).toMatchObject({ ok: true, sons: [{ chemin: 'Samples/kick 2.wav' }] });
    coque.choix.push([{ nom: 'x.pdf', octets: o(1) }]);
    expect(await sons.importer('boucle')).toMatchObject({ ok: false, raison: 'illisible' });
    const lu = await sons.lire('Samples/Kick.wav');
    expect(lu.ok && lu.octets.length).toBe(10);
    expect((await sons.retirer('Samples/Kick.wav')).ok).toBe(true);
    expect((await sons.lister()).map((s) => s.nom)).toEqual(['kick 2']);
    expect((await sons.retirer('Song.atelier')).ok).toBe(false);
    // Rien hors de ses trois dossiers.
    for (const c of ['Song.atelier', 'Samples/../Song.wav', 'x.wav']) expect((await sons.lire(c)).ok).toBe(false);
  });
  it('ranger une prise : dans Samples, sous un nom libre, telle quelle ; jamais par-dessus un fichier', async () => {
    const coque = new FausseCoque();
    const sons = sonsDeCoque(coque);
    const wav = enWav(son(48_000, 0.2, sinus(220)), 1, 120);
    // Deux à la fois ne visent pas le même nom.
    const deux = await Promise.all([sons.ranger('sample', 'Take', wav), sons.ranger('sample', 'take', wav)]);
    expect(deux.map((r) => r.ok && r.son.chemin)).toEqual(['Samples/Take.wav', 'Samples/take 2.wav']);
    expect(await sons.ranger('sample', 'Samples/../a:b', wav)).toMatchObject({ ok: true });
    for (const s of await sons.lister()) expect(s.chemin.split('/')).toHaveLength(2);
    const lu = await sons.lire('Samples/Take.wav');
    expect(lu.ok && lu.octets).toEqual(wav);
    expect(ceQuIlDit('Take', wav).temps).toBe(1);
    expect(await sons.ranger('sample', 'x', o(100))).toMatchObject({ ok: false, raison: 'illisible' });
    expect(await sons.ranger('lab', 'x', wav)).toMatchObject({ ok: false, raison: 'refuse' });
    expect((await sons.lister()).length).toBe(3);
  });
  it('le Lab : une coque qui ne le porte pas le dit', async () => {
    const coque = new FausseCoque();
    const sons = sonsDeCoque(coque);
    expect(await sons.ouvrirLeLab()).toMatchObject({ ok: false, raison: 'refuse' });
    coque.auLab = () => coque.ecrireUnFichier('takotakt/sons/neuf.son', 'x', 5);
    expect((await sons.ouvrirLeLab()).ok).toBe(true);
    expect((await sons.lister()).map((s) => s.nom)).toEqual(['neuf']);
  });
});
