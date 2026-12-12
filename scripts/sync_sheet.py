#!/usr/bin/env python3
"""
Syncs the master CnF 2027 Google Sheet (.xlsx export) into src/data/tripData.json.
Usage:
  python scripts/sync_sheet.py            # downloads live Google Sheet
  python scripts/sync_sheet.py path.xlsx  # parses a local .xlsx file
"""

import json
import os
import re
import sys
import urllib.request
from datetime import datetime, timezone
import openpyxl

SHEET_ID = "14CcwYHssfr_27d6URwh8dn2SyKw30hmtv1q-9RG1NxI"
SHEET_URL = f"https://docs.google.com/spreadsheets/d/{SHEET_ID}/edit?usp=sharing"
EXPORT_URL = f"https://docs.google.com/spreadsheets/d/{SHEET_ID}/export?format=xlsx"

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_PATH = os.path.join(ROOT, "src", "data", "tripData.json")

ORIGIN_COORDS = {"lat": 17.38405, "lng": 78.45636, "label": "Hyderabad / Secunderabad"}

GEO_CONFIG = {
    "nagpur": {
        "shortName": "Nagpur",
        "state": "Maharashtra",
        "categories": ["Wildlife", "Lakes & City"],
        "coordinates": {"lat": 21.14631, "lng": 79.08491, "label": "Nagpur (Maharashtra)"},
        "corridor": [
            {"from": ORIGIN_COORDS, "to": {"lat": 21.14631, "lng": 79.08491, "label": "Nagpur Jn"}, "mode": "train", "label": "3A 12721 Dakshin SF / AC Sleeper Bus (~9.5–10.5h)"},
            {"from": {"lat": 21.14631, "lng": 79.08491, "label": "Nagpur"}, "to": {"lat": 20.2145, "lng": 79.3168, "label": "Tadoba Moharli Gate"}, "mode": "cab", "label": "Day Trip Cabs (159 km / 3h23m)"},
        ],
        "photos": [
            {
                "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/da/Panthera_tigris_tigris_Tidoba_20150306.jpg/1280px-Panthera_tigris_tigris_Tidoba_20150306.jpg",
                "caption": "Bengal Tiger at Tadoba–Andhari Tiger Reserve",
                "credit": "Wikimedia Commons",
            },
            {
                "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f7/Futala_Lake.jpg/1280px-Futala_Lake.jpg",
                "caption": "Futala Lake Promenade, Nagpur",
                "credit": "Wikimedia Commons",
            },
        ],
    },
    "gokarna": {
        "shortName": "Gokarna",
        "state": "Karnataka",
        "categories": ["Beaches", "Coastal Hills", "Trekking"],
        "coordinates": {"lat": 14.55, "lng": 74.31667, "label": "Gokarna (Karnataka)"},
        "corridor": [
            {"from": ORIGIN_COORDS, "to": {"lat": 15.34776, "lng": 75.13378, "label": "Hubballi Jn"}, "mode": "train", "label": "3A Train 17320 / 17075 (~14h) or AC Sleeper"},
            {"from": {"lat": 15.34776, "lng": 75.13378, "label": "Hubballi"}, "to": {"lat": 14.55, "lng": 74.31667, "label": "Gokarna"}, "mode": "bus", "label": "NWKRTC State Bus (~3.5h <5h Pass)"},
        ],
        "photos": [
            {
                "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f0/PXL_20260103_101009613_People_and_Beach_Om_Beach_Gokarna%2C_Karnataka_27.jpg/1280px-PXL_20260103_101009613_People_and_Beach_Om_Beach_Gokarna%2C_Karnataka_27.jpg",
                "caption": "Om Beach Coastline, Gokarna",
                "credit": "Wikimedia Commons",
            },
            {
                "url": "https://upload.wikimedia.org/wikipedia/commons/d/dd/Delight_india.jpg",
                "caption": "Gokarna Coastal Cliff & Arabian Sea",
                "credit": "Wikimedia Commons",
            },
        ],
    },
    "goa": {
        "shortName": "Goa",
        "state": "Goa",
        "categories": ["Beaches", "Coastal Hills", "Water Sports"],
        "coordinates": {"lat": 15.59154, "lng": 73.80898, "label": "North Goa (Mapusa / Calangute)"},
        "corridor": [
            {"from": ORIGIN_COORDS, "to": {"lat": 15.59154, "lng": 73.80898, "label": "Mapusa / Panjim"}, "mode": "bus", "label": "Direct AC Sleeper Bus (~15–16.5h)"},
        ],
        "photos": [
            {
                "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/35/Fort_Chapora_26012016.jpg/1280px-Fort_Chapora_26012016.jpg",
                "caption": "Chapora Fort & Vagator Coastline, North Goa",
                "credit": "Wikimedia Commons",
            },
            {
                "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9c/Palolem_Beach%2C_South_Goa.jpg/1280px-Palolem_Beach%2C_South_Goa.jpg",
                "caption": "Palolem Bay, South Goa",
                "credit": "Wikimedia Commons",
            },
        ],
    },
    "dandeli": {
        "shortName": "Dandeli",
        "state": "Karnataka",
        "categories": ["River Adventure", "Hills & Forests", "Wildlife"],
        "coordinates": {"lat": 15.26667, "lng": 74.61667, "label": "Dandeli (Karnataka)"},
        "corridor": [
            {"from": ORIGIN_COORDS, "to": {"lat": 15.34776, "lng": 75.13378, "label": "Hubballi Jn"}, "mode": "train", "label": "3A Train 17320 HYB–UBL (14h05m)"},
            {"from": {"lat": 15.34776, "lng": 75.13378, "label": "Hubballi"}, "to": {"lat": 15.26667, "lng": 74.61667, "label": "Dandeli"}, "mode": "cab", "label": "Feeder Bus / Cab (74.1 km / 1h50m)"},
        ],
        "photos": [
            {
                "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/05/Kali_River_620.JPG/1280px-Kali_River_620.JPG",
                "caption": "Kali River Gorge & Forest Canopy, Dandeli",
                "credit": "Wikimedia Commons",
            },
            {
                "url": "https://upload.wikimedia.org/wikipedia/commons/5/53/Dandeli_1.jpg",
                "caption": "Dandeli Western Ghats Wilderness",
                "credit": "Wikimedia Commons",
            },
        ],
    },
    "pondicherry": {
        "shortName": "Pondicherry",
        "state": "Puducherry",
        "categories": ["Beaches", "Water Sports", "Coastal Hills"],
        "coordinates": {"lat": 11.93381, "lng": 79.82979, "label": "Pondicherry (Puducherry)"},
        "corridor": [
            {"from": ORIGIN_COORDS, "to": {"lat": 11.93381, "lng": 79.82979, "label": "Puducherry"}, "mode": "bus", "label": "Direct AC Sleeper Bus (~14.5–15.5h)"},
        ],
        "photos": [
            {
                "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8c/Pondicherry-Rock_beach_aerial_view.jpg/1280px-Pondicherry-Rock_beach_aerial_view.jpg",
                "caption": "Rock Beach Promenade Aerial View, Puducherry",
                "credit": "Wikimedia Commons",
            },
            {
                "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/05/Pondicherry_Municipality-1-white_town-pondicherry-India.jpg/1280px-Pondicherry_Municipality-1-white_town-pondicherry-India.jpg",
                "caption": "White Town French Quarter, Puducherry",
                "credit": "Wikimedia Commons",
            },
        ],
    },
    "gopalpur-chilika": {
        "shortName": "Gopalpur & Chilika",
        "state": "Odisha",
        "categories": ["Beaches", "Wildlife", "Hills & Forests"],
        "coordinates": {"lat": 19.25861, "lng": 84.90517, "label": "Gopalpur-on-Sea (Odisha)"},
        "corridor": [
            {"from": ORIGIN_COORDS, "to": {"lat": 19.31151, "lng": 84.7929, "label": "Brahmapur (BAM)"}, "mode": "train", "label": "3E/2A 12704/12703 Falaknuma SF (15.5–17h)"},
            {"from": {"lat": 19.31151, "lng": 84.7929, "label": "Brahmapur"}, "to": {"lat": 19.25861, "lng": 84.90517, "label": "Gopalpur"}, "mode": "cab", "label": "Drive 16 km (25–30m) + Chilika (47.9 km)"},
        ],
        "photos": [
            {
                "url": "https://upload.wikimedia.org/wikipedia/commons/9/94/Birds_eyeview_of_Chilika_Lake.jpg",
                "caption": "Chilika Brackish Lagoon Aerial View, Odisha",
                "credit": "Wikimedia Commons",
            },
            {
                "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e2/Gpur.JPG/1280px-Gpur.JPG",
                "caption": "Gopalpur-on-Sea Beachfront",
                "credit": "Wikimedia Commons",
            },
        ],
    },
    "kolad-alibaug": {
        "shortName": "Kolad & Alibaug",
        "state": "Maharashtra",
        "categories": ["River Adventure", "Beaches", "Water Sports"],
        "coordinates": {"lat": 18.64813, "lng": 72.87579, "label": "Alibaug & Kolad (Maharashtra)"},
        "corridor": [
            {"from": ORIGIN_COORDS, "to": {"lat": 18.9398, "lng": 72.8355, "label": "Mumbai CSMT / Gateway"}, "mode": "train", "label": "3A 12702/11019 Rail (~14h)"},
            {"from": {"lat": 18.9398, "lng": 72.8355, "label": "Gateway of India"}, "to": {"lat": 18.64813, "lng": 72.87579, "label": "Alibaug (via Mandwa)"}, "mode": "ferry", "label": "Mandwa Ferry (1h) + Bus & Kolad Cabs (63.9 km)"},
        ],
        "photos": [
            {
                "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e6/Kolaba_Fort_-_Alibag.JPG/1280px-Kolaba_Fort_-_Alibag.JPG",
                "caption": "Kolaba Island Sea Fort, Alibaug",
                "credit": "Wikimedia Commons",
            },
            {
                "url": "https://upload.wikimedia.org/wikipedia/commons/5/57/Kundalika.jpg",
                "caption": "Kundalika River Valley, Kolad",
                "credit": "Wikimedia Commons",
            },
        ],
    },
    "udupi-mulki": {
        "shortName": "Udupi & Mulki",
        "state": "Karnataka",
        "categories": ["Beaches", "Water Sports", "Hills & Forests"],
        "coordinates": {"lat": 13.33467, "lng": 74.74617, "label": "Udupi & Mulki (Karnataka)"},
        "corridor": [
            {"from": ORIGIN_COORDS, "to": {"lat": 13.33467, "lng": 74.74617, "label": "Udupi / Mulki"}, "mode": "bus", "label": "Direct AC Sleeper Bus (16–17.5h; Rail >20h fails cap)"},
        ],
        "photos": [
            {
                "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fc/St._Mary%27s_islands%2C_Udupi_1767.jpg/1280px-St._Mary%27s_islands%2C_Udupi_1767.jpg",
                "caption": "Columnar Basalt Formations, St. Mary's Island",
                "credit": "Wikimedia Commons",
            },
            {
                "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/49/Malpe_Beach_2.jpg/1280px-Malpe_Beach_2.jpg",
                "caption": "Malpe Beach & Coastal Shoreline, Udupi",
                "credit": "Wikimedia Commons",
            },
        ],
    },
    "chikkamagaluru": {
        "shortName": "Chikkamagaluru",
        "state": "Karnataka",
        "categories": ["Hills & Forests", "Trekking"],
        "coordinates": {"lat": 13.32231, "lng": 75.774, "label": "Chikkamagaluru (Karnataka)"},
        "corridor": [
            {"from": ORIGIN_COORDS, "to": {"lat": 12.97194, "lng": 77.59369, "label": "Bengaluru (SBC)"}, "mode": "train", "label": "3A Train 12785 (~11h)"},
            {"from": {"lat": 12.97194, "lng": 77.59369, "label": "Bengaluru"}, "to": {"lat": 13.32231, "lng": 75.774, "label": "Chikkamagaluru"}, "mode": "cab", "label": "2 BLR SUVs (4h39m <5h Pass)"},
        ],
        "photos": [
            {
                "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bb/Landscapes_of_Western_Ghats_from_Mullayyanagiri_Betta.jpg/1280px-Landscapes_of_Western_Ghats_from_Mullayyanagiri_Betta.jpg",
                "caption": "Western Ghats Ridge from Mullayanagiri Peak",
                "credit": "Wikimedia Commons",
            },
            {
                "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7a/Hebbe_Falls.JPG/1280px-Hebbe_Falls.JPG",
                "caption": "Hebbe Falls Jungle Trail, Chikkamagaluru",
                "credit": "Wikimedia Commons",
            },
        ],
    },
    "chikhaldara": {
        "shortName": "Chikhaldara",
        "state": "Maharashtra",
        "categories": ["Hills & Forests", "Wildlife", "Trekking"],
        "coordinates": {"lat": 21.4764, "lng": 77.2758, "label": "Chikhaldara (Satpura Hills)"},
        "corridor": [
            {"from": ORIGIN_COORDS, "to": {"lat": 20.93333, "lng": 77.75, "label": "Amravati"}, "mode": "bus", "label": "AC Sleeper Bus (10.25–11h)"},
            {"from": {"lat": 20.93333, "lng": 77.75, "label": "Amravati"}, "to": {"lat": 21.4764, "lng": 77.2758, "label": "Chikhaldara"}, "mode": "bus", "label": "MSRTC / SUVs (102 km / 2h38m <5h Pass)"},
        ],
        "photos": [
            {
                "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/50/Melghat_Tiger_Reserve.JPG/1280px-Melghat_Tiger_Reserve.JPG",
                "caption": "Melghat Tiger Reserve & Satpura Canopy, Chikhaldara",
                "credit": "Wikimedia Commons",
            },
            {
                "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1b/Grevillea_robusta_at_Chikhaldara%2C_Maharashtra02.jpg/1280px-Grevillea_robusta_at_Chikhaldara%2C_Maharashtra02.jpg",
                "caption": "Chikhaldara Coffee & Silver-Oak Hillslopes",
                "credit": "Wikimedia Commons",
            },
        ],
    },
    "korba": {
        "shortName": "Korba",
        "state": "Chhattisgarh",
        "categories": ["Hills & Forests", "Lakes & City"],
        "coordinates": {"lat": 22.3458, "lng": 82.69633, "label": "Korba (Chhattisgarh)"},
        "corridor": [
            {"from": ORIGIN_COORDS, "to": {"lat": 21.23333, "lng": 81.63333, "label": "Raipur Jn"}, "mode": "train", "label": "3A 12771/12772 SF Exp (14h40m–15h45m, Fri dep)"},
            {"from": {"lat": 21.23333, "lng": 81.63333, "label": "Raipur"}, "to": {"lat": 22.3458, "lng": 82.69633, "label": "Korba"}, "mode": "bus", "label": "Road Transfer (229 km / 4h47m — Total >20h!)"},
        ],
        "photos": [
            {
                "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/97/The_Picture_of_Beautiful_Place_Satrenga_taken_by_me.jpg/1280px-The_Picture_of_Beautiful_Place_Satrenga_taken_by_me.jpg",
                "caption": "Satrenga Backwaters, Hasdeo Bango Reservoir",
                "credit": "Wikimedia Commons",
            },
        ],
    },
    "ananthagiri-kotpally": {
        "shortName": "Ananthagiri & Kotpally",
        "state": "Telangana",
        "categories": ["Hills & Forests", "Water Sports", "Trekking"],
        "coordinates": {"lat": 17.312, "lng": 77.863, "label": "Ananthagiri Hills (Vikarabad)"},
        "corridor": [
            {"from": ORIGIN_COORDS, "to": {"lat": 17.312, "lng": 77.863, "label": "Ananthagiri & Kotpally"}, "mode": "cab", "label": "2 Retained Cabs via ORR (115 km / 2h20m + 29 km Kotpally)"},
        ],
        "photos": [
            {
                "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b7/Ananthagiri_Hills.JPG/1280px-Ananthagiri_Hills.JPG",
                "caption": "Ananthagiri Forested Valley, Vikarabad",
                "credit": "Wikimedia Commons",
            },
            {
                "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/35/Kayaking_Kotepally.jpg/1280px-Kayaking_Kotepally.jpg",
                "caption": "Kayaking on Kotpally Reservoir",
                "credit": "Wikimedia Commons",
            },
        ],
    },
    "medak-pocharam": {
        "shortName": "Medak & Pocharam",
        "state": "Telangana",
        "categories": ["Hills & Forests", "Wildlife", "Trekking"],
        "coordinates": {"lat": 18.04531, "lng": 78.26078, "label": "Medak & Pocharam (Telangana)"},
        "corridor": [
            {"from": ORIGIN_COORDS, "to": {"lat": 18.04531, "lng": 78.26078, "label": "Medak & Pocharam"}, "mode": "cab", "label": "2 Retained Cabs via NH 765D (91.4 km / 1h47m)"},
        ],
        "photos": [
            {
                "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/92/Medak_Fort_by_Varsha_Bhargavi_Kondapalli_02.jpg/1280px-Medak_Fort_by_Varsha_Bhargavi_Kondapalli_02.jpg",
                "caption": "Medak Hill Fort Ramparts, Telangana",
                "credit": "Wikimedia Commons",
            },
            {
                "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cc/Pocharam_Sanctuary_1.jpg/1280px-Pocharam_Sanctuary_1.jpg",
                "caption": "Pocharam Wildlife Sanctuary & Dam",
                "credit": "Wikimedia Commons",
            },
        ],
    },
    "somasila": {
        "shortName": "Somasila Backwaters",
        "state": "Telangana",
        "categories": ["River Adventure", "Lakes & City", "Hills & Forests"],
        "coordinates": {"lat": 16.0507, "lng": 78.3238, "label": "Somasila Backwaters (Kollapur)"},
        "corridor": [
            {"from": ORIGIN_COORDS, "to": {"lat": 16.0507, "lng": 78.3238, "label": "Somasila (Krishna River)"}, "mode": "cab", "label": "2 Retained Cabs via ORR/NH765 (211 km / 3h31m)"},
        ],
        "photos": [
            {
                "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f8/Srisailam_Dam_%28Perspective%29.jpg/1280px-Srisailam_Dam_%28Perspective%29.jpg",
                "caption": "Krishna River Gorge & Backwaters Region",
                "credit": "Wikimedia Commons",
            },
        ],
    },
}

TAB_MAP = {
    "nagpur": ("Nagpur", ["Nagpur"]),
    "gokarna": ("Gokarna", ["Gokarna"]),
    "goa": ("Goa", ["Goa"]),
    "dandeli": ("Dandeli", ["Dandeli"]),
    "pondicherry": ("Pondi", ["Pondicherry"]),
    "gopalpur-chilika": ("Gopalpur & Chilika", ["Gopalpur"]),
    "kolad-alibaug": ("Kolad & Alibaug", ["Kolad & Alibaug"]),
    "udupi-mulki": ("Udupi & Mulki", ["Udupi & Mulki"]),
    "chikkamagaluru": ("Chikkamagaluru", ["Chikkamagaluru"]),
    "chikhaldara": ("Chikhaldara", ["Chikhaldara"]),
    "korba": ("Korba", ["Korba"]),
    "ananthagiri-kotpally": ("Ananthagiri & Kotpally", ["Ananthagiri & Kotpally"]),
    "medak-pocharam": ("Medak & Pocharam", ["Medak & Pocharam"]),
    "somasila": ("Somasila", ["Somasila"]),
}


def s(v):
    if v is None:
        return ""
    if isinstance(v, datetime):
        return v.strftime("%Y-%m-%d")
    return re.sub(r"\s+", " ", str(v)).strip()


def num(v, default=0.0):
    if v is None or v == "":
        return default
    try:
        return float(v)
    except Exception:
        m = re.search(r"[\d,]+(?:\.\d+)?", str(v))
        return float(m.group(0).replace(",", "")) if m else default


def slug_from_overview_name(name: str) -> str:
    n = name.lower()
    if "nagpur" in n:
        return "nagpur"
    if "gokarna" in n:
        return "gokarna"
    if "goa" in n:
        return "goa"
    if "dandeli" in n:
        return "dandeli"
    if "pondicherry" in n or "puducherry" in n:
        return "pondicherry"
    if "gopalpur" in n:
        return "gopalpur-chilika"
    if "kolad" in n or "alibaug" in n:
        return "kolad-alibaug"
    if "udupi" in n or "mulki" in n:
        return "udupi-mulki"
    if "chikkamagaluru" in n:
        return "chikkamagaluru"
    if "chikhaldara" in n:
        return "chikhaldara"
    if "korba" in n:
        return "korba"
    if "ananthagiri" in n or "kotpally" in n:
        return "ananthagiri-kotpally"
    if "medak" in n or "pocharam" in n:
        return "medak-pocharam"
    if "somasila" in n:
        return "somasila"
    return re.sub(r"[^a-z0-9]+", "-", n).strip("-")


def parse_hours_range(text: str):
    t = text.lower()
    matches = re.findall(r"(\d+(?:\.\d+)?)\s*(?:h|hr|hrs)\b", t)
    nums = [float(x) for x in matches]
    range_matches = re.findall(r"(\d+(?:\.\d+)?)\s*[–-]\s*(\d+(?:\.\d+)?)\s*(?:h|hr|hrs)\b", t)
    for a, b in range_matches:
        nums.extend([float(a), float(b)])
    if not nums:
        return (14.0, 16.0)
    return (min(nums), max(nums))


def parse_cap_status(cap_text: str):
    t = cap_text.lower()
    if "violates" in t or "no —" in t or ("fails" in t and "yes" not in t and "borderline" not in t):
        return "violates_20"
    if "yes (≤14h" in t or "yes (<=14h" in t or "well under 14h" in t or "borderline 14h" in t:
        return "pass_14"
    if "borderline" in t:
        return "borderline_18"
    return "flex_18"


def parse_budget_status(fit_text: str, is_demoted: bool):
    if is_demoted:
        return "demoted"
    t = fit_text.lower()
    if "easy fit" in t or "strong fit" in t or "significant savings" in t or t.startswith("fits ₹6k–₹8k ("):
        return "fits"
    if "razor-thin" in t or "slightly over" in t or "fits ₹7." in t or "fits ₹6." in t:
        return "conditional"
    if "over ₹8k" in t or "over cap" in t:
        return "over"
    return "fits"


def parse_cost_bounds(cost_text: str):
    t = cost_text.replace(",", "")
    vals = [int(x) for x in re.findall(r"₹\s*(\d+)", t)]
    if not vals and "₹0" not in t:
        vals = [int(x) for x in re.findall(r"\b(\d{2,4})\b", t)]
    if not vals:
        return (0, 0)
    return (min(vals), max(vals))


def classify_scenario_tier(name: str):
    n = name.lower()
    if "disqualified" in n or "direct" in n or "peak" in n or "surge" in n or "full surf" in n:
        if "direct" in n or "peak" in n or "surge" in n or "disqualified" in n:
            return "direct_bus"
        return "premium"
    if "ultra" in n or "budget" in n or "lean" in n or "tsrtc" in n or "tgsrtc" in n or "rail backup" in n or "baseline" in n:
        return "budget"
    if "balanced" in n or "comfort" in n or "retained cabs" in n or "3a" in n or "vihan" in n:
        return "balanced"
    return "premium"


def parse_destination_tab(ws, dest_id: str):
    rows = []
    for r in range(1, ws.max_row + 1):
        row = [s(ws.cell(r, c).value) for c in range(1, 8)]
        if any(row):
            rows.append((r, row))

    section = None
    route_options = []
    arrival_flow = []
    stays = []
    local_commute = []
    activities = []
    checklist = []
    vendors = []
    budget_scenarios = []

    for r_num, row in rows:
        a = row[0]
        a_low = a.lower()

        if r_num <= 2:
            continue

        if a_low.startswith("section 1:"):
            section = "routes"
            continue
        if a_low.startswith("section 2:"):
            section = "arrival"
            continue
        if a_low.startswith("section 3:") or a == "Verified Coastal Homestay":
            section = "stays"
            continue
        if a_low.startswith("section 4:"):
            section = "commute"
            continue
        if a_low.startswith("section 5:") or (
            dest_id in ("udupi-mulki", "kolad-alibaug", "gopalpur-chilika")
            and a_low.startswith("[")
            and section == "commute"
        ):
            section = "activities"
            if not any(row[1:]):
                continue
        if "food & cafe options" in a_low:
            section = "food_skip"
            continue
        if a_low.startswith("section 6:") or a_low.startswith("section 7: pre-planning"):
            section = "checklist"
            continue
        if a_low.startswith("section 7: likely vendors") or a_low.startswith("section 8: likely vendors"):
            section = "vendors"
            continue
        if a_low.startswith("section 8:") or a_low.startswith("section 9:"):
            section = "budget"
            continue

        # Special recovery: Nagpur Khindsi Lake sits below SECTION 6 banner
        if dest_id == "nagpur" and "[water sports" in a_low and "khindsi" in a_low:
            cmin, cmax = parse_cost_bounds(row[3])
            activities.append({
                "id": f"{dest_id}-act-{len(activities)+1}",
                "name": a,
                "timingWindow": row[1],
                "duration": row[2],
                "costPerPerson": row[3],
                "costMin": cmin,
                "costMax": cmax,
                "vibe": row[4] or "Water Sports",
                "notes": row[5] or "Ramtek (~55 km from Nagpur); boating & water sports.",
                "isEvening": False,
                "isSeasonalWarning": False,
            })
            continue

        if a in (
            "Route Option", "Time Window", "Category", "Commute Mode", "Mode",
            "Activity / Spot", "Stage #", "Stage", "Scenario", "Place",
            "Average Across Scenarios", "[Activity Selection Strategy] Group Curation Guide"
        ):
            continue
        if a.startswith("Option A:") and "Direct Overnight Bus Flow" in a:
            continue

        if section == "food_skip":
            continue

        if section == "routes" and row[1]:
            is_rec = "best overall" in a_low or "recommended" in a_low
            is_disq = (
                "demoted" in a_low
                or "fails" in row[5].lower()
                or "breaches" in row[3].lower()
                or "not recommended" in a_low
                or "disqualified" in a_low
            )
            route_options.append({
                "option": a,
                "outbound": row[1],
                "returnLeg": row[2],
                "duration": row[3],
                "roundTripCost": row[4],
                "under3500": row[5],
                "notes": row[6],
                "isRecommended": is_rec,
                "isDisqualified": is_disq,
            })

        elif section == "arrival":
            if dest_id == "gokarna" and row[3]:
                arrival_flow.append({"window": "Option A · Early Bus", "milestone": a.split("—")[0].strip(), "details": a})
                arrival_flow.append({"window": "Option B · Hubballi Train", "milestone": row[3].split("—")[0].strip(), "details": row[3]})
            elif row[1] or row[2]:
                if dest_id == "nagpur" and "connection discount" in row[1].lower():
                    continue
                arrival_flow.append({"window": a, "milestone": row[1], "details": row[2]})

        elif section == "stays" and row[1]:
            if dest_id == "udupi-mulki" and row[4] == "Baseline Nightly Rate":
                continue
            if dest_id == "pondicherry":
                if any(st["name"] == row[1] for st in stays):
                    continue
            stays.append({
                "category": a,
                "name": row[1],
                "area": row[2],
                "rating": row[3],
                "nightlyRate": row[4],
                "twoNightPerPerson": row[5],
                "notes": row[6],
                "isUnverified": "unverified" in a_low or "unverified" in row[3].lower(),
            })

        elif section == "commute":
            if dest_id == "gokarna":
                cost_str = row[3]
                breakdown = f"{row[1]} — {row[2]}".strip(" —")
                pros = f"{row[4]} | Pros: {row[5]} | Watch-out: {row[6]}"
            elif dest_id == "chikhaldara":
                cost_str = row[2]
                breakdown = row[1]
                pros = row[3]
            elif dest_id == "nagpur" and not row[2] and row[3]:
                cost_str = row[3]
                breakdown = row[1]
                pros = row[4]
                if "nagpur metro" in a_low:
                    mode_name = a
                else:
                    local_commute.append({
                        "mode": "Nagpur Metro + 2 Tadoba Cabs (Official Plan)",
                        "breakdown": f"{a} — {row[1]}",
                        "threeDayPerPerson": cost_str,
                        "prosCons": pros,
                        "isRecommended": True,
                    })
                    continue
            else:
                cost_str = row[3] or row[2]
                breakdown = row[1]
                pros = row[4]
            if breakdown:
                local_commute.append({
                    "mode": a,
                    "breakdown": breakdown,
                    "threeDayPerPerson": cost_str,
                    "prosCons": pros,
                    "isRecommended": "recommended" in a_low or "best overall" in a_low,
                })

        elif section == "activities" and row[1]:
            if dest_id == "nagpur" and "discounted" in a_low and "tadoba" in a_low:
                continue
            if dest_id == "gopalpur-chilika" and "mahendragiri" in a_low and any("mahendragiri" in x["name"].lower() for x in activities):
                continue
            if dest_id == "udupi-mulki" and "1,005" in a_low:
                a = a.replace("1,005", "1,100")
            if dest_id == "gokarna":
                vibe = row[4]
                suitability = row[5]
                notes = row[6]
            else:
                vibe = row[4]
                suitability = ""
                notes = row[5]
            cmin, cmax = parse_cost_bounds(row[3])
            v_low = (vibe + " " + a).lower()
            is_eve = any(k in v_low for k in ("nightlife", "evening", "chill / group", "group night", "takeover", "lively city night", "campfire", "bonfire", "stargazing"))
            is_seasonal = "seasonal" in row[1].lower() or "unlikely" in row[1].lower()
            activities.append({
                "id": f"{dest_id}-act-{len(activities)+1}",
                "name": a,
                "timingWindow": row[1],
                "duration": row[2],
                "costPerPerson": row[3],
                "costMin": cmin,
                "costMax": cmax,
                "vibe": vibe,
                "notes": notes,
                "suitability": suitability,
                "isEvening": is_eve,
                "isSeasonalWarning": is_seasonal,
            })

        elif section == "checklist" and row[1]:
            if dest_id == "nagpur" and "connection-discounted" in row[3].lower():
                continue
            if dest_id == "chikkamagaluru" and a == "Stage 1" and "bougainvillea" in row[3].lower():
                row[3] = "Book all 9 IRCTC 3A seats on 12785 KCG<->SBC & arrange 2 BLR<->CKM SUVs (<5h)."
            if dest_id == "chikkamagaluru" and a == "Stage 2":
                row[3] = row[3].replace("EGR Classic (6BHK)", "The Vintage / Bougainvillea / Ambar Villa")
            if dest_id == "kolad-alibaug" and "captian" in row[3].lower():
                continue
            if dest_id == "pondicherry" and "balaji villa" in row[3].lower():
                row[3] = row[3].replace("White Pearl / Balaji Villa", "La Villa Pondi Chérie / Lia's Homestay / White Pearl Residency")
            checklist.append({
                "stage": a,
                "category": row[1],
                "window": row[2],
                "action": row[3],
                "lead": row[4] if len(row) > 4 else "",
                "priority": row[5] if len(row) > 5 else "",
                "status": row[6] if len(row) > 6 else "",
            })

        elif section == "vendors" and row[1]:
            if dest_id == "nagpur" and "connection contact" in row[1].lower():
                continue
            if dest_id == "korba" and any(v["category"] == a and "not confirmed" in v["notes"].lower() for v in vendors):
                continue
            if dest_id == "kolad-alibaug" and ("captian" in row[1].lower() or ("sai krupa" in row[1].lower() and a == "Inter-Town Cabs")):
                if "captian" in row[1].lower():
                    row[1] = "Privy Stays Triangulla Villa, Ekostay Jungle Beach, Anandi Gopal, Casa Sereno"
                else:
                    row[1] = "GozoCabs / Local Alibaug Cab Operators"
            if dest_id == "chikkamagaluru" and "egr classic" in row[1].lower():
                row[1] = "Bougainvillea Homestay, The Vintage Chikkamagaluru, Ambar Villa, I Palace, Henry Corner"
            if dest_id == "pondicherry" and ("white pearl residency, lia" in row[1].lower() or (a == "Stays" and "white pearl villa" in row[1].lower())):
                if a == "Wetlands & Forest Tours":
                    row[1] = "Ousteri Lake Boat House / Auroville Botanical Gardens"
                else:
                    row[1] = "White Pearl Residency, La Villa Pondi Chérie, Lia's Homestay, Sri Saai Surguru Residency"
            contact = row[2]
            notes = row[4] or row[3]
            if dest_id == "gokarna":
                contact = " · ".join([x for x in [row[2], row[3], row[4]] if x])
                notes = f"{row[5]} — {row[6]}".strip(" —")
            vendors.append({
                "category": a,
                "name": row[1],
                "contact": contact,
                "notes": notes,
            })

        elif section == "budget" and row[4]:
            total_val = num(row[5])
            if not total_val:
                total_val = num(row[1]) + num(row[2]) + num(row[3]) + num(row[4])
            budget_scenarios.append({
                "id": f"{dest_id}-scen-{len(budget_scenarios)+1}",
                "name": a,
                "tier": classify_scenario_tier(a),
                "intercity": round(num(row[1])),
                "stay": round(num(row[2])),
                "localCommute": round(num(row[3])),
                "foodAndActivities": round(num(row[4])),
                "total": round(total_val),
                "fitText": row[6],
                "isDisqualified": "disqualified" in a_low or "demoted" in a_low or "disqualified" in row[6].lower(),
            })

    return {
        "routeOptions": route_options,
        "arrivalFlow": arrival_flow,
        "stays": stays,
        "localCommute": local_commute,
        "activities": activities,
        "checklist": checklist,
        "vendors": vendors,
        "budgetScenarios": budget_scenarios,
    }


def parse_workbook(xlsx_path: str):
    wb = openpyxl.load_workbook(xlsx_path, data_only=True)

    # 1. Constraints & Tracker
    ws_ct = wb["Trip Constraints & Tracker"]
    constraints = []
    for r in range(6, 16):
        constraints.append({
            "parameter": s(ws_ct.cell(r, 1).value),
            "specification": s(ws_ct.cell(r, 2).value),
            "guideline": s(ws_ct.cell(r, 3).value),
        })
    tracker_categories = []
    for r in range(21, 27):
        tracker_categories.append({
            "category": s(ws_ct.cell(r, 1).value),
            "notes": s(ws_ct.cell(r, 5).value),
        })

    # 2. Sources & Ratings
    ws_src = wb["Sources & Ratings"]
    sources_by_dest = {}
    for r in range(5, ws_src.max_row + 1):
        dest_key = s(ws_src.cell(r, 1).value)
        if not dest_key:
            continue
        item = {
            "destination": dest_key,
            "category": s(ws_src.cell(r, 2).value),
            "entity": s(ws_src.cell(r, 3).value),
            "rating": s(ws_src.cell(r, 4).value),
            "platform": s(ws_src.cell(r, 5).value),
            "url": s(ws_src.cell(r, 6).value),
            "status": s(ws_src.cell(r, 7).value),
            "verifiedOn": s(ws_src.cell(r, 8).value),
            "notes": s(ws_src.cell(r, 9).value),
        }
        sources_by_dest.setdefault(dest_key, []).append(item)

    # 3. Destination Ideas Overview (3D/2N rows + 2D/1N rows)
    ws_ov = wb["Destination Ideas"]
    destinations = []
    current_tier = "3d2n"

    for r in range(9, ws_ov.max_row + 1):
        raw_name = s(ws_ov.cell(r, 2).value)
        if not raw_name:
            continue
        low = raw_name.lower()
        if "2d / 1n" in low or "short weekend" in low:
            current_tier = "2d1n"
            continue
        if raw_name == "Destination" or "average" in low:
            continue

        dest_id = slug_from_overview_name(raw_name)
        if dest_id not in GEO_CONFIG:
            continue

        geo = GEO_CONFIG[dest_id]
        tab_name, src_keys = TAB_MAP[dest_id]
        tab_data = parse_destination_tab(wb[tab_name], dest_id)

        hours_text = s(ws_ov.cell(r, 5).value)
        min_h, max_h = parse_hours_range(hours_text)
        cap_text = s(ws_ov.cell(r, 6).value)
        fit_text = s(ws_ov.cell(r, 18).value)
        is_demoted = "demoted" in s(ws_ov.cell(r, 21).value).lower() or "violates 18h" in cap_text.lower()
        stay_cost = round(num(ws_ov.cell(r, 13).value))
        intercity_cost = round(num(ws_ov.cell(r, 12).value))
        commute_cost = round(num(ws_ov.cell(r, 14).value))
        food_act_cost = round(num(ws_ov.cell(r, 15).value))
        total_cost = round(num(ws_ov.cell(r, 16).value)) or (intercity_cost + stay_cost + commute_cost + food_act_cost)

        matched_sources = []
        for sk in src_keys:
            matched_sources.extend(sources_by_dest.get(sk, []))

        destinations.append({
            "id": dest_id,
            "tabName": tab_name,
            "name": raw_name,
            "shortName": geo["shortName"],
            "state": geo["state"],
            "durationTier": current_tier,
            "durationLabel": "2D / 1N" if current_tier == "2d1n" else "3D / 2N",
            "terrainVibe": s(ws_ov.cell(r, 3).value),
            "categories": geo["categories"],
            "coordinates": geo["coordinates"],
            "schematicCorridor": geo["corridor"],
            "transitSummary": {
                "oneWayText": s(ws_ov.cell(r, 4).value),
                "doorToDoorHoursText": hours_text,
                "minHours": min_h,
                "maxHours": max_h,
                "capStatus": parse_cap_status(cap_text),
                "capText": cap_text,
                "returnArrives": s(ws_ov.cell(r, 7).value),
            },
            "adventureSummary": s(ws_ov.cell(r, 8).value),
            "nightlifeSummary": s(ws_ov.cell(r, 9).value),
            "staySummary": s(ws_ov.cell(r, 10).value),
            "localTransportSummary": s(ws_ov.cell(r, 11).value),
            "overviewCost": {
                "intercity": intercity_cost,
                "stay2N": stay_cost,
                "localCommute": commute_cost,
                "foodAndActivities": food_act_cost,
                "total": total_cost,
                "peakRange": s(ws_ov.cell(r, 17).value),
                "budgetFitText": fit_text,
                "budgetStatus": parse_budget_status(fit_text, is_demoted),
            },
            "confidence": s(ws_ov.cell(r, 19).value),
            "verifiedSourcesSummary": s(ws_ov.cell(r, 20).value),
            "watchOuts": s(ws_ov.cell(r, 21).value),
            "isDemoted": is_demoted,
            "unverifiedZeroStay": stay_cost == 0,
            "routeOptions": tab_data["routeOptions"],
            "arrivalFlow": tab_data["arrivalFlow"],
            "stays": tab_data["stays"],
            "localCommute": tab_data["localCommute"],
            "activities": tab_data["activities"],
            "checklist": tab_data["checklist"],
            "vendors": tab_data["vendors"],
            "budgetScenarios": tab_data["budgetScenarios"],
            "sources": matched_sources,
            "photos": geo["photos"],
        })

    summary_avgs = {
        "intercity": round(num(ws_ov.cell(20, 12).value)),
        "stay2N": round(num(ws_ov.cell(20, 13).value)),
        "localCommute": round(num(ws_ov.cell(20, 14).value)),
        "foodAndActivities": round(num(ws_ov.cell(20, 15).value)),
        "total": round(num(ws_ov.cell(20, 16).value)),
    }

    return {
        "meta": {
            "title": "CnF 2027 • Expedition Atlas",
            "subtitle": s(ws_ov.cell(3, 2).value),
            "origin": "BITS Pilani Hyderabad Campus (Hyderabad / Secunderabad)",
            "originCoords": ORIGIN_COORDS,
            "datesSummary": "3D/2N Jan 23–27, 2027 (11 destinations) + 2D/1N Weekends (3 nearby)",
            "groupSize": 9,
            "groupComposition": "9 travelers (4 girls, 5 boys)",
            "budgetCap": {"min": 6000, "max": 8000, "groupMax": 72000},
            "transitCaps": {"preferredHours": 14, "flexibleHours": 18, "hardCeilingHours": 20},
            "auditDate": "2026-12-12",
            "sheetUrl": SHEET_URL,
            "constraints": constraints,
            "trackerCategories": tracker_categories,
            "summaryAverages": summary_avgs,
        },
        "destinations": destinations,
        "syncedAt": datetime.now(timezone.utc).isoformat(),
    }


def main():
    if len(sys.argv) > 1:
        xlsx_path = sys.argv[1]
    else:
        xlsx_path = os.path.join(os.environ.get("TEMP", "/tmp"), "trip_sheet_v2.xlsx")
        print(f"Downloading Google Sheet to {xlsx_path} ...")
        req = urllib.request.Request(EXPORT_URL, headers={"User-Agent": "CnF2027TripSync/1.0"})
        with urllib.request.urlopen(req, timeout=30) as resp, open(xlsx_path, "wb") as f:
            f.write(resp.read())

    data = parse_workbook(xlsx_path)
    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)

    print(f"Synced {len(data['destinations'])} destinations -> {OUT_PATH}")
    for d in data["destinations"]:
        print(
            f"  - [{d['durationLabel']}] {d['shortName']:22s} | ₹{d['overviewCost']['total']:>5d} | "
            f"{d['overviewCost']['budgetStatus']:11s} | routes={len(d['routeOptions'])} stays={len(d['stays'])} "
            f"acts={len(d['activities'])} scen={len(d['budgetScenarios'])} src={len(d['sources'])}"
        )


if __name__ == "__main__":
    main()
