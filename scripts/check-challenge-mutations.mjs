/** Tier A Challenge mutations. Every mutant builds, changes the production
 * artifact, fails its named owner, and is restored in an isolated copy. */
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const temporary = mkdtempSync(join(tmpdir(), 'enigma-forge-challenge-mutations-'));
const sourceFile = 'src/challenge/position-recovery.ts';
const testFile = 'src/challenge/position-recovery.test.ts';
const original = readFileSync(join(root, sourceFile), 'utf8');

const owners = {
  'oracle confirmation omitted from win': 'wins only for the exact positions confirmed by the authoritative oracle',
  'full-cipher verification condition inverted': 'wins only for the exact positions confirmed by the authoritative oracle',
  'wrong candidate marked exact': 'rejects wrong positions, malformed returns and invalid bytes with their actual cause',
  'unconfirmed candidate marked confirmed': 'wins only for the exact positions confirmed by the authoritative oracle',
  'right rotor ignored by exact comparison': 'rejects wrong positions, malformed returns and invalid bytes with their actual cause',
  'second decrypt query allowed': 'enforces one decrypt call and ends the game on an over-budget query',
  'four-byte result accepted': 'rejects wrong positions, malformed returns and invalid bytes with their actual cause',
  'position byte twenty-six accepted': 'rejects wrong positions, malformed returns and invalid bytes with their actual cause',
  'two-byte platform position accepted': 'rejects invalid platform samples before exposing an oracle',
  'Python list accepted as positions': 'refuses a Python list as positions, in the oracle call and in the answer, as the kit does',
  'third info call allowed': 'allows two info calls and ends the game on the third',
  'info discloses the secret positions': 'discloses only the public settings, ciphertext and crib in info()',
  'middle start E can be drawn': 'pins the bounded position space, crib width and one-query budget',
  'secret draw is not random': 'draws a fresh secret start position and message for every game',
  'one message for every game': 'draws a fresh secret start position and message for every game',
  'wrong answer told it is exact': 'explains each result in its own words',
};

const mutations = [
  ['oracle confirmation omitted from win', 'const won = exact && confirmed && fullDecryptMatches;', 'const won = exact && fullDecryptMatches;'],
  ['full-cipher verification condition inverted', 'const fullDecryptMatches = new Machine(settings(answer)).encrypt(ciphertext) === plaintext;', 'const fullDecryptMatches = false;'],
  ['wrong candidate marked exact', 'const exact = samePositions(answer, positions);', 'const exact = true;'],
  ['unconfirmed candidate marked confirmed', 'return log.some((entry) => entry.method === \'decrypt_window\'', 'return true || log.some((entry) => entry.method === \'decrypt_window\''],
  ['right rotor ignored by exact comparison', 'return left.every((position, index) => position === right[index]);', 'return left.every((position, index) => index === 2 || position === right[index]);'],
  ['second decrypt query allowed', 'export const CHALLENGE_QUERY_BUDGET = 1;', 'export const CHALLENGE_QUERY_BUDGET = 2;'],
  ['four-byte result accepted', "const positions = readBytes(raw, where, { exact: 3 });", "const positions = readBytes(raw, where, { min: 3, max: 4 });"],
  ['position byte twenty-six accepted', 'if (position > 25)', 'if (position > 26)'],
  ['two-byte platform position accepted', 'if (positions.length !== 3 ||', 'if (positions.length !== 2 ||'],
  ['Python list accepted as positions', '  if (!(raw instanceof Uint8Array)) {', '  if (false) {'],
  ['third info call allowed', '    publicLimit: 2,', '    publicLimit: 3,'],
  ['info discloses the secret positions', '          crib_offset: CHALLENGE_CRIB_OFFSET,', '          crib_offset: CHALLENGE_CRIB_OFFSET, start: [...positions],'],
  ['middle start E can be drawn', '  0, 1, 2, 3, 6, 7,', '  0, 1, 2, 3, 4, 6, 7,'],
  ['secret draw is not random', '  do crypto.getRandomValues(draw); while (draw[0] >= ceiling);', '  draw[0] = ceiling - limit;'],
  ['one message for every game', '  corpusIndex: () => randomBelow(CHALLENGE_CORPUS.length),', '  corpusIndex: () => 0,'],
  ['wrong answer told it is exact', '          : exact && !confirmed', '          : !confirmed'],
];

function run(command, args) {
  return spawnSync(command, args, {
    cwd: temporary,
    encoding: 'utf8',
    timeout: 600_000,
    maxBuffer: 32 * 1024 * 1024,
  });
}

function requirePass(command, args, label) {
  const result = run(command, args);
  if (result.error || result.status !== 0) throw new Error(`${label}\n${result.stdout}\n${result.stderr}`);
  return result;
}

function artifactHash() {
  const dist = join(temporary, 'dist');
  const files = [];
  const walk = (directory) => {
    for (const entry of readdirSync(directory).sort()) {
      const path = join(directory, entry);
      if (statSync(path).isDirectory()) walk(path);
      else files.push(path);
    }
  };
  walk(dist);
  const hash = createHash('sha256');
  for (const file of files) {
    hash.update(relative(dist, file));
    hash.update(readFileSync(file));
  }
  return hash.digest('hex');
}

const build = () => {
  requirePass('npm', ['run', 'build'], 'production build failed');
  return artifactHash();
};
const test = () => run('npx', ['vitest', 'run', testFile]);
const restore = () => writeFileSync(join(temporary, sourceFile), original);
const skipped = new Set([
  '.git', 'node_modules', 'dist', 'coverage', 'test-results', 'playwright-report',
  'mutation-logs', '__pycache__',
]);
const evidence = {
  recordedAt: new Date().toISOString(),
  baselinePassed: false,
  baselineArtifactSha256: '',
  sourceSha256: createHash('sha256').update(original).digest('hex'),
  mutations: [],
  restored: false,
  restoredArtifactSha256: '',
  allKilled: false,
};

try {
  cpSync(root, temporary, {
    recursive: true,
    filter: (path) => !skipped.has(relative(root, path).split(/[\\/]/)[0]),
  });
  symlinkSync(join(root, 'node_modules'), join(temporary, 'node_modules'), 'dir');
  const baselineTest = test();
  if (baselineTest.status !== 0) throw new Error(`baseline focused test failed\n${baselineTest.stdout}\n${baselineTest.stderr}`);
  evidence.baselinePassed = true;
  evidence.baselineArtifactSha256 = build();
  for (const [name, before, after] of mutations) {
    restore();
    const current = readFileSync(join(temporary, sourceFile), 'utf8');
    if (current.split(before).length !== 2) throw new Error(`${name}: mutation anchor must occur exactly once`);
    writeFileSync(join(temporary, sourceFile), current.replace(before, after));
    const mutantArtifactSha256 = build();
    if (mutantArtifactSha256 === evidence.baselineArtifactSha256) {
      throw new Error(`${name}: production artifact did not change`);
    }
    const result = test();
    const output = (result.stdout + result.stderr).replace(/\x1b\[[0-9;]*m/g, '');
    const owner = owners[name];
    if (result.status === 0 || !output.includes(owner) || !/AssertionError|expected|promise rejected/.test(output)) {
      throw new Error(`${name}: named owner did not kill the mutant\n${output}`);
    }
    evidence.mutations.push({ name, owner, mutantArtifactSha256, killed: true });
    console.log(`KILLED: ${name} (${owner}).`);
  }
  restore();
  const restoredTest = test();
  evidence.restoredArtifactSha256 = build();
  evidence.restored = restoredTest.status === 0
    && evidence.restoredArtifactSha256 === evidence.baselineArtifactSha256
    && readFileSync(join(temporary, sourceFile), 'utf8') === original
    && readFileSync(join(root, sourceFile), 'utf8') === original;
  if (!evidence.restored) throw new Error('restoration did not return the exact source, artifact and passing test');
  evidence.allKilled = evidence.mutations.length === mutations.length;
  console.log(`All ${mutations.length} Challenge mutations were killed; exact artifact and focused tests restored.`);
  writeFileSync(join(root, 'mutation-evidence-challenge.json'), `${JSON.stringify(evidence, null, 2)}\n`);
} finally {
  rmSync(temporary, { recursive: true, force: true });
}

