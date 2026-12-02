"""꽃길농장 (화훼 절화 농장 게임) 3D 에셋 — Blender bpy 로우폴리 모델링 + GLB 내보내기

사용법:
  python3 blender/flowerfarm3d.py export  public/models   # GLB 3개 내보내기
  python3 blender/flowerfarm3d.py concept out/concept.png      # 내보내기 + 컨셉 시트 렌더 (Cycles CPU)

내보내는 파일
  farmer.glb       농부 캐릭터 '하나'. 팔·다리·머리는 관절 위치에 원점이 있는 노드라 게임에서 회전시켜 걷기/작업 모션을 만듭니다.
  flowers.glb      절화 6종 × 성장 4단계 (노드 이름: rose_0 … gerbera_3)
                   0 새싹 · 1 생장 · 2 봉오리(절화 수확 적기) · 3 만개
  environment.glb  온실, 농가, 풍차(+날개), 판매대, 저온 저장고, 나무, 침엽수, 덤불, 바위, 울타리, 구름, 물뿌리개, 꽃다발

환경변수 RES=가로x세로, SAMPLES=n
Blender 좌표(Z 위, 정면 = -Y)는 glTF 내보내기에서 Y 위, 정면 = +Z로 바뀝니다.
"""
import bpy, math, os, sys, random
from mathutils import Vector, Matrix

MODE = sys.argv[1] if len(sys.argv) > 1 else "export"
OUT = sys.argv[2] if len(sys.argv) > 2 else "public/models"

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
col = scene.collection
rnd = random.Random(11)

# ───────────────────────── 재질 (팔레트) ─────────────────────────
def hexrgb(h):
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c] + [1]

_mats = {}
def M(name, hexc, rough=0.8, metal=0.0, alpha=1.0, emit=0.0):
    if name in _mats:
        return _mats[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = hexrgb(hexc)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if alpha < 1:
        b.inputs["Alpha"].default_value = alpha
        try:
            m.surface_render_method = "BLENDED"
        except Exception:
            pass
    if emit:
        b.inputs["Emission Color"].default_value = hexrgb(hexc)
        b.inputs["Emission Strength"].default_value = emit
    _mats[name] = m
    return m

SKIN = M("skin", "#F2C6A0")
CHEEK = M("cheek", "#F29B8F")
HAIR = M("hair", "#5A3A2A")
EYE = M("eye", "#2B2320", 0.3)
SHIRT = M("shirt", "#F6EBD9")
APRON = M("apron", "#5E8C61")
PANTS = M("pants", "#3E5C8A")
BOOT = M("boot", "#7A4E2D")
STRAW = M("straw", "#E8C77A")
BAND = M("band", "#D9546E")
STEEL = M("steel", "#C8CDD2", 0.3, 0.9)
HANDLE = M("handle", "#E0533D", 0.5)

STEM = M("stem", "#4F8A3C")
LEAF = M("leaf", "#6BAA4A")
LEAF_D = M("leaf_dark", "#3F7A35")
SPROUT = M("sprout", "#8CCB5E")
SOIL = M("soil", "#6B4A32")

WOOD = M("wood", "#A8754A")
WOOD_D = M("wood_dark", "#7A5233")
PLANK = M("plank", "#D9B48A")
WHITE = M("white", "#F4F1EA")
ROOF = M("roof", "#C2523F")
ROOF2 = M("roof_teal", "#3E8C8C")
GLASS = M("glass", "#BFE3F0", 0.05, 0.0, alpha=0.35)
FRAME = M("frame", "#EDEDED", 0.4, 0.2)
STONE = M("stone", "#9AA0A6")
STONE_D = M("stone_dark", "#767C82")
FOLI = M("foliage", "#5FA24A")
FOLI2 = M("foliage2", "#7DBA55")
PINE = M("pine", "#2F6E46")
TRUNK = M("trunk", "#7B5638")
CLOUD = M("cloud", "#FFFFFF", 1.0)
CAN = M("can", "#4FA3C7", 0.35, 0.4)
AWN = M("awning", "#F2A93B")
PAPER = M("paper", "#F4E3C8")
RIBBON = M("ribbon", "#D9546E")
LAMP = M("lamp", "#FFE7A3", 0.5, emit=2.0)

# ───────────────────────── 기본 도형 ─────────────────────────
def _finish(o, m, name, parent, smooth=False):
    o.name = name
    o.data.name = name
    if m:
        o.data.materials.append(m)
    for p in o.data.polygons:
        p.use_smooth = smooth
    if parent:
        parent_keep(o, parent)
    return o

def parent_keep(o, parent):
    bpy.context.view_layer.update()
    mw = o.matrix_world.copy()
    o.parent = parent
    o.matrix_world = mw

def _apply(o, rot, scl):
    o.rotation_euler = rot
    o.scale = scl
    bpy.context.view_layer.update()
    o.data.transform(Matrix.LocRotScale(None, o.rotation_euler.to_quaternion(), o.scale))
    o.rotation_euler = (0, 0, 0)
    o.scale = (1, 1, 1)

def box(name, size, loc, m, rot=(0, 0, 0), parent=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.object
    _apply(o, rot, size)
    return _finish(o, m, name, parent)

def cyl(name, r, depth, loc, m, rot=(0, 0, 0), parent=None, verts=8, r2=None):
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=depth, location=loc, vertices=verts)
    else:
        bpy.ops.mesh.primitive_cone_add(radius1=r, radius2=r2, depth=depth, location=loc, vertices=verts)
    o = bpy.context.object
    _apply(o, rot, (1, 1, 1))
    return _finish(o, m, name, parent)

def ball(name, r, loc, m, scl=(1, 1, 1), rot=(0, 0, 0), parent=None, sub=1, smooth=False):
    bpy.ops.mesh.primitive_ico_sphere_add(radius=r, subdivisions=sub, location=loc)
    o = bpy.context.object
    _apply(o, rot, scl)
    return _finish(o, m, name, parent, smooth)

def empty(name, loc=(0, 0, 0), parent=None):
    e = bpy.data.objects.new(name, None)
    col.objects.link(e)
    e.location = loc
    if parent:
        parent_keep(e, parent)
    return e

def pivot_mesh(o, pivot):
    """메시 모양은 그대로 두고 원점만 pivot(월드 좌표)으로 옮김 — 관절 회전용"""
    bpy.context.view_layer.update()
    pivot = Vector(pivot)
    off = o.matrix_world.translation - pivot
    o.data.transform(Matrix.Translation(off))
    o.matrix_world.translation = pivot

def tilt_toward(direction):
    """+Z 축을 direction 방향으로 돌리는 오일러"""
    return Vector((0, 0, 1)).rotation_difference(Vector(direction).normalized()).to_euler()

def petal(name, length, width, base, direction, m, parent, thick=0.25):
    """꽃잎: 납작한 타원체, base 에서 direction 쪽으로 뻗음"""
    d = Vector(direction).normalized()
    c = Vector(base) + d * (length / 2)
    return ball(name, 0.5, c, m, scl=(width, width * thick, length), rot=tilt_toward(d), parent=parent, sub=1)

# ───────────────────────── 캐릭터: 농부 '하나' ─────────────────────────
def build_farmer():
    root = empty("Farmer")
    body = empty("Body", (0, 0, 0.78), root)          # 몸통 (숨쉬기 · 기울이기)
    # 다리 (원점 = 엉덩이 관절)
    for side, x in (("L", 0.11), ("R", -0.11)):
        leg = cyl(f"Leg{side}", 0.075, 0.5, (x, 0, 0.48), PANTS, parent=root)
        pivot_mesh(leg, (x, 0, 0.74))
        cyl(f"Boot{side}", 0.085, 0.14, (x, 0, 0.12), BOOT, parent=leg)
        box(f"Toe{side}", (0.15, 0.2, 0.08), (x, -0.05, 0.04), BOOT, parent=leg)
    # 몸통
    cyl("Torso", 0.2, 0.42, (0, 0, 0.98), SHIRT, parent=body, verts=10, r2=0.17)
    cyl("Hips", 0.21, 0.14, (0, 0, 0.78), PANTS, parent=body, verts=10)
    box("Apron", (0.3, 0.04, 0.46), (0, -0.19, 0.86), APRON, parent=body)
    box("ApronPocket", (0.18, 0.02, 0.1), (0, -0.215, 0.76), M("apron_pocket", "#4C7550"), parent=body)
    box("StrapL", (0.04, 0.02, 0.28), (0.1, -0.17, 1.12), APRON, rot=(0.15, 0, 0), parent=body)
    box("StrapR", (0.04, 0.02, 0.28), (-0.1, -0.17, 1.12), APRON, rot=(0.15, 0, 0), parent=body)
    # 팔 (원점 = 어깨)
    for side, x in (("L", 0.25), ("R", -0.25)):
        arm = cyl(f"Arm{side}", 0.06, 0.4, (x, 0, 0.97), SHIRT, parent=body)
        pivot_mesh(arm, (x, 0, 1.15))
        ball(f"Hand{side}", 0.065, (x, 0, 0.75), SKIN, parent=arm)
        if side == "R":   # 오른손: 전정가위 (절화용)
            sh = empty("Shears", (x, -0.04, 0.72), arm)
            cyl("ShearBladeA", 0.012, 0.16, (x - 0.01, -0.09, 0.66), STEEL, rot=(0.9, 0, 0.12), parent=sh, verts=4)
            cyl("ShearBladeB", 0.012, 0.16, (x + 0.01, -0.09, 0.66), STEEL, rot=(0.9, 0, -0.12), parent=sh, verts=4)
            cyl("ShearGrip", 0.02, 0.1, (x, -0.01, 0.74), HANDLE, rot=(0.9, 0, 0), parent=sh, verts=6)
    # 머리 (원점 = 목) — 2.5등신 귀여운 비율
    head = empty("Head", (0, 0, 1.2), body)
    cyl("Neck", 0.06, 0.08, (0, 0, 1.22), SKIN, parent=head)
    ball("Face", 0.24, (0, 0, 1.45), SKIN, scl=(1, 0.95, 1.0), parent=head, sub=2, smooth=True)
    ball("HairBack", 0.25, (0, 0.04, 1.49), HAIR, scl=(1.02, 0.95, 0.95), parent=head, sub=2, smooth=True)
    box("Bangs", (0.38, 0.1, 0.1), (0, -0.17, 1.6), HAIR, rot=(0.35, 0, 0), parent=head)
    for s in (1, -1):   # 땋은 머리
        ball(f"Braid{'L' if s > 0 else 'R'}", 0.07, (s * 0.22, 0.05, 1.28), HAIR, scl=(1, 1, 1.6), parent=head)
        ball(f"BraidTie{'L' if s > 0 else 'R'}", 0.03, (s * 0.22, 0.05, 1.17), BAND, parent=head)
        ball(f"Eye{'L' if s > 0 else 'R'}", 0.035, (s * 0.085, -0.215, 1.45), EYE, scl=(1, 0.5, 1.3), parent=head)
        ball(f"Cheek{'L' if s > 0 else 'R'}", 0.035, (s * 0.14, -0.2, 1.38), CHEEK, scl=(1.2, 0.4, 0.7), parent=head)
    box("Mouth", (0.05, 0.01, 0.012), (0, -0.235, 1.36), M("mouth", "#B5524A"), parent=head)
    # 밀짚모자 + 꽃 장식
    cyl("HatBrim", 0.42, 0.03, (0, 0, 1.66), STRAW, parent=head, verts=16)
    cyl("HatTop", 0.21, 0.18, (0, 0, 1.76), STRAW, parent=head, verts=16, r2=0.18)
    cyl("HatBand", 0.215, 0.05, (0, 0, 1.7), BAND, parent=head, verts=16)
    for k in range(5):
        a = 2 * math.pi * k / 5
        petal(f"HatFlower{k}", 0.07, 0.05, (0.2, -0.08, 1.72), (0, -0.4 + math.cos(a), math.sin(a)), M("hatflower", "#FFFFFF"), head)
    ball("HatFlowerC", 0.025, (0.215, -0.09, 1.72), M("pollen", "#F6C445"), parent=head)
    return root


# ───────────────────────── 일꾼 6명: 같은 관절 구조, 다른 사람 ─────────────────────────
# 관절 노드 이름: <id>_LegL / _LegR / _ArmL / _ArmR / _Head / _Body  (게임에서 이름 끝으로 찾아 걷기·일하기 동작을 줌)
WORKER_LOOKS = {
    # 철수 (물주기): 30대 남자, 남색 야구모자, 하늘색 셔츠, 청바지, 노란 장화, 키가 큼
    "water":   dict(height=1.06, girth=1.0, skin="#EBBE96", hair="#2B211C", hairstyle="short", hat="cap", hat_c="#2F4A7A",
                    shirt="#8EC5E8", pants="#3B4F73", boots="#F2C230", extra=()),
    # 영희 (김매기): 할머니, 흰 수건 두건, 회색 쪽머리, 보라 조끼, 분홍 꽃무늬 몸빼, 키가 작음
    "weed":    dict(height=0.9, girth=1.05, skin="#E8B48C", hair="#B8B4AE", hairstyle="bun", hat="towel", hat_c="#F6F3EC",
                    shirt="#B79AD6", pants="#F08BAA", boots="#6B5A4E", extra=("vest", "dots")),
    # 민수 (수확): 20대 청년, 올리브 벙거지, 빨간 체크 셔츠, 베이지 바지, 캔버스 앞치마
    "harvest": dict(height=1.02, girth=0.95, skin="#F0C39E", hair="#3A2A20", hairstyle="short", hat="bucket", hat_c="#7C8A4A",
                    shirt="#C9453D", pants="#C8B48C", boots="#7A4E2D", extra=("plaid", "apron")),
    # 지수 (영양제): 20대 여자, 초록 반다나, 갈색 포니테일, 민트 셔츠, 연두 멜빵바지
    "tonic":   dict(height=0.97, girth=0.92, skin="#F5CBA7", hair="#6B4226", hairstyle="ponytail", hat="bandana", hat_c="#3E9B52",
                    shirt="#D7F2E3", pants="#9BD36A", boots="#F4F1EA", extra=("overalls",)),
    # 보람 (비료): 듬직한 아저씨, 농립모, 콧수염, 주황 형광 조끼, 회색 바지, 검은 장화
    "fert":    dict(height=1.0, girth=1.22, skin="#D9A57E", hair="#1E1A18", hairstyle="short", hat="farmhat", hat_c="#D8B66A",
                    shirt="#6E7F5A", pants="#6D6F73", boots="#2A2A2C", extra=("mustache", "safety_vest")),
    # 대성 (수리): 큰 체격, 노란 안전모, 안경, 수염, 회청색 작업복, 공구 벨트
    "repair":  dict(height=1.1, girth=1.12, skin="#E2AE88", hair="#2E2622", hairstyle="short", hat="hardhat", hat_c="#F4C21C",
                    shirt="#5C7891", pants="#5C7891", boots="#3B3B3D", extra=("glasses", "beard", "toolbelt")),
}

def build_worker(wid, L):
    n = lambda part: f"{wid}_{part}"
    mat = lambda part, c, r=0.8: M(f"w_{wid}_{part}", c, r)
    skin, hair, shirt, pants, boots = mat("skin", L["skin"]), mat("hair", L["hair"]), mat("shirt", L["shirt"]), mat("pants", L["pants"]), mat("boots", L["boots"], 0.6)
    hatm = mat("hat", L["hat_c"], 0.6)
    g = L["girth"]
    root = empty(f"Worker_{wid}")
    body = empty(n("Body"), (0, 0, 0.78), root)
    for side, x in (("L", 0.11 * g), ("R", -0.11 * g)):
        leg = cyl(n(f"Leg{side}"), 0.078 * g, 0.5, (x, 0, 0.48), pants, parent=root)
        pivot_mesh(leg, (x, 0, 0.74))
        cyl(n(f"Boot{side}"), 0.088 * g, 0.2 if L["boots"] in ("#F2C230", "#2A2A2C") else 0.14, (x, 0, 0.13), boots, parent=leg)
        box(n(f"Toe{side}"), (0.15, 0.2, 0.08), (x, -0.05, 0.04), boots, parent=leg)
        if "dots" in L["extra"]:   # 몸빼 꽃무늬 점
            for k in range(4):
                ball(n("dot"), 0.018, (x + (0.05 if k % 2 else -0.05), -0.075 * g, 0.36 + k * 0.08), mat("dot", "#FFFFFF"), scl=(1, 0.4, 1), parent=leg)
    cyl(n("Torso"), 0.2 * g, 0.42, (0, 0, 0.98), shirt, parent=body, verts=10, r2=0.17 * g)
    cyl(n("Hips"), 0.21 * g, 0.14, (0, 0, 0.78), pants, parent=body, verts=10)
    ex = L["extra"]
    if "plaid" in ex:   # 체크 무늬 줄
        for z in (0.88, 0.98, 1.08):
            cyl(n("plaid"), 0.203 * g, 0.025, (0, 0, z), mat("plaid", "#5A1E1E"), parent=body, verts=10)
        for a in range(0, 360, 60):
            r = math.radians(a)
            box(n("plaidv"), (0.02, 0.02, 0.4), (math.sin(r) * 0.19 * g, -math.cos(r) * 0.19 * g, 0.98), mat("plaid", "#5A1E1E"), rot=(0, 0, r), parent=body)
    if "apron" in ex:
        box(n("Apron"), (0.32 * g, 0.04, 0.42), (0, -0.2 * g, 0.84), mat("apron", "#D9C9A3"), parent=body)
        box(n("Pocket"), (0.2, 0.02, 0.1), (0, -0.225 * g, 0.76), mat("apron2", "#B8A57E"), parent=body)
    if "overalls" in ex:
        box(n("Bib"), (0.28 * g, 0.04, 0.26), (0, -0.19 * g, 0.98), pants, parent=body)
        for s in (1, -1):
            box(n("Strap"), (0.045, 0.02, 0.3), (s * 0.1, -0.17 * g, 1.1), pants, rot=(0.15, 0, 0), parent=body)
            ball(n("Button"), 0.018, (s * 0.1, -0.21 * g, 1.04), mat("btn", "#E8D27A", 0.3), parent=body)
    if "vest" in ex:
        for s in (1, -1):
            box(n("Vest"), (0.17 * g, 0.42 * g, 0.4), (s * 0.1 * g, 0, 0.98), mat("vest", "#6A4C8C"), parent=body)
    if "safety_vest" in ex:
        for s in (1, -1):
            box(n("SVest"), (0.17 * g, 0.42 * g, 0.42), (s * 0.1 * g, 0.0, 0.97), mat("svest", "#FF8A1E", 0.5), parent=body)
        cyl(n("Reflect"), 0.215 * g, 0.04, (0, 0, 0.92), mat("reflect", "#E8F0F2", 0.2, ), parent=body, verts=10)
    if "toolbelt" in ex:
        cyl(n("Belt"), 0.225 * g, 0.06, (0, 0, 0.8), mat("belt", "#5A3A22"), parent=body, verts=10)
        box(n("Pouch"), (0.1, 0.08, 0.12), (0.17 * g, -0.12 * g, 0.74), mat("belt", "#5A3A22"), parent=body)
        cyl(n("Wrench"), 0.015, 0.2, (-0.18 * g, -0.12 * g, 0.74), mat("steel", "#C8CDD2", 0.3), parent=body, verts=6)
        cyl(n("Hammer"), 0.04, 0.09, (-0.18 * g, -0.12 * g, 0.86), mat("steel", "#C8CDD2", 0.3), rot=(0, math.pi / 2, 0), parent=body, verts=6)
    for side, x in (("L", 0.25 * g), ("R", -0.25 * g)):
        arm = cyl(n(f"Arm{side}"), 0.062 * g, 0.4, (x, 0, 0.97), shirt, parent=body)
        pivot_mesh(arm, (x, 0, 1.15))
        ball(n(f"Hand{side}"), 0.066 * g, (x, 0, 0.75), skin, parent=arm)
        if "safety_vest" in ex or "vest" in ex:
            pass
    head = empty(n("Head"), (0, 0, 1.2), body)
    cyl(n("Neck"), 0.065 * g, 0.08, (0, 0, 1.22), skin, parent=head)
    ball(n("Face"), 0.24, (0, 0, 1.45), skin, scl=(1, 0.95, 1.0), parent=head, sub=2, smooth=True)
    hs = L["hairstyle"]
    if hs == "short":
        ball(n("Hair"), 0.25, (0, 0.075, 1.56), hair, scl=(1.0, 0.92, 0.72), parent=head, sub=2, smooth=True)   # 뒤·위로 올려 눈을 가리지 않게
    elif hs == "bun":
        ball(n("Hair"), 0.25, (0, 0.04, 1.5), hair, scl=(1.02, 0.96, 0.9), parent=head, sub=2, smooth=True)
        ball(n("Bun"), 0.1, (0, 0.24, 1.48), hair, parent=head, sub=2, smooth=True)
    elif hs == "ponytail":
        ball(n("Hair"), 0.25, (0, 0.04, 1.5), hair, scl=(1.02, 0.96, 0.92), parent=head, sub=2, smooth=True)
        box(n("Bangs"), (0.36, 0.1, 0.08), (0, -0.17, 1.6), hair, rot=(0.35, 0, 0), parent=head)
        ball(n("Tail"), 0.075, (0, 0.27, 1.38), hair, scl=(1, 1, 2.0), rot=(0.4, 0, 0), parent=head)
    for s in (1, -1):
        side = "L" if s > 0 else "R"
        ball(n(f"Eye{side}"), 0.033, (s * 0.085, -0.215, 1.45), M("eye", "#2B2320", 0.3), scl=(1, 0.5, 1.2), parent=head)
        ball(n(f"Ear{side}"), 0.045, (s * 0.235, 0, 1.44), skin, scl=(0.5, 0.8, 1), parent=head)
        if L["height"] < 0.95 or hs == "ponytail":
            ball(n(f"Cheek{side}"), 0.033, (s * 0.14, -0.2, 1.38), M("cheek", "#F29B8F"), scl=(1.2, 0.4, 0.7), parent=head)
    box(n("Mouth"), (0.05, 0.01, 0.012), (0, -0.235, 1.36), M("mouth", "#B5524A"), parent=head)
    if "mustache" in ex:
        box(n("Mustache"), (0.14, 0.03, 0.035), (0, -0.235, 1.39), hair, parent=head)
    if "beard" in ex:
        ball(n("Beard"), 0.2, (0, -0.06, 1.33), hair, scl=(1.05, 0.9, 0.6), parent=head, sub=2, smooth=True)
        box(n("Mouth2"), (0.06, 0.01, 0.014), (0, -0.25, 1.37), M("mouth", "#B5524A"), parent=head)
    if "glasses" in ex:
        for s in (1, -1):
            cyl(n("Rim"), 0.058, 0.01, (s * 0.085, -0.236, 1.455), M("glass_frame", "#222222", 0.3), rot=(math.pi / 2, 0, 0), parent=head, verts=10)
            cyl(n("Lens"), 0.048, 0.012, (s * 0.085, -0.24, 1.455), M("glass_lens", "#DDEFF7", 0.1), rot=(math.pi / 2, 0, 0), parent=head, verts=10)
            ball(n(f"Pupil{'L' if s > 0 else 'R'}"), 0.022, (s * 0.085, -0.248, 1.45), M("eye", "#2B2320", 0.3), scl=(1, 0.4, 1.2), parent=head)
        box(n("Bridge"), (0.06, 0.01, 0.01), (0, -0.24, 1.46), M("glass_frame", "#222222", 0.3), parent=head)
    h = L["hat"]
    if h == "cap":
        ball(n("Cap"), 0.255, (0, 0.01, 1.55), hatm, scl=(1, 1, 0.62), parent=head, sub=2, smooth=True)
        box(n("Bill"), (0.26, 0.2, 0.025), (0, -0.27, 1.58), hatm, rot=(-0.12, 0, 0), parent=head)
        ball(n("CapBtn"), 0.025, (0, 0.01, 1.71), hatm, parent=head)
    elif h == "towel":   # 흰 수건을 두르고 이마에서 묶음
        ball(n("Towel"), 0.262, (0, 0.02, 1.53), hatm, scl=(1, 1, 0.72), parent=head, sub=2, smooth=True)
        cyl(n("TowelBand"), 0.255, 0.07, (0, 0, 1.56), mat("towel2", "#E3DDD0"), parent=head, verts=16)
        ball(n("Knot"), 0.05, (0.0, -0.25, 1.6), hatm, scl=(1.3, 0.7, 0.8), parent=head)
    elif h == "bucket":
        cyl(n("BucketTop"), 0.24, 0.16, (0, 0, 1.64), hatm, parent=head, verts=16, r2=0.21)
        cyl(n("BucketBrim"), 0.34, 0.05, (0, 0, 1.56), hatm, parent=head, verts=16, r2=0.26)
    elif h == "bandana":
        ball(n("Bandana"), 0.258, (0, 0.02, 1.54), hatm, scl=(1, 1, 0.66), parent=head, sub=2, smooth=True)
        for s in (1, -1):
            petal(n("BandanaTail"), 0.12, 0.05, (s * 0.03, 0.25, 1.52), (s * 0.4, 1, -0.8), hatm, head, thick=0.3)
        for k in range(5):
            a = 2 * math.pi * k / 5
            ball(n("dot"), 0.016, (math.cos(a) * 0.22, math.sin(a) * 0.22 - 0.02, 1.6), mat("bdot", "#FFFFFF"), parent=head)
    elif h == "farmhat":   # 농립모: 둥근 높은 모자 + 검은 띠
        cyl(n("FHBrim"), 0.36, 0.03, (0, 0, 1.64), hatm, parent=head, verts=16)
        ball(n("FHTop"), 0.22, (0, 0, 1.68), hatm, scl=(1, 1, 0.9), parent=head, sub=2, smooth=True)
        cyl(n("FHBand"), 0.21, 0.05, (0, 0, 1.69), mat("fhband", "#222222"), parent=head, verts=16)
    elif h == "hardhat":
        ball(n("Helmet"), 0.265, (0, 0, 1.56), hatm, scl=(1, 1.05, 0.75), parent=head, sub=2, smooth=True)
        cyl(n("HelmetBrim"), 0.3, 0.025, (0, -0.02, 1.53), hatm, parent=head, verts=16)
        box(n("Ridge"), (0.05, 0.42, 0.04), (0, 0, 1.75), hatm, parent=head)
    sc = L["height"]
    root.scale = (sc, sc, sc)
    return root

# ───────────────────────── 절화 6종 × 4단계 ─────────────────────────
SPECIES = {
    #           꽃색          보조색       줄기길이
    "rose":     ("#D7263D", "#A3162B", 0.75),
    "tulip":    ("#FF8FAB", "#FFD1DC", 0.5),
    "sunflower": ("#F7C531", "#6B3E1E", 1.1),
    "lily":     ("#FFF7F0", "#F4A6B8", 0.85),
    "chrysanthemum": ("#F2A541", "#E07A2E", 0.6),
    "gerbera":  ("#FF6B3D", "#3A2A1A", 0.55),
    # 시장 필수 절화 · 소재 (2차 추가)
    "carnation": ("#E8475F", "#FF8FA3", 0.6),
    "lisianthus": ("#8A5CC9", "#F2ECFA", 0.7),
    "gypsophila": ("#FFFFFF", "#EEF2E6", 0.65),   # 안개꽃 (소재: 꽃다발 채움)
    "eucalyptus": ("#9DB8A8", "#7E9C8E", 0.8),    # 유칼립투스 (절엽 소재, 여러 번 수확)
}
ORIGINAL6 = ["rose", "tulip", "sunflower", "lily", "chrysanthemum", "gerbera"]

# 야생화 (한국 들꽃): 꽃색, 중심색, 크기, 모양
WILDFLOWERS = {
    "violet":     ("#7B4FC9", "#F2E36B", 0.035, "violet"),     # 제비꽃 (봄)
    "dandelion":  ("#F7D23E", "#F2B705", 0.04, "puff"),        # 민들레 (봄)
    "pink":       ("#F06C9B", "#B8325E", 0.045, "fringe"),     # 패랭이꽃 (여름)
    "fleabane":   ("#FFFFFF", "#F2C94C", 0.03, "daisy"),       # 개망초 (여름)
    "guJeolCho":  ("#FBF6F0", "#F2C94C", 0.055, "daisy"),      # 구절초 (가을)
    "aster":      ("#B9A6E8", "#F2C94C", 0.045, "daisy"),      # 쑥부쟁이 (가을)
}
# 들풀 소재 (가을 이삭, 겨울엔 마른 소재)
GRASSES = {
    "reed":        ("#8A6A45", "#B59872", 1.4),   # 갈대: 연못가, 갈색 솜털 이삭
    "silvergrass": ("#E8E2D2", "#C9BFA6", 1.1),   # 억새: 언덕, 은빛 깃털 이삭
}

def leaves_on(stem_base, h, parent, n, m=LEAF, size=0.12, start=0.2):
    for k in range(n):
        t = start + (1 - start) * (k + 0.5) / n * 0.7
        a = k * 2.4 + rnd.uniform(-0.3, 0.3)
        d = Vector((math.cos(a), math.sin(a), 0.6))
        petal(f"leaf", size * 2, size * 0.8, Vector(stem_base) + Vector((0, 0, h * t)), d, m, parent, thick=0.15)

def flower_head(sp, stage, top, parent):
    c1, c2, _ = SPECIES[sp]
    m1, m2 = M(f"{sp}_a", c1, 0.6), M(f"{sp}_b", c2, 0.7)
    top = Vector(top)
    bud = stage == 2
    if sp == "rose":
        if bud:
            ball("bud", 0.05, top + Vector((0, 0, 0.04)), m1, scl=(0.8, 0.8, 1.3), parent=parent)
            for k in range(3):
                a = k * 2.09
                petal("sepal", 0.06, 0.03, top, (math.cos(a), math.sin(a), 1.4), LEAF_D, parent)
        else:
            for ring, (n, r, up) in enumerate(((5, 0.07, 0.5), (4, 0.045, 1.2), (3, 0.02, 2.5))):
                for k in range(n):
                    a = 2 * math.pi * k / n + ring * 0.6
                    petal("petal", 0.09 - ring * 0.015, 0.07 - ring * 0.01, top + Vector((0, 0, ring * 0.02)),
                          (math.cos(a) * r * 10, math.sin(a) * r * 10, up), m1 if ring else m2, parent, thick=0.3)
            ball("core", 0.025, top + Vector((0, 0, 0.06)), m1, parent=parent)
    elif sp == "tulip":
        open_ = 0.25 if bud else 0.8
        for k in range(6):
            a = 2 * math.pi * k / 6
            petal("petal", 0.11 if not bud else 0.09, 0.06, top, (math.cos(a) * open_, math.sin(a) * open_, 1.5),
                  m1 if k % 2 else m2 if not bud else m1, parent, thick=0.35)
    elif sp == "sunflower":
        f = empty("face", top, parent)
        f.rotation_euler = (0.6, 0, 0)      # 꽃머리를 앞(-Y)으로 기울임
        if bud:
            ball("bud", 0.08, (0, 0, 0.03), LEAF_D, scl=(1, 1, 0.6), parent=None).parent = f
            for k in range(8):
                a = 2 * math.pi * k / 8
                p = petal("petal", 0.06, 0.03, (math.cos(a) * 0.05, math.sin(a) * 0.05, 0.03), (math.cos(a), math.sin(a), 1.5), m1, None)
                p.parent = f
        else:
            cyl("disk", 0.11, 0.04, (0, 0, 0.03), m2, verts=14).parent = f
            for k in range(16):
                a = 2 * math.pi * k / 16
                p = petal("petal", 0.12, 0.05, (math.cos(a) * 0.1, math.sin(a) * 0.1, 0.03), (math.cos(a), math.sin(a), 0.15), m1, None, thick=0.2)
                p.parent = f
        for o in f.children:
            o.matrix_parent_inverse.identity()
    elif sp == "lily":
        if bud:
            for k, a in enumerate((0, 2.1, 4.2)):
                b = petal("bud", 0.16, 0.05, top, (math.cos(a) * 0.5, math.sin(a) * 0.5, 1), M("lily_bud", "#E8F2D0", 0.6), parent, thick=0.9)
        else:
            for k in range(6):
                a = 2 * math.pi * k / 6
                petal("petal", 0.17, 0.07, top, (math.cos(a), math.sin(a), 0.7), m1, parent, thick=0.2)
                petal("stripe", 0.1, 0.02, top + Vector((0, 0, 0.01)), (math.cos(a), math.sin(a), 0.75), m2, parent, thick=0.5)
            for k in range(5):
                a = 2 * math.pi * k / 5
                ball("anther", 0.012, top + Vector((math.cos(a) * 0.04, math.sin(a) * 0.04, 0.1)), M("anther", "#B5532E"), parent=parent)
    elif sp == "chrysanthemum":
        if bud:
            ball("bud", 0.045, top + Vector((0, 0, 0.03)), LEAF_D, scl=(1, 1, 0.85), parent=parent)
            ball("budtip", 0.03, top + Vector((0, 0, 0.06)), m1, parent=parent)
        else:
            for ring in range(3):
                n = 12 - ring * 3
                for k in range(n):
                    a = 2 * math.pi * k / n + ring * 0.3
                    petal("petal", 0.08 - ring * 0.015, 0.025, top + Vector((0, 0, ring * 0.015)),
                          (math.cos(a), math.sin(a), 0.3 + ring * 0.9), m1 if ring != 1 else m2, parent, thick=0.4)
    elif sp == "carnation":
        if bud:
            cyl("calyx", 0.022, 0.07, top + Vector((0, 0, 0.02)), LEAF_D, verts=8, r2=0.028, parent=parent)
            ball("tip", 0.024, top + Vector((0, 0, 0.065)), m1, scl=(1, 1, 0.7), parent=parent)
        else:
            cyl("calyx", 0.022, 0.06, top + Vector((0, 0, 0.0)), LEAF_D, verts=8, r2=0.03, parent=parent)
            for ring in range(3):     # 프릴 꽃잎: 짧은 꽃잎을 여러 겹, 위쪽일수록 세움
                n = 10 - ring * 2
                for k in range(n):
                    a = 2 * math.pi * k / n + ring * 0.4
                    petal("petal", 0.05, 0.035, top + Vector((0, 0, 0.03 + ring * 0.012)),
                          (math.cos(a), math.sin(a), 0.4 + ring * 0.8), m1 if ring != 1 else m2, parent, thick=0.35)
    elif sp == "lisianthus":
        if bud:   # 꼬인 원뿔 봉오리
            ball("bud", 0.028, top + Vector((0, 0, 0.05)), m1, scl=(0.8, 0.8, 2.0), parent=parent)
        else:     # 종 모양으로 벌어진 꽃
            for k in range(5):
                a = 2 * math.pi * k / 5
                petal("petal", 0.08, 0.06, top, (math.cos(a) * 0.55, math.sin(a) * 0.55, 1), m1, parent, thick=0.3)
            ball("eye", 0.015, top + Vector((0, 0, 0.03)), M("lis_eye", "#F2E36B"), parent=parent)
    elif sp == "gypsophila":
        # 잔가지 끝마다 작은 흰 꽃 (봉오리: 연두색 점)
        mm = m1 if not bud else M("gyp_bud", "#DDEBC8")
        for k in range(9):
            a = k * 2.4
            r = 0.04 + (k % 3) * 0.035
            tip = top + Vector((math.cos(a) * r, math.sin(a) * r, -0.04 + (k % 4) * 0.02))
            d = tip - (top - Vector((0, 0, 0.1)))
            cyl("twig", 0.004, d.length, (top - Vector((0, 0, 0.1))) + d / 2, STEM, rot=tilt_toward(d), verts=4, parent=parent)
            for j in range(3):
                ball("floret", 0.012 if not bud else 0.008, tip + Vector((rnd.uniform(-0.02, 0.02), rnd.uniform(-0.02, 0.02), rnd.uniform(0, 0.02))), mm, parent=parent, sub=1)
    elif sp == "eucalyptus":
        pass   # 꽃 없음 (잎이 상품) — build_flower 에서 둥근 잎을 붙임
    elif sp == "gerbera":
        if bud:
            ball("bud", 0.04, top + Vector((0, 0, 0.02)), LEAF_D, scl=(1, 1, 0.6), parent=parent)
            for k in range(6):
                a = 2 * math.pi * k / 6
                petal("tip", 0.04, 0.02, top + Vector((0, 0, 0.02)), (math.cos(a) * 0.4, math.sin(a) * 0.4, 1), m1, parent)
        else:
            cyl("disk", 0.035, 0.03, top + Vector((0, 0, 0.01)), m2, verts=10, parent=parent)
            for k in range(14):
                a = 2 * math.pi * k / 14
                petal("petal", 0.1, 0.035, top, (math.cos(a), math.sin(a), 0.12), m1, parent, thick=0.15)

def build_flower(sp, stage):
    _, _, H = SPECIES[sp]
    root = empty(f"{sp}_{stage}")
    # 한 칸(1m)에 3포기 — 위치를 조금씩 흩뜨림
    spots = [(-0.18, -0.12), (0.18, -0.08), (0.0, 0.18)]
    if stage == 0:
        for k, (x, y) in enumerate(spots):
            for j in range(2):
                a = j * math.pi + k
                petal("sprout", 0.1, 0.06, (x, y, 0.02), (math.cos(a), math.sin(a), 1.2), SPROUT, root, thick=0.2)
        return root
    grow = {1: 0.55, 2: 1.0, 3: 1.0}[stage]
    for k, (x, y) in enumerate(spots):
        h = H * grow * rnd.uniform(0.9, 1.08)
        lean = Vector((rnd.uniform(-0.06, 0.06), rnd.uniform(-0.06, 0.06), 0))
        top = Vector((x, y, h)) + lean
        d = top - Vector((x, y, 0))
        cyl("stem", 0.012 if sp != "sunflower" else 0.02, d.length, Vector((x, y, 0)) + d / 2, STEM,
            rot=tilt_toward(d), parent=root, verts=5)
        if sp == "eucalyptus":   # 은청색 동전 모양 잎이 줄기를 따라 마주남
            n = 4 if stage == 1 else 7 if stage == 2 else 9
            for j in range(n):
                t = 0.25 + 0.75 * j / n
                c = Vector((x, y, 0)) + d * t
                for sgn in (1, -1):
                    a = j * 1.3 + (0 if sgn > 0 else math.pi)
                    off = Vector((math.cos(a), math.sin(a), 0)) * 0.035
                    ball("coin", 0.032, c + off, M("euc_leaf", "#9DB8A8", 0.9) if j % 2 else M("euc_leaf2", "#86A797", 0.9),
                         scl=(1, 0.25, 1), rot=(0, 0, a + math.pi / 2), parent=root)
            continue
        if sp == "gypsophila":
            leaves_on((x, y, 0), h * 0.5, root, 2, LEAF_D, size=0.06)
        elif sp == "tulip":
            for j in range(2):
                a = j * math.pi + k
                petal("leaf", h * 0.6, 0.07, (x, y, 0.02), (math.cos(a) * 0.25, math.sin(a) * 0.25, 1), LEAF, root, thick=0.15)
        elif sp == "gerbera":
            for j in range(4):
                a = j * math.pi / 2 + k
                petal("leaf", 0.18, 0.08, (x, y, 0.02), (math.cos(a), math.sin(a), 0.35), LEAF_D, root, thick=0.12)
        else:
            leaves_on((x, y, 0), h, root, 3 if stage == 1 else 4, LEAF if k % 2 else LEAF_D,
                      size=0.1 if sp != "sunflower" else 0.16)
        if stage >= 2:
            flower_head(sp, stage, top, root)
        else:
            ball("tip", 0.018, top, SPROUT, parent=root)
    return root

# ───────────────────────── 풍경 · 건물 · 소품 ─────────────────────────
def build_greenhouse():
    root = empty("Greenhouse")
    W, D, Hw = 6.0, 8.0, 2.2
    box("Base", (W + 0.2, D + 0.2, 0.25), (0, 0, 0.12), STONE, parent=root)
    # 아치형 지붕: 늑재 + 유리판
    n = 8
    for i in range(n + 1):
        y = -D / 2 + D * i / n
        for s in (1, -1):
            cyl("post", 0.05, Hw, (s * W / 2, y, 0.25 + Hw / 2), FRAME, parent=root, verts=6)
        for k in range(8):
            a0, a1 = math.pi * k / 8, math.pi * (k + 1) / 8
            p0 = Vector((math.cos(a0) * W / 2, y, 0.25 + Hw + math.sin(a0) * 1.4))
            p1 = Vector((math.cos(a1) * W / 2, y, 0.25 + Hw + math.sin(a1) * 1.4))
            d = p1 - p0
            cyl("rib", 0.04, d.length, (p0 + p1) / 2, FRAME, rot=tilt_toward(d), parent=root, verts=6)
    for k in range(8):
        a = math.pi * (k + 0.5) / 8
        p = Vector((math.cos(a) * W / 2 * 0.99, 0, 0.25 + Hw + math.sin(a) * 1.4 * 0.99))
        seg = math.pi * W / 2 / 8 * 1.05
        box("roofglass", (seg, D, 0.02), p, GLASS, rot=(0, -(a - math.pi / 2) if a < 0 else (math.pi / 2 - a), 0), parent=root)
    for s in (1, -1):
        box("wallglass", (0.02, D, Hw), (s * W / 2, 0, 0.25 + Hw / 2), GLASS, parent=root)
    box("backglass", (W, 0.02, Hw), (0, D / 2, 0.25 + Hw / 2), GLASS, parent=root)
    # 앞쪽: 문틀 (열린 입구)
    for s in (1, -1):
        box("frontglass", (W / 2 - 0.8, 0.02, Hw), (s * (W / 4 + 0.4), -D / 2, 0.25 + Hw / 2), GLASS, parent=root)
        cyl("doorpost", 0.06, Hw, (s * 0.8, -D / 2, 0.25 + Hw / 2), FRAME, parent=root, verts=6)
    box("doortop", (1.6, 0.1, 0.12), (0, -D / 2, 0.25 + Hw), FRAME, parent=root)
    # 실내 재배 베드 2줄 + 행잉 램프
    for x in (-1.6, 1.6):
        box("bed", (1.4, D - 1.6, 0.35), (x, 0.4, 0.42), WOOD_D, parent=root)
        box("bedsoil", (1.3, D - 1.7, 0.05), (x, 0.4, 0.6), SOIL, parent=root)
        for y in (-1.5, 0.5, 2.5):
            cyl("lampcord", 0.01, 1.0, (x, y, 2.9), STONE_D, parent=root, verts=4)
            cyl("lamp", 0.18, 0.12, (x, y, 2.35), LAMP, parent=root, verts=10, r2=0.08)
    return root

def build_house():
    root = empty("House")
    box("Walls", (5, 4, 2.6), (0, 0, 1.3), WHITE, parent=root)
    box("Found", (5.2, 4.2, 0.3), (0, 0, 0.15), STONE_D, parent=root)
    for s in (1, -1):
        box("roof", (5.6, 2.55, 0.15), (0, s * 1.05, 3.25), ROOF, rot=(s * math.radians(-35), 0, 0), parent=root)
    # 박공 (양쪽 삼각 벽)
    me = bpy.data.meshes.new("gable")
    v = []
    for x in (-2.5, 2.5):
        v += [(x, -2.0, 2.6), (x, 2.0, 2.6), (x, 0.0, 2.6 + 2.0 * math.tan(math.radians(35)))]
    me.from_pydata(v, [], [(0, 1, 2), (3, 5, 4), (0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0)])
    g = bpy.data.objects.new("gable", me)
    col.objects.link(g)
    _finish(g, WHITE, "gable", root)
    box("Door", (0.9, 0.08, 1.7), (0.8, -2.02, 0.95), WOOD_D, parent=root)
    ball("Knob", 0.04, (1.1, -2.08, 0.95), M("brass", "#D4A940", 0.3, 0.8), parent=root)
    for x in (-1.3,):
        box("Window", (1.0, 0.08, 0.9), (x, -2.02, 1.5), GLASS, parent=root)
        box("WinFrame", (1.15, 0.06, 0.08), (x, -2.03, 1.5), WOOD, parent=root)
        box("WinFrame2", (0.08, 0.06, 1.0), (x, -2.03, 1.5), WOOD, parent=root)
        box("Planter", (1.1, 0.25, 0.2), (x, -2.12, 0.95), WOOD, parent=root)
        for k in range(5):
            ball("pflower", 0.07, (x - 0.4 + k * 0.2, -2.15, 1.1), M(f"pf{k%3}", ["#FF6B8A", "#FFD23F", "#FFFFFF"][k % 3]), parent=root)
    box("Chimney", (0.5, 0.5, 1.2), (1.6, 0.8, 3.8), STONE, parent=root)
    box("Porch", (2.0, 1.0, 0.15), (0.8, -2.5, 0.08), PLANK, parent=root)
    return root

def build_windmill():
    root = empty("Windmill")
    cyl("Tower", 1.4, 6.0, (0, 0, 3.0), WHITE, parent=root, verts=8, r2=0.9)
    cyl("Cap", 1.1, 1.4, (0, 0, 6.7), ROOF2, parent=root, verts=8, r2=0.0)
    box("Door", (0.8, 0.1, 1.5), (0, -1.3, 0.75), WOOD_D, rot=(0.07, 0, 0), parent=root)
    box("Win", (0.5, 0.1, 0.6), (0, -1.05, 3.8), GLASS, rot=(0.07, 0, 0), parent=root)
    cyl("Axle", 0.15, 0.8, (0, -1.15, 5.8), WOOD_D, rot=(math.pi / 2, 0, 0), parent=root)
    blades = empty("WindmillBlades", (0, -1.55, 5.8), root)
    cyl("Hub", 0.28, 0.3, (0, -1.55, 5.8), WOOD_D, rot=(math.pi / 2, 0, 0), parent=blades)
    for k in range(4):
        a = math.pi / 2 * k + math.pi / 4
        d = Vector((math.cos(a), 0, math.sin(a)))
        side = Vector((-math.sin(a), 0, math.cos(a)))
        r = (0, math.pi / 2 - a, 0)            # 로컬 Z → 날개 방향, 로컬 X → 옆
        c = Vector((0, -1.6, 5.8)) + d * 1.9
        box("spar", (0.12, 0.12, 3.6), c, WOOD, rot=r, parent=blades)
        box("sail", (0.75, 0.03, 2.7), c + d * 0.35 - side * 0.45, PLANK, rot=r, parent=blades)
        for t in range(5):
            box("lath", (0.85, 0.05, 0.05), c + d * (-1.0 + t * 0.68) - side * 0.43, WOOD, rot=r, parent=blades)
    return root

def build_stall():
    """꽃 시장 판매대 (주문 게시판 + 차양)"""
    root = empty("Stall")
    box("Counter", (2.6, 1.0, 0.9), (0, 0, 0.45), WOOD, parent=root)
    box("Top", (2.8, 1.15, 0.08), (0, 0, 0.94), PLANK, parent=root)
    for x in (-1.3, 1.3):
        for y in (-0.5, 0.5):
            cyl("pole", 0.05, 2.4, (x, y, 1.2), WOOD_D, parent=root, verts=6)
    for k in range(6):   # 줄무늬 차양
        box("awn", (2.9 / 6, 1.4, 0.06), (-1.45 + 2.9 / 12 + k * 2.9 / 6, -0.1, 2.45), AWN if k % 2 else WHITE, rot=(0.25, 0, 0), parent=root)
    for k, (x, c) in enumerate(((-0.9, "#D7263D"), (-0.3, "#FF8FAB"), (0.3, "#F7C531"), (0.9, "#FFF7F0"))):
        cyl("bucket", 0.18, 0.3, (x, -0.2, 1.13), CAN, parent=root, verts=10, r2=0.15)
        for j in range(5):
            a = j * 1.25
            ball("bunch", 0.07, (x + math.cos(a) * 0.08, -0.2 + math.sin(a) * 0.08, 1.45 + (j % 2) * 0.05), M(f"stallf{k}", c), parent=root)
    box("Board", (1.2, 0.06, 0.8), (0, 0.55, 1.75), M("board", "#3B4A3F"), parent=root)
    for k in range(3):
        box("note", (0.25, 0.02, 0.3), (-0.35 + k * 0.35, 0.51, 1.75), PAPER, rot=(0, rnd.uniform(-0.1, 0.1), 0), parent=root)
    return root

def build_cooler():
    """저온 저장고 (절화 컨디셔닝)"""
    root = empty("Cooler")
    box("Body", (2.2, 1.8, 2.3), (0, 0, 1.15), M("cooler", "#DDE6EC", 0.4, 0.3), parent=root)
    box("Door", (1.0, 0.06, 1.9), (0, -0.92, 1.05), M("cooler_door", "#C2CFD8", 0.4, 0.3), parent=root)
    box("Handle", (0.06, 0.08, 0.5), (0.4, -0.97, 1.1), STEEL, parent=root)
    box("Unit", (1.0, 0.8, 0.4), (0, 0.2, 2.5), STONE_D, parent=root)
    cyl("Fan", 0.3, 0.05, (0, -0.21, 2.5), M("fan", "#2B3035"), rot=(math.pi / 2, 0, 0), parent=root, verts=12)
    box("Snow", (0.3, 0.02, 0.3), (-0.6, -0.92, 1.9), M("snowsign", "#4FA3C7", emit=0.5), parent=root)
    return root

def build_tree(name="Tree"):
    root = empty(name)
    cyl("trunk", 0.18, 2.0, (0, 0, 1.0), TRUNK, parent=root, verts=7, r2=0.12)
    for k, (x, y, z, r) in enumerate(((0, 0, 2.5, 1.1), (0.6, 0.2, 2.2, 0.7), (-0.5, -0.3, 2.3, 0.75), (0.1, -0.2, 3.1, 0.7))):
        ball("leaves", r, (x, y, z), FOLI if k % 2 == 0 else FOLI2, parent=root)
    return root

def build_pine():
    root = empty("Pine")
    cyl("trunk", 0.15, 1.0, (0, 0, 0.5), TRUNK, parent=root, verts=6)
    for k in range(3):
        cyl("cone", 1.2 - k * 0.3, 1.4, (0, 0, 1.3 + k * 0.8), PINE, parent=root, verts=7, r2=0.0)
    return root

def build_wild(key):
    """들꽃 한 무더기 (채취 대상)"""
    c1, c2, size, shape = WILDFLOWERS[key]
    m1, m2 = M(f"wild_{key}_a", c1, 0.7), M(f"wild_{key}_b", c2, 0.7)
    root = empty(f"wild_{key}")
    for k in range(4):   # 바닥 잎
        a = k * 1.6
        petal("wleaf", 0.14, 0.06, (0, 0, 0.01), (math.cos(a), math.sin(a), 0.25), LEAF_D, root, thick=0.15)
    for k in range(8):
        a = k * 2.4
        r = 0.08 + (k % 3) * 0.07
        h = (0.12 if shape == "violet" else 0.22) + rnd.uniform(0, 0.12)
        base = Vector((math.cos(a) * r, math.sin(a) * r, 0))
        top = base + Vector((rnd.uniform(-0.03, 0.03), rnd.uniform(-0.03, 0.03), h))
        d = top - base
        cyl("wstem", 0.006, d.length, base + d / 2, STEM, rot=tilt_toward(d), verts=4, parent=root)
        if shape == "puff" and k % 3 == 0:   # 민들레 홀씨
            ball("puff", size * 1.1, top + Vector((0, 0, 0.02)), M("puff", "#F4F4EE", 1.0), parent=root, sub=1)
            continue
        if shape == "violet":
            for j in range(5):
                aa = 2 * math.pi * j / 5
                petal("wpetal", size * 1.3, size, top, (math.cos(aa), math.sin(aa) * 0.6, 0.4 + (0.6 if j < 2 else 0)), m1, root, thick=0.3)
        elif shape == "fringe":
            for j in range(5):
                aa = 2 * math.pi * j / 5
                petal("wpetal", size, size * 0.9, top, (math.cos(aa), math.sin(aa), 0.3), m1, root, thick=0.25)
                petal("fringe", size * 0.5, size * 0.3, top + Vector((0, 0, 0.004)), (math.cos(aa), math.sin(aa), 0.5), m2, root, thick=0.4)
        else:
            n = 12 if shape == "daisy" else 16
            for j in range(n):
                aa = 2 * math.pi * j / n
                petal("wpetal", size, size * 0.3, top, (math.cos(aa), math.sin(aa), 0.15), m1, root, thick=0.2)
        ball("wcenter", size * 0.35, top + Vector((0, 0, 0.005)), m2, scl=(1, 1, 0.6), parent=root)
    return root

def build_grass(key):
    """갈대 · 억새 한 무더기: 가늘고 긴 잎 + 줄기 끝 이삭"""
    c1, c2, H = GRASSES[key]
    plume = M(f"{key}_plume", c1, 0.95)
    plume2 = M(f"{key}_plume2", c2, 0.95)
    leafm = M(f"{key}_leaf", "#7F9A4E" if key == "reed" else "#9AAE6A", 0.9)
    stemm = M(f"{key}_stem", "#A89A6A" if key == "reed" else "#B8B08A", 0.9)
    root = empty(f"wild_{key}")
    for k in range(10):   # 활처럼 휘는 잎
        a = k * 0.63
        petal("gleaf", H * rnd.uniform(0.45, 0.7), 0.035, (math.cos(a) * 0.05, math.sin(a) * 0.05, 0),
              (math.cos(a) * 0.45, math.sin(a) * 0.45, 1), leafm, root, thick=0.12)
    for k in range(9):
        a = k * 2.4
        r = 0.04 + (k % 3) * 0.06
        base = Vector((math.cos(a) * r, math.sin(a) * r, 0))
        h = H * rnd.uniform(0.8, 1.05)
        lean = Vector((math.cos(a) * 0.12, math.sin(a) * 0.12, 0)) if key == "silvergrass" else Vector((rnd.uniform(-0.05, 0.05), rnd.uniform(-0.05, 0.05), 0))
        top = base + lean + Vector((0, 0, h))
        d = top - base
        cyl("gstem", 0.008, d.length, base + d / 2, stemm, rot=tilt_toward(d), verts=4, parent=root)
        if key == "reed":   # 갈대: 통통한 갈색 이삭이 한쪽으로 늘어짐
            tip_dir = (d.normalized() + Vector((math.cos(a), math.sin(a), 0)) * 0.6).normalized()
            petal("plume", 0.22, 0.06, top - d.normalized() * 0.02, tip_dir, plume if k % 2 else plume2, root, thick=0.7)
        else:               # 억새: 가는 은빛 깃털 여러 갈래
            for j in range(5):
                aa = j * 1.26 + a
                dd = Vector((math.cos(aa) * 0.35, math.sin(aa) * 0.35, 0.4)) + lean.normalized() * 0.6
                petal("plume", 0.2, 0.025, top, dd, plume if j % 2 else plume2, root, thick=0.4)
    return root

def build_land_props():
    out = []
    s = empty("ForSaleSign"); out.append(s)    # 매물 팻말
    box("fpost", (0.08, 0.08, 1.3), (0, 0, 0.65), WOOD_D, parent=s)
    box("fboard", (0.9, 0.06, 0.55), (0, -0.05, 1.15), M("forsale", "#E8533F", 0.6), parent=s)
    box("fband", (0.8, 0.07, 0.12), (0, -0.06, 1.15), WHITE, parent=s)
    st = empty("Stake"); out.append(st)        # 경계 말뚝 + 끈
    box("stake", (0.07, 0.07, 0.6), (0, 0, 0.3), PLANK, parent=st)
    box("flag", (0.12, 0.01, 0.08), (0.06, 0, 0.55), M("flag", "#F2A93B"), parent=st)
    w = empty("Weeds"); out.append(w)          # 개간 전 잡초
    for k in range(7):
        a = k * 0.9
        petal("weed", rnd.uniform(0.25, 0.4), 0.05, (math.cos(a) * 0.25, math.sin(a) * 0.25, 0), (rnd.uniform(-0.3, 0.3), rnd.uniform(-0.3, 0.3), 1),
              M("weed", "#6E9A3E") if k % 2 else M("weed2", "#88A84A"), w, thick=0.2)
    st2 = empty("Stones"); out.append(st2)     # 개간 전 돌
    for k in range(3):
        ball("stone", rnd.uniform(0.09, 0.16), (rnd.uniform(-0.3, 0.3), rnd.uniform(-0.3, 0.3), 0.05), STONE if k % 2 else STONE_D, scl=(1.2, 1, 0.7), parent=st2)
    cs = empty("Construction"); out.append(cs) # 온실 공사 예정지
    for x in (-3, 3):
        for y in (-4, 4):
            box("cpost", (0.1, 0.1, 0.8), (x, y, 0.4), PLANK, parent=cs)
    for y in (-4, 4):
        box("crope", (6, 0.03, 0.03), (0, y, 0.7), M("rope", "#F2A93B"), parent=cs)
    for x in (-3, 3):
        box("crope", (0.03, 8, 0.03), (x, 0, 0.7), M("rope", "#F2A93B"), parent=cs)
    for k in range(4):
        box("lumber", (2.4, 0.18, 0.1), (-1.0, -2.0 + k * 0.22, 0.05 + (k % 2) * 0.1), WOOD, parent=cs)
    box("glasspile", (1.2, 0.9, 0.3), (1.5, 1.5, 0.15), GLASS, parent=cs)
    return out

def build_carriers():
    """수확물 운반 도구 4단계 (게임에서 수확량 상한). 정면(-Y)이 농부 쪽 손잡이"""
    out = []
    WICKER = M("wicker", "#C99A5B", 0.9)
    WICKER_D = M("wicker_d", "#A57A43", 0.9)
    TIRE = M("tire", "#2E2E30", 0.8)
    METAL = M("metal_green", "#4E8F5A", 0.5, 0.3)
    # 큰 꽃바구니 (팔에 거는 손바구니)
    b = empty("Basket"); out.append(b)
    cyl("bbody", 0.16, 0.18, (0, 0, 0.09), WICKER, verts=10, r2=0.2, parent=b)
    for k in range(3):
        cyl("bband", 0.165 + k * 0.012, 0.015, (0, 0, 0.04 + k * 0.05), WICKER_D, verts=10, parent=b)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.17, minor_radius=0.012, location=(0, 0, 0.19), rotation=(0, math.pi / 2, 0), major_segments=16, minor_segments=6)
    _finish(bpy.context.object, WICKER_D, "bhandle", b)
    # 손수레 (외바퀴)
    w = empty("Wheelbarrow"); out.append(w)
    cyl("tray", 0.3, 0.28, (0, 0.1, 0.45), METAL, verts=4, r2=0.44, rot=(0, 0, math.pi / 4), parent=w)
    cyl("wheel", 0.17, 0.08, (0, 0.62, 0.17), TIRE, rot=(0, math.pi / 2, 0), verts=12, parent=w)
    cyl("hub", 0.05, 0.1, (0, 0.62, 0.17), STEEL, rot=(0, math.pi / 2, 0), verts=8, parent=w)
    for x in (-0.22, 0.22):
        box("arm", (0.04, 1.2, 0.04), (x, 0.05, 0.36), WOOD_D, rot=(0.12, 0, 0), parent=w)
        box("leg", (0.04, 0.04, 0.3), (x, -0.15, 0.18), WOOD_D, parent=w)
        cyl("grip", 0.025, 0.14, (x, -0.58, 0.3), HANDLE, rot=(math.pi / 2, 0, 0), verts=6, parent=w)
    # 꽃 카트 (네 바퀴 나무 수레 + 양동이)
    c = empty("FlowerCart"); out.append(c)
    box("deck", (0.9, 1.3, 0.06), (0, 0.3, 0.38), PLANK, parent=c)
    for x in (-0.47, 0.47):
        box("rail", (0.04, 1.3, 0.18), (x, 0.3, 0.5), WOOD, parent=c)
    box("rail_b", (0.94, 0.04, 0.18), (0, 0.95, 0.5), WOOD, parent=c)
    for x in (-0.42, 0.42):
        for y in (-0.15, 0.75):
            cyl("cwheel", 0.16, 0.06, (x * 1.12, y, 0.16), TIRE, rot=(0, math.pi / 2, 0), verts=12, parent=c)
    box("tongue", (0.05, 0.6, 0.05), (0, -0.55, 0.42), WOOD_D, parent=c)
    box("tbar", (0.5, 0.05, 0.05), (0, -0.85, 0.42), WOOD_D, parent=c)
    for k, x in enumerate((-0.25, 0.25)):
        cyl("cbucket", 0.14, 0.24, (x, 0.75, 0.53), CAN, verts=10, r2=0.12, parent=c)
    # 전동 운반차 (작은 전기 트럭)
    e = empty("ECart"); out.append(e)
    box("chassis", (1.0, 1.9, 0.18), (0, 0.35, 0.35), M("ecart", "#3E8C8C", 0.4, 0.2), parent=e)
    box("bedwall", (1.0, 1.1, 0.05), (0, 0.75, 0.46), M("ecart", "#3E8C8C"), parent=e)
    for x in (-0.5, 0.5):
        box("side", (0.04, 1.1, 0.25), (x, 0.75, 0.58), WHITE, parent=e)
    box("back", (1.0, 0.04, 0.25), (0, 1.3, 0.58), WHITE, parent=e)
    box("hood", (0.95, 0.6, 0.35), (0, -0.35, 0.6), M("ecart", "#3E8C8C"), parent=e)
    box("seat", (0.8, 0.3, 0.2), (0, 0.05, 0.62), M("seat", "#3B2F2A"), parent=e)
    box("roof", (1.0, 0.8, 0.04), (0, -0.15, 1.35), WHITE, parent=e)
    for x in (-0.45, 0.45):
        box("post", (0.04, 0.04, 0.6), (x, 0.2, 1.05), STEEL, parent=e)
        box("post2", (0.04, 0.04, 0.55), (x, -0.5, 1.07), STEEL, parent=e)
        ball("headlight", 0.06, (x * 0.8, -0.66, 0.65), LAMP, parent=e)
        for y in (-0.3, 0.95):
            cyl("ewheel", 0.2, 0.1, (x * 1.08, y, 0.2), TIRE, rot=(0, math.pi / 2, 0), verts=14, parent=e)
    box("windshield", (0.9, 0.03, 0.5), (0, -0.55, 1.05), GLASS, rot=(0.25, 0, 0), parent=e)
    box("solar", (0.9, 0.7, 0.02), (0, -0.15, 1.38), M("solar", "#2B3E66", 0.2, 0.6), parent=e)
    return out

def build_watertank():
    """온실 물탱크: 받침대 위 파란 탱크 + 온실로 가는 배관 + 수도 밸브(빨간 손잡이, 노드 'Valve' 를 돌림)"""
    TANK = M("tank", "#3F8FD1", 0.35, 0.1)
    PIPE = M("pipe", "#9AA3AB", 0.4, 0.6)
    root = empty("WaterTank")
    for x in (-0.55, 0.55):
        for y in (-0.55, 0.55):
            box("tleg", (0.08, 0.08, 1.0), (x, y, 0.5), PIPE, parent=root)
    box("tdeck", (1.3, 1.3, 0.08), (0, 0, 1.02), WOOD_D, parent=root)
    cyl("tbody", 0.62, 1.4, (0, 0, 1.76), TANK, verts=16, parent=root)
    cyl("tlid", 0.64, 0.08, (0, 0, 2.5), M("tank_lid", "#2F6FA8"), verts=16, parent=root)
    for z in (1.3, 1.8, 2.25):
        cyl("tring", 0.635, 0.04, (0, 0, z), M("tank_lid", "#2F6FA8"), verts=16, parent=root)
    box("gauge", (0.06, 0.02, 1.0), (0, -0.63, 1.76), WHITE, parent=root)
    # 배관: 탱크 아래 → 땅 → 온실 쪽(+Y)으로
    cyl("p1", 0.05, 0.9, (0.3, -0.3, 0.6), PIPE, verts=8, parent=root)
    cyl("p2", 0.05, 1.6, (0.3, 0.5, 0.15), PIPE, rot=(math.pi / 2, 0, 0), verts=8, parent=root)
    # 밸브 (원점 = 회전축)
    v = empty("Valve", (0.3, -0.42, 0.75), root)
    cyl("vstem", 0.02, 0.14, (0.3, -0.49, 0.75), PIPE, rot=(math.pi / 2, 0, 0), verts=6, parent=v)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.12, minor_radius=0.02, location=(0.3, -0.56, 0.75), rotation=(math.pi / 2, 0, 0), major_segments=14, minor_segments=6)
    _finish(bpy.context.object, HANDLE, "vwheel", v)
    for k in range(3):
        box("vspoke", (0.24, 0.02, 0.02), (0.3, -0.56, 0.75), HANDLE, rot=(0, k * math.pi / 3, 0), parent=v)
    return root

def build_tiller():
    """관리기 (보행형 소형 경운기): 빨간 엔진 + 앞 로터리 날(노드 'Tines' 회전) + 뒤로 뻗은 손잡이. 정면(-Y)이 진행 방향"""
    RED = M("tiller_red", "#D9473A", 0.45, 0.2)
    DARK = M("tiller_dark", "#2F3336", 0.6, 0.4)
    TIRE = M("tire", "#2E2E30", 0.8)
    root = empty("Tiller")
    box("tchassis", (0.45, 0.7, 0.12), (0, 0.05, 0.38), DARK, parent=root)
    box("tengine", (0.42, 0.42, 0.36), (0, 0.1, 0.62), RED, parent=root)
    cyl("ttank", 0.14, 0.32, (0, 0.12, 0.92), RED, rot=(0, math.pi / 2, 0), verts=12, parent=root)
    cyl("tcap", 0.04, 0.05, (0, 0.12, 1.07), DARK, verts=8, parent=root)
    cyl("tmuffler", 0.05, 0.3, (0.24, 0.25, 0.7), STEEL, verts=8, parent=root)
    box("tcover", (0.6, 0.35, 0.06), (0, -0.42, 0.42), RED, rot=(-0.3, 0, 0), parent=root)
    for x in (-0.3, 0.3):
        cyl("twheel", 0.2, 0.1, (x, 0.18, 0.2), TIRE, rot=(0, math.pi / 2, 0), verts=12, parent=root)
        box("thandle", (0.04, 1.1, 0.04), (x * 0.75, 0.75, 0.75), DARK, rot=(0.55, 0, 0), parent=root)
    box("tbar", (0.5, 0.04, 0.04), (0, 1.22, 1.05), DARK, parent=root)
    for x in (-0.22, 0.22):
        cyl("tgrip", 0.03, 0.12, (x, 1.24, 1.05), HANDLE, rot=(0, math.pi / 2, 0), verts=6, parent=root)
    # 로터리 날: 축 + 갈고리 날 (원점 = 회전축)
    t = empty("Tines", (0, -0.38, 0.18), root)
    cyl("taxle", 0.03, 0.62, (0, -0.38, 0.18), STEEL, rot=(0, math.pi / 2, 0), verts=8, parent=t)
    for k in range(4):
        for j, x in enumerate((-0.24, -0.08, 0.08, 0.24)):
            a = k * math.pi / 2 + j * 0.4
            d = Vector((0, math.cos(a), math.sin(a)))
            box("tblade", (0.03, 0.06, 0.2), Vector((x, -0.38, 0.18)) + d * 0.1, STEEL, rot=(a, 0, 0), parent=t)
    return root

def build_animals():
    """야생동물 (중급 모드 습격): 고라니(송곳니 있는 작은 사슴), 멧돼지. 정면(-Y)이 머리"""
    out = []
    TAN = M("deer_tan", "#B98A5A", 0.85)
    TAN_D = M("deer_dark", "#8A6440", 0.85)
    CREAM = M("deer_cream", "#E8D6B8", 0.85)
    BLACK = M("animal_black", "#1E1A18", 0.4)
    IVORY = M("tusk", "#F2EBDD", 0.4)
    d = empty("Gorani"); out.append(d)
    ball("dbody", 0.3, (0, 0.05, 0.62), TAN, scl=(0.75, 1.5, 0.8), parent=d, sub=2)
    ball("dbelly", 0.22, (0, 0.05, 0.52), CREAM, scl=(0.7, 1.4, 0.6), parent=d, sub=1)
    for x in (-0.12, 0.12):
        for y in (-0.28, 0.32):
            cyl("dleg", 0.035, 0.5, (x, y, 0.25), TAN_D, verts=6, parent=d)
            cyl("dhoof", 0.04, 0.05, (x, y, 0.02), BLACK, verts=6, parent=d)
    n0, n1 = Vector((0, -0.3, 0.72)), Vector((0, -0.52, 0.98))
    cyl("dneck", 0.075, (n1 - n0).length + 0.06, (n0 + n1) / 2, TAN, rot=tilt_toward(n1 - n0), verts=8, parent=d)
    ball("dhead", 0.13, (0, -0.55, 1.02), TAN, scl=(0.8, 1.3, 0.85), parent=d, sub=2)
    ball("dnose", 0.045, (0, -0.71, 0.99), BLACK, parent=d)
    for s_ in (1, -1):
        petal("dear", 0.16, 0.09, (s_ * 0.07, -0.5, 1.1), (s_ * 0.8, 0.1, 0.7), TAN_D, d, thick=0.25)
        ball("deye", 0.022, (s_ * 0.07, -0.64, 1.06), BLACK, parent=d)
        cyl("dtusk", 0.012, 0.09, (s_ * 0.04, -0.66, 0.92), IVORY, rot=(0.25, 0, 0), verts=5, r2=0.002, parent=d)
    ball("dtail", 0.05, (0, 0.5, 0.7), CREAM, parent=d)
    b = empty("Boar"); out.append(b)
    BR = M("boar_brown", "#4A3324", 0.95)
    BR2 = M("boar_mane", "#2E2018", 0.95)
    PINK = M("boar_snout", "#9C6E5E", 0.7)
    ball("bbody", 0.38, (0, 0.05, 0.5), BR, scl=(0.85, 1.45, 0.85), parent=b, sub=2)
    ball("bmane", 0.3, (0, -0.08, 0.74), BR2, scl=(0.25, 1.3, 0.35), parent=b, sub=1)
    for x in (-0.16, 0.16):
        for y in (-0.3, 0.35):
            cyl("bleg", 0.06, 0.26, (x, y, 0.13), BR2, verts=6, parent=b)
    ball("bhead", 0.24, (0, -0.52, 0.5), BR, scl=(0.85, 1.2, 0.85), parent=b, sub=2)
    cyl("bsnout", 0.09, 0.14, (0, -0.78, 0.45), PINK, rot=(math.pi / 2, 0, 0), verts=10, parent=b)
    for s_ in (1, -1):
        cyl("btusk", 0.02, 0.14, (s_ * 0.09, -0.78, 0.5), IVORY, rot=(-0.6, s_ * 0.4, 0), verts=5, r2=0.004, parent=b)
        petal("bear", 0.12, 0.08, (s_ * 0.12, -0.42, 0.68), (s_ * 0.6, 0.2, 0.8), BR2, b, thick=0.3)
        ball("beye", 0.022, (s_ * 0.1, -0.68, 0.58), BLACK, parent=b)
    cyl("btail", 0.015, 0.15, (0, 0.6, 0.55), BR2, rot=(0.8, 0, 0), verts=4, parent=b)
    return out

def build_props():
    out = []
    b = empty("Bush"); out.append(b)
    for k in range(4):
        ball("b", rnd.uniform(0.35, 0.5), (rnd.uniform(-0.4, 0.4), rnd.uniform(-0.3, 0.3), 0.3), FOLI2 if k % 2 else FOLI, parent=b)
    for k in range(3):
        ball("berry", 0.06, (rnd.uniform(-0.4, 0.4), -0.35, rnd.uniform(0.3, 0.6)), M("berry", "#FF6B8A"), parent=b)
    r = empty("Rock"); out.append(r)
    ball("r1", 0.5, (0, 0, 0.2), STONE, scl=(1.3, 1, 0.7), parent=r, sub=1)
    ball("r2", 0.3, (0.5, 0.2, 0.1), STONE_D, scl=(1, 1, 0.8), parent=r, sub=1)
    f = empty("Fence"); out.append(f)   # 2m 한 칸
    for x in (-1, 1):
        box("post", (0.12, 0.12, 0.9), (x, 0, 0.45), WOOD, parent=f)
        box("cap", (0.16, 0.16, 0.05), (x, 0, 0.92), WOOD_D, parent=f)
    for z in (0.35, 0.7):
        box("rail", (2.1, 0.06, 0.1), (0, 0, z), PLANK, parent=f)
    c = empty("Cloud"); out.append(c)
    for k in range(5):
        ball("puff", rnd.uniform(0.9, 1.4), (k * 1.1 - 2.2, rnd.uniform(-0.3, 0.3), rnd.uniform(-0.2, 0.3)), CLOUD, parent=c, sub=2)
    w = empty("WateringCan"); out.append(w)
    cyl("canbody", 0.15, 0.25, (0, 0, 0.13), CAN, parent=w, verts=10)
    cyl("spout", 0.025, 0.3, (0, -0.22, 0.2), CAN, rot=(-0.9, 0, 0), parent=w, verts=6)
    cyl("rose", 0.05, 0.04, (0, -0.34, 0.3), STEEL, rot=(-0.9, 0, 0), parent=w, verts=8)
    bq = empty("Bouquet"); out.append(bq)
    cyl("wrap", 0.17, 0.4, (0, 0, 0.2), PAPER, parent=bq, verts=8, r2=0.03)
    cyl("bow", 0.05, 0.06, (0, 0, 0.08), RIBBON, parent=bq, verts=8)
    for k, c in enumerate(("#D7263D", "#FF8FAB", "#F7C531", "#FFF7F0", "#F2A541", "#FF6B3D", "#D7263D")):
        a = k * 0.9
        rr = 0.0 if k == 0 else 0.1
        ball("bloom", 0.07, (math.cos(a) * rr, math.sin(a) * rr, 0.45 + (0.04 if k == 0 else 0)), M(f"bq{k}", c), parent=bq)
    s = empty("Sign"); out.append(s)
    box("signpost", (0.1, 0.1, 1.2), (0, 0, 0.6), WOOD_D, parent=s)
    box("signboard", (1.0, 0.08, 0.45), (0, -0.05, 1.05), PLANK, parent=s)
    wl = empty("Well"); out.append(wl)
    cyl("wellring", 0.7, 0.7, (0, 0, 0.35), STONE, parent=wl, verts=12)
    cyl("water", 0.6, 0.05, (0, 0, 0.6), M("water", "#5FB3D9", 0.1), parent=wl, verts=12)
    for x in (-0.6, 0.6):
        box("wpost", (0.1, 0.1, 1.4), (x, 0, 1.0), WOOD, parent=wl)
    for s_ in (1, -1):
        box("wroof", (1.6, 0.85, 0.08), (0, s_ * 0.33, 1.85), ROOF, rot=(s_ * math.radians(-30), 0, 0), parent=wl)
    return out

# ───────────────────────── 내보내기 ─────────────────────────
def select_tree(roots):
    bpy.ops.object.select_all(action="DESELECT")
    for r in roots:
        r.select_set(True)
        for c in r.children_recursive:
            c.select_set(True)

def merge(node, stop=(), active_name=None):
    """node 아래의 메시를 한 덩어리로 합침 (재질별 프리미티브만 남아 드로콜이 줄어듦).
    stop 에 있는 이름의 하위 트리(관절, 회전 날개)는 따로 둠."""
    meshes = []
    def walk(o):
        for c in o.children:
            if c.name in stop:
                continue
            if c.type == "MESH":
                meshes.append(c)
            walk(c)
    if node.type == "MESH":
        meshes.append(node)
    walk(node)
    if len(meshes) < 2:
        return
    active = node if node.type == "MESH" else meshes[0]
    bpy.ops.object.select_all(action="DESELECT")
    for m in meshes:
        m.select_set(True)
    bpy.context.view_layer.objects.active = active
    kids = [c for m in meshes for c in m.children if c not in meshes]   # 합쳐질 메시에 매달린 관절 등
    saved = [(c, c.matrix_world.copy()) for c in kids]
    bpy.ops.object.join()
    for c, mw in saved:
        c.parent = active
        c.matrix_world = mw
    if active is not node:
        if active.parent is not node:
            parent_keep(active, node)
        active.name = active_name or node.name + "Mesh"

def export(roots, path):
    os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
    select_tree(roots)
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_apply=True,
                              export_yup=True, export_materials="EXPORT", export_extras=False)
    print("exported", path, sum(1 + len(r.children_recursive) for r in roots), "objects")

def build_all(out_dir):
    farmer = build_farmer()
    joints = ("LegL", "LegR", "ArmL", "ArmR", "Head", "Body", "Shears")
    for n in joints:
        merge(bpy.data.objects[n], stop=joints)
    workers = []
    for wid, look in WORKER_LOOKS.items():
        w = build_worker(wid, look)
        wj = tuple(f"{wid}_{j}" for j in ("LegL", "LegR", "ArmL", "ArmR", "Head", "Body"))
        for jn in wj:
            merge(bpy.data.objects[jn], stop=wj)
        workers.append(w)
    export([farmer] + workers, os.path.join(out_dir, "farmer.glb"))
    flowers = [build_flower(sp, st) for sp in SPECIES for st in range(4)]
    for f in flowers:
        merge(f)
    export(flowers, os.path.join(out_dir, "flowers.glb"))
    env = [build_greenhouse(), build_house(), build_windmill(), build_stall(), build_cooler(),
           build_tree(), build_pine()] + build_props() + build_land_props() + build_carriers() + [build_watertank(), build_tiller()] + build_animals() + [build_wild(k) for k in WILDFLOWERS] + [build_grass(k) for k in GRASSES]
    for e in env:
        merge(e, stop=("WindmillBlades", "Valve", "Tines"))
    merge(bpy.data.objects["WindmillBlades"])
    merge(bpy.data.objects["Valve"])
    merge(bpy.data.objects["Tines"])
    export(env, os.path.join(out_dir, "environment.glb"))
    return farmer, flowers, env

# ───────────────────────── 컨셉 시트 렌더 ─────────────────────────
def concept(path):
    farmer, flowers, env = build_all(os.environ.get("MODELS", "public/models"))
    envd = {e.name: e for e in env}
    # 무대: 잔디 바닥 + 흙 두둑
    bpy.ops.mesh.primitive_plane_add(size=80, location=(0, 0, 0))
    _finish(bpy.context.object, M("grass", "#8BC46A"), "Ground", None)
    # 배치: 왼쪽 앞 캐릭터, 가운데 꽃 6종 × 4단계 격자, 뒤쪽 건물
    farmer.location = (-3.2, -2.6, 0)
    farmer.rotation_euler = (0, 0, math.radians(-20))
    for i, f in enumerate(flowers):
        sp, st = divmod(i, 4)
        f.location = (-1.4 + st * 1.1, -3.4 + sp * 1.1, 0)
        box("bed", (1.0, 1.0, 0.06), (f.location.x, f.location.y, 0.03), SOIL)
    envd["Greenhouse"].location = (-6.5, 9, 0)
    envd["House"].location = (4.5, 11, 0)
    envd["House"].rotation_euler = (0, 0, math.radians(-15))
    envd["Windmill"].location = (11, 16, 0)
    envd["Stall"].location = (5.6, 1.5, 0)
    envd["Stall"].rotation_euler = (0, 0, math.radians(-35))
    envd["Cooler"].location = (6.5, 5.5, 0)
    envd["Tree"].location = (-9, 2, 0)
    envd["Pine"].location = (-11, 6, 0)
    envd["Bush"].location = (-4.5, 0.8, 0)
    envd["Rock"].location = (3.2, -3.5, 0)
    envd["Well"].location = (-5.0, 4.0, 0)
    envd["WateringCan"].location = (-2.5, -3.4, 0)
    envd["Bouquet"].location = (5.2, 1.0, 1.0)
    envd["Sign"].location = (2.6, -1.0, 0)
    envd["Cloud"].location = (2, 30, 12)
    envd["Fence"].location = (-1.4, -4.5, 0)
    # 카메라 · 조명
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    col.objects.link(cam)
    cam.location = (3.5, -15.5, 7.5)
    target = Vector((0.5, 1.5, 1.2))
    cam.rotation_euler = (target - cam.location).to_track_quat("-Z", "Y").to_euler()
    cam.data.lens = 30
    scene.camera = cam
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
    col.objects.link(sun)
    sun.rotation_euler = (math.radians(50), math.radians(15), math.radians(-40))
    sun.data.energy = 3.5
    sun.data.angle = math.radians(8)
    world = bpy.data.worlds.new("w")
    scene.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Color"].default_value = hexrgb("#BFE6FF")
    world.node_tree.nodes["Background"].inputs["Strength"].default_value = 1.0
    w, h = (int(v) for v in os.environ.get("RES", "1600x900").split("x"))
    scene.render.resolution_x, scene.render.resolution_y = w, h
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = int(os.environ.get("SAMPLES", 24))
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 4
    scene.view_settings.view_transform = "AgX"
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print("rendered", path)

def studio(cam_loc, target, lens, path, bg="#FFF4E0"):
    cam = bpy.data.objects.get("cam") or bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    if cam.name not in col.objects:
        col.objects.link(cam)
    cam.location = cam_loc
    cam.rotation_euler = (Vector(target) - Vector(cam_loc)).to_track_quat("-Z", "Y").to_euler()
    cam.data.lens = lens
    scene.camera = cam
    if not bpy.data.objects.get("sun"):
        sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
        col.objects.link(sun)
        sun.rotation_euler = (math.radians(45), math.radians(10), math.radians(-35))
        sun.data.energy = 3.2
        sun.data.angle = math.radians(10)
    world = scene.world or bpy.data.worlds.new("w")
    scene.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Color"].default_value = hexrgb(bg)
    w, h = (int(v) for v in os.environ.get("RES", "1600x900").split("x"))
    scene.render.resolution_x, scene.render.resolution_y = w, h
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = int(os.environ.get("SAMPLES", 24))
    scene.cycles.use_denoising = True
    scene.view_settings.view_transform = "AgX"
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print("rendered", path)

def sheet(out_dir):
    """디자인 시트: 캐릭터 턴어라운드 + 절화 성장 단계표"""
    farmer, flowers, env = build_all(os.environ.get("MODELS", "public/models"))
    for e in env:
        e.hide_render = True
        for c in e.children_recursive:
            c.hide_render = True
    bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, 0))
    _finish(bpy.context.object, M("floor", "#F3E3C3", 1.0), "Floor", None)
    # 캐릭터 4방향 (앞 · 3/4 · 옆 · 뒤)
    copies = [farmer]
    for k in range(3):
        select_tree([farmer])
        bpy.context.view_layer.objects.active = farmer
        bpy.ops.object.duplicate(linked=True)
        copies.append([o for o in bpy.context.selected_objects if o.parent is None][0])
    for k, (c, ang) in enumerate(zip(copies, (0, -40, -90, 180))):
        c.location = (-2.4 + k * 1.6, 0, 0)
        c.rotation_euler = (0, 0, math.radians(ang))
    for f in flowers:
        f.location = (100, 0, 0)
    studio((0, -10.5, 1.5), (0, 0, 0.95), 50, os.path.join(out_dir, "sheet_farmer.png"))
    # 절화 6종 × 4단계
    for c in copies:
        c.location.x += 100
    beds = []
    for i, f in enumerate(flowers[:24]):
        sp, st = divmod(i, 4)
        f.location = (-2.1 + st * 1.4, sp * 1.3, 0)
        beds.append(box("bed", (1.1, 1.1, 0.08), (f.location.x, f.location.y, 0.04), SOIL))
    studio((0.0, -3.2, 4.2), (0.0, 2.9, 0.35), 26, os.path.join(out_dir, "sheet_flowers.png"))
    # 2차: 시장 필수 절화 · 소재 4종 × 4단계 + 들꽃 6종 + 개간 소품
    for f in flowers[:24]:
        f.location.x += 200
    for b in beds:
        b.location.x += 200
    for i, f in enumerate(flowers[24:]):
        sp, st = divmod(i, 4)
        f.location = (-2.1 + st * 1.4, sp * 1.3, 0)
        box("bed", (1.1, 1.1, 0.08), (f.location.x, f.location.y, 0.04), SOIL)
    envd = {e.name: e for e in env}
    for k, key in enumerate(WILDFLOWERS):
        o = envd[f"wild_{key}"]
        o.location = (3.3, -0.3 + k * 0.9, 0)
        for c in [o] + list(o.children_recursive):
            c.hide_render = False
    for name, loc in (("Weeds", (-3.4, 0.2, 0)), ("Stones", (-3.4, 1.3, 0)), ("ForSaleSign", (-3.5, 2.6, 0))):
        o = envd[name]
        o.location = loc
        for c in [o] + list(o.children_recursive):
            c.hide_render = False
    studio((0.0, -4.6, 4.4), (0.0, 2.2, 0.3), 24, os.path.join(out_dir, "sheet_newcrops.png"))

if MODE == "concept":
    concept(OUT)
elif MODE == "sheet":
    sheet(OUT)
else:
    build_all(OUT)
