# etat : ce que l'interface sait et ce qu'elle peut faire

- `atelier.svelte.ts` : `atelier`, l'app ouverte. C'est par lui que passe un écran (voir plus bas).
- `import.svelte.ts` : `imports`, la liste d'Importer.
- `seul.svelte.ts` : le morceau s'enregistre seul, et se relit quand un autre appareil l'a changé (S650 ; la nouvelle fenêtre du Mac : `../bureau/LISEZMOI.md`, « Les morceaux »). Une écriture passe par `atelier.enregistrer()` ou `ecrireEnPassant()`, jamais par le pont : elles se suivent, et chacune sait la marque qu'a laissée celle d'avant.
- `recus.ts` : le fichier que macOS donne à l'app, un double-clic dans le Finder (voir « Un fichier du Finder »).
- `departs.ts` : les sons d'un morceau neuf, lus et donnés au modèle (`projetVide()`, `projetNeufDe(depart)`). `laisse.svelte.ts` : où l'on a laissé le dernier morceau, pour le lancement suivant (S210, `feuilles/depart/LISEZMOI.md`).
- `accords.ts` : le nom d'un accord, ses notes, celui qui joue à un pas du morceau, comme la DS (un essai compare aux noms écrits par son code).
- `suite.svelte.ts` : la suite d'accords de la section qu'on entend, et d'où elle se compte (`ouSuite`) ; celle qui jouait à une place passée, pour une prise (`ouSuiteA`), ou gardée avec une note jusqu'après l'arrêt (`ouDansCetteLecture`, `NotePrise.ou`) : la section est retenue par son numéro (`atelier.numerosDesScenes`), pas par son rang, et la note la suit si on la déplace ; le morceau donné à un dessin du Pupitre (`surLaSection`). Ce qui lit un accord ou un pas à la place de la lecture passe par là. Les lois : `modele/suites.ts`.
- `vues.ts` : ce qu'on montre d'un projet : le motif en miniature, le nom d'un son, la tonalité, qui s'entend.
- `claviers.svelte.ts` : `atelier.claviers`, les claviers MIDI (voir plus bas). `prises.svelte.ts` et `capture.ts` : ce qu'on vient de jouer, et comment il se pose dans les pas.
- `regards.svelte.ts`, `regarder.svelte.ts` : ce que les écrans font calculer au moteur (voir « Regarder le moteur »). `garder.ts` : un état d'écran gardé avec le projet.
- `modes.svelte.ts` : `modes`, où l'on est dans la fenêtre à deux modes (S100) : le mode (Compo, Live), le tiroir déplié, la taille de la fenêtre et sa mise en page (`modes.taille`), « Voir », et « Expert » (`modes.expert`, S200 : ce que le plan « au plus simple » sort de l'écran y revient ; à l'app, jamais au morceau ; `basculerExpert()` l'annonce, `mettreExpert(oui)` non). Il s'ajoute à `lieux`, qui garde la feuille, le pas tenu, la mesure et l'accord. Le mode d'emploi : `../modes/LISEZMOI.md`.
- `jeu.svelte.ts` : les notes et les fûts tenus à la main. `niveaux.svelte.ts` : les niveaux qui redescendent doucement.

- `magasin.svelte.ts` : `magasin`, que `entree.ts` branche sur `window.atelier`. Des `$state` à lire (`moteur`, `position`, `niveaux`, `voix`, `charge`, `sondes`, `spectres`, `jouent`, `baisses`, `modulations`, `sorties`, `exportAvance`, `exportFini`, `erreur`), `envoyer(...messages)`, `relancer()`.
- Les pistes d'après le général (tranches 8 à 10) arrivent par des messages à part : `magasin.niveauxSuite`, `voixSuite`, `jouentSuite`, `spectresSuite`, chacun avec `premiere`, la tranche de son premier élément. Un écran n'a pas à les lire : `atelier.niveaux.tranches`, `atelier.entendues`, `parLaScene` et `atelier.regards.spectre` les ont déjà, rangés par tranche. `baisses_suite`, elle, est remise à sa place dans `magasin.baisses`.
- `magasin.variations` (S510) : la variation que joue chaque piste et celle qui l'attend, les tranches 0 à 4 puis 8 à 10 ; `null` : chacune joue la première, rien n'attend.
- `atelier.lancerLaCase(tranche, quoi)` : une case de scène pour cette seule piste, une lettre (0 à 3), `'rien'`, ou `null` (ce que dit sa scène) ; mêmes règles et même attente que `lancerVariation`, et une lettre fait entrer une piste que sa scène tait. `atelier.caseEnAttente(tranche)` : `{ quoi, mesure }`, ou `null` si aucune n'attend (`magasin.cases`). Partie, `atelier.quiJouent` dit vrai.
- `attraper.ts` (S511) : `attraperCeQuiVientDePasser(mesures, magasin?, tranche?)`, les 1, 2, 4 ou 8 dernières mesures entières de ce qui joue, demandées au moteur et rassemblées ; une demande à la fois. Ce qu'on en fait : `modele/LISEZMOI.md`, « Une boucle attrapée ».
- `fils.ts` : `magasin.fils`, les fils de calcul restés hors du groupe de travail de la carte (voir plus bas).
- `magasin.suivreEnvois(suite)` : chaque message qui part au moteur, pour qui doit savoir où il en est sans qu'il le dise (les plugins).
- `envois.ts` : ce qui se remplace dans un envoi (`reglage`, `molette`, `ecoute`, `fut_onde_lire`).
- `ondes.svelte.ts` : `ondes`, l'onde d'une frappe d'un fût, rendue par le moteur (S303, voir « L'onde d'un fût »). `fausse-onde.ts` : celle que répondent les deux faux moteurs.
- `faux.ts` : `FauxPont`, un faux `window.atelier` pour essayer un écran sans Electron ni moteur : `new Magasin().brancher(pont)`, `pont.demarrer()`, `pont.avancer()` (un pas de télémétrie), `pont.lots` (ce que l'interface a envoyé).
- `telemetrie-essai.json` : cette télémétrie, écrite d'avance : l'arrêt, puis deux mesures à 124. `essais/app/faux-moteur.ts` rejoue la même.

## Un fichier du Finder

`Reception` (`recus.ts`), que `entree.ts` branche une fois la fenêtre posée, le demande à l'app en arrivant puis chaque fois qu'elle prévient, un à la fois. Un `.atelier` : `atelier.peutPartir()`, la lecture, `atelier.ouvrirLe(lu)`, puis les feuilles se ferment, et l'on est au lieu gardé dans le projet. Un `.sds` : `imports.recevoir(dossier)`, seul dans sa liste à la place du dossier choisi, puis la feuille `importer` ; la question se pose à la reprise. L'ancienne interface passe par le même chemin (`atelier.aller('importer')`). Ce que l'app vérifie avant : `principal/LISEZMOI.md`.

## Un morceau envoyé par la DS

`imports.wifi` dit l'écoute, ce qui arrive et comment a fini le dernier envoi (`EtatWifi` de `pont/api.ts`) ; `imports.source` vaut alors `'wifi'`, et `imports.recus` est la liste de ce qui est venu, relue comme une carte. `imports.ecouterLeWifi(oui)` allume ou éteint, et s'en souvient (`localStorage`, clé `import.wifi`) : au lancement suivant l'app écoute déjà, et Importer s'ouvre sur cet onglet. `Reception` (`recus.ts`) décide de l'écran : un envoi s'annonce sous la barre, puis ouvre Importer sur lui ; pendant qu'un morceau joue, il s'annonce seulement. Avant : `principal/LISEZMOI.md`.

## Depuis un écran

```ts
import { atelier } from '../../etat/atelier.svelte';

const tranche = $derived(atelier.piste);
const adresse = $derived({ tranche, rang: 0, id: 'filtre1.coupure' } as const);
// <Cellule id="filtre1.coupure" valeur={atelier.valeur(adresse)} changer={(v, g) => atelier.regler(adresse, v, g)} />
atelier.faire({ op: 'poser_effet', tranche, emplacement: 2, effet }); // toute opération de modele/
```

- `regler`, `faire`, `annuler`, `refaire` changent le projet, l'envoient au moteur, et disent à l'app qu'il reste à enregistrer. **Ne jamais envoyer un réglage au magasin soi-même** : il ne serait ni dans le projet, ni annulable. `magasin.envoyer` sert à ce qui n'est pas dans le projet : `scene`, `molette`, `ecoute`.
- **Les pistes** : `atelier.places` (la tranche de la place 1, de la place 2…), `placeDe(tranche)` et `trancheDe(place)` (de 1 à 8 ; `null` : rien là), `nomDe(tranche)`, `teinteDe(tranche)`. Un nom ou une teinte de piste se lit là, jamais dans `TRANCHES`. `atelier.piste` est la tranche de la piste choisie : quand elle s'en va (retirée, ou son ajout annulé), celle qui prend sa place est choisie, sinon la dernière, et les claviers suivent. Une tranche sans piste peut être choisie (la fenêtre d'aujourd'hui en montre la rangée, un projet peut n'avoir aucune piste) : elle se lit vide (`pisteVide`), et une opération sur elle lève une `ErreurOperation`. Une piste ajoutée ne se choisit pas seule : `tranchePour(atelier.projet, sorte)`, `faire`, puis `choisirPiste`.
- **Est-ce un kit ?** (S119) `atelier.kit` pour la piste choisie, `atelier.estUnKit(tranche)` pour une autre ; jamais `tranche === BATTERIE`, qui ne parle que de la batterie du `.sds`. Il ne reste à la tranche 4 seule que ce que le contrat lui garde : les fûts d'une scène (`atelier.futsEntendus`, « Garder ici »), Kick à Ride d'un suiveur ou d'une Pompe, le Roulement du live (sans elle, `live.doser` le refuse et le dit), le canal 10.
- `geste` est le numéro que donnent les composants : un même numéro, une seule annulation.
- `atelier.projet` est un `$state.raw` : un nœud qui n'a pas changé reste le même objet (`===`).
- Jouer : `atelier.jeu.jouer(tranche, note, velocite)`, `relacher(note)`, `frapper(tranche, fut, velocite)` (le kit de cette piste). Lire : `basculerLecture()`, `joue`.
- `atelier.entendu` est le projet qu'on entend : pendant une écoute, celui de la carte. `atelier.ecoute !== null` : la position et les niveaux ne sont pas ceux du projet ouvert.
- **Le coupe-continu du général** suit le côté des pistes (`modele/continu.ts`) : `faire` l'allume avec la première qui passe à l'Atelier, le coupe avec la dernière qui revient à la DS, dans la même annulation. `essayer` fait de même, sans rien écrire. Un morceau repris de la DS arrive avec. Un projet ouvert se lit tel qu'il est écrit. Une action sur le côté qui ne passerait pas par `faire` l'oublierait.
- **« DS original »** (S217, `original.svelte.ts`, au menu du morceau) : tant que `original.coche`, le moteur reçoit `aLaConsole` du morceau au lieu du morceau (le côté des cinq pistes et le coupe-continu), et l'export avec lui ; ni le projet, ni l'annulation, ni le fichier n'en savent rien. C'est attaché au morceau ouvert : en ouvrir un autre le décoche. `atelier` parle au moteur du morceau tel qu'il est ; `original.tenir()`, dans un effet de la barre, redit la console après ce qui a pu l'en défaire. Un écran qui lit `piste.cote` montre donc le morceau, pas ce qu'on entend : `original.coche` le dit.
- **Essayer sans écrire** (la sonothèque) : `atelier.essayer(operation)` fait entendre ce que ferait une opération : le moteur la reçoit, ni le projet ni son historique ; `atelier.essai` est le projet essayé, `finirEssai()` rend au moteur le vrai. `faire`, `annuler`, `choisirPiste`, `aller`, `ecouter` et `exporter` le font d'abord. Rien pendant l'écoute d'un projet de la carte. Une feuille des sons le finit aussi en se fermant (son `onDestroy`), et **au démontage d'un écran Svelte rend l'état d'avant ce qui l'a fermé** : après « Choisir », l'essai y paraît encore en cours, et le projet celui d'avant. `finirEssai` lit donc l'essai et le projet hors de Svelte (celui qu'elle tient, celui de l'historique) ; ce qu'on appelle d'un démontage ne décide rien d'après un `$state`.
- Dire quelque chose : `atelier.annoncer(texte, erreur)`. Ce que le moteur refuse (`erreur`) s'annonce de même, par `erreurDuMoteur` : la sortie, un projet de la DS illisible, trop de verrous. Le garde-fou du moteur qui a joué (`son_ecarte`, S49) aussi : `textes/garde.ts`.
- **Ce qu'on entend** : `atelier.entendues` (les pistes, par tranche) et `futsEntendus`, d'après le moteur (`jouent`) : une scène peut couper une piste que le projet laisse jouer, ou l'inverse. `parLaScene(tranche)` dit quand elle contredit le muet. Un bouton Couper, lui, montre `tranche.muet` : il est au projet.
- **Garder un état d'écran avec le projet** (une page, une vue, une voie) : `new Garde('modulation.vue', 0, parmi(2))`, puis `.v` à lire et à écrire ; ou `atelier.ecran[cle]` et `atelier.noterEcran(cle, valeur)`. Il s'enregistre avec le projet, ne s'annule pas, ne le dit pas modifié ; un projet neuf repart du défaut. La clé est « écran.quoi ». Il se relit d'un fichier : toujours le vérifier. Un état qui n'est plus à garder avec le projet (un menu ouvert, le focus) reste un `$state`.
- `atelier.exporter('pistes')` : un WAV par piste, avant le général ; sans rien : le morceau. Son second argument change la demande (`deroule`, `format`, `frequence`, `chemin`, `mesures`) ; il rend vrai si l'export est parti. `atelier.destination(demande)` : où iraient les fichiers (la feuille Exporter).

## Regarder le moteur

`sondes` et `modulations` (d'une piste), `spectres` (de toutes les tranches), le spectre avant et après les effets d’une tranche (`effets`, lu par `spectreDesEffets`) ne se calculent que sur demande. Un écran dit ce qu'il regarde, une fois, à sa création :

```ts
regarder(() => ({ sondes: atelier.piste, spectres: true }));
```

La demande part, suit la piste, se rend quand l'écran s'en va, et se redit à un moteur neuf après le projet. Une seule vaut pour toute l'app : ne jamais envoyer `ecoute` soi-même. Pour lire : `atelier.regards.onde(tranche, etage)`, `.modulations(tranche)`, `.spectre(tranche)`, qui valent `null` tant qu'on ne sait pas, ou pour une autre piste. `jouent` et `baisses` arrivent toujours.

De même (S812) : `mesures`, une tranche dont on veut le niveau après chaque étage de la voix et chaque effet (`.niveaux(tranche)`, en dB) et où en sont les enveloppes (`.enveloppes(tranche)`) ; `charge`, ce que chaque tranche prend de calcul (`.chargeDesTranches`). Ce qu'un export vient d'écrire se lit dans `magasin.exportMesures`, un par fichier, jusqu'à l'export suivant.

## L'onde d'un fût

Une onde vient toujours du moteur (`fut_onde_lire`, `fut_onde`), jamais d'une loi recopiée. On la demande en la lisant, dans un `$derived`, un `$effect` ou le dessin d'une toile : ce qui l'a lue se refait quand elle arrive.

```ts
import { ondes } from '../../etat/ondes.svelte';

const o = $derived(ondes.de(f, fut.reglages, { force: 100, colonnes: 64, ms: 250, place: `pad ${f}` }));
// null : pas encore là. o.points : [bas, haut, bas, haut…] de −127 à 127 ; o.crete, o.duree (ms), o.energie, o.hauteur (Hz)
```

- `reglages` : ceux d'un fût, tels que les tient le projet, ou n'importe quels autres (un son qu'on n'a pas pris). Un verrou de frappe se pose dessus : `{ ...fut.reglages, ...verrous }`. Un même objet se relit sans calcul : garde-le (`$derived`) plutôt que d'en refaire un à chaque image.
- `force` : la vélocité, de 1 à 127 (100 d'office). `couche` : `'corps'`, `'claque'` ou `'bruit'`, seule. `ms` : ce que couvrent les colonnes ; sans lui, tout le son. `colonnes` : 128 d'office, 2 048 au plus.
- **`place`** : à donner dès que les réglages peuvent changer sous le doigt. C'est l'endroit de l'écran, d'un mot : il n'attend qu'une onde à la fois (celle qu'un glissé demande remplace la précédente, ici et dans le moteur), et montre celle d'avant, `juste` à faux, jusqu'à ce que la nouvelle arrive. Deux endroits, deux mots. Sans `place`, chaque demande est rendue.
- Ce qui se demande deux fois n'est calculé qu'une ; les 768 dernières lues sont gardées. Un moteur neuf refait celles qui manquaient.
- Un sample : `ondes` le trouve de lui-même, sur la piste `tranche` (sans elle, la piste choisie), et l'onde se refait quand il change. Rien à lui en dire de plus.

## Les fils de calcul qui ne sont pas prioritaires

`fils_du_son` part une seule fois, à l'ouverture d'une carte, et rien ne part quand tout va bien : `magasin.fils` (`null` : rien à dire) est donc retenu, et effacé ici. Le moteur ne dit pas qu'il ouvre une carte ; ce qui le marque :

- l'app envoie `sortie` : la carte se rouvre, le moteur le redira s'il le faut ;
- `sorties` nomme une autre carte (son id, sa fréquence, son bloc) que celle dont il parlait. Le magasin demande `sorties_lire` dès que `fils_du_son` arrive, pour savoir laquelle ;
- l'erreur « sortie » : elle ne s'est pas ouverte ;
- une minute sans que rien ne sonne (ni `position`, ni `niveaux`, `voix` ou `charge`, ni horloge reçue) : le moteur ferme alors la carte (`REPOS` de `lien/moteur.cpp`, à reporter s'il change), et la rouvre au son suivant sans le dire.

Il est aussi dans le `sessionStorage`, avec le numéro du moteur : une page qui plante est rechargée, et le moteur ne le redirait pas. Rien n'est gardé dans le processus principal ; un `fils_du_son` qui arriverait pendant la seconde où la page se recharge serait perdu.

## Les claviers MIDI et la capture

Le moteur joue les notes d'un clavier sans passer par ici. L'app choisit, montre et retient :

- `atelier.claviers.ports` (les entrées et les sorties, `null` tant que le moteur ne les a pas dites), `horloge` (celle qu'on reçoit), `liens` (les boutons appris), `apprend`.
- `regler(entree, { active, vers, horloge })` : `vers` est la tranche d'une piste, `VERS.canal` ou `VERS.choisie`. `choisirSortie(id)` : où part l'horloge du morceau.
- `apprendre(macro)` : le prochain bouton qui tourne mène cette macro (0 à 7), sur la piste que joue son clavier ; `apprendre(null)` renonce, `delier(macro)` oublie. Un tour de bouton fait une annulation.
- **Un bras qui joue une machine** (`piste.machine`) : `sortiesDeMachine` (les sorties, sans les contrôleurs ni les sessions réseau), `portDe(tranche)` (le sien, le dernier choisi, ou le seul branché), `choisirPort(tranche, id)`. Le moteur n'apprend le port que d'un bras qui en joue une (`direLesPorts`, à chaque changement du morceau ou des ports). `force(tranche)`, de 0 à 1, fait vivre son dessin d'après `machine_joue` : la régie la mêle aux niveaux, que ses voix muettes laissent à zéro.
- Tout cela est à l'app, pas au projet : gardé dans `localStorage`, sous `claviers`, et redit à chaque moteur neuf, après le projet. L'horloge du morceau (`morceau.horloge`, `morceau.envoi_horloge`) est au projet.

`atelier.capturer()` pose dans les pas de la piste ce qu'on vient d'y jouer pendant la lecture ; `aCapturer` dit s'il y a de quoi. Rien n'est à armer. Il garde le dernier tour du motif, compté depuis la dernière note ; chaque note va au pas le plus proche, swing compris ; d'un accord, la plus haute ; un pas rejoué garde ses verrous et perd le reste ; les autres pas restent. Une note que l'app ne fait qu'écouter ne doit pas s'y garder : `atelier.prises.ecarter(tranche, note)` avant chacune ; un clavier MIDI, lui, joue toujours pour de bon.

`atelier.laisserLaPlace()` demande quoi faire d'un projet modifié, avant de montrer le départ, et retient « abandonner » tant que le projet ne change pas et qu'on n'y est pas revenu (`reprendreLaPlace()`). Ouvrir, nouveau, importer demandent d'eux-mêmes. `atelier.nouveau()` crée « Empty » ; `atelier.nouveau(faire, true)` crée ce que rend `faire`, et le lit dès que le moteur est là (S210).

## Les plugins (S223)

`atelier.plugins` (`plugins.svelte.ts`) : les plugins d'effet du Mac. Un écran ne parle jamais au moteur par les messages 20300, 22200 et 64000 : il passe par lui. Ce qui se décide sans Svelte (lire les états, ranger la liste) est dans `plugins.ts`.

```ts
atelier.plugins.etat(tranche, rang, id); // « la », « charge », « manque », « refuse », « ecarte »
(atelier.plugins.nomDe(tranche, rang, effet), atelier.plugins.pourquoi(tranche, rang, id)); // « Missing: Rust Crab » ; ce que dit le moteur
(atelier.plugins.poser(tranche, emplacement, trouve), atelier.plugins.ouvrir(tranche, emplacement)); // sa fenêtre s'ouvre d'elle-même une fois posé
(atelier.plugins.chercher(), atelier.plugins.chercher(true), atelier.plugins.liste); // la liste du Mac ; true : « Scan again »
atelier.plugins.muets(projet); // ceux qu'un export n'aura pas
(atelier.plugins.synthes, atelier.plugins.poserUnSynthe(tranche, trouve)); // un synthé à la place des voix (S641) ; null : elles reviennent. Tout le reste, au rang SYNTHE

// Ses boutons (S640)
atelier.plugins.places(tranche, rang, effet); // les huit : { place, bouton, nom, valeur, la, unite, defaut, crans }, ou null
await atelier.plugins.tenir(tranche, rang, { bouton, nom }, place); // à la valeur qu'il a ; sans place : la première libre
atelier.plugins.lacher(tranche, rang, place);
atelier.regler({ tranche, rang, id: idDeLaPlace(place) }, 0.5, geste); // le tourner : un réglage comme un autre
atelier.plugins.touche(tranche, rang); // le dernier qu'on a touché dans sa fenêtre, tenu ou non
(atelier.plugins.lireLesBoutons(tranche, rang), atelier.plugins.boutons(tranche, rang)); // { boutons, entiere }
(atelier.plugins.ecrire(tranche, rang, bouton, valeur), atelier.plugins.enClair(tranche, rang, bouton)); // { valeur, texte }
atelier.plugins.charger(tranche, rang, octets); // un .vstpreset : ses places le suivent, et tout revient au morceau
```

- **L'état d'un plugin est chez le moteur, le morceau en garde une copie.** Elle se relit : quand il vient d'être posé, quand le moteur dit `plugin_change`, quand sa fenêtre s'ouvre et se ferme, et avant d'enregistrer (une seconde et demie au plus), parce que tous les plugins ne disent pas qu'on les a tournés.
- **Ce qu'on y tourne s'annule** (`garder_etat`), une rafale d'un coup : deux changements à moins de 800 ms sont du même geste. Ce que l'app relit sans que personne n'ait rien tourné (le premier état, avant d'enregistrer) se range par `Historique.completer` : ni annulation, ni morceau modifié.
- **Pendant une prise** (`atelier.ouvrirUnePrise`, REC), ce qu'on tourne dans la fenêtre d'un plugin en est aussi : une seule annulation pour le tout, l'état relu juste après sa fin compris. `avantDeFaire` reçoit aussi les `garder_bouton` : le REC du Mac les écrit dans les pas (`../bureau/LISEZMOI.md`, « REC »), celui de l'iPhone, sans plugins, les ignore.
- **Une annulation l'emporte** sur ce qu'on était en train de lire, et sur ce que le plugin en dit dans la demi-seconde.
- **Un effet déplacé emmène son plugin et sa fenêtre sans que le moteur le redise** : `Magasin.suivreEnvois` laisse voir ce qui part, et les places suivent. Une lecture en route se redemande à la nouvelle place : un état ne se range jamais chez un autre.
- **Un morceau trop lourd** (`EtatsTropLourds`) : le dernier état qui tenait reste, et l'app le dit, une fois.
- **Un bouton tenu qu'on tourne chez le plugin** va au morceau par `garder_bouton`, sans repartir au moteur, dans le même geste que l'état qui le suit : une annulation. Réglé ici à l'instant, ce que le moteur en disait était peut-être déjà en route : l'app le lui redemande au lieu de le croire.
- **`la`** vaut `undefined` tant que le moteur n'en a rien dit, `false` si le plugin n'a plus ce bouton : à dire, pas à effacer.
- **Lâcher un bouton** relit l'état du plugin : ce qu'il valait n'était qu'au réglage de sa place.
- Ce que dit le moteur des boutons (leur nom, leur unité, leur liste, leurs textes) n'est qu'ici, et se redemande ; la logique sans Svelte est dans `boutons.ts`.
- **Un plugin qui se dit changé sans arrêt**, avec un état chaque fois différent, remplit l'annulation. Aucun n'a été vu.

## Les bras imprimés (S642)

Un bras joué par un plugin se rend en boucles, rangées au morceau (`contrats/PROJET.md`, « Un bras imprimé ») : là où le plugin manque, elles jouent à sa place. Les écrans passent par `atelier.impressions` (`impressions.svelte.ts`) :

```ts
atelier.impressions.avant(tranche); // { pourquoi, poids, place } : ce qui l'empêche, son poids à peu près, ce qui reste (octets, sur 16 Mo)
const fin = await atelier.impressions.imprimer(tranche); // { ok: true, poids } ou { ok: false, raison, detail } ; s'annule d'un coup
atelier.impressions.enCours; // { tranche, part } ou null
atelier.impressions.arreter(); // imprimer rend { ok: false, raison: 'arret' }
atelier.impressions.etat(tranche); // null, ou { perime, autresNotes, manque, poids } : a-t-il changé depuis, ses notes aussi, quelles variations n'y sont pas
atelier.impressions.retirer(tranche);
atelier.impressions.ecouter(tranche, true); // ses boucles à la place du plugin, pour comparer ; rien n'en va au morceau
atelier.impressions.joue(tranche); // les entend-on en ce moment ?
```

- **`pourquoi` et `raison`** (`PasImprime`) : `plugin`, l'un des siens ne joue pas ici ; `kit`, `ds`, `long` ; `lourd`, elle ne tient pas ; `vide`, rien n'y sonne ; `moteur`, avec `detail` en anglais.
- **Un bras dont les notes ont changé** (`autresNotes`) joue ses voix là où son plugin manque, et `joue(tranche)` devient faux : l'écran le dit, sinon son changement de son a l'air d'un défaut. Le geste défait, ses boucles rejouent.
- **Une variation pas imprimée** (`manque`) joue ses notes par ses voix et ses effets quand on la lance ; revenue à une autre, sa boucle rejoue.
- **La musique continue** pendant l'impression, qui se fait dans un autre processus. Un seul rendu à la fois, export compris.
- **Le passage est seul** : un plugin que le moteur dit absent, refusé ou écarté fait passer aux boucles tous les bras imprimés qui le voulaient. Absent puis trouvé, il revient de lui-même ; écarté après un plantage, seulement quand on cherche de nouveau (`plugins.chercher(true)`). Sur un téléphone, il n'y a jamais de plugin.
- **Qui dit le projet au moteur** passe par l'historique, qui sait ce que joue la machine (`jouerSur`). Un appel direct de `compilerEcart` prend `atelier.impressions.machine`.

## Un bras branché à l'entrée

`brasEntree` (`bras-entree.svelte.ts`) : un bras dont le son vient d'une machine branchée (`piste.entree`, `modele/entree.ts`). Il tient l'`entree` ouverte tant que le morceau en a un, et dit ce qu'on entend.

- **`brancher(tranche)`** : ses filtres s'ouvrent, pour que la machine arrive telle qu'elle est ; ses effets, ses pas et son type restent. Un seul « défaire ». La première fois, le système demande le micro.
- **Un morceau qu'on ouvre ne fait jamais demander le micro** : déjà permis, l'entrée s'ouvre ; sinon le bras attend `allumer()`.
- **Un écran qui ferme `entree` en partant** (une prise) ne fait pas taire le bras : elle se rouvre aussitôt. Plus aucun bras n'en veut : elle se referme, sauf si c'est une prise qui l'avait ouverte.
- **`etat`** : `ecoute`, `larsen` (le micro de l'appareil et son haut-parleur : il se tait), `fermee`, `interdite`, `partie`, `muette`. **`retard`** : celui que mesure le moteur, de ce qui entre à ce qui sort, en millisecondes.
- Sans navigateur, un essai appelle `accorder()` lui-même : aucun effet n'y tourne.

## Un long sample (S731)

`serre.svelte.ts` demande au moteur de ranger un sample en AAC, ou de le déplier pour l'écran ; la loi est dans `modele/serre.ts`.

```ts
await serrerLeFut(echantillon); // le même s'il est court, ou sans moteur : plus lourd, il joue pareil
await serrerLeSon(fichierSon, CROISE); // CROISE : une découpe ; rien : des zones à part
echantillonsDuFut(e); // Int16Array, ou null tant qu'il se déplie ; le dessin qui le lit se refait
```

Ne jamais lire `octets` d'un sample comme du son : passer par là, ou par `tramesDuSample` et `dureeEnSecondes` (`modele/`). Quatre samples dépliés restent en mémoire (`GARDES`).

## Enregistrer une entrée

`entree.svelte.ts` : `entree`, le micro ou la machine branchée, et la prise qu'on en fait. Aucun écran ici.

```ts
await entree.ouvrir(); // la permission, la première fois, puis le micro ; `niveau` bouge, rien ne s'enregistre
entree.mesures = 4; // 0 : libre, jusqu'à arreter()
entree.depart = 'bar'; // ou 'now', 'sound'
await entree.commencer(); // etat : attend, enregistre, puis prete
entree.prise; // cotes pour le dessin ; wav, un fichier de son comme un autre, qui se pose par le chemin de FILES
await entree.garder('Bass'); // dans Samples, sous un nom libre ; rend le SonAMoi
entree.jeter();
entree.fermer(); // le micro se ferme vraiment : le faire en quittant l'écran
```

- **`lire()`** demande la liste (`choix`) sans rien ouvrir ni demander au système ; `choisir(id)` est retenu d'une ouverture à l'autre.
- **Refusée** : `etat` vaut « refusee » et `pourquoi` dit laquelle des cinq raisons. Débranchée pendant une prise : `etat` vaut « prete », `pourquoi` « partie », et la prise a ce qu'elle avait.
- **Une prise garde son niveau.** `niveau` à 1 veut dire que l'entrée sature : c'est là que l'écran le dit, pas après.
- **Sans moteur** : `pont.entree` de `FauxPont` (`fausse-entree.ts`) répond seule, et l'essai y fait passer le temps : `passer(0.5)`, `debrancher()`, `son`, `barre`, `refus`. Avec le vrai moteur lancé sans son (`essais/app/`), l'entrée est un câble qui ramène ce que l'app joue : rien ne joue, rien n'entre.

## Le métronome (S723)

`metronome.svelte.ts` : `clic`, `decompte` et `libre` (la façon d'enregistrer de REC). Des réglages de l'app (`localStorage`), jamais du morceau. Le moteur n'en garde rien : le message `metronome` lui est redit à chaque moteur neuf. Le clic bat pendant la lecture ; le décompte compte une mesure quand on lit à l'arrêt, clic éteint aussi. Aucun écran ne montre le décompte (`tours.decompte`) : il s'entend.

## Les règles

- **Un geste qui dépend de ce qui joue** ne se décide pas sur `atelier.joue`, en retard d'un instant sur la demande : il passe par `basculerLecture`, par `faireJouer` (lire, et rien d'autre) ou par `sceneQuiPart()` (la scène qui attend, même lancée à l'instant). Jamais « si elle joue, bascule » : arrêtée à l'instant, elle repartirait. `demande.ts` dit pourquoi ; `joue` et `demandee` restent à ce qui se dessine.
- **`projetEntier`** : celui qui tient le projet y pose de quoi le redonner en entier (`projet_debut` … `projet_fin`). Le magasin l'appelle à chaque moteur neuf ; rien d'autre à faire quand le moteur est relancé. La lecture, elle, ne reprend pas seule.
- `envoyer` rend faux quand il n'y a pas de moteur. Les messages sont alors perdus, et c'est sans suite : l'opération est dans le projet, qui repartira en entier.
- Les envois partent au repos à la fin de la tâche en cours, puis tous les soixantièmes de seconde au plus : une note jouée pendant qu'on tourne un bouton attend au plus 17 ms.
- La télémétrie redevient `null` dès que le moteur tombe. Un export coupé par une panne du moteur ne reçoit jamais son `export_fini` : `exportAvance` redevient `null`.
- `document.documentElement.dataset.moteur` porte l'état du moteur une fois affiché (`App.svelte`) : les essais de l'app entière l'attendent. Un cadre nouveau garde cette ligne.

## La nouvelle interface

`lieux.svelte.ts` : `lieux`, où l'on est dans la nouvelle fenêtre (le lieu, le mode, la feuille, la mesure regardée, le pas tenu, l'accord choisi, laquelle des deux interfaces est montrée). Il s'ajoute à `atelier` sans rien lui retirer : la piste choisie reste `atelier.piste`. Le mode d'emploi : `../modes/CADRE.md`, « Où l'on est ».

## Le morceau et le live (S69)

- **Lire le morceau** : `atelier.lireLeMorceau(scene?, mesure?)` (sans rien : d'où il s'est arrêté, `atelier.reprise`), `atelier.lancerScene(rang)` (elle attend sa mesure ; redemandée, elle s'annule ; à l'arrêt, le morceau part d'elle). `atelier.arreter()` arrête tout. `atelier.joueLeMorceau`, `atelier.demandee` (la scène lancée à la main, ou `null`), `atelier.deroule` (le message du moteur, tel quel).
- **`partirDe(scene)`** : à l'arrêt, le morceau repartira du début de cette scène (`reprise`), comme s'il s'y était arrêté. L'établi s'en sert (PARTS).
- **`basculerLecture()`** (la barre, la barre d'espace) lit la boucle, sauf tant qu'un lieu mène le morceau : `$effect(() => atelier.menerLeMorceau());` à sa création. Jouer le fait.
- `live.svelte.ts` : `live`, les douze effets du live (`doses`, `doser`, `tenir`, `lacher`), la banque des faders (`live.banque`) et `live.moment` (la scène, sa mesure, celle qui suit, ce qui reste ; pour le morceau, la boucle et l'arrêt). Rien n'en va au projet. Chaque dose qui change part au moteur (`live_dose`, S63), sur le magasin que `live.brancher` relie ; quand le moteur tombe, tout revient au repos. `live.commun` : la largeur de ce qui sort, de −1 à 1 (le message `largeur`), `null` tant que le moteur n'en a rien dit (mono). Sur les fûts (S301) : `live.energie` (la main, de −1 à 1 ; elle reste où on la laisse), `live.relancer(oui)` (« Fill » tenu, le suivant des quatre à chaque prise ; `live.fill` dit lequel) et `live.rouler(tranche, fut, pas)` (de 1 à 4, 0 : lâché ; `live.rouleDe`). `toutLacher` rend les deux derniers, `remettre` les trois. Le mode d'emploi : `../modes/zones/scenes/matrice/LISEZMOI.md`.
- **Viser, incliner** (S513 ; `moteur/src/live/LISEZMOI.md`) : `live.viser('filtre', [1, 4])`, ce geste ne prend que ces pistes (leurs tranches ; `null` : tout ce qui sort, comme au départ) ; `live.incliner('echo', 'y', 0.5)`, son doigt en travers (`x`) ou en hauteur (`y`), de −1 à 1, 0 au repos : Filtre, Écho, Bits, Réverbe. On vise avant de doser ; lâcher ne rend ni les pistes ni le doigt, `live.remettre()` si. `live.vise(effet)` et `live.doigt(effet)` les relisent. Rien n'en va au projet.

## Les contrôleurs (S71)

`manettes.svelte.ts` : `manettes`, l'APC mini mk2 et le MiniLab 3 branchés à l'app. Ce que fait chaque bouton est dans `modele/manettes/` (son `LISEZMOI.md`) ; ici, on reconnaît l'appareil à son port, on donne les rôles au moteur, on fait les actions dans l'app, on renvoie les lumières. `entree.ts` le branche après `atelier`.

Les rôles sont ceux de `modele/manettes/compo/`, et le jeu qui les mène, `de-compo.svelte.ts`.

Ce qui tient à la fenêtre qu'on voit (sa grille, ses pas choisis, une piste de plus, les mots d'une annonce) passe par `manettes/ecran.ts` : `ecran-d-avant.ts` pour la fenêtre à deux modes, `bureau/manettes/ecran.svelte.ts` pour celle du Mac, qui se donne par `manettes.suivreCetEcran(…)` (S632). Une action de plus qui dépend de l'écran s'ajoute aux deux.

**Pendant qu'une macro attend son réglage** (S120, `modes/zones/son/macros.svelte.ts`), une molette du MiniLab dit laquelle on assigne et ne règle rien ; hors de là, son rôle ne change pas. Sur une piste sans macros (un projet d'avant), le premier cran pose celles d'office.

| Fichier de `manettes/`                                  | Quoi                                                                                                    |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `jeu.ts`                                                | ce qu'est un jeu de rôles (`Jeu`), et ce que l'app lui donne (`Hote`)                                   |
| `de-compo.svelte.ts`, `grille-de-compo.ts`              | l'image, les actions de `modele/manettes/compo/` ; la grille vue des pads                               |
| `menes.ts`                                              | les faders et les molettes qu'une main mène : lâchés après 800 ms sans bouger, aucun appareil ne le dit |
| `apercu.ts`, `garder.ts`, `gestes.ts`, `sons.svelte.ts` | la note d'un pas posé, garder, un geste par annulation, la molette des sons                             |
| `choix.ts`, `ports.ts`                                  | les réglages gardés à l'app ; quels appareils sont branchés                                             |

```ts
manettes.presents.apc; // branché : { nom, entrees, sortie } ; null : absent
(manettes.utilise('apc'), manettes.utiliser('apc', false)); // s'en servir ou non : il s'éteint et se tait
(manettes.reglages, manettes.regler({ lies: false })); // ceux des rôles : padsSuivent, lumiere, clavier, ramene, lies, appris
(manettes.reperes, manettes.montrerLesReperes(false));
manettes.compo; // .etat (ce qui est tenu), .image (ce que l'app montre), .bas (le rôle des boutons du bas)
manettes.etat; // ce que chacun tient (etat.apc.tenus, etat.minilab.tenus, .shift, .programme)
manettes.montrees.apc; // ses lumières en ce moment, telles qu'envoyées
manettes.derniers.minilab; // le dernier message : { octets, commande }
```

- **Devant un kit** (S330) : `manettes/kit.ts` dit aux rôles ce qu'est le kit, `manettes/sons-des-futs.ts` écoute et prend le son d'un fût. `midi_surface` change en route : la bande du MiniLab est à l'app tant que la piste choisie est un kit, ses touches le temps qu'une frappe est tenue (`compo.surface`). Un fût que l'app fait entendre d'elle-même se frappe par `jeu.frapper(…, false)` : il ne se choisit pas.
- **Tout est à l'app, pas au projet** : `localStorage`, clé `manettes` (`manettes/choix.ts`). Les entrées déjà reconnues y sont : un moteur neuf reçoit `midi_surface` et `midi_gamme` avant `midi_lire`.
- **Un geste, une annulation** (`manettes/gestes.ts`) : un pas tenu, la note qu'on lui joue et la molette qu'on tourne n'en font qu'une ; une molette ou un fader qui se repose 800 ms en commence une autre.
- **Tenir un pas, jouer sa note, tout lâcher d'un coup** : c'est le moteur qui dit la note avant le relâché (S73). Rien n'attend ici ; l'attente de 70 ms qu'il y avait perdait le pas sur une machine chargée.
- **Les lumières** : trente fois par seconde au plus, seulement ce qui a changé. Tout est redit à un appareil qui revient et à un moteur neuf. À la fermeture, c'est `principal/manettes.ts` qui éteint : la page n'en a plus le temps.
- **La piste des claviers** passe par `claviers.pisteJouee` : un MiniLab détaché, ou « toujours la Mélodie », la change. Elle vaut pour tous les claviers qui jouent « la piste choisie ».
- **Ce que change la souris** : un effet de Svelte appelle `suivreLApp()`. Sous Node les effets ne tournent pas : un essai l'appelle lui-même.
- Une action de plus dans les rôles : son `case` dans `faire`. Dans `de-compo.svelte.ts`, la compilation le réclame ; dans `des-lieux.svelte.ts`, rien.
- **À l'écran** (`lieux.manettes`) : `apc`, `minilab`, `reperes` ; et, de la fenêtre à deux modes seulement, `pads` (faux : les pads montrent autre chose que les pas, les coins de la grille se taisent) et `molettes` (celles qu'on tourne) et `bas` (ce que font les boutons du bas de l'APC, et si Shift l'y a gardé : la bande des pistes le dit quand ce n'est pas « choisir »). Les faders tenus sont dans `bande.tenus`.
- **Devant un tiroir ou une feuille**, dans la fenêtre à deux modes, chacun garde son rôle : les pads écrivent la piste choisie, les molettes règlent ses macros, les faders suivent leur banque. Seule « Nouvelle piste » prend la molette centrale (sa sorte) et son appui (la créer).
- **Sans contrôleur branché, l'image ne se calcule pas** : une note posée ne coûte rien de plus.
- **Essayer** : `essais/unitaires/duo.ts` (les octets des deux appareils, `Lampes` : ce qu'ils montrent), `manettes.test.ts` ; `FAUX_DUO=1` donne les deux appareils au faux moteur, menés par `midi_envoyer` vers « essai: » (`essais/app/grille-manettes.test.ts`).
- **La fenêtre à deux modes** (S111) : `essais/unitaires/compo-manettes.test.ts` (un essai par action, par tiroir, par décision ; des gestes au hasard), `duo-compo.ts` (un bouton par ce qui est imprimé dessous), et devant le vrai moteur `ouvrirCompoDuo(nom, taille?, depart?)` de `essais/app/compo-duo.ts` (`compo-duo.test.ts`).
- **Avec le vrai moteur** (S73) : `ouvrirLeDuo(nom)` de `essais/app/faux-ports.ts` ; chaque geste des planches y est joué et entendu (`grille-duo.test.ts`).
