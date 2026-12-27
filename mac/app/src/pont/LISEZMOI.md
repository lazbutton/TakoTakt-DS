# pont : ce qui traverse entre la fenêtre et le reste de l'app

- `api.ts` : ce que l'interface voit (`window.atelier`), les types de l'état du moteur, des fichiers, de la carte ; les canaux.
- `pont.ts` : le preload, en bac à sable. Il ne pose que les fonctions de `api.ts`.
- `valider.ts` : chaque message que la fenêtre envoie au moteur, vérifié d'après `mac/contrats/messages.json`. Un message ajouté là est vérifié sans rien écrire ici. Le bonjour, l'au revoir, les pings et `exporter` sont refusés : ils sont à l'app (l'export passe par `fichiers.exporter`, qui demande le chemin).
- `regroupeur.ts` : des lots, 60 par seconde au plus, dans les deux sens. Deux messages de même clé : le dernier remplace le premier ; un message sans clé ne se perd jamais et rien ne le traverse. Un message pressé (`presse` de `principal/telemetrie.ts` : un pad d'un contrôleur) emmène le lot tout de suite : un pas posé d'un pad met 16 à 19 ms au pire à atteindre le moteur, au lieu de 31 à 34 (S82, trois passages avant et après, en alternance).

Ajouter une fonction : sa forme dans `Pont` et son canal dans `CANAUX` (`api.ts`), son passage dans `pont.ts`, sa réponse dans `principal/canaux.ts`, et sa réponse par défaut dans `interface/etat/faux.ts`.
