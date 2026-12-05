# ALVERO MAN — фронтенд

Мобильный магазин по [макету Figma](https://www.figma.com/design/rj8K598GyE0Wy3kzHWNPwH). Сейчас это автономный фронтенд на HTML, CSS и JavaScript без сборщика. Python backend можно добавить рядом в `project/backend/` и затем заменить источник данных каталога.

## Запуск

```bash
cd /home/rustam-linux/Alvera-shop/project/frontend
python3 -m http.server 8000
```

Открыть `http://localhost:8000/`. Корзина хранится в `localStorage` браузера.

## Структура

- `frontend/index.html` — входная страница.
- `frontend/src/data/products.js` — категории и товары. Те же данные питают каталог и вешалку.
- `frontend/src/js/` — экран магазина, логика вешалки и корзина.
- `frontend/src/styles/` — базовые стили, компоненты и экраны.
- `frontend/assets/images/` — локальные изображения.
- `frontend/tests/` — проверка структуры каталога, файлов изображений и корзины.

Товары, цены и фото пока демонстрационные: Instagram-профиль не удалось прочитать достоверно. Перед запуском продаж их нужно заменить реальным ассортиментом, наличием и условиями доставки. Оформление заказа пока не подключено к backend.

Проверка данных: `cd frontend && npm test`. Описание происхождения изображений — в `frontend/assets/ASSETS.md`.
