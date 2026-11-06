"""The same study day must drive daily assignments and vocabulary reviews."""
import datetime as dt
from zoneinfo import ZoneInfo

STUDY_TIMEZONE = ZoneInfo('Asia/Tashkent')


def study_day(now: dt.datetime | None = None) -> dt.date:
    return (now or dt.datetime.now(dt.timezone.utc)).astimezone(STUDY_TIMEZONE).date()
