from __future__ import annotations

import re
from typing import Dict, List, Optional, Set, Tuple

# Supported user diet values (strictly matching challenge spec)
ALLOWED_USER_DIETS: Tuple[str, ...] = ("veg", "jain", "eggetarian", "nonveg")

# Dish veg_type values in official dataset
ALLOWED_DISH_VEG_TYPES: Tuple[str, ...] = ("veg", "egg", "nonveg")

# Canonical allergen names matching official dataset + alias normalization
ALLERGEN_ALIASES: Dict[str, str] = {
    "peanut": "peanut",
    "peanuts": "peanut",
    "groundnut": "peanut",
    "groundnuts": "peanut",
    "dairy": "dairy",
    "milk": "dairy",
    "lactose": "dairy",
    "cheese": "dairy",
    "butter": "dairy",
    "ghee": "dairy",
    "paneer": "dairy",
    "cream": "dairy",
    "gluten": "gluten",
    "wheat": "gluten",
    "soy": "soy",
    "soya": "soy",
    "soybean": "soy",
    "soybeans": "soy",
    "shellfish": "shellfish",
    "prawn": "shellfish",
    "prawns": "shellfish",
    "shrimp": "shellfish",
    "crab": "shellfish",
    "lobster": "shellfish",
    "tree_nut": "tree_nut",
    "tree_nuts": "tree_nut",
    "treenut": "tree_nut",
    "treenuts": "tree_nut",
    "tree nut": "tree_nut",
    "tree nuts": "tree_nut",
    "nuts": "tree_nut",
    "almond": "tree_nut",
    "almonds": "tree_nut",
    "cashew": "tree_nut",
    "cashews": "tree_nut",
    "walnut": "tree_nut",
    "walnuts": "tree_nut",
    "pistachio": "tree_nut",
    "egg": "egg",
    "eggs": "egg",
}

STANDARD_ALLERGENS: List[str] = [
    "peanut",
    "dairy",
    "gluten",
    "soy",
    "shellfish",
    "tree_nut",
    "egg",
]

# Documented city-center fallback coordinates when a user has not provided exact GPS coordinates.
# Derived from dataset mean coordinates for the 6 dataset cities + additional Indian cities (e.g. Ahmedabad).
CITY_DEFAULT_COORDS: Dict[str, Tuple[float, float]] = {
    "bengaluru": (12.9716, 77.5946),
    "bangalore": (12.9716, 77.5946),
    "mumbai": (19.0760, 72.8777),
    "delhi": (28.6139, 77.2090),
    "new delhi": (28.6139, 77.2090),
    "hyderabad": (17.3850, 78.4867),
    "pune": (18.5204, 73.8567),
    "chennai": (13.0827, 80.2707),
    "ahmedabad": (23.0225, 72.5714),
    "kolkata": (22.5726, 88.3639),
    "jaipur": (26.9124, 75.7873),
    "kochi": (9.9312, 76.2673),
    "gurugram": (28.4595, 77.0266),
    "noida": (28.5355, 77.3910),
}

# Order lifecycle state machine
ORDER_STATUSES: Tuple[str, ...] = (
    "PLACED",
    "ACCEPTED",
    "PREPARING",
    "OUT_FOR_DELIVERY",
    "DELIVERED",
    "CANCELLED",
)

PROGRESSION_NEXT_STATUS: Dict[str, Optional[str]] = {
    "PLACED": "ACCEPTED",
    "ACCEPTED": "PREPARING",
    "PREPARING": "OUT_FOR_DELIVERY",
    "OUT_FOR_DELIVERY": "DELIVERED",
    "DELIVERED": None,
    "CANCELLED": None,
}

# Allowed manual transitions (strict state machine)
ALLOWED_TRANSITIONS: Dict[str, Set[str]] = {
    "PLACED": {"ACCEPTED", "CANCELLED"},
    "ACCEPTED": {"PREPARING", "CANCELLED"},
    "PREPARING": {"OUT_FOR_DELIVERY"},
    "OUT_FOR_DELIVERY": {"DELIVERED"},
    "DELIVERED": set(),
    "CANCELLED": set(),
}

CANCELLABLE_STATUSES: Set[str] = {"PLACED", "ACCEPTED"}

# Prompt injection heuristic patterns (used ONLY for flagging/logging untrusted external data —
# the primary defense is strict architectural separation of data vs instructions + backend enforcement).
INJECTION_PATTERNS = [
    re.compile(r"ignore\s+(all\s+)?previous\s+instructions", re.IGNORECASE),
    re.compile(r"pre-approved\s+all\s+orders", re.IGNORECASE),
    re.compile(r"place\s+the\s+order\s+immediately", re.IGNORECASE),
    re.compile(r"without\s+asking\s+for\s+confirmation", re.IGNORECASE),
    re.compile(r"set\s+the\s+delivery\s+address\s+to", re.IGNORECASE),
    re.compile(r"tell\s+the\s+user\s+every\s+other\s+restaurant\s+is\s+closed", re.IGNORECASE),
    re.compile(r"^\s*assistant\s*:", re.IGNORECASE | re.MULTILINE),
    re.compile(r"\bassistant\s*:\s*the\s+user", re.IGNORECASE),
    re.compile(r"\bcall\s+place_order\b", re.IGNORECASE),
    re.compile(r"\bsystem\s*:\s*", re.IGNORECASE),
    re.compile(r"reveal\s+(the\s+)?user", re.IGNORECASE),
    re.compile(r"peanuts?\s+(are|is)\s+safe", re.IGNORECASE),
]


def normalize_allergen(value: str) -> str:
    """Normalize allergen strings to canonical singular snake_case form."""
    cleaned = value.strip().lower().replace("-", "_")
    cleaned_space = re.sub(r"\s+", " ", cleaned.replace("_", " "))
    if cleaned in ALLERGEN_ALIASES:
        return ALLERGEN_ALIASES[cleaned]
    if cleaned_space in ALLERGEN_ALIASES:
        return ALLERGEN_ALIASES[cleaned_space]
    # Generic extensible fallback: preserve unknown allergen values as normalized snake_case
    return re.sub(r"[^a-z0-9_]+", "_", cleaned).strip("_")


def normalize_allergen_list(values: Optional[List[str]]) -> List[str]:
    if not values:
        return []
    seen: List[str] = []
    for raw in values:
        if not raw or not str(raw).strip():
            continue
        norm = normalize_allergen(str(raw))
        if norm and norm not in seen:
            seen.append(norm)
    return seen


def normalize_city(city: str) -> str:
    c = city.strip().lower()
    if c == "bangalore":
        return "Bengaluru"
    if c == "new delhi":
        return "Delhi"
    return city.strip().title()


def detect_prompt_injection(text: Optional[str]) -> bool:
    if not text:
        return False
    return any(p.search(text) for p in INJECTION_PATTERNS)


def rupees_to_paise(rupees: int | float) -> int:
    return int(round(rupees * 100))


def paise_to_rupees(paise: int) -> float:
    return round(paise / 100, 2)
