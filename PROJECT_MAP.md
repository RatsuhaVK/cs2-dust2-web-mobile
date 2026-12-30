# Карта проекта: Counter-Strike 1.2 / 1.6 — `de_dust2` (Web & Mobile)

> **Назначение документа:** единый справочник архитектуры и всех игровых подсистем репозитория `RatsuhaVK/cs2-dust2-web-mobile` (ветка `cs12-dust2-v4-rainy-daylight-pbr-glass`, версия кэша `v21`).  
> Используйте этот файл для быстрой постановки задач: каждый элемент (звуки оружия, арсенал и меню, звуки локации, модели и ИИ бойцов, карта, графика и бюджет производительности) вынесен в отдельный раздел с точными ссылками на файлы и функции.

---

## 0. Общая структура и связи модулей

```mermaid
flowchart LR
    HTML["index.html + styles.css<br/>(UI, HUD, Лобби, Выбор 7 бойцов, Магазин)"] --> GAME["game.js<br/>(Главный цикл, FPS-лимитер, HDR Bloom, FXAA, Color Grading)"]
    GAME --> AUDIO["audio.js<br/>(Звуки оружия, стекла, грома и мира)"]
    GAME --> PHYS["physics-weapons.js<br/>(Арсенал CS 1.6, баллистика, физика)"]
    GAME --> ICONS["weapon-icons.js<br/>(2D-иконки 520x240)"]
    GAME --> FXPOOL["fx-pool.js<br/>(InstancedMesh Zero-Alloc FX пул)"]
    GAME --> MODELS["models.js + operators.js<br/>(7 риггнутых PBR .glb + 30 PBR .glb оружия, 2-костная IK рук, LOD)"]
    GAME --> MAP["map-dust2.js<br/>(Карта, Baked AO/GI, PVS-куллинг, PBR, двери)"]
    MAP --> MAPFX["map-fx.js<br/>(PBR-асфальт, Planar Reflections, дождь, тучи/молнии, стёкла)"]
    GAME --> BOTS["bots.js<br/>(ИИ ботов, граф вейпоинтов)"]
    GAME --> HUD["hud-editor.js<br/>(Сенсорное управление и редактор HUD)"]
    MODELS --> GLB["assets/characters/*.glb + assets/arsenal/glb/*.glb<br/>(7 оперативников + 30 PBR-моделей оружия Meshy AI v2)"]
    GAME <-->|"WebSocket /ws"| SRV["server.js<br/>(Express + Wi-Fi комнаты)"]
    SW["sw.js<br/>(PWA кэш v21: Cache-First 7 бойцов + 30 стволов GLB + Vendor)"] -.-> HTML
```

| Файл | Назначение |
| --- | --- |
| [server.js](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/server.js) | HTTP-сервер (Express), раздача локального Three.js (`/vendor/*`) и WebSocket-сервер Wi-Fi комнат (`/ws`, `/api/network-info`) |
| [public/index.html](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/index.html) | Разметка 3D-канваса, HUD, мобильных кнопок, редактора HUD, главного лобби (выбор команды и 7 моделей бойцов, графика, анти-троттлинг лимит FPS), магазина закупки и таблицы счёта |
| [public/styles.css](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/styles.css) | Все стили интерфейса, карточки выбора оперативников CT/T, оверлеи прицела/ПНВ/флешки, карточки магазина `16×9`, адаптив под мобильные экраны |
| [public/sw.js](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/sw.js) | Service Worker (PWA-кэширование `cs12-dust2-rigged-v21`: Cache-First для всех 7 `/assets/characters/*.glb`, всех 30 `/assets/arsenal/glb/*.glb`, `/models/t_soldier.glb`, `/assets/operators/*` и `/vendor/*`, Network-First для JS/CSS/HTML) |
| [public/js/game.js](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/game.js) | Ядро игры (`CS2Dust2Game`): HDR EffectComposer, адаптивный FPS-гувернор, анти-троттлинг лимитер FPS, выбор оперативников в лобби, Shift-ходьба в полуприсяде, телеметрия `getPerfReport()`, раунды, стрельба, C4, радар, сеть |
| [public/js/fx-pool.js](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/fx-pool.js) | Zero-allocation `InstancedMesh`-пул боевых эффектов (`CombatFxPool`): HDR-трассеры, латунные гильзы, искры/угли, 3D-осколки стекла, кольцевой буфер декалей пуль и предаллоцированный пороховой дым (0 аллокаций на выстрел) |
| [public/js/operators.js](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/operators.js) | Чистый реестр 7 оперативников CT (`GIGN`, `SAS`, `SAS 2`, `707`) и T (`Carrie`, `Karachenko`, `Lincoln`) с путями к `.glb` и портретам лобби (0 процедурных примитивов) |
| [public/js/audio.js](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/audio.js) | Движок реалистичного звука (`SoundEngine`): PCM-синтез выстрелов, механики оружия, разбития стекла, далёкого грома и звуков окружения |
| [public/js/physics-weapons.js](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/physics-weapons.js) | База арсенала CS 1.6 (`WEAPONS`, `BUY_CATALOG`), формулы отдачи/урона, физика движения, рейкастинг (включая прострел разбитых стёкол) и хитбоксы |
| [public/js/weapon-icons.js](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/weapon-icons.js) | Процедурный студийный рендерер 2D-иконок оружия и снаряжения (`520×240`) для карточек магазина |
| [public/js/models.js](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/models.js) | 3D-арсенал (30 PBR `.glb` Meshy AI v2 через `GLTFLoader` с привязкой дульного выхлопа и гильз к `socket_muzzle`/`socket_eject` в 1-м и 3-м лице + метаемые гранаты/C4), загрузка 7 риггнутых PBR `.glb` бойцов (`gign`..`lincoln`), по-костный ретаргетинг `retargetMixamoClipsByBindPose`, 2-костная IK рук `solveTwoBoneArmIK` под каждый класс оружия, LOD |
| [public/js/map-fx.js](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/map-fx.js) | PBR-генератор треснутого мокрого асфальта (Albedo/Normal/Roughness/PuddleMask), PMREM пасмурного дня, купол туч (`createStormSkyAndClouds`), 3D-молнии (`createLightningSystem`), `WetRoadReflector` (Planar Reflections), объёмные лучи фонарей в дожде, 3D-дождь и система разрушаемых одинарных стёкол |
| [public/js/map-dust2.js](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/map-dust2.js) | Геометрия `de_dust2`, батчинг статики (`mergeGeometries`), запечённый контактный AO + непрямой GI (`bakeVertexAoAndGi`), секторный PVS-куллинг (`updateDust2PvsCulling`), PBR-материалы, контейнеры, кибер-авто, неон, фонари, аудит расстановки, двери и коллауты |
| [public/js/bots.js](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/bots.js) | ИИ ботов: 5 уровней сложности, автозакупка, граф из 34 вейпоинтов, бой, укрытия от дыма, работа с C4 |
| [public/js/hud-editor.js](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/hud-editor.js) | Сенсорное управление (джойстик, тач-обзор) и интерактивный редактор позиций/размера/прозрачности кнопок |
| [assets/arsenal/manifest.json](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/assets/arsenal/manifest.json) | Манифест 3D-пайплайна арсенала (`30` PBR-моделей Meshy AI v2 в `assets/arsenal/glb/*.glb`, `.glb`, метры, ось `-Z`, сокеты/слоты, подвижные якоря, `36 МБ` суммарно) |
| [tools/arsenal/meshy-arsenal.mjs](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/tools/arsenal/meshy-arsenal.mjs) | Генератор 3D PBR-моделей арсенала через Meshy AI v2 (`multi-image-to-3d` / `image-to-3d` / `text-to-3d`, пакетный запуск [run-meshy-batch.mjs](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/tools/arsenal/run-meshy-batch.mjs), пост-процессор [postprocess-glb.mjs](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/tools/arsenal/postprocess-glb.mjs) и сжатие текстур [compress-glb-textures.py](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/tools/arsenal/compress-glb-textures.py)) |
| [tools/arsenal/verify-arsenal.mjs](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/tools/arsenal/verify-arsenal.mjs) | Геометрия-чекер `.glb` (bounds, ось `-Z`, нулевые/отрицательные скейлы, дубли имён, сокеты/слоты, PBR-текстуры, бюджет tris → `assets/arsenal/verification-report.json`) |
| [public/arsenal-preview.html](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/arsenal-preview.html) | 4-вьюпортная превью-сцена (`Ortho Side / Top / Front + 3/4 Hero`) с `RoomEnvironment` IBL, сокетами/слотами, анимацией узлов и Wireframe (`/arsenal-preview.html`) |

---

## 1. Звуки оружия

**Основной файл:** [audio.js](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/audio.js) — класс [`SoundEngine`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/audio.js#L5-L507).  
**Принцип работы:** 100% физический PCM-синтез через Web Audio API (без аркадных `OscillatorNode`-писков): сверхзвуковая N-волна, камерный басовый импульс пороховых газов, резонанс ствола под калибр, сатурация микрофона и отражения каньона Dust 2 (`46 мс` и `98 мс`). Для дистанционных выстрелов применяется квадратичное затухание [`attenuate`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/audio.js#L42-L51).

| Элемент звука | Метод / Буфер | Описание и параметры | Где вызывается |
| --- | --- | --- | --- |
| **Выстрел огнестрельного оружия** (25 калибров) | [`_getGunshotBuffer`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/audio.js#L149-L231), [`playWeaponFire`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/audio.js#L233-L302) | Индивидуальный профиль для каждого из 25 стволов (включая глушители `usps`, `tmp`, `m4a1s`), микро-вариация тембра `±2.5%` на каждом выстреле, дальность слышимости `95 м` | [`executeCharacterShot`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/game.js#L1409-L1548), репликация [`processClientActionOnHost`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/game.js#L2394-L2462) / [`handleReplicatedEvent`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/game.js#L2464-L2535) |
| **Перезарядка помпы `M3`** | `pumpBack` + `pumpFwd` в [`playWeaponFire`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/audio.js#L292-L295) | Автоматический ход цевья назад и щелчок фиксации через `0.30 с` после выстрела | Внутри `playWeaponFire('m3')` |
| **Перезарядка затвора `AWP` / `Scout`** | `boltPull` + `boltSnap` в [`playWeaponFire`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/audio.js#L298-L301) | Лязг продольно-скользящего затвора через `0.46 с` (`AWP`) / `0.36 с` (`Scout`) | Внутри `playWeaponFire('awp' / 'ssg08')` |
| **Удар ножом / щитом** | [`playWeaponFire`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/audio.js#L244-L249) | Воздушный свайп лезвия (`knife`) или тяжёлый глухой взмах щита (`shield`) | [`executeCharacterShot`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/game.js#L1439) |
| **Перезарядка магазина (3 фазы)** | [`playReload`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/audio.js#L318-L337) | Фаза 1: кнопка сброса + трение извлечения (`magOut`); Фаза 2 (`48%` длит.): посадка нового магазина (`magIn`); Фаза 3 (`78%` длит.): передергивание затвора (`boltPull` + `boltSnap`) | [`startReload`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/game.js#L1193-L1204) |
| **Пустой магазин (осечка)** | [`playDryFireClick`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/audio.js#L304-L309) | Сухой металлический щелчок бойка (`dryClick`, `22 мс`) | [`tryFireWeapon`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/game.js#L1364) |
| **Переключение оптики (Зум)** | [`playScopeClick`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/audio.js#L311-L316) | Тактильный щелчок барабана кратности (`scopeClick`, `18 мс`) | [`toggleScope`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/game.js#L1161-L1167) |
| **Попадание по цели (Hitmarker)** | [`playHitMarker`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/audio.js#L379-L386) | Глухой баллистический удар по кевлару (`impactBody`) или резкий удар по шлему при хедшоте (`impactHead`) | [`triggerHitmarker`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/game.js#L3008-L3015) |
| **Рикошет по тактическому щиту CT** | [`playShieldRicochet`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/audio.js#L348-L356) | Тяжёлый удар пули о бронеплиту щита (`shieldHit`, слышно до `58 м`) | [`applyAuthoritativeHit`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/game.js#L1550-L1578) |

---

## 2. Меню и описание имеющегося арсенала оружия

### 2.1. Все меню, диалоги и элементы HUD
- **Главное лобби** (`#main-menu-screen` в [index.html](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/index.html#L191-L335), стили [styles.css](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/styles.css#L761-L1018)):
  - Левая карточка: никнейм, выбор команды (`CT` / `T`), сложность ботов (`0–4`), кол-во ботов CT/T (`0–5`), стартовый бюджет (`$800` / `$2400` / `$8000` / `$16000`), кнопка быстрого старта.
  - Правая карточка: командная игра по Wi-Fi (создать комнату, автопоиск по подсети/NAT, вход по 4-значному коду, копирование ссылки `?room=XXXX`, выбор команды в комнате).
- **Магазин закупки CS 1.6** (`#buy-dialog` в [index.html](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/index.html#L340-L378), логика [`openBuyDialog`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/game.js#L2003-L2009) / [`renderBuyCatalog`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/game.js#L2113-L2263) / [`purchaseItem`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/game.js#L2265-L2343), стили [styles.css](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/styles.css#L1066-L1620)):
  - Разделённый ассортимент по командам: `CT` видит общие + эксклюзивы Спецназа, `T` — общие + эксклюзивы Террористов.
  - **Левая колонка:** навигация по категориям (`0` Все, `1` Пистолеты, `2` Дробовики, `3` ПП, `4` Винтовки, `5` Пулемёты, `6` Снаряжение) + сводка текущей экипировки.
  - **Правая область:** сетка в **3 колонки** (`grid-template-columns: repeat(3, minmax(0, 1fr))`, `grid-auto-rows: auto` без наложений).
  - **Карточка оружия (`16×9`):** верхний блок разделён на левую зону шкал характеристик (`Урон`, `Броня`, `Темп`, `Магазин` / спецшкалы для снаряжения, ~34% ширины) и правую крупную витрину с 2D-иллюстрацией (~66% ширины), внизу — краткое описание.
- **Таблица счёта и управление матчем** (`#scoreboard-dialog` в [index.html](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/index.html#L383-L433), логика [`openScoreboardDialog`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/game.js#L2345-L2380)): переключение сложности и добавление/удаление ботов на лету, смена команды (`CT`/`T`), рестарт раунда, выход в меню, вход в редактор HUD.
- **Игровой HUD и оверлеи** (`#hud-info-layer` в [index.html](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/index.html#L47-L97), обновление [`drawRadar`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/game.js#L3043-L3156) и [`updateHUD`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/game.js#L3158-L3219)):
  - Вращающийся мини-радар (`150×150`) + название сектора карты (`callout-badge`).
  - Счёт `CT / T`, таймер раунда/бомбы, киллфид, баннер раунда, прогресс-бар установки/разминирования C4, панель `HP / БРОНЯ / $ / Оружие и Патроны`.
  - Оверлеи: динамический прицел (`#crosshair`), хитмаркер (`#hitmarker`), снайперская сетка (`#scope-overlay`), зелёный фосфорный фильтр ПНВ (`#nvg-overlay`), ослепление флешкой (`#flashbang-overlay`), красная виньетка урона (`#damage-vignette`).
- **Мобильное управление и Редактор HUD** ([hud-editor.js](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/hud-editor.js), `#touch-controls-layer` и `#hud-editor-panel` в [index.html](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/index.html#L100-L185)):
  - 11 настраиваемых блоков (джойстик, 2 кнопки огня, зум, прыжок, присед, перезарядка, C4/E, магазин, таблица, слоты 1–5).
  - Перетаскивание, микросдвиг стрелками, масштаб (`50–200%`), прозрачность (`10–100%`), чувствительность (`25–250%`), 3 пресета (`Стандарт`, `Клоу 3–4 пальца`, `Крупные`), сохранение в `localStorage`.

### 2.2. Полный реестр арсенала (34 позиции CS 1.6)
**Данные и характеристики:** [`WEAPONS`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/physics-weapons.js#L29-L762) и [`BUY_CATALOG`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/physics-weapons.js#L764-L1152).  
**2D-иконки магазина (`520×240`):** [`getWeaponShopIcon`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/weapon-icons.js#L1421-L1480) (индивидуальные функции отрисовки `DRAWERS` и кадрирование `ITEM_FRAMING`).  
**3D-модели (1-е и 3-е лицо), точки дула и выброса гильз:** [`buildWeaponMesh`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/models.js#L211-L755).

#### Пистолеты (`pistols` — клавиша `1`)
| ID | Игровое название (Прототип) | Команда | Цена | Урон / Броня | Магазин | Темп (RPM) | Особенности |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `glock` | 9x19mm Sidearm (Glock 18) | Общее (стандарт T) | `$400` | `28` / `52%` | `20 / 120` | `400` | Штатный пистолет T |
| `usps` | K&M .45 Tactical (USP) | Общее (стандарт CT) | `$500` | `34` / `51%` | `12 / 100` | `352` | Глушитель (`silenced: true`) |
| `p228` | 228 Compact (P228) | Общее | `$600` | `33` / `80%` | `13 / 52` | `375` | Повышенное бронепробитие |
| `deagle` | Night Hawk .50C (Desert Eagle) | Общее | `$650` | `58` / `93%` | `7 / 35` | `267` | Ваншот в шлем, боковой выхлоп |
| `elite` | .40 Dual Elites (Dual Berettas) | **Только T** | `$800` | `32` / `56%` | `30 / 120` | `500` | Два пистолета (`dualWield`), поочерёдные стволы |
| `fiveseven` | ES Five-Seven (Five-SeveN) | **Только CT** | `$750` | `31` / `91%` | `20 / 100` | `400` | Высокое пробитие брони 5.7×28 |

#### Дробовики (`shotguns` — клавиша `2`)
| ID | Игровое название (Прототип) | Команда | Цена | Урон / Броня | Магазин | Темп (RPM) | Особенности |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `m3` | Leone 12 Gauge Super (M3) | Общее | `$1700` | `21×8` / `55%` | `8 / 32` | `68` | Помповый, 8 картечин, награда `$900` |
| `xm1014` | Leone YG1265 Auto Shotgun (XM1014) | Общее | `$3000` | `17×7` / `62%` | `7 / 32` | `240` | Полуавтомат (зажим), 7 картечин, `$900` |

#### Пистолеты-пулемёты (`smgs` — клавиша `3`)
| ID | Игровое название (Прототип) | Команда | Цена | Урон / Броня | Магазин | Темп (RPM) | Особенности |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `mac10` | Ingram MAC-10 (MAC-10) | **Только T** | `$1400` | `29` / `48%` | `30 / 100` | `857` | Высокий темп, награда `$600` |
| `tmp` | Schmidt Machine Pistol (TMP) | **Только CT** | `$1250` | `26` / `50%` | `30 / 120` | `857` | Интегрированный глушитель |
| `mp5` | K&M Sub-Machine Gun (MP5) | Общее | `$1500` | `28` / `56%` | `30 / 120` | `750` | Высокая кучность на бегу (`mp9` — легаси-алиас) |
| `ump45` | K&M UMP45 (UMP-45) | Общее | `$1700` | `34` / `65%` | `25 / 100` | `570` | Калибр `.45 ACP`, сильный урон |
| `p90` | ES C90 (P90) | Общее | `$2350` | `26` / `76%` | `50 / 100` | `857` | Верхний магазин на 50 патронов |

#### Штурмовые и снайперские винтовки (`rifles` — клавиша `4`)
| ID | Игровое название (Прототип) | Команда | Цена | Урон / Броня | Магазин | Темп (RPM) | Особенности |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `galil` | IDF Defender (Galil) | **Только T** | `$2000` | `31` / `77.5%` | `35 / 90` | `666` | Увеличенный магазин 35 патр. |
| `famas` | Clarion 5.56 (FAMAS) | **Только CT** | `$2250` | `30` / `72%` | `25 / 90` | `666` | Булл-пап, высокая точность |
| `ak47` | CV-47 (AK-47) | **Только T** | `$2500` | `36` / `78%` | `30 / 90` | `600` | 1-тап в голову в шлеме |
| `m4a1s` | Maverick M4A1 Carbine (M4A1) | **Только CT** | `$3100` | `34` / `72%` | `30 / 90` | `666` | Тактический глушитель (`silenced: true`) |
| `ssg08` | Schmidt Scout (Scout) | Общее | `$2750` | `78` / `85%` | `10 / 90` | `48` | Болтовка, 2× оптика, скорость бега `6.5 м/с` |
| `sg552` | Krieg 552 (SG 552) | **Только T** | `$3500` | `33` / `82%` | `30 / 90` | `666` (`450` зум) | 1.5× оптика (`singleZoom`, viewmodel остаётся видимым) |
| `aug` | Bullpup (AUG) | **Только CT** | `$3500` | `32` / `82%` | `30 / 90` | `666` (`450` зум) | 1.5× оптика (`singleZoom`) |
| `sg550` | Krieg 550 Commando (SG 550) | **Только CT** | `$4200` | `70` / `82%` | `30 / 90` | `240` | Авто-снайперка без сброса зума |
| `awp` | Magnum Sniper Rifle (AWP) | Общее | `$4750` | `118` / `97.5%` | `10 / 30` | `41` | Болтовка `.338`, ваншот в корпус, награда `$100` |
| `g3sg1` | D3/AU-1 (G3SG1) | **Только T** | `$5000` | `80` / `84%` | `20 / 90` | `240` | Авто-снайперка 7.62×51 без сброса зума |

#### Пулемёт (`machineguns` — клавиша `5`)
| ID | Игровое название (Прототип) | Команда | Цена | Урон / Броня | Магазин | Темп (RPM) | Особенности |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `m249` | M249 (M249) | Общее | `$5750` | `34` / `80%` | `100 / 200` | `750` | Ленточный короб на 100 патронов, перезарядка `4.5 с` |

#### Ближний бой и спецснаряжение (`equipment` — клавиша `6`)
| ID | Название | Команда | Цена | Функционал и точка реализации |
| --- | --- | --- | --- | --- |
| `knife` | Боевой нож (Knife) | Общее | `$0` | Штатный слот 3, урон `55`, скорость `6.25 м/с`, награда `$1500` |
| `kevlar` | Бронежилет (Kevlar) | Общее | `$650` | `100` ед. брони на грудь и живот ([`computeDamage`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/physics-weapons.js#L1165-L1189)) |
| `kevlar_helmet` | Бронежилет + шлем | Общее | `$1000` | `100` ед. брони + защита головы (доплата `$350`, если броня уже 100) |
| `flash` | Светошумовая (Flashbang) | Общее | `$200` | До 2 шт., ослепление игроков (`#flashbang-overlay`) и ботов ([`detonateGrenade`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/game.js#L1782-L1856)) |
| `he` | Осколочная (HE Grenade) | Общее | `$300` | Урон по площади в радиусе взрыва ([`detonateGrenade`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/game.js#L1782-L1856)) |
| `smoke` | Дымовая граната (Smoke) | Общее | `$300` | Объёмное облако радиусом `4.3 м`, перекрывает зрение игрокам и ботам |
| `nvg` | ПНВ (Nightvision Goggles) | Общее | `$1250` | Клавиша `N` / кнопка в магазине, зелёный фосфорный оверлей ([`toggleNightvision`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/game.js#L676-L683)) |
| `defuse_kit` | Набор сапёра (Defuse Kit) | **Только CT** | `$200` | Ускоряет разминирование C4 с `10 с` до `5 с` ([`updateBombLogic`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/game.js#L1879-L1952)) |
| `shield` | Тактический щит (Shield) | **Только CT** | `$2200` | Слот 1, блокирует фронтальные попадания в корпус/голову ([`applyAuthoritativeHit`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/game.js#L1550-L1578)) |
| `c4` | Бомба C4 (C4 Explosive) | **Только T** | `$0` | Выдаётся случайному T на старте раунда ([`assignC4ToRandomT`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/game.js#L984-L996)), таймер `40 с` |

### 2.3. Стрельба, траектория из дула и визуальный выхлоп
- **Отдача и разброс:** [`computeSprayOffset`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/physics-weapons.js#L1157-L1163) (Т-паттерн `AK_SPRAY_YAW`), учет скорости, прыжка, приседа (`×0.65`) и зума.
- **Точка старта выстрела строго из дула:** [`syncLocalCameraAndViewmodel`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/game.js#L1206-L1227) + [`getShooterMuzzleData`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/game.js#L1266-L1342) читают мировые координаты 3D-узла `muzzleFlash` и `ejectPort` перед отдачей.
- **Объёмный дульный выхлоп:** многослойный аддитивный факел в [`buildWeaponMesh`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/models.js#L675-L755) (`muzzleCoronaTex`, `muzzleJetTex`, боковые компенсаторы) + динамический свет `this.muzzleLight` + покадровая огибающая [`applyMuzzleBlastEnvelope`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/game.js#L2702-L2728).
- **Пороховой дым, искры, гильзы и трассеры:** [`spawnMuzzleExhaustAndShell`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/game.js#L2730-L2843) (спрайты `GUN_SMOKE_TEX`, микроискры, вращающиеся латунные гильзы), [`spawnBulletTracer`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/game.js#L2655-L2700) (летящая пуля `265 м/с` строго от среза ствола), [`spawnBulletDecal`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/game.js#L2846-L2870) и [`spawnImpactSpark`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/game.js#L2872-L2888).

---

## 3. Звуки окружающего мира (локации и эффекты)

**Основной файл:** [audio.js](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/audio.js) (`SoundEngine`).

| Звук окружения / события | Метод | Реализация и радиус слышимости | Где вызывается |
| --- | --- | --- | --- |
| **Автоматические двери на проходах** | [`playDoorSound`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/audio.js#L468-L506) | Пневматическое шипение воздуха (bandpass white noise) + ход тяжёлой титановой рельсы (lowpass brown noise) + механический упор замка (`42 м`) | [`updateDust2Doors`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/map-dust2.js#L1826-L1838) через callback из [`loop`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/game.js#L3264-L3270) |
| **Шаги по покрытию карты** | [`playFootstep`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/audio.js#L358-L377) | Короткий импульс коричневого шума через bandpass `340–470 Гц` каждые `2.35 м` бега стоя (`32 м`) | [`loop`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/game.js#L3289-L3295) |
| **Взрыв осколочной (HE), флешки и C4** | [`playExplosion`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/audio.js#L405-L458) | Двухслойный взрыв: высокочастотная ударная волна + глубокий саб-бас (`he`: `0.82 с`, `flash`: `0.48 с`, `c4`: `1.45 с`, слышно до `115 м`) | [`detonateGrenade`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/game.js#L1782-L1856), [`updateBombLogic`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/game.js#L1930) |
| **Раскрытие дымовой гранаты** | [`playExplosion('smoke')`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/audio.js#L413-L428) | Шипение выходящего под давлением газа (`1850 → 920 Гц`, `0.95 с`) | [`detonateGrenade`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/game.js#L1787) |
| **Писк таймера установленной C4** | [`playBombBeep`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/audio.js#L388-L403) | Короткий сухой кварцевый импульс `42 мс` (`2350–2600 Гц`), ускоряющийся к взрыву (единственный `OscillatorNode` во всём движке) | [`updateBombLogic`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/game.js#L1920-L1926) |
| **Переключатель ПНВ (NVG)** | [`playNightvisionToggle`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/audio.js#L339-L346) | Сухой щелчок тумблера на шлеме (`scopeClick`) | [`setNightvision`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/game.js#L668-L674) |
| **Тактильный клик интерфейса** | [`playUiTone`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/audio.js#L461-L466) | Короткий нетональный микроклик (`uiTick`, `12 мс`) для кнопок/меню | Покупки, выбор категорий в [game.js](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/game.js) |

> **Чего пока НЕТ в звуках локации (кандидаты на будущие доработки):**
> - Непрерывный фоновый эмбиент локации (ветер на высоте, далёкий гул кибер-мегаполиса, гул ламп в туннелях).
> - Разделение звука шагов по типам поверхностей (металл, бетон, стекло, лестницы) и шаги ботов.
> - Звуки отскока гранат от стен, попадания пуль в стекло/металл/бетон, голосовые радиокоманды («Bomb has been planted», «Counter-Terrorists win»).

---

## 4. Модельки террористов (T) и спецназа (CT)

### 4.1. 3D-ассеты, материалы и текстуры
- **Файлы 3D-моделей (GLB, скелет Mixamo):**
  - Спецназ (CT): [ct_swat.glb](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/models/ct_swat.glb) (`2.3 МБ`)
  - Террористы (T): [t_soldier.glb](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/models/t_soldier.glb) (`3.0 МБ`)
- **Загрузка и ретаргетинг:** [`preloadCharacterModels`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/models.js#L1294-L1326) загружает оба GLB и переносит все анимационные клипы скелета T на скелет CT через [`retargetMixamoClips`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/models.js#L1008-L1063). До загрузки отображается временный капсульный плейсхолдер ([`createSoldierMesh`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/models.js#L1472-L1518)).
- **Материалы и палитры:**
  - **CT** — [`applyCTMaterials`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/models.js#L1065-L1095): удаляет лишний меш `Headphone`, окрашивает в тактические сине-стальные тона (`#6b96cc` форма, `#4b6a94` бронежилет/подсумки, `#3f6496` кепка/шлем, `#d8e2f0` голова) + синяя повязка на плечах (`sharedMats.ctBand`).
  - **T** — [`applyTerroristMaterials`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/models.js#L1097-L1134): процедурная тканевая bump-текстура (`getFabricBumpTexture`), песочно-оливковая палитра (`Soldier_Clothes #b99362`, `Soldier_Fabric #766846`, `Soldier_Armor #3b2c20`, кожа, тёмные очки/ботинки) + янтарно-красная повязка (`sharedMats.tBand`) + 3D-рюкзак C4 с мигающим диодом на спине (`c4Holder` крепится к `Spine2`).

### 4.2. Скелетный риг и система анимаций (60 FPS)
**Реализация:** [`buildTeamTemplate`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/models.js#L1162-L1288), [`attachRiggedInstance`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/models.js#L1328-L1467), [`updateSoldierPose`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/models.js#L1552-L1909).
- **Калибровка роста и подошвы:** модель масштабируется ровно до `TARGET_STAND_HEIGHT = 1.78 м`, подошвы ботинок выравниваются в `y = 0.000 м` (`groundClipToReference`), клипы очищаются от краевых FBX-скачков (`polishFullBodyClip`).
- **Раздельные каналы анимации (без «разваливания» пояса):**
  - Базовая локомоция (Торс `Hips+Spine..Hands` и Ноги раздельно): `idle`, `walk`, `run`, `sprint`, `crouchIdle`, `crouchWalk` с автоподстройкой `timeScale` под реальную скорость и направление (вперёд/назад).
  - Ножные оверлеи (100% вес): 3-фазный прыжок `jumpAir` (отталкивание → поджатие коленей в апексе → вытягивание при падении), приседание амортизации при приземлении `jumpLand`, 4-сторонние боковые стрейфы (`strafeL`, `strafeR`, `crouchStrafeL`, `crouchStrafeR`).
  - Верхние оверлеи рук: `reload`, `throw`.
  - Смерть: однократный клип `death` (`clampWhenFinished = true`) + выпавшее рядом оружие.
- **Процедурные слои поверх скелета:**
  - Наклон корпуса и головы по вертикальному углу прицеливания (`pitch`), боковой крен при стрейфе, подёргивание от попадания (`flinchTimer`), отдача корпуса при выстреле (`recoilTimer`).
  - Автоматическая привязка 3D-оружия к костям правой и левой ладоней (`rHand`, `lHand`).

### 4.3. Физика движения и хитбоксы
**Реализация:** [physics-weapons.js](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/physics-weapons.js).
- **Константы бойца ([`PLAYER_CONSTANTS`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/physics-weapons.js#L3-L17)):**
  - Радиус капсулы: `0.42 м` | Рост стоя / в приседе: `1.78 м` / `1.24 м` | Уровень глаз: `1.62 м` / `1.08 м`.
  - Автоподъём на ступеньки (`STEP_HEIGHT`): `0.46 м` | Гравитация: `21.5 м/с²` | Скорость прыжка: `7.45 м/с` (апекс ~`1.29 м`).
  - Source-движок трения и ускорения: `SV_FRICTION = 5.4`, `SV_ACCELERATE = 5.8`, `SV_AIRACCELERATE = 12.0` (работает air-strafing и приседание в прыжке на ящики/Xbox), штраф стамины после жёсткого приземления.
- **Движение и коллизии:** [`stepCharacterPhysics`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/physics-weapons.js#L1192-L1312) — проверка потолка перед вставанием, скольжение по осям `X`/`Z` относительно `world.solids`, плавный подъём/спуск по рампам `world.ramps`, границы карты `[-50.5, +50.5]`.
- **Хитбоксы попаданий ([`raycastCharacters`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/physics-weapons.js#L1551-L1600)):** 4 сферические зоны (адаптируются под присед):
  - `head` (радиус `0.23 м`, множитель урона `×4.0`)
  - `chest` (`0.36 м`, `×1.0`)
  - `stomach` (`0.34 м`, `×1.25`)
  - `legs` (`0.33 м`, `×0.75`, игнорирует броню)

### 4.4. Поведение и тактика ботов (ИИ)
**Реализация:** [bots.js](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/bots.js).
- **5 уровней сложности ([`BOT_DIFFICULTIES`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/bots.js#L6-L62)):**
  - `0` Пассивный (не стреляет) · `1` Лёгкий (`760 мс`, разброс `0.088`, HS `8%`) · `2` Средний (`430 мс`, стрейф, HS `22%`) · `3` Сложный (`240 мс`, присед на дальней дистанции, HS `42%`) · `4` Эксперт (`135 мс`, поворот `14 рад/с`, HS `68%`).
- **Навигация:** граф из **34 вейпоинтов** [`DUST2_WAYPOINTS`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/bots.js#L68-L112) с алгоритмом Дейкстры ([`findWaypointPath`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/bots.js#L130-L173)), штрафом за чужой этаж (разделяет мост Шорта и базу КТ под ним) и анти-застреванием.
- **Экономика закупки ([`botPerformBuy`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/bots.js#L233-L323)):** боты покупают броню/шлем, набор сапёра (CT) и командное оружие CS 1.6 в зависимости от бюджета и сложности.
- **Боевая логика ([`computeBotInput`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/bots.js#L331-L550)):**
  - Обнаружение врага рейкастом до `78 м` с учётом стен и **дымовых завес** (`activeSmokes`), реакция на ослепление флешкой (`flashedUntil`).
  - Автоперезарядка и переход на пистолет при пустом запасе.
  - Командные цели: **T** координированно выходят на `A` (Длина / Зига) или `B` (Туннель / Мид-на-Б), подбирают выпавшую C4 и ставят её на плэнте; **CT** держат оборонительные точки и сбегаются на установленную C4 для разминирования.

---

## 5. Данные самой карты (`de_dust2`)

**Основные файлы:** [map-dust2.js](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/map-dust2.js) (`buildDust2Map`), [map-fx.js](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/map-fx.js) (`createCrackedAsphaltPbrSet`, `WetRoadReflector`, `createVolumetricConeMaterial`, `createRainSystem`, `applyGlassBulletDamage`, `applyGlassExplosionDamage`), настройки HDR-постобработки в [game.js](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/game.js).

### 5.1. Графика, PBR, отражения, Bloom, объёмный свет и Color Grading
- **Тематика:** *Overcast Rainy Daylight × de_dust2* — классическая турнирная геометрия `de_dust2` в светлом, слегка пасмурном дождливом дне с плывущими грозовыми тучами, периодическими вспышками молний и далёким громом, мокрым потрескавшимся PBR-асфальтом, неоновыми вывесками, уличными фонарями и кинематографичным контрастом.
- **HDR-рендерер и постобработка ([`CS2Dust2Game.constructor`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/game.js)):** `WebGLRenderer` с `PCFSoftShadowMap`, `ACESFilmicToneMapping`, `EffectComposer` (`HalfFloatType`):
  - **Bloom (`UnrealBloomPass`):** порог `1.12` — пасмурное дневное небо и тучи остаются чёткими без засвета, а HDR-элементы (молнии, неон, вывески, фары и стоп-сигналы авто, лампы фонарей, диоды дверей, вспышки выстрелов) светятся мягким ореолом.
  - **Color Grading (`CINEMATIC_COLOR_GRADING_SHADER`):** чистые прохладные пасмурные тени (без провалов в черноту — отличная видимость противников), тёплые золотистые акценты фонарей и фар, мягкая S-кривая контраста, деликатная виньетка и микрозерно.
- **Грозовое дневное небо, тучи и молнии ([`createStormSkyAndClouds`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/map-fx.js), [`createLightningSystem`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/map-fx.js), [`playThunder`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/audio.js)):** процедурный GLSL-купол пасмурного дня с 5-октавными плывущими тучами + 20 объёмных 3D-слоёв грозовых облаков, периодические разветвлённые 3D-молнии в небе с двойным мерцанием, подсветкой туч, вспышкой `DirectionalLight` и раскатом грома с реалистичной задержкой.
- **Planar Reflections ([`WetRoadReflector`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/map-fx.js)):** планарное отражение на точных плоских полосах дороги (`y = 0.0`, не перекрывающее заглублённые КТ/Яму/Тёмку) + отражение на плэнте A (`y = 2.6`). Отражает игроков, стены, граффити, неоновые вывески и фары с маской луж, трещин, эффектом Френеля и анимированной рябью капель дождя.
- **Volumetric Light и дождь ([`createVolumetricConeMaterial`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/map-fx.js), [`createRainSystem`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/map-fx.js)):** 14 уличных фонарей и потолочных прожекторов + фары кибер-авто с объёмными конусами света, в которых видны летящие капли дождя, + 3D-система падающего дождя.

### 5.2. PBR-текстуры, логичные препятствия и разрушаемые трещины стёкол
- **PBR-материалы ([`createDust2Materials`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/map-dust2.js)):**
  - `floor` — 512×512 PBR мокрый асфальт с ветвящимися трещинами (`map` + `normalMap` + `roughnessMap` + `puddleMaskMap`) и бесшовной мировой UV-развёрткой (`6×6 м`).
  - `container` — PBR гофрированный морской контейнер (`D2-CARGO // 40FT`) с картой нормалей рёбер и стальной нижней рамой, установленный строго на ровной поверхности.
  - `wall` / `wallGraphic` / `tunnel` / `tile` / `crate` / `metalCrate` — `MeshStandardMaterial` с картами нормалей, шероховатости и подтёками дождя.
  - `glass` / `glassFront` — одинарный `PlaneGeometry` (`MeshPhysicalMaterial`, `clearcoat: 1.0`, `alphaMap` + `alphaTest`), независимые секции между титановыми стойками (`glass_wall`, `glass_rail`, `car_glass`, `glass_obstacle`, `ceiling`), без двухслойного двоения.
- **Логика расстановки (`validateObstaclePlacement`):** все контейнеры, ящики, автомобили и стеклянные укрытия проверены на отсутствие перекрытий с пандусами и зазоров над землёй (исправлены ящик Элеватора, синий контейнер на Длине, стены Шорта/Ямы/Туннеля, парапеты и мурал на КТ-Кроссе).
- **Локальные трещины и разрушение области стекла ([`computeBulletGlassDamage`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/map-fx.js), [`applyGlassBulletDamage`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/map-fx.js), [`applyGlassExplosionDamage`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/map-fx.js)):** трещины строго локализованы вокруг точки попадания в пределах своей секции; значительный урон (AWP, серия выстрелов в одну область, дробовик, HE/C4) выбивает и уничтожает повреждённую область стекла рваной пробоиной (через вырез в `alphaMap`), сквозь которую пролетают пули ([`raycastWorld`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/physics-weapons.js)), с разлётом 3D-осколков и звуком битого стекла ([`playGlassBreak`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/audio.js)). Сбрасываются в [`resetDust2Glass`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/map-fx.js) в начале нового раунда.

### 5.3. Геометрия, зоны, перепады высот, препятствия и коллайдеры
Координатная сетка карты: `X ∈ [-50, +50]`, `Z ∈ [-50, +50]` (Юг = База T `+Z`, Север = Плэнты A/B `-Z`, Восток = Длина A `+X`, Запад = Туннели/Плэнт B `-X`).

| Зона / Элемент | Высота `Y` | Координаты и ключевые препятствия | Строки в [map-dust2.js](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/map-dust2.js) |
| --- | --- | --- | --- |
| **База T (`T-Spawn`) + Суицид** | `+2.2 м` → `+0.5 м` → `0 м` | 9 точек спавна T, стеклянный парапет, прямой прострел Суицида в двери Мида, Т-рампа к Длине и рампа к Туннелям | [`L713-L725`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/map-dust2.js#L713-L725), [`L1300-L1329`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/map-dust2.js#L1300-L1329) |
| **База CT (`CT-Spawn`, тоннель)** | `-1.6 м` (заглублена) | 9 точек спавна CT прямо под скай-мостом Шорта (`3.85 м` просвет), 2 рампы на КТ-Мид и КТ-Кросс | [`L726-L737`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/map-dust2.js#L726-L737), [`L1270-L1276`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/map-dust2.js#L1270-L1276) |
| **Коробка, Яма (`Pit`) и Длина A** | `0 м` / Яма `-2.1 м` | Стеклянная крыша Коробки, `long_doors`, синий контейнер на выходе, ящики в Яме, кибер-авто на Длине A | [`L1283-L1286`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/map-dust2.js#L1283-L1286), [`L1331-L1376`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/map-dust2.js#L1331-L1376) |
| **Мид, Парапет, Xbox, Зига (`Short A`)** | `0 м` → `+1.65 м` → `+2.6 м` | Ящик Xbox со ступенькой для запрыга на Парапет, поворот 90° Зиги, лестница Шорта, стеклянный скай-мост над базой CT, `mid_doors` | [`L1378-L1428`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/map-dust2.js#L1378-L1428) |
| **Плэнт A (`Bombsite A`) и Гусь** | `+2.6 м` | Зона закладки `X[22..40], Z[-44..-28]`, рампа с Длины A, Элеватор, классический двойной/тройной стек ящиков, ниша Гусь | [`L709-L710`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/map-dust2.js#L709-L710), [`L1430-L1453`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/map-dust2.js#L1430-L1453) |
| **Верхний и Нижний туннели B («Тёмка»)** | `+1.1 м` / `-0.5 м` | Колонны и ящики Верхнего B, лестница вниз в Тёмку, выход на Мид, панорамный стеклянный свод | [`L1278-L1282`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/map-dust2.js#L1278-L1282), [`L1455-L1484`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/map-dust2.js#L1455-L1484) |
| **Плэнт B (`Bombsite B`), Двери и Окно B** | `0 м` / Платформа `+0.8 м` | Зона закладки `X[-43..-25], Z[-43..-27]`, `b_doors`, прыжковое Окно B со ступеньками, задняя платформа, центральный стек ящиков, кибер-авто | [`L711`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/map-dust2.js#L711), [`L1486-L1524`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/map-dust2.js#L1486-L1524) |
| **Коллауты карты (для радара)** | — | 19 именованных секторов на русском + английском | [`getDust2Callout`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/map-dust2.js#L1919-L1939) |

### 5.4. Автоматические футуристические двери на проходах
**Реализация:** [`addDoubleDoors`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/map-dust2.js#L890-L1244), [`updateDust2Doors`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/map-dust2.js#L1764-L1916), [`resetDust2Doors`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/map-dust2.js#L1741-L1762).
- **3 портала на карте:** `long_doors` `(28.5, 0, 8.9)`, `mid_doors` `(-1.5, 0, -12.0)`, `b_doors` `(-17.9, 0, -23.25)`.
- **Логика срабатывания:** двусторонние датчики приближения (верхние LED-модули + напольные полосы с обеих сторон проёма), открываются **для всех** (CT, T и боты). Радиус открытия `7.6 м`, закрытия `8.6 м` (гистерезис), задержка удержания `0.85 с`, защита от защемления внутри проёма, фильтр по высоте этажа.
- **Эффекты и физика:** раздвижные титановые створки с динамическими AABB-коллайдерами (`0.58 с` открытие / `0.76 с` закрытие), переход LED янтарный → неоновый циан, двойной лазерный скан-луч, импульс по полу и растворяющийся голографический занавес.

---

## 6. Сеть, сервер и деплой

- **Сервер ([server.js](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/server.js)):** Express + `ws`. Порт `8080` (`PORT`). Автогруппировка комнат по локальной Wi-Fi подсети или общему NAT IP (`getNetworkKey`).
- **Модель мультиплеера:** Хост-авторитарная (Админ комнаты симулирует раунд, ботов, урон, C4 и рассылает `world_snapshot` с частотой ~20 Гц + события `host_event`; клиенты шлют `player_state` 24 Гц и `player_action`).
- **Деплой и кэш:**
  - При любых правках фронтенда обновляйте версию `?v=16` → `?v=17` в [index.html](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/index.html) и `CACHE_NAME` в [sw.js](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/sw.js).
  - **GitHub:** ветка `cs12-dust2-v4-rainy-daylight-pbr-glass`.
  - **Cloud Run:** проект `northern-history-1q7xb`, сервис `cs2-dust2`, регион `asia-south1`, домен `https://cs-gravity.cloud.run`.

---

## 7. Быстрая шпаргалка для постановки задач

| Что нужно изменить / улучшить | Какие файлы и секции указывать |
| --- | --- |
| Поменять звук выстрела, перезарядки или попадания | [audio.js](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/audio.js) → `profiles` в `playWeaponFire`, `playReload`, `_buildFoleyBuffers` |
| Добавить эмбиент локации, шаги по материалам, радио | [audio.js](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/audio.js) + триггеры в [game.js](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/game.js) |
| Поправить урон, цену, отдачу, магазин или команду оружия | [physics-weapons.js](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/physics-weapons.js) → `WEAPONS`, `BUY_CATALOG` |
| Перерисовать иконку оружия в магазине | [weapon-icons.js](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/weapon-icons.js) → `DRAWERS[id]`, `ITEM_FRAMING[id]` |
| Изменить дизайн магазина, HUD или мобильных кнопок | [index.html](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/index.html), [styles.css](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/styles.css), [hud-editor.js](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/hud-editor.js) |
| Поправить 3D-модель оружия, дуло, выхлоп или гильзы | [models.js](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/models.js) (`buildWeaponMesh`) + [fx-pool.js](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/fx-pool.js) (`CombatFxPool`) + [game.js](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/game.js) |
| Изменить скины, текстуры, анимации или LOD CT / T | [models.js](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/models.js) (`applyCTMaterials`, `applyTerroristMaterials`, `updateSoldierPose`) и GLB в `public/models/` |
| Настроить точность, реакцию, маршруты или закупку ботов | [bots.js](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/bots.js) (`BOT_DIFFICULTIES`, `DUST2_WAYPOINTS`, `botPerformBuy`, `computeBotInput`) |
| Поменять физику бега, прыжка, приседа или хитбоксы | [physics-weapons.js](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/physics-weapons.js) (`PLAYER_CONSTANTS`, `stepCharacterPhysics`, `raycastCharacters`) |
| Изменить стены, укрытия, AO/GI, PVS, граффити, двери или свет | [map-dust2.js](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/map-dust2.js) (`createDust2Materials`, `bakeVertexAoAndGi`, `updateDust2PvsCulling`, `buildDust2Map`) |

---

## 8. Контракт производительности (правила для всех будущих доработок)

Чтобы любая новая фича (новая карта, оружие, погодный эффект или скины) повышала качество графики **без падения FPS, фризов и троттлинга** на ПК и смартфонах, соблюдайте 6 обязательных правил:

1. **Zero-Allocation в боевом цикле (`0 new THREE.Geometry / Material / Mesh` на выстрел):** все повторяющиеся эффекты (трассеры, гильзы, искры, осколки, декали, дым) обязаны добавляться в [`CombatFxPool`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/fx-pool.js) через `InstancedMesh` / кольцевые буферы, а не через `scene.add` + `dispose`.
2. **Статическая геометрия карты — только в батчи + запечённый AO/GI:** любые новые стены, ящики, пандусы и контейнеры в [map-dust2.js](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/map-dust2.js) должны идти через `pushStaticGeo` → `flushStaticBatches()` с автоматическим запеканием контактных теней [`bakeVertexAoAndGi`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/map-dust2.js) (`0.0 мс` GPU на кадр).
3. **Новые прозрачные/декоративные объекты — в секторный PVS:** любые новые стёкла, неон, фонари, пропы и двери обязаны регистрироваться через `registerPvsObject(world, obj, x, z)`, чтобы [`updateDust2PvsCulling`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/map-dust2.js) скрывал объекты невидимых секторов карты.
4. **Анимации и тени NPC с дистанционным LOD:** любые новые анимированные персонажи должны передавать `camera.position` в [`updateSoldierPose`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/models.js) (снижение частоты скиннинга дальше `26 м` / `44 м` и отключение теней дальше `34 м`).
5. **Единый бюджет рендера и анти-троттлинг:** не обходите [`QUALITY_TIERS`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/game.js), лимит пикселей `computeEffectivePixelRatio` и лимит FPS `fpsCap` (`60 FPS` по умолчанию). Все новые тяжёлые эффекты обязаны масштабироваться в [`applyQualityTier`](file:///home/antigravity/RatsuhaVK/cs2-dust2-web-mobile/public/js/game.js) и прекомпилироваться через `renderer.compile()` на старте.
6. **Обязательная проверка телеметрией перед релизом:** вызывайте `window.cs2Game.getPerfReport()` в 1080p-проверке и контролируйте лимиты: `0` консольных ошибок, `0` предупреждений расстановки препятствий, активный PVS-куллинг (`visiblePvsObjects < totalPvsObjects`) и стабильный `geometries` без роста после 30+ выстрелов.

