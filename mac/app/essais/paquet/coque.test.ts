// La coque tenue (essais/app/securite.test.ts), sur le paquet d'essai : la page s'y charge de l'archive, et ses processus
// portent un autre nom. Les mêmes tentatives, les mêmes refus.
import { expect, it } from 'vitest';

import '../app/securite.test';

it('c’est bien le paquet d’essai qui a été lancé', () => {
  expect(process.env['ATELIER_PAQUET']).toContain('paquet/essai/');
});
