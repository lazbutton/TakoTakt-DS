// TakoTakt Atelier : l'onde que répondent les faux moteurs (faux.ts, essais/app/faux-moteur.ts), d'après les lois
// dessinées de l'ancien écran Batterie. À l'œil près : le vrai moteur seul dit ce qu'on entend.
import type { MsgFutOnde, MsgFutOndeLire } from '../../gen/protocole.ts';
import { reglage, reglageDeCode, type IdReglage } from '../../gen/registre.ts';
import { estDeLaDs } from '../../modele/futs/ds.ts';
import { corps, enveloppe, tirage, type DessinId } from '../ecrans/batterie/dessins.ts';

const PARTS = 4;

export function fausseOnde(m: MsgFutOndeLire): MsgFutOnde {
  const dits = new Map<string, number>(m.reglages.map((v) => [reglageDeCode(v.id)?.id ?? '', v.valeur]));
  const lire = (id: IdReglage): number => dits.get(id) ?? reglage(id).defaut;
  // Les huit molettes d'un fût, pour l'œil : la hauteur, la longueur.
  const huit = { accord: 2 ** (lire('fut_huit.accord') / 12), declin: lire('fut_huit.declin') };
  const v = (id: DessinId): number => {
    const x = lire(id);
    if (id === 'fut_corps.accord') return x * huit.accord;
    return id === 'fut_corps.declin' || id === 'fut_bruit.declin' ? x * huit.declin : x;
  };
  // Un son de la DS tel quel n'a pas de couches : une seule courbe, à la durée que dit son déclin.
  const ds = estDeLaDs(lire('fut.modele')) && lire('fut.couches') < 0.5;
  const la = (couche: number, module: 'fut_corps' | 'fut_claque' | 'fut_bruit'): number =>
    (m.couche === 0 || m.couche === couche) && lire(`${module}.actif`) >= 0.5 ? lire(`${module}.niveau`) / 100 : 0;
  const n = { corps: la(1, 'fut_corps'), claque: la(2, 'fut_claque'), bruit: la(3, 'fut_bruit') };
  const dsMs = 40 + lire('fut.ds_declin') * 4 * huit.declin;
  const bruitMs = v('fut_bruit.declin') + v('fut_bruit.attaque');
  const claqueMs = v('fut_claque.retard') + v('fut_claque.duree');
  const duree = ds ? dsMs : Math.max(1, n.corps && v('fut_corps.declin'), n.claque && claqueMs, n.bruit && bruitMs);
  const couverte = m.duree > 0 ? m.duree : duree;
  const alea = tirage(7 + m.fut);
  const force = (m.velocite / 127) ** 2 * (lire('fut_couleur.volume') / 100) ** 2;

  const a = (ms: number): number => {
    const grain = 2 * alea() - 1;
    if (ds) return enveloppe(ms, dsMs, 0) * (m.fut === 0 || m.fut === 5 ? Math.sin(0.35 * huit.accord * ms) : grain);
    let y = n.corps > 0 ? n.corps * corps(v, ms) : 0;
    const depuis = ms - v('fut_claque.retard');
    if (n.claque > 0 && depuis >= 0) y += n.claque * grain * enveloppe(depuis, v('fut_claque.duree') * 1.5, 0);
    if (n.bruit > 0) {
      const attaque = v('fut_bruit.attaque');
      const monte = attaque > 0 ? Math.min(1, ms / attaque) : 1;
      y += n.bruit * grain * monte * enveloppe(ms, v('fut_bruit.declin'), 0);
    }
    return y;
  };
  const brut = new Float64Array(2 * m.colonnes);
  let [crete, somme] = [1e-9, 0];
  for (let i = 0; i < m.colonnes; i++) {
    let [bas, haut] = [Infinity, -Infinity];
    for (let k = 0; k < PARTS; k++) {
      const y = a(((i + k / PARTS) * couverte) / m.colonnes);
      bas = Math.min(bas, y);
      haut = Math.max(haut, y);
      somme += y * y;
    }
    brut[2 * i] = bas;
    brut[2 * i + 1] = haut;
    crete = Math.max(crete, -bas, haut);
  }
  const muet = crete <= 1e-9;
  return {
    type: 'fut_onde',
    jeton: m.jeton,
    cle: m.cle,
    couverte,
    duree: muet ? 0 : duree,
    crete: muet ? 0 : crete * force,
    energie: ((somme * force * force) / (m.colonnes * PARTS)) * (couverte / 1000),
    hauteur: !ds && n.corps > 0 ? v('fut_corps.accord') : 0,
    colonnes: new Uint8Array(Int8Array.from(brut, (y) => Math.round((127 * y) / crete)).buffer),
  };
}
