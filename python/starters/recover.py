def recover(oracle) -> bytes:
    public = oracle.info()
    candidate = bytes([0, 0, 0])
    _window = oracle.decrypt_window(candidate)
    # Replace the fixed candidate after using the public ciphertext and crib.
    return candidate

