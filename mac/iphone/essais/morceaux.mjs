// Les morceaux du Mac qu'essaie iphone.sh --imprime : faits par le code de l'app (modele/), imprimés par le moteur du Mac.
//
//   node mac/iphone/essais/morceaux.mjs <dossier>
//
// Il y pose, et rien d'autre :
//   imprime.atelier   la basse au plugin des contrats (v8_imprime), une boucle d'une mesure
//   change.atelier    la même, une note de moins : un appareil sans son plugin joue ses voix
//   plein.atelier     huit bras, dont sept au plugin et imprimés sur quatre variations, près de 6 Mo (l’ancienne limite)
//   *.trames          les mêmes, tels que l'app d'un téléphone (sans aucun plugin) les dit au moteur
//   abime.trames      imprime, sa boucle abîmée au milieu ; pas-une-boucle.trames : des octets qui n'en sont pas
//   demo.trames       la démo, ses pistes du côté de l'Atelier
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const MAC = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const APP = join(MAC, 'app');
const VECTEURS = join(MAC, 'contrats', 'vecteurs');
if (process.argv[2] === undefined) {
  console.error('node mac/iphone/essais/morceaux.mjs <dossier>');
  process.exit(2);
}
const ou = resolve(process.argv[2]);
mkdirSync(ou, { recursive: true });
const { createServer } = await import(pathToFileURL(createRequire(join(APP, 'package.json')).resolve('vite')).href);
const vite = await createServer({
  root: APP,
  configFile: false,
  logLevel: 'error',
  appType: 'custom',
  server: { middlewareMode: true, watch: null, ws: false },
  optimizeDeps: { noDiscovery: true },
});
try {
  const m = await vite.ssrLoadModule('/src/modele/index.ts');
  const { coder, decoder } = await vite.ssrLoadModule('/src/gen/protocole.ts');
  const faire = (p, ...l) => l.reduce((q, o) => m.appliquer(q, o).projet, p);
  const boutABout = (l) => Buffer.concat(l.map((x) => Buffer.from(coder(x))));
  const regler = (id, valeur, tranche, rang = 0) => ({ op: 'regler', adresse: { tranche, rang, id }, valeur });
  const auMorceau = (id, valeur, rang = 0) => ({ op: 'regler', adresse: m.auMorceau(id, rang), valeur });

  // Aucun plugin ici : ce sont les voix du bras qui s'impriment, à sa place. (Un autre bras qui en veut un ferait échouer le rendu.)
  const sansSynthe = (p) => p.places.reduce((q, tranche) => (q.pistes[tranche].synthe === undefined ? q : faire(q, { op: 'poser_effet', tranche, emplacement: m.SYNTHE, effet: null })), p);
  /** Ce que rend « atelier-moteur --imprimer » de ce bras, rangé comme le fait impressions.svelte.ts. */
  const imprimer = (p, tranche) => {
    const variations = m.variationsDuBras(p, tranche);
    const vers = join(ou, 'boucles.trames');
    const r = spawnSync(
      join(MAC, 'build', 'moteur', 'atelier-moteur'),
      ['--imprimer', '-', vers, '--tranche', tranche, '--impulsions', m.impulsionsDuBras(p, tranche), '--variations', variations.join(',')].map(String),
      { input: boutABout(m.compiler(m.projetAImprimer(sansSynthe(p), tranche))) },
    );
    if (r.status !== 0) throw new Error(`imprimer ${tranche} : ${r.stderr}`);
    const o = readFileSync(vers);
    const boucles = [];
    for (let i = 0; i < o.length; ) {
      const n = o.readUInt32LE(i);
      const { variation, impulsions, trames, tete, gain, octets } = decoder(new Uint8Array(o.subarray(i + 4, i + 4 + n)));
      boucles.push({ variation, impulsions, trames, tete, gain, octets: m.versBase64(octets) });
      i += 4 + n;
    }
    return { cle: m.empreinteDuBras(p, tranche), ecrit: m.ecritDuBras(p, tranche), boucles };
  };
  /** Tel que l'app d'un téléphone le dit au moteur. */
  const trames = (p) => boutABout([{ type: 'projet_debut' }, ...m.compiler(p, m.SANS_PLUGIN).filter((x) => x.type !== 'projet_debut' && x.type !== 'projet_fin'), { type: 'projet_fin' }]);
  const poser = (nom, p) => {
    writeFileSync(join(ou, `${nom}.atelier`), m.ecrireProjet(p));
    writeFileSync(join(ou, `${nom}.trames`), trames(p));
  };

  const imprime = m.lireProjet(readFileSync(join(VECTEURS, 'projets', 'v8_imprime.atelier'), 'utf8'));
  poser('imprime', imprime);
  const change = faire(imprime, { op: 'poser_pas', tranche: 1, rang: 0, pas: [m.pasDe({})] });
  poser('change', change);
  if (!m.joueSonImpression(imprime, 1, m.SANS_PLUGIN) || m.joueSonImpression(change, 1, m.SANS_PLUGIN)) throw new Error('ce que joue la basse n’est pas ce qu’on croit');

  const entier = trames(imprime);
  const boucle = Buffer.from(imprime.pistes[1].imprime.boucles[0].octets, 'base64');
  const la = entier.indexOf(boucle);
  if (la < 0) throw new Error('la boucle n’est pas dans ce qu’on dit au moteur');
  const abime = Buffer.from(entier);
  // Au milieu, sans toucher aux en-têtes : c'est au décodeur de s'en apercevoir. Et un en-tête faux : ce n'en est plus.
  for (let i = la + 4000; i < la + 4064; i++) if (abime[i] !== 0xff && abime[i + 1] !== 0xf1) abime[i] ^= 0x5a;
  writeFileSync(join(ou, 'abime.trames'), abime);
  const faux = Buffer.from(entier);
  faux.fill(0x41, la, la + boucle.length);
  writeFileSync(join(ou, 'pas-une-boucle.trames'), faux);

  const demo = m.importerProjet(JSON.parse(readFileSync(join(VECTEURS, 'import', 'demo.json'), 'utf8')), new Uint8Array(readFileSync(join(VECTEURS, 'import', 'demo.sds'))));
  writeFileSync(join(ou, 'demo.trames'), trames(demo));

  // Huit bras. Le tempo fait la longueur des boucles (deux accords de quatre temps) : celle qui remplit 6 Mo. Des bras
  // clairsemés, que l'AAC serre deux fois plus qu'un bras plein : deux fois plus de secondes, donc de mémoire, dans le même poids.
  let p = m.lireProjet(readFileSync(join(VECTEURS, 'projets', 'v2_huit.atelier'), 'utf8'));
  p = faire(p, auMorceau('morceau.nb_accords', 2), auMorceau('accord.duree', 4, 0), auMorceau('accord.duree', 4, 1), auMorceau('morceau.tempo', Number(process.env.TEMPO ?? 47)));
  while (m.valeurDe(p, m.auMorceau('morceau.nb_scenes')) < 4) p = faire(p, { op: 'inserer_scene', rang: 1, scene: { nom: '', reglages: {} } });
  const bras = p.places.filter((t) => t !== 4);
  const NOMS = ['accords', 'basse', 'arpege', 'melodie', '', '', '', '', 'piste6', 'piste7', 'piste8'];
  for (const t of bras) {
    p = faire(
      p,
      regler('piste.cote', 1, t),
      regler('motif.longueur', 16, t),
      { op: 'poser_effet', tranche: t, emplacement: m.SYNTHE, effet: { sorte: 'plugin', reglages: {}, plugin: { id: '54414B4F455353414953594E00000001', nom: 'Essai Synth', editeur: 'TakoTakt', etat: 'QUJD' } } },
      { op: 'poser_pas', tranche: t, rang: 0, pas: Array.from({ length: 64 }, (_, i) => m.pasDe({ 'pas.actif': (i + t) % (2 + (i >> 4)) === 0 ? 1 : 0 })) },
      ...[0, 1, 2, 3].flatMap((k) => [auMorceau(`scene.${NOMS[t]}`, 1, k), auMorceau(`scene.variation_${NOMS[t]}`, k + 1, k)]),
    );
  }
  for (const t of bras) p = faire(p, { op: 'imprimer', tranche: t, imprime: imprimer(p, t) });
  poser('plein', p);
  const poids = m.poidsDesImpressions(p);
  const secondes = bras.reduce((n, t) => n + p.pistes[t].imprime.boucles.reduce((s, b) => s + b.trames / 48000, 0), 0);
  console.log(`plein : ${bras.length} bras imprimés, ${secondes.toFixed(0)} s de boucles, ${(poids / 1e6).toFixed(2)} Mo sur ${(m.ETATS_MAX / 1e6).toFixed(2)}, le fichier en fait ${(m.ecrireProjet(p).length / 1e6).toFixed(2)}`);
} finally {
  await vite.close();
}
