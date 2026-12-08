import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

function listTsx(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return listTsx(full);
    return full.endsWith('.tsx') ? [full] : [];
  });
}

describe('drei <Html> labels in the orthographic world', () => {
  // With an OrthographicCamera drei scales <Html distanceFactor> by camera.zoom (~30–60),
  // so a 17 factor blew emote bubbles up ~500× and painted the whole screen.
  it('never uses distanceFactor', () => {
    const offenders = listTsx(__dirname).filter((file) =>
      /distanceFactor\s*=/.test(readFileSync(file, 'utf8')),
    );
    expect(offenders).toEqual([]);
  });
});
