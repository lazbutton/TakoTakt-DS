# TakoTakt Atelier : technos et langages

Choisi le 22 décembre 2026, pour la meilleure qualité de son possible. Rien
n'est encore codé.

**Un moteur sonore en C++, branché directement sur Core Audio. Une interface en
TypeScript, dans Electron. Deux processus séparés.**

Ce n'est pas le langage qui fait le son, ce sont les méthodes de calcul. Le C++
laisse la place de les appliquer toutes, sur 32 voix, en jouant.

## Quoi et pourquoi

| Quoi | Choix | Pourquoi |
|---|---|---|
| Moteur sonore | C++20, un fil par piste | Rien ne le met en pause, et il prend toute la puissance de la puce |
| Sortie et claviers | Core Audio, Core MIDI | Le son part à la fréquence de la carte, sans conversion par macOS, avec le moins de retard |
| Projets et son de la DS | le C de la DS, tel quel | Il relit toutes les versions des projets, et le côté DS du bouton DS / Atelier est le vrai calcul de la console |
| Interface | TypeScript et Svelte, dans Electron | Les maquettes sont en HTML : elles deviennent l'interface. Aucun effet sur le son |
| Entre les deux | une prise Unix | La fenêtre peut ramer ou planter, le son continue. L'app TakoTakt marche déjà ainsi |
| Essais | le moteur seul, qui écrit un WAV | Chaque changement du son se mesure avant de s'écouter |

## Ce qui fera la qualité

- **64 bits partout**, pour 6 à 8 % de calcul en plus.
- **Huit fois la fréquence de la carte** là où naissent des harmoniques
  (saturation, pli, FM, synchro), et un anti-repliement dans la saturation
  elle-même (ADAA).
- **Des filtres sans retard dans leur boucle** (ZDF) : justes dans les aigus,
  stables quand on les module vite.
- **Des modulations à chaque échantillon** : pas de crans en tournant un bouton.
- **Un export plus fin encore**, puisque rien ne presse.

## Mesuré

Prototype jetable, MacBook Pro M4, 48 kHz. Le repliement, ce sont les fausses
notes que le calcul ajoute : plus c'est bas, mieux c'est.

- **FM aiguë** : −35 dB sur la DS, −60 dB dans l'app iPhone, **sous −120 dB** ici.
- **Scie très saturée** : −19 dB en calcul simple, −44 dB à huit fois la
  fréquence, **−98 dB** avec ADAA en plus, le bruit de fond d'un CD.
- **32 voix complètes à huit fois la fréquence, sans les effets** : **49 % d'un
  cœur** en C++, 73 % pour le même code en WebAssembly. Avec ADAA dans chaque
  voix et un fil par piste, 20 % du temps disponible.

## Écarté

- **WebAssembly** : moitié plus cher, et le son dépend de la fenêtre.
- **Rust** : aussi rapide, mais le C de la DS, Core Audio et les plugins
  passeraient par une couche de traduction.
- **Swift partout** : une app plus légère, mais toutes les maquettes à redessiner,
  sans rien gagner au son.
- **JUCE** : licence AGPL ou payante, pour peu de choses utiles ici.
- **SuperCollider**, le moteur de l'app TakoTakt : 32 bits, et pas de
  suréchantillonnage d'ensemble.

## À savoir

- Electron pèse environ 260 Mo, et il faut un Mac à puce Apple.
- Le moteur pourra devenir un plugin AU ou VST3 sans être réécrit.
- Il reste à mesurer le coût des effets, et à juger l'écoute.
