import { gcj02ToMeters, gcj02ToWgs84, GeoCoord, WorldMeterPos } from '../gis/coordinates';

export type BuildingZone =
  | 'central_landmark'
  | 'teaching_humanities'
  | 'teaching_science'
  | 'living_dorm'
  | 'living_canteen'
  | 'commerce_service'
  | 'sports_venue'
  | 'gate_infrastructure';

/**
 * 可持续维护的五阶段建模精度等级：
 * 1: 基础轮廓 (Footprint & Massing)
 * 2: 结构还原 (Floors, Wings, Courtyards, Pilotis)
 * 3: 外观还原 (True Facade Colors, PBR Materials, Window Rhythm)
 * 4: 细节还原 (Sunshades, Balconies, Roof Equipment, Plazas, Signage, Corridors)
 * 5: 实景验证 (Cross-verified against Official GZHU Photos & GIS Coordinates)
 */
export type PrecisionStage = 1 | 2 | 3 | 4 | 5;

export const PRECISION_STAGE_LABELS: Record<PrecisionStage, string> = {
  1: 'L1 基础轮廓',
  2: 'L2 结构还原',
  3: 'L3 外观还原',
  4: 'L4 细节还原',
  5: 'L5 实景验证'
};

export type VerificationConfidence = 'VERIFIED' | 'CROSS_CHECKED' | 'ESTIMATED';

export interface BuildingRecord {
  id: string;
  code: string;
  name: string;
  shortName: string;
  englishName: string;
  zone: BuildingZone;
  zoneLabel: string;
  gcj02: GeoCoord;
  wgs84: GeoCoord;
  meterPos: WorldMeterPos;
  /** 建筑长轴旋转角（弧度，绕 +Y 轴逆时针；广大教学区主轴实测偏转约 -14° 即 S14°W-N14°E） */
  rotationY: number;
  dimensions: {
    length: number; // X 方向米数
    width: number;  // Z 方向米数
    height: number; // 总高米数
    floors: number; // 地上层数
  };
  architecture: {
    footprintType: string;
    facadeMaterial: string;
    facadeColors: string[];
    windowPattern: string;
    roofStructure: string;
    signatureFeatures: string[];
  };
  precisionStage: PrecisionStage;
  confidence: VerificationConfidence;
  sources: string[];
  estimationNotes?: string;
  description: string;
  glbAsset?: string; // 独立可编辑的 .glb 模型路径（若提供则优先异步加载并与程序化细部融合）
  priority: 1 | 2 | 3; // 1=地标级常显标签，2=主教学/生活组团，3=次级门岗/配套
  cameraViewOffset: { x: number; y: number; z: number };
  walkAnchorOffset: { x: number; z: number };
}

interface RawBuildingDef extends Omit<BuildingRecord, 'wgs84' | 'meterPos'> {}

// 教学区一塔湖图中轴朝向角（由图书馆 113.37037,23.04058 至行政东西楼对称中心 113.37050,23.03802 连线校正）
export const TEACHING_AXIS_ANGLE = 0.046;
// 博雅桥与生活区广大路放射轴角度（垂直横跨中环西路弧段，实测 +0.34 rad）
export const LIVING_AXIS_ANGLE = 0.34;

const RAW_BUILDINGS: RawBuildingDef[] = [
  // ==================== 1. 标志性核心建筑 ====================
  {
    id: 'library-main',
    code: 'LIB-01',
    name: '广州大学图书馆（主馆）',
    shortName: '图书馆',
    englishName: 'Guangzhou University Library',
    zone: 'central_landmark',
    zoneLabel: '标志性建筑',
    gcj02: { lng: 113.3703693, lat: 23.040575 },
    rotationY: TEACHING_AXIS_ANGLE,
    dimensions: { length: 116, width: 84, height: 26.8, floors: 5 },
    architecture: {
      footprintType: '中央半圆弧通高中庭 + 东西阶梯退台双翼 + 南向礼仪大台阶',
      facadeMaterial: '浅灰白花岗岩干挂石材 + 低反射灰青镀膜玻璃幕墙 + 银灰铝合金水平遮阳百叶',
      facadeColors: ['#dedad2', '#c8c3b8', '#2a414f'],
      windowPattern: '中央弧形隐框幕墙配4道水平遮阳环，两翼竖向石材肋板夹5层规整阅览长窗',
      roofStructure: '大悬挑水平飘板平屋顶 + 两侧屋顶生态绿化花园 + 中央采光天窗冠顶',
      signatureFeatures: [
        '5.6万㎡大学城最大高校图书馆',
        '直通二层主入口的24米宽花岗岩礼仪大台阶',
        '面向至善湖的半圆弧镀膜玻璃中庭与门廊高柱',
        '1F密集书库至5F建筑书库/广州文献资源中心真实5层体量'
      ]
    },
    precisionStage: 5,
    confidence: 'VERIFIED',
    sources: [
      'Google Maps POI 精确坐标 (113.3703693, 23.0405750)',
      '广州大学图书馆官网《库室分布》(102室-514室共5层，建面5.6万㎡)',
      '广州大学官网《校园风景·一塔湖图全景/图书馆》实景照片'
    ],
    description:
      '建筑面积5.6万平方米，使用面积4.94万平方米，地上5层，是广州大学城规模最大的图书馆。南临中心湖（至善湖），北接中环西路与博雅桥。',
    glbAsset: './models/library_main.glb',
    priority: 1,
    cameraViewOffset: { x: 95, y: 68, z: 125 },
    walkAnchorOffset: { x: 14, z: 68 }
  },
  {
    id: 'library-annex',
    code: 'LIB-02',
    name: '图书馆副楼（报告厅 / 校史展览厅）',
    shortName: '图书馆副楼',
    englishName: 'Library Annex & Auditorium',
    zone: 'central_landmark',
    zoneLabel: '标志性建筑',
    gcj02: { lng: 113.37082, lat: 23.04012 },
    rotationY: TEACHING_AXIS_ANGLE,
    dimensions: { length: 46, width: 34, height: 21.5, floors: 5 },
    architecture: {
      footprintType: 'L形附楼 + 二层架空连廊与主馆衔接',
      facadeMaterial: '浅暖灰石材 + 竖向条窗',
      facadeColors: ['#dbd6cc', '#324654'],
      windowPattern: '5层规整水平带形窗，5楼设大型学术报告厅高窗',
      roofStructure: '挑檐平屋顶 + 屋顶空调设备围栏',
      signatureFeatures: ['5楼大型学术报告厅', '校史展览厅', '与主馆二层连廊互通']
    },
    precisionStage: 4,
    confidence: 'VERIFIED',
    sources: [
      'Google Maps《广州大学校史展览厅》(113.37061, 23.04010)',
      '电信学院2026迎新指南《图书馆副楼5楼报告厅》、校园网305室公告'
    ],
    description:
      '紧邻图书馆主楼东南侧，共5层，设有校史展览厅、国际学术会议室（201）、网络服务中心及5楼大型报告厅。',
    priority: 3,
    cameraViewOffset: { x: 65, y: 42, z: 75 },
    walkAnchorOffset: { x: 12, z: 32 }
  },
  {
    id: 'zhishan-lake',
    code: 'LND-01',
    name: '至善湖 / 中心湖（一塔湖图核心水系 · 连合益围涌）',
    shortName: '至善湖',
    englishName: 'Zhishan Central Lake',
    zone: 'central_landmark',
    zoneLabel: '标志性建筑',
    gcj02: { lng: 113.369305, lat: 23.040908 },
    rotationY: TEACHING_AXIS_ANGLE,
    dimensions: { length: 92, width: 164, height: 4.5, floors: 1 },
    architecture: {
      footprintType: '非规则多湾有机生态湖体（东岸图书馆书香折岸 + 中腰博雅桥收窄段 + 西岸德馨亭岬角 + 北端合益围涌连通水口 + 南岸映塔湾）',
      facadeMaterial: '双层花岗岩与青石水位驳岸、近岸浅水石滩过渡带、天空反射蔚蓝/蓝绿深浅渐变水体、360°环湖透水砖碧道',
      facadeColors: ['#cfc9be', '#1b5f92', '#388bb3'],
      windowPattern: '无',
      roofStructure: '开敞生态景观湖面配亲水观景平台与石质望柱护栏',
      signatureFeatures: [
        '与校训塔、图书馆共同构成广州大学著名景观“一塔湖图”',
        '非规则自然多湾岸线北连合益围涌生态水系，告别规则圆弧示意水面',
        '博雅桥横跨湖腰东西两岸，西岸岬角紧邻德馨亭与黑天鹅栖息湾'
      ]
    },
    precisionStage: 5,
    confidence: 'VERIFIED',
    sources: [
      '广州大学官网《校园风景·中心湖/一塔湖图全景》与人民网《合益围涌流经广大教学区与中心湖相连》',
      '广州大学电信学院/管理学院官方报道《图书馆旁边的博雅桥和至善湖》《路过德馨亭，踏上博雅桥》',
      '维基共享资源《School Motto Tower & Zhishan Lake 20251018》与广大师生实景方位校准'
    ],
    description:
      '位于图书馆西侧、校训塔（钟楼）北侧、理科楼区东侧的核心景观水体，北端与合益围涌水系自然连通。湖岸呈非规则多湾收放形态，偏蓝清澈湖水映照天空、图书馆与报时塔，构成广大学子最熟悉的“一塔湖图”核心画卷。',
    priority: 1,
    cameraViewOffset: { x: -84, y: 54, z: 98 },
    walkAnchorOffset: { x: 40, z: 16 }
  },
  {
    id: 'dexin-pavilion',
    code: 'LND-04',
    name: '德馨亭（至善湖西岸博雅桥畔重檐六角景亭）',
    shortName: '德馨亭',
    englishName: 'Dexin Lakeside Pavilion',
    zone: 'central_landmark',
    zoneLabel: '标志性建筑',
    gcj02: { lng: 113.369082, lat: 23.040882 },
    rotationY: TEACHING_AXIS_ANGLE,
    dimensions: { length: 16, width: 16, height: 8.4, floors: 1 },
    architecture: {
      footprintType: '湖西岸突出石砌观景岬角 + 三级六角花岗岩须弥座 + 重檐六角攒尖古典亭 + 桥亭一体休憩平台',
      facadeMaterial: '朱红古典圆柱、青灰琉璃筒瓦飞檐翘角、柚木美人靠鹅颈坐凳、花岗岩石桌石凳',
      facadeColors: ['#82282a', '#353e47', '#cfc9be'],
      windowPattern: '四面开敞临水凭栏，重檐之间设古典镂空花格',
      roofStructure: '重檐六角攒尖飞檐瓦顶 + 鎏金宝顶 + “德馨亭”金字匾额',
      signatureFeatures: [
        '紧邻博雅桥西桥头湖岸岬角，构成“博雅桥边、德馨亭上”经典桥亭景观节点',
        '亭名取自《陋室铭》“惟吾德馨”，东望博雅桥与图书馆西翼',
        '周边设临水石桌石凳读书平台、黄蜡石景石花坛与浓荫古榕'
      ]
    },
    precisionStage: 5,
    confidence: 'VERIFIED',
    sources: [
      '广州大学本科招生网《“德馨亭”惟吾德馨，“博雅桥”宁静致远》《博雅桥边、德馨亭上》',
      '广州大学管理学院官方报道《走过红色长廊，路过德馨亭，踏上博雅桥》',
      'Wikimedia Commons《Dexin Pavilion, HEMC Campus, Guangzhou University 20251018-A/B.jpg》'
    ],
    description:
      '坐落于至善湖西岸、紧邻博雅桥西桥头的突出临水岬角之上，为古典重檐六角攒尖顶景亭，取“惟吾德馨”之意，与博雅桥共同组成至善湖核心人文景观节点。',
    priority: 1,
    cameraViewOffset: { x: 40, y: 20, z: 44 },
    walkAnchorOffset: { x: 8, z: 8 }
  },
  {
    id: 'admin-west',
    code: 'ADM-W',
    name: '行政西楼（前座 / 后座 / 竹苑教工餐厅）',
    shortName: '行政西楼',
    englishName: 'West Administration Building',
    zone: 'central_landmark',
    zoneLabel: '标志性建筑',
    gcj02: { lng: 113.3696558, lat: 23.0382159 },
    rotationY: TEACHING_AXIS_ANGLE,
    dimensions: { length: 78, width: 58, height: 24.6, floors: 6 },
    architecture: {
      footprintType: '前座+中部采光连廊+后座 H/U 复合院落（6楼前座南区与中部断开真实细节）',
      facadeMaterial: '浅灰白面砖与花岗岩基座 + 灰蓝玻璃幕墙门厅',
      facadeColors: ['#d8dadf', '#bfc5cc', '#293d4b'],
      windowPattern: '6层规整模数化办公方窗，中部跨庭院玻璃连廊（1-5层连通，6层断开）',
      roofStructure: '平屋顶 + 屋顶绿化改造层',
      signatureFeatures: [
        '前座与后座双体量院落结构',
        '一楼附设竹苑教工饭堂（晚间向学生开放）',
        '与行政东楼沿S14°W校园中轴严格对称'
      ]
    },
    precisionStage: 5,
    confidence: 'VERIFIED',
    sources: [
      'Google Maps 精确坐标 (113.3696558, 23.0382159)',
      '电信学院迎新指南《行政西前座650室（前座南面区域6楼与中部无连廊）》',
      '教务处官网《行政西楼后座207》、21财经《竹苑饭堂在行政西楼一楼》'
    ],
    description:
      '位于中轴广场西翼，地上6层，分前座与后座，承担学校核心行政与学院办公职能，一楼设有竹苑餐厅。',
    priority: 1,
    cameraViewOffset: { x: -85, y: 56, z: 88 },
    walkAnchorOffset: { x: 46, z: 18 }
  },
  {
    id: 'admin-east',
    code: 'ADM-E',
    name: '行政东楼（前座 / 后座）',
    shortName: '行政东楼',
    englishName: 'East Administration Building',
    zone: 'central_landmark',
    zoneLabel: '标志性建筑',
    gcj02: { lng: 113.371342, lat: 23.0378331 },
    rotationY: TEACHING_AXIS_ANGLE,
    dimensions: { length: 78, width: 58, height: 24.6, floors: 6 },
    architecture: {
      footprintType: '前座+中部玻璃中庭+后座院落式办公楼',
      facadeMaterial: '浅灰白外墙砖与石材干挂 + 采光玻璃顶棚 + 屋顶绿化',
      facadeColors: ['#d8dadf', '#bfc5cc', '#293d4b'],
      windowPattern: '6层办公窗列，朝向中轴广场设二层通高柱廊门厅',
      roofStructure: '挑檐平屋顶 + 屋顶生态绿化花园（官方预算披露14栋屋顶绿化之一）',
      signatureFeatures: ['中轴对称双翼', '玻璃采光中庭', '后座105教材服务点']
    },
    precisionStage: 5,
    confidence: 'VERIFIED',
    sources: [
      'Google Maps 精确坐标 (113.3713420, 23.0378331)',
      '广州市教育局预算《广州大学行政东楼等14栋楼宇屋顶绿化改造》',
      '2022部门预算《行政东西楼玻璃光棚维护》'
    ],
    description:
      '位于中轴广场东翼，地上6层，分前座与后座，与行政西楼隔中轴礼仪广场对称呼应。',
    priority: 1,
    cameraViewOffset: { x: 85, y: 56, z: 88 },
    walkAnchorOffset: { x: -46, z: 18 }
  },
  {
    id: 'motto-tower',
    code: 'LND-02',
    name: '广场校训塔（报时塔 / 广场钟楼）',
    shortName: '校训塔（钟楼）',
    englishName: 'Library West Plaza & Motto Clock Tower',
    zone: 'central_landmark',
    zoneLabel: '标志性建筑',
    gcj02: { lng: 113.36951, lat: 23.04003 },
    rotationY: TEACHING_AXIS_ANGLE,
    dimensions: { length: 52, width: 52, height: 38.5, floors: 1 },
    architecture: {
      footprintType: '圆形花岗岩叠级广场 + 四柱镂空现代主义高耸报时钟塔（毗邻图书馆西南广场与至善湖西北岸）',
      facadeMaterial: '浅米白花岗岩柱身 + 陶土红石材基座 + 深灰钢构镂空塔冠',
      facadeColors: ['#e3dfd7', '#9b5748', '#38414a'],
      windowPattern: '塔身中上部设竖向百叶采光缝与四面嵌入式发光石英钟盘',
      roofStructure: '现代平顶镂空金属方冠（非欧式尖顶）',
      signatureFeatures: ['镌刻“博学笃行 与时俱进”校训', '大学城八景“一塔湖图”之报时塔', '与至善湖、图书馆同框倒影核心地标']
    },
    precisionStage: 5,
    confidence: 'VERIFIED',
    sources: [
      '官方校园平面图序列核验（理科北楼—校训塔—理科南楼—图书馆广场西翼）',
      'Wikimedia Commons《School Motto Tower & Zhishan Lake, HEMC Campus, Guangzhou University》实景同框构图',
      '广大师生实景方位校准（图书馆西南侧、至善湖西北岸、格物路东侧广场）'
    ],
    description:
      '坐落于图书馆西南侧广场、至善湖西北岸（理科南北楼东侧格物路旁），高约38.5米，又称报时塔或广场钟楼。从至善湖东南岸德馨亭远眺，校训塔、至善湖与图书馆共同构成著名的“一塔湖图”同框盛景。',
    glbAsset: './models/motto_tower.glb',
    priority: 1,
    cameraViewOffset: { x: 76, y: 46, z: 86 },
    walkAnchorOffset: { x: 16, z: 24 }
  },
  {
    id: 'main-gate',
    code: 'GAT-01',
    name: '广州大学正门（南礼仪校门）',
    shortName: '广大正门',
    englishName: 'GZHU Ceremonial Main Gate',
    zone: 'gate_infrastructure',
    zoneLabel: '校门与交通',
    gcj02: { lng: 113.37058, lat: 23.03635 },
    rotationY: TEACHING_AXIS_ANGLE,
    dimensions: { length: 68, width: 22, height: 8.5, floors: 1 },
    architecture: {
      footprintType: '宽幅横向舒展大理石礼仪景墙 + 两侧大理石门卫室与出入口通道',
      facadeMaterial: '浅暖灰/米白天然大理石干挂 + 蚀刻书法校名题字',
      facadeColors: ['#dcd6cb', '#c5beb2', '#353b43'],
      windowPattern: '门卫亭落地玻璃观察窗',
      roofStructure: '现代极简平挑檐石材压顶',
      signatureFeatures: ['外环西路230号主礼仪入口', '面向珠江水道与滨江绿道', '横向大理石景墙']
    },
    precisionStage: 4,
    confidence: 'CROSS_CHECKED',
    sources: [
      '广州大学官网《校园风景·正门》',
      '公开新闻报道《整个校门宽20余米，两侧门卫室外墙及装饰墙均为大理石》'
    ],
    description:
      '位于外环西路230号南侧沿江大道旁，采用横向舒展的大理石景墙与现代礼仪门廊设计，正对校训塔中轴线。',
    glbAsset: './models/main_gate.glb',
    priority: 1,
    cameraViewOffset: { x: 52, y: 30, z: 72 },
    walkAnchorOffset: { x: 0, z: 22 }
  },
  {
    id: 'performing-arts',
    code: 'LND-03',
    name: '广州大学演艺中心',
    shortName: '演艺中心',
    englishName: 'Performing Arts Center',
    zone: 'central_landmark',
    zoneLabel: '标志性建筑',
    gcj02: { lng: 113.375729, lat: 23.037455 },
    rotationY: -0.18,
    dimensions: { length: 78, width: 64, height: 23.5, floors: 3 },
    architecture: {
      footprintType: '扇形观众厅 + 1000㎡高耸舞台塔 + 弧形玻璃环廊门厅',
      facadeMaterial: '钛银灰金属曲面屋面板 + 灰青镀膜玻璃幕墙 + 外圈V形结构斜柱',
      facadeColors: ['#d8dde3', '#e3dfd7', '#283e4c'],
      windowPattern: '前厅通高弧形分格玻璃幕墙',
      roofStructure: '流线型双曲金属壳体飞翼屋盖 + 后部挑高舞台机械塔楼',
      signatureFeatures: ['1000㎡专业木地板大舞台', '现代弧面金属屋盖', '外圈斜撑柱廊']
    },
    precisionStage: 5,
    confidence: 'VERIFIED',
    sources: [
      'Google Maps 精确坐标 (113.3757290, 23.0374550)',
      '广州市教育局预算《广大演艺中心专业舞台整体木地板1000平方米更换工程》',
      '广州大学官网《校园风景·演艺中心》'
    ],
    description:
      '位于教学区东南环校南路旁，紧邻文逸楼与音乐舞蹈学院，是举办大型交响音乐会、戏剧展演与典礼的艺术殿堂。',
    glbAsset: './models/performing_arts.glb',
    priority: 1,
    cameraViewOffset: { x: 75, y: 46, z: 85 },
    walkAnchorOffset: { x: -18, z: 46 }
  },
  {
    id: 'gymnasium',
    code: 'SPT-01',
    name: '何世杰体育馆（广州大学体育馆）',
    shortName: '何世杰体育馆',
    englishName: 'He Shijie Gymnasium',
    zone: 'sports_venue',
    zoneLabel: '体育综合区',
    gcj02: { lng: 113.3719759, lat: 23.044638 },
    rotationY: -0.35,
    dimensions: { length: 96, width: 76, height: 24.2, floors: 3 },
    architecture: {
      footprintType: '椭圆形架空看台基座 + 大跨度外露钢拱肋弧形金属穹顶',
      facadeMaterial: '银白铝镁锰金属屋面 + 外露深灰钢结构拱架 + 玻璃环幕 + 花岗岩二层平台',
      facadeColors: ['#dfe4ea', '#38414a', '#cfc9be'],
      windowPattern: '看台层环绕采光玻璃幕墙配竖向遮阳构件',
      roofStructure: '7道大跨度钢桁架外露拱肋跨越弧形金属屋盖',
      signatureFeatures: ['建面8195.9㎡、5130座亚运级主场馆', '二层室外大平台台阶', '开学与毕业典礼举办地']
    },
    precisionStage: 5,
    confidence: 'VERIFIED',
    sources: [
      'Google Maps 精确坐标 (113.3719759, 23.0446380)',
      '维基百科《广州大学体育馆：建面8195.9㎡，篮球馆，5130座》',
      '广州大学官网《2026级研究生开学典礼在何世杰体育馆举行》'
    ],
    description:
      '位于校区北端红棉路与环校北路交汇处，建筑面积8195.9平方米，设5130个观众席，为2010广州亚运会配套标准场馆。',
    glbAsset: './models/gymnasium.glb',
    priority: 1,
    cameraViewOffset: { x: 95, y: 58, z: 98 },
    walkAnchorOffset: { x: 0, z: 54 }
  },

  // ==================== 2. 教学区（文科楼群 + 2024新大楼） ====================
  {
    id: 'wenqing',
    code: 'TCH-WQ',
    name: '文清楼',
    shortName: '文清楼',
    englishName: 'Wenqing Humanities Building',
    zone: 'teaching_humanities',
    zoneLabel: '文科教学区',
    gcj02: { lng: 113.371828, lat: 23.038006 },
    rotationY: TEACHING_AXIS_ANGLE,
    dimensions: { length: 82, width: 52, height: 20.8, floors: 5 },
    architecture: {
      footprintType: '南北双排教室翼 + 中央内庭院 + 一层架空连廊',
      facadeMaterial: '浅米灰外墙砖 + 陶土红楼梯塔跳色 + 预制混凝土水平遮阳板',
      facadeColors: ['#dcd7cd', '#9b5748', '#c8c2b6'],
      windowPattern: '5层大开间教室采光玻璃窗，外挂岭南水平遮阳百叶',
      roofStructure: '挑檐平屋顶 + 局部屋顶绿化',
      signatureFeatures: ['一楼架空层通透采光', '4楼设教务处学籍科/考试中心', '二层文化长廊东连文新楼']
    },
    precisionStage: 5,
    confidence: 'VERIFIED',
    sources: [
      'Google Maps 精确坐标 (113.3718280, 23.0380060)',
      '广州大学教务处官网《文清楼404/405》'
    ],
    description: '位于行政东楼东侧、环校南路北侧，地上5层，是全校核心公共课教学与四六级/考研考场楼宇。',
    priority: 1,
    cameraViewOffset: { x: 68, y: 48, z: 78 },
    walkAnchorOffset: { x: 0, z: 36 }
  },
  {
    id: 'wenxin',
    code: 'TCH-WX',
    name: '文新楼',
    shortName: '文新楼',
    englishName: 'Wenxin Humanities Building',
    zone: 'teaching_humanities',
    zoneLabel: '文科教学区',
    gcj02: { lng: 113.373016, lat: 23.038007 },
    rotationY: TEACHING_AXIS_ANGLE,
    dimensions: { length: 84, width: 52, height: 20.8, floors: 5 },
    architecture: {
      footprintType: 'U形合院式多媒体教学楼 + 底层架空',
      facadeMaterial: '浅灰白瓷砖 + 陶土砖竖向体块 + 水平遮阳挑板',
      facadeColors: ['#dcd7cd', '#9b5748', '#334452'],
      windowPattern: '5层连续多媒体教室玻璃窗列',
      roofStructure: '平屋顶 + 阶梯教室局部拔高屋面',
      signatureFeatures: ['与文清楼、文俊楼通过架空文化长廊风雨无阻连通', '新闻传播与公共课核心教学楼']
    },
    precisionStage: 5,
    confidence: 'VERIFIED',
    sources: [
      'Google Maps 精确坐标 (113.3730160, 23.0380070)',
      '研招网《广州大学考点考场位置在文新楼和文清楼》'
    ],
    description: '紧邻文清楼东侧，地上5层，与文清楼、文俊西楼通过岭南特色二层风雨连廊紧密相连。',
    priority: 1,
    cameraViewOffset: { x: 68, y: 48, z: 78 },
    walkAnchorOffset: { x: 0, z: 36 }
  },
  {
    id: 'wenjun-west',
    code: 'TCH-WJW',
    name: '文俊西楼',
    shortName: '文俊西楼',
    englishName: 'Wenjun West Building',
    zone: 'teaching_humanities',
    zoneLabel: '文科教学区',
    gcj02: { lng: 113.37318, lat: 23.03878 },
    rotationY: TEACHING_AXIS_ANGLE,
    dimensions: { length: 76, width: 44, height: 20.8, floors: 5 },
    architecture: {
      footprintType: 'L形院落实验与教学综合楼',
      facadeMaterial: '浅暖灰墙砖 + 深灰铝合金窗框',
      facadeColors: ['#dbd6cc', '#9b5748'],
      windowPattern: '5层双联教室窗',
      roofStructure: '挑檐平屋顶',
      signatureFeatures: ['文科公共实验室所在地', '南连文新楼、东接文俊东楼连廊']
    },
    precisionStage: 4,
    confidence: 'CROSS_CHECKED',
    sources: [
      '广州大学实验教学中心《分布在计算机楼、电子信息楼、文俊西楼等》',
      '由文俊东楼 (113.37418, 23.03870) 与文新楼坐标几何推算对齐'
    ],
    estimationNotes: '基于文俊东楼与文新楼实测坐标及连廊拓扑推算平面轮廓，误差 < 12m。',
    description: '位于文新楼北侧、临近中环西路绿带，地上5层，承担经管与文科公共实验教学。',
    priority: 2,
    cameraViewOffset: { x: 62, y: 44, z: 70 },
    walkAnchorOffset: { x: 0, z: 30 }
  },
  {
    id: 'wenjun-east',
    code: 'TCH-WJE',
    name: '文俊东楼',
    shortName: '文俊东楼',
    englishName: 'Wenjun East Building',
    zone: 'teaching_humanities',
    zoneLabel: '文科教学区',
    gcj02: { lng: 113.3741819, lat: 23.0386952 },
    rotationY: TEACHING_AXIS_ANGLE,
    dimensions: { length: 78, width: 44, height: 20.8, floors: 5 },
    architecture: {
      footprintType: '底层通透架空 + 5层条形合院教学楼',
      facadeMaterial: '浅米灰面砖 + 陶土红端头楼梯核',
      facadeColors: ['#dcd7cd', '#9b5748'],
      windowPattern: '5层均匀开窗配水平遮阳板',
      roofStructure: '挑檐平屋顶',
      signatureFeatures: ['一楼宽敞架空层（新生军训服购置与社团活动空间）', '东邻文渊楼与中环过街天桥']
    },
    precisionStage: 5,
    confidence: 'VERIFIED',
    sources: [
      'Google Maps 精确坐标 (113.3741819, 23.0386952)',
      '电信学院迎新指南《文俊东一楼架空层》'
    ],
    description: '位于文科楼群东北侧，地上5层，一楼设有开阔的岭南架空层，紧邻通往竹苑/梅苑的过街通道。',
    priority: 2,
    cameraViewOffset: { x: 65, y: 45, z: 72 },
    walkAnchorOffset: { x: 0, z: 30 }
  },
  {
    id: 'wenyi',
    code: 'TCH-WY',
    name: '文逸楼',
    shortName: '文逸楼',
    englishName: 'Wenyi Building',
    zone: 'teaching_humanities',
    zoneLabel: '文科教学区',
    gcj02: { lng: 113.374704, lat: 23.037534 },
    rotationY: -0.18,
    dimensions: { length: 84, width: 48, height: 24.5, floors: 6 },
    architecture: {
      footprintType: '回字形内院办公与专业教学楼',
      facadeMaterial: '浅灰石材基座 + 米白面砖 + 局部玻璃幕墙',
      facadeColors: ['#dedad0', '#9b5748', '#2a3f4d'],
      windowPattern: '6层专业课室与学院办公窗列',
      roofStructure: '平屋顶 + 电梯机房',
      signatureFeatures: ['地上6层（文逸楼6楼）', '西接文新楼、东邻演艺中心']
    },
    precisionStage: 5,
    confidence: 'VERIFIED',
    sources: [
      '高德地图精确地理坐标 (113.374704, 23.037534)《文逸楼6楼》',
      '广州大学就业网《文逸楼408b》'
    ],
    description: '位于教学区东南环校南路沿线，地上6层，紧邻广州大学演艺中心。',
    priority: 1,
    cameraViewOffset: { x: 68, y: 48, z: 76 },
    walkAnchorOffset: { x: 0, z: 34 }
  },
  {
    id: 'arts-music',
    code: 'TCH-ART',
    name: '音乐舞蹈与美术艺术楼',
    shortName: '音舞艺术楼',
    englishName: 'School of Music, Dance & Fine Arts',
    zone: 'teaching_humanities',
    zoneLabel: '文科教学区',
    gcj02: { lng: 113.376123, lat: 23.037999 },
    rotationY: -0.22,
    dimensions: { length: 74, width: 46, height: 21.2, floors: 5 },
    architecture: {
      footprintType: '错层排练厅与琴房围合院落',
      facadeMaterial: '浅灰清水质感墙面 + 竖向声学遮阳百叶',
      facadeColors: ['#d8dadf', '#4b5563'],
      windowPattern: '琴房窄高竖窗与排练厅大高窗交替韵律',
      roofStructure: '折线高侧窗采光屋顶（美术画室北向天光）',
      signatureFeatures: ['北向采光画室锯齿天窗', '紧邻演艺中心东北侧']
    },
    precisionStage: 4,
    confidence: 'VERIFIED',
    sources: ['Google Maps《广州大学音乐舞蹈学院》精确坐标 (113.3761230, 23.0379990)'],
    description: '位于演艺中心东北侧环校南路与环校东路交界，设有专业琴房、舞蹈排练厅与艺术展览空间。',
    priority: 2,
    cameraViewOffset: { x: 65, y: 45, z: 72 },
    walkAnchorOffset: { x: -24, z: 32 }
  },
  {
    id: 'wenyuan',
    code: 'TCH-WYU',
    name: '文渊楼（2024新建智慧教学大楼）',
    shortName: '文渊楼',
    englishName: 'Wenyuan Smart Teaching Building',
    zone: 'teaching_humanities',
    zoneLabel: '文科教学区',
    gcj02: { lng: 113.37525, lat: 23.03915 },
    rotationY: -0.32,
    dimensions: { length: 88, width: 52, height: 29.5, floors: 7 },
    architecture: {
      footprintType: '现代双中庭退台式智慧教学综合体',
      facadeMaterial: '现代陶土红百叶幕墙 + 银灰铝板 + 超白低铁中空玻璃幕墙',
      facadeColors: ['#a35242', '#d9dde2', '#263c4a'],
      windowPattern: '7层大跨度通透落地玻璃配竖向金属遮阳翼片',
      roofStructure: '现代平屋顶光伏与空中花园退台',
      signatureFeatures: ['2024年9月投用新地标', '内设129间AI智慧教室与学术报告厅', '三创营众创空间所在地']
    },
    precisionStage: 4,
    confidence: 'ESTIMATED',
    sources: [
      '广州日报/广大官网《2024新建文渊楼、文济楼和创新大楼共95900㎡，文渊楼新增智慧课室129间》',
      '创新创业学院《在文渊楼211举办路演活动》'
    ],
    estimationNotes: '建筑面积与2024竣工参数已由官方新闻核实；具体平面坐标按教学东区新增建设用地红线估算。',
    description: '2024年9月正式投入使用的新一代智慧教学大楼，拥有129间多屏联动与自动录播智慧教室及学术报告厅。',
    priority: 1,
    cameraViewOffset: { x: 75, y: 52, z: 80 },
    walkAnchorOffset: { x: -20, z: 38 }
  },
  {
    id: 'wenji',
    code: 'TCH-WJ',
    name: '文济楼（2024新建文科创新实验大楼）',
    shortName: '文济楼',
    englishName: 'Wenji Humanities Innovation Lab',
    zone: 'teaching_humanities',
    zoneLabel: '文科教学区',
    gcj02: { lng: 113.37665, lat: 23.03895 },
    rotationY: -0.32,
    dimensions: { length: 78, width: 46, height: 29.5, floors: 7 },
    architecture: {
      footprintType: '现代L形科研实验综合体 + 二层连廊与文渊楼呼应',
      facadeMaterial: '暖灰预制混凝土挂板 + 陶土遮阳格栅 + 玻璃幕墙',
      facadeColors: ['#d4d0c8', '#9e5445', '#283d4b'],
      windowPattern: '7层模数化科研窗带',
      roofStructure: '平屋顶金属挑檐',
      signatureFeatures: ['2024年9月投用', '支撑数字法学、元宇宙人机交互等文科交叉创新平台']
    },
    precisionStage: 4,
    confidence: 'ESTIMATED',
    sources: ['广州大学2024本科招生通气会《文济楼为文科类创新实验室，2024年9月投入使用》'],
    estimationNotes: '与文渊楼同属高水平大学新增基础设施文科标段，坐标按东区规划地块估算。',
    description: '2024年9月建成投用的文科创新实验大楼，重点支撑新文科交叉科研平台与数字人文实验室建设。',
    priority: 2,
    cameraViewOffset: { x: 72, y: 50, z: 78 },
    walkAnchorOffset: { x: -18, z: 34 }
  },

  // ==================== 3. 教学科研西区（理工楼群 + 天文台 + 创新大楼） ====================
  {
    id: 'science-south',
    code: 'SCI-S',
    name: '理科南楼（理工科教学南楼）',
    shortName: '理科南楼',
    englishName: 'South Science Teaching Building',
    zone: 'teaching_science',
    zoneLabel: '理工科研区',
    gcj02: { lng: 113.36842, lat: 23.03928 },
    rotationY: TEACHING_AXIS_ANGLE,
    dimensions: { length: 90, width: 50, height: 24.4, floors: 6 },
    architecture: {
      footprintType: '双排长条合院 + 中央跨院连廊 + 底层架空柱廊',
      facadeMaterial: '冷灰白外墙面砖 + 深蓝灰钢构连廊 + 水平混凝土遮阳板',
      facadeColors: ['#d6dade', '#4a5568', '#273a47'],
      windowPattern: '6层大开间阶梯与多媒体教室窗列',
      roofStructure: '挑檐平屋顶 + 屋顶绿化',
      signatureFeatures: ['简称“理南”', '建筑规划/电信等工科院系主教学楼', '北接理科北楼架空连廊']
    },
    precisionStage: 5,
    confidence: 'CROSS_CHECKED',
    sources: [
      '广州大学基建处《理工科教学南楼2500㎡修复工程》',
      '建筑与城市规划学院《理科教学楼南楼206/213/308室》'
    ],
    description: '位于图书馆西南侧、行政西楼西北侧，地上6层，简称“理南”，是理工科公共课与专业课核心教学楼。',
    priority: 1,
    cameraViewOffset: { x: -75, y: 50, z: 80 },
    walkAnchorOffset: { x: 32, z: 34 }
  },
  {
    id: 'science-north',
    code: 'SCI-N',
    name: '理科北楼（含楼顶天文台）',
    shortName: '理科北楼',
    englishName: 'North Science Building & Observatory',
    zone: 'teaching_science',
    zoneLabel: '理工科研区',
    gcj02: { lng: 113.36825, lat: 23.04028 },
    rotationY: TEACHING_AXIS_ANGLE,
    dimensions: { length: 90, width: 48, height: 25.0, floors: 6 },
    architecture: {
      footprintType: 'H形科研教学楼 + 西端拔高天文观测塔台与银白半球天文圆顶',
      facadeMaterial: '冷灰白瓷砖 + 浅灰石材 + 银白金属天文观测穹顶',
      facadeColors: ['#d6dade', '#eef2f6', '#273a47'],
      windowPattern: '6层实验室规整开窗',
      roofStructure: '平屋顶西翼设标志性可旋转半球形天文台圆顶（广大理北高辨识度特征）',
      signatureFeatures: ['楼顶银白色半球天文台圆顶', '分析测试中心与天体物理观测点', '与理南二层连廊相通']
    },
    precisionStage: 5,
    confidence: 'CROSS_CHECKED',
    sources: [
      '广州大学本科招生网《理科教学楼群，有天文台、计算机室和实验室，简称理南和理北》',
      '广州大学分析测试中心《坐落于大学城校区理科北楼与理学实验楼》'
    ],
    description: '紧邻理科南楼北侧，地上6层，屋顶设有极具辨识度的银白色天文台观测圆顶，是广大学子熟悉的西区地标。',
    priority: 1,
    cameraViewOffset: { x: -78, y: 52, z: 82 },
    walkAnchorOffset: { x: 36, z: 32 }
  },
  {
    id: 'science-lab',
    code: 'SCI-LAB',
    name: '理学实验楼 & 建筑规划馆',
    shortName: '理学实验楼',
    englishName: 'Science Experiment & Architecture Building',
    zone: 'teaching_science',
    zoneLabel: '理工科研区',
    gcj02: { lng: 113.367171, lat: 23.040697 },
    rotationY: 0.12,
    dimensions: { length: 88, width: 52, height: 28.6, floors: 7 },
    architecture: {
      footprintType: 'U形围合实验大楼 + 7楼学术报告厅高顶',
      facadeMaterial: '浅灰预制条砖 + 竖向通风管道井百叶 + 灰青玻璃',
      facadeColors: ['#cfd5dc', '#52606d', '#243744'],
      windowPattern: '7层实验室密肋窗格',
      roofStructure: '平屋顶 + 实验室通风排风风柜阵列 + 屋顶绿化',
      signatureFeatures: ['地上7层（717/718天文学术报告厅）', '位于环校西路西侧临近西门']
    },
    precisionStage: 5,
    confidence: 'VERIFIED',
    sources: [
      'Google Maps《广州大学建筑与城市规划学院》精确坐标 (113.3671710, 23.0406970)',
      '物理与材料科学学院《理学实验楼718报告厅》'
    ],
    description: '位于环校西路沿线、西门内侧，地上7层，承载物理、光电、化学、建筑城市规划等多学科重点实验室。',
    priority: 1,
    cameraViewOffset: { x: -82, y: 54, z: 78 },
    walkAnchorOffset: { x: 38, z: 26 }
  },
  {
    id: 'electronic-info',
    code: 'SCI-EI',
    name: '电子信息楼 & 计算机楼',
    shortName: '电信与计算机楼',
    englishName: 'Electronic Info & Computer Science Complex',
    zone: 'teaching_science',
    zoneLabel: '理工科研区',
    gcj02: { lng: 113.36805, lat: 23.04145 },
    rotationY: 0.12,
    dimensions: { length: 94, width: 56, height: 24.6, floors: 6 },
    architecture: {
      footprintType: '南北双子实验楼（电子信息楼 + 计算机楼）由三层玻璃连廊桥贯通',
      facadeMaterial: '银灰金属饰面板 + 浅灰面砖 + 蓝灰玻璃幕墙',
      facadeColors: ['#d1d6dc', '#64748b', '#223645'],
      windowPattern: '6层机房与电子实验室带形窗（单层建面约3300㎡）',
      roofStructure: '平屋顶设通信实验天线杆与精密空调外机群',
      signatureFeatures: ['双楼跨街玻璃连廊', '单层3300㎡大空间实验层', '国家级/省级虚拟仿真实验平台']
    },
    precisionStage: 4,
    confidence: 'CROSS_CHECKED',
    sources: [
      '广州大学基建处《电子信息楼六层装修工程，单层建筑面积约3300平方》',
      '广州大学实验教学中心《分布在计算机楼、电子信息楼等，面积2.5万㎡》'
    ],
    description: '位于理科北楼与创新大楼之间，地上6层，由电子信息楼与计算机楼双体组成，设全校公共计算机与通信实验平台。',
    priority: 2,
    cameraViewOffset: { x: -78, y: 50, z: 76 },
    walkAnchorOffset: { x: 40, z: 20 }
  },
  {
    id: 'innovation-bldg',
    code: 'SCI-INV',
    name: '创新大楼（2024新建新工科实验巨构）',
    shortName: '创新大楼',
    englishName: 'GZHU Innovation Research Complex',
    zone: 'teaching_science',
    zoneLabel: '理工科研区',
    gcj02: { lng: 113.36885, lat: 23.04225 },
    rotationY: 0.18,
    dimensions: { length: 98, width: 58, height: 34.8, floors: 8 },
    architecture: {
      footprintType: 'A栋主楼8层高耸现代科研体块 + 裙楼智能制造重型实验室',
      facadeMaterial: '现代银白铝板幕墙 + 陶土红竖向折板百叶 + 全景超白镀膜玻璃',
      facadeColors: ['#e2e6eb', '#9e5243', '#203544'],
      windowPattern: '8层现代单元式玻璃幕墙，裙房挑高6米重型机器人实验大厅高窗',
      roofStructure: '现代平顶钢构挑檐 + 太阳能光伏阵列',
      signatureFeatures: ['地上8层、地下2层、建面35800㎡', '2024年竣工投用', '第六届师生环校跑途经新地标']
    },
    precisionStage: 5,
    confidence: 'CROSS_CHECKED',
    sources: [
      '广州大学新闻网《创新大楼A栋地上8层地下2层，总建筑面积约35800平方米，2024竣工联合验收》',
      '研究生院《第六届师生环校跑：北区田径场→工程实验楼→抗震大楼→创新大楼→理学实验楼→图书馆》'
    ],
    estimationNotes: '楼层(8F)、面积(3.58万㎡)已严格核实；位置依据官方环校跑路线顺序锚定于抗震大楼与理学实验楼/图书馆之间。',
    description:
      '2024年建成投用的新工科旗舰科研综合体，地上8层、总建面3.58万平方米，重点支撑智能机器人与高端装备制造交叉平台。',
    priority: 1,
    cameraViewOffset: { x: 85, y: 58, z: 88 },
    walkAnchorOffset: { x: 42, z: 24 }
  },
  {
    id: 'engineering-complex',
    code: 'SCI-ENG',
    name: '工程北楼 / 工程南楼 / 工程抗震研究中心',
    shortName: '工程楼与抗震中心',
    englishName: 'Civil Engineering & Seismic Research Complex',
    zone: 'teaching_science',
    zoneLabel: '理工科研区',
    gcj02: { lng: 113.36815, lat: 23.04325 },
    rotationY: 0.22,
    dimensions: { length: 108, width: 68, height: 24.5, floors: 6 },
    architecture: {
      footprintType: '工程南北双排6层科研楼 + 挑高16米大跨度结构抗震振动台实验大厅',
      facadeMaterial: '清水混凝土肌理墙面 + 工业灰钢结构排架 + 高侧采光带窗',
      facadeColors: ['#c8cdd3', '#525d68', '#283b48'],
      windowPattern: '科研楼6层规整条窗，抗震实验大厅设高侧采光带与大型工业卷闸门',
      roofStructure: '实验大厅大跨度钢桁架平顶 + 科研楼平屋顶',
      signatureFeatures: ['周福霖院士团队国际领先工程抗震振动台实验室', '风工程与工程振动研究中心（工程北楼）']
    },
    precisionStage: 4,
    confidence: 'CROSS_CHECKED',
    sources: [
      '风工程研究中心官网《广州大学工程北楼310室》',
      '研究生院环校跑公告《北区田径场→工程实验楼→抗震大楼→创新大楼》'
    ],
    description: '位于校区西北科研区、北区田径场西南侧，包含工程南楼、工程北楼及享誉全国的工程抗震研究中心大型结构实验室。',
    priority: 2,
    cameraViewOffset: { x: 88, y: 54, z: 86 },
    walkAnchorOffset: { x: 48, z: 28 }
  },

  // ==================== 4. 体育运动场地（1:1 真实 400米标准跑道尺度） ====================
  {
    id: 'north-stadium',
    code: 'SPT-02',
    name: '北区田径场（主场）与体训楼 / 游泳池',
    shortName: '北区田径场',
    englishName: 'North Athletics Stadium & Aquatics Complex',
    zone: 'sports_venue',
    zoneLabel: '体育综合区',
    gcj02: { lng: 113.37035, lat: 23.04465 },
    rotationY: -0.22,
    dimensions: { length: 186, width: 116, height: 18.5, floors: 2 },
    architecture: {
      footprintType: '1:1 国际标准400米8道塑胶田径场(178m×96m) + 5000座西看台张拉膜挑棚 + 体训楼与50m标准泳池',
      facadeMaterial: '透气型铁锈红塑胶跑道、天然草皮足球场、白色PTFE张拉膜看台顶棚',
      facadeColors: ['#9e473b', '#3e6e40', '#eef2f6'],
      windowPattern: '看台下方体训楼器材室与办公室带形窗',
      roofStructure: '流线型钢索张拉膜悬挑看台雨棚 + 四角22米高杆照明灯塔',
      signatureFeatures: ['1:1真实178米长标准400米跑道', '5000座看台（军训动员大会主场）', '毗邻50米标准北区室外游泳池']
    },
    precisionStage: 5,
    confidence: 'CROSS_CHECKED',
    sources: [
      '维基百科《广州大学体育场：建面10000㎡，5000座》',
      '体育学院《北区游泳池开放通知》《体训楼2楼综合办》',
      '电信学院迎新指南《新生开学典礼暨军训动员大会：北区田径场主场》'
    ],
    description: '紧邻何世杰体育馆西侧，拥有1:1真实尺度的400米标准塑胶跑道、天然草皮足球场、5000座膜结构看台及北区50米标准泳池。',
    priority: 1,
    cameraViewOffset: { x: 115, y: 78, z: 125 },
    walkAnchorOffset: { x: 56, z: 62 }
  },
  {
    id: 'sports-courts',
    code: 'SPT-03',
    name: '北区连片篮球场与网球场群',
    shortName: '室外球场群',
    englishName: 'Outdoor Basketball & Tennis Courts',
    zone: 'sports_venue',
    zoneLabel: '体育综合区',
    gcj02: { lng: 113.37125, lat: 23.04345 },
    rotationY: -0.22,
    dimensions: { length: 112, width: 68, height: 10.5, floors: 1 },
    architecture: {
      footprintType: '8片标准丙烯酸篮球场 + 4片围网网球场矩阵',
      facadeMaterial: '硅PU蓝绿双色球场面层 + 墨绿包塑球场围网 + 夜场LED高杆灯',
      facadeColors: ['#365b6d', '#3d6b58', '#e2e8f0'],
      windowPattern: '无',
      roofStructure: '露天球场配高杆照明',
      signatureFeatures: ['8片连排标准篮球场', '包塑防风围网与篮球架细节', '连接体育馆与生活区通道']
    },
    precisionStage: 4,
    confidence: 'CROSS_CHECKED',
    sources: ['体育学院《大学城校区体育场馆课外开放管理方案》'],
    description: '位于何世杰体育馆与中环西路之间，成片排布标准篮球场、网球场与排球场，夜间球场灯火通明。',
    priority: 2,
    cameraViewOffset: { x: 75, y: 52, z: 75 },
    walkAnchorOffset: { x: 35, z: 40 }
  },

  // ==================== 5. 景观与交通桥梁地标：博雅桥、商中天桥 & 校门 ====================
  {
    id: 'boya-bridge',
    code: 'LND-05',
    name: '博雅桥（跨至善湖东西两岸核心景观桥）',
    shortName: '博雅桥',
    englishName: 'Boya Lake Bridge',
    zone: 'central_landmark',
    zoneLabel: '标志性建筑',
    gcj02: { lng: 113.369382, lat: 23.040762 },
    rotationY: 0.04,
    dimensions: { length: 58, width: 9.0, height: 4.2, floors: 1 },
    architecture: {
      footprintType: '横跨至善湖中腰收窄段的五跨微拱景观梁桥 + 桥心两侧外挑凭栏观景台 + 东西花岗岩桥头广场',
      facadeMaterial: '花岗岩分水桥墩 + 50条横向密排主梁肋架 + 石材镶边柚木桥面 + 雕花石质望柱栏杆与古典桥灯',
      facadeColors: ['#cfc9be', '#78563a', '#353e47'],
      windowPattern: '无',
      roofStructure: '开敞微拱景观步桥配桥头题名石碑',
      signatureFeatures: [
        '连接图书馆西岸书香广场与理科楼区东岸（西桥头紧邻德馨亭）',
        '还原广大后勤处披露“博雅桥50条主梁”真实密肋横梁构造',
        '桥心设双侧观景平台，凭栏可赏黑天鹅与“一塔湖图”全景'
      ]
    },
    precisionStage: 5,
    confidence: 'VERIFIED',
    sources: [
      '广州大学后勤服务处《博雅桥50条主梁更换和桥梁加固》官方工程记录',
      '广州大学本科招生网/管理学院《博雅桥从图书馆西岸通向理科楼区》《路过德馨亭，踏上博雅桥》',
      'Wikimedia Commons《Boya Bridge, HEMC Campus, Guangzhou University 20251018.jpg》'
    ],
    description:
      '横跨至善湖（中心湖）东西两岸的核心人文景观桥，东起图书馆西岸滨水广场，西抵德馨亭与格物路理科楼区。全桥采用五跨微拱花岗岩墩与50条主梁密肋构造，是广大学子往返图书馆与理科群楼、驻足赏湖的标志性节点。',
    priority: 1,
    cameraViewOffset: { x: 26, y: 24, z: 48 },
    walkAnchorOffset: { x: 28, z: 2 }
  },
  {
    id: 'zhonghuan-overpass',
    code: 'INF-ZH',
    name: '中环西路人行天桥（图书馆—广大商中过街天桥）',
    shortName: '商中过街天桥',
    englishName: 'Middle Ring Commercial Overpass',
    zone: 'gate_infrastructure',
    zoneLabel: '校门与交通',
    gcj02: { lng: 113.37135, lat: 23.04088 },
    rotationY: -0.45,
    dimensions: { length: 48, width: 12, height: 8.6, floors: 1 },
    architecture: {
      footprintType: '跨越双向八车道中环西路的46米大跨度钢箱梁景观天桥 + 两侧折跑引桥梯道与桥头集散广场',
      facadeMaterial: '银白氟碳喷涂钢箱梁 + 夹胶玻璃护栏 + 弧形遮阳顶棚 + 广州特色紫红簕杜鹃空中花廊',
      facadeColors: ['#e2e6ec', '#475569', '#b52663'],
      windowPattern: '两侧通透安全玻璃栏板配外挂三角梅花箱',
      roofStructure: '轻盈弧形铝板遮阳避雨廊顶',
      signatureFeatures: ['连接图书馆东北步道与广大商业中心南广场的跨街咽喉', '两侧盛放广州标志性紫红簕杜鹃花带']
    },
    precisionStage: 5,
    confidence: 'VERIFIED',
    sources: [
      'Google Maps 图书馆 (113.37037, 23.04058) 至广大商业中心 (113.37245, 23.04093) 跨中环西路天桥测绘',
      '广州天桥立体绿化《簕杜鹃紫红空中花廊》实景特征'
    ],
    description: '横跨34米宽双向八车道大学城中环西路，南接图书馆东北集散广场，北落广大商业中心南门广场，是连接教学区与生活商业区的核心跨街通道。',
    glbAsset: './models/boya_bridge.glb',
    priority: 2,
    cameraViewOffset: { x: 48, y: 28, z: 54 },
    walkAnchorOffset: { x: -18, z: 16 }
  },
  {
    id: 'east-zhonghuan-overpass',
    code: 'INF-EZH',
    name: '中环西路东侧人行天桥（文俊楼—竹苑学2门钢桁架天桥）',
    shortName: '学2门过街天桥',
    englishName: 'East Middle Ring Truss Overpass',
    zone: 'gate_infrastructure',
    zoneLabel: '校门与交通',
    gcj02: { lng: 113.37406, lat: 23.04016 },
    rotationY: -0.14,
    dimensions: { length: 46, width: 10, height: 9.2, floors: 1 },
    architecture: {
      footprintType: '下承式蓝色钢拱桁架跨街天桥（区别于商中钢箱梁天桥） + 双侧折跑引梯 + 学2门集散小广场',
      facadeMaterial: '蓝灰钢拱桁架结构 + 防滑花岗岩桥面 + 夹胶玻璃护栏 + 紫红簕杜鹃花箱',
      facadeColors: ['#3b546d', '#dfe5ec', '#b52663'],
      windowPattern: '通透玻璃护栏配跨街钢桁架斜腹杆',
      roofStructure: '半透明阳光板遮雨拱顶',
      signatureFeatures: ['连接竹苑学2门（工行门）与文俊东楼/文渊楼教学区', '采用独立下承式弧形钢桁架构造，与商中天桥明显区分']
    },
    precisionStage: 5,
    confidence: 'CROSS_CHECKED',
    sources: [
      'Google Maps 中环西路东段过街天桥位置与电信学院迎新指南《学2门（工行门）近竹苑与文科楼》'
    ],
    description: '横跨中环西路东段，北接竹苑南侧学2门（工行门），南达文俊东楼架空层与2024新建文渊楼，是竹苑与梅苑学子前往文科教学区的高频跨街天桥。',
    priority: 2,
    cameraViewOffset: { x: 48, y: 28, z: 52 },
    walkAnchorOffset: { x: -4, z: -22 }
  },
  {
    id: 'heyiwei-stream',
    code: 'WTR-HYW',
    name: '合益围涌（明涌菊兰溪段 + 广大路/商中北地下暗涵段 + 连湖入江1390m水系）',
    shortName: '合益围涌（菊兰溪）',
    englishName: 'Heyiwei Ecological Campus Stream',
    zone: 'central_landmark',
    zoneLabel: '标志性建筑',
    gcj02: { lng: 113.37412, lat: 23.04303 },
    rotationY: 0.25,
    dimensions: { length: 240, width: 12, height: 2.5, floors: 1 },
    architecture: {
      footprintType: '全长1390米“明涌+地下暗涵”复合生态水系（上游明涌穿行于菊二宿舍/菊苑饭堂东后方与兰苑之间，于菊苑饭堂东南转入广大路/商中北/中环西路地下箱涵，再于至善湖北湾出水连湖并西入珠江）',
      facadeMaterial: '明涌段阶梯青石与花岗岩生态护岸、鹅卵石浅滩、清澈蔚蓝溪水与红砖碧道；暗涵段上方优先完整呈现广大路深灰沥青车行道、雨水篦与市政暗涵井盖',
      facadeColors: ['#2376a8', '#358ca6', '#cfc9be'],
      windowPattern: '无',
      roofStructure: '明涌段配菊兰步桥与跨路平顺石栏涵桥；商中北至红棉路暗涵段地面100%优先展示广大路路面',
      signatureFeatures: [
        '精准还原广大学子记忆：菊二宿舍与菊苑饭堂东侧后方为明涌小溪（对岸为兰苑），而菊苑饭堂南至广大商业中心北侧地面为连续广大路车行道（河涌在路面下方走暗涵）',
        '严格对应广州日报/央广网《合益围涌通过暗涵和明涌流经广大生活区和教学区，与中心湖相连，全长1390米》官方水务记载',
        '在菊苑饭堂东南设石砌入地暗涵洞口与拦污铁栅，并在全校所有道路跨越水系处严格执行“路面绝对优先展示在外层”'
      ]
    },
    precisionStage: 5,
    confidence: 'VERIFIED',
    sources: [
      '广州日报/大洋网《大学城河涌通过暗涵和明涌流经》及央广网《合益围涌东起星光下道广大生活区，西至珠江沥滘水道，全长1390米》',
      '人民网《合益围涌流经大学城广州大学生活区和教学区，与广大中心湖相连，最后流入珠江》',
      '羊城晚报《流经广州大学大学城校区的合益围涌正以清澈的涌水和两岸绿植提升着该校环境》及校友一手路面/暗涵空间校准'
    ],
    description: '广州大学城自然河涌之一，全长1390米，采用“明涌+地下暗涵”结合形态：上游明涌（菊兰溪）蜿蜒穿行于菊苑（菊二宿舍、菊苑饭堂后方）与兰苑之间；至菊苑饭堂东南入涵口转入地下箱涵，沿广大商业中心北侧的广大路及中环西路下方暗渠敷设（地面完整呈现连续广大路）；随后于至善湖北湾暗涵口涌出汇入中心湖，再向西入珠江。',
    priority: 1,
    cameraViewOffset: { x: -36, y: 42, z: 68 },
    walkAnchorOffset: { x: -11, z: -2 }
  },
  {
    id: 'julan-bridge',
    code: 'INF-JLB',
    name: '菊兰步桥（菊二宿舍/菊苑饭堂—兰苑1栋跨溪拱桥）',
    shortName: '菊兰步桥',
    englishName: 'Julan Creek Footbridge',
    zone: 'gate_infrastructure',
    zoneLabel: '校门与交通',
    gcj02: { lng: 113.374154, lat: 23.042995 },
    rotationY: 0.16,
    dimensions: { length: 22, width: 5.4, height: 3.4, floors: 1 },
    architecture: {
      footprintType: '单孔微拱青石与柚木踏面跨溪人行景观小桥 + 东西两岸亲水石阶桥头小广场',
      facadeMaterial: '花岗岩拱券桥身 + 防滑柚木桥面板 + 石质望柱护栏 + 暖光庭院桥头灯',
      facadeColors: ['#cfc9be', '#725136', '#333c46'],
      windowPattern: '无',
      roofStructure: '开敞微拱步桥',
      signatureFeatures: ['直接连接西岸菊苑2栋（菊二）/菊苑饭堂与东岸兰苑1栋（7-11便利店）', '凭栏可俯瞰合益围涌清澈溪水与两岸浓荫细叶榕']
    },
    precisionStage: 4,
    confidence: 'CROSS_CHECKED',
    sources: [
      '广大校友生活区记忆校准（菊二与菊苑饭堂后方小溪跨向兰苑通道）与合益围涌碧道整治报道'
    ],
    description: '横跨菊苑与兰苑之间合益围涌（菊兰溪）的校园人行拱桥，西接菊二宿舍后方临溪水泥道与菊苑饭堂，东达兰苑1栋（首层7-11便利店）与菊兰中街。',
    priority: 2,
    cameraViewOffset: { x: -24, y: 20, z: 38 },
    walkAnchorOffset: { x: -11, z: 0 }
  },
  {
    id: 'xue4-gate',
    code: 'GAT-X4',
    name: '学4门 / 学四门（红棉东门 · 邻近菊苑与研究生宿舍区）',
    shortName: '学4门（红棉东门）',
    englishName: 'Xue-4 Gate (Hongmian East Gate)',
    zone: 'gate_infrastructure',
    zoneLabel: '校门与交通',
    gcj02: { lng: 113.37214, lat: 23.04382 },
    rotationY: -1.52,
    dimensions: { length: 24, width: 10, height: 6.2, floors: 1 },
    architecture: {
      footprintType: '生活区标准双铭牌次校门（“学4门 / 红棉东门”花岗岩校名墙 + 人脸识别闸机雨棚 + 安保岗亭）',
      facadeMaterial: '浅暖灰花岗岩景墙 + 陶土红基座 + 氟碳深灰钢构挑檐雨棚',
      facadeColors: ['#d6d1c7', '#9b5748', '#38414a'],
      windowPattern: '门卫室通透观察玻璃窗',
      roofStructure: '现代平顶钢铝悬挑雨棚',
      signatureFeatures: [
        '官方核实生活区次校门规范命名为“学4门”（双牌保留俗称“红棉东门”），与路西“教4门（红棉西门）”隔红棉路相望',
        '紧邻红棉路【广大站】公交港湾，入内北通菊北研究生公寓区（B21–B23），南达菊苑1–5栋'
      ]
    },
    precisionStage: 5,
    confidence: 'VERIFIED',
    sources: [
      '广州大学校友会/团委2025官方推文《城轨新站已开通！附校门规范命名：学4门（红棉东门），邻近菊苑，对应公交广大站》',
      '广州大学保卫处《治安工作简报（第29期）》与Google Maps【广大站】坐标核验'
    ],
    description: '位于生活区西北侧红棉路东侧，官方规范名称为“学4门”（俗称“红棉东门”），门外即大学城公交【广大站】且正对教学区教4门，门内紧邻菊苑与菊北研究生宿舍组团。',
    priority: 2,
    cameraViewOffset: { x: -38, y: 24, z: 36 },
    walkAnchorOffset: { x: 8, z: 0 }
  },
  {
    id: 'west-gate',
    code: 'GAT-02',
    name: '广州大学西门（外环西路门）',
    shortName: '西门',
    englishName: 'West Campus Gate',
    zone: 'gate_infrastructure',
    zoneLabel: '校门与交通',
    gcj02: { lng: 113.366088, lat: 23.040226 },
    rotationY: 0.15,
    dimensions: { length: 34, width: 14, height: 6.8, floors: 1 },
    architecture: {
      footprintType: '现代石材门岗亭 + 人车分流道闸 + 校名石墙',
      facadeMaterial: '浅灰花岗岩 + 钢构雨棚',
      facadeColors: ['#d6d1c7', '#38414a'],
      windowPattern: '门岗落地玻璃窗',
      roofStructure: '悬挑平顶钢石雨棚',
      signatureFeatures: ['临近理学实验楼与珠江外环西路绿道']
    },
    precisionStage: 4,
    confidence: 'VERIFIED',
    sources: ['高德地图《广州大学大学城校区(西门)》精确坐标 (113.366088, 23.040226)'],
    description: '位于外环西路西侧滨江段，紧邻理学实验楼与建筑规划学院，出校门即是珠江江畔绿道。',
    priority: 2,
    cameraViewOffset: { x: -45, y: 26, z: 48 },
    walkAnchorOffset: { x: 18, z: 0 }
  },
  {
    id: 'south1-gate',
    code: 'GAT-03',
    name: '南1门 / 东侧校门（环校东路门）',
    shortName: '南1门（东门）',
    englishName: 'South-1 / East Ring Gate',
    zone: 'gate_infrastructure',
    zoneLabel: '校门与交通',
    gcj02: { lng: 113.378529, lat: 23.039297 },
    rotationY: -0.45,
    dimensions: { length: 32, width: 12, height: 6.5, floors: 1 },
    architecture: {
      footprintType: '环校东路车辆与行人门岗',
      facadeMaterial: '花岗岩景墙 + 深灰钢结构雨棚',
      facadeColors: ['#d6d1c7', '#38414a'],
      windowPattern: '安保亭玻璃窗',
      roofStructure: '平顶悬挑雨棚',
      signatureFeatures: ['连接环校东路、演艺中心与梅苑学1门生活区']
    },
    precisionStage: 4,
    confidence: 'VERIFIED',
    sources: ['Google Maps《广州大学(南1门)》精确坐标 (113.3785290, 23.0392970)'],
    description: '位于校区东端环校东路与中环西路交汇处，毗邻音舞艺术楼与梅苑生活区学1门（梅苑东门）。',
    priority: 3,
    cameraViewOffset: { x: 45, y: 26, z: 45 },
    walkAnchorOffset: { x: -18, z: 10 }
  },

  // ==================== 6. 生活区（广大商中 + 梅/兰/竹/菊四大本科苑区 + 学4门菊北研宿 & 榕轩公寓 + 四大食堂 + 双驿站 + 门诊部） ====================
  {
    id: 'commercial-center',
    code: 'COM-01',
    name: '广大商业中心（广大商中 · 邻学3门）',
    shortName: '广大商业中心',
    englishName: 'GZHU Commercial Center',
    zone: 'commerce_service',
    zoneLabel: '商业与服务',
    gcj02: { lng: 113.37262, lat: 23.04138 },
    rotationY: LIVING_AXIS_ANGLE,
    dimensions: { length: 128, width: 92, height: 16.5, floors: 3 },
    architecture: {
      footprintType: '多街区退台围合式商业步行街 + 街角弧形玻璃转角楼（KFC首层） + 中央露天休闲内广场',
      facadeMaterial: '暖米黄与陶土砖骑楼立面 + 首层连续发光餐饮商铺橱窗 + 二三层玻璃幕墙',
      facadeColors: ['#e2dcd0', '#9b5748', '#2a3e4c'],
      windowPattern: '首层高4.5米通透商铺落地橱窗，二三层美食中心与影院带形幕墙',
      roofStructure: '错落平屋顶 + 中庭采光钢构天棚',
      signatureFeatures: [
        '广州大学城两大核心商业体之一（北临广大路连续沥青主干道，河涌于路下走暗涵）',
        '西接学3门（商中门）与中环西路商中过街天桥南广场',
        '首层A1028肯德基、超市、美食中心与奶茶夜宵一条街'
      ]
    },
    precisionStage: 5,
    confidence: 'VERIFIED',
    sources: [
      'Google Maps 南入口 (113.3724467, 23.0409334) 与高德地图北侧 (113.372703, 23.041679)',
      '高德地图《肯德基大学城餐厅：广大生活区商业中心首层A1028》',
      '维基百科《广州大学城大型商业中心主要有广州大学商业中心》'
    ],
    description:
      '坐落于中环西路东北侧、广大路与红棉路交汇处（紧邻学3门/商中门），北侧为连续畅通的大学城广大路车行主干道，全街区采用暖米黄砂岩步行街铺装，集美食中心、品牌餐饮、超市、影院与生活服务于一体。',
    priority: 1,
    cameraViewOffset: { x: 92, y: 58, z: 95 },
    walkAnchorOffset: { x: -35, z: 42 }
  },
  {
    id: 'juyuan-dorms',
    code: 'DRM-JY',
    name: '菊苑学生宿舍区（菊苑1–5栋 / B16–B20 错落合院组团）',
    shortName: '菊苑宿舍区',
    englishName: 'Juyuan Student Dormitories (Bldgs 1-5)',
    zone: 'living_dorm',
    zoneLabel: '学生生活区',
    gcj02: { lng: 113.37306, lat: 23.04326 },
    rotationY: 0.18,
    dimensions: { length: 158, width: 118, height: 21.8, floors: 6 },
    architecture: {
      footprintType: '5座6层1:1真实U型三翼围合合院公寓（东翼菊二/菊五南北对望、中翼菊一/菊三南北对望、西翼菊四东向围合社区花园与宿区羽毛球场，楼间距23–25米）',
      facadeMaterial: '浅灰白竖贴条形瓷砖墙面 + 白色平滑梁底封板带 + 五横杆抛光不锈钢圆管内廊栏杆',
      facadeColors: ['#e2e5e8', '#f4f6f8', '#c0c7ce'],
      windowPattern: '内院环绕开放式不锈钢栏杆走廊、内退白门配方形亮子高窗与绿色安全出口灯牌，外立面设独立生活阳台与空调机位',
      roofStructure: '浅灰水泥防水隔热平屋面 + 金属防雷矮栏 + 不锈钢保温热水箱、太阳能集热板与通信桅杆',
      signatureFeatures: [
        '严格依据2025招标公告核实为菊苑1–5栋（B16–B20）共5栋本科宿舍，彻底修正旧版3×2拥挤6盒阵列，顺应红棉路与菊兰溪自然偏转角排布',
        '东南栋【菊二（B17）】紧邻菊苑饭堂北侧，后方即为清澈的合益围涌（菊兰溪）与菊兰步桥，隔溪正对兰苑1栋',
        '组团内设宽敞中央拉毛水泥车行内街、南北红砖步街、西院宿区羽毛球场、晾晒架与单车停放棚'
      ]
    },
    precisionStage: 5,
    confidence: 'VERIFIED',
    sources: [
      '广州大学2025年23栋学生宿舍翻新工程招标公告《含菊苑1-5栋、梅苑1-4/7-10栋、兰苑1-5栋、竹苑1-5栋》',
      'Google Maps《广州大学菊苑1》精确坐标 (113.3730600, 23.0432510)',
      '广大学生菊二宿舍5楼实拍U型走廊照片及溪流/食堂相对方位一手校准'
    ],
    description: '位于生活区西北部学4门（红棉东门）东南侧、菊苑饭堂正北侧，由菊苑1–5栋（B16–B20）共5座6层U型合院公寓错落围合而成；其中靠近菊苑饭堂的菊二宿舍后方紧邻合益围涌（菊兰溪），经菊兰步桥直通对岸兰苑。',
    priority: 1,
    cameraViewOffset: { x: 108, y: 74, z: 112 },
    walkAnchorOffset: { x: 78, z: 24 }
  },
  {
    id: 'graduate-dorms',
    code: 'DRM-GRD',
    name: '学4门研究生宿舍区（菊北B21/B22研究生公寓 & 新建高标研宿组团）',
    shortName: '研究生宿舍区（学4门）',
    englishName: 'Xue-4 Gate Graduate Student Apartments (B21-B23)',
    zone: 'living_dorm',
    zoneLabel: '学生生活区',
    gcj02: { lng: 113.37315, lat: 23.04435 },
    rotationY: 0.14,
    dimensions: { length: 116, width: 74, height: 26.8, floors: 8 },
    architecture: {
      footprintType: '学4门内北侧独立研究生生活院落（含6层B21研究生公寓/原招待所、7层B22“五室一站”研究生楼及8层新建2/4人间高标电梯研宿 + 研途木廊读书庭院）',
      facadeMaterial: '暖米白细条砖与浅陶土红竖向分格立面 + 深灰铝合金断桥窗与独立阳台玻璃栏板（与本科6层冷灰白U型宿舍形成清晰代际与功能区分）',
      facadeColors: ['#e6e2da', '#9c5647', '#354856'],
      windowPattern: '2人间/4人间研究生套间规整采光窗带，外设整齐空调百叶机位与独立阳台，首层设研究生学术交流厅与党团工作站',
      roofStructure: '浅灰水泥防水平屋顶 + 集中空气能热泵机组与太阳能光伏板',
      signatureFeatures: [
        '多源官方核实：紧邻学4门（红棉东门）与菊苑北侧，包含公管学院研招通知记载的“菊苑B21栋招待所（现住研究生）”及物科院披露的“B22五室一站”研究生社区',
        '东邻生活区北快递驿站与菊兰北路，西接何世杰体育馆与学4门（广大站公交口），闹中取静',
        '院落中央专设“研途静思木廊”、电动单车/自行车遮阳棚与独立门禁庭院'
      ]
    },
    precisionStage: 4,
    confidence: 'CROSS_CHECKED',
    sources: [
      '广州大学公管学院研招复试公告《大学城校区菊苑B21栋招待所》与羊城晚报《她所住的B21栋住着研究生，此前是招待所》',
      '物理与材料科学学院官网《B22五室一站学生社区》及中新网2024报道《新建学生宿舍以4人间和2人间为主》',
      '校门命名公告《学4门（红棉东门）邻近菊苑，对应广大站》及校友学4门研宿记忆核实'
    ],
    estimationNotes: 'B21/B22研究生住宿属性与学4门毗邻关系已由多份官方通知交叉证实；具体三栋合院排布依据菊兰北路北侧地块红线保守建模。',
    description: '位于生活区西北角学4门（红棉东门）内北侧、菊兰北路以北，紧邻菊苑与何世杰体育馆，由B21研究生公寓（原招待所）、B22研究生社区楼及新建高标电梯研宿围合而成，环境安静整洁。',
    priority: 1,
    cameraViewOffset: { x: 86, y: 58, z: 92 },
    walkAnchorOffset: { x: -16, z: 42 }
  },
  {
    id: 'juyuan-canteen',
    code: 'CAN-JY',
    name: '菊苑饭堂',
    shortName: '菊苑饭堂',
    englishName: 'Juyuan Dining Hall',
    zone: 'living_canteen',
    zoneLabel: '食堂餐饮',
    gcj02: { lng: 113.3735633, lat: 23.0426048 },
    rotationY: LIVING_AXIS_ANGLE,
    dimensions: { length: 58, width: 38, height: 15.2, floors: 3 },
    architecture: {
      footprintType: '三层通透餐饮综合楼 + 前导入口雨棚广场',
      facadeMaterial: '浅米白石材框架 + 陶土红竖向遮阳格栅 + 大面积采光玻璃窗',
      facadeColors: ['#e0dbd0', '#9b5748', '#2a3f4d'],
      windowPattern: '1-3层大开间明亮落地就餐窗',
      roofStructure: '平屋顶 + 排油烟净化机组围挡',
      signatureFeatures: ['原盅药膳炖汤闻名', '三楼特色清真/新疆风味餐厅', '东后方临菊兰溪明涌，东南侧即为河涌转入广大路地下暗涵洞口']
    },
    precisionStage: 5,
    confidence: 'VERIFIED',
    sources: [
      'Google Maps《菊苑餐厅》精确坐标 (113.3735633, 23.0426048)',
      '21财经/公管学院迎新指南《菊苑饭堂临近商业区，原盅药膳炖品与3楼风味餐厅出名》'
    ],
    description: '位于菊苑2栋（菊二）南侧、广大路北侧，共3层，东后方紧邻合益围涌明涌段，南侧正对连续畅通的大学城广大路（河涌在饭堂东南口转入路下暗涵）。',
    priority: 2,
    cameraViewOffset: { x: 64, y: 38, z: 68 },
    walkAnchorOffset: { x: 0, z: 28 }
  },
  {
    id: 'zhuyuan-dorms',
    code: 'DRM-ZY',
    name: '竹苑学生宿舍区（竹苑1–5栋 / B11–B15 合院组团）',
    shortName: '竹苑宿舍区',
    englishName: 'Zhuyuan Student Dormitories (Bldgs 1-5)',
    zone: 'living_dorm',
    zoneLabel: '学生生活区',
    gcj02: { lng: 113.37442, lat: 23.04104 },
    rotationY: -0.08,
    dimensions: { length: 156, width: 112, height: 21.8, floors: 6 },
    architecture: {
      footprintType: '北3南2共5座6层U型三翼围合内廊合院公寓（竹苑1–5栋即B11–B15，南北楼间距24米） + 首层架空层（B13五室一站/信心充电站）',
      facadeMaterial: '浅灰白竖贴条形瓷砖 + 白色梁底横带 + 五横杆不锈钢内廊护栏 + 竹青灰标识牌点缀',
      facadeColors: ['#e2e5e8', '#4a6158', '#c0c7ce'],
      windowPattern: '内侧U型环廊配方形亮子高窗与安全出口指示灯，外侧连续生活阳台，首层通透架空层',
      roofStructure: '浅灰水泥防水平屋顶 + 金属防雷栏杆 + 集中太阳能空气能热水箱组',
      signatureFeatures: [
        '2025招标核实含竹苑1–5栋（B11–B15），竹苑4栋与竹苑3栋(B13)严格对齐Google Maps实测坐标',
        '南临中环西路学2门（工行门）钢桁架过街天桥，北隔广大路衔接校医室与中快递驿站',
        '组团内贯通拉毛水泥车行支道、红砖步街与晾晒单车院落'
      ]
    },
    precisionStage: 5,
    confidence: 'VERIFIED',
    sources: [
      'Google Maps《广州大学竹苑4》(113.373923, 23.040756)、《广州大学竹苑3》(113.374740, 23.040631)',
      '广州大学2025宿舍翻新招标公告（竹苑1-5栋）与电信学院2026迎新指南《竹苑3栋(B13)，导航学2门(工行门)》'
    ],
    description: '位于生活区南侧、广大路以南至中环西路学2门（工行门）之间，由竹苑1–5栋（B11–B15）共5座6层U型合院公寓组成，过学2门天桥直达文俊东楼与文渊楼。',
    priority: 1,
    cameraViewOffset: { x: 98, y: 66, z: 102 },
    walkAnchorOffset: { x: -18, z: 56 }
  },
  {
    id: 'lanyuan-dorms',
    code: 'DRM-LY',
    name: '兰苑学生宿舍区（兰苑1–5栋 · 隔合益围涌对望菊苑）',
    shortName: '兰苑宿舍区',
    englishName: 'Lanyuan Student Dormitories (Bldgs 1-5)',
    zone: 'living_dorm',
    zoneLabel: '学生生活区',
    gcj02: { lng: 113.37552, lat: 23.04306 },
    rotationY: 0.16,
    dimensions: { length: 156, width: 116, height: 21.8, floors: 6 },
    architecture: {
      footprintType: '5座6层U型三翼围合合院学生公寓（西翼兰苑1/2栋、中翼兰苑3/4栋南北对望，东翼兰苑5栋西向合院，将原误置的榕轩迁回兰苑饭堂对面真实地块）',
      facadeMaterial: '浅灰白竖贴条形瓷砖 + 五横杆不锈钢圆管内廊栏杆 + 外立面生活阳台与晾晒架',
      facadeColors: ['#e2e5e8', '#94524a', '#c0c7ce'],
      windowPattern: 'U型合院不锈钢内廊与双拔高楼梯方塔，首层架空共享空间、兰苑1栋7-11便利店橱窗与单车停放区',
      roofStructure: '浅灰水泥防水平屋面 + 金属防雷护栏 + 保温热水箱机组',
      signatureFeatures: [
        '严格核实为兰苑1–5栋共5座U型合院楼，西临合益围涌（菊兰溪）与菊兰中街，经菊兰步桥与西岸菊二宿舍、菊苑饭堂直接连通',
        '官方商业网点核实兰苑1栋首层设有广大学子高频光顾的7-ELEVEN校园便利店（正对菊兰步桥东桥头）',
        '南接旗舰兰苑饭堂与中快递驿站，组团中央贯通水泥内街与红砖庭院步道'
      ]
    },
    precisionStage: 5,
    confidence: 'VERIFIED',
    sources: [
      '广州大学2025宿舍翻新招标公告（兰苑1-5栋）、7-11官方网点《广州大学兰苑1栋首层》',
      '兰苑餐厅精确坐标 (113.376050, 23.042379) 及校友溪流对望方位校准'
    ],
    description: '坐落于合益围涌（菊兰溪）东岸、兰苑饭堂正北侧，由兰苑1–5栋共5座6层U型合院公寓组成（兰苑1栋首层设7-11便利店），隔清澈溪水与西岸菊二宿舍相望。',
    priority: 1,
    cameraViewOffset: { x: -106, y: 68, z: 106 },
    walkAnchorOffset: { x: -76, z: 6 }
  },
  {
    id: 'rongxuan-apartments',
    code: 'DRM-RX',
    name: '榕轩公寓区（榕轩1–7栋 · 研究生与外教教工公寓小区）',
    shortName: '榕轩公寓（研宿/教工）',
    englishName: 'Rongxuan Graduate & Faculty Apartments',
    zone: 'living_dorm',
    zoneLabel: '学生生活区',
    gcj02: { lng: 113.37623, lat: 23.041539 },
    rotationY: -0.08,
    dimensions: { length: 136, width: 54, height: 21.6, floors: 6 },
    architecture: {
      footprintType: '独立围合板式住宅公寓小区（含榕轩1、4、5栋研究生公寓、榕轩6栋外教公寓及榕轩7栋教工公寓共5座6层板式住宅楼 + 临广大路小区门楼）',
      facadeMaterial: '暖杏米黄与浅陶土分色住宅外墙面砖 + 住宅式凸窗与玻璃护栏阳台 + 浅坡挑檐压顶（显著区别于本科U型内廊宿舍）',
      facadeColors: ['#e5dccd', '#a45c4c', '#3c4f5c'],
      windowPattern: '一梯多户独立套间住宅窗列与南向生活阳台，小区北门正对广大路与兰苑饭堂',
      roofStructure: '带挑檐腰线的住宅防水平屋顶 + 太阳能热水器阵列',
      signatureFeatures: [
        '三大官方信源+Google Maps精确定位：坐落于广大路南侧、正对兰苑饭堂、北邻广大路、南隔榕梅内街接梅苑',
        '学生处《退宿申请流程》明确列出“大学城校区榕轩1、榕轩4、榕轩5栋《研究生退宿申请表》”，为广大生活区另一重要研究生与教工居住组团',
        '门前广大路路肩人行道为电信迎新指南披露的新生生活用品购置点'
      ]
    },
    precisionStage: 5,
    confidence: 'VERIFIED',
    sources: [
      'Google Maps《广州大学榕轩4》精确坐标 (113.3762300, 23.0415390)',
      '广州大学学生处《广州大学学生退宿申请流程：大学城校区榕轩1、榕轩4、榕轩5栋（附研究生退宿申请表）》',
      '电信学院2026迎新指南《广大路北段（兰苑饭堂对面）榕轩小区一侧路肩人行道》及市教育局预算《广大榕轩6外教宿舍》、外语学院《榕轩7栋》'
    ],
    description: '坐落于大学城广大路南侧、正对兰苑饭堂（南邻梅苑宿舍区），包含榕轩1–7栋6层住宅式公寓楼，是广州大学研究生、外籍教师与青年教工的核心居住小区。',
    priority: 1,
    cameraViewOffset: { x: -72, y: 52, z: -76 },
    walkAnchorOffset: { x: -8, z: -28 }
  },
  {
    id: 'lanyuan-canteen',
    code: 'CAN-LY',
    name: '兰苑饭堂（广大最大旗舰食堂）',
    shortName: '兰苑饭堂',
    englishName: 'Lanyuan Main Dining Hall',
    zone: 'living_canteen',
    zoneLabel: '食堂餐饮',
    gcj02: { lng: 113.37605, lat: 23.042379 },
    rotationY: LIVING_AXIS_ANGLE,
    dimensions: { length: 72, width: 46, height: 16.4, floors: 3 },
    architecture: {
      footprintType: '大型三层现代高校餐饮中心 + 宽阔入口集散广场',
      facadeMaterial: '浅暖灰花岗岩柱廊 + 大跨度落地玻璃幕墙 + 深灰金属挑檐',
      facadeColors: ['#dfd9ce', '#3c524b', '#283d4a'],
      windowPattern: '三层通透大玻璃窗，夜间室内暖黄餐饮灯光极富烟火气',
      roofStructure: '悬挑平屋顶',
      signatureFeatures: ['广大规模最大、菜品最丰富的饭堂', '汤粉面与9大风味窗口口碑第一', '南隔广大路正对榕轩公寓区，西邻中快递驿站']
    },
    precisionStage: 5,
    confidence: 'VERIFIED',
    sources: [
      'Google Maps《兰苑餐厅》精确坐标 (113.3760500, 23.0423790)',
      '21财经《兰苑饭堂被学生称为广大最好吃的饭堂，也是最大饭堂》'
    ],
    description: '坐落于广大路北段核心位置（南隔广大路正对榕轩研究生与教工公寓小区），地上3层，是广州大学规模最大、菜式最丰富的学生食堂。',
    priority: 1,
    cameraViewOffset: { x: 68, y: 40, z: 72 },
    walkAnchorOffset: { x: -18, z: 30 }
  },
  {
    id: 'meiyuan-dorms',
    code: 'DRM-MY',
    name: '梅苑学生宿舍区（梅苑1–4/7–10栋 & 梅苑8栋旁运动场）',
    shortName: '梅苑宿舍区',
    englishName: 'Meiyuan Student Dormitories (Bldgs 1-4, 7-10)',
    zone: 'living_dorm',
    zoneLabel: '学生生活区',
    gcj02: { lng: 113.37658, lat: 23.04058 },
    rotationY: -0.08,
    dimensions: { length: 214, width: 106, height: 28.2, floors: 8 },
    architecture: {
      footprintType: '西中区6座6层经典U型合院公寓（梅苑1–4、9–10栋，含梅苑2栋学生公寓中心、梅苑9栋京东校园店、B5一卡通中心） + 东区梅苑7/8栋(B8)高层公寓 + 梅苑8栋旁社区篮球运动场',
      facadeMaterial: '浅灰白竖贴条形瓷砖（U型一期楼） + 米白与绛红现代质感墙面（东区高层楼） + 硅PU蓝绿社区运动球场',
      facadeColors: ['#e2e5e8', '#8e454b', '#365b6d'],
      windowPattern: '经典6层U型内廊合院楼与东侧8层现代高层公寓高低错落，贯通水泥内街与庭院步砖',
      roofStructure: '浅灰水泥防水平屋顶 + 太阳能与空气能集中热水机组',
      signatureFeatures: [
        '严格对照2025招标公告还原梅苑1–4、7–10栋共8栋建制，梅苑10与梅苑8号B8座精确对齐Google Maps实测坐标',
        '还原党办校办大事记记载的“梅苑8栋旁边的运动场”，以及梅苑2-108学生公寓中心、梅苑9栋一层京东店与B5一卡通中心',
        '东临环校东路梅苑饭堂与学1门（梅苑东门 / 广大公寓站），北隔榕梅内街接榕轩公寓'
      ]
    },
    precisionStage: 5,
    confidence: 'VERIFIED',
    sources: [
      'Google Maps《广州大学梅苑10》(113.375849, 23.040825)、《梅苑8号B8座》(113.377611, 23.040573)',
      '广州大学2025招标公告（梅苑1-4、7-10栋）、党办校办《2022大事记：梅苑8栋旁边的运动场》',
      '学生处《学生公寓中心（梅苑2-108室）》、京东校园店名录《梅苑9栋一层》、公管学院《B5一楼校园卡中心》'
    ],
    description: '位于生活区东南部（竹梅中街以东、榕轩公寓以南、梅苑饭堂与学1门以西），涵盖梅苑1–4、7–10栋共8座新老学生公寓及梅苑8栋旁社区运动场。',
    priority: 1,
    cameraViewOffset: { x: 118, y: 74, z: 112 },
    walkAnchorOffset: { x: -32, z: -52 }
  },
  {
    id: 'meiyuan-canteen',
    code: 'CAN-MY',
    name: '梅苑饭堂（广式糖水胜地 · 邻学1门）',
    shortName: '梅苑饭堂',
    englishName: 'Meiyuan Dining Hall',
    zone: 'living_canteen',
    zoneLabel: '食堂餐饮',
    gcj02: { lng: 113.3783501, lat: 23.0407639 },
    rotationY: -0.38,
    dimensions: { length: 58, width: 38, height: 15.2, floors: 3 },
    architecture: {
      footprintType: '三层现代岭南餐饮楼 + 临街原磨豆浆与甜品外摆廊',
      facadeMaterial: '暖白石材 + 绛红竖向遮阳百叶 + 通透暖光玻璃窗',
      facadeColors: ['#e3ddd3', '#8e454b', '#283d4a'],
      windowPattern: '1-3层明亮餐饮条窗',
      roofStructure: '挑檐平屋顶',
      signatureFeatures: ['二楼广式糖水与宵夜被誉为“糖水胜地”', '一楼现磨豆浆与老火靓汤', '位于梅苑东侧环校东路旁，南邻学1门（广大公寓站）']
    },
    precisionStage: 5,
    confidence: 'VERIFIED',
    sources: [
      'Google Maps《梅苑餐厅》精确坐标 (113.3783501, 23.0407639)',
      '21财经《梅苑饭堂二楼供应各式糖水和宵夜，被誉为糖水胜地》'
    ],
    description: '位于梅苑生活区东侧环校东路沿线（毗邻学1门与广大公寓公交站），共3层，以正宗广式糖水、老火靓汤与一楼现磨豆浆深受师生喜爱。',
    priority: 2,
    cameraViewOffset: { x: 64, y: 38, z: 68 },
    walkAnchorOffset: { x: -26, z: 18 }
  },
  {
    id: 'campus-clinic',
    code: 'SRV-CLN',
    name: '广州大学门诊部（校医室 · 2024完成加建）',
    shortName: '校医室（门诊部）',
    englishName: 'GZHU Campus Clinic & Hospital',
    zone: 'commerce_service',
    zoneLabel: '商业与服务',
    gcj02: { lng: 113.37466, lat: 23.04224 },
    rotationY: -0.06,
    dimensions: { length: 42, width: 26, height: 17.5, floors: 4 },
    architecture: {
      footprintType: '4层主门诊楼 + 2024新建连体医疗加建翼楼 + 无障碍坡道与救护车落客雨棚',
      facadeMaterial: '洁净医疗白外墙砖 + 医疗青灰腰线 + 采光玻璃连廊 + 醒目立体红十字标识',
      facadeColors: ['#eef2f5', '#3d6875', '#b83232'],
      windowPattern: '4层规整诊室与观察病房采光条窗',
      roofStructure: '平屋顶女儿墙配立体医疗红十字灯箱标志',
      signatureFeatures: ['坐落于广大路与菊兰中街交口东北角（竹苑北面、菊苑饭堂东面、兰苑南面核心医疗节点）', '2024年完成校医院加建工程', '配备无障碍通道与校园医疗救护车位']
    },
    precisionStage: 5,
    confidence: 'VERIFIED',
    sources: [
      '建筑学院2024迎新一本通《门诊部地址：竹苑靠近广大路》',
      'Google Maps《广州大学门诊部》POI 与广州日报2024报道《大学城校区校医院已完成加建》'
    ],
    description: '位于生活区广大路与菊兰中街交口东北侧（竹苑正北、菊苑饭堂东南与兰苑西南交汇处），2024年完成加建升级，为全校师生提供门诊、急诊、体检与医保服务。',
    priority: 1,
    cameraViewOffset: { x: -48, y: 36, z: 62 },
    walkAnchorOffset: { x: -4, z: 18 }
  },
  {
    id: 'parcel-stations',
    code: 'SRV-EXPN',
    name: '生活区北快递驿站（服务菊苑 & 学4门研究生宿舍区）',
    shortName: '北快递驿站',
    englishName: 'North Living Zone Parcel Hub',
    zone: 'commerce_service',
    zoneLabel: '商业与服务',
    gcj02: { lng: 113.37402, lat: 23.04408 },
    rotationY: 0.14,
    dimensions: { length: 36, width: 20, height: 6.2, floors: 1 },
    architecture: {
      footprintType: '轻钢大跨度分拣仓 + 室外遮雨扫码取件长廊 + 智能快递柜列',
      facadeMaterial: '银灰金属夹芯板 + 深蓝钢构遮雨棚 + 菜鸟/顺丰/京东自助取件柜',
      facadeColors: ['#dce1e7', '#1e4b7a', '#d99b26'],
      windowPattern: '取件窗口与高侧通风窗',
      roofStructure: '轻钢缓坡金属屋面',
      signatureFeatures: ['位于菊兰北路北侧（菊北研究生宿舍区东侧、合益围涌北桥西畔）', '与广大路中快递驿站南北分流不同快递公司包裹']
    },
    precisionStage: 4,
    confidence: 'CROSS_CHECKED',
    sources: ['电信学院2026迎新指南《快递点：生活区设中驿站、北驿站，分别存放不同快递公司的包裹》'],
    description: '位于生活区北侧菊兰北路沿线（学4门研究生宿舍区东侧、菊苑北门东北侧），主要服务菊苑、研究生宿舍区与兰苑北部学子的日常包裹寄取。',
    priority: 2,
    cameraViewOffset: { x: 42, y: 26, z: 48 },
    walkAnchorOffset: { x: 0, z: 14 }
  },
  {
    id: 'central-parcel-station',
    code: 'SRV-EXPC',
    name: '生活区中快递驿站（服务兰苑 / 竹苑 / 榕轩 / 梅苑）',
    shortName: '中快递驿站',
    englishName: 'Central Living Zone Parcel Hub',
    zone: 'commerce_service',
    zoneLabel: '商业与服务',
    gcj02: { lng: 113.37516, lat: 23.04222 },
    rotationY: -0.06,
    dimensions: { length: 34, width: 18, height: 6.0, floors: 1 },
    architecture: {
      footprintType: '模块化快递超市取件大厅 + 临街防雨等候廊 + 拆包回收台',
      facadeMaterial: '浅暖灰金属板 + 墨绿与暖黄品牌标识檐口 + 丰巢智能柜矩阵',
      facadeColors: ['#e2dfd9', '#245c48', '#d99b26'],
      windowPattern: '连续自助扫码出库通道门',
      roofStructure: '现代平挑檐轻钢顶',
      signatureFeatures: ['坐落于生活区几何中心广大路北侧（校医室与兰苑饭堂之间，南对竹苑与榕轩）', '官方迎新指南明确记载与北驿站分流存放不同快递包裹']
    },
    precisionStage: 4,
    confidence: 'CROSS_CHECKED',
    sources: ['电信学院2026迎新指南《快递点：生活区设中驿站、北驿站，分别存放不同快递公司的包裹》'],
    description: '坐落于生活区腹地大学城广大路中段（校医室东侧、兰苑饭堂西侧），辐射兰苑、竹苑、榕轩公寓与梅苑师生的快递收寄需求。',
    priority: 2,
    cameraViewOffset: { x: 38, y: 26, z: 46 },
    walkAnchorOffset: { x: 0, z: 13 }
  }
];

export const BUILDING_REGISTRY: BuildingRecord[] = RAW_BUILDINGS.map((b) => ({
  ...b,
  wgs84: gcj02ToWgs84(b.gcj02),
  meterPos: gcj02ToMeters(b.gcj02, 0)
}));

export const BUILDING_MAP = new Map<string, BuildingRecord>(
  BUILDING_REGISTRY.map((b) => [b.id, b])
);

export interface ZoneFilterOption {
  key: 'all' | BuildingZone;
  label: string;
}

export const ZONE_FILTERS: ZoneFilterOption[] = [
  { key: 'all', label: '全部区域' },
  { key: 'central_landmark', label: '核心地标' },
  { key: 'teaching_humanities', label: '文科楼群' },
  { key: 'teaching_science', label: '理工科研' },
  { key: 'living_dorm', label: '四苑与研宿' },
  { key: 'living_canteen', label: '四大饭堂' },
  { key: 'commerce_service', label: '商中与驿站' },
  { key: 'sports_venue', label: '体育场馆' },
  { key: 'gate_infrastructure', label: '校门与天桥' }
];

export interface AerialPreset {
  id: string;
  name: string;
  subtitle: string;
  camPos: { x: number; y: number; z: number };
  target: { x: number; y: number; z: number };
}

export const AERIAL_PRESETS: AerialPreset[] = [
  {
    id: 'full-panorama',
    name: '全校鸟瞰全景',
    subtitle: '从珠江南岸高空俯瞰广州大学 1:1 清晰校道网、至善湖与合益围涌全貌',
    camPos: { x: 90, y: 490, z: 860 },
    target: { x: 145, y: 0, z: 25 }
  },
  {
    id: 'one-tower-lake-lib',
    name: '一塔湖图 · 博雅德馨',
    subtitle: '蔚蓝至善湖、五跨50主梁博雅桥、重檐德馨亭、图书馆与校训塔经典同框',
    camPos: { x: -178, y: 46, z: -118 },
    target: { x: -56, y: 12, z: 16 }
  },
  {
    id: 'juyuan-creek-lanyuan',
    name: '菊苑 · 学4门研宿 · 菊兰溪',
    subtitle: '俯瞰重排后的菊苑1–5栋、学4门研究生宿舍区、菊二后方合益围涌明涌及广大路外层主干道',
    camPos: { x: 255, y: 128, z: -128 },
    target: { x: 345, y: 10, z: -295 }
  },
  {
    id: 'boya-living',
    name: '生活区全景（四苑+榕轩）',
    subtitle: '跨越中环西路，俯瞰广大商中、广大路、梅兰竹菊四苑、榕轩研宿及南北双驿站',
    camPos: { x: 465, y: 215, z: 165 },
    target: { x: 495, y: 12, z: -165 }
  },
  {
    id: 'science-observatory',
    name: '西区理工与天文台',
    subtitle: '理科南北楼天文台圆顶、2024新建8层创新大楼与北区400米标准田径场',
    camPos: { x: -460, y: 155, z: 185 },
    target: { x: -165, y: 12, z: -135 }
  }
];
