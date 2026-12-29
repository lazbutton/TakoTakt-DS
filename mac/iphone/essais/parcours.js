// Le parcours du simulateur (iphone.sh --simulateur) : le corps d'une fonction asynchrone, lancée dans la page une fois
// l'interface dessinée. Ce qu'il reçoit (tour, page, dire, moteur, tomber) : Atelier/Essai.swift. Ce qu'il lève est un échec.
//
//   premier lancement   la démo que l'app a posée dans son dossier s'ouvre, se lit, et la position avance ; un morceau
//                       posé dans le dossier s'ouvre par « Ouvrir avec » ; un export y arrive, et la feuille de partage
//                       s'ouvre (S411)
//   second lancement    le morceau revient ; son tempo change ; l'app passe derrière, et le morceau s'enregistre tout
//                       seul ; elle revient ; la page tombe, se relève seule, et le moteur joue au tempo changé (S411) ;
//                       puis on change de piste et de section, et l'app est tuée derrière
//   troisième lancement elle repart sur ce morceau, cette piste, cette section ; un appel arrête la lecture, et sa fin ne la
//                       rend pas ; derrière, la partie qu'on tient tourne encore ; l'écran verrouillé l'arrête, le moteur
//                       s'endort, l'écran verrouillé la relance ; si iOS reprend la page derrière, la musique continue,
//                       et la page ne se relève qu'au retour (S452)
//
// Debout, la page est celle des bras (app/src/interface/bras/) ; couché, le spectacle (bras/spectacle/), ou l'établi si l'on
// choisit TOOLS dans VIEW (ici, window.brasCouche.montrer). Ce qu'elles savent se lit dans window.brasOuverts, spectacleOuvert et
// etabliOuvert : c'est le même atelier. Le premier lancement reste debout, le deuxième se couche en route, le troisième se
// couche pour LOOP, à l'établi. Ce qui change le morceau ici est un réglage, écrit comme le fait une molette.
//
// « … ? » demande quelque chose à iphone.sh. Rien ne se compte à l'horloge : la machine est partagée, et chargée. La
// position se compare aux trames que le moteur a calculées.
const attendre = (ms) => new Promise((ok) => setTimeout(ok, ms));
/** « tours » : de cinquante millisecondes. Ce qu'on demande à iphone.sh passe par simctl, qui prend parfois vingt secondes sur
 * une machine chargée : DEHORS. */
const DEHORS = 1200;
const quand = async (quoi, fait, tours = 400) => {
  for (let i = 0; i < tours; i++) {
    const r = await fait();
    if (r) return r;
    await attendre(50);
  }
  throw new Error(`jamais : ${quoi}`);
};
const n = (x) => x.toFixed(1).replace('.', ',');
const pont = window.atelier;
const { atelier, etabli, magasin } = await quand('une interface', () => window.brasOuverts ?? window.spectacleOuvert ?? window.etabliOuvert);
/** Le nom du morceau ouvert, en lettres composées : iOS rend volontiers « é » en deux caractères. */
const titre = () => atelier.titre.normalize('NFC');

const etat = await quand('le moteur répond', async () => {
  const e = await pont.moteur.etat();
  return e.etat === 'pret' && e;
});
// Le deuxième lancement se couche en route (Essai.swift) : le spectacle prend la place des bras, personne n'ayant choisi l'établi.
// Au retour de derrière, l'app se redresse : l'appareil simulé, lui, est resté debout.
if (tour === 2 && page === 1) await quand('couchée, et le spectacle', () => innerWidth > innerHeight && window.spectacleOuvert !== undefined && window.brasOuverts === undefined);
const [recent] = await pont.fichiers.recents();
if (recent === undefined) throw new Error('aucun morceau dans le dossier');
await quand(`« ${recent.nom} » ouvert`, () => titre() === recent.nom && atelier.places.length > 0);
dire(`${page === 1 ? 'ouverte' : 'relevée'} : ${recent.chemin}, moteur ${etat.version}, ${etat.reglages} réglages, ${(await moteur()).modules} modules`);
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

// La page d'avant est tombée après avoir enregistré en passant derrière : ce qu'elle avait écrit est là (S411).
const attendu = localStorage.getItem('essai.attendu');
if (page === 2 && attendu !== null) {
  localStorage.removeItem('essai.attendu');
  const { texte, tempo } = JSON.parse(attendu);
  const lu = await pont.fichiers.regarder(recent.chemin);
  if (!lu.ok || lu.texte !== texte) throw new Error('le morceau relevé n’est pas celui qui s’était enregistré');
  // Le moteur neuf le dit lui-même : c'est ce morceau-là qu'on lui a redonné. (À l'arrêt il ne redit pas sa position :
  // on lit la dernière que la page a reçue.)
  const dit = () => magasin.position?.tempo;
  await quand('le tempo retrouvé', () => dit() === tempo).catch((e) => {
    throw new Error(`${e.message} : le moteur joue à ${dit()}, le morceau enregistré disait ${tempo}`);
  });
  dire(`retrouvé après la chute : le moteur joue à ${n(tempo)}, le tempo changé avant de passer derrière`);
}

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

const espace = () => window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true }));

if (tour === 3 && page === 2) {
  // La page d'avant est tombée pendant que l'app jouait derrière (S452).
  const vu = await derriere();
  for (const l of vu) dire(`  ${l}`);
  const attendus = [
    /^la page tombée : lecture 1, dort 0, ouverte 1, avance, affiche 1$/,
    /^une seconde et demie après : lecture 1, dort 0, ouverte 1, avance, affiche 1$/,
    /^la page attend le retour$/,
  ];
  if (vu.length !== attendus.length || !attendus.every((a, i) => a.test(vu[i]))) throw new Error('la page tombée derrière, autre chose que prévu');
  await quand('un moteur neuf, arrêté', async () => (await moteur()).lecture === 0);
  dire(`relevée au retour, sur « ${titre()} », le moteur neuf arrêté`);
  return;
}
if (tour === 3) {
  // Tuée derrière, elle repart où elle était (S452).
  const laisse = JSON.parse(localStorage.getItem('essai.laisse'));
  const ici = { chemin: recent.chemin, piste: atelier.piste, section: etabli.section, tempo: atelier.valeur({ tranche: 255, rang: 0, id: 'morceau.tempo' }) };
  if (JSON.stringify(ici) !== JSON.stringify(laisse)) throw new Error(`repartie ailleurs : ${JSON.stringify(ici)}, laissée à ${JSON.stringify(laisse)}`);
  dire(`tuée derrière, elle repart où elle était : ${ici.chemin}, la piste ${ici.piste + 1}, ${ici.section}, tempo ${n(ici.tempo)}`);
  dire('capture ?');
  await attendre(1500);

  // Un appel : la lecture s'arrête, et ne repart que sur un geste.
  espace();
  await quand('la lecture part', () => position?.lecture === 1);
  await appel(true);
  await quand('l’appel arrête la lecture', () => position?.lecture === 0);
  await quand('la sortie fermée', async () => (await moteur()).ouverte === 0);
  await appel(false);
  await attendre(1500);
  const apres = await moteur();
  if (apres.ouverte !== 0 || apres.lecture !== 0 || position.lecture !== 0) throw new Error(`l'appel fini, elle est repartie seule : ${JSON.stringify(apres)}`);
  dire('un appel : la lecture s’arrête, et sa fin ne la rend pas');

  // LOOP, puis derrière : le moteur tient la partie, l'écran verrouillé l'arrête et la relance. LOOP est à l'établi : on se couche.
  window.brasCouche.montrer('etabli');
  orienter('gauche');
  await quand('couchée pour LOOP', () => window.etabliOuvert !== undefined && innerWidth > innerHeight);
  etabli.aller('compose');
  etabli.amener('compose', 0);
  atelier.regler({ tranche: 255, rang: 0, id: 'scene.cycle' }, 1);
  atelier.lireLeMorceau(0);
  await quand('le morceau lu', () => atelier.deroule?.lecture === 1);
  (await quand('LOOP', () => [...document.querySelectorAll('button')].find((b) => b.getAttribute('aria-label') === 'Loop this part'))).click();
  await attendre(300);
  const scenes = new Set();
  let entendus = 0;
  pont.moteur.recevoir((lot) => {
    entendus++;
    for (const m of lot) if (m.type === 'deroule') scenes.add(m.scene);
  });
  await verrouiller();
  dire('verrouillé ?');
  await quand("l'app derrière", () => document.visibilityState === 'hidden', DEHORS);
  const parti = entendus;
  await quand("l'app revient devant", () => document.visibilityState === 'visible', DEHORS);
  const vu = await derriere();
  for (const l of vu) dire(`  ${l}`);
  const attendus = [
    /^derrière : lecture 1, dort 0, ouverte 1, avance, affiche 1$/,
    /^une seconde après : lecture 1, dort 0, ouverte 1, avance, affiche 1$/,
    /^arrêté de l'écran verrouillé : lecture 0, dort 1, ouverte 0, (avance|arrêté), affiche 0$/,
    /^une demi-seconde après : lecture 0, dort 1, ouverte 0, arrêté, affiche 0$/,
    /^relancé de l'écran verrouillé : lecture 1, dort 0, ouverte 1, avance, affiche 1$/,
  ];
  if (vu.length !== attendus.length || !attendus.every((a, i) => a.test(vu[i]))) throw new Error('derrière, autre chose que prévu');
  await quand('la position revient', () => position?.lecture === 1);
  await avancer(2);
  if (scenes.size !== 1 || !scenes.has(0)) throw new Error(`LOOP a lâché sa partie : ${[...scenes].join()}`);
  dire(`revenue devant, elle joue encore, sur la même partie ; la page a entendu ${entendus - parti} lots depuis`);
  // La page tombera derrière : la suivante finira.
  dire('tombée derrière ?');
  await tomberDerriere();
}

espace();
await quand('la lecture part', () => position?.lecture === 1);
await avancer(page === 1 ? 5 : 2);
if (page === 2) {
  // La suite est au troisième lancement : on laisse l'app ailleurs qu'à l'ouverture, et iphone.sh la tue derrière (S452).
  espace();
  await quand('la lecture s’arrête', () => position?.lecture === 0);
  atelier.choisirPiste(atelier.places[2]);
  etabli.aller('mix');
  await attendre(300);
  const la = { chemin: recent.chemin, piste: atelier.piste, section: etabli.section, tempo: atelier.valeur({ tranche: 255, rang: 0, id: 'morceau.tempo' }) };
  localStorage.setItem('essai.laisse', JSON.stringify(la));
  return;
}

const { scrollWidth, scrollHeight } = document.scrollingElement;
dire(`la page : ${innerWidth} × ${innerHeight}, ${scrollWidth} × ${scrollHeight} de contenu, ${screen.orientation?.type ?? ''}`);
if (tour === 1 && (innerWidth > innerHeight || window.brasOuverts === undefined)) throw new Error('pas debout, ou pas les bras');
// Le spectacle, pendant que le morceau joue : combien d'images il fait, vue par vue. Il se dit, il ne juge pas : la machine est
// partagée, et ce n'est pas la puce d'un téléphone.
if (tour === 2 && window.spectacleOuvert !== undefined) {
  const { couche } = window.spectacleOuvert;
  const avant = couche.vue;
  for (const vue of ['vue-platines', 'vue-danse', avant]) {
    couche.choisir(vue);
    if (couche.vue !== vue) throw new Error(`pas de vue ${vue}`);
    await attendre(300);
    const images = [];
    await new Promise((fini) => {
      const une = (t) => (images.push(t), images.length > 1 && t - images[0] >= 2000 ? fini() : requestAnimationFrame(une));
      requestAnimationFrame(une);
    });
    const ecarts = images.slice(1).map((t, i) => t - images[i]);
    dire(`${vue} : ${n((ecarts.length * 1000) / (images.at(-1) - images[0]))} images par seconde, ${ecarts.filter((e) => e > 25).length} en retard, la pire à ${n(Math.max(...ecarts))} ms`);
  }
}
dire('capture ?');
await attendre(3000);
if (tour === 1) {
  // Un morceau posé dans le dossier de l'app, comme on le ferait dans Fichiers, puis touché : « Ouvrir avec ».
  dire('fichier ?');
  await quand('le morceau posé dans le dossier', async () => (await pont.fichiers.recents()).some((r) => r.chemin === 'Posé.atelier'), DEHORS);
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
  await quand('« Posé » ouvert', () => titre() === 'Posé').catch((e) => {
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

// Le tempo, sept battements plus haut : le morceau a changé, et n'est pas encore écrit.
const ecrits = [];
const { enregistrer } = pont.fichiers;
pont.fichiers.enregistrer = async (chemin, texte) => {
  const r = await enregistrer(chemin, texte);
  ecrits.push({ quand: Date.now(), texte });
  return r;
};
const tempo = position.tempo + 7;
atelier.regler({ tranche: 255, rang: 0, id: 'morceau.tempo' }, tempo);
await quand('le tempo changé', () => position.tempo === tempo && atelier.modifie);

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
await quand("l'app revient devant", () => moments.includes('devant'), DEHORS);
if (moments.join() !== 'derriere,devant') throw new Error(`la vie de l'app : ${moments.join()}`);
if ((await pont.moteur.etat()).etat !== 'pret') throw new Error('le moteur ne répond plus au retour');
dire(`la vie de l'app : ${moments.join(', ')}`);
// Derrière, le morceau s'est enregistré tout seul : ce qui est dans le dossier porte le tempo changé.
const [ecrit] = await quand('le morceau enregistré en passant derrière', () => ecrits.length > 0 && ecrits);
const garde = await pont.fichiers.regarder(recent.chemin);
if (!garde.ok || garde.texte !== ecrit.texte) throw new Error('le dossier ne porte pas le morceau enregistré');
dire(
  `enregistré tout seul ${ecrit.quand - heures.derriere} ms après « derrière », ` +
    `${ecrit.quand <= heures.devant ? 'avant' : 'APRÈS'} le retour devant (${heures.devant - heures.derriere} ms derrière)`,
);
localStorage.setItem('essai.attendu', JSON.stringify({ texte: ecrit.texte, tempo }));
await avancer(2);

// iOS reprend la page : la suivante recommence ce parcours, et le finit.
dire('la page tombe');
await tomber();
