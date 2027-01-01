# voix : le synthé à voix, l'instrument des quatre premières pistes

Les oscillateurs (S10, `oscillateurs/`), les filtres (S11, `filtres/`), les enveloppes, les LFO et la grille (S12, `enveloppes/`, `lfo/`, `modulation/`) : tous faits, chacun avec son `LISEZMOI.md`, ses mesures et ce qu'il dit de la DS. L'ossature (S06) a écrit le cadre et un exemple de chaque : **un module s'écrit contre une interface, s'inscrit, se mesure, sans toucher à aucun fichier commun.**

Une piste peut aussi être jouée par un synthé en plugin (S641) : `plugin.*`, l'autre `Instrument`, qui passe ses notes à `../plugins/`. Le mode d'emploi : `../plugins/LISEZMOI.md`, « Un synthé ».

Ou par **une machine branchée à l'entrée** (`piste.entree`) : `machine.*`, le troisième. Une voix tenue pour toujours, dont les oscillateurs sont ce qui entre ; elle ne prend aucune des 32.

- **Ce qu'elle traverse** : le côté et le gain qu'on lui a choisis, une porte de 5 ms, l'aller vers la fréquence haute, les deux filtres de la piste avec leurs fils, l'ampli sans enveloppe ni vélocité, le retour. Puis les effets, le fader, les envois, comme une autre piste. Aux réglages par défaut, elle ressort à son niveau.
- **Ses notes ne font aucun son** : elles relancent l'enveloppe du filtre, MOD et les LFO calés, et donnent leur force et leur hauteur aux fils. Tant qu'aucune n'est venue, ses enveloppes sont au repos.
- **Qui la fait taire** (`Atelier::ecouter_le_dehors`, à chaque tour) : en lecture, la scène, les coupures et Break ; à l'arrêt, personne : on règle sa machine. Le larsen (`materiel/larsen.h`), toujours. C'est la porte qui se ferme, avant les effets : un écho finit sa queue.
- **Du silence exact** quand rien n'entre : la piste dort, un morceau qui n'en a pas ne lit même pas l'entrée. Ce qui n'est pas du son (`noyau/garde.h`) n'entre pas.
- **L'entrée se lit une fois par tour**, pour toutes les pistes branchées (`Dehors`, `SonDuDehors`) : deux machines sur les deux côtés d'une même entrée sont deux pistes.
- **Son retard** : `Arrivee::retard` (les deux cartes, l'anneau) plus `Atelier::retard_du_dehors` (ce que le moteur attend déjà, et l'aller vers la fréquence haute). Le même pour toutes. La piste s'aligne sur les autres comme si elle jouait ses voix : rien d'autre ne bouge quand on la branche.
- **Un kit la garde sans la jouer** ; elle passe avant le synthé en plugin. Remplacée en plein son, elle finit en 5 ms en relisant son dernier tour à l'envers : ce qui suit n'est pas encore entré.
- **À l'export**, rien n'entre : elle se tait.

Le coût : `atelier-essais --banc machine_ce_qu_elle_coute`.

## Ce que fait une voix, dans l'ordre (`synthe.cpp`, `Voix::rendre`)

1. Sa hauteur : la note, le glissé (`melange.glisse`, tout droit ou en exponentielle : `melange.glisse_loi`), la molette (`ampli.molette`) → `lot.hauteur[i]`, en demi-tons (60 = C3, 69 = 440 Hz).
2. Ses **sources de modulation** écrivent sur son bus (`lot.bus[numéro]`).
3. La **grille** mène ses réglages : `lot.r[port][i]`.
4. Ses **oscillateurs** écrivent `lot.nh` échantillons stéréo, à la fréquence haute.
5. Ses **filtres** les traitent sur place. Un unisson de voix entières (plus bas) : les oscillateurs rendent chaque voix à part (`Oscillateur::voix_entieres`), et les filtres leur somme (`Filtre::rendre_voix`).
6. L'**ampli** (déjà fait) : l'enveloppe `env_ampli`, `ampli.volume`, `ampli.velocite`, `ampli.pano`, en ligne droite d'une trame à l'autre ; puis la voix s'ajoute au son de sa piste, qui revient à la fréquence de la carte par un seul filtre.

Déjà faits aussi : les 32 voix à partager et leur vol, Poly / Mono / Legato (`melange.jeu`), la fin d'une voix quand `env_ampli` est finie.

## Écrire un module

Trois interfaces, dans `noyau/modules.h` :

| Interface | Ce que c'est | Qui | L'exemple à copier |
|---|---|---|---|
| `Oscillateur` | **tout** ce qui fabrique l'onde avant les filtres : les trois oscillateurs, l'unisson, les modes (Mix, Sync, FM, Anneau), le sous-oscillateur, le bruit, leur mélange | S10 | `exemple/sinus.cpp` |
| `Filtre` | les deux filtres et leur routage (`filtres.routage`) | S11 | `exemple/passe_bas.cpp` |
| `SourceModulation` | une source : une enveloppe, un LFO, le suiveur… une instance par numéro de source | S12 | `exemple/enveloppe.cpp` |

Un module, c'est un fichier `.cpp` dans ton dossier (il se compile seul), avec :

```cpp
class MesOscillateurs : public Oscillateur {
public:
    MesOscillateurs() : p_onde_(ports::piste(reg::id::osc1_onde)) {}      // ses ports, une fois
    void preparer(const Contexte& ctx) override { /* tables, mémoire ; ctx.frequence_haute */ }
    void attaquer(const DebutNote& note) noexcept [[clang::nonblocking]] override { /* la phase, la graine */ }
    void rendre(const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]] override {
        const double* onde = lot.r[p_onde_];        // lot.n valeurs, une par trame, dans l'unité du registre
        // écrire lot.nh = lot.n × lot.ctx->facteur échantillons de chaque côté
    }
};
namespace {
const fabrique::Inscription inscription(fabrique::VRAI, +[]() -> std::unique_ptr<Oscillateur> { return std::make_unique<MesOscillateurs>(); });
}
```

Au rang `VRAI`, il remplace l'exemple de l'ossature (rang `EXEMPLE`) partout, sans y toucher. Les essais de l'ossature gardent les exemples (`fabrique::exemples_seulement`).

**Ce qu'il faut savoir :**

- `lot.hauteur[i]` et `lot.r[…][i]` valent pour la trame `i`. À la fréquence haute, mène-les en ligne droite de la valeur de la trame d'avant à celle-ci (le sinus d'exemple le fait pour la fréquence et le niveau) : une valeur tenue sur toute la trame ferait une marche tous les 8 échantillons, donc des raies.
- `attaquer(note)` : `note.liee` (Legato : rien ne repart), `note.reprise` (Mono : la voix sonnait, oscillateurs et filtres gardent leur état, les enveloppes repartent de leur valeur), sinon une note neuve. `note.graine` sème ton hasard : même projet, même fichier.
- Un filtre lit l'enveloppe du filtre directement sur le bus : `lot.bus[reg::source::env_filtre][i]` (de 0 à 1, toujours calculée), pour `filtre1.env`. La vélocité est `lot.velocite`, la note `lot.note`.
- Une source rend de 0 à 1 (enveloppe, suiveur) ou de −1 à 1 (LFO) : `bipolaire()` de `noyau/grille.h` dit laquelle. Elle s'inscrit avec son numéro et son niveau : `fabrique::Niveau::voix` (une par voix : `attaquer` et `relacher` lui sont dits) ou `::piste` (une par piste : le suiveur, un LFO libre ; elle lit `lot.ecoutes` et `lot.ctx`, et `lot.hauteur` est nul).
- La source `env_ampli` décide de la fin de la voix : `finie()` rend vrai quand elle est relâchée et revenue à zéro.
- Une table en lecture seule que toutes les voix partagent (une table d'ondes) se fabrique une fois, dans `preparer()`, par une fonction qui en rend la référence (`static const`) ; rien d'autre n'est partagé.
- Le filtre de retour (`noyau/surech.h`) ne retire que ce qui dépasse la bande à la fréquence haute. Ce qu'un oscillateur fabrique au-dessus de la moitié de la fréquence haute (192 kHz à 48) est déjà replié : c'est à lui de ne pas le fabriquer.
- Après sa dernière voix, le synthé laisse le filtre de retour finir toute sa queue (`Descente::queue()`, deux fois son retard) avant de s'endormir : au repos, il ne garde rien, et une note jouée après un silence est la même, au bit près, que jouée la première.
- Les réglages de ton module sont dans `mac/contrats/reglages/` (`osc.json`, `melange.json`, `filtre.json`, `enveloppe.json`, `lfo.json`, `modulation.json`). Un réglage de plus : à la fin de son module, puis `make -C mac figer`.

## La grille, les enveloppes, les LFO (S12)

Faits : `enveloppes/` (trois enveloppes, leurs deux courbes, la boucle), `lfo/` (quatre LFO, huit formes dont le dessin à la main, départ libre, à la note ou à la mesure), `modulation/` (le suiveur, la note, la molette et le toucher adoucis ; ce que fait un fil de sa source : courbe, « via », bornes, décalage, lissage). `ampli.longueur` (S202) multiplie le déclin et la relâche des enveloppes du volume et du filtre : ce qu'une macro peut mener d'une enveloppe ; un verrou n'y est que pour la note de son pas (`enveloppes/longueur.h`). Chaque dossier a son `LISEZMOI.md` ; `modulation/ds.h` dit à quels réglages répondent l'enveloppe et le LFO d'un son de la DS.

`noyau/grille.h` range les fils ; `modulation::mener_voix` les applique à une voix, avec un état par fil et par voix (`Voix::etats_`). Le dessin d'un LFO arrive par `lot.dessins[lfo]`, le tempo par `lot.ctx->tempo`, la position par `lot.ctx->noires` pendant la lecture.

Un fil qui vise un effet, un fût ou la tranche passe par le même calcul (`modulation::mener`, dans `noyau/tranche.cpp`) : son « via », ses bornes, son lissage ; quand aucune voix ne sonne, la piste a ses propres LFO pour ses effets. Ce qui reste : `lfo.stereo` est sans effet (une source ne porte qu'une valeur, la même des deux côtés).

## Les oscillateurs (S10) et les filtres (S11)

- `oscillateurs/` : trois oscillateurs (scie, carré, triangle, sinus, bruit, table), l'unisson, cinq torsions, les quatre modes de la DS, le sous-oscillateur, le bruit. Huit tables d'usine, fabriquées par des formules au lancement (`mac/sons/tables/usine.h`) : aucun fichier de table. Son `LISEZMOI.md` a la table « DS → Atelier », réglage par réglage.
- `filtres/` : dix types (les sept de l'Atelier, puis DS bas, DS bande, DS haut : le filtre de la console refait en flottants). `filtres/depuis_ds.h` traduit les réglages d'un son de la DS.
- Chaque filtre a un échantillon de retard à la fréquence haute, allumé ou non (deux en série).
- Tant que la gauche et la droite reçoivent **exactement les mêmes nombres**, un seul côté des filtres se calcule : un oscillateur sans stéréo écrit le même tableau des deux côtés.
- `melange.fm` et `osc.quantite` ont une `etendue_mod` de 100 : un fil s'y ajoute dans leur unité, et peut sortir de 0 à 100 (le module borne lui-même).
- Une note liée (Legato, un pas qui glisse) passe par `Voix::changer_note`, qui ne rappelle `attaquer` sur aucun module : ce qui dépend de la note se lit dans `lot.note`, pas dans `DebutNote`.
- Une voix reprise (Mono) va à sa nouvelle vélocité en 5 ms : `lot.velocite` glisse avec elle.
- La hauteur de la dernière voix va aussi aux effets de la piste (`Instrument::hauteur()` → `lot.hauteur` dans la chaîne), et y reste quand la voix se tait.

## Ce que les sons de la DS demandent (S35)

Trois choix, à 0 par défaut : un son qui ne s'en sert pas rend la même empreinte qu'avant. L'import d'un son de la DS les pose tous les trois.

- **`melange.unisson` « Voix »** : chaque unité de l'unisson est une voix entière, comme sur la console. Leur nombre est l'unisson de l'oscillateur 1 ; l'unité `u` d'un autre oscillateur va à la voix `u` modulo ce nombre. Chacune a son sous-oscillateur (désaccordé avec elle), son bruit (un tirage à elle), et sort seule, en mono, à son niveau plein. Si le filtre 1 est d'un type DS, en série, chacune y passe seule : sa saturation, son filtre. Puis le gain de l'unisson et son côté (`osc1.stereo`). Avec un autre filtre, ou en parallèle, les voix s'ajoutent d'abord : il reste le sous-oscillateur et le bruit par voix. Une seule voix : rien ne change, au bit près.
- **`melange.bruit_sorte` « DS »** : le blanc, coupé à 16,4 kHz (huit pôles). Le même dans ce qu'on entend ; 11,7 fois moins de puissance en tout, ce que voit la saturation d'un filtre. Un oscillateur en onde Bruit le prend aussi.
- **`melange.glisse_loi` « Expo »** : la glisse de la console, qui garde à chaque trame une part de l'écart. `melange.glisse` vaut deux constantes de temps (le même retard moyen sur la note que la droite) ; à 1/128 de demi-ton, elle y est. Mesurée contre la console sur douze demi-tons : la même courbe au grain de la console près. **La console, elle, n'arrive pas quand elle monte** : son calcul en entiers la laisse sous la note, de 5 centièmes (`P_GLISSE` 60) à 52 (110). L'Atelier arrive.

Et sans réglage : la coupure d'un filtre de type DS menée par un fil sort de sa course (20 Hz à 20 kHz) et n'est bornée qu'après l'enveloppe, le clavier et la vélocité, comme la console borne leur somme (`noyau/grille.cpp`, `filtres.cpp`). Les autres types la ramènent d'abord dans sa course, comme avant.

Le coût, par note tenue (`atelier-essais --banc s35_couts`, MacBook Pro M4) : voir `essais/tels_quels/LISEZMOI.md`, « Ce que coûtent les ajouts ».

## Mesurer (voir `essais/mesures/LISEZMOI.md`)

```cpp
#include "mesures/banc.h"
ESSAI(osc_une_scie_sans_repliement) {
    banc::Etabli e;                              // 48 kHz, un fil, les vrais modules
    e.regler(0, "osc1.onde", 0);                 // un réglage de la piste 0, par son identifiant
    e.note(0, 96, 127);                          // C6 (60 = C3) : 2 093 Hz
    const banc::Son s = e.rendre(2.0).depuis(0.5);
    VERIFIER(banc::repliement(s.g, 48000, 2093.0).pire_db < -100);
    VERIFIER(std::fabs(banc::cents(banc::hauteur_hz(s.g, 48000, 2093.0), 2093.005)) < 0.1);
}
```

Le coût d'une voix : `BANC(…)` avec `banc::calcul_s` (l'exemple : `essais/mesures/charge.cpp`). À écouter : `ECOUTE(…)` avec `banc::ecouter("oscillateurs", "scie C3", son)`.
