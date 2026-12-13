# GZHU 3D Campus · 广州大学大学城校区

在浏览器里沿湖走过博雅桥，或从菊苑的内院出发，穿过生活区到图书馆。项目使用 TypeScript、Three.js、WebGL 2 和 Vite。校园位置、轮廓和立面依据公开资料近似重建，全部 48 个导览点保留估算标记。距离和路线用于模型内漫游。

![图书馆、湖湾和校训塔](docs/comparison/after/scenic.jpg)

## 本地运行

本轮使用 Node.js 24、npm 和开启硬件加速的 Chrome。模型与程序材质都在本地，不需要地图密钥。首次安装后，启动 Vite 并打开[校园](http://localhost:5173/)。

```sh
npm ci
npm run dev -- --port 5173 --strictPort
```

也可使用原有的 `./bin/start.sh` 和 `./bin/stop.sh` 管理后台服务。前台启动时用 Ctrl+C 停止。生产构建使用 `npm run build`，随后用 `npm run preview` 检查终端打印的地址。部署 dist 目录即可，文档和对照照片保留在项目里。

| 入口 | 观察重点 |
| --- | --- |
| [文化长廊西侧](http://localhost:5173/?preset=culture-gallery&immersive=1) · [泳池转弯](http://localhost:5173/?preset=gallery-pool&immersive=1) · [首层](http://localhost:5173/?walk=culture-gallery&immersive=1) · [二层](http://localhost:5173/?walk=culture-gallery&level=2&immersive=1) | [长廊专项复拍与依据](docs/CULTURE_GALLERY.md)。搜索“文化长廊”可选择上下层，导航按首层生成。 |
| [一塔湖图](http://localhost:5173/?preset=one-tower-lake-lib&immersive=1) · [正面看图书馆](http://localhost:5173/?preset=south-entrance&immersive=1) | 塔冠、南入口、图书馆东翼与前场 |
| [桥侧水面](http://localhost:5173/?preset=bridge-side&immersive=1) · [从桥东步行](http://localhost:5173/?walk=boya-bridge&immersive=1) | 桥面起伏、临水亭和树木倒影 |
| [菊兰两岸](http://localhost:5173/?preset=juyuan-creek-lanyuan) · [菊苑院口](http://localhost:5173/?walk=juyuan-dorms&immersive=1) · [兰苑夜景](http://localhost:5173/?walk=lanyuan-dorms&time=night&immersive=1) | 溪流与饭堂的位置、外廊和楼梯间 |
| [全校俯瞰](http://localhost:5173/?preset=full-panorama) · [低负载模式](http://localhost:5173/?quality=low) | 校园分区、环路和外围简化程度 |
| [实拍与模型](http://localhost:5173/docs/comparison/index.html#photo/front) · [改造前后](http://localhost:5173/docs/comparison/index.html#scenic) | 9 组实拍及 33 组同机位工程截图。也可直接打开 [离线对照页](docs/comparison/index.html) |

## 操作

- 航拍模式拖动旋转，滚轮缩放。WASD 平移，Q 降低，E 升高，左 Shift 加速。可切换巡航、正交地图和预设机位。
- 点「校园导览」搜索建筑、筛选分区、选择起终点或查看小地图。点建筑、地名或搜索结果可打开资料卡，再点「第一人称前往」。地名开关和截图在底栏。
- 步行模式用 WASD 或方向键，按住 Shift 跑，空格跳，拖动环顾。眼高 1.70 m，步速 1.75 m/s，跑速 5.2 m/s。手机导览有方向键。
- 点「沉浸」、按 I 或双击场景，隐藏界面、路线和选中环。Esc 或再次双击退出。触屏沉浸步行时在左侧拖动移动，右侧拖动环顾。
- 参数 `quality` 接受 low、medium、high、ultra、cinematic，默认 high。可组合 `time=dawn|noon|dusk|night` 和 `weather=clear|overcast|rain`。导航目标用 `focus` 或 `walk` 加[登记表](docs/ASSETS.md)中的英文 ID。航拍使用 `preset`，每次选择一种起始视角。

## 维护与复测

每轮先读[项目协作规范](AGENTS.md)，在[校园区域质量台账](docs/REGION_QUALITY.md)查目标区域和相邻通路，主动检查遗漏设施及遗留问题。修改后按区记录证据、同机位复拍、第一人称体验与回归结果。台账由人工维护，`npm run geo` 只重建地理数据和模型台账。运行 `node tools/check_region_quality.mjs` 可核对区域字段、导览点归属和本地引用。

| 修改内容 | 入口与操作 |
| --- | --- |
| 位置、朝向、四苑单栋、落脚点、岸线、明暗水道 | [campusSurvey.ts](src/data/campusSurvey.ts) 使用东、南向局部米制。文化长廊中心线和上下层在 [cultureGallery.ts](src/data/cultureGallery.ts)。地名与体量在 [buildingRegistry.ts](src/data/buildingRegistry.ts)，道路在 [roadNetwork.ts](src/data/roadNetwork.ts)。改完执行 `npm run geo` 重建 public/geo 和模型台账。 |
| 独立模型 | `python3 tools/build_glb_assets.py` 仅依赖标准库，生成 6 个 GLB。旧文件名 boya_bridge.glb 对应商中过街天桥。湖上的博雅桥由 [terrainAndRoads.ts](src/environment/terrainAndRoads.ts) 生成。 |
| 建筑、材质和光照 | src/buildings 按区域组装。src/materials 生成材质，src/environment 负责地表、湖面、树木和天气。[画质参数](src/engine/quality.ts)及[批次合并](src/engine/batch.ts)在引擎目录。 |
| 漫游与导航 | [碰撞与高程](src/navigation/collisionWorld.ts)、[路径搜索](src/navigation/pathfinder.ts)、[引擎](src/engine/TwinEngine.ts)和[导览界面](src/ui/TwinHud.ts)。改桥位时同步检查桥面、两端通路和碰撞。 |

保持开发服务在 5173 端口，另开终端运行以下检查。脚本使用 playwright-core 和本机 Chrome，默认写入被 Git 忽略的 .run 目录。浏览器测试只在测试页面注入引擎访问入口。旧 tools/render_inspection_views.py 保留作存档，使用独立的旧坐标。

```sh
npm run build
npm run inspect -- .run/review
npm run verify -- .run/check
```

[审计与进度](docs/PROGRESS.md) · [实景参考库](docs/RESEARCH_SOURCES.md) · [精度和复核方法](docs/MODELING_PRECISION.md) · [模型参数台账](docs/ASSETS.md) · [截图及遗留差异](docs/VISUAL_COMPARISON.md) · [性能报告](docs/PERFORMANCE.md) · [实拍署名和许可](docs/comparison/photos/CREDITS.md)
