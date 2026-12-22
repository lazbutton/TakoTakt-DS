// Le clavier dessiné : ses touches sont où les maquettes les mettent, et le doigt trouve la bonne.
import { expect, it } from 'vitest';

import { nomDeNote, sousLeDoigt, toutesLesTouches } from '../../src/interface/composants/touches';

const T = toutesLesTouches(720, 100, 36, 5);

it('a toutes ses notes, une fois chacune', () => {
  const notes = [...T.blanches, ...T.noires].map((k) => k.note).sort((a, b) => a - b);
  expect(notes).toEqual(Array.from({ length: 61 }, (_, i) => 36 + i));
  expect(nomDeNote(36)).toBe('C1');
  expect(nomDeNote(60)).toBe('C3');
});

it('trouve la touche sous le doigt, les noires d’abord', () => {
  for (const k of T.noires) expect(sousLeDoigt(T, k.x + k.largeur / 2, 20)?.note).toBe(k.note);
  for (const k of T.blanches) expect(sousLeDoigt(T, k.x + k.largeur / 2, 95)?.note).toBe(k.note);
  expect(sousLeDoigt(T, -1, 50)).toBeNull();
  expect(sousLeDoigt(T, 721, 50)).toBeNull();
  expect(sousLeDoigt(T, 10, 101)).toBeNull();
});

it('joue plus fort vers le bas de la touche', () => {
  const [haut, bas] = [sousLeDoigt(T, 5, 2)?.velocite ?? 0, sousLeDoigt(T, 5, 99)?.velocite ?? 0];
  expect(haut).toBeGreaterThanOrEqual(1);
  expect(bas).toBe(127);
  expect(haut).toBeLessThan(40);
});
