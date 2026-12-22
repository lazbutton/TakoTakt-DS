// TakoTakt Atelier : ce que l'environnement dit à l'app (le mode d'essai : voir essai.ts).

/** Une variable d'environnement, absente si elle est vide. */
export function env(nom: string): string | undefined {
  const v = process.env[nom];
  return v === undefined || v === '' ? undefined : v;
}

export function enEssai(): boolean {
  return env('ATELIER_ESSAI') === '1';
}
