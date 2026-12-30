// Ce qui refait tout un sample à chaque mouvement d'un doigt (une coupe d'une découpe) : la dernière demande suffit, et l'on se
// repose autant de temps qu'on en a mis. Un fichier court suit le doigt ; un long va moins vite, sans jamais prendre de retard.
let libre = -Infinity;
let attente: ReturnType<typeof setTimeout> | undefined;

export function freiner(faire: () => void): void {
  clearTimeout(attente);
  const reste = libre - performance.now();
  if (reste > 0) return void (attente = setTimeout(() => freiner(faire), reste));
  const debut = performance.now();
  faire();
  const fin = performance.now();
  libre = fin + 2 * (fin - debut);
}
