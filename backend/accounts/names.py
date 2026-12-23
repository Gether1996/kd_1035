"""Lists of players in the order a person expects: Čert among the C's, not after Z."""

import unicodedata

# letters without a decomposition into a letter and an accent
PLAIN = str.maketrans({'ł': 'l', 'ø': 'o', 'đ': 'd', 'ð': 'd', 'ħ': 'h', 'ı': 'i', 'æ': 'ae', 'œ': 'oe', 'þ': 'th'})


def name_key(name: str) -> tuple[str, str]:
    """The sorting key: without accents and case first, then as written, so the order never depends on the database."""
    folded = name.casefold()
    plain = ''.join(ch for ch in unicodedata.normalize('NFKD', folded) if not unicodedata.combining(ch))
    return plain.translate(PLAIN), folded


# joiners used inside real letters and emoji – the other invisible characters go
JOINERS = '\u200c\u200d'


def tidy_name(value: str) -> str:
    """The in-game name of a player signed in with Discord: on one line, without control, direction and zero-width
    characters; '' when nothing visible is left."""
    name = ''.join(ch for ch in ' '.join(value.split()) if ch in JOINERS or not unicodedata.category(ch).startswith('C'))
    name = ' '.join(name.split())
    return name if any(unicodedata.category(ch)[0] not in 'CMZ' for ch in name) else ''
