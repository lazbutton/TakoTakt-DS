// Le socle d'« au plus simple » (mac/PLAN-SIMPLE.md, S200), sans écran : les huit noms, l'état « Expert » et ce qui
// le garde, son entrée au menu, ses textes, et les règles du plan que modes/LISEZMOI.md promet aux fiches suivantes.
// La barre, l'interrupteur et l'app entière : essais/app/simple-socle.test.ts.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { MenuItemConstructorOptions } from 'electron';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { atelier } from '../../src/interface/etat/atelier.svelte';
import { lieux } from '../../src/interface/etat/lieux.svelte';
import { CLE_EXPERT, Modes, modes } from '../../src/interface/etat/modes.svelte';
import { executer } from '../../src/interface/modes/commandes';
import { COMMANDES, MENUS } from '../../src/interface/textes/menus';
import { SIMPLE } from '../../src/interface/textes/simple';
import { ecrireProjet, HUIT_D_UN_INSTRUMENT, HUIT_D_UN_KIT, lesHuit, suitLesHuit } from '../../src/modele';
import { gabaritDesMenus } from '../../src/principal/menus.gabarit';

const APP = join(import.meta.dirname, '..', '..');
const INTERFACE = join(APP, 'src', 'interface');

describe('les huit noms', () => {
  it('ceux d’un instrument et ceux d’un kit, dans l’ordre des molettes', () => {
    expect(HUIT_D_UN_INSTRUMENT).toEqual(['Cutoff', 'Reso', 'Drive', 'Noise', 'Vibrato', 'Decay', 'Width', 'Space']);
    expect(HUIT_D_UN_KIT).toEqual(['Tune', 'Tone', 'Drive', 'Noise', 'Snap', 'Decay', 'Width', 'Space']);
    expect(lesHuit(false)).toBe(HUIT_D_UN_INSTRUMENT);
    expect(lesHuit(true)).toBe(HUIT_D_UN_KIT);
  });

  it('huit chacun, sans doublon, et cinq places communes : les mains ne réapprennent que trois molettes', () => {
    for (const huit of [HUIT_D_UN_INSTRUMENT, HUIT_D_UN_KIT]) {
      expect(huit).toHaveLength(8);
      expect(new Set(huit).size).toBe(8);
      // Ce sont des mots de l'écran : en anglais, courts, une majuscule.
      for (const nom of huit) expect(nom).toMatch(/^[A-Z][a-z]{2,7}$/);
    }
    const communes = HUIT_D_UN_INSTRUMENT.flatMap((nom, rang) => (HUIT_D_UN_KIT[rang] === nom ? [rang] : []));
    expect(communes).toEqual([2, 3, 5, 6, 7]);
  });

  it('un son suit la règle quand ses huit macros portent ces noms, dans l’ordre', () => {
    expect(suitLesHuit([...HUIT_D_UN_INSTRUMENT], false)).toBe(true);
    expect(suitLesHuit([...HUIT_D_UN_KIT], true)).toBe(true);
    // Les noms d'un kit sur un instrument, un ordre changé, un nom d'avant, une macro de moins : non.
    expect(suitLesHuit([...HUIT_D_UN_KIT], false)).toBe(false);
    expect(suitLesHuit(['Reso', 'Cutoff', ...HUIT_D_UN_INSTRUMENT.slice(2)], false)).toBe(false);
    expect(suitLesHuit(['Brillance', ...HUIT_D_UN_INSTRUMENT.slice(1)], false)).toBe(false);
    expect(suitLesHuit(HUIT_D_UN_INSTRUMENT.slice(0, 7), false)).toBe(false);
    expect(suitLesHuit([], true)).toBe(false);
  });
});

describe('« Expert »', () => {
  /** Le localStorage de l'app, le temps d'un essai. */
  const garde = new Map<string, string>();
  beforeEach(async () => {
    garde.clear();
    vi.stubGlobal('localStorage', {
      getItem: (cle: string) => garde.get(cle) ?? null,
      setItem: (cle: string, valeur: string) => void garde.set(cle, valeur),
    });
    await atelier.nouveau();
    atelier.annoncer('');
    modes.mettreExpert(false);
    garde.clear();
  });
  afterEach(() => {
    modes.mettreExpert(false);
    vi.unstubAllGlobals();
  });

  it('éteint au premier lancement ; allumé, il se garde à l’app et revient au lancement suivant', () => {
    expect(new Modes().expert).toBe(false);
    modes.mettreExpert(true);
    expect(modes.expert).toBe(true);
    expect(garde.get(CLE_EXPERT)).toBe('oui');
    // Le lancement suivant : un état neuf, qui lit ce qui est gardé.
    expect(new Modes().expert).toBe(true);
    modes.mettreExpert(false);
    expect(garde.get(CLE_EXPERT)).toBe('non');
    expect(new Modes().expert).toBe(false);
    // Une valeur que l'app n'a pas écrite ne l'allume pas.
    garde.set(CLE_EXPERT, 'true');
    expect(new Modes().expert).toBe(false);
  });

  it('sans localStorage (un essai sous Node), il marche et ne garde rien', () => {
    vi.stubGlobal('localStorage', undefined);
    const neuf = new Modes();
    neuf.mettreExpert(true);
    expect(neuf.expert).toBe(true);
    expect(new Modes().expert).toBe(false);
  });

  it('basculer le dit à l’utilisateur ; le mettre (un essai, la galerie) ne dit rien', () => {
    modes.mettreExpert(true);
    expect(atelier.annonce).toBeNull();
    modes.mettreExpert(false);
    modes.basculerExpert();
    expect(modes.expert).toBe(true);
    expect(atelier.annonce).toEqual({ texte: SIMPLE.expert.allume, erreur: false });
    modes.basculerExpert();
    expect(modes.expert).toBe(false);
    expect(atelier.annonce).toEqual({ texte: SIMPLE.expert.eteint, erreur: false });
    expect(garde.get(CLE_EXPERT)).toBe('non');
  });

  it('changé d’ailleurs, il se relit, pour sa clé seulement', () => {
    garde.set(CLE_EXPERT, 'oui');
    modes.relireExpert('modes.voir');
    expect(modes.expert).toBe(false);
    modes.relireExpert(CLE_EXPERT);
    expect(modes.expert).toBe(true);
    expect(atelier.annonce).toBeNull();
    // Tout le stockage vidé : il revient à éteint.
    garde.clear();
    modes.relireExpert(null);
    expect(modes.expert).toBe(false);
  });

  it('il est à l’app, jamais au morceau : ni dans le fichier, ni dans l’annulation, ni changé par un morceau neuf', async () => {
    const avant = ecrireProjet(atelier.projet);
    modes.basculerExpert();
    expect(ecrireProjet(atelier.projet)).toBe(avant);
    expect(avant).not.toMatch(/expert/i);
    expect(atelier.aAnnuler).toBeNull();
    expect(atelier.modifie).toBe(false);
    await atelier.nouveau();
    expect(modes.expert).toBe(true);
    // Ni le mode, ni un tiroir, ni la feuille ouverte ne bougent avec lui.
    modes.ouvrirTiroir('son');
    lieux.ouvrir('reglages');
    modes.basculerExpert();
    expect([modes.mode, modes.tiroir, lieux.feuille?.nom]).toEqual(['compo', 'son', 'reglages']);
    lieux.fermer();
    modes.fermerTiroir();
  });

  it('le menu : Présentation › Expert, ⌥⌘E, et sa commande le bascule', () => {
    expect(COMMANDES.expert).toEqual({ nom: 'Expert', raccourci: 'Alt+CmdOrCtrl+E' });
    const recues: string[] = [];
    const menus = gabaritDesMenus({ nom: 'TakoTakt Atelier', developpement: false, faire: (c) => recues.push(c) });
    const presentation = menus.find((m) => m.label === MENUS.affichage)?.submenu as MenuItemConstructorOptions[];
    const entree = presentation.find((e) => e.id === 'expert');
    expect(entree).toMatchObject({ label: 'Expert', accelerator: 'Alt+CmdOrCtrl+E' });
    // Aucune autre entrée, d'aucun menu, ne prend ce raccourci.
    const tous = menus.flatMap((m) => m.submenu as MenuItemConstructorOptions[]);
    expect(tous.filter((e) => e.accelerator === 'Alt+CmdOrCtrl+E')).toHaveLength(1);
    (entree?.click as () => void)();
    expect(recues).toEqual(['expert']);

    executer('expert');
    expect(modes.expert).toBe(true);
    expect(atelier.annonce?.texte).toBe(SIMPLE.expert.allume);
    executer('expert');
    expect(modes.expert).toBe(false);
  });
});

describe('les règles du plan', () => {
  const lire = (...ou: string[]): string => readFileSync(join(INTERFACE, ...ou), 'utf8');
  /** Chaque texte d'un fichier de textes, fonctions comprises (appelées avec de quoi les remplir). */
  const dits = (v: unknown): string[] => {
    if (typeof v === 'string') return [v];
    if (typeof v === 'function') {
      // Une fonction qui veut autre chose qu'un oui, un nombre ou un mot ne se remplit pas d'ici : elle se passe.
      try {
        return dits((v as (...a: unknown[]) => unknown)(true, 1, 'x'));
      } catch {
        return [];
      }
    }
    if (typeof v === 'object' && v !== null) return Object.values(v).flatMap(dits);
    return [];
  };

  it('les textes du socle sont en anglais : aucune lettre accentuée, aucune ponctuation à la française', () => {
    const textes = dits(SIMPLE);
    expect(textes.length).toBeGreaterThanOrEqual(4);
    for (const t of textes) {
      expect(t, t).toMatch(/^[\x20-\x7E]+$/);
      expect(t, t).not.toMatch(/ [:;!?]/);
    }
  });

  it('ce qu’Expert cache s’écrit {#if modes.expert} : aucune feuille de style ne s’en sert pour masquer', () => {
    const fichiers = ['modes', 'feuilles', 'composants', 'ecrans'].flatMap((d) =>
      readdirSync(join(INTERFACE, d), { recursive: true, encoding: 'utf8' })
        .filter((f) => /\.(svelte|css)$/.test(f))
        .map((f) => [`${d}/${f}`, lire(d, f)] as const),
    );
    expect(fichiers.length).toBeGreaterThan(100);
    for (const [nom, texte] of fichiers) {
      const styles = nom.endsWith('.css') ? [texte] : [...texte.matchAll(/<style[\s\S]*?<\/style>/g)].map((m) => m[0]);
      // Un sélecteur qui lirait l'attribut que la fenêtre pose pour les essais.
      for (const style of styles) expect(style, nom).not.toContain('data-expert');
      // Ni une classe ni un attribut posés d'après lui pour masquer : seul un bloc {#if} l'emploie ainsi.
      expect(texte, nom).not.toMatch(/(?:hidden|inert|style:display|style:visibility)=\{[^}]*modes\.expert/);
    }
  });

  it('la ligne d’aide a sa place : modes/aide/Aide.svelte, trouvée seule ; la barre ne la pose pas dans une fenêtre étroite', () => {
    expect(lire('modes', 'trouver.ts')).toContain(`import.meta.glob<Trouve>('./aide/Aide.svelte'`);
    const barre = lire('modes', 'Barre.svelte');
    expect(barre).toMatch(/const ETROITE = 1250;/);
    // La même borne que celle où la barre se resserre.
    expect(barre).toMatch(/@media \(max-width: 1250px\)/);
    expect(barre).toMatch(/\{#if aidePosee\}[\s\S]*data-barre="aide"[\s\S]*\{#if Aide\}<Aide \/>\{\/if\}/);
  });

  it('les lignes d’aide des fiches : un export AIDE par fichier de textes, ramassé seul, une clé jamais prise deux fois', async () => {
    expect(lire('modes', 'trouver.ts')).toContain(
      `import.meta.glob<{ AIDE?: Readonly<Record<string, string>> }>('../textes/simple*.ts'`,
    );
    const prises = new Map<string, string>();
    for (const f of readdirSync(join(INTERFACE, 'textes')).filter((n) => /^simple(-[\w-]+)?\.ts$/.test(n))) {
      const { AIDE = {} } = (await import(join(INTERFACE, 'textes', f))) as { AIDE?: Record<string, string> };
      for (const [cle, ligne] of Object.entries(AIDE)) {
        expect(prises.get(cle), `la clé d'aide « ${cle} » de ${f}`).toBeUndefined();
        prises.set(cle, f);
        // Une clé simple, et une ligne qui dit quelque chose.
        expect(cle, f).toMatch(/^[a-z][a-z0-9-]*$/);
        expect(ligne.trim().length, `${f}, ${cle}`).toBeGreaterThan(0);
      }
    }
  });

  it('le mode d’emploi dit les quatre règles aux fiches suivantes', () => {
    const mode = lire('modes', 'LISEZMOI.md');
    for (const mot of [
      '## Au plus simple',
      '{#if modes.expert}',
      'export const expert = true',
      'textes/simple-<fiche>.ts',
      'essais/app/simple-<nom>.test.ts',
      'data-aide',
      'export const AIDE',
      'lignesDAide()',
      'ouvrirCompo(nom, taille, { expert: true })',
      'c.expert(',
      'HUIT_D_UN_INSTRUMENT',
    ])
      expect(mode, mot).toContain(mot);
  });

  it('un fichier de textes du plan se nomme simple.ts ou simple-<fiche>.ts, et ne dit rien en français', async () => {
    const fichiers = readdirSync(join(INTERFACE, 'textes')).filter((f) => /^simple(-[\w-]+)?\.ts$/.test(f));
    expect(fichiers).toContain('simple.ts');
    for (const f of fichiers) {
      const module = (await import(join(INTERFACE, 'textes', f))) as Record<string, unknown>;
      for (const t of dits(module)) expect(t, `${f} : ${t}`).not.toMatch(/[àâçéèêëîïôùûüœ«»]/i);
    }
  });
});
