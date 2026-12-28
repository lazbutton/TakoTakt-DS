# essai : les sections d'essai du socle (S410)

Deux sections qui tiennent la place des vraies tant qu'elles manquent, pour que la page se juge et qu'un réglage tourne dès la vague 1 : `sound/` (TONE d'un instrument, HIT d'un kit, avec un fil des étapes réduit à ses noms) et `mix/` (quatre places, dont une série et une place partagée).

Elles ne sont pas des modèles à garder : une vraie section (`../sections/<nom>/Section.svelte`) passe devant sans rien retirer, et la fiche qui la pose supprime le dossier de même nom ici (S420 : `sound/` ; S440 : `mix/`). Le dossier part avec la dernière. `<Etabli essai={false} />`, ou `?nu` dans l'adresse de la page, les ôte : chaque place dit alors son nom.
