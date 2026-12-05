"""Готовит кадры поворотного манекена (360°) для примерочной.

Запуск (из папки project):  python tools/cutouts/make_turntable.py
Нужны пакеты pillow, numpy и scipy.

Вход: tools/cutouts/turntable/
    mannequin/00.jpg … NN.jpg     голый манекен по кругу
    <id товара>/00.jpg … NN.jpg   тот же манекен в одной вещи, те же ракурсы

Как снимать:
  - Камера на штативе не двигается всю съёмку. Манекен стоит на поворотном столике
    на ровном зелёном фоне, свет не меняется.
  - Кадр 00 — вид спереди. Каждый следующий кадр — столик повернули на 360/N градусов
    против часовой стрелки, если смотреть сверху (передняя сторона уходит вправо).
    Удобно N = 24 (через 15°) или 36 (через 10°).
  - Каждую вещь снимают отдельно, на голом манекене, с теми же N ракурсами.
    Положение столика для кадра k должно совпадать у всех вещей — помогают метки на столике.
  - Имена папок — id из frontend/src/data/products.js.

Как работает: фон вычитается по зелёному (как в make_look.py), а сама вещь
отделяется от манекена сравнением с кадром голого манекена того же ракурса —
всё, что отличается, это вещь. Все кадры обрезаются по общей рамке, поэтому
слои на сайте ложатся друг на друга без подгонки.

Выход:
  frontend/assets/look/360/<id>/NN.webp
  frontend/src/data/look-frames.js     число кадров и список готовых слоёв
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

from make_look import bounds, key_out, load

HERE = Path(__file__).parent
SOURCE = HERE / "turntable"
OUTPUT = HERE.parent.parent / "frontend" / "assets" / "look" / "360"
FRAMES_FILE = HERE.parent.parent / "frontend" / "src" / "data" / "look-frames.js"

HEIGHT = 1164          # высота кадра на сайте, как у слоёв примерочной
MARGIN = 12
DIFF_LOW = 18          # разница с голым манекеном (0..255), ниже которой пиксель — манекен
DIFF_HIGH = 46         # выше — точно вещь; между ними плавный край
MIN_PIECE_AREA = 300


def frames_of(folder):
    return sorted(p for p in folder.iterdir() if p.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp"})


def garment_layer(shot_rgb, bare_rgb):
    """Вещь без фона и без манекена: что отличается от голого манекена того же ракурса."""
    rgba = key_out(shot_rgb, body=False)
    # Сравнение слегка размытых кадров: шум камеры и микросдвиги не должны считаться вещью.
    blur = lambda image: ndimage.gaussian_filter(image, sigma=(1.5, 1.5, 0))
    diff = np.abs(blur(shot_rgb) - blur(bare_rgb)).max(axis=2)
    garment = np.clip((diff - DIFF_LOW) / (DIFF_HIGH - DIFF_LOW), 0, 1)
    # Дыры внутри вещи (там, где её цвет случайно совпал с манекеном) заполняем.
    solid = ndimage.binary_fill_holes(ndimage.binary_closing(garment > 0.5, iterations=4))
    labels, count = ndimage.label(solid)
    if count:
        sizes = ndimage.sum(np.ones_like(labels), labels, range(1, count + 1))
        solid = np.isin(labels, np.flatnonzero(sizes >= MIN_PIECE_AREA) + 1)
    garment = np.maximum(garment, ndimage.gaussian_filter(solid.astype(np.float32), 1.0))
    rgba[..., 3] *= np.clip(garment, 0, 1)
    return rgba


def save(rgba, box, target):
    left, top, right, bottom = box
    crop = rgba[top:bottom, left:right]
    image = Image.fromarray((crop * 255).round().astype(np.uint8), "RGBA")
    width = round(image.width * HEIGHT / image.height)
    image = image.resize((width, HEIGHT), Image.LANCZOS)
    target.parent.mkdir(parents=True, exist_ok=True)
    image.save(target, "WEBP", quality=84, alpha_quality=92, method=6)


def main():
    # Консоль Windows по умолчанию не печатает кириллицу.
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    bare_dir = SOURCE / "mannequin"
    if not bare_dir.is_dir():
        sys.exit(f"Нет папки {bare_dir}: сначала снимите голый манекен по кругу.")
    bare_paths = frames_of(bare_dir)
    count = len(bare_paths)
    if count < 8:
        sys.exit(f"В {bare_dir} {count} кадров — для поворота нужно хотя бы 8, лучше 24–36.")

    bare = [load(path) for path in bare_paths]
    layers = {"mannequin": [key_out(image, body=False) for image in bare]}
    for folder in sorted(p for p in SOURCE.iterdir() if p.is_dir() and p.name != "mannequin"):
        paths = frames_of(folder)
        if len(paths) != count:
            print(f"пропуск {folder.name}: {len(paths)} кадров вместо {count}")
            continue
        layers[folder.name] = [garment_layer(load(path), bare[i]) for i, path in enumerate(paths)]
        print(f"{folder.name:34} {count} кадров")

    # Одна рамка на все кадры и слои: манекен не прыгает при повороте.
    boxes = np.array([bounds(frame) for frames in layers.values() for frame in frames])
    height, width = bare[0].shape[:2]
    box = (max(0, boxes[:, 0].min() - MARGIN), max(0, boxes[:, 1].min() - MARGIN),
           min(width, boxes[:, 2].max() + MARGIN), min(height, boxes[:, 3].max() + MARGIN))

    for name, frames in layers.items():
        for index, frame in enumerate(frames):
            save(frame, box, OUTPUT / name / f"{index:02d}.webp")

    items = ", ".join(f"'{name}'" for name in layers)
    FRAMES_FILE.write_text(
        "// Сгенерировано tools/cutouts/make_turntable.py — не редактировать вручную.\n"
        "// frames: сколько кадров по кругу; items: у каких слоёв есть все кадры.\n"
        f"export const turntable = {{ frames: {count}, items: [{items}] }};\n",
        encoding="utf-8", newline="\n")
    print(f"готово: {len(layers)} слоёв по {count} кадров -> {OUTPUT}")


if __name__ == "__main__":
    main()
