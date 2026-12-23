def recover(oracle) -> bytes:
    """Worked solution: try every start position against the crib.

    Only the start position is secret: 26 x 26 x 26 = 17,576 possibilities.
    Decrypt the start of the ciphertext from each one and keep the one that
    gives the crib. The middle rotor of the secret start is never E or F, but
    trying those too does no harm.
    """
    public = oracle.info()
    ciphertext = public["ciphertext"]
    crib = public["crib"]
    for left in range(26):
        for middle in range(26):
            for right in range(26):
                start = bytes([left, middle, right])
                # Most wrong starts already fail on the first letter, so test
                # one letter first: the search then takes well under a second.
                if enigma(ciphertext[:1], start) != crib[:1]:
                    continue
                if enigma(ciphertext[:len(crib)], start) != crib:
                    continue
                # All 18 letters match: in practice only the secret start does
                # this. Spend the one oracle call on it, then return it.
                oracle.decrypt_window(start)
                return start
    # Not reached in this game: the secret start always matches the crib.
    return bytes([0, 0, 0])


# ---- This game's public Enigma machine. You do not need to change it. ----

ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"

# The public wiring, as numbers 0 to 25 (A to Z).
ROTOR_WIRING = [  # left, middle, right
    [ord(c) - 65 for c in "EKMFLGDQVZNTOWYHXUSPAIBRCJ"],  # rotor I
    [ord(c) - 65 for c in "AJDKSIRUXBLHWTMCQGZNPYFVOE"],  # rotor II
    [ord(c) - 65 for c in "BDFHJLCPRTXVZNYEIWGAKMUSQO"],  # rotor III
]
ROTOR_BACK = []  # the same rotors, for the signal on its way back
for wiring in ROTOR_WIRING:
    back = [0] * 26
    for contact, out in enumerate(wiring):
        back[out] = contact
    ROTOR_BACK.append(back)
REFLECTOR = [ord(c) - 65 for c in "YRUHQSLDPXNGOKMIEBFZCWVJAT"]  # reflector B
MIDDLE_NOTCH = 4   # middle rotor shows E: the next key press moves it AND the left rotor
RIGHT_NOTCH = 21   # right rotor shows V: the next key press also moves the middle rotor


def enigma(text, start):
    """Run capital letters through this game's machine from a start position.

    The machine is its own inverse: when `start` is the right start position,
    enigma(ciphertext, start) gives the plaintext back.
    """
    left, middle, right = start
    out = []
    for letter in text:
        # The rotors move BEFORE each letter is encrypted.
        if middle == MIDDLE_NOTCH:  # the "double step" of the middle rotor
            middle = (middle + 1) % 26
            left = (left + 1) % 26
        elif right == RIGHT_NOTCH:
            middle = (middle + 1) % 26
        right = (right + 1) % 26
        positions = (left, middle, right)
        signal = ord(letter) - 65
        for rotor in (2, 1, 0):  # right, middle, left
            shift = positions[rotor]
            signal = (ROTOR_WIRING[rotor][(signal + shift) % 26] - shift) % 26
        signal = REFLECTOR[signal]
        for rotor in (0, 1, 2):  # left, middle, right
            shift = positions[rotor]
            signal = (ROTOR_BACK[rotor][(signal + shift) % 26] - shift) % 26
        out.append(ALPHABET[signal])
    return "".join(out)
