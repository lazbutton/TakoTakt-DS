// Tout ce que l'app doit envoyer ou calculer pour les écrans, d'après leurs FICHE, et ce qu'ils coûtent : écrit DONNEES.md.
import { existsSync, writeFileSync } from 'node:fs';
import { Toile, L, H } from './toile.js';
import { MODES, HORS_PAGES } from './pages.js';
import { secondes, TEMPO } from './musique.js';

/** Une image en suites : un octet par suite de 1 à 8 points égaux (longueur − 1, gris), deux pour une plage noire (jusqu'à 2048). */
export function suites(g) { let n = 0; for (let i = 0; i < g.length;) { let j = i; const max = g[i] ? 8 : 2048; while (j < g.length && g[j] === g[i] && j - i < max) j++; n += !g[i] && j - i > 7 ? 2 : 1; i = j; } return n; }
const ou = new Map(); for (const m of MODES) for (const [l, k] of [[m.pages, ''], [m.kit ?? [], ' (kit)']]) for (const p of l) ou.set(p.f, [...(ou.get(p.f) ?? []), `${m.nom} · ${p.nom}${k}`]);
const noms = [...new Set([...ou.keys(), ...HORS_PAGES])].filter((n) => existsSync(`./${n}.js`)), o = ['# Le Pupitre : ce que l’app envoie', '', 'Fabriqué par `node donnees.mjs` d’après la `FICHE` de chaque écran. C’est l’app qui dessine : ces données lui servent à elle, rien d’autre ne passe sur le câble que l’image finie.', '', '**Les noms** (son, piste, scène, morceau, plugin, réglage) passent d’abord par `court()` de `lettres.js` : des capitales sans accent, douze signes au plus, coupés au mot. « Moon (And It Went Like) » devient MOON, « Piano élec. » PIANO ELEC.', ''];
/** Ce que la carte joue sans le Mac, et combien de secondes (0 : sa boucle entière). */
const GRAVES = { pieuvre: 0, ficelle: 0, veille: 0, 'allume-encre': 2, 'allume-pelote': 2, 'allume-parachute': 2, 'allume-vitre': 2, 'allume-reveil': 2, 'adieu-lumiere': 2.5, 'adieu-bulle': 2.5 };
let pire = 0, ms = 0, grave = 0; const manque = [];
for (const n of noms) {
  const { FICHE: F, dessiner } = await import(`./${n}.js`), e = { actif: -1, ...F.repos }, N = Math.round(secondes(F.boucle ?? 32, F.repos.tempo ?? TEMPO) * 25); let max = 0, somme = 0, d = 0;
  for (let i = 0; i < N; i++) { const T = new Toile(), t0 = performance.now(); dessiner(T, e, (e.t ?? 0) + i / 25); d += performance.now() - t0; const q = suites(T.gris()); max = Math.max(max, q); somme += q; }
  pire = Math.max(pire, max); ms = Math.max(ms, d / N); if (n in GRAVES) grave += GRAVES[n] ? (somme / N) * GRAVES[n] * 25 : somme * (n === 'ficelle' ? 2 : 1);
  o.push(`## \`${n}\` — ${F.titre} — ${F.figure}`, '', `${ou.has(n) ? `Page : ${ou.get(n).join(', ')}. ` : ''}Une image : ${max} octets au plus.`, '');
  if (F.molettes.some((m) => m.nom)) o.push('| Molette | Course | Dans l’app | Clic |', '|---|---|---|---|', ...F.molettes.map((m, i) => (m.nom ? `| ${i + 1}. ${m.nom} | ${m.choix ? (m.choix.length > 9 ? `${m.choix.length} choix` : m.choix.join(', ')) : `${m.de} à ${m.a}`} | ${m.app ?? ''} | ${m.clic ?? ''} |` : `| ${i + 1}. sans rôle | | | |`)), '');
  if (F.donnees?.length) o.push('| Donnée | Quoi | Quand |', '|---|---|---|', ...F.donnees.map((q) => `| \`${q.cle}\` | ${q.quoi} | ${q.quand ?? ''} |`), '');
}
for (const n of [...ou.keys(), ...HORS_PAGES]) if (!existsSync(`./${n}.js`)) manque.push(n);
writeFileSync('DONNEES.md', o.join('\n'));
console.log(noms.length, 'écrans ; la plus lourde image', pire, 'octets, soit', Math.ceil((pire * 8) / 7) + 12, 'en MIDI ; le plus long calcul', ms.toFixed(2), 'ms ; gravé dans la carte', Math.round(grave / 1024), 'Ko ;', manque.length ? `manquent ${manque.join(', ')}` : 'aucun ne manque');
