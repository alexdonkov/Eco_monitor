# SOURCES — Източници, библиотеки, API и лицензи

## Библиотеки и услуги
| Какво | За какво | Лиценз / условия | Как е включено |
|---|---|---|---|
| [Supabase JS](https://github.com/supabase/supabase-js) v2 | връзка с базата и вход | MIT | от CDN (jsDelivr) |
| [Supabase](https://supabase.com) (PostgreSQL 17, Auth) | база данни, вход, права | безплатен план; условия на Supabase | облачна услуга |
| [Leaflet](https://leafletjs.com) 1.9.4 | карта | BSD-2-Clause | от CDN (unpkg) |
| [OpenStreetMap](https://www.openstreetmap.org/copyright) | картни плочки | © сътрудниците на OpenStreetMap, ODbL; указано в долния десен ъгъл на картата | плочки от tile.openstreetmap.org |
| [Chart.js](https://www.chartjs.org) 4.4.1 | графики | MIT | от CDN (jsDelivr) |
| [Netlify](https://www.netlify.com) | публикуване | безплатен план | от GitHub |
| [Vitest](https://vitest.dev) (по избор) | синтаксис на тестовете | MIT | `package.json`, devDependency; тестовете вървят и без него |

## Данни
| Източник | Какво | Лиценз |
|---|---|---|
| [Nominatim](https://nominatim.org) (OpenStreetMap) | търсене на адрес ↔ координати | данни © сътрудниците на OpenStreetMap, ODbL; [правила за ползване](https://operations.osmfoundation.org/policies/nominatim/): ≤ 1 заявка/с, без търсене при всяка буква, посочен източник |
| [Open-Meteo Air Quality API](https://open-meteo.com/en/docs/air-quality-api) | почасови PM2.5, PM10, NO₂, O₃ и температура | данни CC BY 4.0; модел **CAMS** на Copernicus Atmosphere Monitoring Service (ЕС) |
| Тестови данни (`database/seed.sql`, `seed_v2.sql`) | 14 дни, 10 места, ~11 000 измервания + 4 засадени събития | създадени от нас за проверка на алгоритъма — **не са реални измервания** |
| Сензор „в класната стая“ | CO₂ и шум | **симулация** (в seed), не реален сензор |
| [Natural Earth](https://www.naturalearthdata.com) чрез [world-atlas](https://github.com/topojson/world-atlas) | граници на държавите — само за картата в демо видеото (в работната среда нямаше достъп до плочките на OpenStreetMap) | public domain (Natural Earth), ISC (world-atlas) |

## Прагове и наука
- СЗО (WHO) Global Air Quality Guidelines, 2021 — PM2.5, PM10, NO₂, O₃: https://www.who.int/publications/i/item/9789240034228
- Директива (ЕС) 2024/2881 за качеството на атмосферния въздух — обобщение: https://oeil.europarl.europa.eu/oeil/en/document-summary?id=1796087 · EEA анализ: https://www.eea.europa.eu/en/analysis/publications/air-quality-status-report-2025/benchmark-analysis-against-the-standards-in-the-revised-directive-eu-2024-2881
- EEA European Air Quality Index (цветовете на картата): https://airindex.eea.europa.eu/
- СЗО Environmental Noise Guidelines for the European Region, 2018: https://www.who.int/europe/publications/i/item/9789289053563
- CO₂ в класни стаи: Shendell et al. (2003), https://eta-publications.lbl.gov/bibcite/export/ris/bibcite_reference/22677 · MDPI Energies 13(22):6099, https://mdpi.com/1996-1073/13/22/6099

## Алгоритъм
- Модифициран z-резултат: Iglewicz, B. & Hoaglin, D. (1993). *How to Detect and Handle Outliers*. ASQC Quality Press. Обяснение: https://www.statology.org/modified-z-score/
- Метод на най-малките квадрати и коефициент R² — учебен материал по статистика.
- Коефициент на корелация на Пиърсън — учебен материал по статистика.
- Формула на хаверсинус (разстояние по повърхността на Земята).
- Масов баланс на CO₂ (модел с постоянен обмен на въздуха) — от Digital Twin на класната стая, собствен проект на Александър Донков (reNOSEvate, NYAS Junior Academy). Производство на CO₂ от човек ~0,0045 L/s в покой; обмен на въздуха за затворени / открехнати / отворени прозорци — приблизителни стойности от литературата за класни стаи.

## Изкуствен интелект
Claude (Anthropic) — виж [AI_USAGE.md](AI_USAGE.md) и формуляра AUTHORSHIP_AI_USAGE.

## Лиценз на проекта
MIT — [LICENSE](../LICENSE).
