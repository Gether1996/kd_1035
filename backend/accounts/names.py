"""Lists of players in the order a person expects: Čert among the C's, not after Z."""

import unicodedata

# letters without a decomposition into a letter and an accent
PLAIN = str.maketrans({'ł': 'l', 'ø': 'o', 'đ': 'd', 'ð': 'd', 'ħ': 'h', 'ı': 'i', 'æ': 'ae', 'œ': 'oe', 'þ': 'th'})


def name_key(name: str) -> tuple[str, str]:
    """The sorting key: without accents and case first, then as written, so the order never depends on the database."""
    folded = name.casefold()
    plain = ''.join(ch for ch in unicodedata.normalize('NFKD', folded) if not unicodedata.combining(ch))
    return plain.translate(PLAIN), folded
