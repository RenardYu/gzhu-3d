#!/usr/bin/env python3
"""Rebuild six editable campus assets. Dimensions are visual estimates."""

import json
import math
import struct
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
MODELS_DIR = ROOT_DIR / "public" / "models"
MODELS_DIR.mkdir(parents=True, exist_ok=True)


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
            self._append_quad(mat_idx, p00, p01, p11, p10, (nx, 0.0, nz))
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
    """South colonnade and curved stacks. Local +Z faces the entrance."""
    b = GlbBuilder("GZHU_Library_Main")
    stone = b.add_material("Granite_Light", (.79, .76, .71, 1))
    warm = b.add_material("Granite_Warm", (.65, .59, .51, 1))
    frame = b.add_material("Mullion_DarkSteel", (.12, .16, .20, 1))
    glass = b.add_material("Library_Glass", (.12, .25, .32, 1), .22, .19)
    recess = b.add_material("Shadow_Recess", (.055, .072, .08, 1))
    roof = b.add_material("Roof_Panel", (.38, .39, .38, 1))
    lawn = b.add_material("Planter_Green", (.15, .24, .1, 1))
    box = b.add_box

    # The arc is on the NORTH, not on the front of the entrance hall.
    # Chords share their endpoints. Recessed glazing, deep piers, parapet
    # and horizontal spandrels follow the same radial grid.
    count = 40
    radius, centre_z = 72, 16
    for i in range(count):
        a = math.pi * (i+.5)/count
        def arc(m, r, y, h, d, w=None, offset=0):
            width = 2*r*math.tan(math.pi/(count*2))+.04 if w is None else w
            x = r*math.cos(a) + offset*math.sin(a)
            z = centre_z-r*math.sin(a) + offset*math.cos(a)
            box(m, width, h, d, x, y, z, a-math.pi/2)
        arc(recess, 59, 12.3, 24.6, 20)
        arc(roof, 60, 24.8, .6, 23)
        arc(glass, 69.55, 12.6, 23.8, .58)
        arc(stone, 70.5, 12.6, 25.2, 3, 1.55, -2.7)
        for x in (-1.4, 0, 1.4):
            arc(frame, 69.95, 12.6, 23.9, .18, .09, x)
        for j in range(5):
            arc(stone, 70.35, .58 + 4.9*j, 1.02, 1.28)
            arc(frame, 69.99, 3.82 + j*4.9, .1, .16)
        arc(stone, 71, 24.85, 1.5, 2.25)
        arc(warm, 71.75, 25.67, .17, 1)
    box(roof, 99, 24.92, 30, 0, 12.46, 1)
    for i in range(50):
        half = math.sqrt(50**2-i*i)
        box(roof, 2*half, 24.96, 1.05, 0, 12.48, 15.5-i)
    box(roof, 45, 24.97, 25, 0, 12.485, 1)
    for x in (-39, 39):
        for z in (-10, 14):
            box(lawn, 20, .15, 16, x, 25.14, z)
    box(frame, 34, .65, 25, 0, 25.25, -3)
    box(glass, 33.8, .3, 24.8, 0, 25.74, -3)
    for i in range(-8,9):
        box(stone, .115, .16, 24.9, 2*i, 25.96, -3)
    for i in range(-5,6):
        box(stone, 33.9, .16, .11, 0, 25.96, i*2.25-3)

    def screen(x,z,width,angle=0):
        # Local +z points out. Grid mullions are separate from the glass.
        def panel(m,w,h,d,u,y,v):
            box(m,w,h,d,x+u*math.cos(angle)+v*math.sin(angle),y,
                z-u*math.sin(angle)+v*math.cos(angle),angle)
        panel(glass,width,23.4,.24,0,12.5,0)
        n = round(width/1.75)
        for j in range(n+1):
            panel(frame,.085,23.4,.14,width*(j/n-.5),12.5,.165)
        for j in range(1,15):
            panel(frame,width,.085,.12,0,1.64*j,.17)
        for j in range(6):
            panel(stone,width+.15,1.05 if j else 1.6,.85,0,.5+j*4.85,.32)
        for j in range(0,n+1,2):
            panel(stone,.44,24.65,.96,width*(j/n-.5),12.55,.58)
        panel(stone,width+1.1,1.25,1.8,0,24.94,.3)

    # West reading wing and east return enclosing the entrance forecourt.
    for side in (-1,1):
        box(recess,46,24.75,17,side*46,12.375,22)
        screen(side*46,30.65,46)
        box(stone,2.65,25.52,22,side*70.1,12.76,23)
        box(stone,3.5,25.52,20,side*23,12.76,23)
        screen(side*21.45,23.7,15.2,-side*math.pi/2)
        box(glass,4.6,24.3,2,side*26.8,12.45,32.8)
        for i in range(5):
            box(frame,4.6,.12,.2,side*26.8,3+i*4.95,33.83)
    box(recess,20,18,44,58,13.6,53)
    screen(47.8,53,44,-math.pi/2)
    screen(68.2,53,44,math.pi/2)
    screen(58,75.2,20)
    for i in range(7):
        b.add_cylinder(stone,.78,.81,24.6,42,12.3,34+i*7,16)
    box(stone,5.1,25.7,3.25,43,12.85,76)
    box(stone,9,1.38,46,44,25,54)
    box(roof,21,1.42,44,58,24.87,53)

    # Entrance glazing and six full-height piers, stone stair and landings.
    box(glass,44,20,.65,0,14.5,16.5)
    box(warm,44,4.8,17,0,2.4,24)
    box(stone,46,1.41,20,0,24.96,23.6)
    for j in range(-15,16):
        box(frame,.075,20,.18,j*1.4,14.6,16.91)
    for j in range(14):
        box(frame,43,.08,.18,0,4.9+j*1.45,16.94)
    for j in range(6):
        box(stone,1.56,20.15,2,-21+8.4*j,14.48,29.5)
    box(frame,9,2.8,2.4,0,6.19,18.1)
    for j in range(-2,3):
        box(glass,1.61,2.6,.18,j*1.71,6.15,19.35)
    box(frame,11,.24,5,0,7.66,19)
    box(stone,11.15,.12,5.05,0,7.82,19)
    for j in range(30):
        h = 4.8-.155*j
        z = 32.7+.44*j+(1.7 if j>=15 else 0)
        box(warm,39,h,.455,0,h/2,z)
        box(stone,39,.04,.08,0,h-.024,z+.225)
        for sign in (-1,1):
            box(stone,.92,h+.48,.46,sign*19.78,h/2+.24,z)
    box(warm,39,2.58,1.72,0,1.29,39.93)
    b.save(MODELS_DIR / "library_main.glb")


def build_motto_tower_glb():
    b = GlbBuilder("GZHU_Motto_Tower")
    stone = b.add_material("Tower_Granite", (.71,.67,.59,1))
    glass = b.add_material("Library_Glass", (.09,.18,.23,1))
    metal = b.add_material("Mullion_DarkSteel", (.09,.1,.11,1))
    box = b.add_box
    box(stone,10.5,1.2,10.5,0,.6,0)
    box(glass,5.35,42,5.5,1.35,21,0)
    for z in (-2.85,2.85):
        for x in (-1.28,.05,1.38,2.71,4.04):
            box(metal,.095,42,.12,x,21,z)
        for i in range(27):
            box(metal,5.5,.09,.12,1.35,1.5*i+2.8,z)
    for x in (-3.54,3.54):
        box(stone,1.9,37.8,7.6,x,18.9,0)
    for z in (-3.25,3.25):
        box(stone,3.3,38.7,1.5,-1.85,19.35,z)
    for z in (-3.59,3.59):
        box(stone,1.46,37.8,.6,1.97,18.9,z)
    for i in range(5):
        box(metal,.12,4.05,5.6,-1.1+i*1.25,40.15,0)
    for side in (-1,1):
        for i in range(12):
            a = i*math.pi/6
            x,y,z = side*4.53,31+2.21*math.cos(a),2.21*math.sin(a)
            box(metal,.18,.54 if i%3==0 else .32,.17,x,y,z)
        box(metal,.21,1.72,.12,side*4.6,31.8,0)
        box(metal,.21,.12,1.37,side*4.6,31,.63)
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


if __name__ == "__main__":
    build_library_glb()
    build_motto_tower_glb()
    build_gymnasium_glb()
    build_performing_arts_glb()
    build_boya_bridge_glb()
    build_main_gate_glb()
    print("Rebuilt campus GLBs. Run npm run geo for geodata.")
