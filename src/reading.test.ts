import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { READING_DATA, readingSectionMarkup, withReading } from './reading';

const EXPECTED_DOIS = [
  '10.1080/0161-119791885779',
  '10.1080/01611194.2015.1028680',
  '10.4064/am-16-4-543-559',
  '10.1080/01611194.2016.1238423',
] as const;

describe('Enigma Forge Further reading data', () => {
  it('pins the verified identifiers and the official no-DOI monograph', () => {
    const dois = Object.values(READING_DATA.papers).flatMap((paper) => 'doi' in paper ? [paper.doi] : []);
    expect(dois).toEqual(EXPECTED_DOIS);
    expect(READING_DATA.papers.bombe).toMatchObject({
      library: 'CM387',
      url: expect.stringContaining('nsa.gov/History/'),
    });
  });

  it('names only existing exhibits and keeps decimal fractions out of card-note prose', () => {
    expect(Object.keys(READING_DATA.exhibits)).toEqual(['machine', 'flaw', 'break', 'challenge']);
    for (const entries of Object.values(READING_DATA.exhibits)) {
      for (const entry of entries) {
        expect(READING_DATA.papers[entry.paper]).toBeDefined();
        expect(entry.why).not.toMatch(/\d+\.\d+/);
      }
    }
    const card = withReading('challenge', {
      construction: 'construction', game: 'game', budget: 'budget', predict: 'predict',
    });
    expect(card.notes).toHaveLength(2);
    expect(card.links).toHaveLength(2);
  });

  it('renders the visible section in pinned first-use order with matching DOI text', () => {
    const markup = readingSectionMarkup();
    expect(markup).toContain('<h2 id="lecture-reading-title">Further reading</h2>');
    expect(markup).toContain('data-component-release="2026.12.10.1"');
    const positions = EXPECTED_DOIS.map((doi) => markup.indexOf(`>doi:${doi}</a>`));
    expect(positions.every((position) => position >= 0)).toBe(true);
    expect(positions).toEqual([...positions].sort((left, right) => left - right));
    for (const doi of EXPECTED_DOIS) {
      expect(markup).toContain(`href="https://doi.org/${doi}">doi:${doi}</a>`);
    }
    expect(markup).toContain('>Official source (no DOI)</a>');
  });

  it('keeps the README source list pinned to the same data module', () => {
    const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
    for (const paper of Object.values(READING_DATA.papers)) {
      expect(readme).toContain(`Catalog ${paper.library}`);
      expect(readme).toContain('doi' in paper ? `https://doi.org/${paper.doi}` : paper.url);
    }
  });
});

