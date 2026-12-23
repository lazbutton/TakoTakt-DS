# ecrans/batterie : les fûts, sans écran

| Fichier      | Quoi                                                                                                                 |
| ------------ | -------------------------------------------------------------------------------------------------------------------- |
| `fut.ts`     | ce qui s'écrit dans le projet : choisir un modèle, passer un son de la DS en couches, poser une frappe ; sans Svelte |
| `dessins.ts` | les dessins, calculés d'après les réglages ; sans Svelte                                                             |
| `choix.ts`   | le fût choisi, gardé avec le projet                                                                                  |

Essais : `essais/unitaires/batterie-fut.test.ts`.

## Les fûts

- **Choisir un modèle** pose son son ; le muet, la note, le groupe, le pano et les envois restent (`modele/kit.ts`, tiré de `modeles.json`). Recliquer le modèle en place ne fait rien.
- **Un son de la DS** (les quatre premiers modèles) joue tel quel. Tourner un réglage de couche passe le fût en couches (`fut.couches` à 1) et le règle, en une annulation ; « Tel quel » y revient, les couches réglées restent.
- **La couleur d'un son de la DS tel quel** (S35) : il n'en prend que le pano et les envois. Allumer la Couleur la lui donne (`fut.ds_couleur` à 1) ; l'éteindre rend le son de la console.
- **L'onde exacte d'un fût** : aucun message ne la porte. Le dessin suit les lois du moteur (enveloppe, chute, FM, saturation), pas ses filtres ni son suréchantillonnage.
