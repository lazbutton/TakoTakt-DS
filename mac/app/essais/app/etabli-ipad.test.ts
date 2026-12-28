// L'iPad et le grand écran (S451), devant le vrai moteur : les cinq sections à l'iPad couché, debout, au Mac, sur un
// grand moniteur et en fenêtre réduite (la moitié, le tiers, les deux tiers d'un iPad), sans rien qui défile ni ne se
// chevauche ; l'étagère ; un clavier branché ; la roulette. Les photos vont dans mac/build/etabli-photos/, à côté des
// planches …Ipad, …Debout et …Grand de mac/maquettes/etabli/.
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { estEtroit } from '../../src/interface/etabli/taille';
import { ETAPES } from '../../src/interface/etabli/sections/sound/etapes';
import { SECTIONS } from '../../src/interface/etat/etabli.svelte';
import { auMorceau } from '../../src/modele';
import { ouvrirEtabli, TAILLES, toutFermerLesCoques, type EtabliOuvert } from './etabli';

afterEach(toutFermerLesCoques);

const PHOTOS = join(import.meta.dirname, '..', '..', '..', 'build', 'etabli-photos');
mkdirSync(PHOTOS, { recursive: true });
const photographier = async (e: EtabliOuvert, nom: string): Promise<void> =>
  copyFileSync(await e.photo(nom), join(PHOTOS, `${nom}.png`));

const ETAT = 'window.etabliOuvert';
/** La moitié, le tiers, les deux tiers d'un iPad en Split View. */
const REDUITES = { moitie: [585, 820], tiers: [375, 820], deux_tiers: [771, 820] } as const;

/** Ce qui se chevauche : les blocs de la page, deux à deux, sauf l'un dans l'autre. */
const chevauchements = (e: EtabliOuvert): Promise<string[]> =>
  e.page<string[]>(`(() => {
    const blocs = [...document.querySelectorAll(['.titre', '.sections', '.transport', '.pistes', '.tete', '.haut-son',
      '.onglets', '.tuiles .legende', '.tuiles [data-pose]', '.feuille', '.bande', '.etagere .tuile']
      .map((s) => '.etabli-page ' + s).join())];
    const nom = (x) => x.dataset.pose ?? x.dataset.etagere ?? x.className;
    const dit = [];
    for (let i = 0; i < blocs.length; i++)
      for (let j = i + 1; j < blocs.length; j++) {
        const [a, b] = [blocs[i], blocs[j]];
        if (a.contains(b) || b.contains(a)) continue;
        const [p, q] = [a.getBoundingClientRect(), b.getBoundingClientRect()];
        if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 1 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 1)
          dit.push(nom(a) + ' sur ' + nom(b));
      }
    for (const l of document.querySelectorAll('.etagere .legende, .tuiles .legende'))
      if (l.scrollWidth > l.clientWidth + 1) dit.push('une ligne de noms déborde de ' + (l.scrollWidth - l.clientWidth));
    return dit;
  })()`);

const surLEtagere = (e: EtabliOuvert): Promise<string[]> =>
  e.page<string[]>(`[...document.querySelectorAll('.etagere .tuile')].map((x) => x.dataset.etagere)`);

async function tient(e: EtabliOuvert, ou: string): Promise<void> {
  await e.page('new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok(true))))');
  expect(await e.debordements(), ou).toEqual([]);
  expect(await chevauchements(e), ou).toEqual([]);
  await photographier(e, `ipad-${ou}`);
}
/** Les cinq sections, puis chaque étape du son : celles d'un instrument, celles d'un kit (la piste 4 de la démo). */
async function toutTient(e: EtabliOuvert, nom: string): Promise<void> {
  for (const section of SECTIONS) {
    await e.section(section);
    await tient(e, `${nom}-${section}`);
  }
  await e.section('sound');
  for (const [sorte, piste] of [
    ['inst', 0],
    ['kit', 4],
  ] as const) {
    await e.page(`${ETAT}.atelier.choisirPiste(${piste})`);
    for (const etape of ETAPES[sorte]) {
      await e.page(`${ETAT}.etabli.passerA('${etape}')`);
      await tient(e, `${nom}-sound-${sorte}-${etape}`);
    }
  }
}

describe('l’iPad et le grand écran, devant le vrai moteur', () => {
  it('la fenêtre réduite : ni l’iPad en plein écran, ni le Mac, ni l’iPhone', () => {
    for (const [largeur, hauteur] of Object.values(REDUITES)) expect(estEtroit({ largeur, hauteur })).toBe(true);
    for (const [largeur, hauteur] of [...Object.values(TAILLES), [744, 1089], [1032, 1332]] as const)
      expect(estEtroit({ largeur, hauteur }), `${largeur} × ${hauteur}`).toBe(false);
  });

  it.each(['ipad', 'debout', 'mac', 'grand'] as const)(
    '%s : les cinq sections, rien ne défile ni ne se chevauche',
    async (taille) => {
      const e = await ouvrirEtabli(`ipad-${taille}`, TAILLES[taille]);
      await toutTient(e, taille);
    },
    200_000,
  );

  it.each(Object.entries(REDUITES))(
    'en fenêtre réduite (%s) : une ligne de noms, rien ne défile ni ne se chevauche',
    async (nom, taille) => {
      const e = await ouvrirEtabli(`ipad-${nom}`, taille, { doigt: true });
      await toutTient(e, nom);
      await e.section('compose');
      // La ligne du téléphone : deux places à la fois, les autres par leur nom.
      expect(await e.ecrans()).toEqual(['grille', 'tako']);
      await e.nom('Parts');
      expect(await e.ecrans()).toEqual(['gue', 'arc']);
    },
    200_000,
  );

  it('l’étagère d’un grand moniteur : ce que la page ne montre pas, qui se règle', async () => {
    const e = await ouvrirEtabli('ipad-etagere', TAILLES.grand);
    const attendus = {
      song: ['joue', 'air', 'chant'],
      compose: ['joue', 'bougies', 'metronome'],
      mix: ['joue', 'air', 'chant'],
      live: ['carton', 'air', 'chant'],
    } as const;
    for (const [section, ecrans] of Object.entries(attendus)) {
      await e.section(section as keyof typeof attendus);
      expect(await surLEtagere(e), section).toEqual(ecrans);
    }
    // À PICK, elle est déjà sur la page : les bougies prennent sa place.
    await e.section('sound');
    expect(await surLEtagere(e)).toEqual(['bougies', 'air', 'chant']);
    await e.page(`${ETAT}.etabli.passerA('tone')`);
    await e.attendre('TONE', `document.querySelector('.etagere [data-etagere="joue"]') !== null`);
    // Une bougie de l'étagère souffle sa piste, comme à MIX.
    await e.page(`${ETAT}.etabli.passerA('pick')`);
    await e.attendre('PICK', `document.querySelector('.etagere [data-etagere="bougies"]') !== null`);
    const piste = await e.page<number>(`${ETAT}.atelier.places[1]`);
    const coupee = { tranche: piste, rang: 0, id: 'tranche.muet' } as const;
    expect(await e.valeur(coupee)).toBe(0);
    await e.toucher('bougies', 1);
    await e.attendre('la piste coupée', `${ETAT}.atelier.valeur(${JSON.stringify(coupee)}) === 1`);
    // Une annonce préfère l'étagère.
    await e.page(`${ETAT}.briques.passer('annonce-balai', { quoi: 'X' }, 2)`);
    expect(await e.page(`${ETAT}.briques.passage.sur`)).toBe('bougies');
  }, 200_000);

  it('un clavier branché : 1 à 5 les sections, ↑ ↓ les pistes, ← → les étapes du son', async () => {
    const e = await ouvrirEtabli('ipad-clavier', TAILLES.mac);
    const touche = async (code: string, key: string): Promise<void> => {
      const commun = { code, key };
      await e.commande('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...commun });
      await e.commande('Input.dispatchKeyEvent', { type: 'keyUp', ...commun });
    };
    const lu = <T>(quoi: string): Promise<T> => e.page<T>(`${ETAT}.${quoi}`);

    // Sur un clavier français, la rangée des chiffres écrit « & é " ' ( » : c'est la place de la touche qui compte.
    for (const [i, [key, section]] of (
      [
        ['&', 'song'],
        ['é', 'compose'],
        ['"', 'sound'],
        ["'", 'mix'],
        ['(', 'live'],
      ] as const
    ).entries()) {
      await touche(`Digit${i + 1}`, key);
      expect(await lu('etabli.section')).toBe(section);
    }

    const places = await lu<number[]>('atelier.places');
    await touche('ArrowUp', 'ArrowUp');
    expect(await lu('atelier.piste')).toBe(places[0]);
    await touche('ArrowDown', 'ArrowDown');
    expect(await lu('atelier.piste')).toBe(places[1]);
    await touche('ArrowUp', 'ArrowUp');
    expect(await lu('atelier.piste')).toBe(places[0]);

    // Hors du son, les flèches de côté ne font rien.
    await touche('Digit4', "'");
    const etape = await lu<string>('etabli.etape');
    await touche('ArrowRight', 'ArrowRight');
    expect(await lu('etabli.etape')).toBe(etape);

    await touche('Digit3', '"');
    await e.page(`${ETAT}.etabli.passerA('pick')`);
    await touche('ArrowLeft', 'ArrowLeft');
    expect(await lu('etabli.etape')).toBe('pick');
    await touche('ArrowRight', 'ArrowRight');
    expect(await lu('etabli.etape')).toBe('source');
    await touche('ArrowRight', 'ArrowRight');
    expect(await lu('etabli.etape')).toBe('tone');
    await touche('ArrowLeft', 'ArrowLeft');
    expect(await lu('etabli.etape')).toBe('source');
    // Ce qui était ouvert à la place des écrans se referme.
    await e.page(`${ETAT}.etabli.ouvrir('plan')`);
    await touche('ArrowRight', 'ArrowRight');
    expect([await lu('etabli.etape'), await lu('etabli.choix')]).toEqual(['tone', null]);
    // Ceux du socle restent les siens : espace lit et arrête.
    await touche('Space', ' ');
    await e.attendre('la lecture', `${ETAT}.atelier.joue`);
    await touche('Space', ' ');
    await e.attendre('l’arrêt', `!${ETAT}.atelier.joue`);
  }, 200_000);

  it('la roulette règle, et aucune annonce ne couvre l’écran qu’on règle', async () => {
    const e = await ouvrirEtabli('ipad-roulette', TAILLES.mac);
    await e.section('song');
    const tempo = auMorceau('morceau.tempo');
    const avant = await e.valeur(tempo);
    const b = await e.brique('metronome');
    const rouler = (): Promise<unknown> =>
      e.commande('Input.dispatchMouseEvent', {
        type: 'mouseWheel',
        x: b.x + b.l * 0.125,
        y: b.y + b.h * 0.8,
        deltaX: 0,
        deltaY: 40,
      });
    const sur = (): Promise<string | null> => e.page(`${ETAT}.briques.passage?.sur ?? null`);
    // Une annonce passe sur le métronome ; la roulette l'en chasse.
    await e.page(`${ETAT}.briques.passer('annonce-balai', { quoi: 'X' }, 30, 'metronome')`);
    expect(await sur()).toBe('metronome');
    await rouler();
    await e.attendre('le tempo tourne', `${ETAT}.atelier.valeur(${JSON.stringify(tempo)}) !== ${avant}`);
    expect(await sur()).toBe(null);
    // Et la suivante passe ailleurs.
    await e.page(`${ETAT}.briques.passer('annonce-balai', { quoi: 'X' }, 2, 'metronome')`);
    expect(await sur()).not.toBe('metronome');
  }, 200_000);
});
