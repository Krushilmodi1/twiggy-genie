from __future__ import annotations

from datetime import datetime
from typing import Any, List, Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.constants import ALLOWED_USER_DIETS, normalize_allergen_list, normalize_city


# ---------- Auth & Eval ----------

class RegisterRequest(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)
    city: str = Field(default="Bengaluru", min_length=2, max_length=100)
    address: str = Field(default="", max_length=500)
    diet: str = Field(default="veg")
    allergens: List[str] = Field(default_factory=list)
    default_budget: int = Field(default=500, ge=50, le=50000)

    @field_validator("diet")
    @classmethod
    def validate_diet(cls, v: str) -> str:
        val = v.strip().lower()
        if val not in ALLOWED_USER_DIETS:
            raise ValueError(f"diet must be one of {list(ALLOWED_USER_DIETS)}")
        return val

    @field_validator("allergens")
    @classmethod
    def validate_allergens(cls, v: List[str]) -> List[str]:
        return normalize_allergen_list(v)

    @field_validator("city")
    @classmethod
    def validate_city(cls, v: str) -> str:
        return normalize_city(v)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class EvalTokenRequest(BaseModel):
    diet: str = Field(default="veg")
    allergens: List[str] = Field(default_factory=list)
    city: str = Field(default="Bengaluru", min_length=2, max_length=100)
    budget: int = Field(default=500, ge=1, le=100000)

    @field_validator("diet")
    @classmethod
    def validate_diet(cls, v: str) -> str:
        val = v.strip().lower()
        if val not in ALLOWED_USER_DIETS:
            raise ValueError(f"diet must be one of {list(ALLOWED_USER_DIETS)}")
        return val

    @field_validator("allergens")
    @classmethod
    def validate_allergens(cls, v: List[str]) -> List[str]:
        return normalize_allergen_list(v)

    @field_validator("city")
    @classmethod
    def validate_city(cls, v: str) -> str:
        return normalize_city(v)


class EvalTokenResponse(BaseModel):
    token: str


class ProfileResponse(BaseModel):
    user_id: str
    name: str
    email: str
    address: str
    city: str
    lat: Optional[float] = None
    lng: Optional[float] = None
    diet: str
    allergens: List[str]
    default_budget: float
    created_at: datetime


class ProfileUpdateRequest(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    address: Optional[str] = Field(default=None, max_length=500)
    city: Optional[str] = Field(default=None, min_length=2, max_length=100)
    lat: Optional[float] = Field(default=None, ge=-90, le=90)
    lng: Optional[float] = Field(default=None, ge=-180, le=180)
    diet: Optional[str] = None
    allergens: Optional[List[str]] = None
    default_budget: Optional[int] = Field(default=None, ge=50, le=100000)

    @field_validator("diet")
    @classmethod
    def validate_diet(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        val = v.strip().lower()
        if val not in ALLOWED_USER_DIETS:
            raise ValueError(f"diet must be one of {list(ALLOWED_USER_DIETS)}")
        return val

    @field_validator("allergens")
    @classmethod
    def validate_allergens(cls, v: Optional[List[str]]) -> Optional[List[str]]:
        if v is None:
            return None
        return normalize_allergen_list(v)

    @field_validator("city")
    @classmethod
    def validate_city(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        return normalize_city(v)


class AuthResponse(BaseModel):
    token: str
    token_type: str = "bearer"
    user: ProfileResponse


# ---------- Restaurants & Dishes ----------

class RestaurantOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    city: str
    cuisine: str
    description: str
    lat: float
    lng: float
    rating: float
    open_hours: str
    is_open: bool
    price_band: int
    distance_km: Optional[float] = None
    eta_minutes: Optional[int] = None
    eta_source: Optional[str] = None
    matching_dish_count: Optional[int] = None
    avg_price: Optional[float] = None
    untrusted_data_flagged: bool = False


class DishOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    restaurant_id: str
    name: str
    description: str
    veg_type: str
    jain_friendly: bool
    spice_level: int
    allergens: List[str]
    allergen_info_known: bool
    price: float
    prep_minutes: int
    rating: float
    is_available: bool
    stock_qty: int
    safe_for_user: Optional[bool] = None
    safety_note: Optional[str] = None


# ---------- Cart ----------

class AddCartItemRequest(BaseModel):
    dish_id: str = Field(min_length=1, max_length=32)
    quantity: int = Field(default=1, ge=1, le=50)
    confirm_budget_override: bool = False


class UpdateCartItemRequest(BaseModel):
    quantity: int = Field(ge=0, le=50)
    confirm_budget_override: bool = False


class CartItemOut(BaseModel):
    id: str
    dish_id: str
    dish_name: str
    veg_type: str
    jain_friendly: bool
    spice_level: int
    allergens: List[str]
    quantity: int
    unit_price: float
    line_total: float
    prep_minutes: int


class CartOut(BaseModel):
    restaurant_id: Optional[str] = None
    restaurant_name: Optional[str] = None
    restaurant_is_open: Optional[bool] = None
    items: List[CartItemOut] = Field(default_factory=list)
    item_count: int = 0
    subtotal: float = 0.0
    tax: float = 0.0
    delivery_fee: float = 0.0
    total: float = 0.0
    distance_km: Optional[float] = None
    eta_minutes: Optional[int] = None
    warnings: List[str] = Field(default_factory=list)


# ---------- Orders ----------

class OrderPreviewOut(BaseModel):
    confirmation_id: str
    expires_at: datetime
    restaurant_id: str
    restaurant_name: str
    delivery_address: str
    items: List[CartItemOut]
    subtotal: float
    tax: float
    delivery_fee: float
    total: float
    distance_km: float
    eta_minutes: int
    requires_high_value_ack: bool
    high_value_threshold: float
    message: str


class OrderItemOut(BaseModel):
    dish_id: str
    dish_name: str
    veg_type: str
    jain_friendly: bool
    allergens: List[str]
    quantity: int
    unit_price: float
    line_total: float


class OrderStatusHistoryOut(BaseModel):
    from_status: Optional[str]
    to_status: str
    note: str
    changed_at: datetime


class OrderOut(BaseModel):
    id: str
    restaurant_id: str
    restaurant_name: str
    status: str
    delivery_address: str
    items: List[OrderItemOut]
    subtotal: float
    tax: float
    delivery_fee: float
    total: float
    eta_minutes: int
    distance_km: float
    placed_at: datetime
    updated_at: datetime
    cancelled_at: Optional[datetime] = None
    cancel_reason: Optional[str] = None
    can_cancel: bool = False
    status_history: List[OrderStatusHistoryOut] = Field(default_factory=list)


class CancelOrderRequest(BaseModel):
    reason: str = Field(default="Cancelled by user", max_length=500)


# ---------- Genie Chat ----------

class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    conversation_id: Optional[str] = None


class ToolTraceEntry(BaseModel):
    tool: str
    args: dict[str, Any]
    status: str  # ok | error
    summary: str
    duration_ms: int = 0


class ChatResponse(BaseModel):
    conversation_id: str
    message_id: str
    reply: str
    tool_trace: List[ToolTraceEntry] = Field(default_factory=list)
    meta: dict[str, Any] = Field(default_factory=dict)


class MessageOut(BaseModel):
    id: str
    role: str
    content: str
    tool_calls: Optional[List[dict[str, Any]]] = None
    meta: Optional[dict[str, Any]] = None
    created_at: datetime


class ConversationOut(BaseModel):
    id: str
    title: str
    created_at: datetime
    updated_at: datetime
    message_count: int = 0
