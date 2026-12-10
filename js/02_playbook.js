'use strict';

// =========================================================================
// 2. 攻撃150種・守備150種（計300種）体系的プレイブック ＆ フォーメーション相性エンジン
// =========================================================================
const OFF_FORMATIONS = ['I-Form','Singleback','Pro Set','Shotgun','Spread','Empty','Pistol','Jumbo','ST/Fake'];
const DEF_FORMATIONS = ['4-3','3-4','Nickel','Dime','46 Bear','Goal Line','Prevent'];

// 攻撃フォーメーション別 初期配置（LOS基準オフセット）
function getOffenseFormationCoords(form) {
  const mid = FIELD_W / 2, ly = LOS_SCREEN_Y;
  const baseOL = {
    C:[mid, ly+0.9], LG:[mid-2.1, ly+1.0], RG:[mid+2.1, ly+1.0],
    LT:[mid-4.2, ly+1.2], RT:[mid+4.2, ly+1.2]
  };
  switch (form) {
    case 'I-Form':
      return { ...baseOL, QB:[mid, ly+2.4], RB:[mid, ly+7.6], WR3:[mid, ly+5.1], TE:[mid+6.3, ly+1.2], WR1:[5.8, ly+0.9], WR2:[FIELD_W-5.8, ly+0.9] };
    case 'Singleback':
      return { ...baseOL, QB:[mid, ly+2.4], RB:[mid, ly+6.8], TE:[mid+6.3, ly+1.2], WR1:[5.8, ly+0.9], WR2:[FIELD_W-5.8, ly+0.9], WR3:[13.8, ly+1.7] };
    case 'Pro Set':
      return { ...baseOL, QB:[mid, ly+2.4], RB:[mid+2.5, ly+6.2], WR3:[mid-2.5, ly+6.2], TE:[mid+6.3, ly+1.2], WR1:[6.0, ly+0.9], WR2:[FIELD_W-6.0, ly+0.9] };
    case 'Shotgun':
      return { ...baseOL, QB:[mid, ly+5.8], RB:[mid-2.8, ly+6.0], TE:[mid+6.4, ly+1.2], WR1:[5.5, ly+0.9], WR2:[FIELD_W-5.5, ly+0.9], WR3:[14.0, ly+1.8] };
    case 'Spread':
      return { ...baseOL, QB:[mid, ly+5.8], RB:[mid+2.8, ly+6.0], TE:[FIELD_W-13.5, ly+1.8], WR1:[4.2, ly+0.9], WR2:[FIELD_W-4.2, ly+0.9], WR3:[13.5, ly+1.8] };
    case 'Empty': // 5ワイド（RBもスロット/ワイドに展開）
      return { ...baseOL, QB:[mid, ly+5.8], RB:[FIELD_W-11.5, ly+1.8], TE:[18.5, ly+1.8], WR1:[4.0, ly+0.9], WR2:[FIELD_W-4.0, ly+0.9], WR3:[11.5, ly+1.7] };
    case 'Pistol':
      return { ...baseOL, QB:[mid, ly+4.4], RB:[mid, ly+7.8], TE:[mid+6.4, ly+1.2], WR1:[5.5, ly+0.9], WR2:[FIELD_W-5.5, ly+0.9], WR3:[14.2, ly+1.7] };
    case 'Jumbo': // ヘビーラン隊形（WR3もインラインに絞る）
      return { ...baseOL, QB:[mid, ly+2.2], RB:[mid, ly+6.8], TE:[mid+6.2, ly+1.1], WR3:[mid-6.2, ly+1.1], WR1:[11.5, ly+1.3], WR2:[FIELD_W-11.5, ly+1.3] };
    case 'ST/Fake': // スペシャルチーム・フェイク隊形（パント/FG偽装スナップ）
      return { ...baseOL, QB:[mid, ly+6.8], RB:[mid-2.2, ly+4.4], TE:[mid+6.6, ly+1.2], WR1:[4.4, ly+1.0], WR2:[FIELD_W-4.4, ly+1.0], WR3:[mid+2.4, ly+4.4] };
    default:
      return { ...baseOL, QB:[mid, ly+4.2], RB:[mid, ly+7.4], TE:[mid+6.4, ly+1.2], WR1:[5.8, ly+0.9], WR2:[FIELD_W-5.8, ly+0.9], WR3:[13.5, ly+1.7] };
  }
}

// 守備フォーメーション別 初期配置（LOS基準）
function getDefenseFormationCoords(form, dPlay) {
  const mid = FIELD_W / 2, ly = LOS_SCREEN_Y;
  const isZone = dPlay.concept === 'zone' || form === 'Prevent';
  const isRunC = dPlay.concept === 'runstop';
  const isBlitz = dPlay.concept === 'blitz';
  const bz = isBlitz ? 1.1 : 0;

  switch (form) {
    case '4-3':
      return [
        { id:'DE1', role:'DL', x:mid-4.8, y:ly-0.9 }, { id:'DT1', role:'DL', x:mid-1.6, y:ly-0.9 },
        { id:'DT2', role:'DL', x:mid+1.6, y:ly-0.9 }, { id:'DE2', role:'DL', x:mid+4.8, y:ly-0.9 },
        { id:'MLB', role:'LB', x:mid,     y:ly-(isRunC?3.0:4.4)+bz, blitz:dPlay.blitzCnt>=1, zoneX:mid, zoneY:ly-6.5 },
        { id:'OLB', role:'LB', x:mid+5.2, y:ly-(isRunC?3.0:4.3)+bz, blitz:dPlay.blitzCnt>=2, zoneX:mid+7, zoneY:ly-6.0 },
        { id:'NB',  role:'LB', x:mid-5.2, y:ly-(isRunC?3.0:4.3),    blitz:dPlay.blitzCnt>=3, mark:isZone?null:'WR3', zoneX:mid-7, zoneY:ly-6.0 },
        { id:'CB1', role:'DB', x:5.8,     y:ly-(isZone?6.8:4.5),    mark:isZone?null:'WR1', zoneX:8, zoneY:ly-12 },
        { id:'CB2', role:'DB', x:FIELD_W-5.8, y:ly-(isZone?6.8:4.5),mark:isZone?null:'WR2', zoneX:FIELD_W-8, zoneY:ly-12 },
        { id:'SS',  role:'S',  x:mid+7.5, y:ly-(isRunC?6.2:10.5),   mark:isZone?null:'TE',  zoneX:mid+10, zoneY:ly-15.5 },
        { id:'FS',  role:'FS', x:mid-5.0, y:ly-(dPlay.deep>=3?15.5:13.0), zoneX:mid-8, zoneY:ly-17.5 }
      ];
    case '3-4':
      return [
        { id:'DE1', role:'DL', x:mid-3.8, y:ly-0.9 }, { id:'DT1', role:'DL', x:mid, y:ly-0.9 },
        { id:'DE2', role:'DL', x:mid+3.8, y:ly-0.9 }, { id:'DT2', role:'LB', x:mid-6.0, y:ly-1.9+bz*0.4, blitz:true },
        { id:'MLB', role:'LB', x:mid-2.2, y:ly-(isRunC?3.2:4.5)+bz, blitz:dPlay.blitzCnt>=1, zoneX:mid-3, zoneY:ly-6.5 },
        { id:'OLB', role:'LB', x:mid+2.2, y:ly-(isRunC?3.2:4.5)+bz, blitz:dPlay.blitzCnt>=2, zoneX:mid+3, zoneY:ly-6.5 },
        { id:'NB',  role:'LB', x:mid+6.0, y:ly-1.9,                 blitz:dPlay.blitzCnt>=1, mark:isZone?null:'TE', zoneX:mid+8, zoneY:ly-6.0 },
        { id:'CB1', role:'DB', x:5.8,     y:ly-(isZone?6.8:4.6),    mark:isZone?null:'WR1', zoneX:8, zoneY:ly-12 },
        { id:'CB2', role:'DB', x:FIELD_W-5.8, y:ly-(isZone?6.8:4.6),mark:isZone?null:'WR2', zoneX:FIELD_W-8, zoneY:ly-12 },
        { id:'SS',  role:'S',  x:mid+8.0, y:ly-(isRunC?7.0:11.0),   mark:isZone?null:'WR3', zoneX:mid+10, zoneY:ly-16 },
        { id:'FS',  role:'FS', x:mid-4.0, y:ly-14.5, zoneX:mid-7, zoneY:ly-18 }
      ];
    case 'Nickel':
      return [
        { id:'DE1', role:'DL', x:mid-4.6, y:ly-0.9 }, { id:'DT1', role:'DL', x:mid-1.5, y:ly-0.9 },
        { id:'DT2', role:'DL', x:mid+1.5, y:ly-0.9 }, { id:'DE2', role:'DL', x:mid+4.6, y:ly-0.9 },
        { id:'MLB', role:'LB', x:mid-2.4, y:ly-4.6+bz, blitz:dPlay.blitzCnt>=1, zoneX:mid-4, zoneY:ly-7 },
        { id:'OLB', role:'LB', x:mid+3.0, y:ly-4.6+bz, blitz:dPlay.blitzCnt>=2, zoneX:mid+5, zoneY:ly-7 },
        { id:'CB1', role:'DB', x:5.5,     y:ly-(isZone?7.0:4.8), mark:isZone?null:'WR1', zoneX:7.5, zoneY:ly-13 },
        { id:'CB2', role:'DB', x:FIELD_W-5.5, y:ly-(isZone?7.0:4.8), mark:isZone?null:'WR2', zoneX:FIELD_W-7.5, zoneY:ly-13 },
        { id:'NB',  role:'DB', x:13.5,    y:ly-4.5, mark:isZone?null:'WR3', zoneX:15.5, zoneY:ly-8.5 },
        { id:'SS',  role:'S',  x:mid+8.5, y:ly-11.2, mark:isZone?null:'TE', zoneX:mid+11, zoneY:ly-16.5 },
        { id:'FS',  role:'FS', x:mid-4.5, y:ly-15.2, zoneX:mid-8, zoneY:ly-18.5 }
      ];
    case 'Dime': // 6 DB（ワイドカバー特化）
      return [
        { id:'DE1', role:'DL', x:mid-4.5, y:ly-0.9 }, { id:'DT1', role:'DL', x:mid-1.5, y:ly-0.9 },
        { id:'DT2', role:'DL', x:mid+1.5, y:ly-0.9 }, { id:'DE2', role:'DL', x:mid+4.5, y:ly-0.9 },
        { id:'MLB', role:'LB', x:mid,     y:ly-4.8+bz, blitz:dPlay.blitzCnt>=1, zoneX:mid, zoneY:ly-7.5 },
        { id:'OLB', role:'DB', x:FIELD_W-13.5, y:ly-5.0, blitz:dPlay.blitzCnt>=2, mark:isZone?null:'TE', zoneX:FIELD_W-14, zoneY:ly-9.5 },
        { id:'CB1', role:'DB', x:5.0,     y:ly-6.8, mark:isZone?null:'WR1', zoneX:7, zoneY:ly-14 },
        { id:'CB2', role:'DB', x:FIELD_W-5.0, y:ly-6.8, mark:isZone?null:'WR2', zoneX:FIELD_W-7, zoneY:ly-14 },
        { id:'NB',  role:'DB', x:13.0,    y:ly-5.2, mark:isZone?null:'WR3', zoneX:14.5, zoneY:ly-10 },
        { id:'SS',  role:'S',  x:mid+9.5, y:ly-13.5, zoneX:mid+12, zoneY:ly-18 },
        { id:'FS',  role:'FS', x:mid-6.5, y:ly-16.0, zoneX:mid-9, zoneY:ly-19.5 }
      ];
    case '46 Bear': // 8メンボックス密集プレッシャー
      return [
        { id:'DE1', role:'DL', x:mid-5.2, y:ly-0.9 }, { id:'DT1', role:'DL', x:mid-2.1, y:ly-0.9 },
        { id:'DT2', role:'DL', x:mid,     y:ly-0.9 }, { id:'DE2', role:'DL', x:mid+2.5, y:ly-0.9 },
        { id:'MLB', role:'LB', x:mid-3.6, y:ly-2.8, blitz:dPlay.blitzCnt>=1, zoneX:mid-3, zoneY:ly-4.5 },
        { id:'OLB', role:'LB', x:mid+5.2, y:ly-1.4, blitz:true, zoneX:mid+5, zoneY:ly-4.0 },
        { id:'NB',  role:'LB', x:mid+1.2, y:ly-3.2, blitz:dPlay.blitzCnt>=2, zoneX:mid+1, zoneY:ly-5.0 },
        { id:'SS',  role:'S',  x:mid+7.2, y:ly-3.8, mark:isZone?null:'TE', zoneX:mid+8, zoneY:ly-6.5 },
        { id:'CB1', role:'DB', x:5.8,     y:ly-3.2, mark:'WR1', zoneX:7, zoneY:ly-9 },
        { id:'CB2', role:'DB', x:FIELD_W-5.8, y:ly-3.2, mark:'WR2', zoneX:FIELD_W-7, zoneY:ly-9 },
        { id:'FS',  role:'FS', x:mid,     y:ly-12.5, zoneX:mid, zoneY:ly-15.5 }
      ];
    case 'Goal Line': // 超前傾ラン封じ
      return [
        { id:'DE1', role:'DL', x:mid-5.6, y:ly-0.9 }, { id:'DT1', role:'DL', x:mid-2.8, y:ly-0.9 },
        { id:'DT2', role:'DL', x:mid,     y:ly-0.9 }, { id:'DE2', role:'DL', x:mid+2.8, y:ly-0.9 },
        { id:'NB',  role:'DL', x:mid+5.6, y:ly-0.9 },
        { id:'MLB', role:'LB', x:mid-2.2, y:ly-2.6, blitz:dPlay.blitzCnt>=1, zoneX:mid-2, zoneY:ly-3.5 },
        { id:'OLB', role:'LB', x:mid+2.2, y:ly-2.6, blitz:dPlay.blitzCnt>=2, zoneX:mid+2, zoneY:ly-3.5 },
        { id:'SS',  role:'S',  x:mid+6.8, y:ly-3.2, mark:'TE', zoneX:mid+7, zoneY:ly-5 },
        { id:'CB1', role:'DB', x:7.5,     y:ly-2.6, mark:'WR1', zoneX:8, zoneY:ly-6 },
        { id:'CB2', role:'DB', x:FIELD_W-7.5, y:ly-2.6, mark:'WR2', zoneX:FIELD_W-8, zoneY:ly-6 },
        { id:'FS',  role:'FS', x:mid,     y:ly-7.2, zoneX:mid, zoneY:ly-9.5 }
      ];
    case 'Prevent': // 超ディープカバー
    default:
      return [
        { id:'DE1', role:'DL', x:mid-4.2, y:ly-0.9 }, { id:'DT1', role:'DL', x:mid, y:ly-0.9 },
        { id:'DE2', role:'DL', x:mid+4.2, y:ly-0.9 },
        { id:'MLB', role:'LB', x:mid-5.5, y:ly-7.0, zoneX:mid-7, zoneY:ly-10 },
        { id:'OLB', role:'LB', x:mid+5.5, y:ly-7.0, zoneX:mid+7, zoneY:ly-10 },
        { id:'CB1', role:'DB', x:5.5,     y:ly-12.5, zoneX:6.5, zoneY:ly-19 },
        { id:'CB2', role:'DB', x:FIELD_W-5.5, y:ly-12.5, zoneX:FIELD_W-6.5, zoneY:ly-19 },
        { id:'NB',  role:'DB', x:14.5,    y:ly-11.0, zoneX:15, zoneY:ly-16 },
        { id:'DT2', role:'DB', x:FIELD_W-14.5, y:ly-11.0, zoneX:FIELD_W-15, zoneY:ly-16 },
        { id:'SS',  role:'S',  x:mid+9.0, y:ly-19.0, zoneX:mid+10, zoneY:ly-23 },
        { id:'FS',  role:'FS', x:mid-9.0, y:ly-19.0, zoneX:mid-10, zoneY:ly-23 }
      ];
  }
}

// 攻撃150種類の体系的生成（8フォーメーション × ラン / パス / 特殊・PA）
function buildOffensePlaybook() {
  const mid = FIELD_W / 2, ly = LOS_SCREEN_Y, plays = [];

  // 各フォーメーションのテンプレート（ラン・パス・特殊の配分で合計150種）
  const formConfigs = [
    { form:'I-Form',     runCnt:8, passCnt:7, spCnt:5 }, // 20
    { form:'Singleback', runCnt:7, passCnt:8, spCnt:5 }, // 20
    { form:'Pro Set',    runCnt:6, passCnt:8, spCnt:4 }, // 18
    { form:'Shotgun',    runCnt:6, passCnt:11,spCnt:5 }, // 22
    { form:'Spread',     runCnt:5, passCnt:12,spCnt:5 }, // 22
    { form:'Empty',      runCnt:2, passCnt:10,spCnt:4 }, // 16
    { form:'Pistol',     runCnt:7, passCnt:7, spCnt:4 }, // 18
    { form:'Jumbo',      runCnt:8, passCnt:3, spCnt:3 }  // 14 -> 計150種
  ];

  const runPatterns = [
    ['中央ダイブ','RB', [[mid+0.4,ly+4.8],[mid+0.6,ly-2.2],[mid+0.2,ly-15]]],
    ['Aギャップブラスト','RB', [[mid-1.2,ly+4.8],[mid-1.4,ly-2.8],[mid-1.0,ly-16]]],
    ['Bギャップパワー右','RB', [[mid+2.6,ly+5.2],[mid+4.4,ly-2.2],[mid+5.2,ly-16]]],
    ['Bギャップパワー左','RB', [[mid-2.6,ly+5.2],[mid-4.4,ly-2.2],[mid-5.2,ly-16]]],
    ['インサイドゾーン右','RB', [[mid+1.6,ly+5.0],[mid+3.2,ly-3.0],[mid+6.0,ly-15]]],
    ['インサイドゾーン左','RB', [[mid-1.6,ly+5.0],[mid-3.2,ly-3.0],[mid-6.0,ly-15]]],
    ['アウトサイドゾーン右','RB', [[mid+8.0,ly+5.8],[mid+15.0,ly-1.0],[mid+17.5,ly-16]]],
    ['アウトサイドゾーン左','RB', [[mid-8.0,ly+5.8],[mid-15.0,ly-1.0],[mid-17.5,ly-16]]],
    ['ライトトス・スイープ','RB', [[mid+11.0,ly+6.2],[mid+19.0,ly-0.8],[mid+20.8,ly-16]]],
    ['レフトトス・スイープ','RB', [[mid-11.0,ly+6.2],[mid-19.0,ly-0.8],[mid-20.8,ly-16]]],
    ['カウンタートレイ右','RB', [[mid-2.8,ly+6.2],[mid+4.2,ly+1.2],[mid+6.8,ly-15]]],
    ['カウンタートレイ左','RB', [[mid+2.8,ly+6.2],[mid-4.2,ly+1.2],[mid-6.8,ly-15]]],
    ['トラップラン中央','RB', [[mid+1.8,ly+5.4],[mid+0.3,ly-2.8],[mid-0.6,ly-15]]],
    ['QBドロー中央','QB', [[mid,ly+6.4],[mid+0.8,ly-1.8],[mid+0.5,ly-13]]],
    ['ジェットスイープ右','WR1', [[mid+2.0,ly+2.5],[mid+17.0,ly-0.5],[mid+20.5,ly-15]]],
    ['ジェットスイープ左','WR2', [[mid-2.0,ly+2.5],[mid-17.0,ly-0.5],[mid-20.5,ly-15]]]
  ];

  const passPatterns = [
    // [name, subCat(short/mid/long), pri, sec, routesObj]
    ['クイックスラント右','short','WR2','WR3',{ WR2:[[47.5,ly-4],[30,ly-9],[19,ly-12]], WR3:[[13.5,ly-5],[6,ly-6]], WR1:[[5.8,ly-9],[11,ly-9]], TE:[[33,ly-6],[39,ly-6]], RB:[[21,ly+4],[15,ly-1]] }],
    ['クイックスラント左','short','WR1','TE',{ WR1:[[5.8,ly-4],[23,ly-9],[33,ly-12]], WR2:[[47.5,ly-8],[42,ly-8]], WR3:[[13.5,ly-7],[18,ly-10]], TE:[[33,ly-5],[38,ly-6]], RB:[[32,ly+4],[39,ly-1]] }],
    ['クイックヒッチ','short','WR1','WR2',{ WR1:[[5.8,ly-6],[7.8,ly-5]], WR2:[[47.5,ly-6],[45.5,ly-5]], WR3:[[13.5,ly-8],[22,ly-11]], TE:[[33,ly-7],[33,ly-12]], RB:[[22,ly+4],[14,ly+1]] }],
    ['スピードアウト右','short','WR2','TE',{ WR2:[[47.5,ly-5.5],[51.5,ly-5.5]], TE:[[33,ly-6],[26,ly-8]], WR1:[[5.8,ly-12]], WR3:[[13.5,ly-6],[19,ly-6]], RB:[[24,ly+4],[18,ly+1]] }],
    ['TEスティック','short','TE','WR2',{ TE:[[33,ly-6.5],[37,ly-6.5]], WR2:[[47.5,ly-10],[47.5,ly-18]], WR1:[[5.8,ly-9],[14,ly-11]], WR3:[[13.5,ly-5],[9,ly-5]], RB:[[31,ly+4],[42,ly+1]] }],
    ['メッシュ・クロス','short','WR3','WR2',{ WR3:[[13.5,ly-5],[38,ly-6]], WR2:[[47.5,ly-6],[20,ly-7]], WR1:[[5.8,ly-15],[16,ly-20]], TE:[[33,ly-9],[38,ly-12]], RB:[[22,ly+4],[14,ly-1]] }],
    ['ディグ・イン右','mid','WR2','TE',{ WR2:[[47.5,ly-11],[24,ly-11]], TE:[[33,ly-6],[42,ly-6]], WR1:[[5.8,ly-15]], WR3:[[13.5,ly-8],[7,ly-8]], RB:[[24,ly+5]] }],
    ['スマッシュ右','mid','WR2','TE',{ WR2:[[47.5,ly-5],[45,ly-5]], TE:[[33,ly-9],[46,ly-17]], WR1:[[5.8,ly-14]], WR3:[[13.5,ly-7],[22,ly-9]], RB:[[22,ly+4],[16,ly-1]] }],
    ['フラッド右','mid','TE','WR2',{ WR2:[[47.5,ly-18],[50,ly-22]], TE:[[33,ly-10],[47,ly-12]], RB:[[33,ly+4],[45,ly-3]], WR1:[[5.8,ly-11],[22,ly-14]], WR3:[[13.5,ly-8],[20,ly-10]] }],
    ['コーナーアウト左','mid','WR1','WR3',{ WR1:[[5.8,ly-10],[2.5,ly-17]], WR3:[[13.5,ly-7],[7,ly-7]], WR2:[[47.5,ly-12],[34,ly-12]], TE:[[33,ly-9],[28,ly-15]], RB:[[29,ly+5]] }],
    ['ダガーコンセプト','mid','WR1','WR3',{ WR3:[[13.5,ly-14],[22,ly-22]], WR1:[[5.8,ly-11],[28,ly-11]], WR2:[[47.5,ly-10],[39,ly-12]], TE:[[33,ly-6],[38,ly-6]], RB:[[28,ly+5]] }],
    ['レベルズ・クロス','mid','WR2','TE',{ WR2:[[47.5,ly-10],[24,ly-12]], TE:[[33,ly-5],[18,ly-7]], WR1:[[5.8,ly-16]], WR3:[[13.5,ly-12],[25,ly-15]], RB:[[30,ly+4],[38,ly-2]] }],
    ['ディープポスト左','long','WR1','TE',{ WR1:[[5.8,ly-12],[24,ly-26]], WR2:[[47.5,ly-18],[50,ly-24]], WR3:[[13.5,ly-9],[20,ly-12]], TE:[[33,ly-10],[28,ly-16]], RB:[[29,ly+5]] }],
    ['ディープポスト右','long','WR2','WR3',{ WR2:[[47.5,ly-12],[29,ly-26]], WR1:[[5.8,ly-18],[3,ly-24]], WR3:[[13.5,ly-10],[22,ly-16]], TE:[[33,ly-8],[38,ly-10]], RB:[[24,ly+5]] }],
    ['フォーバーティカル','long','WR1','WR2',{ WR1:[[5.8,ly-26]], WR2:[[47.5,ly-26]], WR3:[[16,ly-24]], TE:[[35,ly-24]], RB:[[26,ly+4],[20,ly-3]] }],
    ['ダブルポスト','long','WR1','WR2',{ WR1:[[5.8,ly-11],[22,ly-24]], WR2:[[47.5,ly-11],[31,ly-24]], WR3:[[13.5,ly-7],[8,ly-8]], TE:[[33,ly-7],[40,ly-8]], RB:[[26,ly+5]] }],
    ['ゴー・ボム右','long','WR2','WR1',{ WR2:[[47.5,ly-27]], WR1:[[5.8,ly-12],[18,ly-15]], WR3:[[13.5,ly-10],[22,ly-12]], TE:[[33,ly-6],[38,ly-6]], RB:[[29,ly+5]] }],
    ['ヘイルメリー','long','WR1','WR2',{ WR1:[[5.8,ly-14],[22,ly-27]], WR2:[[47.5,ly-14],[31,ly-27]], WR3:[[13.5,ly-14],[26,ly-26]], TE:[[33,ly-14],[28,ly-25]], RB:[[26,ly+6]] }]
  ];

  const specialPatterns = [
    ['PAブーツレグ右','TE','WR2',{ TE:[[33,ly-6],[45,ly-12]], WR2:[[47.5,ly-14],[32,ly-21]], WR1:[[5.8,ly-12],[22,ly-14]], WR3:[[13.5,ly-7],[24,ly-9]], RB:[[24,ly+4],[17,ly+2]] }],
    ['PAブーツレグ左','WR3','WR1',{ WR3:[[13.5,ly-6],[4,ly-12]], WR1:[[5.8,ly-14],[22,ly-21]], WR2:[[47.5,ly-12],[30,ly-14]], TE:[[33,ly-7],[24,ly-9]], RB:[[29,ly+4],[36,ly+2]] }],
    ['HBスリップスクリーン','RB','WR2',{ RB:[[24,ly+5],[13,ly+3],[8,ly-11]], WR1:[[5.8,ly-14]], WR2:[[47.5,ly-14]], WR3:[[13.5,ly-10],[22,ly-12]], TE:[[33,ly-10],[38,ly-12]] }],
    ['WRバブルスクリーン','WR3','WR1',{ WR3:[[10,ly+1],[6,ly-9]], WR1:[[9,ly-4]], WR2:[[47.5,ly-13]], TE:[[33,ly-8],[28,ly-10]], RB:[[29,ly+5]] }],
    ['PAディープクロス','WR1','TE',{ WR1:[[5.8,ly-11],[38,ly-20]], TE:[[33,ly-9],[18,ly-14]], WR2:[[47.5,ly-22]], WR3:[[13.5,ly-7],[7,ly-7]], RB:[[27,ly+4]] }],
    ['PAシーム・ショット','TE','WR1',{ TE:[[33,ly-8],[30,ly-22]], WR1:[[5.8,ly-15],[18,ly-24]], WR2:[[47.5,ly-16]], WR3:[[13.5,ly-8],[20,ly-10]], RB:[[26,ly+4]] }],
    ['RPOスラント右','WR2','RB',{ WR2:[[47.5,ly-4],[32,ly-9],[20,ly-12]], RB:[[28,ly+4],[30,ly-5]], WR1:[[5.8,ly-10]], WR3:[[13.5,ly-6],[8,ly-6]], TE:[[33,ly-5],[38,ly-5]] }],
    ['🎭フリー・フリッカー','WR2','WR1',{ WR2:[[47.5,ly-10],[30,ly-25]], WR1:[[5.8,ly-12],[18,ly-24]], WR3:[[13.5,ly-8],[22,ly-12]], TE:[[33,ly-8],[38,ly-10]], RB:[[26.5,ly+4],[26.5,ly+6]] }],
    ['🎭ダブルパス・ボム','WR1','WR2',{ WR1:[[5.8,ly-8],[16,ly-26]], WR2:[[47.5,ly-3],[38,ly-6]], WR3:[[13.5,ly-10],[28,ly-18]], TE:[[33,ly-7],[40,ly-12]], RB:[[28,ly+4],[35,ly-2]] }],
    ['🎭WRリバース・パス','TE','WR1',{ TE:[[33,ly-6],[44,ly-20]], WR1:[[5.8,ly-14],[22,ly-24]], WR2:[[47.5,ly+2],[28,ly+3]], WR3:[[13.5,ly-9],[18,ly-14]], RB:[[24,ly+5],[16,ly+2]] }],
    ['🎭HBオプションパス','WR2','TE',{ WR2:[[47.5,ly-10],[40,ly-24]], TE:[[33,ly-7],[45,ly-15]], WR1:[[5.8,ly-14]], WR3:[[13.5,ly-8],[24,ly-11]], RB:[[34,ly+5],[42,ly+2]] }],
    ['🎭フィリー・スペシャル','QB','TE',{ QB:[[mid,ly+4],[mid+14,ly-8]], TE:[[33,ly-7],[24,ly-14]], WR1:[[5.8,ly-12]], WR2:[[47.5,ly-12]], WR3:[[13.5,ly-6],[26,ly-6]], RB:[[22,ly+4],[28,ly+1]] }]
  ];

  let seq = 0;
  formConfigs.forEach((fc, fIdx) => {
    // ラン生成
    for (let i = 0; i < fc.runCnt; i++) {
      const pat = runPatterns[(i + fIdx * 2) % runPatterns.length];
      const [baseName, rawPri, pts] = pat;
      const pri = (fc.form === 'Empty' && rawPri === 'RB') ? 'QB' : rawPri;
      const routes = {
        RB:  pri === 'RB'  ? pts.map(([x,y])=>({x,y})) : [{x:mid-4,y:ly+4}],
        WR1: pri === 'WR1' ? pts.map(([x,y])=>({x,y})) : [{x:7,y:ly-6}],
        WR2: pri === 'WR2' ? pts.map(([x,y])=>({x,y})) : [{x:FIELD_W-7,y:ly-6}],
        WR3: [{x:15,y:ly-5.5}], TE: [{x:mid+6.5,y:ly-3.5}]
      };
      if (pri === 'QB') routes.QB = pts.map(([x,y])=>({x,y}));
      plays.push({
        id:`off_${seq++}`, name:`${baseName}`, formation:fc.form,
        playGroup:'run', category:'run', type:'run', isDefault:true,
        primary:pri, secondary:'WR2', routes
      });
    }
    // パス生成
    for (let i = 0; i < fc.passCnt; i++) {
      const pat = passPatterns[(i + fIdx * 3) % passPatterns.length];
      const [baseName, subCat, pri, sec, r] = pat;
      const routes = {}; Object.keys(r).forEach(k => routes[k] = r[k].map(([x,y])=>({x,y})));
      plays.push({
        id:`off_${seq++}`, name:`${baseName}`, formation:fc.form,
        playGroup:'pass', category:subCat, type:'pass', isDefault:true,
        primary:pri, secondary:sec, routes
      });
    }
    // 特殊・PA生成
    for (let i = 0; i < fc.spCnt; i++) {
      const pat = specialPatterns[(i + fIdx * 2) % specialPatterns.length];
      const [baseName, pri, sec, r] = pat;
      const routes = {}; Object.keys(r).forEach(k => routes[k] = r[k].map(([x,y])=>({x,y})));
      plays.push({
        id:`off_${seq++}`, name:`${baseName}`, formation:fc.form,
        playGroup:'special', category:'special', type:'pass', isDefault:true,
        primary:pri, secondary:sec, routes
      });
    }
  });

  // キッキング系フェイクプレー（スペシャルチーム／フェイク隊形）6種を正式収録
  const stFakePlays = [
    {
      id:'off_stfake_fg_pass', name:'🎭 フェイクFG・ホルダーパス', formation:'ST/Fake',
      playGroup:'special', category:'special', type:'pass', isDefault:true, isStFake:true, stKind:'fake_fg_pass',
      primary:'TE', secondary:'WR2',
      routes:{
        TE:[[mid+6.6,ly-4],[mid+14,ly-11],[mid+18,ly-16]],
        WR2:[[FIELD_W-4.4,ly-6],[FIELD_W-9,ly-14]],
        WR1:[[4.4,ly-8]], WR3:[[mid+2.4,ly+2],[mid+8,ly-3]], RB:[[mid-2.2,ly+2],[mid-5,ly-1]]
      },
      guide:{
        aim:'FG隊形からホルダーがボールを保持したまま立ち上がり、ブロックから抜け出したTE/WRへ意表を突くパスを通すトリックプレー。',
        situations:'4thダウン残り2〜6YD / 敵陣30〜42YD付近（FG圏内） / 相手がFGブロックに全力突進してくるとき',
        goodVs:'Goal Line / 46 Bear / 全力ブロックラッシュ',
        badVs:'Prevent / Dime / 冷静なゾーンカバー'
      }
    },
    {
      id:'off_stfake_fg_run', name:'🎭 フェイクFG・キッカーオプション', formation:'ST/Fake',
      playGroup:'special', category:'special', type:'run', isDefault:true, isStFake:true, stKind:'fake_fg_run',
      primary:'RB', secondary:'TE',
      routes:{
        RB:[[mid-2.2,ly+4.5],[mid+11,ly+1.5],[mid+17,ly-11]],
        TE:[[mid+6.6,ly-2],[mid+13,ly-6]],
        WR1:[[4.4,ly-6]], WR2:[[FIELD_W-4.4,ly-6]], WR3:[[mid+2.4,ly+3],[mid+9,ly-2]]
      },
      guide:{
        aim:'FGキックモーションからキッカー＆ホルダーが外へロールアウトし、守備の引き付けを見てランまたはピッチで1stダウンを奪う。',
        situations:'4thダウン残り1〜4YD / FG圏内でのギャンブル / 悪天候でロングFGが難しい場面',
        goodVs:'中央密集ブロック隊形 / Goal Line',
        badVs:'Wide-9 エッジ警戒 / 俊足LBのアウトサイド追撃'
      }
    },
    {
      id:'off_stfake_punt_dive', name:'🎭 フェイクパント・アップバックダイブ', formation:'ST/Fake',
      playGroup:'special', category:'special', type:'run', isDefault:true, isStFake:true, stKind:'fake_punt_run',
      primary:'RB', secondary:'WR3',
      routes:{
        RB:[[mid-2.2,ly+4.0],[mid-0.6,ly-2.5],[mid+0.4,ly-14]],
        WR3:[[mid+2.4,ly+3.5],[mid+1.8,ly-3.0]],
        WR1:[[4.4,ly-12]], WR2:[[FIELD_W-4.4,ly-12]], TE:[[mid+6.6,ly-4]]
      },
      guide:{
        aim:'パント隊形からパンターではなく手前のプロテクター（アップバック）へ直接ダイレクトスナップし、中央の隙を突いて1stダウンを奪取する。',
        situations:'4thダウン残り1〜3YD / 自陣40〜敵陣40YD付近 / 相手がパントリターン隊形でボックスが薄いとき',
        goodVs:'Prevent / Dime / リターン重視の軽装守備',
        badVs:'46 Bear / Goal Line / パントブロック警戒'
      }
    },
    {
      id:'off_stfake_punt_gunner', name:'🎭 フェイクパント・ガンナーディープ', formation:'ST/Fake',
      playGroup:'special', category:'special', type:'pass', isDefault:true, isStFake:true, stKind:'fake_punt_pass',
      primary:'WR1', secondary:'WR2',
      routes:{
        WR1:[[4.4,ly-10],[6.5,ly-24]],
        WR2:[[FIELD_W-4.4,ly-10],[FIELD_W-7.5,ly-23]],
        TE:[[mid+6.6,ly-8],[mid+15,ly-14]],
        RB:[[mid-2.2,ly+4.5]], WR3:[[mid+2.4,ly+4.5]]
      },
      guide:{
        aim:'パント保護の構えからパンター（またはアップバック）がサイドライン際を疾走するガンナーへ一気にロングパスを放つ大逆転トリック。',
        situations:'4thダウン残り4〜9YD / 劣勢時のサプライズ攻撃 / 相手CBがリターナーのブロックに下がり始めた瞬間',
        goodVs:'ダブルバイス（ガンナー1枚マーク） / 前傾パントブロック',
        badVs:'Prevent / 強風・吹雪の悪天候'
      }
    },
    {
      id:'off_stfake_onside', name:'🎭 キックオフ・サプライズオンサイド', formation:'ST/Fake',
      playGroup:'special', category:'special', type:'run', isDefault:true, isStFake:true, stKind:'surprise_onside',
      primary:'WR3', secondary:'RB',
      routes:{
        WR3:[[mid+2.4,ly+2],[mid+14,ly-8]],
        RB:[[mid-2.2,ly+2],[mid-12,ly-8]],
        WR1:[[4.4,ly-9]], WR2:[[FIELD_W-4.4,ly-9]], TE:[[mid+6.6,ly-7]]
      },
      guide:{
        aim:'通常キックオフやクイック展開を装い、斜め10YD先へ意表のバウンドキック／リバース展開を仕掛けて攻撃権を奪取する奇襲戦術。',
        situations:'得点直後のキックオフ / 第4Q劣勢時 / 相手の意表を突いて連続攻撃を仕掛けたい場面',
        goodVs:'ディープリターン待機布陣',
        badVs:'ハンズチーム（オンサイド警戒隊形）'
      }
    },
    {
      id:'off_stfake_return_rev', name:'🎭 キックリターン・クロスリバース', formation:'ST/Fake',
      playGroup:'special', category:'special', type:'run', isDefault:true, isStFake:true, stKind:'return_reverse',
      primary:'WR2', secondary:'WR1',
      routes:{
        WR1:[[4.4,ly+2],[mid,ly+1],[FIELD_W-12,ly-8]],
        WR2:[[FIELD_W-4.4,ly+2],[mid+2,ly+1],[7.5,ly-18]],
        RB:[[mid-2.2,ly+3],[mid+12,ly-5]],
        WR3:[[mid+2.4,ly+2],[mid-10,ly-6]], TE:[[mid+6.6,ly-4]]
      },
      guide:{
        aim:'左サイドへリターンウォールを形成して守備を引き付けた後、逆サイドのリターナーへクロスハンドオフして一気にビッグリターン・TDを狙う。',
        situations:'キックオフ・パントリターン時 / ビッグプレイで一気に敵陣へ攻め込みたいとき',
        goodVs:'片側に偏ったカバーレーン追撃',
        badVs:'規律あるレーン維持（Contain）守備'
      }
    }
  ];
  stFakePlays.forEach(fp => plays.push(fp));

  return plays;
}

// 守備150種類の体系的生成（7守備隊形 × マン / ゾーン / ブリッツ / ラン警戒）
function buildDefensePlaybook() {
  const defs = [];
  const formCounts = [
    { form:'4-3',       man:6, zone:6, blitz:6, runstop:6 }, // 24
    { form:'3-4',       man:6, zone:6, blitz:6, runstop:6 }, // 24
    { form:'Nickel',    man:6, zone:7, blitz:6, runstop:5 }, // 24
    { form:'Dime',      man:6, zone:7, blitz:5, runstop:4 }, // 22
    { form:'46 Bear',   man:4, zone:4, blitz:6, runstop:6 }, // 20
    { form:'Goal Line', man:4, zone:3, blitz:5, runstop:6 }, // 18
    { form:'Prevent',   man:4, zone:7, blitz:3, runstop:4 }  // 18 -> 計150種
  ];

  const conceptTemplates = {
    man: [
      ['Cover 1 Man', 0, 1, 1.00, 1.05, 1.00],
      ['Cover 1 Robber', 0, 1, 0.98, 1.08, 1.00],
      ['2-Man Under', 0, 2, 0.92, 1.12, 0.96],
      ['Press Man Lock', 0, 1, 1.03, 1.07, 1.02],
      ['Cover 1 QB Spy', 0, 1, 1.04, 1.05, 1.01],
      ['Shade Inside Man', 0, 1, 1.00, 1.08, 1.00],
      ['Shade Outside Man', 0, 1, 0.99, 1.07, 1.00]
    ],
    zone: [
      ['Cover 2 Zone', 0, 2, 1.00, 1.07, 0.96],
      ['Tampa 2 (MLB深め)', 0, 2, 0.96, 1.11, 0.94],
      ['Cover 3 Sky', 0, 3, 1.05, 1.06, 0.98],
      ['Cover 3 Cloud', 0, 3, 1.02, 1.08, 0.96],
      ['Cover 4 Quarters', 0, 4, 0.92, 1.14, 0.92],
      ['Cover 6 Split', 0, 3, 0.95, 1.12, 0.95],
      ['Cover 3 Match', 0, 3, 0.98, 1.11, 0.95]
    ],
    blitz: [
      ['All-Out Cover 0', 2, 0, 1.08, 0.87, 1.32],
      ['MLB A-Gap Blitz', 1, 1, 1.06, 0.95, 1.20],
      ['Fire Zone Blitz', 1, 3, 1.02, 0.99, 1.18],
      ['Edge Overload Left', 2, 1, 1.05, 0.92, 1.26],
      ['Edge Overload Right', 2, 1, 1.05, 0.92, 1.26],
      ['Double A-Gap Mug', 2, 1, 1.09, 0.91, 1.28]
    ],
    runstop: [
      ['Stack Box (8メン)', 0, 1, 1.18, 0.94, 1.04],
      ['Run Commit Central', 1, 1, 1.23, 0.89, 1.08],
      ['Pinch Inside Gap', 0, 1, 1.17, 0.95, 1.04],
      ['Wide-9 Edge Contain', 0, 2, 1.14, 0.98, 1.06],
      ['Crash A/B Gaps', 1, 1, 1.21, 0.91, 1.07],
      ['Heavy Front Stuff', 1, 0, 1.24, 0.86, 1.10]
    ]
  };

  const conceptLabels = { man:'マン', zone:'ゾーン', blitz:'ブリッツ', runstop:'ラン警戒' };
  let seq = 0;

  formCounts.forEach((fc) => {
    ['man','zone','blitz','runstop'].forEach(concept => {
      const cnt = fc[concept];
      const pool = conceptTemplates[concept];
      for (let i = 0; i < cnt; i++) {
        const [tName, blitzCnt, deep, rB, pB, sB] = pool[i % pool.length];
        const suffix = i >= pool.length ? ` Alt` : '';
        defs.push({
          id: `def_${seq++}`,
          name: `${tName}${suffix}`,
          formation: fc.form,
          concept: concept,
          category: fc.form === 'Prevent' ? 'prevent' : concept,
          style: fc.form === 'Prevent' ? 'prevent' : concept,
          blitzCnt, deep,
          runBonus: rB, passBonus: pB, sackBonus: sB,
          tag: `${fc.form} • ${conceptLabels[concept]}`
        });
      }
    });
  });

  return defs;
}

// 攻撃フォーメーション＆種別 vs 守備フォーメーション＆コンセプトの相性評価エンジン
function evaluateTacticalMatchup(offPlay, defPlay) {
  let mod = 0; // +なら攻撃有利、-なら守備有利（-0.25 〜 +0.25）
  let reason = '互角のマッチアップ';

  const oForm = offPlay.formation || 'Shotgun';
  const oGrp = offPlay.playGroup || (offPlay.type === 'run' ? 'run' : (offPlay.category === 'special' ? 'special' : 'pass'));
  const oCat = offPlay.category || 'mid';
  const dForm = defPlay.formation || '4-3';
  const dCon = defPlay.concept || 'man';

  // 1. ヘビーラン隊形 vs 守備隊形
  if (oGrp === 'run') {
    if ((oForm === 'Jumbo' || oForm === 'I-Form' || oForm === 'Pistol') && (dForm === 'Dime' || dForm === 'Prevent')) {
      mod += 0.24; reason = `${oForm}ランが軽量守備(${dForm})を粉砕！`;
    } else if ((oForm === 'Jumbo' || oForm === 'I-Form') && (dForm === 'Goal Line' || dForm === '46 Bear')) {
      mod -= 0.18; reason = `${dForm}の重厚ボックスがランを封鎖！`;
    } else if ((oForm === 'Spread' || oForm === 'Shotgun') && (dForm === 'Goal Line' || dForm === '46 Bear')) {
      mod += 0.10; reason = `スプレッド展開でボックスを薄くした`;
    }

    if (dCon === 'runstop') { mod -= 0.14; reason = `守備のラン徹底警戒に正面衝突`; }
    else if (dCon === 'zone') { mod += 0.08; }
    else if (dCon === 'blitz') { mod += (Math.random() < 0.5 ? 0.14 : -0.14); }
  }

  // 2. パス隊形 vs 守備隊形
  if (oGrp === 'pass') {
    if ((oForm === 'Empty' || oForm === 'Spread' || oForm === 'Shotgun') && (dForm === 'Goal Line' || dForm === '46 Bear')) {
      mod += 0.25; reason = `${oForm}のパスが前傾守備(${dForm})の背後を突く！`;
    } else if ((oForm === 'Empty' || oForm === 'Spread') && (dForm === 'Dime' || dForm === 'Nickel')) {
      mod -= 0.12; reason = `${dForm}の増員DB陣がレシーバーを厳重カバー`;
    } else if (oCat === 'long' && dForm === 'Prevent') {
      mod -= 0.24; reason = `Prevent守備がロングパスを完全封鎖！`;
    } else if (oCat === 'short' && dForm === 'Prevent') {
      mod += 0.18; reason = `Preventの浅いゾーン(アンダーニース)が空いた！`;
    }

    if (dCon === 'runstop') { mod += 0.15; reason = `ラン警戒の隙を突くパスコール！`; }
    else if (dCon === 'zone' && oCat === 'mid') { mod -= 0.08; }
    else if (dCon === 'man' && (oForm === 'Spread' || oForm === 'Empty')) { mod += 0.06; }
  }

  // 3. 特殊・PA・スクリーン・STフェイク vs 守備コンセプト
  if (oForm === 'ST/Fake' || offPlay.isStFake) {
    if (dForm === 'Goal Line' || dForm === '46 Bear' || dCon === 'blitz') {
      mod += 0.23; reason = `キッキング偽装フェイクが前傾ラッシュ(${dForm})の意表を突いた！`;
    } else if (dForm === 'Prevent' || dForm === 'Dime') {
      mod -= 0.14; reason = `守備がフェイクを警戒してパス/外レーンを封鎖`;
    } else {
      mod += 0.08; reason = `スペシャルチーム偽装隊形で守備の反応が一瞬遅れた`;
    }
  } else if (oGrp === 'special') {
    if (dCon === 'blitz' || dForm === '46 Bear') {
      mod += 0.22; reason = `PA/スクリーンが猛ラッシュ(${dForm})の裏を完全に突いた！`;
    } else if (dCon === 'runstop' || dForm === 'Goal Line') {
      mod += 0.18; reason = `ラン警戒の守備をプレイアクションで翻弄！`;
    } else if (dCon === 'zone' || dForm === 'Dime') {
      mod -= 0.10; reason = `冷静なゾーン守備がトリックを見抜いた`;
    }
  }

  mod = Math.max(-0.25, Math.min(0.25, mod));
  const pct = Math.round(mod * 100);
  const badge = pct >= 10 ? `⚡ 相性有利 (+${pct}%)` : (pct <= -10 ? `⚠️ 守備に読まれた (${pct}%)` : `⚖️ 相性互角 (${pct >= 0 ? '+' : ''}${pct}%)`);
  return { mod, pct, badge, reason };
}

const DEFAULT_OFFENSE_PLAYS = buildOffensePlaybook();
const DEFENSE_PLAYBOOK = buildDefensePlaybook();

const OFF_STEP2_GROUPS = [
  { id:'run', label:'🏃 ラン' },
  { id:'pass', label:'🏈 パス' },
  { id:'special', label:'✨ 特殊・PA' }
];
const DEF_STEP2_CONCEPTS = [
  { id:'man', label:'👤 マン' },
  { id:'zone', label:'🛡️ ゾーン' },
  { id:'blitz', label:'🔥 ブリッツ' },
  { id:'runstop', label:'🧱 ラン警戒' }
];

