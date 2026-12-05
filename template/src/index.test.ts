import { expect, test } from 'bun:test';
import { projectVersion } from './index.ts';

test('starter test', () => {
  expect(projectVersion).toBe('0.0.0');
});
