#!/usr/bin/env python3
"""
广州大学 1:1 数字孪生多视角 3D 离线光栅化视觉检验渲染器（含至善湖西迁、图书馆中心广场、校医室红十字模型及全校三级校道检验）
"""

import json
import math
import re
import struct
import sys
import zlib
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
MODELS_DIR = ROOT_DIR / "public" / "models"
ROAD_TS = ROOT_DIR / "src" / "data" / "roadNetwork.ts"
OUT_DIR = Path(sys.argv[1]) if len(sys.argv) > 1 else (ROOT_DIR / ".run" / "snapshots")


def write_png(path: Path, width: int, height: int, rgb_bytes: bytearray):
    raw = bytearray()
    stride = width * 3
    for y in range(height):
        raw.append(0)
        raw.extend(rgb_bytes[y * stride : (y + 1) * stride])

    def chunk(tag: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(bytes(raw), 6)) + chunk(b"IEND", b"")
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(png)


def load_glb_triangles(glb_path: Path):
    data = glb_path.read_bytes()
    magic, version, length = struct.unpack_from("<III", data, 0)
    assert magic == 0x46546C67
    j_len, j_type = struct.unpack_from("<II", data, 12)
    gltf = json.loads(data[20 : 20 + j_len].decode("utf-8"))
    b_off = 20 + j_len + 8
    bin_buf = data[b_off:]

    mats = gltf.get("materials", [])
    views = gltf["bufferViews"]
    accs = gltf["accessors"]
    tris = []

    for prim in gltf["meshes"][0]["primitives"]:
        mat_idx = prim.get("material", 0)
        rgba = mats[mat_idx]["pbrMetallicRoughness"]["baseColorFactor"] if mat_idx < len(mats) else [0.8, 0.8, 0.8, 1.0]
        rgb = (rgba[0], rgba[1], rgba[2])

        pos_acc = accs[prim["attributes"]["POSITION"]]
        pos_bv = views[pos_acc["bufferView"]]
        v_cnt = pos_acc["count"]
        positions = struct.unpack_from(f"<{v_cnt * 3}f", bin_buf, pos_bv.get("byteOffset", 0))

        idx_acc = accs[prim["indices"]]
        idx_bv = views[idx_acc["bufferView"]]
        i_cnt = idx_acc["count"]
        indices = struct.unpack_from(f"<{i_cnt}I", bin_buf, idx_bv.get("byteOffset", 0))

        for i in range(0, i_cnt, 3):
            i0, i1, i2 = indices[i] * 3, indices[i + 1] * 3, indices[i + 2] * 3
            p0 = (positions[i0], positions[i0 + 1], positions[i0 + 2])
            p1 = (positions[i1], positions[i1 + 1], positions[i1 + 2])
            p2 = (positions[i2], positions[i2 + 1], positions[i2 + 2])
            ux, uy, uz = p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]
            vx, vy, vz = p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]
            nx, ny, nz = uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx
            ln = math.sqrt(nx * nx + ny * ny + nz * nz) or 1.0
            tris.append((p0, p1, p2, (nx / ln, ny / ln, nz / ln), rgb))
    return tris


def transform_tris(tris, tx: float, ty: float, tz: float, rot_y: float):
    c, s = math.cos(rot_y), math.sin(rot_y)
    out = []
    for p0, p1, p2, n, rgb in tris:
        pts = []
        for x, y, z in (p0, p1, p2):
            pts.append((tx + x * c + z * s, ty + y, tz - x * s + z * c))
        rn = (n[0] * c + n[2] * s, n[1], -n[0] * s + n[2] * c)
        out.append((pts[0], pts[1], pts[2], rn, rgb))
    return out


def make_box_tris(cx, cy, cz, w, h, d, rot_y, rgb):
    hw, hh, hd = w * 0.5, h * 0.5, d * 0.5
    faces = [
        ((-hw, -hh, hd), (hw, -hh, hd), (hw, hh, hd), (-hw, hh, hd), (0, 0, 1)),
        ((hw, -hh, -hd), (-hw, -hh, -hd), (-hw, hh, -hd), (hw, hh, -hd), (0, 0, -1)),
        ((-hw, hh, hd), (hw, hh, hd), (hw, hh, -hd), (-hw, hh, -hd), (0, 1, 0)),
        ((hw, -hh, hd), (hw, -hh, -hd), (hw, hh, -hd), (hw, hh, hd), (1, 0, 0)),
        ((-hw, -hh, -hd), (-hw, -hh, hd), (-hw, hh, hd), (-hw, hh, -hd), (-1, 0, 0)),
    ]
    raw = []
    for v0, v1, v2, v3, n in faces:
        raw.append((v0, v1, v2, n, rgb))
        raw.append((v0, v2, v3, n, rgb))
    return transform_tris(raw, cx, cy, cz, rot_y)


def make_ribbon_tris(pts, width, y_level, rgb):
    tris = []
    hw = width * 0.5
    for i in range(len(pts) - 1):
        x0, z0 = pts[i]
        x1, z1 = pts[i + 1]
        dx, dz = x1 - x0, z1 - z0
        ln = math.hypot(dx, dz) or 1.0
        nx, nz = -dz / ln, dx / ln
        p0 = (x0 - nx * hw, y_level, z0 - nz * hw)
        p1 = (x0 + nx * hw, y_level, z0 + nz * hw)
        p2 = (x1 + nx * hw, y_level, z1 + nz * hw)
        p3 = (x1 - nx * hw, y_level, z1 - nz * hw)
        tris.append((p0, p1, p2, (0, 1, 0), rgb))
        tris.append((p0, p2, p3, (0, 1, 0), rgb))
    return tris


def parse_roads_from_ts():
    txt = ROAD_TS.read_text(encoding="utf-8")
    block = txt.split("export const CAMPUS_ROADS")[1].split("export const CAMPUS_CROSSWALKS")[0]
    roads = []
    for obj_m in re.finditer(r"\{[^{}]*?points:\s*\[.*?\]\s*\}", block, re.S):
        chunk = obj_m.group(0)
        rid = re.search(r"id:\s*'([^']+)'", chunk).group(1)
        rtype = re.search(r"type:\s*'([^']+)'", chunk).group(1)
        rw = float(re.search(r"width:\s*([0-9.]+)", chunk).group(1))
        sw_m = re.search(r"sidewalkWidth:\s*([0-9.]+)", chunk)
        sw = float(sw_m.group(1)) if sw_m else 0.0
        pts_str = re.search(r"points:\s*\[(.*?)\]\s*\}", chunk, re.S).group(1)
        pts = [(float(a), float(b)) for a, b in re.findall(r"\[\s*(-?[0-9.]+)\s*,\s*(-?[0-9.]+)\s*\]", pts_str)]
        roads.append((rid, rtype, rw, sw, pts))
    return roads


def render_scene(tris, cam_pos, target, out_path: Path, width=960, height=600, fov_deg=44.0):
    fb = bytearray(width * height * 3)
    zb = [0.0] * (width * height)

    for y in range(height):
        t = y / height
        r = int(178 + t * 48)
        g = int(204 + t * 34)
        b = int(228 + t * 18)
        fb[y * width * 3 : (y + 1) * width * 3] = bytes([r, g, b]) * width

    fx, fy, fz = target[0] - cam_pos[0], target[1] - cam_pos[1], target[2] - cam_pos[2]
    fl = math.sqrt(fx * fx + fy * fy + fz * fz)
    fx, fy, fz = fx / fl, fy / fl, fz / fl
    rx, ry, rz = -fz, 0.0, fx
    rl = math.sqrt(rx * rx + rz * rz) or 1.0
    rx, rz = rx / rl, rz / rl
    ux = ry * fz - rz * fy
    uy = rz * fx - rx * fz
    uz = rx * fy - ry * fx

    aspect = width / height
    f_scale = 1.0 / math.tan(math.radians(fov_deg) * 0.5)
    sun = (0.38, 0.82, 0.42)

    def to_cam(p):
        dx, dy, dz = p[0] - cam_pos[0], p[1] - cam_pos[1], p[2] - cam_pos[2]
        return (
            dx * rx + dy * ry + dz * rz,
            dx * ux + dy * uy + dz * uz,
            dx * fx + dy * fy + dz * fz,
        )

    for p0, p1, p2, n, rgb in tris:
        c0, c1, c2 = to_cam(p0), to_cam(p1), to_cam(p2)
        if c0[2] < 1.5 or c1[2] < 1.5 or c2[2] < 1.5:
            continue

        def proj(c):
            return (
                (c[0] * f_scale / (aspect * c[2]) * 0.5 + 0.5) * width,
                (-c[1] * f_scale / c[2] * 0.5 + 0.5) * height,
                1.0 / c[2],
            )

        s0, s1, s2 = proj(c0), proj(c1), proj(c2)
        area = (s1[0] - s0[0]) * (s2[1] - s0[1]) - (s1[1] - s0[1]) * (s2[0] - s0[0])
        if abs(area) < 0.5:
            continue

        min_x = max(0, int(min(s0[0], s1[0], s2[0])))
        max_x = min(width - 1, int(max(s0[0], s1[0], s2[0])) + 1)
        min_y = max(0, int(min(s0[1], s1[1], s2[1])))
        max_y = min(height - 1, int(max(s0[1], s1[1], s2[1])) + 1)
        if min_x > max_x or min_y > max_y:
            continue

        ndotl = max(0.0, n[0] * sun[0] + n[1] * sun[1] + n[2] * sun[2])
        hemi = 0.44 + 0.14 * max(0.0, n[1])
        light = min(1.18, hemi + 0.62 * ndotl)
        cr = min(255, int(rgb[0] * light * 255))
        cg = min(255, int(rgb[1] * light * 255))
        cb = min(255, int(rgb[2] * light * 255))

        inv_area = 1.0 / area
        for py in range(min_y, max_y + 1):
            yc = py + 0.5
            row_off = py * width
            for px in range(min_x, max_x + 1):
                xc = px + 0.5
                w0 = ((s1[0] - xc) * (s2[1] - yc) - (s1[1] - yc) * (s2[0] - xc)) * inv_area
                w1 = ((s2[0] - xc) * (s0[1] - yc) - (s2[1] - yc) * (s0[0] - xc)) * inv_area
                w2 = 1.0 - w0 - w1
                if w0 >= 0 and w1 >= 0 and w2 >= 0:
                    inv_z = w0 * s0[2] + w1 * s1[2] + w2 * s2[2]
                    idx = row_off + px
                    if inv_z > zb[idx]:
                        zb[idx] = inv_z
                        b_idx = idx * 3
                        fb[b_idx] = cr
                        fb[b_idx + 1] = cg
                        fb[b_idx + 2] = cb

    write_png(out_path, width, height, fb)


def main():
    lib_tris = load_glb_triangles(MODELS_DIR / "library_main.glb")
    tower_tris = load_glb_triangles(MODELS_DIR / "motto_tower.glb")
    gym_tris = load_glb_triangles(MODELS_DIR / "gymnasium.glb")
    arts_tris = load_glb_triangles(MODELS_DIR / "performing_arts.glb")
    boya_tris = load_glb_triangles(MODELS_DIR / "boya_bridge.glb")
    gate_tris = load_glb_triangles(MODELS_DIR / "main_gate.glb")

    roads = parse_roads_from_ts()

    campus = []
    campus.extend(make_box_tris(150, -1.5, 50, 2400, 0.5, 1900, 0, (0.12, 0.30, 0.34)))
    campus.extend(make_box_tris(185, -0.6, -20, 1460, 1.0, 1140, 0, (0.30, 0.41, 0.25)))

    # 图书馆正南侧【图书馆中心广场】（四块对称草坪花池 + 贯通礼仪广场）
    campus.extend(make_box_tris(6.2, 0.12, 154, 118, 0.2, 128, 0.046, (0.81, 0.79, 0.74)))
    for sx in (-36, 36):
        for sz in (-31, 31):
            campus.extend(make_box_tris(6.2 + sx, 0.22, 154 + sz, 34, 0.25, 45, 0.046, (0.31, 0.45, 0.27)))

    # 校训塔圆形花岗岩广场 + 图书馆西侧【至善湖】水面 + 东西折桥 + 西北岸德馨亭
    campus.extend(make_box_tris(-88.0, 0.14, 60.4, 52, 0.2, 52, 0.046, (0.83, 0.81, 0.76)))
    campus.extend(make_box_tris(-109.0, 0.45, -37.0, 76, 0.2, 114, 0.046, (0.13, 0.38, 0.45)))
    campus.extend(make_box_tris(-109.0, 0.90, -35.0, 74, 0.3, 5.2, 0.03, (0.54, 0.38, 0.26)))
    campus.extend(make_box_tris(-127.0, 3.2, -77.0, 10, 6.4, 10, 0.2, (0.62, 0.26, 0.24)))

    for rid, rtype, rw, sw, pts in roads:
        if sw > 0:
            campus.extend(make_ribbon_tris(pts, rw + sw * 2 + 0.6, 0.18, (0.75, 0.73, 0.69)))
        if rtype in ("municipal_arterial", "municipal_ring"):
            col, y = (0.19, 0.21, 0.25), 0.28
        elif rtype == "greenway":
            col, y = (0.58, 0.26, 0.22), 0.30
        elif rtype == "campus_walkway":
            col, y = (0.62, 0.38, 0.31), 0.25
        elif rtype == "pedestrian_axis":
            col, y = (0.80, 0.77, 0.72), 0.22
        else:
            col, y = (0.24, 0.27, 0.32), 0.26
        campus.extend(make_ribbon_tris(pts, rw, y, col))
        if rid in ("middle-ring-west", "outer-ring-west"):
            campus.extend(make_ribbon_tris(pts, 3.2 if rw > 30 else 1.8, 0.40, (0.30, 0.43, 0.25)))

    campus.extend(transform_tris(lib_tris, 0, 0, 0, 0.046))
    campus.extend(transform_tris(tower_tris, -88.0, 0, 60.4, 0.046))
    campus.extend(transform_tris(gate_tris, 21.6, 0, 467.9, 0.046))
    campus.extend(transform_tris(gym_tris, 164.6, 0, -449.9, -0.35))
    campus.extend(transform_tris(arts_tris, 549.0, 0, 345.5, -0.18))
    campus.extend(transform_tris(boya_tris, 100.5, 0, -33.8, -0.45))

    campus.extend(make_box_tris(-73.1, 12.3, 261.3, 78, 24.6, 58, 0.046, (0.83, 0.84, 0.86)))
    campus.extend(make_box_tris(99.6, 12.3, 303.6, 78, 24.6, 58, 0.046, (0.83, 0.84, 0.86)))
    for x, z in [(149.4, 284.5), (271.1, 284.4), (287.9, 198.8), (390.6, 208.2), (444.0, 336.8), (500.0, 157.8), (643.4, 180.0)]:
        campus.extend(make_box_tris(x, 10.5, z, 78, 21, 46, 0.046, (0.85, 0.83, 0.79)))
    for x, z, h in [(-199.7, 143.4, 24), (-217.1, 32.7, 25), (-327.6, -13.5, 28), (-237.6, -96.9, 24), (-155.6, -185.5, 35), (-227.3, -296.2, 24)]:
        campus.extend(make_box_tris(x, h * 0.5, z, 86, h, 48, 0.12, (0.81, 0.83, 0.86)))
    campus.extend(make_box_tris(-2, 0.35, -451.3, 96, 0.3, 178, -0.22, (0.61, 0.27, 0.23)))
    campus.extend(make_box_tris(-2, 0.5, -451.3, 66, 0.3, 104, -0.22, (0.25, 0.44, 0.26)))
    campus.extend(make_box_tris(230.6, 8.2, -89.1, 122, 16.5, 86, 0.34, (0.84, 0.78, 0.72)))
    for gx, gz in [(284.9, -292.9), (407.8, -67.0), (520.5, -251.9), (622.9, -55.9)]:
        for ox in (-38, 34):
            for oz in (-38, 0, 38):
                campus.extend(make_box_tris(gx + ox, 11.0, gz + oz, 58, 21.8, 15.6, 0.04, (0.88, 0.85, 0.80)))

    # 菊苑饭堂、兰苑饭堂、梅苑饭堂
    campus.extend(make_box_tris(327.2, 7.6, -225.6, 58, 15.2, 38, 0.34, (0.84, 0.74, 0.66)))
    campus.extend(make_box_tris(581.9, 8.2, -200.5, 72, 16.4, 46, 0.34, (0.82, 0.79, 0.74)))
    campus.extend(make_box_tris(817.5, 7.6, -21.0, 58, 15.2, 38, -0.38, (0.84, 0.76, 0.72)))

    # 校医室（广州大学门诊部：4层主门诊楼 + 3层加建翼楼 + 屋顶醒目立体红十字塔标）
    campus.extend(make_box_tris(419.0, 8.3, -172.0, 26, 16.6, 15.2, 0.04, (0.93, 0.95, 0.97)))
    campus.extend(make_box_tris(439.0, 6.8, -170.5, 16, 13.6, 16.4, 0.04, (0.86, 0.89, 0.92)))
    campus.extend(make_box_tris(419.0, 19.2, -165.0, 5.2, 1.4, 1.5, 0.04, (0.84, 0.14, 0.14)))
    campus.extend(make_box_tris(419.0, 19.2, -165.0, 1.5, 4.4, 1.5, 0.04, (0.84, 0.14, 0.14)))

    # 北/中快递驿站
    campus.extend(make_box_tris(442.0, 3.0, -332.0, 40, 6.0, 18, 0.16, (0.82, 0.85, 0.88)))

    # 1. 与用户截图 C49123C1 完全一致的视角（东北向西南俯瞰：图书馆、图书馆西侧至善湖、校训塔、理科北楼及南侧图书馆中心广场）
    render_scene(campus, (-15, 235, -225), (-85, 10, 35), OUT_DIR / "09_zhishan_lake_and_central_plaza_verified.png")
    # 2. 与用户截图 41807F12 完全一致的生活区视角（菊苑饭堂、竹苑、兰苑之间的校医室及红十字塔标）
    render_scene(campus, (285, 175, -15), (432, 8, -185), OUT_DIR / "10_campus_clinic_living_zone_verified.png")
    # 3. 校准后的“一塔湖图同框”明信片视角（从至善湖西北岸桃李园望向东南：至善湖+图书馆+校训塔同框）
    render_scene(campus, (-178, 46, -122), (-52, 15, 22), OUT_DIR / "11_one_tower_lake_lib_true_framing.png")
    print(f"Rendered Zhishan Lake & Campus Clinic verification views to {OUT_DIR}")


if __name__ == "__main__":
    main()
