from __future__ import annotations

from typing import Optional, Tuple

from fastapi import Depends, Header, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import User, UserProfile
from app.services.auth_service import authenticate_bearer_token


def extract_bearer_token(authorization: Optional[str]) -> Optional[str]:
    if not authorization:
        return None
    parts = authorization.strip().split(" ", 1)
    if len(parts) == 2 and parts[0].lower() == "bearer" and parts[1].strip():
        return parts[1].strip()
    return None


def get_current_user_and_profile(
    authorization: Optional[str] = Header(default=None),
    token_query: Optional[str] = Query(default=None, alias="token"),
    db: Session = Depends(get_db),
) -> Tuple[User, UserProfile]:
    raw_token = extract_bearer_token(authorization) or (token_query.strip() if token_query else None)
    if not raw_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"error": "UNAUTHORIZED", "message": "Missing bearer token."},
            headers={"WWW-Authenticate": "Bearer"},
        )
    auth = authenticate_bearer_token(db, raw_token)
    if not auth:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"error": "INVALID_TOKEN", "message": "Token is invalid, expired, or revoked."},
            headers={"WWW-Authenticate": "Bearer"},
        )
    return auth


def get_optional_user_and_profile(
    authorization: Optional[str] = Header(default=None),
    db: Session = Depends(get_db),
) -> Optional[Tuple[User, UserProfile]]:
    raw_token = extract_bearer_token(authorization)
    if not raw_token:
        return None
    return authenticate_bearer_token(db, raw_token)


def get_raw_bearer_token(authorization: Optional[str] = Header(default=None)) -> str:
    raw = extract_bearer_token(authorization)
    if not raw:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"error": "UNAUTHORIZED", "message": "Missing bearer token."},
        )
    return raw
