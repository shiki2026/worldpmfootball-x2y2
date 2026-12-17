'use strict';

const STORAGE_KEY = 'pmf_pro_visual_save_v5';
const FIELD_W = 53.3;
const VISIBLE_H = 50;
const SCENERY_H_YD = 7.4; // スタジアム2層スタンド＋背景風景の帯
const LOS_SCREEN_Y = 37.2;

// 特殊能力5種
const SPECIAL_DEFS = [
  { key:'star',       label:'スター性',   short:'STAR', desc:'味方全体の能力・士気を底上げするオーラ' },
  { key:'clutch',     label:'クラッチ',   short:'CLCH', desc:'Q4・残り2分・接戦時のビッグプレイ精度UP' },
  { key:'durability', label:'ケガ耐性',   short:'DUR',  desc:'試合・シーズン中の負傷離脱リスクを軽減' },
  { key:'teamwork',   label:'協調性',     short:'TMWK', desc:'チームケミストリー＆連携ボーナスへ貢献' },
  { key:'poise',      label:'メンタリティ', short:'POIS', desc:'悪天候・アウェイ・劣勢時の安定性' }
];

// 優秀選手のチーム保有上限（幅を持たせたソフト/ハード基準）
const GRADE_LIMITS = {
  Legend:    { min: 0, max: 2, label: 'レジェンド' },
  Superstar: { min: 1, max: 3, label: 'スーパースター' },
  Pro:       { min: 3, max: 6, label: 'プロ級' }
};

// 8種類の成長曲線
const GROWTH_CURVES = [
  { id:'early',       label:'早熟型',       peak:[22,26], desc:'若手時代から即戦力、27歳以降は緩やかに衰え' },
  { id:'standard',    label:'標準型',       peak:[25,29], desc:'25〜29歳に全盛期を迎える王道タイプ' },
  { id:'late',        label:'晩成型',       peak:[28,32], desc:'20代後半から開花し32歳頃までトップ維持' },
  { id:'prodigy',     label:'天才早熟型',   peak:[21,26], desc:'初期能力が極めて高く早期に頂点へ達する' },
  { id:'ironman',     label:'鉄人維持型',   peak:[24,33], desc:'全盛期が非常に長く30代でも能力が落ちにくい' },
  { id:'second_wind', label:'二段階覚醒型', peak:[27,31], desc:'中堅期に一気にブレイクする大器晩成の波型' },
  { id:'flash',       label:'短期爆発型',   peak:[23,26], desc:'急成長で爆発的なピークを迎えるが衰えも早い' },
  { id:'sage',        label:'ベテラン円熟型', peak:[26,34], desc:'身体能力は緩減するがIQ・クラッチ・協調性が上昇' }
];

// 10種類の性格キャラクター
const PERSONALITIES = [
  { id:'leader',    label:'🔥 熱血リーダー',     good:['devoted','stoic','moodmaker','commander'], bad:['lonewolf','maverick'] },
  { id:'commander', label:'🧠 冷静な司令塔',     good:['tactician','craftsman','devoted','leader'], bad:['maverick','wildcard'] },
  { id:'craftsman', label:'🔧 職人肌',           good:['stoic','commander','tactician','devoted'], bad:['maverick'] },
  { id:'moodmaker', label:'🎉 ムードメーカー',   good:['leader','wildcard','devoted','maverick'], bad:['stoic','lonewolf'] },
  { id:'lonewolf',  label:'🐺 孤高の天才',       good:['wildcard','tactician'], bad:['leader','moodmaker','devoted'] },
  { id:'devoted',   label:'🤝 献身型',           good:['leader','commander','craftsman','moodmaker','stoic'], bad:['lonewolf'] },
  { id:'maverick',  label:'⚡ 破天荒ビッグマウス', good:['moodmaker','wildcard'], bad:['commander','craftsman','stoic'] },
  { id:'tactician', label:'📐 戦術マニア',       good:['commander','craftsman','lonewolf','stoic'], bad:['wildcard'] },
  { id:'stoic',     label:'⛰️ 鉄人ストイック',   good:['craftsman','leader','devoted','tactician'], bad:['moodmaker','maverick'] },
  { id:'wildcard',  label:'🃏 トリックスター',   good:['moodmaker','maverick','lonewolf'], bad:['commander','tactician'] }
];

// チーム能力13項目（既存10＋層の厚さ・ホーム活用力・アウェイ耐性）
const TEAM_RATING_DEFS = [
  { key:'passOff',        label:'パス攻撃連携' },
  { key:'runOff',         label:'ラン攻撃連携' },
  { key:'passPro',        label:'パスプロテクション' },
  { key:'passCov',        label:'パスカバー連携' },
  { key:'runDef',         label:'ラン守備組織力' },
  { key:'passRush',       label:'パスラッシュ連携' },
  { key:'specialTeams',   label:'スペシャルチーム' },
  { key:'clutch',         label:'クラッチ勝負強さ' },
  { key:'discipline',     label:'規律・反則耐性' },
  { key:'chemistry',      label:'チームケミストリー' },
  { key:'rosterDepth',    label:'ロースター層の厚さ' },
  { key:'homeMastery',    label:'ホーム活用力' },
  { key:'roadResilience', label:'アウェイ・逆境耐性' },
  { key:'weatherRes',     label:'天候耐性(総合)' }
];

// =========================================================================
// 0.5 天候耐性・サラリー/貯金・チーム施設(8種×6グレード)・ホーム/アウェイカラー
// =========================================================================
const WEATHER_RES_DEFS = [
  { key:'rain', label:'雨天', ico:'🌧️' },
  { key:'snow', label:'降雪', ico:'❄️' },
  { key:'wind', label:'強風', ico:'💨' },
  { key:'heat', label:'猛暑', ico:'🔥' },
  { key:'cold', label:'極寒', ico:'🥶' }
];

const SALARY_BUDGET_BASE = 112.0; // サラリーキャップなし・基準予算ライン($M / 15シーズン完走経済バランス)
const FACILITY_MAX_LV = 6;
const FACILITY_UPKEEP_PER_LV = 0.55; // 施設1レベルあたりの年間維持費($M)
const FACILITY_DEFS = [
  {
    id:'medical', icon:'🏥', name:'メディカルセンター', cat:'医療施設',
    costs:[5, 10, 16, 22, 29, 36],
    desc:'ケガ発生率を軽減し、負傷離脱からの治療期間を短縮',
    effectText:(lv) => lv === 0 ? '未建設（効果なし）' : `ケガ発生率 -${lv*12}% / 治療期間 -${lv>=5?2:(lv>=2?1:0)}週・回復加速`
  },
  {
    id:'gym', icon:'🏋️', name:'トレーニングジム', cat:'フィジカル施設',
    costs:[6, 11, 17, 23, 30, 38],
    desc:'基礎能力の成長率UP＆試合前の一時的な能力バースト発動',
    effectText:(lv) => lv === 0 ? '未建設（効果なし）' : `成長率 +${lv*15}% / バースト発動率 ${lv*14}% (能力+${1+Math.ceil(lv*0.8)})`
  },
  {
    id:'practice', icon:'🏟️', name:'練習場', cat:'プラクティスフィールド',
    costs:[5, 10, 15, 21, 28, 35],
    desc:'選手のスキル経験値獲得量UP＆全天候耐性を底上げ',
    effectText:(lv) => lv === 0 ? '未建設（効果なし）' : `スキル成長効率 +${lv*15}% / 全天候耐性 +${lv*3}`
  },
  {
    id:'warroom', icon:'📺', name:'作戦室', cat:'戦術・映像分析施設',
    costs:[5, 10, 16, 22, 29, 36],
    desc:'作戦・フォーメーションの理解度＆試合での相性補正を強化',
    effectText:(lv) => lv === 0 ? '未建設（効果なし）' : `作戦理解度・相性補正 +${(lv*1.8).toFixed(1)}% / プレイ適性 +${lv*2}`
  },
  {
    id:'clubhouse', icon:'🛋️', name:'クラブハウス', cat:'選手寮・ラウンジ',
    costs:[4, 8, 13, 19, 25, 32],
    desc:'チームケミストリーを強化し、士気・性格相性を安定化',
    effectText:(lv) => lv === 0 ? '未建設（効果なし）' : `ケミストリー +${Math.round(lv*2.2)} / 性格衝突ペナルティ -${lv*14}%`
  },
  {
    id:'scouting', icon:'🔍', name:'スカウト・分析オフィス', cat:'編成・育成施設',
    costs:[5, 10, 15, 21, 27, 34],
    desc:'若手・新戦力の評価精度UP＆有望選手獲得・トレード交渉有利',
    effectText:(lv) => lv === 0 ? '未建設（効果なし）' : `新人素質 +${(lv*1.5).toFixed(1)} / トレード評価補正 +${(lv*1.2).toFixed(1)}`
  },
  {
    id:'recovery', icon:'♨️', name:'リカバリー施設', cat:'温浴・栄養管理',
    costs:[4, 9, 14, 20, 26, 33],
    desc:'試合後の疲労回復を早め、後半(Q3〜Q4)・連戦時の低下を軽減',
    effectText:(lv) => lv === 0 ? '未建設（効果なし）' : `後半スタミナ補正 +${(lv*0.9).toFixed(1)}% / 層の厚さ実質 +${lv*2}`
  },
  {
    id:'coachlab', icon:'🎓', name:'コーチングラボ', cat:'指導者研修施設',
    costs:[6, 12, 18, 24, 31, 39],
    desc:'ヘッドコーチの戦術補正を増幅し、試合中の修正力・規律を強化',
    effectText:(lv) => lv === 0 ? '未建設（効果なし）' : `HC戦術補正 ×${(1+lv*0.18).toFixed(2)} / クラッチ・規律 +${Math.round(lv*1.5)}`
  }
];

function getTeamFacilityTotalLevel(team) {
  return FACILITY_DEFS.reduce((a, f) => a + getFacilityLevel(team, f.id), 0);
}
function getTeamAnnualUpkeep(team) {
  return Number((getTeamFacilityTotalLevel(team) * FACILITY_UPKEEP_PER_LV).toFixed(1));
}


// =========================================================================
// 0.55 大陸・都市別 経済ランク（S/A/B/C）＆ ハンディ地域固有アドバンテージ
// =========================================================================
const ECON_TIERS = {
  S: { rank:'S', label:'S: 超大都市', sponsorMul:1.30, spotMul:1.22, megaBoost:3, salaryDisc:0.00, chemBonus:0,  htaBonus:0, momUp:0.00, physBonus:0, agiBonus:0, summary:'メガ/大手スポンサー最優先・契約金+30%' },
  A: { rank:'A', label:'A: 大都市',   sponsorMul:1.12, spotMul:1.08, megaBoost:2, salaryDisc:0.00, chemBonus:1,  htaBonus:1, momUp:0.05, physBonus:0, agiBonus:0, summary:'大手スポンサー有利・契約金+12%' },
  B: { rank:'B', label:'B: 中堅都市', sponsorMul:0.96, spotMul:0.96, megaBoost:0, salaryDisc:0.06, chemBonus:3,  htaBonus:2, momUp:0.12, physBonus:1, agiBonus:1, summary:'地元愛年俸-6%・ケミストリー+3・HTA強化' },
  C: { rank:'C', label:'C: 挑戦都市', sponsorMul:0.82, spotMul:0.88, megaBoost:0, salaryDisc:0.12, chemBonus:5,  htaBonus:4, momUp:0.25, physBonus:2, agiBonus:2, summary:'年俸-12%・固有身体/モメンタム/HTA大幅強化' }
};

const CITY_ECONOMY_RANK = {
  TOK:'S', NYT:'S', NYE:'S', LAR:'S', DAL:'S', SFM:'S', LON:'S', PAR:'S',
  SEL:'A', SGP:'A', BKK:'A', BER:'A', MAD:'A', MIL:'A', CHI:'A', MIA:'A', BOS:'A', HOU:'A', PHI:'A', ATL:'A', SEA:'A', SAO:'A',
  DEN:'B', KCM:'B', BAL:'B', PIT:'B', CIN:'B', IND:'B', NSH:'B', DET:'B', MIN:'B', NOS:'B', BUE:'B', SCL:'B', CAI:'B',
  BUF:'C', GBF:'C', LAG:'C', JNB:'C', BOG:'C'
};

function getCityEconomyProfile(team) {
  const id = (team && team.id) || 'SFM';
  const reg = (team && team.region) || 'NA';
  const rank = CITY_ECONOMY_RANK[id] || 'B';
  const base = { ...(ECON_TIERS[rank] || ECON_TIERS.B) };
  let perkLabel = base.summary;

  if (reg === 'AF') {
    base.physBonus += 2;
    base.momUp += 0.20;
    perkLabel = '🌍アフリカ補正: 身体能力(SPD/ACC/PWR)UP・モメンタム上昇+35%・年俸-12%';
  } else if (reg === 'SA') {
    base.agiBonus += 2;
    base.htaBonus += 3;
    base.momUp += 0.18;
    perkLabel = '🌎南米補正: アジリティ＆クラッチUP・熱狂HTA+4%・モメンタム爆発力UP';
  } else if (id === 'TOK' || id === 'SEL' || id === 'SGP' || id === 'BKK') {
    perkLabel = '🌏アジア大都市: 大手/メガ企業スポンサー超有利・契約金最大+30%';
  } else if (rank === 'S') {
    perkLabel = '💎超大都市マーケット: メガグローバル企業スポンサー最優先・契約金+30%';
  } else if (rank === 'C') {
    base.htaBonus += 2;
    perkLabel = '❄️地域密着タフ都市: 地元愛年俸-12%・悪天候HTA+5%・ケミストリー/規律+5';
  } else if (rank === 'B') {
    perkLabel = '🏟️中堅バランス都市: 地元愛年俸-6%・ケミストリー+3・ホーム活用力UP';
  }
  return { ...base, perkLabel };
}


// 全36球団の本拠地国マッピング（同国出身選手の契約優遇用）
// v91: カイロ（CAI）を Egypt として登録（本拠地同国 -15% 優遇の誤判定を解消）
const TEAM_HOME_COUNTRY_MAP = {
  LON:'UK', BER:'Germany', PAR:'France', MAD:'Spain',
  LAG:'Nigeria', JNB:'South Africa', CAI:'Egypt',
  TOK:'Japan', SEL:'South Korea', SGP:'Singapore',
  SAO:'Brazil', BUE:'Argentina', BOG:'Colombia'
};

function getTeamHomeCountry(team) {
  if (!team) return 'USA';
  return TEAM_HOME_COUNTRY_MAP[team.id] || 'USA';
}

function isHomeCountryPlayer(team, player) {
  if (!team || !player) return false;
  return (player.country || 'USA') === getTeamHomeCountry(team);
}

function getPlayerEffectiveSalary(team, p) {
  const base = (typeof p.salary === 'number' && p.salary > 0) ? p.salary : calcPlayerSalary(p);
  return isHomeCountryPlayer(team, p) ? Number((base * 0.85).toFixed(1)) : base;
}

// 初回ウィザード用 20種類のチーム編成スタイル定義
const ONBOARDING_STYLES = [
  { id:'contender',        ico:'👑', name:'優勝候補（即戦力・強豪）',       tag:'有利・強豪', tagCls:'wiz-tag-easy', desc:'主力OVR+3・即優勝狙いの豪華陣容（初期資金$8M）',                       funds:8.0,  hc:'vet_commander', off:'balanced',   def:'balanced' },
  { id:'rebuild',          ico:'🌱', name:'再建チャレンジ（若手重視）',     tag:'育成',       tagCls:'wiz-tag-biz',  desc:'若手中心＆晩成/二段階覚醒多め＋豊富な初期資金$28M',                   funds:28.0, hc:'developer',     off:'balanced',   def:'balanced' },
  { id:'air_raid',         ico:'✈️', name:'エアレイド攻撃型',               tag:'攻撃特化',   tagCls:'wiz-tag-off',  desc:'強肩QB・俊足WR/TE特化！空中戦で大量得点を狙う',                       funds:14.0, hc:'air_raid',      off:'pass_heavy', def:'balanced' },
  { id:'ground_pound',     ico:'🚜', name:'地上戦パワーラン型',             tag:'攻撃特化',   tagCls:'wiz-tag-off',  desc:'強力RB＆重厚OLで相手をねじ伏せる王道ラン特化',                         funds:14.0, hc:'ground_pound',  off:'run_heavy',  def:'runstop'  },
  { id:'iron_defense',     ico:'🛡️', name:'鉄壁ディフェンス堅実派',         tag:'守備特化',   tagCls:'wiz-tag-def',  desc:'DL/LB/CB/Sの守備陣と規律を極限まで強化する守備型',                     funds:15.0, hc:'def_genius',    off:'balanced',   def:'coverage' },
  { id:'balanced',         ico:'⚖️', name:'万能バランス型',                 tag:'標準',       tagCls:'wiz-tag-std',  desc:'攻守・資金・年齢層のバランスが取れた王道編成',                         funds:16.0, hc:'off_maestro',   off:'balanced',   def:'balanced' },
  { id:'speed_bigplay',    ico:'⚡', name:'スピード＆ビッグプレイ型',       tag:'個性派',     tagCls:'wiz-tag-off',  desc:'全ポジションのSPD/ACC/AGI特化！観て楽しい爆発力',                     funds:14.0, hc:'gambler',       off:'pass_heavy', def:'blitz'    },
  { id:'momentum_unity',   ico:'🔥', name:'団結・モメンタム重視型',         tag:'個性派',     tagCls:'wiz-tag-std',  desc:'高ケミストリー＆スター性＆熱血HCで勢いを支配',                         funds:15.0, hc:'motivator',     off:'balanced',   def:'blitz'    },
  { id:'tactical_iq',      ico:'🧠', name:'戦術IQ・規律マスター型',         tag:'戦術派',     tagCls:'wiz-tag-def',  desc:'戦術IQ・クラッチ・メンタリティ特化で反則極少',                         funds:16.0, hc:'analyst',       off:'balanced',   def:'coverage' },
  { id:'small_market',     ico:'💰', name:'スモールマーケット育成型',       tag:'経営',       tagCls:'wiz-tag-biz',  desc:'低年俸＆余剰資金最大！初期資金$34Mで施設＆ドラフト経営',               funds:34.0, hc:'players_coach', off:'balanced',   def:'balanced' },
  { id:'mega_owner',       ico:'💎', name:'メガオーナー黄金期（超有利）',   tag:'超有利',     tagCls:'wiz-tag-easy', desc:'主力OVR+5＆施設複数Lv2スタート＋初期資金$65Mの圧倒的イージー編成',     funds:65.0, hc:'off_maestro',   off:'balanced',   def:'balanced' },
  { id:'rock_bottom',      ico:'🔥', name:'どん底からの奇跡（超ハード）',   tag:'超ハード',   tagCls:'wiz-tag-hard', desc:'全選手OVR-5＆平均年齢高め＆初期資金$2M・施設ゼロの極限サバイバル',     funds:2.0,  hc:'disciplinarian',off:'balanced',   def:'balanced' },
  { id:'bankrupt_club',    ico:'💸', name:'財政破綻クラブ再建（ハード経営）',tag:'ハード経営',tagCls:'wiz-tag-hard', desc:'初期資金$0M＆高年俸ベテラン多数。大胆なリストラとドラフトで再建',       funds:0.0,  hc:'developer',     off:'balanced',   def:'balanced' },
  { id:'college_stars',    ico:'🎓', name:'カレッジ新星軍団（オール若手）', tag:'超若手',     tagCls:'wiz-tag-biz',  desc:'全員21〜23歳・早熟/天才/二段階覚醒中心の超ヤングロースター($24M)',     funds:24.0, hc:'developer',     off:'pass_heavy', def:'balanced' },
  { id:'veteran_lastdance',ico:'🏛️', name:'レジェンド老兵軍団（1年勝負）',  tag:'短期決戦',   tagCls:'wiz-tag-easy', desc:'ベテラン円熟型・鉄人型中心でクラッチ＆IQ極大！今季優勝に懸ける',       funds:12.0, hc:'clutch_master', off:'balanced',   def:'coverage' },
  { id:'trick_gambler',    ico:'🌪️', name:'トリック＆ギャンブル軍団',       tag:'エンタメ',   tagCls:'wiz-tag-off',  desc:'破天荒・トリックスター性格＆勝負師HCでPA/特殊・ビッグプレイ特化',      funds:15.0, hc:'gambler',       off:'pass_heavy', def:'blitz'    },
  { id:'weather_tough',    ico:'❄️', name:'極寒・悪天候タフネス軍団',       tag:'環境特化',   tagCls:'wiz-tag-def',  desc:'全選手の悪天候耐性（雨/雪/風/寒）とケガ耐性を極限強化したタフ集団',   funds:16.0, hc:'ground_pound',  off:'run_heavy',  def:'runstop'  },
  { id:'hometown_heroes',  ico:'🌍', name:'地元出身スター軍団（ホーム愛）', tag:'地元愛',     tagCls:'wiz-tag-biz',  desc:'本拠地と同国出身の選手比率を大幅UP！同国年俸-15%＆ケミストリー最大化', funds:16.0, hc:'motivator',     off:'balanced',   def:'balanced' },
  { id:'trench_domination',ico:'🧱', name:'トレンチ支配（OL/DL極振り）',    tag:'ライン特化', tagCls:'wiz-tag-off',  desc:'攻守の最前線(OL/DL)を圧倒的パワー＆ブロック力に極振りして粉砕',         funds:15.0, hc:'ground_pound',  off:'run_heavy',  def:'runstop'  },
  { id:'no_fly_zone',      ico:'🦅', name:'ノーフライゾーン（守備DB特化）', tag:'守備特化',   tagCls:'wiz-tag-def',  desc:'CB/Sのパスカバー＆インターセプト能力を極限強化し空中戦を完全封鎖',     funds:15.0, hc:'def_genius',    off:'balanced',   def:'coverage' }
];

function createDefaultFacilities() {
  const obj = {};
  FACILITY_DEFS.forEach(f => { obj[f.id] = 0; });
  return obj;
}

function getFacilityLevel(team, facId) {
  if (!team || !team.facilities) return 0;
  return Math.min(FACILITY_MAX_LV, Math.max(0, Number(team.facilities[facId] || 0)));
}

function generateWeatherRes(climate, seed, isCoach = false) {
  const cl = (v) => Math.min(99, Math.max(40, Math.round(v)));
  const base = isCoach ? 72 : 68;
  const bias = {
    cold:     { rain: 2, snow: 14, wind: 6, heat: -6, cold: 15 },
    warm:     { rain: 6, snow: -8, wind: 0, heat: 15, cold: -8 },
    windy:    { rain: 6, snow: 6,  wind: 15, heat: 0, cold: 6 },
    rainy:    { rain: 16, snow: 2, wind: 8, heat: -2, cold: 2 },
    highland: { rain: 2, snow: 12, wind: 8, heat: 2, cold: 12 },
    dome:     { rain: -2, snow: -4, wind: -2, heat: 4, cold: -4 },
    mild:     { rain: 4, snow: 0, wind: 3, heat: 4, cold: 0 }
  }[climate || 'mild'] || { rain:0, snow:0, wind:0, heat:0, cold:0 };
  const mk = (k, o) => cl(base + (bias[k] || 0) + (seededRand(seed + o * 17.3) - 0.5) * 18);
  return { rain: mk('rain', 1), snow: mk('snow', 2), wind: mk('wind', 3), heat: mk('heat', 4), cold: mk('cold', 5) };
}

function calcPlayerSalary(p) {
  const ovr = p.ovr || 70;
  const posMul = { QB:1.95, WR:1.18, DL:1.15, CB:1.12, OL:1.06, LB:1.00, TE:0.95, S:0.94, RB:0.92, FB:0.65, K:0.55, P:0.48, LS:0.35 }[p.pos] || 0.9;
  let raw = 0.8;
  if (ovr >= 90) raw = 14.0 + (ovr - 90) * 2.2;
  else if (ovr >= 84) raw = 7.2 + (ovr - 84) * 1.1;
  else if (ovr >= 78) raw = 3.2 + (ovr - 78) * 0.65;
  else if (ovr >= 70) raw = 1.2 + (ovr - 70) * 0.24;
  else raw = 0.75 + Math.max(0, ovr - 55) * 0.03;
  const ageMod = (p.age && p.age <= 23) ? 0.72 : ((p.age && p.age >= 33) ? 0.85 : 1.0);
  return Math.max(0.5, Number((raw * posMul * ageMod).toFixed(1)));
}

function getTeamPayroll(team) {
  if (!team || !Array.isArray(team.roster)) return 0;
  const econ = getCityEconomyProfile(team);
  ensureTeamCoordinators(team);
  const staffSal = Number((team.coach && team.coach.salary) || 0) + Number((team.oc && team.oc.salary) || 0) + Number((team.dc && team.dc.salary) || 0);
  const raw = team.roster.reduce((sum, p) => sum + getPlayerEffectiveSalary(team, p), 0) + staffSal;
  return Number((raw * (1 - (econ.salaryDisc || 0))).toFixed(1));
}

function getTeamSurplus(team) {
  return Number(Math.max(0, SALARY_BUDGET_BASE - getTeamPayroll(team)).toFixed(1));
}

function hexToRgbObj(hex) {
  if (!hex || hex[0] !== '#') return { r: 30, g: 41, b: 59 };
  const h = hex.length === 4 ? ('#'+hex[1]+hex[1]+hex[2]+hex[2]+hex[3]+hex[3]) : hex;
  const n = parseInt(h.slice(1, 7), 16);
  if (isNaN(n)) return { r: 30, g: 41, b: 59 };
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function relLuminance(hex) {
  const { r, g, b } = hexToRgbObj(hex);
  const toLin = (c) => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); };
  return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
}

function colorContrastMetrics(hexA, hexB) {
  const a = hexToRgbObj(hexA), b = hexToRgbObj(hexB);
  const dist = Math.hypot((a.r - b.r) * 1.05, (a.g - b.g) * 1.15, (a.b - b.b) * 0.95);
  const lumA = relLuminance(hexA), lumB = relLuminance(hexB);
  const ratio = (Math.max(lumA, lumB) + 0.05) / (Math.min(lumA, lumB) + 0.05);
  return { dist, ratio, lumA, lumB };
}

function ensureTeamColorsAndFinance(team, idx = 0) {
  if (!team.homeColors || !team.homeColors.main) {
    team.homeColors = { main: team.color1 || '#2563eb', sub: team.color2 || '#f8fafc' };
  }
  if (!team.awayColors || !team.awayColors.main) {
    const isHomeLight = relLuminance(team.homeColors.main) > 0.62;
    team.awayColors = isHomeLight
      ? { main: '#1e293b', sub: team.homeColors.sub || '#facc15' }
      : { main: '#f8fafc', sub: team.homeColors.main };
  }
  if (!team.facilities) team.facilities = createDefaultFacilities();
  FACILITY_DEFS.forEach(f => {
    if (typeof team.facilities[f.id] !== 'number') team.facilities[f.id] = 0;
  });
  if (!team.finance) {
    team.finance = { funds: 12.0, totalSaved: 0, lastSurplusAdded: 0, lastPrize: 0, lastUpkeep: 0, lastPrizeBreakdown: [], lastSponsorAwards: [], lastFacilityLog: [] };
  }
  if (!Array.isArray(team.finance.lastSponsorAwards)) team.finance.lastSponsorAwards = [];
  if (!Array.isArray(team.finance.spotPrizeLog)) team.finance.spotPrizeLog = [];
  if (!Array.isArray(team.sponsorContracts)) {
    const mainSp = SPONSOR_COMPANIES[(idx * 3) % 20];
    const subSp  = SPONSOR_COMPANIES[20 + ((idx * 5) % 30)];
    const mTier = SPONSOR_TIERS[mainSp.tier], sTier = SPONSOR_TIERS[subSp.tier];
    team.sponsorContracts = [
      { slot:'main', sponsorId:mainSp.id, name:mainSp.name, icon:mainSp.icon, industry:mainSp.industry, tier:mainSp.tier, tierLabel:mTier.label, tierCls:mTier.cls, annualFee:Number((4.8 * mTier.mul).toFixed(1)), yearsLeft:2, totalYears:2 },
      { slot:'sub',  sponsorId:subSp.id,  name:subSp.name,  icon:subSp.icon,  industry:subSp.industry,  tier:subSp.tier,  tierLabel:sTier.label, tierCls:sTier.cls, annualFee:Number((2.4 * sTier.mul).toFixed(1)), yearsLeft:1, totalYears:1 }
    ];
  }
  if (typeof team.finance.lastPrize !== 'number') team.finance.lastPrize = 0;
  if (typeof team.finance.lastUpkeep !== 'number') team.finance.lastUpkeep = 0;
  if (!Array.isArray(team.finance.lastPrizeBreakdown)) team.finance.lastPrizeBreakdown = [];
  if (!Array.isArray(team.finance.lastFacilityLog)) team.finance.lastFacilityLog = [];
  ensureTeamCoordinators(team, idx);
  if (team.coach && !team.coach.weatherRes) {
    team.coach.weatherRes = generateWeatherRes(team.climate, idx * 83 + 19, true);
  }
  return team;
}

let matchKitState = { homeId: null, kits: {}, autoAdjusted: false, note: '' };

function resolveMatchKitColors(homeTeam, awayTeam) {
  ensureTeamColorsAndFinance(homeTeam);
  ensureTeamColorsAndFinance(awayTeam);
  const hKit = { color1: homeTeam.homeColors.main, color2: homeTeam.homeColors.sub, label: 'HOME' };
  let aKit = { color1: awayTeam.awayColors.main, color2: awayTeam.awayColors.sub, label: 'AWAY' };
  let autoAdjusted = false;
  let note = 'HOME / AWAY 通常配色';

  const isTooSimilar = (cA, cB) => {
    const m = colorContrastMetrics(cA, cB);
    return m.dist < 145 || m.ratio < 1.85;
  };

  if (isTooSimilar(hKit.color1, aKit.color1)) {
    autoAdjusted = true;
    const cand1 = awayTeam.awayColors.sub;
    const cand2 = awayTeam.homeColors.main;
    const hLum = relLuminance(hKit.color1);
    const fallbackMain = hLum > 0.35 ? '#0f172a' : '#f8fafc';
    const fallbackSub  = hLum > 0.35 ? '#facc15' : (awayTeam.homeColors.main || '#ef4444');

    if (cand1 && !isTooSimilar(hKit.color1, cand1)) {
      aKit = { color1: cand1, color2: awayTeam.awayColors.main, label: 'ALT' };
      note = '色差補正: アウェイ配色を自動切替';
    } else if (cand2 && !isTooSimilar(hKit.color1, cand2)) {
      aKit = { color1: cand2, color2: awayTeam.homeColors.sub, label: 'ALT' };
      note = '色差補正: アウェイ別ユニフォーム適用';
    } else {
      aKit = { color1: fallbackMain, color2: fallbackSub, label: 'CONTRAST' };
      note = '色差補正: 高コントラスト配色を自動適用';
    }
  }

  matchKitState = {
    homeId: homeTeam.id,
    kits: { [homeTeam.id]: hKit, [awayTeam.id]: aKit },
    autoAdjusted,
    note
  };
  return matchKitState;
}

function getRenderTeamForMatch(team) {
  const kit = matchKitState && matchKitState.kits && matchKitState.kits[team.id];
  if (!kit) return team;
  return { ...team, color1: kit.color1, color2: kit.color2 };
}

let matchBurstState = {};

function rollMatchBursts(team) {
  const gymLv = getFacilityLevel(team, 'gym');
  const out = [];
  if (gymLv <= 0) return out;
  const chance = Math.min(0.88, gymLv * 0.14);
  const starters = getTeamStarters(team).filter(p => !['K','P','LS'].includes(p.pos));
  const maxSlots = gymLv >= 5 ? 3 : (gymLv >= 3 ? 2 : 1);
  const bonusVal = 1 + Math.ceil(gymLv * 0.8);
  for (let i = 0; i < maxSlots && starters.length > 0; i++) {
    if (Math.random() < chance) {
      const pick = starters[Math.floor(Math.random() * starters.length)];
      if (!out.some(x => x.playerId === pick.id)) {
        out.push({ playerId: pick.id, name: pick.name, pos: pick.pos, num: pick.num, bonus: bonusVal });
      }
    }
  }
  return out;
}

function getPlayerBurstBonus(teamId, playerId) {
  const list = matchBurstState[teamId];
  if (!list) return 0;
  const f = list.find(x => x.playerId === playerId);
  return f ? f.bonus : 0;
}



// =========================================================================
// 0.7 風向き8方位 ＆ 攻撃方向連動システム
// =========================================================================
const WIND_DIRS = [
  { deg: 0,   label: '北風',   short: 'N'  },
  { deg: 45,  label: '北東風', short: 'NE' },
  { deg: 90,  label: '東風',   short: 'E'  },
  { deg: 135, label: '南東風', short: 'SE' },
  { deg: 180, label: '南風',   short: 'S'  },
  { deg: 225, label: '南西風', short: 'SW' },
  { deg: 270, label: '西風',   short: 'W'  },
  { deg: 315, label: '北西風', short: 'NW' }
];

// 風の「吹いていく方向」を基準に、現在の攻撃方向（0=北, 180=南）との相対ベクトルを算出
function getRelativeWind(wth, attackDirDeg = 0) {
  const spd = Number((wth && wth.wind) || 0);
  if (!wth || wth.roofClosed || wth.type === 'dome' || spd <= 0.5) {
    return { speed: 0, along: 0, cross: 0, relDeg: 0, dirLabel: '無風', relLabel: '無風', strengthLabel: '無風' };
  }
  const dirDeg = typeof wth.windDirDeg === 'number' ? wth.windDirDeg : 0;
  const dirObj = WIND_DIRS.find(d => d.deg === dirDeg) || WIND_DIRS[0];
  // 攻撃方向を基準とした相対角度（0°=追い風、180°=向かい風、+90°=右横風、-90°=左横風）
  const relDeg = ((dirDeg - attackDirDeg) % 360 + 360) % 360;
  const rad = (relDeg * Math.PI) / 180;
  const along = Math.cos(rad) * spd; // +追い風 / -向かい風
  const cross = Math.sin(rad) * spd; // +右へ流す / -左へ流す

  let relLabel = '微風';
  if (Math.abs(along) >= Math.abs(cross) * 0.85) {
    relLabel = along >= 0 ? '追い風' : '向かい風';
  } else {
    relLabel = cross >= 0 ? '右横風' : '左横風';
  }
  const strengthLabel = spd >= 15 ? '暴風' : (spd >= 10 ? '強風' : (spd >= 5 ? '中風' : '微風'));
  return { speed: spd, along, cross, relDeg, dirLabel: dirObj.label, relLabel, strengthLabel };
}

// =========================================================================
// 0.8 5ラウンド制ドラフト制度＆15種類のドラフト方針
// =========================================================================
const DRAFT_ROUNDS = 5;
const PRESEASON_MAX_GAMES = 4;
const DRAFT_STRATEGIES = [
  { id:'balanced',      label:'⚖️ バランス重視',           desc:'不足ポジションと総合値をバランス良く補強' },
  { id:'qb_focus',      label:'🎯 QB最優先強化',           desc:'次世代フランチャイズQBの確保を最優先' },
  { id:'offense',       label:'🏈 攻撃ユニット重視',       desc:'QB/RB/WR/TE/OLの攻撃陣を厚く補強' },
  { id:'defense',       label:'🛡️ 守備ユニット重視',       desc:'DL/LB/CB/Sの鉄壁ディフェンスを構築' },
  { id:'air_raid',      label:'✈️ パス攻撃特化(QB/WR/TE)', desc:'空中戦の主軸となるパスターゲット＆QB重視' },
  { id:'ground_pound',  label:'🚜 ラン攻撃特化(RB/OL)',    desc:'強力なRBとぶ厚いOLで地上戦を支配' },
  { id:'trenches',      label:'🧱 ライン強化(OL/DL)',      desc:'攻守の最前線(OL/DL)を最優先で固める' },
  { id:'secondary',     label:'🦅 セカンダリー強化(CB/S)', desc:'パスカバーの要となるCB/Sを優先指名' },
  { id:'front7',        label:'💥 フロント7強化(DL/LB)',   desc:'ラン阻止とパスラッシュのDL/LBを強化' },
  { id:'speed',         label:'⚡ スピード＆爆発力重視',   desc:'SPD/ACC/AGIが高いアスリート型を発掘' },
  { id:'win_now',       label:'🏆 即戦力(高OVR)重視',      desc:'1年目から先発できる高OVR選手を最優先' },
  { id:'potential',     label:'🌱 将来性・成長曲線重視',   desc:'晩成・鉄人・天才型など伸びしろ重視' },
  { id:'chemistry',     label:'🤝 性格・ケミストリー重視', desc:'HC特性や主力と好相性の性格＆協調性重視' },
  { id:'clutch_star',   label:'🌟 スター性・クラッチ重視', desc:'スター性・クラッチが高い華のある選手優先' },
  { id:'weather_tough', label:'❄️ 天候耐性・タフネス重視', desc:'悪天候耐性とケガ耐性(Durability)を重視' }
];


// =========================================================================
// 0.9 反則（ペナルティ）システム・HC疲労交代閾値・スポンサー50社×25ボーナス・施設SVGイラスト
// =========================================================================
const QUARTER_SEC = 480; // 1Q=8分（現実NFL水準：各チーム60〜65プレー・330〜360YD・18〜22 1stダウン設計）

// =========================================================================
// 0.95 7段階モメンタムシステム（-3 〜 +3：試合中＆シーズン連動）
// =========================================================================
const MOMENTUM_META = {
  '-3': { label:'氷結',   icon:'🥶', col:'#38bdf8' },
  '-2': { label:'大不振', icon:'❄️', col:'#60a5fa' },
  '-1': { label:'低調',   icon:'📉', col:'#93c5fd' },
  '0':  { label:'中立',   icon:'⚖️', col:'#cbd5e1' },
  '1':  { label:'上向',   icon:'📈', col:'#fde047' },
  '2':  { label:'好調',   icon:'🔥', col:'#fb923c' },
  '3':  { label:'ゾーン', icon:'⚡', col:'#ef4444' }
};

function clampMomentum(v) { return Math.max(-3, Math.min(3, Math.round(v || 0))); }

function getTeamSeasonMomentum(team) {
  if (!team) return 0;
  if (typeof team.seasonMomentum !== 'number') team.seasonMomentum = 0;
  return clampMomentum(team.seasonMomentum);
}

function getMomentumProfile(team) {
  const r = calcTeamRatings(team);
  const tr = (team.coach && team.coach.trait) || 'off_maestro';
  let upMul = 1.0, downMul = 1.0;
  const econM = getCityEconomyProfile(team);
  upMul += (econM.momUp || 0);
  if (tr === 'motivator' || tr === 'gambler' || tr === 'players_coach') upMul += 0.28;
  if (tr === 'disciplinarian' || tr === 'vet_commander' || tr === 'analyst') downMul -= 0.25;
  if (r.chemistry >= 82) upMul += 0.15;
  if (r.starAura >= 2.5) upMul += 0.12;
  const starters = getTeamStarters(team);
  const poiseAvg = starters.reduce((a, p) => a + ((p.specials && p.specials.poise) || 70), 0) / Math.max(1, starters.length);
  if (poiseAvg >= 78) downMul -= 0.15;
  return { upMul, downMul };
}

function shiftMatchMomentum(side, rawDelta) {
  if (!rawDelta) return;
  const team = side === 'user' ? getTeam(appState.userTeamId) : getTeam(appState.oppTeamId);
  const prof = getMomentumProfile(team);
  const prob = rawDelta > 0 ? Math.min(1, 0.72 * prof.upMul) : Math.min(1, 0.72 * prof.downMul);
  if (Math.random() > prob) return;
  if (!match.momentum) match.momentum = { user: 0, opp: 0 };
  match.momentum[side] = clampMomentum(match.momentum[side] + (rawDelta > 0 ? 1 : -1));
}

function renderMomentumGaugeHTML(val, abbr = '') {
  const v = clampMomentum(val);
  const meta = MOMENTUM_META[String(v)] || MOMENTUM_META['0'];
  const pips = [-3,-2,-1,0,1,2,3].map(lv => {
    let cls = 'mom-pip';
    if (lv === 0 && v === 0) cls += ' zero';
    else if (lv < 0 && v <= lv) cls += ' neg';
    else if (lv > 0 && v >= lv) cls += (lv === 3 ? ' max' : ' pos');
    return `<span class="${cls}"></span>`;
  }).join('');
  return `<span style="color:${meta.col};">${abbr ? abbr + ' ' : ''}${meta.icon}${v > 0 ? '+' + v : v}</span><span class="mom-pips">${pips}</span>`;
}

const HC_FATIGUE_THRESHOLDS = {
  disciplinarian: 82, gambler: 84, ground_pound: 80, clutch_master: 78, motivator: 76,
  def_genius: 74, vet_commander: 72, off_maestro: 72, air_raid: 70,
  analyst: 64, players_coach: 62, developer: 58
};

function getTeamFatigueThreshold(team) {
  if (team && team.id === appState.userTeamId && typeof appState.userFatigueThreshold === 'number') {
    return appState.userFatigueThreshold;
  }
  const tr = (team && team.coach && team.coach.trait) || 'off_maestro';
  return HC_FATIGUE_THRESHOLDS[tr] || 72;
}

// ペナルティ定義
const PENALTY_CATALOG = {
  false_start:    { name:'フォルススタート',         side:'off', yards:5,  autoFirst:false, replay:true,  phase:'pre',  desc:'スナップ前の不正な動き' },
  delay_of_game:  { name:'ディレイ・オブ・ゲーム',   side:'off', yards:5,  autoFirst:false, replay:true,  phase:'pre',  desc:'プレイクロック超過' },
  offside:        { name:'オフサイド',               side:'def', yards:5,  autoFirst:false, replay:true,  phase:'pre',  desc:'ニュートラルゾーン侵入' },
  off_holding:    { name:'オフェンシブ・ホールディング', side:'off', yards:10, autoFirst:false, replay:true,  phase:'live', desc:'OL/攻撃選手の不正な掴み' },
  illegal_form:   { name:'イリーガル・フォーメーション', side:'off', yards:5,  autoFirst:false, replay:true,  phase:'live', desc:'隊形違反' },
  def_holding:    { name:'ディフェンシブ・ホールディング', side:'def', yards:5,  autoFirst:true,  replay:false, phase:'live', desc:'レシーバーへの不正なホールド' },
  pass_interfere: { name:'パス・インターフェアランス', side:'def', yards:15, autoFirst:true,  replay:false, phase:'pass', desc:'捕球妨害（オート1st）' },
  facemask:       { name:'フェイスマスク',           side:'def', yards:15, autoFirst:true,  replay:false, phase:'live', desc:'フェイスマスク掴み（パーソナルファウル）' },
  roughing_passer:{ name:'ラフィング・ザ・パサー',   side:'def', yards:15, autoFirst:true,  replay:false, phase:'pass', desc:'投球後のQBへの危険な接触' }
};

// 架空のスポンサー企業50社（5規模ティア × 各10社）
const SPONSOR_TIERS = {
  mega:    { label:'メガグローバル', cls:'tier-mega',    mul:1.95 },
  major:   { label:'大手企業',       cls:'tier-major',   mul:1.45 },
  mid:     { label:'中堅優良',       cls:'tier-mid',     mul:1.10 },
  venture: { label:'急成長ベンチャー', cls:'tier-venture', mul:0.95 },
  local:   { label:'地元有力',       cls:'tier-local',   mul:0.70 }
};

const REGION_META = {
  GLOBAL: { label:'🌍 グローバル', flag:'🌍' },
  NA:     { label:'🇺🇸 北米',       flag:'🇺🇸' },
  EU:     { label:'🇪🇺 欧州',       flag:'🇪🇺' },
  AF:     { label:'🌍 アフリカ',   flag:'🌍' },
  AS:     { label:'🌏 アジア',     flag:'🌏' },
  SA:     { label:'🌎 南米',       flag:'🌎' }
};

const SPONSOR_COMPANIES = [
  // グローバル企業 (30社: mega 15 + major 15)
  ['TitanCore Tech','IT・AI','🌐','mega','GLOBAL'], ['ApexAero Dynamics','航空宇宙','✈️','mega','GLOBAL'], ['VoltStream Energy','次世代電力','⚡','mega','GLOBAL'],
  ['OmniBank Global','国際金融','🏦','mega','GLOBAL'], ['Hyperion Motors','自動車','🚗','mega','GLOBAL'], ['NovaCloud Systems','クラウド','☁️','mega','GLOBAL'],
  ['Aegis Pharma','製薬','💊','mega','GLOBAL'], ['Vanguard Telecom','通信','📡','mega','GLOBAL'], ['Atlas Logistics','国際物流','🚢','mega','GLOBAL'],
  ['Solaris Corp','総合電機','☀️','mega','GLOBAL'], ['WorldGrid Media','国際放送','📺','mega','GLOBAL'], ['Helios Robotics','ロボティクス','🤖','mega','GLOBAL'],
  ['Zenith Airlines','国際航空','🛫','mega','GLOBAL'], ['Aether Semiconductors','半導体','💾','mega','GLOBAL'], ['Meridian Capital','投資銀行','💎','mega','GLOBAL'],
  ['Ironclad Beverages','飲料','🥤','major','GLOBAL'], ['Summit Sportswear','スポーツ用品','👟','major','GLOBAL'], ['PrimeShield Insurance','保険','🛡️','major','GLOBAL'],
  ['Quantum Gaming','エンタメ','🎮','major','GLOBAL'], ['Velocity Tires','タイヤ','🛞','major','GLOBAL'], ['Crystal Foods','食品','🍔','major','GLOBAL'],
  ['BluePeak Resorts','ホテル','🏨','major','GLOBAL'], ['Pacific Steel Works','鉄鋼','🏗️','major','GLOBAL'], ['PulseAI Analytics','戦術AI','📊','major','GLOBAL'],
  ['BioSync Wearables','生体計測','⌚','major','GLOBAL'], ['NextGen VR Stadium','VR観戦','🥽','major','GLOBAL'], ['AeroFoam Helmets','安全装備','🏈','major','GLOBAL'],
  ['HyperFuel Drinks','エナジー','⚡','major','GLOBAL'], ['DroneCam Live','空撮中継','🛸','major','GLOBAL'], ['SmartTurf Bio','人工芝技術','🌱','major','GLOBAL'],
  // 北米地域企業 (20社)
  ['Liberty Motors USA','自動車','🚙','major','NA'], ['Stars & Stripes Coffee','コーヒー','☕','mid','NA'], ['ProGrip Gloves US','競技ギア','🧤','mid','NA'],
  ['Redwood Construction','建設','🏢','mid','NA'], ['PolarIce Coolers','アウトドア','🧊','mid','NA'], ['SilverOak Apparel','アパレル','👕','mid','NA'],
  ['FastTrack Delivery NA','宅配','📦','mid','NA'], ['ClearView Optics','アイウェア','🕶️','mid','NA'], ['CryoRecover Lab','リカバリー','❄️','venture','NA'],
  ['MetaTicket Hub','チケッティング','🎟️','venture','NA'], ['CryptoFan Guild','ファンコミュニティ','💎','venture','NA'], ['Silicon Valley Bio','バイオ','🧬','venture','NA'],
  ['Hometown Grill & BBQ','レストラン','🍖','local','NA'], ['CitySide Auto Mall','ディーラー','🚘','local','NA'], ['Valley Craft Brewery','地ビール','🍺','local','NA'],
  ['Cornerstone Hardware','ホームセンター','🔨','local','NA'], ['MainStreet Bakery','ベーカリー','🥐','local','NA'], ['Harbor Fresh Market','スーパー','🛒','local','NA'],
  ['Civic Credit Union','信用金庫','💳','local','NA'], ['Heritage Steakhouse','ステーキ','🥩','local','NA'],
  // ヨーロッパ地域企業 (15社)
  ['EuroRail Express','高速鉄道','🚄','major','EU'], ['AlpenWatch Geneva','高級時計','⌚','major','EU'], ['Nordic Wind Power','風力発電','🌬️','major','EU'],
  ['Thames Financial','金融','💷','mid','EU'], ['Bavaria Precision','精密機械','⚙️','mid','EU'], ['Seine Maison Fashion','ファッション','👔','mid','EU'],
  ['Iberia Solar Tech','太陽光','☀️','mid','EU'], ['Celtic Brew House','醸造','🍺','mid','EU'], ['EuroSport Wear','スポーツ','👟','venture','EU'],
  ['Berlin Cyber Labs','セキュリティ','🔐','venture','EU'], ['Paris Bistro Chain','飲食','🥐','local','EU'], ['London Pub & Grill','パブ','🍻','local','EU'],
  ['Madrid Tapas Guild','飲食','🥘','local','EU'], ['Rhine Logistics','物流','🚛','local','EU'], ['Alps Outdoor Gear','登山用品','🏔️','local','EU'],
  // アジア地域企業 (15社)
  ['Sakura Robotics','ロボット','🤖','major','AS'], ['HanRiver Electronics','電子機器','📱','major','AS'], ['Merlion Shipping','海運','🚢','major','AS'],
  ['Fuji Precision Optics','光学機器','📷','mid','AS'], ['K-Wave Media','エンタメ','🎬','mid','AS'], ['Straits FinTech','フィンテック','💳','mid','AS'],
  ['Nippon Sports Gear','競技ギア','🏈','mid','AS'], ['Dragon Tea & Drinks','飲料','🍵','mid','AS'], ['Tokyo AI Systems','AI開発','🧠','venture','AS'],
  ['Seoul Cloud Games','ゲーム','🎮','venture','AS'], ['Osaka Ramen House','飲食','🍜','local','AS'], ['Ginza Tailors','アパレル','👔','local','AS'],
  ['Gangnam Fitness','ジム','🏋️','local','AS'], ['Marina Bay Foods','食品','🍱','local','AS'], ['Kyoto Matcha Cafe','カフェ','🍵','local','AS'],
  // 南米地域企業 (10社)
  ['Andes Mining Corp','資源','⛏️','major','SA'], ['Amazonia BioEnergy','バイオ燃料','🌿','major','SA'], ['Copa Airlines South','航空','✈️','mid','SA'],
  ['Pampa Beef & Grill','食品','🥩','mid','SA'], ['Rio Carnival Media','メディア','📺','mid','SA'], ['Cafe Bogota Roasters','コーヒー','☕','mid','SA'],
  ['Samba Sport Tech','スポーツテック','⚡','venture','SA'], ['Paulista Auto','自動車販売','🚗','local','SA'], ['Buenos Aires Bakery','ベーカリー','🥖','local','SA'],
  ['Cartagena Tours','観光','🏖️','local','SA'],
  // アフリカ地域企業 (10社)
  ['Sahara Solar Grid','太陽光発電','☀️','major','AF'], ['Savanna Telecom','通信','📡','major','AF'], ['Lagos FinPay','モバイル決済','📱','mid','AF'],
  ['Cape Diamond Mining','鉱業','💎','mid','AF'], ['Nile Logistics','物流','🚚','mid','AF'], ['Kilimanjaro Coffee','コーヒー','☕','mid','AF'],
  ['AfroBeat Streaming','音楽配信','🎧','venture','AF'], ['Victoria Falls Travel','観光','🌍','local','AF'], ['Joburg Steel & Build','建設','🏗️','local','AF'],
  ['Atlantic Coast Foods','食品','🍲','local','AF']
].map((s, idx) => ({ id:`sp_${idx}`, name:s[0], industry:s[1], icon:s[2], tier:s[3], region:s[4] || 'GLOBAL' }));

// 25種類のスポンサーボーナス項目
const SPONSOR_BONUS_DEFS = [
  { id:'star_power',    label:'スター選手多数保有',         base:2.8, check:(t,ctx) => ctx.stars >= 5 },
  { id:'win_streak',    label:'シーズン3連勝以上達成',      base:2.4, check:(t,ctx) => ctx.maxStreak >= 3 },
  { id:'great_chem',    label:'チーム雰囲気・ケミストリー優良', base:2.2, check:(t,ctx) => ctx.ratings.chemistry >= 82 },
  { id:'clean_games',   label:'クリーンゲーム・低反則賞',   base:2.0, check:(t,ctx) => ctx.avgPenalties <= 2.2 },
  { id:'top_pass',      label:'パス攻撃リーグ上位(TOP8)',   base:2.5, check:(t,ctx) => ctx.passRank <= 8 },
  { id:'top_rush',      label:'ラン攻撃リーグ上位(TOP8)',   base:2.5, check:(t,ctx) => ctx.rushRank <= 8 },
  { id:'iron_def',      label:'鉄壁ディフェンス(失点下位8)', base:2.6, check:(t,ctx) => ctx.defRank <= 8 },
  { id:'tov_king',      label:'ターンオーバー奪取上位',     base:2.2, check:(t,ctx) => ctx.intRank <= 8 },
  { id:'clutch_wins',   label:'勝負強さ・接戦マスター',     base:2.1, check:(t,ctx) => ctx.ratings.clutch >= 80 || ctx.closeWins >= 3 },
  { id:'bad_weather_w', label:'悪天候タフ勝利ボーナス',     base:2.0, check:(t,ctx) => ctx.badWeatherWins >= 2 },
  { id:'road_warrior',  label:'アウェイ勝ち越しボーナス',   base:2.3, check:(t,ctx) => ctx.awayWins >= Math.ceil(ctx.totalWeeks * 0.30) },
  { id:'home_fortress', label:'ホーム要塞ボーナス',         base:2.4, check:(t,ctx) => ctx.homeWins >= Math.ceil(ctx.totalWeeks * 0.35) },
  { id:'rookie_impact', label:'若手ルーキー活躍賞',         base:1.9, check:(t,ctx) => ctx.youngStarters >= 3 },
  { id:'youth_wave',    label:'世代交代・若手躍進賞',       base:1.8, check:(t,ctx) => ctx.avgAge <= 26.8 },
  { id:'vet_presence',  label:'ベテラン健在リーダー賞',     base:1.8, check:(t,ctx) => ctx.vetStarters >= 3 },
  { id:'title_holder',  label:'個人タイトル輩出ボーナス',   base:3.4, check:(t,ctx) => ctx.titles > 0 },
  { id:'div_champ',     label:'地区優勝スポンサー特別賞',   base:4.5, check:(t,ctx) => ctx.isDivWinner },
  { id:'po_berth',      label:'プレイオフ進出ボーナス',     base:3.2, check:(t,ctx) => ctx.isPoTeam },
  { id:'conf_champ',    label:'カンファレンス制覇特別賞',   base:6.0, check:(t,ctx) => ctx.isConfWinner },
  { id:'bowl_champ',    label:'🏆 チャンピオンシップ優勝特賞', base:11.0, check:(t,ctx) => ctx.isChamp },
  { id:'high_score',    label:'爆発攻撃(35得点以上試合)',   base:2.2, check:(t,ctx) => ctx.highScoreGames >= 2 },
  { id:'shutout_def',   label:'圧巻守備(10失点以下試合)',   base:2.2, check:(t,ctx) => ctx.lowAllowGames >= 1 },
  { id:'sack_party',    label:'サック量産パスラッシュ賞',   base:2.1, check:(t,ctx) => ctx.sackRank <= 8 },
  { id:'high_disc',     label:'規律優秀クラブ表彰',         base:2.0, check:(t,ctx) => ctx.ratings.discipline >= 82 },
  { id:'fan_buzz',      label:'観客動員・話題性ボーナス',   base:2.3, check:(t,ctx) => ctx.ratings.homeMastery >= 80 || ctx.ratings.starAura >= 3.0 }
];

// 8施設 × 7段階（Lv.0〜Lv.6）専用SVGイラスト生成
function createFacilityIllustrationSVG(facId, lv, c1 = '#2563eb', c2 = '#facc15') {
  const uid = (++_logoUidSeq);
  const skyTop = lv >= 5 ? '#0f172a' : (lv >= 3 ? '#1e3a5f' : '#1e293b');
  const skyBot = lv >= 5 ? '#1e3a8a' : (lv >= 3 ? '#334155' : '#475569');
  const groundCol = lv === 0 ? '#3f3626' : (lv >= 4 ? '#15803d' : '#166534');
  const glow = lv >= 5 ? `<circle cx="110" cy="24" r="28" fill="${c2}" opacity="${lv===6?0.24:0.14}"/>` : '';
  const stars = lv === 6 ? `<g fill="#fef08a"><circle cx="24" cy="14" r="1.5"/><circle cx="44" cy="9" r="1.2"/><circle cx="176" cy="11" r="1.5"/><circle cx="196" cy="18" r="1.3"/></g>` : '';

  if (lv === 0) {
    return `<svg viewBox="0 0 220 82" width="100%" height="78" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="fs_${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#1e293b"/><stop offset="100%" stop-color="#334155"/></linearGradient></defs>
      <rect width="220" height="82" fill="url(#fs_${uid})"/>
      <rect y="56" width="220" height="26" fill="#443828"/>
      <path d="M18 60 L202 60" stroke="#64748b" stroke-width="2" stroke-dasharray="6,4"/>
      <rect x="82" y="34" width="56" height="20" rx="3" fill="#0f172a" stroke="#f59e0b" stroke-width="1.5"/>
      <line x1="92" y1="54" x2="92" y2="66" stroke="#94a3b8" stroke-width="2.5"/>
      <line x1="128" y1="54" x2="128" y2="66" stroke="#94a3b8" stroke-width="2.5"/>
      <text x="110" y="47" text-anchor="middle" font-size="8.5" font-weight="900" fill="#fde047" font-family="sans-serif">未建設 / 更地</text>
    </svg>`;
  }

  const bW = 54 + lv * 16;
  const bH = 22 + lv * 5.2;
  const bx = 110 - bW / 2;
  const by = 60 - bH;
  const wallCol = lv >= 5 ? '#e2e8f0' : (lv >= 3 ? '#cbd5e1' : '#94a3b8');
  const accent = lv >= 6 ? '#facc15' : (lv >= 4 ? '#38bdf8' : c1);

  let motif = '';
  if (facId === 'medical') {
    motif = `<rect x="103" y="${by+5}" width="14" height="14" rx="2" fill="#ffffff"/>
      <rect x="108" y="${by+7}" width="4" height="10" fill="#ef4444"/><rect x="105" y="${by+10}" width="10" height="4" fill="#ef4444"/>`;
    if (lv >= 4) motif += `<circle cx="${bx+12}" cy="${by+10}" r="5" fill="#0f172a" stroke="#38bdf8" stroke-width="1.2"/><text x="${bx+12}" y="${by+12.5}" text-anchor="middle" font-size="6.5" fill="#38bdf8" font-weight="900">H</text>`;
  } else if (facId === 'gym') {
    motif = `<line x1="92" y1="${by+12}" x2="128" y2="${by+12}" stroke="#facc15" stroke-width="2.6"/>
      <rect x="89" y="${by+6}" width="5" height="12" rx="1" fill="#f59e0b"/><rect x="126" y="${by+6}" width="5" height="12" rx="1" fill="#f59e0b"/>`;
  } else if (facId === 'practice') {
    motif = `<rect x="${bx+8}" y="58" width="${bW-16}" height="14" rx="2" fill="#16a34a" stroke="#fff" stroke-width="1"/>
      <line x1="110" y1="58" x2="110" y2="72" stroke="#fff" stroke-width="1.2"/>`;
    if (lv >= 3) motif += `<path d="M${bx+4} ${by} Q110 ${by-14} ${bx+bW-4} ${by}" fill="none" stroke="${accent}" stroke-width="2.5"/>`;
  } else if (facId === 'warroom') {
    motif = `<rect x="92" y="${by+5}" width="36" height="14" rx="2" fill="#090e17" stroke="#38bdf8" stroke-width="1.4"/>
      <path d="M97 ${by+15} L106 ${by+9} L114 ${by+13} L123 ${by+8}" fill="none" stroke="#4ade80" stroke-width="1.5"/>`;
  } else if (facId === 'clubhouse') {
    motif = `<polygon points="${bx-4},${by+2} 110,${by-10} ${bx+bW+4},${by+2}" fill="${c1}" stroke="${accent}" stroke-width="1.5"/>
      <rect x="103" y="46" width="14" height="14" rx="2" fill="#78350f" stroke="#fde047" stroke-width="1"/>`;
  } else if (facId === 'scouting') {
    motif = `<line x1="110" y1="${by}" x2="110" y2="${by-10}" stroke="#cbd5e1" stroke-width="2"/>
      <path d="M100 ${by-10} Q110 ${by-3} 120 ${by-10}" fill="none" stroke="#38bdf8" stroke-width="2.2"/>
      <circle cx="110" cy="${by-11}" r="2.2" fill="#facc15"/>`;
  } else if (facId === 'recovery') {
    motif = `<ellipse cx="110" cy="65" rx="${18+lv*4}" ry="6" fill="#38bdf8" opacity="0.82" stroke="#bae6fd" stroke-width="1.2"/>
      <path d="M100 54 Q103 48 100 43 M110 53 Q113 46 110 41 M120 54 Q123 48 120 43" fill="none" stroke="#e0f2fe" stroke-width="1.4" opacity="0.75"/>`;
  } else { // coachlab
    motif = `<polygon points="110,${by-8} 124,${by-2} 110,${by+4} 96,${by-2}" fill="#facc15" stroke="#090e17" stroke-width="1"/>
      <rect x="102" y="${by+5}" width="16" height="10" rx="2" fill="#0f172a" stroke="#38bdf8" stroke-width="1"/>`;
  }

  // 窓列と増築ウィング
  let wings = '';
  if (lv >= 3) {
    wings += `<rect x="${bx-14}" y="${by+10}" width="14" height="${bH-10}" rx="2" fill="${shadeHex(wallCol,-25)}" stroke="#0f172a" stroke-width="1"/>`;
    wings += `<rect x="${bx+bW}" y="${by+10}" width="14" height="${bH-10}" rx="2" fill="${shadeHex(wallCol,-25)}" stroke="#0f172a" stroke-width="1"/>`;
  }
  let windows = '';
  const cols = Math.min(8, 2 + lv);
  const stepW = (bW - 14) / cols;
  for (let i = 0; i < cols; i++) {
    const wx = bx + 7 + i * stepW + 1.5;
    windows += `<rect x="${wx.toFixed(1)}" y="${(by + bH - 13).toFixed(1)}" width="${Math.max(4, stepW - 3.5).toFixed(1)}" height="7" rx="1" fill="${lv>=5?'#38bdf8':'#fef08a'}" opacity="0.85"/>`;
  }
  const crownLine = lv >= 5 ? `<rect x="${bx}" y="${by}" width="${bW}" height="3.5" fill="${accent}"/>` : '';

  return `<svg viewBox="0 0 220 82" width="100%" height="78" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="fs_${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${skyTop}"/><stop offset="100%" stop-color="${skyBot}"/></linearGradient></defs>
    <rect width="220" height="82" fill="url(#fs_${uid})"/>
    ${stars}${glow}
    <rect y="58" width="220" height="24" fill="${groundCol}"/>
    ${wings}
    <rect x="${bx}" y="${by}" width="${bW}" height="${bH}" rx="3" fill="${wallCol}" stroke="#0f172a" stroke-width="1.5"/>
    ${crownLine}${windows}${motif}
    <rect x="6" y="6" width="38" height="13" rx="4" fill="rgba(8,13,22,0.78)" stroke="${lv===6?'#facc15':'#38bdf8'}" stroke-width="1"/>
    <text x="25" y="15" text-anchor="middle" font-size="7.5" font-weight="900" fill="${lv===6?'#fde047':'#e0f2fe'}" font-family="sans-serif">GRADE ${lv}</text>
  </svg>`;
}

// ヘッドコーチ特性12種類（選手性格との相性＋チーム能力補正）
const HC_TRAITS = [
  { id:'off_maestro',    label:'🎯 攻撃的マエストロ',   desc:'パス＆ラン攻撃連携を強化・OC戦術増幅',     good:['commander','tactician','wildcard'], bad:['stoic'],             bonus:{ passOff:4, runOff:3 },           synOc:['west_coast_oc','air_raid_oc'],     synDc:['ballhawk_dc'],                  growthMod:0.06, renewMod:0.03, htBonus:0.008 },
  { id:'def_genius',     label:'🛡️ 守備の鬼才',         desc:'パスカバー＆パスラッシュを底上げ・DC戦術増幅', good:['stoic','craftsman','leader'],       bad:['maverick'],          bonus:{ passCov:4, passRush:4, runDef:3 }, synOc:['power_zone_oc'],                   synDc:['no_fly_dc','blitz_architect_dc'], growthMod:0.06, renewMod:0.02, htBonus:0.009 },
  { id:'motivator',      label:'🔥 熱血モチベーター',   desc:'ホーム活用力・ケミストリー・残留交渉UP',   good:['leader','moodmaker','devoted'],     bad:['lonewolf'],          bonus:{ homeMastery:6, chemistry:4, clutch:2 }, synOc:['trick_innovator_oc','power_zone_oc'], synDc:['blitz_architect_dc','iron_front_dc'], growthMod:0.08, renewMod:0.08, htBonus:0.012 },
  { id:'analyst',        label:'📐 戦術アナリスト',     desc:'規律・パスプロ・ハーフタイム修正力を最適化', good:['tactician','commander','craftsman'],bad:['maverick','wildcard'],bonus:{ discipline:5, passPro:3, passCov:3 }, synOc:['west_coast_oc','air_raid_oc'],     synDc:['no_fly_dc','ballhawk_dc'],      growthMod:0.08, renewMod:0.02, htBonus:0.014 },
  { id:'disciplinarian', label:'⛓️ 規律の鉄人',         desc:'規律＆アウェイ逆境耐性を大幅強化',         good:['stoic','devoted','craftsman'],      bad:['maverick','wildcard','lonewolf'], bonus:{ discipline:7, roadResilience:5 }, synOc:['power_zone_oc','west_coast_oc'],   synDc:['iron_front_dc','no_fly_dc'],    growthMod:0.05, renewMod:0.00, htBonus:0.007 },
  { id:'gambler',        label:'🎲 勝負師ギャンブラー', desc:'クラッチ勝負強さ＆4thギャンブル爆発力UP',  good:['wildcard','maverick','leader'],     bad:['commander','stoic'], bonus:{ clutch:6, passOff:3, discipline:-3 }, synOc:['trick_innovator_oc','air_raid_oc'], synDc:['blitz_architect_dc'],           growthMod:0.05, renewMod:0.03, htBonus:0.011 },
  { id:'developer',      label:'🌱 若手育成の名将',     desc:'若手成長率＆ロースター層の厚さを大幅強化', good:['devoted','moodmaker','craftsman'],  bad:['lonewolf'],          bonus:{ rosterDepth:6, chemistry:3 },     synOc:['west_coast_oc','trick_innovator_oc'], synDc:['ballhawk_dc','no_fly_dc'],      growthMod:0.22, renewMod:0.06, htBonus:0.006 },
  { id:'vet_commander',  label:'🏛️ ベテラン統率者',     desc:'アウェイ耐性・クラッチ・規律・交渉力安定', good:['commander','stoic','leader'],       bad:['wildcard'],          bonus:{ roadResilience:5, clutch:4, discipline:3 }, synOc:['west_coast_oc','power_zone_oc'], synDc:['ballhawk_dc','iron_front_dc'],  growthMod:0.04, renewMod:0.07, htBonus:0.010 },
  { id:'ground_pound',   label:'🚜 地上戦の覇者',       desc:'ラン攻撃・ラン守備・パスプロ強化',         good:['stoic','devoted','leader'],         bad:['maverick'],          bonus:{ runOff:6, runDef:4, passPro:3 },  synOc:['power_zone_oc'],                   synDc:['iron_front_dc'],                growthMod:0.06, renewMod:0.04, htBonus:0.007 },
  { id:'air_raid',       label:'✈️ エアレイド信奉者',   desc:'パス攻撃連携＆空中戦を極限まで引き上げる', good:['wildcard','lonewolf','commander'],  bad:['stoic'],             bonus:{ passOff:7, clutch:3 },            synOc:['air_raid_oc','trick_innovator_oc'], synDc:['no_fly_dc'],                    growthMod:0.06, renewMod:0.03, htBonus:0.009 },
  { id:'players_coach',  label:'🤝 プレイヤーズコーチ', desc:'衝突防止・ケミストリー＆契約残留率大幅UP', good:['moodmaker','devoted','maverick','lonewolf'], bad:[],          bonus:{ chemistry:7, homeMastery:3 },     synOc:['west_coast_oc','trick_innovator_oc'], synDc:['ballhawk_dc','no_fly_dc'],      growthMod:0.12, renewMod:0.10, htBonus:0.007 },
  { id:'clutch_master',  label:'⏱️ 逆境のクラッチ指揮官', desc:'終盤クラッチ＆ハーフタイム逆転修正力特化', good:['leader','commander','stoic'],       bad:['moodmaker'],         bonus:{ clutch:7, roadResilience:5 },     synOc:['air_raid_oc','west_coast_oc'],     synDc:['blitz_architect_dc','ballhawk_dc'], growthMod:0.05, renewMod:0.05, htBonus:0.015 }
];

function getHcTraitObj(id) {
  return HC_TRAITS.find(x => x.id === id) || HC_TRAITS[0];
}

// =========================================================================
// 0.65 OC（オフェンシブ・コーディネーター）＆ DC（ディフェンシブ・コーディネーター）
// =========================================================================
const OC_ARCHETYPES = [
  {
    id:'air_raid_oc', label:'✈️ エアレイド戦術家', offStyle:'pass_heavy', favForms:['Spread','Empty'], pbForms:['Spread','Empty','Shotgun'], pbQuota:{ run:8, pass:17, special:5 }, comboBaseCount:3,
    desc:'縦深パスとRPOを駆使し、パス攻撃・スロー精度・固有ディープ作戦を解放',
    bonus:{ passOff:4, clutch:2 },
    sigPlays:[
      { id:'oc_sig_ar1', name:'★OC特注: エアレイド・メッシュボム', formation:'Spread', playGroup:'pass', category:'long', type:'pass', primary:'WR1', secondary:'WR3', isCoachSig:true,
        routes:{ WR1:[{x:5.8,y:24},{x:24,y:11}], WR2:[{x:47.5,y:25},{x:34,y:14}], WR3:[{x:13.5,y:31},{x:36,y:29}], TE:[{x:33,y:28},{x:28,y:22}], RB:[{x:24,y:41},{x:16,y:36}] } },
      { id:'oc_sig_ar2', name:'★OC特注: 4バーティカル・スイッチ', formation:'Empty', playGroup:'pass', category:'long', type:'pass', primary:'WR2', secondary:'TE', isCoachSig:true,
        routes:{ WR1:[{x:4.0,y:12}], WR2:[{x:49.3,y:11}], WR3:[{x:11.5,y:24},{x:20,y:13}], TE:[{x:18.5,y:24},{x:12,y:13}], RB:[{x:41.8,y:26},{x:46,y:16}] } },
      { id:'oc_sig_ar3', name:'★OC特注: クイックRPOバブル', formation:'Shotgun', playGroup:'special', category:'special', type:'pass', primary:'WR3', secondary:'RB', isCoachSig:true,
        routes:{ WR3:[{x:10,y:38},{x:5.5,y:28}], WR1:[{x:7.5,y:32}], WR2:[{x:47.5,y:23}], TE:[{x:33,y:29},{x:27,y:25}], RB:[{x:25,y:41},{x:27,y:32}] } }
    ]
  },
  {
    id:'west_coast_oc', label:'🎯 ウエストコースト精密派', offStyle:'balanced', favForms:['Singleback','Shotgun'], pbForms:['Singleback','Shotgun','Pro Set'], pbQuota:{ run:11, pass:14, special:5 }, comboBaseCount:4,
    desc:'タイミング重視の水平ストレッチとYAC重視パスで3rdダウンと規律を強化',
    bonus:{ passOff:3, discipline:3, chemistry:2 },
    sigPlays:[
      { id:'oc_sig_wc1', name:'★OC特注: スラント・フラットコンボ', formation:'Singleback', playGroup:'pass', category:'short', type:'pass', primary:'WR1', secondary:'RB', isCoachSig:true,
        routes:{ WR1:[{x:5.8,y:33},{x:22,y:28}], RB:[{x:26.6,y:41},{x:12,y:35}], WR2:[{x:47.5,y:24},{x:36,y:20}], WR3:[{x:13.8,y:28},{x:24,y:23}], TE:[{x:33,y:30},{x:40,y:26}] } },
      { id:'oc_sig_wc2', name:'★OC特注: スプリント・ダガー', formation:'Shotgun', playGroup:'pass', category:'mid', type:'pass', primary:'WR2', secondary:'TE', isCoachSig:true,
        routes:{ WR2:[{x:47.5,y:26},{x:25,y:25}], TE:[{x:33,y:23},{x:24,y:15}], WR1:[{x:5.5,y:21}], WR3:[{x:14,y:30},{x:8,y:29}], RB:[{x:23.8,y:41},{x:17,y:36}] } },
      { id:'oc_sig_wc3', name:'★OC特注: テキサス・アングルRB', formation:'Pro Set', playGroup:'special', category:'special', type:'pass', primary:'RB', secondary:'TE', isCoachSig:true,
        routes:{ RB:[{x:29,y:40},{x:35,y:34},{x:24,y:28}], TE:[{x:33,y:27},{x:44,y:21}], WR1:[{x:6,y:23}], WR2:[{x:47.5,y:23}], WR3:[{x:24,y:40},{x:15,y:35}] } }
    ]
  },
  {
    id:'power_zone_oc', label:'🚜 パワー＆ゾーンラン職人', offStyle:'run_heavy', favForms:['I-Form','Jumbo'], pbForms:['I-Form','Jumbo','Singleback','Pistol'], pbQuota:{ run:16, pass:10, special:5 }, comboBaseCount:3,
    desc:'ブロッキング角度とプレイアクションを極め、ラン攻撃・パスプロを大幅底上げ',
    bonus:{ runOff:4, passPro:3 },
    sigPlays:[
      { id:'oc_sig_pz1', name:'★OC特注: ミッドゾーン・カットバック', formation:'I-Form', playGroup:'run', category:'run', type:'run', primary:'RB', secondary:'TE', isCoachSig:true,
        routes:{ RB:[{x:28.5,y:42},{x:30.5,y:35},{x:25.5,y:21}], WR1:[{x:7,y:30}], WR2:[{x:46,y:30}], WR3:[{x:26.6,y:39},{x:29,y:34}], TE:[{x:33,y:33}] } },
      { id:'oc_sig_pz2', name:'★OC特注: ジェット・カウンターbash', formation:'Pistol', playGroup:'run', category:'run', type:'run', primary:'WR3', secondary:'RB', isCoachSig:true,
        routes:{ WR3:[{x:24,y:39},{x:41,y:35},{x:45,y:20}], RB:[{x:26.6,y:42},{x:20,y:34}], WR1:[{x:5.5,y:28}], WR2:[{x:47.5,y:28}], TE:[{x:33,y:32}] } },
      { id:'oc_sig_pz3', name:'★OC特注: プレイアクション・ネイキッド', formation:'Jumbo', playGroup:'special', category:'special', type:'pass', primary:'TE', secondary:'WR1', isCoachSig:true,
        routes:{ TE:[{x:33,y:31},{x:46,y:23}], WR1:[{x:11.5,y:24},{x:34,y:15}], WR2:[{x:41.8,y:22}], WR3:[{x:20.4,y:32},{x:12,y:28}], RB:[{x:26.6,y:41},{x:21,y:37}] } }
    ]
  },
  {
    id:'trick_innovator_oc', label:'🃏 トリック・イノベーター', offStyle:'balanced', favForms:['Pistol','Spread'], pbForms:['Pistol','Spread','Shotgun'], pbQuota:{ run:10, pass:13, special:8 }, comboBaseCount:7,
    desc:'モーション・リバース・スペシャル連携で相手守備の目を欺く奇襲攻撃の鬼才',
    bonus:{ clutch:4, passOff:2, runOff:2 },
    sigPlays:[
      { id:'oc_sig_tr1', name:'★OC特注: ダブルリバース・フリー', formation:'Spread', playGroup:'special', category:'special', type:'pass', primary:'WR2', secondary:'WR1', isCoachSig:true,
        routes:{ WR2:[{x:47.5,y:26},{x:28,y:12}], WR1:[{x:4.2,y:24},{x:20,y:13}], WR3:[{x:13.5,y:31},{x:26,y:27}], TE:[{x:39.8,y:29},{x:32,y:23}], RB:[{x:29.4,y:41},{x:26.6,y:42}] } },
      { id:'oc_sig_tr2', name:'★OC特注: QBパワー・リードオプション', formation:'Pistol', playGroup:'run', category:'run', type:'run', primary:'QB', secondary:'RB', isCoachSig:true,
        routes:{ QB:[{x:26.6,y:41},{x:33,y:35},{x:36,y:21}], RB:[{x:26.6,y:42},{x:20,y:35}], WR1:[{x:5.5,y:27}], WR2:[{x:47.5,y:27}], WR3:[{x:14.2,y:30}], TE:[{x:33,y:31}] } },
      { id:'oc_sig_tr3', name:'★OC特注: スクリーン＆ゴー奇襲', formation:'Shotgun', playGroup:'special', category:'special', type:'pass', primary:'WR1', secondary:'TE', isCoachSig:true,
        routes:{ WR1:[{x:5.5,y:38},{x:5.5,y:14}], WR3:[{x:14,y:35},{x:9,y:33}], TE:[{x:33,y:27},{x:26,y:18}], WR2:[{x:47.5,y:22}], RB:[{x:23.8,y:41},{x:16,y:36}] } }
    ]
  }
];

const DC_ARCHETYPES = [
  {
    id:'blitz_architect_dc', label:'🔥 ゾーンブリッツ設計者', defStyle:'blitz', favForms:['3-4','46 Bear'], pbForms:['3-4','46 Bear','4-3','Nickel'], pbQuota:{ man:6, zone:6, blitz:12, runstop:6 }, comboBaseCount:4,
    desc:'多彩なブリッツと偽装パスラッシュでQBに休む暇を与えない攻撃的DC',
    bonus:{ passRush:5, clutch:2 },
    sigPlays:[
      { id:'dc_sig_bz1', name:'★DC特注: オーバーロード・Aギャップ火薬庫', formation:'4-3', concept:'blitz', category:'blitz', style:'blitz', blitzCnt:2, deep:1, runBonus:1.08, passBonus:0.96, sackBonus:1.36, tag:'4-3 • 特注ブリッツ', isCoachSig:true },
      { id:'dc_sig_bz2', name:'★DC特注: ファイアゾーン・クロスブリッツ', formation:'Nickel', concept:'blitz', category:'blitz', style:'blitz', blitzCnt:2, deep:3, runBonus:1.04, passBonus:1.02, sackBonus:1.32, tag:'Nickel • 特注ブリッツ', isCoachSig:true },
      { id:'dc_sig_bz3', name:'★DC特注: ベア・ゼロブリッツ封鎖', formation:'46 Bear', concept:'blitz', category:'blitz', style:'blitz', blitzCnt:3, deep:0, runBonus:1.14, passBonus:0.90, sackBonus:1.40, tag:'46 Bear • 特注ブリッツ', isCoachSig:true }
    ]
  },
  {
    id:'no_fly_dc', label:'🦅 ノーフライ・カバー専門家', defStyle:'coverage', favForms:['Nickel','Dime'], pbForms:['Nickel','Dime','4-3','Prevent'], pbQuota:{ man:8, zone:14, blitz:4, runstop:4 }, comboBaseCount:4,
    desc:'パターンマッチゾーンとボールホーク戦術でインターセプトを量産する守備参謀',
    bonus:{ passCov:5, discipline:2 },
    sigPlays:[
      { id:'dc_sig_nf1', name:'★DC特注: パターンマッチ・クォーターズ', formation:'Nickel', concept:'zone', category:'zone', style:'zone', blitzCnt:0, deep:4, runBonus:0.98, passBonus:1.18, sackBonus:0.98, tag:'Nickel • 特注ゾーン', isCoachSig:true },
      { id:'dc_sig_nf2', name:'★DC特注: ダイム・ボールホークロバー', formation:'Dime', concept:'zone', category:'zone', style:'zone', blitzCnt:1, deep:3, runBonus:0.94, passBonus:1.21, sackBonus:1.02, tag:'Dime • 特注ゾーン', isCoachSig:true },
      { id:'dc_sig_nf3', name:'★DC特注: 2マン・アンダーロック', formation:'4-3', concept:'man', category:'man', style:'man', blitzCnt:0, deep:2, runBonus:0.97, passBonus:1.16, sackBonus:1.00, tag:'4-3 • 特注マン', isCoachSig:true }
    ]
  },
  {
    id:'iron_front_dc', label:'🧱 鉄壁フロント＆ラン封鎖師', defStyle:'runstop', favForms:['4-3','Goal Line'], pbForms:['4-3','Goal Line','46 Bear','3-4'], pbQuota:{ man:5, zone:5, blitz:7, runstop:13 }, comboBaseCount:3,
    desc:'ギャップ規律とハードヒットで相手の地上戦とショートヤードを完全に粉砕',
    bonus:{ runDef:5, discipline:3 },
    sigPlays:[
      { id:'dc_sig_if1', name:'★DC特注: ギャップシュート・ウォール', formation:'4-3', concept:'runstop', category:'runstop', style:'runstop', blitzCnt:1, deep:1, runBonus:1.27, passBonus:0.94, sackBonus:1.10, tag:'4-3 • 特注ラン警戒', isCoachSig:true },
      { id:'dc_sig_if2', name:'★DC特注: 46ベア・ストーンウォール', formation:'46 Bear', concept:'runstop', category:'runstop', style:'runstop', blitzCnt:1, deep:1, runBonus:1.30, passBonus:0.91, sackBonus:1.12, tag:'46 Bear • 特注ラン警戒', isCoachSig:true },
      { id:'dc_sig_if3', name:'★DC特注: ゴールライン・鉄壁ゼロ', formation:'Goal Line', concept:'runstop', category:'runstop', style:'runstop', blitzCnt:2, deep:0, runBonus:1.32, passBonus:0.88, sackBonus:1.15, tag:'Goal Line • 特注ラン警戒', isCoachSig:true }
    ]
  },
  {
    id:'ballhawk_dc', label:'🧠 適応型リアクション参謀', defStyle:'balanced', favForms:['4-3','Nickel'], pbForms:['4-3','Nickel','3-4','Prevent'], pbQuota:{ man:8, zone:10, blitz:6, runstop:6 }, comboBaseCount:5,
    desc:'相手の隊形とダウン状況を見抜く高い戦術IQで、終盤とアウェイ戦に抜群の強さ',
    bonus:{ passCov:3, runDef:3, roadResilience:4 },
    sigPlays:[
      { id:'dc_sig_bh1', name:'★DC特注: カバー6・スプリットトラップ', formation:'Nickel', concept:'zone', category:'zone', style:'zone', blitzCnt:1, deep:3, runBonus:1.03, passBonus:1.15, sackBonus:1.05, tag:'Nickel • 特注ゾーン', isCoachSig:true },
      { id:'dc_sig_bh2', name:'★DC特注: 3-4 ディスガイズ・スパイ', formation:'3-4', concept:'man', category:'man', style:'man', blitzCnt:1, deep:2, runBonus:1.06, passBonus:1.13, sackBonus:1.08, tag:'3-4 • 特注マン', isCoachSig:true },
      { id:'dc_sig_bh3', name:'★DC特注: プリベント・エンドゾーン砦', formation:'Prevent', concept:'zone', category:'prevent', style:'zone', blitzCnt:0, deep:4, runBonus:0.92, passBonus:1.24, sackBonus:0.94, tag:'Prevent • 特注ゾーン', isCoachSig:true }
    ]
  }
];


// =========================================================================
// 0.66 攻守セットアップ（フェイント亜型）＆ 偽装守備（ディスガイズ）コンボ定義 (v62)
// =========================================================================
const OFF_SETUP_COMBOS = [
  { id:'run_to_pa',       label:'🔥 ラン→PAフェイント',   setupTag:'run',     payoffTag:'special', minSetup:1, bonus:0.085, desc:'ランで守備を前へ釣り出し、プレイアクション／ブーツレッグで背後を突く' },
  { id:'short_to_deep',   label:'🚀 ショート→ディープボム', setupTag:'short',   payoffTag:'long',    minSetup:2, bonus:0.090, desc:'ショートパスを反復してDBを前に寄せ、ダブルムーブでロングボム炸裂' },
  { id:'run_to_mid',      label:'🎯 地上戦→ミドル急襲',   setupTag:'run',     payoffTag:'mid',     minSetup:2, bonus:0.075, desc:'堅実なランの直後にミドルレンジのクロス／ポストでLBの背後を射抜く' },
  { id:'mid_to_special',  label:'✨ ミドル→トリック奇襲', setupTag:'mid',     payoffTag:'special', minSetup:1, bonus:0.085, desc:'中距離パスを意識させた直後にスクリーン／リバース／トリックで意表を突く' },
  { id:'short_to_run',    label:'⚡ パス警戒→ドローラン', setupTag:'short',   payoffTag:'run',     minSetup:2, bonus:0.075, desc:'テンポ良いショートパスで守備を広げ、手薄な中央へランを突き刺す' },
  { id:'long_to_short',   label:'🌪️ ロング→アンダーニース', setupTag:'long',    payoffTag:'short',   minSetup:1, bonus:0.080, desc:'ロングパスでSを深く下げさせた直後にショート／スクリーンでYACを稼ぐ' },
  { id:'special_to_long', label:'🃏 奇襲→ディープ一撃',   setupTag:'special', payoffTag:'long',    minSetup:1, bonus:0.095, desc:'トリック／PAで守備の目を幻惑した直後に一撃必殺のロングパスを放つ' },
  { id:'mid_to_long',     label:'☄️ ミドル→縦突破ボム',   setupTag:'mid',     payoffTag:'long',    minSetup:2, bonus:0.085, desc:'中距離ルートを連続で見せた後、縦へ切り返すロングルートで完全フリーを作る' }
];

const DEF_DISGUISE_COMBOS = [
  { id:'zone_to_blitz',    label:'🔥 ゾーン偽装→ブリッツ',     setupTag:'zone',    payoffTag:'blitz',   minSetup:1, bonus:0.085, desc:'カバー2/3のゾーンを見せてQBの読みを固定し、一転ゾーンブリッツでサックを狙う' },
  { id:'man_to_zone',      label:'🦅 マン偽装→トラップゾーン', setupTag:'man',     payoffTag:'zone',    minSetup:1, bonus:0.085, desc:'マンカバーを連続させた後、同じ隊形からゾーンへ落としINT/パスカットを狙う' },
  { id:'runstop_to_blitz', label:'💥 ラン警戒→擬似プレッシャー', setupTag:'runstop', payoffTag:'blitz',   minSetup:1, bonus:0.080, desc:'重いラン警戒フロントからブリッツへ切り替え、パスプロを崩壊させる' },
  { id:'blitz_to_zone',    label:'🛡️ 猛攻偽装→ドロップ8ゾーン', setupTag:'blitz',   payoffTag:'zone',    minSetup:1, bonus:0.085, desc:'ブリッツ警戒でクイックパスを誘発させ、ゾーンカバーでインターセプトを狙う' },
  { id:'zone_to_man',      label:'👤 ゾーン偽装→プレスマン',   setupTag:'zone',    payoffTag:'man',     minSetup:2, bonus:0.075, desc:'ゾーンの隙間を狙う攻撃に対し、突然タイトなプレスマンへ切り替えて封殺する' },
  { id:'man_to_runstop',   label:'🧱 マン偽装→ボックス封鎖',   setupTag:'man',     payoffTag:'runstop', minSetup:1, bonus:0.075, desc:'パス重視のマン隊形からスナップ直前にラン封鎖へ寄せロスタックルを奪う' }
];

function getCoachActiveCombos(team, role = 'OC') {
  if (!team) return role === 'OC' ? OFF_SETUP_COMBOS.slice(0, 3) : DEF_DISGUISE_COMBOS.slice(0, 3);
  ensureTeamCoordinators(team);
  if (role === 'OC') {
    const oc = team.oc || { archetype: 'west_coast_oc', iq: 78 };
    const arch = getOcArchetypeObj(oc.archetype);
    const iqBonus = (oc.iq || 78) >= 85 ? 1 : 0;
    const cnt = Math.min(OFF_SETUP_COMBOS.length, Math.max(2, (arch.comboBaseCount || 3) + iqBonus));
    return OFF_SETUP_COMBOS.slice(0, cnt);
  }
  const dc = team.dc || { archetype: 'ballhawk_dc', iq: 78 };
  const arch = getDcArchetypeObj(dc.archetype);
  const iqBonus = (dc.iq || 78) >= 85 ? 1 : 0;
  const cnt = Math.min(DEF_DISGUISE_COMBOS.length, Math.max(3, (arch.comboBaseCount || 3) + iqBonus));
  return DEF_DISGUISE_COMBOS.slice(0, cnt);
}

function getOcArchetypeObj(id) { return OC_ARCHETYPES.find(x => x.id === id) || OC_ARCHETYPES[0]; }
function getTeamFavoriteFormations(team) {
  if (!team) return { off:['Singleback','Shotgun'], def:['4-3','Nickel'], offBonus:0.06, defBonus:0.06 };
  ensureTeamCoordinators(team);
  const ocArch = getOcArchetypeObj(team.oc && team.oc.archetype);
  const dcArch = getDcArchetypeObj(team.dc && team.dc.archetype);
  const ocIq = Number((team.oc && team.oc.iq) || 78);
  const dcIq = Number((team.dc && team.dc.iq) || 78);
  const offBonus = Number(Math.min(0.10, Math.max(0.04, 0.055 + (ocIq - 75) * 0.0012)).toFixed(4));
  const defBonus = Number(Math.min(0.10, Math.max(0.04, 0.055 + (dcIq - 75) * 0.0012)).toFixed(4));
  return {
    off: Array.isArray(ocArch.favForms) ? ocArch.favForms : ['Singleback','Shotgun'],
    def: Array.isArray(dcArch.favForms) ? dcArch.favForms : ['4-3','Nickel'],
    offBonus,
    defBonus
  };
}
function getDcArchetypeObj(id) { return DC_ARCHETYPES.find(x => x.id === id) || DC_ARCHETYPES[0]; }

function generateCoordinator(role, seed, region = 'NA', country = 'USA', tierBase = 78) {
  const pool = role === 'OC' ? OC_ARCHETYPES : DC_ARCHETYPES;
  const arch = pool[Math.floor(seededRand(seed + 13) * pool.length)];
  const nm = generateRegionalName(country, region, seed + 29);
  const iq = Math.min(98, Math.max(68, Math.round(tierBase + (seededRand(seed + 41) - 0.45) * 18)));
  const salary = Number(Math.max(1.2, (1.5 + Math.max(0, iq - 70) * 0.16)).toFixed(1));
  return {
    id: `${role}_${Math.floor(seededRand(seed + 53) * 900000 + 100000)}`,
    role,
    name: `${nm.first} ${nm.last}`,
    country,
    archetype: arch.id,
    iq,
    salary,
    appearance: generateRegionalAppearance(region, country, 'QB', seed + 67)
  };
}

function calcHcSalary(iq = 78) {
  return Number(Math.max(2.2, 2.8 + Math.max(0, Number(iq || 78) - 68) * 0.24).toFixed(1));
}

function generateHeadCoach(seed, region = 'NA', country = 'USA', tierBase = 79) {
  const tr = HC_TRAITS[Math.floor(seededRand(seed + 11) * HC_TRAITS.length)];
  const nm = generateRegionalName(country, region, seed + 23);
  const iq = Math.min(98, Math.max(68, Math.round(tierBase + (seededRand(seed + 37) - 0.45) * 18)));
  const offStyle = ['air_raid','off_maestro','gambler'].includes(tr.id) ? 'pass_heavy'
                 : (['ground_pound'].includes(tr.id) ? 'run_heavy' : 'balanced');
  const defStyle = ['def_genius','disciplinarian'].includes(tr.id) ? 'coverage'
                 : (['ground_pound'].includes(tr.id) ? 'runstop' : (['gambler','motivator'].includes(tr.id) ? 'blitz' : 'balanced'));
  return {
    id: `HC_${Math.floor(seededRand(seed + 59) * 900000 + 100000)}`,
    role: 'HC',
    name: `Coach ${nm.last}`,
    country,
    trait: tr.id,
    offStyle,
    defStyle,
    iq,
    salary: calcHcSalary(iq),
    weatherRes: generateWeatherRes('mild', seed + 71, true),
    appearance: generateRegionalAppearance(region, country, 'QB', seed + 83)
  };
}

function getCoachSynergyInfo(team) {
  if (!team || !team.coach) return { ocMatch:false, dcMatch:false, offBonus:0, defBonus:0, chemBonus:0, label:'標準連携' };
  const hcObj = getHcTraitObj(team.coach.trait);
  const ocId = team.oc && team.oc.archetype;
  const dcId = team.dc && team.dc.archetype;
  const ocMatch = !!(hcObj.synOc && ocId && hcObj.synOc.includes(ocId));
  const dcMatch = !!(hcObj.synDc && dcId && hcObj.synDc.includes(dcId));
  const offBonus = ocMatch ? 3 : 0;
  const defBonus = dcMatch ? 3 : 0;
  const chemBonus = (ocMatch && dcMatch) ? 5 : ((ocMatch || dcMatch) ? 2 : 0);
  const label = (ocMatch && dcMatch)
    ? '⚡ 攻守ダブルシナジー発動！(攻+3 / 守+3 / ケミ+5)'
    : (ocMatch ? '🔥 HC×OC 攻撃シナジー発動！(攻+3 / ケミ+2)'
    : (dcMatch ? '🛡️ HC×DC 守備シナジー発動！(守+3 / ケミ+2)' : '⚖️ 標準コーチ連携'));
  return { ocMatch, dcMatch, offBonus, defBonus, chemBonus, label };
}

function ensureTeamCoordinators(team, idx = 0) {
  if (!team) return;
  const reg = team.region || 'NA';
  const ctry = getTeamHomeCountry(team);
  if (!team.coach) {
    team.coach = generateHeadCoach(idx * 313 + 77, reg, ctry, 78);
  } else {
    if (!team.coach.id) team.coach.id = `HC_${team.id || idx}_${Math.abs((team.coach.name||'c').charCodeAt(0) * 137)}`;
    team.coach.role = 'HC';
    if (typeof team.coach.iq !== 'number') team.coach.iq = 78;
    if (typeof team.coach.salary !== 'number' || team.coach.salary <= 0) team.coach.salary = calcHcSalary(team.coach.iq);
    if (!team.coach.flag) team.coach.flag = team.flag || '🇺🇸';
    if (!team.coach.region) team.coach.region = reg;
  }
  if (!team.oc || !team.oc.archetype) {
    team.oc = generateCoordinator('OC', idx * 419 + 17, reg, ctry, 78);
  }
  if (!team.dc || !team.dc.archetype) {
    team.dc = generateCoordinator('DC', idx * 523 + 31, reg, ctry, 78);
  }
}


// 全32球団・完全独立パターンのスタジアム固有スペック
// [roof(open/dome/retractable), turf(natural/artificial/hybrid/worn), cEven, cOdd, mow(stripe/checker/diagonal/wide/classic), board(mega/twin/ribbon360/retro/tower/arch), htaBase]
const STADIUM_SPECS_32 = {
  BUF: ['open',        'artificial', '#146e38', '#188242', 'stripe',   'retro',     78],
  MIA: ['open',        'natural',    '#198744', '#1f9d50', 'checker',  'ribbon360', 76],
  BOS: ['open',        'artificial', '#126434', '#16783e', 'classic',  'tower',     75],
  NYT: ['open',        'artificial', '#15703a', '#198445', 'wide',     'twin',      72],
  BAL: ['open',        'natural',    '#156d37', '#1a8142', 'diagonal', 'mega',      79],
  CIN: ['open',        'artificial', '#14743b', '#198946', 'stripe',   'twin',      74],
  CLE: ['open',        'worn',       '#3a5f14', '#48741a', 'classic',  'retro',     77],
  PIT: ['open',        'worn',       '#3e6616', '#4c7c1c', 'wide',     'retro',     82],
  HOU: ['retractable', 'artificial', '#137c3d', '#189349', 'checker',  'mega',      73],
  IND: ['retractable', 'artificial', '#12763a', '#178c45', 'stripe',   'twin',      75],
  JAX: ['open',        'natural',    '#1a8a46', '#21a053', 'diagonal', 'mega',      70],
  NSH: ['open',        'natural',    '#177c3e', '#1c9149', 'classic',  'tower',     74],
  DEN: ['open',        'natural',    '#16783c', '#1c8f48', 'checker',  'mega',      88],
  KCM: ['open',        'natural',    '#157339', '#1b8944', 'stripe',   'arch',      90],
  LVA: ['dome',        'natural',    '#188342', '#1f994e', 'wide',     'ribbon360', 76],
  LAB: ['dome',        'artificial', '#137e3e', '#19954b', 'diagonal', 'ribbon360', 72],
  DAL: ['retractable', 'artificial', '#14793c', '#1a9048', 'classic',  'mega',      78],
  NYE: ['open',        'artificial', '#136b36', '#187f40', 'stripe',   'twin',      74],
  PHI: ['open',        'hybrid',     '#16753b', '#1b8b46', 'checker',  'tower',     84],
  WAS: ['open',        'worn',       '#416918', '#4f7f1e', 'stripe',   'retro',     71],
  CHI: ['open',        'worn',       '#385c13', '#467018', 'classic',  'retro',     81],
  DET: ['dome',        'artificial', '#137a3c', '#199148', 'wide',     'twin',      80],
  GBF: ['open',        'hybrid',     '#177239', '#1d8844', 'classic',  'retro',     89],
  MIN: ['dome',        'artificial', '#127338', '#178a44', 'diagonal', 'arch',      83],
  ATL: ['retractable', 'artificial', '#157d3e', '#1b944a', 'checker',  'ribbon360', 74],
  CAR: ['open',        'artificial', '#167f40', '#1c964c', 'stripe',   'twin',      72],
  NOS: ['dome',        'artificial', '#13753a', '#188c46', 'wide',     'arch',      86],
  TBC: ['open',        'natural',    '#1b8c47', '#22a354', 'diagonal', 'tower',     75],
  PHX: ['retractable', 'natural',    '#198543', '#209b50', 'checker',  'arch',      74],
  LAR: ['dome',        'artificial', '#14803f', '#1a984c', 'stripe',   'ribbon360', 73],
  SFM: ['open',        'natural',    '#188442', '#1e9a4e', 'classic',  'mega',      80],
  SEA: ['open',        'hybrid',     '#136f38', '#188543', 'diagonal', 'tower',     91],
  LON: ['open',        'hybrid',     '#14723a', '#198845', 'checker',  'arch',      82],
  BER: ['open',        'natural',    '#156e38', '#1a8444', 'stripe',   'mega',      80],
  PAR: ['retractable', 'hybrid',     '#16783d', '#1b8e48', 'diagonal', 'ribbon360', 79],
  MAD: ['retractable', 'natural',    '#188442', '#1f9c4f', 'classic',  'mega',      81],
  LAG: ['open',        'natural',    '#1a8c46', '#21a453', 'wide',     'tower',     84],
  JNB: ['open',        'natural',    '#177c3e', '#1d924a', 'checker',  'arch',      86],
  TOK: ['dome',        'artificial', '#137c3d', '#189349', 'stripe',   'ribbon360', 85],
  SEL: ['dome',        'artificial', '#12763a', '#178c45', 'diagonal', 'mega',      82],
  SGP: ['retractable', 'artificial', '#157f40', '#1b964c', 'checker',  'ribbon360', 78],
  SAO: ['open',        'natural',    '#198a46', '#20a253', 'stripe',   'arch',      87],
  BUE: ['open',        'natural',    '#167b3e', '#1c914a', 'classic',  'retro',     86],
  BOG: ['open',        'natural',    '#157339', '#1b8944', 'wide',     'tower',     89]
};

function getStadiumSpec(team) {
  if (team.stadiumSpec && team.stadiumSpec.roof) return team.stadiumSpec;
  const raw = STADIUM_SPECS_32[team.id] || ['open', team.turf || 'natural', '#166534', '#15803d', 'stripe', 'mega', 75];
  return { roof: raw[0], turf: raw[1], cEven: raw[2], cOdd: raw[3], mow: raw[4], board: raw[5], htaBase: raw[6] };
}

// v84: 9人制フットボール準拠 26人ロースター構成テンプレート（攻撃13 + 守備11 + ST2 = 26人 / OL控え拡充）
const ROSTER_MAX_SIZE = 26;
const ROSTER_TEMPLATE_25 = [
  ...Array(2).fill('QB'), ...Array(2).fill('RB'),
  ...Array(4).fill('WR'), ...Array(1).fill('TE'), ...Array(4).fill('OL'),
  ...Array(4).fill('DL'), ...Array(3).fill('LB'), ...Array(2).fill('CB'), ...Array(2).fill('S'),
  'K', 'P'
];
const ROSTER_TEMPLATE_53 = ROSTER_TEMPLATE_25;

// 10種の詳細能力定義
const STAT_DEFS = [
  { key: 'spd', label: 'スピード', short: 'SPD' },
  { key: 'acc', label: '加速力',   short: 'ACC' },
  { key: 'pwr', label: 'パワー',   short: 'PWR' },
  { key: 'agi', label: 'アジリティ', short: 'AGI' },
  { key: 'thp', label: 'スロー力', short: 'THP' },
  { key: 'tha', label: 'スロー精度', short: 'THA' },
  { key: 'cth', label: 'キャッチ力', short: 'CTH' },
  { key: 'blk', label: 'ブロック力', short: 'BLK' },
  { key: 'tak', label: 'タックル力', short: 'TAK' },
  { key: 'iq',  label: '戦術IQ',   short: 'IQ'  }
];

// ポジション別OVR重み付け（25人ロースター全ポジション対応）
const POS_WEIGHTS = {
  QB: { thp:0.24, tha:0.28, iq:0.22, spd:0.10, acc:0.08, agi:0.08 },
  RB: { spd:0.24, acc:0.20, agi:0.20, pwr:0.16, cth:0.10, iq:0.10 },
  FB: { blk:0.30, pwr:0.28, spd:0.14, acc:0.12, cth:0.08, iq:0.08 },
  WR: { spd:0.24, acc:0.18, cth:0.26, agi:0.16, iq:0.12, pwr:0.04 },
  TE: { cth:0.22, blk:0.22, pwr:0.18, spd:0.14, acc:0.10, iq:0.14 },
  OL: { blk:0.42, pwr:0.32, iq:0.14, acc:0.06, agi:0.06 },
  DL: { pwr:0.30, tak:0.28, acc:0.16, spd:0.12, iq:0.14 },
  LB: { tak:0.26, pwr:0.18, spd:0.18, acc:0.14, iq:0.16, agi:0.08 },
  CB: { spd:0.26, acc:0.18, agi:0.20, iq:0.16, cth:0.12, tak:0.08 },
  S:  { spd:0.20, acc:0.16, tak:0.20, iq:0.22, cth:0.12, agi:0.10 },
  DB: { spd:0.24, acc:0.18, agi:0.18, iq:0.18, cth:0.12, tak:0.10 },
  K:  { pwr:0.42, tha:0.42, iq:0.16 },
  P:  { pwr:0.45, tha:0.38, iq:0.17 },
  LS: { tha:0.38, blk:0.34, iq:0.28 }
};

function calcOvr(pos, stats) {
  const w = POS_WEIGHTS[pos] || { spd:0.2, pwr:0.2, iq:0.2, acc:0.2, agi:0.2 };
  let sum = 0, wSum = 0;
  Object.keys(w).forEach(k => { sum += (stats[k] || 70) * w[k]; wSum += w[k]; });
  return Math.min(99, Math.max(40, Math.round(sum / (wSum || 1))));
}

// 5段階グレード判定（Legend / Superstar / Pro / Average / Backup）
function calcGrade(ovr, specials) {
  const sp = specials || {};
  const spAvg = ((sp.star||65) + (sp.clutch||65) + (sp.durability||65) + (sp.teamwork||65) + (sp.poise||65)) / 5;
  if (ovr >= 90 || (ovr >= 87 && spAvg >= 84)) return 'Legend';
  if (ovr >= 84 || (ovr >= 82 && spAvg >= 80)) return 'Superstar';
  if (ovr >= 78) return 'Pro';
  if (ovr >= 70) return 'Average';
  return 'Backup';
}

function getGradeCounts(team) {
  const c = { Legend:0, Superstar:0, Pro:0, Average:0, Backup:0 };
  team.roster.forEach(p => { c[p.grade || calcGrade(p.ovr, p.specials)]++; });
  return c;
}

function getPersonalityObj(id) {
  return PERSONALITIES.find(x => x.id === id) || PERSONALITIES[0];
}
function getGrowthCurveObj(id) {
  return GROWTH_CURVES.find(x => x.id === id) || GROWTH_CURVES[1];
}

function cmToFeetInch(cm) {
  const totalIn = Math.round(cm / 2.54);
  return `${Math.floor(totalIn / 12)}'${totalIn % 12}"`;
}
function kgToLbs(kg) { return Math.round(kg * 2.20462); }


// =========================================================================
// 3. 32チーム初期データ生成（年齢・ドラフト・身長・体重・出身地・10種能力）
// =========================================================================
const TEAM_SEEDS = [
  // ===== AGC (20 teams: 4 Divisions x 5) =====
  // AGC America East (5)
  ['AGC','America East','Buffalo','Blizzards','BUF','#00338D','#C60C30','snowflake','Frostbite Field',false,'cold','artificial','city','NA','🇺🇸'],
  ['AGC','America East','Miami','Tropics','MIA','#008E97','#FC4C02','palm','Suncoast Park',false,'warm','natural','beach','NA','🇺🇸'],
  ['AGC','America East','Boston','Minutemen','BOS','#002244','#C60C30','tricorn','Harbor Bowl',false,'cold','artificial','beach','NA','🇺🇸'],
  ['AGC','America East','New York','Titans','NYT','#125740','#FFFFFF','spartan','Metro Meadow',false,'windy','artificial','city','NA','🇺🇸'],
  ['AGC','America East','Baltimore','Nighthawks','BAL','#241773','#9E7C0C','hawk','Chesapeake Arena',false,'mild','natural','city','NA','🇺🇸'],
  // AGC America Central (5)
  ['AGC','America Central','Pittsburgh','Foundry','PIT','#101820','#FFB612','molten','Three Rivers Bowl',false,'cold','worn','city','NA','🇺🇸'],
  ['AGC','America Central','Cincinnati','Tigers','CIN','#FB4F14','#000000','tiger','Riverfront Yard',false,'cold','artificial','city','NA','🇺🇸'],
  ['AGC','America Central','Houston','Rockets','HOU','#03202F','#A71930','rocket','Space City Dome',true,'dome','artificial','dome','NA','🇺🇸'],
  ['AGC','America Central','Indianapolis','Racers','IND','#002C5F','#A2AAAD','checkered','Midwest Dome',true,'dome','artificial','dome','NA','🇺🇸'],
  ['AGC','America Central','Nashville','Oilers','NSH','#0C2340','#4B92DB','derrick','Music City Field',false,'mild','natural','city','NA','🇺🇸'],
  // AGC Atlantic & Africa (5 - NA 2 + AF 3)
  ['AGC','Atlantic & Africa','Denver','Peaks','DEN','#FB4F14','#002244','mountain','Mile High Ridge',false,'highland','natural','mountain','NA','🇺🇸'],
  ['AGC','Atlantic & Africa','Kansas City','Monarchs','KCM','#E31837','#FFB81C','crown','Heartland Bowl',false,'cold','natural','city','NA','🇺🇸'],
  ['AGC','Atlantic & Africa','Lagos','Lions','LAG','#15803D','#FACC15','panther','Eko Thunder Arena',false,'warm','natural','beach','AF','🇳🇬'],
  ['AGC','Atlantic & Africa','Johannesburg','Gold','JNB','#0F172A','#EAB308','pickaxe','Highveld Fortress',false,'highland','natural','mountain','AF','🇿🇦'],
  ['AGC','Atlantic & Africa','Cairo','Pharaohs','CAI','#92400E','#FACC15','crown','Nile Pyramid Dome',true,'dome','artificial','dome','AF','🇪🇬'],
  // AGC Europe (5 - EU 5)
  ['AGC','Europe','London','Royals','LON','#1E3A8A','#FACC15','crown','Thames Crown Arena',false,'rainy','hybrid','city','EU','🇬🇧'],
  ['AGC','Europe','Berlin','Ironclads','BER','#18181B','#EF4444','anvil','Brandenburg Bowl',false,'cold','natural','city','EU','🇩🇪'],
  ['AGC','Europe','Paris','Chevaliers','PAR','#1D4ED8','#F8FAFC','fleur','Stade Lumiere',false,'mild','hybrid','city','EU','🇫🇷'],
  ['AGC','Europe','Madrid','Matadors','MAD','#B91C1C','#FACC15','outlaw_star','Sol Real Stadium',false,'warm','natural','city','EU','🇪🇸'],
  ['AGC','Europe','Milan','Gladiators','MIL','#7F1D1D','#E5E7EB','spartan','Lombardy Arena',false,'mild','hybrid','city','EU','🇮🇹'],

  // ===== NGC (20 teams: 4 Divisions x 5) =====
  // NGC America North (5)
  ['NGC','America North','Dallas','Outlaws','DAL','#041E42','#869397','outlaw_star','Lone Star Dome',true,'dome','artificial','dome','NA','🇺🇸'],
  ['NGC','America North','New York','Empire','NYE','#0B2265','#A71930','skyline','Empire Turf',false,'windy','artificial','city','NA','🇺🇸'],
  ['NGC','America North','Philadelphia','Talons','PHI','#004C54','#A5ACAF','talon','Liberty Field',false,'cold','natural','city','NA','🇺🇸'],
  ['NGC','America North','Chicago','Grizzlies','CHI','#0B162A','#C83803','bear','Windy City Field',false,'windy','worn','beach','NA','🇺🇸'],
  ['NGC','America North','Detroit','Motors','DET','#0076B6','#B0B7BC','gear','Motor City Dome',true,'dome','artificial','dome','NA','🇺🇸'],
  // NGC America West (5)
  ['NGC','America West','Green Bay','Frost','GBF','#203731','#FFB612','ice_claw','Tundra Bowl',false,'cold','natural','mountain','NA','🇺🇸'],
  ['NGC','America West','Minnesota','Norsemen','MIN','#4F2683','#FFC62F','viking','North Star Dome',true,'dome','artificial','dome','NA','🇺🇸'],
  ['NGC','America West','Los Angeles','Bighorns','LAR','#003594','#FFA300','ram','Hollywood Dome',true,'dome','artificial','dome','NA','🇺🇸'],
  ['NGC','America West','San Francisco','Miners','SFM','#AA0000','#B3995D','pickaxe','Golden Bay Field',false,'mild','natural','beach','NA','🇺🇸'],
  ['NGC','America West','Seattle','Ospreys','SEA','#002244','#69BE28','osprey','Emerald Rain Field',false,'rainy','artificial','mountain','NA','🇺🇸'],
  // NGC Asia & Pacific (5 - NA 1 + AS 4)
  ['NGC','Asia & Pacific','Atlanta','Condors','ATL','#A71930','#111827','condor','Peach Dome',true,'dome','artificial','dome','NA','🇺🇸'],
  ['NGC','Asia & Pacific','Tokyo','Samurai','TOK','#991B1B','#F8FAFC','spartan','Tokyo Rising Dome',true,'dome','artificial','dome','AS','🇯🇵'],
  ['NGC','Asia & Pacific','Seoul','Dragons','SEL','#0369A1','#F59E0B','tiger','Han River Dome',true,'dome','artificial','dome','AS','🇰🇷'],
  ['NGC','Asia & Pacific','Singapore','Vipers','SGP','#0F766E','#FACC15','bolt','Marina Bay Arena',false,'warm','artificial','beach','AS','🇸🇬'],
  ['NGC','Asia & Pacific','Bangkok','Garudas','BKK','#7C2D12','#F59E0B','hawk','Chao Phraya Dome',true,'dome','artificial','dome','AS','🇹🇭'],
  // NGC South America & Gulf (5 - NA 1 + SA 4)
  ['NGC','South America & Gulf','New Orleans','Jazzmen','NOS','#101820','#D3BC8D','fleur','Bayou Superdome',true,'dome','artificial','dome','NA','🇺🇸'],
  ['NGC','South America & Gulf','Sao Paulo','Jaguars','SAO','#16A34A','#FACC15','panther','Paulista Bowl',false,'warm','natural','city','SA','🇧🇷'],
  ['NGC','South America & Gulf','Buenos Aires','Condors','BUE','#0284C7','#FFFFFF','condor','Rio Plata Field',false,'mild','natural','beach','SA','🇦🇷'],
  ['NGC','South America & Gulf','Bogota','Highlanders','BOG','#CA8A04','#1E3A8A','mountain','Andes Peak Stadium',false,'highland','natural','mountain','SA','🇨🇴'],
  ['NGC','South America & Gulf','Santiago','Pumas','SCL','#1E3A8A','#EF4444','panther','Andes Condor Bowl',false,'highland','natural','mountain','SA','🇨🇱']
];

// =========================================================================
// 3.1 選手出身国（米国30% / 他大陸70%）＆ 戦力均衡型の大陸別能力傾向
// =========================================================================
const PLAYER_ORIGINS = {
  NA: [ ['USA','🇺🇸','NA'], ['Canada','🇨🇦','NA'], ['Mexico','🇲🇽','NA'] ],
  EU: [ ['UK','🇬🇧','EU'], ['Germany','🇩🇪','EU'], ['France','🇫🇷','EU'], ['Spain','🇪🇸','EU'], ['Italy','🇮🇹','EU'], ['Sweden','🇸🇪','EU'] ],
  AF: [ ['Nigeria','🇳🇬','AF'], ['South Africa','🇿🇦','AF'], ['Egypt','🇪🇬','AF'], ['Ghana','🇬🇭','AF'], ['Kenya','🇰🇪','AF'], ['Senegal','🇸🇳','AF'] ],
  AS: [ ['Japan','🇯🇵','AS'], ['South Korea','🇰🇷','AS'], ['Singapore','🇸🇬','AS'], ['Thailand','🇹🇭','AS'], ['Australia','🇦🇺','AS'], ['Philippines','🇵🇭','AS'] ],
  SA: [ ['Brazil','🇧🇷','SA'], ['Argentina','🇦🇷','SA'], ['Colombia','🇨🇴','SA'], ['Chile','🇨🇱','SA'], ['Uruguay','🇺🇾','SA'] ]
};

// 大陸別能力傾向（長所と短所をトレードオフ設計し、OVR再正規化で戦力差ゼロを実現）
const REGION_STAT_PROFILES = {
  NA: { label:'🇺🇸 北米 (万能型)',         deltas:{ thp:1, blk:1, agi:-1, cth:-1 } },
  EU: { label:'🇪🇺 欧州 (パワー＆規律型)', deltas:{ pwr:3, blk:3, iq:2, spd:-3, agi:-3, acc:-2 } },
  AF: { label:'🌍 アフリカ (爆発スピード)', deltas:{ spd:4, acc:4, iq:-3, tha:-3, blk:-2 } },
  AS: { label:'🌏 アジア (戦術IQ＆精密)',   deltas:{ iq:4, tha:3, cth:2, pwr:-4, blk:-3, tak:-2 } },
  SA: { label:'🌎 南米 (技巧＆アジリティ)', deltas:{ agi:4, cth:3, acc:2, pwr:-4, tak:-3, blk:-2 } }
};

function pickPlayerOrigin(seed) {
  const r = seededRand(seed + 713.7);
  let reg = 'NA';
  // 米国30%、その他大陸・地域70%を均等配分
  if (r < 0.30) {
    return { country:'USA', flag:'🇺🇸', region:'NA' };
  } else if (r < 0.48) reg = 'EU';
  else if (r < 0.65) reg = 'AF';
  else if (r < 0.83) reg = 'AS';
  else reg = 'SA';
  const list = PLAYER_ORIGINS[reg];
  const pick = list[Math.floor(seededRand(seed + 919.3) * list.length)];
  return { country: pick[0], flag: pick[1], region: pick[2] };
}

function applyRegionTendencyBalanced(stats, pos, region) {
  const prof = REGION_STAT_PROFILES[region];
  if (!prof || !prof.deltas) return stats;
  const beforeOvr = calcOvr(pos, stats);
  Object.keys(prof.deltas).forEach(k => {
    if (typeof stats[k] === 'number') {
      stats[k] = Math.min(99, Math.max(40, stats[k] + prof.deltas[k]));
    }
  });
  // OVRが元の期待値と一致するよう微調整し、全大陸間でチーム力差が出ないように完全均衡化
  const afterOvr = calcOvr(pos, stats);
  const diff = beforeOvr - afterOvr;
  if (diff !== 0) {
    Object.keys(stats).forEach(k => {
      stats[k] = Math.min(99, Math.max(40, stats[k] + diff));
    });
  }
  return stats;
}


// ========= 全24カ国・5大陸対応 リアル国際ネーム辞書 =========
const REGIONAL_NAME_DICT = {
  USA:           { f:['Alex','Marcus','Trevor','Derrick','Caleb','Justin','Tyler','Brandon','Devon','Jared','Jalen','Brock','Lamar','Patrick','Josh','Dak','Jordan','Bryce','Cooper','Miles','Trey','Malik','Dylan','Logan'], l:['Vance','Sterling','Hawkins','Mercer','Boone','Keller','Tate','Cross','Sutton','Hollis','Grayson','Callahan','Thornton','Benson','Dalton','McCoy','Simmons','Fletcher','Wade','Porter','Dixon','Reed','Hayes','Brooks'] },
  Canada:        { f:['Liam','Noah','Ethan','Owen','Lucas','Nathan','Chuba','Chase','Connor','Olivier','Mathieu','Alexandre'], l:['Tremblay','Gagnon','Roy','Bouchard','MacLeod','Campbell','Fraser','Stewart','Morrison','Boucher','Lavoie','Beaulieu'] },
  Mexico:        { f:['Diego','Mateo','Santiago','Carlos','Luis','Miguel','Javier','Alejandro','Emilio','Andres'], l:['Hernandez','Garcia','Martinez','Lopez','Gonzalez','Ramirez','Torres','Vargas','Castillo','Morales','Reyes','Mendoza'] },
  UK:            { f:['Harry','Oliver','Jack','George','Charlie','Alfie','Callum','Efe','Louis','Jamie','Declan','Kieran'], l:['Smith','Davies','Taylor','Wilson','Evans','Thomas','Roberts','Walker','Wright','Thompson','Hughes','Edwards','Bennett'] },
  Germany:       { f:['Lukas','Leon','Jonas','Felix','Maximilian','Paul','Jakob','Moritz','Sebastian','Tobias','Niklas','Florian'], l:['Muller','Schmidt','Schneider','Fischer','Weber','Meyer','Wagner','Becker','Hoffmann','Schafer','Bauer','Richter'] },
  France:        { f:['Lucas','Hugo','Theo','Leo','Gabriel','Raphael','Antoine','Julien','Maxime','Romain','Mathis','Bastien'], l:['Martin','Bernard','Dubois','Thomas','Robert','Richard','Petit','Durand','Leroy','Moreau','Simon','Laurent'] },
  Spain:         { f:['Hugo','Mateo','Martin','Lucas','Pablo','Alejandro','Alvaro','Adrian','Daniel','Sergio','Marcos','Iker'], l:['Garcia','Rodriguez','Gonzalez','Fernandez','Lopez','Sanchez','Perez','Gomez','Ruiz','Diaz','Navarro','Romero'] },
  Italy:         { f:['Leonardo','Francesco','Alessandro','Lorenzo','Mattia','Andrea','Gabriele','Riccardo','Matteo','Marco','Luca'], l:['Rossi','Russo','Ferrari','Esposito','Bianchi','Romano','Colombo','Ricci','Marino','Greco','Conti','De Luca'] },
  Sweden:        { f:['William','Liam','Noah','Hugo','Oliver','Elias','Oscar','Viktor','Filip','Emil','Axel','Gustav'], l:['Andersson','Johansson','Karlsson','Nilsson','Eriksson','Larsson','Olsson','Persson','Svensson','Lindberg','Lindqvist'] },
  Nigeria:       { f:['Chidi','Emeka','Tunde','Babatunde','Kelechi','Oluwaseun','Ibrahim','Adebayo','Chukwuemeka','Nnamdi','Femi','Seyi'], l:['Okafor','Adeyemi','Balogun','Eze','Nwosu','Okonkwo','Iheanacho','Ogunleye','Akinola','Chukwu','Osei','Bello'] },
  'South Africa':{ f:['Siya','Thabo','Sipho','Pieter','Lukas','Kagiso','Bongani','Johan','Willem','Tshepo','Ruan','Mpho'], l:['Van der Merwe','Botha','Ndlovu','Dlamini','Khumalo','Pretorius','Mokoena','Sithole','Du Plessis','Nkosi','Meyer'] },
  Ghana:         { f:['Kwame','Kofi','Yaw','Kojo','Kwesi','Nana','Mensah','Samuel','Emmanuel','Isaac','Gideon'], l:['Mensah','Osei','Boateng','Appiah','Asante','Owusu','Adjei','Tetteh','Antwi','Amoah','Gyasi'] },
  Kenya:         { f:['Brian','Kevin','Dennis','Victor','Collins','Samuel','Joseph','David','Kipchoge','Wanjala'], l:['Otieno','Kamau','Ochieng','Mwangi','Njoroge','Wanjiku','Kibet','Mutua','Kiprop','Omondi'] },
  Senegal:       { f:['Mamadou','Ibrahima','Ousmane','Moussa','Cheikh','Abdoulaye','Sadio','Idrissa','Kalidou','Ismaila'], l:['Diallo','Ndiaye','Ba','Diop','Fall','Sy','Faye','Sarr','Gueye','Mane','Koulibaly'] },
  Japan:         { f:['Ren','Haruto','Sota','Yuto','Riku','Kaito','Daiki','Takumi','Shota','Kenji','Yuki','Hayato','Ryota','Tsubasa','Kazuki'], l:['Sato','Suzuki','Takahashi','Tanaka','Watanabe','Ito','Yamamoto','Nakamura','Kobayashi','Kato','Yoshida','Yamada','Sasaki','Matsumoto'] },
  'South Korea': { f:['Min-Jun','Seo-Jun','Do-Yun','Ye-Jun','Ji-Ho','Hyun-Woo','Joon-Ho','Tae-Hyun','Sung-Min','Ji-Hoon','Dong-Hyun'], l:['Kim','Lee','Park','Choi','Jung','Kang','Cho','Yoon','Jang','Lim','Han','Shin'] },
  Singapore:     { f:['Wei Ming','Jun Jie','Marcus','Ryan','Ethan','Kai Wen','Arjun','Hafiz','Daniel','Zhi Hao'], l:['Tan','Lim','Lee','Ng','Ong','Wong','Goh','Chua','Chan','Koh','Teo','Ang'] },
  Australia:     { f:['Jack','Lachlan','Liam','Cooper','Mitchell','Jordan','Riley','Brodie','Callum','Hamish','Toby'], l:['Smith','Jones','Williams','Brown','Wilson','Taylor','Anderson','Campbell','Kelly','OConnor','Murphy'] },
  Philippines:   { f:['Gabriel','Rafael','Miguel','Joshua','Daniel','Angelo','Paolo','Marco','Nathaniel','Lorenzo'], l:['Santos','Reyes','Cruz','Bautista','Ocampo','Garcia','Mendoza','Torres','Ramos','Villanueva'] },
  Brazil:        { f:['Gabriel','Lucas','Matheus','Pedro','Rafael','Bruno','Felipe','Thiago','Vinicius','Caio','Gustavo','Leonardo'], l:['Silva','Santos','Oliveira','Souza','Rodrigues','Ferreira','Alves','Pereira','Lima','Gomes','Costa','Ribeiro'] },
  Argentina:     { f:['Mateo','Bautista','Juan','Santiago','Nicolas','Tomas','Franco','Lautaro','Julian','Agustin','Facundo'], l:['Gonzalez','Rodriguez','Gomez','Fernandez','Lopez','Diaz','Martinez','Perez','Romero','Sosa','Alvarez','Ruiz'] },
  Colombia:      { f:['Santiago','Mateo','Sebastian','Samuel','Alejandro','Daniel','Camilo','Andres','Felipe','Esteban'], l:['Rodriguez','Martinez','Garcia','Gomez','Lopez','Gonzalez','Hernandez','Sanchez','Ramirez','Torres','Diaz'] },
  Chile:         { f:['Mateo','Agustin','Santiago','Lucas','Benjamin','Tomas','Vicente','Matias','Joaquin','Cristobal'], l:['Gonzalez','Munoz','Rojas','Diaz','Perez','Soto','Contreras','Silva','Martinez','Sepulveda'] },
  Uruguay:       { f:['Mateo','Santiago','Facundo','Federico','Rodrigo','Nicolas','Ignacio','Joaquin','Lucas','Emiliano'], l:['Rodriguez','Gonzalez','Martinez','Fernandez','Perez','Silva','Garcia','Lopez','Pereira','Suarez'] }
};

const REGIONAL_HOMETOWNS = {
  USA:['Austin, TX','Miami, FL','Atlanta, GA','Los Angeles, CA','Columbus, OH','Dallas, TX','Chicago, IL','Seattle, WA','Denver, CO'],
  Canada:['Toronto, ON','Vancouver, BC','Montreal, QC','Calgary, AB'],
  Mexico:['Mexico City, MX','Monterrey, MX','Guadalajara, MX'],
  UK:['London, UK','Manchester, UK','Birmingham, UK','Edinburgh, UK'],
  Germany:['Berlin, DE','Munich, DE','Hamburg, DE','Frankfurt, DE'],
  France:['Paris, FR','Lyon, FR','Marseille, FR','Bordeaux, FR'],
  Spain:['Madrid, ES','Barcelona, ES','Valencia, ES','Seville, ES'],
  Italy:['Milan, IT','Rome, IT','Turin, IT','Naples, IT'],
  Sweden:['Stockholm, SE','Gothenburg, SE','Malmo, SE'],
  Nigeria:['Lagos, NG','Abuja, NG','Port Harcourt, NG'],
  'South Africa':['Johannesburg, ZA','Cape Town, ZA','Pretoria, ZA'],
  Ghana:['Accra, GH','Kumasi, GH'], Kenya:['Nairobi, KE','Mombasa, KE'], Senegal:['Dakar, SN'],
  Japan:['Tokyo, JP','Osaka, JP','Yokohama, JP','Fukuoka, JP','Sapporo, JP'],
  'South Korea':['Seoul, KR','Busan, KR','Incheon, KR'],
  Singapore:['Singapore, SG'], Australia:['Sydney, AU','Melbourne, AU','Brisbane, AU'], Philippines:['Manila, PH','Cebu, PH'],
  Brazil:['Sao Paulo, BR','Rio de Janeiro, BR','Belo Horizonte, BR'],
  Argentina:['Buenos Aires, AR','Cordoba, AR','Rosario, AR'],
  Colombia:['Bogota, CO','Medellin, CO','Cali, CO'],
  Chile:['Santiago, CL','Valparaiso, CL'], Uruguay:['Montevideo, UY']
};

function generateRegionalName(country, region, seed) {
  const dict = REGIONAL_NAME_DICT[country] || REGIONAL_NAME_DICT[region === 'EU' ? 'UK' : (region === 'AF' ? 'Nigeria' : (region === 'AS' ? 'Japan' : (region === 'SA' ? 'Brazil' : 'USA')))];
  const fn = dict.f[Math.floor(seededRand(seed + 131.7) * dict.f.length)];
  const ln = dict.l[Math.floor(seededRand(seed + 197.3) * dict.l.length)];
  return { first: fn, last: ln, full: `${fn} ${ln}` };
}

function generateRegionalHometown(country, seed) {
  const list = REGIONAL_HOMETOWNS[country] || REGIONAL_HOMETOWNS.USA;
  return list[Math.floor(seededRand(seed + 251.1) * list.length)];
}

const FIRST_NAMES = ['Alex','Marcus','Trevor','Derrick','Liam','Noah','Caleb','Justin','Tyler','Brandon','Devon','Jared','Kyler','Tua','Jalen','Brock','Lamar','Patrick','Josh','Joe','Dak','Kirk','Jordan','Bryce','C.J.','Anthony','Sam','Geno','Russell','Aaron','Cooper','JaMarr'];
const LAST_NAMES = ['Vance','Sterling','Hawkins','Mercer','Boone','Keller','Tate','Bramwell','Cross','Sutton','Hollis','Pryor','Grayson','Callahan','Vega','Thornton','Kowalski','Benson','Hargrove','Dalton','McCoy','Reyes','Bauer','Simmons','Cole','Fletcher','Wade','Porter','Nash','Dixon','Reed','Hayes'];
const HOMETOWNS = ['Austin, TX','Miami, FL','Atlanta, GA','Los Angeles, CA','Columbus, OH','Baton Rouge, LA','Birmingham, AL','Dallas, TX','Tampa, FL','Charlotte, NC','Pittsburgh, PA','Chicago, IL','Seattle, WA','Phoenix, AZ','Nashville, TN','Denver, CO','Orlando, FL','Houston, TX','Newark, NJ','Detroit, MI','San Diego, CA','New Orleans, LA','Indianapolis, IN','St. Louis, MO'];
const SKIN_TONES = { fair:'#f5cfa8', light:'#e6b48a', medium:'#c68b59', tan:'#9c6239', deep:'#6b3e26' };
const HAIR_COLORS = {
  black:'#18181b', brown:'#4a2c16', blonde:'#d4a64a', red:'#9a3412', gray:'#94a3b8',
  white:'#f8fafc', yellow:'#facc15', lime:'#84cc16'
};
const SKIN_KEYS = Object.keys(SKIN_TONES);
const HAIR_STYLES = ['short','buzz','afro','long','mohawk','bald'];
const HAIR_COLOR_KEYS = ['black','brown','blonde','red','gray'];
const BEARD_STYLES = ['none','stubble','mustache','goatee','full'];

function seededRand(seed) { const x = Math.sin(seed) * 10000; return x - Math.floor(x); }

function generateStatsForPos(pos, tier, seed) {
  const r = (o) => seededRand(seed + o * 19.7);
  const cl = (v) => Math.min(99, Math.max(40, Math.round(v)));
  const b = (offset, spread = 12) => cl(tier + offset + (r(offset + 31) - 0.5) * spread);

  if (pos === 'QB') return { spd:b(-5,16), acc:b(-2,14), pwr:b(-6,14), agi:b(-2,14), thp:b(4,12), tha:b(4,12), cth:cl(44+r(7)*16), blk:cl(40+r(8)*14), tak:cl(40+r(9)*14), iq:b(5,12) };
  if (pos === 'RB') return { spd:b(4,12), acc:b(5,12), pwr:b(1,14), agi:b(4,12), thp:cl(46+r(5)*14), tha:cl(44+r(6)*14), cth:b(-2,14), blk:b(-6,14), tak:cl(45+r(9)*14), iq:b(0,12) };
  if (pos === 'FB') return { spd:b(-3,12), acc:b(-1,12), pwr:b(6,12), agi:b(-4,12), thp:42, tha:42, cth:b(-4,14), blk:b(7,12), tak:cl(50+r(9)*14), iq:b(2,12) };
  if (pos === 'WR') return { spd:b(5,12), acc:b(5,12), pwr:b(-10,14), agi:b(4,12), thp:cl(44+r(5)*14), tha:cl(42+r(6)*14), cth:b(5,12), blk:b(-12,14), tak:cl(42+r(9)*14), iq:b(1,12) };
  if (pos === 'TE') return { spd:b(-2,12), acc:b(-2,12), pwr:b(4,12), agi:b(-4,12), thp:44, tha:44, cth:b(3,12), blk:b(3,12), tak:cl(48+r(9)*14), iq:b(2,12) };
  if (pos === 'OL') return { spd:cl(54+r(1)*14), acc:cl(60+r(2)*14), pwr:b(6,12), agi:cl(56+r(4)*14), thp:40, tha:40, cth:42, blk:b(6,12), tak:cl(46+r(9)*12), iq:b(3,12) };
  if (pos === 'DL') return { spd:b(-5,14), acc:b(2,12), pwr:b(6,12), agi:b(-4,12), thp:40, tha:40, cth:45, blk:cl(50+r(8)*12), tak:b(5,12), iq:b(2,12) };
  if (pos === 'LB') return { spd:b(1,12), acc:b(2,12), pwr:b(3,12), agi:b(1,12), thp:42, tha:42, cth:b(-8,14), blk:cl(48+r(8)*12), tak:b(5,12), iq:b(3,12) };
  if (pos === 'CB' || pos === 'DB') return { spd:b(5,12), acc:b(5,12), pwr:b(-10,14), agi:b(5,12), thp:42, tha:42, cth:b(0,14), blk:42, tak:b(-3,14), iq:b(3,12) };
  if (pos === 'S')  return { spd:b(3,12), acc:b(3,12), pwr:b(-2,14), agi:b(2,12), thp:42, tha:42, cth:b(-2,14), blk:45, tak:b(4,12), iq:b(5,12) };
  if (pos === 'LS') return { spd:cl(58+r(1)*12), acc:cl(60+r(2)*12), pwr:b(2,12), agi:cl(58+r(4)*12), thp:cl(60+r(5)*12), tha:b(5,12), cth:50, blk:b(4,12), tak:52, iq:b(4,12) };
  return { spd:cl(58+r(1)*14), acc:cl(60+r(2)*14), pwr:b(5,12), agi:cl(58+r(4)*14), thp:cl(56+r(5)*14), tha:b(5,12), cth:48, blk:40, tak:42, iq:b(3,12) };
}

function generateSpecialsForTier(tier, seed) {
  const cl = (v) => Math.min(99, Math.max(40, Math.round(v)));
  const mk = (o, bias = 0) => cl(tier + bias + (seededRand(seed + o * 23.3) - 0.5) * 18);
  return {
    star:       mk(1, tier >= 84 ? 4 : -4),
    clutch:     mk(2, 0),
    durability: mk(3, 4),
    teamwork:   mk(4, 2),
    poise:      mk(5, 0)
  };
}

function generateBodyProfile(pos, seed) {
  const r1 = seededRand(seed + 41), r2 = seededRand(seed + 73);
  const ranges = {
    QB:[186,198,94,108], RB:[174,186,90,106], FB:[180,190,106,118], WR:[178,194,82,98], TE:[191,201,110,122],
    OL:[193,204,136,154], DL:[188,200,122,145], LB:[184,195,104,116], CB:[176,188,82,93], S:[180,192,90,102],
    DB:[177,189,84,96], K:[178,190,84,98], P:[182,195,88,102], LS:[186,196,105,116]
  };
  const [hMin,hMax,wMin,wMax] = ranges[pos] || [182,192,92,105];
  return {
    heightCm: Math.round(hMin + r1 * (hMax - hMin)),
    weightKg: Math.round(wMin + r2 * (wMax - wMin))
  };
}

function generateDraftString(ovr, seed) {
  const r = seededRand(seed + 99);
  if (ovr >= 85) {
    const pick = 1 + Math.floor(r * 24);
    return `1巡 ${pick}位`;
  }
  if (ovr >= 78) {
    const rd = 1 + Math.floor(r * 3);
    const pick = (rd - 1) * 36 + 1 + Math.floor(seededRand(seed + 107) * 36);
    return `${rd}巡 ${pick}位`;
  }
  if (r < 0.25) return 'ドラフト外 (UDFA)';
  const rd = 3 + Math.floor(r * 5);
  const pick = (rd - 1) * 32 + 1 + Math.floor(seededRand(seed + 113) * 32);
  return `${rd}巡 ${pick}位`;
}

function assignJerseyNum(pos, usedSet, seed) {
  const ranges = {
    QB:[1,19], RB:[20,39], FB:[40,49], WR:[10,19,80,89], TE:[80,89],
    OL:[60,79], DL:[90,99,50,59], LB:[50,59,40,49], CB:[20,39], S:[20,49],
    K:[1,19], P:[1,19], LS:[45,59]
  };
  const rg = ranges[pos] || [1,99];
  for (let t = 0; t < 40; t++) {
    const n = rg[0] + Math.floor(seededRand(seed + t * 13.1) * (rg[1] - rg[0] + 1));
    if (!usedSet.has(n)) { usedSet.add(n); return n; }
  }
  for (let n = 1; n <= 99; n++) { if (!usedSet.has(n)) { usedSet.add(n); return n; } }
  return 99;
}

function generateInitialTeams() {
  const firstPool = [...FIRST_NAMES, 'Dylan','Ethan','Mason','Logan','Aiden','Owen','Carter','Wyatt','Luke','Isaac','Gavin','Chase','Cole','Miles','Trey','Zack','Kobe','Malik','Desmond','Rashad'];
  const lastPool  = [...LAST_NAMES, 'Brooks','Bennett','Gray','James','Watson','Kelly','Sanders','Price','Wood','Barnes','Ross','Henderson','Coleman','Jenkins','Perry','Powell','Long','Patterson','Hughes','Flores'];

  return TEAM_SEEDS.map((s, idx) => {
    const [conf, div, city, name, abbr, color1, color2, emblem, stadium, isDome, climate, turf, scenery, tRegion, tFlag] = s;
    // チームごとに優秀選手枠（25人ロースター向け: Legend 0〜1, Superstar 1〜3, Pro 4〜6）
    const legSlots = Math.floor(seededRand(idx * 41 + 7) * 2);       // 0, 1
    const ssSlots  = 1 + Math.floor(seededRand(idx * 53 + 11) * 3);  // 1, 2, 3
    const proSlots = 4 + Math.floor(seededRand(idx * 67 + 13) * 3);  // 4, 5, 6

    // 25人スロットを重要ポジション優先でグレード配分（9人制スターターに上位グレードが自然に入る）
    const starterPriority = [0, 2, 4, 5, 8, 9, 12, 13, 16, 19, 21, 6, 10, 14, 17, 20, 22];
    const slotTiers = new Array(ROSTER_TEMPLATE_25.length).fill('Backup');
    let ptr = 0;
    const fillGrade = (cnt, gName) => {
      for (let k = 0; k < cnt && ptr < ROSTER_TEMPLATE_25.length; k++) {
        const posIdx = starterPriority[ptr] !== undefined ? starterPriority[ptr] : ptr;
        slotTiers[posIdx] = gName;
        ptr++;
      }
    };
    fillGrade(legSlots, 'Legend');
    fillGrade(ssSlots, 'Superstar');
    fillGrade(proSlots, 'Pro');
    for (let i = 0; i < ROSTER_TEMPLATE_25.length; i++) {
      if (slotTiers[i] === 'Backup' && seededRand(idx * 101 + i * 7) < 0.55) slotTiers[i] = 'Average';
    }

    const usedNums = new Set();
    const roster = ROSTER_TEMPLATE_25.map((pos, pIdx) => {
      const seed = idx * 1009 + pIdx * 53 + 17;
      const targetG = slotTiers[pIdx];
      const tierMap = { Legend: 91, Superstar: 85, Pro: 79, Average: 73, Backup: 64 };
      const baseTier = tierMap[targetG];

      const origin = pickPlayerOrigin(seed);
      const stats = applyRegionTendencyBalanced(generateStatsForPos(pos, baseTier, seed), pos, origin.region);
      const specials = generateSpecialsForTier(baseTier, seed + 5);
      // グレードが目標範囲に収まるよう微調整
      let ovr = calcOvr(pos, stats);
      const minOvr = { Legend:90, Superstar:84, Pro:78, Average:70, Backup:56 }[targetG];
      const maxOvr = { Legend:97, Superstar:89, Pro:83, Average:77, Backup:69 }[targetG];
      if (ovr < minOvr || ovr > maxOvr) {
        const delta = ovr < minOvr ? (minOvr - ovr) : (maxOvr - ovr);
        Object.keys(stats).forEach(k => { stats[k] = Math.min(99, Math.max(40, stats[k] + delta)); });
        ovr = calcOvr(pos, stats);
      }
      const grade = calcGrade(ovr, specials);
      const body = generateBodyProfile(pos, seed);
      const age = targetG === 'Legend'
        ? (26 + Math.floor(seededRand(seed + 13) * 7))
        : (21 + Math.floor(seededRand(seed + 13) * 12));
      const draft = generateDraftString(ovr, seed);
      const hometown = generateRegionalHometown(origin.country, seed);
      const regName = generateRegionalName(origin.country, origin.region, seed);
      const fn = regName.first, ln = regName.last;
      const num = assignJerseyNum(pos, usedNums, seed);
      const appearance = generateRegionalAppearance(origin.region, origin.country, pos, seed);

      const growthCurve = GROWTH_CURVES[(idx * 3 + pIdx * 5) % GROWTH_CURVES.length].id;
      const personality = PERSONALITIES[(idx * 7 + pIdx * 3) % PERSONALITIES.length].id;

      const weatherRes = generateWeatherRes(climate, seed + 29, false);
      const pObj = {
        id: `${abbr}_${pos}_${pIdx}`, pos, num, name: `${fn} ${ln}`,
        age, draft, heightCm: body.heightCm, weightKg: body.weightKg, hometown,
        country: origin.country, flag: origin.flag, region: origin.region,
        stats, specials, ovr, grade, growthCurve, personality,
        weatherRes, injuredWeeks: 0, injuryStatus: 'healthy', contractYears: 1 + ((idx + pIdx) % 4), appearance
      };
      pObj.salary = calcPlayerSalary(pObj);
      return pObj;
    });

    // ポジションごとにOVR順（スターターが先頭になるよう）ソートしつつテンプレート順を保持
    const posOrder = ['QB','RB','FB','WR','TE','OL','DL','LB','CB','S','K','P','LS'];
    roster.sort((a, b) => {
      const dp = posOrder.indexOf(a.pos) - posOrder.indexOf(b.pos);
      return dp !== 0 ? dp : (b.ovr - a.ovr);
    });

    const coachCountryMap = { TOK:'Japan', SEL:'South Korea', SGP:'Singapore', LON:'UK', BER:'Germany', PAR:'France', MAD:'Spain', LAG:'Nigeria', JNB:'South Africa', SAO:'Brazil', BUE:'Argentina', BOG:'Colombia' };
    const cCountry = coachCountryMap[abbr] || 'USA';
    const cNameObj = generateRegionalName(cCountry, tRegion || 'NA', idx * 313 + 77);
    const coach = {
      name: `Coach ${cNameObj.last}`,
      country: cCountry,
      appearance: generateRegionalAppearance(tRegion || 'NA', cCountry, 'QB', idx * 313 + 91),
      trait: HC_TRAITS[idx % HC_TRAITS.length].id,
      offStyle: ['balanced','pass_heavy','run_heavy'][idx % 3],
      defStyle: ['balanced','blitz','coverage','runstop'][idx % 4],
      iq: Math.min(99, Math.max(66, 76 + Math.round((seededRand(idx * 29) - 0.5) * 18)))
    };
    const stRaw = STADIUM_SPECS_32[abbr] || [isDome?'dome':'open', turf, '#166534', '#15803d', 'stripe', 'mega', 75];
    const stadiumSpec = { roof:stRaw[0], turf:stRaw[1], cEven:stRaw[2], cOdd:stRaw[3], mow:stRaw[4], board:stRaw[5], htaBase:stRaw[6] };

    coach.weatherRes = generateWeatherRes(climate, idx * 83 + 19, true);
    const tObj = {
      id: abbr, conf, div, city, name, abbr, color1, color2, emblem,
      region: tRegion || 'NA', flag: tFlag || '🇺🇸',
      stadium, isDome: stadiumSpec.roof === 'dome', climate, turf: stadiumSpec.turf, scenery, endzoneColor: color1,
      stadiumSpec, coach, roster,
      cohesion: { gamesTogether: 0, seasonsTogether: 0 },
      facilities: createDefaultFacilities(),
      finance: { funds: 12.0, totalSaved: 0, lastSurplusAdded: 0 }
    };
    return ensureTeamColorsAndFinance(tObj, idx);
  });
}

const PLAN_SITUATIONS = [
  { id:'own_territory', label:'自陣 (1〜49YD)' },
  { id:'opp_territory', label:'敵陣 (50〜79YD)' },
  { id:'redzone', label:'レッドゾーン (20以内)' },
  { id:'third_short', label:'3rd 残り短(≦4YD)' },
  { id:'third_long', label:'3rd 残り長(≧5YD)' },
  { id:'two_min', label:'残り2分以下' }
];
const PLAN_CATS = [
  { id:'run', label:'ラン' }, { id:'short', label:'ショート' },
  { id:'mid', label:'ミドル' }, { id:'long', label:'ロング' },
  { id:'special', label:'PA/特殊' }, { id:'custom', label:'自作' }
];

function createDefaultGamePlan() {
  return {
    own_territory: { run:48, short:24, mid:16, long:4,  special:8,  custom:0 },
    opp_territory: { run:44, short:24, mid:18, long:6,  special:8,  custom:0 },
    redzone:       { run:48, short:28, mid:12, long:0,  special:12, custom:0 },
    third_short:   { run:62, short:24, mid:8,  long:0,  special:6,  custom:0 },
    third_long:    { run:10, short:28, mid:38, long:16, special:8,  custom:0 },
    two_min:       { run:12, short:34, mid:32, long:16, special:6,  custom:0 }
  };
}

// =========================================================================
// 0.10 9段階アルファベットランク表記 (E, D, C, B, B+, A, A+, S, S+) ＆ スカウト幅評価 ＆ 観客動員数
// =========================================================================
function valToRank(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 'C';
  if (n >= 95) return 'S+';
  if (n >= 90) return 'S';
  if (n >= 85) return 'A+';
  if (n >= 80) return 'A';
  if (n >= 75) return 'B+';
  if (n >= 70) return 'B';
  if (n >= 64) return 'C';
  if (n >= 56) return 'D';
  return 'E';
}

function rankCssClass(r) {
  return {
    'S+': 'ar-Sp', 'S': 'ar-S', 'A+': 'ar-Ap', 'A': 'ar-A',
    'B+': 'ar-Bp', 'B': 'ar-B', 'C': 'ar-C', 'D': 'ar-D', 'E': 'ar-E'
  }[r] || 'ar-C';
}

function getRankColor(v) {
  const r = typeof v === 'string' ? v : valToRank(v);
  return {
    'S+': '#fde047', 'S': '#facc15', 'A+': '#fb7185', 'A': '#f87171',
    'B+': '#fb923c', 'B': '#38bdf8', 'C': '#4ade80', 'D': '#cbd5e1', 'E': '#94a3b8'
  }[r] || '#cbd5e1';
}

function renderRankBadge(v, prefix = '') {
  const r = typeof v === 'string' ? v : valToRank(v);
  return `<span class="alpha-rank ${rankCssClass(r)}">${prefix}${r}</span>`;
}

// ドラフト未指名選手の「幅のあるOVR予測」（スカウト・分析オフィスLv.0〜Lv.6で精度向上）
function getScoutRangeForProspect(prospect, scoutLv = 0) {
  const trueOvr = Number((prospect && prospect.ovr) || 70);
  const lv = Math.min(6, Math.max(0, Number(scoutLv || 0)));
  const radiusMap = [8, 6, 5, 4, 3, 2, 1];
  const rad = radiusMap[lv];

  // 候補ID固有の決定論的シードで中心を少しずらし、中央値=真値と即断できないようにする
  const idStr = String((prospect && prospect.id) || 'rook');
  let h = 0;
  for (let i = 0; i < idStr.length; i++) h = (h * 31 + idStr.charCodeAt(i)) % 9973;
  const shift = Math.round(((seededRand(h + 17.3) - 0.5) * 2) * rad * 0.45);

  let minV = Math.max(40, Math.min(99, trueOvr - rad + shift));
  let maxV = Math.max(40, Math.min(99, trueOvr + rad + shift));
  if (minV > trueOvr) minV = trueOvr;
  if (maxV < trueOvr) maxV = trueOvr;
  if (maxV - minV < 2 && lv < 6) {
    maxV = Math.min(99, minV + 2);
  }
  const rMin = valToRank(minV), rMax = valToRank(maxV);
  return {
    min: minV,
    max: maxV,
    label: minV === maxV ? `${minV}` : `${minV}〜${maxV}`,
    rankLabel: rMin === rMax ? rMin : `${rMin}〜${rMax}`,
    radius: rad,
    scoutLv: lv
  };
}

// 36球団スタジアム収容人数（都市経済ランク・球場個性連動）
function getStadiumCapacity(team) {
  if (!team) return 65000;
  const ec = getCityEconomyProfile(team);
  const baseByRank = { S: 76000, A: 68500, B: 61500, C: 54500 };
  const base = baseByRank[ec.rank] || 62000;
  let h = 0;
  const idStr = String(team.id || 'SFM');
  for (let i = 0; i < idStr.length; i++) h = (h * 37 + idStr.charCodeAt(i)) % 100;
  const offset = (h - 50) * 110; // -5500 .. +5500
  const cap = Math.round((base + offset) / 100) * 100;
  return Math.max(46000, Math.min(84000, cap));
}

// 試合ごとの観客動員数＆ホームチケット収入算出
function calcMatchAttendance(homeTeam, awayTeam, wth, seasonCtx = null) {
  const cap = getStadiumCapacity(homeTeam);
  const hR = (typeof calcTeamRatings === 'function') ? calcTeamRatings(homeTeam) : { starAura: 1, homeMastery: 75 };
  const sd = (typeof appState !== 'undefined' && appState && appState.seasonData) ? appState.seasonData : {};
  const rec = (sd.standings && sd.standings[homeTeam.id]) || { w: 0, l: 0, t: 0 };
  const games = rec.w + rec.l + rec.t;
  const winPct = games > 0 ? (rec.w + rec.t * 0.5) / games : 0.55;
  const mom = getTeamSeasonMomentum(homeTeam);
  const clubLv = getFacilityLevel(homeTeam, 'clubhouse');

  let rate = 0.72;
  rate += (winPct - 0.5) * 0.22;
  rate += ((hR.starAura || 0) * 0.018);
  rate += ((hR.homeMastery || 75) - 75) * 0.003;
  rate += mom * 0.025;
  rate += clubLv * 0.022;

  if (homeTeam.conf === awayTeam.conf && homeTeam.div === awayTeam.div) rate += 0.08; // 同地区ライバル
  if (seasonCtx && seasonCtx.isNightGame) rate += 0.09;
  if (seasonCtx && seasonCtx.type === 'playoff') rate += 0.18;

  // 悪天候ペナルティ（ドーム・屋根閉鎖時は影響なし）
  if (wth && !wth.roofClosed && wth.type !== 'dome') {
    if (wth.type === 'storm' || wth.type === 'blizzard') rate -= 0.14;
    else if (wth.type === 'heavy_rain' || wth.type === 'freeze') rate -= 0.08;
    else if (wth.type === 'light_rain' || wth.type === 'light_snow' || wth.type === 'wind') rate -= 0.04;
  }

  rate += (Math.random() - 0.5) * 0.05;
  rate = Math.max(0.48, Math.min(1.0, rate));

  const count = Math.min(cap, Math.round((cap * rate) / 10) * 10);
  const pct = Math.round((count / cap) * 100);
  const sellout = pct >= 98;
  // チケット興行収入（$M単位：約 $0.3M〜$1.3M / 1試合）
  const ec = getCityEconomyProfile(homeTeam);
  const ticketRev = Number(((count / 100000) * 1.15 * (ec.spotMul || 1.0)).toFixed(2));
  return { count, capacity: cap, pct, sellout, ticketRev };
}

// =========================================================================
// 0.11 フランチャイズプレイヤー（チームの顔）アーキタイプ ＆ 生成ロジック (v43)
// =========================================================================
const FRANCHISE_QB_ARCHETYPES = [
  { id:'pocket',     label:'🎯 精密ポケットパサー', desc:'THA・戦術IQに優れ、針の穴を通す高精度パスで攻撃を操る',
    deltas:{ tha:6, iq:6, thp:2, spd:-3, acc:-1, agi:0 }, specBias:{ clutch:4, poise:4 } },
  { id:'mobile',     label:'⚡ モバイル二刀流',     desc:'驚異のSPD・ACC・AGIでスクランブルとパスを両立する現代型QB',
    deltas:{ spd:10, acc:9, agi:8, thp:1, tha:-2, iq:0 }, specBias:{ star:5, durability:3 } },
  { id:'gunslinger', label:'🚀 強肩ガンズリンガー', desc:'リーグ屈指のTHPでディープボムを連発する華のある砲台型',
    deltas:{ thp:9, pwr:6, acc:2, tha:0, iq:-2 }, specBias:{ star:5, clutch:4 } },
  { id:'commander',  label:'🧠 戦術司令塔',         desc:'圧倒的IQと落ち着きで試合終盤を支配する不屈のフィールド将軍',
    deltas:{ iq:9, tha:5, thp:1, agi:1, spd:-2 }, specBias:{ teamwork:6, clutch:6, poise:5 } }
];

const FRANCHISE_DEF_ARCHETYPES = [
  { id:'dl_rusher',  pos:'DL', label:'💥 破壊的パスラッシャー (DL)', desc:'爆発的な初速とパワーでQBサックを量産するエッジ/DTの怪物',
    deltas:{ pwr:7, acc:6, tak:5, spd:3, iq:1 }, specBias:{ star:5, clutch:4 } },
  { id:'lb_general', pos:'LB', label:'🧱 鉄壁司令塔 (LB)',           desc:'ラン阻止・パスカバー・統率力すべてが高水準な守備の要',
    deltas:{ tak:7, iq:7, pwr:4, spd:3, acc:3 }, specBias:{ teamwork:6, poise:5, durability:4 } },
  { id:'cb_lock',    pos:'CB', label:'🔒 シャットダウン (CB)',       desc:'相手エースWRを完全封鎖するスピード＆アジリティの化身',
    deltas:{ spd:7, acc:6, agi:7, cth:5, iq:4 }, specBias:{ star:5, poise:4 } },
  { id:'s_hawk',     pos:'S',  label:'🦅 ボールホーク (S)',          desc:'広い守備範囲と鋭い読みでインターセプトを量産する守護神',
    deltas:{ iq:7, cth:7, spd:5, tak:4, agi:4 }, specBias:{ clutch:6, star:4, teamwork:4 } }
];

function getAllPlayerOriginsFlat() {
  const out = [];
  Object.keys(PLAYER_ORIGINS).forEach(reg => {
    PLAYER_ORIGINS[reg].forEach(([country, flag, rKey]) => {
      out.push({ country, flag, region: rKey });
    });
  });
  return out;
}

function findOriginByCountry(country) {
  const flat = getAllPlayerOriginsFlat();
  return flat.find(o => o.country === country) || { country:'USA', flag:'🇺🇸', region:'NA' };
}

function renderFranchiseBadge(compact = false) {
  return compact
    ? '<span class="franchise-pill" style="padding:0 4px;font-size:0.64rem;" title="フランチャイズプレイヤー（チームの顔）">👑</span>'
    : '<span class="franchise-pill" title="フランチャイズプレイヤー（チームの顔）">👑 FRANCHISE</span>';
}

// フランチャイズプレイヤー1名を生成（初期OVR 82〜86前後＝A〜A+、将来S〜S+へ育つ成長の猶予を確保）
function buildFranchisePlayer(team, cfg, draftPickLabel = '1巡 1位') {
  const cl = (v) => Math.min(99, Math.max(40, Math.round(v)));
  const pos = cfg.pos || 'QB';
  const origin = findOriginByCountry(cfg.country || getTeamHomeCountry(team));
  const seed = (Date.now() % 9973) + (Number(cfg.num) || 1) * 37 + pos.charCodeAt(0) * 19;

  // 基礎能力を83〜84ベースで生成し、アーキタイプ補正を適用後、82〜86の範囲に美しく収める
  const targetOvr = Math.min(86, Math.max(82, Number(cfg.targetOvr || 84)));
  const stats = generateStatsForPos(pos, targetOvr, seed);

  const archPool = pos === 'QB' ? FRANCHISE_QB_ARCHETYPES : FRANCHISE_DEF_ARCHETYPES;
  const arch = archPool.find(a => a.id === cfg.archetype) || archPool[0];
  if (arch && arch.deltas) {
    Object.keys(arch.deltas).forEach(k => {
      if (typeof stats[k] === 'number') stats[k] = cl(stats[k] + arch.deltas[k]);
    });
  }
  applyRegionTendencyBalanced(stats, pos, origin.region);

  // 目標OVR帯(82〜86)へ微調整（いきなり95+カンストさせず、成長の楽しみを残す）
  let ovr = calcOvr(pos, stats);
  let guard = 0;
  while ((ovr < 82 || ovr > 86) && guard < 12) {
    const step = ovr < 82 ? 1 : -1;
    Object.keys(stats).forEach(k => { stats[k] = cl(stats[k] + step); });
    ovr = calcOvr(pos, stats);
    guard++;
  }

  // 特殊能力5種は高水準（82〜90）でチームの顔らしい存在感
  const sb = (arch && arch.specBias) || {};
  const specials = {
    star:       cl(84 + (sb.star || 2)),
    clutch:     cl(83 + (sb.clutch || 2)),
    durability: cl(84 + (sb.durability || 1)),
    teamwork:   cl(84 + (sb.teamwork || 1)),
    poise:      cl(83 + (sb.poise || 2))
  };

  const body = generateBodyProfile(pos, seed + 17);
  const age = cfg.age === 22 ? 22 : 21;
  const num = Math.min(99, Math.max(1, Number(cfg.num) || (pos === 'QB' ? 1 : 99)));
  const name = (cfg.name && String(cfg.name).trim()) || generateRegionalName(origin.country, origin.region, seed + 23).full;
  const appearance = {
    skin:      (cfg.appearance && cfg.appearance.skin) || 'medium',
    hairStyle: (cfg.appearance && cfg.appearance.hairStyle) || 'short',
    hairColor: (cfg.appearance && cfg.appearance.hairColor) || 'black',
    beard:     (cfg.appearance && cfg.appearance.beard) || 'none',
    build:     (cfg.appearance && cfg.appearance.build) || ((pos === 'DL') ? 'heavy' : (pos === 'CB' || pos === 'S' ? 'slim' : 'standard'))
  };

  const pObj = {
    id: `${team.abbr}_FP_${pos}_${Date.now() % 100000}`,
    pos,
    num,
    name,
    age,
    draft: draftPickLabel,
    heightCm: body.heightCm,
    weightKg: body.weightKg,
    hometown: generateRegionalHometown(origin.country, seed + 31),
    country: origin.country,
    flag: origin.flag,
    region: origin.region,
    stats,
    specials,
    ovr,
    grade: calcGrade(ovr, specials),
    growthCurve: cfg.growthCurve || 'standard',
    personality: cfg.personality || 'leader',
    weatherRes: generateWeatherRes(team.climate || 'mild', seed + 41, false),
    injuredWeeks: 0,
    injuryStatus: 'healthy',
    contractYears: 4, // ルーキー長期4年契約
    isFranchise: true,
    franchiseArch: arch ? arch.label : '',
    appearance
  };
  pObj.salary = calcPlayerSalary(pObj);
  return pObj;
}

