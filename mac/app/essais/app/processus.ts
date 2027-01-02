// Les processus vus d'un essai : lequel tourne encore, lesquels descendent de l'app, qui tient une
// connexion réseau.
import { execFileSync } from 'node:child_process';

import { patient } from './patience.ts';

/** Ce processus tourne-t-il encore ? Zéro n'en est pas un : au système, il désigne les nôtres, toujours là (une app déjà
 * fermée se disait « pid ?? 0 », et trois essais attendaient sa fin jusqu'au bout de leur patience). */
export function vivant(pid: number): boolean {
  if (pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

/** Attend que ce processus ait fini ; rend faux s'il tourne toujours après « patience » millisecondes. */
export async function attendreLaFin(pid: number, patience = 20_000): Promise<boolean> {
  for (let t = 0; t < patient(patience); t += 50) {
    if (!vivant(pid)) return true;
    await new Promise((suite) => setTimeout(suite, 50));
  }
  return !vivant(pid);
}

/** Ce processus et tous ceux qui en descendent. */
export function famille(pid: number): number[] {
  const lignes = execFileSync('ps', ['-axo', 'pid=,ppid='], { encoding: 'utf8' }).trim().split('\n');
  const liens = lignes.map((l) => l.trim().split(/\s+/).map(Number));
  const tous = [pid];
  for (const p of tous) for (const [fils, pere] of liens) if (pere === p && fils !== undefined) tous.push(fils);
  return tous;
}

/** Les prises réseau (IPv4, IPv6) que tiennent ces processus, telles que les dit lsof. */
export function prisesReseau(pids: number[]): string[] {
  try {
    return execFileSync('lsof', ['-nP', '-a', '-i', '-p', pids.join(',')], { encoding: 'utf8' })
      .trim()
      .split('\n')
      .slice(1);
  } catch (e) {
    // lsof finit par 1 quand il n'a rien trouvé ; tout autre code est une vraie erreur.
    if ((e as { status?: number }).status === 1) return [];
    throw e;
  }
}
