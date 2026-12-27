// TakoTakt Atelier : le dernier tour d'anglais (S230). Partout dans la fenêtre, Expert éteint puis allumé, rien de ce
// qui se lit, ni aucune étiquette (aria-label, title…), ne porte une lettre accentuée ou un mot de gauche du glossaire
// (mac/PLAN-SIMPLE.md, « Le glossaire »). Le morceau est neuf : ses noms sont ceux de l'app. Les noms des sons, qui ne
// se traduisent pas, sont ôtés avant de chercher. Ce qui reste est nommé avec l'endroit où cela se lit. Les deux mots
// de chaque son d'usine (mac/sons/) sont en anglais depuis S212 ; l'essai de la fin les lit tous.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { MANETTES_PAGES } from '../../src/interface/textes/manettes-pages';
import { REGLAGES } from '../../src/interface/textes/reglages';
import { SUR_LA_DS, WIFI } from '../../src/interface/textes/wifi';
import { ecrireProjet, projetNeuf } from '../../src/modele';
import { ouvrirCompo, partoutEnCompo, tiroirDuKit, type Compo } from './compo';
import { auMorceauDe, BASSE, BATTERIE, projetFait, s, toutFermer } from './parcours';

afterEach(toutFermer);

/**
 * Les mots de gauche du glossaire qui ne s'écrivent pas en anglais (« source », « torsion », « solo » ou « duo » s'y
 * écrivent aussi : ils n'y sont pas), et les quelques autres que le test du registre refuse déjà.
 */
const FRANCAIS =
  'morceau|morceaux|projet|projets|piste|pistes|accord|accords|basse|arp[èe]ge|mélodie|batterie|nouveau|nouvelle|reprendre|importer|ouvrir|enregistrer|exporter|lire|arrêter|garder|ici|changer|varier|croiser|idées|doubler|vider|mixage|replier|général|écho|réverbe|pano|largeur|rendre|couper|écouter|seule|nappes|claviers|cloches|bruitages|voix|doux|sombre|brillant|bois|souffle|réglages|contrôleurs|sculpter|essentiel|filtres|mouvement|effets|fût|onde|scie|carré|sinus|demi-tons|unisson|écart|mélange|bruit|jeu|glisse|coupure|réso|suivi|vélo|satur|délai|attaque|palier|déclin|maintien|relâche|courbe|boucle|forme|vitesse|synchro|montée|lissage|sens|fil|lier|moyen|fort|durée|répéter|motif|humain|mesure|mesures|mes\\.|tonalité|majeur|mineur|renvers|étalé|scène|ensuite|tenir|roulement|gel|hachoir|infini|distorsion|pli|anneau|égaliseur|exciteur|trémolo|rotatif|résonateur|compresseur|porte|pompe|limiteur|caisse|charley|ouvert|oui|non|libre|calé|retour|sortie|graves|aigus|seuil|vers|sur';

const MOT = new RegExp(`(?<![\\p{L}])(${FRANCAIS})(?![\\p{L}])`, 'iu');
/** Une lettre accentuée ou une ligature (× et ÷ ne sont pas des lettres). */
const ACCENT = /[À-ÖØ-öø-ÿŒœ]/u;

const USINE = (
  JSON.parse(readFileSync(join(import.meta.dirname, '..', '..', '..', 'sons', 'index.json'), 'utf8')) as {
    sons: { nom: string; description: string }[];
  }
).sons;
/** Les noms des sons restent tels quels (« Chœur », « Flûte », « Néon »…) : ils se retirent de ce qu'on lit, les plus
 * longs d'abord. */
const SONS = USINE.map((x) => x.nom).sort((a, b) => b.length - a.length);

/** Tout ce qui se lit à l'écran, et toutes les étiquettes de ce qui s'y voit. */
const LU = `(() => {
  const t = document.body.innerText.split('\\n');
  for (const e of document.querySelectorAll('svg text')) if (e.checkVisibility()) t.push(e.textContent ?? '');
  const A = ['aria-label', 'aria-description', 'aria-valuetext', 'aria-roledescription', 'title', 'placeholder', 'alt'];
  for (const e of document.querySelectorAll('*')) {
    if (!e.checkVisibility()) continue;
    for (const a of A) { const v = e.getAttribute(a); if (v) t.push(v); }
  }
  return [...new Set(t.map((x) => x.replace(/\\s+/g, ' ').trim()).filter((x) => x !== ''))];
})()`;

/** Ce que la carte de l'essai porte de la DS, et non un mot de l'app : le projet de la démo et son dossier. */
const DE_LA_CARTE = ['Démo', 'takotakt / projets'];

const BLOC = '[data-feuille]';
/** Clique le choix de ce nom dans le groupe de ce nom, dans la feuille. */
const choix = (c: Compo, groupe: string, nom: string): Promise<unknown> =>
  c.app.page(
    `[...document.querySelectorAll('${BLOC} [aria-label=${s(groupe)}] [role=radio]')].find((b) => b.innerText.trim().split('\\n')[0] === ${s(nom)}).click()`,
  );

describe('tout se lit en anglais', () => {
  it.each([
    ['sans Expert', false],
    ['avec Expert', true],
  ] as const)('%s : chaque zone, tiroir, page et feuille', async (etat, expert) => {
    const projet = projetFait(projetNeuf('Song'), [
      // Deux pistes de plus : un instrument et un kit, sous le nom que l'app leur donne.
      { op: 'ajouter_piste', sorte: 'melodie' },
      { op: 'ajouter_piste', sorte: 'batterie' },
      auMorceauDe('morceau.nb_scenes', 2),
    ]);
    // Ouvert sous un nom anglais : le fichier qu'écrit « ouvrirCompo » en porte un français, qui se lirait partout.
    const c = await ouvrirCompo(`tout-anglais-${expert ? 'expert' : 'simple'}`, undefined, { projet: null, expert });
    const chemin = join(c.dossier, 'Song.atelier');
    writeFileSync(chemin, ecrireProjet(projet));
    await c.ouvrir(chemin);

    /** Ce qui reste en français : le texte, et les endroits où on le lit. */
    const restes = new Map<string, Set<string>>();
    const relever = async (ou: string): Promise<void> => {
      for (const texte of await c.app.page<string[]>(LU)) {
        if (DE_LA_CARTE.includes(texte)) continue;
        // Les chemins du dossier de l'essai sont ceux de la machine ; un bouton de la DS se nomme comme elle l'écrit.
        let sans = texte.split(c.dossier).join('').split(SUR_LA_DS).join('');
        for (const nom of SONS) sans = sans.split(nom).join('');
        if (!ACCENT.test(sans) && !MOT.test(sans)) continue;
        const ici = restes.get(texte) ?? new Set<string>();
        ici.add(ou);
        restes.set(texte, ici);
      }
    };
    const fermer = async (): Promise<void> => {
      await c.touche('Escape', {}, BLOC);
      await c.attendre('la feuille fermée', `document.querySelector('${BLOC}') === null`);
    };
    const feuille = async (nom: string, menu: string): Promise<void> => {
      await c.app.demander({ faire: 'menu', id: menu });
      await c.feuille(nom);
    };

    // La grille, le son, les accords, le mixage et le Live.
    await partoutEnCompo(c, relever);
    await c.expert(expert);
    for (const [menu, ou, la] of [
      ['accords', 'accords', 'section[data-tiroir="accords"]'],
      ['mixer', 'mixage', '.tranche-de-bus'],
      ['jouer', 'live', '.fenetre.modes[data-mode="live"]'],
    ] as const) {
      await c.app.demander({ faire: 'menu', id: menu });
      await c.attendre(ou, `document.querySelector('${la}') !== null`);
      await relever(ou);
    }
    await c.mode('compo');
    await c.tiroir(null);

    // Les feuilles.
    await feuille('exporter', 'exporter');
    await relever('exporter');
    await fermer();
    await feuille('importer', 'importer');
    await relever('importer');
    await c.toucher(WIFI.source);
    await relever('importer, Wi-Fi');
    await fermer();
    await feuille('reglages', 'reglages');
    for (const onglet of REGLAGES.onglets) {
      await choix(c, REGLAGES.titre, onglet);
      await relever(`réglages, ${onglet}`);
    }
    await fermer();
    await feuille('manettes', 'controleurs');
    for (const onglet of MANETTES_PAGES.onglets) {
      await choix(c, MANETTES_PAGES.ongletsDit, onglet);
      await relever(`contrôleurs, ${onglet}`);
    }
    await fermer();

    // La feuille des sons d'un instrument et d'un kit, depuis la tête de la grille ou le tiroir, puis « Nouvelle piste ».
    for (const tranche of [BASSE, BATTERIE]) {
      await c.cliquer(`section [data-tranche="${tranche}"] .choisir`);
      // Le nom d'un kit ouvre les kits à la place de ses lignes : sa feuille des sons s'ouvre du tiroir du son.
      if (tranche === BATTERIE) await tiroirDuKit(c);
      await c.cliquer(tranche === BATTERIE ? '[data-tiroir="son"] .choisi' : 'section[data-zone="grille"] .tete .son');
      await c.feuille('sons');
      await relever(`sons, piste ${tranche}`);
      await fermer();
      if (tranche === BATTERIE) await c.tiroir(null);
    }
    await c.cliquer('[data-place="8"]');
    await c.feuille('piste');
    await relever('nouvelle piste');
    await fermer();

    // Le départ.
    await feuille('depart', 'nouveau');
    await relever('départ');

    // La liste entière, gardée à côté : un échec n'en montre que le bout.
    const liste = [...restes].map(([texte, ou]) => `« ${texte} » : ${[...ou].join(', ')}`);
    const fichier = `tout-anglais-${expert ? 'expert' : 'simple'}.txt`;
    writeFileSync(join(import.meta.dirname, '..', '..', '..', 'build', fichier), liste.map((l) => `${l}\n`).join(''));
    expect(liste, `${etat} : ce qui reste en français`).toEqual([]);
  });

  it('les deux mots de chaque son d’usine sont en anglais (S212)', () => {
    expect(USINE.map((x) => x.description).filter((d) => ACCENT.test(d) || MOT.test(d))).toEqual([]);
  });
});
