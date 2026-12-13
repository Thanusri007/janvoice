"""Request-scoped identity used to enforce record ownership in storage."""

from contextvars import ContextVar, Token
from typing import Optional

_user_id: ContextVar[Optional[str]] = ContextVar("janvoice_user_id", default=None)
_user_email: ContextVar[Optional[str]] = ContextVar("janvoice_user_email", default=None)


def set_current_user_id(user_id: str) -> Token[Optional[str]]:
    return _user_id.set(user_id)


def reset_current_user_id(token: Token[Optional[str]]) -> None:
    _user_id.reset(token)


def get_current_user_id() -> Optional[str]:
    return _user_id.get()

def set_current_user_email(email: Optional[str]) -> Token[Optional[str]]:
    return _user_email.set(email)

def reset_current_user_email(token: Token[Optional[str]]) -> None:
    _user_email.reset(token)

def get_current_user_email() -> Optional[str]:
    return _user_email.get()
