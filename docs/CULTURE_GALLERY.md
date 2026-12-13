# 文化长廊 · 西区专项复核

2026-12-13 查阅与复拍，改前基线为 `3f89bfe`。对应[区域质量台账](REGION_QUALITY.md)的 D09，关联 D01、D04、D06、D07、E01、E03 和 E04。

[从理科楼西侧看长廊](http://localhost:5173/?preset=culture-gallery&immersive=1) · [从泳池看转弯](http://localhost:5173/?preset=gallery-pool&immersive=1) · [首层步行](http://localhost:5173/?walk=culture-gallery&immersive=1) · [二层步行](http://localhost:5173/?walk=culture-gallery&level=2&immersive=1)

## 原因与修正

旧工程把中轴广场东侧的步道、五座独立红棚和文科区一段斜向连廊当成文化长廊。理北与工程楼之间缺少连续的双层廊道，导览也没有独立条目。旧版区域台账虽覆盖全部登记点，却没有把校图上这条狭长的设施单列核查。

本次删除错位的棚架和斜廊，中轴广场东侧步道改用位置描述，普通文科楼间短连廊单独保留。新增长廊的首层、架空步道、护栏、起伏的红色棚顶、展柱和座椅。首层可以横穿，二层由两端楼梯到达。导览可搜索“文化长廊”“风雨长廊”“信息文化长廊”或“红色长廊”，资料卡提供两层入口。导航路线按首层生成。

## 核过哪些资料

校方和媒体图像只用于判断特征，原片、影像瓦片和展板内容未打包或用作纹理。链接指向原发布者，原片拍摄日期未另行确认。

| 来源与时间 | 直接可见或有文字支持的部分 | 使用边界 |
| --- | --- | --- |
| 广州大学后勤服务处[主校园图](https://hqfwch.gzhu.edu.cn/fwzx1/xydt.htm)，制图日期待核 | 西区有标注“信息文化长廊”的弧带，沿行政西楼、理科楼、运动场地及泳池一带延伸 | 图示有年代差异，不能单独确认新楼建设后的接口 |
| 广州大学[校园风景《文化长廊》](https://www.gzhu.edu.cn/info/1025/1062.htm)，2016-10-09 发布 | 首层开敞，二层有栏杆，浅色框架间的红棚高低起伏。弧段有侧向梯段和加宽平台 | 仅据此校形。侧梯及平台缺现状定位，没有逐一复原 |
| 广州大学[本科招生网](https://zsjy.gzhu.edu.cn/info/2021/48891.htm)，2019-06-29 发布，找“理科群楼”图注 | 从泳池一带望向理科楼，红顶转向延伸。能分辨大、小两个蓝色池面及相邻球场 | 旧模型仅有大池。本次补小池并将附属用房调整至馆侧，尺寸、泳道线和用途待核 |
| [Esri Wayback 西区](https://livingatlas.arcgis.com/wayback/#mapCenter=113.3625%2C23.0437%2C18)，2026-11-18 影像版本 | 沿红色顶带核南北弧段、球场与楼群之间的关系。创新楼两侧可见接近同一轴线的顶带 | 发布版本不等于拍摄日期。屋面遮挡处看不到室内走法，未获取控制点 |
| [信息时报启用报道](https://huacheng.gz-cmc.com/pages/2021/12/03/57ad37d529f9410fb156756cafbfab14.html)，2021-12-03，黄淑仪、广大宣、[地理学院活动](https://geo.gzhu.edu.cn/info/1110/4216.htm)，2021-12-11 发布 | 利用原信息文化长廊及周边改造，首层有展区。照片可见红色包柱、浅色方砖与顶梁。资料提到入口主题雕塑 | 报道中的千米建设范围和展柱总数不可直接套用为现模型的长度与立柱数 |
| [电信学院活动](https://ece.gzhu.edu.cn/info/1069/9036.htm)，2025-04-26 活动，04-28 发布、[继续教育学院](https://cj.gzhu.edu.cn/info/1051/23567.htm)，2026-11-29 活动，12-02 发布 | 近年仍可见红色展柱、浅色柱脚、图文板、坐凳与树荫，入口有红色雕塑 | 展板为程序绘制的主题示意，未复制原文、照片、艺术作品或认定逐柱顺序 |

## 模型边界

- [中心线](../src/data/cultureGallery.ts)按校图与卫星影像中的相对关系拟合到现有场景。模型线长约 752 m，宽约 7.3 m。与公开报道的“千米”有差异，未为了凑长度而延伸。未确认两端的精确范围、支路及最新顶棚状态。
- [廊体](../src/buildings/cultureGallery.ts)按中心线扫出地面、楼板、护栏和顶棚。曲面材质近似透光效果。两端直梯、支撑间距、标牌和展位密度均为模拟参数。创新楼南北翼开口及穿楼段为保持游戏通行作的推定。实际接驳层数、楼梯位置和通行状态待核。
- 地图导出使用一条 `culture-gallery-walk` 折线和一个 `culture-gallery-poi` 理北段索引点，二者均为 `ESTIMATED`。不把长廊导出成长方形建筑，不将导览落点当实测入口。水渠交叉段按模型架空处理。
- 下一轮从行政西楼、创新楼南北面与泳池北侧分别补拍双向连续画面，逐一定位入口雕塑、加宽平台、侧梯、红色广场及展厅。核清现状后再校正曲率、柱距、棚顶透明度与支路。

## 同机位复拍

以下均为工程截图。手工参照上表照片选取方向，未做实景相机配准。相机使用 44° 垂直视场，1280 × 720，High，晴天正午。[六组相机位置和目标](comparison/culture/cameras.json)可用于复拍。

| 视角 | 改前 | 改后 | 检查点 |
| --- | --- | --- | --- |
| 理北与工程楼之间 | ![原西区](comparison/culture/before/galleryWest.jpg) | ![长廊西侧](comparison/culture/after/galleryWest.jpg) | 对应反馈截图方向。观察弧线从体育馆旁经过球场与理北 |
| 泳池上方 | ![原泳池](comparison/culture/before/galleryPool.jpg) | ![双池与红顶](comparison/culture/after/galleryPool.jpg) | 参照 2019 图，检查转弯、两个池面与馆侧空间 |
| 行政西楼一侧 | ![原南弯](comparison/culture/before/galleryBend.jpg) | ![南弯](comparison/culture/after/galleryBend.jpg) | 参照 2016 图，比较连续框架、栏杆和顶棚轮廓 |
| 理北段首层 | ![原草地](comparison/culture/before/galleryWalk.jpg) | ![首层展柱](comparison/culture/after/galleryWalk.jpg) | 参照近年活动照片，检查展柱、座椅、铺地和净空 |
| 理北段二层 | ![原空中机位](comparison/culture/before/galleryUpper.jpg) | ![上层棚顶](comparison/culture/after/galleryUpper.jpg) | 原机位悬空。首轮发现树冠进入栏内，已扩大树木避让距离 |
| 创新楼南面 | ![原实墙](comparison/culture/before/galleryPassage.jpg) | ![穿楼段示意](comparison/culture/after/galleryPassage.jpg) | 核对模型通行。实际内部结构仍缺原片 |

## 工程复核

[导览卡](comparison/culture/info.jpg) · [首层人眼](comparison/culture/walk.jpg) · [二层人眼](comparison/culture/upper.jpg) · [Low 夜雨](comparison/culture/rain.jpg) · [碰撞和路径原始结果](comparison/culture/checks.json) · [性能记录](PERFORMANCE.md)

- 运行 `npm run geo`、`npm run build`、`npm run inspect -- .run/hall/final` 和 `npm run verify -- .run/hall/check`。复拍 39 个工程机位，其中新增 6 个。检查 48 个落点、主馆到另外 47 点的可达性、原有 6 段高度采样和长廊到理北、体育馆、主馆的模型路线。全部通过，构建仍提示 Three.js 分包超过 500 kB。
- 以不超过 0.15 m 的模型步距沿中心线双向推进。首层检查两处梯背之间，二层从地面上梯、走廊道、在另一端下梯。四组采样均无串层，最大单步高度差约 0.084 m。仅核中心线，侧出口和柱边仍需逐段复核。
- 生产包在本机 Chrome 逐一打开两处航拍、首层和二层。经搜索选中“文化长廊”并从资料卡进入二层，两层分别做按键移动。6 个 GLB 均返回 HTTP 200，未见控制台错误。夜雨只核可见性，顶棚采用材质近似，灯光未做光度验证。没有做现场测绘或无标签校友盲测。
