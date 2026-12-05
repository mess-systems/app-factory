import { describe, expect, it } from 'bun:test';
import { checkChange, parseScenarios } from './acceptance.ts';

const good = `# Spec

### Requirement: X

#### Scenario: AC-1 First thing

- **WHEN** a user does a thing
- **THEN** something happens
- **AND** something else happens

#### Scenario: AC-2 Second thing

- **WHEN** a user does another thing
- **THEN** it is visible
`;

describe('acceptance', () => {
  it('parses ids and bullets', () => {
    const s = parseScenarios(good);
    expect(s.map((x) => x.id)).toEqual([1, 2]);
    expect(s.every((x) => x.hasWhen && x.hasThen)).toBe(true);
  });

  it('accepts a well formed change', () => {
    expect(checkChange('chg-900-example', { 'a/spec.md': good })).toEqual([]);
  });

  it('requires an id in the heading', () => {
    const text = good.replace('AC-1 First thing', 'First thing');
    const problems = checkChange('chg-900-example', { 'a/spec.md': text });
    expect(problems.some((p) => p.includes('AC-<n>'))).toBe(true);
  });

  it('rejects a duplicate id, also across capabilities', () => {
    const problems = checkChange('chg-900-example', { 'a/spec.md': good, 'b/spec.md': good });
    expect(problems.some((p) => p.includes('already used'))).toBe(true);
  });

  it('requires WHEN and THEN', () => {
    const text = '#### Scenario: AC-1 Only when\n\n- **WHEN** a user acts\n';
    const problems = checkChange('chg-900-example', { 'a/spec.md': text });
    expect(problems.some((p) => p.includes('THEN'))).toBe(true);
  });

  it('requires at least one scenario', () => {
    expect(checkChange('chg-900-example', { 'a/spec.md': '# nothing\n' })).toEqual(['chg-900-example: no scenarios']);
  });

});
