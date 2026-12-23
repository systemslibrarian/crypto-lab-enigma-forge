import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { PYTHON_CRIB_SEARCH, PYTHON_STARTER } from './student-challenge';
import {
  CHALLENGE_ALLOWED_MIDDLE_POSITIONS,
  CHALLENGE_CORPUS,
  CHALLENGE_CRIB_LENGTH,
  CHALLENGE_CRIB_OFFSET,
  CHALLENGE_QUERY_BUDGET,
  CHALLENGE_TIME_LIMIT_SECONDS,
} from './challenge/position-recovery';

const kit = resolve('python');
const read = (path: string): string => readFileSync(resolve(kit, path), 'utf8');

// The kit's tests need Python 3.10 or newer. Where that is missing, the last test is reported as skipped.
const python = spawnSync('python3', ['-c', 'import sys; sys.exit(0 if sys.version_info >= (3, 10) else 1)'], { encoding: 'utf8' });
const pythonReady = !python.error && python.status === 0;

describe('take-home Python kit', () => {
  it('ships the same starter and worked solution as the page', () => {
    expect(read('starters/recover.py')).toBe(PYTHON_STARTER);
    expect(read('solutions/crib_search.py')).toBe(PYTHON_CRIB_SEARCH);
    expect(PYTHON_STARTER).toMatch(/^def recover\(oracle\) -> bytes:/);
    expect(PYTHON_STARTER).toContain('# TODO');
  });

  it('states the same rules as the page game', () => {
    const oracle = read('oracle.py');
    expect(oracle).toContain(`QUERY_BUDGET = ${CHALLENGE_QUERY_BUDGET}\n`);
    expect(oracle).toContain('PUBLIC_LIMIT = 2\n');
    expect(oracle).toContain(`CRIB_OFFSET = ${CHALLENGE_CRIB_OFFSET}\n`);
    expect(oracle).toContain(`CRIB_LENGTH = ${CHALLENGE_CRIB_LENGTH}\n`);
    expect(oracle).toContain('if position not in (4, 5))');
    expect((CHALLENGE_ALLOWED_MIDDLE_POSITIONS as readonly number[]).filter((position) => position === 4 || position === 5)).toEqual([]);
    for (const message of CHALLENGE_CORPUS) expect(oracle).toContain(`"${message}",`);
    expect(read('run_game.py')).toContain(`TIME_LIMIT = ${CHALLENGE_TIME_LIMIT_SECONDS}.0 `);
  });

  it.skipIf(!pythonReady)('passes its own tests (python -m unittest)', () => {
    const run = spawnSync('python3', ['-B', '-m', 'unittest', 'discover', '-s', 'tests'], {
      cwd: kit, encoding: 'utf8', timeout: 240_000, env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' },
    });
    const summary = run.stderr.trim().split('\n').slice(-3).join(' | ');
    console.log(`python kit: ${summary}`);
    expect(run.status, run.stderr.slice(-3000)).toBe(0);
  }, 300_000);
});
