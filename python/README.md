# Enigma Forge Python kit

Write `recover(oracle) -> bytes` and run it against the same bounded game as the browser:

```bash
python3 run_game.py --trials 6 --solution starters/recover.py
python3 run_game.py --trials 6 --solution solutions/crib_search.py
python3 -m unittest discover -s tests -v
```

`oracle.info()` returns the public rotor order, ring settings, reflector, empty plugboard, ciphertext, eighteen-letter crib and crib offset. `oracle.decrypt_window(positions)` accepts exactly three bytes, one value from 0 through 25 for each left/middle/right start position, and may be called once. `recover` must return the same three-byte format.

Every trial samples fresh left and right starts, a middle start other than E or F, and one message from the pinned corpus. E and F are excluded because Enigma steps before the first letter: 650 pairs of the full 17,576 pre-step states converge, so ciphertext cannot identify which member of such a pair was used. The eligible set has `26 × 24 × 26 = 16,224` states, giving a blind baseline of `1 / 16,224`. A win requires exact positions, a matching crib through the authoritative oracle and a full ciphertext re-decryption. The kit uses only Python’s standard library.

The fixture in `fixtures/position-vector.json` is shared with the browser tests. The browser uses the lab’s established TypeScript `Machine`; `oracle.py` independently reproduces that fixture and the classic `AAAAA -> BDZGO` Enigma I vector.

