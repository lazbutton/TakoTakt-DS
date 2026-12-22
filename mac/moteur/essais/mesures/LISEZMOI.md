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
