# Enigma Forge Python kit

Practise the page's Challenge on your own computer. You need Python 3.10 or newer and nothing else.

```bash
python3 run_game.py starters/recover.py               # the starter: it loses
python3 run_game.py solutions/crib_search.py --trials 20  # the worked solution: it wins
python3 -m unittest discover -s tests -v              # the kit's own tests
```

## The game

Write `def recover(oracle) -> bytes:`. Everything about this game's Enigma I is public except where
its three rotors start: rotors I, II, III (left to right), ring settings A A A, reflector B and no
plugboard. Your program must find the secret start position.

- `oracle.info()` returns the public settings, the `ciphertext` and the `crib`: the first 18 letters
  of the message (`crib_offset` is 0). You may call it at most twice in a game.
- `oracle.decrypt_window(positions)` takes three bytes, decrypts the ciphertext from those start
  positions and returns its first 18 letters. You may call it **once** in a game.
- Return `bytes([left, middle, right])`, each number from 0 (A) to 25 (Z). For example,
  `bytes([7, 2, 19])` means H C T. A list such as `[7, 2, 19]` is not accepted.

You **win** a game when the three bytes you return are the secret start positions, your one
`decrypt_window` call used the same three bytes, and the whole ciphertext decrypts to the message.

A second `decrypt_window` call, a third `info()` call, a value that is not three bytes from 0 to 25,
an error in your program or a game longer than 4 seconds ends the game and the whole batch with an
error, even when your program catches the error. It is never counted as a win or a loss. As on the
page, your program runs in a separate Python process and sees only the two oracle methods.

## What is random

Each game draws a fresh secret start position with Python's `secrets` module and one of four fixed
messages. The secret middle rotor never starts at E or F. The rotors move once before the first
letter, so some pairs of start positions give exactly the same ciphertext, for example A E B and
B F B (650 such pairs). No program could tell them apart, so the game never uses them. That leaves
26 × 24 × 26 = 16,224 secret start positions: a blind guess wins a game with probability 1/16,224.

## What is in the kit

- `starters/recover.py`: the page's starter. It contains `enigma(text, start)`, this game's machine,
  and a `# TODO` for your search. Decrypting one letter takes much less time than decrypting 18.
- `solutions/crib_search.py`: the page's worked solution. It tries all 26 × 26 × 26 = 17,576 start
  positions against the crib and wins every game in well under a second.
- `oracle.py`: the game, written again in plain Python. The page judges with the lab's TypeScript
  `Machine`; `oracle.py` has its own Enigma code, checked against the shared fixture and the classic
  `AAAAA -> BDZGO` vector.
- `run_game.py`: plays fresh games with your program and prints the wins and the 95% Wilson interval.
- `fixtures/position-vector.json`: one game with known values, shared with the page's tests.
- `tests/`: the kit's own tests.
