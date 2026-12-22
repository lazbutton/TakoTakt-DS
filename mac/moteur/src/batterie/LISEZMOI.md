# batterie : les huit fûts (S13)

L'instrument de la piste 4. L'ossature (S06) a écrit un exemple (`exemple/futs.cpp` : huit sinus qui chutent) : **tu écris le tien contre l'interface `Instrument` de `noyau/modules.h`, tu l'inscris au rang `VRAI`, il remplace l'exemple sans y toucher.**

```cpp
namespace {
const fabrique::Inscription inscription(fabrique::VRAI, +[]() -> std::unique_ptr<Instrument> { return std::make_unique<Batterie>(); });
}
```

## Ce que fait un instrument

- `preparer(ctx)` : hors du fil du son. Alloue, calcule ses tables, demande ses ports.
- `evenement(e)` : au début du tour, pour chaque événement de sa piste, dans l'ordre. `Sorte::Frappe` (`e.rang` : le fût, `e.valeur` : la vélocité de 1 à 127), `Sorte::NoteJouee` (une note du clavier : le fût dont `fut.note` est cette note), `Sorte::Arret`. **Il ne fait que les noter** : la frappe part au lot dont le début (`lot.debut`) est son instant (`e.quand`). L'exemple le fait avec une petite liste.
- `rendre(lot, sortie)` : `lot.n` trames à la fréquence de la carte, écrites dans `sortie.gauche` et `sortie.droite`. Ce qu'il **ajoute** à `sortie.echo` et `sortie.reverbe` part aux retours sans passer par les effets de la piste : les envois de chaque fût (`fut_couleur.echo`, `fut_couleur.reverbe`).
- `fut(f)` : le son de chaque fût pendant le dernier lot (mono, `lot.n` valeurs). Le suiveur et la pompe des autres pistes le suivent, et la crête de chaque fût part à l'app (`niveaux.futs`).
- `voix()`, `au_repos()` (plus rien ne sonne ni ne sonnera : la piste saute son calcul), `retard()`.
- `reglages(table)` : la table de sa piste, pour lire un réglage dans `evenement()` (`table[port][0]`).
- `fils(plan, reglages)` : les fils de modulation de la piste. Ceux qui visent un réglage de fût sont dans `plan->piste`, et la tranche les mène déjà une fois par piste (`lot.r` en tient compte). Pour les mener frappe par frappe (une vélocité vers l'accord d'un fût), mène-les toi-même avec `mener()` de `noyau/grille.h`.

## Les réglages d'un fût

```cpp
p_futs_ = ports::futs(0);  par_fut_ = ports::nb_fut();  p_accord_ = ports::fut(reg::id::fut_corps_accord);   // une fois
const double* accord = lot.r[p_futs_ + f * par_fut_ + p_accord_];                                             // dans rendre()
```

Ils sont dans `mac/contrats/reglages/batterie.json` (`fut`, `fut_corps`, `fut_claque`, `fut_bruit`, `fut_couleur`), au rang du fût.

## À savoir

- Le calcul fin se fait à la fréquence haute et revient par une `Descente` (`noyau/surech.h`), comme les voix : l'exemple le montre. Les modèles de la DS rejoués tels quels sont à 32 728,5 Hz : `ds/reechantillonneur.h` les amène à la fréquence de la carte.
- Le hasard d'une frappe : un `Hasard` semé de `lot.ctx->graine`, du fût et du rang de la frappe. Même projet, même fichier.
- Les fûts ne prennent pas de voix parmi les 32.
- `fut_jeu.muet` (la coupure d'un fût dans le morceau) et le charley ouvert étouffé par le fermé (`fut.groupe`) sont à faire ici.
- Mesurer : `essais/mesures/LISEZMOI.md`. `banc::Etabli::frapper(fût, vélocité)` frappe ; `e.regler(4, "fut_corps.accord", 52, fût)` règle un fût.
