import {
  renderReadingSection,
  withReadingNotes,
  type ReadingData,
  type StudentExerciseCard,
} from 'crypto-lab-hidden-bit/experiments';

/** Relevant sections were read from the Master Catalog copies before these
 * notes were written. DOI metadata was verified on 13 December 2026, using
 * Crossref for the four DOI records and the NSA record for its monograph. */
export const READING_DATA = {
  papers: {
    stepping: {
      doi: '10.1080/0161-119791885779',
      cite: 'David H. Hamer, “ENIGMA: Actions Involved in the ‘Double Stepping’ of the Middle Rotor,” Cryptologia, vol. 21, no. 1, 1997, pp. 47–50',
      short: 'Hamer (1997)',
      library: 'CM316',
      checkedUtc: '2026-12-13',
    },
    weaknesses: {
      doi: '10.1080/01611194.2015.1028680',
      cite: 'Harold Thimbleby, “Human factors and missed solutions to Enigma design weaknesses,” Cryptologia, vol. 40, no. 2, 2016, pp. 177–202',
      short: 'Thimbleby (2016)',
      library: 'CL13138',
      checkedUtc: '2026-12-13',
    },
    bombe: {
      url: 'https://www.nsa.gov/History/Cryptologic-History/Historical-Publications/Historical-Publications-Lists/igphoto/2003087366/',
      cite: 'Jennifer Wilcox, “Solving the Enigma: History of the Cryptanalytic Bombe,” Center for Cryptologic History, National Security Agency, revised 2006',
      short: 'Wilcox (2006)',
      library: 'CM387',
      checkedUtc: '2026-12-13',
    },
    permutations: {
      doi: '10.4064/am-16-4-543-559',
      cite: 'M. Rejewski, “An application of the theory of permutations in breaking the Enigma cipher,” Applicationes Mathematicae, vol. 16, no. 4, 1980, pp. 543–559',
      short: 'Rejewski (1980)',
      library: 'CM351',
      checkedUtc: '2026-12-13',
    },
    modern: {
      doi: '10.1080/01611194.2016.1238423',
      cite: 'Olaf Ostwald and Frode Weierud, “Modern breaking of Enigma ciphertexts,” Cryptologia, vol. 41, no. 5, 2017, pp. 395–421',
      short: 'Ostwald and Weierud (2017)',
      library: 'CM312',
      checkedUtc: '2026-12-13',
    },
  },
  exhibits: {
    machine: [
      {
        paper: 'stepping',
        why: 'The mechanism and diagrams distinguish the middle rotor’s two consecutive advances, the anomaly reproduced by the live ADU sequence.',
      },
    ],
    flaw: [
      {
        paper: 'weaknesses',
        why: 'The design analysis treats reciprocity and the prohibition on self-encryption as distinct properties, matching the separate checks in the appendix.',
      },
    ],
    break: [
      {
        paper: 'permutations',
        why: 'Sections 1–3 describe the doubled-indicator permutations behind the Polish recovery method; this is historical context, not the crib search implemented here.',
      },
      {
        paper: 'bombe',
        why: 'The Polish, British and U.S. chapters distinguish the bomba, the Turing–Welchman Bombe and the later U.S. Navy systems.',
      },
      {
        paper: 'modern',
        why: 'The search conditions and short-message limits show why a bounded recovery needs declared machine settings and enough ciphertext or known plaintext.',
      },
    ],
    challenge: [
      {
        paper: 'weaknesses',
        why: 'It names self-coding (no letter encrypts to itself) and reciprocal coding as the main technical weaknesses of Enigma. Reciprocal coding is why your program can decrypt by running the ciphertext through the same machine from a guessed start position.',
      },
      {
        paper: 'modern',
        why: 'It improves a computer attack on real Enigma messages that has no crib (ciphertext only) and searches plugboard settings by hill climbing. In this game only the start position is unknown, and you have a crib.',
      },
    ],
  },
  labels: {
    machine: 'The Machine and Signal Path',
    flaw: 'The Flaw',
    break: 'The Break',
    challenge: 'Challenge',
  },
} as const satisfies ReadingData;

export function withReading(id: string, card: StudentExerciseCard): StudentExerciseCard {
  return withReadingNotes(READING_DATA, id, card);
}

export function readingSectionMarkup(): string {
  return renderReadingSection(READING_DATA, {
    exhibitOrder: ['machine', 'flaw', 'break', 'challenge'],
  });
}

