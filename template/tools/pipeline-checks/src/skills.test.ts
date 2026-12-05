import { expect, test } from 'bun:test';
import { checkSkillText, frontMatter } from './skills.ts';

const good = (name = 'demo') => `---\nname: ${name}\ndescription: Does a demo thing. Use when a demo is needed and nothing else fits.\n---\n\n# Demo\n`;

test('front matter parses', () => {
  expect(frontMatter(good())!.name).toBe('demo');
  expect(frontMatter('# none')).toBeNull();
});

test('a good skill has no problems', () => {
  expect(checkSkillText('demo', good(), () => true)).toEqual([]);
});

test('name must equal the folder and be well formed', () => {
  expect(checkSkillText('demo', good('other'), () => true).join()).toContain('must equal the folder');
  expect(checkSkillText('Demo', good('Demo'), () => true).join()).toContain('lowercase');
});

test('description length and missing references are reported', () => {
  expect(checkSkillText('demo', '---\nname: demo\ndescription: short\n---\n', () => true).join()).toContain('description');
  expect(checkSkillText('demo', `${good()}\nSee [x](references/x.md)\n`, () => false).join()).toContain('missing file');
});
