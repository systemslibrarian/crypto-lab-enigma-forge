import {
  withReadingNotes,
  type ReadingData,
  type ReadingPaper,
  type StudentExerciseCard,
} from 'crypto-lab-hidden-bit/experiments';
import readingList from './reading.json';

/** One record of src/reading.json, the page's Further reading list. That list is
 * written into index.html and README.md by scripts/reading-sync.mjs
 * (npm run reading:write). */
export interface ReadingRecord {
  readonly label: string;
  readonly citation: string;
  readonly doi: string | null;
  readonly officialSource?: string;
  readonly linkLabel?: string;
  readonly noDoiReason?: string;
  readonly catalogId: string;
  readonly checkedUtc: string;
  readonly note: string;
}

export const READING_LIST: readonly ReadingRecord[] = readingList;

/** The Challenge card also points at two sources from inside its own panel: the
 * Further reading entries with these DOIs, under the short names its links show. */
const WEAKNESSES = '10.1080/01611194.2015.1028680';
const MODERN = '10.1080/01611194.2016.1238423';
const SHORT_NAMES: Readonly<Record<string, string>> = {
  [WEAKNESSES]: 'Thimbleby (2016)',
  [MODERN]: 'Ostwald and Weierud (2017)',
};

function paperFromList(doi: string): ReadingPaper {
  const record = READING_LIST.find((entry) => entry.doi === doi);
  if (!record) throw new Error(`The Challenge cites ${doi}, which is not in src/reading.json.`);
  return {
    doi,
    cite: record.citation.replace(/\.$/, ''),
    short: SHORT_NAMES[doi],
    library: record.catalogId,
    checkedUtc: record.checkedUtc,
  };
}

/** The panel's own sentence for each source. The same sentences close those
 * entries' notes in src/reading.json. */
export const EXHIBIT_NOTES = {
  challenge: [
    {
      paper: WEAKNESSES,
      why: 'It names self-coding (no letter encrypts to itself) and reciprocal coding as the main technical weaknesses of Enigma. Reciprocal coding is why your program can decrypt by running the ciphertext through the same machine from a guessed start position.',
    },
    {
      paper: MODERN,
      why: 'It improves a computer attack on real Enigma messages that has no crib (ciphertext only) and searches plugboard settings by hill climbing. In this game only the start position is unknown, and you have a crib.',
    },
  ],
} as const;

const EXHIBIT_READING: ReadingData = {
  papers: Object.fromEntries(Object.keys(SHORT_NAMES).map((doi) => [doi, paperFromList(doi)])),
  exhibits: EXHIBIT_NOTES,
  labels: {},
};

export function withReading(id: keyof typeof EXHIBIT_NOTES, card: StudentExerciseCard): StudentExerciseCard {
  return withReadingNotes(EXHIBIT_READING, id, card);
}
