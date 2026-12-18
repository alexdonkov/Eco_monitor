# 🌿 EcoMonitor — Мониторинг на околната среда

Уеб приложение за ученици и училищни екоклубове: събиране на екологични измервания (качество на въздуха, температура, CO₂, шум), показване на карта и графики и автоматично откриване на необичайни стойности и тенденции.

**🌐 Работеща версия:** https://ecomonitor-bg.netlify.app · **За учителя:** [docs/TEACHER_GUIDE.md](docs/TEACHER_GUIDE.md)

*English below.*

## Функционалности
- 🗺️ Карта на местата за измерване, оцветени според качеството
- 🔎 Търсене и подреждане на местата
- 📈 Графики по периоди (24 ч / 7 дни / 30 дни) със статистика
- ➕ Добавяне, редакция и изтриване на места и измервания (CRUD)
- 🚨 Собствен алгоритъм: сигнали при преминаване на праг, **необичайни стойности** спрямо същия час (медиана/MAD), **тенденция**, проверка на **надеждността** — с панел „Защо?“
- 📊 **Сравнение** на два показателя/места с корелация на Пиърсън
- 🪟 **Треньор за проветряване** — модел на CO₂ в класната стая
- 📍 **Жалби по адрес** — търсене на адрес, маркери на картата, статус и отговор от администратора
- 🏠 **„Само близо до мен“** — моят адрес + радиус (вижда ги само потребителят)
- 🛠️ **Административен панел** — потребители и роли, прагове, потвърждаване на измервания
- ⟳ Импорт на реални данни от Open-Meteo
- 👥 Вход, регистрация и роли (член / администратор)
- 🌐 Български (по подразбиране) и английски език

## Технологии
HTML5 · CSS3 · JavaScript (ES6+) · Supabase (PostgreSQL, Auth, RLS) · Leaflet · Chart.js · Open-Meteo API · Netlify

## Структура
```
├── database/                — schema.sql (таблици, RLS), seed.sql / seed_v2.sql (тестови данни)
├── docs/                    — RESEARCH, PROJECT_PLAN, PRODUCT_SPEC, ER диаграма, макети, отчети
├── src/                     — кодът на приложението
├── tests/                   — 51 автоматичен тест (node tests/run.mjs или tests/index.html)
├── presentation/            — презентация за защитата (PPTX и PDF)
├── scripts/make-config.mjs  — създава config.js при публикуване
├── netlify.toml             — настройки за Netlify

```

## Стартиране
Подробно: [docs/SUPABASE_SETUP.md](docs/SUPABASE_SETUP.md)
1. Създайте проект в [Supabase](https://supabase.com) и изпълнете `database/schema.sql`, после `database/seed.sql` и `database/seed_v2.sql` в SQL Editor.
2. Копирайте `src/js/config.example.js` като `src/js/config.js` и попълнете URL и `anon` ключа.
3. Отворете `src/index.html` с локален сървър (напр. разширението Live Server във VS Code).

## Тестове
```
node tests/run.mjs        # 51 теста, без инсталиране
```
Или отворете `tests/index.html` с Live Server. Резултати от всички проверки: [docs/TESTS.md](docs/TESTS.md).

## Документация
[Техническа документация](docs/TECHNICAL_DOCUMENTATION.md) · [Ръководство за потребителя](docs/USER_GUIDE.md) · [Ръководство за администратора](docs/ADMIN_GUIDE.md) · [Алгоритъм](docs/ALGORITHM.md) · [Тестове](docs/TESTS.md) · [Източници](docs/SOURCES.md) · [ER диаграма](docs/ER_DIAGRAM.md)

## Публикуване в Netlify
1. [netlify.com](https://www.netlify.com) → вход с GitHub → **Add new project → Import an existing project → GitHub → Eco_monitor**.
2. Настройките се четат от `netlify.toml` (папка `src`, команда `node scripts/make-config.mjs`) — не променяйте нищо.
3. **Environment variables:** добавете `SUPABASE_URL` и `SUPABASE_ANON_KEY` (публичният *publishable/anon* ключ — **никога** secret/service_role).
4. **Deploy**. Скриптът създава `src/js/config.js` от двете променливи — така ключът не е в GitHub.
5. В Supabase → **Authentication → URL Configuration** → *Site URL* = адресът от Netlify.

## Външни библиотеки, данни и лицензи
| Какво | За какво | Лиценз |
|---|---|---|
| [Supabase JS](https://github.com/supabase/supabase-js) | База данни и вход | MIT |
| [Leaflet](https://leafletjs.com) | Карта | BSD-2-Clause |
| [OpenStreetMap](https://www.openstreetmap.org/copyright) | Картни плочки | © сътрудниците на OpenStreetMap, ODbL |
| [Chart.js](https://www.chartjs.org) | Графики | MIT |
| [Open-Meteo](https://open-meteo.com) | Въздух и температура (модел CAMS на Copernicus) | Данни: CC BY 4.0 |
| Прагове | СЗО (2021), Директива (ЕС) 2024/2881 | виж docs/RESEARCH.md |

## Екип
| Ученик | Отговорности |
|---|---|
| Александър Донков | База данни, сигурност, алгоритъм, статистика, тестове |
| Мирослав Нейчев | Интерфейс, навигация, карта, графики, адаптивен дизайн, преводи |

## Лиценз
MIT — виж [LICENSE](LICENSE).

---

## English
**EcoMonitor** is a bilingual (BG/EN) web app for students and school eco-clubs to record environmental measurements, view them on a map and in charts, and automatically detect anomalies and trends. Built with vanilla JavaScript, Supabase, Leaflet and Chart.js.
