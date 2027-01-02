// SOUND › MOTION (S423), devant le vrai moteur, à 844 × 390 : un LFO posé sur la coupure la fait bouger à sa vitesse,
// mesuré au spectre de la piste ; ôter le lien l'arrête ; quatre liens tiennent, le cinquième est refusé sans rien
// casser. Les photos vont dans mac/build/etabli-photos/.
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { MOTION as T } from '../../src/interface/textes/etabli-motion';
import { ETAPES_DU_SON } from '../../src/interface/textes/etabli-sound';
import { appliquer, type Operation, type Projet } from '../../src/modele';
import { ouvrirEtabli, TAILLES, toutFermerLesCoques, type EtabliOuvert } from './etabli';
import { laDemoReprise, passe } from './parcours';

afterEach(toutFermerLesCoques);

const PHOTOS = join(import.meta.dirname, '..', '..', '..', 'build', 'etabli-photos');
mkdirSync(PHOTOS, { recursive: true });
const photographier = async (e: EtabliOuvert, nom: string): Promise<void> =>
  copyFileSync(await e.photo(nom), join(PHOTOS, `${nom}.png`));

const ETAT = 'window.etabliOuvert';
const BASSE = 1;
const PLACE_DE_LA_BASSE = 2;

/** La démo, sa basse réduite à une scie dans un passe-bas à 500 Hz, tenue tant qu'on la tient, sans un fil ni un effet. */
function morceau(): Projet {
  const p = laDemoReprise();
  const regle = (id: string, valeur: number): Operation =>
    ({ op: 'regler', adresse: { tranche: BASSE, rang: 0, id }, valeur }) as Operation;
  const basse = p.pistes[BASSE];
  if (basse === undefined) throw new Error('la démo a une basse');
  const nu: Operation[] = [
    ...basse.son.fils.flatMap((f, rang): Operation[] =>
      f === null ? [] : [{ op: 'poser_fil', tranche: BASSE, rang, fil: null }],
    ),
    ...basse.effets.map((_, emplacement): Operation => ({
      op: 'poser_effet',
      tranche: BASSE,
      emplacement,
      effet: null,
    })),
    regle('osc1.onde', 0),
    regle('filtre1.actif', 1),
    regle('filtre1.type', 1),
    regle('filtre1.coupure', 500),
    regle('filtre1.env', 0),
    regle('filtre1.reso', 0),
    regle('filtre2.actif', 0),
    regle('env_ampli.maintien', 100),
    ...['lfo1', 'lfo2', 'lfo3', 'lfo4'].flatMap((l) => [
      regle(`${l}.forme`, 4),
      regle(`${l}.vitesse`, 2),
      regle(`${l}.synchro`, 0),
      regle(`${l}.montee`, 0),
      regle(`${l}.depart`, 0),
    ]),
  ];
  return nu.reduce((q, o) => appliquer(q, o).projet, p);
}

interface Balancement {
  /** De combien bougent les aigus de la basse, en décibels. */
  ecart: number;
  /** Ce que la phase du LFO 1 explique de ce mouvement, de 0 (rien) à 1 (tout) : à chaque phase, toujours le même son. */
  suivi: number;
  /** Combien de fois ils montent pendant un tour de ce LFO : deux, s'ils allaient deux fois trop vite. */
  montees: number;
  /** De combien tourne le LFO 1 d'un relevé du moteur au suivant. */
  vitesse: number;
}
/** Ce que font les aigus de la note tenue (de 1,5 à 6 kHz), relevé sur « combien » spectres du moteur. Une machine chargée en
 * perd la moitié, ou les dit en retard : rien ne s'y compte donc en montées ni à l'heure. Chaque spectre va avec la phase
 * dite avec lui, et la vitesse est celle de deux relevés qui se suivent vraiment, le plus petit cinquième des pas. */
async function aigus(e: EtabliOuvert, combien = 90): Promise<Balancement> {
  await e.page(passe(`${ETAT}.magasin`));
  await e.page('window.oublier()');
  return e.attendre<Balancement>(
    `${combien} spectres`,
    `(() => {
      if (window.recus.filter((m) => m.type === 'spectres').length < ${combien}) return null;
      const db = [], pas = [], parPhase = Array.from({ length: 12 }, () => []);
      let phase = -1;
      for (const m of window.recus) {
        if (m.type === 'modulations') {
          if (phase >= 0 && m.phases[0] >= 0) pas.push((m.phases[0] - phase + 1) % 1);
          phase = m.phases[0];
        } else if (m.type === 'spectres') {
          const s = m.tranches[${BASSE}].points, n = s.length, a = (f) => Math.round((Math.log(f / 20) / Math.log(1000)) * n);
          const b = s.slice(a(1500), a(6000)), v = b.reduce((x, y) => x + y, 0) / b.length;
          db.push(v);
          // Les premiers portent encore ce qui précède.
          if (phase >= 0 && db.length > 10) parPhase[Math.min(11, Math.floor(phase * 12))].push(v);
        }
      }
      const v = db.slice(10), milieu = (l) => l.reduce((x, y) => x + y, 0) / l.length;
      const carres = (l, m) => l.reduce((x, y) => x + (y - m) ** 2, 0);
      // Sous soixante décibels, le silence : −100 ou −200 disent la même chose.
      const tenus = parPhase.filter((l) => l.length > 0).map((l) => l.map((x) => Math.max(x, Math.max(...v) - 60)));
      const total = carres(tenus.flat(), milieu(tenus.flat()));
      // Un tour, douzième par douzième, depuis le plus bas.
      const tour = tenus.map(milieu), creux = Math.min(...tour), moitie = (Math.max(...tour) + creux) / 2, marge = (moitie - creux) / 3;
      let montees = 0, dessous = true;
      for (const x of [...tour.slice(tour.indexOf(creux)), ...tour.slice(0, tour.indexOf(creux))]) {
        if (x < moitie - marge) dessous = true; else if (dessous && x > moitie + marge) { montees++; dessous = false; }
      }
      return {
        ecart: Math.max(...v) - Math.min(...v),
        suivi: 1 - tenus.reduce((x, l) => x + carres(l, milieu(l)), 0) / total,
        montees,
        vitesse: pas.sort((x, y) => x - y)[Math.floor(pas.length / 5)] ?? 0,
      };
    })()`,
  );
}
/** Ce qu'un LFO qui mène la coupure explique des aigus, au moins. Mesuré : 0,96 à 0,97, et 0,86 au pire devant le moteur lent ; un
 * son qui bouge à une autre vitesse, moins de 0,45, sauf deux fois plus vite : ce sont les montées qui le disent. */
const SUIT = 0.7;
const liens = (e: EtabliOuvert): Promise<string[]> =>
  e.page(
    `${ETAT}.atelier.projet.pistes[${BASSE}].son.fils.filter((f) => f !== null).map((f) => f.source + ' ' + f.cible)`,
  );
const image = (e: EtabliOuvert, id: string): Promise<string> =>
  e.page(`document.querySelector('canvas[data-ecran=${id}]').toDataURL()`);

describe('SOUND › MOTION', () => {
  it('un LFO posé sur la coupure la balance à sa vitesse ; ôté, elle ne bouge plus ; ⌘Z le rend', async () => {
    const e = await ouvrirEtabli('motion', TAILLES.iphone, { projet: morceau() });
    await e.piste(PLACE_DE_LA_BASSE);
    await e.nom(ETAPES_DU_SON.motion);
    expect(await e.ecrans()).toEqual(['bateau', 'marionnette']);
    await photographier(e, 'motion-iphone-vide');
    await e.page(`${ETAT}.atelier.regards.ajouter({ spectres: true })`);
    await e.page(`${ETAT}.atelier.jeu.jouer(${BASSE}, 45, 110)`);
    expect((await aigus(e)).ecart).toBeLessThan(6);

    // TO, touché : CUTOFF, avec de quoi s'entendre ; DEPTH, tirée. Le lien paraît aussi sur la marionnette.
    await e.toucher('bateau', 3);
    expect(await liens(e)).toEqual(['lfo1 filtre1.coupure']);
    await e.glisser('bateau', 2, 20);
    expect(await e.valeur({ tranche: BASSE, rang: 0, id: 'fil.quantite' })).toBeGreaterThan(40);
    const bouge = await aigus(e);
    expect(bouge.ecart).toBeGreaterThan(15);
    expect(bouge.suivi).toBeGreaterThan(SUIT);
    expect(bouge.montees).toBe(1);
    // La lecture est arrêtée, et les deux dessins bougent : c'est le moteur qui les mène.
    const avant = [await image(e, 'bateau'), await image(e, 'marionnette')];
    await e.attendre(
      'un autre dessin du bateau',
      `document.querySelector('canvas[data-ecran=bateau]').toDataURL() !== ${JSON.stringify(avant[0])}`,
    );
    await e.attendre(
      'un autre dessin de la marionnette',
      `document.querySelector('canvas[data-ecran=marionnette]').toDataURL() !== ${JSON.stringify(avant[1])}`,
    );

    // RATE, touchée : elle se cale. Une division plus lent, la coupure suit.
    await e.toucher('bateau', 1);
    expect(await e.valeur({ tranche: BASSE, rang: 0, id: 'lfo1.synchro' })).toBe(1);
    await e.glisser('bateau', 1, -1, 22);
    const lent = await aigus(e);
    console.log(`MOTION : ${[bouge, lent].map((x) => `${x.ecart.toFixed(1)} dB, suivi ${x.suivi.toFixed(2)}, ${x.montees} montée par tour, ${x.vitesse.toFixed(3)} tour par relevé`).join(' ; une division plus lent : ')}`); // prettier-ignore
    expect(lent.vitesse / bouge.vitesse).toBeLessThan(0.65);
    expect(lent.suivi).toBeGreaterThan(SUIT);
    expect(lent.montees).toBe(1);

    await photographier(e, 'motion-iphone');
    expect(await e.debordements()).toEqual([]);
    expect(await e.cibles()).toEqual([]);

    // REMOVE : le lien s'en va, la coupure se pose. ⌘Z le rend, et elle repart.
    await e.nom(T.retirerDit(T.liens[0]));
    await e.attendre('le lien ôté', `${ETAT}.atelier.projet.pistes[${BASSE}].son.fils.every((f) => f === null)`);
    expect((await aigus(e)).ecart).toBeLessThan(6);
    await e.annuler();
    expect(await liens(e)).toEqual(['lfo1 filtre1.coupure']);
    expect((await aigus(e)).ecart).toBeGreaterThan(15);
  });

  it('quatre liens tiennent, le cinquième est refusé ; ce que l’un change se lit sur l’autre', async () => {
    const e = await ouvrirEtabli('motion-quatre', TAILLES.iphone, { projet: morceau() });
    await e.piste(PLACE_DE_LA_BASSE);
    await e.nom(ETAPES_DU_SON.motion);
    for (const nom of T.lfos) {
      await e.nom(nom);
      await e.toucher('bateau', 3);
    }
    const quatre = ['lfo1', 'lfo2', 'lfo3', 'lfo4'].map((l) => `${l} filtre1.coupure`);
    expect(await liens(e)).toEqual(quatre);
    // La marionnette a suivi : elle montre le dernier. Son TO, touché, change le but du LFO 4.
    expect(await e.page(`${ETAT}.etabli.quelDe('marionnette')`)).toBe(3);
    await e.toucher('marionnette', 1);
    expect(await liens(e)).toEqual([...quatre.slice(0, 3), 'lfo4 filtre1.reso']);
    // LINK 1 part d'ailleurs : le LFO 1 n'emmène plus rien, et n'a plus de place où se poser.
    await e.nom(T.liens[0]);
    await e.toucher('marionnette', 0);
    const pleins = await liens(e);
    expect(pleins).toEqual(['lfo4 filtre1.coupure', ...quatre.slice(1, 3), 'lfo4 filtre1.reso']);
    await e.nom(T.lfos[0]);
    await e.toucher('bateau', 3);
    expect(await liens(e)).toEqual(pleins);
    expect(await e.page(`${ETAT}.briques.passage?.ecran`)).toBe('annonce-plateau');
    // Chaque geste se défait d'un coup.
    await e.annuler();
    expect(await liens(e)).toEqual([...quatre.slice(0, 3), 'lfo4 filtre1.reso']);
  });

  it('sur l’iPad et le Mac, les deux écrans tiennent sous leurs noms', async () => {
    for (const taille of ['ipad', 'mac'] as const) {
      const e = await ouvrirEtabli(`motion-${taille}`, TAILLES[taille], { projet: morceau() });
      await e.piste(PLACE_DE_LA_BASSE);
      await e.nom(ETAPES_DU_SON.motion);
      await e.toucher('bateau', 3);
      await photographier(e, `motion-${taille}`);
      expect(await e.debordements()).toEqual([]);
    }
  });
});
