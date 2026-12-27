// ESLint. typescript-eslint ne lit pas encore TypeScript 7 (il lui faut l'ancienne API de TypeScript) :
// pour lui seul, « typescript » mène ici à TypeScript 6, installé sous le nom typescript-6. Le
// compilateur et svelte-check, eux, sont en TypeScript 7.
import { registerHooks } from 'node:module';

registerHooks({
  resolve(specifier, context, next) {
    return next(specifier === 'typescript' ? 'typescript-6' : specifier, context);
  },
});

const { default: js } = await import('@eslint/js');
const { default: tseslint } = await import('typescript-eslint');
const { default: svelte } = await import('eslint-plugin-svelte');
const { default: globals } = await import('globals');

export default [
  // Les dessins du Pupitre arrivent tout faits (outils/pupitre.mjs).
  { ignores: ['node_modules/', 'src/gen/', 'src/interface/pupitre/ecrans/'] },
  js.configs.recommended,
  ...tseslint.configs.strict,
  ...svelte.configs.recommended,
  {
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    rules: {
      // Pas de any : la règle de mac/CLAUDE.md.
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-non-null-assertion': 'error',
      eqeqeq: 'error',
    },
  },
  {
    files: ['**/*.svelte', '**/*.svelte.ts'],
    languageOptions: { parserOptions: { parser: tseslint.parser } },
  },
];
