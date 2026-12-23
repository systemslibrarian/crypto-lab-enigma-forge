import {
  createBudgetedGame,
  readBytes,
  type KitLogEntry,
  type StudentGame,
} from 'crypto-lab-hidden-bit/experiments';

import { Machine } from '../enigma/machine';
import type { MachineSettings } from '../enigma/types';

export const CHALLENGE_QUERY_BUDGET = 1;
export const CHALLENGE_ALLOWED_MIDDLE_POSITIONS = [
  0, 1, 2, 3, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25,
] as const;
export const CHALLENGE_POSITION_SPACE = 26 * CHALLENGE_ALLOWED_MIDDLE_POSITIONS.length * 26;
export const CHALLENGE_CRIB_OFFSET = 0;

export const CHALLENGE_CORPUS = [
  'WETTERBERICHTFUERDIENACHT',
  'ANGRIFFBEGINNTBEIMORGENGRAUEN',
  'FUNKSCHLUESSELWECHSELUMMITTERNACHT',
  'VERSTAERKUNGTRIFFTMORGENEIN',
] as const;

export const CHALLENGE_CRIB_LENGTH = 18;
/** The shared Python runner stops a game after 4,000 ms; the kit uses the same limit. */
export const CHALLENGE_TIME_LIMIT_SECONDS = 4;

const PUBLIC_SETTINGS = {
  rotorOrder: ['I', 'II', 'III'],
  ringSettings: [0, 0, 0],
  reflector: 'B',
  plugboard: [],
} as const;

export interface PositionRecoveryPlatform {
  positions(): Uint8Array;
  corpusIndex(): number;
}

function randomBelow(limit: number): number {
  const ceiling = Math.floor(0x1_0000_0000 / limit) * limit;
  const draw = new Uint32Array(1);
  do crypto.getRandomValues(draw); while (draw[0] >= ceiling);
  return draw[0] % limit;
}

/** The page's secret draws: crypto.getRandomValues with rejection sampling. */
export const webPlatform: PositionRecoveryPlatform = {
  positions: () => Uint8Array.of(
    randomBelow(26),
    CHALLENGE_ALLOWED_MIDDLE_POSITIONS[randomBelow(CHALLENGE_ALLOWED_MIDDLE_POSITIONS.length)],
    randomBelow(26),
  ),
  corpusIndex: () => randomBelow(CHALLENGE_CORPUS.length),
};

function settings(positions: Uint8Array): MachineSettings {
  return {
    rotorOrder: [...PUBLIC_SETTINGS.rotorOrder],
    ringSettings: [...PUBLIC_SETTINGS.ringSettings],
    positions: [...positions],
    reflector: PUBLIC_SETTINGS.reflector,
    plugboard: [],
  };
}

function describeValue(raw: unknown): string {
  if (Array.isArray(raw)) return 'a list';
  if (typeof raw === 'string') return 'a text';
  if (raw === null || raw === undefined) return 'None';
  if (typeof raw === 'number') return 'a number';
  if (typeof raw === 'boolean') return 'True or False';
  return 'a dict';
}

/** Only bytes count as positions, on the page and in the kit alike. A Python
 * list arrives here as an array, which readBytes alone would accept. */
function parsePositions(raw: unknown, where: string): Uint8Array {
  if (!(raw instanceof Uint8Array)) {
    throw new Error(`${where} must be a byte array of 3 bytes, written in Python as bytes([left, middle, right]), for example bytes([7, 2, 19]). It is ${describeValue(raw)}.`);
  }
  const positions = readBytes(raw, where, { exact: 3 });
  positions.forEach((position, index) => {
    if (position > 25) throw new Error(`${where}: byte ${index} must be a rotor position from 0 through 25.`);
  });
  return positions;
}

function samePositions(left: Uint8Array, right: Uint8Array): boolean {
  return left.every((position, index) => position === right[index]);
}

function confirmedByOracle(log: readonly KitLogEntry[], answer: Uint8Array, crib: string): boolean {
  return log.some((entry) => entry.method === 'decrypt_window'
    && entry.input instanceof Uint8Array
    && samePositions(entry.input, answer)
    && entry.output === crib);
}

/** A fresh bounded known-plaintext recovery game. The public machine settings,
 * ciphertext, crib and offset are disclosed; only the three start positions
 * remain secret. Every authoritative decrypt uses the lab's existing Machine. */
export function createPositionRecoveryChallenge(
  platform: PositionRecoveryPlatform = webPlatform,
): StudentGame<Uint8Array> {
  const positions = platform.positions();
  const corpusIndex = platform.corpusIndex();
  if (positions.length !== 3 || positions.some((position) => position > 25)
    || !CHALLENGE_ALLOWED_MIDDLE_POSITIONS.includes(positions[1] as typeof CHALLENGE_ALLOWED_MIDDLE_POSITIONS[number])) {
    throw new Error('Recovery platform returned invalid three-byte rotor positions.');
  }
  if (!Number.isInteger(corpusIndex) || corpusIndex < 0 || corpusIndex >= CHALLENGE_CORPUS.length) {
    throw new Error('Recovery platform returned an invalid corpus index.');
  }

  const plaintext = CHALLENGE_CORPUS[corpusIndex];
  const crib = plaintext.slice(CHALLENGE_CRIB_OFFSET, CHALLENGE_CRIB_OFFSET + CHALLENGE_CRIB_LENGTH);
  const ciphertext = new Machine(settings(positions)).encrypt(plaintext);

  return createBudgetedGame({
    budget: CHALLENGE_QUERY_BUDGET,
    publicLimit: 2,
    methods: {
      info: {
        counted: false,
        run: () => ({
          rotor_order: [...PUBLIC_SETTINGS.rotorOrder],
          ring_settings: [...PUBLIC_SETTINGS.ringSettings],
          reflector: PUBLIC_SETTINGS.reflector,
          plugboard: [],
          ciphertext,
          crib,
          crib_offset: CHALLENGE_CRIB_OFFSET,
          position_width: 3,
          alphabet: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
          query_budget: CHALLENGE_QUERY_BUDGET,
        }),
      },
      decrypt_window: {
        counted: true,
        run: (raw) => {
          const candidate = parsePositions(raw, 'oracle.decrypt_window(positions)');
          const decrypted = new Machine(settings(candidate)).encrypt(ciphertext);
          return decrypted.slice(CHALLENGE_CRIB_OFFSET, CHALLENGE_CRIB_OFFSET + CHALLENGE_CRIB_LENGTH);
        },
      },
    },
    parseResult(raw) {
      return parsePositions(raw, 'recover(oracle)');
    },
    judge(answer, log) {
      const exact = samePositions(answer, positions);
      const confirmed = confirmedByOracle(log, answer, crib);
      const fullDecryptMatches = new Machine(settings(answer)).encrypt(ciphertext) === plaintext;
      const won = exact && confirmed && fullDecryptMatches;
      return {
        won,
        title: won ? 'Rotor positions recovered' : 'Candidate positions rejected',
        detail: won
          ? 'Your three bytes are the secret left, middle and right start positions. Your decrypt_window call with these bytes gave the crib, and the whole ciphertext decrypts to the message.'
          : exact && !confirmed
            ? 'Your three bytes are the secret start positions, but your one decrypt_window call did not use these same bytes. Call decrypt_window with your answer before you return it.'
            : 'Your three bytes are not the secret start positions: they do not decrypt this game’s ciphertext to its message.',
        record: {
          exact_position_match: exact,
          confirmed_crib: confirmed,
          full_decrypt_matches: fullDecryptMatches,
          position_space: CHALLENGE_POSITION_SPACE,
          query_budget: CHALLENGE_QUERY_BUDGET,
        },
      };
    },
  });
}

