"""Small shared helpers: IST conversion and Indian-style number formatting."""

from __future__ import annotations

import math
from datetime import datetime, timedelta, timezone

IST = timezone(timedelta(hours=5, minutes=30), name="IST")


def to_ist(ts: datetime) -> datetime:
    """Convert an aware datetime to India Standard Time (UTC+05:30)."""
    return ts.astimezone(IST)


def ist_decimal_hour(ts: datetime) -> float:
    """IST time of day as a decimal hour in [0, 24)."""
    local = to_ist(ts)
    return local.hour + local.minute / 60.0 + local.second / 3600.0 + local.microsecond / 3.6e9


def format_hour(decimal_hour: float) -> str:
    """Format a decimal hour as HH:MM (24-hour clock), e.g. 2.25 -> '02:15'."""
    total_minutes = int(math.floor(decimal_hour * 60.0 + 1e-9)) % (24 * 60)
    return f"{total_minutes // 60:02d}:{total_minutes % 60:02d}"


def group_indian(whole: int) -> str:
    """Group digits the Indian way: 1250000 -> '12,50,000'."""
    digits = str(abs(whole))
    if len(digits) <= 3:
        grouped = digits
    else:
        head, tail = digits[:-3], digits[-3:]
        parts: list[str] = []
        while len(head) > 2:
            parts.insert(0, head[-2:])
            head = head[:-2]
        if head:
            parts.insert(0, head)
        grouped = ",".join([*parts, tail])
    return f"-{grouped}" if whole < 0 else grouped


def format_inr(paise: int) -> str:
    """Format integer paise as rupees with Indian grouping: 12500000 -> '₹1,25,000'."""
    rupees, remainder = divmod(int(paise), 100)
    text = f"₹{group_indian(rupees)}"
    return f"{text}.{remainder:02d}" if remainder else text


def format_rupees(rupees: float) -> str:
    """Format a (possibly fractional) rupee value, rounded to the nearest rupee."""
    return f"₹{group_indian(int(round(rupees)))}"


def share_text(numerator: int, denominator: int, threshold_pct: int | None = None) -> str:
    """Describe numerator/denominator as a percentage without overstating it.

    The value is floored to one decimal place. When ``threshold_pct`` is given
    and the true share is strictly above it but floors to exactly the threshold
    (e.g. 50.0001%), the text reads "just over 50%" so the message never
    contradicts a strict "> threshold" rule.
    """
    if denominator <= 0:
        raise ValueError("denominator must be positive")
    tenths = (numerator * 1000) // denominator
    if (
        threshold_pct is not None
        and tenths == threshold_pct * 10
        and numerator * 100 > threshold_pct * denominator
    ):
        return f"just over {threshold_pct}%"
    return f"{tenths // 10}%" if tenths % 10 == 0 else f"{tenths / 10:.1f}%"


def plural(count: int, singular: str, plural_form: str | None = None) -> str:
    word = singular if count == 1 else (plural_form or f"{singular}s")
    return f"{count} {word}"
