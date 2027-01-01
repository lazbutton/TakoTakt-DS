# effets : les 26 effets, par familles

La couleur (S15, `couleur/`), le mouvement (S16, `mouvement/`), l'espace (S17, `espace/`), la dynamique (S18, `dynamique/`). L'ossature (S06) a écrit la chaîne (`chaine.*`) et un exemple (`exemple/gain.*`) : **tu écris ton effet contre l'interface `Effet`, tu l'inscris sous sa sorte, tu le mesures. Tu ne touches à aucun fichier commun.**

## Ce que l'emplacement fait pour toi (`chaine.h`)

Chaque tranche (les huit pistes, les deux retours, le général) a huit emplacements, l'un après l'autre. Autour de ton effet, l'emplacement fait ce que tous ont en commun :

- **le mélange** : ton réglage `melange` (tous les effets du registre en ont un) entre le son d'entrée et ton son traité. Tu rends le son traité **seul**. À 0 %, la sortie est l'entrée, au bit près ;
- **le retard du son d'entrée** : si ton effet retarde (une anticipation, un suréchantillonnage), annonce-le par `retard()` ; l'emplacement retarde l'entrée d'autant, les deux restent en phase. Au plus 4 080 trames (`RETARD_MAX` de `chaine.h`) ;
- **`emplacement.actif`** : coupé, l'entrée passe (retardée), sans clic, et ton effet ne calcule plus ; `vider()` est appelé quand il revient ;
- **poser, changer, retirer, rallumer sans clic** (S46) : celui d'avant s'éteint en 5 ms, en S (`mixage/fondu.h` : en ligne droite, un fondu si court s'entend à −75 dB au-dessus de 3,5 kHz). Le nouveau, vidé, ne rend rien pendant son retard : le son y entre en 5 ms, il tourne sans qu'on l'entende le temps que cela en ressorte (son retard et 5 ms), puis il arrive en 5 ms. Pour un Limiteur, 24 ms après le geste. Sur du silence il est là tout de suite, comme avant. Mesuré, chaque effet, cinq gestes sous un sinus tenu : −94 dB au plus entre 3,5 et 20 kHz (de −41 à −57 avant, pour les treize qui ont du retard) ; `essais/effets/poser.cpp`, `--banc effets_poser`. Tes réglages repartent de leurs valeurs par défaut du registre ;
- **ce que coûte l'emplacement lui-même** : presque rien depuis S41. Il notait à chaque lot les quarante réglages de son effet, étalés sur seize trames, pour le cas où l'effet s'éteindrait au lot suivant (4 % du temps d'un morceau plein d'effets) ; il n'en garde plus que la dernière valeur, et ne les étale qu'au moment où l'effet s'éteint. Un effet qu'on n'entend pas encore, ou qui revient, lit ceux du moment, comme un autre (`essais/effets/poser.cpp`, `effets_celui_qui_…`) ;
- **le lissage** : tes réglages continus arrivent déjà lissés (10 ms), une valeur par trame, et menés par la grille si un fil les vise. Un pas qui en verrouille un ne le fait plus sauter (S35) : il y va en 4 ms. Un choix, une bascule, un entier sautent toujours.

## L'effet « plugin » (S203)

`plugin.*` : un plugin VST3 du Mac, dans un emplacement comme un autre. Ce qui le fait tourner, et ce qu'il devient quand il manque ou se tient mal : `../plugins/LISEZMOI.md`. L'emplacement le connaît par son nom (`Emplacement::plugin_`), seul parmi les effets, parce que deux choses changent sous lui sans que rien soit posé :

- **il peut n'être pas là** (`passe()`) : comme un effet coupé, le son d'entrée passe ; quand il arrive, il arrive comme un effet neuf ;
- **son retard change** : relu à chaque lot, le son d'entrée y va en 5 ms, en S. Jusqu'à 16 368 trames : la ligne de l'emplacement s'allonge alors, une fois.

Ses huit `plugin.bouton1` à `plugin.bouton8` (S640) sont les places où il tient des boutons du plugin (`noyau/boutons.h`) : il les lit à chaque trame, comme tout effet ses réglages, et les passe à la loge avec le son. Une place libre ne lui coûte qu'un test.

Il n'est d'aucune famille (`reg::EFFETS` ne l'a pas) : les vérifications qui passent tous les effets en revue ne le voient pas, `essais/plugins/` fait les siennes.

## Écrire un effet

Un fichier `.cpp` dans le dossier de ta famille (il se compile seul). L'exemple à copier : `exemple/gain.cpp`.

```cpp
class Saturation : public Effet {
public:
    void preparer(const Contexte& ctx) override { /* ctx.frequence ; alloue ; puis vider() */ }
    void vider() noexcept [[clang::nonblocking]] override { /* oublie ses filtres, ses lignes à retard */ }
    void traiter(const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]] override {
        const double* gain = lot.r[N_GAIN];     // lot.n valeurs, en dB : une par trame
        // traite sur place lot.n trames (de 1 à 16), à la fréquence de la carte
    }
    int retard() const noexcept [[clang::nonblocking]] override { return surech_->retard(); }
private:
    static constexpr int N_GAIN = ports::effet(reg::id::saturation_gain);     // le rang du réglage dans son module
};
namespace {
const fabrique::Inscription inscription(reg::code_module::saturation, +[]() -> std::unique_ptr<Effet> { return std::make_unique<Saturation>(); });
}
```

**Ce qu'il faut savoir :**

- `traiter` reçoit de 1 à 16 trames (`LOT_MAX`) à la fois, jamais plus : dimensionne tes brouillons pour 16. Un traitement par blocs plus grands (une transformée) garde ses propres tampons, et annonce son retard.
- `lot.r[n][i]` : le réglage de rang `n` dans ton module, pour la trame `i`, dans l'unité du registre. Un choix ou une bascule peuvent changer d'une trame à l'autre : s'ils changent tout (un autre genre de saturation), fonds toi-même de l'un à l'autre.
- Ce qui coûte (une puissance pour passer des dB au gain, une tangente pour une coupure) : ne le refais que si le réglage a bougé (`if (db[i] != db_)`).
- **Le tempo** : `lot.ctx->tempo` (BPM), et la position du morceau au début du lot, `lot.ctx->noires`, si `lot.ctx->lecture`. Une vitesse synchronisée qui ne doit pas dériver se cale sur `noires`, pas sur un compteur à elle. `lot.ctx->trame` compte les trames depuis le lancement.
- **Suivre une autre piste** (la Pompe, le suiveur d'un filtre) : `lot.ecoutes->de(cible, côté)[lot.debut + i]`, où la cible est le choix de `pompe.source` (une piste ou un fût ; nul : aucune) : son son d'il y a 64 trames. Jamais le son du tour en cours.
- **Suréchantillonner** (une saturation, un pli) : `Surech` de `noyau/surech.h`.
  ```cpp
  surech_ = std::make_unique<Surech>(ctx.frequence, 8, LOT_MAX);          // dans preparer() : 2, 4, 8 ou 16 fois
  surech_->monter(gauche, droite, lot.n, haut_g, haut_d);                  // lot.n × 8 échantillons de chaque côté
  /* calcule à la fréquence haute */
  surech_->descendre(haut_g, haut_d, lot.n, gauche, droite);
  ```
  Son retard (`surech_->retard()`, entier) est à annoncer. Changer de qualité en jouant change le retard : l'emplacement ne le relit qu'à `preparer()` ; garde le retard de la qualité la plus haute, ou dis ce qu'il te faut.
- **La note jouée** : `lot.hauteur[i]`, la hauteur de la dernière voix de la piste (en demi-tons, 60 = C3, glissé et molette compris), qui reste quand la voix se tait. Nul avant la première note, et sur la batterie, les retours et le général : prévois ce cas (l'Anneau garde alors sa fréquence réglée).
- **Le hasard** : un `Hasard` semé de `lot.ctx->graine` et de ce qui te distingue ; jamais `rand()`.
- Les dénormaux sont coupés par le moteur. Une queue (un écho, une réverbe) ne s'arrête pas d'elle-même pour autant : la chaîne tourne tant que sa sortie s'entend, puis encore `silence_s()` secondes (8 par défaut : le plus long silence que ton effet peut faire avant de sonner encore). Un effet qui ne finit jamais le dit par un temps immense (les Grains gelés : `queues::SANS_FIN`), que la chaîne compte pour une heure ; s'il le dit pendant un silence, ce qui restait à attendre s'allonge aussitôt.
- **Ce que l'écran en montre** : un effet de dynamique dit de combien il baisse par `reduction_db()`.
- **L'export** : `ctx.hors_ligne`, lu dans `preparer()`, dit que rien ne presse. Les effets qui saturent y tournent déjà à deux fois la fréquence, sans rien changer à leur code (`mixage/fin.*` : ajoutes-y ta sorte si elle sature).
- Tes réglages : `mac/contrats/reglages/effets/<effet>.json`.

## Mesurer : les cinq vérifications de tout effet

`essais/mesures/banc.h` les fait d'un coup :

```cpp
#include "mesures/banc.h"
ESSAI(saturation_tient_ses_promesses) {
    const banc::MesuresEffet m = banc::mesurer_effet("saturation", {{"saturation.gain", 18}});
    VERIFIER(m.nul_a_zero_db < -120);                       // à 0 % de mélange, la sortie est l'entrée
    VERIFIER(m.coupe_db < -120);                            // coupé aussi
    VERIFIER(m.sans_clic());                                // changer un réglage ne clique pas
    VERIFIER(m.denormaux == 0);
    VERIFIER(m.retard_mesure == m.retard_annonce);          // le retard annoncé est le vrai
    std::printf("    coût : %.2f %% d'un cœur\n", 100 * m.cout);
}
```

`sans_clic()` : chaque réglage continu va d'un bout à l'autre de sa course sur un sinus grave qui ne s'arrête pas, et la cassure du son (`clic_db`, sous sa crête) reste sous −30 dB, ou à 6 dB de ce que l'effet fait déjà seul (`clic_reference_db`). Un saut franc de 0,3 dB fait −30 dB ; la rampe de 10 ms de la table des réglages, sur 70 dB de course, −35. Les choix et les bascules n'y sont pas : s'ils changent tout, mesure leur fondu toi-même.

Pour le reste (le repliement d'une saturation, la réponse d'un égaliseur, la durée d'une réverbe) : `banc::passer_effet(module, réglages, son)` rend ce que devient un son, à mesurer avec `banc::repliement`, `banc::gain_db`, `banc::enveloppe`… Et pour l'avant / après à écouter : `banc::ecouter("effets", "saturation avant", son)` dans un `ECOUTE(…)`. Le détail : `essais/mesures/LISEZMOI.md`.

L'exemple de tout cela, sur le gain : `essais/noyau/atelier.cpp` (`atelier_un_effet_dans_son_emplacement`, `atelier_le_retard_d_un_effet_est_compense…`).

## Ce que les familles faites laissent à reprendre

Tels quels, sans les modifier (un besoin de plus se dit dans le message de fin) :

- `couleur/filtres.h` : des filtres sans retard dans leur boucle, `Coupe` (qui se retire au bout de sa course), `Plateau`, des fondus, une `Ligne` à retard. `couleur/relais.h` : un choix qui change sans clic. `couleur/forme.h` : une saturation dans une boucle. `couleur/surech_partage.h` : les filtres de `Surech` déjà conçus (les concevoir coûte 5 à 10 ms chacun). `couleur/bandes.h` : les bandes d'un égaliseur, à 176 kHz au moins.
- `dynamique/compression.h` et `limitation.h` : les cœurs du compresseur et du limiteur, sans table des réglages (pour le général, S19). `dynamique/niveau.h`, `crete.h` : un niveau suivi, la vraie crête.
- `mouvement/ligne.h` : une ligne à retard mobile, sans souffle (−139 dB). `mouvement/horloge.h` : une vitesse calée sur le morceau, et `Pente`, qui fait glisser un réglage qu'un verrou ferait sauter.
- `espace/lecture.h` : lire une ligne à retard entre deux trames (`Tampon`, `Noyaux`, `Glisseur`, `lire_au`). `espace/doux.h` : un filtre d'un pôle dans une boucle, qui se retire au bout de sa course, et `garder`, le garde-fou d'une boucle. `espace/nuage.h` : un nuage de grains. `espace/depuis_ds.h` : l'écho de la DS en réglages de l'Écho. (`mouvement/ligne.h` et `espace/lecture.h` font la même chose, écrites en même temps : à rapprocher un jour.)
- Dans les essais : `essais/effets/couleur/outils_couleur.h` (`EffetNu`, `clics()`, `repliement_exact()`, `reponse_db()`) et `essais/effets/dynamique/outils_dynamique.h` (`cassure_en_reglant`, `vraie_crete_db`). `essais/effets/espace/outils_espace.h` : `bande`, `reste_db`, `duree_de` (la décroissance d'une queue, bande par bande), `clic_en_passant_par` (pour un réglage qui mène le son vers l'aigu, que `clics()` juge mal).
- Un filtre qui s'éteint tout seul finit en dénormaux après dix secondes de silence : purge-le à la fin de chaque lot.
- Les retards, à 48 kHz : 117 trames (Saturation, Distorsion, Pli, Bits, Filtre), 116 (Anneau), 112 (Égaliseur), 100 (Exciteur), 660 (Limiteur, quelle que soit l'anticipation). Ils se lisent (`retard()`), ils ne se recopient pas : ils ont grandi quand S19 a refait `Surech`. Le Chorus, le Flanger et le Vibrato : 100 ; le Rotatif : 142 ; les effets d'espace n'en ont pas.
- `essais/mixage/repliement.cpp` : le repliement d'un effet sur la vraie scie des voix. Un effet qui sature s'y ajoute en une ligne.

## Ranger un effet (S620)

`Chaine::deplacer` demande, `a_deplacer` fait, une fois le bras muet : 5 ms pour s'effacer, autant pour revenir, en S. Le son s'efface **à l'entrée de chaque effet**, pas seulement au bout de la chaîne : ce qu'un effet garde (l'avance d'un limiteur, le retard d'un écho) sortirait plus tard avec le saut d'un endroit de la chaîne à l'autre. Mesuré sous une note tenue, entre 3,5 et 20 kHz : −104 dB au pire, contre −48 quand seul le bout s'effaçait (`effets_ranger_sans_clic`). Muette, la chaîne le reste jusqu'à l'échange, qui se fait à la fin du tour : revenue aussitôt, elle claquait à −65 dB à 44,1 kHz, où le fondu finit au milieu d'un tour.

Plusieurs demandes dans le même fondu s'ajoutent (`a_venir_`), et se font dans le même silence. D'ici là, un ordre nomme les emplacements **tels qu'ils seront** : `rang_present` dit où l'effet est encore, pour ses réglages, pour un effet qu'on pose pour les cibles des fils et pour un verrou de pas (`effets_ranger_plusieurs_fois_dans_le_meme_fondu`). Le séquenceur, lui, rend un verrou là où il l'a posé : si l'effet a bougé depuis, `Tranche::rang_du_verrou` retrouve celui qui le tient (`effets_ranger_un_verrou_suit_son_effet`).

Ce qui reste : un fil qui mène un effet se redit après `effet_deplacer`, dans un second message. Qu'un tour passe entre les deux, et le réglage revient un instant à ce qu'il est sans le fil (−41 dB mesurés). Les envoyer d'un trait.
