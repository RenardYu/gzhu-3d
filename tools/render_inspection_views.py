#!/usr/bin/env python3
"""
广州大学 1:1 数字孪生多视角 3D 离线光栅化视觉检验渲染器 (Iteration 4 - 路面分层铺装 + 非规则蓝色至善湖/博雅桥/德馨亭专项版)
输出 4 张核心实景检验快照：
1. 09_zhishan_lake_and_central_plaza_verified.png: 图书馆周边四向差异化铺地 + 非规则多湾偏蓝至善湖 + 跨湖博雅桥 + 西岸德馨亭 + 校训塔复合广场全景
2. 11_boya_bridge_dexin_pavilion_closeup.png: “博雅桥边、德馨亭上”近景特写（检验50条主梁微拱博雅桥、桥心观景台、重檐六角飞檐德馨亭、浅水石滩与蔚蓝湖水）
3. 10_boya_bridge_commercial_and_living_zone.png: 商中过街天桥 + 广大商业中心全街区暖砂岩硬质铺装 + 梅兰竹菊 U 型合院宿舍组团硬质院落铺地
4. 12_juyuan2_u_courtyard_student_photo_match.png: 菊二 5F 走廊实拍同角度 U 型合院宿舍检验图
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
            tris.append((p0, p1, p2, (nx / ln, ny / ln, nz * 1.0 / ln), rgb))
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
        ((-hw, -hh, -hd), (hw, -hh, -hd), (hw, -hh, hd), (-hw, -hh, hd), (0, -1, 0)),
        ((hw, -hh, hd), (hw, -hh, -hd), (hw, hh, -hd), (hw, hh, hd), (1, 0, 0)),
        ((-hw, -hh, -hd), (-hw, -hh, hd), (-hw, hh, hd), (-hw, hh, -hd), (-1, 0, 0)),
    ]
    raw = []
    for v0, v1, v2, v3, n in faces:
        raw.append((v0, v1, v2, n, rgb))
        raw.append((v0, v2, v3, n, rgb))
    return transform_tris(raw, cx, cy, cz, rot_y)


def make_cone_frustum_tris(cx, cy, cz, r_top, r_bot, h, segs, rgb):
    tris = []
    y0, y1 = cy - h * 0.5, cy + h * 0.5
    for i in range(segs):
        a0 = (i / segs) * math.pi * 2
        a1 = ((i + 1) / segs) * math.pi * 2
        p00 = (cx + math.cos(a0) * r_bot, y0, cz + math.sin(a0) * r_bot)
        p10 = (cx + math.cos(a1) * r_bot, y0, cz + math.sin(a1) * r_bot)
        p11 = (cx + math.cos(a1) * r_top, y1, cz + math.sin(a1) * r_top)
        p01 = (cx + math.cos(a0) * r_top, y1, cz + math.sin(a0) * r_top)
        am = (a0 + a1) * 0.5
        n = (math.cos(am) * 0.8, 0.6, math.sin(am) * 0.8)
        tris.append((p00, p10, p11, n, rgb))
        tris.append((p00, p11, p01, n, rgb))
        if r_top > 0.01:
            tris.append(((cx, y1, cz), p11, p01, (0, 1, 0), rgb))
    return tris


def make_polygon_fan_tris(center_x, center_z, poly_xz, y_level, rgb_center, rgb_edge=None):
    tris = []
    c_pt = (center_x, y_level, center_z)
    col = rgb_edge if rgb_edge else rgb_center
    n = len(poly_xz)
    for i in range(n):
        x0, z0 = poly_xz[i]
        x1, z1 = poly_xz[(i + 1) % n]
        tris.append((c_pt, (x0, y_level, z0), (x1, y_level, z1), (0, 1, 0), col))
    return tris


def catmull_rom_closed(pts, subdiv=7):
    out = []
    n = len(pts)
    for i in range(n):
        p0 = pts[(i - 1) % n]
        p1 = pts[i]
        p2 = pts[(i + 1) % n]
        p3 = pts[(i + 2) % n]
        for s in range(subdiv):
            t = s / subdiv
            t2 = t * t
            t3 = t2 * t
            x = 0.5 * (
                (2 * p1[0])
                + (-p0[0] + p2[0]) * t
                + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2
                + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3
            )
            z = 0.5 * (
                (2 * p1[1])
                + (-p0[1] + p2[1]) * t
                + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2
                + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3
            )
            out.append((x, z))
    return out


def make_sphere_tris(cx, cy, cz, rx, ry, rz, rgb, segs=10):
    tris = []
    for i in range(segs):
        lat0 = math.pi * (-0.5 + i / segs)
        lat1 = math.pi * (-0.5 + (i + 1) / segs)
        y0, r0 = math.sin(lat0), math.cos(lat0)
        y1, r1 = math.sin(lat1), math.cos(lat1)
        for j in range(segs):
            lng0 = 2 * math.pi * (j / segs)
            lng1 = 2 * math.pi * ((j + 1) / segs)
            p00 = (cx + rx * r0 * math.cos(lng0), cy + ry * y0, cz + rz * r0 * math.sin(lng0))
            p10 = (cx + rx * r0 * math.cos(lng1), cy + ry * y0, cz + rz * r0 * math.sin(lng1))
            p11 = (cx + rx * r1 * math.cos(lng1), cy + ry * y1, cz + rz * r1 * math.sin(lng1))
            p01 = (cx + rx * r1 * math.cos(lng0), cy + ry * y1, cz + rz * r1 * math.sin(lng0))
            n = (r0 * math.cos(lng0), y0, r0 * math.sin(lng0))
            ln = math.sqrt(n[0] ** 2 + n[1] ** 2 + n[2] ** 2) or 1.0
            nn = (n[0] / ln, n[1] / ln, n[2] / ln)
            tris.append((p00, p10, p11, nn, rgb))
            tris.append((p00, p11, p01, nn, rgb))
    return tris


def build_u_dorm_tris(tx, tz, rot_y, has_mast=True):
    local = []
    tile = (0.81, 0.83, 0.82)
    white_band = (0.94, 0.95, 0.95)
    corr_wall = (0.68, 0.71, 0.70)
    steel = (0.85, 0.88, 0.91)
    dark_win = (0.14, 0.21, 0.26)
    green_tree = (0.17, 0.31, 0.15)
    green_top = (0.24, 0.40, 0.20)

    total_w, total_d, wing_t = 36.2, 37.8, 10.6
    inner_w = total_w - wing_t * 2
    pilotis_h, floor_h = 3.6, 3.32
    upper_h = 5 * floor_h
    roof_y = pilotis_h + upper_h
    parapet_h = 1.35

    left_x = -total_w * 0.5 + wing_t * 0.5
    right_x = total_w * 0.5 - wing_t * 0.5
    base_z = -total_d * 0.5 + wing_t * 0.5
    side_len = total_d - wing_t - 5.6
    side_cz = base_z + wing_t * 0.5 + side_len * 0.5
    room_d = wing_t - 2.0

    local.extend(make_box_tris(left_x - 1.0, pilotis_h + upper_h * 0.5, side_cz, room_d, upper_h, side_len, 0, corr_wall))
    local.extend(make_box_tris(left_x, roof_y + parapet_h * 0.5, side_cz, wing_t + 0.3, parapet_h, side_len, 0, tile))

    local.extend(make_box_tris(right_x + 1.0, pilotis_h + upper_h * 0.5, side_cz, room_d, upper_h, side_len, 0, corr_wall))
    local.extend(make_box_tris(right_x, roof_y + parapet_h * 0.5, side_cz, wing_t + 0.3, parapet_h, side_len, 0, tile))

    local.extend(make_box_tris(0, pilotis_h + upper_h * 0.5, base_z - 1.0, total_w, upper_h, room_d, 0, corr_wall))
    local.extend(make_box_tris(0, roof_y + parapet_h * 0.5, base_z, total_w + 0.4, parapet_h, wing_t + 0.3, 0, tile))

    in_lx = left_x + wing_t * 0.5 - 0.18
    in_rx = right_x - wing_t * 0.5 + 0.18
    in_bz = base_z + wing_t * 0.5 - 0.18
    for f in range(5):
        fy = pilotis_h + f * floor_h
        local.extend(make_box_tris(in_lx, fy + 0.12, side_cz, 0.35, 0.46, side_len, 0, tile))
        local.extend(make_box_tris(in_lx, fy + floor_h - 0.38, side_cz, 0.38, 0.42, side_len, 0, white_band))
        for ry_off in (0.52, 0.72, 0.90, 1.08):
            local.extend(make_box_tris(in_lx + 0.05, fy + ry_off, side_cz, 0.08, 0.06, side_len, 0, steel))

        local.extend(make_box_tris(in_rx, fy + 0.12, side_cz, 0.35, 0.46, side_len, 0, tile))
        local.extend(make_box_tris(in_rx, fy + floor_h - 0.38, side_cz, 0.38, 0.42, side_len, 0, white_band))
        for ry_off in (0.52, 0.72, 0.90, 1.08):
            local.extend(make_box_tris(in_rx - 0.05, fy + ry_off, side_cz, 0.08, 0.06, side_len, 0, steel))

        local.extend(make_box_tris(0, fy + 0.12, in_bz, inner_w, 0.46, 0.35, 0, tile))
        local.extend(make_box_tris(0, fy + floor_h - 0.38, in_bz, inner_w, 0.42, 0.38, 0, white_band))
        for wz in range(-8, 15, 4):
            local.extend(make_box_tris(left_x + room_d * 0.5 - 0.9, fy + 2.45, side_cz + wz * 0.85, 0.15, 0.45, 0.45, 0, dark_win))
            local.extend(make_box_tris(right_x - room_d * 0.5 + 0.9, fy + 2.45, side_cz + wz * 0.85, 0.15, 0.45, 0.45, 0, dark_win))

    tower_h = roof_y + 3.45
    tower_z = total_d * 0.5 - 3.4
    for side in (-1, 1):
        tx_loc = side * (inner_w * 0.5 - 1.0)
        local.extend(make_box_tris(tx_loc, tower_h * 0.5, tower_z, 6.2, tower_h, 6.8, 0, tile))
        local.extend(make_box_tris(tx_loc, tower_h + 0.17, tower_z, 7.6, 0.34, 8.2, 0, white_band))
        if side == 1:
            local.extend(make_box_tris(tx_loc - 3.6, (tower_h - 0.8) * 0.5, tower_z - 1.6, 1.4, tower_h - 0.8, 2.2, 0, tile))
            for f in range(1, 6):
                local.extend(make_box_tris(tx_loc - 3.05, f * floor_h + 1.6, tower_z + 0.6, 0.3, 1.9, 1.6, 0, dark_win))

    top_y = roof_y + parapet_h
    local.extend(make_box_tris(right_x - 1.2, top_y + 0.75, side_cz - 2.5, 2.1, 1.9, 3.0, 0, steel))
    local.extend(make_box_tris(right_x - 2.2, top_y + 1.2, side_cz + 2.8, 0.35, 2.4, 0.35, 0, (0.22, 0.25, 0.28)))
    if has_mast:
        local.extend(make_box_tris(right_x - 1.5, top_y + 2.4, tower_z - 5.5, 0.25, 4.8, 0.25, 0, (0.22, 0.25, 0.28)))
        local.extend(make_box_tris(right_x - 1.5, top_y + 3.7, tower_z - 5.5, 0.85, 1.5, 0.85, 0, white_band))

    local.extend(make_box_tris(-1.2, 5.5, 9.5, 0.65, 11.0, 0.65, 0, (0.28, 0.22, 0.17)))
    local.extend(make_sphere_tris(-1.2, 14.8, 10.5, 3.6, 3.4, 3.6, green_top))
    local.extend(make_sphere_tris(-2.2, 11.6, 11.2, 3.4, 2.8, 3.4, green_tree))
    local.extend(make_sphere_tris(2.4, 10.4, 13.0, 3.2, 2.6, 3.2, green_tree))
    local.extend(make_sphere_tris(0.2, 7.2, 11.8, 3.8, 3.0, 3.8, green_tree))

    return transform_tris(local, tx, 0, tz, rot_y)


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


def render_scene(tris, cam_pos, target, out_path: Path, width=960, height=600, fov_deg=46.0, dusk_sky=False):
    fb = bytearray(width * height * 3)
    zb = [0.0] * (width * height)

    for y in range(height):
        t = y / height
        if dusk_sky:
            r = int(198 + t * 48)
            g = int(202 + t * 28)
            b = int(214 + t * 6)
        else:
            r = int(162 + t * 54)
            g = int(196 + t * 36)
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
    sun = (-0.42, 0.74, 0.52)

    def to_cam(p):
        dx, dy, dz = p[0] - cam_pos[0], p[1] - cam_pos[1], p[2] - cam_pos[2]
        return (
            dx * rx + dy * ry + dz * rz,
            dx * ux + dy * uy + dz * uz,
            dx * fx + dy * fy + dz * fz,
        )

    for p0, p1, p2, n, rgb in tris:
        c0, c1, c2 = to_cam(p0), to_cam(p1), to_cam(p2)
        if c0[2] < 0.8 or c1[2] < 0.8 or c2[2] < 0.8:
            continue

        def proj(c):
            return (
                (c[0] * f_scale / (aspect * c[2]) * 0.5 + 0.5) * width,
                (-c[1] * f_scale / c[2] * 0.5 + 0.5) * height,
                1.0 / c[2],
            )

        s0, s1, s2 = proj(c0), proj(c1), proj(c2)
        area = (s1[0] - s0[0]) * (s2[1] - s0[1]) - (s1[1] - s0[1]) * (s2[0] - s0[0])
        if abs(area) < 0.35:
            continue

        min_x = max(0, int(min(s0[0], s1[0], s2[0])))
        max_x = min(width - 1, int(max(s0[0], s1[0], s2[0])) + 1)
        min_y = max(0, int(min(s0[1], s1[1], s2[1])))
        max_y = min(height - 1, int(max(s0[1], s1[1], s2[1])) + 1)
        if min_x > max_x or min_y > max_y:
            continue

        ndotl = max(0.0, n[0] * sun[0] + n[1] * sun[1] + n[2] * sun[2])
        hemi = 0.42 + 0.16 * max(0.0, n[1])
        light = min(1.16, hemi + 0.64 * ndotl)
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
    overpass_tris = load_glb_triangles(MODELS_DIR / "boya_bridge.glb")
    gate_tris = load_glb_triangles(MODELS_DIR / "main_gate.glb")

    roads = parse_roads_from_ts()

    campus = []
    campus.extend(make_box_tris(150, -1.5, 50, 2400, 0.5, 1900, 0, (0.10, 0.31, 0.44)))
    # 陆地绿地顶面严格对齐 y = -0.02m（与 Three.js landMaxY 修复严格一致，彻底杜绝草地吞没道路！）
    campus.extend(make_box_tris(185, -0.52, -20, 1480, 1.0, 1180, 0, (0.25, 0.36, 0.21)))

    # 1. 全校分区差异化硬质铺装地面系统
    campus.extend(make_box_tris(2, 0.044, 52, 142, 0.08, 68, 0.046, (0.76, 0.73, 0.68)))      # 图书馆南礼仪广场
    campus.extend(make_box_tris(-61, 0.043, -6, 24, 0.08, 98, 0.046, (0.81, 0.76, 0.67)))     # 西书香滨水广场
    campus.extend(make_box_tris(68, 0.038, 22, 46, 0.07, 86, 0.046, (0.74, 0.70, 0.65)))      # 东副楼学术内院
    campus.extend(make_box_tris(6, 0.039, -50, 118, 0.07, 26, 0.046, (0.75, 0.73, 0.69)))     # 北漫步广场
    campus.extend(make_box_tris(84, 0.043, -14, 34, 0.08, 28, -0.45, (0.81, 0.76, 0.67)))     # 天桥南桥头广场

    campus.extend(make_box_tris(-72, 0.038, 62, 74, 0.07, 44, 0.046, (0.81, 0.76, 0.67)))
    campus.extend(make_cone_frustum_tris(-88.0, 0.05, 60.4, 28.5, 29.0, 0.10, 36, (0.76, 0.73, 0.68)))
    campus.extend(make_box_tris(-88.0, 0.05, 33.5, 28, 0.09, 15, 0.046, (0.77, 0.74, 0.69)))
    campus.extend(make_box_tris(-126.0, 0.037, 46.0, 36, 0.07, 28, 0.046, (0.74, 0.70, 0.65)))

    campus.extend(make_box_tris(6.2, 0.041, 154, 134, 0.08, 128, 0.046, (0.76, 0.73, 0.68)))
    for sx in (-38, 38):
        for sz in (-31, 31):
            campus.extend(make_box_tris(6.2 + sx, 0.16, 154 + sz, 35, 0.22, 45, 0.046, (0.25, 0.40, 0.22)))
    campus.extend(make_box_tris(11, 0.039, 276, 248, 0.08, 92, 0.046, (0.76, 0.73, 0.68)))
    campus.extend(make_box_tris(232, 0.036, -88, 156, 0.07, 110, 0.34, (0.81, 0.76, 0.67)))
    campus.extend(make_box_tris(327.4, 0.035, -224.8, 72, 0.07, 52, 0.34, (0.74, 0.70, 0.65)))
    campus.extend(make_box_tris(272, 0.026, 245, 295, 0.05, 175, 0.046, (0.73, 0.70, 0.65)))
    campus.extend(make_box_tris(-208, 0.027, 88, 122, 0.05, 152, 0.046, (0.73, 0.70, 0.65)))
    campus.extend(make_box_tris(-284, 0.027, -56, 165, 0.05, 136, 0.12, (0.73, 0.70, 0.65)))
    campus.extend(make_box_tris(-148, 0.032, -184, 126, 0.06, 86, 0.18, (0.75, 0.73, 0.69)))
    for dx, dz, dw, dd, drot in [
        (275.8, -297.3, 154, 114, 0.18),
        (285.1, -418.0, 118, 72, 0.14),
        (528.0, -275.2, 158, 116, 0.16),
        (600.8, -106.8, 138, 52, -0.08),
        (415.3, -51.5, 158, 110, -0.08),
        (636.7, -0.6, 212, 104, -0.08),
    ]:
        campus.extend(make_box_tris(dx, 0.024, dz, dw, 0.048, dd, drot, (0.72, 0.69, 0.64)))

    for gz in (212, 186, 160, 134, 110):
        gx = 94 - (212 - gz) * 0.14
        campus.extend(make_box_tris(gx, 1.8, gz, 3.2, 3.3, 15.5, -0.14, (0.56, 0.16, 0.18)))

    # 2.0 【1390米合益围涌明涌段 + 暗涵洞口】（严格止于菊苑饭堂东南 [368, -202] 转入广大路地下暗涵，路面标高高于明涌跨越点以保证全校路面绝对优先展示在外层！）
    heyiwei_up = [
        (558, -424), (496, -384), (446, -344), (412, -304), (388, -268), (377, -226), (368, -202)
    ]
    heyiwei_in = [(-106, -126), (-113, -123), (-117.6, -120.5)]
    heyiwei_out = [(-138, -8), (-164, -10), (-218, -28), (-272, -48), (-332, -64), (-402, -64), (-482, -66), (-518, -68)]
    for seg_pts, w_stream in [(heyiwei_up, 9.6), (heyiwei_in, 9.8), (heyiwei_out, 8.4)]:
        campus.extend(make_ribbon_tris(seg_pts, w_stream + 2.6, 0.07, (0.74, 0.70, 0.64)))
        campus.extend(make_ribbon_tris(seg_pts, w_stream, 0.085, (0.21, 0.54, 0.66)))
        campus.extend(make_ribbon_tris(seg_pts, w_stream * 0.56, 0.095, (0.10, 0.37, 0.60)))
    campus.extend(make_box_tris(368, 0.75, -202, 12.8, 1.5, 1.8, -0.32, (0.75, 0.71, 0.65)))

    # 2.5 五级立体校道系统（标高 y=0.118~0.158m，严格高于全部暗涵与河涌交叉点，100%实现“路面绝对优先展示在外层”！）
    for rid, rtype, rw, sw, pts in roads:
        if sw > 0:
            campus.extend(make_ribbon_tris(pts, rw + sw * 2 + 0.6, 0.122, (0.77, 0.74, 0.69)))
        if rtype in ("municipal_arterial", "municipal_ring"):
            col, y = (0.14, 0.16, 0.20), 0.154
        elif rtype == "concrete_lane":
            col, y = (0.64, 0.67, 0.70), 0.120
        elif rtype == "greenway":
            col, y = (0.56, 0.24, 0.20), 0.158
        elif rtype == "warm_plaza_walk":
            col, y = (0.81, 0.75, 0.66), 0.128
        elif rtype == "campus_walkway":
            col, y = (0.63, 0.36, 0.28), 0.126
        elif rtype == "pedestrian_axis":
            col, y = (0.77, 0.74, 0.69), 0.118
        else:
            col, y = (0.18, 0.20, 0.24), 0.144
        campus.extend(make_ribbon_tris(pts, rw, y, col))
        if rid in ("middle-ring-west", "outer-ring-west"):
            campus.extend(make_ribbon_tris(pts, 3.2 if rw > 30 else 1.8, 0.30, (0.20, 0.35, 0.18)))

    # 【菊兰步桥】（横跨菊二后方合益围涌明涌直达兰苑1栋 7-11：[388.0, -268.0]）
    campus.extend(make_cone_frustum_tris(376.0, 0.14, -268.0, 5.5, 5.8, 0.22, 16, (0.81, 0.76, 0.67)))
    campus.extend(make_cone_frustum_tris(400.0, 0.14, -268.0, 5.5, 5.8, 0.22, 16, (0.81, 0.76, 0.67)))
    for bi in range(10):
        um = (bi + 0.5) / 10.0
        bx = 388.0 + (um - 0.5) * 22.0
        by = 0.58 + 0.86 * math.sin(math.pi * um)
        campus.extend(make_box_tris(bx, by - 0.16, -268.0, 2.3, 0.30, 5.2, 0.0, (0.76, 0.72, 0.66)))
        campus.extend(make_box_tris(bx, by + 0.04, -268.0, 2.3, 0.14, 4.6, 0.0, (0.48, 0.34, 0.22)))
        campus.extend(make_box_tris(bx, by + 0.55, -268.0 - 2.4, 2.2, 0.85, 0.2, 0.0, (0.84, 0.81, 0.76)))
        campus.extend(make_box_tris(bx, by + 0.55, -268.0 + 2.4, 2.2, 0.85, 0.2, 0.0, (0.84, 0.81, 0.76)))

    # 3. 【非规则多湾至善湖 + 岸线深浅渐变蔚蓝湖水（彻底根治湖面发白！）】
    lx_c, lz_c = -109.13, -36.88
    shore_ctrl = [
        (lx_c + 39.5, lz_c + 58.0),
        (lx_c + 38.2, lz_c + 36.0),
        (lx_c + 35.8, lz_c + 17.4),
        (lx_c + 38.8, lz_c + 1.0),
        (lx_c + 43.5, lz_c - 24.0),
        (lx_c + 38.0, lz_c - 54.0),
        (lx_c + 16.0, lz_c - 73.0),
        (lx_c + 4.5, lz_c - 84.0),
        (lx_c - 1.5, lz_c - 104.0),
        (lx_c - 15.5, lz_c - 104.0),
        (lx_c - 16.5, lz_c - 83.0),
        (lx_c - 33.5, lz_c - 68.0),
        (lx_c - 38.5, lz_c - 42.0),
        (lx_c - 31.0, lz_c - 16.0),
        (lx_c - 19.2, lz_c + 3.0),
        (lx_c - 18.0, lz_c + 15.5),
        (lx_c - 30.5, lz_c + 31.0),
        (lx_c - 27.5, lz_c + 55.0),
        (lx_c - 8.0, lz_c + 66.5),
        (lx_c + 19.5, lz_c + 60.5),
        (lx_c + 33.0, lz_c + 64.0),
    ]
    smooth_shore = catmull_rom_closed(shore_ctrl, subdiv=7)
    rim_poly = [(lx_c + (x - lx_c) * 1.045, lz_c + (z - lz_c) * 1.035) for x, z in smooth_shore]
    mid_water = [(lx_c + (x - lx_c) * 0.90, lz_c + (z - lz_c) * 0.92) for x, z in smooth_shore]
    deep_water = [(lx_c + (x - lx_c) * 0.64, lz_c + (z - lz_c) * 0.68) for x, z in smooth_shore]

    campus.extend(make_polygon_fan_tris(lx_c, lz_c - 8, rim_poly, 0.34, (0.74, 0.70, 0.64)))
    campus.extend(make_polygon_fan_tris(lx_c, lz_c - 8, smooth_shore, 0.41, (0.20, 0.55, 0.66)))   # 近岸浅水蓝青
    campus.extend(make_polygon_fan_tris(lx_c, lz_c - 8, mid_water, 0.45, (0.13, 0.45, 0.66)))     # 中水晴空蔚蓝
    campus.extend(make_polygon_fan_tris(lx_c, lz_c - 8, deep_water, 0.47, (0.08, 0.32, 0.56)))    # 湖心深邃宝蓝

    campus.extend(make_box_tris(lx_c - 8.5, 0.86, lz_c - 86.5, 19.5, 0.45, 6.8, 0, (0.79, 0.76, 0.71)))
    campus.extend(make_box_tris(lx_c + 37.6, 0.58, lz_c + 34.0, 7.8, 0.28, 32.0, 0.046, (0.47, 0.34, 0.23)))

    # 4. 【博雅桥】+ 东西桥头石盘 + 桥亭连廊
    ex, ez = -70.2, -19.5
    wx, wz = -127.6, -21.5
    b_mid_x, b_mid_z = (ex + wx) * 0.5, (ez + wz) * 0.5
    b_span = math.hypot(ex - wx, ez - wz)
    b_ang = -math.atan2(ez - wz, ex - wx)
    boya_local = []
    for up in (0.19, 0.39, 0.61, 0.81):
        px = (up - 0.5) * b_span
        py = 0.68 + 1.24 * math.sin(math.pi * up)
        boya_local.extend(make_box_tris(px, py * 0.5, 0, 1.4, py, 6.2, 0, (0.76, 0.73, 0.68)))
    for bi in range(50):
        u = (bi + 0.5) / 50.0
        bx = (u - 0.5) * (b_span - 2.0)
        by = 0.68 + 1.24 * math.sin(math.pi * u) - 0.16
        blen = 8.9 if abs(u - 0.5) < 0.075 else 6.15
        boya_local.extend(make_box_tris(bx, by, 0, 0.32, 0.24, blen, 0, (0.36, 0.26, 0.18)))
    for ci in range(16):
        um = (ci + 0.5) / 16.0
        cx_s = (um - 0.5) * b_span
        cy_s = 0.68 + 1.24 * math.sin(math.pi * um)
        cl = b_span / 16.0 + 0.1
        boya_local.extend(make_box_tris(cx_s, cy_s, 0, cl, 0.22, 4.6, 0, (0.48, 0.34, 0.22)))
        for side in (-1, 1):
            boya_local.extend(make_box_tris(cx_s, cy_s + 0.02, side * 2.6, cl, 0.24, 0.68, 0, (0.82, 0.79, 0.74)))
            if abs(um - 0.5) >= 0.068:
                boya_local.extend(make_box_tris(cx_s, cy_s + 0.62, side * 2.75, cl * 0.92, 0.88, 0.2, 0, (0.83, 0.80, 0.75)))
    for side in (-1, 1):
        boya_local.extend(make_box_tris(0, 1.92, side * 3.68, 7.2, 0.24, 1.65, 0, (0.81, 0.75, 0.66)))
        boya_local.extend(make_box_tris(0, 2.48, side * 4.44, 7.2, 0.92, 0.2, 0, (0.83, 0.80, 0.75)))
    campus.extend(transform_tris(boya_local, b_mid_x, 0, b_mid_z, b_ang))
    campus.extend(make_cone_frustum_tris(-67.5, 0.12, -19.5, 13.5, 14.0, 0.18, 24, (0.81, 0.75, 0.66)))
    campus.extend(make_cone_frustum_tris(-129.8, 0.12, -21.5, 9.5, 10.2, 0.18, 24, (0.81, 0.75, 0.66)))
    campus.extend(make_box_tris(-130.2, 0.24, -27.5, 7.2, 0.44, 13.0, -0.18, (0.81, 0.76, 0.67)))

    # 5. 【德馨亭】
    dx_x, dx_z = -132.0, -33.8
    campus.extend(make_cone_frustum_tris(dx_x, 0.28, dx_z, 10.8, 11.4, 0.56, 12, (0.81, 0.76, 0.67)))
    campus.extend(make_cone_frustum_tris(dx_x, 0.78, dx_z, 5.9, 6.6, 0.52, 6, (0.79, 0.76, 0.71)))
    for i in range(6):
        a = (i / 6.0) * math.pi * 2
        campus.extend(make_box_tris(dx_x + math.cos(a) * 4.65, 3.12, dx_z + math.sin(a) * 4.65, 0.48, 3.65, 0.48, 0, (0.58, 0.17, 0.18)))
    campus.extend(make_cone_frustum_tris(dx_x, 5.56, dx_z, 3.85, 7.55, 1.35, 6, (0.21, 0.25, 0.30)))
    campus.extend(make_cone_frustum_tris(dx_x, 6.45, dx_z, 3.35, 3.35, 0.78, 6, (0.56, 0.17, 0.18)))
    campus.extend(make_cone_frustum_tris(dx_x, 7.62, dx_z, 0.05, 4.95, 1.85, 6, (0.21, 0.25, 0.30)))
    campus.extend(make_sphere_tris(dx_x, 8.75, dx_z, 0.36, 0.55, 0.36, (0.86, 0.67, 0.30)))

    # 6. 全校标志性建筑、差异化双天桥与校准后的菊苑(6栋)/兰苑(6栋)/竹苑(5栋)/梅苑(7栋)
    campus.extend(transform_tris(lib_tris, 0, 0, 0, 0.046))
    campus.extend(make_box_tris(46.5, 10.8, 50.4, 45, 21.5, 31, 0.046, (0.77, 0.75, 0.72)))
    campus.extend(make_box_tris(2.5, 1.8, 56.5, 7.6, 2.3, 1.5, 0.046, (0.72, 0.61, 0.46)))
    campus.extend(transform_tris(tower_tris, -88.0, 0, 60.4, 0.046))
    campus.extend(transform_tris(gate_tris, 21.6, 0, 467.9, 0.046))
    campus.extend(transform_tris(gym_tris, 164.6, 0, -449.9, -0.35))
    campus.extend(transform_tris(arts_tris, 549.0, 0, 345.5, -0.18))
    campus.extend(transform_tris(overpass_tris, 100.5, 0, -33.8, -0.45))

    # 东侧学2门下承式蓝灰钢拱桁架天桥 [378, 46]
    campus.extend(make_box_tris(378, 6.1, 46, 5.4, 0.7, 45, -0.14, (0.21, 0.32, 0.43)))
    campus.extend(make_box_tris(378, 8.8, 46, 0.35, 2.8, 36, -0.14, (0.21, 0.32, 0.43)))
    campus.extend(make_box_tris(378, 6.6, 46, 6.0, 0.36, 41, -0.14, (0.72, 0.16, 0.39)))

    for ax, az in [(-73.1, 261.3), (99.6, 303.6)]:
        campus.extend(make_box_tris(ax - 18, 12.3, az, 22, 24.4, 54, 0.046, (0.77, 0.76, 0.73)))
        campus.extend(make_box_tris(ax + 18, 12.2, az, 22, 24.0, 54, 0.046, (0.77, 0.76, 0.73)))
        campus.extend(make_box_tris(ax, 10.2, az - 2, 16, 19.6, 20, 0.046, (0.16, 0.27, 0.35)))
        for ez in (-24, 24):
            campus.extend(make_box_tris(ax - 18, 12.5, az + ez, 22.8, 24.6, 6.2, 0.046, (0.58, 0.30, 0.24)))
            campus.extend(make_box_tris(ax + 18, 12.4, az + ez, 22.8, 24.2, 5.8, 0.046, (0.58, 0.30, 0.24)))

    for x, z in [(149.4, 284.5), (271.1, 284.4), (287.9, 198.8), (390.6, 208.2), (444.0, 336.8)]:
        campus.extend(make_box_tris(x, 12.0, z - 16, 76, 17, 15, 0.046, (0.78, 0.74, 0.68)))
        campus.extend(make_box_tris(x, 12.0, z + 16, 76, 17, 15, 0.046, (0.78, 0.74, 0.68)))
        campus.extend(make_box_tris(x, 20.8, z - 16, 77, 0.5, 16, 0.046, (0.53, 0.55, 0.57)))
        campus.extend(make_box_tris(x, 20.8, z + 16, 77, 0.5, 16, 0.046, (0.53, 0.55, 0.57)))
        campus.extend(make_box_tris(x - 36, 11.0, z, 7.2, 22, 46, 0.046, (0.59, 0.30, 0.24)))
        campus.extend(make_box_tris(x + 36, 11.0, z, 7.2, 22, 46, 0.046, (0.59, 0.30, 0.24)))

    for x, z, h in [(-199.7, 143.4, 24), (-217.1, 32.7, 25), (-327.6, -13.5, 28), (-237.6, -96.9, 24)]:
        campus.extend(make_box_tris(x, h * 0.5 + 1.8, z - 15, 84, h - 3.6, 16, 0.06, (0.73, 0.77, 0.81)))
        campus.extend(make_box_tris(x, h * 0.5 + 1.8, z + 15, 84, h - 3.6, 16, 0.06, (0.73, 0.77, 0.81)))
        campus.extend(make_box_tris(x, h + 0.3, z - 15, 85, 0.5, 16.5, 0.06, (0.52, 0.54, 0.56)))
        campus.extend(make_box_tris(x, h + 0.3, z + 15, 85, 0.5, 16.5, 0.06, (0.52, 0.54, 0.56)))
    campus.extend(make_sphere_tris(-244.0, 30.2, 48.0, 5.8, 5.8, 5.8, (0.85, 0.88, 0.92)))
    campus.extend(make_box_tris(-155.6, 17.4, -185.5, 68, 34.8, 38, 0.18, (0.78, 0.81, 0.85)))
    campus.extend(make_box_tris(-155.6, 17.4, -166.0, 62, 30.0, 2.2, 0.18, (0.58, 0.28, 0.22)))

    # 广大商中
    campus.extend(make_box_tris(230.6, 8.2, -118.0, 118, 16.5, 25, 0.34, (0.79, 0.76, 0.71)))
    campus.extend(make_box_tris(186.0, 6.8, -84.0, 24, 13.5, 54, 0.34, (0.59, 0.30, 0.24)))
    campus.extend(make_box_tris(275.0, 6.8, -84.0, 24, 13.5, 54, 0.34, (0.59, 0.30, 0.24)))
    campus.extend(make_sphere_tris(198.0, 7.5, -56.0, 14.5, 7.5, 14.5, (0.18, 0.30, 0.38)))
    campus.extend(make_box_tris(198.0, 5.0, -56.0, 29.5, 1.8, 29.5, 0.34, (0.78, 0.08, 0.18)))

    # 1) 重排后的菊苑 1–5 栋错落合院组团（中心 275.8, -297.3, rot=0.18）+ 西花园宿区羽毛球场
    j_cx, j_cz, j_rot = 275.8, -297.3, 0.18
    jc, js = math.cos(j_rot), math.sin(j_rot)
    for ox, oz, ry, mast in [
        (54.0, 30.0, math.pi, True),
        (54.0, -31.0, 0.0, False),
        (-2.0, 30.0, math.pi, False),
        (-2.0, -31.0, 0.0, True),
        (-56.0, -2.0, math.pi * 0.5, False),
    ]:
        wx_d = j_cx + ox * jc + oz * js
        wz_d = j_cz - ox * js + oz * jc
        campus.extend(build_u_dorm_tris(wx_d, wz_d, j_rot + ry, mast))
    campus.extend(make_box_tris(j_cx - 30 * jc + 22 * js, 0.18, j_cz + 30 * js + 22 * jc, 18, 0.12, 16, j_rot, (0.20, 0.42, 0.48)))

    # 2) 学4门（红棉东门）+ 菊北研究生宿舍区（B21/B22/新建研宿B23，中心 285.1, -418.0, rot=0.14）
    campus.extend(make_box_tris(181.5, 2.2, -359.3, 10, 4.2, 22, 0.06, (0.76, 0.68, 0.62)))
    g_cx, g_cz, g_rot = 285.1, -418.0, 0.14
    gc, gs = math.cos(g_rot), math.sin(g_rot)
    for ox, oz, lry, bl, bh, col in [
        (-26, 18, math.pi, 42, 20.4, (0.85, 0.81, 0.75)),
        (-22, -20, 0.0, 44, 23.6, (0.85, 0.81, 0.75)),
        (36, -1, -math.pi * 0.5, 46, 27.2, (0.84, 0.86, 0.88)),
    ]:
        wx_g = g_cx + ox * gc + oz * gs
        wz_g = g_cz - ox * gs + oz * gc
        campus.extend(make_box_tris(wx_g, bh * 0.5, wz_g, bl, bh, 15.2, g_rot + lry, col))
        campus.extend(make_box_tris(wx_g, bh * 0.5, wz_g, 5.0, bh + 0.8, 15.8, g_rot + lry, (0.61, 0.34, 0.28)))

    # 3) 兰苑 1–5 栋合院组团（中心 528.0, -275.2, rot=0.16，隔合益围涌明涌正对菊二）
    l_cx, l_cz, l_rot = 528.0, -275.2, 0.16
    lc, ls = math.cos(l_rot), math.sin(l_rot)
    for ox, oz, ry, mast in [
        (-56.0, 29.0, math.pi, True),
        (-56.0, -31.0, 0.0, False),
        (0.0, 29.0, math.pi, False),
        (0.0, -31.0, 0.0, True),
        (56.0, -1.0, -math.pi * 0.5, True),
    ]:
        wx_d = l_cx + ox * lc + oz * ls
        wz_d = l_cz - ox * ls + oz * lc
        campus.extend(build_u_dorm_tris(wx_d, wz_d, l_rot + ry, mast))

    # 4) 榕轩公寓区（榕轩1/4/5/6/7栋研究生与外教教工住宅板楼，兰苑饭堂正南广大路对面 600.8, -106.8）
    rx_cx, rx_cz, rx_rot = 600.8, -106.8, -0.08
    rc, rs = math.cos(rx_rot), math.sin(rx_rot)
    for ox, oz in [(-46, -13), (0, -13), (46, -13), (-24, 14), (26, 14)]:
        wx_r = rx_cx + ox * rc + oz * rs
        wz_r = rx_cz - ox * rs + oz * rc
        campus.extend(make_box_tris(wx_r, 9.8, wz_r, 27.6, 19.6, 13.4, rx_rot, (0.86, 0.81, 0.74)))
        campus.extend(make_box_tris(wx_r, 19.9, wz_r, 28.6, 0.55, 14.2, rx_rot, (0.63, 0.35, 0.28)))

    # 5) 竹苑 1–5 栋 U 型宿舍（中心 415.3, -51.5, rot=-0.08）
    z_cx, z_cz, z_rot = 415.3, -51.5, -0.08
    zc, zs = math.cos(z_rot), math.sin(z_rot)
    for ox, oz, ry in [(-54, -30, 0.0), (0, -30, 0.0), (54, -30, 0.0), (-46, 31, math.pi), (26, 31, math.pi)]:
        wx_z = z_cx + ox * zc + oz * zs
        wz_z = z_cz - ox * zs + oz * zc
        campus.extend(build_u_dorm_tris(wx_z, wz_z, z_rot + ry, ox >= 0))

    # 6) 梅苑 1–4/7–10 栋（6座经典U型 + 东侧7/8栋高层 + 梅苑8栋旁运动场，中心 636.7, -0.6, rot=-0.08）
    m_cx, m_cz, m_rot = 636.7, -0.6, -0.08
    mc, ms = math.cos(m_rot), math.sin(m_rot)
    for ox, oz, ry in [(-80, -28, 0.0), (-26, -28, 0.0), (28, -28, 0.0), (-76, 28, math.pi), (-22, 28, math.pi), (32, 28, math.pi)]:
        wx_m = m_cx + ox * mc + oz * ms
        wz_m = m_cz - ox * ms + oz * mc
        campus.extend(build_u_dorm_tris(wx_m, wz_m, m_rot + ry, ox < 0))
    for oz in (-30.0, 4.0):
        wx_m = m_cx + 84.0 * mc + oz * ms
        wz_m = m_cz - 84.0 * ms + oz * mc
        campus.extend(make_box_tris(wx_m, 13.8, wz_m, 46.0, 27.2, 15.6, m_rot, (0.83, 0.85, 0.87)))
    campus.extend(make_box_tris(m_cx + 84 * mc + 32 * ms, 0.2, m_cz - 84 * ms + 32 * mc, 28, 0.14, 18, m_rot, (0.20, 0.40, 0.48)))

    # 三大食堂 + 校医室 + 分设的北快递驿站 & 中快递驿站
    campus.extend(make_box_tris(327.4, 7.6, -224.8, 58, 15.2, 38, 0.34, (0.78, 0.72, 0.66)))
    campus.extend(make_box_tris(582.4, 8.2, -199.8, 72, 16.4, 46, 0.34, (0.76, 0.74, 0.70)))
    campus.extend(make_box_tris(818.2, 7.6, -20.9, 58, 15.2, 38, -0.38, (0.80, 0.74, 0.72)))
    campus.extend(make_box_tris(433.0, 8.3, -185.0, 25, 16.6, 14.8, -0.06, (0.86, 0.89, 0.91)))
    campus.extend(make_box_tris(452.0, 6.8, -183.5, 15, 13.6, 15.8, -0.06, (0.78, 0.82, 0.86)))
    campus.extend(make_box_tris(374.3, 3.1, -388.1, 36, 5.8, 18, 0.14, (0.20, 0.42, 0.64)))
    campus.extend(make_box_tris(491.1, 3.0, -182.2, 34, 5.6, 17, -0.06, (0.18, 0.45, 0.35)))

    # 视角 A（专项校验 48D643F7）：广大商业中心北侧—菊苑饭堂南段 —— 验证无明涌切路、外层100%优先展示连续广大路车行道，以及菊苑饭堂东南暗涵口！
    render_scene(
        campus,
        (158, 138, -22),
        (308, 6, -188),
        OUT_DIR / "15_guangda_road_outer_priority_culvert_verified.png",
        fov_deg=50.0,
    )

    # 视角 B（专项校验 DD9BD9F2）：重排后的菊苑1–5栋错落合院 + 学4门与菊北研究生宿舍区(B21–B23) + 菊二后方合益围涌明涌与菊兰步桥 + 对岸兰苑1–5栋！
    render_scene(
        campus,
        (245, 148, -135),
        (345, 8, -315),
        OUT_DIR / "16_juyuan_relayout_xue4_graduate_dorms_creek.png",
        fov_deg=52.0,
    )

    # 视角 C：生活区东半部全貌 —— 兰苑饭堂、中快递驿站、广大路对面榕轩1–7栋研究生/教工公寓小区、竹苑1–5栋、梅苑1–10栋及梅苑8栋旁运动场！
    render_scene(
        campus,
        (485, 195, 148),
        (585, 8, -135),
        OUT_DIR / "17_lanyuan_rongxuan_zhuyuan_meiyuan_full_living.png",
        fov_deg=52.0,
    )

    # 视角 D：全校高空鸟瞰总览（检验教学区保持完好 + 生活区重排升级 + 五级清晰路网外层优先）
    render_scene(
        campus,
        (115, 560, 740),
        (185, 0, -55),
        OUT_DIR / "14_full_campus_waterway_and_road_hierarchy.png",
        fov_deg=48.0,
    )
    print(f"Rendered Iteration 6 Living Zone & Culvert-Road Priority views to {OUT_DIR}")


if __name__ == "__main__":
    main()
