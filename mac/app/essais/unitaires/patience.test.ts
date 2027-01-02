// La patience des essais de l'app entière (essais/app/patience.ts) : telle quelle sur le Mac, le triple sur GitHub.
import { afterEach, expect, it, vi } from 'vitest';

import { PATIENCE, patient } from '../app/patience';

afterEach(() => void vi.unstubAllEnvs());

it('sur le Mac, une patience écrite reste ce qu’elle est', () => {
  vi.stubEnv('GITHUB_ACTIONS', undefined);
  expect([5_000, 20_000, PATIENCE, 600_000].map(patient)).toEqual([5_000, 20_000, PATIENCE, 600_000]);
});

it('sur GitHub, elle vaut le triple, sans dépasser celle d’office ; une plus longue ne change pas', () => {
  vi.stubEnv('GITHUB_ACTIONS', 'true');
  expect([8_000, 20_000, 40_000, PATIENCE, 600_000].map(patient)).toEqual([24_000, 60_000, 60_000, PATIENCE, 600_000]);
});
