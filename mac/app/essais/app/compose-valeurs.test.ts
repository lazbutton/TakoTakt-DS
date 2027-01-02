// Les valeurs, et le dessin qui vit (S807), devant le vrai moteur et sous une vraie souris : aucun mot coupé aux six tailles
// dans les trois lieux ; un clic sur un nombre ouvre le champ, et les lettres n'y jouent pas ; le point d'un réglage qu'un LFO
// mène est là où le moteur dit qu'il est ; à l'arrêt, rien ne se redessine ; ce que coûte une image à 2560 × 1440. Les photos :
// mac/build/compose-photos/valeurs-…
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { reglage, versNorme } from '../../src/gen/registre';
import { doser, mener } from '../../src/interface/ecrans/modulation/lois';
import { neuf } from '../../src/interface/etabli/pieces/chaine/loi';
import { appliquer, type Operation, type Projet } from '../../src/modele';
import { ICI, ouvrirLeBureau, SUR_LE_MOT, TAILLES, toutFermer, type BureauOuvert } from './bureau';
import { DETECTEUR, type Releve } from './bureau-mots';
import { BUILD, laDemoReprise } from './parcours';

afterEach(toutFermer);
const PHOTOS = join(BUILD, '..', 'compose-photos');
mkdirSync(PHOTOS, { recursive: true });
const photo = async (b: BureauOuvert, nom: string): Promise<void> => {
  await b.image();
  copyFileSync(await b.photo(`valeurs-${nom}`), join(PHOTOS, `valeurs-${nom}.png`));
};
const [A, B] = [`${ICI}.atelier`, `${ICI}.bureau`];
const [BASSE, KIT] = [1, 4] as const;
const SIX = [[1180, 760], [1280, 800], [1440, 900], [1531, 800], [1920, 1080], [2560, 1440]] as const; // prettier-ignore
const QUANTITE = 30;

/** La démo reprise, sa basse du côté de l'Atelier : un LFO y mène le filtre, un autre son volume de tranche. */
function leMorceau(): Projet {
  const regler = (id: 'piste.cote' | 'filtre1.coupure' | 'lfo1.division' | 'lfo1.synchro', valeur: number): Operation => ({ op: 'regler', adresse: { tranche: BASSE, rang: 0, id }, valeur }); // prettier-ignore
  const fils = laDemoReprise().pistes[BASSE]?.son.fils ?? [];
  return [
    regler('piste.cote', 1),
    regler('filtre1.coupure', 440),
    regler('lfo1.synchro', 1),
    regler('lfo1.division', 5),
    // Le filtre n'a que ce fil : ce qu'on attend du point se compte alors à la main.
    ...fils.flatMap((f, rang): Operation[] => (f?.cible === 'filtre1.coupure' ? [{ op: 'poser_fil', tranche: BASSE, rang, fil: null }] : [])), // prettier-ignore
    { op: 'poser_fil', tranche: BASSE, rang: fils.length - 1, fil: { source: 'lfo1', cible: 'filtre1.coupure', reglages: { 'fil.quantite': QUANTITE, 'fil.sens': 1 } } } as Operation, // prettier-ignore
  ].reduce((p, o) => appliquer(p, o).projet, laDemoReprise());
}
const dans = async (b: BureauOuvert, faire: string): Promise<void> => {
  await b.app.page(`void (() => { ${faire} })()`);
  await b.image();
};
const SON = (piste: number, etape: string, page = 0): string => `${B}.aller('sound'); ${B}.choisir(${piste}); ${ICI}.son.aller('${etape}', ${page})`; // prettier-ignore
const LIEUX: readonly (readonly [string, string])[] = [
  ['compo', `${B}.aller('compo'); ${B}.choisir(${BASSE})`],
  ['compo, un kit', `${B}.aller('compo'); ${B}.choisir(${KIT})`],
  ...[0, 1, 2, 3].map((k) => [`sound, osc ${k + 1}`, SON(BASSE, 'osc', k)] as const),
  ['sound, filtre', SON(BASSE, 'filtre')],
  ...[0, 1, 2].map((k) => [`sound, enveloppe ${k + 1}`, SON(BASSE, 'env', k)] as const),
  ['sound, lfo', SON(BASSE, 'lfo')],
  ...[0, 1, 2, 3, 4].map((k) => [`sound, fût ${k}`, SON(KIT, 'fut', k)] as const),
  ...[BASSE, 5, 6, 7].map((t) => [`mix ${t}`, `${B}.aller('mix'); ${ICI}.mix.choisir(${t})`] as const),
];

describe('les valeurs', () => {
  it(
    'aucun mot coupé, aucune unité posée sur une autre, aux six tailles et dans les trois lieux',
    { timeout: 300_000 },
    async () => {
      // prettier-ignore
      const b = await ouvrirLeBureau('valeurs-mots', TAILLES.portable, { projet: leMorceau() });
      await b.app.page(`(${DETECTEUR}, null)`);
      const dits: string[] = [];
      for (const taille of SIX) {
        await b.aLaTaille(taille);
        for (const [nom, faire] of LIEUX) {
          const r = await b.app.page<Releve>(`(async () => { ${faire}; await new Promise((ok) => setTimeout(ok, 30)); return window.releverLesMots(); })()`); // prettier-ignore
          expect(r.combien, nom).toBeGreaterThan(20);
          for (const x of [...r.mots, ...r.cadres, ...r.cibles.filter((q) => !/^(grille|fûts|force|ruban|touche |case )/.test(q))]) dits.push(`${taille.join(' × ')}, ${nom} : ${x}`); // prettier-ignore
        }
        if (taille[0] === 1180 || taille[0] === 1440 || taille[0] === 2560)
          for (const [nom, k] of [
            ['compo', 0],
            ['filtre', 6],
            ['fut', 12],
            ['mix', 16],
          ] as const) {
            // prettier-ignore
            await dans(b, LIEUX[k]?.[1] ?? '');
            await new Promise((ok) => setTimeout(ok, 250));
            await photo(b, `${nom}-${taille[0]}`);
          }
      }
      expect(await b.plaintes()).toEqual([]);
      expect(dits).toEqual([]);
    },
  );

  it(
    'un clic sur le nombre ouvre le champ, et les lettres n’y jouent pas ; son mot le choisit ; tirer règle',
    { timeout: 120_000 },
    async () => {
      // prettier-ignore
      const b = await ouvrirLeBureau('valeurs-taper', TAILLES.portable, { projet: leMorceau(), finesse: 2 });
      const coupure = { tranche: BASSE, rang: 0, id: 'filtre1.coupure' } as const;
      const [NOM, RESO] = ['réglage filtre1.coupure@0', 'réglage filtre1.reso@0'];
      const saisie = (): Promise<string | null> => b.app.page(`${B}.saisie?.texte ?? null`);
      await dans(b, SON(BASSE, 'filtre'));
      await b.cliquer(NOM);
      expect(await saisie()).toBe('440');
      // Une note jouée à la main se compterait ici.
      await b.app.page(`void (() => { window.jouees = 0; const j = ${A}.jeu; for (const f of ['jouer', 'frapper']) { const g = j[f]?.bind(j); if (g) j[f] = (...x) => (window.jouees++, g(...x)); } })()`); // prettier-ignore
      for (const t of ['a', 's', 'd']) await b.frapper(t);
      expect(await b.app.page('window.jouees')).toBe(0);
      expect(await b.app.page(`${B}.saisie !== null`)).toBe(true);
      await dans(b, `const s = document.activeElement; s.value = '880'; s.dispatchEvent(new Event('input', { bubbles: true })); ${B}.ecrire('880', 3, 3)`); // prettier-ignore
      await photo(b, 'champ');
      await b.frapper('Enter');
      await b.image();
      expect([await saisie(), await b.valeur(coupure)]).toEqual([null, 880]);
      // Deux clics vifs sur un nombre : le champ reste ouvert, rien n'est remis.
      await b.cliquer(NOM, { fois: 2 });
      expect(await saisie()).toBe('880');
      await b.frapper('Escape');
      await b.cliquer(RESO, SUR_LE_MOT);
      expect([await saisie(), await b.app.page(`${B}.croix`)]).toEqual([null, 'filtre1.reso@0']);
      await b.tirer(NOM, 30, 0);
      expect(await saisie()).toBe(null);
      expect(await b.valeur(coupure)).toBeGreaterThan(880);
      await b.cliquer(NOM, { ...SUR_LE_MOT, fois: 2 });
      expect(await b.valeur(coupure)).toBe(440);
      // Une note prise dans la grille : le grand dessin du panneau est le sien ; une molette touchée, c'est elle.
      await dans(b, `${B}.aller('compo'); ${B}.croix = null; ${ICI}.ecriture.prendre([0])`);
      await new Promise((ok) => setTimeout(ok, 300));
      await photo(b, 'note');
      // Une réverbe : ses arcs suivent ce qui sort du bras, et ce qu'on lit reste le réglage.
      await dans(
        b,
        `${A}.faire({ op: 'poser_effet', tranche: ${BASSE}, emplacement: 0, effet: ${JSON.stringify(neuf(BASSE, 'reverbe'))} }); ${B}.aller('sound'); ${ICI}.son.aller('fx0')`,
      );
      await photo(b, 'nef-arret');
      await b.cliquer('lecture');
      await new Promise((ok) => setTimeout(ok, 1500));
      await photo(b, 'nef');
      // Le nombre posé en dernier est celui qu'on voit : avant lui, le dessin a pu noter le sien sans le tracer.
      const declins = await b.app.page<string[]>(`(async () => {
        const { ecran } = ${ICI}, T = ecran.toile.dalle, lus = [], finir = T.finir.bind(T);
        T.finir = () => { const l = T.textes.map((m) => m.s), i = l.lastIndexOf('DECAY'); if (T.z > 2 && i >= 0) lus.push(l.slice(i + 1).find((x) => /\\d/.test(x))); return finir(); };
        await new Promise((ok) => setTimeout(ok, 1500));
        T.finir = finir;
        return lus;
      })()`);
      expect(declins.length).toBeGreaterThan(20);
      expect([...new Set(declins)]).toEqual(['1.8']);
      expect(await b.plaintes()).toEqual([]);
    },
  );

  it(
    'le point suit le LFO à moins d’un centième ; à l’arrêt rien ne se redessine ; une image sous 4 ms',
    { timeout: 180_000 },
    async () => {
      // prettier-ignore
      const b = await ouvrirLeBureau('valeurs-point', TAILLES.grande, { projet: leMorceau() });
      await dans(b, SON(BASSE, 'filtre'));
      await b.cliquer('lecture');
      await b.attendre('les LFO du bras', `${A}.regards.modulations(${BASSE})?.phases[0] != null`);
      // Ce qui se trace de plus clair sur la jauge du filtre, dans la même image que ce que le moteur vient de dire.
      const vus = await b.app.page<{ lfo: number; place: number }[]>(`(async () => {
      const { ecran } = ${ICI}, T = ecran.toile, vus = [];
      const vueDe = T.vue.bind(T);
      let L = null;
      T.vue = (o) => { const v = vueDe(o); if (!v.epie) { v.epie = true; const pt = v.pt; v.pt = function (x, y, n) { L?.push([T.x + x + 0.5, T.y + y + 0.5]); return pt.call(this, x, y, n); }; } return v; };
      for (let i = 0; i < 60; i++) {
        await new Promise((ok) => setTimeout(ok, 40));
        L = []; ecran.rangees = ''; ecran.image(); const points = L; L = null;
        const m = ${A}.regards.modulations(${BASSE});
        const q = ecran.cibles.find((c) => c.nom === 'réglage filtre1.coupure@0');
        const ici = points.filter(([x, y]) => x >= q.x && x < q.x + q.l && y > q.y && y < q.y + q.h);
        if (m?.phases[0] == null || ici.length !== 1) continue;
        vus.push({ lfo: m.valeurs[0], place: (ici[0][0] - q.x - 9) / (q.l - 18) });
      }
      T.vue = vueDe;
      return vus;
    })()`); // prettier-ignore
      const r = reglage('filtre1.coupure');
      const ecarts = vus.map(({ lfo, place }) => {
        const dose = doser({ quantite: QUANTITE, courbe: 0, sens: 1, decalage: 0 }, 'lfo1', lfo);
        return Math.abs(place - versNorme(r, mener(r, 440, [{ dose, minimum: 0, maximum: 100 }])));
      });
      const chemin = Math.max(...vus.map((x) => x.place)) - Math.min(...vus.map((x) => x.place));
      console.log(`le point : ${vus.length} relevés, au pire à ${Math.max(...ecarts).toFixed(5)} ; il a parcouru ${chemin.toFixed(2)} de la jauge`); // prettier-ignore
      expect(vus.length).toBeGreaterThan(40);
      expect(chemin).toBeGreaterThan(0.2);
      expect(Math.max(...ecarts)).toBeLessThan(0.01);
      await photo(b, 'point-2560');
      // Dans COMPO aussi, le moteur dit où en est le LFO, et l'iris de CUTOFF le suit.
      await dans(b, `${B}.aller('compo'); ${B}.croix = 'macro.valeur@0'`);
      await b.attendre('les LFO, dans COMPO', `${A}.regards.modulations(${BASSE})?.phases[0] != null`);
      await new Promise((ok) => setTimeout(ok, 300));
      await photo(b, 'iris-2560');
      const cout = (): Promise<[number, number]> => b.app.page(`[${ICI}.ecran.images, ${ICI}.ecran.cout]`);
      for (const [nom, faire] of [
        ['compo', `${B}.aller('compo')`],
        ['sound', SON(BASSE, 'filtre')],
        ['mix', `${B}.aller('mix')`],
      ] as const) {
        // prettier-ignore
        await dans(b, faire);
        await new Promise((ok) => setTimeout(ok, 400));
        const [n0, c0] = await cout();
        await new Promise((ok) => setTimeout(ok, 3000));
        const [n1, c1] = await cout();
        console.log(
          `${nom}, en lecture à 2560 × 1440 : ${((c1 - c0) / (n1 - n0)).toFixed(2)} ms par image (${n1 - n0} images)`,
        );
        expect(n1 - n0).toBeGreaterThan(20);
        expect((c1 - c0) / (n1 - n0)).toBeLessThan(4);
      }
      await b.cliquer('lecture');
      await b.attendre('l’arrêt', `${A}.joue === false`);
      // Le niveau de la barre montre la réverbe jusqu'au bout : une vingtaine de secondes. Puis plus une image.
      await dans(b, `${B}.aller('compo')`);
      const images = (): Promise<number> => b.app.page(`${ICI}.ecran.images`);
      for (let i = 0, avant = -1; i < 60 && avant !== (await images()); i++) {
        avant = await images();
        await new Promise((ok) => setTimeout(ok, 500));
      }
      for (const faire of [`${B}.aller('compo')`, SON(BASSE, 'filtre'), `${B}.aller('mix')`]) {
        await dans(b, faire);
        await new Promise((ok) => setTimeout(ok, 3500));
        // La pieuvre de la colonne (« elle ») annonce parfois d'elle-même : un morceau enregistré. Dans MIX, le spectre et
        // l'intensité de ce qui sort (mix/sortie.ts) se redessinent à chaque mesure du moteur, à l'arrêt aussi, et le dessin,
        // qui suit l'image, avec eux : ce n'est pas d'ici. Rien d'autre ne bouge.
        const AILLEURS = ['elle', ...(faire.includes("'mix'") ? ['ce qui sort', 'sa force', 'mix, le dessin'] : [])];
        const fois = (): Promise<Record<string, [number, number]>> => b.app.page(`${ICI}.ecran.releve`);
        const avant = await fois();
        await new Promise((ok) => setTimeout(ok, 1500));
        const apres = await fois();
        // La barre redit la charge du moteur quand elle change, une fois par seconde environ : une image, pas un mouvement.
        const bougent = Object.keys(apres).filter((z) => !AILLEURS.includes(z) && (apres[z]?.[0] ?? 0) - (avant[z]?.[0] ?? 0) > 3); // prettier-ignore
        expect(bougent.map((z) => `${z} : ${(apres[z]?.[0] ?? 0) - (avant[z]?.[0] ?? 0)} fois`), faire).toEqual([]); // prettier-ignore
      }
      expect(await b.plaintes()).toEqual([]);
    },
  );
});
