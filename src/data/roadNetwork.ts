import { galleryPath, galleryHalf } from './cultureGallery';
import { entries } from './campusSurvey';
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

// 米制道路近似中心线，名称及铺装类型含建模分类。
export const CAMPUS_ROADS: RoadPolyline[] = [
  {
    id: 'outer-ring-west',
    name: '大学城外环西路',
    enName: 'Outer Ring West Rd',
    type: 'municipal_ring',
    width: 22,
    sidewalkWidth: 3.4,
    hasMedian: true,
    hasCurb: true,
    points: [[-182,-643], [-256,-445], [-423,-243], [-461,-112], [-476,38], [-465,246], [-431,402], [-384,460], [-125,492], [22,502], [185,504], [415,482], [685,432], [920,355]]
  },
  {
    id: 'riverside-greenway',
    name: '外环滨江骑行绿道',
    enName: 'Pearl River Greenway',
    type: 'greenway',
    width: 4.8,
    hasCurb: true,
    points: [[-197,-643], [-269,-451], [-435,-250], [-475,-116], [-490,38], [-479,246], [-445,402], [-398,471], [-132,506], [22,515], [185,517], [418,495], [688,445]]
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
    points: [[360,-485], [230,-370], [155,-238], [121,-137], [120,-54], [139,-4], [199,62], [274,103], [408,130], [600,150], [829,173], [1000,190]]
  },
  {
    id: 'inner-ring-west',
    name: '大学城内环西路（星光下道）',
    enName: 'Inner Ring West / Xingguang Rd',
    type: 'municipal_ring',
    width: 20,
    sidewalkWidth: 3.2,
    hasCurb: true,
    points: [[318,-590], [509,-420], [655,-312], [835,-182], [955,-75]]
  },

  {
    id: 'guangda-road',
    name: '大学城广大路',
    enName: 'Guangda Ave (Nanwu Rd)',
    type: 'campus_main',
    width: 14,
    sidewalkWidth: 3.2,
    hasCurb: true,
    points: [[236,-308], [277,-252], [311,-211], [376,-159], [439,-102], [514,-56], [610,-39], [752,-34], [822,-68]]
  },
  {
    id: 'hongmian-road',
    name: '红棉路（学4门 / 教4门主干道）',
    enName: 'Hongmian Rd',
    type: 'campus_main',
    width: 13,
    sidewalkWidth: 3.0,
    hasCurb: true,
    points: [[240,-342], [223,-310], [194,-253], [169,-196], [152,-133], [150,-52], [164,-14]]
  },
  {
    id: 'shangzhong-south-road',
    name: '商中南街（学3门—学2门沿街通道）',
    enName: 'Commercial South St',
    type: 'campus_loop',
    width: 11,
    sidewalkWidth: 2.8,
    hasCurb: true,
    points: [[164,-14], [223,36], [299,70], [313,86], [395,102]]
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
    points: [[-145,335], [-216,180], [-408,163], [-421,38], [-406,-122], [-380,-204], [-334,-310], [-235,-324], [-150,-321], [-98,-365], [4,-365], [98,-365], [172,-312]]
  },
  {
    id: 'sports-north-loop',
    name: '环校北路（体育场馆环线）',
    enName: 'North Sports Ring Rd',
    type: 'campus_loop',
    width: 10.5,
    sidewalkWidth: 2.4,
    hasCurb: true,
    points: [[-98,-365], [-109,-532], [-91,-626], [0,-647], [130,-624], [215,-540], [232,-463], [202,-391], [172,-312]]
  },
  {
    id: 'campus-ring-east',
    name: '环校东路（学1门 / 梅苑饭堂主干道）',
    enName: 'East Campus Ring Rd',
    type: 'campus_main',
    width: 12,
    sidewalkWidth: 2.8,
    hasCurb: true,
    points: [[829,173], [825,62], [822,-68], [768,-173], [735,-248]]
  },

  {
    id: 'teaching-north-avenue',
    name: '至善北路（教学区横贯校道）',
    enName: 'Zhishan North Ave',
    type: 'campus_loop',
    width: 11.5,
    sidewalkWidth: 2.8,
    hasCurb: true,
    points: [[-408,163], [-295,163], [-182,167], [0,167], [106,159], [201,138], [304,141], [408,156], [575,176], [715,190], [830,202]]
  },
  {
    id: 'science-east-avenue',
    name: '格物路（理工科与至善湖西岸主校道）',
    enName: 'Gewu Science Ave',
    type: 'campus_loop',
    width: 11.5,
    sidewalkWidth: 2.8,
    hasCurb: true,
    points: [[-145,335], [-159,225], [-182,167], [-182,78], [-182,-5], [-177,-106], [-169,-181], [-197,-260], [-235,-324]]
  },
  {
    id: 'science-mid-cross',
    name: '理学实验横街',
    enName: 'Science Lab Lane',
    type: 'campus_loop',
    width: 9.8,
    sidewalkWidth: 2.2,
    hasCurb: true,
    points: [[-406,-122], [-298,-113], [-212,-108], [-177,-106]]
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
    points: [[-380,-204], [-334,-159], [-233,-160], [-169,-181]]
  },
  {
    id: 'humanities-mid-avenue',
    name: '博学中街（文科楼群内环道）',
    enName: 'Boxue Humanities St',
    type: 'campus_loop',
    width: 10.8,
    sidewalkWidth: 2.6,
    hasCurb: true,
    points: [[134,245], [210,240], [340,246], [438,255], [532,240], [577,225], [734,216], [765,225]]
  },
  {
    id: 'living-north-avenue',
    name: '菊兰北路（学4门方向—北快递驿站—兰苑北校道）',
    enName: 'Julan North Rd',
    type: 'campus_loop',
    width: 10.6,
    sidewalkWidth: 2.4,
    hasCurb: true,
    points: [[240,-342], [314,-400], [362,-422], [446,-406], [517,-368], [608,-319], [655,-312]]
  },
  {
    id: 'living-julan-cross',
    name: '菊兰中街（合益围涌东岸林荫车行道）',
    enName: 'Julan East-Creek St',
    type: 'campus_loop',
    width: 9.6,
    sidewalkWidth: 2.2,
    hasCurb: true,
    points: [[517,-368], [559,-302], [605,-268], [624,-218], [606,-169]]
  },
  {
    id: 'living-zhumei-cross',
    name: '竹梅中街（竹苑—榕轩/梅苑分界车行道）',
    enName: 'Zhumei Central St',
    type: 'campus_loop',
    width: 10.2,
    sidewalkWidth: 2.4,
    hasCurb: true,
    isCurveSmooth: false,
    points: [[514,-56], [513,-25], [511,58], [506,140]]
  },

  {
    id: 'graduate-dorm-concrete',
    name: '学4门宿舍区院落水泥内街',
    enName: 'Graduate Dorm Courtyard Concrete Lane',
    type: 'concrete_lane',
    width: 7.4,
    hasCurb: true,
    isCurveSmooth: false,
    points: [[172,-312], [203,-400], [227,-441], [313,-401]]
  },
  {
    id: 'juyuan-inner-concrete',
    name: '菊苑1–5栋组团中央水泥内街',
    enName: 'Juyuan Courtyard Concrete Lane',
    type: 'concrete_lane',
    width: 8.4,
    hasCurb: true,
    points: [[223,-310], [254,-292], [301,-256], [358,-197], [376,-159]]
  },
  {
    id: 'juyuan-canteen-front-concrete',
    name: '菊苑饭堂北侧—菊一/菊二生活水泥连道',
    enName: 'Juyuan Canteen North Concrete Lane',
    type: 'concrete_lane',
    width: 7.2,
    hasCurb: true,
    points: [[277,-252], [298,-230], [337,-192], [376,-159]]
  },
  {
    id: 'lanyuan-inner-concrete',
    name: '兰苑1–5栋组团中央水泥内街',
    enName: 'Lanyuan Courtyard Concrete Lane',
    type: 'concrete_lane',
    width: 8.4,
    hasCurb: true,
    points: [[415,-212], [454,-181], [495,-156], [513,-143], [551,-111]]
  },
  {
    id: 'lanyuan-east-service-concrete',
    name: '兰苑东侧—兰苑饭堂后勤水泥路',
    enName: 'Lanyuan Canteen Service Concrete Lane',
    type: 'concrete_lane',
    width: 7.2,
    hasCurb: true,
    isCurveSmooth: false,
    points: [[608,-319], [624,-218], [606,-169], [560,-116], [538,-52]]
  },
  {
    id: 'zhuyuan-inner-concrete',
    name: '竹苑1–5栋组团中央水泥内街',
    enName: 'Zhuyuan Dorm Concrete Lane',
    type: 'concrete_lane',
    width: 8.0,
    hasCurb: true,
    points: [[312,22], [367,27], [393,33], [511,58]]
  },
  {
    id: 'meiyuan-inner-concrete',
    name: '梅苑1–10栋新老宿舍组团中央水泥内街',
    enName: 'Meiyuan Dorm Concrete Lane',
    type: 'concrete_lane',
    width: 8.2,
    hasCurb: true,
    points: [[513,8], [553,15], [638,22], [759,28]]
  },
  {
    id: 'library-north-service-concrete',
    name: '图书馆北侧采编与设备后勤水泥道',
    enName: 'Library North Service Concrete Rd',
    type: 'concrete_lane',
    width: 6.8,
    hasCurb: true,
    isCurveSmooth: false,
    points: [[-84,-5], [-75,-22], [-59,-42], [-35,-57], [0,-63], [35,-56], [58,-42], [76,-21], [83,-5]]
  },
  {
    id: 'engineering-yard-concrete',
    name: '工程抗震实验大厅重载水泥通道',
    enName: 'Seismic Lab Heavy Concrete Lane',
    type: 'concrete_lane',
    width: 8.8,
    hasCurb: true,
    isCurveSmooth: false,
    points: [[-334,-310], [-230,-307], [-197,-260], [-169,-181]]
  },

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
    points: [[-159,211], [-32,211], [8,211], [134,216]]
  },
  {
    id: 'culture-gallery-walk',
    name: '文化长廊首层步道（走向估算）',
    enName: 'Culture Gallery Walk',
    type: 'campus_walkway',
    width: galleryHalf*2,
    isCurveSmooth: false,
    points: galleryPath
  },
  {
    id: 'east-plaza-walk',
    name: '中轴广场东侧步道',
    enName: 'East Plaza Walk',
    type: 'warm_plaza_walk',
    width: 8.6,
    hasCurb: true,
    points: [[134,216], [120,167], [91,138], [59,141], [25,136]]
  },
  {
    id: 'tower-plaza-walk',
    name: '校训塔—图书馆西礼仪连道',
    enName: 'Motto Tower to Library Promenade',
    type: 'pedestrian_axis',
    width: 18,
    hasCurb: true,
    isCurveSmooth: false,
    points: [[-62,92], [-35,86], [1,85]]
  },
  {
    id: 'lake-east-walk',
    name: '至善湖东岸（图书馆西岸）书香滨水步道',
    enName: 'Library West Shore Promenade',
    type: 'warm_plaza_walk',
    width: 8.8,
    hasCurb: true,
    points: [[-62,92], [-47,73], [-41,54], [-51,42], [-78,40], [-84,18], [-84,-5]]
  },
  {
    id: 'lake-north-overpass-walk',
    name: '图书馆东侧—商中天桥连接步道',
    enName: 'Zhishan North to Overpass Walk',
    type: 'campus_walkway',
    width: 7.8,
    hasCurb: true,
    points: [[83,-5], [97,-9], [112,1], [117,10]]
  },
  {
    id: 'lake-ring-west-walk',
    name: '至善湖西岸（德馨亭—桃李园）环湖碧道',
    enName: 'Zhishan West Shore Dexin Walk',
    type: 'campus_walkway',
    width: 6.4,
    hasCurb: true,
    points: [[-169,-181], [-112,-147], [-125,-98], [-139,-74], [-143,-35], [-163,-5], [-153,28], [-162,63], [-156,111], [-117,151], [-73,145], [-21,143], [-19,98], [-38,81]]
  },
  {
    id: 'boya-science-connector',
    name: '博雅桥西口—理科南北楼学术连通道',
    enName: 'Boya Bridge to Science Cluster Walk',
    type: 'warm_plaza_walk',
    width: 9.2,
    hasCurb: true,
    points: [[-156,-5], [-182,-5], [-205,3], [-208,38]]
  },
  {
    id: 'heyiwei-west-greenway',
    name: '合益围涌（菊兰溪明涌段）西岸亲水碧道（菊二后方滨水步道）',
    enName: 'Heyiwei Creek West Bank Walk',
    type: 'campus_walkway',
    width: 4.6,
    hasCurb: true,
    points: [[471,-367], [441,-307], [420,-270], [393,-228], [367,-192], [360,-171]]
  },
  {
    id: 'heyiwei-east-greenway',
    name: '合益围涌（菊兰溪明涌段）东岸兰苑亲水碧道',
    enName: 'Heyiwei Creek East Bank Walk',
    type: 'campus_walkway',
    width: 4.6,
    hasCurb: true,
    points: [[517,-334], [491,-320], [462,-281], [440,-248], [415,-212], [398,-181], [389,-147]]
  },
  {
    id: 'julan-footbridge-connector',
    name: '菊兰跨溪步道（位置待核）',
    enName: 'Julan Creek Footbridge Walk',
    type: 'warm_plaza_walk',
    width: 6.0,
    hasCurb: true,
    isCurveSmooth: false,
    points: [[393,-228], [404,-220], [415,-212]]
  },
  {
    id: 'heyiwei-west-outfall-walk',
    name: '教学区西北段溪畔步道',
    enName: 'Heyiwei West Outfall Trail',
    type: 'campus_walkway',
    width: 4.6,
    hasCurb: true,
    points: [[-102,-192], [-134,-228], [-152,-290], [-178,-317], [-217,-372], [-269,-424]]
  },
  {
    id: 'library-east-annex-walk',
    name: '图书馆东翼—副楼校史馆—商中天桥东步道',
    enName: 'Library East & Annex Promenade',
    type: 'warm_plaza_walk',
    width: 8.6,
    hasCurb: true,
    points: [[0,85], [41,88], [73,86], [87,85], [78,41], [83,-5]]
  },
  {
    id: 'overpass-commercial-spine',
    name: '天桥北口（学3门）—广大商业中心中央步行主街',
    enName: 'Overpass to Commercial Center Spine',
    type: 'warm_plaza_walk',
    width: 14.0,
    hasCurb: true,
    points: [[157,-17], [164,-14], [181,-30], [194,-42], [169,-196]]
  },
  {
    id: 'science-courtyard-axis',
    name: '理科南楼—理科北楼合院连廊步道',
    enName: 'Science South-North Courtyard Walk',
    type: 'campus_walkway',
    width: 10.0,
    hasCurb: true,
    isCurveSmooth: false,
    points: [[-408,38], [-299,38], [-260,38], [-208,38], [-182,38]]
  },
  {
    id: 'science-west-lab-walk',
    name: '理学实验楼—电信计算机楼科研连道',
    enName: 'Science Lab to EIC Walk',
    type: 'campus_walkway',
    width: 8.2,
    hasCurb: true,
    points: [[-292,11], [-292,-52], [-284,-96], [-233,-160]]
  },
  {
    id: 'humanities-west-lane',
    name: '文清—文新庭院步道',
    enName: 'Wenqing-Wenxin Courtyard Walk',
    type: 'campus_walkway',
    width: 8.8,
    hasCurb: true,
    isCurveSmooth: false,
    points: [[254,232], [254,267], [254,344]]
  },
  {
    id: 'humanities-east-lane',
    name: '文新—文逸庭院步道',
    enName: 'Wenxin-Wenyi Courtyard Walk',
    type: 'campus_walkway',
    width: 8.8,
    hasCurb: true,
    isCurveSmooth: false,
    points: [[304,141], [304,228], [374,246], [374,362]]
  },
  {
    id: 'wenyuan-wenji-walk',
    name: '文渊楼—文济楼—演艺中心学术步道',
    enName: 'Wenyuan-Wenji Smart Campus Walk',
    type: 'warm_plaza_walk',
    width: 9.0,
    hasCurb: true,
    points: [[555,175], [560,208], [552,240], [548,312]]
  },
  {
    id: 'east-bridge-south-walk',
    name: '学2门天桥文俊楼接驳步道',
    enName: 'East Overpass South Walk',
    type: 'campus_walkway',
    width: 8.2,
    hasCurb: true,
    points: [[304,141], [382,151], [406,155]]
  },
  {
    id: 'clinic-parcel-front-walk',
    name: '校医室—中快递驿站—兰苑饭堂沿街连廊步道',
    enName: 'Clinic to Central Parcel & Lanyuan Walk',
    type: 'warm_plaza_walk',
    width: 7.4,
    hasCurb: true,
    points: [[412,-124], [439,-102], [489,-68], [514,-56]]
  },
  {
    id: 'juyuan-west-garden-walk',
    name: '学4门—菊苑西花园球场—菊苑饭堂红砖步道',
    enName: 'Xue-4 Gate to Juyuan Garden Brick Walk',
    type: 'campus_walkway',
    width: 6.2,
    hasCurb: true,
    points: [[314,-400], [270,-363], [240,-342], [254,-292]]
  },
  {
    id: 'juyuan-east-alley-walk',
    name: '菊苑中东院（菊一/菊三—菊二/菊五）南北红砖步街',
    enName: 'Juyuan Central Alley Brick Walk',
    type: 'campus_walkway',
    width: 6.2,
    hasCurb: true,
    points: [[423,-408], [397,-380], [357,-336], [316,-296], [269,-262]]
  },
  {
    id: 'graduate-courtyard-walk',
    name: '学4门—宿舍区研途读书庭院步道',
    enName: 'Xue-4 Gate Graduate Courtyard Walk',
    type: 'warm_plaza_walk',
    width: 6.4,
    hasCurb: true,
    points: [[240,-342], [203,-400], [290,-470]]
  },
  {
    id: 'lanyuan-north-south-walk',
    name: '兰苑1–5栋组团—兰苑饭堂南北红砖步街',
    enName: 'Lanyuan to Canteen Brick Walk',
    type: 'campus_walkway',
    width: 6.6,
    hasCurb: true,
    points: [[574,-338], [536,-303], [491,-254], [454,-181]]
  },
  {
    id: 'rongxuan-courtyard-walk',
    name: '兰苑饭堂过街—榕轩公寓区—梅苑中心步街',
    enName: 'Rongxuan Apartments to Meiyuan Walk',
    type: 'campus_walkway',
    width: 6.8,
    hasCurb: true,
    points: [[610,-39], [635,-107], [658,-149], [704,-176]]
  },
  {
    id: 'zhuyuan-courtyard-walk',
    name: '竹苑1–5栋组团—学2门南北红砖步街',
    enName: 'Zhuyuan Dorm Cluster Walk',
    type: 'campus_walkway',
    width: 7.2,
    hasCurb: true,
    points: [[439,-102], [418,-61], [393,33], [395,102]]
  },
  {
    id: 'meiyuan-east-canteen-walk',
    name: '梅苑8栋运动场—梅苑饭堂—学1门步街',
    enName: 'Meiyuan Sports Court to Canteen & Xue-1 Gate Walk',
    type: 'warm_plaza_walk',
    width: 7.4,
    hasCurb: true,
    points: [[752,-34], [759,28], [758,68], [825,62]]
  },
  {
    id: 'sports-courts-east-walk',
    name: '室外球场群—教4门/学4门—菊苑西连接步道',
    enName: 'Sports Courts to Xue-4 & Juyuan Walk',
    type: 'campus_walkway',
    width: 7.2,
    hasCurb: true,
    points: [[98,-365], [137,-399], [199,-400]]
  }
];

// 路面标线与站牌均为示意。与道路控制点一同调整。
export const CAMPUS_CROSSWALKS: CrosswalkDef[] = [
  [22,434,12,1.54],[15,502,21,1.55],[-476,38,21,.14],[0,167,11,1.57],
  [-182,-5,11,0],[-182,78,11,0],[230,-370,32,-.65],[120,-54,32,.12],
  [408,130,32,1.46],[600,150,32,1.47],[194,-253,12,-.4],
  [254,-292,10,.8],[514,-56,13,1.14],[610,-39,13,1.41],[825,62,11,0],
  [0,-365,11,1.57],[254,344,11,1.57],[545,410,11,1.42]
].map(([x,z,width,rotY])=>({x,z,width,rotY,length:4.8}));
export const CAMPUS_FIRE_LANES: FireLaneDef[] = [
  { x: 0,z:-63,width:8,length:4.6,rotY:0 },
  { x: 393,z:33,width:8,length:4.6,rotY:.08 },
  { x: 517,z:-368,width:8,length:4.6,rotY:.45 }
];
export const CAMPUS_SPEED_BUMPS: SpeedBumpDef[] = [
  [-12,431,11,1.45],[62,424,11,1.32],[-368,163,10,1.57],
  [439,-102,13,.91],[610,-39,13,1.48],[223,-310,12,-.48],
  [-182,117,11,0],[825,18,11,0]
].map(([x,z,width,rotY])=>({x,z,width,rotY}));
export const CAMPUS_ROAD_SIGNS: RoadSignDef[] = [
  { x:34,z:428,rotY:.1,roadName:'环校南路',enName:'South Campus Ring',dirHint:'← 行政西楼 · 图书馆 · 文清楼 →' },
  { x:-81,z:-10,rotY:-1.48,roadName:'湖畔步道',enName:'Lakeside Walk',dirHint:'← 校训塔 · 博雅桥 · 图书馆 →' },
  { x:-173,z:-10,rotY:1.52,roadName:'教学区',enName:'Academic Area',dirHint:'← 理科北楼 · 博雅桥 →' },
  { x:248,z:-337,rotY:1,roadName:'学4门',enName:'Gate 4',dirHint:'← 北区 · 菊苑 →' },
  { x:391,z:-232,rotY:.5,roadName:'生活区',enName:'Residence Halls',dirHint:'← 菊苑 · 兰苑 →' },
  { x:521,z:-45,rotY:.1,roadName:'广大路',enName:'Guangda Road',dirHint:'← 校医室 · 梅苑 →' }
];
export const CAMPUS_BUS_STOPS: BusStopDef[] = [
  {x:245,z:-353,rotY:-.87,stationName:'广大站',routesLabel:'学4门'},
  {x:166,z:-2,rotY:-2.22,stationName:'广大生活区站',routesLabel:'学3门'},
  {x:748,z:146,rotY:.08,stationName:'广大公寓站',routesLabel:'学1门'},
  {x:56,z:486,rotY:.02,stationName:'广大正门站',routesLabel:'外环西路'},
  {x:-460,z:12,rotY:1.42,stationName:'广大西门站',routesLabel:'西门'}
];

export function getBuildingEntryPoint(buildingId: string): { x: number; z: number } | null {
  if (entries[buildingId]) { const [x,z]=entries[buildingId]; return {x,z}; }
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
