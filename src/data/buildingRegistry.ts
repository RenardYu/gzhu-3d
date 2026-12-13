import { galleryAnchor, galleryLength, galleryHalf } from './cultureGallery';
import { placements, dormPlans, bRanges } from './campusSurvey';
import { gcj02ToMeters, metersToGcj02, gcj02ToWgs84, GeoCoord, WorldMeterPos } from '../gis/coordinates';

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
  originalPoi?: GeoCoord;
  wgs84: GeoCoord;
  meterPos: WorldMeterPos;
  /** 建筑长轴旋转角（弧度，绕 +Y 轴逆时针；角度来自模型估算） */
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

interface RawBuildingDef extends Omit<BuildingRecord, 'wgs84' | 'meterPos' | 'confidence' | 'precisionStage' | 'sources'> {}

// 教学区一塔湖图中轴朝向角（由图书馆 113.37037,23.04058 至行政东西楼对称中心 113.37050,23.03802 连线校正）
export const TEACHING_AXIS_ANGLE = 0.046;
// 博雅桥与生活区广大路放射轴角度（垂直横跨中环西路弧段，旧模型参数）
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
    dimensions: { length: 144, width: 134, height: 26, floors: 5 },
    architecture: {
      footprintType: '弧背与南向凹入门厅',
      facadeMaterial: '浅灰白花岗岩干挂石材 + 低反射灰青镀膜玻璃幕墙 + 银灰铝合金水平遮阳百叶',
      facadeColors: ['#dedad2', '#c8c3b8', '#2a414f'],
      windowPattern: '玻璃分格与深窗套',
      roofStructure: "平挑檐与顶部采光带",
      signatureFeatures: ["六道石柱", "分格玻璃幕墙", "北弧外廊与屋顶天窗"]
    },
    description: "南向大台阶通往通高玻璃门厅，北侧弧形阅览区临湖，东侧翼楼围合入口广场。",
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
    dimensions: { length: 34, width: 28, height: 21.5, floors: 5 },
    architecture: {
      footprintType: "矩形附楼与连廊，连接方式待核",
      facadeMaterial: '浅暖灰石材 + 竖向条窗',
      facadeColors: ['#dbd6cc', '#324654'],
      windowPattern: '5层规整水平带形窗，5楼设大型学术报告厅高窗',
      roofStructure: '挑檐平屋顶 + 屋顶空调设备围栏',
      signatureFeatures: ['5楼大型学术报告厅', '校史展览厅', '与主馆二层连廊互通']
    },
    description: "图书馆东南侧附属空间，外轮廓、连接位置及层数需补测。",
    priority: 3,
    cameraViewOffset: { x: 65, y: 42, z: 75 },
    walkAnchorOffset: { x: 12, z: 32 }
  },
  {
    id: 'zhishan-lake',
    code: 'LND-01',
    name: "至善湖（图书馆湖区）",
    shortName: '至善湖',
    englishName: 'Zhishan Central Lake',
    zone: 'central_landmark',
    zoneLabel: '标志性建筑',
    gcj02: { lng: 113.369305, lat: 23.040908 },
    rotationY: TEACHING_AXIS_ANGLE,
    dimensions: { length: 248, width: 347, height: 0.3, floors: 1 },
    architecture: {
      footprintType: "非规则多湾岸线，东侧水湾单列",
      facadeMaterial: "蓝绿水面与浅色驳岸",
      facadeColors: ['#cfc9be', '#1b5f92', '#388bb3'],
      windowPattern: '无',
      roofStructure: '开敞生态景观湖面配亲水观景平台与石质望柱护栏',
      signatureFeatures: ["图书馆北侧湖湾", "湖心绿岛", "博雅桥与德馨亭"]
    },
    description: "图书馆西侧与北侧相连的校内湖区。中心湖也见于校方图注，暂不划分独立法定边界。",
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
    dimensions: { length: 15, width: 15, height: 10, floors: 1 },
    architecture: {
      footprintType: "圆形亲水平台与六角亭",
      facadeMaterial: "褐色木构外观与金属栏杆",
      facadeColors: ['#82282a', '#353e47', '#cfc9be'],
      windowPattern: '四面开敞临水凭栏，重檐之间设古典镂空花格',
      roofStructure: "六角重檐，屋脊与收顶估算",
      signatureFeatures: ["木质栈道", "六角攒尖", "上层镂空格栅"]
    },
    description: "博雅桥西端北侧的临水木亭，六角重檐，外接环栏平台。",
    priority: 1,
    cameraViewOffset: { x: 40, y: 20, z: 44 },
    walkAnchorOffset: { x: 8, z: 8 }
  },
  {
    id: 'admin-west',
    code: 'ADM-W',
    name: "行政西楼（前座 / 后座）",
    shortName: '行政西楼',
    englishName: 'West Administration Building',
    zone: 'central_landmark',
    zoneLabel: '标志性建筑',
    gcj02: { lng: 113.3696558, lat: 23.0382159 },
    rotationY: TEACHING_AXIS_ANGLE,
    dimensions: { length: 78, width: 58, height: 24.6, floors: 6 },
    architecture: {
      footprintType: "前后座与中部连廊",
      facadeMaterial: '浅灰白面砖与花岗岩基座 + 灰蓝玻璃幕墙门厅',
      facadeColors: ['#d8dadf', '#bfc5cc', '#293d4b'],
      windowPattern: '6层规整模数化办公方窗，中部跨庭院玻璃连廊（1-5层连通，6层断开）',
      roofStructure: '平屋顶 + 屋顶绿化改造层',
      signatureFeatures: ["前后座", "中部连廊"]
    },
    description: "中轴广场西翼办公楼。竹苑餐厅的具体楼层与营业地点待核。",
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
      roofStructure: "平挑檐与绿化示意",
      signatureFeatures: ['中轴对称双翼', '玻璃采光中庭', '后座105教材服务点']
    },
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
    dimensions: { length: 10, width: 10, height: 42, floors: 1 },
    architecture: {
      footprintType: "塔身偏侧留出深色竖带，底部接绿地",
      facadeMaterial: "浅色石材、深色金属框和玻璃",
      facadeColors: ['#e3dfd7', '#9b5748', '#38414a'],
      windowPattern: "竖向采光带和钟面",
      roofStructure: "突出的玻璃塔冠",
      signatureFeatures: ["垂直校训", "钟面刻度", "玻璃塔冠"]
    },
    description: "塔在图书馆西南、湖湾伸出的绿地上，石材塔身和玻璃顶部共同形成轮廓。",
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
      facadeMaterial: "浅色石墙与红色校名，字体用系统字近似",
      facadeColors: ['#dcd6cb', '#c5beb2', '#353b43'],
      windowPattern: '门卫亭落地玻璃观察窗',
      roofStructure: '现代极简平挑檐石材压顶',
      signatureFeatures: ['外环西路230号主礼仪入口', '面向珠江水道与滨江绿道', '横向大理石景墙']
    },
    description: "外环西路一侧的校园入口，浅色横向题名墙和红色校名。两侧岗亭待核。",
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
      signatureFeatures: ["拱形金属屋面", "入口台阶"]
    },
    description: "位于北区田径场南侧，西邻游泳池，南侧面向校内湖区。",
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
      signatureFeatures: ['一楼架空层通透采光', '4楼设教务处学籍科/考试中心', '与文新楼间连廊待核']
    },
    description: "行政东楼以东的文科教学楼，楼层及连廊范围待核。",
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
      signatureFeatures: ['与文清楼、文俊楼间连廊待核', '新闻传播与公共课核心教学楼']
    },
    description: '在文清楼东侧。与文清楼、文俊西楼间的连廊位置和连接楼层待核。',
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
    description: "文科教学区东部教学楼，平面、出入口和教室布局待核。",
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
    description: "文科教学区实验楼，具体分区及连廊待核。",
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
    description: "理科南楼以南，分段教学与实验体量，出入口待核。",
    priority: 2,
    cameraViewOffset: { x: -78, y: 50, z: 76 },
    walkAnchorOffset: { x: 40, z: 20 }
  },
  {
    id: 'innovation-bldg',
    code: 'SCI-INV',
    name: '创新大楼',
    shortName: '创新大楼',
    englishName: 'GZHU Innovation Research Complex',
    zone: 'teaching_science',
    zoneLabel: '理工科研区',
    gcj02: { lng: 113.36885, lat: 23.04225 },
    rotationY: 0.18,
    dimensions: { length: 70, width: 70, height: 34.8, floors: 8 },
    architecture: {
      footprintType: '围合院落、首层架空通道',
      facadeMaterial: '米白竖向遮阳板、灰蓝窗带，材料待核',
      facadeColors: ['#e2e6eb', '#9e5243', '#203544'],
      windowPattern: '分段竖窗与浅色层间带',
      roofStructure: '平屋面，设备待核',
      signatureFeatures: ["竖向格栅", "首层通道"]
    },
    description: "理科教学楼南北楼间，浅色立面带竖向遮阳板，首层留有通道。",
    priority: 1,
    cameraViewOffset: { x: 85, y: 58, z: 88 },
    walkAnchorOffset: { x: 42, z: 24 }
  },
  {
    id: 'culture-gallery',
    code: 'GAL',
    name: '文化长廊（党建红色文化长廊）',
    shortName: '文化长廊',
    englishName: 'Culture Gallery',
    zone: 'central_landmark',
    zoneLabel: '核心地标',
    gcj02: metersToGcj02(...galleryAnchor),
    rotationY: 0,
    dimensions: {length: Math.round(galleryLength), width: galleryHalf*2, height: 9.2, floors: 2},
    architecture: {
      footprintType: '行政西楼一侧弯向理科楼群，沿球场、泳池延至体育馆北侧',
      facadeMaterial: '浅色框架、红色展柱、金属栏杆',
      facadeColors: ['#d9d5ca','#a32232','#ca3555'],
      windowPattern: '首层开敞展廊，二层临空栏杆',
      roofStructure: '连续起伏的红色透光顶棚，创新楼段衔接待核',
      signatureFeatures: ['风雨长廊','信息文化长廊','红色长廊','双层步道','波浪形顶棚']
    },
    description: '沿理科北楼东侧的柱廊向北走，可往球场和泳池方向。两端设上层楼梯。走向、梯位与创新楼通道按模型估算，展陈作示意。',
    priority: 1,
    cameraViewOffset: { x: 82, y: 40, z: -94 },
    walkAnchorOffset: { x: 0, z: 5 }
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
    description: '位于校区西北科研区、北区田径场西南侧，包含工程南楼、工程北楼及享誉全国的工程抗震研究中心大型结构实验室。',
    priority: 2,
    cameraViewOffset: { x: 88, y: 54, z: 86 },
    walkAnchorOffset: { x: 48, z: 28 }
  },

  // ==================== 4. 体育运动场地（真实 400米标准跑道尺度） ====================
  {
    id: 'north-stadium',
    code: 'SPT-02',
    name: "北区田径场",
    shortName: '北区田径场',
    englishName: 'North Athletics Stadium & Aquatics Complex',
    zone: 'sports_venue',
    zoneLabel: '体育综合区',
    gcj02: { lng: 113.37035, lat: 23.04465 },
    rotationY: -0.22,
    dimensions: { length: 116, width: 186, height: 18.5, floors: 1 },
    architecture: {
      footprintType: "南北向直道与两端弯道，内嵌足球场",
      facadeMaterial: '透气型铁锈红塑胶跑道、天然草皮足球场、白色PTFE张拉膜看台顶棚',
      facadeColors: ['#9e473b', '#3e6e40', '#eef2f6'],
      windowPattern: '看台下方体训楼器材室与办公室带形窗',
      roofStructure: '流线型钢索张拉膜悬挑看台雨棚 + 四角22米高杆照明灯塔',
      signatureFeatures: ["塑胶跑道", "西看台", "草地球场"]
    },
    description: "位于体育馆以北，场内设足球场，西侧为看台。泳池另在体育馆西侧。",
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
    description: "北区体育设施，场地数量、改建范围与开放状态待核。",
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
    dimensions: { length: 68, width: 5.4, height: 3.6, floors: 1 },
    architecture: {
      footprintType: "微拱步桥，西端邻观景平台",
      facadeMaterial: "浅色桥腹、细横栏与木色扶手",
      facadeColors: ['#cfc9be', '#78563a', '#353e47'],
      windowPattern: '无',
      roofStructure: "露天桥面，两侧有题名",
      signatureFeatures: ["横跨校内湖面", "扶手与桥侧题名"]
    },
    description: "图书馆西侧跨湖步桥，浅色微拱梁与细金属栏杆，西端邻德馨亭。",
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
    dimensions: { length: 12, width: 46, height: 10, floors: 1 },
    architecture: {
      footprintType: "跨车道桥面与两侧错位梯道，长宽含引梯",
      facadeMaterial: "浅色梁、通透栏杆与侧边绿化",
      facadeColors: ['#e2e6ec', '#475569', '#b52663'],
      windowPattern: '两侧通透安全玻璃栏板配外挂三角梅花箱',
      roofStructure: '轻盈弧形铝板遮阳避雨廊顶',
      signatureFeatures: ["连接商中与教学区", "设弧形构件"]
    },
    description: "行人经此跨越中环西路往返教学区和生活区，与跨至善湖的博雅桥分开。",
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
    dimensions: { length: 10, width: 45, height: 9.6, floors: 1 },
    architecture: {
      footprintType: '下承式蓝色钢拱桁架跨街天桥（区别于商中钢箱梁天桥） + 双侧折跑引梯 + 学2门集散小广场',
      facadeMaterial: '蓝灰钢拱桁架结构 + 防滑花岗岩桥面 + 夹胶玻璃护栏 + 紫红簕杜鹃花箱',
      facadeColors: ['#3b546d', '#dfe5ec', '#b52663'],
      windowPattern: '通透玻璃护栏配跨街钢桁架斜腹杆',
      roofStructure: '半透明阳光板遮雨拱顶',
      signatureFeatures: ['连接竹苑学2门（工行门）与文俊东楼/文渊楼教学区', '采用独立下承式弧形钢桁架构造，与商中天桥明显区分']
    },
    description: "连接学2门方向与教学区。桥头朝向、结构及现行通路待复核。",
    priority: 2,
    cameraViewOffset: { x: 48, y: 28, z: 52 },
    walkAnchorOffset: { x: -4, z: -22 }
  },
  {
    id: 'heyiwei-stream',
    code: 'WTR-HYW',
    name: "合益围涌（菊兰段及推定水系）",
    shortName: '合益围涌（菊兰溪）',
    englishName: 'Heyiwei Ecological Campus Stream',
    zone: 'central_landmark',
    zoneLabel: '标志性建筑',
    gcj02: { lng: 113.37412, lat: 23.04303 },
    rotationY: 0.25,
    dimensions: { length: 240, width: 12, height: 2.5, floors: 1 },
    architecture: {
      footprintType: "生活区明涌与校内水系示意",
      facadeMaterial: "蓝绿色浅水、石质驳岸",
      facadeColors: ['#2376a8', '#358ca6', '#cfc9be'],
      windowPattern: '无',
      roofStructure: "局部可能入涵，具体走向待核",
      signatureFeatures: ["生活区明涌", "教学区湖湾"]
    },
    description: "合益围涌流经校园，生活区明涌在菊苑与兰苑之间。暗涵线位为示意。",
    priority: 1,
    cameraViewOffset: { x: -36, y: 42, z: 68 },
    walkAnchorOffset: { x: -11, z: -2 }
  },
  {
    id: 'julan-bridge',
    code: 'INF-JLB',
    name: '菊兰跨溪通道（待核）',
    shortName: '跨溪通道（待核）',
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
      signatureFeatures: ["模拟通行点"]
    },
    description: "校园记忆指向的跨溪通道。桥名、桥位和形制均为暂拟，未确认现状。",
    priority: 2,
    cameraViewOffset: { x: -24, y: 20, z: 38 },
    walkAnchorOffset: { x: -11, z: 0 }
  },
  {
    id: 'xue4-gate',
    code: 'GAT-X4',
    name: "学4门 / 学四门（邻菊苑）",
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
      signatureFeatures: ["红棉东门", "邻近菊苑"]
    },
    description: "校友会交通图文将学4门、广大站和菊苑列在一起。附近宿舍用途待核。",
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
    description: "教学区西侧的出入口，通往外环西路。",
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
    description: '位于校区东端环校东路与中环西路交汇处，毗邻音舞艺术楼与梅苑生活区学1门（梅苑东门）。',
    priority: 3,
    cameraViewOffset: { x: 45, y: 26, z: 45 },
    walkAnchorOffset: { x: -18, z: 10 }
  },

  // ==================== 6. 生活区（广大商中 + 梅/兰/竹/菊四大本科苑区 + 学4门周边待核宿舍 & 榕轩公寓 + 餐饮点 + 双驿站 + 门诊部） ====================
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
      signatureFeatures: ["沿街商业", "骑楼步道", "转角体块"]
    },
    description: "跨中环西路天桥连接教学区。商业街、沿路店面和转角楼均按现有资料近似表现，商户与铺号待复核。",
    priority: 1,
    cameraViewOffset: { x: 92, y: 58, z: 95 },
    walkAnchorOffset: { x: -35, z: 42 }
  },
  {
    id: 'juyuan-dorms',
    code: 'DRM-JY',
    name: "菊苑学生宿舍区",
    shortName: "菊苑宿舍",
    englishName: 'Juyuan Student Dormitories (Bldgs 1-5)',
    zone: 'living_dorm',
    zoneLabel: '学生生活区',
    gcj02: { lng: 113.37306, lat: 23.04326 },
    rotationY: 0.18,
    dimensions: { length: 158, width: 118, height: 21.8, floors: 6 },
    architecture: {
      footprintType: "5个单体，按校图和航拍估算朝向与院落开口",
      facadeMaterial: '浅灰白竖贴条形瓷砖墙面 + 白色平滑梁底封板带 + 五横杆抛光不锈钢圆管内廊栏杆',
      facadeColors: ['#e2e5e8', '#f4f6f8', '#c0c7ce'],
      windowPattern: "走廊开间、阳台与空调机位示意",
      roofStructure: "平屋面，顶层设备与晒台示意",
      signatureFeatures: ["菊苑宿舍组团"]
    },
    description: "菊苑按校图所示楼号设置，建筑细节待核。",
    priority: 1,
    cameraViewOffset: { x: 108, y: 74, z: 112 },
    walkAnchorOffset: { x: 78, z: 24 }
  },
  {
    id: 'graduate-dorms',
    code: 'DRM-GRD',
    name: "学4门周边宿舍线索（用途待核）",
    shortName: "学4门周边宿舍",
    englishName: 'Student residences near Gate 4',
    zone: 'living_dorm',
    zoneLabel: '学生生活区',
    gcj02: { lng: 113.37315, lat: 23.04435 },
    rotationY: 0.14,
    dimensions: { length: 116, width: 74, height: 26.8, floors: 8 },
    architecture: {
      footprintType: "三处示意体块，楼栋清单待核",
      facadeMaterial: "浅色外墙，开窗与颜色暂拟",
      facadeColors: ['#e6e2da', '#9c5647', '#354856'],
      windowPattern: "条窗与阳台示意，房型及配套未知",
      roofStructure: "平屋顶示意",
      signatureFeatures: ["体育区侧宿舍项目线索", "位置及使用性质待核"]
    },
    description: "体育区侧有新增学生宿舍项目。三个示意体块仅标注调查范围，无法确认研究生入住、建筑编号或项目竣工状态。",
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
      signatureFeatures: ["位置为估算"]
    },
    description: "菊二西南侧、靠近生活区主路。具体出入口及后勤通道待核。",
    priority: 2,
    cameraViewOffset: { x: 64, y: 38, z: 68 },
    walkAnchorOffset: { x: 0, z: 28 }
  },
  {
    id: 'zhuyuan-dorms',
    code: 'DRM-ZY',
    name: "竹苑学生宿舍区",
    shortName: "竹苑宿舍",
    englishName: 'Zhuyuan Student Dormitories (Bldgs 1-5)',
    zone: 'living_dorm',
    zoneLabel: '学生生活区',
    gcj02: { lng: 113.37442, lat: 23.04104 },
    rotationY: -0.08,
    dimensions: { length: 156, width: 112, height: 21.8, floors: 6 },
    architecture: {
      footprintType: "5个单体，按校图和航拍估算朝向与院落开口",
      facadeMaterial: '浅灰白竖贴条形瓷砖 + 白色梁底横带 + 五横杆不锈钢内廊护栏 + 竹青灰标识牌点缀',
      facadeColors: ['#e2e5e8', '#4a6158', '#c0c7ce'],
      windowPattern: "走廊开间、阳台与空调机位示意",
      roofStructure: "平屋面，顶层设备与晒台示意",
      signatureFeatures: ["竹苑宿舍组团"]
    },
    description: "竹苑按校图所示楼号设置，建筑细节待核。",
    priority: 1,
    cameraViewOffset: { x: 98, y: 66, z: 102 },
    walkAnchorOffset: { x: -18, z: 56 }
  },
  {
    id: 'lanyuan-dorms',
    code: 'DRM-LY',
    name: "兰苑学生宿舍区",
    shortName: "兰苑宿舍",
    englishName: 'Lanyuan Student Dormitories (Bldgs 1-5)',
    zone: 'living_dorm',
    zoneLabel: '学生生活区',
    gcj02: { lng: 113.37552, lat: 23.04306 },
    rotationY: 0.16,
    dimensions: { length: 156, width: 116, height: 21.8, floors: 6 },
    architecture: {
      footprintType: "5个单体，按校图和航拍估算朝向与院落开口",
      facadeMaterial: '浅灰白竖贴条形瓷砖 + 五横杆不锈钢圆管内廊栏杆 + 外立面生活阳台与晾晒架',
      facadeColors: ['#e2e5e8', '#94524a', '#c0c7ce'],
      windowPattern: "走廊开间、阳台与空调机位示意",
      roofStructure: "平屋面，顶层设备与晒台示意",
      signatureFeatures: ["兰苑宿舍组团"]
    },
    description: "兰苑按校图所示楼号设置，建筑细节待核。",
    priority: 1,
    cameraViewOffset: { x: -106, y: 68, z: 106 },
    walkAnchorOffset: { x: -76, z: 6 }
  },
  {
    id: 'rongxuan-apartments',
    code: 'DRM-RX',
    name: "榕轩公寓区",
    shortName: "榕轩公寓",
    englishName: 'Rongxuan Graduate & Faculty Apartments',
    zone: 'living_dorm',
    zoneLabel: '学生生活区',
    gcj02: { lng: 113.37623, lat: 23.041539 },
    rotationY: -0.08,
    dimensions: { length: 136, width: 54, height: 21.6, floors: 6 },
    architecture: {
      footprintType: "八个住宅体块，楼间距与朝向估算",
      facadeMaterial: '暖杏米黄与浅陶土分色住宅外墙面砖 + 住宅式凸窗与玻璃护栏阳台 + 浅坡挑檐压顶（显著区别于本科U型内廊宿舍）',
      facadeColors: ['#e5dccd', '#a45c4c', '#3c4f5c'],
      windowPattern: "住宅窗列与阳台示意，户型和出入口待核",
      roofStructure: '带挑檐腰线的住宅防水平屋顶 + 太阳能热水器阵列',
      signatureFeatures: ["榕轩组团", "梅苑北侧", "公寓用途待核"]
    },
    description: "位于梅苑北侧，校图标出八处楼号，楼栋用途及现状待核。",
    priority: 1,
    cameraViewOffset: { x: -72, y: 52, z: -76 },
    walkAnchorOffset: { x: -8, z: -28 }
  },
  {
    id: 'lanyuan-canteen',
    code: 'CAN-LY',
    name: "兰苑饭堂",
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
      signatureFeatures: ["对街为榕轩片区"]
    },
    description: "位于兰苑宿舍东侧，向南可往榕轩。",
    priority: 1,
    cameraViewOffset: { x: 68, y: 40, z: 72 },
    walkAnchorOffset: { x: -18, z: 30 }
  },
  {
    id: 'meiyuan-dorms',
    code: 'DRM-MY',
    name: "梅苑学生宿舍区",
    shortName: "梅苑宿舍",
    englishName: 'Meiyuan Student Dormitories (Bldgs 1-4, 7-10)',
    zone: 'living_dorm',
    zoneLabel: '学生生活区',
    gcj02: { lng: 113.37658, lat: 23.04058 },
    rotationY: -0.08,
    dimensions: { length: 214, width: 106, height: 28.2, floors: 8 },
    architecture: {
      footprintType: "10个单体，按校图和航拍估算朝向与院落开口",
      facadeMaterial: "浅色外墙、外廊横梁与金属栏杆",
      facadeColors: ['#e2e5e8', '#8e454b', '#365b6d'],
      windowPattern: "走廊开间、阳台与空调机位示意",
      roofStructure: "平屋面，顶层设备与晒台示意",
      signatureFeatures: ["梅苑宿舍组团"]
    },
    description: "梅苑按校图所示楼号设置，建筑细节待核。",
    priority: 1,
    cameraViewOffset: { x: 118, y: 74, z: 112 },
    walkAnchorOffset: { x: -32, z: -52 }
  },
  {
    id: 'meiyuan-canteen',
    code: 'CAN-MY',
    name: "梅苑饭堂",
    shortName: '梅苑饭堂',
    englishName: 'Meiyuan Dining Hall',
    zone: 'living_canteen',
    zoneLabel: '食堂餐饮',
    gcj02: { lng: 113.3783501, lat: 23.0407639 },
    rotationY: -0.38,
    dimensions: { length: 58, width: 38, height: 15.2, floors: 3 },
    architecture: {
      footprintType: "三层餐饮楼，首层入口退入",
      facadeMaterial: "浅色墙面、棕色窗框与玻璃",
      facadeColors: ['#e3ddd3', '#8e454b', '#283d4a'],
      windowPattern: '1-3层明亮餐饮条窗',
      roofStructure: '挑檐平屋顶',
      signatureFeatures: ["上层横向大窗", "浅色墙面", "底层入口雨棚"]
    },
    description: "邻近梅苑东端。实拍可见浅色外墙、上部棕色框窗及底层入口，还需补拍背面。",
    priority: 2,
    cameraViewOffset: { x: 64, y: 38, z: 68 },
    walkAnchorOffset: { x: -26, z: 18 }
  },
  {
    id: 'campus-clinic',
    code: 'SRV-CLN',
    name: "广州大学门诊部（校医室）",
    shortName: '校医室（门诊部）',
    englishName: 'GZHU Campus Clinic & Hospital',
    zone: 'commerce_service',
    zoneLabel: '商业与服务',
    gcj02: { lng: 113.37466, lat: 23.04224 },
    rotationY: -0.06,
    dimensions: { length: 42, width: 26, height: 17.5, floors: 4 },
    architecture: {
      footprintType: "门诊楼与入口雨棚，附楼范围待核",
      facadeMaterial: '洁净医疗白外墙砖 + 医疗青灰腰线 + 采光玻璃连廊 + 醒目立体红十字标识',
      facadeColors: ['#eef2f5', '#3d6875', '#b83232'],
      windowPattern: '4层规整诊室与观察病房采光条窗',
      roofStructure: '平屋顶女儿墙配立体医疗红十字灯箱标志',
      signatureFeatures: ["医疗标识", "门厅雨棚", "坡道示意"]
    },
    description: "竹苑北侧靠近生活区道路，楼层与现行入口待核。",
    priority: 1,
    cameraViewOffset: { x: -48, y: 36, z: 62 },
    walkAnchorOffset: { x: -4, z: 18 }
  },
  {
    id: 'parcel-stations',
    code: 'SRV-EXPN',
    name: "生活区北快递驿站（待核）",
    shortName: '北快递驿站',
    englishName: 'North Living Zone Parcel Hub',
    zone: 'commerce_service',
    zoneLabel: '商业与服务',
    gcj02: { lng: 113.37402, lat: 23.04408 },
    rotationY: 0.14,
    dimensions: { length: 36, width: 20, height: 6.2, floors: 1 },
    architecture: {
      footprintType: '轻钢大跨度分拣仓 + 室外遮雨扫码取件长廊 + 智能快递柜列',
      facadeMaterial: "浅色墙体与金属雨棚",
      facadeColors: ['#dce1e7', '#1e4b7a', '#d99b26'],
      windowPattern: '取件窗口与高侧通风窗',
      roofStructure: '轻钢缓坡金属屋面',
      signatureFeatures: ["服务点示意"]
    },
    description: "沿用原工程的生活服务点线索。具体位置、运营方与服务范围均待核。",
    priority: 2,
    cameraViewOffset: { x: 42, y: 26, z: 48 },
    walkAnchorOffset: { x: 0, z: 14 }
  },
  {
    id: 'central-parcel-station',
    code: 'SRV-EXPC',
    name: "生活区中快递驿站（待核）",
    shortName: '中快递驿站',
    englishName: 'Central Living Zone Parcel Hub',
    zone: 'commerce_service',
    zoneLabel: '商业与服务',
    gcj02: { lng: 113.37516, lat: 23.04222 },
    rotationY: -0.06,
    dimensions: { length: 34, width: 18, height: 6.0, floors: 1 },
    architecture: {
      footprintType: '模块化快递超市取件大厅 + 临街防雨等候廊 + 拆包回收台',
      facadeMaterial: "浅色墙体与金属雨棚",
      facadeColors: ['#e2dfd9', '#245c48', '#d99b26'],
      windowPattern: '连续自助扫码出库通道门',
      roofStructure: '现代平挑檐轻钢顶',
      signatureFeatures: ["服务点示意"]
    },
    description: "沿用原工程的生活服务点线索。具体位置、运营方与服务范围均待核。",
    priority: 2,
    cameraViewOffset: { x: 38, y: 26, z: 46 },
    walkAnchorOffset: { x: 0, z: 13 }
  }
];

// Separate location evidence from modelling detail. A map label alone
// cannot certify a 3D footprint, exterior finish or as-built height.
export const BUILDING_REGISTRY: BuildingRecord[] = RAW_BUILDINGS.map((b) => {
  const placement = placements[b.id];
  const gcj02 = placement ? metersToGcj02(placement[0],placement[1]) : b.gcj02;
  const record: BuildingRecord = {
    ...b, originalPoi: b.gcj02, gcj02, rotationY: placement?.[2] ?? b.rotationY,
    wgs84: gcj02ToWgs84(gcj02),
    meterPos: placement ? {x:placement[0],y:0,z:placement[1]} : gcj02ToMeters(gcj02),
    precisionStage: (['library-main','motto-tower','boya-bridge','dexin-pavilion'].includes(b.id) ? 4 : 3),
    sources: ['广州大学后勤服务处《广州大学大学城校区平面图》',
      '本项目参考库按区域列出照片、地图和未核细节。'],
    confidence: 'ESTIMATED'
  };
  if (b.id === 'culture-gallery') {
    // The point is a model reference along the walk, not an original POI.
    delete record.originalPoi;
    record.sources = ['后勤处主校园图、校方《文化长廊》、本科招生网理科群楼照片、地理学院与电信学院活动照片。'];
  }
  if (dormPlans[b.id]) {
    const name = b.shortName.slice(0,2);
    record.name = name + '学生宿舍区';
    record.dimensions={...b.dimensions,height:24.9,floors:7};
    record.description = '2018 年招生网列为 '+bRanges[b.id]+'。楼号和组团参照校图，层数按公开院落照片估算。现行用途与改造待核。';
    record.architecture.signatureFeatures = dormPlans[b.id].map(([no,,,,kind]) =>
      name + no + '栋 · ' + (kind === 'bar' ? '板楼' : '合院'));
    record.sources = ['2018 年 7 月 4 日本科招生网《最美广大》','后勤服务处《广州大学大学城校区平面图》','2023 年规划调整总图及公开航拍。详见参考库。'];
  }
  record.estimationNotes = '位置、尺寸和外观按公开资料近似建模，未实测。';
  return record;
});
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
  { key: 'living_dorm', label: '四苑与公寓' },
  { key: 'living_canteen', label: '饭堂' },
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
  { id:'south-entrance',name:'图书馆正面',subtitle:'从南侧广场看主馆和东翼',
    camPos:{x:0,y:2.2,z:160},target:{x:0,y:10,z:0} },
  { id:'bridge-side',name:'博雅桥畔',subtitle:'从南侧湖湾望向微拱桥和德馨亭',
    camPos:{x:-117,y:3,z:39},target:{x:-117,y:3,z:-5} },
  {
    id: 'full-panorama',
    name: '全校鸟瞰全景',
    subtitle: '从珠江南岸高空俯瞰广州大学 校道网、至善湖与合益围涌全貌',
    camPos: { x: 90, y: 490, z: 860 },
    target: { x: 145, y: 0, z: 25 }
  },
  {
    id: 'one-tower-lake-lib',
    name: '一塔湖图',
    subtitle: '蔚蓝至善湖、博雅桥、重檐德馨亭、图书馆与校训塔经典同框',
    camPos: { x: -177, y: 19, z: 190 },
    target: { x: -56, y: 14, z: 38 }
  },
  {
    id: 'juyuan-creek-lanyuan',
    name: '菊苑与兰苑',
    subtitle: '俯瞰重排后的菊苑1–5栋、菊兰之间的明涌和生活区道路',
    camPos: { x: 434, y: 265, z: -31 },
    target: { x: 434, y: 0, z: -260 }
  },
  {
    id: 'boya-living',
    name: '生活区全景（四苑+榕轩）',
    subtitle: '跨越中环西路，俯瞰广大商中、广大路、梅兰竹菊四苑、榕轩公寓及南北双驿站',
    camPos: { x: 465, y: 215, z: 165 },
    target: { x: 495, y: 12, z: -165 }
  },
  {
    id: 'culture-gallery', name: '文化长廊 · 理科楼段',
    subtitle: '从西区望向理科北楼、文化长廊和图书馆',
    camPos: { x: -505, y: 109, z: -196 }, target: { x: -234, y: 4, z: -108 }
  },
  {
    id: 'gallery-pool', name: '长廊 · 泳池段',
    subtitle: '沿红色波形顶棚向南望理科楼群',
    camPos: { x: -30, y: 34, z: -379 }, target: { x: -197, y: 5, z: -198 }
  },
  {
    id: 'science-observatory',
    name: '西区理工与天文台',
    subtitle: '理科南北楼天文台圆顶、创新大楼与北区田径场',
    camPos: { x: -460, y: 155, z: 185 },
    target: { x: -165, y: 12, z: -135 }
  }
];
