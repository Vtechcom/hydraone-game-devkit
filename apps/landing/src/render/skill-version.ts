/**
 * The version of the `hydraone-game` skill, read from its frontmatter when the
 * page is built. A missing version fails the build.
 */
import { readFileSync } from 'node:fs';

const SKILL = new URL('../../../../skills/hydraone-game/SKILL.md', import.meta.url);

const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(readFileSync(SKILL, 'utf8'))?.[1] ?? '';
const version = /^metadata:\r?\n(?:[ \t]+.*\r?\n)*?[ \t]+version: "([^"]+)"/m.exec(frontmatter)?.[1];
if (!version) throw new Error('skills/hydraone-game/SKILL.md has no metadata.version in its frontmatter');

export const SKILL_VERSION: string = version;
