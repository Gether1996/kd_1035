"""Transcripts of given videos (ids on the command line) – the same captions and text as transcripts.py.

    docker run --rm -v "$PWD/tools/youtube:/work" -w /work python:3.13-slim sh -c \
      "pip install -q yt-dlp && python one.py <id> [<id> …]"
"""

import sys

import yt_dlp

from transcripts import OUT, to_text

OUT.mkdir(exist_ok=True)
for vid in sys.argv[1:]:
    opts = {
        'skip_download': True,
        'writeautomaticsub': True,
        'writesubtitles': True,
        'subtitleslangs': ['en-orig'],
        'ignoreerrors': True,
        'subtitlesformat': 'vtt',
        'outtmpl': str(OUT / '%(id)s'),
        'quiet': True,
    }
    with yt_dlp.YoutubeDL(opts) as ydl:
        info = ydl.extract_info(f'https://www.youtube.com/watch?v={vid}')
    print(vid, info.get('upload_date'), info.get('channel'), info.get('title'), info.get('duration'))
    vtts = sorted(OUT.glob(f'{vid}*.vtt'))
    if vtts:
        (OUT / f'{vid}.txt').write_text(to_text(vtts[0].read_text(encoding='utf-8')), encoding='utf-8')
        print('  ->', vtts[0].name)
    desc = info.get('description') or ''
    (OUT / f'{vid}.desc.txt').write_text(desc, encoding='utf-8')
