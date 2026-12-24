import socket
import time
import urllib.error
import urllib.request
from unittest import mock

from django.test import SimpleTestCase

from config import outgoing
from kingdom import discord  # noqa: F401 – installs it


class OutgoingTests(SimpleTestCase):
    """The timeout of a call to Discord is for all the addresses of the name together."""

    def addresses(self, *ports):
        return [(socket.AF_INET, socket.SOCK_STREAM, 6, '', ('127.0.0.1', port)) for port in ports]

    def test_addresses_that_do_not_answer_share_one_timeout(self):
        tried = []

        class Silent(socket.socket):
            def connect(self, target):
                tried.append(target[1])
                time.sleep(self.gettimeout())
                raise TimeoutError('timed out')

        started = time.monotonic()
        with (
            mock.patch('config.outgoing.socket.getaddrinfo', return_value=self.addresses(1, 2, 3, 4, 5)),
            mock.patch('config.outgoing.socket.socket', Silent),
            self.assertRaises(TimeoutError),
        ):
            outgoing.connect(('discord.test', 443), 0.4)
        self.assertLess(time.monotonic() - started, 0.8)
        self.assertGreater(len(tried), 1)

    def test_goes_on_to_an_address_that_answers(self):
        with socket.create_server(('127.0.0.1', 0)) as server, socket.create_server(('127.0.0.1', 0)) as closed:
            port, dead = server.getsockname()[1], closed.getsockname()[1]
            closed.close()
            with mock.patch('config.outgoing.socket.getaddrinfo', return_value=self.addresses(dead, port)):
                sock = outgoing.connect(('discord.test', 443), 5)
            with sock:
                self.assertEqual((sock.getpeername()[1], sock.gettimeout()), (port, 5))

    def test_every_https_call_goes_through_it(self):
        with mock.patch('config.outgoing.connect', side_effect=OSError('here')) as connect:
            with self.assertRaises(urllib.error.URLError):
                urllib.request.urlopen('https://discord.test/', timeout=3)
        self.assertEqual(connect.call_args.args[:2], (('discord.test', 443), 3))
