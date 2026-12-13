"""Firebase Admin initialization and Firebase ID-token verification."""

from typing import Any, Dict


def get_firebase_app():
    import firebase_admin

    try:
        return firebase_admin.get_app()
    except ValueError:
        return firebase_admin.initialize_app()


def verify_bearer_token(token: str) -> Dict[str, Any]:
    from firebase_admin import auth

    decoded = auth.verify_id_token(token, app=get_firebase_app())
    uid = decoded.get("uid")
    if not uid:
        raise ValueError("Firebase token has no user ID")
    return decoded
