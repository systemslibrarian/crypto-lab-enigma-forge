import { readFileSync } from 'node:fs';
import { CHALLENGE_RELEASE } from 'crypto-lab-hidden-bit/experiments';
import { describe, expect, it } from 'vitest';

import { EXHIBIT_NOTES, READING_LIST, withReading } from './reading';
import { STRIP_EXHIBITS } from './ui/exhibit-strip';

const WEAKNESSES = '10.1080/01611194.2015.1028680';
const MODERN = '10.1080/01611194.2016.1238423';
const EXPECTED_DOIS = [
  '10.1080/0161-110291890731',
  '10.1080/0161-119791885779',
  WEAKNESSES,
  '10.4064/am-16-4-543-559',
  '10.1080/0161-119991887793',
  MODERN,
  '10.1080/0161-119591883773',
] as const;

/** The names a label can hold, with the exhibit ids each one stands for on the page. */
const EXHIBIT_NAMES: Readonly<Record<string, readonly string[]>> = {
  'The Machine and Signal Path': ['exhibit-machine', 'exhibit-path'],
  'The Flaw': ['exhibit-flaw'],
  'The Break': ['exhibit-break'],
  'Comparison, limits and appendix': ['exhibit-comparison'],
  Challenge: ['challenge'],
};

/** A label's exhibit names. One name has a comma of its own, so names are matched whole. */
function exhibitsIn(label: string): string[] {
  const names: string[] = [];
  let rest = label;
  while (rest) {
    const name = Object.keys(EXHIBIT_NAMES).find((item) => rest === item || rest.startsWith(`${item}, `));
    if (!name) throw new Error(`"${rest}" in the label "${label}" is not an exhibit name`);
    names.push(name);
    rest = rest.slice(name.length + 2);
  }
  return names;
}

const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const markup = page.slice(
  page.indexOf('<!-- BEGIN GENERATED FURTHER READING -->'),
  page.indexOf('<!-- END GENERATED FURTHER READING -->'),
);

describe('Enigma Forge Further reading data', () => {
  it('pins the verified identifiers and the official no-DOI monograph', () => {
    expect(READING_LIST.flatMap((record) => (record.doi ? [record.doi] : []))).toEqual(EXPECTED_DOIS);
    expect(READING_LIST.map((record) => record.catalogId)).toEqual([
      'CM1159', 'CM316', 'CL13138', 'CM351', 'CM387', 'CM1085', 'CM312', 'CM1071',
    ]);
    expect(READING_LIST.map((record) => record.checkedUtc)).toEqual([
      '2026-12-24', '2026-12-13', '2026-12-13', '2026-12-13', '2026-12-13', '2026-12-24', '2026-12-13', '2026-12-24',
    ]);
    expect(READING_LIST.find((record) => record.catalogId === 'CM387')).toMatchObject({
      doi: null,
      officialSource: expect.stringContaining('nsa.gov/History/'),
    });
  });

  it('names only existing exhibits and keeps decimal fractions out of card-note prose', () => {
    expect(READING_LIST.map((record) => record.label)).toEqual([
      'The Machine and Signal Path',
      'The Machine and Signal Path',
      'The Flaw, Challenge',
      'The Break',
      'The Break',
      'The Break',
      'The Break, Challenge',
      'Comparison, limits and appendix',
    ]);
    // Those names are the exhibit strip's own titles, in its order.
    for (const [name, ids] of Object.entries(EXHIBIT_NAMES)) {
      expect(ids.map((id) => STRIP_EXHIBITS.find((exhibit) => exhibit.id === id)?.title).join(' and ')).toBe(name);
    }
    // Every note opens with its exhibit's name, and no note holds a decimal fraction.
    for (const record of READING_LIST) {
      for (const exhibit of exhibitsIn(record.label)) expect(record.note).toContain(`${exhibit}: `);
      expect(record.note).not.toMatch(/\d+\.\d+/);
    }
    expect(Object.keys(EXHIBIT_NOTES)).toEqual(['challenge']);
    for (const entry of EXHIBIT_NOTES.challenge) {
      const record = READING_LIST.find((item) => item.doi === entry.paper);
      expect(record).toBeDefined();
      expect(entry.why).not.toMatch(/\d+\.\d+/);
      // The card's sentence is the one that closes that source's Further reading note.
      expect(record!.note.endsWith(`Challenge: ${entry.why}`)).toBe(true);
    }
    const card = withReading('challenge', {
      construction: 'construction', game: 'game', budget: 'budget', predict: 'predict',
    });
    expect(card.notes).toHaveLength(2);
    expect(card.links).toHaveLength(2);
    expect(card.notes![0]).toBe(
      'Read: Harold Thimbleby, “Human factors and missed solutions to Enigma design weaknesses,” Cryptologia, vol. 40, no. 2, 2016, pp. 177–202. It names self-coding (no letter encrypts to itself) and reciprocal coding as the main technical weaknesses of Enigma. Reciprocal coding is why your program can decrypt by running the ciphertext through the same machine from a guessed start position.',
    );
    expect(card.links).toEqual([
      { href: `https://doi.org/${WEAKNESSES}`, label: 'Thimbleby (2016), via its DOI' },
      { href: `https://doi.org/${MODERN}`, label: 'Ostwald and Weierud (2017), via its DOI' },
    ]);
  });

  it('renders the visible section in pinned first-use order with matching DOI text', () => {
    expect(markup).toContain('<h2 id="further-reading-title">Further reading</h2>');
    // The generated list carries no release stamp; the Challenge panel does
    // (data-runner-release, checked in e2e/challenge.spec.ts), from this constant.
    expect(CHALLENGE_RELEASE).toBe('2026.12.10.1');
    const positions = EXPECTED_DOIS.map((doi) => markup.indexOf(`>doi:${doi}</a>`));
    expect(positions.every((position) => position >= 0)).toBe(true);
    expect(positions).toEqual([...positions].sort((left, right) => left - right));
    for (const doi of EXPECTED_DOIS) {
      expect(markup).toContain(`href="https://doi.org/${doi}" target="_blank" rel="noopener noreferrer">doi:${doi}</a>`);
    }
    expect(markup).toContain('>Official source (no DOI)</a>');
  });

  it('keeps the README source list pinned to the same data', () => {
    const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
    for (const record of READING_LIST) {
      expect(readme).toContain(record.citation);
      expect(readme).toContain(record.doi ? `https://doi.org/${record.doi}` : record.officialSource);
    }
  });

  it('keeps one verification record per DOI, agreeing with the list', () => {
    const { records } = JSON.parse(
      readFileSync(new URL('../docs/doi-verification.json', import.meta.url), 'utf8'),
    ) as { records: { doi: string; catalogId: string; citation: string; checkedUtc: string }[] };
    expect(records.map(({ doi, catalogId, citation, checkedUtc }) => ({ doi, catalogId, citation, checkedUtc }))).toEqual(
      READING_LIST.filter((record) => record.doi).map(({ doi, catalogId, citation, checkedUtc }) => ({
        doi, catalogId, citation, checkedUtc,
      })),
    );
  });
});
