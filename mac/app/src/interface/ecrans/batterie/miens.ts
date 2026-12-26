// « My drums » : les fûts que « Keep » range. Ils sont à l'app, pas au morceau : dans son stockage, à côté de « Mes sons »
// (ecrans/sonotheque/miens.ts), avec la place qu'ils ont prise sur la carte. Ce qui ne se relit pas reste tel quel, sans se
// montrer : une version plus récente de l'app pourra le lire.
import { NOMBRES } from '../../../gen/registre';
import { lireEchantillon, lireReglages, type Json, type SonDeFut } from '../../../modele';
import { nomLibre, type Rangement } from '../sonotheque/miens';

// Un sample s'y range avec ses octets, en base 64. Le stockage de l'app tient cinq millions de caractères en tout : cinq
// samples de quatre secondes en stéréo, ou une centaine de frappes d'un quart de seconde en mono. Plein, setItem lève, et
// rien n'est changé.

export const CLE_DES_FUTS = 'mes-futs';

export interface FutGarde extends SonDeFut {
  readonly id: string;
}

const estObjet = (v: unknown): v is Readonly<Record<string, Json>> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

function bruts(r: Rangement): readonly unknown[] {
  try {
    const v: unknown = JSON.parse(r.getItem(CLE_DES_FUTS) ?? '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

function lire(v: unknown): FutGarde | null {
  if (!estObjet(v)) return null;
  const { id, fut, nom, x, y, energie } = v;
  const entre = (n: unknown, max: number): n is number => typeof n === 'number' && n >= 0 && n <= max;
  if (typeof id !== 'string' || typeof nom !== 'string' || !entre(fut, NOMBRES.futs - 1)) return null;
  if (!entre(x, 1) || !entre(y, 1) || !entre(energie, 1e6)) return null;
  try {
    const echantillon = lireEchantillon(v.echantillon, id);
    const reglages = lireReglages(v.reglages, id);
    return { id, fut, nom, sorte: 'mien', de: '', x, y, energie, reglages, ...(echantillon && { echantillon }) };
  } catch {
    return null;
  }
}

export const lireMesFuts = (r: Rangement): readonly FutGarde[] => bruts(r).flatMap((v) => lire(v) ?? []);

/** Range ce fût, sous un nom que ceux du même fût ne portent pas. Lève si le stockage est plein : rien n'est alors changé. */
export function garderUnFut(r: Rangement, son: SonDeFut): FutGarde {
  const l = lireMesFuts(r);
  const nom = nomLibre(
    son.nom,
    l.filter((x) => x.fut === son.fut).map((x) => x.nom),
  );
  let n = l.length + 1;
  while (l.some((x) => x.id === `fut-${n}`)) n++;
  const { fut, x, y, energie, reglages, echantillon } = son;
  const garde: FutGarde = {
    ...{ id: `fut-${n}`, fut, nom, sorte: 'mien', de: '', x, y, energie, reglages },
    ...(echantillon && { echantillon }),
  };
  r.setItem(CLE_DES_FUTS, JSON.stringify([...bruts(r), garde]));
  return garde;
}

export const oublierUnFut = (r: Rangement, id: string): void => {
  r.setItem(CLE_DES_FUTS, JSON.stringify(bruts(r).filter((v) => !(estObjet(v) && v.id === id))));
};
