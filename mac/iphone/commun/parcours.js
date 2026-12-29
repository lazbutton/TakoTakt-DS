// Le dossier que les appareils partagent (S651), dans le simulateur (essayer.sh --simulateur) : le corps d'une fonction
// asynchrone lancée dans la page (Atelier/Essai.swift). Un morceau écrit par le Mac s'ouvre, se change et revient ; changé par
// le Mac pendant qu'on était ailleurs, il se relit ; changé des deux côtés, les deux restent. Chaque « photographier » attend
// une capture, puis ce que le Mac fait à ce moment-là (mac.mjs). Second lancement : l'app se souvient du dossier.
const attendre = (ms) => new Promise((ok) => setTimeout(ok, ms));
const quand = async (quoi, fait) => {
  for (let i = 0; i < 600; i++) {
    const r = await fait();
    if (r) return r;
    await attendre(50);
  }
  throw new Error(`jamais : ${quoi}`);
};
const egal = (quoi, a, b) => {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${quoi} : ${JSON.stringify(a)}, pas ${JSON.stringify(b)}`);
};
await quand('les bras', () => window.brasCouche !== undefined);
window.brasCouche.montrer('etabli');
orienter('gauche');
await quand('l’établi', () => window.etabliOuvert !== undefined);
const { atelier, etabli } = window.etabliOuvert;
const { morceaux } = window.atelier;
await quand('un morceau ouvert', () => atelier.places.length > 0);
const TEMPO = { tranche: 255, rang: 0, id: 'morceau.tempo' };
const tempo = () => atelier.valeur(TEMPO);
const chemins = async () => (await morceaux.lister()).map((r) => r.chemin).sort();
// La démo que l'app pose à son premier lancement : le seul morceau de son dossier à elle.
const DEMO = 'Démo.atelier';

egal('le dossier choisi', await morceaux.commun.ou(), { nom: 'TakoTakt', perdu: false });
if (tour === 2) {
  // Rien ne lui a redit le dossier : le signet gardé suffit ; et le dernier morceau, celui du dossier commun, s'est rouvert.
  dire(`second lancement : « ${atelier.titre} » rouvert, ${atelier.fichier?.chemin}, tempo ${tempo()}`);
  egal('le morceau rouvert', [atelier.fichier?.chemin.startsWith('commun/'), tempo()], [true, 130]);
  await morceaux.commun.oublier();
  egal('oublié, ses morceaux sortent', await chemins(), [DEMO]);
  return;
}

dire(`dans les deux dossiers : ${(await chemins()).join(', ')}`);
egal('la liste', await chemins(), [DEMO, 'commun/Low tide.atelier']);
await atelier.rouvrir('commun/Low tide.atelier');
egal('ouvert', [atelier.titre, tempo()], ['Low tide', 101]);
dire('le morceau du Mac est ouvert, tempo 101');
atelier.regler(TEMPO, 118);
await atelier.enregistrer();
egal('enregistré', [atelier.modifie, atelier.fichier.chemin], [false, 'commun/Low tide.atelier']);
etabli.aller('song');
await attendre(1500);
// Le Mac lit 118, et y met 90 à son tour ; puis on quitte l'app, et on y revient.
await photographier('ouvert');
await quand('le changement du Mac', () => tempo() === 90);
egal('relu', [atelier.titre, atelier.modifie, await chemins()], ['Low tide', false, [DEMO, 'commun/Low tide.atelier']]);
dire('changé par le Mac : relu au retour, tempo 90');

atelier.regler(TEMPO, 130);
// Le Mac y met 95 sans qu'on ait enregistré.
await photographier('deux');
await atelier.enregistrer();
dire(`changé des deux côtés : le nôtre est « ${atelier.titre} »`);
if (!/^Low tide \(.+\)$/.test(atelier.titre)) throw new Error(`le second se nomme ${atelier.titre}`);
egal('les deux restent', (await chemins()).length, 3);
await attendre(1500);
// Le Mac lit les deux.
await photographier('fin');
