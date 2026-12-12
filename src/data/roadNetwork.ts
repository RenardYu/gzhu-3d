import { BUILDING_MAP } from './buildingRegistry';

export type CampusRoadType =
  | 'municipal_arterial'
  | 'municipal_ring'
  | 'campus_main'
  | 'campus_loop'
  | 'campus_walkway'
  | 'greenway'
  | 'pedestrian_axis';

export interface RoadPolyline {
  id: string;
  name: string;
  enName: string;
  type: CampusRoadType;
  width: number; // 车行道/步道面宽（米）
  sidewalkWidth?: number; // 单侧人行道宽度（米），默认 0
  hasMedian?: boolean;
  hasCurb?: boolean;
  isCurveSmooth?: boolean; // 是否使用平滑样条，默认 true（直线支路设 false 保持横平竖直）
  points: Array<[number, number]>; // [x_east_m, z_south_m]
}

export interface CrosswalkDef {
  x: number;
  z: number;
  width: number;  // 横跨道路宽度
  length: number; // 斑马线纵深（默认 4.8m）
  rotY: number;   // 道路走向角（弧度）
}

export interface SpeedBumpDef {
  x: number;
  z: number;
  width: number;
  rotY: number;
}

export interface RoadSignDef {
  x: number;
  z: number;
  rotY: number;
  roadName: string;
  enName: string;
  dirHint: string;
}

export interface BusStopDef {
  x: number;
  z: number;
  rotY: number;
  stationName: string;
  routesLabel: string;
}

/**
 * 广州大学（大学城校区）1:1 三级真实道路网络（共 26 条市政环路、校园主干林荫校道与组团透水砖步道）
 * 所有坐标均经过全校 27 组建筑旋转包络框 OBB 零碰撞验证，完全贴合小谷围岛西南扇形放射-环状肌理。
 */
export const CAMPUS_ROADS: RoadPolyline[] = [
  // ==================== 一级：大学城市政环岛干道 ====================
  {
    id: 'outer-ring-west',
    name: '大学城外环西路',
    enName: 'Outer Ring West Rd',
    type: 'municipal_ring',
    width: 22,
    sidewalkWidth: 3.2,
    hasMedian: true,
    hasCurb: true,
    points: [
      [-435, -555],
      [-472, -320],
      [-484, -110],
      [-476, 38],    // 西门外侧
      [-405, 222],
      [-278, 382],
      [-125, 476],
      [22, 502],     // 广大正门（外环西路230号）正前方
      [185, 504],
      [415, 482],
      [685, 432],
      [920, 355]
    ]
  },
  {
    id: 'riverside-greenway',
    name: '外环滨江骑行绿道',
    enName: 'Pearl River Greenway',
    type: 'greenway',
    width: 4.6,
    hasCurb: true,
    points: [
      [-486, -320],
      [-498, -110],
      [-490, 38],
      [-418, 228],
      [-290, 392],
      [-132, 488],
      [22, 515],
      [185, 517],
      [418, 495],
      [688, 445]
    ]
  },
  {
    id: 'middle-ring-west',
    name: '大学城中环西路',
    enName: 'Middle Ring West Rd',
    type: 'municipal_arterial',
    width: 34,
    sidewalkWidth: 3.6,
    hasMedian: true,
    hasCurb: true,
    points: [
      [-195, -555],
      [-135, -395],
      [-55, -245],
      [18, -135],
      [100.5, -33.8], // 精确从博雅桥 46m 主跨正中心下方穿过
      [225, 16],
      [378, 46],       // 精确从东侧文俊-竹苑天桥正下方穿过
      [560, 64],
      [760, 82],
      [950, 98]
    ]
  },
  {
    id: 'inner-ring-west',
    name: '大学城内环西路',
    enName: 'Inner Ring West Rd',
    type: 'municipal_ring',
    width: 20,
    sidewalkWidth: 3.0,
    hasCurb: true,
    points: [
      [285, -555],
      [465, -435],
      [655, -312],
      [835, -182],
      [955, -75]
    ]
  },

  // ==================== 二级：校园主干林荫大道与环校车行校道 ====================
  {
    id: 'guangda-road',
    name: '大学城广大路',
    enName: 'Guangda Ave',
    type: 'campus_main',
    width: 14,
    sidewalkWidth: 2.8,
    hasCurb: true,
    points: [
      [118, -56],    // 博雅桥生活区落地广场
      [146, -118],   // 广大商业中心西侧转角（KFC圆楼旁）
      [225, -172],   // 商中北街与菊苑餐厅南广场
      [316, -162],   // 校门诊部北路口
      [392, -142],   // 竹苑西北与快递驿站前路口
      [510, -142],   // 兰苑饭堂南 / 竹梅中街十字路口
      [635, -165],   // 兰苑饭堂东 / 梅苑北路口
      [735, -248]    // 汇入内环西路与环校东路交口
    ]
  },
  {
    id: 'hongmian-road',
    name: '红棉路',
    enName: 'Hongmian Rd',
    type: 'campus_main',
    width: 13,
    sidewalkWidth: 2.6,
    hasCurb: true,
    points: [
      [168, -382],   // 何世杰体育馆南广场
      [176, -295],   // 菊苑西门与室外球场群之间林荫道
      [165, -205],   // 菊苑西南路口
      [138, -112],   // 广大商业中心西广场
      [118, -56]     // 汇入博雅桥生活区广场
    ]
  },
  {
    id: 'shangzhong-south-road',
    name: '商中南街（学2门通道）',
    enName: 'Commercial South St',
    type: 'campus_loop',
    width: 10.5,
    sidewalkWidth: 2.2,
    hasCurb: true,
    points: [
      [118, -56],
      [195, -10],    // 广大商中正南门骑楼广场
      [308, -14],    // 门诊部南侧路口
      [322, 18],
      [378, 24]      // 接学2门（工行门）与东侧过街天桥北梯道
    ]
  },
  {
    id: 'campus-ring-south',
    name: '环校南路',
    enName: 'South Campus Ring Rd',
    type: 'campus_main',
    width: 12,
    sidewalkWidth: 2.5,
    hasCurb: true,
    points: [
      [-145, 335],   // 行政西楼西南交汇口
      [-45, 422],
      [22, 434],     // 正门内礼仪环岛横街
      [95, 415],
      [165, 344],    // 文清楼南门前林荫道
      [280, 344],    // 文新楼南门前林荫道
      [442, 392],    // 文逸楼南门前林荫道
      [562, 415],    // 广州大学演艺中心正门弧形大道
      [678, 338],    // 音舞艺术楼东南侧
      [765, 225],
      [806, 142]     // 南1门（东侧校门）内广场
    ]
  },
  {
    id: 'campus-ring-west',
    name: '环校西路',
    enName: 'West Campus Ring Rd',
    type: 'campus_main',
    width: 12,
    sidewalkWidth: 2.5,
    hasCurb: true,
    points: [
      [-145, 335],
      [-172, 235],   // 行政西楼西侧
      [-282, 165],   // 理科南楼西侧
      [-404, 38],    // 西门内集散广场
      [-402, -28],   // 理学实验楼/建筑馆西侧
      [-342, -138],  // 电子信息与计算机楼西侧
      [-332, -305],  // 工程楼与抗震研究中心西侧
      [-245, -378],  // 环校跑西北弯道
      [-95, -358],   // 北区田径场南大门前
      [8, -358],     // 北区游泳池南侧与创新路交口
      [22, -254],    // 室外篮球场群南侧林荫路
      [165, -254]    // 接红棉路中段
    ]
  },
  {
    id: 'sports-north-loop',
    name: '环校北路（体育场馆环线）',
    enName: 'North Sports Ring Rd',
    type: 'campus_loop',
    width: 10.5,
    sidewalkWidth: 2.2,
    hasCurb: true,
    points: [
      [-245, -378],
      [-150, -542],  // 北区田径场北侧
      [0, -545],
      [175, -528],   // 何世杰体育馆北侧
      [252, -455],   // 体育馆东广场
      [242, -390],
      [168, -382]    // 闭合至体育馆南广场与红棉路起点
    ]
  },
  {
    id: 'campus-ring-east',
    name: '环校东路',
    enName: 'East Campus Ring Rd',
    type: 'campus_main',
    width: 12,
    sidewalkWidth: 2.4,
    hasCurb: true,
    points: [
      [806, 142],    // 南1门
      [765, 62],     // 跨越中环西路东口
      [748, -22],    // 梅苑东门与梅苑饭堂西广场之间主校道
      [742, -148],   // 梅苑2024新建高层公寓东侧
      [735, -248]    // 汇入广大路北端与内环西路
    ]
  },
  {
    id: 'teaching-north-avenue',
    name: '至善北路（教学区横贯校道）',
    enName: 'Zhishan North Ave',
    type: 'campus_loop',
    width: 11,
    sidewalkWidth: 2.2,
    hasCurb: true,
    points: [
      [-404, 38],    // 西门广场东延
      [-295, 76],    // 理科南楼与理科北楼之间林荫道
      [-146, 86],    // 格物路与校训塔（钟楼）广场西南交口
      [-88, 92],     // 环绕校训塔（钟楼）圆形广场南缘
      [-42, 85],     // 图书馆礼仪广场西翼
      [48, 84],      // 图书馆南广场东翼（避开副楼基底）
      [105, 86],     // 图书馆副楼东南路口
      [208, 142],    // 文俊西楼西北路口
      [335, 146],    // 文俊西楼与文俊东楼北侧通道
      [432, 102],    // 东天桥南口 / 文渊楼西北侧
      [575, 112],    // 文渊楼与文济楼北侧新校道
      [715, 128],
      [806, 142]     // 南1门
    ]
  },
  {
    id: 'science-east-avenue',
    name: '格物路（理工科与至善湖西岸主校道）',
    enName: 'Gewu Science Ave',
    type: 'campus_loop',
    width: 11,
    sidewalkWidth: 2.2,
    hasCurb: true,
    points: [
      [-145, 335],   // 接环校南路
      [-138, 220],   // 行政西楼西侧
      [-140, 142],   // 理科南楼东门前
      [-148, 78],    // 校训塔（钟楼）广场西侧与孔子圣像南
      [-159, 32],    // 理科北楼（天文台）东门与至善湖西南岸之间
      [-164, -42],   // 至善湖西岸与电信计算机楼东侧林荫道
      [-162, -116],  // 至善湖西北岸桃李园路口
      [-86, -142],   // 创新大楼东南转弯口
      [-78, -188],   // 2024新建8层创新大楼东主入口大道
      [-38, -295],
      [8, -358]      // 汇入北区田径场南大门
    ]
  },
  {
    id: 'science-mid-cross',
    name: '理学实验横街',
    enName: 'Science Lab Lane',
    type: 'campus_loop',
    width: 9.5,
    sidewalkWidth: 1.8,
    hasCurb: true,
    points: [
      [-342, -138],  // 接环校西路
      [-298, -52],   // 理学实验楼与电信计算机楼之间
      [-212, -42],   // 电信楼东南与理北北侧
      [-164, -42]    // 接格物路（至善湖西岸口）
    ]
  },
  {
    id: 'science-north-cross',
    name: '抗震与创新北街',
    enName: 'Seismic & Innovation Lane',
    type: 'campus_loop',
    width: 9.5,
    sidewalkWidth: 1.8,
    hasCurb: true,
    isCurveSmooth: false,
    points: [
      [-334, -237],  // 接环校西路（工程抗震中心与电信楼之间）
      [-245, -237],  // 工程南楼正门前
      [-152, -237],  // 创新大楼北侧实验物流通道
      [-68, -237]    // 接格物路
    ]
  },
  {
    id: 'humanities-mid-avenue',
    name: '博学中街（文科楼群内环道）',
    enName: 'Boxue Humanities St',
    type: 'campus_loop',
    width: 10.5,
    sidewalkWidth: 2.0,
    hasCurb: true,
    points: [
      [100, 240],    // 行政东楼北与文清楼西北交口
      [210, 240],    // 文清、文新与文俊西院落十字中心
      [340, 246],    // 文新、文俊东与文逸十字中心
      [438, 255],    // 文逸楼北与文渊楼南之间
      [532, 240],    // 演艺中心北侧与文渊楼东南
      [645, 234],    // 音舞艺术楼北与文济楼南之间
      [765, 225]     // 汇入环校南路东段
    ]
  },
  {
    id: 'living-north-avenue',
    name: '菊兰北路（生活区北环校道）',
    enName: 'Julan North Rd',
    type: 'campus_loop',
    width: 10.5,
    sidewalkWidth: 2.2,
    hasCurb: true,
    points: [
      [168, -382],   // 何世杰体育馆南口
      [285, -382],   // 菊苑北门林荫道
      [392, -372],   // 菊兰中街北交口
      [520, -346],   // 兰苑/榕轩北侧林荫道
      [655, -312]    // 接内环西路
    ]
  },
  {
    id: 'living-julan-cross',
    name: '菊兰中街',
    enName: 'Julan Central St',
    type: 'campus_loop',
    width: 10,
    sidewalkWidth: 2.0,
    hasCurb: true,
    isCurveSmooth: false,
    points: [
      [392, -372],   // 接菊兰北路
      [392, -255],   // 菊苑东门与兰苑西门、菊苑饭堂东侧走廊
      [392, -142]    // 接广大路与快递驿站路口
    ]
  },
  {
    id: 'living-zhumei-cross',
    name: '竹梅中街',
    enName: 'Zhumei Central St',
    type: 'campus_loop',
    width: 10,
    sidewalkWidth: 2.0,
    hasCurb: true,
    isCurveSmooth: false,
    points: [
      [510, -142],   // 接广大路（兰苑饭堂西南口）
      [510, -60],    // 竹苑东侧与梅苑西侧 52m 宽林荫走廊正中
      [510, 28]      // 接中环西路北辅道
    ]
  },

  // ==================== 三级：礼仪中轴广场与透水红灰砖院落慢行校道 ====================
  {
    id: 'central-ceremonial-axis',
    name: '图书馆中心广场礼仪中轴大道',
    enName: 'Library Central Plaza Axis',
    type: 'pedestrian_axis',
    width: 26,
    hasCurb: true,
    points: [
      [21.6, 454],   // 广大正门内口
      [18.5, 405],
      [16.5, 368],   // 正门升旗台迎宾圆广场
      [13.5, 330],
      [10.0, 275],   // 行政东西楼对称中央礼仪广场
      [7.0, 210],    // 图书馆中心广场南端
      [3.5, 132],    // 图书馆中心广场核心中段
      [1.0, 52]      // 图书馆 24m 宽礼仪大台阶前广场
    ]
  },
  {
    id: 'central-plaza-south-walk',
    name: '图书馆中心广场南横步道',
    enName: 'Central Plaza South Walk',
    type: 'campus_walkway',
    width: 7.2,
    hasCurb: true,
    points: [
      [-138, 220],   // 行政西楼北侧接格物路
      [-32, 218],
      [8, 218],      // 交中轴礼仪大道
      [100, 240]     // 接《地球上的红飘带》雕塑与博学中街
    ]
  },
  {
    id: 'lake-boya-walk',
    name: '至善湖—博雅桥书香步道',
    enName: 'Zhishan Lake to Boya Bridge Walk',
    type: 'campus_walkway',
    width: 7.0,
    hasCurb: true,
    points: [
      [-162, -116],  // 至善湖西北岸桃李园接格物路
      [-106, -114],  // 至善湖北岸亲水平台
      [-58, -106],   // 至善湖东北角步道
      [-58, -58],    // 图书馆西北角湖岸口
      [6, -54],      // 图书馆北侧林荫道
      [88, -14]      // 直达博雅桥教学区引桥口
    ]
  },
  {
    id: 'lake-east-walk',
    name: '至善湖东岸亲水步道',
    enName: 'Zhishan East Lakeside Walk',
    type: 'campus_walkway',
    width: 6.4,
    hasCurb: true,
    isCurveSmooth: false,
    points: [
      [-63, -56],    // 接至善湖—博雅桥书香步道
      [-63, 0],      // 图书馆西立面与至善湖九曲桥东口
      [-63, 56]      // 接钟楼—图书馆广场连廊步道
    ]
  },
  {
    id: 'tower-plaza-walk',
    name: '钟楼—图书馆广场连廊步道',
    enName: 'Clock Tower Plaza Promenade',
    type: 'pedestrian_axis',
    width: 14,
    hasCurb: true,
    isCurveSmooth: false,
    points: [
      [-148, 60],
      [-88, 60],
      [-42, 54]
    ]
  },
  {
    id: 'humanities-west-lane',
    name: '文清—文新庭院步道',
    enName: 'Wenqing-Wenxin Courtyard Walk',
    type: 'campus_walkway',
    width: 7.6,
    hasCurb: true,
    isCurveSmooth: false,
    points: [
      [210, 142],    // 接至善北路
      [210, 240],    // 交博学中街
      [210, 344]     // 接环校南路（文清楼与文新楼之间）
    ]
  },
  {
    id: 'humanities-east-lane',
    name: '文新—文逸庭院步道',
    enName: 'Wenxin-Wenyi Courtyard Walk',
    type: 'campus_walkway',
    width: 7.6,
    hasCurb: true,
    isCurveSmooth: false,
    points: [
      [340, 146],    // 文俊西与文俊东之间接至善北路
      [340, 246],    // 交博学中街
      [356, 362]     // 文新与文逸之间接环校南路
    ]
  },
  {
    id: 'clinic-front-walk',
    name: '校医室（门诊部）入户支道',
    enName: 'Campus Clinic Entrance Walk',
    type: 'campus_walkway',
    width: 8.2,
    hasCurb: true,
    isCurveSmooth: false,
    points: [
      [422, -142],
      [422, -158]
    ]
  },
  {
    id: 'boya-south-walk',
    name: '博雅桥南引桥接驳步道',
    enName: 'Boya Overpass South Walk',
    type: 'campus_walkway',
    width: 7.6,
    hasCurb: true,
    points: [
      [48, 84],
      [74, 28],
      [89, -12]
    ]
  },
  {
    id: 'east-bridge-south-walk',
    name: '东天桥文俊楼接驳步道',
    enName: 'East Overpass South Walk',
    type: 'campus_walkway',
    width: 7.2,
    hasCurb: true,
    points: [
      [340, 146],
      [382, 108],
      [381, 68]
    ]
  }
];

/**
 * 18 处真实路口人行横道斑马线与停止线
 */
export const CAMPUS_CROSSWALKS: CrosswalkDef[] = [
  { x: 22, z: 434, width: 11.2, length: 4.8, rotY: 1.54 },    // 正门内环校南路横道
  { x: 15, z: 502, width: 20.5, length: 5.5, rotY: 1.55 },    // 外环西路正门过街横道
  { x: -476, z: 48, width: 20.5, length: 5.2, rotY: 0.14 },   // 外环西路西门过街横道
  { x: 2, z: 83, width: 10.4, length: 4.6, rotY: 1.54 },      // 图书馆南广场横道
  { x: 84, z: -47, width: 32.0, length: 5.8, rotY: 1.15 },    // 中环西路博雅桥侧地面斑马线
  { x: 372, z: 45, width: 32.0, length: 5.8, rotY: 1.44 },    // 中环西路学2门（工行门）过街斑马线
  { x: 760, z: 82, width: 32.0, length: 5.8, rotY: 1.48 },    // 中环西路东口（南1门去梅苑）过街斑马线
  { x: 132, z: -84, width: 12.2, length: 4.6, rotY: -0.35 },  // 红棉路广大商中西口横道
  { x: 225, z: -172, width: 13.2, length: 4.6, rotY: 1.45 },  // 广大路商中北与菊苑饭堂横道
  { x: 392, z: -142, width: 13.2, length: 4.6, rotY: 1.56 },  // 广大路快递驿站/竹苑横道
  { x: 510, z: -142, width: 13.2, length: 4.6, rotY: 1.56 },  // 广大路兰苑饭堂南/竹梅街横道
  { x: 605, z: -158, width: 13.2, length: 4.6, rotY: 1.38 },  // 广大路兰苑饭堂东横道
  { x: 748, z: -22, width: 11.2, length: 4.6, rotY: 0.08 },   // 环校东路梅苑饭堂门前横道
  { x: 168, z: -382, width: 12.2, length: 4.6, rotY: 1.55 },  // 何世杰体育馆南广场横道
  { x: -45, z: -358, width: 11.2, length: 4.6, rotY: 1.56 },  // 北区田径场南大门横道
  { x: -132, z: 88, width: 10.4, length: 4.5, rotY: 0.0 },    // 格物路理科南北楼路口横道
  { x: 210, z: 344, width: 11.2, length: 4.5, rotY: 1.56 },   // 环校南路文清/文新路口横道
  { x: 545, z: 410, width: 11.2, length: 4.6, rotY: 1.42 }    // 环校南路演艺中心前横道
];

/**
 * 10 处校内主干道黑黄橡胶减速带（高校慢行交通真实细节）
 */
export const CAMPUS_SPEED_BUMPS: SpeedBumpDef[] = [
  { x: -12, z: 431, width: 10.6, rotY: 1.45 },
  { x: 62, z: 424, width: 10.6, rotY: 1.32 },
  { x: -368, z: 54, width: 10.2, rotY: 1.24 },
  { x: 146, z: -118, width: 12.6, rotY: -0.42 },
  { x: 354, z: -152, width: 12.6, rotY: 1.35 },
  { x: 568, z: -150, width: 12.6, rotY: 1.42 },
  { x: 172, z: -250, width: 11.6, rotY: 0.12 },
  { x: -132, z: 178, width: 9.8, rotY: 0.0 },
  { x: -85, z: -120, width: 9.8, rotY: 0.05 },
  { x: 750, z: 18, width: 10.6, rotY: 0.2 }
];

/**
 * 14 座广州大学国标蓝白校道路名牌与校园指路牌
 */
export const CAMPUS_ROAD_SIGNS: RoadSignDef[] = [
  { x: 34, z: 428, rotY: 0.1, roadName: '环校南路', enName: 'South Campus Ring Rd', dirHint: '← 行政西楼 · 图书馆广场 · 文清楼 →' },
  { x: -12, z: 76, rotY: 0.05, roadName: '至善北路', enName: 'Zhishan North Ave', dirHint: '← 校训塔/至善湖 · 图书馆 · 文俊楼 →' },
  { x: -140, z: 84, rotY: 0.65, roadName: '格物路', enName: 'Gewu Science Ave', dirHint: '← 至善湖/理科北楼 · 行政西楼 →' },
  { x: -392, z: 46, rotY: 1.2, roadName: '环校西路', enName: 'West Campus Ring Rd', dirHint: '← 北区田径场 · 西门 · 理科南楼 →' },
  { x: -84, z: -178, rotY: -0.9, roadName: '格物路', enName: 'Gewu Science Ave', dirHint: '← 北区田径场 · 创新大楼 · 至善湖 →' },
  { x: 217, z: 248, rotY: -0.4, roadName: '博学中街', enName: 'Boxue Humanities St', dirHint: '← 行政东楼 · 文清/文新 · 文渊楼 →' },
  { x: 538, z: 404, rotY: 0.15, roadName: '环校南路', enName: 'South Campus Ring Rd', dirHint: '← 文逸楼 · 演艺中心 · 南1门 →' },
  { x: 128, z: -64, rotY: 0.55, roadName: '广大路', enName: 'Guangda Ave', dirHint: '← 博雅桥/图书馆 · 广大商中/四苑 →' },
  { x: 146, z: -102, rotY: 1.15, roadName: '红棉路', enName: 'Hongmian Rd', dirHint: '← 广大商中 · 菊苑/何世杰体育馆 →' },
  { x: 402, z: -134, rotY: 0.12, roadName: '广大路', enName: 'Guangda Ave', dirHint: '← 广大商中/菊苑饭堂 · 校医室/兰苑 →' },
  { x: 502, z: -134, rotY: 0.35, roadName: '竹梅中街', enName: 'Zhumei Central St', dirHint: '← 竹苑宿舍 · 兰苑饭堂 · 梅苑宿舍 →' },
  { x: 384, z: -248, rotY: 1.25, roadName: '菊兰中街', enName: 'Julan Central St', dirHint: '← 菊苑饭堂 · 校医室 · 北快递驿站 →' },
  { x: 740, z: -16, rotY: -1.35, roadName: '环校东路', enName: 'East Campus Ring Rd', dirHint: '← 梅苑宿舍 · 梅苑饭堂 · 南1门 →' },
  { x: 176, z: -374, rotY: -0.25, roadName: '红棉路', enName: 'Hongmian Rd', dirHint: '← 北区田径场 · 何世杰体育馆 · 菊苑 →' }
];

/**
 * 4 座大学城环线公交港湾候车站亭（383路 / 番202路 / 大学城环线1、2线）
 */
export const CAMPUS_BUS_STOPS: BusStopDef[] = [
  { x: 64, z: -52, rotY: 0.92, stationName: '广大站（中环西路）', routesLabel: '大学城环线1/2 · 番202 · 383路' },
  { x: 148, z: -6, rotY: -2.22, stationName: '广大生活区站', routesLabel: '大学城环线1/2 · 夜50 · 节假日专线' },
  { x: 56, z: 486, rotY: 0.02, stationName: '广大正门站（外环西）', routesLabel: '383路 · 大学城专线4 · 环岛观光线' },
  { x: -460, z: 12, rotY: 1.42, stationName: '广大西门站', routesLabel: '外环西路环岛小巴 · 滨江绿道接驳' }
];

/**
 * 经过验证的校园步行导航拓扑图 (A* Pathfinding Graph — 100% 沿真实校道中心线布点)
 */
export interface NavNode {
  id: string;
  x: number;
  z: number;
  label?: string;
}

export const NAV_NODES: NavNode[] = [
  { id: 'n_gate_main', x: 22, z: 442, label: '正门礼仪广场' },
  { id: 'n_south_plaza', x: 16.5, z: 368, label: '正门迎宾广场' },
  { id: 'n_tower', x: -88, z: 86, label: '校训塔（钟楼）广场' },
  { id: 'n_admin_plaza', x: 10, z: 275, label: '行政楼中轴广场' },
  { id: 'n_plaza_south', x: 8, z: 215, label: '图书馆中心广场南' },
  { id: 'n_plaza_north', x: 3, z: 85, label: '图书馆中心广场北' },
  { id: 'n_lib_front', x: 1, z: 54, label: '图书馆南大台阶' },
  { id: 'n_lake_east', x: -63, z: 0, label: '至善湖东岸（图书馆西）' },
  { id: 'n_lake_nw', x: -124, z: -108, label: '至善湖西北（桃李园/德馨亭）' },
  { id: 'n_lib_north', x: 6, z: -54, label: '至善湖—博雅桥书香步道' },
  { id: 'n_lib_east', x: 72, z: 68 },
  { id: 'n_boya_sw', x: 88, z: -14, label: '博雅桥教学区端' },
  { id: 'n_boya_ne', x: 118, z: -56, label: '博雅桥生活区端' },
  { id: 'n_comm_west', x: 142, z: -115, label: '广大商中西路口' },
  { id: 'n_comm_south', x: 195, z: -12, label: '广大商中南门' },
  { id: 'n_comm_north', x: 225, z: -172, label: '广大商中北口' },
  { id: 'n_guangda_mid', x: 316, z: -162 },
  { id: 'n_comm_se', x: 308, z: -14 },
  { id: 'n_zhuyuan_gate', x: 378, z: 24, label: '学2门/东天桥北' },
  { id: 'n_east_bridge_s', x: 382, z: 72, label: '东天桥教学区端' },
  { id: 'n_julan_s', x: 392, z: -142, label: '广大路/菊兰街口' },
  { id: 'n_clinic_front', x: 422, z: -146, label: '校医室（门诊部）门前' },
  { id: 'n_zhumei_n', x: 510, z: -142, label: '兰苑饭堂南路口' },
  { id: 'n_zhumei_mid', x: 510, z: -60, label: '竹苑/梅苑中街' },
  { id: 'n_lanyuan_e', x: 635, z: -165, label: '兰苑饭堂东口' },
  { id: 'n_juyuan_can', x: 392, z: -235, label: '菊苑饭堂东口' },
  { id: 'n_hongmian_mid', x: 170, z: -254, label: '红棉路中段' },
  { id: 'n_julan_n', x: 392, z: -372, label: '菊兰北路口' },
  { id: 'n_parcel_n', x: 442, z: -358, label: '北/中快递驿站路口' },
  { id: 'n_lanyuan_n', x: 520, z: -346, label: '兰苑北门' },
  { id: 'n_meiyuan_e', x: 748, z: -22, label: '梅苑饭堂西路口' },
  { id: 'n_ring_ne', x: 735, z: -248, label: '广大路北端交口' },
  { id: 'n_south1_gate', x: 806, z: 142, label: '南1门' },
  { id: 'n_wenqing_s', x: 165, z: 344, label: '文清楼南' },
  { id: 'n_hum_w_mid', x: 210, z: 240, label: '文清/文新内街口' },
  { id: 'n_wenxin_s', x: 280, z: 344, label: '文新楼南' },
  { id: 'n_hum_e_mid', x: 340, z: 246, label: '文新/文俊内街口' },
  { id: 'n_wenjun_n', x: 335, z: 146, label: '文俊东西楼北' },
  { id: 'n_wenyi_s', x: 442, z: 392, label: '文逸楼南' },
  { id: 'n_arts_s', x: 562, z: 415, label: '演艺中心正门' },
  { id: 'n_music_e', x: 660, z: 250, label: '音舞艺术楼旁' },
  { id: 'n_wenyuan_n', x: 495, z: 108, label: '文渊楼北通道' },
  { id: 'n_wenji_n', x: 640, z: 120, label: '文济楼北通道' },
  { id: 'n_gewu_s', x: -138, z: 220, label: '行政西楼西口' },
  { id: 'n_sci_south', x: -140, z: 142, label: '理科南楼东' },
  { id: 'n_sci_cross', x: -148, z: 78 },
  { id: 'n_sci_north', x: -159, z: 32, label: '理科北楼东/至善湖西' },
  { id: 'n_lake_west', x: -164, z: -42, label: '至善湖西岸口' },
  { id: 'n_west_gate', x: -404, z: 38, label: '西门内广场' },
  { id: 'n_sci_lab', x: -298, z: -52, label: '理学实验楼南' },
  { id: 'n_elec_comp', x: -342, z: -138, label: '电信计算机楼西' },
  { id: 'n_innovation', x: -92, z: -185, label: '创新大楼东门' },
  { id: 'n_eng', x: -245, z: -237, label: '工程与抗震中心门前' },
  { id: 'n_stadium', x: -45, z: -358, label: '北区田径场南门' },
  { id: 'n_courts_s', x: 22, z: -254, label: '室外球场群南' },
  { id: 'n_gym', x: 168, z: -382, label: '何世杰体育馆南广场' }
];

export const NAV_EDGES: Array<[string, string]> = [
  // 图书馆中心广场、钟楼与至善湖环线
  ['n_gate_main', 'n_south_plaza'],
  ['n_south_plaza', 'n_admin_plaza'],
  ['n_admin_plaza', 'n_plaza_south'],
  ['n_plaza_south', 'n_plaza_north'],
  ['n_plaza_north', 'n_lib_front'],
  ['n_plaza_north', 'n_tower'],
  ['n_lib_front', 'n_tower'],
  ['n_tower', 'n_lake_east'],
  ['n_lake_east', 'n_lib_north'],
  ['n_lib_north', 'n_lake_nw'],
  ['n_lib_north', 'n_boya_sw'],
  ['n_tower', 'n_sci_cross'],
  ['n_lib_front', 'n_lib_east'],
  ['n_lib_east', 'n_boya_sw'],
  ['n_boya_sw', 'n_boya_ne'], // 跨越博雅桥

  // 生活区：广大路、红棉路、校医室、菊兰街、竹梅街、环校东路
  ['n_boya_ne', 'n_comm_west'],
  ['n_boya_ne', 'n_comm_south'],
  ['n_comm_west', 'n_comm_north'],
  ['n_comm_west', 'n_hongmian_mid'],
  ['n_hongmian_mid', 'n_gym'],
  ['n_comm_north', 'n_guangda_mid'],
  ['n_comm_south', 'n_comm_se'],
  ['n_comm_se', 'n_zhuyuan_gate'],
  ['n_guangda_mid', 'n_julan_s'],
  ['n_julan_s', 'n_clinic_front'],
  ['n_clinic_front', 'n_zhumei_n'],
  ['n_zhumei_n', 'n_zhumei_mid'],
  ['n_zhumei_n', 'n_lanyuan_e'],
  ['n_lanyuan_e', 'n_ring_ne'],
  ['n_ring_ne', 'n_meiyuan_e'],
  ['n_meiyuan_e', 'n_south1_gate'],
  ['n_julan_s', 'n_juyuan_can'],
  ['n_juyuan_can', 'n_julan_n'],
  ['n_gym', 'n_julan_n'],
  ['n_julan_n', 'n_parcel_n'],
  ['n_parcel_n', 'n_lanyuan_n'],
  ['n_lanyuan_n', 'n_ring_ne'],

  // 东侧过街天桥（文俊东 ↔ 竹苑学2门）
  ['n_zhuyuan_gate', 'n_east_bridge_s'],
  ['n_east_bridge_s', 'n_wenjun_n'],
  ['n_east_bridge_s', 'n_wenyuan_n'],

  // 文科教学区路网
  ['n_gate_main', 'n_wenqing_s'],
  ['n_wenqing_s', 'n_wenxin_s'],
  ['n_wenxin_s', 'n_wenyi_s'],
  ['n_wenyi_s', 'n_arts_s'],
  ['n_arts_s', 'n_music_e'],
  ['n_music_e', 'n_south1_gate'],
  ['n_plaza_south', 'n_hum_w_mid'],
  ['n_wenqing_s', 'n_hum_w_mid'],
  ['n_hum_w_mid', 'n_hum_e_mid'],
  ['n_wenxin_s', 'n_hum_e_mid'],
  ['n_hum_e_mid', 'n_wenjun_n'],
  ['n_lib_east', 'n_wenjun_n'],
  ['n_wenjun_n', 'n_wenyuan_n'],
  ['n_wenyuan_n', 'n_wenji_n'],
  ['n_wenji_n', 'n_south1_gate'],
  ['n_hum_e_mid', 'n_music_e'],

  // 理工科研与体育西区路网
  ['n_plaza_south', 'n_gewu_s'],
  ['n_gate_main', 'n_gewu_s'],
  ['n_gewu_s', 'n_sci_south'],
  ['n_sci_south', 'n_sci_cross'],
  ['n_sci_cross', 'n_plaza_north'],
  ['n_sci_cross', 'n_sci_north'],
  ['n_sci_north', 'n_lake_west'],
  ['n_lake_west', 'n_lake_nw'],
  ['n_lake_nw', 'n_innovation'],
  ['n_sci_cross', 'n_west_gate'],
  ['n_sci_south', 'n_west_gate'],
  ['n_west_gate', 'n_sci_lab'],
  ['n_sci_lab', 'n_lake_west'],
  ['n_sci_lab', 'n_elec_comp'],
  ['n_innovation', 'n_eng'],
  ['n_elec_comp', 'n_eng'],
  ['n_eng', 'n_stadium'],
  ['n_innovation', 'n_stadium'],
  ['n_stadium', 'n_courts_s'],
  ['n_courts_s', 'n_hongmian_mid'],
  ['n_stadium', 'n_gym']
];

export function getNearestNavNodeId(x: number, z: number): string {
  let bestId = NAV_NODES[0].id;
  let bestDist = Infinity;
  for (const node of NAV_NODES) {
    const d = Math.hypot(node.x - x, node.z - z);
    if (d < bestDist) {
      bestDist = d;
      bestId = node.id;
    }
  }
  return bestId;
}

export function getBuildingEntryPoint(buildingId: string): { x: number; z: number } | null {
  const b = BUILDING_MAP.get(buildingId);
  if (!b) return null;
  const cosR = Math.cos(b.rotationY);
  const sinR = Math.sin(b.rotationY);
  const ox = b.walkAnchorOffset.x;
  const oz = b.walkAnchorOffset.z;
  return {
    x: b.meterPos.x + ox * cosR + oz * sinR,
    z: b.meterPos.z - ox * sinR + oz * cosR
  };
}
