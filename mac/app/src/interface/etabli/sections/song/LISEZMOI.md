# song : les morceaux du dossier, le temps, le nom (S442)

Planches `Song`, `SongNew`, `SongIphone`. Quatre places : SONGS, TIME, NAME, et CLOCK qui partage la sienne avec SCREEN.

| Fichier                   | Quoi                                                                                                                                  |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `Section.svelte`          | les places, les mots (NEW, OPEN, EXPORT, TAP), les molettes, ce que le plan montre                                                    |
| `etagere.svelte.ts`       | `etagere` : le dossier lu, l'ordre, le disque qu'on a devant soi, et ce qu'on en fait (ouvrir, commencer, doubler, retirer, exporter) |
| `plume.svelte.ts`         | `plume` : la place, la lettre, la casse, ce qu'on nomme ; quand le fichier prend son nouveau nom                                      |
| `Departs.svelte`          | la feuille de NEW (`etabli.choix === 'departs'`)                                                                                      |
| `Saisie.svelte`           | le nom tapé au clavier du téléphone (TYPE), un champ en haut d'une page noire, avec DONE et CANCEL                                    |
| `lois.ts`                 | sans écran : une pochette, les trois ordres, les quinze disques, une lettre posée, le tempo qu'on tape                                |
| `../../lumiere.svelte.ts` | `lumiere` : BRIGHT, DIM, SLEEP. `Etabli.svelte` pose `lumiere.filtre` sur la page                                                     |

- **L'étagère** montre tout le dossier (`Pont.morceaux.lister`, et `fichiers.recents` là où il n'y a pas de dossier à nous), quinze disques à la fois : au-delà, le « 3/15 » du dessin compte dans ce qu'elle montre, pas dans le dossier. Chaque morceau se lit une fois (`regarder`) et ne se relit que si sa date a changé. Le morceau ouvert est le premier, avec ses valeurs du moment, même sans fichier.
- **OPEN** ne paraît que devant un autre disque que le morceau ouvert ; deux touchers sur SONG l'ouvrent aussi. Un fichier d'ailleurs s'ouvre par FROM FILES, dans la feuille de NEW, à côté de DUPLICATE, SHARE et REMOVE pour le disque qu'on a devant soi (comme la feuille des pistes). Ces trois-là n'existent que dans une coque.
- **SHARED FOLDER** (S651), à côté de FROM FILES : le dossier que voit aussi le Mac, choisi une fois dans Fichiers (`etagere.partager`). Choisi, le mot devient le nom du dossier, allumé ; le toucher propose CHANGE, STOP ou KEEP. Disparu (déplacé, effacé, l'app réinstallée), il dit « is gone », et CHANGE le choisit de nouveau ; le morceau ouvert, lui, n'a pas bougé. Ses morceaux sont dans l'étagère avec ceux de l'app, un morceau neuf y va. Un morceau encore dans iCloud a une pochette qui dit ICLOUD et ne se lit pas d'avance : l'ouvrir le fait descendre, la pieuvre attend avec nous. L'étagère se relit quand quelque chose y bouge. Deux morceaux du même nom, un de chaque côté, disent où ils sont : HERE/ et SHARED/ (`direLesquels`). REMOVE, devant un morceau du dossier partagé (`etagere.ici.partage`), demande « from your Mac too? ». Changé des deux côtés, la pieuvre se tape dans la main (« both versions ») ; le dossier qui ne répond pas, « saved here only » : le morceau continue dans celui de l'app.
- **REMOVE demande**, puis retire pour de bon. Retirer le morceau ouvert en ouvre d'abord un autre, sinon l'enregistrement tout seul le récrirait.
- **NEW** : un style joue aussitôt. Un morceau neuf n'a de fichier qu'une fois touché (c'est l'enregistrement tout seul qui le fait).
- **NAME** : on glisse une lettre du nom, ou LETTER. Le nom du morceau est celui de son fichier : il ne se renomme qu'une fois la main posée (0,9 s) ou l'écran quitté, et **⌘Z ne le rend pas**. Celui de la scène, de la piste et du son s'écrit dans le morceau, et s'annule. Un nom de plus de douze lettres garde sa fin.
- **TYPE** (S450), à côté du nom, seulement sous un doigt : le clavier du téléphone s'ouvre sur `Saisie.svelte`. Le champ est posé dans le geste même (`flushSync`), sans quoi WebKit n'ouvre pas son clavier ; il est en haut, pour que la page ne défile pas dessous. Entrée, DONE ou un champ qu'on quitte écrivent ; CANCEL, Échap ou un nom resté tel quel ne changent rien. Le nom du morceau prend son fichier aussitôt (`plume.taper`).
- **TIME** : TEMPO et SWING tournent d'une unité par cran. Toute une suite de TAP est une seule annulation. **Pas de CLICK** : le moteur n'a pas de clic.
- **CLOCK** : OFFSET n'a pas de réglage dans l'app et ne se tourne pas ; OUT est le même réglage que SEND.
- **EXPORT** rend le morceau ouvert. Un morceau dont une piste est du côté DS prend la console : dans une coque la musique se tait, et elle le dit d'abord (`pieuvre-chut`).
- **SCREEN** est un réglage de l'app (`localStorage`), pas du morceau. BRIGHT ne descend pas sous 20 : on ne le retrouverait plus. La page ne se met jamais au repos pendant la lecture. Le système garde sa propre veille. Sur un téléphone qui sait vibrer, **BUZZ ON / BUZZ OFF** y coupe la vibration sous le doigt (`../../bande/vibration.svelte.ts`).

Essais : `essais/unitaires/etabli-song.test.ts`, `essais/app/etabli-song.test.ts`.
