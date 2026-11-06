"""Local-only credential setup for an existing learner (never exposed by HTTP).

Usage: python -m account_setup --list
       python -m account_setup --user-id 1 --username doniyor
"""
import argparse
import asyncio
import getpass

from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError

from database import SessionLocal, init_db, dispose_db
from models import AuthSession, User
from routers.auth import Credentials, hash_password


async def configure(user_id: int, username: str, password: str):
    # Validate and normalize with exactly the same rules as registration.
    credentials = Credentials(username=username, password=password)
    async with SessionLocal() as session:
        user = await session.get(User, user_id)
        if user is None:
            raise ValueError('Learner ID does not exist.')
        user.username = credentials.username
        user.password_hash = await asyncio.to_thread(hash_password, credentials.password)
        await session.execute(delete(AuthSession).where(AuthSession.user_id == user_id))
        try:
            await session.commit()
        except IntegrityError:
            await session.rollback()
            raise ValueError('This username already belongs to another account.') from None
        return user.name


async def run(args):
    await init_db()
    try:
        if args.list:
            async with SessionLocal() as session:
                for user in (await session.scalars(select(User).order_by(User.id))).all():
                    print(f'{user.id}: {user.name} — {user.username or "no login yet"}')
            return
        password = getpass.getpass('New password (at least 10 characters): ')
        if password != getpass.getpass('Repeat password: '):
            raise ValueError('Passwords do not match.')
        name = await configure(args.user_id, args.username, password)
        print(f'Login configured for {name}. Learning history preserved; previous sessions revoked.')
    finally:
        await dispose_db()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--list', action='store_true')
    parser.add_argument('--user-id', type=int)
    parser.add_argument('--username')
    args = parser.parse_args()
    if not args.list and (args.user_id is None or not args.username):
        parser.error('Use --list or supply --user-id and --username.')
    try:
        asyncio.run(run(args))
    except ValueError as error:
        parser.exit(1, f'{error}\n')
