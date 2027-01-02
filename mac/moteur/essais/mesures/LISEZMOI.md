# mesures : le banc

De quoi chiffrer un son avant de l'écouter. Tout est dans `banc.h` (`namespace atelier::banc`), écrit par S06. **Chaque mesure a son essai contre un signal connu** (`banc_essais.cpp`) : elle le retrouve à 0,1 dB près, le plus souvent à 0,001.

Trois sortes de cas, dans un fichier `.cpp` posé sous `essais/` (il s'inscrit seul) :

```cpp
#include "essai.h"
#include "mesures/banc.h"
ESSAI(nom)  { VERIFIER(…); }     // make -C mac essais : doit passer ; tourne aussi sous AddressSanitizer et RealtimeSanitizer
BANC(nom)   { std::printf(…); }  // make -C mac banc : une mesure qu'on lit (un coût)
ECOUTE(nom) { banc::ecouter("oscillateurs", "scie C3", son); }   // make -C mac ecoute : un WAV dans mac/build/ecoute/oscillateurs/
```

Un seul cas : `mac/build/moteur/atelier-essais <début du nom>` (`--banc`, `--ecoute <dossier>`).

Les niveaux sont en dB par rapport à la pleine échelle : un sinus d'amplitude 1 fait 0 dB. Un `Signal` est un `std::vector<double>` (un canal) ; un `Son` en porte deux (`g`, `d`) et sa fréquence. `son.depuis(0.5)` saute une attaque, `son.depuis(0.5, 1.0)` prend une seconde.

## Obtenir un son à mesurer

**L'établi** : un moteur Atelier hors ligne, pour mesurer un module en situation.

```cpp
banc::Etabli e;                              // 48 kHz, un fil, les vrais modules. Etabli e({96000}) pour une autre fréquence
e.regler(0, "filtre1.coupure", 800);         // un réglage de la piste 0, par son identifiant (rang : 4e argument)
e.effet(0, 0, "saturation");                 // un effet du registre dans l'emplacement 0 de la piste 0
e.fil(0, 0, reg::source::lfo1, "filtre1.coupure", 40);   // un fil : place, source, réglage visé, quantité en %
e.note(0, 60, 100);                          // C3 sur la piste 0
banc::Son tenu = e.rendre(1.0);
e.relacher(0, 60);
banc::Son fin = e.rendre(0.5);
e.frapper(2, 110);                           // le fût 2
e.neuf();                                    // un autre projet, aux valeurs par défaut
```

Les réglages posés avant le premier son passent d'un coup ; ensuite ils glissent, comme dans l'app. `e.moteur()` donne l'`Atelier` pour le reste (`relever`, `poser_fil`, `mener`…). `Etabli e({48000, 0, true})` ne prend que les modules d'exemple de l'ossature.

**Un effet seul** : `banc::passer_effet("saturation", {{"saturation.gain", 18}}, son)` rend ce que devient un son dans l'effet, posé seul.

**Un signal connu** : `banc::sinus(hz, amplitude, frequence, n)`, `banc::bruit(amplitude, n, graine)`, `banc::somme(a, b)`.

## Les mesures

| Ce qu'on veut savoir | La mesure | Ce qu'elle rend |
|---|---|---|
| Le niveau | `niveaux(s)` | `crete_db`, `rms_db` |
| Le niveau d'une raie, exact | `raie_db(s, frequence, hz)` | des dB ; juste même entre deux cases du spectre |
| Le spectre | `spectre(s, frequence)` puis `.pic(de_hz, a_hz, &ou)` | le plus haut niveau d'une bande ; lit jusqu'à −170 dB |
| La hauteur | `hauteur_hz(s, frequence, vers_hz)`, `cents(hz, reference)` | juste à mieux qu'un centième de cent |
| **Le repliement** | `repliement(s, frequence, f0)` | `pire_db` : la plus forte raie qui n'est pas une harmonique de `f0`, par rapport à la plus forte harmonique ; `pire_hz` ; `total_db` |
| La distorsion | `distorsion_db(s, frequence, f0)` | les harmoniques 2 à 10 par rapport à la fondamentale (THD) |
| **La réponse en fréquence** | `gain_db(traiter, frequence, hz)`, `reponse(traiter, frequence, frequences_log(20, 20000, 40))` | le gain à une fréquence, mesuré avec un sinus ; des paires (Hz, dB) |
| L'enveloppe | `enveloppe(s, frequence, pas_ms)`, `instant_ms(s, frequence, part, descend)` | la crête par tranche de temps ; quand le volume passe une part de sa crête |
| **Un clic** | `saut_db(s)`, `cassure_db(s)` | le plus grand saut d'un échantillon au suivant ; le plus grand écart à la ligne droite |
| L'essai du nul | `nul_db(a, b, retard)`, `retard_de(a, b, au_plus)` | ce qui reste de a − b, par rapport à a ; −400 : les mêmes |
| Les dénormaux | `denormaux(s)`, `avec_denormaux(f)` | combien le signal en contient |
| L'empreinte | `empreinte(son)` | la même pour deux rendus identiques au bit près |
| **Le coût** | `calcul_s(f)`, `dire_cout(quoi, calcul, son)` | le temps de calcul (pas l'horloge), et la part d'un cœur |
| Les cinq vérifications d'un effet | `mesurer_effet(module, réglages)` | `MesuresEffet` (voir `src/effets/LISEZMOI.md`) |

**Le mode d'emploi de chacune :**

- **Le repliement.** Joue une note tenue, saute l'attaque, donne la fondamentale attendue (elle est affinée) : `repliement(e.rendre(2).depuis(0.5).g, 48000, 1046.5).pire_db < -100`. Tout ce qui n'est pas à un multiple de `f0` jusqu'à 20 kHz compte : le repliement, mais aussi un bruit, un ronflement, une modulation. Pour un son qui n'est pas harmonique (une FM à rapport quelconque), compare plutôt deux rendus : le même son à 48 et à 96 kHz, ou contre un calcul de référence, avec `spectre` et `pic`.
- **La réponse.** `traiter` reçoit un sinus et rend ce qu'il devient ; la mesure est faite sur la seconde moitié, une fois le régime établi. Pour un filtre de voix, mesure plutôt à travers l'établi : un bruit ou un sinus par l'oscillateur, le filtre réglé, et `raie_db` de la sortie contre celle sans filtre. Sous 200 Hz, allonge le signal (`gain_db(…, n)` : au moins 30 périodes dans la moitié mesurée).
- **Un clic.** Un son lisse de fréquence f et d'amplitude A ne saute pas de plus de 2π·f·A / fréquence par échantillon. Joue un sinus grave, fais ce qui pourrait cliquer (un réglage, un muet, une voix volée), et vérifie que `saut_db` reste à cette borne (plus une marge), ou que `cassure_db` ne dépasse pas de beaucoup celle du son sans le geste. Le sinus ne doit pas s'arrêter entre deux morceaux rendus (un effet retarde : le raccord serait dans sa sortie), et le geste ne doit pas tomber à son passage par zéro, où un saut de volume ne se voit pas. `mesurer_effet` le fait pour chaque réglage continu d'un effet : `MesuresEffet::sans_clic()`.
- **L'enveloppe.** `instant_ms(s, f, 0.9)` : quand le volume atteint 90 % de sa crête (une attaque) ; `instant_ms(s, f, 0.1, true)` : la dernière fois qu'il est au-dessus de 10 % (une relâche). Pour un temps d'enveloppe juste à 1 %, joue une onde aiguë (le volume se lit à chaque crête) ou mesure la source de modulation elle-même.
- **Le nul.** Deux rendus qui devraient être les mêmes : `nul_db(a.g, b.g) == banc::SILENCE_DB` (au bit près) ou `< -120`. Avec un retard : `retard_de(a, b, 4096)` le trouve, `nul_db(a, b, retard)` le compte.
- **Les dénormaux.** Le moteur les coupe : `denormaux(sortie)` vaut donc 0. Pour voir si un module en fabrique, `mesurer_effet` le fait pour un effet (`Atelier::garder_les_denormaux`, puis une impulsion et dix secondes de silence).
- **Le coût.** `calcul_s([&] { e.rendre(10); })` : les secondes de processeur du fil. Mesure une différence (avec et sans ton module, 32 voix et 16) plutôt qu'un total, sur dix secondes de son. `calcul_s(f, true)` compte tous les fils.
- **L'empreinte.** Pour dire « ce changement ne change pas le son » : `empreinte(avant) == empreinte(apres)`.

## Les fichiers

- `banc.h`, `banc.cpp` : le banc. `banc_essais.cpp` : ses essais.
- `charge.h`, `charge.cpp` : le projet de charge de l'ossature (32 voix d'exemple sur 5 pistes) et `BANC(atelier_charge)` ; `ECOUTE(ossature_exemples)`.
- `morceau.h`, `morceau.cpp` (S41) : un vrai morceau joué hors ligne, bloc par bloc (`MorceauJoue`), `la_demo_cote_atelier()`, `la_demo_poussee()`, `poser_le_son()`, et `au_plus_court()` (plus bas). `charge_morceau.cpp` : ses bancs. `charge_a_huit.cpp` (S102) : huit pistes pleines à côté de cinq, et combien de fils. `charge_du_live.cpp` : le filet, une boucle et les gestes qui visent, sur ce même morceau, et ce que chacun prend en mémoire. `carte.cpp` : dix minutes à l'heure de l'horloge.
- `console_ds.cpp` : le coût de la console DS.

## La charge de l'ossature (`make -C mac banc`, MacBook Pro M4, le 22 décembre 2026)

| Quoi | Part d'un cœur |
|---|---|
| Le projet de charge à 48 kHz (huit fois), en un fil | 21,5 % |
| Le même, un fil par piste, tous les fils comptés | 30 % (à l'horloge : 7,4 % du temps disponible) |
| À 44,1 kHz (huit fois), en un fil | 19,6 % |
| À 96 kHz (quatre fois), en un fil | 24,7 % |
| Le moteur au repos | 0,5 % |
| Le filtre de retour d'une piste | 0,25 % |
| Une voix d'exemple (un sinus, un passe-bas, trois enveloppes) | 0,56 % |
| Un emplacement et son effet d'exemple | 0,04 % |
| Un fil de modulation sur une voix | 0,004 % |

Les voix d'exemple sont légères : le prototype de `mac/TECHNOS.md` comptait 49 % d'un cœur pour 32 voix complètes. Ce que l'ossature ajoute à 32 voix (les tours, les tables, la grille, cinq filtres de retour, huit tranches) tient en 3 % environ. En un fil par piste, le total monte (le fil du son tourne à vide en attendant les autres) mais le temps à l'horloge baisse.

## Mesurer sur une machine qui fait autre chose (S41)

Le temps de calcul d'un fil ne compte pas les moments où il attend, mais il compte plus quand le fil tourne sur un cœur lent ou qu'un autre programme lui prend ses caches : sur une machine chargée, un bloc sur cent sortait au double. Trois précautions :

- **`atelier-essais --banc` demande les cœurs rapides** (`QOS_CLASS_USER_INTERACTIVE`, `principal.cpp`).
- **Le plus court de plusieurs passages, bloc par bloc** (`banc::au_plus_court`) : le moteur refait exactement le même calcul à chaque passage, donc le temps le plus court de chaque bloc est le sien ; ce qui dépasse était la machine. Cinq passages par défaut, `PASSAGES=9` quand la charge de la machine dépasse 15. À trois passages sous une charge de 20, un tour sur cent du projet de charge sortait encore à 47 % de sa durée ; à neuf, 99 sur 100 sont sous 24,9 %.
- **Avant et après en alternance**, avec le moteur d'avant compilé à côté et les mêmes bancs : c'est la différence qui se lit, pas le nombre.
- **Un rapport entre deux coûts, dans un essai** : des mesures brèves prises deux à deux, et le rapport du milieu (`banc_cout_compte_le_calcul`). Jamais les deux plus courts, pris chacun de son côté : sur une machine rapide par instants (celle de GitHub), le travail court y tient en entier, le long jamais.

`surech_cout` prend de même le plus court de cinq.

## Un vrai morceau (`atelier-essais --banc morceau`, MacBook Pro M4, le 23 décembre 2026)

Le projet de charge de l'ossature dit ce que coûte l'ossature. Un morceau plein dit le reste : **la démo poussée** est la démo de la DS du côté Atelier, ses quatre instruments remplacés par des sons poussés de la sonothèque (Reese, Super scie, Pluck, Flûte), **huit effets dans chacune des cinq pistes** (les leurs, puis seize autres à tour de rôle), un Écho et une Réverbe sur les retours, le général et son limiteur. Mesuré sur une machine chargée (10 à 20), au plus court de sept passages, avant et après S41 en alternance. La part d'un cœur, puis le temps d'un bloc en part de sa durée (au-dessus de 100 %, la carte décrocherait).

| En un fil, à 48 kHz | Avant S41 | Après |
|---|---|---|
| Le projet de charge (32 voix d'exemple), 128 trames | 24,9 % ; 99 blocs sur 100 sous 27,2 % | 23,6 % ; sous 24,8 % ; le pire 46,7 % (un bloc où tombe une frappe) |
| La démo, côté Atelier, 128 trames | 9,4 % ; sous 13,4 % | 7,8 % ; sous 11,6 % ; le pire 12,4 % |
| **La démo poussée, 128 trames** | 52,9 % ; sous 63,5 % ; le pire 95,9 % | **42,9 % ; sous 52,3 % ; le pire 53,8 %** |
| La démo poussée, 64 trames | 53,4 % ; sous 64,2 % | 43,0 % ; sous 52,6 % ; le pire 56,1 % |
| 256 trames | 51,9 % ; sous 62,1 % | 43,0 % ; sous 52,4 % ; le pire 53,8 % |
| 512 trames | 50,3 % ; sous 59,5 % | 43,4 % ; sous 53,4 % ; le pire 54,2 % |
| 1 024 trames | 49,9 % ; sous 58,8 % | 47,5 % ; sous 61,1 % (ce passage-là a été dérangé) |
| La démo poussée à 44,1 kHz, 128 trames | 51,6 % ; sous 60,3 % | 43,3 % ; sous 52,1 % |
| à 96 kHz | 61,7 % ; sous 72,2 % | 58,2 % ; sous 69,4 % |

**La taille du bloc ne change rien au coût** : le moteur calcule par tours de 64 trames quoi qu'on lui demande, et le son est le même au bit près (`morceau_le_meme_son_a_toutes_les_tailles_de_bloc` : 64, 100, 128, 1 024 trames, et un fil par piste).

**Avec l'équipe** (un fil par piste), le fil du son ne garde que sa part : 30 % d'un cœur pour la démo poussée, 99 blocs sur 100 sous 47 % de leur durée à 128 trames, hors ligne et sur une machine chargée où les autres fils ne sont pas prioritaires. Sur une vraie carte, ils le sont : voir plus bas.

**Où passe le temps de la démo poussée** (échantillonné par `sample`, `--banc morceau_profil`) :

| En part du temps du moteur | Avant (53 % d'un cœur) | Après (43 %) |
|---|---|---|
| Les effets (40 emplacements) | 50 % | 45 % |
| dont les filtres de suréchantillonnage | 23 % | 14 % (leur coût est divisé par deux ; le reste ayant maigri aussi, leur part baisse moins) |
| dont l'emplacement lui-même | 4 % | 2,7 % |
| dont les Réverbes (cinq, et celle du retour) | 9 % | 11 % |
| dont la vraie crête des limiteurs | 3,4 % | 3,6 % |
| Les voix | 40 % | 44 % |
| dont les oscillateurs | 28 % | 29 % (une table d'ondes à l'unisson : 18 % ; des scies à l'unisson : 7 %) |

Ce qui reste à prendre est dans les oscillateurs, et ne se prend pas sans changer d'arrondi (`src/noyau/LISEZMOI.md`, « Ce qui reste à faire »).

**Le vol de voix** (`--banc charge_par_blocs`) : 32 vraies voix tenues, 27,4 % d'un cœur, 99 blocs sur 100 sous 28,5 % de leur durée ; avec quatre voix volées dix fois par seconde, 27,4 % et sous 32,2 %. Voler une voix ne coûte donc rien en moyenne, et quatre points de la durée d'un bloc au moment du vol (l'ancienne s'éteint pendant 2 ms à côté de la nouvelle). Rien ne s'alloue (RealtimeSanitizer le vérifie par `atelier_32_voix_et_une_de_plus`).

**Ouvrir un projet** (`--banc morceau_ouvrir`) : la démo poussée, 166 ms de calcul la première fois (dont 88 pour les tables d'ondes) et 65 ensuite, avant ; 146 et 41 après (chaque cascade de filtres n'est conçue qu'une fois).

**Par voix** (`--banc sons_cout_par_voix`) : Accordéon et Stab quinte ne coûtent pas « cinq fois Reese par note ». S35 divisait par huit le coût de huit notes tenues, et Reese est un son mono : ses huit notes ne font qu'une voix. Une voix de plus coûte 2,4 % d'un cœur pour l'un comme pour l'autre (deux oscillateurs à deux unités, chaque voix entière devant son filtre DS), 0,9 % pour Pluck.

## Huit pistes pleines (S102, `atelier-essais --banc huit_pistes`)

La démo poussée, et trois pistes de plus aussi pleines qu'elle : une basse acide à la double croche, des quintes à contretemps, un arpège de verre, huit effets chacune. Soixante-quatre emplacements dans les pistes. 48 kHz, 128 trames, en un fil, MacBook Pro M4, le 24 décembre 2026.

| | Voix, au plus | Instructions par seconde | Part d'un cœur | 99 blocs sur 100 sous | Le pire |
|---|---|---|---|---|---|
| La démo, côté Atelier, cinq pistes | 12 | 1,39 milliard | 9,8 % | 14,6 % | 15,6 % |
| **Cinq pistes pleines** (la démo poussée) | 8 | **7,56** | **50,7 %** | 61,0 % | 64,1 % |
| **Huit pistes pleines** | 16 | **11,91**, soit 1,58 fois plus | **76,4 %** | 98,1 % | 104,7 % |
| Cinq pistes pleines, sans leurs effets | 8 | 4,24 | 30,1 % | 42,2 % | 46,8 % |
| Huit pistes pleines, sans leurs effets | 16 | 6,26 | 42,3 % | 61,3 % | 63,2 % |
| Les huit pistes, sans une note ni un effet | 0 | 0,42 | 2,3 % | 2,4 % | 2,5 % |

**En un seul fil, huit pistes pleines ne tiennent donc pas** : il leur faut l'équipe, que le moteur a toujours (plus bas). L'export, qui n'en a pas, n'a pas d'heure à tenir.

Pour comparer, prends la première colonne : les instructions sont les mêmes à un millième près d'un passage à l'autre, quand la part d'un cœur de ces mêmes projets a varié du simple au double le soir même, selon ce que faisaient les autres sessions (macOS ralentit les cœurs d'une machine chargée). Ces temps-ci sont pris à une charge de 6 ; tout à fait au calme, S41 mesurait 42,9 % pour les cinq pistes pleines.

Un projet de cinq pistes paie les trois autres, au repos : au plus 0,07 milliard d'instructions par seconde, moins d'un demi-point d'un cœur.

**Combien de fils.** `huit_pistes_combien_de_fils` mesure chaque piste seule, tour par tour, puis refait les tours sur le papier : les pistes prises dans l'ordre par le premier fil libre, comme le fait l'équipe, puis les retours et le général. Le tour que 99 sur 100 ne dépassent pas, en part de sa durée ; à droite, si les fils d'après le quatrième tombent sur un cœur économe (2,5 fois plus lent) :

| Fils, celui du son compris | Huit pistes | Cinq pistes | Huit pistes, avec des cœurs économes |
|---|---|---|---|
| 1 | 100,5 % | 64,0 % | 100,5 % |
| 2 | 53,6 % | 35,1 % | 53,6 % |
| 3 | 40,7 % | 30,7 % | 40,7 % |
| 4 | 33,2 % | 30,7 % | 33,2 % |
| **5** (le moteur) | **30,7 %** | 30,7 % | 39,1 % |
| 6 | 30,7 % | | 30,9 % |
| 7 et 8 (un par piste) | 30,7 % | | 52,4 % |

À cinq, huit pistes ne tiennent pas le fil du son plus longtemps que cinq : c'est la piste la plus lourde (la super scie, un cinquième d'un cœur à elle seule) qui fait la longueur du tour. Plus de fils n'y gagnent rien, et un par piste allonge le tour de sept dixièmes dès que des cœurs économes s'en mêlent. (Six n'y perdent rien ici, par hasard : l'ordre des pistes en donne une légère au sixième.) Quatre feraient un peu mieux que cinq sur une puce à quatre cœurs rapides si le cinquième tombait sur un cœur économe (33,2 % contre 39,1), un peu moins bien partout ailleurs (33,2 contre 30,7) : le nombre d'avant reste. Sur le papier seulement : une vraie carte reste à essayer, par `carte_dix_minutes`.

## Deux kits (S116, `atelier-essais --banc charge_des_kits`)

Un kit plein : huit fûts de l'Atelier (« Néon »), chacun frappé quatre fois par seconde, huit effets. 48 kHz, 128 trames, en un fil, au plus court de trois passages, MacBook Pro M4, le 24 décembre 2026, à une charge de 3 à 6.

| | Part d'un cœur | 99 blocs sur 100 sous | Le pire |
|---|---|---|---|
| Aucune piste ne joue | 2,2 % | 2,3 % | 2,4 % |
| Un kit, sans effet | 8,4 % | 11,7 % | 12,3 % |
| Deux kits, sans effet | 14,6 % | 21,3 % | 22,4 % |
| Un kit plein, huit effets | 12,2 % | 15,5 % | 16,2 % |
| Deux kits pleins | 22,6 % | 29,1 % | 30,5 % |
| Huit pistes pleines, dont un kit | 68,3 % | 85,6 % | 86,3 % |
| Huit pistes pleines, dont deux kits | 73,3 % | 91,6 % | 94,9 % |

Le second kit ajoute 6 points sans effet, 10 avec ses huit effets : autant que le premier. À huit pistes, il en remplace une (une basse acide et ses effets) et coûte 5 points de plus qu'elle.

**Avec l'équipe** (cinq fils, les tours refaits sur le papier comme ci-dessus) : 99 tours sur 100 tiennent en 28,0 % de leur durée avec un kit, en 29,8 % avec deux ; le pire, 30,0 et 38,8 %. C'est toujours la piste la plus lourde qui fait la longueur du tour, et ce n'est pas un kit.

## L'iPhone debout (S510 à S513, `atelier-essais --banc debout_`)

Le morceau plein, huit pistes et huit effets chacune, à 48 kHz, 128 trames, un seul fil, le 29 décembre 2026. La machine en faisait d'autres : le temps variait de dix points d'un passage à l'autre, les instructions d'un millième. La part d'un cœur est donc celle des instructions, au prix du passage le plus calme.

| | Milliards d'instructions par seconde | Part d'un cœur |
|---|---|---|
| Sans live ni filet | 12,07 | 77,5 % |
| Le live au repos, le filet qui écoute | 12,08 | +0,06 |
| L'étage des pistes visées, construit, rien de tenu | 12,08 | +0,00 |
| Une boucle à la place de la huitième piste | 11,22 | −5,5 |
| Dix gestes à fond sur tout le son, comme avant | 12,94 | +5,6 |
| **Dix gestes à fond, chacun sur trois pistes** | **12,98** | **+0,3 de plus** |
| Les mêmes, et la boucle | 12,13 | −5,5 |

- **Le plus lourd** est donc huit pistes à voix et dix gestes qui visent, sans boucle : c'est « Live », au banc de l'app.
- **Au repos, rien ne coûte** : la démo poussée exportée demande 306,8 milliards d'instructions contre 306,4 au moteur d'avant S510 (`0a198829`), pour les mêmes octets. Les variations et les cases y sont comprises.
- **La mémoire**, à 48 kHz : le filet 7,4 Mo, dès le lancement (depuis qu'il garde huit mesures et chaque bras : rien au lancement, 68 Mo à 120 quand les huit sonnent, `--banc attraper_huit`) ; l'étage des pistes visées 29 Mo, la première fois qu'on vise ; une boucle 7 Mo dans le moteur (huit samples et leurs copies par octave), un mégaoctet dans le morceau. Le moteur entier avec ce morceau : 130 Mo sans le live, 167 avec le live et le filet.
- **Attraper** deux mesures prend 0,2 ms au fil des messages, puis 0,1 ms par morceau de 64 Ko.

## Sur un iPhone (S404, le banc de l'app)

**Mesuré par l'utilisateur le 28 décembre 2026, à 1 h 18** (le fichier que le banc écrit, tel quel). Le banc est dans l'app (`mac/iphone/LISEZMOI.md`, « Le banc ») ; son texte donne ces nombres tels quels. Dans un simulateur, ce sont ceux du Mac.

iPhone 14 Pro (iPhone15,2), iOS 27.4 ; la sortie : 48 000 Hz, 256 trames (5,3 ms) ; les fils gardés : deux (à deux : 61 %, à trois : 61 %, à quatre : 61 %, 99 blocs sur 100 du morceau plein à 8 ; les trois lignes sont identiques au point près, 52, 61 et 63 %, ce qui reste à comprendre). Le verdict du banc : « 8x FITS ». Le téléphone : « cool » pour la démo et la démo poussée, « warm » pour le morceau plein.

| | Voix | En moyenne | 99 blocs sur 100 sous | Le pire | Trous en une minute |
|---|---|---|---|---|---|
| La démo, cinq pistes | 8 fois | 23 % | 33 % | 42 % | 0 |
| | 4 fois | 20 % | 32 % | 34 % | 0 |
| La démo poussée, huit effets par piste | 8 fois | 44 % | 53 % | 54 % | 0 |
| | 4 fois | 43 % | 50 % | 54 % | 0 |
| Huit pistes pleines | 8 fois | 51 % | 61 % | 63 % | 0 |
| | 4 fois | 45 % | 51 % | 53 % | 0 |

## La puissance (S404, `atelier-essais --banc embarque_la_puissance`)

Ce que le son perd quand les voix se calculent à quatre ou deux fois la fréquence de la carte au lieu de huit. La plus forte fausse note sous 20 kHz, par rapport à la plus forte vraie ; le moteur entier, une note tenue à 48 kHz, comme dans `mac/TECHNOS.md`. La FM est à huit radians, le plus fort de la DS ; la scie passe par un filtre ouvert, sa saturation à fond. Mesuré le 28 décembre 2026 (du calcul : il ne dépend pas de la machine).

| | Note | 8 fois (le Mac) | 4 fois | 2 fois |
|---|---|---|---|---|
| FM aiguë | C5 | −180 dB | −180 dB | −180 dB |
| | C6 | −180 dB | −180 dB | −180 dB |
| | C7 | −138 dB | −138 dB | −95 dB |
| Scie saturée à fond | C5 | −96 dB | −79 dB | −72 dB |
| | C6 | −90 dB | −73 dB | −66 dB |
| | C7 | −84 dB | −67 dB | −60 dB |

**À 4, une FM ne perd rien jusqu'à C7, et une saturation à fond perd 17 dB** : ses fausses notes restent 67 dB au moins sous le son. Pour comparer (`mac/TECHNOS.md`) : une scie très saturée fait −19 dB en calcul simple, une FM aiguë −35 dB sur la DS. L'export prend toujours le plus fin, quelle que soit la puissance.

## Dix minutes sur une carte (`atelier-essais --banc carte_dix_minutes`)

Le moteur lancé pour de vrai, la démo poussée en lecture, 48 kHz, 128 trames, à l'heure de l'horloge. `SORTIE=blackhole` ouvre la carte BlackHole si elle est installée (rien ne s'entend, le général est baissé de 60 dB au cas où quelque chose l'écouterait, et aucune autre carte n'est jamais ouverte) : c'est la première fois que Core Audio, son groupe de travail et la priorité des fils de piste tournent sous un essai. `MINUTES=10`. Ce n'est pas un essai : il dure, et il dépend de la machine.

Mesuré le 23 décembre 2026, MacBook Pro M4, pendant que d'autres sessions compilaient (la charge de la machine entre parenthèses) :

| Sortie | Décrochages en dix minutes | La charge du fil du son | Le pire bloc |
|---|---|---|---|
| BlackHole, rien d'autre lancé par la session (charge de 12 à 5) | **0** | 21,4 % en moyenne, 28,7 % au plus sur une demi-seconde | 41,7 % de sa durée |
| BlackHole, pendant un profilage et un banc lancés à côté (charge 13) | 2 | 21,9 %, 26,4 % au plus | 78,3 % |
| La sortie muette, `--sans-son` (charge 12) | 108 | 55,4 %, 169 % au plus | dix fois sa durée |

Sur BlackHole, les fils de piste sont entrés dans le groupe de travail audio (aucun message `fils_du_son`). Un décrochage y est une surcharge que Core Audio signale (`kAudioDeviceProcessorOverload`).

**La sortie muette ne dit pas si le moteur tient le temps réel** : ses fils sont des fils ordinaires, que le système range derrière tout le reste de la machine ; en retard, elle rattrape en enchaînant les blocs, la console DS n'a plus le temps de remplir son anneau, et c'est cela qu'elle compte. Au calme elle ne décroche pas (les essais de l'app la font tourner) ; chargée, elle mesure la machine. La visée de S41, « dix minutes sans un seul décrochage », est tenue sur BlackHole quand la session ne lance rien d'autre, et manquée dès qu'un autre programme prioritaire tourne à côté : c'est le pire bloc qui le dit (41,7 % d'un côté, 78,3 % de l'autre), pas la moyenne. À refaire sur une machine au calme, et sur une vraie carte.
