// Le live branché (S63), dans l'app entière et avec le vrai moteur : ce qu'on tient dans le panneau change ce qui sort, et
// le rend ; rien n'en va au projet ; un moteur qui tombe rend tout. On écoute par le spectre du général, que le moteur
// donne sur demande : 64 bandes, de 20 Hz à 20 kHz.
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { CADRE } from '../../src/interface/textes/cadre';
import { JOUER } from '../../src/interface/textes/jouer';
import { morceau, ouvrirLaGrille, type Grille } from './grille';
import { auMorceauDe, BATTERIE, OUTILS, projetFait, s, toutFermer } from './parcours';

const T = JOUER;
const GENERAL = 7;
/** La bande où tombe cette fréquence. */
const bande = (hz: number): number => Math.floor((64 * Math.log10(hz / 20)) / 3);
type Plage = readonly [number, number];
const KICK: Plage = [bande(40), bande(75)];
const AIGUS: Plage = [bande(6000), bande(14000)];

/** Le plus fort de ces bandes dans les n derniers spectres du général, depuis le dernier oubli ; NaN, s'il en manque. */
const fort = ([de, a]: Plage, n = 40): string => `((l) => l.length < ${n} ? NaN : Math.max(...l))(
  window.recus.filter((m) => m.type === 'spectres').slice(-${n})
    .map((m) => Math.max(...m.tranches[${GENERAL}].points.slice(${de}, ${a} + 1))))`;

const demanderLesSpectres = (g: Grille): Promise<unknown> =>
  g.app.page(`window.atelier.moteur.etat().then((e) =>
    window.atelier.moteur.envoyer(e.lancement, [{ type: 'ecoute', sondes: 255, spectres: 1 }]))`);
const pad = (effet: string): string => `button[data-effet=${effet}]`;
const fader = (effet: string): string => `[data-effet=${effet}] [role=slider]`;
const attribut = (g: Grille, selecteur: string, nom: string): Promise<string | null> =>
  g.app.page(`document.querySelector(${s(selecteur)}).getAttribute(${s(nom)})`);
/** Le doigt se pose, ou se lève : le pad se tient au clavier comme à la souris. */
const clavier = (g: Grille, selecteur: string, quoi: 'keydown' | 'keyup', key: string): Promise<unknown> =>
  g.app.page(`(() => { const e = document.querySelector(${s(selecteur)}); e.focus();
    e.dispatchEvent(new KeyboardEvent(${s(quoi)}, { key: ${s(key)}, bubbles: true, cancelable: true })); })()`);

/** Jouer, sur la scène où tout joue, et les spectres demandés. */
async function jouer(nom: string): Promise<Grille> {
  const g = await ouvrirLaGrille(nom, {
    projet: projetFait(morceau(), [auMorceauDe('scene.cycle', 64, 2)]),
  });
  await lancerLeRefrain(g);
  return g;
}
async function lancerLeRefrain(g: Grille): Promise<void> {
  await g.lieu('jouer');
  await demanderLesSpectres(g);
  await g.toucher(T.scenes.lancer(3, 'Refrain'));
  await g.sonne(BATTERIE);
}

describe('le live, avec le vrai moteur', () => {
  afterEach(toutFermer);

  it('un pad tenu change le spectre du général et le rend en le lâchant ; un fader aussi ; rien au projet', async () => {
    const g = await jouer('live-pad');
    const entendre = (quoi: string, condition: string): Promise<unknown> => g.attendre(quoi, condition);
    await g.oublier();
    await entendre('le kick', `${fort(KICK)} > -40`);
    const avant = {
      kick: await g.app.page<number>(fort(KICK)),
      aigus: await g.app.page<number>(fort(AIGUS)),
    };

    // Break : le kick et la basse s'en vont, tant qu'on tient.
    await clavier(g, pad('break'), 'keydown', ' ');
    expect(await attribut(g, pad('break'), 'aria-pressed')).toBe('true');
    await g.releves(10);
    await g.oublier();
    await entendre('le kick parti', `${fort(KICK)} < ${avant.kick - 15}`);
    await g.photo('break');
    await clavier(g, pad('break'), 'keyup', ' ');
    expect(await attribut(g, pad('break'), 'aria-pressed')).toBe('false');
    await g.oublier();
    await entendre('le kick revenu', `${fort(KICK)} > ${avant.kick - 4}`);

    // Le Filtre, par son fader : tout se ferme par le haut, puis se rouvre.
    await clavier(g, fader('filtre'), 'keydown', 'End');
    expect(await attribut(g, fader('filtre'), 'aria-valuenow')).toBe('100');
    await g.releves(10);
    await g.oublier();
    await entendre('les aigus fermés', `${fort(AIGUS)} < ${avant.aigus - 30}`);
    await g.photo('filtre');
    await g.toucher(T.live.remettre(T.live.doses.filtre));
    await g.oublier();
    await entendre('les aigus revenus', `${fort(AIGUS)} > ${avant.aigus - 4}`);

    // Rien de tout cela ne s'annule, ni ne s'enregistre.
    expect(await g.app.page(`window.elements(${s(CADRE.barre.annuler)})[0].disabled`)).toBe(true);
    await g.sansReproche();
  });

  it('le moteur tombe : tout revient au repos, à l’écran comme dans le neuf', async () => {
    const g = await jouer('live-tombe');
    await clavier(g, fader('filtre'), 'keydown', 'End');
    await clavier(g, pad('hachoir'), 'keydown', ' ');
    expect(await attribut(g, pad('hachoir'), 'aria-pressed')).toBe('true');
    const { moteur } = (await g.app.demander({ faire: 'etat' })) as { moteur: { pid: number } };
    process.kill(moteur.pid, 'SIGKILL'); // le nôtre, par son numéro
    await g.attendre(
      'tout au repos',
      `document.querySelector(${s(fader('filtre'))}).getAttribute('aria-valuenow') === '0'`,
    );
    expect(await attribut(g, pad('hachoir'), 'aria-pressed')).toBe('false');
    await g.attendre(
      'un moteur neuf',
      `window.atelier.moteur.etat().then((e) => (window.neuf = e.etat === 'pret')) && window.neuf === true`,
    );
    await demanderLesSpectres(g);
    await g.oublier();
    await g.lire();
    await g.attendre('les aigus, tout ouverts', `${fort(AIGUS)} > -60`);
  });

  it('la page plante, un effet tenu : le moteur le rend ; un autre projet ouvert, lui, n’y touche pas', async () => {
    const g = await jouer('live-page');
    await g.oublier();
    await g.attendre('le kick', `${fort(KICK)} > -40`);
    const kick = await g.app.page<number>(fort(KICK));
    const aigus = await g.app.page<number>(fort(AIGUS));
    const bas = async (quoi: string, plage: Plage, sous: number): Promise<void> => {
      await g.releves(10);
      await g.oublier();
      await g.attendre(quoi, `${fort(plage)} < ${sous}`);
    };
    await clavier(g, fader('filtre'), 'keydown', 'End');
    await bas('les aigus fermés', AIGUS, aigus - 30);

    // Un autre projet s'ouvre : la dose passe de l'un à l'autre.
    const chemin = join(g.dossier, 'Départ.atelier');
    await g.ouvrir(chemin);
    await lancerLeRefrain(g);
    expect(await attribut(g, fader('filtre'), 'aria-valuenow')).toBe('100');
    await bas('les aigus fermés, dans l’autre projet', AIGUS, aigus - 30);
    await clavier(g, pad('break'), 'keydown', ' ');
    await bas('le kick parti', KICK, kick - 15);

    // La page meurt ; la neuve a tout au repos, et le moteur aussi.
    const moteur = async (): Promise<number> =>
      ((await g.app.demander({ faire: 'etat' })) as { moteur: { pid: number } }).moteur.pid;
    const pid = await moteur();
    await g.app.page(`window.ancienne = true`);
    await g.app.demander({ faire: 'tuer-la-page' });
    await expect
      .poll(() => g.app.page(`window.ancienne !== true && document.querySelector('.fenetre.grille') !== null`), {
        timeout: 60_000,
      })
      .toBe(true);
    expect(await moteur()).toBe(pid);
    await g.app.page(OUTILS);
    await g.ouvrir(chemin);
    await lancerLeRefrain(g);
    expect(await attribut(g, pad('break'), 'aria-pressed')).toBe('false');
    expect(await attribut(g, fader('filtre'), 'aria-valuenow')).toBe('0');
    await g.oublier();
    await g.attendre('tout revenu', `${fort(KICK)} > ${kick - 4} && ${fort(AIGUS)} > ${aigus - 4}`);
  });
});
