import { BUILDING_MAP } from './buildingRegistry';

export type CampusRoadType =
  | 'municipal_arterial'
  | 'municipal_ring'
  | 'campus_main'
  | 'campus_loop'
  | 'concrete_lane'
  | 'campus_walkway'
  | 'warm_plaza_walk'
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

export interface FireLaneDef {
  x: number;
  z: number;
  width: number;
  length: number;
  rotY: number;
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
 * 广州大学（大学城校区）1:1 五级真实道路与连续慢行步道网络（共 54 条市政环路、校园深灰沥青主干道、浅灰水泥混凝土宿舍/后勤道、透水步砖与滨水碧道）
 * 严格区分沥青道路、水泥混凝土道路、人行透水步道与石材礼仪轴线，并确保全部标高于陆地绿地之上。
 */
export const CAMPUS_ROADS: RoadPolyline[] = [
  // ==================== 一级：大学城市政环岛干道（深灰黑沥青 + 标线 + 中央绿化隔离带） ====================
  {
    id: 'outer-ring-west',
    name: '大学城外环西路',
    enName: 'Outer Ring West Rd',
    type: 'municipal_ring',
    width: 22,
    sidewalkWidth: 3.4,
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
    width: 4.8,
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
    sidewalkWidth: 3.8,
    hasMedian: true,
    hasCurb: true,
    points: [
      [-195, -555],
      [-135, -395],
      [-55, -245],
      [18, -135],
      [100.5, -33.8], // 商中过街天桥 46m 主跨正下方
      [225, 16],
      [378, 46],      // 东侧文俊—竹苑天桥正下方
      [560, 64],
      [760, 82],
      [950, 98]
    ]
  },
  {
    id: 'inner-ring-west',
    name: '大学城内环西路（星光下道）',
    enName: 'Inner Ring West / Xingguang Rd',
    type: 'municipal_ring',
    width: 20,
    sidewalkWidth: 3.2,
    hasCurb: true,
    points: [
      [285, -555],
      [465, -435],
      [655, -312],
      [835, -182],
      [955, -75]
    ]
  },

  // ==================== 二级：校园主干林荫沥青车行道（自然深灰沥青 + 立体路缘石 + 盲道人行步道） ====================
  {
    id: 'guangda-road',
    name: '大学城广大路（原南五路）',
    enName: 'Guangda Ave (Nanwu Rd)',
    type: 'campus_main',
    width: 14,
    sidewalkWidth: 3.2,
    hasCurb: true,
    points: [
      [118, -56],    // 商中天桥北落地集散广场
      [146, -118],   // 广大商业中心西侧转角（KFC圆楼旁）
      [225, -172],   // 商中北街与菊苑餐厅南广场
      [316, -168],   // 菊苑饭堂东南路口
      [348, -182],   // 跨越合益围涌（门诊部西跨涌桥）
      [408, -142],   // 竹苑西北与菊兰中街交口
      [510, -142],   // 兰苑饭堂南 / 竹梅中街十字路口
      [635, -165],   // 兰苑饭堂东 / 梅苑北路口
      [735, -248]    // 汇入星光下道与环校东路交口
    ]
  },
  {
    id: 'hongmian-road',
    name: '红棉路',
    enName: 'Hongmian Rd',
    type: 'campus_main',
    width: 13,
    sidewalkWidth: 3.0,
    hasCurb: true,
    points: [
      [168, -382],   // 何世杰体育馆南广场
      [172, -342],   // 西北2门（近菊苑与体育馆）
      [174, -295],   // 菊苑西门与室外球场群之间林荫道
      [165, -205],   // 菊苑西南路口
      [142, -142],   // 跨越合益围涌（红棉路跨涌桥）
      [136, -108],   // 广大商业中心西广场
      [118, -56]     // 汇入天桥生活区桥头广场
    ]
  },
  {
    id: 'shangzhong-south-road',
    name: '商中南街（学2门通道）',
    enName: 'Commercial South St',
    type: 'campus_loop',
    width: 11,
    sidewalkWidth: 2.8,
    hasCurb: true,
    points: [
      [118, -56],
      [195, -10],    // 广大商中正南门骑楼广场
      [308, -14],    // 商中东南路口
      [322, 18],
      [378, 24]      // 接学2门（工行门）与东天桥北梯道
    ]
  },
  {
    id: 'campus-ring-south',
    name: '环校南路',
    enName: 'South Campus Ring Rd',
    type: 'campus_main',
    width: 12.5,
    sidewalkWidth: 3.0,
    hasCurb: true,
    points: [
      [-145, 335],
      [-45, 422],
      [22, 434],     // 正门内礼仪横街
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
    width: 12.5,
    sidewalkWidth: 2.8,
    hasCurb: true,
    points: [
      [-145, 335],
      [-172, 235],
      [-282, 165],
      [-404, 38],    // 西门内集散广场
      [-402, -64],   // 跨合益围涌西段出水河涌
      [-342, -138],
      [-332, -305],
      [-245, -378],
      [-95, -358],
      [8, -358],
      [22, -254],
      [165, -254]
    ]
  },
  {
    id: 'sports-north-loop',
    name: '环校北路（体育场馆环线）',
    enName: 'North Sports Ring Rd',
    type: 'campus_loop',
    width: 10.5,
    sidewalkWidth: 2.4,
    hasCurb: true,
    points: [
      [-245, -378],
      [-150, -542],
      [0, -545],
      [175, -528],
      [252, -455],
      [242, -390],
      [168, -382]
    ]
  },
  {
    id: 'campus-ring-east',
    name: '环校东路',
    enName: 'East Campus Ring Rd',
    type: 'campus_main',
    width: 12,
    sidewalkWidth: 2.8,
    hasCurb: true,
    points: [
      [806, 142],
      [765, 62],
      [748, -22],
      [742, -148],
      [735, -248]
    ]
  },

  // ==================== 三级：教学与生活分区次级沥青车行道 ====================
  {
    id: 'teaching-north-avenue',
    name: '至善北路（教学区横贯校道）',
    enName: 'Zhishan North Ave',
    type: 'campus_loop',
    width: 11.5,
    sidewalkWidth: 2.8,
    hasCurb: true,
    points: [
      [-404, 38],
      [-295, 76],
      [-146, 86],    // 格物路与校训塔广场西南交口
      [-88, 92],     // 环绕校训塔广场南侧
      [-42, 85],     // 图书馆礼仪广场西口
      [48, 84],      // 图书馆南广场东口
      [105, 86],     // 图书馆副楼东南路口
      [208, 142],    // 文俊西楼西北路口
      [335, 146],    // 文俊东西楼北通道
      [432, 102],    // 东天桥南口 / 文渊楼西北侧
      [575, 112],
      [715, 128],
      [806, 142]
    ]
  },
  {
    id: 'science-east-avenue',
    name: '格物路（理工科与至善湖西岸主校道）',
    enName: 'Gewu Science Ave',
    type: 'campus_loop',
    width: 11.5,
    sidewalkWidth: 2.8,
    hasCurb: true,
    points: [
      [-145, 335],
      [-138, 220],
      [-140, 142],   // 理科南楼东门前
      [-148, 78],    // 校训塔广场西侧与孔子圣像南
      [-159, 32],    // 理科北楼东门与至善湖西南岸之间
      [-164, -10],   // 跨合益围涌西出水石桥
      [-164, -24],   // 博雅桥西桥头与德馨亭过街口
      [-165, -56],   // 至善湖西岸林荫道
      [-162, -118],  // 至善湖西北岸桃李园路口
      [-86, -142],   // 创新大楼东南转弯口
      [-78, -188],   // 创新大楼东主入口大道
      [-38, -295],
      [8, -358]
    ]
  },
  {
    id: 'science-mid-cross',
    name: '理学实验横街',
    enName: 'Science Lab Lane',
    type: 'campus_loop',
    width: 9.8,
    sidewalkWidth: 2.2,
    hasCurb: true,
    points: [
      [-342, -138],
      [-298, -78],
      [-212, -56],
      [-165, -56]
    ]
  },
  {
    id: 'science-north-cross',
    name: '抗震与创新北街',
    enName: 'Seismic & Innovation Lane',
    type: 'campus_loop',
    width: 9.8,
    sidewalkWidth: 2.2,
    hasCurb: true,
    isCurveSmooth: false,
    points: [
      [-334, -237],
      [-245, -237],
      [-152, -237],
      [-68, -237]
    ]
  },
  {
    id: 'humanities-mid-avenue',
    name: '博学中街（文科楼群内环道）',
    enName: 'Boxue Humanities St',
    type: 'campus_loop',
    width: 10.8,
    sidewalkWidth: 2.6,
    hasCurb: true,
    points: [
      [100, 240],
      [210, 240],
      [340, 246],
      [438, 255],
      [532, 240],
      [645, 234],
      [765, 225]
    ]
  },
  {
    id: 'living-north-avenue',
    name: '菊兰北路（生活区北环校道 · 跨合益围涌北桥）',
    enName: 'Julan North Rd',
    type: 'campus_loop',
    width: 10.8,
    sidewalkWidth: 2.4,
    hasCurb: true,
    points: [
      [168, -382],
      [275, -382],
      [360, -372],   // 北/中快递驿站门前
      [444, -344],   // 跨越合益围涌（菊兰北路石桥）
      [540, -342],
      [655, -312]
    ]
  },
  {
    id: 'living-julan-cross',
    name: '菊兰中街（合益围涌东岸林荫车行道）',
    enName: 'Julan East-Creek St',
    type: 'campus_loop',
    width: 9.8,
    sidewalkWidth: 2.2,
    hasCurb: true,
    points: [
      [444, -344],   // 北接菊兰北路石桥东口
      [418, -304],   // 兰苑2栋西侧
      [414, -274],   // 菊兰步桥东桥头与兰苑1栋(7-11)路口
      [410, -212],   // 校医室北侧
      [408, -142]    // 南接广大路
    ]
  },
  {
    id: 'living-zhumei-cross',
    name: '竹梅中街',
    enName: 'Zhumei Central St',
    type: 'campus_loop',
    width: 10.2,
    sidewalkWidth: 2.4,
    hasCurb: true,
    isCurveSmooth: false,
    points: [
      [510, -142],
      [510, -60],
      [510, 28]
    ]
  },

  // ==================== 四级：浅灰水泥混凝土道路（宿舍楼间通道、食堂后勤通道、实验重型场地道） ====================
  {
    id: 'juyuan-inner-concrete',
    name: '菊苑U型宿舍组团中央水泥通道',
    enName: 'Juyuan Courtyard Concrete Lane',
    type: 'concrete_lane',
    width: 8.6,
    hasCurb: true,
    isCurveSmooth: false,
    points: [
      [174, -304],   // 西接红棉路
      [268, -304],   // 贯穿菊苑6栋对望U型合院中心
      [352, -296]    // 东接菊二后方临溪水泥道
    ]
  },
  {
    id: 'juyuan-east-creek-concrete',
    name: '菊二宿舍后方—菊苑饭堂临溪水泥支道',
    enName: 'Juyuan-2 Creekside Concrete Lane',
    type: 'concrete_lane',
    width: 7.4,
    hasCurb: true,
    points: [
      [352, -372],   // 北接菊兰北路
      [352, -296],   // 菊苑B21与菊二东侧后方
      [352, -274],   // 衔接菊兰步桥西引道
      [350, -226],   // 菊苑饭堂东后勤口
      [318, -172]    // 南汇入广大路
    ]
  },
  {
    id: 'juyuan-canteen-front-concrete',
    name: '菊苑饭堂北侧—菊一/菊二生活水泥连道',
    enName: 'Juyuan Canteen North Concrete Lane',
    type: 'concrete_lane',
    width: 7.2,
    hasCurb: true,
    isCurveSmooth: false,
    points: [
      [168, -248],
      [275, -248],
      [350, -248]
    ]
  },
  {
    id: 'lanyuan-inner-concrete',
    name: '兰苑U型宿舍组团中央水泥通道',
    enName: 'Lanyuan Courtyard Concrete Lane',
    type: 'concrete_lane',
    width: 8.6,
    hasCurb: true,
    isCurveSmooth: false,
    points: [
      [414, -274],   // 西接菊兰中街与菊兰步桥东口
      [532, -277],   // 贯穿兰苑1-5栋与榕轩合院中心
      [614, -274],   // 兰苑东侧通道
      [655, -312]    // 东北接星光下道
    ]
  },
  {
    id: 'lanyuan-east-service-concrete',
    name: '兰苑东侧—兰苑饭堂后勤水泥路',
    enName: 'Lanyuan Canteen Service Concrete Lane',
    type: 'concrete_lane',
    width: 7.2,
    hasCurb: true,
    isCurveSmooth: false,
    points: [
      [614, -328],
      [614, -274],
      [614, -202],
      [614, -160]
    ]
  },
  {
    id: 'zhuyuan-inner-concrete',
    name: '竹苑B11–B15宿舍组团水泥内街',
    enName: 'Zhuyuan Dorm Concrete Lane',
    type: 'concrete_lane',
    width: 8.0,
    hasCurb: true,
    isCurveSmooth: false,
    points: [
      [322, -67],
      [408, -67],
      [510, -64]
    ]
  },
  {
    id: 'meiyuan-inner-concrete',
    name: '梅苑新老宿舍组团水泥内街',
    enName: 'Meiyuan Dorm Concrete Lane',
    type: 'concrete_lane',
    width: 8.2,
    hasCurb: true,
    isCurveSmooth: false,
    points: [
      [510, -56],
      [624, -54],
      [748, -42]
    ]
  },
  {
    id: 'library-north-service-concrete',
    name: '图书馆北侧采编与设备后勤水泥道',
    enName: 'Library North Service Concrete Rd',
    type: 'concrete_lane',
    width: 6.8,
    hasCurb: true,
    isCurveSmooth: false,
    points: [
      [-56, -46],
      [6, -48],
      [64, -44]
    ]
  },
  {
    id: 'engineering-yard-concrete',
    name: '工程抗震实验大厅重载水泥通道',
    enName: 'Seismic Lab Heavy Concrete Lane',
    type: 'concrete_lane',
    width: 8.8,
    hasCurb: true,
    isCurveSmooth: false,
    points: [
      [-332, -296],
      [-228, -296],
      [-168, -296],
      [-168, -237]
    ]
  },

  // ==================== 五级：礼仪中轴、环湖360°碧道、合益围涌两岸步道与桥头人行步道网 ====================
  {
    id: 'central-ceremonial-axis',
    name: '图书馆中心广场礼仪中轴大道',
    enName: 'Library Central Plaza Axis',
    type: 'pedestrian_axis',
    width: 28,
    hasCurb: true,
    points: [
      [21.6, 454],
      [18.5, 405],
      [16.5, 368],
      [13.5, 330],
      [10.0, 275],
      [7.0, 210],
      [3.5, 132],
      [1.0, 52]
    ]
  },
  {
    id: 'central-plaza-south-walk',
    name: '图书馆中心广场南横步道',
    enName: 'Central Plaza South Walk',
    type: 'campus_walkway',
    width: 8.0,
    hasCurb: true,
    points: [
      [-138, 220],
      [-32, 218],
      [8, 218],
      [102, 240]
    ]
  },
  {
    id: 'red-culture-gallery-walk',
    name: '党建红色文化长廊步道',
    enName: 'Red Culture Gallery Promenade',
    type: 'warm_plaza_walk',
    width: 8.6,
    hasCurb: true,
    points: [
      [102, 248],    // 《地球上的红飘带》雕塑起点
      [86, 178],     // 中心广场东翼红色文化长廊
      [78, 108],     // 图书馆副楼南口
      [48, 84]       // 汇入图书馆南广场
    ]
  },
  {
    id: 'tower-plaza-walk',
    name: '校训塔—图书馆西礼仪连道',
    enName: 'Motto Tower to Library Promenade',
    type: 'pedestrian_axis',
    width: 18,
    hasCurb: true,
    isCurveSmooth: false,
    points: [
      [-148, 60.4],  // 接格物路与理科楼过街口
      [-88, 60.4],   // 校训塔同心圆广场中心
      [-32, 54],     // 图书馆南广场西侧
      [2, 52]        // 图书馆礼仪大台阶前
    ]
  },
  {
    id: 'lake-east-walk',
    name: '至善湖东岸（图书馆西岸）书香滨水步道',
    enName: 'Library West Shore Promenade',
    type: 'warm_plaza_walk',
    width: 8.8,
    hasCurb: true,
    points: [
      [-62, 56],     // 校训塔东连廊北口
      [-64, 16],     // 图书馆西侧亲水广场南段
      [-66, -19],    // 博雅桥东桥头集散广场
      [-61, -54],    // 图书馆西北角荷花湾口
      [-58, -94]     // 至善湖东北湾步道
    ]
  },
  {
    id: 'lake-north-overpass-walk',
    name: '至善湖北岸—图书馆北—商中天桥连接步道',
    enName: 'Zhishan North to Overpass Walk',
    type: 'campus_walkway',
    width: 7.8,
    hasCurb: true,
    points: [
      [-158, -118],  // 至善湖西北桃李园口
      [-118, -124],  // 跨合益围涌连湖水口石拱小涵桥
      [-76, -112],   // 至善湖东北岸观景口
      [-48, -62],    // 图书馆西北绿荫转角
      [8, -56],      // 图书馆北侧漫步广场
      [58, -42],     // 图书馆东北单车港湾与树阵
      [89, -15]      // 直达中环西路商中过街天桥南梯道口
    ]
  },
  {
    id: 'lake-ring-west-walk',
    name: '至善湖西岸（德馨亭—桃李园）环湖碧道',
    enName: 'Zhishan West Shore Dexin Walk',
    type: 'campus_walkway',
    width: 6.4,
    hasCurb: true,
    points: [
      [-158, -118],  // 北接桃李园路口
      [-152, -84],   // 西北自然景石曲岸
      [-146, -54],   // 德馨亭北侧林荫岸线
      [-133, -33],   // 德馨亭临水岬角小广场
      [-131, -21],   // 博雅桥西桥头广场
      [-142, 8],     // 西南岸垂榕水湾
      [-126, 40],    // 孔子圣像人文广场
      [-88, 34],     // 校训塔北侧临湖观景平台
      [-62, 42]      // 闭合回图书馆西岸滨水步道
    ]
  },
  {
    id: 'boya-science-connector',
    name: '博雅桥西口—理科南北楼学术连通道',
    enName: 'Boya Bridge to Science Cluster Walk',
    type: 'warm_plaza_walk',
    width: 9.2,
    hasCurb: true,
    points: [
      [-131, -21],   // 博雅桥西桥头广场
      [-164, -22],   // 跨越格物路斑马线
      [-186, 4],     // 理科北楼东入口前广场
      [-216, 86]     // 贯穿理科北楼与理科南楼中央合院
    ]
  },
  {
    id: 'heyiwei-west-greenway',
    name: '合益围涌（菊兰溪）西岸亲水碧道（菊二后方滨水漫步道）',
    enName: 'Heyiwei Creek West Bank Walk',
    type: 'campus_walkway',
    width: 4.8,
    hasCurb: true,
    points: [
      [480, -386],
      [432, -348],
      [394, -306],
      [373, -274],   // 菊二宿舍后方 & 菊兰步桥西桥头！
      [363, -228],   // 菊苑饭堂东侧溪畔
      [338, -186],   // 接门诊部跨涌桥西侧
      [288, -168],
      [212, -158],
      [142, -148]
    ]
  },
  {
    id: 'heyiwei-east-greenway',
    name: '合益围涌（菊兰溪）东岸兰苑亲水碧道',
    enName: 'Heyiwei Creek East Bank Walk',
    type: 'campus_walkway',
    width: 4.8,
    hasCurb: true,
    points: [
      [498, -372],
      [452, -336],
      [414, -300],
      [395, -273],   // 兰苑1栋前 & 菊兰步桥东桥头！
      [385, -226],
      [360, -178]
    ]
  },
  {
    id: 'julan-footbridge-connector',
    name: '菊兰步桥跨溪步道（菊二/菊苑饭堂 ↔ 合益围涌 ↔ 兰苑）',
    enName: 'Julan Creek Footbridge Walk',
    type: 'warm_plaza_walk',
    width: 6.0,
    hasCurb: true,
    isCurveSmooth: false,
    points: [
      [352, -275],   // 菊二后方水泥支道
      [373, -274],   // 菊兰步桥西桥头小广场
      [395, -273],   // 菊兰步桥东桥头小广场
      [414, -274],   // 跨菊兰中街斑马线直入兰苑1栋(7-11)与兰苑内街
      [456, -275]
    ]
  },
  {
    id: 'heyiwei-west-outfall-walk',
    name: '教学区合益围涌西段（格物路—西门北）溪畔步道',
    enName: 'Heyiwei West Outfall Trail',
    type: 'campus_walkway',
    width: 4.6,
    hasCurb: true,
    points: [
      [-142, -16],
      [-164, -16],
      [-218, -35],
      [-272, -55],
      [-332, -71],
      [-402, -71],
      [-476, -73]
    ]
  },
  {
    id: 'library-east-annex-walk',
    name: '图书馆东翼—副楼校史馆—商中天桥东步道',
    enName: 'Library East & Annex Promenade',
    type: 'warm_plaza_walk',
    width: 8.6,
    hasCurb: true,
    points: [
      [48, 84],
      [58, 34],
      [68, -8],
      [89, -15]
    ]
  },
  {
    id: 'overpass-commercial-spine',
    name: '天桥北口—广大商业中心中央步行主街',
    enName: 'Overpass to Commercial Center Spine',
    type: 'warm_plaza_walk',
    width: 14.0,
    hasCurb: true,
    points: [
      [118, -56],
      [176, -68],
      [230, -89],
      [278, -148],
      [318, -214]
    ]
  },
  {
    id: 'science-courtyard-axis',
    name: '理科南楼—理科北楼合院连廊步道',
    enName: 'Science South-North Courtyard Walk',
    type: 'campus_walkway',
    width: 10.0,
    hasCurb: true,
    isCurveSmooth: false,
    points: [
      [-282, 86],
      [-208, 86],
      [-146, 86]
    ]
  },
  {
    id: 'science-west-lab-walk',
    name: '理学实验楼—电信计算机楼科研连道',
    enName: 'Science Lab to EIC Walk',
    type: 'campus_walkway',
    width: 8.2,
    hasCurb: true,
    points: [
      [-328, 36],
      [-304, -52],
      [-238, -96],
      [-165, -172]
    ]
  },
  {
    id: 'humanities-west-lane',
    name: '文清—文新庭院步道',
    enName: 'Wenqing-Wenxin Courtyard Walk',
    type: 'campus_walkway',
    width: 8.8,
    hasCurb: true,
    isCurveSmooth: false,
    points: [
      [210, 142],
      [210, 240],
      [210, 344]
    ]
  },
  {
    id: 'humanities-east-lane',
    name: '文新—文逸庭院步道',
    enName: 'Wenxin-Wenyi Courtyard Walk',
    type: 'campus_walkway',
    width: 8.8,
    hasCurb: true,
    isCurveSmooth: false,
    points: [
      [340, 146],
      [340, 246],
      [356, 362]
    ]
  },
  {
    id: 'wenyuan-wenji-walk',
    name: '文渊楼—文济楼—演艺中心学术步道',
    enName: 'Wenyuan-Wenji Smart Campus Walk',
    type: 'warm_plaza_walk',
    width: 9.0,
    hasCurb: true,
    points: [
      [496, 110],
      [568, 172],
      [552, 240],
      [548, 312]
    ]
  },
  {
    id: 'east-bridge-south-walk',
    name: '东天桥文俊楼接驳步道',
    enName: 'East Overpass South Walk',
    type: 'campus_walkway',
    width: 8.2,
    hasCurb: true,
    points: [
      [340, 146],
      [382, 108],
      [381, 68]
    ]
  },
  {
    id: 'clinic-front-walk',
    name: '校医室（门诊部）无障碍入户支道',
    enName: 'Campus Clinic Entrance Walk',
    type: 'campus_walkway',
    width: 9.2,
    hasCurb: true,
    isCurveSmooth: false,
    points: [
      [426, -142],
      [426, -171]
    ]
  },
  {
    id: 'juyuan-north-south-walk',
    name: '菊苑西院南北红砖步道',
    enName: 'Juyuan West Alley Brick Walk',
    type: 'campus_walkway',
    width: 6.2,
    hasCurb: true,
    isCurveSmooth: false,
    points: [
      [242, -378],
      [242, -304],
      [242, -248]
    ]
  },
  {
    id: 'juyuan-east-alley-walk',
    name: '菊苑东院（菊二—B21）南北红砖步道',
    enName: 'Juyuan East Alley Brick Walk',
    type: 'campus_walkway',
    width: 6.2,
    hasCurb: true,
    isCurveSmooth: false,
    points: [
      [294, -376],
      [294, -304],
      [294, -248]
    ]
  },
  {
    id: 'lanyuan-north-south-walk',
    name: '兰苑组团—兰苑饭堂庭院红砖步道',
    enName: 'Lanyuan to Canteen Brick Walk',
    type: 'campus_walkway',
    width: 6.8,
    hasCurb: true,
    points: [
      [532, -342],
      [532, -277],
      [558, -218]
    ]
  },
  {
    id: 'zhuyuan-courtyard-walk',
    name: '竹苑U型宿舍组团南北步街',
    enName: 'Zhuyuan Dorm Cluster Walk',
    type: 'campus_walkway',
    width: 7.4,
    hasCurb: true,
    isCurveSmooth: false,
    points: [
      [408, -142],
      [408, -67],
      [382, 22]
    ]
  },
  {
    id: 'meiyuan-courtyard-walk',
    name: '梅苑宿舍组团至梅苑饭堂步街',
    enName: 'Meiyuan Dorm Cluster Walk',
    type: 'campus_walkway',
    width: 7.8,
    hasCurb: true,
    points: [
      [624, -155],
      [624, -54],
      [748, -24],
      [796, -21]
    ]
  },
  {
    id: 'sports-courts-east-walk',
    name: '室外球场群—何世杰体育馆—菊苑西连接步道',
    enName: 'Sports Courts to Juyuan Walk',
    type: 'campus_walkway',
    width: 7.2,
    hasCurb: true,
    points: [
      [90, -280],
      [174, -295]
    ]
  }
];

/**
 * 26 处真实路口人行横道斑马线与停止线（新增菊兰步桥东口过菊兰中街、菊苑西门过红棉路、学2门等）
 */
export const CAMPUS_CROSSWALKS: CrosswalkDef[] = [
  { x: 22, z: 434, width: 11.8, length: 4.8, rotY: 1.54 },
  { x: 15, z: 502, width: 20.8, length: 5.5, rotY: 1.55 },
  { x: -476, z: 48, width: 20.8, length: 5.2, rotY: 0.14 },
  { x: 2, z: 84, width: 11.2, length: 4.8, rotY: 1.54 },
  { x: -44, z: 85, width: 11.2, length: 4.6, rotY: 1.52 },
  { x: 52, z: 84, width: 11.2, length: 4.6, rotY: 1.54 },
  { x: -164, z: -22, width: 11.2, length: 4.8, rotY: 0.04 },
  { x: -147, z: 78, width: 11.2, length: 4.8, rotY: 0.05 },
  { x: 84, z: -47, width: 32.0, length: 5.8, rotY: 1.15 },
  { x: 372, z: 45, width: 32.0, length: 5.8, rotY: 1.44 },
  { x: 760, z: 82, width: 32.0, length: 5.8, rotY: 1.48 },
  { x: 132, z: -84, width: 12.6, length: 4.8, rotY: -0.35 },
  { x: 174, z: -304, width: 12.6, length: 4.8, rotY: 0.06 },  // 菊苑西门过红棉路往室外球场斑马线
  { x: 414, z: -274, width: 9.6, length: 4.6, rotY: 0.08 },   // 菊兰步桥东口过菊兰中街入兰苑1栋斑马线！
  { x: 408, z: -142, width: 13.6, length: 4.8, rotY: 1.56 },
  { x: 156, z: -34, width: 10.6, length: 4.6, rotY: 0.92 },
  { x: 225, z: -172, width: 13.6, length: 4.8, rotY: 1.45 },
  { x: 318, z: -170, width: 13.6, length: 4.8, rotY: 1.48 },
  { x: 510, z: -142, width: 13.6, length: 4.8, rotY: 1.56 },
  { x: 605, z: -158, width: 13.6, length: 4.8, rotY: 1.38 },
  { x: 748, z: -22, width: 11.6, length: 4.8, rotY: 0.08 },
  { x: 168, z: -382, width: 12.6, length: 4.8, rotY: 1.55 },
  { x: 360, z: -372, width: 10.6, length: 4.6, rotY: 1.42 },  // 北快递驿站门前斑马线
  { x: -45, z: -358, width: 11.6, length: 4.8, rotY: 1.56 },
  { x: 210, z: 344, width: 11.8, length: 4.6, rotY: 1.56 },
  { x: 545, z: 410, width: 11.8, length: 4.8, rotY: 1.42 }
];

/**
 * 6 处真实中国大学校园“消防通道 禁止占用”黄黑网格标线（布设于宿舍区出入口、图书馆北后勤口、校医院救护车口、体育馆口）
 */
export const CAMPUS_FIRE_LANES: FireLaneDef[] = [
  { x: 184, z: -304, width: 8.2, length: 4.5, rotY: 0.0 },    // 菊苑西消防出入口
  { x: 426, z: -152, width: 8.6, length: 4.6, rotY: 1.57 },   // 校医室（门诊部）救护消防通道
  { x: 424, z: -274, width: 8.2, length: 4.5, rotY: 0.0 },    // 兰苑西消防出入口
  { x: 408, z: -130, width: 7.8, length: 4.4, rotY: 1.57 },   // 竹苑北消防出入口
  { x: 6, z: -48, width: 9.0, length: 4.6, rotY: 0.04 },      // 图书馆北消防扑救面
  { x: 168, z: -396, width: 9.2, length: 4.6, rotY: 0.0 }     // 何世杰体育馆南消防口
];

export const CAMPUS_SPEED_BUMPS: SpeedBumpDef[] = [
  { x: -12, z: 431, width: 11.0, rotY: 1.45 },
  { x: 62, z: 424, width: 11.0, rotY: 1.32 },
  { x: -368, z: 54, width: 10.6, rotY: 1.24 },
  { x: 146, z: -118, width: 13.0, rotY: -0.42 },
  { x: 378, z: -158, width: 13.0, rotY: 1.35 },
  { x: 568, z: -150, width: 13.0, rotY: 1.42 },
  { x: 172, z: -250, width: 12.0, rotY: 0.12 },
  { x: -139, z: 178, width: 10.6, rotY: 0.0 },
  { x: -85, z: -138, width: 10.6, rotY: 0.35 },
  { x: 750, z: 18, width: 11.0, rotY: 0.2 }
];

export const CAMPUS_ROAD_SIGNS: RoadSignDef[] = [
  { x: 34, z: 428, rotY: 0.1, roadName: '环校南路', enName: 'South Campus Ring Rd', dirHint: '← 行政西楼 · 图书馆广场 · 文清楼 →' },
  { x: -14, z: 76, rotY: 0.05, roadName: '至善北路', enName: 'Zhishan North Ave', dirHint: '← 校训塔/至善湖 · 图书馆 · 红色长廊 →' },
  { x: -64, z: -10, rotY: -1.48, roadName: '环湖碧道', enName: 'Zhishan Lakeside Walk', dirHint: '← 校训塔广场 · 博雅桥/德馨亭 · 图书馆 →' },
  { x: -154, z: -15, rotY: 1.52, roadName: '格物路', enName: 'Gewu Science Ave', dirHint: '← 创新大楼/理北 · 德馨亭/博雅桥 →' },
  { x: -140, z: 84, rotY: 0.65, roadName: '格物路', enName: 'Gewu Science Ave', dirHint: '← 至善湖/理科北楼 · 行政西楼 →' },
  { x: -392, z: 46, rotY: 1.2, roadName: '环校西路', enName: 'West Campus Ring Rd', dirHint: '← 北区田径场 · 西门 · 理科南楼 →' },
  { x: -84, z: -178, rotY: -0.9, roadName: '格物路', enName: 'Gewu Science Ave', dirHint: '← 北区田径场 · 创新大楼 · 至善湖 →' },
  { x: 217, z: 248, rotY: -0.4, roadName: '博学中街', enName: 'Boxue Humanities St', dirHint: '← 行政东楼 · 文清/文新 · 文渊楼 →' },
  { x: 538, z: 404, rotY: 0.15, roadName: '环校南路', enName: 'South Campus Ring Rd', dirHint: '← 文逸楼 · 演艺中心 · 南1门 →' },
  { x: 128, z: -64, rotY: 0.55, roadName: '广大路', enName: 'Guangda Ave', dirHint: '← 商中天桥/图书馆 · 广大商中/四苑 →' },
  { x: 146, z: -102, rotY: 1.15, roadName: '红棉路', enName: 'Hongmian Rd', dirHint: '← 广大商中 · 菊苑/何世杰体育馆 →' },
  { x: 368, z: -266, rotY: 0.15, roadName: '合益围涌碧道', enName: 'Heyiwei Creek Walk', dirHint: '← 菊二宿舍/菊苑饭堂 · 菊兰步桥 · 兰苑 →' },
  { x: 402, z: -134, rotY: 0.12, roadName: '广大路', enName: 'Guangda Ave', dirHint: '← 广大商中/菊苑饭堂 · 校医室/兰苑 →' },
  { x: 502, z: -134, rotY: 0.35, roadName: '竹梅中街', enName: 'Zhumei Central St', dirHint: '← 竹苑宿舍 · 兰苑饭堂 · 梅苑宿舍 →' },
  { x: 420, z: -262, rotY: 1.35, roadName: '菊兰中街', enName: 'Julan East-Creek St', dirHint: '← 兰苑1栋(7-11) · 菊兰步桥 · 校医室 →' },
  { x: 740, z: -16, rotY: -1.35, roadName: '环校东路', enName: 'East Campus Ring Rd', dirHint: '← 梅苑宿舍 · 梅苑饭堂 · 南1门 →' },
  { x: 176, z: -374, rotY: -0.25, roadName: '红棉路', enName: 'Hongmian Rd', dirHint: '← 北区田径场 · 何世杰体育馆 · 菊苑 →' }
];

export const CAMPUS_BUS_STOPS: BusStopDef[] = [
  { x: 64, z: -52, rotY: 0.92, stationName: '广大站（中环西路）', routesLabel: '大学城环线1/2 · 番202 · 383路' },
  { x: 148, z: -6, rotY: -2.22, stationName: '广大生活区站', routesLabel: '大学城环线1/2 · 夜50 · 节假日专线' },
  { x: 56, z: 486, rotY: 0.02, stationName: '广大正门站（外环西）', routesLabel: '383路 · 大学城专线4 · 环岛观光线' },
  { x: -460, z: 12, rotY: 1.42, stationName: '广大西门站', routesLabel: '外环西路环岛小巴 · 滨江绿道接驳' }
];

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
  { id: 'n_lake_east', x: -66, z: -19, label: '博雅桥东桥头（图书馆西岸）' },
  { id: 'n_boya_lake_west', x: -131, z: -21, label: '博雅桥西桥头（德馨亭畔）' },
  { id: 'n_dexin', x: -133, z: -33, label: '德馨亭观景平台' },
  { id: 'n_lake_nw', x: -124, z: -118, label: '至善湖西北（桃李园）' },
  { id: 'n_lib_north', x: 8, z: -54, label: '图书馆北漫步道' },
  { id: 'n_lib_east', x: 66, z: 34, label: '图书馆—副楼学术内院' },
  { id: 'n_boya_sw', x: 89, z: -15, label: '商中天桥教学区端' },
  { id: 'n_boya_ne', x: 118, z: -56, label: '商中天桥生活区端' },
  { id: 'n_comm_west', x: 142, z: -115, label: '广大商中西路口' },
  { id: 'n_comm_south', x: 195, z: -12, label: '广大商中南门' },
  { id: 'n_comm_north', x: 225, z: -172, label: '广大商中北口' },
  { id: 'n_guangda_mid', x: 318, z: -170, label: '菊苑饭堂南路口' },
  { id: 'n_comm_se', x: 308, z: -14 },
  { id: 'n_zhuyuan_gate', x: 378, z: 24, label: '学2门/东天桥北' },
  { id: 'n_east_bridge_s', x: 382, z: 72, label: '东天桥教学区端' },
  { id: 'n_julan_s', x: 408, z: -142, label: '广大路/菊兰街口' },
  { id: 'n_clinic_front', x: 426, z: -146, label: '校医室（门诊部）门前' },
  { id: 'n_zhumei_n', x: 510, z: -142, label: '兰苑饭堂南路口' },
  { id: 'n_zhumei_mid', x: 510, z: -60, label: '竹苑/梅苑中街' },
  { id: 'n_lanyuan_e', x: 635, z: -165, label: '兰苑饭堂东口' },
  { id: 'n_juyuan_inner', x: 268, z: -304, label: '菊苑U型组团中心' },
  { id: 'n_juyuan2_creek_w', x: 372, z: -274, label: '菊二后方 · 菊兰步桥西口' },
  { id: 'n_julan_bridge_e', x: 396, z: -273, label: '菊兰步桥东口 · 兰苑西岸' },
  { id: 'n_lanyuan_inner', x: 532, z: -277, label: '兰苑U型组团中心' },
  { id: 'n_juyuan_can', x: 350, z: -226, label: '菊苑饭堂东临溪道' },
  { id: 'n_hongmian_mid', x: 172, z: -295, label: '红棉路菊苑西口' },
  { id: 'n_parcel_n', x: 360, z: -372, label: '北/中快递驿站门前' },
  { id: 'n_julan_n', x: 444, z: -344, label: '菊兰北路石桥' },
  { id: 'n_lanyuan_n', x: 540, z: -342, label: '兰苑北门' },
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
  { id: 'n_sci_north', x: -164, z: -22, label: '理科北楼东/博雅桥西过街口' },
  { id: 'n_lake_west', x: -165, z: -56, label: '至善湖西岸格物道' },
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
  ['n_gate_main', 'n_south_plaza'],
  ['n_south_plaza', 'n_admin_plaza'],
  ['n_admin_plaza', 'n_plaza_south'],
  ['n_plaza_south', 'n_plaza_north'],
  ['n_plaza_north', 'n_lib_front'],
  ['n_plaza_north', 'n_tower'],
  ['n_lib_front', 'n_tower'],
  ['n_tower', 'n_lake_east'],
  ['n_lib_front', 'n_lake_east'],
  ['n_lake_east', 'n_boya_lake_west'], // 跨至善湖博雅桥
  ['n_boya_lake_west', 'n_dexin'],
  ['n_boya_lake_west', 'n_sci_north'],
  ['n_dexin', 'n_lake_west'],
  ['n_lake_east', 'n_lib_north'],
  ['n_lib_north', 'n_lake_nw'],
  ['n_lib_north', 'n_boya_sw'],
  ['n_tower', 'n_sci_cross'],
  ['n_lib_front', 'n_lib_east'],
  ['n_lib_east', 'n_boya_sw'],
  ['n_boya_sw', 'n_boya_ne'], // 跨中环西路商中过街天桥

  ['n_boya_ne', 'n_comm_west'],
  ['n_boya_ne', 'n_comm_south'],
  ['n_comm_west', 'n_comm_north'],
  ['n_comm_west', 'n_hongmian_mid'],
  ['n_hongmian_mid', 'n_gym'],
  ['n_hongmian_mid', 'n_juyuan_inner'],
  ['n_juyuan_inner', 'n_juyuan2_creek_w'],
  ['n_juyuan2_creek_w', 'n_julan_bridge_e'], // 跨越菊二后方合益围涌【菊兰步桥】直达兰苑！
  ['n_julan_bridge_e', 'n_lanyuan_inner'],
  ['n_julan_bridge_e', 'n_julan_s'],
  ['n_julan_bridge_e', 'n_julan_n'],
  ['n_juyuan2_creek_w', 'n_juyuan_can'],
  ['n_juyuan_can', 'n_guangda_mid'],
  ['n_juyuan2_creek_w', 'n_parcel_n'],
  ['n_comm_north', 'n_guangda_mid'],
  ['n_comm_south', 'n_comm_se'],
  ['n_comm_se', 'n_zhuyuan_gate'],
  ['n_guangda_mid', 'n_julan_s'],
  ['n_julan_s', 'n_clinic_front'],
  ['n_clinic_front', 'n_zhumei_n'],
  ['n_zhumei_n', 'n_zhumei_mid'],
  ['n_zhumei_n', 'n_lanyuan_e'],
  ['n_lanyuan_inner', 'n_lanyuan_e'],
  ['n_lanyuan_e', 'n_ring_ne'],
  ['n_ring_ne', 'n_meiyuan_e'],
  ['n_meiyuan_e', 'n_south1_gate'],
  ['n_gym', 'n_parcel_n'],
  ['n_parcel_n', 'n_julan_n'],
  ['n_julan_n', 'n_lanyuan_n'],
  ['n_lanyuan_n', 'n_lanyuan_inner'],
  ['n_lanyuan_n', 'n_ring_ne'],

  ['n_zhuyuan_gate', 'n_east_bridge_s'], // 跨东侧文俊—竹苑天桥
  ['n_east_bridge_s', 'n_wenjun_n'],
  ['n_east_bridge_s', 'n_wenyuan_n'],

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
