// La force d'une note, comme la dessinent les maquettes : 1 (fort), 0,72 (moyen), 0,45 (doux). C'est sa vélocité
// sur 100 : « Fort » est la vélocité par défaut du registre, et rien ne se dessine plus fort qu'elle.

/** Les trois forces du mode simple, en vélocités. */
export const FORCES = { doux: 45, moyen: 72, fort: 100 } as const;

/** De 0 à 1 : ce que prend le pad d'une note de cette vélocité (Pad, la boucle). */
export const forceDe = (velocite: number): number => Math.min(Math.max(velocite, 0) / FORCES.fort, 1);

/** La vélocité d'une force des maquettes (donnees.json). */
export const velociteDe = (force: number): number => Math.min(Math.max(Math.round(force * FORCES.fort), 1), 127);
