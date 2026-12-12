#!/usr/bin/env python3
"""
广州大学（大学城校区）1:1 数字孪生独立三维建筑资产与 GeoJSON 生成工具 (Iteration 3 - 写实立面与细节增强版)
增强记录：
1. library_main.glb: 新增 1F 裙房密集书库窗列与中梃（告别大白块基座）、2F 礼仪主入口凹廊旋转玻璃门厅与金属雨棚、东西侧翼陶土红竖向服务核、屋顶中央空调冷却机组与百叶围挡。
2. boya_bridge.glb: 新增广州天桥最具代表性的两侧紫红色【簕杜鹃（三角梅）空中花廊花箱】、钢箱梁纵向结构腹板肋、廊顶轻钢横梁以及引桥梯道金属扶手栏杆。
3. motto_tower.glb: 新增四柱之间深灰竖向金属百叶格栅、陶土红基座叠级压顶、四面石英钟深色金属外圈与立体刻度、校训牌匾赤红石材背板。
4. gymnasium.glb: 新增首层运动员与观众落地玻璃门厅及柱列、二层环幕竖向铝合金遮阳翼片、屋脊通风百叶天窗。
5. performing_arts.glb: 新增弧形前厅外圈 V 形现代斜撑柱廊、迎宾悬挑雨棚、后部舞台机械塔百叶排烟窗与装卸卷闸门。
6. main_gate.glb: 新增人车分流智能红白道闸杆、行人刷卡通道顶棚、大理石礼仪景墙立体凹凸压线。
"""

import json
import math
import struct
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
MODELS_DIR = ROOT_DIR / "public" / "models"
GEO_DIR = ROOT_DIR / "public" / "geo"


class GlbBuilder:
    def __init__(self, name: str):
        self.name = name
        self.materials = []
        self.mat_primitives = {}

    def add_material(self, name: str, rgba, metallic: float = 0.05, roughness: float = 0.75, alpha_blend: bool = False) -> int:
        idx = len(self.materials)
        mat = {
            "name": name,
            "pbrMetallicRoughness": {
                "baseColorFactor": list(rgba),
                "metallicFactor": metallic,
                "roughnessFactor": roughness,
            },
            "doubleSided": True,
        }
        if alpha_blend:
            mat["alphaMode"] = "BLEND"
        self.materials.append(mat)
        self.mat_primitives[idx] = {"pos": [], "norm": [], "idx": []}
        return idx

    def _append_quad(self, mat_idx: int, p0, p1, p2, p3, normal):
        buf = self.mat_primitives[mat_idx]
        base = len(buf["pos"]) // 3
        for p in (p0, p1, p2, p3):
            buf["pos"].extend(p)
            buf["norm"].extend(normal)
        buf["idx"].extend([base, base + 1, base + 2, base, base + 2, base + 3])

    def _append_tri(self, mat_idx: int, p0, p1, p2):
        ux, uy, uz = p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]
        vx, vy, vz = p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]
        nx = uy * vz - uz * vy
        ny = uz * vx - ux * vz
        nz = ux * vy - uy * vx
        ln = math.sqrt(nx * nx + ny * ny + nz * nz) or 1.0
        n = (nx / ln, ny / ln, nz / ln)
        buf = self.mat_primitives[mat_idx]
        base = len(buf["pos"]) // 3
        for p in (p0, p1, p2):
            buf["pos"].extend(p)
            buf["norm"].extend(n)
        buf["idx"].extend([base, base + 1, base + 2])

    def add_box(self, mat_idx: int, w: float, h: float, d: float, cx: float, cy: float, cz: float, rot_y: float = 0.0):
        hw, hh, hd = w * 0.5, h * 0.5, d * 0.5
        cos_r, sin_r = math.cos(rot_y), math.sin(rot_y)

        def tr(lx, ly, lz):
            rx = lx * cos_r + lz * sin_r
            rz = -lx * sin_r + lz * cos_r
            return (cx + rx, cy + ly, cz + rz)

        def tr_n(nx, ny, nz):
            return (nx * cos_r + nz * sin_r, ny, -nx * sin_r + nz * cos_r)

        faces = [
            ((-hw, -hh, hd), (hw, -hh, hd), (hw, hh, hd), (-hw, hh, hd), (0, 0, 1)),
            ((hw, -hh, -hd), (-hw, -hh, -hd), (-hw, hh, -hd), (hw, hh, -hd), (0, 0, -1)),
            ((-hw, hh, hd), (hw, hh, hd), (hw, hh, -hd), (-hw, hh, -hd), (0, 1, 0)),
            ((-hw, -hh, -hd), (hw, -hh, -hd), (hw, -hh, hd), (-hw, -hh, hd), (0, -1, 0)),
            ((hw, -hh, hd), (hw, -hh, -hd), (hw, hh, -hd), (hw, hh, hd), (1, 0, 0)),
            ((-hw, -hh, -hd), (-hw, -hh, hd), (-hw, hh, hd), (-hw, hh, -hd), (-1, 0, 0)),
        ]
        for v0, v1, v2, v3, n in faces:
            self._append_quad(mat_idx, tr(*v0), tr(*v1), tr(*v2), tr(*v3), tr_n(*n))

    def add_cylinder(
        self,
        mat_idx: int,
        r_top: float,
        r_bot: float,
        h: float,
        cx: float,
        cy: float,
        cz: float,
        segs: int = 32,
        scale_x: float = 1.0,
        scale_z: float = 1.0,
    ):
        y0, y1 = cy - h * 0.5, cy + h * 0.5
        for i in range(segs):
            a0 = (i / segs) * math.pi * 2
            a1 = ((i + 1) / segs) * math.pi * 2
            p00 = (cx + math.cos(a0) * r_bot * scale_x, y0, cz + math.sin(a0) * r_bot * scale_z)
            p10 = (cx + math.cos(a1) * r_bot * scale_x, y0, cz + math.sin(a1) * r_bot * scale_z)
            p11 = (cx + math.cos(a1) * r_top * scale_x, y1, cz + math.sin(a1) * r_top * scale_z)
            p01 = (cx + math.cos(a0) * r_top * scale_x, y1, cz + math.sin(a0) * r_top * scale_z)
            nx = math.cos((a0 + a1) * 0.5)
            nz = math.sin((a0 + a1) * 0.5)
            self._append_quad(mat_idx, p00, p10, p11, p01, (nx, 0.0, nz))
            self._append_tri(mat_idx, (cx, y1, cz), p11, p01)
            self._append_tri(mat_idx, (cx, y0, cz), p00, p10)

    def add_vault_arch(
        self,
        mat_idx: int,
        radius_z: float,
        height_y: float,
        length_x: float,
        cx: float,
        cy: float,
        cz: float,
        segs: int = 28,
        thickness: float = 0.65,
        gable_glass_mat: int = -1,
    ):
        hx = length_x * 0.5
        for i in range(segs):
            a0 = (i / segs) * math.pi
            a1 = ((i + 1) / segs) * math.pi
            z0_out, y0_out = cz + math.cos(a0) * radius_z, cy + math.sin(a0) * height_y
            z1_out, y1_out = cz + math.cos(a1) * radius_z, cy + math.sin(a1) * height_y
            z0_in, y0_in = cz + math.cos(a0) * (radius_z - thickness), cy + math.sin(a0) * (height_y - thickness)
            z1_in, y1_in = cz + math.cos(a1) * (radius_z - thickness), cy + math.sin(a1) * (height_y - thickness)

            am = (a0 + a1) * 0.5
            n_out = (0.0, math.sin(am), math.cos(am))
            self._append_quad(
                mat_idx,
                (cx - hx, y0_out, z0_out),
                (cx + hx, y0_out, z0_out),
                (cx + hx, y1_out, z1_out),
                (cx - hx, y1_out, z1_out),
                n_out,
            )
            self._append_quad(
                mat_idx,
                (cx + hx, y0_in, z0_in),
                (cx + hx, y1_in, z1_in),
                (cx + hx, y1_out, z1_out),
                (cx + hx, y0_out, z0_out),
                (1.0, 0.0, 0.0),
            )
            self._append_quad(
                mat_idx,
                (cx - hx, y0_out, z0_out),
                (cx - hx, y1_out, z1_out),
                (cx - hx, y1_in, z1_in),
                (cx - hx, y0_in, z0_in),
                (-1.0, 0.0, 0.0),
            )
            if gable_glass_mat >= 0:
                self._append_tri(gable_glass_mat, (cx + hx - 1.5, cy, cz), (cx + hx - 1.5, y0_in, z0_in), (cx + hx - 1.5, y1_in, z1_in))
                self._append_tri(gable_glass_mat, (cx - hx + 1.5, cy, cz), (cx - hx + 1.5, y1_in, z1_in), (cx - hx + 1.5, y0_in, z0_in))

    def save(self, out_path: Path):
        bin_chunks = bytearray()
        buffer_views = []
        accessors = []
        primitives = []

        for mat_idx, buf in self.mat_primitives.items():
            if not buf["idx"]:
                continue
            pos = buf["pos"]
            norm = buf["norm"]
            idx = buf["idx"]
            v_count = len(pos) // 3

            xs, ys, zs = pos[0::3], pos[1::3], pos[2::3]
            p_min = [min(xs), min(ys), min(zs)]
            p_max = [max(xs), max(ys), max(zs)]

            pos_bytes = struct.pack(f"<{len(pos)}f", *pos)
            pos_off = len(bin_chunks)
            bin_chunks.extend(pos_bytes)
            buffer_views.append({"buffer": 0, "byteOffset": pos_off, "byteLength": len(pos_bytes), "target": 34962})
            pos_acc = len(accessors)
            accessors.append({
                "bufferView": len(buffer_views) - 1,
                "componentType": 5126,
                "count": v_count,
                "type": "VEC3",
                "min": p_min,
                "max": p_max,
            })

            norm_bytes = struct.pack(f"<{len(norm)}f", *norm)
            norm_off = len(bin_chunks)
            bin_chunks.extend(norm_bytes)
            buffer_views.append({"buffer": 0, "byteOffset": norm_off, "byteLength": len(norm_bytes), "target": 34962})
            norm_acc = len(accessors)
            accessors.append({
                "bufferView": len(buffer_views) - 1,
                "componentType": 5126,
                "count": v_count,
                "type": "VEC3",
            })

            idx_bytes = struct.pack(f"<{len(idx)}I", *idx)
            idx_off = len(bin_chunks)
            bin_chunks.extend(idx_bytes)
            buffer_views.append({"buffer": 0, "byteOffset": idx_off, "byteLength": len(idx_bytes), "target": 34963})
            idx_acc = len(accessors)
            accessors.append({
                "bufferView": len(buffer_views) - 1,
                "componentType": 5125,
                "count": len(idx),
                "type": "SCALAR",
            })

            primitives.append({
                "attributes": {"POSITION": pos_acc, "NORMAL": norm_acc},
                "indices": idx_acc,
                "material": mat_idx,
            })

        while len(bin_chunks) % 4 != 0:
            bin_chunks.append(0)

        gltf = {
            "asset": {"version": "2.0", "generator": "GZHU-1to1-DigitalTwin-AssetBuilder-v3"},
            "scene": 0,
            "scenes": [{"name": self.name, "nodes": [0]}],
            "nodes": [{"name": self.name, "mesh": 0}],
            "meshes": [{"name": self.name, "primitives": primitives}],
            "materials": self.materials,
            "bufferViews": buffer_views,
            "accessors": accessors,
            "buffers": [{"byteLength": len(bin_chunks)}],
        }

        json_bytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
        while len(json_bytes) % 4 != 0:
            json_bytes += b" "

        total_len = 12 + 8 + len(json_bytes) + 8 + len(bin_chunks)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        with open(out_path, "wb") as f:
            f.write(struct.pack("<III", 0x46546C67, 2, total_len))
            f.write(struct.pack("<II", len(json_bytes), 0x4E4F534A))
            f.write(json_bytes)
            f.write(struct.pack("<II", len(bin_chunks), 0x004E4942))
            f.write(bin_chunks)


def build_library_glb():
    b = GlbBuilder("GZHU_Library_Main")
    m_stone_light = b.add_material("Granite_Light", (0.79, 0.76, 0.71, 1.0), 0.04, 0.74)
    m_stone_warm = b.add_material("Granite_Warm", (0.71, 0.67, 0.61, 1.0), 0.04, 0.78)
    m_terracotta = b.add_material("Base_Terracotta", (0.59, 0.30, 0.24, 1.0), 0.04, 0.76)
    m_glass = b.add_material("Curtain_Glass_Coated", (0.14, 0.24, 0.32, 0.90), 0.35, 0.12, True)
    m_warm_glass = b.add_material("Lobby_Warm_Glass", (0.84, 0.76, 0.62, 1.0), 0.18, 0.24)
    m_silver = b.add_material("Aluminum_Sunshade", (0.77, 0.80, 0.84, 1.0), 0.55, 0.34)
    m_dark = b.add_material("Mullion_DarkSteel", (0.18, 0.22, 0.26, 1.0), 0.62, 0.42)
    m_grass = b.add_material("Roof_Garden_Lawn", (0.28, 0.41, 0.24, 1.0), 0.0, 0.92)

    # 1F 花岗岩厚重裙房基座 (高 5.2m) + 二层平台女儿墙玻璃栏板 + 首层密集书库与自习室真实窗列
    b.add_box(m_stone_warm, 112.0, 5.2, 72.0, 0.0, 2.6, -2.0)
    b.add_box(m_stone_light, 113.4, 0.45, 73.4, 0.0, 5.25, -2.0)
    # 首层四向带形采光窗与深灰铝合金竖梃（消除裙房纯色大盒子感）
    for side in (-1, 1):
        b.add_box(m_glass, 36.0, 2.5, 72.5, side * 35.0, 2.7, -2.0)
        for wz in range(-32, 33, 6):
            b.add_box(m_dark, 36.4, 2.6, 0.28, side * 35.0, 2.7, wz - 2.0)
    b.add_box(m_glass, 94.0, 2.5, 1.2, 0.0, 2.7, -37.6)
    # 1F 礼仪大台阶下方首层门厅与读者服务通道
    b.add_box(m_warm_glass, 20.0, 3.4, 2.4, 0.0, 1.9, 33.4)

    # 二层大平台边缘安全夹胶玻璃护栏
    for side in (-1, 1):
        b.add_box(m_glass, 38.0, 1.05, 0.18, side * 36.0, 5.95, 34.2)

    # 南向直通二层平台的 28m 宽花岗岩礼仪大台阶 + 中央御道分流扶手栏杆
    for s in range(10):
        step_h = 0.52
        cur_h = (s + 1) * step_h
        b.add_box(m_stone_light, 28.0, cur_h, 1.4, 0.0, cur_h * 0.5, 46.6 - s * 1.35)
    b.add_box(m_stone_warm, 1.8, 5.8, 14.5, -14.9, 2.9, 40.5)
    b.add_box(m_stone_warm, 1.8, 5.8, 14.5, 14.9, 2.9, 40.5)
    b.add_box(m_dark, 0.18, 0.95, 13.8, 0.0, 3.4, 40.4)

    # 二层主入口门厅雨棚与暖光刷卡闸机门斗
    b.add_box(m_warm_glass, 18.0, 4.4, 4.2, 0.0, 7.4, 26.8)
    b.add_box(m_silver, 22.0, 0.45, 5.8, 0.0, 9.8, 29.2)

    # 东西两侧 2F-5F 阶梯阅览双翼 + 岭南陶土红竖向楼梯电梯服务核 + 外遮阳百叶肋
    for side in (-1, 1):
        wx = side * 36.5
        b.add_box(m_stone_light, 38.0, 17.15, 58.0, wx, 13.78, -4.0)
        # 侧翼外端与背侧陶土红电梯/消防楼梯竖向体块（赋予真实色彩对比与现代高校建筑层次）
        b.add_box(m_terracotta, 6.2, 17.55, 14.5, side * 53.2, 13.98, -14.0)
        b.add_box(m_terracotta, 9.5, 17.55, 5.2, wx, 13.98, -33.2)

        for fl in range(4):
            fy = 7.4 + fl * 4.12
            b.add_box(m_glass, 34.4, 2.52, 58.6, wx, fy, -4.0)
            b.add_box(m_silver, 35.6, 0.34, 59.5, wx, fy + 1.40, -4.0)
            b.add_box(m_dark, 35.0, 0.18, 59.0, wx, fy - 1.28, -4.0)
        for k in range(-4, 5):
            b.add_box(m_stone_light, 0.92, 17.15, 59.6, wx + k * 4.0, 13.78, -4.0)
        for kz in range(-6, 7):
            b.add_box(m_dark, 38.6, 16.8, 0.24, wx, 13.78, -4.0 + kz * 4.2)

    # 中央半圆弧通高采光玻璃中庭 + 竖向隐框幕墙龙骨 + 5道银灰水平遮阳环
    b.add_cylinder(m_glass, 23.5, 23.5, 17.2, 0.0, 13.8, 8.0, segs=36, scale_x=1.18, scale_z=0.82)
    for ly in (7.8, 11.4, 15.0, 18.6, 21.9):
        b.add_cylinder(m_silver, 24.15, 24.15, 0.36, 0.0, ly, 8.0, segs=36, scale_x=1.18, scale_z=0.82)
    for ang_i in range(18):
        ang = (ang_i / 18.0) * math.pi * 2
        mx = math.cos(ang) * 23.7 * 1.18
        mz = 8.0 + math.sin(ang) * 23.7 * 0.82
        b.add_box(m_dark, 0.28, 17.1, 0.28, mx, 13.8, mz)

    # 南主立面高耸门廊石柱列 (y: 5.2m -> 22.42m)
    for px in (-21.0, -13.0, -5.5, 5.5, 13.0, 21.0):
        b.add_box(m_stone_light, 1.5, 17.22, 1.5, px, 13.81, 29.0)
        b.add_box(m_stone_warm, 1.9, 0.85, 1.9, px, 5.62, 29.0)

    # 标志性大悬挑现代水平飘板屋盖 + 深灰金属挑檐包边
    for gx in range(4):
        for gz in range(3):
            bw, bd = 116.0 / 4.0, 75.0 / 3.0
            bx = -58.0 + (gx + 0.5) * bw
            bz = -38.0 + (gz + 0.5) * bd
            b.add_box(m_stone_light, bw - 0.06, 1.25, bd - 0.06, bx, 23.05, bz)
    for side in (-1, 1):
        b.add_box(m_dark, 116.6, 0.30, 0.36, 0.0, 23.48, -0.5 + side * 37.65)
        b.add_box(m_dark, 0.36, 0.30, 75.6, side * 58.15, 23.48, -0.5)

    # 屋顶两侧生态绿化花园池 + 北侧中央空调冷却塔与金属百叶设备房（航拍真实屋面细节！）
    for side in (-1, 1):
        b.add_box(m_stone_warm, 28.4, 0.45, 42.0, side * 39.5, 23.95, -1.0)
        b.add_box(m_grass, 27.2, 0.52, 40.8, side * 39.5, 24.02, -1.0)
        # 屋顶北端空调冷水机组群与百叶围挡
        b.add_box(m_dark, 18.0, 2.2, 8.2, side * 34.0, 24.8, -29.0)
        for cx_off in (-5.2, 0.0, 5.2):
            b.add_cylinder(m_silver, 1.8, 1.8, 2.4, side * 34.0 + cx_off, 25.0, -29.0, segs=16)

    # 中央高侧窗采光冠顶与钢构井字采光肋
    b.add_cylinder(m_stone_light, 18.2, 18.6, 0.9, 0.0, 24.18, 4.0, segs=32, scale_x=1.12, scale_z=0.76)
    b.add_cylinder(m_glass, 17.6, 17.8, 1.5, 0.0, 25.35, 4.0, segs=32, scale_x=1.12, scale_z=0.76)
    b.add_cylinder(m_silver, 19.6, 19.6, 0.65, 0.0, 26.42, 4.0, segs=32, scale_x=1.12, scale_z=0.76)

    b.save(MODELS_DIR / "library_main.glb")


def build_motto_tower_glb():
    b = GlbBuilder("GZHU_Motto_Clock_Tower")
    m_granite = b.add_material("Tower_Granite", (0.81, 0.78, 0.73, 1.0), 0.04, 0.72)
    m_warm = b.add_material("Granite_Warm", (0.72, 0.68, 0.62, 1.0), 0.04, 0.76)
    m_terracotta = b.add_material("Base_Terracotta", (0.58, 0.31, 0.25, 1.0), 0.04, 0.76)
    m_crimson = b.add_material("Crimson_PlaqueBase", (0.52, 0.16, 0.17, 1.0), 0.08, 0.65)
    m_steel = b.add_material("Crown_DarkSteel", (0.20, 0.24, 0.28, 1.0), 0.64, 0.40)
    m_clock = b.add_material("Clock_Face", (0.96, 0.93, 0.86, 1.0), 0.1, 0.25)
    m_glass = b.add_material("Core_Glass", (0.16, 0.25, 0.32, 0.88), 0.35, 0.12, True)

    # 三级圆形叠级花岗岩礼仪台基
    b.add_cylinder(m_warm, 22.0, 23.5, 0.36, 0.0, 0.18, 0.0, segs=48)
    b.add_cylinder(m_granite, 14.0, 15.2, 0.42, 0.0, 0.56, 0.0, segs=40)
    b.add_cylinder(m_warm, 9.6, 10.4, 0.45, 0.0, 0.98, 0.0, segs=36)

    # 陶土红石材基座 + 四向赤红校训碑刻框座
    b.add_box(m_terracotta, 8.6, 4.2, 8.6, 0.0, 3.2, 0.0)
    b.add_box(m_crimson, 7.2, 2.2, 8.85, 0.0, 3.1, 0.0)
    b.add_box(m_crimson, 8.85, 2.2, 7.2, 0.0, 3.1, 0.0)
    b.add_box(m_granite, 9.4, 0.58, 9.4, 0.0, 5.5, 0.0)

    # 四角高耸花岗岩主柱 + 中央采光玻璃核 + 竖向金属报时扬声百叶格栅
    for cx in (-2.4, 2.4):
        for cz in (-2.4, 2.4):
            b.add_box(m_granite, 1.68, 29.0, 1.68, cx, 20.2, cz)
    b.add_box(m_glass, 4.1, 23.2, 4.1, 0.0, 17.4, 0.0)
    for ly in range(7, 24, 1):
        b.add_box(m_steel, 3.2, 0.18, 5.65, 0.0, float(ly), 0.0)
        b.add_box(m_steel, 5.65, 0.18, 3.2, 0.0, float(ly), 0.0)

    for hy in (11.0, 16.5, 22.0, 29.5, 33.8):
        b.add_box(m_warm, 6.75, 0.48, 6.75, 0.0, hy, 0.0)

    # 四向嵌入式石英报时钟盘 + 深灰金属外框与指针
    b.add_box(m_steel, 4.25, 4.25, 6.26, 0.0, 26.2, 0.0)
    b.add_box(m_steel, 6.26, 4.25, 4.25, 0.0, 26.2, 0.0)
    b.add_box(m_clock, 3.65, 3.65, 6.34, 0.0, 26.2, 0.0)
    b.add_box(m_clock, 6.34, 3.65, 3.65, 0.0, 26.2, 0.0)
    b.add_box(m_steel, 0.18, 1.85, 6.46, 0.0, 26.75, 0.0)
    b.add_box(m_steel, 1.35, 0.18, 6.46, 0.48, 26.2, 0.0)
    b.add_box(m_steel, 6.46, 1.85, 0.18, 0.0, 26.75, 0.0)
    b.add_box(m_steel, 6.46, 0.18, 1.35, 0.0, 26.2, 0.48)

    # 现代镂空平顶钢构方冠与避雷针
    b.add_box(m_granite, 7.5, 0.75, 7.5, 0.0, 34.8, 0.0)
    b.add_box(m_steel, 5.0, 2.9, 5.0, 0.0, 36.6, 0.0)
    b.add_box(m_granite, 5.6, 0.35, 5.6, 0.0, 38.2, 0.0)
    b.add_cylinder(m_steel, 0.06, 0.14, 3.4, 0.0, 39.8, 0.0, segs=8)

    b.save(MODELS_DIR / "motto_tower.glb")


def build_gymnasium_glb():
    b = GlbBuilder("GZHU_HeShijie_Gymnasium")
    m_plaza = b.add_material("Granite_Podium", (0.73, 0.69, 0.63, 1.0), 0.04, 0.78)
    m_wall = b.add_material("Wall_Cladding", (0.80, 0.78, 0.74, 1.0), 0.06, 0.72)
    m_terracotta = b.add_material("Terracotta_Accent", (0.58, 0.30, 0.24, 1.0), 0.05, 0.75)
    m_roof = b.add_material("TitaniumSilver_Roof", (0.78, 0.81, 0.85, 1.0), 0.54, 0.36)
    m_steel = b.add_material("Arch_Truss_Steel", (0.20, 0.24, 0.29, 1.0), 0.65, 0.40)
    m_glass = b.add_material("Arena_CurtainGlass", (0.15, 0.25, 0.32, 0.90), 0.35, 0.12, True)
    m_warm_glass = b.add_material("Lobby_Warm_Glass", (0.84, 0.75, 0.60, 1.0), 0.18, 0.24)

    # 二层大平台基座 + 首层运动员通道/训练房真实玻璃门窗与柱廊
    b.add_box(m_plaza, 94.0, 4.8, 72.0, 0.0, 2.4, 0.0)
    b.add_box(m_wall, 95.2, 0.42, 73.2, 0.0, 4.85, 0.0)
    b.add_box(m_warm_glass, 66.0, 3.2, 72.5, 0.0, 2.1, 0.0)
    for px in range(-36, 37, 8):
        b.add_box(m_plaza, 1.2, 4.7, 72.8, float(px), 2.35, 0.0)
    b.add_box(m_terracotta, 12.0, 4.7, 72.6, -41.0, 2.35, 0.0)
    b.add_box(m_terracotta, 12.0, 4.7, 72.6, 41.0, 2.35, 0.0)

    # 南向室外大台阶 + 护栏耳墙
    for s in range(8):
        cur_h = (s + 1) * 0.6
        b.add_box(m_wall, 28.0, cur_h, 1.3, 0.0, cur_h * 0.5, 45.8 - s * 1.25)
    b.add_box(m_plaza, 1.5, 5.2, 10.5, -14.7, 2.6, 41.2)
    b.add_box(m_plaza, 1.5, 5.2, 10.5, 14.7, 2.6, 41.2)

    # 体育馆看台环幕墙主体 + 竖向金属遮阳百叶肋
    b.add_box(m_wall, 80.0, 8.2, 62.0, 0.0, 8.9, 0.0)
    b.add_box(m_glass, 76.0, 6.8, 63.0, 0.0, 8.9, 0.0)
    b.add_box(m_glass, 81.0, 6.8, 56.0, 0.0, 8.9, 0.0)
    for fx in range(-34, 35, 4):
        b.add_box(m_steel, 0.32, 7.2, 63.6, float(fx), 8.9, 0.0)

    # 弧形铝镁锰大跨度金属穹顶 + 7道外露钢拱肋 + 顶部通风采光脊
    b.add_vault_arch(
        m_roof,
        radius_z=33.0,
        height_y=11.0,
        length_x=84.0,
        cx=0.0,
        cy=12.6,
        cz=0.0,
        segs=30,
        thickness=0.7,
        gable_glass_mat=m_glass,
    )
    b.add_box(m_steel, 68.0, 0.9, 4.2, 0.0, 23.8, 0.0)
    for rx in (-36, -24, -12, 0, 12, 24, 36):
        b.add_vault_arch(m_steel, radius_z=33.8, height_y=11.7, length_x=1.25, cx=rx, cy=12.6, cz=0.0, segs=28, thickness=0.9)
        b.add_box(m_steel, 1.15, 12.8, 1.45, rx, 6.4, 33.2)
        b.add_box(m_steel, 1.15, 12.8, 1.45, rx, 6.4, -33.2)

    b.save(MODELS_DIR / "gymnasium.glb")


def build_performing_arts_glb():
    b = GlbBuilder("GZHU_Performing_Arts_Center")
    m_stone = b.add_material("Stone_Base", (0.79, 0.76, 0.71, 1.0), 0.04, 0.74)
    m_terracotta = b.add_material("Terracotta_StageAccent", (0.58, 0.29, 0.24, 1.0), 0.04, 0.76)
    m_shell = b.add_material("Shell_Metal", (0.78, 0.81, 0.85, 1.0), 0.52, 0.35)
    m_glass = b.add_material("Foyer_Glass", (0.15, 0.25, 0.32, 0.90), 0.35, 0.12, True)
    m_warm_glass = b.add_material("Lobby_Warm_Glass", (0.85, 0.76, 0.61, 1.0), 0.18, 0.24)
    m_steel = b.add_material("Diagrid_Steel", (0.21, 0.25, 0.30, 1.0), 0.62, 0.40)

    b.add_box(m_stone, 76.0, 1.2, 62.0, 0.0, 0.6, 0.0)
    b.add_cylinder(m_glass, 27.0, 28.5, 12.8, 0.0, 7.6, 4.0, segs=36, scale_x=1.18, scale_z=0.88)
    # 首层迎宾暖光门厅与大悬挑金属入口雨棚
    b.add_box(m_warm_glass, 18.0, 4.2, 3.2, 0.0, 3.3, 27.5)
    b.add_box(m_shell, 24.0, 0.48, 6.4, 0.0, 5.6, 30.2)

    for i in range(18):
        a = (i / 18.0) * math.pi * 2
        px = math.cos(a) * 32.5
        pz = 4.0 + math.sin(a) * 24.5
        b.add_box(m_stone, 0.8, 13.0, 0.8, px, 7.5, pz)
        b.add_box(m_steel, 0.32, 12.8, 0.32, px * 0.96, 7.5, 4.0 + (pz - 4.0) * 0.96)

    b.add_vault_arch(
        m_shell,
        radius_z=28.0,
        height_y=8.5,
        length_x=68.0,
        cx=0.0,
        cy=13.4,
        cz=3.0,
        segs=28,
        thickness=0.65,
        gable_glass_mat=m_glass,
    )
    # 后部高耸舞台机械塔楼 + 陶土红艺术浮雕分色带 + 舞美布景装卸门与排烟百叶
    b.add_box(m_stone, 32.0, 22.0, 22.0, 0.0, 11.6, -14.0)
    b.add_box(m_terracotta, 32.6, 5.5, 16.0, 0.0, 17.5, -14.0)
    b.add_box(m_steel, 8.5, 5.2, 22.4, 0.0, 3.8, -14.0)
    b.add_box(m_steel, 33.2, 0.9, 23.2, 0.0, 22.9, -14.0)

    b.save(MODELS_DIR / "performing_arts.glb")


def build_boya_bridge_glb():
    b = GlbBuilder("GZHU_Boya_Overpass")
    m_steel = b.add_material("Bridge_WhiteSteel", (0.81, 0.84, 0.88, 1.0), 0.48, 0.36)
    m_dark = b.add_material("Bridge_Column", (0.21, 0.25, 0.30, 1.0), 0.58, 0.44)
    m_deck = b.add_material("Deck_Granite", (0.70, 0.67, 0.63, 1.0), 0.05, 0.82)
    m_glass = b.add_material("Rail_Glass", (0.52, 0.66, 0.75, 0.62), 0.25, 0.14, True)
    m_hedge = b.add_material("Planter_Green", (0.18, 0.33, 0.16, 1.0), 0.0, 0.90)
    m_bougainvillea = b.add_material("Bougainvillea_Blossom", (0.72, 0.15, 0.39, 1.0), 0.02, 0.82)

    # 主钢箱梁 + 侧面纵向深色结构加强筋 + 防滑花岗岩桥面
    b.add_box(m_steel, 6.2, 0.95, 46.0, 0.0, 6.1, 0.0)
    b.add_box(m_dark, 6.32, 0.22, 46.0, 0.0, 5.78, 0.0)
    b.add_box(m_deck, 5.4, 0.16, 45.6, 0.0, 6.62, 0.0)

    # 两侧夹胶玻璃护栏 + 不锈钢扶手压顶
    for side in (-1, 1):
        b.add_box(m_glass, 0.14, 1.22, 45.6, side * 2.72, 7.24, 0.0)
        b.add_box(m_dark, 0.20, 0.10, 45.8, side * 2.72, 7.88, 0.0)
        # 广州天桥标志性两侧外挂【簕杜鹃（三角梅）紫红花箱花腰带】！
        b.add_box(m_dark, 0.52, 0.42, 43.0, side * 3.16, 6.36, 0.0)
        b.add_box(m_hedge, 0.56, 0.28, 42.6, side * 3.18, 6.68, 0.0)
        for fz in range(-20, 21, 2):
            b.add_box(m_bougainvillea, 0.68, 0.34, 1.45, side * 3.24, 6.82, float(fz))

    # 沿桥向纵向轻钢遮阳避雨廊顶 + 横向钢梁肋架
    b.add_box(m_steel, 6.8, 0.24, 40.0, 0.0, 9.5, 0.0)
    b.add_box(m_steel, 4.2, 0.22, 38.0, 0.0, 9.75, 0.0)
    for z_pos in range(-18, 19, 6):
        b.add_box(m_dark, 6.6, 0.18, 0.26, 0.0, 9.35, float(z_pos))
    for z_pos in (-16.0, -8.0, 0.0, 8.0, 16.0):
        b.add_box(m_dark, 0.22, 2.9, 0.22, -2.7, 8.0, z_pos)
        b.add_box(m_dark, 0.22, 2.9, 0.22, 2.7, 8.0, z_pos)

    # 桥墩与两侧折跑梯道 + 梯道玻璃护栏扶手
    for px in (-2.2, 2.2):
        for pz in (-20.0, 20.0):
            b.add_box(m_dark, 1.1, 5.8, 1.1, px, 2.9, pz)
    for step in range(12):
        sy = (step + 1) * 0.52
        sz1 = -21.5 + step * 1.15
        sz2 = 21.5 - step * 1.15
        b.add_box(m_steel, 3.2, sy, 1.4, -4.7, sy * 0.5, sz1)
        b.add_box(m_dark, 0.12, 0.95, 1.35, -6.25, sy + 0.48, sz1)
        b.add_box(m_steel, 3.2, sy, 1.4, 4.7, sy * 0.5, sz2)
        b.add_box(m_dark, 0.12, 0.95, 1.35, 6.25, sy + 0.48, sz2)

    b.save(MODELS_DIR / "boya_bridge.glb")


def build_main_gate_glb():
    b = GlbBuilder("GZHU_Ceremonial_Main_Gate")
    m_marble = b.add_material("Marble_WarmLight", (0.81, 0.78, 0.72, 1.0), 0.05, 0.66)
    m_granite = b.add_material("Granite_Base", (0.70, 0.67, 0.62, 1.0), 0.05, 0.76)
    m_terracotta = b.add_material("Crimson_GateTrim", (0.54, 0.18, 0.19, 1.0), 0.08, 0.65)
    m_dark = b.add_material("Dark_StoneFrame", (0.20, 0.23, 0.27, 1.0), 0.38, 0.48)
    m_glass = b.add_material("Booth_Glass", (0.18, 0.27, 0.34, 0.88), 0.35, 0.12, True)

    b.add_box(m_granite, 66.0, 0.28, 20.0, 0.0, 0.14, 0.0)
    # 中央宽幅大理石礼仪校名主景墙 + 绛红底座装饰线
    b.add_box(m_marble, 22.0, 4.2, 2.1, 0.0, 2.2, 4.5)
    b.add_box(m_terracotta, 22.4, 0.45, 2.3, 0.0, 0.45, 4.5)
    b.add_box(m_granite, 23.2, 0.5, 2.6, 0.0, 4.5, 4.5)
    b.add_box(m_dark, 16.5, 2.4, 0.18, 0.0, 2.4, 5.58)

    for side in (-1, 1):
        b.add_box(m_marble, 13.0, 4.6, 2.2, side * 24.0, 2.4, 0.0)
        b.add_box(m_glass, 5.2, 3.8, 4.6, side * 16.5, 2.0, 0.0)
        b.add_box(m_granite, 18.0, 0.6, 6.2, side * 21.0, 4.95, 0.0)
        # 机动车道智能车牌识别机箱与红白道闸杆
        b.add_box(m_dark, 0.48, 1.25, 0.48, side * 13.4, 0.76, 1.8)
        b.add_box(m_terracotta, 4.2, 0.12, 0.10, side * 11.1, 1.08, 1.8)
        for i in range(3):
            b.add_box(m_marble, 0.95, 6.0, 0.95, side * (28.5 + i * 2.8), 3.1, 0.0)

    b.save(MODELS_DIR / "main_gate.glb")


ORIGIN_LNG = 113.3703693
ORIGIN_LAT = 23.0405750
M_PER_LAT = 110736.5
M_PER_LNG = 102516.8


def gcj_to_wgs(lng: float, lat: float):
    pi = math.pi
    a = 6378245.0
    ee = 0.00669342162296594323
    x, y = lng - 105.0, lat - 35.0
    dlat = -100.0 + 2.0 * x + 3.0 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * math.sqrt(abs(x))
    dlat += (20.0 * math.sin(6.0 * x * pi) + 20.0 * math.sin(2.0 * x * pi)) * 2.0 / 3.0
    dlat += (20.0 * math.sin(y * pi) + 40.0 * math.sin(y / 3.0 * pi)) * 2.0 / 3.0
    dlat += (160.0 * math.sin(y / 12.0 * pi) + 320 * math.sin(y * pi / 30.0)) * 2.0 / 3.0
    dlng = 300.0 + x + 2.0 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * math.sqrt(abs(x))
    dlng += (20.0 * math.sin(6.0 * x * pi) + 20.0 * math.sin(2.0 * x * pi)) * 2.0 / 3.0
    dlng += (20.0 * math.sin(x * pi) + 40.0 * math.sin(x / 3.0 * pi)) * 2.0 / 3.0
    dlng += (150.0 * math.sin(x / 12.0 * pi) + 300.0 * math.sin(x / 30.0 * pi)) * 2.0 / 3.0
    rad = lat / 180.0 * pi
    magic = 1 - ee * math.sin(rad) ** 2
    sm = math.sqrt(magic)
    dlat = (dlat * 180.0) / ((a * (1 - ee)) / (magic * sm) * pi)
    dlng = (dlng * 180.0) / (a / sm * math.cos(rad) * pi)
    return [round(lng - dlng, 7), round(lat - dlat, 7)]


def meters_to_wgs(x_m: float, z_south_m: float):
    gcj_lng = ORIGIN_LNG + x_m / M_PER_LNG
    gcj_lat = ORIGIN_LAT + (-z_south_m) / M_PER_LAT
    return gcj_to_wgs(gcj_lng, gcj_lat)


def build_geojson():
    features = []
    boundary_m = [
        [-395, -520], [295, -520], [455, -395], [645, -265], [825, -135],
        [855, 148], [695, 405], [410, 458], [165, 480], [-22, 474],
        [-115, 445], [-258, 355], [-375, 205], [-438, 38], [-456, -110],
        [-442, -315], [-395, -520]
    ]
    features.append({
        "type": "Feature",
        "properties": {
            "id": "gzhu-campus-boundary",
            "name": "广州大学（大学城校区）用地范围",
            "category": "boundary",
            "land_area_sqm": 988849,
            "floor_area_sqm": 811537,
            "green_ratio": 0.44,
            "source": "广州市规划和自然资源局 穗规划资源业务函〔2023〕14161号",
            "confidence": "VERIFIED"
        },
        "geometry": {"type": "Polygon", "coordinates": [[meters_to_wgs(x, z) for x, z in boundary_m]]}
    })

    key_buildings = [
        ("library-main", "广州大学图书馆", 0, 0, 116, 84, 26.8, 5, "VERIFIED"),
        ("admin-west", "行政西楼", -73.0, 262.1, 78, 58, 24.6, 6, "VERIFIED"),
        ("admin-east", "行政东楼", 99.5, 304.7, 78, 58, 24.6, 6, "VERIFIED"),
        ("motto-tower", "广场校训塔（报时塔/钟楼）", -88.0, 60.4, 28, 28, 38.5, 1, "VERIFIED"),
        ("main-gate", "广州大学正门", 22.0, 468.0, 68, 22, 8.5, 1, "CROSS_CHECKED"),
        ("wenqing", "文清楼", 149.2, 285.5, 82, 52, 20.8, 5, "VERIFIED"),
        ("wenxin", "文新楼", 270.7, 285.4, 84, 52, 20.8, 5, "VERIFIED"),
        ("wenjun-east", "文俊东楼", 389.9, 208.9, 78, 44, 20.8, 5, "VERIFIED"),
        ("wenyi", "文逸楼", 443.3, 337.9, 84, 48, 24.5, 6, "VERIFIED"),
        ("performing-arts", "广州大学演艺中心", 548.1, 346.7, 78, 64, 23.5, 3, "VERIFIED"),
        ("wenyuan", "文渊楼", 500.3, 157.8, 88, 52, 29.5, 7, "ESTIMATED"),
        ("wenji", "文济楼", 643.8, 180.0, 78, 46, 29.5, 7, "ESTIMATED"),
        ("science-south", "理科南楼", -199.8, 143.4, 90, 50, 24.4, 6, "CROSS_CHECKED"),
        ("science-north", "理科北楼（含天文台）", -217.3, 32.7, 90, 48, 25.0, 6, "CROSS_CHECKED"),
        ("science-lab", "理学实验楼", -327.9, -13.5, 88, 52, 28.6, 7, "VERIFIED"),
        ("innovation-bldg", "创新大楼", -155.8, -185.5, 98, 58, 34.8, 8, "CROSS_CHECKED"),
        ("gymnasium", "何世杰体育馆", 164.7, -450.0, 96, 76, 24.2, 3, "VERIFIED"),
        ("commercial-center", "广大商业中心", 230.7, -89.1, 128, 92, 16.5, 3, "VERIFIED"),
        ("juyuan-dorms", "菊苑学生宿舍区", 285.1, -292.9, 156, 124, 21.8, 6, "VERIFIED"),
        ("zhuyuan-dorms", "竹苑学生宿舍区", 408.0, -58.0, 148, 112, 21.8, 6, "VERIFIED"),
        ("lanyuan-canteen", "兰苑饭堂", 582.4, -199.8, 72, 46, 16.4, 3, "VERIFIED"),
        ("meiyuan-dorms", "梅苑学生宿舍区", 623.4, -46.0, 168, 124, 28.2, 8, "VERIFIED"),
        ("meiyuan-canteen", "梅苑饭堂", 818.2, -20.9, 58, 38, 15.2, 3, "VERIFIED"),
        ("campus-clinic", "广州大学门诊部（校医室）", 426.0, -171.0, 44, 28, 17.5, 4, "VERIFIED"),
    ]
    for bid, bname, cx, cz, w, d, h, fl, conf in key_buildings:
        hw, hd = w * 0.5, d * 0.5
        poly = [
            meters_to_wgs(cx - hw, cz - hd),
            meters_to_wgs(cx + hw, cz - hd),
            meters_to_wgs(cx + hw, cz + hd),
            meters_to_wgs(cx - hw, cz + hd),
            meters_to_wgs(cx - hw, cz - hd),
        ]
        features.append({
            "type": "Feature",
            "properties": {"id": bid, "name": bname, "category": "building", "height_m": h, "floors": fl, "confidence": conf},
            "geometry": {"type": "Polygon", "coordinates": [poly]}
        })

    GEO_DIR.mkdir(parents=True, exist_ok=True)
    with open(GEO_DIR / "gzhu_campus.geojson", "w", encoding="utf-8") as f:
        json.dump(
            {
                "type": "FeatureCollection",
                "name": "Guangzhou_University_HEMC_1to1_Digital_Twin",
                "crs": {"type": "name", "properties": {"name": "urn:ogc:def:crs:OGC:1.3:CRS84"}},
                "features": features,
            },
            f,
            ensure_ascii=False,
            indent=2,
        )


if __name__ == "__main__":
    build_library_glb()
    build_motto_tower_glb()
    build_gymnasium_glb()
    build_performing_arts_glb()
    build_boya_bridge_glb()
    build_main_gate_glb()
    build_geojson()
    print("Iteration 3: Rebuilt 6 photorealistic .glb landmark models and gzhu_campus.geojson.")
