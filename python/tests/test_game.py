import json
import pathlib
import sys
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from oracle import CORPUS, EnigmaMachine, PositionRecoveryOracle
from solutions.crib_search import recover


class EnigmaForgeKitTests(unittest.TestCase):
    def test_shared_fixture_is_reproduced_independently(self):
        fixture = json.loads((ROOT / "fixtures" / "position-vector.json").read_text())
        positions = bytes(fixture["positions"])
        self.assertEqual(EnigmaMachine(positions).encrypt(fixture["plaintext"]), fixture["ciphertext"])
        oracle = PositionRecoveryOracle(positions, fixture["corpus_index"])
        self.assertEqual(oracle.info()["ciphertext"], fixture["ciphertext"])

    def test_reference_recovers_the_fixture_and_confirms_it(self):
        oracle = PositionRecoveryOracle(bytes([7, 2, 19]), 0)
        candidate = recover(oracle)
        self.assertEqual(candidate, bytes([7, 2, 19]))
        self.assertEqual(oracle.judge(candidate), (True, True, True))

    def test_blind_candidate_does_not_pass_without_confirmation(self):
        oracle = PositionRecoveryOracle(bytes([7, 2, 19]), 0)
        self.assertEqual(oracle.judge(bytes([7, 2, 19])), (True, False, True))
        self.assertEqual(oracle.judge(bytes([0, 0, 0])), (False, False, False))

    def test_query_budget_and_return_shape_fail_closed(self):
        oracle = PositionRecoveryOracle(bytes([7, 2, 19]), 0)
        oracle.decrypt_window(bytes([7, 2, 19]))
        with self.assertRaisesRegex(RuntimeError, "Over budget"):
            oracle.decrypt_window(bytes([7, 2, 19]))
        with self.assertRaisesRegex(TypeError, "three bytes"):
            PositionRecoveryOracle(bytes([7, 2, 19]), 0).decrypt_window(bytes([0, 0]))
        with self.assertRaisesRegex(TypeError, "three bytes"):
            PositionRecoveryOracle(bytes([7, 2, 19]), 0).judge(bytes([0, 0]))

    def test_declared_corpus_and_classic_vector_are_pinned(self):
        self.assertEqual(len(CORPUS), 4)
        self.assertEqual(EnigmaMachine(bytes([0, 0, 0])).encrypt("AAAAA"), "BDZGO")


if __name__ == "__main__":
    unittest.main()

