"""Вырезает вещи с зелёного фона и готовит картинки «на вешалке» для витрины.

Запуск:  python make_cutouts.py
Вход:    source/gen-*.jpg  (вещь на вешалке или обувь в профиль на зелёном фоне)
Выход:   ../../frontend/assets/images/*.webp  (прозрачный фон)
         ../../frontend/src/data/image-sizes.js  (размеры картинок)

Каждая картинка на выходе обрезана так, что верх крючка находится в верхней
точке по центру ширины: фронтенд качает вещь именно вокруг этой точки.
Обувь ставится на общую подвесную полочку из gen-shoe-shelf.jpg.
"""
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

HERE = Path(__file__).parent
SOURCE = HERE / "source"
OUTPUT = HERE.parent.parent / "frontend" / "assets" / "images"
SIZES = HERE.parent.parent / "frontend" / "src" / "data" / "image-sizes.js"

SHELF_SOURCE = "gen-shoe-shelf.jpg"
MAX_HEIGHT = {"jeans": 1000}  # остальное — 900
SHOE_WIDTH = 720              # ширина готовой полочки с обувью
SHELF_OPENING = 0.56          # высота проёма полочки в долях её ширины
SHOE_FILL = 0.91              # ширина обуви в долях ширины полочки
MIN_PIECE_AREA = 150          # куски мельче (в пикселях исходника) считаем мусором


def cut_out(path, drop_shadow=False):
    """RGBA-массив (float 0..1) с убранным зелёным фоном, обрезанный по вещи.

    drop_shadow убирает и затемнённый фон (тень под обувью). Для вешалок его
    включать нельзя: тонкий тёмный крючок на зелёном неотличим от такой тени.
    """
    rgb = np.asarray(Image.open(path).convert("RGB"), dtype=np.float32)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    other = np.maximum(r, b)
    key = g - other

    # Цвет фона берём по рамке кадра: она всегда зелёная.
    border = np.concatenate([rgb[:12].reshape(-1, 3), rgb[-12:].reshape(-1, 3),
                             rgb[:, :12].reshape(-1, 3), rgb[:, -12:].reshape(-1, 3)])
    background = np.median(border, axis=0)
    background_key = background[1] - max(background[0], background[2])

    # Прозрачность — по тому, насколько зелёный канал перевешивает остальные.
    transparency = np.clip((key / background_key - 0.08) / 0.62, 0, 1)
    if drop_shadow:
        by_share = np.clip((key / (g + 1) - 0.25) / 0.35, 0, 1) * (g > 40)
        transparency = np.maximum(transparency, by_share)
    alpha = 1 - transparency

    # Убираем случайные крапинки фона. Крупные куски оставляем все: вешалка
    # может держаться за вещь тонкой проволокой, которая не даёт связности.
    labels, count = ndimage.label(alpha > 0.5)
    if count > 1:
        sizes = ndimage.sum(np.ones_like(labels), labels, range(1, count + 1))
        large = np.flatnonzero(sizes >= MIN_PIECE_AREA) + 1
        keep = ndimage.binary_dilation(np.isin(labels, large), iterations=2)
        alpha = alpha * keep

    # На полупрозрачных краях вычитаем примесь фона и гасим зелёный отсвет.
    safe = np.maximum(alpha, 0.05)[..., None]
    colour = np.clip((rgb - (1 - alpha)[..., None] * background) / safe, 0, 255)
    colour[..., 1] = np.minimum(colour[..., 1], np.maximum(colour[..., 0], colour[..., 2]) + 4)

    rgba = np.dstack([colour / 255, alpha])
    rows = np.where((alpha > 0.03).any(axis=1))[0]
    cols = np.where((alpha > 0.03).any(axis=0))[0]
    return rgba[rows[0]:rows[-1] + 1, cols[0]:cols[-1] + 1]


def resize(rgba, width, height):
    image = Image.fromarray((rgba * 255).round().astype(np.uint8), "RGBA")
    # Масштабируем с предумножением альфы, иначе по краям проступает кайма.
    premultiplied = image.convert("RGBa").resize((width, height), Image.LANCZOS)
    return np.asarray(premultiplied.convert("RGBA"), dtype=np.float32) / 255


def paste(canvas, layer, left, top):
    """Накладывает layer поверх canvas (оба RGBA float) с учётом прозрачности."""
    h, w = layer.shape[:2]
    target = canvas[top:top + h, left:left + w]
    a = layer[..., 3:4]
    out_alpha = a + target[..., 3:4] * (1 - a)
    target[..., :3] = (layer[..., :3] * a + target[..., :3] * target[..., 3:4] * (1 - a)) / np.maximum(out_alpha, 1e-6)
    target[..., 3:4] = out_alpha


def centre_hook(rgba):
    """Добавляет прозрачные поля, чтобы верх крючка оказался по центру ширины."""
    height, width = rgba.shape[:2]
    top = rgba[:max(4, height // 100), :, 3]
    xs = np.where(top > 0.5)[1]
    hook = float(xs.mean()) if len(xs) else width / 2
    half = int(np.ceil(max(hook, width - hook)))
    canvas = np.zeros((height, half * 2, 4), dtype=np.float32)
    left = int(round(half - hook))
    canvas[:, left:left + width] = rgba
    return canvas


def build_shelf(shelf, width):
    """Полочка нужной ширины с проёмом фиксированной высоты под обувь."""
    scale = width / shelf.shape[1]
    shelf = resize(shelf, width, round(shelf.shape[0] * scale))
    # Перекладина и доска занимают почти всю ширину ряда, ремни — узкие.
    wide = np.where((shelf[..., 3] > 0.5).mean(axis=1) > 0.8)[0]
    split = int(np.argmax(np.diff(wide)))
    bar_bottom, plank_top = wide[split] + 1, wide[split + 1]
    straps = resize(shelf[bar_bottom:plank_top], width, round(width * SHELF_OPENING))
    return np.concatenate([shelf[:bar_bottom], straps, shelf[plank_top:]]), bar_bottom + straps.shape[0]


def shoe_on_shelf(shoe, shelf):
    frame, plank_top = build_shelf(shelf, SHOE_WIDTH)
    shoe_width = round(SHOE_WIDTH * SHOE_FILL)
    shoe = resize(shoe, shoe_width, round(shoe.shape[0] * shoe_width / shoe.shape[1]))
    canvas = frame.copy()
    # Подошва на пару пикселей заходит на доску, чтобы обувь не «парила».
    paste(canvas, shoe, (SHOE_WIDTH - shoe_width) // 2, plank_top - shoe.shape[0] + 3)
    return canvas


def save(rgba, name, max_height):
    rgba = centre_hook(rgba)
    if rgba.shape[0] > max_height:
        rgba = resize(rgba, round(rgba.shape[1] * max_height / rgba.shape[0]), max_height)
    image = Image.fromarray((rgba * 255).round().astype(np.uint8), "RGBA")
    target = OUTPUT / f"{name}.webp"
    image.save(target, "WEBP", quality=86, alpha_quality=92, method=6)
    print(f"{target.name:38} {image.width}x{image.height}  {target.stat().st_size // 1024} KB")
    return target.name, image.width, image.height


def write_sizes(sizes):
    """Размеры картинок для вёрстки: по ним браузер резервирует место до загрузки."""
    lines = [f"  '{name}': [{width}, {height}]," for name, width, height in sizes]
    SIZES.write_text(
        "// Сгенерировано tools/cutouts/make_cutouts.py — не редактировать вручную.\n"
        "export const imageSizes = {\n" + "\n".join(lines) + "\n};\n",
        encoding="utf-8", newline="\n")


def main():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    shelf = cut_out(SOURCE / SHELF_SOURCE)
    sizes = []
    for path in sorted(SOURCE.glob("gen-*.jpg")):
        if path.name == SHELF_SOURCE:
            continue
        name = path.stem.removeprefix("gen-")
        kind = name.split("-")[0]
        rgba = cut_out(path, drop_shadow=kind == "shoe")
        if kind == "shoe":
            rgba = shoe_on_shelf(rgba, shelf)
        sizes.append(save(rgba, name, MAX_HEIGHT.get(kind, 900)))
    write_sizes(sizes)


if __name__ == "__main__":
    main()
