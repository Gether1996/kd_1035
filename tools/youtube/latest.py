"""Titles, ids and dates of a channel's latest videos – to pick videos for one.py.

    docker run --rm -v "$PWD/tools/youtube:/work" -w /work python:3.13-slim sh -c \
      "pip install -q yt-dlp && python latest.py @WarDaddyChadski [@Other …] [--count 30]"
"""

import sys

import yt_dlp

args = sys.argv[1:]
count = 30
if '--count' in args:
    at = args.index('--count')
    count = int(args[at + 1])
    del args[at : at + 2]
for channel in args:
    url = channel if channel.startswith('http') else f'https://www.youtube.com/{channel}/videos'
    with yt_dlp.YoutubeDL({'extract_flat': True, 'playlistend': count, 'quiet': True}) as ydl:
        info = ydl.extract_info(url, download=False)
    for entry in info['entries']:
        print(channel, entry['id'], entry.get('title'), sep='\t')
