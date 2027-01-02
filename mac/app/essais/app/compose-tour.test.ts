// Le tour en six gestes (S829), dans l'app entière et devant le vrai moteur : au premier lancement il part seul ; on va
// au bout à la souris ; on le saute, on le reprend du menu Help ; le morceau d'avant revient tel qu'il était. Les lois :
// essais/unitaires/compose-tour.test.ts. Les photos : mac/build/compose-photos/tour-…
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { ICI, ouvrirLeBureau, TAILLES, toutFermer, type BureauOuvert } from './bureau';
import { lancerApp } from './lancer';
import { BUILD } from './parcours';

afterEach(toutFermer);
const PHOTOS = join(BUILD, 'compose-photos');
const A = `${ICI}.atelier`;
const T = 'window.leTour';

async function photo(b: BureauOuvert, nom: string): Promise<void> {
  mkdirSync(PHOTOS, { recursive: true });
  copyFileSync(await b.photo('tour'), join(PHOTOS, `tour-${nom}.png`));
}
/** Le tour est à ce rang, et son trait montre ceci (le trait a fini de se dessiner). */
async function a(b: BureauOuvert, rang: number, vise: string | null): Promise<void> {
  const nom = vise === null ? `${T}.vise === null` : `${T}.vise?.nom.startsWith(${JSON.stringify(vise)})`;
  await b.attendre(`l’étape ${rang + 1} montre ${vise ?? 'rien'}`, `${T}.etape === ${rang} && ${nom}`);
  const depuis = await b.app.page<number>('performance.now()');
  await b.attendre('le trait dessiné', `performance.now() > ${depuis} + 700`);
  await b.image();
}
const vise = (b: BureauOuvert): Promise<string> => b.app.page(`${T}.vise.nom`);
const auMenu = async (b: BureauOuvert): Promise<void> => {
  await b.app.demander({ faire: 'menu', id: 'tour' });
  await b.attendre('le tour', `${T}?.etape !== null && ${T}.etape !== undefined`);
};
/** Tout ce qui fait que le morceau est « tel qu'il était ». */
const etat = (b: BureauOuvert): Promise<unknown> =>
  b.app.page(`(() => { const a = ${A};
    return { projet: JSON.stringify(a.projet), fichier: a.fichier?.chemin ?? null, modifie: a.modifie,
      annuler: JSON.stringify(a.aAnnuler), piste: a.piste, lieu: ${ICI}.bureau.lieu, titre: a.titre, visite: a.enVisite }; })()`); // prettier-ignore

/** Les six gestes, à la souris seule, depuis la première étape dans COMPOSE. */
async function jouer(b: BureauOuvert, photos: string | null): Promise<void> {
  const prendre = async (n: number): Promise<void> => {
    if (photos !== null) await photo(b, `${photos}-${n}`);
  };
  await a(b, 0, 'lecture');
  await prendre(1);
  await b.cliquer('lecture');
  await a(b, 1, 'grille');
  await prendre(2);
  await b.cliquer('grille', { ou: [0.31, 0.22] });
  await a(b, 2, 'son d’après');
  await prendre(3);
  await b.cliquer('son d’après');
  await a(b, 3, 'réglage ');
  await prendre(4);
  await b.tirer(await vise(b), 0, -50);
  // La deuxième section de la carte ; elle part à la barre, et c'est elle qu'on voit.
  await a(b, 4, 'section 1');
  await prendre(5);
  await b.cliquer('section 1');
  await a(b, 5, 'MIX');
  expect(await b.app.page(`[${ICI}.bureau.lieu, ${ICI}.compose.section]`)).toEqual(['compose', 1]);
  await b.cliquer('MIX');
  // « Export » n'est que sur la tranche de ce qui sort.
  await a(b, 5, 'volume ALL');
  await b.cliquer('volume ALL');
  await a(b, 5, 'EXPORT THE SONG');
  await b.cliquer('EXPORT THE SONG');
  await a(b, 5, 'exporter');
  await b.attendre('prêt à exporter', `${ICI}.sortie.prete`);
  await prendre(6);
  await b.cliquer('exporter');
  await a(b, 6, null);
  await b.attendre('l’export fini', `!${A}.exporte`);
  await b.image();
  await prendre(7);
}

describe('le tour en six gestes', () => {
  it('va au bout à la souris seule ; le morceau d’avant revient tel qu’il était', async () => {
    const b = await ouvrirLeBureau('compose-tour', TAILLES.portable, { lieu: 'compose' });
    // De quoi défaire, et un morceau écrit : c'est cela qui doit revenir.
    await b.tirer('tempo', 40, 0);
    await b.attendre('écrit', `!${A}.modifie && ${A}.fichier !== null`);
    const avant = (await etat(b)) as { fichier: string };
    const texte = readFileSync(avant.fichier, 'utf8');
    // Rien ne part tout seul : l'essai ne l'a pas demandé.
    expect(await b.app.page(`window.leTour?.etape ?? null`)).toBeNull();

    await auMenu(b);
    await b.attendre('l’exemple', `${A}.titre === 'Tour example' && ${A}.enVisite && ${A}.fichier === null`);
    expect(await b.petites(/^(?!skip the tour|back to my song)/)).toEqual([]);
    expect(await b.hors()).toEqual([]);
    await jouer(b, '1440x900');
    // Rien de l'exemple ne s'écrit, même changé, même demandé.
    expect(await b.app.page(`${A}.enregistrer()`)).toBe(false);
    expect(((await b.app.demander({ faire: 'etat' })) as { modifie: boolean }).modifie).toBe(false);

    await b.cliquer('back to my song');
    await b.attendre('revenu', `${T}.etape === null && !${A}.enVisite`);
    expect(await etat(b)).toEqual(avant);
    expect(readFileSync(avant.fichier, 'utf8')).toBe(texte);
    // « Défaire » défait encore le tempo d'avant le tour.
    await b.app.demander({ faire: 'menu', id: 'annuler' });
    await b.attendre('défait', `${A}.aAnnuler === null`);
    expect(await b.plaintes()).toEqual([]);
  });

  // Dans l'ancienne page (S832), tant qu'elle est au menu : la même chose par ses chemins à elle.
  it('se saute, et se reprend du menu où on l’a laissé ; un autre morceau ouvert l’arrête', async () => {
    const b = await ouvrirLeBureau('compose-tour-saute', TAILLES.petite, { lieu: 'compo' });
    const avant = await etat(b);
    await auMenu(b);
    await a(b, 0, 'lecture');
    await b.cliquer('lecture');
    await a(b, 1, 'grille');
    await photo(b, '1180x760-2');
    await b.cliquer('skip the tour');
    await b.attendre('revenu', `${T}.etape === null && !${A}.enVisite && !${A}.joue`);
    expect(await etat(b)).toEqual(avant);

    await auMenu(b);
    await a(b, 1, 'grille');
    await photo(b, '1180x760-reprise');
    // Les autres étapes dans la petite fenêtre : la carte y tient.
    for (const [rang, cible] of [
      [2, 'son d’après'],
      [3, 'réglage '],
      [4, 'LIVE'],
      [5, 'MIX'],
    ] as const) {
      await b.cliquer('skip the tour');
      await b.attendre('sauté', `${T}.etape === null`);
      await b.app.page(`localStorage.setItem('tour.etape', '${rang}')`);
      await auMenu(b);
      await a(b, rang, cible);
      expect(await b.hors()).toEqual([]);
      await photo(b, `1180x760-${rang + 1}`);
    }

    // Un morceau neuf pendant le tour : il s'arrête là, et le neuf reste.
    await b.app.page(`${A}.nouveau()`);
    await b.attendre('arrêté', `${T}.etape === null`);
    expect(await b.app.page(`[${A}.enVisite, ${A}.titre === 'Tour example']`)).toEqual([false, false]);
    expect(await b.plaintes()).toEqual([]);
  });

  it('dans COMPOSE, il reste sur la page et vise ce qu’elle a ; sur un grand écran aussi', async () => {
    const b = await ouvrirLeBureau('compose-tour-carte', TAILLES.grande, { lieu: 'compose' });
    await auMenu(b);
    await a(b, 0, 'lecture');
    expect(await b.app.page(`${ICI}.bureau.lieu`)).toBe('compose');
    await photo(b, '2560x1440-compose-1');
    await b.cliquer('lecture');
    await a(b, 1, 'grille');
    // Tout le son ouvert cache la grille : le trait mène au mot qui la rend.
    await b.app.page(`void ${ICI}.son.ouvrir()`);
    await a(b, 1, 'rendre les notes');
    await b.cliquer('rendre les notes');
    await a(b, 1, 'grille');
    await b.cliquer('skip the tour');
    await b.app.page(`localStorage.setItem('tour.etape', '4')`);
    await auMenu(b);
    await a(b, 4, 'section 1');
    await photo(b, '2560x1440-compose-5');
    await b.cliquer('section 1');
    await a(b, 5, 'MIX');
    await photo(b, '2560x1440-compose-6');
    // Ce que le tour coûte à une image, dans la plus grande fenêtre et en lecture.
    const images = await b.app.page<number>(`(async () => {
      const e = ${ICI}.ecran; ${A}.basculerLecture();
      await new Promise((ok) => setTimeout(ok, 1500));
      const [n, c] = [e.images, e.cout];
      await new Promise((ok) => setTimeout(ok, 2000));
      return (e.cout - c) / Math.max(e.images - n, 1);
    })()`);
    console.log(`tour, 2560 × 1440 en lecture : ${images.toFixed(2)} ms par image`);
    expect(images).toBeLessThan(4);
    expect(await b.plaintes()).toEqual([]);
  });

  it('au premier lancement, il part de lui-même, et rend la feuille des départs', async () => {
    const env = { ATELIER_RESTE: '1', ATELIER_FENETRE: 'neuve', ATELIER_TOUR: '1' };
    const c = lancerApp('compose-tour-premier', env);
    try {
      await c.quand(`window.leTour?.etape === 0 && window.leTour.vise?.nom === 'lecture'`);
      const skip = await c.page<{ x: number; y: number }>(`(() => { const e = ${ICI}.ecran, { s } = e.place;
        const q = e.cibles.findLast((x) => x.nom === 'skip the tour');
        return { x: (q.x + q.l / 2) * s, y: (q.y + q.h / 2) * s }; })()`);
      const souris = (type: string, button: string): Promise<unknown> =>
        c.demander({ faire: 'commande', nom: 'Input.dispatchMouseEvent', parametres: { type, ...skip, button, clickCount: 1 } }); // prettier-ignore
      await souris('mouseMoved', 'none');
      await souris('mousePressed', 'left');
      await souris('mouseReleased', 'left');
      await c.quand(`window.leTour.etape === null && ${ICI}.bureau.feuille === 'songs' && ${ICI}.chansons.neuf`);
      expect(await c.page(`[${A}.enVisite, localStorage.getItem('tour.vu')]`)).toEqual([false, '1']);
    } finally {
      c.processus.kill('SIGKILL');
      await c.fin;
    }
  });
});
