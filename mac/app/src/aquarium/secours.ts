// Ce que le navigateur d'un iPad resté à iOS 12 ne connaît pas, et dont les dessins se servent. La syntaxe, elle, est
// ramenée à ce qu'il lit par outils/aquarium.mjs.
if (!('at' in Array.prototype))
  Object.defineProperty(Array.prototype, 'at', {
    configurable: true,
    writable: true,
    value(this: readonly unknown[], i: number): unknown {
      const n = Math.trunc(i) || 0;
      return this[n < 0 ? this.length + n : n];
    },
  });

export {};
