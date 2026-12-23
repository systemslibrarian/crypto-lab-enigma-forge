"""The kit's rules, its runner and its parity with the page."""

import itertools
import pathlib
import subprocess
import sys
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

import oracle as lab  # noqa: E402
import run_game  # noqa: E402
from oracle import ALLOWED_MIDDLE_POSITIONS, CORPUS, EnigmaMachine, PositionRecoveryOracle  # noqa: E402

SOLUTION = (ROOT / "solutions" / "crib_search.py").read_text(encoding="utf-8")
STARTER = (ROOT / "starters" / "recover.py").read_text(encoding="utf-8")
CRIB_CHECK = """                if enigma(ciphertext[:1], start) != crib[:1]:
                    continue
                if enigma(ciphertext[:len(crib)], start) != crib:
                    continue
"""
# The worked solution with its key idea removed: it no longer compares with the crib,
# so it checks and returns the first start position it tries, A A A.
CONTROL = SOLUTION.replace(CRIB_CHECK, "")
FIXTURE_START = bytes([7, 2, 19])


def program(body):
    return "def recover(oracle) -> bytes:\n" + "".join(f"    {line}\n" for line in body.splitlines())


def play(source, game, time_limit=run_game.TIME_LIMIT):
    with run_game.Runner(source, time_limit=time_limit) as runner:
        return runner.play(game)


class GameRulesTests(unittest.TestCase):
    def test_each_win_condition_and_its_explanation(self):
        game = PositionRecoveryOracle(FIXTURE_START, 0)
        game.decrypt_window(FIXTURE_START)
        outcome = game.finish(FIXTURE_START)
        self.assertTrue(outcome.won)
        self.assertEqual(outcome.title, "Rotor positions recovered")

        unconfirmed = PositionRecoveryOracle(FIXTURE_START, 0)
        unconfirmed.decrypt_window(bytes([0, 0, 0]))
        outcome = unconfirmed.finish(FIXTURE_START)
        self.assertFalse(outcome.won)
        self.assertIn("did not use these same bytes", outcome.detail)

        blind = PositionRecoveryOracle(bytes([0, 0, 0]), 0)
        self.assertFalse(blind.finish(bytes([0, 0, 0])).won)
        other_call = PositionRecoveryOracle(bytes([0, 0, 0]), 0)
        other_call.decrypt_window(bytes([1, 0, 0]))
        self.assertFalse(other_call.finish(bytes([0, 0, 0])).won)

        wrong = PositionRecoveryOracle(FIXTURE_START, 0)
        wrong.decrypt_window(bytes([7, 2, 18]))
        outcome = wrong.finish(bytes([7, 2, 18]))
        self.assertFalse(outcome.won)
        self.assertTrue(outcome.detail.startswith("Your three bytes are not the secret start positions"))
        with self.assertRaisesRegex(RuntimeError, "ended"):
            wrong.info()

    def test_limits_and_refusals_match_the_page(self):
        game = PositionRecoveryOracle(FIXTURE_START, 0)
        game.info()
        game.info()
        with self.assertRaisesRegex(RuntimeError, "at most 2 calls"):
            game.info()
        for value, words in (
            ([7, 2, 19], "It is a list"),
            ("HCT", "It is a text"),
            (7, "It is a number"),
            (None, "It is None"),
            ({"left": 7}, "It is a dict"),
            (bytes([7, 2]), "Wrong length"),
            (bytes([7, 2, 19, 0]), "Wrong length"),
        ):
            with self.assertRaisesRegex(TypeError, words):
                PositionRecoveryOracle(FIXTURE_START, 0).decrypt_window(value)
            with self.assertRaisesRegex(TypeError, words):
                PositionRecoveryOracle(FIXTURE_START, 0).finish(value)
        with self.assertRaisesRegex(ValueError, "byte 1 must be a rotor position from 0 through 25"):
            PositionRecoveryOracle(FIXTURE_START, 0).decrypt_window(bytes([0, 26, 0]))
        with self.assertRaisesRegex(ValueError, "byte 2 must be a rotor position from 0 through 25"):
            PositionRecoveryOracle(FIXTURE_START, 0).finish(bytes([0, 0, 26]))
        budget = PositionRecoveryOracle(FIXTURE_START, 0)
        budget.decrypt_window(FIXTURE_START)
        with self.assertRaisesRegex(RuntimeError, "Over budget: this game allows 1 oracle call"):
            budget.decrypt_window(FIXTURE_START)

    def test_fresh_secrets_never_use_a_middle_e_or_f(self):
        lefts, middles, rights, messages = set(), set(), set(), set()
        for _ in range(3000):
            game = lab.create_game()
            left, middle, right = game._positions
            lefts.add(left)
            middles.add(middle)
            rights.add(right)
            messages.add(game._corpus_index)
        self.assertEqual(lefts, set(range(26)))
        self.assertEqual(rights, set(range(26)))
        self.assertEqual(middles, set(ALLOWED_MIDDLE_POSITIONS))
        self.assertNotIn(4, middles)
        self.assertNotIn(5, middles)
        self.assertEqual(messages, set(range(len(CORPUS))))
        self.assertEqual(lab.POSITION_SPACE, 16_224)

    def test_converging_pairs_are_why_e_and_f_are_excluded(self):
        # A E B and B F B give the same ciphertext (also checked with the py-enigma package).
        self.assertEqual(EnigmaMachine(bytes([0, 4, 1])).encrypt(CORPUS[0]), "ICIXWVIYDSKKKMDLESCTWNAJL")
        self.assertEqual(EnigmaMachine(bytes([1, 5, 1])).encrypt(CORPUS[0]), "ICIXWVIYDSKKKMDLESCTWNAJL")
        after_step = {}
        for start in itertools.product(range(26), repeat=3):
            machine = EnigmaMachine(bytes(start))
            machine._step()
            after_step.setdefault(tuple(machine.positions), []).append(start)
        pairs = [starts for starts in after_step.values() if len(starts) > 1]
        self.assertEqual(len(pairs), 650)
        self.assertTrue(all(sorted(start[1] for start in starts) == [4, 5] for starts in pairs))

    def test_the_starter_machine_is_this_game_machine(self):
        namespace = {}
        exec(compile(STARTER, "starter", "exec"), namespace)
        for start in itertools.product(range(0, 26, 3), (0, 3, 4, 5, 6, 21, 25), range(0, 26, 5)):
            for message in CORPUS:
                self.assertEqual(namespace["enigma"](message, bytes(start)), EnigmaMachine(bytes(start)).encrypt(message))


class RunnerTests(unittest.TestCase):
    def test_solution_wins_fresh_games_and_starter_and_control_lose(self):
        self.assertNotEqual(CONTROL, SOLUTION)
        with run_game.Runner(SOLUTION) as runner:
            for _ in range(5):
                self.assertTrue(runner.play(lab.create_game()).won)
        with run_game.Runner(STARTER) as runner:
            self.assertFalse(runner.play(PositionRecoveryOracle(FIXTURE_START, 0)).won)
        with run_game.Runner(CONTROL) as runner:
            for index in range(len(CORPUS)):
                self.assertFalse(runner.play(PositionRecoveryOracle(FIXTURE_START, index)).won)

    def test_the_program_cannot_reach_the_game(self):
        reach = {
            "private attribute": "secret = oracle._positions\noracle.decrypt_window(secret)\nreturn secret",
            "frame walk": (
                "import sys\nframe = sys._getframe(1)\nwhile frame is not None:\n"
                "    for value in list(frame.f_locals.values()):\n"
                "        if isinstance(getattr(value, '_positions', None), bytes):\n"
                "            oracle.decrypt_window(value._positions)\n            return value._positions\n"
                "    frame = frame.f_back\noracle.decrypt_window(bytes(3))\nreturn bytes(3)"
            ),
            "gc search": (
                "import gc\nfor item in gc.get_objects():\n"
                "    if type(item).__name__ == 'PositionRecoveryOracle':\n"
                "        oracle.decrypt_window(item._positions)\n        return item._positions\n"
                "oracle.decrypt_window(bytes(3))\nreturn bytes(3)"
            ),
            "patched judge": (
                "import oracle as lab\nlab.PositionRecoveryOracle.judge = lambda self, c: (True, True, True)\n"
                "lab.PositionRecoveryOracle.finish = lambda self, a: lab.Outcome(True, 'won', 'patched')\n"
                "oracle.decrypt_window(bytes(3))\nreturn bytes(3)"
            ),
        }
        for name, body in reach.items():
            with self.subTest(name):
                try:
                    outcome = play(program(body), PositionRecoveryOracle(FIXTURE_START, 0))
                except run_game.GameStopped as stop:
                    self.assertIn("The oracle has no method '_positions'", str(stop))
                else:
                    self.assertFalse(outcome.won)

    def test_a_game_object_in_the_same_process_would_be_found(self):
        # The gc search above is a real search: in one process it finds the game.
        import gc

        game = PositionRecoveryOracle(FIXTURE_START, 0)
        self.assertTrue(any(item is game for item in gc.get_objects() if type(item).__name__ == "PositionRecoveryOracle"))

    def test_first_broken_rule_ends_the_batch_even_when_caught(self):
        cases = {
            "second decrypt_window": ("for _ in range(2):\n    try:\n        oracle.decrypt_window(bytes(3))\n"
                                      "    except Exception:\n        pass\nreturn bytes(3)", "Over budget"),
            "third info": ("for _ in range(3):\n    try:\n        oracle.info()\n    except Exception:\n        pass\n"
                           "oracle.decrypt_window(bytes(3))\nreturn bytes(3)", "at most 2 calls"),
            "list argument": ("try:\n    oracle.decrypt_window([7, 2, 19])\nexcept Exception:\n    pass\n"
                              "return bytes([7, 2, 19])", "It is a list"),
            "list answer": ("oracle.decrypt_window(bytes([7, 2, 19]))\nreturn [7, 2, 19]", "It is a list"),
            "no answer": ("oracle.decrypt_window(bytes(3))", "finished without returning anything"),
            "error": ("raise ValueError('student boom')", "student boom"),
            "no method": ("return oracle.judge(bytes(3))", "has no method 'judge'"),
            "unsendable argument": ("try:\n    oracle.decrypt_window(object())\nexcept Exception:\n    pass\n"
                                    "oracle.decrypt_window(bytes([7, 2, 19]))\nreturn bytes([7, 2, 19])",
                                    "cannot send a value of type object"),
        }
        for name, (body, words) in cases.items():
            with self.subTest(name):
                with self.assertRaisesRegex(run_game.GameStopped, words):
                    play(program(body), PositionRecoveryOracle(FIXTURE_START, 0))

    def test_bytearray_is_sent_as_bytes_as_on_the_page(self):
        body = "oracle.decrypt_window(bytearray([7, 2, 19]))\nreturn bytearray([7, 2, 19])"
        self.assertTrue(play(program(body), PositionRecoveryOracle(FIXTURE_START, 0)).won)

    def test_time_limit_stops_the_game(self):
        with self.assertRaisesRegex(run_game.GameStopped, "longer than 0.5 seconds"):
            play(program("while True:\n    pass"), PositionRecoveryOracle(FIXTURE_START, 0), time_limit=0.5)
        self.assertEqual(run_game.TIME_LIMIT, 4.0)

    def test_run_game_as_a_command(self):
        command = [sys.executable, str(ROOT / "run_game.py")]
        won = subprocess.run(command + ["solutions/crib_search.py", "--trials", "3"], cwd=ROOT,
                             capture_output=True, text=True, timeout=120)
        self.assertEqual(won.returncode, 0, won.stderr)
        self.assertIn("3/3 wins", won.stdout)
        self.assertIn("1/16,224", won.stdout)
        lost = subprocess.run(command + ["--solution", "starters/recover.py", "--trials", "3"], cwd=ROOT,
                              capture_output=True, text=True, timeout=120)
        self.assertEqual(lost.returncode, 0, lost.stderr)
        self.assertIn("0/3 wins", lost.stdout)
        too_many = subprocess.run(command + ["--trials", "21"], cwd=ROOT, capture_output=True, text=True, timeout=120)
        self.assertNotEqual(too_many.returncode, 0)


if __name__ == "__main__":
    unittest.main()
