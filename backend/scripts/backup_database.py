"""Create a verified SQLite snapshot without stopping the application."""
from __future__ import annotations

import argparse
from contextlib import closing
import os
from pathlib import Path
import sqlite3
import tempfile


def backup_database(source: Path, destination: Path) -> None:
    source = source.resolve(strict=True)
    destination = destination.absolute()
    if destination.exists():
        raise FileExistsError(f'Backup already exists: {destination}')
    # Stage beside the destination, then publish without replacing any file.
    fd, staged_name = tempfile.mkstemp(prefix='.selfeng-backup-', dir=destination.parent)
    os.close(fd)
    staged = Path(staged_name)
    try:
        with closing(sqlite3.connect(source.as_uri() + '?mode=ro', uri=True)) as original:
            with closing(sqlite3.connect(staged)) as snapshot:
                original.backup(snapshot, pages=256)
                snapshot.execute('PRAGMA journal_mode=DELETE')
                checks = snapshot.execute('PRAGMA quick_check').fetchall()
                if checks != [('ok',)]:
                    raise RuntimeError('SQLite backup integrity check failed')
        os.link(staged, destination)
    finally:
        staged.unlink(missing_ok=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('destination', type=Path)
    args = parser.parse_args()
    backup_database(args.source, args.destination)
    print(f'Verified backup created: {args.destination}')
