#!/usr/bin/env python3
"""
Process raw 2D wedding PNG assets (Siang & Malam) and audio files into
optimized WebP layers, sliced sprite WebPs, and mobile-friendly MP3 tracks.

Usage:
  python3 scripts/process-2d-assets.py
"""

from __future__ import annotations

import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC_SIANG = ROOT / "assets" / "assets-2d" / "asset-2d-siang"
SRC_MALAM = ROOT / "assets" / "assets-2d" / "asset-2d-malam"
SRC_AUDIO = ROOT / "assets" / "assets-audio"

OUT_BASE = ROOT / "apps" / "wedding" / "public"
OUT_2D = OUT_BASE / "images" / "2d"
OUT_AUDIO = OUT_BASE / "audio"

FFMPEG = "/opt/homebrew/bin/ffmpeg" if os.path.exists("/opt/homebrew/bin/ffmpeg") else "ffmpeg"


def run_ffmpeg(args: list[str]) -> None:
    cmd = [FFMPEG, "-v", "error", "-y", *args]
    result = subprocess.run(cmd, capture_output=True, text=True)
    if result.returncode != 0:
        print(f"FFMPEG FAILED: {' '.join(cmd)}\n{result.stderr}", file=sys.stderr)
        raise SystemExit(1)


def get_trimmed_bbox(src: Path, alpha_thresh: int = 12, pad: int = 6) -> tuple[int, int, int, int, int, int]:
    """Return (x, y, w, h, orig_w, orig_h) for pixels above alpha_thresh."""
    probe = subprocess.check_output(
        [
            FFMPEG.replace("ffmpeg", "ffprobe"),
            "-v",
            "error",
            "-select_streams",
            "v:0",
            "-show_entries",
            "stream=width,height",
            "-of",
            "csv=p=0:s=x",
            str(src),
        ],
        text=True,
    ).strip()
    orig_w, orig_h = (int(v) for v in probe.split("x"))

    scale_div = 2 if max(orig_w, orig_h) > 1200 else 1
    sw = max(1, orig_w // scale_div)
    sh = max(1, orig_h // scale_div)

    raw = subprocess.check_output(
        [
            FFMPEG,
            "-v",
            "error",
            "-i",
            str(src),
            "-vf",
            f"format=rgba,scale={sw}:{sh}",
            "-f",
            "rawvideo",
            "-",
        ]
    )
    min_x, min_y = sw, sh
    max_x, max_y = 0, 0
    for y in range(sh):
        row = y * sw * 4
        for x in range(sw):
            if raw[row + x * 4 + 3] > alpha_thresh:
                if x < min_x:
                    min_x = x
                if x > max_x:
                    max_x = x
                if y < min_y:
                    min_y = y
                if y > max_y:
                    max_y = y

    if max_x < min_x or max_y < min_y:
        return 0, 0, orig_w, orig_h, orig_w, orig_h

    x0 = max(0, min_x * scale_div - pad)
    y0 = max(0, min_y * scale_div - pad)
    x1 = min(orig_w, (max_x + 1) * scale_div + pad)
    y1 = min(orig_h, (max_y + 1) * scale_div + pad)
    return x0, y0, x1 - x0, y1 - y0, orig_w, orig_h


def export_webp(
    src: Path,
    dst: Path,
    *,
    crop: tuple[int, int, int, int] | None = None,
    max_width: int = 860,
    quality: int = 84,
    alpha_floor: int = 0,
    keep_alpha: bool = True,
) -> None:
    dst.parent.mkdir(parents=True, exist_ok=True)
    filters: list[str] = []
    if keep_alpha:
        filters.append("format=rgba")
    if crop is not None:
        cx, cy, cw, ch = crop
        filters.append(f"crop={cw}:{ch}:{cx}:{cy}")
    filters.append(f"scale='min({max_width},iw)':-2:flags=lanczos")
    if alpha_floor > 0 and keep_alpha:
        # Fast LUT alpha cleanup: removes faint invisible AI cutout residue
        ramp = alpha_floor + 6
        filters.append(
            f"lutrgb=a='if(lte(val,{alpha_floor}),0,if(lt(val,{ramp}),(val-{alpha_floor})*{ramp}/({ramp}-{alpha_floor}),val))'"
        )

    args = [
        "-i",
        str(src),
        "-vf",
        ",".join(filters),
        "-c:v",
        "libwebp",
        "-quality",
        str(quality),
        "-alpha_quality",
        "90",
        "-compression_level",
        "6",
        "-frames:v",
        "1",
        str(dst),
    ]
    run_ffmpeg(args)


def main() -> None:
    print("Processing 2D wedding assets (Siang & Malam)...")

    # Note: Midnight Batik Lantern Garden.png is currently located inside asset-2d-siang/
    malam_langit_src = (
        SRC_MALAM / "asset-2d-malam-langit.png"
        if (SRC_MALAM / "asset-2d-malam-langit.png").exists()
        else SRC_SIANG / "Midnight Batik Lantern Garden.png"
    )
    siang_bismillah_src = (
        SRC_SIANG / "asset-2d-siang-bismillah.png"
        if (SRC_SIANG / "asset-2d-siang-bismillah.png").exists()
        else SRC_SIANG / "asset-2d-bismillah.png"
    )

    themes = {
        "siang": {
            "langit": (SRC_SIANG / "asset-2d-siang-langit.png", False, 820, 82, 0),
            "tangga-pendopo": (SRC_SIANG / "asset-2d-siang-tangga-pendopo.png", True, 860, 84, 4),
            "altar": (SRC_SIANG / "asset-2d-siang-altar.png", True, 860, 84, 6),
            "pagar": (SRC_SIANG / "asset-2d-siang-pagar.png", True, 900, 84, 6),
            "calon-pengantin": (SRC_SIANG / "asset-2d-siang-calon-pengantin.png", True, 680, 86, 6),
            "calon-pengantin-duduk": (SRC_SIANG / "asset-2d-siang-calon-pengantin-duduk.png", True, 760, 86, 6),
            "calon-pengantin-pria": (SRC_SIANG / "asset-2d-siang-calon-pengantin-pria.png", True, 560, 86, 6),
            "calon-pengantin-wanita": (SRC_SIANG / "asset-2d-siang-calon-pengantin-wanita.png", True, 560, 86, 6),
            "bismillah": (siang_bismillah_src, True, 900, 88, 12),
            "bunga-sheet": SRC_SIANG / "asset-2d-siang-bunga-bunga.png",
            "creature-sheet": SRC_SIANG / "asset-2d-siang-kupu-kupu.png",
            "pillar-sheet": SRC_SIANG / "asset-2d-siang-hiasan-dinding.png",
            "bunga_floor": 14,
            "creature_floor": 8,
        },
        "malam": {
            "langit": (malam_langit_src, False, 820, 82, 0),
            "tangga-pendopo": (SRC_MALAM / "asset-2d-malam-tangga-pendopo.png", True, 860, 84, 4),
            "altar": (SRC_MALAM / "asset-2d-malam-altar.png", True, 860, 84, 6),
            "pagar": (SRC_MALAM / "asset-2d-malam-pagar.png", True, 900, 84, 6),
            "calon-pengantin": (SRC_MALAM / "asset-2d-malam-calon-pengantin.png", True, 680, 86, 6),
            "calon-pengantin-duduk": (SRC_MALAM / "asset-2d-malam-calon-pengantin-duduk.png", True, 760, 86, 6),
            "calon-pengantin-pria": (SRC_MALAM / "asset-2d-malam-calon-pengantin-pria.png", True, 560, 86, 6),
            "calon-pengantin-wanita": (SRC_MALAM / "asset-2d-malam-calon-pengantin-wanita.png", True, 560, 86, 6),
            "bismillah": (SRC_MALAM / "asset-2d-malam-bismillah.png", True, 900, 88, 8),
            "bunga-sheet": SRC_MALAM / "asset-2d-malam-bunga-bunga.png",
            "creature-sheet": SRC_MALAM / "asset-2d-malam-kunang-kunang.png",
            "pillar-sheet": SRC_MALAM / "asset-2d-malam-hiasan-dinding.png",
            "bunga_floor": 8,
            "creature_floor": 0,  # Keep soft golden firefly glow intact
        },
    }

    # Shared bounding boxes for full character/venue layers (union of Siang & Malam)
    # so switching theme cross-fades cleanly without any positional shift!
    single_keys = [
        "langit",
        "tangga-pendopo",
        "altar",
        "pagar",
        "calon-pengantin",
        "calon-pengantin-duduk",
        "calon-pengantin-pria",
        "calon-pengantin-wanita",
        "bismillah",
    ]
    union_crops: dict[str, tuple[int, int, int, int] | None] = {}
    for key in single_keys:
        if key == "langit":
            union_crops[key] = None
            continue
        s_src = themes["siang"][key][0]
        m_src = themes["malam"][key][0]
        sx, sy, sw, sh, sow, soh = get_trimmed_bbox(s_src, alpha_thresh=18, pad=10)
        mx, my, mw, mh, mow, moh = get_trimmed_bbox(m_src, alpha_thresh=18, pad=10)
        ux0 = min(sx, mx)
        uy0 = min(sy, my)
        ux1 = min(sow, max(sx + sw, mx + mw))
        uy1 = min(soh, max(sy + sh, my + mh))
        union_crops[key] = (ux0, uy0, ux1 - ux0, uy1 - uy0)

    # Shared sprite-sheet crop boxes (1448x1086 source) aligned across Siang & Malam
    pillar_crops = {
        "pillar-left": (0, 0, 560, 1086),
        "pillar-right": (888, 0, 560, 1086),
    }

    creature_crops = {
        "creature-tl": (12, 20, 610, 412),
        "creature-tr": (826, 20, 610, 412),
        "creature-center": (356, 304, 736, 488),
        "creature-bl": (12, 650, 566, 408),
        "creature-br": (868, 650, 568, 408),
    }

    bunga_crops = {
        "floral-corner-tl": (4, 0, 444, 386),
        "floral-crest-top": (512, 0, 420, 158),
        "floral-corner-tr": (1000, 0, 444, 388),
        "floral-garland-lg": (300, 132, 856, 392),
        "floral-cluster-l": (0, 360, 456, 326),
        "floral-garland-sm": (468, 458, 486, 240),
        "floral-cluster-r": (962, 362, 480, 298),
        "floral-payung-l": (308, 582, 212, 326),
        "floral-payung-r": (894, 582, 212, 326),
        "floral-basket": (494, 626, 428, 296),
        "floral-melati-l": (12, 816, 224, 264),
        "floral-melati-r": (1196, 818, 236, 264),
    }

    for theme, cfg in themes.items():
        out_dir = OUT_2D / theme
        for key in single_keys:
            src, keep_alpha, max_w, q, floor = cfg[key]
            export_webp(
                src,
                out_dir / f"{key}.webp",
                crop=union_crops[key],
                max_width=max_w,
                quality=q,
                alpha_floor=floor,
                keep_alpha=keep_alpha,
            )

        for name, box in pillar_crops.items():
            export_webp(
                cfg["pillar-sheet"],
                out_dir / f"{name}.webp",
                crop=box,
                max_width=400,
                quality=84,
                alpha_floor=6,
            )

        for name, box in creature_crops.items():
            export_webp(
                cfg["creature-sheet"],
                out_dir / f"{name}.webp",
                crop=box,
                max_width=320,
                quality=84,
                alpha_floor=cfg["creature_floor"],
            )

        for name, box in bunga_crops.items():
            max_w = 560 if name == "floral-garland-lg" else 360
            export_webp(
                cfg["bunga-sheet"],
                out_dir / f"{name}.webp",
                crop=box,
                max_width=max_w,
                quality=83,
                alpha_floor=cfg["bunga_floor"],
            )

        total_kb = sum(f.stat().st_size for f in out_dir.glob("*.webp")) / 1024
        count = len(list(out_dir.glob("*.webp")))
        print(f"  [{theme}] exported {count} WebP files -> {total_kb:.1f} KB ({total_kb/1024:.2f} MB)")

    # Optimize background audio to 128 kbps MP3
    OUT_AUDIO.mkdir(parents=True, exist_ok=True)
    audio_map = {
        "cundamani.mp3": SRC_AUDIO / "asset-cundamani.mp3",
        "gunslinger.mp3": SRC_AUDIO / "asset-gunslinger.mp3",
    }
    for out_name, src in audio_map.items():
        if not src.exists():
            print(f"  [audio] skipping missing {src}")
            continue
        dst = OUT_AUDIO / out_name
        run_ffmpeg(
            [
                "-i",
                str(src),
                "-vn",
                "-c:a",
                "libmp3lame",
                "-b:a",
                "128k",
                "-ac",
                "2",
                "-ar",
                "44100",
                str(dst),
            ]
        )
        print(f"  [audio] {out_name} -> {dst.stat().st_size/1024:.1f} KB")

    print("Done.")


if __name__ == "__main__":
    main()
