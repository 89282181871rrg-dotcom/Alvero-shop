# Запросы для других нейросетей

Claude пишет код, но не рисует картинки и не создаёт 3D-модели. Эти запросы нужны,
чтобы получить в других нейросетях то, что Claude сам не сделает. Результаты
подходят под скрипты в этой папке: фон и манекен вырезаются автоматически.

Запросы на английском: так генераторы картинок слушаются точнее. Пояснения на русском.

## Какую нейросеть взять

- **Картинки (пункты 1–3):** нужна та, что умеет редактировать картинку по образцу и
  принимает несколько изображений: ChatGPT (генерация изображений), Google Gemini
  (редактирование изображений), Flux Kontext и подобные. Главное, чтобы она сохраняла
  позу и кадр образца.
- **3D (пункт 5):** сервисы «картинка → 3D-модель»: Meshy, Tripo, Hyper3D Rodin и подобные.

Чем реалистичнее нужен результат, тем важнее давать **настоящее фото вещи из магазина**,
а не описание словами.

---

## 1. Вещь, надетая на манекен (слой примерочной)

**Приложить:**
1. `tools/cutouts/worn/pose.png` — пурпурный манекен на зелёном фоне (образец позы и кадра).
2. Настоящее фото вещи из магазина (можно несколько ракурсов).

**Запрос:**

```
Edit the first image. Dress the magenta mannequin in the garment from the second image.

Strict rules:
- Keep the mannequin's pose, size, position and framing EXACTLY as in the first image. Do not move, crop, zoom or rotate anything.
- Keep the background pure flat chroma green #00FF00, no shadows on it, no floor, no gradient.
- Everything that is not the garment stays flat magenta #9B009B: head, hands, neck, any visible skin. Do not add a face, hair or shoes.
- The garment must be an exact copy of the one in the second image: same colour, fabric texture, knit or weave, seams, stitching, buttons, zipper, collar, logo placement and proportions. Do not invent details.
- Real photographic fabric: natural folds where the body bends, gravity, slight wrinkles at elbows and waist, soft realistic shading. Not CGI, not plastic, not over-smoothed, not illustrated.
- The garment fits a men's size M naturally, follows the shoulders and chest of the mannequin, sleeves end at the right length.
- Soft even studio light from the front, the same light as in the first image.
- Output: 720x1280 pixels, vertical, photorealistic.
```

**Для джинсов** добавить в конец:

```
Only the jeans: waist at natural waist height, legs to the ankles, slight stacking above the feet. Upper body stays bare magenta.
```

**Для куртки** добавить:

```
Only the jacket, worn open over a bare magenta torso, natural volume of the jacket, it does not cling to the body.
```

**Сохранить как:** `tools/cutouts/worn/worn-<id товара>.jpg`, например `worn-tee-navy-ribbed.jpg`.
id товаров есть в `frontend/src/data/products.js`.

## 2. Обувь на ногах (крупный план)

**Приложить:**
1. `tools/cutouts/worn/pose-feet.png` — ноги манекена крупным планом.
2. Настоящее фото пары обуви.

**Запрос:**

```
Edit the first image. Put the shoes from the second image on the magenta mannequin's feet.

Strict rules:
- Keep the legs, their position, size and framing EXACTLY as in the first image.
- Background stays pure flat chroma green #00FF00. A soft contact shadow directly under the soles is allowed, nothing else.
- Legs stay flat magenta #9B009B, no socks, no trousers.
- The shoes are an exact copy of the second image: colour, material (leather, suede, knit), stitching, laces, sole colour and thickness, logo.
- The shoes fully cover the feet: no toes or part of the foot visible below or beside the shoe.
- Photorealistic, soft studio light, real material texture, not CGI.
- Output: same size as the first image.
```

**Сохранить как:** `tools/cutouts/worn/worn-shoe-<…>.jpg`.

## 3. Вещь на вешалке (каталог и рейл)

**Приложить:** настоящее фото вещи.

**Запрос:**

```
Product photo of the exact garment from the attached image hanging on a simple dark wooden hanger.

Strict rules:
- Exact copy of the garment: colour, fabric texture, seams, buttons, collar, logo. Do not invent details.
- Front view, garment centred, the hanger hook touches the top edge of the frame, whole garment visible with a small margin at the bottom.
- Background pure flat chroma green #00FF00, no shadows on the background.
- Real fabric hanging naturally under gravity, soft folds, photorealistic, soft even studio light.
- Output: 1024x1536 pixels, vertical.
```

**Для обуви:**

```
Product photo of the exact pair of shoes from the attached image, side view, both shoes slightly overlapping, standing on nothing, pure flat chroma green #00FF00 background, photorealistic material, soft studio light, 1536x1024.
```

**Сохранить как:** `tools/cutouts/source/gen-<id товара>.jpg`.

## 4. Вид с разных сторон (поворот на 360°)

Предупреждение: нейросеть придумывает спину и бока заново на каждом кадре, детали
«плывут». Для витрины лучше настоящая съёмка с поворотного столика. Если всё же
генерировать, то только один кадр за раз, прикладывая уже готовые соседние кадры.

**Приложить:** готовый кадр спереди (результат пункта 1) и, если есть, фото вещи сзади.

**Запрос (повторить для каждого угла, 15°, 30°, … 345°):**

```
Same mannequin, same garment, same light, same camera distance and height as the attached image.
Rotate ONLY the mannequin on the spot by {ANGLE} degrees clockwise as seen from above.
The garment keeps every detail consistent with the attached image; the back of the garment matches the attached back photo.
Background pure flat chroma green #00FF00, mannequin magenta #9B009B where not covered.
Photorealistic, 720x1280.
```

Кадры сложить в `tools/cutouts/turntable/<id товара>/00.jpg … 23.jpg`
(и голый манекен в `turntable/mannequin/`), затем запустить `python tools/cutouts/make_turntable.py`.

## 5. 3D-модели (если нужно настоящее 3D)

**Манекен** (сервис «текст → 3D» или «картинка → 3D», приложить `worn/mannequin.jpg`):

```
Realistic male retail display mannequin, full body, faceless smooth head, natural athletic proportions, arms relaxed along the body, standing straight, matte light grey finish, clean quad topology, about 1.85 m tall, feet flat on the ground, no base. Export as GLB, under 5 MB.
```

**Вещь** (приложить фото вещи спереди и сзади, лучше на манекене):

```
3D model of this exact garment as worn on a standing male mannequin, realistic cloth with natural folds, accurate colour and fabric texture taken from the photos, separate garment mesh only (no body), clean topology, real-world scale for a 1.85 m mannequin, PBR textures. Export as GLB, under 5 MB.
```

Сохранить в `frontend/assets/models/`. Предупреждение: такие сервисы часто путают спину
и мелкие детали. Для точной копии вещи нужен 3D-художник (CLO3D, Marvelous Designer).

---

## Как проверить результат перед отправкой

- Фон ровный ярко-зелёный, без теней и пола.
- Манекен на том же месте и того же размера, что на образце: наложите картинки друг
  на друга, контуры должны совпасть.
- Голова, руки и ноги пурпурные, без лица и кожи.
- Вещь похожа на настоящую: тот же цвет, швы, пуговицы, логотип.

Готовые файлы положить в указанные папки или прислать Claude: он запустит скрипты
и поставит вещи на сайт.
