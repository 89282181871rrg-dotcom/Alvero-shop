"""Готовит слои для примерочной: манекен и каждую вещь «как надетую».

Запуск:  python make_look.py
Вход:    worn/mannequin.jpg   серый манекен на зелёном фоне
         worn/worn-*.jpg      тот же манекен, перекрашенный в пурпурный, в одной вещи.
                              Обувь снята крупным планом — это вырезка FEET_BOX.
Выход:   ../../frontend/assets/look/*.webp   слои одного размера, фон прозрачный
         ../../frontend/src/data/look-size.js   размер общего холста

Манекен на всех исходниках стоит в одном и том же месте кадра, поэтому слои
не нужно подгонять: на сайте они просто кладутся друг на друга. Из исходника
вычитаются зелёный фон и пурпурное тело — остаётся только вещь.
"""
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

from make_cutouts import resize

HERE = Path(__file__).parent
SOURCE = HERE / "worn"
OUTPUT = HERE.parent.parent / "frontend" / "assets" / "look"
SIZE_FILE = HERE.parent.parent / "frontend" / "src" / "data" / "look-size.js"

FRAME = (720, 1280)            # размер исходного кадра с манекеном
FEET_BOX = (160, 840, 560, 1240)  # участок кадра, который занимает крупный план обуви
MARGIN = 10                    # поля вокруг фигуры на общем холсте
MIN_PIECE_AREA = 150           # куски мельче считаем мусором
GREEN = np.array([0, 255, 0], dtype=np.float32)


def key_out(rgb, body=True, floor_shadow=False):
    """RGBA (float 0..1) того же размера: зелёный фон и пурпурное тело убраны."""
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]

    green_key = g - np.maximum(r, b)
    border = np.concatenate([rgb[:12].reshape(-1, 3), rgb[-12:].reshape(-1, 3)])
    background = np.median(border, axis=0)
    green = np.clip((green_key / (background[1] - max(background[0], background[2])) - 0.08) / 0.62, 0, 1)
    if floor_shadow:
        # Тень на «полу» под обувью — тот же зелёный, только темнее.
        green = np.maximum(green, np.clip((green_key / (g + 1) - 0.25) / 0.35, 0, 1) * (g > 40))

    magenta = np.zeros_like(green)
    body_colour = np.array([150, 0, 150], dtype=np.float32)
    if body:
        magenta_key = np.minimum(r, b) - g
        strong = magenta_key > 60
        if strong.sum() > 500:
            body_colour = np.median(rgb[strong], axis=0)
        reference = min(body_colour[0], body_colour[2]) - body_colour[1]
        by_amount = np.clip((magenta_key / reference - 0.08) / 0.62, 0, 1)
        # Тело в тени темнее, но оттенок тот же: смотрим ещё и на долю пурпурного.
        by_share = np.clip((magenta_key / (np.maximum(r, b) + 1) - 0.35) / 0.35, 0, 1) * (np.maximum(r, b) > 30)
        magenta = np.maximum(by_amount, by_share)

    alpha = 1 - np.maximum(green, magenta)
    labels, count = ndimage.label(alpha > 0.5)
    if count > 1:
        sizes = ndimage.sum(np.ones_like(labels), labels, range(1, count + 1))
        large = np.flatnonzero(sizes >= MIN_PIECE_AREA) + 1
        alpha = alpha * ndimage.binary_dilation(np.isin(labels, large), iterations=2)

    # На полупрозрачных краях вычитаем примесь того, что было позади вещи.
    behind = np.where((magenta > green)[..., None], body_colour, background)
    colour = np.clip((rgb - (1 - alpha)[..., None] * behind) / np.maximum(alpha, 0.05)[..., None], 0, 255)
    colour[..., 1] = np.minimum(colour[..., 1], np.maximum(colour[..., 0], colour[..., 2]) + 4)
    # Пурпурный отсвет гасим только у кромки: внутри вещи бордовый должен остаться бордовым.
    edge = ndimage.binary_dilation(alpha < 0.5, iterations=3)
    spill = np.clip(np.minimum(colour[..., 0], colour[..., 2]) - colour[..., 1], 0, None) * edge
    colour[..., 0] -= spill
    colour[..., 2] -= spill
    return np.dstack([colour / 255, alpha])


def load(path):
    return np.asarray(Image.open(path).convert("RGB"), dtype=np.float32)


def shoes_layer(path):
    """Крупный план обуви возвращается на своё место в общем кадре."""
    rgba = key_out(load(path), floor_shadow=True)
    left, top, right, bottom = FEET_BOX
    layer = np.zeros((FRAME[1], FRAME[0], 4), dtype=np.float32)
    layer[top:bottom, left:right] = resize(rgba, right - left, bottom - top)
    return layer


def bounds(rgba):
    rows = np.where((rgba[..., 3] > 0.03).any(axis=1))[0]
    cols = np.where((rgba[..., 3] > 0.03).any(axis=0))[0]
    return cols[0], rows[0], cols[-1] + 1, rows[-1] + 1


def main():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    layers = {"mannequin": key_out(load(SOURCE / "mannequin.jpg"), body=False)}
    for path in sorted(SOURCE.glob("worn-*.jpg")):
        name = path.stem.removeprefix("worn-")
        layers[name] = shoes_layer(path) if name.startswith("shoe-") else key_out(load(path))

    # Общий холст — по самой широкой и самой высокой вещи, манекен по центру.
    boxes = np.array([bounds(layer) for layer in layers.values()])
    centre = sum(bounds(layers["mannequin"])[0::2]) / 2
    half = int(np.ceil(max(centre - boxes[:, 0].min(), boxes[:, 2].max() - centre))) + MARGIN
    left, right = int(round(centre)) - half, int(round(centre)) + half
    top, bottom = max(0, boxes[:, 1].min() - MARGIN), min(FRAME[1], boxes[:, 3].max() + MARGIN)

    for name, layer in layers.items():
        image = Image.fromarray((layer[top:bottom, left:right] * 255).round().astype(np.uint8), "RGBA")
        target = OUTPUT / f"{name}.webp"
        image.save(target, "WEBP", quality=88, alpha_quality=95, method=6)
        print(f"{target.name:34} {target.stat().st_size // 1024} KB")

    SIZE_FILE.write_text(
        "// Сгенерировано tools/cutouts/make_look.py — не редактировать вручную.\n"
        f"export const lookSize = [{right - left}, {bottom - top}];\n",
        encoding="utf-8", newline="\n")
    print("canvas", right - left, "x", bottom - top)


if __name__ == "__main__":
    main()
