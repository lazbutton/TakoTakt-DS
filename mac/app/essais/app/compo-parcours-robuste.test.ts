// Ce qui casse, dans la fenêtre à deux modes et avec le vrai moteur (S114) : le moteur tué en Live, un effet tenu, puis
// devant chaque chose qui mesure ; une annonce par-dessus un tiroir ; des projets abîmés ; huit pistes pleines à ras bord,
// partout ; des noms qui portent du HTML ; des projets inventés. Le pendant de grille-parcours-robuste.test.ts et de
// securite.test.ts, qui gardent la fenêtre d'avant.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { REGLAGES } from '../../src/gen/registre';
import { CADRE } from '../../src/interface/textes/cadre';
import { COMPO_PISTES } from '../../src/interface/textes/compo-pistes';
import { COQUE } from '../../src/interface/textes/coque';
import { DEPART, REPRENDRE } from '../../src/interface/textes/depart';
import {
  ecrireFichierSon,
  ecrireProjet,
  ErreurProjet,
  lesPistes,
  lireProjet,
  projetNeuf,
  sonDeLaPiste,
  type Operation,
  type Projet,
} from '../../src/modele';
import { Hasard } from '../../src/modele/essais/hasard';
import { abimer, Corpus } from '../unitaires/abimer';
import {
  A_PORTEE,
  auDepartDeCompo,
  GRAND,
  morceauCompo,
  ouvrirCompo,
  partoutEnCompo,
  PORTABLE,
  type Compo,
} from './compo';
import {
  ARPEGE,
  auMorceauDe,
  BASSE,
  BATTERIE,
  FICHIER_DEMO,
  GENERAL,
  projetFait,
  regle,
  s,
  toutFermer,
} from './parcours';

afterEach(toutFermer);

const q = (selecteur: string): string => `document.querySelector(${s(selecteur)})`;
const annonce = (texte: string): string => `document.body.innerText.includes(${s(texte)})`;
const HUIT = [0, 1, 2, 3, BATTERIE, 8, 9, 10] as const;

function seLit(texte: string): boolean {
  try {
    lireProjet(texte);
    return true;
  } catch (e) {
    if (e instanceof ErreurProjet) return false;
    throw e;
  }
}

/** Tue le moteur de cette app, par son numéro, et attend le suivant. */
async function tuerLeMoteur(c: Compo): Promise<void> {
  const pid = async (): Promise<number | null> =>
    ((await c.app.demander({ faire: 'etat' })) as { moteur: { pid: number | null } }).moteur.pid;
  const avant = await pid();
  if (avant === null || avant <= 1) throw new Error('pas de moteur à tuer');
  await c.oublier();
  process.kill(avant, 'SIGKILL');
  for (let apres = await pid(); apres === avant || apres === null; apres = await pid())
    await new Promise((suite) => setTimeout(suite, 20));
  await c.attendre('reparti', `document.documentElement.dataset.moteur === 'pret' && ${annonce(COQUE.moteur.reparti)}`);
  // La lecture ne reprend pas seule, et l'écran ne prétend pas qu'elle continue.
  await c.attendre('la touche de lecture', `window.bouton(${s(CADRE.barre.lire)}) !== undefined`);
}

describe('le moteur tué', () => {
  it('en Live, Break tenu, une piste coupée : le projet revient entier, le live est au repos, et l’on repart', async () => {
    const c = await ouvrirCompo('compo-tue-live', PORTABLE, {
      projet: projetFait(
        morceauCompo(),
        [0, 1, 2].map((k) => auMorceauDe('scene.cycle', 64, k)),
      ),
    });
    const avant = await c.enregistrer('avant');
    await c.mode('live');
    await c.cliquer(`[data-tranche="${ARPEGE}"] .choisir`);
    const refrain = `section[data-zone="scenes"] [data-scene="2"] .lancer`;
    await c.cliquer(refrain);
    await c.entendre(BASSE, true);
    await c.app.page(
      `${q('section[data-zone="live"] [data-effet=break]')}.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))`,
    );
    await c.entendre(BASSE, false);
    await tuerLeMoteur(c);
    await c.photo('reparti');
    await c.cliquer(refrain);
    // Le moteur neuf ne tient plus rien : la basse s'entend. L'Arpège, coupé, se tait toujours ; ⌘Z le rend.
    await c.entendre(BASSE, true);
    await c.entendre(8, true);
    await c.entendre(ARPEGE, false);
    await c.annuler();
    await c.entendre(ARPEGE, true);
    await c.arreter();
    const apres = await c.enregistrer('après');
    expect({ ...apres.projet, ecran: {} }).toEqual({ ...avant.projet, ecran: {} });
  });

  it('devant ce qui mesure (le fil du son, les spectres de la bande) : l’écran tient, et la mesure revient', async () => {
    const c = await ouvrirCompo('compo-tue-mesures', GRAND, { expert: true });
    for (const [ou, aller, mesure] of [
      ['les tranches', () => c.tiroir(null), `window.recus.some((m) => m.type === 'spectres_suite')`],
      [
        'le son en grand',
        () => c.tiroir('son'),
        `document.querySelectorAll('.fil svg[data-mesure=true]').length === 4`,
      ],
    ] as const) {
      await aller();
      await c.lire();
      await c.attendre(`${ou} mesure`, mesure);
      const la = (await c.ou()).tiroir;
      await tuerLeMoteur(c);
      expect((await c.ou()).tiroir).toBe(la);
      await c.lire();
      await c.attendre(`${ou} mesure encore`, mesure);
      await c.sonne(GENERAL, 10);
      await c.arreter();
    }
    expect(c.app.journal()).not.toMatch(/Uncaught|TypeError/);
  });
});

it('une annonce ne prend pas les clics de ce qu’elle couvre dans un tiroir ; sa croix, si', async () => {
  const c = await ouvrirCompo('compo-annonce', PORTABLE, { expert: true });
  await c.tiroir('son');
  await c.enregistrer('une annonce');
  const l = await c.app.page<boolean[]>(`(() => {
    const a = ${q('.annonces p')}.getBoundingClientRect();
    return [...document.querySelectorAll('.sculpter button')].filter((b) => {
      const r = b.getBoundingClientRect();
      return r.right > a.left && r.left < a.right && r.bottom > a.top && r.top < a.bottom;
    }).map((b) => { const r = b.getBoundingClientRect(); return b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); });
  })()`);
  expect(l.length).toBeGreaterThan(0);
  expect(l).toEqual(l.map(() => true));
  const abime = join(c.dossier, 'abîmé.atelier');
  writeFileSync(abime, '{');
  await c.app.demander({ faire: 'dialogues', chemins: [abime] });
  await c.touche('o', { metaKey: true });
  await c.attendre('c’est dit', annonce(CADRE.projets.illisible));
  const croix = q(`[aria-label=${s(CADRE.annonces.fermer)}]`);
  expect(
    await c.app.page(`(() => { const r = ${croix}.getBoundingClientRect();
      return ${croix}.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); })()`),
  ).toBe(true);
});

it('une carte de projets abîmés : ils se disent illisibles, le bon se reprend et joue', async () => {
  const demo = readFileSync(FICHIER_DEMO);
  const c = await auDepartDeCompo('compo-carte-abimee', {
    carte: {
      'demo.sds': demo,
      'vide.sds': '',
      'moitie.sds': demo.subarray(0, demo.length >> 1),
      '._demo.sds': 'un fichier de macOS',
    },
  });
  await c.toucher(DEPART.reprendre.titre);
  await c.attendre('deux illisibles', `document.body.innerText.split(${s(REPRENDRE.illisible)}).length - 1 === 2`);
  await c.toucher('Démo');
  await c.toucher(REPRENDRE.reprendre);
  await c.feuille(null);
  await c.lire();
  await c.entendre(BATTERIE, true);
  await c.sansReproche();
});

describe('huit pistes pleines à ras bord', () => {
  function plein(): Projet {
    const VERROUILLABLES = REGLAGES.filter(
      (r) => r.portee === 'son' && r.seVerrouille && !r.retire && r.id !== 'ampli.volume' && r.module !== 'suiveur',
    );
    const effets = ['saturation', 'egaliseur', 'chorus', 'compresseur', 'echo', 'reverbe', 'fx_filtre', 'largeur'];
    const cibles = REGLAGES.filter((r) => r.portee === 'son' && r.seModule && !r.retire).slice(0, 20);
    const depart = projetFait(projetNeuf('Plein'), [
      auMorceauDe('morceau.tempo', 120),
      ...(['basse', 'arpege', 'melodie'] as const).map((sorte) => ({ op: 'ajouter_piste', sorte }) as const),
    ]);
    expect(lesPistes(depart).map((x) => x.tranche)).toEqual(HUIT);
    return projetFait(depart, [
      ...HUIT.filter((t) => t !== BATTERIE).flatMap((tranche): Operation[] => [
        {
          op: 'poser_pas',
          tranche,
          rang: 0,
          pas: Array.from({ length: 64 }, () => ({
            reglages: { 'pas.actif': 1 },
            // Le moteur garde 8 192 verrous par morceau : dix-huit par pas, sur sept instruments.
            verrous: Object.fromEntries(VERROUILLABLES.slice(0, 18).map((r) => [r.id, r.defaut])),
          })),
        },
        regle(tranche, 'motif.longueur', 64),
        ...cibles.flatMap((r, i) =>
          ['lfo1', 'env_mod', 'velocite'].map((source, k): Operation => ({
            op: 'poser_fil',
            tranche,
            rang: i * 3 + k,
            fil: { source, cible: r.id, reglages: { 'fil.quantite': 1 } },
          })),
        ),
      ]),
      regle(BATTERIE, 'motif.longueur', 64),
      ...Array.from({ length: 512 }, (_, i) => regle(BATTERIE, 'frappe.actif', 1, i)),
      ...[...HUIT, GENERAL].flatMap((tranche) =>
        effets.map((sorte, emplacement): Operation => ({
          op: 'poser_effet',
          tranche,
          emplacement,
          effet: { sorte, reglages: {} },
        })),
      ),
    ]);
  }

  it.each([
    ['la plus petite fenêtre', [1180, 760]],
    ['le 27 pouces', GRAND],
  ] as const)(
    '%s, %j : partout, tout se touche ; il joue, s’enregistre et se rouvre',
    async (_, taille) => {
      const projet = plein();
      const c = await ouvrirCompo(`compo-plein-${taille[0]}`, taille, { projet });
      await c.lire();
      for (const t of HUIT) await c.sonne(t, 10);
      await partoutEnCompo(c, async (ou) => {
        await c.releves(3);
        await c.photo(ou);
        expect(await c.app.page(A_PORTEE), ou).toEqual([]);
      });
      await c.arreter();
      const ecrit = await c.enregistrer('Plein');
      expect({ ...lireProjet(ecrit.texte), ecran: {} }).toEqual({ ...lireProjet(ecrireProjet(projet)), ecran: {} });
      await c.ouvrir(ecrit.chemin);
      await c.lire();
      await c.sonne(10, 10);
      await c.sansReproche();
    },
    300_000,
  );
});

it('un nom qui porte du HTML reste un texte : les pistes, les scènes, les macros, chaque tiroir, le menu, les feuilles', async () => {
  const mal = (ou: string): string => `<img class=evade src=x onerror="window.evade='${ou}'"><b class=evade>${ou}</b>`;
  const depart = morceauCompo();
  const projet: Projet = {
    ...depart,
    nom: mal('projet'),
    morceau: { ...depart.morceau, scenes: depart.morceau.scenes.map((x) => ({ ...x, nom: mal('scène') })) },
    pistes: depart.pistes.map(
      (x) =>
        x && {
          ...x,
          nom: mal('piste'),
          son: {
            ...x.son,
            nom: mal('son'),
            origine: mal('origine'),
            macros: x.son.macros.map((m) => ({ ...m, nom: mal('macro') })),
          },
        },
    ),
  };
  const c = await ouvrirCompo('compo-html');
  const net = async (ou: string): Promise<void> => {
    const v = await c.app.page(`[document.querySelectorAll('.evade').length, window.evade ?? null]`);
    expect(v, ou).toEqual([0, null]);
  };
  const lu = (): Promise<unknown> => c.attendre('le nom', `document.body.innerText.includes('<b class=evade>')`);
  /** Un son gardé, piégé partout où sa fiche porte un texte. */
  const mien = (tranche: number, famille: string): string =>
    ecrireFichierSon(
      sonDeLaPiste(depart, tranche, {
        nom: mal(`mien ${famille}`),
        famille,
        caracteres: [mal('caractère')],
        description: mal('description'),
        auteur: mal('auteur'),
        note: 60,
        ds: '',
        pousseDe: '',
      }),
    );
  const miens = [
    { id: 'miens/x', fichier: mien(0, 'nappes') },
    { id: 'miens/kit', fichier: mien(BATTERIE, 'kits') },
  ];
  await c.app.page(`localStorage.setItem('mes-sons', ${s(s(miens))})`);
  const chemin = join(c.dossier, '<b class=evade>.atelier');
  writeFileSync(chemin, ecrireProjet(projet));
  await c.ouvrir(chemin);
  await partoutEnCompo(c, async (ou) => {
    await lu();
    await net(ou);
  });
  await c.app.page(
    `${q('[data-place="1"] .choisir')}.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))`,
  );
  await c.attendre('le menu de la place', annonce(COMPO_PISTES.menu.retirer));
  await net('le menu');
  await c.touche('Escape');
  for (const id of ['exporter', 'controleurs'] as const) {
    await c.app.demander({ faire: 'menu', id });
    await c.attendre(id, `${q('[data-feuille]')} !== null`);
    await net(id);
    await c.touche('Escape', {}, '[data-feuille]');
    await c.feuille(null);
  }
  // Sur une mélodie : la feuille d'un kit ne montrerait pas le son gardé, qui est une nappe.
  await c.cliquer('section[data-zone="pistes"] [data-tranche="0"] .choisir');
  await c.cliquer('section[data-zone="grille"] .son');
  await c.feuille('sons');
  await c.attendre('le son gardé', `${q('[data-feuille] [data-son="miens/x"]')} !== null`);
  await net('les sons');
  await c.touche('Escape', {}, '[data-feuille]');
  await c.feuille(null);
  // Et le kit gardé, dans la vue des kits.
  await c.cliquer(`section[data-zone="pistes"] [data-tranche="${BATTERIE}"] .choisir`);
  await c.cliquer('[data-piece="tete"] [data-aide="futs-nom-du-kit"]');
  await c.attendre(
    'le kit gardé',
    `${q('[data-piece="kits"]')}?.textContent.includes('<b class=evade>mien kits</b>') === true`,
  );
  await net('les kits');
  expect(c.app.journal()).not.toMatch(/Uncaught|TrustedHTML/);
});

it('des projets inventés, ouverts l’un après l’autre, partout : la page et le moteur tiennent', async () => {
  const h = new Hasard(114);
  const depart = ecrireProjet(morceauCompo());
  const corpus = new Corpus(h, [depart], [depart]);
  const c = await ouvrirCompo('compo-inventes');
  await c.app.page(`(() => {
    window.echappes = [];
    window.addEventListener('error', (e) => window.echappes.push(String(e.error?.stack ?? e.message)));
    window.addEventListener('unhandledrejection', (e) => window.echappes.push(String(e.reason?.stack ?? e.reason)));
  })()`);
  const pid = async (): Promise<number> =>
    ((await c.app.demander({ faire: 'etat' })) as { moteur: { pid: number } }).moteur.pid;
  const moteur = await pid();
  for (let i = 0; i < 8; i++) {
    let texte = corpus.suivant();
    for (let n = 0; n < 40; n++) {
      const plus = abimer(h, texte, [depart]);
      if (seLit(plus)) texte = plus;
    }
    if (!seLit(texte)) texte = depart;
    const chemin = join(c.dossier, `hostile-${i}.atelier`);
    writeFileSync(chemin, texte);
    await c.ouvrir(chemin);
    await c.lire();
    await partoutEnCompo(c, async (ou) => {
      await c.app.page('new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)))');
      expect(await c.app.page('window.echappes'), `hostile-${i}, ${ou}`).toEqual([]);
    });
    expect(await pid(), `hostile-${i}`).toBe(moteur);
  }
}, 300_000);
