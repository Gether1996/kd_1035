"""Consistent backups of the SQLite database, the uploads and the players' private screenshots (safe while the site
is running). Three files per backup: kd1035_<time>.sqlite3.gz, _uploads.tar.gz and _private.tar.gz (Gether 11. 10. 2026:
the screenshots of marches and KvK sign-ups are backed up too); BACKUP_KEEP of each are kept.

While the archives next to the database are being written, an empty <backup>.incomplete lies there: a failed or killed
backup is due again (backup_due) and the next one replaces it."""

import gzip
import shutil
import sqlite3
import tarfile
from contextlib import suppress
from datetime import UTC, datetime, timedelta
from pathlib import Path

from django.conf import settings
from django.db import connection
from django.utils import timezone

from config import site

# the live database just before restore_db replaced it (outside the prefix pattern: never counted as a backup)
PRE_RESTORE = 'pre-restore_'
# backups hold personal data: only the owner (app) may read them
MODE = 0o600
INCOMPLETE = '.incomplete'
# the unpacked database while it is being compressed – a name nobody else gives a file, so a killed backup's copy can go
RAW = '.raw'
# an archive of a database without a single table has about 130 bytes, one with the tables tens of kilobytes
EMPTY_BYTES = 1024


def prefix() -> str:
    """kd1035_ – the backups of this kingdom"""
    return f"{site.instance()['id']}_"


def databases(folder: Path) -> list[Path]:
    """The database backups in the folder, oldest first – also the kd1035_ ones another kingdom wrote before its backups
    had its own name, so they are pruned too. Each website has its own folder (BACKUP_PATH)."""
    names = {path for start in (prefix(), f'{site.HOME}_') for path in folder.glob(f'{start}*.sqlite3.gz')}
    return sorted(names, key=lambda path: path.name.split('_', 1)[1])


def _db_name() -> str:
    return str(settings.DATABASES['default']['NAME'])


def _connect_db() -> sqlite3.Connection:
    name = _db_name()
    # the test runner uses a shared in-memory database addressed by a file: URI
    return sqlite3.connect(name, uri=name.startswith('file:'))


def latest_backup_time(folder: Path) -> datetime | None:
    files = databases(folder)
    if not files:
        return None
    return datetime.fromtimestamp(files[-1].stat().st_mtime, tz=timezone.get_current_timezone())


def backup_due(folder: Path, interval_days: int) -> bool:
    if any(folder.glob(f'{prefix()}*{INCOMPLETE}')):
        return True
    files = databases(folder)
    if files and files[-1].stat().st_size < EMPTY_BYTES:
        # a new website's worker used to back up the database before the backend created its tables
        return True
    last = latest_backup_time(folder)
    return last is None or timezone.now() - last >= timedelta(days=interval_days)


def create_backup(folder: Path, keep: int) -> Path:
    """Writes kd1035_<time>.sqlite3.gz (+ _uploads.tar.gz and _private.tar.gz when there are such files) and prunes
    old ones."""
    folder.mkdir(parents=True, exist_ok=True)
    sweep_unfinished(folder)
    stamp = _stamp()
    archive = _write_database(folder / f'{prefix()}{stamp}.sqlite3.gz')
    mark = folder / f'{prefix()}{stamp}{INCOMPLETE}'
    mark.touch()
    # the unfinished one before is replaced only now, when its database has a successor – a disk that stays full never
    # collects a new copy every hour
    # (a fresh mark is not a leftover: backup_db by hand while the worker is just writing its backup)
    leftover = (timezone.now() - timedelta(minutes=30)).timestamp()
    for old in folder.glob(f'{prefix()}*{INCOMPLETE}'):
        if old != mark and old.stat().st_mtime < leftover:
            stem = old.name.removesuffix(INCOMPLETE)
            for suffix in ('.sqlite3.gz', '_uploads.tar.gz', '_private.tar.gz', INCOMPLETE):
                (folder / f'{stem}{suffix}').unlink(missing_ok=True)

    media = Path(settings.MEDIA_ROOT)
    if media.is_dir() and any(media.iterdir()):
        _write_tar(folder / f'{prefix()}{stamp}_uploads.tar.gz', media, 'uploads')

    _write_private(archive)
    mark.unlink(missing_ok=True)
    prune(folder, keep)
    return archive


def sweep_unfinished(folder: Path) -> None:
    """What a killed backup or restore left half-written: an unpacked copy holds the data of every player. Not the
    fresh ones – backup_db by hand may be running beside the worker."""
    leftover = (timezone.now() - timedelta(minutes=30)).timestamp()
    for start in {prefix(), f'{site.HOME}_', PRE_RESTORE}:
        for end in (RAW, f'{RAW}-journal', '.part', '.restore', '.restore-journal'):
            for path in folder.glob(f'{start}*{end}'):
                if path.stat().st_mtime < leftover:
                    path.unlink(missing_ok=True)


def pre_restore_copy(folder: Path) -> Path:
    """pre-restore_kd1035_<time>.sqlite3.gz: the live database before restore_db replaces it (a wrong backup picked
    by mistake can be undone), with _private.tar.gz: the daily sweep deletes the photos the restored database does not
    know. Deleted with the backups of its age (prune)."""
    folder.mkdir(parents=True, exist_ok=True)
    archive = _write_database(folder / f'{PRE_RESTORE}{prefix()}{_stamp()}.sqlite3.gz')
    _write_private(archive)
    return archive


def safety_copy(folder: Path) -> tuple[Path, sqlite3.DatabaseError | None]:
    """The live database before restore_db replaces it. One SQLite cannot read any more is no reason to refuse – that
    is exactly when a backup is needed: then it is pre-restore_kd1035_<time>.sqlite3, the files as they are, and the
    error. They are copied before SQLite opens them: it drops a -wal (the latest changes) next to a broken file."""
    folder.mkdir(parents=True, exist_ok=True)
    live = Path(_db_name())
    raw = folder / f'{PRE_RESTORE}{prefix()}{_stamp()}.sqlite3'
    copies = []
    keep = False
    try:
        for rest in ('', '-wal'):
            if (part := live.with_name(live.name + rest)).is_file():
                copies.append(raw.with_name(raw.name + rest))
                shutil.copyfile(part, copies[-1])
                copies[-1].chmod(MODE)
        try:
            return pre_restore_copy(folder), None
        except sqlite3.DatabaseError as exc:
            if not _broken(exc):
                raise
            keep = True
            _write_private(raw.with_name(f'{raw.name}.gz'))
            return raw, exc
    finally:
        if not keep:
            for copy in copies:
                copy.unlink(missing_ok=True)


def _broken(exc: sqlite3.DatabaseError) -> bool:
    """The file itself is damaged – not a lock or a full disk (the low byte: SQLite has finer kinds of "corrupt")"""
    return getattr(exc, 'sqlite_errorcode', 0) & 0xFF in (sqlite3.SQLITE_NOTADB, sqlite3.SQLITE_CORRUPT)


def _write_private(archive: Path) -> None:
    """<archive>_private.tar.gz: the photos of the Hall of Fame and what is left of the old screenshots (already WebP –
    gzip gains little, but keeps one format); none without such files"""
    private = Path(settings.PRIVATE_MEDIA_ROOT)
    if private.is_dir() and any(private.rglob('*.webp')):
        _write_tar(files_archive(archive, 'private'), private, 'private')


def _stamp() -> str:
    return timezone.localtime().strftime('%Y-%m-%d_%H%M%S')


def _part(archive: Path) -> Path:
    """The archive while it is being written: a failed one (full disk) never counts as a backup, so the next check
    tries again."""
    return archive.with_name(f'{archive.name}.part')


def _write_database(archive: Path) -> Path:
    raw = archive.with_name(f'{archive.name}{RAW}')
    part = _part(archive)
    try:
        # SQLite online backup API – a consistent snapshot even while gunicorn writes
        source = _connect_db()
        target = sqlite3.connect(raw)
        try:
            source.backup(target)
        finally:
            target.close()
            source.close()
        raw.chmod(MODE)
        with raw.open('rb') as src, gzip.open(part, 'wb') as dst:
            shutil.copyfileobj(src, dst)
        part.chmod(MODE)
        part.replace(archive)
    finally:
        # never an unpacked copy of the players' data left behind (prune does not know it)
        raw.unlink(missing_ok=True)
        part.unlink(missing_ok=True)
    return archive


def _write_tar(archive: Path, root: Path, arcname: str) -> None:
    part = _part(archive)
    try:
        with tarfile.open(part, 'w:gz') as tar:
            tar.add(root, arcname=arcname)
        part.chmod(MODE)
        part.replace(archive)
    finally:
        part.unlink(missing_ok=True)


def prune(folder: Path, keep: int) -> None:
    """The last `keep` database backups stay, with the uploads and screenshots archives of the same time; an archive
    of an older backup goes even when no newer archive was written (no screenshots left), so deleted data leaves the
    backups within keep × interval (the privacy page)."""
    backups = databases(folder)
    for old in backups[:-keep]:
        old.unlink()
    kept = {path.name.removesuffix('.sqlite3.gz') for path in backups[-keep:]} if keep else set()
    for suffix in ('_uploads.tar.gz', '_private.tar.gz'):
        for start in {prefix(), f'{site.HOME}_'}:
            for archive in folder.glob(f'{start}*{suffix}'):
                if archive.name.removesuffix(suffix) not in kept:
                    archive.unlink()
    # a safety copy from restore_db never outlives the backups (the privacy page: gone within keep × interval) –
    # pruning runs once per interval, so the copy goes one interval early
    oldest = timezone.now() - timedelta(days=max(keep - 1, 1) * settings.BACKUP_INTERVAL_DAYS)
    copies = [*folder.glob(f'{PRE_RESTORE}*.sqlite3.gz'), *folder.glob(f'{PRE_RESTORE}*_private.tar.gz')]
    # ... and so does an unpacked database: by hand, or left by a backup killed before v1.77.5
    for start in {prefix(), f'{site.HOME}_', PRE_RESTORE}:
        for end in ('.sqlite3', '.sqlite3-journal', '.sqlite3-wal'):
            copies += folder.glob(f'{start}*{end}')
    for copy in copies:
        if datetime.fromtimestamp(copy.stat().st_mtime, tz=timezone.get_current_timezone()) < oldest:
            copy.unlink()


def files_archive(archive: Path, arcname: str) -> Path:
    """kd1035_<time>.sqlite3.gz → kd1035_<time>_private.tar.gz (or _uploads) of the same backup"""
    return archive.with_name(f"{archive.name.removesuffix('.sqlite3.gz')}_{arcname}.tar.gz")


def restore_files(archive: Path, arcname: str) -> int:
    """Puts the files of a _private.tar.gz or _uploads.tar.gz back next to the database. They are added, nothing is
    overwritten; the daily sweep_files removes the private ones no row points to. Returns the number of files."""
    root = Path(settings.PRIVATE_MEDIA_ROOT if arcname == 'private' else settings.MEDIA_ROOT)
    root.mkdir(parents=True, exist_ok=True)
    count = 0
    with tarfile.open(archive, 'r:gz') as tar:
        for member in tar.getmembers():
            name = Path(member.name)
            if not member.isfile() or name.parts[:1] != (arcname,) or '..' in name.parts:
                continue
            target = root.joinpath(*name.parts[1:])
            if target.exists():
                continue
            target.parent.mkdir(parents=True, exist_ok=True)
            with tar.extractfile(member) as src, target.open('wb') as dst:
                shutil.copyfileobj(src, dst)
            count += 1
    return count


def restore_backup(archive: Path) -> None:
    """Replaces the live database with the content of a .sqlite3.gz backup."""
    tmp = archive.with_name(archive.name.removesuffix('.gz') + '.restore')
    try:
        with gzip.open(archive, 'rb') as src, tmp.open('wb') as dst:
            tmp.chmod(MODE)
            shutil.copyfileobj(src, dst)
        _give_up_due_messages(tmp)
        _keep_sent_reminders(tmp)
        restore_database(tmp, label=archive.name)
    finally:
        tmp.unlink(missing_ok=True)


def _give_up_due_messages(path: Path) -> None:
    """A channel message still waiting in the backup whose time has come was most likely posted after the backup – the
    running worker would post it again with @everyone. Done in the unpacked copy, before the worker can see it."""
    from .models import EventNotification  # here: backups are imported before the apps are ready in some commands

    now = timezone.now().astimezone(UTC).strftime('%Y-%m-%d %H:%M:%S')
    db = sqlite3.connect(path)
    try:
        with db:
            db.execute(
                f'UPDATE {EventNotification._meta.db_table} SET status = ?, error = ? WHERE status = ? AND send_at <= ?',
                (
                    EventNotification.Status.FAILED,
                    'Zmeškaná – obnova zo zálohy (mohla už odísť)',
                    EventNotification.Status.PENDING,
                    now,
                ),
            )
    except sqlite3.DatabaseError:
        pass  # a damaged file is refused by restore_database, a very old schema has nothing waiting
    finally:
        db.close()


def _keep_sent_reminders(path: Path) -> None:
    """The same for the bot's private messages: the log of reminders sent since the backup comes along from the live
    database, an alarm of the backup whose time has come goes (its player got it), a notice about marches still in the
    queue is given up (the superadmin can queue it again) and who was told about a new player or an approval stays told.
    Else the running worker would send them once more. Nothing to bring along (a damaged live database, an old schema) –
    the restore goes on."""
    from accounts.models import Alarm, MarchNotice, Player, SentReminder
    from accounts.notices import texts

    now = timezone.now().astimezone(UTC).strftime('%Y-%m-%d %H:%M:%S')
    given_up = texts(site.default_lang())['stuck']
    live = _connect_db()
    db = sqlite3.connect(path)
    # each on its own: one unreadable table of a damaged database does not cost the others
    readable = lambda: suppress(sqlite3.DatabaseError)  # noqa: E731
    try:
        with readable(), db:
            db.execute(f'DELETE FROM {Alarm._meta.db_table} WHERE sent_at IS NULL AND remind_at <= ?', (now,))
        with readable(), db:
            db.execute(
                f'UPDATE {MarchNotice._meta.db_table} SET state = ?, error = ? WHERE state = ?',
                (MarchNotice.State.FAILED, given_up, MarchNotice.State.PENDING),
            )
        table = Player._meta.db_table
        for column, told in (('announced', 1), ('welcome_due', 0)):
            with readable(), db:
                done = live.execute(f'SELECT id FROM {table} WHERE {column} = {told}').fetchall()
                db.executemany(f'UPDATE {table} SET {column} = {told} WHERE id = ?', done)
        with readable(), db:
            _merge_sent_log(live, db, SentReminder)
    finally:
        db.close()
        live.close()


def _merge_sent_log(live: sqlite3.Connection, db: sqlite3.Connection, model) -> None:
    """The live log of sent reminders into the backup's: only of players and events the backup knows; what it has
    already stays (one row per reminder)."""
    log = model._meta.db_table
    columns = [f.column for f in model._meta.concrete_fields if not f.primary_key]
    names = ', '.join(columns)
    rows = live.execute(f'SELECT {names} FROM {log}').fetchall()
    players = {pk for (pk,) in db.execute(f'SELECT id FROM {model.player.field.related_model._meta.db_table}')}
    events = {pk for (pk,) in db.execute(f'SELECT id FROM {model.event.field.related_model._meta.db_table}')}
    player, event = columns.index('player_id'), columns.index('event_id')
    db.executemany(
        f'INSERT OR IGNORE INTO {log} ({names}) VALUES ({", ".join("?" * len(columns))})',
        [row for row in rows if row[player] in players and row[event] in events],
    )


def _copy_into_live(source: sqlite3.Connection) -> None:
    target = _connect_db()
    try:
        source.backup(target)
    finally:
        target.close()


def restore_database(path: Path, label: str = '') -> None:
    """Replaces the live database with a plain SQLite file (checked first, copied via the backup API)."""
    source = sqlite3.connect(path)
    try:
        if source.execute('PRAGMA integrity_check').fetchone()[0] != 'ok':
            raise ValueError(f'{label or path.name} je poškodená')
        connection.close()
        try:
            _copy_into_live(source)
        except sqlite3.DatabaseError as exc:
            if not _broken(exc):  # (the source passed its check: it is the live file)
                raise
            # the live file is no whole database any more (a broken disk): SQLite writes into an empty one, same owner
            live = Path(_db_name())
            for rest in ('-wal', '-shm', '-journal'):
                live.with_name(live.name + rest).unlink(missing_ok=True)
            live.write_bytes(b'')
            _copy_into_live(source)
    finally:
        source.close()
