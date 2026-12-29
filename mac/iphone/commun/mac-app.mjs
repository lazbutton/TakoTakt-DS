// L'app du Mac elle-même, dans essayer.sh --simulateur : sa façon de ranger les morceaux (S650, principal/morceaux.ts), telle
// quelle, sur le dossier jetable du parcours. Chargé par mac.mjs, là où elle existe.
import { mkdir, rename } from 'node:fs/promises';
import { basename, join } from 'node:path';

export async function ouvrir(vite, icloud, programme) {
  const { Morceaux } = await vite.ssrLoadModule('/src/principal/morceaux.ts');
  const donnees = join(icloud, 'mac');
  await mkdir(donnees, { recursive: true });
  const app = new Morceaux({
    endroits: [{ sorte: 'icloud', dans: icloud }],
    donnees,
    programme,
    appareil: () => Promise.resolve('Mac'),
    jeter: (chemin) => rename(chemin, join(donnees, basename(chemin))),
    journal: (texte) => void process.stderr.write(texte),
  });
  await app.reprendre();
  return app;
}
