# crypto-lab-enigma-forge

## What It Is

Enigma Forge is a faithful, in-browser simulation of the **Wehrmacht Enigma I**
(3-rotor) cipher machine, paired with a classroom simulation of the British Bombe’s use of a **crib** (a proposed plaintext passage). The cipher is a symmetric, electromechanical polyalphabetic
substitution: a signal passes through the plugboard (Steckerbrett), three rotors
(chosen from I–V, with ring settings and start positions), a reflector (UKW-B or
UKW-C), back through the rotors, and out the plugboard — the right rotor advances before each letter is enciphered. The middle and left rotors advance at turnover. To decrypt, restore the original starting positions and use the same rotor order, rings, reflector and plugboard. It is **not**
secure by any modern standard: a structural flaw (no letter ever encrypts to
itself) helps rule out settings that contradict a crib.

The final **Challenge** asks students to write `recover(oracle) -> bytes` in Python. Each trial
samples a fresh eligible three-letter start position and a message, while disclosing the fixed I–II–III,
ring AAA, UKW-B, no-plugboard configuration, ciphertext and an eighteen-letter crib. The answer
must be three bytes from 0 through 25 in left/middle/right order and must be confirmed once through
the authoritative browser machine. The middle start excludes E and F because 650 pairs in the full
pre-step space converge on the first step and cannot be distinguished by any later ciphertext. The
remaining 16,224 starts give a blind baseline of `1 / 16,224`;
it is not a claim that every Enigma setting or message is recoverable under those conditions.

## Exhibits

1. **The Machine.** Configure the public machine and encrypt or decrypt through the same reciprocal path.
2. **Signal Path.** Follow one keypress through the plugboard, stepped rotors and reflector.
3. **The Flaw.** Observe the empty self-encryption diagonal, separately from the reciprocity property.
4. **The Break.** Place a crib, build its menu and run a teaching-scale British-Bombe-style search.
5. **Comparison, limits and appendix.** Scope the claims and reproduce the engine’s vectors and invariants.
6. **Challenge.** Write and measure a Python start-position recovery against fresh bounded trials.
7. **Further reading.** Read the five primary sources that support the named exhibits and Challenge.

## When to Use It

- **Teaching how rotor machines actually work** — the path visualizer traces a
  keystroke contact-by-contact, because the mechanism, not a formula, is the point.
- **Demonstrating the no-self-encryption flaw** — the empty diagonal is shown
  interactively and then exploited, making an abstract weakness concrete.
- **Explaining real cryptanalysis** — crib placement, menu construction, and the
  British-Bombe-style deduction-by-contradiction model one historical line of attack, with the
  Polish permutation work and later U.S. Navy systems identified separately.
- **Showing that keyspace size isn't security** — Enigma's ~10²³ keys still fell
  because exploitable structure leaked; a vivid lesson for modern designers.
- **Do NOT use Enigma for real security.** It is broken: it has no forward
  secrecy, no authentication, and its reflector prevents a letter from encrypting to itself. In the bundled example,
  a setting can reproduce the entire crib while decrypting other letters incorrectly.

## Live Demo

**[systemslibrarian.github.io/crypto-lab-enigma-forge](https://systemslibrarian.github.io/crypto-lab-enigma-forge/)**

Type a message to encrypt it live (and, with identical settings, decrypt it — the
machine is its own inverse) while the lampboard, rotor windows, and signal-path
diagram update per keystroke. Controls include rotor selection and order (I–V),
ring settings (Ringstellung), initial positions (Grundstellung), reflector (B/C),
and plugboard pairs (Steckerbrett). The break workflow then takes a crib and
ciphertext through placement (self-map rejection), menu construction, and a
simulated Bombe that recovers candidate settings you can load back into the machine.
Every stop is surfaced only after the crib window is genuinely re-decrypted, and the
success banner re-runs that check against the machine's live output rather than
trusting that a stop was loaded. Note the honest limit: the Bombe can only deduce
Steckers that touch the menu, so a loaded stop reproduces the crib exactly but may
leave letters elsewhere transposed until the remaining plugboard pairs are found by
hand — the bundled challenge is deliberately one of those cases.

## What Can Go Wrong

- The reflector is fixed-point-free, so no letter ever encrypts to itself — a structural leak that crib placement exploits to reject impossible alignments.
- Predictable plaintext (stereotyped openings, weather reports) gives cribs that a Bombe-style search uses to eliminate rotor and plugboard settings.
- Operator procedure failures — reused message keys, lazy rotor choices, repeated indicators — historically shrank the effective keyspace far below its theoretical size.
- The large keyspace (~10²³) creates a false sense of security; exploitable structure, not brute force, is what broke it.
- It provides no authentication or integrity and no forward secrecy, so ciphertext can be altered undetectably.

## Real-World Usage

- Historically the primary German military cipher of World War II; Polish Biuro Szyfrów permutation work preceded the British Turing–Welchman Bombe, and later U.S. Navy cryptanalytic Bombes addressed naval traffic.
- A foundational case study in cryptanalysis teaching — known-plaintext attacks, search-space reduction, and why keyspace size alone is not security.
- Polish cryptanalysts built the bomba before the British Bombe was developed. The two machines used different methods. [GCHQ’s account of the Pyry Forest meeting](https://www.gchq.gov.uk/sites/default/files/pdfs/publication/the-pyry-forest-meeting.pdf)
- Today purely a teaching and museum artifact, not used for any real protection.

## How to Run Locally

```bash
git clone https://github.com/systemslibrarian/crypto-lab-enigma-forge
cd crypto-lab-enigma-forge
npm install
npm run dev
```

```bash
npm test             # 71 unit tests (Vitest)
npm run test:python  # browser/Python fixture parity and kit contract tests
npm run build        # tsc --noEmit + production Vite build
npm run test:e2e     # claims, Challenge, Further reading and accessibility gates
```

The downloadable `python/` kit contains `oracle.py`, `run_game.py`, `starters/`, `solutions/`, a
shared fixture and independent standard-library tests. The kit mirrors the browser game’s fresh
sampling, one-query budget, exact three-byte checker and full-cipher verification.

## Primary Sources

- **The Machine and Signal Path.** David H. Hamer, “ENIGMA: Actions Involved in the ‘Double Stepping’ of the Middle Rotor,” Cryptologia, vol. 21, no. 1, 1997, pp. 47–50. [doi:10.1080/0161-119791885779](https://doi.org/10.1080/0161-119791885779) — The mechanism and diagrams distinguish the middle rotor’s two consecutive advances, the anomaly reproduced by the live ADU sequence. (Catalog CM316; Crossref checked 2026-12-13.)
- **The Flaw, Challenge.** Harold Thimbleby, “Human factors and missed solutions to Enigma design weaknesses,” Cryptologia, vol. 40, no. 2, 2016, pp. 177–202. [doi:10.1080/01611194.2015.1028680](https://doi.org/10.1080/01611194.2015.1028680) — The analysis treats reciprocity and no self-encryption as distinct properties and supports the crib rejection rule used here. (Catalog CL13138; Crossref checked 2026-12-13.)
- **The Break.** M. Rejewski, “An application of the theory of permutations in breaking the Enigma cipher,” Applicationes Mathematicae, vol. 16, no. 4, 1980, pp. 543–559. [doi:10.4064/am-16-4-543-559](https://doi.org/10.4064/am-16-4-543-559) — Sections 1–3 describe the doubled-indicator permutations behind the Polish method, which is historical context rather than the crib search implemented here. (Catalog CM351; Crossref checked 2026-12-13.)
- **The Break.** Jennifer Wilcox, “Solving the Enigma: History of the Cryptanalytic Bombe,” Center for Cryptologic History, National Security Agency, revised 2006. [Official source (no DOI)](https://www.nsa.gov/History/Cryptologic-History/Historical-Publications/Historical-Publications-Lists/igphoto/2003087366/) — The Polish, British and U.S. chapters distinguish the bomba, the Turing–Welchman Bombe and the later U.S. Navy systems. (Catalog CM387; official record checked 2026-12-13.)
- **The Break, Challenge.** Olaf Ostwald and Frode Weierud, “Modern breaking of Enigma ciphertexts,” Cryptologia, vol. 41, no. 5, 2017, pp. 395–421. [doi:10.1080/01611194.2016.1238423](https://doi.org/10.1080/01611194.2016.1238423) — The search conditions and short-message limits motivate declaring the known settings, bounded position space and exact acceptance rule. (Catalog CM312; Crossref checked 2026-12-13.)

## Related Demos

- [crypto-lab-vigenere-break](https://systemslibrarian.github.io/crypto-lab-vigenere-break/) — breaking a classical polyalphabetic cipher with Kasiski and frequency analysis.
- [crypto-lab-dead-sea-cipher](https://systemslibrarian.github.io/crypto-lab-dead-sea-cipher/) — compare Enigma’s changing alphabet with three earlier pen-and-paper ciphers.
- [crypto-lab-otp-vault](https://systemslibrarian.github.io/crypto-lab-otp-vault/) — the one cipher with provable secrecy, and the key-reuse mistake that breaks it.
- [crypto-lab-biham-lens](https://systemslibrarian.github.io/crypto-lab-biham-lens/) — modern differential cryptanalysis of a substitution-permutation network.

---

*Part of the [Crypto Lab](https://crypto-lab.systemslibrarian.dev/) suite.*

*"So whether you eat or drink or whatever you do, do it all for the glory of God." — 1 Corinthians 10:31*
