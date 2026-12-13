"""Home-practice oracle matching the browser's Enigma Forge Challenge."""

import secrets


ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
ROTOR_ORDER = ("I", "II", "III")
RING_SETTINGS = (0, 0, 0)
REFLECTOR = "B"
QUERY_BUDGET = 1
ALLOWED_MIDDLE_POSITIONS = tuple(position for position in range(26) if position not in (4, 5))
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

    def info(self) -> dict:
        self._info_calls += 1
        if self._info_calls > 2:
            raise RuntimeError("Public helper limit exceeded: info() may be called twice")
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
        self._decrypt_calls += 1
        if self._decrypt_calls > QUERY_BUDGET:
            raise RuntimeError("Over budget: decrypt_window() may be called once")
        if not isinstance(positions, bytes) or len(positions) != 3 or any(position > 25 for position in positions):
            raise TypeError("decrypt_window(positions) needs exactly three bytes from 0 through 25")
        plaintext = EnigmaMachine(positions).encrypt(self._ciphertext)
        window = plaintext[CRIB_OFFSET : CRIB_OFFSET + CRIB_LENGTH]
        if window == self._crib:
            self._confirmed.append(positions)
        return window

    def judge(self, candidate: bytes) -> tuple[bool, bool, bool]:
        if not isinstance(candidate, bytes) or len(candidate) != 3 or any(position > 25 for position in candidate):
            raise TypeError("recover(oracle) must return exactly three bytes from 0 through 25")
        exact = candidate == self._positions
        confirmed = candidate in self._confirmed
        full = EnigmaMachine(candidate).encrypt(self._ciphertext) == self._plaintext
        return exact, confirmed, full

