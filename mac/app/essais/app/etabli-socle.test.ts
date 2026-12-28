// Le socle de l'établi (S410), devant le vrai moteur et sans Electron entre la page et lui : la page que montre une
// coque (mac/build/app/coque/index.html), ouverte par la coque d'essai. À 844 × 390 d'abord, l'iPhone à l'horizontal :
// une piste choisie, CUTOFF tourné sur l'iris d'un vrai doigt, le son du moteur qui change, ⌘Z et les deux flèches ;
// la ligne des noms ; puis les cinq tailles, avec les sections et sans aucune, contre les planches « Sound… ».
// Il s'essaie sur les vraies sections (la vague 2) : SOUND s'ouvre sur PICK, on va donc à TONE par son onglet.
// Les photos vont dans mac/build/etabli-photos/ : elles se regardent, à côté de mac/maquettes/etabli/.
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import donnees from '../../../maquettes/etabli/donnees.json';
import { SECTIONS } from '../../src/interface/etat/etabli.svelte';
import { ETABLI } from '../../src/interface/textes/etabli';
import { ETABLI_KIT } from '../../src/interface/textes/etabli-kit';
import { ETABLI_MIX as M } from '../../src/interface/textes/etabli-mix';
import { ETABLI_SOURCE, ETABLI_TONE as T, ETAPES_DU_SON } from '../../src/interface/textes/etabli-sound';
import { attendreLaFin, lancerApp } from './lancer';
import { AU_DOIGT, ouvrirEtabli, TAILLES, toutFermerLesCoques, type EtabliOuvert, type NomDeTaille } from './etabli';
import { reglage } from '../../src/gen/registre';
import { ARPEGE } from './parcours';

afterEach(toutFermerLesCoques);

const PHOTOS = join(import.meta.dirname, '..', '..', '..', 'build', 'etabli-photos');
mkdirSync(PHOTOS, { recursive: true });
const photographier = async (e: EtabliOuvert, nom: string): Promise<void> =>
  copyFileSync(await e.photo(nom), join(PHOTOS, `${nom}.png`));

/** La coupure du premier filtre de l'Arpège, et sa place à l'écran : la troisième piste. Fermé, ce filtre lui ôte
 * vingt-cinq décibels (mesuré : de −16 à −40) : de quoi dire sans doute que le moteur a changé de son. */
const COUPURE = { tranche: ARPEGE, rang: 0, id: 'filtre1.coupure' } as const;
const PLACE_DE_L_ARPEGE = 3;
/** Ce qui sépare, au moins, le son ouvert du son fermé, en décibels. */
const ECART = 12;
const ETAT = 'window.etabliOuvert';

/**
 * La plus haute crête de l'Arpège sur plus de deux secondes, une fois passée la queue de ce qui sonnait avant. Son écho
 * répète encore les notes d'avant le geste pendant plus d'une seconde (mesuré : −19 dB au lieu de −40 quand on mesure
 * tout de suite après avoir fermé le filtre) : les soixante premiers relevés ne comptent pas.
 */
async function niveau(e: EtabliOuvert): Promise<number> {
  await e.page('window.oublier()');
  return e.attendre<number>(
    'cent trente relevés du moteur',
    `window.releves.length >= 130 && window.haut(${ARPEGE}, 70)`,
  );
}
const annulable = (e: EtabliOuvert): Promise<string | null> => e.page(`${ETAT}.atelier.aAnnuler?.op ?? null`);
const refaisable = (e: EtabliOuvert): Promise<string | null> => e.page(`${ETAT}.atelier.aRefaire?.op ?? null`);
const allumes = (e: EtabliOuvert): Promise<string[]> =>
  e.page(`[...document.querySelectorAll('.feuillets [aria-selected=true]')].map((b) => b.getAttribute('aria-label'))`);

describe('le socle de l’établi, devant le vrai moteur', () => {
  it('à 844 × 390 : une piste, CUTOFF tourné sur l’iris, le moteur change de son, ⌘Z le rend ; les deux flèches défont et refont', async () => {
    const e = await ouvrirEtabli('socle-cutoff', TAILLES.iphone);
    expect(await e.page(`${ETAT}.atelier.places.length`)).toBe(5);
    await e.piste(PLACE_DE_L_ARPEGE);
    expect(await e.page(`${ETAT}.atelier.piste`)).toBe(ARPEGE);
    // SOUND s'ouvre sur PICK : TONE est le troisième onglet du fil.
    await e.nom(ETAPES_DU_SON.tone);
    expect(await e.page(`${ETAT}.etabli.etape`)).toBe('tone');
    expect(await e.ecrans()).toEqual(['iris', 'diapason']);
    expect((await e.brique('iris')).dessin).toBe('iris');
    // Rien à défaire : la flèche est éteinte ; celle qui refait ne paraît pas.
    expect(await e.page(`window.bouton(${JSON.stringify(ETABLI.dire.annuler)}) === undefined`)).toBe(true);
    expect(await annulable(e)).toBeNull();

    await e.nom(ETABLI.dire.lire);
    await e.attendre('la lecture', 'window.ici?.lecture === 1');
    const avant = { coupure: await e.valeur(COUPURE), niveau: await niveau(e) };

    // Soixante crans vers le bas, d'un seul glissé du doigt.
    await e.glisser('iris', 0, -60);
    const ferme = { coupure: await e.valeur(COUPURE), niveau: await niveau(e) };
    expect(ferme.coupure).toBeLessThan(avant.coupure / 2);
    // Le son du moteur a changé : filtre fermé, l'Arpège sort bien plus bas.
    expect(ferme.niveau).toBeLessThan(avant.niveau - ECART);
    expect(await annulable(e)).toBe('regler');

    // ⌘Z : tout le glissé d'un coup, à la valeur exacte, et le moteur rejoue le son d'avant.
    await e.annuler();
    expect(await e.valeur(COUPURE)).toBe(avant.coupure);
    expect(await annulable(e)).toBeNull();
    expect(await refaisable(e)).toBe('regler');
    expect(await niveau(e)).toBeGreaterThan(ferme.niveau + ECART);

    // Les deux flèches, à côté de la lecture.
    await e.nom(ETABLI.dire.refaire);
    expect(await e.valeur(COUPURE)).toBe(ferme.coupure);
    expect(await niveau(e)).toBeLessThan(avant.niveau - ECART);
    await e.nom(ETABLI.dire.annuler);
    expect(await e.valeur(COUPURE)).toBe(avant.coupure);
    // ⇧⌘Z refait aussi.
    await e.refaire();
    expect(await e.valeur(COUPURE)).toBe(ferme.coupure);
    await e.annuler();

    // Deux touchers sur un nombre le rendent à son origine.
    await e.glisser('diapason', 1, 12);
    const longueur = { tranche: ARPEGE, rang: 5, id: 'macro.valeur' } as const;
    const tiree = await e.valeur(longueur);
    await e.toucher('diapason', 1, 2);
    expect(await e.valeur(longueur)).not.toBe(tiree);

    // Pendant que l'app propose quelque chose (ce qu'on entend sans qu'il soit écrit), ⌘Z et la flèche le retirent,
    // et ne défont rien d'autre : le geste d'avant attend le coup suivant.
    await e.glisser('iris', 1, 20);
    const reso = { tranche: ARPEGE, rang: 0, id: 'filtre1.reso' } as const;
    const [montee, tempo] = [await e.valeur(reso), { tranche: 255, rang: 0, id: 'morceau.tempo' } as const];
    const proposer = (): Promise<unknown> =>
      e.page(`${ETAT}.atelier.essayer({ op: 'regler', adresse: ${JSON.stringify(tempo)}, valeur: 90 })`);
    const propose = (): Promise<boolean> => e.page(`${ETAT}.atelier.essai !== null`);
    await proposer();
    expect(await propose()).toBe(true);
    // Rien à refaire pendant qu'elle propose : la flèche ne paraît pas.
    expect(await e.page(`window.bouton(${JSON.stringify(ETABLI.dire.refaire)}) === undefined`)).toBe(true);
    await e.annuler();
    expect(await propose()).toBe(false);
    expect(await e.valeur(reso)).toBe(montee);
    await proposer();
    await e.nom(ETABLI.dire.annuler);
    expect(await propose()).toBe(false);
    expect(await e.valeur(reso)).toBe(montee);
    // Plus rien de proposé : le même geste défait la résonance.
    await e.annuler();
    expect(await e.valeur(reso)).not.toBe(montee);

    // Le nom du morceau se lit dans la page, bien qu'il y soit dessiné ; la barre d'espace arrête et relance.
    expect(await e.page<string>('document.body.innerText')).toContain('Demo');
    await e.commande('Input.dispatchKeyEvent', {
      type: 'rawKeyDown',
      key: ' ',
      code: 'Space',
      windowsVirtualKeyCode: 32,
    });
    await e.commande('Input.dispatchKeyEvent', { type: 'keyUp', key: ' ', code: 'Space', windowsVirtualKeyCode: 32 });
    // (La flèche qu'on vient de toucher a gardé le focus : espace arrête quand même, il ne la retouche pas.)
    await e.attendre("l'arrêt, à la barre d'espace", 'window.ici?.lecture === 0');
    await e.nom(ETABLI.dire.lire);
    await e.attendre('la lecture', 'window.ici?.lecture === 1');
    await e.nom(ETABLI.dire.arreter);
    await e.attendre("l'arrêt", 'window.ici?.lecture === 0');
    expect(await e.debordements()).toEqual([]);
    expect(await e.cibles()).toEqual([]);
    // La page ne s'est pas redessinée pour rien : à l'arrêt, plus une image.
    const images = await e.page<number>(`${ETAT}.battement.images`);
    await new Promise((suite) => setTimeout(suite, 700));
    expect(await e.page<number>(`${ETAT}.battement.images`)).toBe(images);
  });

  it('sur l’iPhone, la ligne des noms amène un écran avec son voisin de rangée ; un écran qui partage sa place ne change que cette place', async () => {
    const e = await ouvrirEtabli('socle-noms', TAILLES.iphone);
    // À TONE : FILTER, ses deux numéros, BODY ; toucher « 2 » ne change que lequel on règle.
    await e.nom(ETAPES_DU_SON.tone);
    expect(await allumes(e)).toEqual(['Filter', T.filtres[0], T.corps]);
    await e.nom(T.filtres[1]);
    expect(await e.page(`${ETAT}.etabli.quelDe('iris')`)).toBe(1);
    expect(await e.ecrans()).toEqual(['iris', 'diapason']);
    expect(await allumes(e)).toEqual(['Filter', T.filtres[1], T.corps]);

    // Une molette à choix avance d'un choix par toucher, et le toucher s'annule : l'onde du premier oscillateur.
    await e.nom(ETAPES_DU_SON.source);
    expect((await e.ecrans())[0]).toBe('spirographe');
    expect(await allumes(e)).toContain(ETABLI_SOURCE.oscs[0]);
    const onde = { tranche: 0, rang: 0, id: 'osc1.onde' } as const;
    const avantLeToucher = await e.valeur(onde);
    await e.toucher('spirographe', 0);
    const touchee = await e.valeur(onde);
    expect([avantLeToucher + 1, reglage(onde.id).min]).toContain(touchee);
    expect(touchee).not.toBe(avantLeToucher);
    await e.annuler();
    expect(await e.valeur(onde)).toBe(avantLeToucher);

    await e.section('mix');
    expect(await e.ecrans()).toEqual(['bougies', 'phare']);
    await photographier(e, 'iphone-mix');
    // ALL TRACKS vient avec son voisin de rangée, MASTER.
    await e.nom(M.toutes);
    expect(await e.ecrans()).toEqual(['bras-mixage', 'plafond']);
    expect(await allumes(e)).toEqual([M.toutes, M.general]);
    // ECHO prend la place de MASTER : ALL TRACKS ne bouge pas.
    const avant = await e.brique('bras-mixage');
    await e.nom(M.retours.echo);
    expect(await e.ecrans()).toEqual(['bras-mixage', 'echo-retour']);
    expect(await e.brique('bras-mixage')).toEqual(avant);
    expect(await e.page(`${ETAT}.etabli.voletDe('mix.3')`)).toBe(1);
    await photographier(e, 'iphone-mix-echo');
    // SPACE ramène la première rangée ; la place partagée garde ECHO pour quand on y revient.
    await e.nom(M.espace);
    expect(await e.ecrans()).toEqual(['bougies', 'phare']);
    await e.nom(M.toutes);
    expect(await e.ecrans()).toEqual(['bras-mixage', 'echo-retour']);
    // REVERB, touchée depuis l'autre rangée, amène sa rangée et son écran d'un seul toucher.
    await e.nom(M.espace);
    await e.nom(M.retours.reverbe);
    expect(await e.ecrans()).toEqual(['bras-mixage', 'reverbe-retour']);
    // TRACKS 5-8 : la série se règle depuis la ligne.
    await e.nom('Tracks');
    await e.nom(M.pistes[1]);
    expect(await e.ecrans()).toEqual(['bougies', 'phare']);
    expect(await e.page(`${ETAT}.etabli.quelDe('bougies')`)).toBe(1);
    expect(await e.debordements()).toEqual([]);
    expect(await e.cibles()).toEqual([]);
    // Tout cela est gardé avec le morceau.
    expect(await e.page(`${ETAT}.atelier.ecran['etabli.section']`)).toBe('mix');
    expect(await e.page(`${ETAT}.atelier.ecran['etabli.volet']`)).toMatchObject({ 'mix.3': 2 });
    expect(await e.page(`${ETAT}.atelier.ecran['etabli.quel']`)).toMatchObject({ iris: 1, bougies: 1 });

    // Le « + » et le nom du morceau ouvrent chacun leur feuille à la place des écrans (S414), et la referment ; sur
    // un téléphone, le plan prend aussi la place de la bande. Rien ne défile, rien ne passe sous 44 points.
    const choix = (): Promise<string> => e.page(`document.querySelector('.etabli-page').dataset.choix`);
    await e.nom(ETABLI.dire.plus);
    expect(await choix()).toBe('pistes');
    await e.attendre('la feuille des pistes', `document.querySelector('[data-feuille]') !== null`);
    expect(await e.ecrans()).toEqual([]);
    expect(await e.debordements()).toEqual([]);
    expect(await e.cibles()).toEqual([]);
    await e.nom(ETABLI.dire.plus);
    expect(await choix()).toBe('');
    expect(await e.ecrans()).toEqual(['bougies', 'phare']);
    await e.nom(ETABLI.dire.plan);
    expect(await choix()).toBe('plan');
    await e.attendre('le plan', `document.querySelector('[data-feuille]') !== null`);
    expect(await e.page(`document.querySelector('.bande') === null`)).toBe(true);
    expect(await e.debordements()).toEqual([]);
    expect(await e.cibles()).toEqual([]);
    await e.nom(ETABLI.dire.plan);
    expect(await choix()).toBe('');
    expect(await e.page(`document.querySelector('.bande') !== null`)).toBe(true);
  });

  /** La planche qui juge le socle à cette taille, et ce qu'elle dit de la place de chaque chose. */
  const PLANCHE: Record<NomDeTaille, string> = {
    iphone: 'SoundIphone',
    ipad: 'SoundIpad',
    debout: 'SoundDebout',
    mac: 'Sound',
    grand: 'SoundGrand',
  };
  const place = (e: EtabliOuvert, selecteur: string): Promise<number[]> =>
    e.page(`(() => { const r = document.querySelector(${JSON.stringify(selecteur)}).getBoundingClientRect();
      return [r.left, r.top, r.width, r.height].map(Math.round); })()`);
  /** Sur le grand moniteur, l'étagère de la maquette fait 428 points pour 410 : un de ses noms la pousse, et l'établi
   * avec elle, de 9 points vers la gauche. Ici elle fait sa largeur : l'écart est horizontal, et seulement là. */
  const DE_COTE: Partial<Record<NomDeTaille, number>> = { grand: 10 };
  const pres = (lu: readonly number[], attendu: readonly number[], quoi: string, deCote = 2): void => {
    lu.forEach((v, i) =>
      expect(
        Math.abs(v - (attendu[i] ?? NaN)),
        `${quoi} : ${lu.join(' ')} pour ${attendu.join(' ')}`,
      ).toBeLessThanOrEqual(i === 0 ? deCote : 2),
    );
  };

  it.each(Object.keys(TAILLES) as NomDeTaille[])(
    '%s : la page tient sans défiler, avec ses sections puis sans aucune ; les écrans tombent où la planche les met',
    async (taille) => {
      const doigt = AU_DOIGT.includes(taille);
      const e = await ouvrirEtabli(`socle-${taille}`, TAILLES[taille]);
      const planche = donnees.planches.find((p) => p.nom === PLANCHE[taille]);
      if (planche === undefined) throw new Error(`pas de planche pour ${taille}`);
      // SOUND s'ouvre sur PICK, le ciel et elle qui joue : la page tient déjà. (Debout, sa rangée des familles
      // dépasse : c'est le défaut connu, plus bas.)
      expect(await e.ecrans()).toEqual(['ciel', 'joue']);
      if (taille !== 'debout') expect(await e.debordements(), `${taille}, pick`).toEqual([]);
      if (doigt) expect(await e.cibles(), `${taille}, pick`).toEqual([]);
      // TONE, l'étape des planches : les deux écrans et la bande, à deux points près.
      await e.nom(ETAPES_DU_SON.tone);
      expect(await e.ecrans()).toEqual(['iris', 'diapason']);
      for (const x of planche.ecrans.filter((y) => !('sur_l_etagere' in y)))
        pres(await place(e, `canvas[data-ecran="${x.ecran}"]`), x.place, `${taille}, ${x.ecran}`, DE_COTE[taille]);
      pres(await place(e, '.bande'), planche.zones.bande ?? [], `${taille}, la bande`, DE_COTE[taille]);
      pres(await place(e, '.pistes'), planche.zones.pistes, `${taille}, les pistes`);
      if (planche.zones.etagere !== null) {
        // L'étagère : à sa place, à sa largeur (celle de taille.ts), sur toute la hauteur du lieu.
        const etagere = await place(e, '.etagere');
        expect(Math.abs((etagere[0] ?? NaN) - (planche.zones.etagere[0] ?? NaN))).toBeLessThanOrEqual(
          DE_COTE[taille] ?? 2,
        );
        expect(etagere[2]).toBe(planche.mesures.etagere);
      }
      expect(await e.debordements(), `${taille}, sound`).toEqual([]);
      if (doigt) expect(await e.cibles(), `${taille}, sound`).toEqual([]);
      await photographier(e, `${taille}-sound`);

      if (!doigt) {
        // À la souris, la roulette règle la molette qu'on survole, sans faire défiler ; un tour de roulette, une annulation.
        const coupure = { tranche: 0, rang: 0, id: 'filtre1.coupure' } as const;
        const [avant, b] = [await e.valeur(coupure), await e.brique('iris')];
        const ou = { x: b.x + b.l / 8, y: b.y + b.h * 0.8 };
        await e.commande('Input.dispatchMouseEvent', { type: 'mouseMoved', ...ou });
        for (let i = 0; i < 3; i++)
          await e.commande('Input.dispatchMouseEvent', { type: 'mouseWheel', ...ou, deltaX: 0, deltaY: 40 });
        await e.attendre('la coupure roulée', `${ETAT}.atelier.valeur(${JSON.stringify(coupure)}) > ${avant}`);
        await e.annuler();
        expect(await e.valeur(coupure)).toBe(avant);
        expect(await e.page(`${ETAT}.atelier.aAnnuler?.op ?? null`)).toBeNull();
      }

      // La batterie : cinq étapes au lieu de six, d'autres écrans. Elle s'ouvre sur KIT ; HIT a la goutte et les ronds.
      await e.piste(5);
      expect(await e.ecrans()).toEqual(['verres', 'joue']);
      // (Debout, la rangée des kits dépasse : l'autre défaut connu, plus bas.)
      if (taille !== 'debout') expect(await e.debordements(), `${taille}, un kit`).toEqual([]);
      if (doigt) expect(await e.cibles(), `${taille}, un kit`).toEqual([]);
      await e.nom(ETAPES_DU_SON.hit);
      expect(await e.ecrans()).toEqual(['goutte', 'ronds']);
      if (taille === 'iphone') expect(await allumes(e)).toEqual([ETABLI_KIT.frappe, ETABLI_KIT.queue]);
      expect(await e.debordements(), `${taille}, hit`).toEqual([]);
      if (doigt) expect(await e.cibles(), `${taille}, hit`).toEqual([]);
      await e.piste(1);
      // Revenu à l'instrument, on retrouve son étape : chacun garde la sienne.
      expect(await e.ecrans()).toEqual(['iris', 'diapason']);

      // MIX : quatre places.
      await e.section('mix');
      expect(await e.ecrans()).toEqual(
        taille === 'iphone' ? ['bougies', 'phare'] : ['bougies', 'phare', 'bras-mixage', 'plafond'],
      );
      expect(await e.debordements(), `${taille}, mix`).toEqual([]);
      if (doigt) expect(await e.cibles(), `${taille}, mix`).toEqual([]);
      if (taille !== 'iphone') {
        // Hors du téléphone, un écran partagé se choisit par son nom au-dessus de sa place, et rien d'autre ne bouge.
        const autres = await Promise.all(['bougies', 'phare', 'bras-mixage'].map((id) => e.brique(id)));
        await e.nom(M.retours.reverbe);
        expect(await e.ecrans()).toEqual(['bougies', 'phare', 'bras-mixage', 'reverbe-retour']);
        expect(await Promise.all(['bougies', 'phare', 'bras-mixage'].map((id) => e.brique(id)))).toEqual(autres);
      }
      await photographier(e, `${taille}-mix`);
      // Les trois autres sections, telles qu'elles s'ouvrent : rien ne défile, rien sous 44 points au doigt.
      for (const section of ['song', 'compose', 'live'] as const) {
        await e.section(section);
        expect((await e.ecrans()).length, `${taille}, ${section}`).toBeGreaterThan(0);
        expect(await e.debordements(), `${taille}, ${section}`).toEqual([]);
        if (doigt) expect(await e.cibles(), `${taille}, ${section}`).toEqual([]);
      }
      await e.fermer();

      // Sans aucune section (« ?nu ») : chaque place dit son nom, et la page tient toujours. C'est ce que montre le
      // socle d'une section qui manque.
      const nu = await ouvrirEtabli(`socle-${taille}-nu`, TAILLES[taille], { nu: true });
      for (const section of SECTIONS) {
        await nu.section(section);
        expect(await nu.ecrans(), `${taille}, ${section}`).toEqual([]);
        expect(await nu.page(`document.querySelector('.manque') !== null`), `${taille}, ${section}`).toBe(true);
        expect(await nu.debordements(), `${taille}, ${section}, nue`).toEqual([]);
        if (doigt) expect(await nu.cibles(), `${taille}, ${section}, nue`).toEqual([]);
      }
      await photographier(nu, `${taille}-nu`);
    },
  );

  // Un défaut connu, à l'étape PICK (sections/sound/etapes/pick/, S420) : à 820 × 1180, sa ligne des neuf familles et
  // d'ALL NAMES dépasse de 7 points la largeur de l'établi (589). La maquette la met alors sur deux lignes (« deux »,
  // dans rangee() et mesurer()) ; le socle lui en laisse la hauteur si l'étape le demande (Lieu, « familles »). Il passe
  // tant que le défaut est là, et se plaint quand il est corrigé : en faire alors un « it », et ôter l'exception du
  // tour des cinq tailles.
  it.fails('debout, à PICK : la rangée des familles tient dans la largeur de l’établi', async () => {
    const e = await ouvrirEtabli('socle-debout-pick', TAILLES.debout);
    expect(await e.ecrans()).toEqual(['ciel', 'joue']);
    expect(await e.debordements()).toEqual([]);
  });

  // Le même, à l'étape KIT (sections/sound/etapes/kit/, S425) : à 820 × 1180, la ligne des kits dépasse de 34 points
  // (« Poussière », le dernier, sort de l'établi). La maquette n'avait que des noms courts.
  it.fails('debout, à KIT : la rangée des kits tient dans la largeur de l’établi', async () => {
    const e = await ouvrirEtabli('socle-debout-kit', TAILLES.debout);
    await e.piste(5);
    expect(await e.ecrans()).toEqual(['verres', 'joue']);
    expect(await e.debordements()).toEqual([]);
  });

  it('dans l’app Mac, View › Pocket layout pose l’établi par-dessus la fenêtre, sur le même morceau, et la rend', async () => {
    const app = lancerApp('etabli-menu', { ATELIER_RESTE: '1' });
    try {
      await app.resultat();
      await app.quand(`document.querySelector('.fenetre.grille') !== null`);
      expect(await app.page(`document.querySelector('.etabli-page') === null`)).toBe(true);
      await app.demander({ faire: 'menu', id: 'etabli' });
      await app.quand(`document.querySelector('.etabli-page .lieu') !== null`);
      // La fenêtre est toujours là, dessous, telle quelle ; l'établi montre son morceau.
      expect(await app.page(`document.querySelector('.fenetre.grille') !== null`)).toBe(true);
      expect(await app.page(`document.querySelectorAll('.etabli-page [data-section]').length`)).toBe(SECTIONS.length);
      // ⌘Z vient ici du menu : sous l'établi, il suit sa règle. Une proposition s'en va, le réglage d'avant reste.
      const tempo = `{ tranche: 255, rang: 0, id: 'morceau.tempo' }`;
      const a = `${ETAT}.atelier`;
      const lire = `${a}.valeur(${tempo})`;
      await app.page(`${a}.regler(${tempo}, 141)`);
      await app.page(`${a}.essayer({ op: 'regler', adresse: ${tempo}, valeur: 90 })`);
      expect(await app.page(`${a}.essai !== null`)).toBe(true);
      await app.demander({ faire: 'menu', id: 'annuler' });
      await app.quand(`${a}.essai === null`);
      expect(await app.page(lire)).toBe(141);
      await app.demander({ faire: 'menu', id: 'annuler' });
      await app.quand(`${lire} !== 141`);

      await app.demander({ faire: 'menu', id: 'etabli' });
      await app.quand(`document.querySelector('.etabli-page') === null`);
      expect(await app.page(`document.querySelector('.fenetre.grille') !== null`)).toBe(true);
    } finally {
      // Un arrêt poli demanderait s'il faut enregistrer.
      app.processus.kill('SIGKILL');
      await attendreLaFin(app.processus.pid ?? 0);
    }
  });
});
