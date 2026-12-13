import 'crypto-lab-hidden-bit/experiments/style.css';
import {
  mountStudentWorkspace,
  type StudentExercise,
  type StudentWorkspace,
} from 'crypto-lab-hidden-bit/experiments';

import starter from '../python/starters/recover.py?raw';
import solution from '../python/solutions/crib_search.py?raw';
import {
  CHALLENGE_POSITION_SPACE,
  createPositionRecoveryChallenge,
} from './challenge/position-recovery';
import { withReading } from './reading';

export const PYTHON_STARTER = starter;
export const PYTHON_CRIB_SEARCH = solution;

const blindChance = `1/${CHALLENGE_POSITION_SPACE.toLocaleString('en-US')}`;

const exercise: StudentExercise<Uint8Array> = {
  id: 'enigma-forge-position-recovery',
  label: 'Recover the three start positions',
  description:
    'Search the disclosed Enigma I start-position space, use the known plaintext window to select a candidate, and confirm it with the authoritative machine oracle.',
  inputHint:
    'Return exactly three bytes in left, middle, right order. Each byte is an integer from 0 for A through 25 for Z.',
  apiHint:
    'def recover(oracle) calls info() for the public settings, ciphertext, crib and offset; it may call decrypt_window(positions) once, then returns exactly three position bytes.',
  metric: {
    kind: 'recovery',
    explanation:
      `Recovery success is the fraction of fresh messages and uniformly sampled eligible start positions recovered exactly. The game excludes middle starts E and F because those pre-step states can converge; a blind eligible guess succeeds with probability ${blindChance}. Exhaustive search with the declared crib should recover every sampled trial.`,
  },
  card: withReading('challenge', {
    construction:
      'Enigma I with public rotors I–II–III, ring AAA, reflector B and no plugboard; each trial samples a fresh eligible three-letter start position and a message from the pinned teaching corpus',
    game:
      'Use the public ciphertext and eighteen-letter crib to recover the exact left, middle and right start positions.',
    budget:
      'Two public info calls and one counted decrypt_window call. Local computation over all 17,576 candidates is unrestricted; the sampled middle start is not E or F so the exact pre-step state is identifiable.',
    predict:
      `The reference search predicts exact recovery on every declared trial. A blind return has probability ${blindChance}.`,
  }),
  starter: 'async function attack(_oracle) { return new Uint8Array([0, 0, 0]); }',
  python: {
    starter,
    apiHint:
      'def recover(oracle) -> bytes returns exactly three bytes, each from 0 through 25, ordered left, middle, right.',
  },
  worked: {
    source: 'async function attack(_oracle) { return new Uint8Array([0, 0, 0]); }',
    pythonSource: solution,
    title: 'Enumerate the public start-position space',
    prediction: 'The first candidate whose local decryption contains the declared crib is confirmed once by the authoritative oracle.',
    explanation:
      'The solution independently implements the public Enigma transformations, tests all 26³ start positions against the crib, and spends its single oracle call only on the surviving candidate. The checker then re-decrypts the entire ciphertext with the lab’s existing machine. This is a bounded toy setting with fixed public configuration, not a claim that every Enigma message is this easy to recover.',
  },
  createGame: () => createPositionRecoveryChallenge(),
};

export function mountEnigmaForgeChallenge(panel: HTMLElement): StudentWorkspace {
  panel.classList.add('student-workspace');
  panel.setAttribute('aria-label', 'Challenge');
  return mountStudentWorkspace(panel, {
    exercises: [exercise],
    kind: 'Recover',
    level: 'Beginner',
    heading: 'Challenge',
    kicker: 'STUDENT-WRITTEN PYTHON',
    goal: 'Recover the fresh three-letter Enigma start position from a ciphertext and known plaintext window.',
    intro:
      'A crib gives you a small piece of expected plaintext, while the daily machine configuration is already public in this exercise. Your program searches the remaining start positions and measures whether it recovers the fresh one exactly. The result demonstrates a bounded known-plaintext search, not a universal break of every Enigma configuration.',
    rules:
      'Each trial uniformly samples fresh left and right starts plus a middle start other than E or F, then selects a message from the pinned teaching corpus. E/F are excluded because Enigma’s pre-keypress step makes 650 pairs of full-space states converge, so ciphertext cannot identify which pre-step member was used. info() exposes the fixed rotor order, rings, reflector, empty plugboard, ciphertext, crib and offset. decrypt_window(positions) accepts exactly three bytes from 0 through 25 and may be called once. A win requires exact position equality, a matching crib from that oracle call and a full re-decryption through the authoritative browser Machine. Invalid calls, malformed returns, exceptions and timeouts fail closed.',
    runtimeHint:
      'Every trial receives a fresh Python namespace, message and start position. Python runs in an isolated worker with an external deadline; a timeout terminates it and a later Run starts clean.',
    traceHint:
      'The transcript contains the public settings, ciphertext, crib and the candidate confirmation. It does not expose the sampled start positions unless your program recovers them.',
    languages: ['python'],
    classroom: {
      title: 'A classroom experiment',
      steps: [
        'Predict the blind baseline for the declared eligible rotor positions.',
        'Reproduce the public Enigma stepping and signal path in Python.',
        'Use the crib to search all start positions, then confirm one survivor.',
        'Keep the conclusion scoped to this fixed, no-plugboard teaching game.',
      ],
      handIn:
        'Submit your Python program, completed run identifier, successes and Wilson interval, plus one sentence naming a condition this game fixes in advance.',
    },
    defaultTrials: 10,
    maxTrials: 20,
    pythonKit: {
      href: 'enigma-forge-python-kit.zip',
      label: 'Download the Python kit',
    },
    exportFilename: 'enigma-forge-position-recovery.json',
  });
}

