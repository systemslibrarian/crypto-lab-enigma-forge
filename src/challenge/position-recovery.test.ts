import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import {
  CHALLENGE_ALLOWED_MIDDLE_POSITIONS,
  CHALLENGE_CORPUS,
  CHALLENGE_CRIB_LENGTH,
  CHALLENGE_POSITION_SPACE,
  CHALLENGE_QUERY_BUDGET,
  CHALLENGE_TIME_LIMIT_SECONDS,
  createPositionRecoveryChallenge,
  webPlatform,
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

  it('refuses a Python list as positions, in the oracle call and in the answer, as the kit does', async () => {
    const answer = [...fixture.positions];
    const game = createPositionRecoveryChallenge(platform());
    expect(() => game.parseResult(answer)).toThrow(/recover\(oracle\) must be a byte array of 3 bytes, written in Python as bytes\(\[left, middle, right\]\).*It is a list\./);
    await expect(game.oracles.decrypt_window(answer)).rejects.toThrow(/oracle\.decrypt_window\(positions\) must be a byte array of 3 bytes.*It is a list\./);
    await expect(game.oracles.info(undefined)).rejects.toThrow(/ended/);
    expect(() => game.parseResult('HCT')).toThrow(/It is a text\./);
    expect(() => game.parseResult(7)).toThrow(/It is a number\./);
    expect(() => game.parseResult(null)).toThrow(/It is None\./);
    expect(() => game.parseResult({ left: 7 })).toThrow(/It is a dict\./);
  });

  it('allows two info calls and ends the game on the third', async () => {
    const game = createPositionRecoveryChallenge(platform());
    await game.oracles.info(undefined);
    await game.oracles.info(undefined);
    await expect(game.oracles.info(undefined)).rejects.toThrow(/at most 2 calls/);
    await expect(game.oracles.decrypt_window(Uint8Array.from(fixture.positions))).rejects.toThrow(/ended/);
  });

  it('discloses only the public settings, ciphertext and crib in info()', async () => {
    const game = createPositionRecoveryChallenge(platform());
    expect(await game.oracles.info(undefined)).toEqual({
      rotor_order: ['I', 'II', 'III'],
      ring_settings: [0, 0, 0],
      reflector: 'B',
      plugboard: [],
      ciphertext: fixture.ciphertext,
      crib: fixture.crib,
      crib_offset: 0,
      position_width: 3,
      alphabet: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
      query_budget: 1,
    });
    expect(CHALLENGE_TIME_LIMIT_SECONDS).toBe(4);
  });

  it('draws a fresh secret start position and message for every game', async () => {
    const lefts = new Set<number>();
    const middles = new Set<number>();
    const rights = new Set<number>();
    const messages = new Set<number>();
    for (let draw = 0; draw < 3000; draw += 1) {
      const [left, middle, right] = webPlatform.positions();
      lefts.add(left);
      middles.add(middle);
      rights.add(right);
      messages.add(webPlatform.corpusIndex());
    }
    expect(lefts.size).toBe(26);
    expect(rights.size).toBe(26);
    expect([...middles].sort((a, b) => a - b)).toEqual([...CHALLENGE_ALLOWED_MIDDLE_POSITIONS]);
    expect(messages.size).toBe(CHALLENGE_CORPUS.length);

    const ciphertexts = new Set<string>();
    const cribs = new Set<string>();
    for (let game = 0; game < 200; game += 1) {
      const info = (await createPositionRecoveryChallenge().oracles.info(undefined)) as { ciphertext: string; crib: string };
      ciphertexts.add(info.ciphertext);
      cribs.add(info.crib);
    }
    // 200 draws from 16,224 x 4 games: a repeat is possible but rare.
    expect(ciphertexts.size).toBeGreaterThan(190);
    expect(cribs.size).toBe(CHALLENGE_CORPUS.length);
  }, 60_000);

  it('explains each result in its own words', async () => {
    const answer = Uint8Array.from(fixture.positions);
    const won = createPositionRecoveryChallenge(platform());
    await won.oracles.decrypt_window(answer);
    const win = await won.finish(won.parseResult(answer));
    expect(win.title).toBe('Rotor positions recovered');
    expect(win.detail).toMatch(/^Your three bytes are the secret left, middle and right start positions\./);

    const unconfirmed = createPositionRecoveryChallenge(platform());
    await unconfirmed.oracles.decrypt_window(Uint8Array.of(0, 0, 0));
    const unchecked = await unconfirmed.finish(unconfirmed.parseResult(answer));
    expect(unchecked.title).toBe('Candidate positions rejected');
    expect(unchecked.detail).toMatch(/your one decrypt_window call did not use these same bytes/);

    const wrong = createPositionRecoveryChallenge(platform());
    await wrong.oracles.decrypt_window(Uint8Array.of(7, 2, 18));
    const miss = await wrong.finish(wrong.parseResult(Uint8Array.of(7, 2, 18)));
    expect(miss.title).toBe('Candidate positions rejected');
    expect(miss.detail).toMatch(/^Your three bytes are not the secret start positions/);
    expect(miss.record).toMatchObject({ exact_position_match: false, confirmed_crib: false, full_decrypt_matches: false });
  });

  it('excludes middle starts E and F because 650 pairs of start positions give the same ciphertext', () => {
    const machine = (positions: number[]) => new Machine({
      rotorOrder: ['I', 'II', 'III'], ringSettings: [0, 0, 0], positions, reflector: 'B', plugboard: [],
    });
    // A E B and B F B: the same ciphertext (checked with the independent py-enigma package).
    expect(machine([0, 4, 1]).encrypt(fixture.plaintext)).toBe('ICIXWVIYDSKKKMDLESCTWNAJL');
    expect(machine([1, 5, 1]).encrypt(fixture.plaintext)).toBe('ICIXWVIYDSKKKMDLESCTWNAJL');
    expect(machine([0, 4, 21]).encrypt(fixture.plaintext)).not.toBe(machine([1, 5, 21]).encrypt(fixture.plaintext));

    const seen = new Map<string, number[][]>();
    for (let start = 0; start < 26 ** 3; start += 1) {
      const positions = [Math.floor(start / 676), Math.floor(start / 26) % 26, start % 26];
      const stepped = machine(positions);
      stepped.advance();
      const key = stepped.getPositions().join(',');
      seen.set(key, [...(seen.get(key) ?? []), positions]);
    }
    const pairs = [...seen.values()].filter((starts) => starts.length > 1);
    expect(pairs).toHaveLength(650);
    for (const starts of pairs) {
      expect(starts).toHaveLength(2);
      expect(starts.map((start) => start[1]).sort()).toEqual([4, 5]);
    }
    const eligible = [...seen.values()].flat().filter((start) => CHALLENGE_ALLOWED_MIDDLE_POSITIONS.includes(start[1] as never));
    expect(eligible).toHaveLength(CHALLENGE_POSITION_SPACE);
    expect(new Set(eligible.map((start) => {
      const stepped = machine(start);
      stepped.advance();
      return stepped.getPositions().join(',');
    })).size).toBe(CHALLENGE_POSITION_SPACE);
  }, 120_000);
});
