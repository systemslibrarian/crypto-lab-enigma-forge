import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import {
  CHALLENGE_ALLOWED_MIDDLE_POSITIONS,
  CHALLENGE_CORPUS,
  CHALLENGE_CRIB_LENGTH,
  CHALLENGE_POSITION_SPACE,
  CHALLENGE_QUERY_BUDGET,
  createPositionRecoveryChallenge,
  type PositionRecoveryPlatform,
} from './position-recovery';
import { Machine } from '../enigma/machine';

const fixture = JSON.parse(
  readFileSync(new URL('../../python/fixtures/position-vector.json', import.meta.url), 'utf8'),
) as {
  rotor_order: ['I', 'II', 'III'];
  ring_settings: [number, number, number];
  reflector: 'B';
  positions: [number, number, number];
  corpus_index: number;
  plaintext: string;
  ciphertext: string;
  crib: string;
};

function platform(positions: readonly number[] = fixture.positions, corpusIndex = fixture.corpus_index): PositionRecoveryPlatform {
  return {
    positions: () => Uint8Array.from(positions),
    corpusIndex: () => corpusIndex,
  };
}

describe('Enigma Forge position-recovery Challenge contract', () => {
  it('pins the bounded position space, crib width and one-query budget', () => {
    expect(CHALLENGE_POSITION_SPACE).toBe(16_224);
    expect(CHALLENGE_ALLOWED_MIDDLE_POSITIONS).toHaveLength(24);
    expect(CHALLENGE_ALLOWED_MIDDLE_POSITIONS).not.toContain(4);
    expect(CHALLENGE_ALLOWED_MIDDLE_POSITIONS).not.toContain(5);
    expect(CHALLENGE_QUERY_BUDGET).toBe(1);
    expect(CHALLENGE_CRIB_LENGTH).toBe(18);
    expect(CHALLENGE_CORPUS).toHaveLength(4);
    expect(1 / CHALLENGE_POSITION_SPACE).toBeCloseTo(1 / 16_224, 16);
  });

  it('reproduces the independently checked browser/Python fixture', async () => {
    const ciphertext = new Machine({
      rotorOrder: fixture.rotor_order,
      ringSettings: fixture.ring_settings,
      positions: fixture.positions,
      reflector: fixture.reflector,
      plugboard: [],
    }).encrypt(fixture.plaintext);
    expect(ciphertext).toBe(fixture.ciphertext);

    const game = createPositionRecoveryChallenge(platform());
    const info = (await game.oracles.info(undefined)) as {
      ciphertext: string;
      crib: string;
      rotor_order: string[];
    };
    expect(info).toMatchObject({
      ciphertext: fixture.ciphertext,
      crib: fixture.crib,
      rotor_order: fixture.rotor_order,
    });
  });

  it('wins only for the exact positions confirmed by the authoritative oracle', async () => {
    const answer = Uint8Array.from(fixture.positions);
    const game = createPositionRecoveryChallenge(platform());
    expect(await game.oracles.decrypt_window(answer)).toBe(fixture.crib);
    const win = await game.finish(game.parseResult(answer));
    expect(win.won).toBe(true);
    expect(win.record).toMatchObject({
      exact_position_match: true,
      confirmed_crib: true,
      full_decrypt_matches: true,
    });

    const blind = createPositionRecoveryChallenge(platform());
    const blindOutcome = await blind.finish(blind.parseResult(answer));
    expect(blindOutcome.won).toBe(false);
    expect(blindOutcome.record).toMatchObject({ exact_position_match: true, confirmed_crib: false });
  });

  it('rejects wrong positions, malformed returns and invalid bytes with their actual cause', async () => {
    const wrong = createPositionRecoveryChallenge(platform());
    const wrongAnswer = Uint8Array.of(7, 2, 0);
    await wrong.oracles.decrypt_window(wrongAnswer);
    const wrongOutcome = await wrong.finish(wrong.parseResult(wrongAnswer));
    expect(wrongOutcome.won).toBe(false);
    expect(wrongOutcome.record).toMatchObject({ exact_position_match: false });

    const malformed = createPositionRecoveryChallenge(platform());
    expect(() => malformed.parseResult('HCT')).toThrow(/byte array/);
    expect(() => malformed.parseResult(Uint8Array.of(7, 2))).toThrow(/exactly 3 bytes/);
    expect(() => malformed.parseResult(Uint8Array.of(7, 2, 19, 0))).toThrow(/exactly 3 bytes/);
    expect(() => malformed.parseResult(Uint8Array.of(7, 2, 26))).toThrow(/0 through 25/);
    await expect(malformed.oracles.decrypt_window(Uint8Array.of(7, 2))).rejects.toThrow(/exactly 3 bytes/);
  });

  it('enforces one decrypt call and ends the game on an over-budget query', async () => {
    const game = createPositionRecoveryChallenge(platform());
    const answer = Uint8Array.from(fixture.positions);
    await game.oracles.decrypt_window(answer);
    await expect(game.oracles.decrypt_window(answer)).rejects.toThrow(/Over budget.*1 oracle call.*decrypt_window/s);
    await expect(game.finish(answer)).rejects.toThrow(/ended/);
  });

  it('rejects invalid platform samples before exposing an oracle', () => {
    expect(() => createPositionRecoveryChallenge(platform([0, 0]))).toThrow(/invalid three-byte/);
    expect(() => createPositionRecoveryChallenge(platform([0, 0, 26]))).toThrow(/invalid three-byte/);
    expect(() => createPositionRecoveryChallenge(platform([0, 4, 0]))).toThrow(/invalid three-byte/);
    expect(() => createPositionRecoveryChallenge(platform([0, 5, 0]))).toThrow(/invalid three-byte/);
    expect(() => createPositionRecoveryChallenge(platform([0, 0, 0], 4))).toThrow(/invalid corpus index/);
  });
});
