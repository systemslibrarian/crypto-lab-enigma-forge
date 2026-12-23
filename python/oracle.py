"""Home-practice oracle matching the browser's Enigma Forge Challenge.

run_game.py keeps this object in its own process. Your program gets only the
two methods info() and decrypt_window(), as on the page.
"""

import secrets
from dataclasses import dataclass


ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
ROTOR_ORDER = ("I", "II", "III")
RING_SETTINGS = (0, 0, 0)
REFLECTOR = "B"
QUERY_BUDGET = 1
PUBLIC_LIMIT = 2
EXERCISES = ("enigma-forge-position-recovery",)
ALLOWED_MIDDLE_POSITIONS = tuple(position for position in range(26) if position not in (4, 5))
POSITION_SPACE = 26 * len(ALLOWED_MIDDLE_POSITIONS) * 26  # 16,224 possible secret start positions
CRIB_OFFSET = 0
CRIB_LENGTH = 18
CORPUS = (
    "WETTERBERICHTFUERDIENACHT",
    "ANGRIFFBEGINNTBEIMORGENGRAUEN",
    "FUNKSCHLUESSELWECHSELUMMITTERNACHT",
    "VERSTAERKUNGTRIFFTMORGENEIN",
)
ROTOR_TEXT = {
    "I": ("EKMFLGDQVZNTOWYHXUSPAIBRCJ", "Q"),
    "II": ("AJDKSIRUXBLHWTMCQGZNPYFVOE", "E"),
    "III": ("BDFHJLCPRTXVZNYEIWGAKMUSQO", "V"),
    "IV": ("ESOVPZJAYQUIRHXLNFTGKDCMWB", "J"),
    "V": ("VZBRGITYUPSDNHLXAWMJQOFECK", "Z"),
}
REFLECTOR_TEXT = {
    "B": "YRUHQSLDPXNGOKMIEBFZCWVJAT",
    "C": "FVPJIAOYEDRZXWGCTKUQSBNMHL",
}


def _permutation(text: str) -> tuple[int, ...]:
    return tuple(ord(character) - 65 for character in text)


class EnigmaMachine:
    """Small independent Enigma I implementation for the take-home kit."""

    def __init__(
        self,
        positions: bytes,
        rotor_order: tuple[str, ...] = ROTOR_ORDER,
        rings: tuple[int, ...] = RING_SETTINGS,
        reflector: str = REFLECTOR,
    ):
        if len(positions) != 3 or any(position > 25 for position in positions):
            raise ValueError("positions must be exactly three bytes from 0 through 25")
        self.positions = list(positions)
        self.rings = list(rings)
        self.forward = []
        self.inverse = []
        self.notches = []
        for name in rotor_order:
            wiring_text, notch = ROTOR_TEXT[name]
            wiring = _permutation(wiring_text)
            inverse = [0] * 26
            for index, output in enumerate(wiring):
                inverse[output] = index
            self.forward.append(wiring)
            self.inverse.append(tuple(inverse))
            self.notches.append(ord(notch) - 65)
        self.reflector = _permutation(REFLECTOR_TEXT[reflector])

    def _step(self) -> None:
        right_at_notch = self.positions[2] == self.notches[2]
        middle_at_notch = self.positions[1] == self.notches[1]
        if middle_at_notch:
            self.positions[0] = (self.positions[0] + 1) % 26
        if right_at_notch or middle_at_notch:
            self.positions[1] = (self.positions[1] + 1) % 26
        self.positions[2] = (self.positions[2] + 1) % 26

    def encrypt(self, text: str) -> str:
        output = []
        for character in text:
            if character not in ALPHABET:
                output.append(character)
                continue
            self._step()
            value = ord(character) - 65
            for index in (2, 1, 0):
                shift = self.positions[index] - self.rings[index]
                value = (self.forward[index][(value + shift) % 26] - shift) % 26
            value = self.reflector[value]
            for index in (0, 1, 2):
                shift = self.positions[index] - self.rings[index]
                value = (self.inverse[index][(value + shift) % 26] - shift) % 26
            output.append(ALPHABET[value])
        return "".join(output)


def _describe(value) -> str:
    """Name a wrong value in the page's words."""
    if isinstance(value, (list, tuple)):
        return "a list"
    if isinstance(value, str):
        return "a text"
    if value is None:
        return "None"
    if isinstance(value, bool):
        return "True or False"
    if isinstance(value, (int, float)):
        return "a number"
    if isinstance(value, dict):
        return "a dict"
    return f"a value of type {type(value).__name__}"


def parse_positions(value, where: str) -> bytes:
    """The page's rule for three start positions, in the page's order of checks."""
    if not isinstance(value, bytes):
        raise TypeError(
            f"{where} must be a byte array of 3 bytes, written in Python as bytes([left, middle, right]), "
            f"for example bytes([7, 2, 19]). It is {_describe(value)}."
        )
    if len(value) != 3:
        raise TypeError(f"Wrong length: {where} must be exactly three bytes, but you sent {len(value)}.")
    for index, position in enumerate(value):
        if position > 25:
            raise ValueError(f"{where}: byte {index} must be a rotor position from 0 through 25.")
    return bytes(value)


@dataclass(frozen=True)
class Outcome:
    won: bool
    title: str
    detail: str


class PositionRecoveryOracle:
    def __init__(self, positions: bytes | None = None, corpus_index: int | None = None):
        self._positions = positions if positions is not None else bytes((
            secrets.randbelow(26),
            ALLOWED_MIDDLE_POSITIONS[secrets.randbelow(len(ALLOWED_MIDDLE_POSITIONS))],
            secrets.randbelow(26),
        ))
        self._corpus_index = corpus_index if corpus_index is not None else secrets.randbelow(len(CORPUS))
        if len(self._positions) != 3 or any(position > 25 for position in self._positions):
            raise ValueError("positions must be exactly three bytes from 0 through 25")
        if self._positions[1] not in ALLOWED_MIDDLE_POSITIONS:
            raise ValueError("the sampled middle position must not be E or F")
        if not 0 <= self._corpus_index < len(CORPUS):
            raise ValueError("corpus index is out of range")
        self._plaintext = CORPUS[self._corpus_index]
        self._ciphertext = EnigmaMachine(self._positions).encrypt(self._plaintext)
        self._crib = self._plaintext[CRIB_OFFSET : CRIB_OFFSET + CRIB_LENGTH]
        self._info_calls = 0
        self._decrypt_calls = 0
        self._confirmed: list[bytes] = []
        self._ended = False

    def _check_open(self) -> None:
        if self._ended:
            raise RuntimeError("This game has ended. Start a fresh game.")

    def info(self) -> dict:
        self._check_open()
        self._info_calls += 1
        if self._info_calls > PUBLIC_LIMIT:
            raise RuntimeError(f"This game allows at most {PUBLIC_LIMIT} calls to its public helper oracles.")
        return {
            "rotor_order": list(ROTOR_ORDER),
            "ring_settings": list(RING_SETTINGS),
            "reflector": REFLECTOR,
            "plugboard": [],
            "ciphertext": self._ciphertext,
            "crib": self._crib,
            "crib_offset": CRIB_OFFSET,
            "position_width": 3,
            "alphabet": ALPHABET,
            "query_budget": QUERY_BUDGET,
        }

    def decrypt_window(self, positions: bytes) -> str:
        self._check_open()
        self._decrypt_calls += 1
        if self._decrypt_calls > QUERY_BUDGET:
            raise RuntimeError(
                f"Over budget: this game allows {QUERY_BUDGET} oracle call, and your program made call number "
                f"{self._decrypt_calls} (oracle.decrypt_window). The game ends as an error, never a win."
            )
        positions = parse_positions(positions, "oracle.decrypt_window(positions)")
        plaintext = EnigmaMachine(positions).encrypt(self._ciphertext)
        window = plaintext[CRIB_OFFSET : CRIB_OFFSET + CRIB_LENGTH]
        if window == self._crib:
            self._confirmed.append(positions)
        return window

    def judge(self, candidate: bytes) -> tuple[bool, bool, bool]:
        """The three parts of the win rule: exact, confirmed, full decryption."""
        candidate = parse_positions(candidate, "recover(oracle)")
        exact = candidate == self._positions
        confirmed = candidate in self._confirmed
        full = EnigmaMachine(candidate).encrypt(self._ciphertext) == self._plaintext
        return exact, confirmed, full

    def finish(self, answer) -> Outcome:
        """Judge the returned answer once, with the page's titles and texts."""
        self._check_open()
        exact, confirmed, full = self.judge(answer)
        self._ended = True
        won = exact and confirmed and full
        if won:
            detail = ("Your three bytes are the secret left, middle and right start positions. Your decrypt_window "
                      "call with these bytes gave the crib, and the whole ciphertext decrypts to the message.")
        elif exact and not confirmed:
            detail = ("Your three bytes are the secret start positions, but your one decrypt_window call did not "
                      "use these same bytes. Call decrypt_window with your answer before you return it.")
        else:
            detail = ("Your three bytes are not the secret start positions: they do not decrypt this game\u2019s "
                      "ciphertext to its message.")
        return Outcome(won, "Rotor positions recovered" if won else "Candidate positions rejected", detail)


def create_game(exercise: str = EXERCISES[0]) -> PositionRecoveryOracle:
    """A fresh game with secret start positions drawn by the secrets module."""
    if exercise not in EXERCISES:
        raise ValueError(f"unknown exercise {exercise!r}; this kit has {', '.join(EXERCISES)}")
    return PositionRecoveryOracle()
