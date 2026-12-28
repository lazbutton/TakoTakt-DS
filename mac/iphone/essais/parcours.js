// Le parcours du simulateur (iphone.sh --simulateur) : le corps d'une fonction asynchrone, lancée dans la page une fois
// l'interface dessinée. Ce qu'il reçoit (tour, page, dire, moteur, tomber) : Atelier/Essai.swift. Ce qu'il lève est un échec.
//
//   premier lancement   la démo que l'app a posée dans son dossier s'ouvre, se lit, et la position avance ; un morceau
//                       posé dans le dossier s'ouvre par « Ouvrir avec » ; un export y arrive, et la feuille de partage
//                       s'ouvre (S411)
//   second lancement    le morceau revient ; une note s'y pose ; l'app passe derrière, et le morceau s'enregistre tout
//                       seul ; elle revient ; la page tombe, se relève seule, et la note y est (S411)
//
// « … ? » demande quelque chose à iphone.sh. Rien ne se compte à l'horloge : la machine est partagée, et chargée. La
// position se compare aux trames que le moteur a calculées.
const attendre = (ms) => new Promise((ok) => setTimeout(ok, ms));
const quand = async (quoi, fait) => {
  for (let i = 0; i < 400; i++) {
    const r = await fait();
    if (r) return r;
    await attendre(50);
  }
  throw new Error(`jamais : ${quoi}`);
};
const n = (x) => x.toFixed(1).replace('.', ',');
const pont = window.atelier;

const etat = await quand('le moteur répond', async () => {
  const e = await pont.moteur.etat();
  return e.etat === 'pret' && e;
});
const [recent] = await pont.fichiers.recents();
if (recent === undefined) throw new Error('aucun morceau dans le dossier');
await quand(`« ${recent.nom} » à l'écran`, () => document.body.innerText.includes(recent.nom));
dire(`${page === 1 ? 'ouverte' : 'relevée'} : ${recent.chemin}, moteur ${etat.version}, ${etat.reglages} réglages, ${(await moteur()).modules} modules`);
const allumes = () => document.querySelectorAll('.pads .pad.allume').length;
// La page d'avant est tombée après avoir enregistré en passant derrière : ce qu'elle avait écrit est là (S411).
const attendu = localStorage.getItem('essai.attendu');
if (page === 2 && attendu !== null) {
  localStorage.removeItem('essai.attendu');
  const { texte, notes } = JSON.parse(attendu);
  const lu = await pont.fichiers.regarder(recent.chemin);
  if (!lu.ok || lu.texte !== texte) throw new Error('le morceau relevé n’est pas celui qui s’était enregistré');
  await quand('la note posée avant la chute', () => allumes() === notes);
  dire(`retrouvé après la chute : ${notes} notes à l'écran, celle posée avant de passer derrière y est`);
}

const recus = { lots: 0, messages: 0 };
let position = null;
let crete = -Infinity;
const exports = [];
pont.moteur.recevoir((lot) => {
  recus.lots++;
  recus.messages += lot.length;
  for (const m of lot) {
    if (m.type === 'export_fini') exports.push(m);
    if (m.type === 'position') position = m;
    if (m.type === 'niveaux') crete = Math.max(crete, m.vraie_crete);
  }
});

/** La position avance avec les trames du moteur, « secondes » de musique durant. */
async function avancer(secondes) {
  const [debut, avant, deja] = [position, await moteur(), { ...recus }];
  const jouees = (e) => ((e.appels - avant.appels) * e.bloc) / e.frequence;
  const apres = await quand('le moteur calcule', async () => {
    const e = await moteur();
    return jouees(e) >= secondes && e;
  });
  const s = jouees(apres);
  const [pas, attendus] = [position.pas_morceau - debut.pas_morceau, (s * position.tempo * 4) / 60];
  // Un pas dure 0,12 s : deux, c'est le voyage des deux mesures.
  if (position.lecture !== 1 || Math.abs(pas - attendus) > 2) {
    throw new Error(`la position ne suit pas : ${n(pas)} pas, ${n(attendus)} attendus`);
  }
  if (!(crete > -60)) throw new Error(`rien ne sonne : crête ${crete}`);
  dire(
    `la position avance : ${n(pas)} pas pour ${n(s)} s de musique (${n(attendus)} attendus), ` +
      `${recus.messages - deja.messages} messages en ${recus.lots - deja.lots} lots, crête ${n(crete)} dB, sortie à ${apres.frequence} Hz par ${apres.bloc}, ${apres.decrochages} décrochages`,
  );
}

window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true }));
await quand('la lecture part', () => position?.lecture === 1);
await avancer(page === 1 ? 5 : 2);
if (page === 2) return;

const { scrollWidth, scrollHeight } = document.scrollingElement;
dire(`la page : ${innerWidth} × ${innerHeight}, ${scrollWidth} × ${scrollHeight} de contenu, ${screen.orientation?.type ?? ''}`);
if (tour === 2 && innerWidth < innerHeight) throw new Error('pas couchée');
dire('capture ?');
await attendre(3000);
if (tour === 1) {
  // Un morceau posé dans le dossier de l'app, comme on le ferait dans Fichiers, puis touché : « Ouvrir avec ».
  dire('fichier ?');
  await quand('le morceau posé dans le dossier', async () => (await pont.fichiers.recents()).some((r) => r.chemin === 'Posé.atelier'));
  // Ce que la page fait du fichier donné : sa sorte, puis ce qu'elle en lit.
  const suivi = [];
  for (const quoi of ['prendreRecu', 'lireRecu']) {
    const vraie = pont.fichiers[quoi];
    pont.fichiers[quoi] = async () => {
      const r = await vraie();
      suivi.push(`${quoi} : ${r === null || typeof r === 'string' ? r : r.ok ? `${r.sorte} ${r.chemin}` : `${r.raison} ${r.detail}`}`);
      return r;
    };
  }
  await ouvrirAvec('Posé.atelier');
  await quand('« Posé » à l’écran', () => document.body.innerText.normalize('NFC').includes('Posé')).catch((e) => {
    throw new Error(`${e.message} (${suivi.join(' ; ') || 'la page n’a rien pris'})`);
  });
  const morceaux = (await pont.fichiers.recents()).map((r) => r.chemin);
  if (morceaux[0] !== 'Posé.atelier' || morceaux.length !== 2) throw new Error(`le dossier : ${morceaux.join(', ')}`);
  dire(`ouvert avec : Posé.atelier, sur place (le dossier : ${morceaux.join(', ')})`);
  await quand('le moteur a le morceau', () => position?.lecture === 0);

  // Un export : le moteur l'écrit dans le dossier de l'app, puis la feuille de partage s'ouvre.
  const parti = await pont.fichiers.exporter({ nom: 'Posé', quoi: 0, format: 0, frequence: 48000, mesures: 1 });
  if (!parti.ok) throw new Error(`l'export ne part pas : ${parti.raison} ${parti.detail}`);
  const [fini] = await quand('la fin de l’export', () => exports.length > 0 && exports);
  if (fini.ok !== 1 || fini.chemin !== parti.chemin) throw new Error(`l'export : ${JSON.stringify(fini)}`);
  dire(`exporté : ${fini.chemin}`);
  await attendre(2000);
  dire('capture export ?');
  await attendre(3000);
  return;
}

// Une note de plus : le morceau a changé, et n'est pas encore écrit.
const ecrits = [];
const { enregistrer } = pont.fichiers;
pont.fichiers.enregistrer = async (chemin, texte) => {
  const r = await enregistrer(chemin, texte);
  ecrits.push({ quand: Date.now(), texte });
  return r;
};
const avant = allumes();
document.querySelector('.pads .pad:not(.allume)').click();
// Dans une piste d'accords, tout l'accord s'allume.
const notes = await quand('une note de plus', () => allumes() > avant && allumes());

// Derrière, puis devant.
const moments = [];
const heures = {};
const { dire: vraie } = window.coque;
window.coque.dire = (nouvelle) => {
  if (nouvelle.quoi === 'vie') {
    moments.push(nouvelle.moment);
    heures[nouvelle.moment] = Date.now();
  }
  vraie(nouvelle);
};
dire('derrière ?');
await quand("l'app revient devant", () => moments.includes('devant'));
if (moments.join() !== 'derriere,devant') throw new Error(`la vie de l'app : ${moments.join()}`);
if ((await pont.moteur.etat()).etat !== 'pret') throw new Error('le moteur ne répond plus au retour');
dire(`la vie de l'app : ${moments.join(', ')}`);
// Derrière, le morceau s'est enregistré tout seul : ce qui est dans le dossier porte la note.
const [ecrit] = await quand('le morceau enregistré en passant derrière', () => ecrits.length > 0 && ecrits);
const garde = await pont.fichiers.regarder(recent.chemin);
if (!garde.ok || garde.texte !== ecrit.texte) throw new Error('le dossier ne porte pas le morceau enregistré');
dire(
  `enregistré tout seul ${ecrit.quand - heures.derriere} ms après « derrière », ` +
    `${ecrit.quand <= heures.devant ? 'avant' : 'APRÈS'} le retour devant (${heures.devant - heures.derriere} ms derrière)`,
);
localStorage.setItem('essai.attendu', JSON.stringify({ texte: ecrit.texte, notes }));
await avancer(2);

// iOS reprend la page : la suivante recommence ce parcours, et le finit.
dire('la page tombe');
await tomber();
