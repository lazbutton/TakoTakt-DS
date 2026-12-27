// L'écran parle anglais (S201) : rien de ce que le registre fait lire n'est resté en français, et ses nombres
// prennent le point. On parcourt le TypeScript fabriqué, pas les JSON : c'est lui que l'écran montre.
import { describe, expect, it } from 'vitest';

import {
  ecrire,
  FUTS,
  GESTES,
  GRILLE,
  MODULES,
  MOLETTES,
  NOMS_MODELES,
  reglage,
  REGLAGES,
  SONDES,
  SOURCES,
  TRANCHES,
} from '../../src/gen/registre';
import { aLaPlace } from '../../src/interface/composants/gestes';

/** Des mots français sans accent, qu'une lettre accentuée ne trahirait pas. */
const FRANCAIS =
  /\b(oui|non|libre|calé|scie|carré|sinus|piste|accords?|basse|batterie|pano|coupure|bruit|onde|filtre|maintien|retour|mélange|sortie|vitesse|taille|durée|graves|aigus|seuil|voix|pas|mesures?|temps|dt|grosse|dure|douce|vers|sur)\b/i;

/** Tout ce que le registre fait lire, avec l'endroit d'où cela vient. */
function textes(): [ou: string, texte: string][] {
  const dits: [string, string][] = [];
  const dire = (ou: string, ...t: (string | null | undefined)[]): void => {
    for (const x of t) if (x !== null && x !== undefined) dits.push([ou, x]);
  };
  for (const r of REGLAGES)
    dire(r.id, r.nom, r.nomLong, r.note, r.texteMin, r.texteMax, r.unite, r.famille, ...r.choix);
  for (const m of MODULES) {
    dire(m.module, m.nom, m.famille, ...m.instances.map((i) => i.nom));
    for (const p of Object.values(m.pages)) dire(m.module, p.nom);
  }
  for (const t of TRANCHES) dire(`tranche ${t.n}`, t.nom);
  for (const s of SOURCES) dire(`source ${s.n}`, s.nom);
  for (const c of GRILLE.colonnes) dire(`colonne ${c.id}`, c.groupe, c.nom);
  for (const x of [...MOLETTES, ...SONDES, ...GESTES]) dire(x.id, x.nom);
  for (const [nom] of FUTS) dire('fûts', nom);
  for (const [fut, modeles] of Object.entries(NOMS_MODELES)) dire(`modèles ${fut}`, fut, ...modeles);
  return dits;
}

describe('le registre, en anglais', () => {
  it('ne fait lire aucune lettre accentuée ni aucun mot resté en français', () => {
    const dits = textes();
    expect(dits.length).toBeGreaterThan(1500);
    const restes = dits.filter(([, t]) => /[À-ÖØ-öø-ÿŒœ]/.test(t) || FRANCAIS.test(t));
    expect(restes).toEqual([]);
  });

  it('écrit ses nombres avec le point', () => {
    const fautes: string[] = [];
    for (const r of REGLAGES) {
      for (let i = 0; i <= 200; i++) {
        const e = ecrire(r, aLaPlace(r, i / 200));
        const t = `${e.texte} ${e.unite}`;
        if (/\d,\d/.test(t) || /[À-ÖØ-öø-ÿŒœ]/.test(t) || FRANCAIS.test(t)) fautes.push(`${r.id} : « ${t} »`);
      }
    }
    expect(fautes).toEqual([]);
  });

  it('met une unité au singulier quand un entier vaut 1', () => {
    expect(ecrire(reglage('motif.longueur'), 1).unite).toBe('step');
    expect(ecrire(reglage('motif.longueur'), 2).unite).toBe('steps');
    expect(ecrire(reglage('scene.cycle'), 1).unite).toBe('bar');
    expect(ecrire(reglage('accord.duree'), 1).unite).toBe('beat');
    expect(ecrire(reglage('accord.duree'), 4).unite).toBe('beats');
  });

  it('ne donne pas deux fois le même nom dans une liste de choix', () => {
    for (const r of REGLAGES) expect(new Set(r.choix).size, r.id).toBe(r.choix.length);
    for (const [fut, modeles] of Object.entries(NOMS_MODELES)) expect(new Set(modeles).size, fut).toBe(modeles.length);
  });
});
