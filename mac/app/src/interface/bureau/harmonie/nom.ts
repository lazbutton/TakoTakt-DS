// Le nom d'un accord tel que le tracent les grandes lettres (`nombre`) : elles n'ont qu'une minuscule, « m », et ne la
// gardent que si tout le reste est en capitales. Sans cela « m7b5 » s'écrit « M7B5 », qui se lit majeur.
export const enLettres = (nom: string): string => nom.replace(/maj|dim|aug|sus|add|b(?=5)/gi, (x) => x.toUpperCase());
/** Le plus long des noms, « maj7#11 », s'écrit dans une case comme sur la DS et sur l'arc de l'établi. */
export const enCase = (nom: string): string => enLettres(nom.replace('maj7#11', 'MA#11'));
