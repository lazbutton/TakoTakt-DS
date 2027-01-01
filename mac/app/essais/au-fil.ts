// Dit un échec dès qu'il arrive. Vitest n'écrit les raisons qu'à la toute fin : un passage de GitHub coupé à sa limite
// n'en laissait aucune (.github/workflows/atelier.yml). Le rapport de la fin reste ; celui-ci s'y ajoute, sur GitHub
// seulement (vitest.config.ts).
import type { Reporter, SerializedError, TestCase, TestModule, TestSuite } from 'vitest/node';

/** Ce qu'on garde d'une raison : certaines citent tout le journal d'une app. */
const LONG = 3000;

function dire(quoi: string, erreurs: readonly SerializedError[] | undefined): void {
  for (const e of erreurs ?? []) {
    const ou = e.stacks?.[0];
    const lignes = [`ÉCHEC ${quoi}`, `${e.name} : ${e.message}`];
    if (typeof e.diff === 'string') lignes.push(e.diff);
    const texte = lignes.join('\n');
    const coupe = texte.length > LONG ? `${texte.slice(0, LONG)}\n… (la suite à la fin du passage)` : texte;
    console.log(`\n${coupe}${ou === undefined ? '' : `\n  ${ou.file}:${ou.line}:${ou.column}`}\n`);
  }
}

export class AuFil implements Reporter {
  onTestCaseResult(essai: TestCase): void {
    dire(`${essai.module.relativeModuleId} > ${essai.fullName}`, essai.result().errors);
  }
  // Un beforeAll ou un afterAll qui lève.
  onTestSuiteResult(groupe: TestSuite): void {
    dire(`${groupe.module.relativeModuleId} > ${groupe.fullName}`, groupe.errors());
  }
  // Un fichier qui ne se charge pas.
  onTestModuleEnd(fichier: TestModule): void {
    dire(fichier.relativeModuleId, fichier.errors());
  }
}
