// Ouvert sans accord choisi (un contrôleur l'ouvrira ainsi), le tiroir montre celui de la mesure qu'on regarde : la
// grille, dessous, montre la même. La progression se répète : une mesure plus loin que sa fin y revient.

/** Le rang de l'accord qui sonne au premier temps de cette mesure (comptée de 0) ; les durées sont en temps. */
export function rangALaMesure(durees: readonly number[], mesure: number): number {
  const total = durees.reduce((somme, d) => somme + d, 0);
  if (total <= 0) return 0;
  let temps = (mesure * 4) % total;
  for (const [rang, d] of durees.entries()) {
    if (temps < d) return rang;
    temps -= d;
  }
  return 0;
}
