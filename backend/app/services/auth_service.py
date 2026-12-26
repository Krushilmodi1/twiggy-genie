from __future__ import annotations

import uuid
from datetime import datetime, timedelta, timezone
from typing import Optional, Tuple

from sqlalchemy.orm import Session

from app.config import get_settings
from app.constants import (
    CITY_DEFAULT_COORDS,
    normalize_allergen_list,
    normalize_city,
    paise_to_rupees,
    rupees_to_paise,
)
from app.models import AuthToken, Cart, User, UserProfile
from app.schemas import EvalTokenRequest, ProfileResponse, ProfileUpdateRequest, RegisterRequest
from app.security import (
    create_access_jwt,
    decode_access_jwt,
    generate_opaque_token,
    hash_password,
    hash_token,
    verify_password,
)


def _ensure_aware(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def build_profile_response(user: User, profile: UserProfile) -> ProfileResponse:
    return ProfileResponse(
        user_id=user.id,
        name=user.name,
        email=user.email,
        address=profile.address,
        city=profile.city,
        lat=profile.lat,
        lng=profile.lng,
        diet=profile.diet,
        allergens=profile.allergens or [],
        default_budget=paise_to_rupees(profile.default_budget_paise),
        created_at=user.created_at,
    )


def register_user(db: Session, payload: RegisterRequest) -> Tuple[User, UserProfile, str]:
    email_norm = payload.email.strip().lower()
    existing = db.query(User).filter(User.email == email_norm).first()
    if existing:
        raise ValueError("An account with this email already exists.")

    user_id = f"usr_{uuid.uuid4().hex[:16]}"
    city = normalize_city(payload.city)
    coords = CITY_DEFAULT_COORDS.get(city.lower())

    user = User(
        id=user_id,
        email=email_norm,
        name=payload.name.strip(),
        password_hash=hash_password(payload.password),
        is_eval=False,
    )
    profile = UserProfile(
        user_id=user_id,
        address=payload.address.strip() or f"{city} City Center",
        city=city,
        lat=coords[0] if coords else None,
        lng=coords[1] if coords else None,
        diet=payload.diet,
        allergens=normalize_allergen_list(payload.allergens),
        default_budget_paise=rupees_to_paise(payload.default_budget),
    )
    cart = Cart(id=f"crt_{uuid.uuid4().hex[:16]}", user_id=user_id)

    db.add(user)
    db.add(profile)
    db.add(cart)
    db.flush()

    token = issue_jwt_token(db, user_id)
    db.commit()
    db.refresh(user)
    db.refresh(profile)
    return user, profile, token


def login_user(db: Session, email: str, password: str) -> Tuple[User, UserProfile, str]:
    email_norm = email.strip().lower()
    user = db.query(User).filter(User.email == email_norm).first()
    if not user or not verify_password(password, user.password_hash):
        raise ValueError("Invalid email or password.")
    profile = db.query(UserProfile).filter(UserProfile.user_id == user.id).first()
    if not profile:
        raise ValueError("User profile is missing.")

    token = issue_jwt_token(db, user.id)
    db.commit()
    return user, profile, token


def create_eval_user_and_token(db: Session, payload: EvalTokenRequest) -> str:
    """
    Create a brand-new isolated evaluation user + profile + unique secure bearer token.
    Never reuses any existing user or token.
    """
    settings = get_settings()
    uid = uuid.uuid4().hex[:16]
    user_id = f"eval_{uid}"
    city = normalize_city(payload.city)
    coords = CITY_DEFAULT_COORDS.get(city.lower())

    user = User(
        id=user_id,
        email=f"eval-{uid}@twiggy-eval.local",
        name=f"Eval User {uid[:6]}",
        password_hash=hash_password(generate_opaque_token("pwd")),
        is_eval=True,
    )
    profile = UserProfile(
        user_id=user_id,
        address=f"Evaluation Address, {city}",
        city=city,
        lat=coords[0] if coords else None,
        lng=coords[1] if coords else None,
        diet=payload.diet,
        allergens=normalize_allergen_list(payload.allergens),
        default_budget_paise=rupees_to_paise(payload.budget),
    )
    cart = Cart(id=f"crt_{uuid.uuid4().hex[:16]}", user_id=user_id)

    raw_token = generate_opaque_token("twg_eval")
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=settings.eval_token_expire_minutes)
    auth_token = AuthToken(
        id=f"tok_{uuid.uuid4().hex[:16]}",
        user_id=user_id,
        token_hash=hash_token(raw_token),
        token_type="eval",
        expires_at=expires_at,
    )

    db.add(user)
    db.add(profile)
    db.add(cart)
    db.flush()
    db.add(auth_token)
    db.commit()
    return raw_token


def issue_jwt_token(db: Session, user_id: str) -> str:
    jti = f"jti_{uuid.uuid4().hex[:16]}"
    token, expires_at = create_access_jwt(user_id=user_id, jti=jti)
    auth_token = AuthToken(
        id=jti,
        user_id=user_id,
        token_hash=hash_token(token),
        token_type="jwt",
        expires_at=expires_at,
    )
    db.add(auth_token)
    return token


def revoke_token(db: Session, raw_token: str) -> None:
    th = hash_token(raw_token)
    rec = db.query(AuthToken).filter(AuthToken.token_hash == th).first()
    if rec and rec.revoked_at is None:
        rec.revoked_at = datetime.now(timezone.utc)
        db.commit()


def authenticate_bearer_token(db: Session, raw_token: str) -> Optional[Tuple[User, UserProfile]]:
    if not raw_token:
        return None
    now = datetime.now(timezone.utc)
    th = hash_token(raw_token)

    rec = db.query(AuthToken).filter(AuthToken.token_hash == th).first()
    if not rec:
        return None
    if rec.revoked_at is not None:
        return None
    if _ensure_aware(rec.expires_at) <= now:
        return None

    # Additional signature verification for JWT tokens
    if rec.token_type == "jwt":
        decoded = decode_access_jwt(raw_token)
        if not decoded or decoded.get("sub") != rec.user_id:
            return None

    user = db.query(User).filter(User.id == rec.user_id).first()
    profile = db.query(UserProfile).filter(UserProfile.user_id == rec.user_id).first()
    if not user or not profile:
        return None
    return user, profile


def update_profile(db: Session, user: User, profile: UserProfile, payload: ProfileUpdateRequest) -> ProfileResponse:
    if payload.name is not None:
        user.name = payload.name.strip()
    if payload.address is not None:
        profile.address = payload.address.strip()
    if payload.city is not None:
        city = normalize_city(payload.city)
        profile.city = city
        if payload.lat is None and payload.lng is None:
            coords = CITY_DEFAULT_COORDS.get(city.lower())
            if coords:
                profile.lat, profile.lng = coords
    if payload.lat is not None:
        profile.lat = payload.lat
    if payload.lng is not None:
        profile.lng = payload.lng
    if payload.diet is not None:
        profile.diet = payload.diet
    if payload.allergens is not None:
        profile.allergens = normalize_allergen_list(payload.allergens)
    if payload.default_budget is not None:
        profile.default_budget_paise = rupees_to_paise(payload.default_budget)

    db.commit()
    db.refresh(user)
    db.refresh(profile)
    return build_profile_response(user, profile)
