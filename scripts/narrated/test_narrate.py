"""Self-check for the text handling: python test_narrate.py"""
from narrate import map_timings, proportional, segments

assert segments("Say [de:Guten Tag], please.", "en") == [("en", "Say", False), ("de", "Guten Tag,", True), ("en", "please.", False)]
assert segments("You say [de:Tschüss].", "en") == [("en", "You say", False), ("de", "Tschüss.", True)]
assert segments("Hallo.", "de") == [("de", "Hallo.", False)]
words = proportional("ab cd", 4.0)
assert "".join(w[0] for w in words) == "ab cd" and words[-1][2] == 4.0
assert map_timings("a b", [("a", 0, 1), (" b", 1, 2)], 2) == [["a ", 0, 1], ["b", 1, 2]]
assert map_timings("a b", [("x", 0, 1)], 2) is None
print("ok")
