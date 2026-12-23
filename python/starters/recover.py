def recover(oracle) -> bytes:
    """Find the secret start position of this game's three Enigma rotors.

    Everything about the machine is public except where the three rotors
    start: rotors I, II, III (left to right), ring settings A A A,
    reflector B and no plugboard. A start position is three numbers, left,
    middle, right, each from 0 (A) to 25 (Z). Return bytes([left, middle, right]).

    oracle.info() returns the public settings, the ciphertext and the crib
        (the first 18 letters of the message).
    oracle.decrypt_window(start) decrypts the ciphertext from `start` and
        returns its first 18 letters. You may call it only ONCE.

    You win when you return the secret start position AND your one
    decrypt_window call used the same three bytes. A game may take at most
    4 seconds. The function enigma() below is this game's machine.
    Tip: decrypting one letter takes much less time than decrypting 18.
    """
    public = oracle.info()
    ciphertext = public["ciphertext"]
    crib = public["crib"]
    print("ciphertext:", ciphertext)
    print("crib:      ", crib)
    print("from A A A:", enigma(ciphertext, bytes([0, 0, 0])))

    # TODO: find the start position whose decryption begins with the crib.
    candidate = bytes([0, 0, 0])

    # Your one decrypt_window call: check your answer before you return it.
    window = oracle.decrypt_window(candidate)
    print("decrypt_window gave:", window)
    return candidate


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
