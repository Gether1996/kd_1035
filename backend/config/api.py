"""Shared by the API views of every app."""

import functools

from django.db import transaction
from rest_framework import serializers
from rest_framework.permissions import SAFE_METHODS


def writes_in_turn(view):
    """Two requests that change the same thing at once go one after the other: the whole write – what it reads first
    too – is one transaction, which SQLite starts with the write lock (transaction_mode IMMEDIATE). Without it a PATCH
    that read a march before another tab deleted it saved it back. The innermost decorator; reads take no lock. Not for
    a view that calls Discord or processes a file: everyone else's writes would wait for it."""

    @functools.wraps(view)
    def wrapped(request, *args, **kwargs):
        if request.method in SAFE_METHODS:
            return view(request, *args, **kwargs)
        with transaction.atomic():
            return view(request, *args, **kwargs)

    return wrapped


class DateTimeField(serializers.DateTimeField):
    """DRF's field answers a time at the edge of the calendar (year 1) with 400 only when it has a time zone – without
    one, adding the server's zone overflows into a 500."""

    def enforce_timezone(self, value):
        try:
            return super().enforce_timezone(value)
        except OverflowError:
            self.fail('overflow')
