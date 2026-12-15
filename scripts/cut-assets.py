"""images/의 원본 시트를 잘라 public/assets/에 넣는다 (DESIGN.md 6장, 10장).

    python scripts/cut-assets.py --force            # public/assets/ 를 다시 만든다
    python scripts/cut-assets.py --force <폴더>     # 겹친 모습을 확인하는 미리보기도 그 폴더에 쓴다

**--force 없이는 아무것도 하지 않고 멈춘다.** 이 스크립트는 images/의 옛 원본으로 몸체·표정·깜빡임·모자·방 소품을 다시 잘라
public/assets/에 쓰므로, 사용자가 새로 만든 그림(DESIGN.md 10.5, DECISION.md DEC-029)을 옛 그림으로 덮어쓴다.
Pillow와 numpy가 필요하다. 앱과 품질 명령은 이 스크립트를 쓰지 않는다. 원본이 바뀌었을 때만 돌린다.

머리 층: 얼굴(face, blink)은 "머리 칸"(HEAD x HEAD)에 미리 자리를 맞춰 그린다. 모자(hat)는 같은 자리를 기준으로 하되 사방으로
HAT_PAD만큼 더 큰 칸(HAT_CANVAS)에 그린다. 눈은 몸의 머리에 묶이고, 모자는 따로 맞춘다.
화면에서는 몸 프레임 위에 머리 칸을 프레임별 높이(app/_components/kkamgo-figure.tsx의 HEAD_TOP)로 얹기만 하면 된다.
위치와 크기 값은 눈으로 맞춘 것이다(DECISION.md DEC-023, DEC-024).
"""
import sys
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "images"
OUT = ROOT / "public" / "assets"

SCALE = 0.75          # 원본 픽셀 → 저장 픽셀
CELL = (360, 400)     # 몸 프레임 한 칸 (원본 픽셀). 바닥선은 칸 아래에서 8px 위
GROUND = 392
HEAD = 400            # 머리 칸 한 변 (원본 픽셀)
HEAD_LEFT, HEAD_TOP = -200, -110   # 몸의 (가운데 x, 맨 위 y)에서 머리 칸 왼쪽 위까지
HAT_PAD = 160                      # 모자 칸은 머리 칸보다 사방으로 이만큼 크다(큰 모자의 귀·끝이 잘리지 않게)
HAT_CANVAS = HEAD + 2 * HAT_PAD
GRAY = (200, 200, 200, 255)


def components(alpha, thr=128, down=4, min_area=40):
    """투명하지 않은 덩어리들의 테두리 상자를 큰 것부터 돌려준다."""
    h, w = alpha.shape
    hh, ww = h // down, w // down
    mask = (alpha[: hh * down, : ww * down] > thr).reshape(hh, down, ww, down).any(axis=(1, 3))
    seen = np.zeros((hh, ww), dtype=bool)
    found = []
    for y in range(hh):
        for x in range(ww):
            if not mask[y, x] or seen[y, x]:
                continue
            queue = deque([(y, x)])
            seen[y, x] = True
            x0 = x1 = x
            y0 = y1 = y
            area = 0
            while queue:
                cy, cx = queue.popleft()
                area += 1
                x0, x1, y0, y1 = min(x0, cx), max(x1, cx), min(y0, cy), max(y1, cy)
                for dy in (-1, 0, 1):
                    for dx in (-1, 0, 1):
                        ny, nx = cy + dy, cx + dx
                        if 0 <= ny < hh and 0 <= nx < ww and mask[ny, nx] and not seen[ny, nx]:
                            seen[ny, nx] = True
                            queue.append((ny, nx))
            if area >= min_area:
                found.append(((x0 * down, y0 * down, (x1 + 1) * down, (y1 + 1) * down), area))
    found.sort(key=lambda item: -item[1])
    return [tight(alpha, box, thr, down) for box, _ in found]


def tight(alpha, box, thr=128, pad=4):
    """거칠게 찾은 상자를 원본 해상도에서 딱 맞게 줄인다."""
    x0, y0 = max(box[0] - pad, 0), max(box[1] - pad, 0)
    ys, xs = np.where(alpha[y0 : box[3] + pad, x0 : box[2] + pad] > thr)
    return (x0 + int(xs.min()), y0 + int(ys.min()), x0 + int(xs.max()) + 1, y0 + int(ys.max()) + 1)


def load(name):
    image = Image.open(SRC / name).convert("RGBA")
    # 아주 옅은 가장자리 픽셀(불투명도 12% 이하)은 완전히 투명하게 한다 (DESIGN 10.4).
    data = np.array(image)
    data[data[:, :, 3] <= 30] = 0
    return Image.fromarray(data)


def save(image, path, colors=256):
    path.parent.mkdir(parents=True, exist_ok=True)
    size = (round(image.width * SCALE), round(image.height * SCALE))
    small = image.resize(size, Image.LANCZOS)
    small.quantize(colors, method=Image.Quantize.FASTOCTREE).save(path, optimize=True)


def reading_order(boxes, row_height):
    return sorted(boxes, key=lambda b: (round(b[1] / row_height), b[0]))


# ── 몸 프레임 8개 → 한 줄짜리 스프라이트 ─────────────────────────────
def body_frames():
    sheet = load("kkamgo-fr04-fixed-outfit.png")
    row = sheet.height / 2
    alpha = np.array(sheet)[:, :, 3]
    boxes = reading_order(components(alpha)[:8], row)
    frames, heads = [], []
    for x0, y0, x1, y1 in boxes:
        cell_top = row if y0 >= row - 20 else 0          # 원본 시트에서 그 줄이 시작하는 y
        ground = cell_top + 406                          # 원본에서 발이 닿는 선
        # 머리의 가운데: 팔이 닿지 않는 높이(귀 아래 40~170px)에서 잰 좌우 끝의 중간
        xs = np.where((alpha[y0 + 40 : y0 + 170, x0:x1] > 128).any(axis=0))[0]
        cx = x0 + (xs.min() + xs.max() + 1) / 2
        left = round(cx - CELL[0] / 2)
        top = round(ground - GROUND)
        frames.append(sheet.crop((left, top, left + CELL[0], top + CELL[1])))
        # 머리 칸의 왼쪽 위 (칸 안 좌표)
        heads.append((CELL[0] / 2 + HEAD_LEFT, y0 - top + HEAD_TOP))
    return frames, heads


# ── 얼굴: 표정 5종 + 깜빡임 2단계 ────────────────────────────────────
FACE_SCALE = 0.51                # 표정 시트 픽셀 → 몸 프레임 픽셀
FACE_AT = (86, 101)              # 머리 칸 안에서 표정 시트 한 칸(512px)의 왼쪽 위
FACE_NOSE = (276, 306)           # 표정 시트 한 칸 안의 코 위치
BLINK_NOSE = (388, 386)          # 깜빡임 시트 한 칸 안의 코 위치
BLINK_SCALE = FACE_SCALE * 343 / 488


def head_canvas():
    return Image.new("RGBA", (HEAD, HEAD), (0, 0, 0, 0))


GOLD = (222, 166, 62)            # 쿨쿨의 감은 눈 색
PINK = (226, 120, 124)           # 하트뿅의 볼 색
EYES = (60, 180, 460, 300)       # 표정 시트 한 칸 안에서 눈이 있는 곳
MOUTH = (220, 280, 330, 340)


def recolor(cell, box, color):
    """검은 선을 밝은 색으로 바꾼다. 원본의 헤헤·하트뿅은 눈이 검어서 검은 머리 위에서 보이지 않는다(DEC-024)."""
    data = np.array(cell).astype(float)
    x0, y0, x1, y1 = box
    part = data[y0:y1, x0:x1]
    rgb = part[:, :, :3]
    dark = (part[:, :, 3] > 30) & (rgb.max(axis=2) < 120) & (rgb.max(axis=2) - rgb.min(axis=2) < 40)
    shade = rgb.mean(axis=2, keepdims=True) / max(rgb[dark].mean(), 1)       # 펠트 결은 남긴다
    part[:, :, :3] = np.where(dark[:, :, None], np.clip(np.array(color) * shade, 0, 255), rgb)
    return Image.fromarray(data.astype(np.uint8))


# 날카로운 눈매: 손으로 다듬은 눈·코 그림(images/kkamgo-face-base.png)이 기본·뾰루퉁 표정의 바탕이다.
# 크기는 원래 얼굴 그림의 폭(172px)에, 자리는 코(머리 칸의 226, 255)에 맞춘다.
FACE_BASE_SCALE = 172 / 1305
FACE_BASE_NOSE = (1114.5, 476.1)       # 바탕 그림 안의 코 가운데
HEAD_NOSE = (226.4, 255.0)             # 머리 칸 안의 코 가운데(원래 얼굴 그림과 같다)
POUT_MOUTH_FROM = 266                  # 뾰루퉁의 입은 원래 그림에서 코 아래(머리 칸의 이 높이부터)만 가져온다


def sharp_face():
    base = load("kkamgo-face-base.png")
    base = base.resize((round(base.width * FACE_BASE_SCALE), round(base.height * FACE_BASE_SCALE)), Image.LANCZOS)
    canvas = head_canvas()
    canvas.alpha_composite(base, (round(HEAD_NOSE[0] - FACE_BASE_NOSE[0] * FACE_BASE_SCALE), round(HEAD_NOSE[1] - FACE_BASE_NOSE[1] * FACE_BASE_SCALE)))
    return canvas


def faces():
    sheet = load("kkamgo-face-overlays.png")
    out = []
    for row, col in [(0, 0), (0, 1), (0, 2), (1, 0), (1, 1)]:   # 기본, 뾰루퉁, 쿨쿨, 헤헤, 하트뿅
        cell = sheet.crop((col * 512, row * 512, col * 512 + 512, row * 512 + 512))
        if row == 1:
            cell = recolor(cell, EYES, GOLD)
        if (row, col) == (1, 1):
            cell = recolor(cell, MOUTH, PINK)
        size = round(512 * FACE_SCALE)
        canvas = head_canvas()
        canvas.alpha_composite(cell.resize((size, size), Image.LANCZOS), FACE_AT)
        if (row, col) in ((0, 0), (0, 1)):                      # 눈을 뜬 두 표정: 눈·코는 날카로운 바탕으로 바꾼다
            mouth = canvas.copy()
            mouth.paste((0, 0, 0, 0), (0, 0, HEAD, POUT_MOUTH_FROM))
            canvas = sharp_face()
            if col == 1:
                canvas.alpha_composite(mouth)
        out.append(canvas)
    return out


def blinks():
    sheet = load("kkamgo-fr04-blink.png")
    cell_w = sheet.width // 3
    nose = (FACE_AT[0] + FACE_NOSE[0] * FACE_SCALE, FACE_AT[1] + FACE_NOSE[1] * FACE_SCALE)
    out = []
    for index in (1, 2):                                        # 반쯤 감은 눈, 감은 눈
        cell = sheet.crop((index * cell_w, 0, (index + 1) * cell_w, sheet.height))
        size = (round(cell.width * BLINK_SCALE), round(cell.height * BLINK_SCALE))
        canvas = head_canvas()
        at = (round(nose[0] - BLINK_NOSE[0] * BLINK_SCALE), round(nose[1] - BLINK_NOSE[1] * BLINK_SCALE))
        canvas.alpha_composite(cell.resize(size, Image.LANCZOS), at)
        out.append(canvas)
    return out


# ── 모자 9종 (8종 + 자리 표시 1종) ───────────────────────────────────
# 시트 순서: 분홍 고양이귀, 빨간 비니, 갈색 곰, 남색 파일럿 / 하늘색 토끼, 별 고깔, 초록 베레, 보라 수면모자
# 번호: 가입 때 받는 No.01이 깜고의 빨간 비니다 (kkamgo_ex.png).
HAT_ORDER = [1, 0, 2, 3, 4, 5, 6, 7]
# 모자마다: 배율, 기울기(도), 머리 칸 안에서 모자 가운데가 놓일 자리
HAT_FIT = {
    1: (1.38, 8, (190, 90)),     # 빨간 비니
    2: (1.84, 10, (211, 154)),   # 분홍 고양이귀 (얼굴 구멍이 눈에 오게)
    3: (1.95, 10, (211, 146)),   # 갈색 곰 (얼굴 구멍이 눈에 오게)
    4: (1.60, 10, (211, 112)),   # 남색 파일럿
    5: (1.43, 10, (211, 70)),    # 하늘색 토끼
    6: (1.30, 10, (208, 32)),    # 별 고깔
    7: (1.46, 9, (196, 82)),     # 초록 베레
    8: (1.38, 10, (193, 72)),    # 보라 수면모자
}


# 후드 모자는 그림에 안쪽 면(어두운 면)이 그려져 있다. 쓴 모습에서는 안쪽이 보이면 안 되고(시안: 모자가 귀와 이마를 덮는다)
# 얼굴이 나오는 구멍만 열려 있어야 하므로, 그 면을 모자 겉천 색으로 칠한다. 모자 번호: 그 면을 어두움(밝기 0~1)이 이 값보다 낮은 픽셀로 가른다.
HOLLOW = {2: 0.76, 3: 0.63}


def flood(allowed, seeds):
    """allowed 안에서 seeds와 이어진 칸을 모두 찾는다(상하좌우)."""
    h, w = allowed.shape
    seen = np.zeros_like(allowed, dtype=bool)
    queue = deque((y, x) for y, x in zip(*np.where(seeds & allowed)))
    for y, x in queue:
        seen[y, x] = True
    while queue:
        y, x = queue.popleft()
        for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if 0 <= ny < h and 0 <= nx < w and allowed[ny, nx] and not seen[ny, nx]:
                seen[ny, nx] = True
                queue.append((ny, nx))
    return seen


def hollow(hat, dark):
    """얼굴 구멍(모자 안에 갇힌 투명한 곳)과 이어진 안쪽 면을 모자 겉천 색으로 칠한다. 구멍 가장자리는 조금 어둡게 해서 깊이를 준다."""
    data = np.array(hat).astype(float)
    clear = data[:, :, 3] <= 128
    border = np.zeros_like(clear)
    border[0, :] = border[-1, :] = border[:, 0] = border[:, -1] = True
    outside = flood(clear, border)
    hole = clear & ~outside
    # 갇힌 투명한 곳이 여럿이면(안쪽 면 옆의 작은 틈) 가장 큰 것만 얼굴 구멍이고, 나머지는 칠할 자리다
    rest, face_hole = hole.copy(), np.zeros_like(hole)
    while rest.any():
        y, x = np.argwhere(rest)[0]
        seed = np.zeros_like(hole)
        seed[y, x] = True
        piece = flood(hole, seed)
        rest &= ~piece
        if piece.sum() > face_hole.sum():
            face_hole = piece
    hole = face_hole
    value = data[:, :, :3].max(axis=2) / 255
    lining = value < dark
    opening = flood((clear | lining) & ~outside, hole)
    # 칠할 자리: 안쪽 면. 얼굴 구멍 아래(리본의 고리 등)는 건드리지 않는다. 얇은 끝이 남지 않게 조금 부풀린다.
    paint = opening & ~hole
    paint[np.where(hole)[0].max():] = False
    area = Image.fromarray(paint.astype(np.uint8) * 255).filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.MinFilter(5))
    area = np.array(area.filter(ImageFilter.GaussianBlur(1.5))) / 255 * ~hole
    # 겉천: 안쪽 면이 아닌 불투명한 픽셀의 평균 색. 결은 모자 자신의 결을 비껴 가져와 입힌다.
    outer = (~clear) & (~opening) & (value >= dark)
    base = data[outer][:, :3].mean(axis=0)
    # 결은 겉천에서만 뽑는다(안쪽 면의 경계에서 뽑으면 밝기 차가 커서 금이 간 것처럼 보인다). 세기도 제한한다.
    luma = data[:, :, :3].mean(axis=2)
    luma = np.where(outer, luma, luma[outer].mean())
    blurred = np.array(Image.fromarray(luma.astype(np.uint8)).filter(ImageFilter.GaussianBlur(3))).astype(float)
    grain = np.clip(np.roll(luma - blurred, (37, 53), axis=(0, 1)), -14, 14)[:, :, None]
    near_hole = np.array(Image.fromarray(hole.astype(np.uint8) * 255).filter(ImageFilter.MaxFilter(15)).filter(ImageFilter.GaussianBlur(4))) / 255
    painted = np.clip(base * (1 - 0.22 * near_hole[:, :, None]) + grain, 0, 255)
    data[:, :, :3] = data[:, :, :3] * (1 - area[:, :, None]) + painted * area[:, :, None]
    data[:, :, 3] = np.maximum(data[:, :, 3], area * 255)
    return Image.fromarray(data.astype(np.uint8))


def put(base, layer, at):
    """alpha_composite인데 왼쪽·위로 삐져나가는 만큼은 잘라서 얹는다."""
    x, y = at
    if x < 0 or y < 0:
        layer = layer.crop((max(-x, 0), max(-y, 0), layer.width, layer.height))
        x, y = max(x, 0), max(y, 0)
    base.alpha_composite(layer, (x, y))


def hats():
    sheet = load("wishwe-stationery-hats-props.png")
    boxes = reading_order(components(np.array(sheet)[:, :, 3]), sheet.height / 4)[4:12]
    out = {}
    for number, index in enumerate(HAT_ORDER, start=1):
        scale, angle, center = HAT_FIT[number]
        hat = sheet.crop(boxes[index])
        if number in HOLLOW:
            hat = hollow(hat, HOLLOW[number])
        hat = hat.resize((round(hat.width * scale), round(hat.height * scale)), Image.LANCZOS)
        hat = hat.rotate(angle, resample=Image.BICUBIC, expand=True)
        canvas = Image.new("RGBA", (HAT_CANVAS, HAT_CANVAS), (0, 0, 0, 0))
        put(canvas, hat, (round(center[0] + HAT_PAD - hat.width / 2), round(center[1] + HAT_PAD - hat.height / 2)))
        out[number] = canvas
    # No.09는 그림이 없다. 같은 크기의 회색 자리 표시.
    placeholder = Image.new("RGBA", (HAT_CANVAS, HAT_CANVAS), (0, 0, 0, 0))
    ImageDraw.Draw(placeholder).rounded_rectangle((HAT_PAD + 70, HAT_PAD + 50, HAT_PAD + 330, HAT_PAD + 210), radius=60, fill=GRAY)
    out[9] = placeholder
    return out


# ── 방의 물건 ────────────────────────────────────────────────────────
def room_props():
    trees = load("wishwe-seasonal-trees.png")
    tree_boxes = reading_order(components(np.array(trees)[:, :, 3]), trees.height / 2)
    save(trees.crop(tree_boxes[0]), OUT / "room" / "tree_01.png")            # 겨울 트리
    props = load("wishwe-props.png")
    prop_boxes = reading_order(components(np.array(props)[:, :, 3]), props.height / 3)
    save(props.crop(prop_boxes[4]), OUT / "room" / "mailbox_01.png", colors=128)
    # 그림이 없는 것: 방명록 보드, 졸 때의 zzz. 회색 자리 표시.
    board = Image.new("RGBA", (280, 200), (0, 0, 0, 0))
    ImageDraw.Draw(board).rounded_rectangle((0, 0, 279, 199), radius=24, fill=GRAY)
    save(board, OUT / "room" / "board_01.png", colors=8)
    zzz = Image.new("RGBA", (120, 120), (0, 0, 0, 0))
    ImageDraw.Draw(zzz).rounded_rectangle((0, 0, 119, 119), radius=24, fill=GRAY)
    save(zzz, OUT / "kkamgo" / "zzz_01.png", colors=8)


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    if "--force" not in sys.argv:
        print("멈춘다: 이 스크립트는 public/assets/의 최신 그림을 images/의 옛 원본으로 덮어쓴다.")
        print("  public/assets/의 PNG가 최신 기준이다(DESIGN.md 10.5, DECISION.md DEC-029).")
        print("  정말 다시 만들어야 하면 public/assets/를 먼저 백업하고 `python scripts/cut-assets.py --force`로 돌린다.")
        sys.exit(2)
    sys.argv.remove("--force")
    room_props()
    frames, heads = body_frames()
    strip = Image.new("RGBA", (CELL[0] * len(frames), CELL[1]), (0, 0, 0, 0))
    for index, frame in enumerate(frames):
        strip.alpha_composite(frame, (index * CELL[0], 0))
    save(strip, OUT / "kkamgo" / "body_01.png")

    face_list, blink_list, hat_map = faces(), blinks(), hats()
    for index, face in enumerate(face_list, start=1):
        save(face, OUT / "kkamgo" / f"face_{index:02}.png", colors=64)
    for index, blink in enumerate(blink_list, start=1):
        save(blink, OUT / "kkamgo" / f"blink_{index:02}.png", colors=64)
    for number, hat in hat_map.items():
        save(hat, OUT / "hat" / f"hat_{number:02}.png", colors=128)

    print("머리 칸 위치 (칸 크기에 대한 %). 높이는 app/_components/kkamgo-figure.tsx의 HEAD_TOP에 옮겨 적는다:")
    for left, top in heads:
        print(f"  [{left / CELL[0] * 100:.1f}, {top / CELL[1] * 100:.1f}],")
    print(f"머리 칸 한 변: 칸 너비의 {HEAD / CELL[0] * 100:.1f}%")

    if len(sys.argv) > 1:
        preview(Path(sys.argv[1]), frames, heads, face_list, blink_list, hat_map)


def preview(folder, frames, heads, face_list, blink_list, hat_map):
    """겹친 결과를 눈으로 확인하는 그림."""
    folder.mkdir(parents=True, exist_ok=True)
    pad = 200

    def figure(frame_index, face, hat):
        box = Image.new("RGBA", (CELL[0] + 80, CELL[1] + pad), (0, 0, 0, 0))
        box.alpha_composite(frames[frame_index], (40, pad))
        at = (round(40 + heads[frame_index][0]), round(pad + heads[frame_index][1]))
        for layer, pad_ in ((face, 0), (hat, HAT_PAD)):
            if layer is not None:
                put(box, layer, (at[0] - pad_, at[1] - pad_))
        return box

    def sheet(figures, columns, name, background=(209, 219, 232, 255)):
        w, h = figures[0].size
        rows = (len(figures) + columns - 1) // columns
        page = Image.new("RGBA", (w * columns, h * rows), background)
        for index, fig in enumerate(figures):
            page.alpha_composite(fig, ((index % columns) * w, (index // columns) * h))
        page.convert("RGB").resize((page.width // 2, page.height // 2), Image.LANCZOS).save(folder / name)

    sheet([figure(i, face_list[0], hat_map[1]) for i in range(8)], 4, "frames.png")
    sheet([figure(1, face_list[0], hat_map[n]) for n in range(1, 10)], 5, "hats.png")
    sheet([figure(1, f, None) for f in face_list + blink_list] + [figure(7, blink_list[1], hat_map[1])], 4, "faces.png")
    sheet([figure(1, face_list[3], hat_map[n]) for n in (1, 2, 4, 8)], 4, "night.png", (55, 65, 98, 255))


if __name__ == "__main__":
    main()
