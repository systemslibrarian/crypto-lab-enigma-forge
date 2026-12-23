import 'crypto-lab-hidden-bit/experiments/style.css';
import {
  mountStudentWorkspace,
  type StudentExercise,
  type StudentWorkspace,
} from 'crypto-lab-hidden-bit/experiments';

import starter from '../python/starters/recover.py?raw';
import solution from '../python/solutions/crib_search.py?raw';
import {
  CHALLENGE_CRIB_LENGTH,
  CHALLENGE_POSITION_SPACE,
  CHALLENGE_TIME_LIMIT_SECONDS,
  createPositionRecoveryChallenge,
} from './challenge/position-recovery';
import { withReading } from './reading';

export const PYTHON_STARTER = starter;
export const PYTHON_CRIB_SEARCH = solution;

const blindChance = `1/${CHALLENGE_POSITION_SPACE.toLocaleString('en-US')}`;

const exercise: StudentExercise<Uint8Array> = {
  id: 'enigma-forge-position-recovery',
  label: 'Recover the start position',
  description:
    'Try every start position, use the crib to find the right one, and check it once with decrypt_window.',
  inputHint:
    'Return bytes([left, middle, right]): three numbers, each from 0 (A) to 25 (Z). For example, bytes([7, 2, 19]) means H C T.',
  apiHint:
    `info() returns the public settings, the ciphertext and the ${CHALLENGE_CRIB_LENGTH}-letter crib. decrypt_window(positions) takes three bytes, decrypts the ciphertext from those start positions and returns its first ${CHALLENGE_CRIB_LENGTH} letters. You may call decrypt_window once and info() at most twice.`,
  metric: {
    kind: 'recovery',
    explanation:
      `Success rate: the share of games in which your program returned the exact secret start position and checked it with decrypt_window. The middle rotor never starts at E or F, so there are 26 × 24 × 26 = ${CHALLENGE_POSITION_SPACE.toLocaleString('en-US')} possible secret start positions, and a blind guess wins a game with probability ${blindChance}. A search over all start positions with the crib should win every game.`,
  },
  card: withReading('challenge', {
    construction:
      'Enigma I with rotors I, II, III (left to right), ring settings A A A, reflector B and no plugboard. Each game picks a fresh secret start position and one of four fixed German messages.',
    game:
      `Use the ciphertext and the ${CHALLENGE_CRIB_LENGTH}-letter crib (the first ${CHALLENGE_CRIB_LENGTH} letters of the message) to find the exact left, middle and right start positions.`,
    budget:
      `info() at most twice and decrypt_window() once per game. Your own computation has no limit on calls: your program may try all 26 × 26 × 26 = 17,576 start positions itself, within ${CHALLENGE_TIME_LIMIT_SECONDS} seconds per game.`,
    predict:
      `How many of 10 games will a search over all start positions win? How likely is a blind guess to win one game? (There are ${CHALLENGE_POSITION_SPACE.toLocaleString('en-US')} possible secret start positions.)`,
  }),
  starter: 'async function attack(_oracle) { return new Uint8Array([0, 0, 0]); }',
  python: {
    starter,
    apiHint:
      'def recover(oracle) -> bytes must return bytes([left, middle, right]), each number from 0 (A) to 25 (Z). A list such as [7, 2, 19] is not accepted.',
  },
  worked: {
    source: 'async function attack(_oracle) { return new Uint8Array([0, 0, 0]); }',
    pythonSource: solution,
    title: 'Try every start position against the crib',
    prediction: 'It wins every game: only the secret start position turns the ciphertext back into the crib, and the program checks that one start position with decrypt_window.',
    explanation:
      `The rotor order, ring settings, reflector and plugboard are public, so the only secret is the start position: 17,576 possibilities. The program decrypts the start of the ciphertext from each one and keeps the one that gives the crib. Most wrong start positions already fail on the first letter, so the search takes well under a second. With ${CHALLENGE_CRIB_LENGTH} letters, in practice only the secret start position gives the whole crib. The game then decrypts the whole ciphertext again with the lab’s own Enigma code. In real use, the rotor order, ring settings and plugboard were secret too, so the search was very much larger; The Break above shows how a crib helped there. This game is a small, fixed case, not a break of every Enigma setting.`,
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
    goal: 'Find the secret start position of the three Enigma rotors from a ciphertext and a crib.',
    intro:
      `In this game, everything about the Enigma machine is public except where its three rotors start. You get a ciphertext and the first ${CHALLENGE_CRIB_LENGTH} letters of its message, called a crib (known plaintext). Your program tries the possible start positions and keeps the one that turns the ciphertext back into the crib. This shows a search with known plaintext in one small, fixed setting; it does not break every Enigma setting.`,
    rules:
      `Each game picks a fresh secret start position at random and one of four fixed messages. info() gives the public settings (rotors I, II, III, ring settings A A A, reflector B, no plugboard), the ciphertext and the crib, which starts at the first letter. decrypt_window(positions) takes three bytes, decrypts the ciphertext from those start positions and returns its first ${CHALLENGE_CRIB_LENGTH} letters. You may call it once. You win when the three bytes you return are the secret start positions and your one decrypt_window call used the same three bytes. A second decrypt_window call, a third info() call, a value that is not three bytes from 0 to 25, an error in your program or a game longer than ${CHALLENGE_TIME_LIMIT_SECONDS} seconds stops the run with an error, never a win. The secret middle rotor never starts at E or F. The rotors move once before the first letter, so some pairs of start positions give exactly the same ciphertext: for example A E B and B F B. No program could tell such a pair apart, so the game never uses them.`,
    runtimeHint:
      `Every game starts your program fresh, with a new message and a new secret start position. Python runs in a separate worker. A game that takes longer than ${CHALLENGE_TIME_LIMIT_SECONDS} seconds is stopped, and the next Run starts clean.`,
    traceHint:
      'The last completed game shows the calls your program made: the public values from info() and the input and output of your decrypt_window call. The game itself never shows the secret start position.',
    languages: ['python'],
    classroom: {
      title: 'A classroom experiment',
      steps: [
        `Predict: how likely is a blind guess to win one game? There are ${CHALLENGE_POSITION_SPACE.toLocaleString('en-US')} possible secret start positions.`,
        'Read the enigma() function in the starter. Check that decrypting with the right start position gives the message back.',
        'Write the search: try every start position and keep the one whose decryption begins with the crib. Check it once with decrypt_window.',
        'Run 10 to 20 games and compare the success rate with your prediction.',
        'Discuss: which settings does this game make public that a real Enigma operator kept secret?',
      ],
      handIn:
        'Hand in your Python program, the file from Export experiment JSON, the number of wins with the Wilson interval shown on the page, and one sentence that names a setting this game makes public.',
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

