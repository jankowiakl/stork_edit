#!/usr/bin/env python3
"""Convert the Google Sheet workbook + GPS TSV into compact seed JSON."""
from __future__ import annotations

import json
import math
import os
import re
import urllib.request
from collections import defaultdict
from datetime import datetime, date, time
from pathlib import Path

import openpyxl

ROOT = Path("/workspace")
XLSX = ROOT / "attachments" / "storks_photos_dane.xlsx"
OUT = ROOT / "data"
GPS_URL = "https://raw.githubusercontent.com/jankowiakl/stork-migration-page/main/data_clear30m.txt"
GPS_CACHE = ROOT / "data" / "data_clear30m.txt"

RING_MAP = {
    "1d00000978": {"ring": "ST0978", "sex": "F", "site": "Żywocice", "name": "STŻywocice142"},
    "1d00000979": {"ring": "ST0979", "sex": "M", "site": "Nowy Dwór", "name": "STNowy Dwór139"},
    "1d0000097a": {"ring": "ST097A", "sex": "M", "site": "Kierpień", "name": "ST Kierpień 127"},
    "1d0000097b": {"ring": "ST097B", "sex": "M", "site": "Mochów", "name": "ST Mochów 145"},
    "1d0000097c": {"ring": "ST097C", "sex": "M", "site": "Łowkowice", "name": "STŁowkowice127"},
    "1d0000097d": {"ring": "ST097D", "sex": "F", "site": "Mochów", "name": "ST Mochów 141"},
    "1d0000097e": {"ring": "ST097E", "sex": "F", "site": "Nowy Dwór", "name": "STNowyDwór128"},
    "1d0000097f": {"ring": "ST097F", "sex": "F", "site": "Żywocice", "name": "STŻywocice 135"},
    "1d00000980": {"ring": "ST0980", "sex": "M", "site": "Żywocice", "name": "STŻywocice 149"},
    "1d00000981": {"ring": "ST0981", "sex": "M", "site": "Głogówek", "name": "STGłogówek 152"},
}

PHOTO_RAW = "https://raw.githubusercontent.com/jankowiakl/stork-log-photos/main/"


def cell_str(v):
    if v is None:
        return None
    if isinstance(v, datetime):
        return v.strftime("%Y-%m-%d %H:%M:%S")
    if isinstance(v, date) and not isinstance(v, datetime):
        return v.isoformat()
    if isinstance(v, time):
        return v.strftime("%H:%M:%S")
    if isinstance(v, float):
        if math.isnan(v):
            return None
        if v == int(v):
            return str(int(v))
        return str(v)
    s = str(v).strip()
    return s or None


def cell_num(v):
    if v is None or v == "":
        return None
    if isinstance(v, (int, float)) and not isinstance(v, bool):
        if isinstance(v, float) and math.isnan(v):
            return None
        return float(v)
    try:
        return float(str(v).replace(",", "."))
    except ValueError:
        return None


def norm_yesno(v):
    s = cell_str(v)
    if not s:
        return None
    t = s.strip().lower()
    if t in {"yes", "y", "tak", "true", "1"}:
        return "yes"
    if t in {"no", "n", "nie", "false", "0"}:
        return "no"
    return t


def work_status(row):
    analysed = (row.get("analysed") or "").lower()
    quality = (row.get("quality_selected") or "").lower()
    if quality == "no":
        return "rejected"
    if analysed == "yes" or quality == "yes":
        filled = any(
            row.get(k)
            for k in (
                "pheno_period",
                "residence",
                "fly_ground",
                "activity_class",
                "feather_occ",
                "water_presence_class",
                "period_day",
            )
        )
        if analysed == "yes" or filled:
            return "done"
        return "draft"
    filled = any(
        row.get(k)
        for k in (
            "pheno_period",
            "residence",
            "fly_ground",
            "activity_class",
            "feather_occ",
            "env_desc_en",
            "remarks",
        )
    )
    return "draft" if filled else "unstarted"


def parse_photos():
    wb = openpyxl.load_workbook(XLSX, data_only=True, read_only=True)
    print("sheets:", wb.sheetnames)
    ws = wb["photos"] if "photos" in wb.sheetnames else wb[wb.sheetnames[0]]
    rows_iter = ws.iter_rows(values_only=True)
    header = [str(c).strip() if c is not None else "" for c in next(rows_iter)]
    print("photo columns:", header)

    def col(*names):
        lower = {h.lower(): i for i, h in enumerate(header)}
        for n in names:
            if n.lower() in lower:
                return lower[n.lower()]
        return None

    idx = {
        "bird": col("Bird"),
        "filename": col("FileName", "File Name"),
        "filepath": col("FilePath"),
        "address": col("Address"),
        "country": col("Country"),
        "close_city": col("Close_city"),
        "geo_desc": col("Geo_desc"),
        "date_time": col("Date_time", "DateTime"),
        "quality_selected": col("Quality_selected"),
        "pheno_period": col("Pheno_period"),
        "residence": col("Residence"),
        "feather_perc": col("Feather_perc"),
        "feather_occ": col("Feather_occ"),
        "ciconia_num": col("Ciconia_num"),
        "env_desc_en": col("Env_desc_en"),
        "remarks": col("Remarks"),
        "altitude": col("Altitude"),
        "fly_ground": col("Fly_ground"),
        "above_ground": col("Above_ground"),
        "height_class_100m": col("Height_class_100m"),
        "thermal_updraft": col("Thermal_updraft"),
        "activity_class": col("Activity_class"),
        "agriculture_type": col("Agriculture_type"),
        "foraging_habitat_group": col("Foraging_habitat_group"),
        "roost_site_group": col("Roost_site_group"),
        "period_day": col("Period_day"),
        "artificial_lights": col("Artificial_lights"),
        "water_presence_class": col("Water_presence_class"),
        "spec1_abund": col("Spec1_abund"),
        "spec1_name": col("Spec1_name"),
        "spec2_abund": col("Spec2_abund"),
        "spec2_name": col("Spec2_name"),
        "altitude_m": col("Altitude_m"),
        "gps_time": col("GPS_time"),
        "latitude": col("Latitude"),
        "longitude": col("Longitude"),
        "elevation_m": col("Elevation_m"),
        "analysed": col("Analysed"),
        "latlon": col("Lat/Lon", "LatLon"),
    }

    photos = []
    seen = {}
    for n, raw in enumerate(rows_iter, start=2):
        def g(key):
            i = idx[key]
            return None if i is None or i >= len(raw) else raw[i]

        filename = cell_str(g("filename"))
        bird = cell_str(g("bird"))
        if not filename or not bird:
            continue
        lat = cell_num(g("latitude"))
        lon = cell_num(g("longitude"))
        if lat is None or lon is None:
            pair = cell_str(g("latlon"))
            if pair and "," in pair:
                a, b = pair.split(",", 1)
                lat = cell_num(a)
                lon = cell_num(b)
        rec = {
            "bird_id": bird,
            "filename": filename,
            "date_time": cell_str(g("date_time")),
            "address": cell_str(g("address")),
            "country": cell_str(g("country")),
            "close_city": cell_str(g("close_city")),
            "geo_desc": cell_str(g("geo_desc")),
            "quality_selected": norm_yesno(g("quality_selected")),
            "pheno_period": cell_str(g("pheno_period")),
            "residence": norm_yesno(g("residence")),
            "feather_perc": cell_num(g("feather_perc")),
            "feather_occ": norm_yesno(g("feather_occ")),
            "ciconia_num": cell_num(g("ciconia_num")),
            "env_desc_en": cell_str(g("env_desc_en")),
            "remarks": cell_str(g("remarks")),
            "altitude": cell_str(g("altitude")),
            "fly_ground": cell_str(g("fly_ground")),
            "above_ground": cell_num(g("above_ground")),
            "height_class_100m": cell_num(g("height_class_100m")),
            "thermal_updraft": cell_str(g("thermal_updraft")),
            "activity_class": cell_str(g("activity_class")),
            "agriculture_type": cell_str(g("agriculture_type")),
            "foraging_habitat_group": cell_str(g("foraging_habitat_group")),
            "roost_site_group": cell_str(g("roost_site_group")),
            "period_day": cell_str(g("period_day")),
            "artificial_lights": norm_yesno(g("artificial_lights")),
            "water_presence_class": cell_str(g("water_presence_class")),
            "spec1_abund": cell_num(g("spec1_abund")),
            "spec1_name": cell_str(g("spec1_name")),
            "spec2_abund": cell_num(g("spec2_abund")),
            "spec2_name": cell_str(g("spec2_name")),
            "altitude_m": cell_num(g("altitude_m")),
            "gps_time": cell_str(g("gps_time")),
            "latitude": lat,
            "longitude": lon,
            "elevation_m": cell_num(g("elevation_m")),
            "analysed": norm_yesno(g("analysed")),
            "is_duplicate": False,
            "needs_review": False,
        }
        rec["work_status"] = work_status(rec)
        rec["is_interesting"] = False
        rec["photo_url"] = PHOTO_RAW + filename
        if filename in seen:
            rec["is_duplicate"] = True
            rec["needs_review"] = True
            photos[seen[filename]]["is_duplicate"] = True
            photos[seen[filename]]["needs_review"] = True
        else:
            seen[filename] = len(photos)
        photos.append(rec)

    wb.close()
    return photos


def simplify_track(points, max_points=1800):
    if len(points) <= max_points:
        return points
    step = math.ceil(len(points) / max_points)
    out = points[::step]
    if out[-1] is not points[-1]:
        out.append(points[-1])
    return out


def parse_gps():
    OUT.mkdir(parents=True, exist_ok=True)
    if not GPS_CACHE.exists() or GPS_CACHE.stat().st_size < 1000:
        print("Downloading GPS…")
        urllib.request.urlretrieve(GPS_URL, GPS_CACHE)
    text = GPS_CACHE.read_text(encoding="utf-8", errors="replace")
    lines = [ln for ln in text.replace("\r", "").split("\n") if ln.strip()]
    header = [h.strip().strip('"') for h in lines[0].split("\t")]
    print("gps header", header, "rows", len(lines) - 1)
    id_i = header.index("id") if "id" in header else 0
    lon_i = header.index("lon")
    lat_i = header.index("lat")
    dt_i = header.index("DateTime") if "DateTime" in header else header.index("datetime")
    by = defaultdict(list)
    shifted = 0
    for ln in lines[1:]:
        cells = [c.strip().strip('"') for c in ln.split("\t")]
        if len(cells) == len(header) + 1:
            cells = cells[1:]
            shifted += 1
        if len(cells) < len(header):
            continue
        bird = cells[id_i].strip()
        try:
            lon = float(cells[lon_i])
            lat = float(cells[lat_i])
        except ValueError:
            continue
        if abs(lat) > 90 or abs(lon) > 180:
            continue
        dt = cells[dt_i]
        by[bird].append({"t": dt, "lat": round(lat, 6), "lon": round(lon, 6)})
    print("shifted", shifted, "birds", len(by), "points", sum(len(v) for v in by.values()))
    simplified = {k: simplify_track(v) for k, v in by.items()}
    return simplified, {k: len(v) for k, v in by.items()}


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    photos = parse_photos()
    birds = sorted({p["bird_id"] for p in photos})
    counts = defaultdict(lambda: {"all": 0, "done": 0, "draft": 0, "unstarted": 0, "rejected": 0})
    for p in photos:
        c = counts[p["bird_id"]]
        c["all"] += 1
        c[p["work_status"]] += 1

    individuals = []
    for bid in birds:
        meta = RING_MAP.get(bid, {})
        c = counts[bid]
        individuals.append(
            {
                "id": bid,
                "ring": meta.get("ring"),
                "sex": meta.get("sex"),
                "site": meta.get("site"),
                "name": meta.get("name"),
                "photo_count": c["all"],
                "done_count": c["done"],
                "draft_count": c["draft"],
                "unstarted_count": c["unstarted"],
                "rejected_count": c["rejected"],
            }
        )

    gps, gps_full_counts = parse_gps()

    status_counts = defaultdict(int)
    for p in photos:
        status_counts[p["work_status"]] += 1
    dupes = [p["filename"] for p in photos if p["is_duplicate"]]
    report = {
        "photos": len(photos),
        "unique_filenames": len({p["filename"] for p in photos}),
        "birds": len(birds),
        "status": dict(status_counts),
        "duplicate_filenames": sorted(set(dupes)),
        "gps_birds": len(gps),
        "gps_simplified_points": {k: len(v) for k, v in gps.items()},
        "gps_full_points": gps_full_counts,
        "missing_coords": sum(1 for p in photos if p["latitude"] is None),
    }
    (OUT / "seed-photos.json").write_text(json.dumps(photos, ensure_ascii=False), encoding="utf-8")
    (OUT / "seed-individuals.json").write_text(json.dumps(individuals, ensure_ascii=False, indent=2), encoding="utf-8")
    (OUT / "seed-gps.json").write_text(json.dumps(gps, ensure_ascii=False), encoding="utf-8")
    (OUT / "migration-report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(report, indent=2, ensure_ascii=False))
    print("wrote", OUT)


if __name__ == "__main__":
    main()
