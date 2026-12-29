// Le nom d'un accord tel que le tracent les grandes lettres (`nombre`) : elles n'ont qu'une minuscule, « m », et ne la
// gardent que si tout le reste est en capitales. Sans cela « m7b5 » s'écrit « M7B5 », qui se lit majeur.
export const enLettres = (nom: string): string => nom.replace(/maj|dim|aug|sus|add|b(?=5)/gi, (x) => x.toUpperCase());
