"""Calls to other servers (Discord) that give up connecting in time: urllib's timeout counts for every address of the name anew – five addresses
of discord.com that do not answer took 40 s, gunicorn kills the request after 30 and a message stays "sent"."""

import http.client
import socket
import time
import urllib.request


def connect(address, timeout, source_address=None):
    """socket.create_connection, but `timeout` is for all the addresses together. Each one gets half of what is left, so one
    that does not answer leaves time for the next."""
    if not isinstance(timeout, (int, float)):
        return socket.create_connection(address, timeout, source_address)  # a call without a limit
    host, port = address
    end = time.monotonic() + timeout
    error: OSError = TimeoutError('timed out')
    for family, kind, proto, _, target in socket.getaddrinfo(host, port, 0, socket.SOCK_STREAM):
        left = end - time.monotonic()
        if left <= 0.05:
            break
        sock = None
        try:
            sock = socket.socket(family, kind, proto)
            sock.settimeout(left / 2)
            if source_address:
                sock.bind(source_address)
            sock.connect(target)
            sock.settimeout(timeout)  # the answer has its own time (each read)
            return sock
        except OSError as exc:
            error = exc
            if sock:
                sock.close()
    raise error


class Connection(http.client.HTTPSConnection):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._create_connection = connect


class Handler(urllib.request.HTTPSHandler):
    def https_open(self, request):
        return self.do_open(Connection, request, context=self._context)


def install() -> None:
    urllib.request.install_opener(urllib.request.build_opener(Handler))
