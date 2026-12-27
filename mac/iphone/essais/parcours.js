// Le parcours du simulateur (iphone.sh --simulateur) : le corps d'une fonction asynchrone, lancée dans la page une fois
// l'interface dessinée. Ce qu'il reçoit (tour, page, dire, moteur, tomber) : Atelier/Essai.swift. Ce qu'il lève est un échec.
//
//   premier lancement   la démo que l'app a posée dans son dossier s'ouvre, se lit, et la position avance
//   second lancement    le morceau revient ; l'app passe derrière et revient ; la page tombe et se relève seule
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

const recus = { lots: 0, messages: 0 };
let position = null;
let crete = -Infinity;
pont.moteur.recevoir((lot) => {
  recus.lots++;
  recus.messages += lot.length;
  for (const m of lot) {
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
if (tour === 1) return;

// Derrière, puis devant.
const moments = [];
const { dire: vraie } = window.coque;
window.coque.dire = (nouvelle) => {
  if (nouvelle.quoi === 'vie') moments.push(nouvelle.moment);
  vraie(nouvelle);
};
dire('derrière ?');
await quand("l'app revient devant", () => moments.includes('devant'));
if (moments.join() !== 'derriere,devant') throw new Error(`la vie de l'app : ${moments.join()}`);
if ((await pont.moteur.etat()).etat !== 'pret') throw new Error('le moteur ne répond plus au retour');
dire(`la vie de l'app : ${moments.join(', ')}`);
await avancer(2);

// iOS reprend la page : la suivante recommence ce parcours, et le finit.
dire('la page tombe');
await tomber();
