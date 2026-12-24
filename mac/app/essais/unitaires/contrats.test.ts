// Les contrats vus du TypeScript : chaque vecteur de mac/contrats/vecteurs/ est relu et réécrit à
// l'identique, et le registre tient ses promesses. Le C++ passe les mêmes (moteur/essais/contrats.cpp).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { coder, decoder, Decoupeur, ErreurProtocole, type Message } from '../../src/gen/protocole';
import {
  adresseValide,
  borner,
  deNorme,
  ecrire,
  ecrireEnLigne,
  GRILLE,
  MODULES,
  reglage,
  reglageDeCode,
  reglageNomme,
  REGLAGES,
  SOURCES,
  versNorme,
} from '../../src/gen/registre';

const CONTRATS = join(import.meta.dirname, '..', '..', '..', 'contrats');
const lire = (chemin: string): unknown => JSON.parse(readFileSync(join(CONTRATS, chemin), 'utf8'));

interface VecteurValeur {
  id: string;
  valeur: number;
  texte: string;
  unite: string;
  norme: number;
  retour: number;
}
interface VecteurTrame {
  nom: string;
  message: Record<string, unknown> & { type: string };
  hexa: string;
}
interface Champ {
  nom: string;
  type: string;
}

const valeurs = (lire('vecteurs/valeurs.json') as { valeurs: VecteurValeur[] }).valeurs;
const trames = (lire('vecteurs/trames.json') as { trames: VecteurTrame[] }).trames;
const protocole = lire('messages.json') as { messages: { nom: string; champs: Champ[] }[] };

const hexa = (o: Uint8Array): string => Buffer.from(o).toString('hex');
const octets = (h: string): Uint8Array => new Uint8Array(Buffer.from(h, 'hex'));

/** Le message d'un vecteur : ses champs « octets », donnés en hexa, deviennent des octets. */
function messageDe(v: VecteurTrame): Message {
  const champs = protocole.messages.find((m) => m.nom === v.message.type)?.champs ?? [];
  const m: Record<string, unknown> = { ...v.message };
  for (const c of champs) if (c.type === 'octets') m[c.nom] = octets(m[c.nom] as string);
  return m as unknown as Message;
}

describe('le registre', () => {
  it('a des codes et des noms uniques, triés par code', () => {
    expect(REGLAGES.length).toBeGreaterThan(400);
    expect(new Set(REGLAGES.map((r) => r.code)).size).toBe(REGLAGES.length);
    expect(new Set(REGLAGES.map((r) => r.id)).size).toBe(REGLAGES.length);
    for (let i = 1; i < REGLAGES.length; i++) expect(REGLAGES[i - 1]?.code).toBeLessThan(REGLAGES[i]?.code ?? 0);
    for (const r of REGLAGES) {
      expect(reglage(r.id)).toBe(r);
      expect(reglageDeCode(r.code)).toBe(r);
      expect(r.code >> 8).toBe(r.codeModule);
    }
    expect(reglageNomme('rien.du_tout')).toBeUndefined();
    expect(reglageDeCode(65535)).toBeUndefined();
  });

  it('a ses 25 effets, de huit cases chacun', () => {
    const effets = MODULES.filter((m) => m.famille !== null);
    expect(effets.length).toBe(25);
    expect(new Set(effets.map((m) => m.famille))).toEqual(new Set(['Couleur', 'Mouvement', 'Espace', 'Dynamique']));
    for (const m of effets) {
      expect(m.facade.length, m.module).toBe(8);
      expect(m.reglages, m.module).toContain('melange');
    }
  });

  it('garde chaque réglage dans ses bornes, et sa jauge revient au même endroit', () => {
    for (const r of REGLAGES) {
      expect(r.min, r.id).toBeLessThan(r.max);
      expect(borner(r, r.defaut), r.id).toBe(r.defaut);
      expect(deNorme(r, 0), r.id).toBeCloseTo(r.min, 9);
      expect(Math.abs(deNorme(r, 1) - r.max), r.id).toBeLessThanOrEqual(1e-9 * (1 + Math.abs(r.max)));
      for (let i = 0; i <= 64; i++) {
        const v = deNorme(r, i / 64);
        expect(v >= r.min && v <= r.max, r.id).toBe(true);
        if (r.genre === 'continu' && (r.plancher === 0 || v >= r.plancher)) {
          expect(versNorme(r, v), r.id).toBeCloseTo(i / 64, 9);
        }
      }
      expect(borner(r, Infinity)).toBe(r.max);
      expect(borner(r, -Infinity)).toBe(r.min);
      expect(borner(r, NaN)).toBe(r.defaut);
    }
  });

  it('sait où vit un réglage', () => {
    expect(adresseValide(reglage('filtre1.coupure'), 0, 0)).toBe(true);
    expect(adresseValide(reglage('filtre1.coupure'), 4, 0)).toBe(false);
    expect(adresseValide(reglage('morceau.tempo'), 255, 0)).toBe(true);
    expect(adresseValide(reglage('frappe.actif'), 4, 511)).toBe(true);
    expect(adresseValide(reglage('frappe.actif'), 4, 512)).toBe(false);
    // Un kit vit sur toute tranche de piste (S116) ; la batterie n'est jamais un instrument.
    expect(adresseValide(reglage('frappe.actif'), 8, 511)).toBe(true);
    expect(adresseValide(reglage('fut_corps.accord'), 0, 7)).toBe(true);
    expect(adresseValide(reglage('fut_corps.accord'), 5, 0)).toBe(false);
    expect(adresseValide(reglage('pas.actif'), 4, 0)).toBe(false);
    expect(adresseValide(reglage('saturation.gain'), 7, 7)).toBe(true);
  });

  it('a une grille de onze sources et seize réglages qui se modulent', () => {
    expect(GRILLE.lignes.length).toBe(11);
    expect(GRILLE.colonnes.length).toBe(16);
    for (const l of GRILLE.lignes) expect(SOURCES.some((s) => s.id === l)).toBe(true);
    for (const c of GRILLE.colonnes) expect(reglageNomme(c.id)?.seModule, c.id).toBe(true);
  });
});

describe('les vecteurs de valeurs', () => {
  it('sont plus de cent', () => expect(valeurs.length).toBeGreaterThan(100));
  it.each(valeurs.map((v) => [`${v.id} = ${v.valeur}`, v] as const))('%s', (_, v) => {
    const r = reglageNomme(v.id);
    expect(r).toBeDefined();
    if (r === undefined) return;
    expect(ecrire(r, v.valeur)).toEqual({ texte: v.texte, unite: v.unite });
    // La place d'un choix bouge quand on en ajoute un : seule son écriture est promise.
    if (r.genre === 'choix') return;
    expect(Math.abs(versNorme(r, v.valeur) - v.norme)).toBeLessThan(1e-9);
    expect(Math.abs(deNorme(r, v.norme) - v.retour)).toBeLessThanOrEqual(1e-9 * (1 + Math.abs(v.retour)));
  });
  it('s’écrivent sur une ligne avec une espace fine', () => {
    expect(ecrireEnLigne(reglage('filtre1.coupure'), 3300)).toBe('3,3\u202fkHz');
    expect(ecrireEnLigne(reglage('osc1.onde'), 3)).toBe('Sinus');
  });
});

describe('les vecteurs de trames', () => {
  it('couvrent chaque message du protocole', () => {
    expect(new Set(trames.map((t) => t.message.type))).toEqual(new Set(protocole.messages.map((m) => m.nom)));
  });
  it.each(trames.map((t) => [t.nom, t] as const))('%s', (_, t) => {
    const message = messageDe(t);
    // Écrit comme le vecteur…
    expect(hexa(coder(message))).toBe(t.hexa);
    // … relu en ce message, et réécrit à l'identique.
    const relu = decoder(octets(t.hexa).subarray(4));
    expect(relu).toEqual(message);
    expect(hexa(coder(relu as Message))).toBe(t.hexa);
  });
});

describe('le protocole', () => {
  const flot = Buffer.concat([
    coder({ type: 'ping', jeton: 7 }),
    coder({ type: 'reglage', tranche: 0, rang: 0, id: reglage('filtre1.coupure').code, valeur: 3300 }),
    coder({ type: 'erreur', code: 3, texte: 'illisible' }),
  ]);

  it('découpe les trames arrivées octet par octet comme d’un bloc', () => {
    const un = new Decoupeur();
    const parOctet = [...flot].flatMap((o) => un.ajouter(new Uint8Array([o])));
    const bloc = new Decoupeur().ajouter(new Uint8Array(flot));
    expect(parOctet.map(hexa)).toEqual(bloc.map(hexa));
    expect(bloc.map((c) => decoder(c).type)).toEqual(['ping', 'reglage', 'erreur']);
  });

  // L'écrivain part de 256 octets et grandit : un projet entier fait des trames bien plus longues.
  it('code une trame plus longue que son premier tampon', () => {
    const lot = {
      type: 'reglages' as const,
      tranche: 2,
      valeurs: Array.from({ length: 1000 }, (_, i) => ({ rang: i % 64, id: 256 + (i % 200), valeur: i * 0.5 - 100 })),
    };
    expect(decoder(coder(lot).subarray(4))).toEqual(lot);

    const sds = { type: 'ds_projet' as const, sds: Uint8Array.from({ length: 5000 }, (_, i) => (i * 31) & 255) };
    const relu = decoder(coder(sds).subarray(4));
    expect(relu.type).toBe('ds_projet');
    expect(hexa((relu as typeof sds).sds)).toBe(hexa(sds.sds));

    const texte = { type: 'erreur' as const, code: 1, texte: 'é'.repeat(3000) };
    expect(decoder(coder(texte).subarray(4))).toEqual(texte);
    // La longueur annoncée est celle de la trame, même après plusieurs agrandissements.
    const trame = coder(lot);
    expect(new DataView(trame.buffer, trame.byteOffset).getUint32(0, true)).toBe(trame.length - 4);
  });

  it('saute un message de code inconnu, et dit son code', () => {
    expect(decoder(new Uint8Array([0xe7, 0x03, 1, 2, 3]))).toEqual({ type: 'inconnu', code: 999 });
  });

  it('refuse une trame tronquée ou une longueur impossible', () => {
    const trame = coder({ type: 'reglage', tranche: 1, rang: 2, id: 3, valeur: 4 });
    for (let n = 0; n + 4 < trame.length; n++) {
      expect(() => decoder(trame.subarray(4, 4 + n)), `${n} octets`).toThrow(ErreurProtocole);
    }
    expect(() => decoder(new Uint8Array([13, 0, 0, 0xff, 0xff]))).toThrow(ErreurProtocole);
    expect(() => new Decoupeur().ajouter(new Uint8Array([0xff, 0xff, 0xff, 0xff, 0, 0]))).toThrow(ErreurProtocole);
  });
});
