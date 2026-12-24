# crypto-lab-enigma-forge

## What It Is

Enigma Forge is a faithful, in-browser simulation of the **Wehrmacht Enigma I**
(3-rotor) cipher machine, paired with a classroom simulation of the British Bombe’s use of a **crib** (a proposed plaintext passage). The cipher is a symmetric, electromechanical polyalphabetic
substitution: a signal passes through the plugboard (Steckerbrett), three rotors
(chosen from I–V, with ring settings and start positions), a reflector (UKW-B or
UKW-C), back through the rotors, and out the plugboard — the right rotor advances before each letter is enciphered. The middle and left rotors advance at turnover. To decrypt, restore the original starting positions and use the same rotor order, rings, reflector and plugboard. It is **not**
secure by any modern standard: a structural flaw (no letter ever encrypts to
itself) helps rule out settings that contradict a crib.

The final **Challenge** asks students to write `recover(oracle) -> bytes` in Python: find the secret
start position of the three rotors from a ciphertext and an 18-letter crib, when every other setting is
public. See [Challenge: recover the rotor start position](#challenge-recover-the-rotor-start-position).

## Exhibits

1. **The Machine.** Configure the public machine and encrypt or decrypt through the same reciprocal path.
2. **Signal Path.** Follow one keypress through the plugboard, stepped rotors and reflector.
3. **The Flaw.** Observe the empty self-encryption diagonal, separately from the reciprocity property.
4. **The Break.** Place a crib, build its menu and run a teaching-scale British-Bombe-style search.
5. **Comparison, limits and appendix.** Scope the claims and reproduce the engine’s vectors and invariants.
6. **Challenge.** Write a Python program that finds the secret rotor start position with a crib, and measure how often it wins.
7. **Further reading.** Read the eight primary sources that support the named exhibits and Challenge.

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

## Challenge: recover the rotor start position

- **What your program gets.** `oracle.info()` returns the public settings (rotors I, II, III from left
  to right, ring settings A A A, reflector B, no plugboard), the ciphertext and the crib: the first
  18 letters of the message. `oracle.decrypt_window(positions)` takes three bytes, decrypts the
  ciphertext from those start positions and returns its first 18 letters. You may call
  `decrypt_window` once and `info` at most twice in each game.
- **What it returns.** `bytes([left, middle, right])`, each number from 0 (A) to 25 (Z). A list is
  not accepted.
- **How a game is won.** The three bytes are the secret start positions, your one `decrypt_window`
  call used the same three bytes, and the whole ciphertext decrypts to the message with the lab's own
  `Machine`. A second `decrypt_window` call, a third `info` call, a malformed value, an error or a
  game longer than 4 seconds stops the run with an error, never a win.
- **What is random.** Each game draws a fresh start position with `crypto.getRandomValues` and one
  of four fixed messages. The middle rotor never starts at E or F: the rotors move once before the
  first letter, so pairs such as A E B and B F B give exactly the same ciphertext (650 such pairs),
  and no program could tell them apart. That leaves 26 × 24 × 26 = 16,224 secret start positions.
- **Predicted results.** A blind guess wins a game with probability 1/16,224. The worked solution
  tries all 26 × 26 × 26 = 17,576 start positions against the crib and wins every game, in well
  under a second. The same search without the crib comparison returns the first start position it
  tries and wins only when that is the secret one (1/16,224).
  This is a small, fixed case, not a break of every Enigma setting.
- **The Python kit** (`python/`, also a download on the page): `oracle.py` holds the same game,
  `run_game.py` runs your program in a separate Python process with the page's rules, `starters/`
  and `solutions/` hold the page's starter and worked solution, and `tests/` checks the kit.

## How to Run Locally

```bash
git clone https://github.com/systemslibrarian/crypto-lab-enigma-forge
cd crypto-lab-enigma-forge
npm install
npm run dev
```

```bash
npm test             # 88 unit tests (Vitest); one of them runs the Python kit's 17 tests
npm run test:python  # the Python kit's 17 tests on their own
npm run build        # tsc --noEmit + production Vite build
npm run test:e2e     # claims, Challenge, Further reading and accessibility gates
npm run test:challenge-mutations  # 16 deliberate mistakes in the Challenge game, each caught by its test
```

The downloadable `python/` kit contains `oracle.py`, `run_game.py`, `starters/`, `solutions/`, a
shared fixture and standard-library tests. The kit has the browser game's fresh draws, call limits,
three-byte checks, win rule and 4-second limit, and runs the student's program in a separate
Python process, as the page runs it in a separate worker.

## Further Reading

<!-- BEGIN GENERATED FURTHER READING -->

The research papers and specifications behind this lab: where each construction comes from, the attacks and analyses that test it, and the standards it follows. Each note says what that source adds to this lab.

- **The Machine and Signal Path.** Louis Kruh and Cipher A. Deavours, “The Commercial Enigma: Beginnings of Machine Cryptography,” Cryptologia, vol. 26, no. 1, 2002, pp. 1–16. [doi:10.1080/0161-110291890731](https://doi.org/10.1080/0161-110291890731). The Machine and Signal Path: A short history and description of the first four Enigma models, built for the commercial market, for where the machine began before the military Enigma I simulated here.
- **The Machine and Signal Path.** David H. Hamer, “ENIGMA: Actions Involved in the ‘Double Stepping’ of the Middle Rotor,” Cryptologia, vol. 21, no. 1, 1997, pp. 47–50. [doi:10.1080/0161-119791885779](https://doi.org/10.1080/0161-119791885779). The Machine and Signal Path: The mechanism and diagrams distinguish the middle rotor’s two consecutive advances, the anomaly reproduced by the live ADU sequence.
- **The Flaw, Challenge.** Harold Thimbleby, “Human factors and missed solutions to Enigma design weaknesses,” Cryptologia, vol. 40, no. 2, 2016, pp. 177–202. [doi:10.1080/01611194.2015.1028680](https://doi.org/10.1080/01611194.2015.1028680). The Flaw: The design analysis treats reciprocity and the prohibition on self-encryption as distinct properties, matching the separate checks in the appendix. Challenge: It names self-coding (no letter encrypts to itself) and reciprocal coding as the main technical weaknesses of Enigma. Reciprocal coding is why your program can decrypt by running the ciphertext through the same machine from a guessed start position.
- **The Break.** M. Rejewski, “An application of the theory of permutations in breaking the Enigma cipher,” Applicationes Mathematicae, vol. 16, no. 4, 1980, pp. 543–559. [doi:10.4064/am-16-4-543-559](https://doi.org/10.4064/am-16-4-543-559). The Break: Sections 1–3 describe the doubled-indicator permutations behind the Polish recovery method; this is historical context, not the crib search implemented here.
- **The Break.** Jennifer Wilcox, “Solving the Enigma: History of the Cryptanalytic Bombe,” Center for Cryptologic History, National Security Agency, revised 2006. [Official source (no DOI)](https://www.nsa.gov/History/Cryptologic-History/Historical-Publications/Historical-Publications-Lists/igphoto/2003087366/). The Break: The Polish, British and U.S. chapters distinguish the bomba, the Turing–Welchman Bombe and the later U.S. Navy systems.
- **The Break.** Donald W. Davies, “The Bombe a Remarkable Logic Machine,” Cryptologia, vol. 23, no. 2, 1999, pp. 108–138. [doi:10.1080/0161-119991887793](https://doi.org/10.1080/0161-119991887793). The Break: Describes in detail how the Turing–Welchman Bombe used reductio ad absurdum logic to cut the possible settings down to a few and why the diagonal board mattered: the deduction by contradiction that The Break models at teaching scale without the hardware.
- **The Break, Challenge.** Olaf Ostwald and Frode Weierud, “Modern breaking of Enigma ciphertexts,” Cryptologia, vol. 41, no. 5, 2017, pp. 395–421. [doi:10.1080/01611194.2016.1238423](https://doi.org/10.1080/01611194.2016.1238423). The Break: The search conditions and short-message limits show why a bounded recovery needs declared machine settings and enough ciphertext or known plaintext. Challenge: It improves a computer attack on real Enigma messages that has no crib (ciphertext only) and searches plugboard settings by hill climbing. In this game only the start position is unknown, and you have a crib.
- **Comparison, limits and appendix.** A. Ray Miller, “The Cryptographic Mathematics of Enigma,” Cryptologia, vol. 19, no. 1, 1995, pp. 65–80. [doi:10.1080/0161-119591883773](https://doi.org/10.1080/0161-119591883773). Comparison, limits and appendix: Derives the exact number of Enigma key settings and what each machine component adds to it, the kind of count summarised in the comparison panel, and traces German confidence in the machine partly to that large keyspace.

<!-- END GENERATED FURTHER READING -->

Thimbleby’s analysis supports the crib rejection rule used in The Break; the Challenge decrypts by reciprocity.

## Related Demos

<!-- BEGIN GENERATED RELATED DEMOS -->

- [Vigenère Break](https://systemslibrarian.github.io/crypto-lab-vigenere-break/)
- [Dead Sea Cipher](https://systemslibrarian.github.io/crypto-lab-dead-sea-cipher/)
- [OTP Vault](https://systemslibrarian.github.io/crypto-lab-otp-vault/)
- [Biham Lens](https://systemslibrarian.github.io/crypto-lab-biham-lens/)

<!-- END GENERATED RELATED DEMOS -->

### How the related labs connect to this one

- [crypto-lab-vigenere-break](https://systemslibrarian.github.io/crypto-lab-vigenere-break/) — breaking a classical polyalphabetic cipher with Kasiski and frequency analysis.
- [crypto-lab-dead-sea-cipher](https://systemslibrarian.github.io/crypto-lab-dead-sea-cipher/) — compare Enigma’s changing alphabet with three earlier pen-and-paper ciphers.
- [crypto-lab-otp-vault](https://systemslibrarian.github.io/crypto-lab-otp-vault/) — the one cipher with provable secrecy, and the key-reuse mistake that breaks it.
- [crypto-lab-biham-lens](https://systemslibrarian.github.io/crypto-lab-biham-lens/) — modern differential cryptanalysis of a substitution-permutation network.

---

*Part of the [Crypto Lab](https://crypto-lab.systemslibrarian.dev/) suite.*

*"So whether you eat or drink or whatever you do, do it all for the glory of God." — 1 Corinthians 10:31*
