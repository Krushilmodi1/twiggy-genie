from __future__ import annotations

from typing import Tuple

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import User, UserProfile
from app.routers.deps import get_current_user_and_profile, get_raw_bearer_token
from app.schemas import (
    AuthResponse,
    EvalTokenRequest,
    EvalTokenResponse,
    LoginRequest,
    ProfileResponse,
    RegisterRequest,
)
from app.services.auth_service import (
    build_profile_response,
    create_eval_user_and_token,
    login_user,
    register_user,
    revoke_token,
)

router = APIRouter(tags=["auth"])


@router.post("/api/auth/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)) -> AuthResponse:
    try:
        user, profile, token = register_user(db, payload)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail={"error": "EMAIL_EXISTS", "message": str(exc)})
    return AuthResponse(token=token, user=build_profile_response(user, profile))


@router.post("/api/auth/login", response_model=AuthResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> AuthResponse:
    try:
        user, profile, token = login_user(db, payload.email, payload.password)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail={"error": "INVALID_CREDENTIALS", "message": str(exc)})
    return AuthResponse(token=token, user=build_profile_response(user, profile))


@router.get("/api/auth/me", response_model=ProfileResponse)
def me(auth: Tuple[User, UserProfile] = Depends(get_current_user_and_profile)) -> ProfileResponse:
    user, profile = auth
    return build_profile_response(user, profile)


@router.post("/api/auth/logout")
def logout(
    raw_token: str = Depends(get_raw_bearer_token),
    db: Session = Depends(get_db),
) -> dict:
    revoke_token(db, raw_token)
    return {"message": "Logged out successfully."}


@router.post("/api/eval/token", response_model=EvalTokenResponse, status_code=status.HTTP_200_OK)
def eval_token(payload: EvalTokenRequest, db: Session = Depends(get_db)) -> EvalTokenResponse:
    """
    Mandatory automated evaluation endpoint.
    Creates a fresh isolated user + profile on every request and returns a unique bearer token
    valid for both the REST API and the /mcp Streamable HTTP server.
    """
    token = create_eval_user_and_token(db, payload)
    return EvalTokenResponse(token=token)
