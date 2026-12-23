import math

from rest_framework.exceptions import ParseError
from rest_framework.parsers import JSONParser

# what SQLite can keep in an integer column
MAX_INT = 2**63 - 1


class SafeJSONParser(JSONParser):
    """JSON whose every value the database and the answers can carry. Refused with 400 instead of an error later (or a
    saved value that breaks every page reading it): half of a surrogate pair in a text, 1e999 (infinity), integers over
    64 bits, thousands of nested brackets."""

    def parse(self, stream, media_type=None, parser_context=None):
        try:
            data = super().parse(stream, media_type, parser_context)
        except RecursionError as error:
            raise ParseError('JSON parse error - too deep') from error
        queue = [data]
        while queue:
            value = queue.pop()
            if isinstance(value, dict):
                queue += value.keys()
                queue += value.values()
            elif isinstance(value, list):
                queue += value
            elif isinstance(value, str):
                try:
                    value.encode()
                except UnicodeEncodeError as error:
                    raise ParseError('JSON parse error - text') from error
            elif isinstance(value, float):
                if not math.isfinite(value):
                    raise ParseError('JSON parse error - number')
            elif isinstance(value, int) and abs(value) > MAX_INT:
                raise ParseError('JSON parse error - number')
        return data
