from __future__ import annotations

from typing import Tuple

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import User, UserProfile
from app.routers.deps import get_current_user_and_profile
from app.schemas import ProfileResponse, ProfileUpdateRequest
from app.services.auth_service import build_profile_response, update_profile
from app.services.preference_service import get_user_preference_summary

router = APIRouter(prefix="/api/profile", tags=["profile"])


@router.get("", response_model=ProfileResponse)
def get_profile(auth: Tuple[User, UserProfile] = Depends(get_current_user_and_profile)) -> ProfileResponse:
    user, profile = auth
    return build_profile_response(user, profile)


@router.put("", response_model=ProfileResponse)
def put_profile(
    payload: ProfileUpdateRequest,
    auth: Tuple[User, UserProfile] = Depends(get_current_user_and_profile),
    db: Session = Depends(get_db),
) -> ProfileResponse:
    user, profile = auth
    return update_profile(db, user, profile, payload)


@router.get("/preferences")
def get_preferences(
    auth: Tuple[User, UserProfile] = Depends(get_current_user_and_profile),
    db: Session = Depends(get_db),
) -> dict:
    user, _ = auth
    return get_user_preference_summary(db, user.id)
