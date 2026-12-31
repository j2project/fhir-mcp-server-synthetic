import { afterAll, expect } from 'vitest';
import { outside } from './no-network.ts';

afterAll(() => {
  expect(outside, 'R3 no test may leave this computer').toEqual([]);
});
