# Plan : composer vite

L'écran où l'on compose, refait d'après tes 63 choix du 2 janvier 2027 et la maquette animée : la carte du morceau en haut, des accords pour chaque section, le son toujours à droite, et un écran qui vit. **Vingt-neuf fiches, dont douze partent ensemble, tout de suite.** Les autres partent à la minute où ce qu'elles attendent est prêt.

- **Le voir** : la maquette se joue (`outils/maquette_compose/`), ses planches sont dans `mac/maquettes/compose/`.
- **Le suivre** : [ta page de suivi](https://claude.ai/artifact/J1Eve6BoBJf2STNBQmUUZW), privée, mise à jour par les sessions elles-mêmes. Le tableau ci-dessous est tenu par le pilote.
- **Le lancer** : dis « lance » à la session qui a écrit ce plan. Elle ouvre les douze premières, réunit ce qui finit, et lance aussitôt ce que cela débloque. Une fiche se lance aussi à la main : son ordre se copie dans la page.
- **Le temps** : cinq à six heures, compté d'après tes dernières fiches (15 à 45 minutes chacune) et la file des gros calculs. Le premier lot est prêt au bout de deux heures. Le plus long chemin décide de la fin : S800, S824, S828, S832, S833.
- **Le prix** : environ 300 $ au tarif de l'API (de 250 à 350), d'après ce qu'ont coûté tes trente dernières fiches (5 à 9 $ une moyenne, 10 à 17 $ une grande).

### Ce que tu installes, lot par lot

| Lot | Quand | Ce que tu as dans l'app |
|---|---|---|
| **1** | le groupe 1 réuni | L'app d'aujourd'hui, plus lisible : la grille, la batterie, la barre, les valeurs, la banque, MIX, LIVE, les morceaux |
| **2** | la bascule (S832) | COMPOSE : la carte, les accords par section, le son sur place, l'écran qui vit |
| **3** | S830 et S831 | L'iPhone qui suit, et deux fois plus de motifs |

Chaque installation se fait sur ton mot, et n'arrête personne : tu juges un lot pendant que le suivant s'écrit.

### Les fiches

| Fiche | Quoi | Modèle · effort | Taille | Attend | État |
|---|---|---|---|---|---|
| S800 | Le socle de COMPOSE | Opus 5.6 · `xhigh` | L |  | réunie (`2097e2c0` à `f541a955`, puis `4c49b8c6`, `830d1325`) |
| S801 | Les lois des sections | Opus 5.6 · `high` | M |  | réunie (`1f4d796c`, `e431f778`, `8e270f08`, puis `a57a32d3`, `3226e555`) |
| S802 | Le moteur apprend les sections | Opus 5.6 · `xhigh` | L |  | réunie (`80839216`, `6d90aadd`, `34d8a3bc`) |
| S803 | Les cinq mouvements | Opus 5.6 · `high` | M |  | réunie (`1a6f1d09` à `5736225f`, puis le fil du son, `66e58dd1`, `0b0d4a59`) |
| S804 | La grille des notes | Opus 5.6 · `high` | L |  | réunie (`d1c9b331` à `b38e13ca`, puis `70b5245e`, `038cacca`) |
| S805 | La batterie | Sonnet 5.6 · `high` | M |  | réunie (`4f2b55dd`) |
| S806 | La barre du haut | Sonnet 5.6 · `high` | M |  | réunie (`9e8e8c0f` à `d34ee37a`, puis `3831b3a1`) |
| S807 | Les valeurs, et le dessin qui vit | Opus 5.6 · `high` | L |  | réunie (`820e9d5c` à `dcd52a4d`) |
| S808 | Voir le son | Opus 5.6 · `high` | L |  | réunie (`c520cb98` à `7ecff448`) |
| S809 | La banque | Opus 5.6 · `high` | L |  | réunie (`7bbc28ab` à `dbced532`) |
| S810 | MIX et LIVE | Sonnet 5.6 · `high` | M |  | réunie (`ea3e20df` à `cef21e17`) |
| S811 | Les morceaux et l'export | Sonnet 5.6 · `high` | M |  | réunie (`191212a6` à `3b79a65c`) |
| S812 | Ce que le moteur doit encore dire | Opus 5.6 · `high` | M | S802 | réunie (`281b14c2` à `64b67c9c`) |
| S820 | La carte du morceau | Opus 5.6 · `high` | L | S800*, S801* | réunie (`0b9f7ad1` à `9b74089a`, puis `8d0526cc` à `f882cce1`) |
| S821 | Les bras et la pieuvre | Opus 5.6 · `high` | L | S800* | réunie (`c41a2520` à `69a8be9a`) |
| S822 | La règle d'accords | Opus 5.6 · `high` | L | S800*, S823* | réunie (`8a42e3a0` à `5b9da118`, puis `dca02296`, `5ec59a33`) |
| S823 | Le morceau apprend les accords par section | Opus 5.6 · `high` | L | S802* | réunie (`309e0a32` à `f7f94049`, puis `27ec0d2c`, `52881d86`, `d975d8f1`) |
| S824 | Écrire dans une section | Opus 5.6 · `xhigh` | L | S800*, S801* | réunie (`a36db46d` à `4e855dda`, puis `f9faf619` `5da165ea` à `655ca5bd`, et `768336b0` à `420181fa`) |
| S825 | Le son en entier, sur place | Opus 5.6 · `high` | L | S800*, S808 | réunie (`e8f64936` à `ff686498`, puis `82752c8b`) |
| S826 | La bulle, les mots, le clic droit | Opus 5.6 · `high` | L | S800* | réunie (`075df099` à `b59a707e`, puis `9f2ed477`), ses mots attendent l'utilisateur |
| S827 | ARRANGE, VARY et le dé | Opus 5.6 · `high` | M | S800*, S801 | réunie (`207d167c` à `65b0562a`, puis `4c49ddf0` à `777510a4`) |
| S828 | REC, les pads et LIVE suivent la section | Opus 5.6 · `high` | M | S824 | réunie (`8d6c113d` à `627fb780`, puis `73e0f5e6` à `4df9baae`) |
| S829 | Le tour en six gestes | Sonnet 5.6 · `high` | M | S826 | réunie (`8e3590f6`, `08284e46`) |
| S830 | L'iPhone et l'iPad suivent | Opus 5.6 · `high` | M | S823 | réunie (`f01daedf` à `7340cf39`) |
| S831 | Deux fois plus de motifs | Opus 5.6 · `xhigh` | L | S812, S823 | réunie (`7fcab29b` à `6bb73340`) |
| S832 | La bascule | Opus 5.6 · `xhigh` | L | toutes celles du dessus, sauf S830 et S831 | réunie (`d1da9ffd` à `e8b16815`) |
| S834 | Les essais d'avant : composer | Sonnet 5.6 · `high` | M | S820, S821, S822, S823, S824, S825, S826, S827, S828 | réunie (`89c6fdcf`) |
| S835 | Les essais d'avant : le son et le reste | Sonnet 5.6 · `high` | M | S809, S810, S811, S820, S821, S822, S823, S824, S825, S826, S828 | réunie (`061fe0f1`) |
| S833 | La passe | Sonnet 5.6 · `high` | M | S830, S831, S832, S834, S835 | réunie (`f7e042e4`) ; la passe est verte |
| S840 | La DS : des accords pour chaque scène | Opus 5.6 · `xhigh` | L |  | réunie (`8db14518`) ; sur la carte de l'utilisateur, à sa demande, depuis 19 h 28, avec la DS du Pupitre (`18a15276`) |
| S841 | Le Mac et la DS s'échangent les progressions | Opus 5.6 · `high` | M | S831, S840* | réunie (`4e49d8fc`) |

Une étoile : il suffit que son contrat soit posé, pas que la fiche soit finie. États : en route, réunie, bloquée ; avec ses commits et son prix.

**Pourquoi tant de sessions peuvent avancer ensemble.** Une pièce de l'écran est un dossier que l'app trouve seule : deux sessions n'écrivent jamais dans le même (`outils/suivi_composer/fabriquer.py` le vérifie sur ce fichier). Les noms qu'elles partagent sont écrits d'avance, plus bas. Et une seule compile le moteur à la fois : c'est cela, et non le nombre de sessions, qui pèse sur la machine.

## Ce que tu as choisi

Le 2 janvier 2027 à 13 h 03 : 62 choix, puis un de plus, à ta demande (« je veux pouvoir changer les accords selon les sections »). Chacun est dans une seule fiche ; `fabriquer.py` le vérifie.

- **L'écran** : la carte du morceau en haut ; on écrit une section, et elle tourne ; les motifs se rangent seuls ; **chaque section a ses accords** ; un autre bras en filigrane ; le son reste à droite, le reste s'ouvre sur place ; le grand dessin passe à droite ; une console sur chaque bras ; trois lieux, COMPOSE, MIX, LIVE. **La bande du bas reste toujours là**, et les lettres du Mac jouent, comme aujourd'hui.
- **Aller vite** : ARRANGE, VARY, dupliquer, changer de son sans perdre la grille, tirer pour copier.
- **Le ton** : un écran rempli ; les phrases d'aide en anglais ; le Mac d'abord, l'iPhone ensuite ; par petits lots installés l'un après l'autre.
- **49 finitions**, des unités à côté des nombres à la pieuvre qui s'endort.
- **Et, d'un mot à toi** : « qu'il se démarque vraiment par sa particularité et ses animations ». Ce sont les cinq mouvements de la maquette.

```
fo-carte la-section mo-seules ac-section au-fantome dr-surplace d-petit c-console li-trois
vi-arranger vi-varier vi-dupliquer vi-sons vi-glisser
v-unite v-bornes v-musique v-module v-clic a-bulle a-mots b-joue b-actes b-niveau
h-scene h-sortie h-charge h-ton h-temps h-metro h-frise n-accord n-force n-etat n-nom n-zoom
f-tete f-force f-onde f-nom f-regle ch-cartes s-onde s-filtre s-env s-liens s-lfo
q-lignes q-fav q-tags m-echelle m-valeurs m-crete m-noms l-avance l-suite p-morceaux p-export
t-tour t-droit j-vivant j-de j-pieuvre
```

## Pour chaque session

1. **Ton dossier** est un worktree neuf, parti de la branche du plan. À sa racine, d'abord : `sh outils/dossier_neuf.sh ../wonderful-mendel-270b37` (une seconde : les modules, l'app construite, les programmes du moteur ; si ton ordre nomme un autre dossier, prends celui-là). Node 24 : `node --version` avant tout.
2. **Lis** ce chapitre, « Les noms convenus », ta fiche, puis ce qu'elle nomme. Pas le reste du plan, pas les autres plans. Le `CLAUDE.md` de la racine et `mac/CLAUDE.md` s'appliquent ; là où ce chapitre dit autre chose, il passe avant.
3. **La maquette fait foi** pour ce qu'on voit et ce qu'on sent : `outils/maquette_compose/` (son `LISEZMOI.md`, et les planches `mac/maquettes/compose/*.png`). Pour ce qu'on entend, ce que le morceau sait écrire et la taille des choses, le code a raison. Ce qu'une finition change exactement est dans `outils/choix_atelier/choix.js`, à son identifiant.
4. **Tu n'écris que dans tes dossiers**, ceux de ta ligne « Écrit dans ». Ailleurs, une ligne quand il la faut vraiment, et tu la dis à la fin. Jamais les fichiers du pilote : ce plan, `mac/CLAUDE.md`, `mac/LISEZMOI.md`, `bureau/LISEZMOI.md`, `bureau/RESTE.md`, `PROJETS.md`, `REPRENDRE.md`, `LISEZMOI.md`, `README.md`. Ce qui doit y entrer va dans ton message de fin. Tes textes : `textes/compose-<nom>.ts`, en anglais, en capitales. Tes essais : `essais/unitaires/compose-<nom>.test.ts` et `essais/app/compose-<nom>.test.ts`.
5. **Ce qui manque encore se bouche** : trois lignes, avec la signature convenue, ôtées quand la pièce arrive. Tu n'attends jamais une autre session. Un contrat posé se prend tout de suite : `git log --all --oneline --grep='^Contrat'`, puis `git merge <ce commit>` et `python3 mac/contrats/generer.py` (sans quoi les types et les essais lisent des contrats périmés). Si tu es vraiment bloqué, dis-le, finis proprement et rends la main : attendre coûte plus que repartir.
6. **Dis où tu en es**, quatre fois au plus : au départ, au milieu, bloqué, fini. Un seul document de la page de suivi, le tien, par l'outil `db_write` des artifacts (`ToolSearch`, « select:mcp__claude-artifacts__db_write ») :
   `slug` « 89b3f04e-4200-42a7-9237-e47dd06c7f81 », une opération `merge` sur `fiches/s804` (ton numéro, en minuscules), `data` : `{ "etat": "route", "mot": "une phrase simple, pour l'utilisateur", "debut": "<heure ISO>", "maj": "<heure ISO>" }`. La réponse rend une `version` : passe-la en `ifVersion` la fois d'après. États : `route`, `contrat` (ton contrat est committé, si ta fiche en a un), `bloquee`, `reunir` (fini). La page ne réveille personne : un contrat posé, un blocage, la fin de ta fiche se disent aussi d'une ligne au pilote, par `SendMessage`, avec le commit. Rien d'autre : chaque message le réveille. Si l'outil te manque, continue sans lui.
7. **Un commit par point**, en français, qui dit pourquoi. Ni `push`, ni fusion ailleurs que chez toi, ni installation, ni publication.
8. **Un contexte court** : ne lis que ce qui sert, pas de sous-agent, pas de recherche web. Au-delà de 300 000 jetons, finis le point en cours et rends la main. Ce qui coûte, c'est ce qu'on relit.
9. **Fini** : ton « Fini quand » est mesuré ; tout est committé et ton dossier est propre ; rien de toi ne tourne encore ; ton message dit, en trente lignes au plus, ce qui est fait, mesuré, pas vérifié, tes lignes hors de tes dossiers, ce que le pilote doit reporter, et les chemins de deux à quatre captures. Le pilote réunit ; un conflit est son affaire.

### Vérifier, sans gêner les autres

Mesuré sur ce Mac le 2 janvier 2027 : les types, 3 s ; ESLint sur `bureau/`, 2 s ; l'app construite, 4 s ; un fichier d'essai à fenêtre, 100 s, un cœur sur dix et 1,5 Go ; le moteur, 5 min et jusqu'à 5,5 Go : compilé par plusieurs sessions à la fois, c'est sans doute lui qui a fait redémarrer le Mac le 1er janvier. Les types et les lois ne coûtent rien : passe-les souvent. Une fenêtre coûte à tout le monde : prépare ton essai, lance-le peu.

- **Chacun son tour** : tout ce qui ouvre l'app ou compile le moteur passe par `python3 outils/a_son_tour.py S804 -- <commande>` (`--seul` pour le moteur, `--leger` pour les essais sans fenêtre). S'il rend 75, ton tour n'est pas venu : fais autre chose et reviens.
- **Tes lois** : `npx vitest related <tes fichiers de src/> --run --maxWorkers=1`, et `npx svelte-check --fail-on-warnings`, `npx eslint <tes dossiers>`, `npx prettier --check <tes dossiers>`.
- **Ton écran** : `node outils/construire.mjs`, puis un seul fichier d'essai (`ATELIER_ESSAIS=app npx vitest run …`, sans quoi il n'est pas trouvé), le tien, court : il ouvre, fait les gestes de ta fiche, photographie à 1180 × 760, 1440 × 900 et 2560 × 1440 dans `mac/build/compose-photos/`. **Regarde tes photos à côté des planches**, et corrige avant de dire fini. Pour une photo de plus : `-t <nom de l'essai>`.
- **Jamais** la suite entière, un paquet, le mode watch ; un sanitaire, seulement RealtimeSanitizer, une fois, sur les essais d'une fiche du moteur. Jamais un essai affaibli ou sauté : s'il casse parce que l'écran a changé à dessein, réécris-le en gardant ce qu'il vérifiait ; s'il est à une autre fiche, dis-le.
- **Une image sous 4 ms** à 2560 × 1440, en lecture, mesurée (`ecran.releve`) : c'est la règle de la fenêtre, et ce qui rend les animations possibles.

### Les règles de l'écran

- Noir, sans bord. **Un seul cadre** : ce qu'on a choisi. **L'ambre** : ce qui attend la mesure, et rien d'autre. En pointillé : proposé, pas encore écrit.
- **Ses dessins, tels quels** : `poserUnDessin`, jamais une copie ni une retouche. Personne n'écrit dans `pupitre/` pendant ce plan : une autre session y a du travail en cours. Aucun contrôleur dessiné ni nommé. « Plug-in », jamais « VST ».
- **Rien n'est caché au survol** : un volume, M, S, un réglage se voient toujours. Une bulle explique, elle ne cache rien.
- Tout se fait à la souris seule. Une cible fait 24 points, sauf une case de grille. Un geste, un « défaire ».
- **Une cible neuve a sa phrase** : une ligne dans `textes/compose-aide.ts` (S826), sans quoi `essais/unitaires/compose-aide.test.ts` échoue ; son menu du clic droit, par `Actes.menu`. Le mode d'emploi : `bureau/aide/LISEZMOI.md`.
- **Au repos, rien ne change** : un morceau d'avant rend les mêmes octets et ne se réécrit pas parce qu'on le regarde.
- Ne dis jamais « ça sonne » : dis ce que tu as mesuré.
- Le dépôt est public : aucun nom privé, aucun chemin de la machine, aucun sample de l'utilisateur.

## Les noms convenus

Écrits d'avance pour que personne n'attende. Qui les pose les écrit tels quels, dans son premier commit ; qui s'en sert les bouche en attendant. Un changement se dit dans le message de fin. Sans racine, un chemin part de `mac/app/src/interface/bureau/` ; `modele/` de `mac/app/src/`.

**Une section, c'est une scène du morceau** (`morceau.nb_scenes`, `scene.*`), par son rang. Un **motif** est ce que joue un bras dans une section : une ou plusieurs lettres de suite. Une **suite** est une suite d'accords.

### Le contrat des sections (S802)

| Nom | Ce que c'est |
|---|---|
| `scene.suite` (n 27) | la suite que joue la scène, choix A à P ; 0 : A, celle du morceau |
| `accord.*` | 256 rangs : suite × 16 + place ; A garde ses adresses ; `nombres.suites` vaut 16 |
| `morceau.nb_accords_b` à `_p` (n 10 à 24) | combien d'accords a chaque suite ; `morceau.nb_accords` reste celui d'A |
| `morceau.repart` (n 25) | 0 : tout se compte depuis le début du morceau, comme aujourd'hui ; 1 : chaque section repart de son premier pas, motifs et accords. Un morceau neuf naît à 1 ; un morceau d'avant reste à 0 tant qu'on n'y crée ni section ni suite |
| `section_lancer` (57300) | `scene` : part à la prochaine barre, quoi que dise `morceau.depart` |

**Ce que le moteur dira de plus** (les messages au contrat de S802, leur calcul à S812 ; un écran qui ne les reçoit pas n'en montre rien), tant que l'app le demande par `ecoute_mesures` (57301) : `charge_bras` (57302), la part de chaque bras ; `niveaux_etages` (57303), le niveau après chaque étape et chaque effet du bras qu'on regarde ; `enveloppes` (57304), où en est chaque enveloppe de la dernière note ; `export_mesure` (57305), l'intensité et la crête de ce qu'on vient d'exporter.

Messages réservés : S802, 57300 à 57309 ; S831, 57310 à 57319.

### Les lois d'une section (S801), `modele/sections.ts` et `modele/oreille/forme.ts`

```ts
interface Section { readonly rang: number; readonly nom: string; readonly debut: number; readonly mesures: number } // debut : en mesures
lesSections(p: Projet): readonly Section[]
sectionA(p: Projet, mesure: number): { rang: number; mesure: number } | null
/** Ce que joue ce bras dans cette section : sa première lettre ; joue : faux, il s'y tait. */
caseDuBras(p: Projet, section: number, tranche: number): { joue: boolean; depart: number } | null
/** Les sections où ce bras joue le même motif. */
quiPartagent(p: Projet, section: number, tranche: number): readonly number[]
/** Où écrire : la copie à l'écriture. copie d'abord, puis lettre ; null : rien à faire, le motif est déjà à elle.
 *  avec : plus de place, ces sections changeront aussi ; recouvre : les lettres écrites, lues par personne, que la copie recouvre. */
chezElle(p: Projet, section: number, tranche: number): { depart: number; copie: Operation | null; lettre: Operation | null; avec: readonly number[]; recouvre: readonly number[] } | null
allongerLeBras(p: Projet, tranche: number, pas: number): Operation | null        // null : pas la place
dupliquerLaSection(p: Projet, section: number): Operation | null                 // null : seize sections déjà
secondes(p: Projet, section?: number): number                                    // le tempo de chaque section compris ; sans section, tout le morceau
faireTaire(p: Projet, section: number, tranche: number): Operation | null
faireJouer(p: Projet, section: number, tranche: number): Operation | null
copierLaCase(p: Projet, tranche: number, de: number, vers: number): Operation | null
// oreille/forme.ts
varierDans(p: Projet, section: number, tranche: number, graine: number): PropositionDansLaSection | null // de plus : etapes (copie, lettre, notes, dans l'ordre) et avec
arranger(p: Projet, section: number): PropositionDeForme | null
```

### Les suites d'accords (S823), `modele/suites.ts` et `../etat/suite.svelte.ts`

```ts
suiteDeLaScene(p: Projet, scene: number): number
suiteDuRang(rang: number): number;  rangDAccord(suite: number, k: number): number;  nombreDAccords(p: Projet, suite: number): number
scenesDeLaSuite(p: Projet, suite: number): readonly number[]
detacher(p: Projet, scene: number): Operation | null                             // null : elle est déjà seule
prendreLaSuite(p: Projet, de: number, vers: number): Operation | null
ouSuite(): { suite: number; depuis: number; motifs: number }                     // celle qu'on entend, et où elle a commencé, en impulsions ; motifs : d'où se comptent les pas
ouSuiteA(pas: number)                                                            // celle qui jouait à cette place, pour une note jouée il y a un instant
accordsDeLaSuite(p, suite); placeDeSuite(p, scene, mesure); accordsEntendus(p, scene) // le reste : l'en-tête de modele/suites.ts, qui fait foi
```

### L'écran (S800)

```ts
// compose/piece.ts : une pièce se pose seule, compose/<nom>/piece.ts ; rien à inscrire nulle part
export interface Piece { zones(C: PlaceDeCompose): readonly Zone[]; touche?(e: KeyboardEvent): boolean }
// compose/place.ts, pure : une Boite par pièce, l'éditeur, le couloir du fil, et r, la hauteur d'un bras ; ce qui n'est pas ouvert vaut null
placeDeCompose(b: Boite, o: { s: number; bras: number; kit: boolean; partage: number; etage: 'notes' | 'son'; banque: boolean }): PlaceDeCompose
colonnes(mesures: readonly number[], l: number): readonly { x: number; l: number }[]
xDuPas(k: number, n: number, l: number): number
// compose/etat.svelte.ts
compose.section; compose.choisir(section: number, tranche?: number): void        // montre ; en LOOP, y passe à la barre
compose.tire: { sorte: 'case' | 'suite' | 'son' | 'effet' | 'section'; dessiner(X: Contexte, x: number, y: number): void; lacher(ou: { section: number | null; tranche: number | null }): void } | null // ce qu'on tire d'une pièce à l'autre : la carte et la console s'éclairent, et disent où on lâche
compose.etage: 'notes' | 'son'; compose.banque: boolean; compose.accord: number | null; compose.partage: number
// compose/lecture.svelte.ts
lecture.mode: 'loop' | 'song'; lecture.aller(section: number): void; lecture.joue: number | null; lecture.attend: { section: number; temps: number } | null; lecture.avance: number // 0 à 1 dans la section
// la fenêtre
Zone.dessus?: true; Contexte.age(cle: string, duree: number): number | null; Besoins.debout?: true; bureau.ecrit: boolean
Place.frise: Boite | null                                                        // sous la barre, là où le lieu dit Besoins.frise: true (lieux/mix et lieux/live, à S810) ; S806 la dessine
bureau/<nom>/dessus.ts                                                           // une bulle, un menu : trouvés seuls, devant tout (S826)
Actes.menu?: () => readonly { mot: string; touche?: string; faire: () => void }[] // ce que dit le clic droit
Actes.molette : le second axe aussi (g.dx), pour zoomer de côté
ouvrirLeBureau(nom, taille, { lieu: 'compose' })                                 // dans un essai : l'app, ouverte sur la nouvelle page
// trois fichiers que le contrat crée, tout minces, et qu'une seule fiche remplit ensuite
barre/zones.ts         zonesDeLaBarre(P: Place): readonly Zone[]                 // S806
compo/zones-grille.ts  zonesDeLaGrille(b: Boite): readonly Zone[]                // S804
compo/zones-kit.ts     zonesDuKit(b: Boite): readonly Zone[]                     // S805
```

Les pièces : `poulpe`, `console`, `carte`, `accords`, `ligne`, `editeur`, `son`, `banque`, `mesures`, `fil`. Une pièce qui manque laisse sa place vide.

### Les mouvements (S803), `mouvement.ts`

```ts
calme(): boolean                                                                 // « réduire les animations » de macOS, relu à chaque lancer
lancer(cle: string, duree: number, force?: number): void;  pincer(cle: string, force?: number): void // pincer : une corde, 1,8 s
corde(X: Contexte, cle: string, x1: number, x2: number, y: number, gris: number, o?: OptionsDeTrait & { age?: number }): void
courant(X: Contexte, fil: readonly Point[], notes: readonly { age: number; de: number; force: number }[], teinte: Teinte | null): void
ambre(X: Contexte, x1: number, x2: number, y: number): void
trace(X: Contexte, cle: string, rang?: number): number                           // de 0 à 1 : ce qui se dessine
bras(X: Contexte, cou: Point, main: Point, o: { niveau: number; long: number; rang: number; combien?: number; la: boolean; teinte: Teinte }): void
```

Un seul registre de ce qui bouge, `mouvement/registre.ts` : `lancer` y écrit, `Contexte.age` (S800) le lit, et `mouvements.entendre` dit à la fenêtre quelle zone salir. Le reste (la corde debout d'un fader, celle d'une grille qu'une note frappe, le contour d'un panneau, la note qui pousse, la place qui glisse, les allures du trait) est dans `mouvement/LISEZMOI.md`, qui fait foi.

## Groupe 1 · Tout de suite, douze ensemble

Personne n'y attend personne : lance-les d'un coup. Les trois premières posent un contrat dans la première demi-heure ; il ouvre le groupe 2.

### S800 · Le socle de COMPOSE · Opus 5.6 `xhigh` · L
- **Attend** : rien.
- **En un mot** : La nouvelle page, vide mais en place : où va chaque pièce, à toutes les tailles, et LOOP ou SONG.
- **Écrit dans** : `mac/app/src/interface/bureau/page.ts`, `mac/app/src/interface/bureau/place.ts`, `mac/app/src/interface/bureau/ecran.svelte.ts`, `mac/app/src/interface/bureau/toile.ts`, `mac/app/src/interface/bureau/Fenetre.svelte`, `mac/app/src/interface/bureau/etat.svelte.ts`, `mac/app/src/interface/bureau/trouver.svelte.ts`, `mac/app/src/interface/bureau/clavier.ts`, `mac/app/src/interface/bureau/lieux/compo/`, `mac/app/src/interface/bureau/lieux/compose/`, `mac/app/src/interface/bureau/compose/place.ts`, `mac/app/src/interface/bureau/compose/piece.ts`, `mac/app/src/interface/bureau/compose/etat.svelte.ts`, `mac/app/src/interface/bureau/compose/lecture.svelte.ts`, `mac/app/src/interface/bureau/compose/LISEZMOI.md`, `mac/app/essais/app/bureau.ts`
- **Tes choix** : `la-section`
- **Le contrat d'abord, dans la première demi-heure**, en un commit dont le titre commence par « Contrat de COMPOSE » : « Noms convenus », « L'écran », en code qui se compile, chaque pièce vide, et les trois fichiers minces (`lieux/compo/lieu.ts` et la barre leur demandent leurs zones, sans rien changer à l'écran). `souris.ts` n'est à toi que dans ce commit-là. Puis dis `contrat` à la page de suivi : **huit fiches l'attendent**. Ce que tu y changes ensuite se dit dans un commit au même début de titre.
- **Un lieu neuf, à côté de l'ancien.** `compose` entre dans `NomDeLieu` et `estUnLieu`, pas dans `LIEUX` : on l'ouvre par `bureau.aller('compose')`, et la barre ne change qu'à la bascule (S832). `bureau.ecrit` est vrai dans COMPO et dans COMPOSE. `page()` ne dit ni le bras ni la section, sinon chaque clic ferait un fondu.
- **Les hauteurs**, en unités, à 1440 × 900 et huit bras : barre 44, noms et HARMONY 36, bras 144, règle 36, IDEA et VARY 26, grille 188, réglages du pas 50, bande du bas 76. À 1180 × 760, grille 194 ; à 2560 × 1440, 176. Cèdent, dans l'ordre : le bras en filigrane, le nom du son sous celui du bras, puis la séparation, qu'on tire (`partage`) ; à fond, la carte se replie sur les noms et le bras choisi. Le panneau de droite descend jusqu'en bas (`Besoins.debout`), la bande s'arrête avant lui. Là-haut, « les oiseaux » : le grand dessin passe dans le panneau.
- **Ce qui manque à la fenêtre pour bouger sans tout redessiner** : `Contexte.age` (la zone se refait tant que ce mouvement vit ; « lancer » la salit) et `Zone.dessus`, une seconde toile, transparente, par-dessus : une tête de lecture, une corde, un courant, et plus tard la bulle et le menu, y passent sans refaire la grille. `Toile` demande `alpha: false` (`../bras/toile.ts:180`) : créer le contexte avant elle. Un `$state` créé en dessinant n'est pas suivi : un registre ordinaire.
- **LOOP et SONG** (`lecture`) : LOOP fait tourner la section choisie, SONG lit le morceau d'un bout à l'autre. Par le déroulé et `partieQuiTourne` (`../etabli/boucle.svelte.ts:23-101`, `partout = true`, et `suivre()` dans `Fenetre.svelte`, pour que la section tourne encore dans MIX) ; `lancerScene` (`../etat/atelier.svelte.ts:585`) en attendant `section_lancer` de S802. « Lire » part du début de la section, pas de l'endroit où l'on s'était arrêté.
- **Vérifier** : `essais/unitaires/compose-place.test.ts` (huit bras, seize sections, six tailles, aucune boîte sur une autre), `essais/app/compose-socle.test.ts` ; `bureau-socle`, `bureau-tour`.
- **Fini quand** : COMPOSE s'ouvre, chaque pièce à sa place aux six tailles ; passer d'une section à l'autre tombe sur la barre, relevé dans le moteur ; COMPO, SOUND, MIX et LIVE n'ont pas bougé ; une corde qui vibre ne redessine qu'elle.

### S801 · Les lois des sections · Opus 5.6 `high` · M
- **Attend** : rien.
- **En un mot** : Dupliquer une section, séparer son motif quand on y touche, arranger un morceau : les règles, sans écran.
- **Écrit dans** : `mac/app/src/modele/sections.ts`, `mac/app/src/modele/oreille/forme.ts`, `mac/app/src/modele/essais/`
- **D'abord les signatures** des « Noms convenus », en un commit qui se compile (titre : « Contrat des lois d'une section ») : S820, S824 et S827 s'en servent. Dis `contrat` à la page de suivi.
- **Une phrase de deux mesures occupe deux lettres**, une de quatre en occupe quatre : un bras a aujourd'hui quatre motifs de deux mesures, deux de quatre, un de huit. S831 doublera la place ; tes lois lisent `NOMBRES.pas`, jamais 128.
- **Le partage se juge sur les lettres lues** (fûts compris), pas sur la première : deux phrases peuvent se chevaucher. Une lettre est libre, dans l'ordre : ni lue ni écrite ; écrite mais lue par aucune section (le dire) ; lue seulement là où le bras se tait.
- **Ce qui existe** : `estEcrite` et `aDesNotes` (`interface/bras/pas/ecrite.ts:14`), `inserer_scene`, `retirer_scene`, `deplacer_scene` (`operations.ts:443-470`), `MODELES` et `quiJoue` (`oreille/parties.ts:29, 66`), `oreille.varier` (`oreille/propositions.ts:195`). Une section copiée garde déjà ses lettres : dupliquer reste un seul `inserer_scene`.
- **`secondes`** compte le tempo de chaque section : `dureeDuMorceau` (`interface/etat/live.svelte.ts`) l'oublie aujourd'hui, et deux écrans vont le dire.
- **Deux pièges** : défaire un « ensemble » de scènes ne rend pas `scene_deplacer` (`operations.ts:1042`), le moteur jouerait une autre section ; et `compiler.ts:397-405` dit la lettre avant ses pas : la copie et la lettre sont deux opérations du même geste. Une boucle attrapée de quatre ou huit mesures se lit toujours depuis A : ne pas la copier.
- **Vérifier** : `essais/unitaires/compose-sections.test.ts` : dix mille gestes au hasard (dupliquer, écrire, taire, copier, ranger), et aucune section ne change que celle qu'on a touchée ou celles que `avec` a dites.
- **Fini quand** : ces dix mille gestes passent, chacun se défait à l'octet près, et un arrangement de cinq sections se relit comme on l'a proposé.

### S802 · Le moteur apprend les sections · Opus 5.6 `xhigh` · L
- **Attend** : rien.
- **En un mot** : Chaque section joue ses propres accords, et repart de son premier pas.
- **Écrit dans** : `mac/contrats/adresses.json`, `mac/contrats/messages.json`, `mac/contrats/reglages/morceau.json`, `mac/contrats/figes/`, `mac/contrats/vecteurs/trames.json`, `mac/moteur/src/sequence/`, `mac/moteur/src/lien/`, `mac/moteur/src/outils/rendre_projet.cpp`, `mac/moteur/src/impression/`, `mac/moteur/essais/`
- **Le contrat d'abord, dans la première demi-heure, en un seul commit qui se compile** (son titre commence par « Contrat des sections ») : « Noms convenus », « Le contrat des sections », avec les quatre messages que S812 remplira. Le registre seul casse le moteur (`morceau.cpp:42` écrit à tous les rangs, `morceau.h:160` n'en a que seize) : les deux dans le même commit. Puis dis `contrat` à la page de suivi : S823 l'attend.
- **Les accords** : `accord_a` (`sequenceur.cpp:200`) lit la suite de la scène qui joue à cette place (`scene_a`, 394 ; `scene_autour`, 361). La suite A reste à la place absolue ; les autres partent du début de leur scène. Un pas retenu après la barre est encore à la scène d'avant : garder `avant_scene_` à côté d'`avant_scene_debut_`, et le suivre dans `deplacer_scene` (1515). L'accord se lit quand le pas se décide.
- **Repartir** : `morceau.repart` à 1, chaque section joue ses motifs et ses accords (A comprise) depuis son premier pas ; à 0, rien ne change. L'export et l'impression disent la même chose que la lecture : `en_trames` (`lien/projet.cpp:239`) porte `scene.suite` comme `scene.tempo`, `impression/imprimer.cpp:64` la remet à A.
- **Partir à la mesure** : `section_lancer` (57300) lance une scène à la prochaine barre, quoi que dise `morceau.depart` ; redemandée pendant qu'elle attend, elle ne s'annule pas.
- **Vérifier** : `atelier-essais sequence`, `lien_scenes`, puis tes essais une fois sous RealtimeSanitizer ; les pas retenus se vérifient sur le modèle de `conditions.cpp:151`.
- **Fini quand** : sans autre suite ni `repart`, les vingt-cinq morceaux des essais rendent les mêmes octets ; avec, l'accord change à l'impulsion de la barre, en lecture, en boucle, sur une scène lancée et à l'export, et l'export rend ce qu'on entend.

### S803 · Les cinq mouvements · Opus 5.6 `high` · M
- **Attend** : rien.
- **En un mot** : Ce qui fait vivre l'écran : la corde, le courant, l'ambre, le trait, les bras.
- **Écrit dans** : `mac/app/src/interface/bureau/mouvement.ts`, `mac/app/src/interface/bureau/mouvement/`, `mac/app/src/interface/bureau/compose/fil/`
- **À voir** : `outils/maquette_compose/LISEZMOI.md`, « Les cinq mouvements », puis les fonctions qu'il nomme ; joue la maquette cinq minutes avant d'écrire.
- **D'abord les signatures** des « Noms convenus », chacune dessinant sa forme au repos, en un commit (titre : « Contrat des mouvements ») : les pièces s'en servent tout de suite. `Contexte.age` vient de S800 ; d'ici là, un bouchon.
- **Les lois d'abord, sans écran** : l'enveloppe de la corde (52 rad/s, éteinte en un tiers de seconde), le chemin du courant, la phase de l'ambre, le tracé de gauche à droite. En lecture, l'âge d'une note se calcule de la position du moteur : il ne dit que les notes jouées à la main.
- **Ce que cela coûte** : une corde ne refait que sa zone, 1,8 s au plus ; le courant et la tête de lecture vont sur la toile du dessus ; l'ambre, sur six unités sous les noms. Rien ne tourne quand rien ne bouge.
- **Le fil du son** (ajouté le 2 janvier à 15 h 10 : S800 a vu qu'il n'était à personne) : une dixième pièce, `fil`, dans le couloir `C.fil`. De la règle d'accords au son, puis à la sortie : chaque note du bras choisi y court (`courant`), à sa teinte, d'où elle est tombée dans la grille.
- **Aussi** : ce que MIX et LIVE peuvent prendre (un fader qui vibre, une scène qui attend en tirets), prêt à poser par S810.
- **Vérifier** : `essais/unitaires/compose-mouvement.test.ts` ; une page d'essai qui montre les cinq, photographiée à trois instants.
- **Fini quand** : à côté de la maquette, chaque mouvement a la même durée et la même ampleur, mesurées ; « réduire les animations » les arrête tous ; dix cordes et trois courants à la fois restent sous 1 ms.

### S804 · La grille des notes · Opus 5.6 `high` · L
- **Attend** : rien.
- **En un mot** : On lit les notes d'un coup d'œil : leur nom, leur force, celles de l'accord, et la batterie derrière.
- **Écrit dans** : `mac/app/src/interface/bureau/compo/grille.ts`, `mac/app/src/interface/bureau/compo/bande.ts`, `mac/app/src/interface/bureau/compo/reperes/`, `mac/app/src/interface/bureau/compo/forces.ts`, `mac/app/src/interface/bureau/compo/zoom.svelte.ts`, `mac/app/src/interface/bureau/compo/zones-grille.ts`
- **Tes choix** : `n-accord`, `n-force`, `n-etat`, `n-nom`, `n-zoom`, `au-fantome`
- **Les notes de l'accord** : un repère sur leurs lignes, sous chaque accord, à la place où il tombe ; il change avec la section. L'accord se demande par `accordAu` (`../bras/accords.ts`), jamais à la liste : S823 y branche les suites.
- **La force** se voit dans la note, du pâle au plein ; sous la grille, une bande où l'on peint les forces d'un trait, un seul « défaire ». Elle prend la place du filigrane quand on la déplie.
- **Le nom** (`nomDeNote`, `../composants/touches.ts`) dans une note assez longue, soit 24, 12 ou 6 unités par pas à 1, 2 ou 4 mesures ; au-dessus, ce que vaut la sélection (« 3 NOTES · C#4 TO F#4 · VEL 60–100 »).
- **Zoomer** : ⌘ molette de côté, ⌥ molette en hauteur, et une petite carte de la phrase, seulement quand on a zoomé. Le zoom est à l'écran, pas au morceau.
- **En filigrane** (`voir`, `compo/loi.ts`) : un autre bras, à sa teinte et en pâle ; on choisit lequel, ou aucun, d'un clic sur son nom. D'office, la batterie sous une basse, les accords sous une mélodie. Le toucher mène à ce bras.
- **Le coût** : `X.pasEntier` refait aujourd'hui la grille à chaque pas (`compo/grille.ts:44, 158`), même sans note sous condition : la tête de lecture et les éclats sortent de la grille.
- **Vérifier** : `essais/unitaires/compose-grille.test.ts`, `essais/app/compose-grille.test.ts` ; `bureau-grille`, sans puis avec fenêtre.
- **Fini quand** : huit mesures pleines, le filigrane et les repères restent sous 4 ms en lecture ; peindre cent forces se défait en une fois ; rien ne se recouvre à 1180 × 760.

### S805 · La batterie · Sonnet 5.6 `high` · M
- **Attend** : rien.
- **En un mot** : Chaque fût dit son son, son onde, s'il frappe, et chaque frappe dit sa force.
- **Écrit dans** : `mac/app/src/interface/bureau/compo/kit.ts`, `mac/app/src/interface/bureau/compo/energie.ts`, `mac/app/src/interface/bureau/compo/jeu.svelte.ts`, `mac/app/src/interface/bureau/compo/futs/`, `mac/app/src/interface/bureau/compo/zones-kit.ts`
- **Tes choix** : `f-force`, `f-tete`, `f-onde`, `f-nom`, `f-regle`
- **Devant chaque ligne** : le nom, le son dessous (« 909 LONG »), une petite onde, M, S, et un témoin qui s'allume à la frappe. L'onde vient du moteur (`ondes.de`, une `place` par piste et par fût), dessinée par `formeDuSon` (`../modes/zones/futs/petite.ts`) ; le nom, `sonDuFut` (`modele/futs/prendre.ts`) ; le témoin, `niveaux.futs`. Un fût écouté seul allume le S du bras.
- **La frappe** : grande et pleine, elle est forte ; petite et pâle, douce ; deux points, un roulement ; en tirets, une chance. Au-dessus, les temps numérotés.
- **La place** : huit fûts de 16 à 18 unités dans COMPOSE, ENERGY comprise. L'onde part la première, puis le nom du son ; M et S restent.
- **Vérifier** : `essais/unitaires/compose-batterie.test.ts`, `essais/app/compose-batterie.test.ts` ; `bureau-batterie`, sans fenêtre.
- **Fini quand** : huit fûts se lisent à 1180 × 760, aucun mot coupé ; la grille montre toujours, au pas près, ce que le moteur joue.

### S806 · La barre du haut · Sonnet 5.6 `high` · M
- **Attend** : rien.
- **En un mot** : La section qui joue, le temps, le niveau, la charge et le clic, toujours sous les yeux.
- **Écrit dans** : `mac/app/src/interface/bureau/barre.ts`, `mac/app/src/interface/bureau/barre/`, `mac/app/src/interface/etat/live.svelte.ts`
- **Tes choix** : `h-scene`, `h-sortie`, `h-charge`, `h-ton`, `h-temps`, `h-metro`, `h-frise`
- **Ce qui s'ajoute** : la section qui joue et où elle en est (« VERSE · 3/16 »), en ambre celle qui attend ; LOOP et SONG (`lecture`, S800 ; d'ici là un bouchon) ; la tonalité, qui s'ouvre d'un clic ; le temps écoulé et la durée ; CLICK ; deux traits fins pour ce qui sort, un point rouge quand le limiteur travaille ; la charge, ambre au-dessus de 70 %, et les décrochages.
- **La frise** : sous la barre, les sections à leur longueur et la tête de lecture ; un clic y mène. Dans COMPOSE, la carte la remplace : la frise ne se montre que dans MIX et LIVE.
- **Ce qui existe** : `live.moment`, `avantLaScene()` (`live/attente.svelte.ts`), `niveaux.tranches[7]`, `intensite_morceau`, `baisses.limiteur`, `magasin.charge`, `tonalite()` (`../etat/vues.ts`), `metronome.clic`, `atelier.lireLeMorceau`, `atelier.partirDe`. La durée vient de `secondes` (S801).
- **La place** : à 1180 × 760, il reste 7 unités à droite des lieux : la barre est déjà pleine. Ce qui cède, dans l'ordre : la durée, la charge (elle revient dès qu'elle passe 70 %), la tonalité. REC, CAPTURE, le point de retour, défaire et le tempo restent où ils sont.
- **Une zone à part** pour ce qui bouge à chaque image ; les mots, eux, ne se refont qu'au pas.
- **Vérifier** : `essais/unitaires/compose-barre.test.ts`, `essais/app/compose-barre.test.ts` ; `bureau-socle`, `bureau-tour`.
- **Fini quand** : rien ne se chevauche aux six tailles, avec le nom de morceau le plus long ; la section et le temps dits sont ceux du moteur ; la barre coûte moins de 0,5 ms par image.

### S807 · Les valeurs, et le dessin qui vit · Opus 5.6 `high` · L
- **Attend** : rien.
- **En un mot** : Chaque réglage dit son unité, sa course et ce qu'il vaut en musique ; son dessin bouge avec le son.
- **Écrit dans** : `mac/app/src/interface/bureau/panneaux/reglage/`, `mac/app/src/interface/bureau/panneaux/son/`, `mac/app/src/interface/bureau/taper.ts`, `mac/app/src/interface/bureau/dessin.ts`, `mac/app/essais/app/bureau-mots.ts`
- **Tes choix** : `v-unite`, `v-bornes`, `v-musique`, `v-module`, `v-clic`, `d-petit`, `j-vivant`
- **Une seule pièce** dessine un réglage partout (`panneaux/reglage/ligne.ts`) : ce que tu y fais vaut pour COMPOSE, SOUND et MIX. Ses signatures ne changent pas.
- **L'unité** à côté du nombre, plus petite (389 réglages sur 622 en ont une), jamais dans `dit`, qui se relit comme un nombre ; `estDuRegistre` dit si c'est la vraie valeur. Le détecteur de mots (`bureau-mots.ts`) refuse deux mots trop proches : apprends-lui qu'une unité va avec son nombre, sans l'affaiblir pour le reste. Dessous, les bornes aux deux bouts du trait (`ecrit().bornes`), un cran au repos ; puis l'équivalent musical : la note d'une fréquence, la division d'un temps au tempo, l'intervalle d'un nombre de demi-tons. `noteDeHz` (`modele/futs/huit.ts`) et `DIVISIONS` (`../bras/sound/mouvement.ts`) existent ; les intervalles sont à écrire.
- **Ce que mène un LFO** : un trait plus large dit d'où à où le réglage va, un point le suit : `balayage` (`../ecrans/son/modulations.ts`), `placeMenee` (`sound/liens.ts`), `regards.modulations`. SOUND a déjà le point.
- **Un clic sur un nombre** ouvre le champ (`taperCela`). Cliquer choisissait, deux clics remettaient ; c'est le mot qui choisit désormais, et tirer règle comme avant. Le champ ouvert, les lettres du Mac ne jouent pas. `bureau-finir` clique puis frappe Entrée : à récrire.
- **Le grand dessin**, en haut du panneau : il montre ce qu'on touche, une note de la grille comme une molette. Il vit avec ce que mesure le moteur : l'iris respire avec le filtre qu'un LFO ouvre, l'arc-en-ciel s'étire avec la queue de la réverbe. Les dessins ne se retouchent pas : on leur donne un autre état (`dessin.ts`). Les wagons des montagnes semblent suivre le bras des accords, pas le bras choisi : à regarder.
- **Vérifier** : `essais/unitaires/compose-valeurs.test.ts` (les 622 réglages du registre ont une unité juste ou n'en ont pas), `essais/app/compose-valeurs.test.ts` ; `bureau-regler`, `bureau-taper`.
- **Fini quand** : aucun mot coupé aux six tailles, dans les trois lieux ; le point qui suit un LFO est à moins d'un centième de ce que dit le moteur ; à l'arrêt, rien ne se redessine.

### S808 · Voir le son · Opus 5.6 `high` · L
- **Attend** : rien.
- **En un mot** : L'onde, le filtre qu'on tire sur le spectre, l'enveloppe et les LFO qui bougent, et qui mène quoi.
- **Écrit dans** : `mac/app/src/interface/bureau/sound/voir/`, `mac/app/src/interface/bureau/sound/spectre.ts`, `mac/app/src/interface/bureau/sound/courbe.ts`, `mac/app/src/interface/bureau/sound/bouge.ts`, `mac/app/src/interface/bureau/sound/liens.ts`, `mac/app/src/interface/bureau/compose/mesures/`
- **Tes choix** : `s-onde`, `s-filtre`, `s-env`, `s-liens`, `s-lfo`
- **À voir** : `forme` de la maquette, en bas du panneau de droite, et la planche 11.
- **Cinq vues**, chacune une fonction qui se dessine dans la boîte qu'on lui donne : SOUND les montre en grand, la pièce `mesures` de COMPOSE en petit (l'onde, le filtre, ce qui sort).
- **L'onde** : le son après l'étape qu'on regarde, calée sur un passage par zéro. **Le filtre** : sa courbe par-dessus le spectre ; tirer de côté règle la coupure, en hauteur la résonance. **L'enveloppe** : un point y court à chaque note, chaque temps s'écrit sous son segment. **Les LFO** : les quatre en petite onde qui avance, avec ce qu'ils visent. **Qui bouge quoi** : une liste courte (« LFO 2 → CUTOFF +25 »), un clic y mène.
- **Rien n'est demandé au moteur** quand personne ne regarde (`atelier.regards`). Les courbes viennent des lois qui existent : `courbe` et `frequenceDe` (`../ecrans/son/filtre.ts`), `teteDuLfo` (`../ecrans/modulation/sources.ts`), `liensDe` (`../etabli/sections/sound/etapes/motion/liens.ts`).
- **Quatre pièges** : le spectre encadre les effets, le filtre est avant eux ; une voyelle n'a pas de coupure ; ENV → CUTOFF et VEL → VOLUME sont des réglages, pas des fils, et la liste doit les dire quand même ; un LFO sans fil, le moteur n'en dit rien. La place de l'enveloppe vient de S812.
- **Vérifier** : `essais/unitaires/compose-voir.test.ts`, `essais/app/compose-voir.test.ts` ; `bureau-sound`.
- **Fini quand** : la courbe du filtre et la réponse mesurée du moteur se suivent à 1 dB près ; les cinq vues ensemble restent sous 1,5 ms.

### S809 · La banque · Opus 5.6 `high` · L
- **Attend** : rien.
- **En un mot** : Choisir un son sans perdre ses notes de vue : la banque s'ouvre entre la grille et le son.
- **Écrit dans** : `mac/app/src/interface/bureau/banque/`, `mac/app/src/interface/bureau/feuilles/banque/`, `mac/app/src/interface/bureau/panneaux/banque/`, `mac/app/src/interface/bureau/compose/banque/`
- **Tes choix** : `q-lignes`, `q-fav`, `q-tags`, `vi-sons`
- **Des lignes qui décrivent** : une étoile, le nom, deux mots, la forme de son volume, sa durée. Ces mesures sont déjà dans chaque son (`description`, `forme`, `mesures.duree`), vides pour les siens : les mesurer en les gardant. **Huit mots** qu'on allume : DARK, BRIGHT, SOFT, DIRTY, WOOD, METAL, WIDE, BREATH. (`filtrer({ caracteres })`, `../ecrans/sonotheque/catalogue.ts`). **FAVORITES et RECENT** en tête des familles, gardés dans l'app (`stockage()`), pas dans le morceau ; pas par `tri.garder`, ‹ › ne passerait plus que par eux.
- **La bande**, dans COMPOSE (le contrat de S800 sera là quand tu y viendras) : 256 unités de large entre la grille et le son ; la grille en garde 334. `banque.ouverte` remplace la feuille (`banque/etat.svelte.ts:165, 320, 345, 393, 397`). VARY, BLEND et KEEP prennent la place des effets, sous les huit molettes. L'ouvrir rend l'idée qui attendait : l'app n'essaie qu'une chose à la fois. Ses lettres cherchent ; celles du bas ne jouent pas tant qu'elle est ouverte. FILES et REC SAMPLE restent une feuille.
- **Un son tiré sur un bras** le lui donne (`vi-glisser`, avec S820).
- **Vérifier** : `essais/unitaires/compose-banque.test.ts`, `essais/app/compose-banque.test.ts` ; `bureau-banque`, `bureau-fichiers`.
- **Fini quand** : la liste s'ouvre en moins de 50 ms ; écouter vingt sons pendant que la boucle tourne n'écrit rien ; fermer rend le son d'avant.

### S810 · MIX et LIVE · Sonnet 5.6 `high` · M
- **Attend** : rien.
- **En un mot** : Des faders gradués, des noms entiers, et la section qui vient en grand.
- **Écrit dans** : `mac/app/src/interface/bureau/mix/`, `mac/app/src/interface/bureau/lieux/mix/`, `mac/app/src/interface/bureau/panneaux/mix/`, `mac/app/src/interface/bureau/live/scenes.ts`, `mac/app/src/interface/bureau/live/attente.svelte.ts`, `mac/app/src/interface/bureau/live/colonnes.ts`, `mac/app/src/interface/bureau/lieux/live/`
- **Tes choix** : `m-echelle`, `m-valeurs`, `m-crete`, `m-noms`, `l-avance`, `l-suite`
- **MIX** : 0, −6, −12, −24, −48 le long des faders ; un nombre à côté de PAN, ECHO, REVERB, et des cibles plus larges ; la crête reste marquée, un point rouge dit que ce qui sort a saturé, jusqu'au clic (seul ALL sature) ; les noms sur deux lignes, plus jamais « WARM et MAMMO ».
- **LIVE** : un trait avance sous la scène qui joue, « 3/16 » à la place de son nombre de mesures ; « DROP IN 2 BARS » en grand, en ambre, au-dessus de la grille, en tirets qui marchent (`ambre`, S803 ; un bouchon d'ici là).
- **`mix/colonnes.ts`** sert aussi à LIVE, aux effets en ligne et bientôt à la console : ce qu'il exporte garde sa forme (`uneLigne`, `placeDuVolume`). Ce qui avance a sa zone, sinon les 64 cases se refont.
- **Vérifier** : `essais/app/compose-mix-live.test.ts` ; `bureau-mix`, `bureau-live`, sans puis avec fenêtre.
- **Fini quand** : onze tranches se lisent à 1180 × 760 sans un nom coupé ; le compte des mesures est celui du moteur ; regarder MIX n'écrit toujours rien.

### S811 · Les morceaux et l'export · Sonnet 5.6 `high` · M
- **Attend** : rien.
- **En un mot** : Chaque morceau a sa fiche, et l'export dit d'avance ce qu'il va faire.
- **Écrit dans** : `mac/app/src/interface/bureau/feuilles/songs/`, `mac/app/src/interface/bureau/feuilles/export/`, `mac/app/src/interface/bureau/appareils.ts`
- **Tes choix** : `p-morceaux`, `p-export`
- **Une fiche par morceau** : tempo, tonalité, durée, ses bras à leur teinte, la forme de ses sections, la dernière ouverture. On trie, on cherche. `pochetteDe` (`../etabli/sections/song/lois.ts`) et `resumer` (`ds/devenir.ts`) en font déjà la moitié ; la durée vient de `secondes` (S801). Un morceau de la liste se lit un à la fois, et celui qui est encore dans iCloud ne se lit pas.
- **L'export** : le poids du fichier, le temps qu'il faudra, l'intensité du résultat, avant de partir. Le temps s'estime d'après le dernier export, et se dit estimé (« ABOUT 40 S ») ; l'intensité se lit avant sur ce qui vient de jouer, après sur le fichier (S812).
- **Vérifier** : `essais/unitaires/compose-morceaux.test.ts`, `essais/app/compose-morceaux.test.ts` ; `bureau-songs`.
- **Fini quand** : cent morceaux défilent sans un à-coup ; le poids annoncé tombe à 5 % près, l'intensité à 1 LUFS.

## Groupe 2 · Dès qu'un contrat est posé

Les pièces du nouvel écran, et ce qui manque au moteur. Chacune part à la minute où ce qu'elle attend est réuni, sans attendre les autres.

### S812 · Ce que le moteur doit encore dire · Opus 5.6 `high` · M
- **Attend** : S802.
- **En un mot** : Quatre mesures qui manquent aux écrans : la charge de chaque bras, les niveaux le long de la chaîne, l'enveloppe, l'intensité d'un export.
- **Écrit dans** : `mac/moteur/src/mixage/`, `mac/moteur/src/effets/`, `mac/moteur/src/voix/`, `mac/moteur/src/lien/`, `mac/moteur/src/outils/`, `mac/moteur/essais/`, `mac/app/src/interface/etat/magasin.svelte.ts`, `mac/app/src/interface/etat/regards.svelte.ts`
- **Aujourd'hui** : la charge est celle du tout ; l'onde se mesure à chaque étage de la voix, pas entre deux effets ; une enveloppe ne dit pas où elle en est ; l'intensité d'un export se calcule au rendu et se perd.
- **Quatre bouchons à ôter côté écran**, chacun prêt à lire ta mesure : `bureau/compose/son/niveau.ts` (le niveau entre deux effets, et avant ceux d'un kit, S825), `bureau/barre/bouchons.ts` (la charge de chaque bras, S806), `ouEnEstLEnveloppe` de `bureau/sound/voir/communs.ts` (S808), `sortie.mesure` de `bureau/feuilles/export/etat.svelte.ts` (l'intensité d'un export, à effacer quand le morceau change, S811).
- **Deux choses que S808 t'a laissées** : l'enveloppe se branche au bouchon `ouEnEstLEnveloppe` (`bureau/sound/voir/communs.ts`), qui sait déjà lire le message 57304 ; et `onde()` (`mixage/spectre.cpp`) borne à ±1 ce qu'elle envoie, donc un son poussé montre des plateaux qui ne sont pas dans le son.
- **Seulement quand on les regarde**, comme les sondes et les spectres (`ecoute`), sauf l'export. Le fil du son ne prend ni mémoire ni verrou pour elles.
- **Les écrans** les lisent par `atelier.regards` : S806 (la charge), S825 (les niveaux), S808 (l'enveloppe), S811 (l'export) se servent d'un bouchon d'ici là.
- **Vérifier** : un essai par mesure, contre une valeur connue ; RealtimeSanitizer sur tes essais ; les empreintes des morceaux.
- **Fini quand** : personne ne regarde, mêmes octets et même charge qu'avant ; l'intensité dite est celle que mesure le fichier, à 0,1 LUFS.

### S820 · La carte du morceau · Opus 5.6 `high` · L
- **Attend** : S800 (son contrat), S801 (son contrat).
- **En un mot** : En haut, tous les bras par toutes les sections : qui joue où, et la tête de lecture dessus.
- **Écrit dans** : `mac/app/src/interface/bureau/compose/carte/`
- **Tes choix** : `fo-carte`, `mo-seules`, `vi-dupliquer`, `vi-glisser`
- **À voir** : les planches 01, 04, 08 et 09 ; `carte` et `colonnes` de la maquette.
- **Ce qu'elle montre** : le nom de chaque section, ses mesures, une colonne large comme elle dure ; dans chaque case, les coups du motif ; le même motif qu'à gauche, et le trait continue. Un seul cadre, la case qu'on écrit, et ses deux traits qui l'ouvrent sur la grille. Ce qui attend la mesure : `ambre`, et le compte des temps.
- **Ce qu'on y fait** : cliquer une case la montre, et en LOOP y passe à la barre ; ⌘D ou « + » duplique, tirer un nom en tenant ⌥ aussi ; tirer un nom le range ; deux clics le nomment ; tirer le bord d'une section change ses mesures ; tirer une case sur une autre y copie son motif ; le clic droit : couper ici, retirer la section. La séparation du bas se tire (`compose.partage`).
- **Ce qu'on tire d'ailleurs** (un son de la banque, un effet de la chaîne) passe par `compose.tire` : la case s'éclaire, le lâcher dit où.
- **Ranger une section** se fait par `atelier.faire` **sans numéro de geste** : avec un numéro, « défaire » ne dirait pas au moteur où est passée la section qui joue.
- **Seize sections** dans 350 unités : 22 chacune, trois lettres au plus ; la largeur dit la durée.
- **Ne lis pas `atelier.projet` en dessinant** : la carte se referait à chaque cran d'un fader. Un `$derived` de ce qu'elle montre. La tête de lecture et l'ambre sont des zones étroites, `dessus`.
- **Vérifier** : `essais/app/compose-carte.test.ts` ; trois mille gestes au hasard (`essais/app/bureau-hasard.ts`).
- **Fini quand** : dupliquer, ranger, nommer, copier, retirer se font à la souris seule et se défont en une fois ; huit bras et seize sections se lisent à 1180 × 760 ; une image reste sous 4 ms.

### S821 · Les bras et la pieuvre · Opus 5.6 `high` · L
- **Attend** : S800 (son contrat).
- **En un mot** : Chaque bras est une petite console : M, S, volume en dB, niveau. Et elle les tient tous.
- **Écrit dans** : `mac/app/src/interface/bureau/compose/console/`, `mac/app/src/interface/bureau/compose/poulpe/`, `mac/app/src/interface/bureau/colonne.ts`, `mac/app/src/interface/bureau/gestes.ts`
- **Tes choix** : `c-console`, `b-joue`, `b-actes`, `b-niveau`, `j-pieuvre`
- **À voir** : les planches 01 et 07 ; `bras` et `pieuvre` de la maquette ; « Les cinq mouvements » de son `LISEZMOI.md`.
- **La console** : le signe, le nom, le son en entier, M, S, un fader avec sa valeur en dB (`uneLigne`, `mix/colonnes.ts:108`), le niveau qui vit dessous. Une ligne fait 24 points au moins. « ··· » et le clic droit : TYPE, NAME, SOLO, COPY, REMOVE. Les gestes d'aujourd'hui restent, et les noms des cibles aussi (`ligne 2`, `couper 3`) : les essais les cherchent.
- **La pieuvre** : sa tête et ses yeux sont ceux du Pupitre (`pupitre/ecrans/poulpe.js`), à prendre, pas à redessiner ; ses bras sont neufs, par `bras` de `mouvement.ts`. Le bras choisi est blanc ; un bras coupé se range ; la main tombe sur la piste quand elle joue ; elle bat avec la grosse caisse ; elle regarde ce qu'on touche ; rien ne bouge depuis une demi-minute, elle s'endort. À l'arrêt il n'y a pas d'horloge, et les bras n'ondulent pas : `battement.tenir` en donne une le temps d'un geste, jamais pour rien.
- **Un son ou un effet tiré sur un bras** (`compose.tire`) : la ligne s'éclaire, et dit ce que fera le lâcher.
- **La colonne d'avant** (LIVE, les feuilles) gagne la même chose : ce qui joue, ce qui attend, le niveau, « ··· ».
- **Vérifier** : `essais/app/compose-bras.test.ts` ; `bureau-socle`, sans fenêtre.
- **Fini quand** : chaque geste de la colonne d'avant se fait ici ; huit bras tiennent à 1180 × 760 ; « réduire les animations » l'immobilise ; une image reste sous 4 ms, les huit bras en mouvement.

### S822 · La règle d'accords · Opus 5.6 `high` · L
- **Attend** : S800 (son contrat), S823 (son contrat).
- **En un mot** : Les accords de la section, au-dessus de la grille, et la ligne HARMONY sur la carte.
- **Écrit dans** : `mac/app/src/interface/bureau/compose/accords/`, `mac/app/src/interface/bureau/harmonie/suite.ts`, `mac/app/src/interface/bureau/harmonie/accord.svelte.ts`, `mac/app/src/interface/bureau/harmonie/cote.svelte.ts`, `mac/app/src/interface/bureau/panneaux/accord/`, `mac/app/src/interface/bureau/panneaux/morceau/`, `mac/app/src/interface/bureau/feuilles/scene/`
- **Tes choix** : `ac-section`, `dr-surplace`
- **À voir** : les planches 02, 03 et 09 ; `harmonie`, `editeur`, `popover` et `toucherAccords` de la maquette : c'est le comportement voulu, au geste près.
- **La règle** : chaque accord à la place où il tombe sur la grille ; cliquer l'ouvre **sur place**, tirer son bord le fait commencer plus tôt ou plus tard, au temps ; « + » en ajoute un. L'accord ouvert : les sept de la gamme, les trente et une sortes (ANY CHORD), INVERT, SPREAD, OCTAVE, SPLIT, REMOVE, LINK. Le panneau du son, à droite, ne bouge plus.
- **Pour quelles sections** : ONLY IN cette section, d'office ; ALSO IN celles qui jouent les mêmes, que la carte éclaire. Retoucher une suite partagée la détache (`detacher`) ; l'écran le dit d'une phrase. Après `detacher`, le rang de chaque accord est neuf : `accordsEntendus(p, scene)` dit d'où il vient.
- **HARMONY**, sous le nom des sections : les degrés de chacune ; la même suite qu'à gauche, et le trait continue ; tirer la ligne d'une section sur une autre lui donne ses accords. À côté, la tonalité : un clic ouvre sur place KEY, SCALE, SWING et TAP.
- **Vérifier** : `essais/unitaires/compose-accords.test.ts`, `essais/app/compose-accords.test.ts` ; `bureau-harmonie`.
- **Fini quand** : changer un accord dans VERSE laisse INTRO, BREAK et DROP à l'octet près ; chaque geste se défait en une fois ; ce que dit la règle est ce que joue le moteur, relevé en notes, d'une section à l'autre.

### S823 · Le morceau apprend les accords par section · Opus 5.6 `high` · L
- **Attend** : S802 (son contrat).
- **En un mot** : Le morceau garde une suite d'accords par section, et tout ce qui lit un accord lit la bonne.
- **Écrit dans** : `mac/app/src/modele/suites.ts`, `mac/app/src/modele/lire.ts`, `mac/app/src/modele/ecrire.ts`, `mac/app/src/modele/operations.ts`, `mac/app/src/modele/projet.ts`, `mac/app/src/modele/imprimer.ts`, `mac/app/src/modele/versDs.ts`, `mac/app/src/interface/etat/suite.svelte.ts`, `mac/app/src/interface/ecrans/pas/partition.ts`, `mac/app/src/interface/bras/chords/loi.ts`, `mac/contrats/PROJET.md`, `mac/contrats/VERS-DS.md`, `mac/contrats/vecteurs/projets/`
- **Avant tout** : fusionne le contrat de S802 (`80839216`, « Contrat des sections »), qui n'est pas encore dans la branche du plan. Il fait échouer 21 essais de l'app, et c'est à toi de les rendre verts, en premier : `projet.ts:381` et `lire.ts:630` ne gardent que seize accords, et `bureau-reste` veut savoir où se règlent les dix-sept réglages neufs.
- **Ensuite `suites.ts` et `etat/suite.svelte.ts`**, aux signatures des « Noms convenus », en un commit (titre : « Contrat des suites d'accords »). Dis `contrat` à la page de suivi et au pilote : S822 l'attend.
- **Un rang d'accord est toujours l'adresse entière** (suite × 16 + place). `inserer_accord`, `retirer_accord` et `deplacer_accord` en déduisent la suite : sans cela, un accord ajouté à A décale B (`operations.ts:443`).
- **Le format** : version 10, seulement quand une section a sa suite ou que `morceau.repart` vaut 1 (le modèle : `depasseLaHuitieme`, `ecrire.ts:290`). `LUE_PAR_L_IPHONE` reste à 9 : la feuille des morceaux le dit déjà.
- **Partout où l'on lit un accord**, une ligne, pour passer par la suite de la scène qu'on entend : `Partition` (86 à 165) d'abord, puis `etat/accords.ts:92`, `etat/capture.ts:76`, les pages du Pupitre, `bras/` (bande, pas, rec), `bureau/` (`compo/bande`, `dessin`, `entendre`, `bandes/jouer/touches`, `rec/`), `etabli/`. REC écrit le degré d'une basse sous l'accord entendu (`bras/rec/lois.ts:122`) : la mauvaise suite y écrirait de fausses notes. L'ancienne fenêtre reste sur A.
- **Une boucle imprimée** se lit à la place absolue : un bras qui suit les accords hors de A ne s'imprime plus, et `pourquoiPasImprimer` le dit.
- **Vers la DS** : elle n'a qu'une suite. Elle reçoit celle que jouent le plus de ses huit scènes, et l'écran dit ce qui se perd (`versDs.ts:714`, une perte de plus).
- **La gamme** : changer KEY ou SCALE transpose toutes les suites (`bras/chords/loi.ts:161`).
- **Vérifier** : les essais de `modele/` ; `pas-partition`, `bras-rec`, `bureau-harmonie`, `huit-lettres`, `lire`, `imprimer`, sans fenêtre.
- **Fini quand** : un morceau d'avant garde sa version et ses octets ; un morceau à quatre suites s'écrit, se relit, se défait, et envoie au moteur ce qu'on lit à l'écran ; une prise de REC dans une section à part écrit les bons degrés.

### S824 · Écrire dans une section · Opus 5.6 `xhigh` · L
- **Attend** : S800 (son contrat), S801 (son contrat).
- **En un mot** : On n'écrit plus dans une lettre, mais dans la section qu'on regarde ; son motif devient le sien tout seul.
- **Écrit dans** : `mac/app/src/interface/bureau/compose/editeur/`, `mac/app/src/interface/bureau/compo/etat.svelte.ts`, `mac/app/src/interface/bureau/compo/souris.ts`, `mac/app/src/interface/bureau/compo/touches.ts`, `mac/app/src/interface/bureau/compo/actes.ts`, `mac/app/src/interface/bureau/compo/loi.ts`, `mac/app/src/interface/bureau/compo/entendre.ts`, `mac/app/src/interface/bureau/harmonie/idee.svelte.ts`, `mac/app/src/interface/bureau/boucle/tranches.ts`
- **Aujourd'hui** la grille montre la lettre que dit le moteur (`compo/etat.svelte.ts:56`). Dans COMPOSE, elle montre celle que joue `compose.section`, qu'on l'entende ou non. Dans COMPO, rien ne change : `bureau.lieu` décide.
- **Le premier geste d'une écriture passe par `chezElle`** : la copie, puis la lettre, puis les notes, sous un même numéro. Un geste garde la lettre de son départ (`souris.ts:80-136`) : son deuxième mouvement récrirait la lettre partagée. La sélection contient la lettre (`etat.svelte.ts:63`) : la refaire, sans perdre les notes prises ni recadrer les lignes sous la souris.
- **Plus de place** (`avec` n'est pas vide) : on écrit quand même, et l'écran dit quelles sections changent aussi ; `recouvre` nomme les lettres oubliées que la copie remplace. `chezElle` ne rallume pas un bras qui se tait : c'est `faireJouer`.
- **Passer de deux à quatre mesures** range le bras (`allongerLeBras`) au lieu de jouer la lettre d'une autre section.
- **La pièce `editeur`** pose dans sa boîte ce qui existe : hauteurs, grille, bande, kit, énergie, réglages du pas. Sous la grille, un autre bras en filigrane vient de S804.
- **Aussi** : tirer une note en tenant ⌥ la copie (`vi-glisser`, avec S820).
- **La tête de lecture quand une section repart** (ajouté à 15 h 40) : `teteFine`, `moment` et le fil du son comptent depuis le début du morceau ; retrancher `ouSuite().motifs`, aux trois endroits par une seule fonction.
- **Vérifier** : `essais/unitaires/compose-ecrire.test.ts`, `essais/app/compose-ecrire.test.ts` ; `bureau-grille`, `bureau-boucle`, sans puis avec fenêtre.
- **Fini quand** : écrire dans une section copiée laisse l'original à l'octet près ; cinq mille gestes au hasard, dans des sections au hasard, n'en changent jamais une autre sans que l'écran l'ait dit ; un « défaire » par geste.

### S825 · Le son en entier, sur place · Opus 5.6 `high` · L
- **Attend** : S800 (son contrat), S808.
- **En un mot** : Toute la chaîne du son s'ouvre à la place des notes, et se referme d'un Échap.
- **Écrit dans** : `mac/app/src/interface/bureau/compose/son/`, `mac/app/src/interface/bureau/sound/place.ts`, `mac/app/src/interface/bureau/sound/etat.svelte.ts`, `mac/app/src/interface/bureau/sound/chaine.ts`, `mac/app/src/interface/bureau/sound/cote.ts`, `mac/app/src/interface/bureau/sound/enLigne.ts`, `mac/app/src/interface/bureau/lieux/sound/`
- **Tes choix** : `li-trois`, `ch-cartes`
- **La place** : SOUND demande 470 unités de haut, l'éditeur en a 282 à 300 sur 652. Ce qui tient : le grand dessin passe à droite ; restent la chaîne (54), les réglages sans le nom du son (227), et à côté le ruban, le spectre, comparer (208). `sound/place.ts` lit aujourd'hui la fenêtre : il doit ne lire que sa boîte.
- **Des étapes qui disent leur état** : sous chaque nom ses deux valeurs, un point allumé ou éteint, et entre deux étapes un petit niveau (`regards.onde(t, étage)` avant les effets ; entre deux effets, S812 ; un kit n'a que deux étages). Les vignettes qu'on ne regarde pas se figent : la chaîne dépasse déjà 4 ms sur l'effet en anneau (`mac/build/bureau-tour.txt`).
- **Un effet tiré sur un bras** s'y copie, avec ses réglages (`vi-glisser`, avec S820 et S821).
- **Les vues de S808** (l'onde, le filtre, l'enveloppe, les LFO, qui bouge quoi) se posent en une ligne chacune, et demandent seules leurs mesures (`sound/voir/LISEZMOI.md`). Donne `aller` à `lesLfo` et à `quiBougeQuoi`, sinon leurs clics mènent encore à SOUND.
- **Qui y menait** : « THE WHOLE SOUND », ALL SETTINGS, `sound/enLigne.ts:41, 57, 73`. Un réglage de MIX qui ouvrait l'écho, la réverbe ou ALL dans SOUND les ouvre ici, avec leur nom à la place du bras.
- **Vérifier** : `essais/app/compose-son.test.ts` ; `bureau-sound`, `bureau-greffons`, sans puis avec fenêtre.
- **Fini quand** : tout ce qui se règle dans SOUND se règle ici, à 1180 × 760 ; on entre et on sort sans que le son ni la section changent.

### S826 · La bulle, les mots, le clic droit · Opus 5.6 `high` · L
- **Attend** : S800 (son contrat).
- **En un mot** : Partout, une phrase dit ce qu'on regarde, et le clic droit dit ce qu'on peut y faire.
- **Écrit dans** : `mac/app/src/interface/bureau/aide/`, `mac/app/src/interface/bureau/souris.ts`, `mac/app/src/interface/bureau/feuilles/reglages/raccourcis.ts`
- **Tes choix** : `a-bulle`, `a-mots`, `t-droit`
- **Rien ne se dessine aujourd'hui par-dessus les zones** : la bulle et le menu vont sur la toile du dessus (S800).
- **La bulle** : après une demi-seconde sans bouger, une phrase en anglais à côté du réglage, sur la toile du dessus ; elle s'en va au premier geste et ne recouvre pas ce qu'elle explique. Une phrase par réglage qu'on montre : le registre en a 192, le reste est à écrire ; un essai réclame celles qui manquent.
- **Le clic droit** : un menu de mots, avec leurs raccourcis, d'après ce que la cible sait déjà faire (`Actes.menu`, du contrat ; `enMots` et `COMMANDES` pour les raccourcis). Chacun des neuf gestes du bouton droit d'aujourd'hui devient la première ligne : il se fait toujours, en deux clics au lieu d'un ; M et S gardent le leur, direct. Une quinzaine d'essais s'en servent : récris ceux que cela casse.
- **Une douzaine de mots obscurs** (WHEN, NUDGE, ROLL, VEL, KEY, LINK…) : **écris d'abord la liste**, avant et après (WHEN, KEY et ROLL ont deux sens, CHOKE et LATE sont au registre, EARLY · LATE ne tient dans aucune case), dans ton message et dans la page de suivi (`toi/mots`) : l'utilisateur la relit avant que rien ne change. Son oui reçu, le pilote relance ta fiche pour ce point, sur le Mac et l'iPhone.
- **Vérifier** : `essais/unitaires/compose-aide.test.ts`, `essais/app/compose-aide.test.ts`.
- **Fini quand** : chaque cible de COMPOSE, MIX et LIVE a sa phrase et son menu ; aucune bulle ne sort de la fenêtre ; rien de ce qu'elles disent n'est faux (relu réglage par réglage dans le registre).

### S827 · ARRANGE, VARY et le dé · Opus 5.6 `high` · M
- **Attend** : S800 (son contrat), S801.
- **En un mot** : Une boucle devient un morceau en un clic, un motif change un peu, et un dé surprend partout.
- **Écrit dans** : `mac/app/src/interface/bureau/compose/ligne/`, `mac/app/src/modele/oreille/des.ts`, `mac/app/src/modele/oreille/forme.ts`
- **Tes choix** : `vi-arranger`, `vi-varier`, `j-de`
- **À voir** : la planche 08 ; `arranger`, `varier` et la ligne de `editeur` dans la maquette.
- **La ligne**, sous la règle : le bras et la section, IDEA, VARY, 1 2 4 8 BARS, PATTERN (qui s'ouvre sur place), SELECT, la corbeille ; les lettres n'y sont plus. CATCH pour une boucle.
- **ARRANGE** propose INTRO, BUILD, DROP, BREAK, OUTRO à partir de la section qui tourne (`arranger`, S801), en pointillé sur la carte : KEEP ou BACK. Se dessine sans se faire entendre : `atelier.essayer` ne sait pas défaire un changement de rang des scènes.
- **Les roulements**, que la page de choix lui promet (« où vont les roulements ») : `arranger` ne change encore que qui joue. Ajoute celui qui mène au DROP, à la dernière mesure du BUILD, sur un motif à elle (`chezElle`) ; sans place, sans roulement, et l'écran le dit.
- **ARRANGE se prend sans numéro de geste** (sinon « défaire » perd la section qui joue) ; **VARY**, par ses `etapes`, dans l'ordre, sous un même numéro.
- **VARY** : une autre proposition à chaque clic, KEEP ou BACK, un seul « défaire ».
- **Le dé** : un rythme, une suite d'accords, une chaîne d'effets, une section. Toujours dans la gamme, toujours une idée qui attend KEEP (`harmonie/idee.svelte.ts`, sans l'écrire). La graine se tient : le même dé redonne la même chose.
- **Vérifier** : `essais/unitaires/compose-oreille.test.ts` (mille tirages par sorte), `essais/app/compose-ligne.test.ts`.
- **Fini quand** : rien n'est écrit avant KEEP ; mille morceaux arrangés s'ouvrent et se jouent ; aucun dé ne sort de la gamme ni ne rend un bras muet.

### S828 · REC, les pads et LIVE suivent la section · Opus 5.6 `high` · M
- **Attend** : S824.
- **En un mot** : Enregistrer et jouer aux pads écrivent dans la section qu'on regarde, comme la souris.
- **Écrit dans** : `mac/app/src/interface/bureau/rec/`, `mac/app/src/interface/bureau/manettes/`, `mac/app/src/interface/bureau/live/loi.ts`, `mac/app/src/interface/bureau/bandes/jouer/`, `mac/app/src/interface/bureau/ds/choisir.ts`
- **REC** lit la lettre à la télémétrie, qui retarde (`rec/prise.svelte.ts:221-243`) : la lire au morceau, par la section. CAPTURE de même.
- **Les pads** écrivent à `ecriture.depart(tranche)` pour tout bras (`manettes/ecran.svelte.ts:78-132, 176`), et perdent leur sélection si la lettre change (153).
- **LIVE** : un clic sur une case ne propose que les motifs qu'une section joue, pas les secondes moitiés (`live/loi.ts:21`). Une case lancée à la main ne masque plus ce qu'on écrit.
- **Le clavier du Mac et la bande du bas** jouent les accords de la section qu'on entend.
- **Vérifier** : `bureau-rec`, `bureau-reprendre`, `bureau-manettes`, `bureau-live`, sans puis avec fenêtre, avec de faux appareils.
- **Fini quand** : une prise de quatre mesures faite dans DROP ne change que DROP ; les parcours des deux faux appareils passent dans COMPOSE.

### S829 · Le tour en six gestes · Sonnet 5.6 `high` · M
- **Attend** : S826.
- **En un mot** : Au premier lancement, l'app se montre toute seule : six gestes, à ton rythme.
- **Écrit dans** : `mac/app/src/interface/bureau/tour/`, `mac/app/src/interface/bureau/commandes.ts`
- **Tes choix** : `t-tour`
- **Six étapes** sur un morceau d'exemple, qu'on n'enregistre pas : lire, écrire un pas, changer un son, tourner un réglage, lancer une section, exporter. Chacune attend ton geste, montre du doigt (un trait, pas un cadre : il n'y en a qu'un à l'écran), et passe à la suivante. Chaque essai de l'app est un premier lancement : le tour n'y part que si l'essai le demande. On la saute quand on veut ; on la retrouve au menu Help.
- **Elle vise les cibles par leur nom** (`lecture`, `grille`, `réglage …`) : les noms ne changent pas d'un écran à l'autre, et l'essai les cherche tous.
- **Vérifier** : `essais/app/compose-tour.test.ts` : les six gestes d'affilée, puis sautés, puis repris.
- **Fini quand** : on va au bout à la souris seule ; un morceau ouvert avant le tour revient tel qu'il était.

## Groupe 3 · À côté, sans retenir personne

L'iPhone qui suit, et de la place pour plus de motifs.

### S830 · L'iPhone et l'iPad suivent · Opus 5.6 `high` · M
- **Attend** : S823.
- **En un mot** : Les accords par section s'ouvrent et s'écrivent aussi sur le téléphone.
- **Écrit dans** : `mac/app/src/interface/bras/chords/`, `mac/app/src/interface/bras/pages/chords/`, `mac/app/src/interface/bras/scenes/`, `mac/app/src/interface/bras/feuilles/scene/`, `mac/app/src/interface/etabli/sections/compose/chords/`, `mac/app/src/interface/textes/bras-chords.ts`, `mac/app/src/interface/textes/bras-scenes.ts`
- **CHORDS** écrit la suite de la section qu'on entend, et dit laquelle ; une section qui partage les siens le dit, et on l'en détache d'un toucher. La feuille d'une scène est pleine, cinq cases de 50 sur 256 (`feuille.ts:48`) : la sixième se range, les noms ne se coupent pas.
- **Rien d'autre ne change sur l'iPhone** : pas de carte, pas de console. C'est « le Mac d'abord ».
- **Vérifier** : `bras-chords`, `bras-scenes`, aux six tailles d'iPhone, sans puis avec fenêtre.
- **Fini quand** : un morceau à quatre suites écrit sur le Mac se lit, se change et revient ; un morceau d'avant ne change pas d'un octet.

### S831 · Deux fois plus de motifs · Opus 5.6 `xhigh` · L
- **Attend** : S812, S823.
- **En un mot** : Un bras garde huit motifs de deux mesures au lieu de quatre : assez pour que chaque section ait le sien.
- **Écrit dans** : `mac/contrats/adresses.json`, `mac/contrats/reglages/`, `mac/contrats/messages.json`, `mac/contrats/figes/`, `mac/moteur/src/sequence/`, `mac/moteur/src/lien/`, `mac/moteur/essais/`, `mac/app/src/modele/variations.ts`, `mac/app/src/modele/lire.ts`, `mac/app/src/modele/ecrire.ts`, `mac/app/src/modele/compiler.ts`
- **Pourquoi** : les 128 pas d'un bras font huit lettres d'une mesure. Une phrase de deux mesures en prend deux, une de quatre en prend quatre : à la troisième section différente, il n'y a plus de place.
- **256 pas, seize lettres, A à P.** Le chemin est celui de S730 (`mac/PLAN-PAS-ET-PRISES.md`, « Ce que laisse la session 6 ») : les adresses des 128 premiers ne bougent pas ; une boucle tourne dans le tour où elle commence, comme avant ; `piste_case` dit déjà 4 pour « se taire », les lettres de plus viennent après. `NOMBRES.pas` se lit à 31 endroits : les relever d'abord.
- **Les écrans à lettres** (LIVE, l'iPhone, les pads) montrent les huit premières, puis les huit suivantes, comme ils passent aujourd'hui de A–D à E–H. L'ancienne fenêtre et l'établi restent à quatre (`interface/etendue.ts`).
- **Même version 10** : elle n'est encore lue par aucune app installée.
- **Vérifier** : `sequence`, `contrats`, `modele/` ; RealtimeSanitizer sur tes essais ; le banc « Full » de l'iPhone, avant et après.
- **Fini quand** : les morceaux d'avant rendent les mêmes octets et gardent leur version ; un morceau de seize sections, chacune son motif de deux mesures sur huit bras, se joue, s'enregistre et se rouvre.

## Groupe 4 · Une seule app

Les pièces côte à côte, puis tout repasser une fois.

### S832 · La bascule · Opus 5.6 `xhigh` · L
- **Attend** : S800, S803, S804, S805, S806, S807, S809, S810, S811, S812, S820, S821, S822, S823, S824, S825, S826, S827, S828, S829.
- **En un mot** : COMPOSE remplace COMPO et SOUND : l'app s'ouvre dessus.
- **Écrit dans** : `mac/app/src/interface/bureau/`, `mac/app/src/interface/textes/bureau-socle.ts`, `mac/app/src/interface/textes/menus.ts`, `mac/app/src/principal/menus.gabarit.ts`, `mac/app/essais/app/compose-bascule.test.ts`, `mac/app/essais/app/bureau-tour.test.ts`, `mac/app/essais/app/bureau-hasard.ts`, `mac/app/essais/unitaires/`
- **« compo » en dur** : `etat.svelte.ts:20, 43, 55` ; `commandes.ts:11` ; `../textes/bureau-socle.ts:7` ; `../textes/menus.ts:50` et `principal/menus.gabarit.ts:29` ; `feuilles/reglages/raccourcis.ts:22` ; `harmonie/idee.svelte.ts:107` ; `bandes/jouer/touches.svelte.ts:24` ; `manettes/suivre.ts:17, 27` ; `manettes/ecran.svelte.ts:51-54`. La barre dit COMPOSE, MIX, LIVE ; ⌘1 à ⌘3 aussi. Un morceau gardé dans SOUND rouvre sur COMPOSE, le son ouvert.
- **L'ancienne page reste** à View › Classic page, d'un clic, jusqu'au mot de l'utilisateur. Rien de ce qu'elle sait faire ne manque dans la nouvelle : `RESTE.md`, ligne par ligne, et ce que la maquette n'a pas dessiné (PATTERN, SELECT, PASTE, TAP, CATCH) a sa place.
- **Une section part toujours à la prochaine barre** : `lecture.aller` (`compose/lecture.svelte.ts`) passe encore par `atelier.lancerScene`, donc par « morceau.depart » ; la faire passer par `section_lancer` (57300), que le moteur de S802 comprend.
- **Un cran de fader ne refait ni la carte ni les noms** (vu par S827) : `compose.section` lit tout le morceau pour savoir combien il a de scènes ; un `$derived` de ce seul nombre suffit.
- **Le tour** : les chemins de secours `COMPO` de `tour/loi.ts` passent à `COMPOSE` ; ses gestes 2, 3 et 4 n'ont jamais été essayés dans COMPOSE.
- **MIX à l'arrêt** (vu par S807) : le spectre et l'intensité (`mix/sortie.ts`) se redessinent encore, et le dessin du panneau avec eux.
- **La tête de lecture d'un kit** : `teteSeule` (`compo/reperes/tete.ts`, S804) évite de refaire sa grille à chaque pas ; S805 ne l'a pas prise.
- **Recoudre** : les pièces côte à côte pour la première fois. Regarder l'écran entier à six tailles, à côté des onze planches ; les mots, les gris, les espaces d'une seule main.
- **Les essais d'avant** sont à S834 et S835, en même temps que toi : ce qui manque à la nouvelle page te revient par le pilote, et tu le répares. À toi, le tour (`bureau-tour`) : partout, un écran de plus par état.
- **Fini quand** : trente morceaux de la DS et ceux des essais s'ouvrent, se lisent et se regardent dans COMPOSE sans qu'un octet change ; vingt mille gestes au hasard, sans une erreur ; aucune image au-dessus de 4 ms.

### S834 · Les essais d'avant : composer · Sonnet 5.6 `high` · M
- **Attend** : S820, S821, S822, S823, S824, S825, S826, S827, S828.
- **En un mot** : Tout ce que l'ancienne page savait faire pour composer, essayé une fois dans la nouvelle.
- **Écrit dans** : `mac/app/essais/app/bureau-batterie.test.ts`, `mac/app/essais/app/bureau-boucle.test.ts`, `mac/app/essais/app/bureau-finir.test.ts`, `mac/app/essais/app/bureau-garder.test.ts`, `mac/app/essais/app/bureau-grille.test.ts`, `mac/app/essais/app/bureau-harmonie.test.ts`, `mac/app/essais/app/bureau-manettes.test.ts`, `mac/app/essais/app/bureau-prise.test.ts`, `mac/app/essais/app/bureau-prise-moteur.test.ts`, `mac/app/essais/app/bureau-rec.test.ts`, `mac/app/essais/app/bureau-rec-greffons.test.ts`, `mac/app/essais/app/bureau-socle.test.ts`
- **Chaque essai passe dans COMPOSE** (`ouvrirLeBureau(…, { lieu: 'compose' })`), avec les mêmes gestes et les mêmes attentes. Seul `bureau-socle` passe aussi dans l'ancienne page.
- **Un essai rouge dit l'une de deux choses** : l'écran a changé à dessein (une fiche le dit), et l'essai se récrit en gardant ce qu'il vérifiait ; ou il manque quelque chose, et tu le dis au pilote tout de suite, d'une ligne : S832 répare. Tu ne touches pas à l'écran, et tu n'affaiblis rien.
- **Un fichier à la fois**, par la file ; pendant qu'il passe, tu récris le suivant.
- **Fini quand** : les douze fichiers passent dans COMPOSE, ou ce qui manque est écrit, fichier par fichier.

### S835 · Les essais d'avant : le son et le reste · Sonnet 5.6 `high` · M
- **Attend** : S809, S810, S811, S820, S821, S822, S823, S824, S825, S826, S828.
- **En un mot** : Le son, la banque, le mixage, le live et les feuilles, essayés une fois dans la nouvelle page.
- **Écrit dans** : `mac/app/essais/app/bureau-banque.test.ts`, `mac/app/essais/app/bureau-ds.test.ts`, `mac/app/essais/app/bureau-ds-rom.test.ts`, `mac/app/essais/app/bureau-fichiers.test.ts`, `mac/app/essais/app/bureau-greffons.test.ts`, `mac/app/essais/app/bureau-import.test.ts`, `mac/app/essais/app/bureau-knobs.test.ts`, `mac/app/essais/app/bureau-live.test.ts`, `mac/app/essais/app/bureau-live-tenus.test.ts`, `mac/app/essais/app/bureau-mix.test.ts`, `mac/app/essais/app/bureau-reglages.test.ts`, `mac/app/essais/app/bureau-regler.test.ts`, `mac/app/essais/app/bureau-reste.test.ts`, `mac/app/essais/app/bureau-songs.test.ts`, `mac/app/essais/app/bureau-sound.test.ts`, `mac/app/essais/app/bureau-sound-moteur.test.ts`
- **Comme S834**, mot pour mot, pour ces seize fichiers. `bureau-ds-rom` ouvre melonDS : il se récrit sans se lancer.
- **Fini quand** : les seize fichiers passent, le son ouvert dans COMPOSE au lieu du lieu SOUND, ou ce qui manque est écrit, fichier par fichier.

### S833 · La passe · Sonnet 5.6 `high` · M
- **Attend** : S830, S831, S832, S834, S835.
- **En un mot** : Tout repasser, une fois, et dire ce qui te reste à écouter.
- **Écrit dans** : `mac/app/essais/`, `mac/LISEZMOI.md`, `mac/CLAUDE.md`, `mac/app/src/interface/bureau/LISEZMOI.md`, `mac/app/src/interface/bureau/RESTE.md`, `PROJETS.md`, `REPRENDRE.md`, `README.md`, `LISEZMOI.md`
- **Les documents** sont à elle, pour cette fois : ce que chaque fiche a demandé d'y porter.
- **Les essais** : sans fenêtre, tous, ici ; le reste sur GitHub, par une demande de fusion, quand l'utilisateur dit de pousser. Ce qui est rouge s'explique et se corrige.
- **Les photos** de chaque écran, avant et après, pour l'utilisateur ; et la liste de ce qu'il doit écouter et essayer, dix lignes au plus.
- **Fini quand** : 0 échec, ou chaque échec expliqué ; le paquet prêt à faire, sans le faire.

## Groupe 5 · La DS suit

Demandé le 2 janvier 2027 à 17 h 20 : « Fais suivre le jeu ds pour le accords surtout pour que je puisse avoir plusieurs progressions d'accords selon les scenes ». À part du reste : rien d'ici n'entre dans la branche du plan tant que le lot du Mac n'est pas passé.

### S840 · La DS : des accords pour chaque scène · Opus 5.6 `xhigh` · L
- **Attend** : rien.
- **En un mot** : Chaque scène de la DS joue sa progression d'accords, et la page Accords dit laquelle on écrit.
- **Écrit dans** : `source/`, `pieuvre/`, `essais/`, `ios/`, `ipad/`, `3ds/`, `box/`, `labo/`
- **Lis d'abord** : `CLAUDE.md` de la racine et `pieuvre/CLAUDE.md` (ils passent avant « Pour chaque session » pour tout ce qui est de la DS) ; `mac/app/src/modele/suites.ts`, son en-tête, pour la règle ; `bras/pages/chords/page.ts` et la sixième case de `bras/feuilles/scene/` (S830), pour ce que dit l'iPhone. Pas besoin de cloner un dossier : tu n'ouvres pas l'app du Mac.
- **Huit progressions, A à H**, de seize accords au plus. A est celle d'aujourd'hui, à sa place d'aujourd'hui ; les sept autres s'ajoutent à la fin du projet (96 octets chacune, six par accord), avec leur nombre d'accords. `scene_t` a deux octets libres : l'un dit la progression de la scène, 0 pour A.
- **La règle, celle du Mac, à l'impulsion près** : A se compte depuis le début du morceau, comme toujours, et une scène la prend où elle en est ; les autres commencent avec leur scène, à son premier temps, et tournent tant qu'elle dure. Ce qui lit l'accord d'une impulsion (`accord_a` de `sequenceur.c`, et ce que l'écran en montre) passe par une seule fonction. Une décision prise en avance (62 ms, le chef d'un ensemble, le MIDI) lit l'accord de la scène qui jouera à cette heure-là, pas de celle qui joue encore.
- **Projet, version 11** : `PROJET_VERSION`, la relecture des versions 1 à 10 (`projet_relire`), la validation (un accord, un nombre, une progression hors bornes), un essai par version. Un morceau d'avant rend les mêmes octets et la même musique. `scene_nouvelle` et la copie d'une scène gardent sa progression.
- **À l'écran, sans rien réinventer** : la page Accords d'aujourd'hui, et un seul signe de plus, qui dit la scène et sa progression, et si d'autres jouent la même ; d'un toucher, la scène prend les siens (« OWN CHORDS », les mots de l'iPhone), copiés de ceux qu'elle avait. Dans Live › Scènes, chaque scène dit sa lettre et peut en changer. On écrit toujours la progression de la scène qu'on entend ; à l'arrêt, celle d'où l'on repartira. **L'utilisateur veut voir l'image avant** : deux propositions au plus, à la vraie taille, les deux écrans, avant de finir l'interface ; une ligne au pilote, qui les lui montre. En attendant sa réponse, continue sur la première.
- **Tous ceux qui lisent un projet** : l'annulation, la copie, le rendu en WAV, l'envoi entre consoles, l'ensemble (la trame du chef porte seize accords : ceux qui jouent, à l'heure où ils jouent), le miroir (sa version monte), la box (`box/jni`), le Lab, l'app iPhone et l'iPad mini (elles compilent le même code), la 3DS.
- **La mémoire, d'abord** : mesure avant de commencer (`make -C pieuvre`, `MESURE=2`, la ligne « Memoire ») ; il faut 2 800 000 octets libres, et il n'en restait que 2 Ko de plus. Le projet grossit de 680 octets et il en existe huit copies. À reprendre en premier : les deux de `relire_projet` (`source/ds/stockage.c:300`, 7 264 octets, qui ne servent que le temps d'ouvrir un morceau), puis celles de `colis.h:68`, `vers_atelier.c:24`, `envoi.h:109`, `ensemble.h:186`. **N'ôte aucun son** : s'il manque encore de la place, dis au pilote combien d'octets ; l'utilisateur a proposé de choisir lui-même, sur une page d'écoute, les sons à enlever (160 octets un son de batterie, une centaine un instrument).
- **Ton contrat** : le format, la règle et leurs essais, l'interface pas encore faite. Committe-le sous un titre qui commence par « Contrat », et dis-le au pilote : S841 part de là.
- **La machine** : la ROM et les essais de la DS passent par la file (`python3 outils/a_son_tour.py S840 -- …`), deux fils ; `essais/iphone` et `essais/deux_jeux` comptent le temps réel, une seule fois, à la fin, quand personne n'attend (`--en-retrait`).
- **Jamais** : la carte R4, une release, un `push`, une installation.
- **Fini quand** : huit scènes, huit progressions, se jouent, s'enregistrent et se rouvrent ; chaque temps porte l'accord que dit la règle, relevé dans ce que joue le séquenceur ; une scène lancée en avance ne lit jamais l'accord d'avant ; les morceaux d'avant rendent les mêmes notes ; `interface`, `interface_32`, `duel`, `essais`, `carte`, `trois_ds`, `ipad`, `iphone` et `deux_jeux` à 0 échec ; la ROM garde ses 2 800 000 octets libres ; `pieuvre/LISEZMOI.md` dit comment s'en servir, et ton message de fin ce qui va dans `LISEZMOI.md`, `CLAUDE.md` et `PROJETS.md`.

### S841 · Le Mac et la DS s'échangent les progressions · Opus 5.6 `high` · M
- **Attend** : S831, S840 (son contrat).
- **En un mot** : Un morceau garde les accords de chaque section quand il passe du Mac à la DS, et au retour.
- **Écrit dans** : `mac/moteur/src/outils/`, `mac/moteur/essais/outils/`, `mac/app/src/modele/versDs.ts`, `mac/app/src/modele/versDs.test.ts`, `mac/contrats/IMPORT.md`, `mac/contrats/VERS-DS.md`, `mac/contrats/vecteurs/import/`
- **Vers la DS** : `vers_ds.cpp` et `versDs.ts` écrivent la progression de chacune des huit scènes, renumérotées A à H dans l'ordre où elles viennent. Quand les sections repartent (`morceau.repart`), aucune scène ne prend A, qui se compterait depuis le début du morceau : chacune reçoit une lettre à elle, et ses accords repartent avec elle. La perte `accords` ne se dit plus que s'il manque vraiment des accords ; `repart` reste vraie pour les motifs.
- **De la DS** : `importer.cpp` rend chaque champ du projet dans l'ordre du C (un essai le réclame) ; `scene.suite`, `accord.*` de rang suite × 16 + place, et les nombres d'accords arrivent dans le morceau.
- **Une DS d'avant** : ce que voit l'utilisateur quand il lui envoie un morceau qu'elle ne sait pas lire, par la carte comme par le Wi-Fi. Un morceau qui n'a que la suite A doit rester lisible par elle, si c'est possible sans ruse.
- **Fini quand** : mille morceaux au hasard vont à la DS et en reviennent avec les mêmes accords à chaque temps ; les morceaux d'avant rendent les mêmes octets ; l'aperçu de la DS montre les accords de la scène.

## Le pilote

La session qui a écrit ce plan, ou une neuve (Opus 5.6 `high`) ouverte sur sa branche, `claude/elated-lederberg-0ae7d9`. Elle n'écrit pas de fiche. Son dossier sert de modèle aux autres.

1. **Partir** de la branche du plan, qui vient d'`origin/main` (la `main` locale a 181 commits de retard : jamais d'elle). Fusionner `origin/main` s'il a bougé ; `sh outils/dossier_neuf.sh <un dossier déjà compilé>`, puis le moteur chez lui (`python3 outils/a_son_tour.py pilote --seul -- make -C mac moteur`). Inscrire le chantier dans `PROJETS.md`, « En chantier ».
2. **Lancer** toutes les fiches dont l'attente est levée, d'un coup, chacune dans son worktree coupé de la branche du plan (`source_branch`, sinon il part de `main`), avec le modèle et l'effort de sa ligne. L'ordre à donner est celui de la page de suivi (`fiches.js`, `ordre`). **Seize au travail à la fois, au plus** (douze jusqu'au 2 janvier à 14 h 40, puis son « oui » à seize, et à deux essais à fenêtre ensemble : `a_son_tour.py --places 2`). Si l'app n'en ouvre pas autant d'un coup, les premières de la liste d'abord, les autres au réveil suivant. Un tour commencé par le message d'une session ne peut pas en ouvrir : demander à l'utilisateur, son « oui » ouvre. Jamais par une carte : elle perd `source_branch`, et la session partirait de `main`. Quand il y a plus de fiches prêtes que de places, dans cet ordre : S800, S802, S801, S823, S824, S820, S822, S821, S825, S828, S812, puis les autres, les grandes d'abord.
   **En veille** : une session peut s'ouvrir d'avance. Son ordre commence par « ne fais rien maintenant », elle rend la main aussitôt, et le pilote la réveille par `SendMessage` quand son attente est levée et qu'il reste une place. Ouvertes ainsi le 2 janvier à 15 h 30, sur le « oui » de l'utilisateur : S812, S828, S830, S831, S832, S833, S834, S835.
3. **Réunir au fil de l'eau**, jamais par vague : dès qu'une fiche rend la main, lire ses commits et ses photos, fusionner, passer les types, `bureau-socle` sans fenêtre (les règles du code) et les lois de ce que la réunion touche, noter l'état dans le tableau et dans la page de suivi (`etat: "reunie"`, `commits`, `cout`), **et lancer aussitôt ce qu'elle débloque**. Un contrat se réunit tout de suite, avant le reste de sa fiche.
4. **Relire pour de vrai** ce qui peut casser un morceau ou le son : S802 et S823 passent par `/code-review high` dans une session neuve avant d'être réunies.
5. **Le lot 1** : le groupe 1 réuni, passer l'app d'aujourd'hui une fois, envoyer les photos avant et après, et proposer de l'installer. **Montrer tôt** : dès que le socle, la carte, les bras et la règle d'accords sont réunis, photographier l'écran sur un vrai morceau, l'envoyer à l'utilisateur et lui dire la commande pour l'ouvrir (`make -C mac lancer`). Il n'arrête personne ; ce qu'il en dit passe devant le reste.
6. **Être prévenu** : la session écrit elle-même quand elle a fini (règle 6) ; l'ordre qui la lance donne l'adresse du pilote. Pas de `notify_when_idle` : il sonne à chaque attente dans la file. **Surveiller la machine** : `python3 outils/a_son_tour.py --qui`, `memory_pressure`. Mémoire sous 15 % de libre : ne plus lancer, attendre qu'une session finisse.
7. **Une fiche qui échoue** repart un cran au-dessus, dans une session neuve : Sonnet `high`, Opus `high`, Opus `xhigh`. Une fiche floue se réécrit.
8. **Ce qui attend l'utilisateur** s'écrit dans la page de suivi, `toi/<numéro>` : `{ "dit": "la question, en une phrase" }`, puis `"fait": true`.
9. **Pousser, installer, publier** : seulement sur son mot. La passe entière se fait sur GitHub, par une demande de fusion vers `main`.
10. Ton contexte grossit à chaque réveil : au-delà de 400 000 jetons, passe la main à un pilote neuf. L'état est dans ce fichier, dans la page et dans git.

## Ce que je te propose, sauf un mot de toi

1. **Douze sessions au travail à la fois, un seul gros calcul.** Ta règle du 1er janvier (« sans surcharger mon ordi ») tient : une session ouverte ne prend que 300 Mo ; c'est le moteur qui pèse, jusqu'à 5,5 Go quand on le compile, et plusieurs à la fois ont sans doute fait tomber le Mac. `outils/a_son_tour.py` fait passer les gros calculs un par un. Si tu dis « deux fenêtres », deux essais à fenêtre tournent ensemble et la fin arrive une heure plus tôt.
2. **Seize suites d'accords, une par section au plus.** Un morceau d'avant garde la sienne partout.
3. **Une section repart de son premier pas** dans un morceau neuf ; un morceau d'avant joue exactement comme avant.
4. **Huit motifs de deux mesures par bras au lieu de quatre** (S831). Sans cela, la cinquième section différente n'aurait plus de place. Elle ne retient personne : tu peux l'ôter.
5. **Vers la DS**, la suite que jouent le plus de sections ; l'écran dit ce qui se perd.
6. **L'ancienne page reste au menu** jusqu'à ton mot.
7. **Rien ne se pousse, ne s'installe ni ne se publie** sans que tu le dises. Les branches restent sur ce Mac.

## Ce qui peut coincer

- **La place dans l'écran.** Huit bras, la règle, la grille et la bande du bas tiennent tout juste à 1180 × 760 : onze lignes de notes. La séparation se tire ; un kit y est à l'étroit.
- **La seconde toile** (S800) est neuve dans cette fenêtre. Si elle coûte trop à 2560 × 1440, les têtes de lecture y restent et les cordes vibrent dans leur zone.
- **Les morceaux en version 10** ne s'ouvrent pas sur l'iPhone tant que son app n'est pas réinstallée ; la feuille des morceaux le dit.
- **Un bras imprimé** qui suit les accords d'une section à part ne s'imprime plus : il joue ses voix, et l'écran dit pourquoi.
- **Le travail en cours sur le Pupitre** (une autre session, pas committé) touche les dessins et `feuilles/reglages/ecrans.ts` : aucune fiche n'écrit là ; le pilote regarde avant la bascule.
- **Les essais de GitHub** sur la base du plan n'étaient pas encore tous verts le 2 janvier : le pilote regarde avant de partir.

## Ce qui te restera

Écouter : les accords qui changent d'une section à l'autre, une section lancée pendant qu'une autre tourne, un arrangement en cinq sections. Toucher : la carte, les accords qu'on tire, la banque à côté de la grille. Dire si l'écran te ressemble. Et relire la douzaine de mots de S826 avant qu'ils changent.

## À reporter à la fin (S833)

Ce que chaque fiche a demandé d'écrire ailleurs, et ce qu'elle laisse. Le pilote l'allonge à chaque réunion.

- **S801** : un motif oublié peut revenir quand on ôte une section puis qu'on allonge un bras (la règle de COMPO, gardée). `scene.suite` n'a été essayé que sur la valeur brute : repasser `compose-sections` une fois S802 et S823 réunies.
- **S803** : personne n'a encore vu bouger les cinq mouvements dans une vraie pièce ; `vers` (une place qui glisse) est à essayer dans l'app, dans la carte.
- **S809** : `bureau/LISEZMOI.md`, le nom du son ouvre la banque par `banque.ouvrir()`. Un export ou un PRINT lancé dans les deux secondes après KEEP est refusé (le moteur n'a qu'un rendu à la fois). Un kit n'a ni étoile ni ligne descriptive ; un son pris par une molette n'entre pas dans RECENT. La bande est à revoir à côté de la vraie grille.
- **S805** : dans la plus petite fenêtre de COMPOSE, M et S d'un fût font 20 points au lieu de 24 (24 dans COMPO). À quatre mesures, la force d'une frappe se voit peu : les ronds y sont au plus petit. Un kit autre que la batterie, et un fichier lâché sur un nom, sont à essayer dans l'app.
- **S808** : la loi du passe-bande affichée était fausse, jusqu'à 12 dB, et celle du peigne sous 60 Hz ; corrigées dans `ecrans/son/filtre.ts`, elles changent aussi les courbes de l'ancienne fenêtre. La courbe montre la coupure réglée, sans ce que l'enveloppe, la note ou la force y changent. Les vues d'un kit n'ont pas été regardées.
- **S804** : `bureau/LISEZMOI.md`, ajouter `compo/forces.ts`, `compo/zoom.svelte.ts` et `compo/reperes/`. Les accords, l'arpège et les boucles n'ont pas la bande VEL (la hauteur de leurs pavés dit déjà la force). Le bras en filigrane disparaît quand la grille est trop basse. Le zoom au pavé tactile n'a pas été essayé.
- **S810** : `mac/LISEZMOI.md`, les repères et le point rouge de MIX, l'annonce de la scène qui vient dans LIVE. Lu, pas essayé : la molette sur un fader de volume de MIX ne ferait rien, et c'était déjà ainsi.
- **S821** : les mots du bas de la colonne d'avant (TYPE, NAME, SOLO, COPY, REMOVE) font double emploi avec « ··· » ; à ôter avec S834, des essais d'avant les cliquent. Une annonce couvre une seconde ou deux la pieuvre et les deux premiers noms. À 1180 × 760, le nom du son d'un bras est petit (6,5 points). « ··· » ne s'ouvre au clic qu'avec le `souris.ts` de S826.
- **S826** : les phrases de la carte, de la console et de la ligne de COMPOSE ont été écrites d'après le code en cours ; les relire à l'écran (S832). KEY TRACK, CUT GROUP, LOOP FROM, RND PITCH et RND LEVEL demanderaient des lettres plus petites, et seraient coupés sur l'iPhone.
- **S820** : à seize sections, un nom garde trois lettres et le bord d'une section se tire sur moins de 24 points ; à huit bras, les deux traits vers la grille sont presque plats. Après un « défaire », la carte garde le rang montré, pas la section. `morceau.repart` est à revoir devant le moteur de S802. Le morceau des essais : `essais/app/morceau-des-sections.ts`.
- **S827** : le roulement d'ARRANGE porte la condition « Last » : quand le BUILD tourne seul en LOOP, il ne roule que si une autre section attend. Un dé se pose chez S822 et S825 par `tirage.demander('accords')` ou `('effets')` (`compose/ligne/tirage.svelte.ts`). `detacher` écrit des durées d'office que la relecture ôte, sans effet sur le son.
- **S806** : LOOP et SONG ne se montrent plus que là où ils agissent (COMPOSE, et MIX quand on en vient) ; dans LIVE, faire tourner la scène qui joue (LOOP) serait utile sur scène, à proposer à l'utilisateur. Dans LIVE, la section qui attend se lit trois fois (la barre, la frise, le grand titre) ; à trancher à l'œil (S832). La charge de chaque bras attend S812 (`barre/bouchons.ts`). Jamais vus à l'écran : la charge au-dessus de 70 %, le nombre de coupures. Le tour de tous les écrans (`bureau-tour`) est à repasser après S808 et S810, qui corrigent des cadres de survol.
- **S811** : `mac/LISEZMOI.md` et `bureau/RESTE.md`, la recherche en tapant dans SONGS (Échap efface), le tri, et ce que l'export annonce. Cent morceaux à 2560 × 1440 : 4,2 ms au pire, au-dessus des 4 demandées, à revoir (S832). Le temps d'un export est une estimation, jusqu'à 35 % à côté sur une machine chargée ; son poids ne compte pas la traîne d'un plug-in.
- **Le fil du son (S803)** : une note qui n'a qu'une chance de jouer ne court pas, le moteur ne dit pas lesquelles ont joué ; ni le swing ni le décalage d'un pas n'y sont, comme dans la grille. À revoir avec la vraie grille de S824. Vu en passant : après l'arrêt, le panneau du son se redessine encore plusieurs secondes.
- **S802** : relue à part ; quatre défauts trouvés et corrigés, chacun avec son essai. Écarté, parce que cela changerait un morceau d'avant : la boucle exportée d'une scène autre que la première perd l'énergie de cette scène (lu, pas essayé) ; à dire à l'utilisateur. Du même ordre, trouvé à la seconde relecture : énergie négative et un fût que la section tait, la lecture compte les fûts de la section, l'export les huit (`src/lien/projet.cpp:263`, `src/sequence/sequenceur.cpp:452`) ; à −30, huit charleys sur seize s'entendent et le fichier n'en a aucun. Corriger les deux ensemble, sur son mot : cela change l'export de boucles existantes, pas ce qu'on entend. RealtimeSanitizer à repasser sur `34d8a3bc` (S812).
- **S823** : relue à part ; huit défauts trouvés et corrigés, chacun avec son essai. `compo-raccords` est rouge : les essais `compose-…` de chaque fiche doivent être nommés dans les deux modes d'emploi d'`essais/` (`essais/unitaires/LISEZMOI.md`, `essais/app/LISEZMOI.md`), vingt-huit lignes à écrire (S833). `detacher` qui coupe un accord fait repartir l'arpège une fois de plus : dit dans le mode d'emploi, pas corrigé (le moteur repart à chaque accord, même redit).
- **S829** : le tour part une fois chez qui a déjà l'app, l'utilisateur compris ; à lui dire quand on installe. Son sixième geste écrit un vrai « Tour example.wav » dans le dossier d'export. Un menu Help existe désormais (`mac/LISEZMOI.md`).
- **S824** : la ligne « SAME AS INTRO, BREAK, DROP » : dans le trait, une virgule se lit comme un point ; lui préférer « + » (S832). La pieuvre, elle, déroule bien ses bras en entier, vu sur les photos de S822 et de S825.
- **S807** : dans un essai, cliquer un réglage en son milieu ouvre le champ ; pour choisir ou remettre, `SUR_LE_MOT` (`essais/app/bureau.ts`), à dire dans `essais/app/LISEZMOI.md`. Un groupe dont le nombre n'est pas la valeur du registre dit son `unite`. Dans l'ancienne page COMPO, une note prise montre son dessin deux fois. Ce qu'une enveloppe ou la vélocité mène montre sa course, sans point, jusqu'à S812.
- **S825** : « tout le son est-il à l'écran ? » se demande par `son.visible`, et s'ouvre par `son.ouvrir()` (à dire dans `bureau/LISEZMOI.md`). Le niveau entre deux effets, et avant ceux d'un kit, attend S812 (bouchon dans `compose/son/niveau.ts`). La banque ouverte, il ne reste que la chaîne et les réglages. L'étape qu'on règle ne se redessine, dans la chaîne, qu'une fois la main posée. Depuis COMPO, ECHO, REVERB et ALL mènent encore à SOUND, jusqu'à S832.
- **S822** : une phrase plus courte que la suite ne peut pas être en face de tous ses accords : la règle montre alors la suite entière, et un trait dit quel tour est dans la grille. BEATS s'ajoute à la maquette, pour allonger une suite. L'annonce « NOT ON IPHONE YET » couvre la console au premier accord mis à part, et l'accord ouvert est souligné à la teinte d'ARP : à S832. `bureau-harmonie` et `compose-grille` à fenêtre sont à repasser sur la version réunie (S834, S833).
- **Ce qui écrit le morceau depuis COMPOSE, relu à part** (S820, S824, S827 et les lois de S801) : aucun geste ne corrompt un fichier ni ne demande deux « défaire ». Dix défauts trouvés, chacun chez la session qui connaît le code : S801 (le motif d'une section muette s'efface ; LOOPS d'un fût lisait le motif d'une autre section ; une note posée se perdait si la souris tremblait : réunies), S820 (couper ou raccourcir une section change les accords : réunie, ce qui reste s'entend comme avant ou la ligne le dit), S824 (un geste dans la grille écrit la proposition de VARY ; en SONG, l'écriture va à la section suivante ; un réglage revenu à son départ garde une lettre : réunies), S827 (ARRANGE au clic droit part d'une autre section ; ⌘Z pendant qu'il attend ; « IN EVERY SECTION » : réunies), S804 (les flèches effacent ce qu'elles traversent ; IDEA et SPREAD dans une phrase de huit mesures : réunies).
- **S812** : dans `messages.json`, « sondes » n'est plus borné à ±1, et la quatrième étape de `niveaux_etages` est ce qui entre dans les effets, même pour un kit ou un retour ; dans `mac/CLAUDE.md`, les regards `mesures` et `charge`, et `magasin.exportMesures`. Un bras joué par la console de la DS dit une charge presque nulle ; un bras joué par son impression n'a pas de niveau entre ses effets. Exporter en pistes séparées coûte environ 10 % de plus. Pas vérifié : la compilation pour l'iPhone (`embarque/export_ici` a changé), à faire une fois, après S831 (S833) ; l'essai à fenêtre `compose-morceaux`.
- **S828** : dans LIVE, REC sur un bras lancé à la main écrit encore dans le motif entendu ; les sections qui le partagent changent aussi, sans que l'écran le dise (S832). Jamais vus : les photos à 1180 × 760, le temps d'une image pendant une prise, un vrai contrôleur.
- **S800** : au démontage d'un effet, Svelte relit d'un `$state` la valeur d'avant : un compte que tiennent des effets (combien de lieux mènent le morceau) est un champ ordinaire, et seul ce que l'écran en lit est un `$state`. À dire dans `mac/CLAUDE.md`, à côté de la règle de S115. `compose-socle` est à repasser une fois sur la version réunie (S832).
- **S830** : sur l'iPhone, à l'arrêt, CHORDS écrit la section que « lire » jouerait ; toucher un nom dans SCENES à l'arrêt ne la change pas, il faut la lancer. `LUE_PAR_L_IPHONE` passe à 10 le jour où cette version de l'app est installée sur son iPhone, pas avant. `bras-chords`, `bras-scenes` et `bras-tailles` sont à repasser une fois (S833).
- **Les accords, REC, CAPTURE et les pads, relus à part** (S822, S828, et le glissé d'un effet de S825) : dix points, répartis. S825 (tirer un effet pendant REC efface toute la prise : le plus grave, réunie), S824 (en SONG, un accord qu'on tire ou un pad tenu finit dans la section suivante : réunie, une seule règle, `laMain.tient` de `compose/main.svelte.ts`, où s'ajoute ce qui se tiendra de plus), S828 (vider un bras vide ici le retire du morceau ; en LIVE, REC et CAPTURE dans un motif qu'on n'entend plus ; un pad tenu sous un accord d'une section qui commence au milieu ; une note tenue quand son bras change de lettre ; ⌘S pendant une prise : réunies, à repasser à fenêtre, `compose-rec` et `compose-manettes`, S833), S823 (CAPTURE après un changement d'ordre des sections ; la dernière note d'un morceau : réunies), S822 (donner les accords d'une section qui commence au milieu : réunie). Pas relus : l'iPhone et l'iPad, l'état d'un plug-in copié avec son effet, le reste de la carte et de la ligne.
- **Vu en passant par S804, pas corrigé** : sur un kit dont un fût est plus long que le motif, IDEA peut ne changer que des fûts courts, qui ne lisent pas cette mesure : on n'entend rien. La loi est `bras/idee-loi.ts`, partagée avec l'iPhone.
- **Cas rares, dits par leurs fiches, pas corrigés** : tenir un pad et choisir soi-même une autre section sur la carte avant de lâcher ôte la note dans la mauvaise section (S824) ; le hasard d'un pas et les fills tout faits suivent la mesure du morceau, et peuvent changer quand une section se déplace, sans que la ligne le dise (S820).
- **S831** : une boucle dure toujours huit mesures au plus ; à la double croche, un bras garde huit motifs de deux mesures, et partage à la neuvième section différente. À écrire : `mac/CLAUDE.md`, `NOMBRES.pas` ne dit plus ce que dure une boucle, c'est `PAS_PAR_TOUR` ; `bureau/LISEZMOI.md`, « huit lettres » (vers les lignes 106 et 122). `bureau/ds/choisir.ts` ne propose pour la DS que les motifs de A à D. Faux depuis S730, pas corrigé (une autre session a du travail en cours dans `pupitre/`) : `pupitre/regie.svelte.ts:440`, le fût et le pas d'une frappe, à lire par `futDuRang` et `pasDuRang`. Pas vérifié : la charge sur un vrai iPhone.
- **Le contrat de la DS, relu à part** (S840, `184d0fce`) : la lecture des fichiers et l'accord à la frontière d'une scène sont justes. Sept points, répartis : S840 (la scène en cours se garde dans le projet, avant que la version 11 circule ; reprendre depuis le Mac ; le rendu de quelques mesures ; un membre qui perd sa progression A ; OWN CHORDS en jouant ; un membre d'avant), S841 (`depuis_ds.cpp` et `console.cpp` du Mac lisent A seule).
- **S835** : quinze fichiers sur seize passent ; `bureau-ds-rom` est récrit sans avoir été lancé (il ouvre melonDS). À repasser dans la passe : `bureau-knobs` et `bureau-live-tenus`, essayés avant les seize motifs. À voir : quand on choisit quel réglage un LFO fait bouger, les huit molettes de droite règlent toujours au lieu de se laisser choisir.
- **S834** : onze fichiers passent en entier. Le douzième, `bureau-harmonie`, attendait le poteau dans la bulle de COMPOSE : il est à l'ancienne page (`RESTE.md`), et la bulle marque les degrés qui iraient (`panneaux/accord/choix.ts`) ; l'essai est retourné à l'ancienne page, à repasser. À repasser aussi : `bureau-rec-greffons`, essayé avant les seize motifs. Trouvé en route : quand l'énergie d'un kit se redessine seule, elle efface le haut de la ligne « SAME AS … » (pilote).
- **La passe (S833), points 1 à 4, le 2 janvier à 19 h 30** : contrats 36 sur 36, types et forme sans erreur, 3 996 essais sans fenêtre verts (2 écartés d'office, « à écouter »), `atelier-essais` 1 017 essais, un seul faux depuis les seize motifs (corrigé, `6a715534`), la bibliothèque de l'iPhone compilée sans avertissement. Vu une fois, pas expliqué : `vers-ds-moteur` figé seize minutes sous la charge, `atelier-moteur --vers-ds` attendant la fin de son entrée ; seul, il passe. Dans l'app, la même demande s'arrête d'elle-même au bout d'une minute (`PATIENCE_PREPARER`).
- **Installé le 2 janvier 2027 à 20 h 12**, sur son « Installe le Mac et l'iPhone dès que c'est vert » : le Mac et l'iPhone, de `4f56d360` (S840 et S841 comprises, `LUE_PAR_L_IPHONE` à 10). L'app d'avant et ses quatre morceaux sont dans ses archives (`app-mac-avant-2027-01-02-compose`), l'app d'avant aussi à la corbeille. Rien n'est poussé ni publié. Sa carte porte `2a5dc65e` depuis 19 h 33 (les accords par scène et le Pupitre 1.3, « Installe les deux », dit à la session du Pupitre). `claude/ds-reunie` (`52325a3a`) a en plus la batterie sous les molettes du Pupitre, pas encore posée, et pas encore réunie ici : le moteur du Mac compile ce cœur, il se recompile et se repasse avec elle.
- **La fin de la passe** : trente-cinq fichiers à fenêtre repassés un à un sur la version réunie. Aucun rouge ne venait de l'app, sauf deux, corrigés : l'énergie d'un kit effaçait le haut de la ligne qui la suit, et la corde d'un autre bras vibrait dans la console. Les autres s'ouvraient encore sur l'ancienne page, ou n'attendaient pas que la réverbe s'éteigne. Une visée manquée de peu : 4,0 ms par image au lieu de moins de 4, en tournant le filtre à 2560 × 1440 (`compose-son` ; ce que le bras devient ailleurs, MAC, PHONE, DS, se redessine à chaque cran). Après l'arrêt, le niveau de la barre tient la page éveillée tant que la réverbe sonne, une vingtaine de secondes, puis plus une image. Deux zones de devant qui se touchent seulement par le bord se refont ensemble (`seTouchent`, `bureau/ecran.svelte.ts`, compte les bords) : le fil se redessine donc avec les niveaux, sans que rien ne se voie ; à serrer un jour. Sur la carte, à 1440 comme à 1180, une section de quatre mesures ne montre que trois lettres de son nom (« BUI » pour « BUILD »).
- **Reste à écrire** : dans `mac/CLAUDE.md`, sur le mot de l'utilisateur, « une boucle dure `PAS_PAR_TOUR` pas au plus (128, huit mesures) ; `NOMBRES.pas` (256) compte ce qu'un bras garde » ; `REPRENDRE.md`, `LISEZMOI.md` et `README.md` de la racine. Les essais à fenêtre des autres écrans, et la suite du moteur sous sanitaires, sont pour GitHub.
- **S841** : dans `mac/CLAUDE.md`, `octets_du_projet` (`ds/relire.h`) écrit tout `.sds` ; `progressionsPourLaDs` remplace `suitePourLaDs` ; `projet_t.scene` arrive dans `ecran`, sous « compose.section », et retourne à la DS telle quelle. L'aperçu et la boucle rendue partent de la scène où était la DS ; `atelier-moteur --rendre x.sds` part toujours de la première. Pas essayé : une vraie DS, l'essai à fenêtre de l'écran d'envoi depuis la dernière fusion.
