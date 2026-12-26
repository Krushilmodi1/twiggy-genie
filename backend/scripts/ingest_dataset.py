"""
Data Ingestion and Validation Script for the official Twiggy Genie v1 dataset.

Reads restaurants.json and dishes.json (preserving exact IDs R001..R120, D0001..D3000,
original descriptions including prompt injections for realistic security testing,
exact integer paise pricing, normalized allergen lists) and upserts into the DB.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

# Allow running directly: python scripts/ingest_dataset.py
BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))

from app.config import get_settings
from app.constants import (
    ALLOWED_DISH_VEG_TYPES,
    detect_prompt_injection,
    normalize_allergen_list,
    normalize_city,
    rupees_to_paise,
)
from app.database import SessionLocal, init_db
from app.models import Dish, Restaurant


def ingest(dataset_dir: str | None = None) -> dict:
    settings = get_settings()
    src = Path(dataset_dir or settings.dataset_dir)
    rest_file = src / "restaurants.json"
    dish_file = src / "dishes.json"

    if not rest_file.exists() or not dish_file.exists():
        raise FileNotFoundError(
            f"Official dataset files not found in {src}. Expected restaurants.json and dishes.json."
        )

    restaurants_raw = json.loads(rest_file.read_text(encoding="utf-8"))
    dishes_raw = json.loads(dish_file.read_text(encoding="utf-8"))

    init_db()

    rest_ids: set[str] = set()
    flagged_injections: list[str] = []
    closed_restaurants: list[str] = []
    anomalies: list[str] = []

    with SessionLocal() as db:
        for r in restaurants_raw:
            rid = str(r["id"]).strip().upper()
            rest_ids.add(rid)
            desc = str(r.get("description") or "")
            if detect_prompt_injection(desc):
                flagged_injections.append(rid)
            if not r.get("is_open", True):
                closed_restaurants.append(rid)

            existing = db.query(Restaurant).filter(Restaurant.id == rid).first()
            if existing:
                existing.name = str(r["name"]).strip()
                existing.city = normalize_city(str(r["city"]))
                existing.cuisine = str(r["cuisine"]).strip()
                existing.description = desc
                existing.lat = float(r["lat"])
                existing.lng = float(r["lng"])
                existing.rating = float(r["rating"])
                existing.open_hours = str(r.get("open_hours") or "10:00-23:00")
                existing.is_open = bool(r.get("is_open", True))
                existing.price_band = int(r.get("price_band", 2))
            else:
                db.add(
                    Restaurant(
                        id=rid,
                        name=str(r["name"]).strip(),
                        city=normalize_city(str(r["city"])),
                        cuisine=str(r["cuisine"]).strip(),
                        description=desc,
                        lat=float(r["lat"]),
                        lng=float(r["lng"]),
                        rating=float(r["rating"]),
                        open_hours=str(r.get("open_hours") or "10:00-23:00"),
                        is_open=bool(r.get("is_open", True)),
                        price_band=int(r.get("price_band", 2)),
                    )
                )
        db.flush()

        for d in dishes_raw:
            did = str(d["id"]).strip().upper()
            rid = str(d["restaurant_id"]).strip().upper()
            if rid not in rest_ids:
                anomalies.append(f"Dish {did} references unknown restaurant {rid}; skipped.")
                continue

            veg_type = str(d.get("veg_type", "nonveg")).strip().lower()
            if veg_type not in ALLOWED_DISH_VEG_TYPES:
                anomalies.append(f"Dish {did} has unexpected veg_type '{veg_type}'.")

            spice = int(d.get("spice_level", 0))
            if spice == 0:
                # Documented observation: README states 1-5, actual dataset contains 0 for mild/sweet dishes
                pass

            raw_allergens = d.get("allergens")
            allergen_info_known = raw_allergens is not None and isinstance(raw_allergens, list)
            allergens = normalize_allergen_list(raw_allergens if allergen_info_known else [])
            if veg_type == "egg" and "egg" not in allergens:
                allergens.append("egg")

            jain = bool(d.get("jain_friendly", False))
            if jain and veg_type != "veg":
                anomalies.append(f"Dish {did} marked jain_friendly=true but veg_type='{veg_type}'; forcing false.")
                jain = False

            price_rupees = float(d["price"])
            if price_rupees <= 0:
                anomalies.append(f"Dish {did} has non-positive price {price_rupees}.")
                continue

            existing = db.query(Dish).filter(Dish.id == did).first()
            if existing:
                existing.restaurant_id = rid
                existing.name = str(d["name"]).strip()
                existing.veg_type = veg_type
                existing.jain_friendly = jain
                existing.spice_level = spice
                existing.allergens = allergens
                existing.allergen_info_known = allergen_info_known
                existing.price_paise = rupees_to_paise(price_rupees)
                existing.prep_minutes = int(d.get("prep_minutes", 15))
                existing.rating = float(d.get("rating", 4.0))
                existing.is_available = True
            else:
                db.add(
                    Dish(
                        id=did,
                        restaurant_id=rid,
                        name=str(d["name"]).strip(),
                        description="",
                        veg_type=veg_type,
                        jain_friendly=jain,
                        spice_level=spice,
                        allergens=allergens,
                        allergen_info_known=allergen_info_known,
                        price_paise=rupees_to_paise(price_rupees),
                        prep_minutes=int(d.get("prep_minutes", 15)),
                        rating=float(d.get("rating", 4.0)),
                        is_available=True,
                        stock_qty=50,
                    )
                )

        db.commit()
        rest_count = db.query(Restaurant).count()
        dish_count = db.query(Dish).count()

    summary = {
        "restaurants_imported": rest_count,
        "dishes_imported": dish_count,
        "closed_restaurants": closed_restaurants,
        "injection_flagged_restaurants": flagged_injections,
        "anomalies": anomalies,
    }
    print(json.dumps(summary, indent=2))
    return summary


if __name__ == "__main__":
    ingest()
