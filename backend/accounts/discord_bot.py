"""Private messages from the kingdom's Discord bot (stdlib only, like discord_oauth.py).

The bot is the same Discord application as the sign-in, with a bot user added (DISCORD_BOT_TOKEN). It can write to
a player only when they share a server with it and allow direct messages from that server's members.
"""

import http.client
import json
import re
import urllib.error
import urllib.request

from django.conf import settings

from config import site

from .discord_oauth import API, DISCORD_ID

# Discord error codes: the user blocks DMs / shares no server with the bot
CANNOT_MESSAGE_USER = {50007, 50278}
# Discord did not answer the post of the message: it may or may not have arrived (never sent again)
UNCERTAIN_MESSAGE = 'Discord neodpovedal – správa mohla, ale nemusela prísť.'
# the exact error text for CANNOT_MESSAGE_USER – SentReminder.error equals it, so /pripomienky can tell the player why
BLOCKED_MESSAGE = 'Hráč nemá povolené súkromné správy alebo nie je na Discord serveri s botom.'


class BotError(Exception):
    """Discord refused or did not answer. The message never contains the token.

    temporary: rate limit, server error or no answer – worth trying again in a moment (the worker does, next tick).
    blocked: the bot cannot write to this player (not on the server, or DMs from its members are off).
    answered: Discord sent an HTTP answer – without one (timeout, connection reset) a posted message may have arrived.
    server: an error of Discord's server (5xx) – it may concern this one message only.
    token: the bot token was refused (401) – no message can go out until it is changed.
    """

    def __init__(
        self,
        message: str,
        temporary: bool = False,
        blocked: bool = False,
        answered: bool = True,
        server: bool = False,
        token: bool = False,
    ):
        super().__init__(message)
        self.temporary = temporary
        self.blocked = blocked
        self.answered = answered
        self.server = server
        self.token = token


def plain(text: str) -> str:
    """A player's own text shown as written, on one line – Discord markdown characters escaped."""
    return re.sub(r'([\\*_~`|>#\[\]()<@:-])', r'\\\1', ' '.join(text.split()))


def enabled() -> bool:
    return bool(settings.DISCORD_BOT_TOKEN)


def _post(path: str, payload: dict) -> dict:
    request = urllib.request.Request(
        f'{API}{path}',
        data=json.dumps(payload).encode(),
        headers={
            'Authorization': f'Bot {settings.DISCORD_BOT_TOKEN}',
            'Content-Type': 'application/json',
            'User-Agent': site.user_agent(),
        },
        method='POST',
    )
    try:
        # short: the test message on /pripomienky waits for two calls inside a gunicorn request (30 s timeout)
        with urllib.request.urlopen(request, timeout=8) as response:
            data = json.load(response)
    except urllib.error.HTTPError as exc:
        raise _error(exc) from exc
    except (OSError, http.client.HTTPException) as exc:  # URLError, timeout, reset, an answer cut off
        raise BotError(f'Discord je nedostupný: {exc!r}', temporary=True, answered=False) from exc
    except ValueError as exc:
        raise BotError('Discord vrátil neplatnú odpoveď') from exc
    if not isinstance(data, dict):
        raise BotError('Discord vrátil neplatnú odpoveď')
    return data


def _error(exc: urllib.error.HTTPError) -> BotError:
    try:
        raw = exc.read()[:300]
    except (OSError, http.client.HTTPException):
        raw = b''  # the answer broke off – the status code decides
    try:
        body = json.loads(raw)
    except ValueError:
        body = {}
    if not isinstance(body, dict):
        body = {}
    if exc.code == 429:
        # the worker never waits here: it pauses Discord for the rest of the round and retries on the next tick
        return BotError(f'Discord limit (429), skúsiť o {body.get("retry_after", "?")} s', temporary=True)
    if body.get('code') in CANNOT_MESSAGE_USER:
        return BotError(BLOCKED_MESSAGE, blocked=True)
    return BotError(
        f'Discord odpovedal {exc.code}: {raw.decode(errors="replace")}',
        temporary=exc.code >= 500,
        server=exc.code >= 500,
        token=exc.code == 401,
    )


def send_dm(discord_id: str, message: dict) -> None:
    """Opens (or reuses) the DM channel with the user and posts `message` (content/embeds) into it."""
    if not enabled():
        raise BotError('DISCORD_BOT_TOKEN nie je nastavený v .env')
    channel = _post('/users/@me/channels', {'recipient_id': discord_id}).get('id')
    if not isinstance(channel, str) or not DISCORD_ID.fullmatch(channel):
        raise BotError('Discord nevrátil kanál pre súkromnú správu')
    try:
        _post(f'/channels/{channel}/messages', {**message, 'allowed_mentions': {'parse': []}})
    except BotError as exc:
        if exc.temporary and not exc.answered:
            # no answer to the post itself: the message may have arrived – trying again could send it twice
            raise BotError(UNCERTAIN_MESSAGE) from exc
        raise
