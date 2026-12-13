"""Reference bounded crib search for fixed public Enigma settings."""

ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
ROTORS = {
    "I": ("EKMFLGDQVZNTOWYHXUSPAIBRCJ", "Q"),
    "II": ("AJDKSIRUXBLHWTMCQGZNPYFVOE", "E"),
    "III": ("BDFHJLCPRTXVZNYEIWGAKMUSQO", "V"),
    "IV": ("ESOVPZJAYQUIRHXLNFTGKDCMWB", "J"),
    "V": ("VZBRGITYUPSDNHLXAWMJQOFECK", "Z"),
}
REFLECTORS = {
    "B": "YRUHQSLDPXNGOKMIEBFZCWVJAT",
    "C": "FVPJIAOYEDRZXWGCTKUQSBNMHL",
}


def _permutation(text: str) -> list[int]:
    return [ord(character) - 65 for character in text]


def _decrypt(text: str, public: dict, start: bytes) -> str:
    positions = list(start)
    rings = list(public["ring_settings"])
    specs = [ROTORS[name] for name in public["rotor_order"]]
    forward = [_permutation(spec[0]) for spec in specs]
    inverse = []
    for wiring in forward:
        back = [0] * 26
        for index, output in enumerate(wiring):
            back[output] = index
        inverse.append(back)
    notches = [ord(spec[1]) - 65 for spec in specs]
    reflector = _permutation(REFLECTORS[public["reflector"]])
    output = []
    for character in text:
        right_at_notch = positions[2] == notches[2]
        middle_at_notch = positions[1] == notches[1]
        if middle_at_notch:
            positions[0] = (positions[0] + 1) % 26
        if right_at_notch or middle_at_notch:
            positions[1] = (positions[1] + 1) % 26
        positions[2] = (positions[2] + 1) % 26

        value = ord(character) - 65
        for index in (2, 1, 0):
            shift = positions[index] - rings[index]
            value = (forward[index][(value + shift) % 26] - shift) % 26
        value = reflector[value]
        for index in (0, 1, 2):
            shift = positions[index] - rings[index]
            value = (inverse[index][(value + shift) % 26] - shift) % 26
        output.append(ALPHABET[value])
    return "".join(output)


def recover(oracle) -> bytes:
    public = oracle.info()
    ciphertext = public["ciphertext"]
    crib = public["crib"]
    offset = public["crib_offset"]
    for value in range(26**3):
        candidate = bytes([value // 676, (value // 26) % 26, value % 26])
        plaintext = _decrypt(ciphertext, public, candidate)
        if plaintext[offset : offset + len(crib)] == crib:
            if oracle.decrypt_window(candidate) == crib:
                return candidate
    return bytes([0, 0, 0])

