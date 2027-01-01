// Tous les dessins du Pupitre, chacun à trois instants, et le message que l'app en ferait : pour vérifier que la carte les relit
// point par point. node dessins.mjs <sortie> ; par image : 8192 gris, la longueur du message sur deux octets, le message.
import { readdirSync, writeFileSync } from 'node:fs';
import { Toile } from '../../../ecrans-trait/toile.js';
import { messageImage } from '../outils/suites.mjs';
const D = `${import.meta.dirname}/../../../ecrans-trait`, V = `${import.meta.dirname}/../../dessins`, morceaux = []; let n = 0, max = 0, somme = 0, avant = null;
for (const [ou, noms] of [[D, readdirSync(D)], [V, readdirSync(V)]]) for (const f of noms.filter((x) => x.endsWith('.js')).sort()) {
  let m; try { m = await import(`${ou}/${f}`); } catch { continue; } if (!m.FICHE?.repos || !m.dessiner) continue;
  const F = m.FICHE; for (const [k, q] of [0, 0.4, 1.3].entries()) {
    const T = new Toile(); m.dessiner(T, { actif: -1, ...F.repos, ...(k === 1 ? F.tourne : {}) }, (F.repos.t ?? 0) + q); const g = T.gris();
    // une image sur trois part entière, les autres ne disent que ce qui change
    const s = messageImage(g, k === 0 ? null : avant); if (!s.length) continue; avant = g; if (s.slice(1, -1).some((v) => v > 127)) throw new Error(f);
    morceaux.push(Buffer.from(g), Buffer.from([s.length >> 8, s.length & 255]), Buffer.from(s)); n++; max = Math.max(max, s.length); somme += s.length;
  }
}
writeFileSync(process.argv[2], Buffer.concat(morceaux)); console.log(`${n} images, ${Math.round(somme / n)} octets en moyenne, ${max} au plus`);
