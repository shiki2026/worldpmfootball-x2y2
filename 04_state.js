'use strict';

// =========================================================================
// 4. セーブデータ管理（互換補完付き）
// =========================================================================
function normalizePlayer(p, idx = 1) {
  if (!p.stats) {
    const base = p.ovr || 75;
    p.stats = generateStatsForPos(p.pos || 'WR', base, idx * 31);
  }
  if (!p.specials) p.specials = generateSpecialsForTier(p.ovr || 75, idx * 47);
  if (!p.age) p.age = 25;
  if (!p.draft) p.draft = generateDraftString(p.ovr || 75, idx * 43);
  if (!p.heightCm || !p.weightKg) {
    const b = generateBodyProfile(p.pos || 'WR', idx * 17);
    p.heightCm = p.heightCm || b.heightCm;
    p.weightKg = p.weightKg || b.weightKg;
  }
  if (!p.hometown) p.hometown = HOMETOWNS[idx % HOMETOWNS.length];
  if (!p.growthCurve) p.growthCurve = GROWTH_CURVES[idx % GROWTH_CURVES.length].id;
  if (!p.personality) p.personality = PERSONALITIES[idx % PERSONALITIES.length].id;
  if (typeof p.injuredWeeks !== 'number') { p.injuredWeeks = 0; p.injuryStatus = 'healthy'; }
  if (!p.injuryStatus) p.injuryStatus = p.injuredWeeks > 0 ? 'out' : 'healthy';
  if (p.injuredWeeks <= 0) { p.injuredWeeks = 0; p.injuryStatus = 'healthy'; }
  if (!p.appearance) p.appearance = { skin:'medium', hairStyle:'short', hairColor:'black', beard:'none', build:'standard' };
  if (!p.weatherRes) p.weatherRes = generateWeatherRes('mild', idx * 29 + 7, false);
  p.ovr = calcOvr(p.pos, p.stats);
  p.grade = calcGrade(p.ovr, p.specials);
  if (typeof p.salary !== 'number' || p.salary <= 0) p.salary = calcPlayerSalary(p);
  if (typeof p.contractYears !== 'number') p.contractYears = 1 + (idx % 4);
  if (!p.country || !p.flag || !p.region) {
    const orig = pickPlayerOrigin(idx * 37 + (p.num || 1));
    p.country = orig.country; p.flag = orig.flag; p.region = orig.region;
  }
  return p;
}


// 2段階怪我システム: 'healthy'(健康) / 'questionable'(軽傷・強行出場可/能力-14%/再発リスク) / 'out'(重症・原則欠場)
function isPlayerOut(p) {
  return !!(p && p.injuredWeeks > 0 && p.injuryStatus === 'out');
}
function isPlayerQuestionable(p) {
  return !!(p && p.injuredWeeks > 0 && p.injuryStatus === 'questionable');
}
function getPlayerInjuryStatMul(p) {
  if (!p || !(p.injuredWeeks > 0)) return 1.0;
  return p.injuryStatus === 'questionable' ? 0.86 : 0.70;
}
function getPlayerEffectiveOvr(p) {
  if (!p) return 70;
  return Math.round((p.ovr || 70) * getPlayerInjuryStatMul(p));
}

function createDefaultSeasonData() {
  return {
    year: 2026,
    phase: 'setup', // 'setup' | 'regular' | 'playoffs' | 'finished' | 'draft'
    totalWeeks: 17,
    currentWeek: 1,
    schedule: [],
    standings: {},
    playerStats: {},
    careerPlayerStats: {},
    teamCareerStats: {},
    playoffs: null,
    titlesCount: {},
    history: [],
    draftState: null,
    lastPrizeReport: null,
    teamMetrics: {},
    preseasonGamesPlayed: 0,
    mediaNewsLog: [],
    activeMediaBuff: null,
    prevDivRanks: {},
    preseasonPowerRank: {},
    teamYearHistory: {},
    playerYearHistory: {}
  };
}

let appState = loadState();

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      if (p && Array.isArray(p.teams) && (p.teams.length === 36 || p.teams.length === 40)) {
        // v72: 旧36球団セーブデータから8地区40球団制への自動安全マイグレーション
        if (p.teams.length < TEAM_SEEDS.length) {
          const freshAll = generateInitialTeams();
          const existIds = new Set(p.teams.map(x => x.id));
          freshAll.forEach(nt => { if (!existIds.has(nt.id)) p.teams.push(nt); });
        }
        p.teams.forEach(t => {
          const sm = TEAM_SEEDS.find(s => s[4] === t.id);
          if (sm) { t.conf = sm[0]; t.div = sm[1]; }
        });
        const legacyEmblems = new Set(['shield','circle','star','diamond','hexagon']);
        p.teams.forEach((t, ti) => {
          if (!t.emblem || legacyEmblems.has(t.emblem)) {
            const seedMatch = TEAM_SEEDS.find(s => s[4] === t.id) || TEAM_SEEDS[ti];
            if (seedMatch) t.emblem = seedMatch[7];
          }
          if (!t.cohesion) t.cohesion = { gamesTogether: 0, seasonsTogether: 0 };
          if (!t.stadiumSpec) t.stadiumSpec = getStadiumSpec(t);
          if (t.coach && !t.coach.trait) t.coach.trait = HC_TRAITS[ti % HC_TRAITS.length].id;
          ensureTeamColorsAndFinance(t, ti);
          t.roster.forEach((pl, pi) => normalizePlayer(pl, ti * 53 + pi));
        });
        if (!Array.isArray(p.customPlays)) p.customPlays = [];
        if (!p.gamePlan) p.gamePlan = createDefaultGamePlan();
        if (!p.season) p.season = 'winter';
        if (!p.playStats || typeof p.playStats !== 'object') p.playStats = { offense: {}, defense: {} };
        if (!p.playStats.offense) p.playStats.offense = {};
        if (!p.playStats.defense) p.playStats.defense = {};
        if (!p.seasonData) p.seasonData = createDefaultSeasonData();
        if (!p.seasonData.careerPlayerStats) p.seasonData.careerPlayerStats = {};
        if (!p.seasonData.teamCareerStats) p.seasonData.teamCareerStats = {};
        if (typeof p.seasonData.preseasonGamesPlayed !== 'number') p.seasonData.preseasonGamesPlayed = 0;
        if (!Array.isArray(p.seasonData.offseasonTradeOffers)) p.seasonData.offseasonTradeOffers = [];
        // v68: 旧1対1形式のトレード提案が残っている場合は新パッケージ形式へ安全移行
        if (p.seasonData.offseasonTradeOffers.some(o => o && (!Array.isArray(o.receivePlayerIds) || !Array.isArray(o.sendPlayerIds)))) {
          p.seasonData.offseasonTradeOffers = [];
        }
        if (typeof p.seasonData.offseasonCpuTradesDoneYear !== 'number') p.seasonData.offseasonCpuTradesDoneYear = 0;
        if (!Array.isArray(p.seasonData.mediaNewsLog)) p.seasonData.mediaNewsLog = [];
        if (typeof p.seasonData.activeMediaBuff === 'undefined') p.seasonData.activeMediaBuff = null;
        if (!p.seasonData.prevDivRanks || typeof p.seasonData.prevDivRanks !== 'object') p.seasonData.prevDivRanks = {};
        if (!p.seasonData.preseasonPowerRank || typeof p.seasonData.preseasonPowerRank !== 'object') p.seasonData.preseasonPowerRank = {};
        if (!p.seasonData.teamYearHistory || typeof p.seasonData.teamYearHistory !== 'object') p.seasonData.teamYearHistory = {};
        if (!p.seasonData.playerYearHistory || typeof p.seasonData.playerYearHistory !== 'object') p.seasonData.playerYearHistory = {};
        if (typeof p.soundMuted !== 'boolean') p.soundMuted = true;
        if (typeof p.bgmMuted !== 'boolean') p.bgmMuted = true;
        if (typeof p.onboardingDone !== 'boolean') p.onboardingDone = true;
        if (typeof p.autoFacilityInvest !== 'boolean') p.autoFacilityInvest = false;
        if (!p.draftStrategy) p.draftStrategy = 'balanced';
        if (typeof p.specialistAuto !== 'boolean') p.specialistAuto = true;
        if (typeof p.userFatigueThreshold !== 'number') p.userFatigueThreshold = null;
        if (!p.gameMode) p.gameMode = (p.seasonData && p.seasonData.phase === 'draft') ? 'offseason' : 'season';
        if (!p.seasonScene) p.seasonScene = 'clubhouse';
        if (!p.weeklyTraining) p.weeklyTraining = { offIds: [], defIds: [] };
        if (!Array.isArray(p.offseasonFA)) p.offseasonFA = [];
        if (typeof p.ocDelegate !== 'boolean') p.ocDelegate = false;
        if (typeof p.dcDelegate !== 'boolean') p.dcDelegate = false;
        if (!Array.isArray(p.coordinatorMarket) || p.coordinatorMarket.length === 0) p.coordinatorMarket = generateCoordinatorMarket(2026);
        if (!p.coordinatorMarket.some(c => c && c.role === 'HC')) {
          const addHcs = generateCoordinatorMarket((p.seasonData && p.seasonData.year) || 2026).filter(c => c.role === 'HC');
          p.coordinatorMarket = [...addHcs, ...p.coordinatorMarket];
        }
        if (!p.secretaryId || !['sec_1','sec_2','sec_3','sec_4','sec_5','sec_6','sec_7','sec_8'].includes(p.secretaryId)) p.secretaryId = 'sec_1';
        return p;
      }
    }
  } catch (e) {}

  return {
    teams: generateInitialTeams(),
    userTeamId: 'SFM',
    oppTeamId: 'KCM',
    season: 'winter',
    customPlays: [],
    gamePlan: createDefaultGamePlan(),
    defPlanStyle: 'balanced',
    playStats: { offense: {}, defense: {} },
    seasonData: createDefaultSeasonData(),
    soundMuted: true,
    bgmMuted: true,
    onboardingDone: false,
    autoFacilityInvest: false,
    draftStrategy: 'balanced',
    specialistAuto: true,
    userFatigueThreshold: null,
    gameMode: 'season',
    seasonScene: 'clubhouse',
    weeklyTraining: { offIds: [], defIds: [] },
    offseasonFA: [],
    ocDelegate: false,
    dcDelegate: false,
    coordinatorMarket: generateCoordinatorMarket(2026),
    secretaryId: 'sec_1'
  };
}

function saveState() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(appState)); } catch (e) {}
}

function getAllOffensePlays() { return getTeamOffensePlays(getTeam(appState.userTeamId)); }
function getTeam(id) { return appState.teams.find(t => t.id === id) || appState.teams[0]; }

function generateCoordinatorMarket(year = 2026) {
  const list = [];
  const regions = [['USA','🇺🇸','NA'],['UK','🇬🇧','EU'],['Japan','🇯🇵','AS'],['Brazil','🇧🇷','SA'],['Nigeria','🇳🇬','AF'],['Germany','🇩🇪','EU'],['Canada','🇨🇦','NA'],['Australia','🇦🇺','AS']];
  // HC候補 6名
  for (let i = 0; i < 6; i++) {
    const [ctry, flg, reg] = regions[(i + year) % regions.length];
    const tier = 74 + ((i * 4) % 19); // 74..92
    const hc = generateHeadCoach(year * 1709 + i * 113 + 7, reg, ctry, tier);
    hc.flag = flg;
    hc.region = reg;
    list.push(hc);
  }
  // OC候補 8名 / DC候補 8名
  for (let i = 0; i < 16; i++) {
    const role = i < 8 ? 'OC' : 'DC';
    const [ctry, flg, reg] = regions[i % regions.length];
    const tier = 72 + ((i * 5) % 21); // 72..92
    const c = generateCoordinator(role, year * 1301 + i * 97 + 11, reg, ctry, tier);
    c.flag = flg;
    c.region = reg;
    list.push(c);
  }
  return list.sort((a, b) => b.iq - a.iq);
}

function normalizeRoutePointsSafe(pts) {
  if (!Array.isArray(pts)) return [];
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const pt = pts[i];
    if (!pt) continue;
    const x = Array.isArray(pt) ? Number(pt[0]) : Number(pt.x);
    const y = Array.isArray(pt) ? Number(pt[1]) : Number(pt.y);
    if (Number.isFinite(x) && Number.isFinite(y)) {
      out.push({ x: Math.max(1.5, Math.min(FIELD_W - 1.5, x)), y: Math.max(SCENERY_H_YD + 0.8, Math.min(VISIBLE_H - 0.8, y)) });
    }
  }
  return out;
}

function normalizePlayRoutesMap(routesObj) {
  const res = {};
  if (!routesObj || typeof routesObj !== 'object') return res;
  Object.keys(routesObj).forEach(k => {
    res[k] = normalizeRoutePointsSafe(routesObj[k]);
  });
  return res;
}

function selectCuratedPlays(pool, forms, quotaMap, groupKey) {
  const out = [];
  const used = new Set();
  const allowedForms = Array.isArray(forms) && forms.length > 0 ? forms : null;
  Object.keys(quotaMap || {}).forEach(gk => {
    const need = quotaMap[gk] || 0;
    if (need <= 0) return;
    // 指定3〜4隊形から優先的に均等配分で厳選
    const primaryCands = pool.filter(p => !p.isStFake && p[groupKey] === gk && (!allowedForms || allowedForms.includes(p.formation)));
    const fallbackCands = pool.filter(p => !p.isStFake && p[groupKey] === gk && !primaryCands.includes(p));
    let picked = 0;
    if (allowedForms && primaryCands.length > 0) {
      // 隊形ごとにラウンドロビンでバランス良く選出
      const buckets = allowedForms.map(fm => primaryCands.filter(p => p.formation === fm));
      let round = 0;
      while (picked < need && round < 20) {
        let added = false;
        for (let bi = 0; bi < buckets.length && picked < need; bi++) {
          const item = buckets[bi][round];
          if (item && !used.has(item.id)) {
            used.add(item.id);
            out.push(item);
            picked++;
            added = true;
          }
        }
        if (!added) break;
        round++;
      }
    }
    const rest = [...primaryCands, ...fallbackCands];
    for (let i = 0; i < rest.length && picked < need; i++) {
      if (!used.has(rest[i].id)) {
        used.add(rest[i].id);
        out.push(rest[i]);
        picked++;
      }
    }
  });
  return out;
}

function getTeamOffensePlays(team) {
  const t = team || getTeam(appState.userTeamId);
  ensureTeamCoordinators(t);
  const ocArch = getOcArchetypeObj(t.oc && t.oc.archetype);
  const sigs = (ocArch.sigPlays || []).map(sp => ({
    ...sp,
    id: `${sp.id}_${t.id}`,
    routes: normalizePlayRoutesMap(sp.routes)
  }));
  const pbForms = ocArch.pbForms || ['Singleback','Shotgun','Pro Set'];
  const pbQuota = ocArch.pbQuota || { run:11, pass:14, special:5 };
  const curated = selectCuratedPlays(DEFAULT_OFFENSE_PLAYS, pbForms, pbQuota, 'playGroup');
  const customs = (t.id === appState.userTeamId && Array.isArray(appState.customPlays)) ? appState.customPlays : [];
  return [...sigs, ...curated, ...customs];
}

function getTeamDefensePlays(team) {
  const t = team || getTeam(appState.userTeamId);
  ensureTeamCoordinators(t);
  const dcArch = getDcArchetypeObj(t.dc && t.dc.archetype);
  const sigs = (dcArch.sigPlays || []).map(sp => ({
    ...sp,
    id: `${sp.id}_${t.id}`
  }));
  const pbForms = dcArch.pbForms || ['4-3','Nickel','3-4'];
  const pbQuota = dcArch.pbQuota || { man:8, zone:10, blitz:6, runstop:6 };
  const curated = selectCuratedPlays(DEFENSE_PLAYBOOK, pbForms, pbQuota, 'concept');
  return [...sigs, ...curated];
}

// キッキングゲームの能力連動アンロック判定（基本戦術は共通、上位戦術は選手能力・RS特性で解放）
function getKickingUnlocks(team) {
  const t = team || getTeam(appState.userTeamId);
  const kP  = getSpecialistPlayer(t, 'K');
  const pP  = getSpecialistPlayer(t, 'P');
  const lsP = getSpecialistPlayer(t, 'LS');
  const krP = getSpecialistPlayer(t, 'KR');
  const prP = getSpecialistPlayer(t, 'PR');
  const r   = calcTeamRatings(t);
  const krT = (typeof getReturnSpecialistTraits === 'function') ? getReturnSpecialistTraits(krP) : { isRS:false };
  const prT = (typeof getReturnSpecialistTraits === 'function') ? getReturnSpecialistTraits(prP) : { isRS:false };

  const kPwr = (kP && kP.stats && kP.stats.pwr) || 70;
  const kTha = (kP && kP.stats && kP.stats.tha) || 70;
  const pTha = (pP && pP.stats && pP.stats.tha) || 70;
  const pIq  = (pP && pP.stats && pP.stats.iq)  || 70;
  const lsTha = (lsP && lsP.stats && lsP.stats.tha) || 70;
  const krSpd = (krP && krP.stats && krP.stats.spd) || 72;
  const krAgi = (krP && krP.stats && krP.stats.agi) || 72;
  const prSpd = (prP && prP.stats && prP.stats.spd) || 72;
  const prAgi = (prP && prP.stats && prP.stats.agi) || 72;
  const stOvr = r.specialTeams || 70;
  const isLateDesp = (typeof match !== 'undefined' && match && match.quarter === 4 && match.clockSec <= 180);

  return {
    punt: {
      normal:    { ok: true,  req: '基本戦術' },
      coffin:    { ok: pTha >= 74 || (pP && pP.ovr >= 76), req: `PのTHA B+(74)以上 (現在 ${valToRank(pTha)})` },
      fake_run:  { ok: stOvr >= 72 || pIq >= 74 || lsTha >= 74, req: `ST総合 B(72) または PのIQ B+(74)以上` },
      fake_pass: { ok: stOvr >= 75 || pTha >= 76, req: `ST総合 B+(75) または PのTHA B+(76)以上` }
    },
    puntReturn: {
      safe:       { ok: true, req: '基本戦術' },
      wall_left:  { ok: true, req: '基本戦術' },
      wall_right: { ok: true, req: '基本戦術' },
      counter:    { ok: true, req: '基本戦術' },
      reverse:    { ok: prSpd >= 76 || prAgi >= 76 || prT.isRS, req: `PRのSPD/AGI B+(76)以上 または RS特性` },
      trick:      { ok: prSpd >= 78 || prAgi >= 78 || prT.isRS, req: `PRのSPD/AGI B+(78)以上 または RS特性` },
      lateral:    { ok: prAgi >= 80 || prT.isRS || isLateDesp, req: `PRのAGI A(80)以上 / RS特性 / Q4終盤` },
      block:      { ok: (r.passRush || 70) >= 74 || isLateDesp, req: `パスラッシュ B+(74)以上 (現在 ${valToRank(r.passRush || 70)})` }
    },
    fg: {
      normal:    { ok: true, req: '基本戦術' },
      power:     { ok: kPwr >= 76 || (kP && kP.ovr >= 78), req: `KのPWR B+(76)以上 (現在 ${valToRank(kPwr)})` },
      fake_pass: { ok: stOvr >= 72 || lsTha >= 74, req: `ST総合 B(72) または LSのTHA B+(74)以上` },
      fake_run:  { ok: stOvr >= 74 || kTha >= 76, req: `ST総合 B+(74) または KのTHA B+(76)以上` }
    },
    kickoff: {
      deep:   { ok: true, req: '基本戦術' },
      squib:  { ok: true, req: '基本戦術' },
      onside: { ok: kTha >= 74 || stOvr >= 74 || isLateDesp, req: `KのTHA B+(74)以上 または Q4残り3分以内` }
    },
    kickReturn: {
      normal:         { ok: true, req: '基本戦術' },
      sideline_left:  { ok: true, req: '基本戦術' },
      sideline_right: { ok: true, req: '基本戦術' },
      counter:        { ok: true, req: '基本戦術' },
      touchback:      { ok: true, req: '基本戦術' },
      decoy:          { ok: krSpd >= 76 || krAgi >= 76 || krT.isRS, req: `KRのSPD/AGI B+(76)以上 または RS特性` },
      reverse:        { ok: krSpd >= 78 || krAgi >= 78 || krT.isRS, req: `KRのSPD/AGI B+(78)以上 または RS特性` },
      lateral:        { ok: krAgi >= 80 || krT.isRS || isLateDesp, req: `KRのAGI A(80)以上 / RS特性 / Q4終盤` }
    }
  };
}

function autoAssignWeeklyTrainingByCoordinators(team) {
  const t = team || getTeam(appState.userTeamId);
  ensureTeamCoordinators(t);
  const offAll = getTeamOffensePlays(t);
  const defAll = getTeamDefensePlays(t);
  const ocIq = (t.oc && t.oc.iq) || 78;
  const dcIq = (t.dc && t.dc.iq) || 78;
  const ocArch = getOcArchetypeObj(t.oc && t.oc.archetype);
  const dcArch = getDcArchetypeObj(t.dc && t.dc.archetype);

  const scoreOff = (p) => {
    const fit = (typeof getPlayRequirementsAndFit === 'function') ? getPlayRequirementsAndFit(p, true, t).fitPct : 72;
    const sigBonus = p.isCoachSig ? 14 : 0;
    const styleBonus = (ocArch.offStyle === 'pass_heavy' && p.type === 'pass') || (ocArch.offStyle === 'run_heavy' && p.type === 'run') ? 8 : 0;
    const noise = (Math.random() - 0.5) * Math.max(2, (100 - ocIq) * 0.6);
    return fit + sigBonus + styleBonus + noise;
  };
  const scoreDef = (d) => {
    const fit = (typeof getPlayRequirementsAndFit === 'function') ? getPlayRequirementsAndFit(d, false, t).fitPct : 72;
    const sigBonus = d.isCoachSig ? 14 : 0;
    const styleBonus = (dcArch.defStyle === d.concept) ? 8 : 0;
    const noise = (Math.random() - 0.5) * Math.max(2, (100 - dcIq) * 0.6);
    return fit + sigBonus + styleBonus + noise;
  };

  appState.weeklyTraining = {
    offIds: [...offAll].sort((a, b) => scoreOff(b) - scoreOff(a)).slice(0, 3).map(p => p.id),
    defIds: [...defAll].sort((a, b) => scoreDef(b) - scoreDef(a)).slice(0, 3).map(d => d.id)
  };
}


// 出場可能な選手を実効OVR順で取得（軽傷Questionableは能力低下しつつ出場可、重症Outは原則回避）
function getPosPlayer(team, pos, index = 0) {
  const matchPos = (p) => {
    if (pos === 'DB') return p.pos === 'CB' || p.pos === 'S' || p.pos === 'DB';
    return p.pos === pos;
  };
  const available = team.roster.filter(p => matchPos(p) && !isPlayerOut(p)).sort((a, b) => getPlayerEffectiveOvr(b) - getPlayerEffectiveOvr(a));
  if (available[index]) return available[index];
  if (available[0]) return available[0];
  const all = team.roster.filter(matchPos).sort((a, b) => getPlayerEffectiveOvr(b) - getPlayerEffectiveOvr(a));
  return all[index] || all[0] || normalizePlayer({ pos, num:1, name:pos, ovr:72 }, 1);
}

const ST_ROLE_DEFS = [
  { key:'K',  badge:'K',  label:'プレースキッカー',   desc:'FG・PAT・キックオフ飛距離＆精度 (PWR/THA重視)', hintPos:['K','P'] },
  { key:'P',  badge:'P',  label:'パンター',           desc:'パント飛距離・滞空時間・インサイド20精度 (PWR/THA重視)', hintPos:['P','K'] },
  { key:'LS', badge:'LS', label:'ロングスナッパー',   desc:'スナップ安定・ブロック・ファンブル防止 (THA/BLK/IQ重視)', hintPos:['LS','OL','TE'] },
  { key:'KR', badge:'KR', label:'キックリターナー',   desc:'キックオフリターン爆発力・ブレイクタックル (SPD/AGI/ACC重視)', hintPos:['WR','RB','CB'] },
  { key:'PR', badge:'PR', label:'パントリターナー',   desc:'パント捕球安定・敏捷リターン (CTH/AGI/SPD重視)', hintPos:['WR','CB','RB','S'] }
];


// v50: リターンスペシャリスト（RS）特性判定・ボーナス・バッジ描画
function getReturnSpecialistTraits(p) {
  if (!p) return { isRS: false, isElec: false, isSure: false, krBonusYd: 0, prBonusYd: 0, muffResist: 1.0, tdBonus: 0, badgesHtml: '' };
  const st = p.stats || {};
  const eligiblePos = ['WR', 'RB', 'CB', 'S'].includes(p.pos);
  const isElec = !!(
    p.returnTrait === 'elec' ||
    p.returnTrait === 'both' ||
    (p.isReturnSpecialist && (st.spd || 0) >= 82) ||
    (eligiblePos && (st.spd || 0) >= 87 && (st.agi || 0) >= 84 && (st.acc || 0) >= 84)
  );
  const isSure = !!(
    p.returnTrait === 'sure' ||
    p.returnTrait === 'both' ||
    (p.isReturnSpecialist && (st.cth || 0) >= 82) ||
    (eligiblePos && (st.cth || 0) >= 85 && (st.agi || 0) >= 82)
  );
  const isRS = !!(p.isReturnSpecialist || isElec || isSure);
  const krBonusYd = (isElec ? 2.6 : 0) + (isSure ? 0.6 : 0);
  const prBonusYd = (isElec ? 2.2 : 0) + (isSure ? 1.4 : 0);
  const muffResist = isSure ? 0.25 : (isElec ? 0.85 : 1.0);
  const tdBonus = (isElec ? 0.012 : 0) + (isSure ? 0.003 : 0);
  let badgesHtml = '';
  if (isElec) badgesHtml += '<span class="rs-trait-badge rs-trait-elec" title="KR/PR専任時：リターン距離＆TD確率アップ">⚡電光リターナー</span>';
  if (isSure) badgesHtml += '<span class="rs-trait-badge rs-trait-sure" title="PR/KR捕球安定：マフ・ファンブル大幅軽減">🧤マフ知らず</span>';
  return { isRS, isElec, isSure, krBonusYd, prBonusYd, muffResist, tdBonus, badgesHtml };
}

function renderReturnTraitBadges(p) {
  return getReturnSpecialistTraits(p).badgesHtml || '';
}

function scoreForStRole(p, roleKey) {
  const st = p.stats || {};
  const fPen = getPlayerFatigue(p.id) * 0.12;
  if (roleKey === 'K')  return (p.pos === 'K' ? 28 : 0) + (st.pwr || 70) * 0.45 + (st.tha || 70) * 0.45 + (st.iq || 70) * 0.10 - fPen;
  if (roleKey === 'P')  return (p.pos === 'P' ? 28 : 0) + (st.pwr || 70) * 0.48 + (st.tha || 70) * 0.40 + (st.iq || 70) * 0.12 - fPen;
  if (roleKey === 'LS') return (p.pos === 'LS' ? 30 : 0) + (st.tha || 70) * 0.38 + (st.blk || 70) * 0.34 + (st.iq || 70) * 0.28 - fPen;
  const rst = getReturnSpecialistTraits(p);
  if (roleKey === 'KR') return (['WR','RB','CB'].includes(p.pos) ? 10 : 0) + (st.spd || 70) * 0.38 + (st.agi || 70) * 0.32 + (st.acc || 70) * 0.30 + (rst.isElec ? 9 : 0) + (rst.isSure ? 3 : 0) - fPen;
  if (roleKey === 'PR') return (['WR','CB','RB','S'].includes(p.pos) ? 10 : 0) + (st.cth || 70) * 0.36 + (st.agi || 70) * 0.34 + (st.spd || 70) * 0.30 + (rst.isSure ? 8 : 0) + (rst.isElec ? 5 : 0) - fPen;
  return p.ovr - fPen;
}

function ensureTeamSpecialists(team) {
  if (!team || !Array.isArray(team.roster) || team.roster.length === 0) return {};
  if (!team.specialists || typeof team.specialists !== 'object') team.specialists = {};
  ST_ROLE_DEFS.forEach(rd => {
    const curId = team.specialists[rd.key];
    const exists = curId && team.roster.some(p => p.id === curId && !isPlayerOut(p));
    if (!exists) {
      const cands = team.roster.filter(p => !isPlayerOut(p)).sort((a, b) => scoreForStRole(b, rd.key) - scoreForStRole(a, rd.key));
      const pick = cands[0] || team.roster[0];
      if (pick) team.specialists[rd.key] = pick.id;
    }
  });
  return team.specialists;
}

function getSpecialistPlayer(team, roleKey) {
  ensureTeamSpecialists(team);
  const id = team.specialists && team.specialists[roleKey];
  const found = id && team.roster.find(p => p.id === id && !isPlayerOut(p));
  if (found) return found;
  const cands = team.roster.filter(p => !isPlayerOut(p)).sort((a, b) => scoreForStRole(b, roleKey) - scoreForStRole(a, roleKey));
  return cands[0] || getPosPlayer(team, roleKey === 'P' ? 'P' : (roleKey === 'LS' ? 'LS' : (roleKey === 'K' ? 'K' : 'WR')), 0);
}

function renderSpecialTeamsAssignmentHTML(team) {
  ensureTeamSpecialists(team);
  return ST_ROLE_DEFS.map(rd => {
    const curP = getSpecialistPlayer(team, rd.key);
    const sortedPool = [...team.roster]
      .filter(p => !isPlayerOut(p))
      .sort((a, b) => scoreForStRole(b, rd.key) - scoreForStRole(a, rd.key))
      .slice(0, 14);
    if (curP && !sortedPool.some(x => x.id === curP.id)) sortedPool.unshift(curP);

    const opts = sortedPool.map(p => {
      const st = p.stats || {};
      const keySpec = (rd.key === 'K' || rd.key === 'P') ? `PWR ${valToRank(st.pwr)}/THA ${valToRank(st.tha)}`
                    : (rd.key === 'LS' ? `THA ${valToRank(st.tha)}/BLK ${valToRank(st.blk)}`
                    : `SPD ${valToRank(st.spd)}/AGI ${valToRank(st.agi)}/CTH ${valToRank(st.cth)}`);
      const fat = Math.round(getPlayerFatigue(p.id));
      const rstOpt = (rd.key === 'KR' || rd.key === 'PR') ? getReturnSpecialistTraits(p) : null;
      const rsMark = rstOpt ? `${rstOpt.isElec ? '⚡' : ''}${rstOpt.isSure ? '🧤' : ''}` : '';
      return `<option value="${p.id}" ${curP && curP.id === p.id ? 'selected' : ''}>${rsMark}[${p.pos}] #${p.num} ${p.name} (OVR ${valToRank(p.ovr)} | ${keySpec}${fat>0?` | 疲${fat}%`:''})</option>`;
    }).join('');

    return `<div class="st-role-row">
      <div style="min-width:118px;">
        <div style="display:flex;align-items:center;gap:4px;">
          <span class="st-role-badge">${rd.badge}</span>
          <b style="font-size:0.83rem;color:#fff;">${rd.label}</b>
        </div>
        <div class="small-hint" style="font-size:0.72rem;margin-top:2px;">${rd.desc}</div>
      </div>
      <select class="input-dark" data-st-role="${rd.key}" style="flex:1;min-width:0;font-size:0.80rem;padding:4px 6px;">${opts}</select>
    </div>`;
  }).join('');
}

function bindSpecialTeamsAssignmentEvents(container, team, onChanged) {
  container.querySelectorAll('[data-st-role]').forEach(sel => {
    sel.onchange = (e) => {
      ensureTeamSpecialists(team);
      team.specialists[sel.dataset.stRole] = e.target.value;
      saveState();
      if (typeof onChanged === 'function') onChanged();
    };
  });
}

// 9人制チームのスターター（攻撃9名＋守備9名＋K/P = 20名）を取得
function getTeamStarters(team) {
  const picks = [
    ['QB',1], ['RB',1], ['WR',3], ['TE',1], ['OL',3],
    ['DL',3], ['LB',2], ['CB',2], ['S',2], ['K',1], ['P',1]
  ];
  const out = [];
  const used = new Set();
  picks.forEach(([pos, cnt]) => {
    const pool = team.roster.filter(p => p.pos === pos && !isPlayerOut(p)).sort((a,b) => getPlayerEffectiveOvr(b) - getPlayerEffectiveOvr(a));
    const fb = team.roster.filter(p => p.pos === pos).sort((a,b) => getPlayerEffectiveOvr(b) - getPlayerEffectiveOvr(a));
    const srcList = pool.length >= cnt ? pool : fb;
    for (let i = 0; i < cnt && srcList[i]; i++) {
      if (!used.has(srcList[i].id)) { used.add(srcList[i].id); out.push(srcList[i]); }
    }
  });
  return out;
}

function getTeamOverall(team) {
  const starters = getTeamStarters(team);
  if (starters.length === 0) return 75;
  const avg = starters.reduce((a, p) => a + p.ovr, 0) / starters.length;
  const coh = team.cohesion || { gamesTogether:0, seasonsTogether:0 };
  const cohBonus = Math.min(4, Math.floor(coh.gamesTogether / 12) + coh.seasonsTogether);
  return Math.min(99, Math.round(avg + cohBonus * 0.5));
}

// 性格キャラクター相性 ＆ HC特性12種相性 ＆ チーム能力13項目を算出
function calcTeamRatings(team) {
  const starters = getTeamStarters(team);
  const startersSet = new Set(starters.map(p => p.id));
  const backups = team.roster.filter(p => !startersSet.has(p.id));
  const avgOf = (list, fn) => list.length ? list.reduce((a, p) => a + fn(p), 0) / list.length : 70;
  const byPos = (ps) => starters.filter(p => ps.includes(p.pos));

  const coh = team.cohesion || { gamesTogether: 0, seasonsTogether: 0 };
  const continuityBonus = Math.min(12, coh.gamesTogether * 0.35 + coh.seasonsTogether * 2.4);

  // 選手同士の性格相性スコア（-10〜+12）
  let affScore = 0, pairs = 0;
  const core = starters.slice(0, 14);
  for (let i = 0; i < core.length; i++) {
    const pi = getPersonalityObj(core[i].personality);
    for (let j = i + 1; j < core.length; j++) {
      const pjId = core[j].personality;
      if (pi.good.includes(pjId)) affScore += 1.0;
      else if (pi.bad.includes(pjId)) affScore -= 1.2;
      pairs++;
    }
  }
  const affinityMod = pairs > 0 ? Math.max(-10, Math.min(12, (affScore / pairs) * 28)) : 0;

  // 施設レベル取得（クラブハウス・練習場・リカバリー・コーチングラボ）
  const clubLv = getFacilityLevel(team, 'clubhouse');
  const pracLv = getFacilityLevel(team, 'practice');
  const recLv  = getFacilityLevel(team, 'recovery');
  const labLv  = getFacilityLevel(team, 'coachlab');

  const adjAffinityMod = affinityMod < 0 ? affinityMod * (1 - clubLv * 0.14) : affinityMod;

  // HC特性12種 × スターター選手性格10種の相性スコア（-8〜+10）
  const hcObj = getHcTraitObj(team.coach && team.coach.trait);
  let hcHits = 0;
  starters.forEach(p => {
    if (hcObj.good.includes(p.personality)) hcHits += 1.0;
    else if (hcObj.bad.includes(p.personality)) hcHits -= 1.15 * (1 - clubLv * 0.10);
  });
  const hcAffinityMod = starters.length > 0 ? Math.max(-8, Math.min(10, Math.round((hcHits / starters.length) * 22))) : 0;
  ensureTeamCoordinators(team);
  const ocArch = getOcArchetypeObj(team.oc && team.oc.archetype);
  const dcArch = getDcArchetypeObj(team.dc && team.dc.archetype);
  const ocIqMul = 0.75 + (((team.oc && team.oc.iq) || 78) - 65) * 0.015;
  const dcIqMul = 0.75 + (((team.dc && team.dc.iq) || 78) - 65) * 0.015;
  const labMult = 1 + labLv * 0.18;
  const rawHb = hcObj.bonus || {};
  const hb = {};
  Object.keys(rawHb).forEach(k => { hb[k] = rawHb[k] > 0 ? Math.round(rawHb[k] * labMult) : rawHb[k]; });
  Object.keys(ocArch.bonus || {}).forEach(k => { hb[k] = (hb[k] || 0) + Math.round(ocArch.bonus[k] * ocIqMul); });
  Object.keys(dcArch.bonus || {}).forEach(k => { hb[k] = (hb[k] || 0) + Math.round(dcArch.bonus[k] * dcIqMul); });

  // スター性オーラ
  const starAvg = avgOf(starters, p => (p.specials && p.specials.star) || 68);
  const starAura = Math.max(0, (starAvg - 72) * 0.28);

  const cl = (v) => Math.min(99, Math.max(40, Math.round(v)));
  const tmwkAvg = avgOf(starters, p => (p.specials && p.specials.teamwork) || 70);
  const poiseAvg = avgOf(starters, p => (p.specials && p.specials.poise) || 70);
  const iqAvg = avgOf(starters, p => (p.stats && p.stats.iq) || 70);

  const econR = getCityEconomyProfile(team);
  const coachSynergy = getCoachSynergyInfo(team);
  const chemistry = cl(tmwkAvg * 0.72 + 15 + adjAffinityMod + hcAffinityMod * 0.75 + continuityBonus + clubLv * 2.2 + (hb.chemistry || 0) + (econR.chemBonus || 0) + (coachSynergy.chemBonus || 0));

  const qb = getPosPlayer(team, 'QB');
  const wrTe = byPos(['WR','TE']);
  const rbFb = byPos(['RB','FB']);
  const ol = byPos(['OL']);
  const dl = byPos(['DL']);
  const lb = byPos(['LB']);
  const db = byPos(['CB','S','DB']);
  const st = byPos(['K','P','LS']);

  // 新規3項目：ロースター層の厚さ・ホーム活用力・アウェイ逆境耐性
  const starterAvg = avgOf(starters, p => p.ovr);
  // v84: 26人ロースターの控え充実度を評価し、層が厚いチームへ攻守・終盤の好影響ボーナスを付与
  const backupTop = [...backups].sort((a, b) => b.ovr - a.ovr).slice(0, 16);
  const backupAvg = avgOf(backupTop, p => p.ovr);
  const gapPenalty = Math.max(0, (starterAvg - backupAvg) - 8) * 1.05;
  const rosterSizeBonus = team.roster.length >= 26 ? 2.5 : 0;
  const rosterDepth = cl(backupAvg * 0.86 + 18 + rosterSizeBonus - gapPenalty + recLv * 2 + (hb.rosterDepth || 0));
  const depthPerfBonus = Math.max(-2.0, Math.min(4.5, (rosterDepth - 74) * 0.22));

  const stSpec = getStadiumSpec(team);
  const homeMastery = cl((stSpec.htaBase || 75) * 0.52 + starAvg * 0.22 + tmwkAvg * 0.26 + continuityBonus * 0.45 + hcAffinityMod * 0.4 + (hb.homeMastery || 0) + (econR.htaBonus || 0) * 1.6);
  const roadResilience = cl(poiseAvg * 0.48 + iqAvg * 0.30 + avgOf(starters, p => (p.specials && p.specials.clutch) || 70) * 0.22 + continuityBonus * 0.35 + (hb.roadResilience || 0));

  const passOff = cl(qb.ovr * 0.45 + avgOf(wrTe, p => p.ovr) * 0.55 + continuityBonus * 0.50 + starAura + hcAffinityMod * 0.35 + depthPerfBonus * 0.65 + (hb.passOff || 0) + (coachSynergy.offBonus || 0));
  const runOff  = cl(avgOf(rbFb, p => p.ovr) * 0.52 + avgOf(ol, p => p.ovr) * 0.48 + continuityBonus * 0.50 + starAura + hcAffinityMod * 0.35 + depthPerfBonus * 0.75 + (hb.runOff || 0) + (coachSynergy.offBonus || 0));
  const passPro = cl(avgOf(ol, p => (p.stats.blk * 0.65 + p.stats.pwr * 0.35)) + continuityBonus * 0.60 + depthPerfBonus * 0.60 + (hb.passPro || 0));
  const passCov = cl(avgOf(db, p => p.ovr) * 0.72 + avgOf(lb, p => p.ovr) * 0.28 + continuityBonus * 0.50 + starAura + hcAffinityMod * 0.35 + depthPerfBonus * 0.65 + (hb.passCov || 0) + (coachSynergy.defBonus || 0));
  const runDef  = cl(avgOf(dl, p => p.ovr) * 0.52 + avgOf(lb, p => p.ovr) * 0.48 + continuityBonus * 0.50 + starAura + depthPerfBonus * 0.75 + (hb.runDef || 0) + (coachSynergy.defBonus || 0));
  const passRush = cl(avgOf(dl, p => (p.stats.pwr * 0.5 + p.stats.acc * 0.5)) * 0.68 + avgOf(lb, p => p.stats.acc) * 0.32 + continuityBonus * 0.40 + (hb.passRush || 0));
  const specialTeams = cl(avgOf(st, p => p.ovr) + continuityBonus * 0.30 + (hb.specialTeams || 0));
  const clutch = cl(avgOf(starters, p => (p.specials && p.specials.clutch) || 70) + starAura + labLv * 1.5 + (hb.clutch || 0) + (econR.agiBonus || 0));
  const discipline = cl(iqAvg * 0.50 + poiseAvg * 0.50 + continuityBonus * 0.40 + hcAffinityMod * 0.4 + labLv * 1.5 + (hb.discipline || 0) + Math.round((econR.chemBonus || 0) * 0.7));

  const hcW = (team.coach && team.coach.weatherRes) || { rain:70, snow:70, wind:70, heat:70, cold:70 };
  const weatherProfile = {};
  let wSum = 0;
  WEATHER_RES_DEFS.forEach(wd => {
    const pAvg = avgOf(starters, p => (p.weatherRes && p.weatherRes[wd.key]) || 68);
    const val = cl(pAvg * 0.68 + (hcW[wd.key] || 70) * 0.32 + pracLv * 3);
    weatherProfile[wd.key] = val;
    wSum += val;
  });
  const weatherRes = cl(wSum / WEATHER_RES_DEFS.length);
  weatherProfile.overall = weatherRes;

  return {
    passOff, runOff, passPro, passCov, runDef, passRush, specialTeams, clutch, discipline, chemistry,
    rosterDepth, homeMastery, roadResilience, weatherRes, weatherProfile,
    starAura: Number(starAura.toFixed(1)),
    affinityMod: Math.round(adjAffinityMod),
    hcAffinityMod,
    coachSynergy,
    continuityBonus: Number(continuityBonus.toFixed(1))
  };
}

// 年齢＆8種成長曲線に基づくオフシーズン成長・衰えエンジン
function applyOffseasonGrowthAllTeams() {
  const physKeys = ['spd','acc','agi','pwr'];
  const skillKeys = ['thp','tha','cth','blk','tak'];

  appState.teams.forEach((team, tIdx) => {
    ensureTeamColorsAndFinance(team, tIdx);
    if (!team.cohesion) team.cohesion = { gamesTogether: 0, seasonsTogether: 0 };
    team.cohesion.seasonsTogether = (team.cohesion.seasonsTogether || 0) + 1;

    const offSurplus = getTeamSurplus(team);
    const offBonus = Number((offSurplus * 0.25).toFixed(1));
    if (offBonus > 0) {
      team.finance.funds = Number((team.finance.funds + offBonus).toFixed(1));
      team.finance.totalSaved = Number(((team.finance.totalSaved || 0) + offBonus).toFixed(1));
      team.finance.lastSurplusAdded = offBonus;
    }

    const gymLv   = getFacilityLevel(team, 'gym');
    const pracLv  = getFacilityLevel(team, 'practice');
    const scoutLv = getFacilityLevel(team, 'scouting');

    const usedNums = new Set(team.roster.map(p => p.num));
    team.roster.forEach((p, pIdx) => {
      p.injuredWeeks = 0; p.injuryStatus = 'healthy'; p.seasonFatigue = 0;
      p.age += 1;

      // 37歳以上は引退→若手ルーキーへ世代交代
      if (p.age >= 37) {
        const seed = (appState.seasonData ? appState.seasonData.year : 2026) * 97 + tIdx * 31 + pIdx * 13;
        const baseTier = Math.min(86, Math.round(66 + scoutLv * 1.5 + Math.floor(seededRand(seed) * 15)));
        const origN = pickPlayerOrigin(seed + 4);
        p.country = origN.country; p.flag = origN.flag; p.region = origN.region;
        p.hometown = generateRegionalHometown(origN.country, seed + 6);
        p.age = 21 + Math.floor(seededRand(seed + 3) * 2);
        p.name = generateRegionalName(origN.country, origN.region, seed + 5).full;
        p.appearance = generateRegionalAppearance(origN.region, origN.country, p.pos, seed + 8);
        p.stats = applyRegionTendencyBalanced(generateStatsForPos(p.pos, baseTier, seed), p.pos, origN.region);
        p.specials = generateSpecialsForTier(baseTier, seed + 11);
        p.ovr = calcOvr(p.pos, p.stats);
        p.grade = calcGrade(p.ovr, p.specials);
        p.draft = generateDraftString(p.ovr, seed);
        p.growthCurve = GROWTH_CURVES[Math.floor(seededRand(seed + 17) * GROWTH_CURVES.length)].id;
        p.personality = PERSONALITIES[Math.floor(seededRand(seed + 19) * PERSONALITIES.length)].id;
        return;
      }

      // 8種類の成長曲線による能力変動デルタ
      const c = p.growthCurve || 'standard';
      const age = p.age;
      let dPhys = 0, dSkill = 0, dIq = 1, dSpec = 0;

      if (c === 'early') {
        if (age <= 24) { dPhys = 2; dSkill = 3; dSpec = 2; }
        else if (age <= 26) { dPhys = 0; dSkill = 1; dSpec = 1; }
        else if (age <= 30) { dPhys = -2; dSkill = -1; }
        else { dPhys = -3; dSkill = -2; dSpec = -1; }
      } else if (c === 'late') {
        if (age <= 25) { dPhys = 1; dSkill = 1; }
        else if (age <= 30) { dPhys = 1; dSkill = 3; dSpec = 2; dIq = 2; }
        else if (age <= 32) { dPhys = 0; dSkill = 1; dSpec = 1; }
        else { dPhys = -2; dSkill = -1; }
      } else if (c === 'prodigy') {
        if (age <= 23) { dPhys = 2; dSkill = 2; dSpec = 2; }
        else if (age <= 27) { dPhys = 0; dSkill = 0; }
        else { dPhys = -2; dSkill = -1; dSpec = -1; }
      } else if (c === 'ironman') {
        if (age <= 26) { dPhys = 1; dSkill = 2; dSpec = 1; }
        else if (age <= 33) { dPhys = 0; dSkill = 0; dSpec = 1; }
        else { dPhys = -1; dSkill = -1; }
      } else if (c === 'second_wind') {
        if (age <= 25) { dPhys = 0; dSkill = 1; }
        else if (age <= 29) { dPhys = 2; dSkill = 4; dSpec = 3; }
        else if (age <= 31) { dPhys = 0; dSkill = 0; }
        else { dPhys = -2; dSkill = -2; }
      } else if (c === 'flash') {
        if (age <= 24) { dPhys = 3; dSkill = 4; dSpec = 3; }
        else if (age <= 26) { dPhys = 0; dSkill = 1; }
        else { dPhys = -3; dSkill = -3; dSpec = -2; }
      } else if (c === 'sage') {
        if (age <= 25) { dPhys = 1; dSkill = 1; dIq = 2; dSpec = 1; }
        else if (age <= 34) { dPhys = -1; dSkill = 1; dIq = 3; dSpec = 2; }
        else { dPhys = -2; dSkill = 0; dIq = 2; dSpec = 1; }
      } else { // standard
        if (age <= 25) { dPhys = 1; dSkill = 2; dSpec = 1; }
        else if (age <= 29) { dPhys = 0; dSkill = 1; dSpec = 1; }
        else if (age <= 32) { dPhys = -2; dSkill = -1; }
        else { dPhys = -3; dSkill = -2; dSpec = -1; }
      }

      const hcGrowthProb = (team.coach ? (getHcTraitObj(team.coach.trait).growthMod || 0.05) : 0.05);
      const hcDevBoost = (age <= 26 && Math.random() < hcGrowthProb) ? 1 : 0;
      const gymBoost = ((gymLv > 0 && dPhys >= 0 && Math.random() < gymLv * 0.15) ? 1 : 0) + (dPhys >= 0 ? hcDevBoost : 0);
      const pracBoost = ((pracLv > 0 && dSkill >= 0 && Math.random() < pracLv * 0.15) ? 1 : 0) + (dSkill >= 0 ? hcDevBoost : 0);
      const cl = (v) => Math.min(99, Math.max(40, Math.round(v)));
      physKeys.forEach(k => p.stats[k] = cl(p.stats[k] + dPhys + gymBoost));
      skillKeys.forEach(k => p.stats[k] = cl(p.stats[k] + dSkill + pracBoost));
      p.stats.iq = cl(p.stats.iq + dIq);
      if (p.specials) {
        p.specials.star = cl(p.specials.star + dSpec);
        p.specials.clutch = cl(p.specials.clutch + (c === 'sage' ? 2 : dSpec));
        p.specials.teamwork = cl(p.specials.teamwork + (c === 'sage' ? 2 : Math.max(0, dSpec)));
        p.specials.poise = cl(p.specials.poise + (age >= 26 ? 1 : dSpec));
        p.specials.durability = cl(p.specials.durability + (c === 'ironman' ? 0 : (age >= 31 ? -2 : 0)));
      }
      p.ovr = calcOvr(p.pos, p.stats);
      p.grade = calcGrade(p.ovr, p.specials);
      p.salary = calcPlayerSalary(p);
    });
  });
}

// =========================================================================
// 5. 気候＆試合状態（デフォルト 0.5x スローモーション）
// =========================================================================
let weather = { type:'clear', label:'☀️ 快晴', wind:2, passMod:1.0, fgMod:1.0, fumbleRate:0.01, htaEnv:0, roofClosed:false };
let matchHTA = { homeBonus: 0, awayPenalty: 0, netAdv: 0, label: 'HTA 均衡' };

// 10種類の天候＋固定/開閉型ドーム対応
const WEATHER_CATALOG = {
  dome:       { type:'dome',       label:'🏟️ ドーム屋内',     wind:0,  passMod:1.04, fgMod:1.05, fumbleRate:0.008, htaEnv:5 },
  clear:      { type:'clear',      label:'☀️ 快晴',           wind:2,  passMod:1.00, fgMod:1.00, fumbleRate:0.010, htaEnv:1 },
  cloudy:     { type:'cloudy',     label:'⛅ 曇り',           wind:5,  passMod:0.99, fgMod:0.98, fumbleRate:0.012, htaEnv:2 },
  light_rain: { type:'light_rain', label:'🌦️ 小雨',           wind:6,  passMod:0.92, fgMod:0.93, fumbleRate:0.025, htaEnv:5 },
  heavy_rain: { type:'heavy_rain', label:'🌧️ 豪雨・スコール', wind:9,  passMod:0.83, fgMod:0.85, fumbleRate:0.048, htaEnv:8 },
  wind:       { type:'wind',       label:'💨 強風',           wind:16, passMod:0.82, fgMod:0.72, fumbleRate:0.018, htaEnv:7 },
  storm:      { type:'storm',      label:'⛈️ 暴風雨',         wind:19, passMod:0.76, fgMod:0.68, fumbleRate:0.055, htaEnv:10 },
  light_snow: { type:'light_snow', label:'🌨️ 小雪',           wind:6,  passMod:0.90, fgMod:0.88, fumbleRate:0.028, htaEnv:6 },
  blizzard:   { type:'blizzard',   label:'❄️ 吹雪・積雪',     wind:14, passMod:0.78, fgMod:0.74, fumbleRate:0.050, htaEnv:11 },
  heat:       { type:'heat',       label:'🔥 酷暑・猛暑',     wind:3,  passMod:0.96, fgMod:1.02, fumbleRate:0.022, htaEnv:8 },
  freeze:     { type:'freeze',     label:'🥶 極寒・氷点下',   wind:10, passMod:0.86, fgMod:0.80, fumbleRate:0.036, htaEnv:10 }
};

function calcCityTempC(team, wType, season = 'winter', isNight = false) {
  const baseByClimate = {
    cold:     season === 'winter' ? 1  : 11,
    warm:     season === 'winter' ? 23 : 30,
    windy:    season === 'winter' ? 5  : 15,
    rainy:    season === 'winter' ? 8  : 16,
    highland: season === 'winter' ? 3  : 14,
    dome:     22,
    mild:     season === 'winter' ? 12 : 20
  };
  let t = baseByClimate[team.climate || 'mild'] ?? 16;
  if (team.region === 'AF') t += 5;
  else if (team.region === 'SA' && team.id !== 'BOG') t += 4;
  else if (team.region === 'EU') t -= 2;
  if (wType === 'blizzard' || wType === 'freeze') t = Math.min(t, -2);
  else if (wType === 'light_snow') t = Math.min(t, 1);
  else if (wType === 'heat') t = Math.max(t, 33);
  else if (wType === 'dome') t = 22;
  if (isNight && wType !== 'dome') t -= 5;
  return Math.round(t + (Math.random() - 0.5) * 4);
}

function rollWeatherForStadium(team, season = 'winter', isNight = false) {
  const spec = getStadiumSpec(team);
  if (spec.roof === 'dome') {
    return { ...WEATHER_CATALOG.dome, roofClosed: true, wind: 0, windDirDeg: 0, windDirLabel: '無風', tempC: 22 };
  }

  const r = Math.random();
  let key = 'clear';
  if (team.climate === 'cold') {
    if (season === 'winter') {
      key = r < 0.28 ? 'blizzard' : (r < 0.50 ? 'light_snow' : (r < 0.72 ? 'freeze' : (r < 0.86 ? 'wind' : 'cloudy')));
    } else {
      key = r < 0.16 ? 'light_snow' : (r < 0.36 ? 'freeze' : (r < 0.58 ? 'wind' : (r < 0.78 ? 'cloudy' : 'clear')));
    }
  } else if (team.climate === 'rainy') {
    key = r < 0.24 ? 'heavy_rain' : (r < 0.46 ? 'light_rain' : (r < 0.62 ? 'storm' : (r < 0.82 ? 'cloudy' : 'clear')));
  } else if (team.climate === 'windy') {
    key = r < 0.34 ? 'wind' : (r < 0.54 ? 'storm' : (r < 0.72 ? 'light_rain' : (r < 0.86 ? 'cloudy' : 'clear')));
  } else if (team.climate === 'highland') {
    if (season === 'winter') {
      key = r < 0.30 ? 'blizzard' : (r < 0.52 ? 'freeze' : (r < 0.72 ? 'light_snow' : 'clear'));
    } else {
      key = r < 0.20 ? 'wind' : (r < 0.45 ? 'cloudy' : 'clear');
    }
  } else if (team.climate === 'warm') {
    if (season === 'autumn') {
      key = r < 0.34 ? 'heat' : (r < 0.54 ? 'heavy_rain' : (r < 0.70 ? 'storm' : (r < 0.85 ? 'cloudy' : 'clear')));
    } else {
      key = r < 0.22 ? 'heavy_rain' : (r < 0.38 ? 'light_rain' : (r < 0.55 ? 'heat' : (r < 0.75 ? 'cloudy' : 'clear')));
    }
  } else {
    key = r < 0.15 ? 'light_rain' : (r < 0.26 ? 'heavy_rain' : (r < 0.38 ? 'wind' : (r < 0.62 ? 'cloudy' : 'clear')));
  }

  // 開閉型ドームは雨・雪・暴風雨・極寒・酷暑のときに屋根を自動閉鎖
  const badForRoof = ['light_rain','heavy_rain','storm','light_snow','blizzard','freeze','heat'].includes(key);
  if (spec.roof === 'retractable' && badForRoof) {
    return { ...WEATHER_CATALOG.dome, label:'🏟️ 開閉ドーム(閉鎖)', roofClosed: true, htaEnv: 6, wind: 0, windDirDeg: 0, windDirLabel: '無風', tempC: 22 };
  }
  const base = { ...(WEATHER_CATALOG[key] || WEATHER_CATALOG.clear), roofClosed: false };
  const dirObj = WIND_DIRS[Math.floor(Math.random() * WIND_DIRS.length)];
  const jitter = Math.round((Math.random() - 0.5) * 4);
  base.wind = Math.max(1, base.wind + jitter);
  base.windDirDeg = dirObj.deg;
  base.windDirLabel = dirObj.label;
  if (spec.roof === 'retractable') base.label = `🏟️開閉(開放) ${base.label}`;
  if (team.climate === 'highland') base.fgMod = Number((base.fgMod * 1.10).toFixed(2));
  base.tempC = calcCityTempC(team, base.type, season, isNight);
  return base;
}

// v73: NFL公式QBパサーレイティング計算 (0.0〜158.3 / 試投0時は0.0 / NaN完全防止)
function calcQbPasserRating(comp, att, yds, td, ints) {
  const aN = Number(att || 0);
  if (!Number.isFinite(aN) || aN <= 0) return 0.0;
  const cN = Number(comp || 0), yN = Number(yds || 0), tN = Number(td || 0), iN = Number(ints || 0);
  const clamp2375 = (v) => Math.max(0, Math.min(2.375, Number.isFinite(v) ? v : 0));
  const a = clamp2375(((cN / aN) - 0.3) * 5.0);
  const b = clamp2375(((yN / aN) - 3.0) * 0.25);
  const c = clamp2375((tN / aN) * 20.0);
  const d = clamp2375(2.375 - ((iN / aN) * 25.0));
  let r = ((a + b + c + d) / 6.0) * 100.0;
  // v94: 上位QBのパサーレイティング過大インフレを抑え、現実的なリーグ水準（平均80〜90台・上位105〜115前後）へ調整
  if (r > 88) {
    r = 88 + (r - 88) * 0.62;
  }
  return Number.isFinite(r) ? Number(r.toFixed(1)) : 0.0;
}

// v73: 変動制ホームタウンアドバンテージ(HTA)算出（強化版アップセット対応 ＆ スーパーボウル中立地HTA=0）
function calcMatchHTA(homeTeam, awayTeam, wth, isNeutralSite = false) {
  if (isNeutralSite) {
    return { homeBonus: 0, awayPenalty: 0, netAdv: 0, envIntensity: 0, pct: 0, isNeutral: true, label: '🏟️ 中立地・HTA無効' };
  }
  const hSpec = getStadiumSpec(homeTeam);
  const aSpec = getStadiumSpec(awayTeam);
  const hR = calcTeamRatings(homeTeam);
  const aR = calcTeamRatings(awayTeam);

  let envIntensity = (wth.htaEnv || 2) + 1.0;
  if (hSpec.turf !== aSpec.turf) envIntensity += 3.5;
  if (hSpec.turf === 'worn') envIntensity += 2.5;
  if (hSpec.roof === 'dome' || wth.roofClosed) envIntensity += 3.5;
  if (homeTeam.climate === 'highland') envIntensity += 4.5;

  const rawHomeBoost = ((hR.homeMastery - 66) * 0.0028) * (1 + envIntensity * 0.06);
  const rawAwayPen   = Math.max(0, ((86 - aR.roadResilience) * 0.0025) * (1 + envIntensity * 0.07));
  const netAdv = Math.max(-0.03, Math.min(0.18, rawHomeBoost + rawAwayPen * 0.68));
  const pct = Math.round(netAdv * 100);
  const label = pct >= 10 ? `🏟️ 超強HTA +${pct}%` : (pct >= 5 ? `🏟️ 強HTA +${pct}%` : `🏟️ HTA +${pct}%`);
  return { homeBonus: rawHomeBoost, awayPenalty: rawAwayPen, netAdv, envIntensity, pct, isNeutral: false, label };
}

function getEffectiveWeatherForTeam(team, baseW) {
  const r = calcTeamRatings(team);
  const wp = r.weatherProfile || { rain:70, snow:70, wind:70, heat:70, cold:70, overall:70 };
  const t = baseW.type;
  let resVal = wp.overall || 70;
  if (t === 'light_rain' || t === 'heavy_rain') resVal = wp.rain;
  else if (t === 'storm') resVal = Math.round((wp.rain + wp.wind) * 0.5);
  else if (t === 'light_snow') resVal = wp.snow;
  else if (t === 'blizzard') resVal = Math.round((wp.snow + wp.cold) * 0.5);
  else if (t === 'wind') resVal = wp.wind;
  else if (t === 'heat') resVal = wp.heat;
  else if (t === 'freeze') resVal = wp.cold;

  const isBad = !['clear','cloudy','dome'].includes(t);
  const mitigate = isBad ? Math.max(0, Math.min(0.65, (resVal - 50) / 70)) : 0;
  const buff = (isBad && resVal >= 86) ? (resVal - 84) * 0.0025 : 0;

  // 相対風（追い風・向かい風・横風）と強風耐性(weatherRes.wind)の連動計算
  const rw = getRelativeWind(baseW, (typeof match !== 'undefined' && typeof match.attackDir === 'number') ? match.attackDir : 0);
  const windMit = Math.max(0, Math.min(0.60, ((wp.wind || 70) - 50) / 75));
  const tailFactor = rw.along > 0 ? (rw.along * 0.0085) : 0; // 追い風は飛距離・成功率UP
  const headPen    = rw.along < 0 ? (Math.abs(rw.along) * 0.0105 * (1 - windMit)) : 0; // 向かい風は低下
  const crossPen   = Math.abs(rw.cross) * 0.0075 * (1 - windMit); // 横風は精度低下
  const crossDrift = rw.cross * 0.14 * (1 - windMit * 0.65); // パス着弾点＆弾道の横流れ(ヤード)

  let passMod = baseW.passMod < 1 ? (1 - (1 - baseW.passMod) * (1 - mitigate)) + buff : baseW.passMod;
  let fgMod   = baseW.fgMod < 1 ? (1 - (1 - baseW.fgMod) * (1 - mitigate)) + buff : baseW.fgMod;
  passMod = Math.max(0.62, Math.min(1.14, passMod + tailFactor * 0.7 - headPen - crossPen * 0.85));
  fgMod   = Math.max(0.58, Math.min(1.18, fgMod + tailFactor * 1.15 - headPen * 1.25 - crossPen * 1.0));

  const fumbleRate = baseW.fumbleRate > 0.01 ? Math.max(0.008, 0.01 + (baseW.fumbleRate - 0.01) * (1 - mitigate)) : baseW.fumbleRate;
  const speedMod = (t === 'heat' || t === 'freeze' || t === 'blizzard' || t === 'heavy_rain')
    ? (1 - 0.045 * (1 - mitigate) + buff)
    : (1 + buff * 0.5);
  return { passMod, fgMod, fumbleRate, speedMod, resVal, rw, crossDrift, tailFactor, headPen };
}

const SPEED_STEPS = [0.4, 1.0, 1.5];
let speedIdx = 0; // 初期値 0.4x スローモーション

let match = {
  quarter: 1, clockSec: QUARTER_SEC, userScore: 0, oppScore: 0,
  possession: 'user', down: 1, toGo: 10, losYard: 25, playStartLosYard: 25,
  attackDir: 0, // 0=前半(北向き攻撃), 180=後半(南向き攻撃)
  userTimeouts: 3, oppTimeouts: 3, clockStopped: false,
  offTimeoutBuff: null, defIceKicker: false,
  otState: null, otPending: false,
  twoMinWarnDone: { 2: false, 4: false },
  penalties: { user: 0, opp: 0, userYds: 0, oppYds: 0 },
  activeFlag: null,
  halfSwitchPending: false,
  secondHalfReceiver: 'opp',
  playHistory: { userOff: [], oppOff: [], userDef: [], oppDef: [] },
  gameOver: false, autoMode: false,
  offFormFilter: 'I-Form', offGroupFilter: 'run',
  defFormFilter: '4-3', defConceptFilter: 'man',
  selectedOffPlayId: DEFAULT_OFFENSE_PLAYS[0].id,
  selectedDefPlayId: DEFENSE_PLAYBOOK[0].id,
  seasonContext: null,
  attendance: null,
  playByPlayLog: [],
  noHuddleUser: false,
  halftimeAdj: { user: 0, opp: 0 },
  garbageTimeAnnounced: false
};
let halftimeAnimState = null;
let autoTimer = null;


function createEmptyGameStats() {
  const mk = () => ({
    plays:0, totalYds:0, passYds:0, passComp:0, passAtt:0, passTD:0,
    rushYds:0, rushAtt:0, rushTD:0, retAtt:0, retYds:0, retTD:0,
    puntAtt:0, puntYds:0, puntNetYds:0, puntTB:0, puntIn20:0, puntIn10:0,
    koAtt:0, koYds:0, koLz:0, koTB:0, koO20:0, koOppStartSum:0,
    fgAtt:0, fgMade:0, fgLong:0, patAtt:0, patMade:0,
    firstDowns:0, thirdAtt:0, thirdConv:0, sacks:0, tov:0, intsThrown:0, defInts:0, fumbleForce:0, fumbleRec:0, fumblesLost:0, topSec:0, players:{}
  });
  return { user: mk(), opp: mk() };
}

function ensureLivePlayerEntry(sideObj, p) {
  if (!p) return null;
  const key = p.id || `${p.pos}_${p.num}_${p.name}`;
  if (!sideObj.players[key]) {
    sideObj.players[key] = {
      name: p.name, pos: p.pos, num: p.num,
      passAtt:0, passComp:0, passYds:0, passTD:0, passInts:0, rushYds:0, rushTD:0, recYds:0, recTD:0,
      retAtt:0, retYds:0, retTD:0,
      puntAtt:0, puntYds:0, puntNetYds:0, puntTB:0, puntIn20:0, puntIn10:0,
      koAtt:0, koYds:0, koLz:0, koTB:0, koO20:0, koOppStartSum:0,
      fgAtt:0, fgMade:0, fgLong:0, patAtt:0, patMade:0,
      sacks:0, ints:0, fumbleForce:0, fumbleRec:0, fumblesLost:0
    };
  }
  return sideObj.players[key];
}

function recordPuntStat(side, team, player, grossYds, netYds, isTB = false, oppStartYd = 20, countIn20 = true) {
  if (!player) return;
  const gY = Math.max(0, Math.round(Number(grossYds || 0)));
  const nY = Math.round(Number(netYds || 0));
  const in20 = (countIn20 && !isTB && oppStartYd >= 1 && oppStartYd <= 19) ? 1 : 0;
  const in10 = (countIn20 && !isTB && oppStartYd >= 1 && oppStartYd <= 9) ? 1 : 0;
  const tb = isTB ? 1 : 0;
  if (!match.gameStats) match.gameStats = createEmptyGameStats();
  const sObj = match.gameStats[side];
  if (sObj) {
    sObj.puntAtt = (sObj.puntAtt || 0) + 1;
    sObj.puntYds = (sObj.puntYds || 0) + gY;
    sObj.puntNetYds = (sObj.puntNetYds || 0) + nY;
    sObj.puntTB = (sObj.puntTB || 0) + tb;
    sObj.puntIn20 = (sObj.puntIn20 || 0) + in20;
    sObj.puntIn10 = (sObj.puntIn10 || 0) + in10;
    const pE = ensureLivePlayerEntry(sObj, player);
    if (pE) {
      pE.puntAtt = (pE.puntAtt || 0) + 1;
      pE.puntYds = (pE.puntYds || 0) + gY;
      pE.puntNetYds = (pE.puntNetYds || 0) + nY;
      pE.puntTB = (pE.puntTB || 0) + tb;
      pE.puntIn20 = (pE.puntIn20 || 0) + in20;
      pE.puntIn10 = (pE.puntIn10 || 0) + in10;
    }
  }
  const sd = appState.seasonData;
  if (match.seasonContext && sd && sd.phase !== 'setup' && typeof ensurePlayerStatEntry === 'function' && team) {
    const pS = ensurePlayerStatEntry(sd, team.id, player);
    pS.puntAtt = (pS.puntAtt || 0) + 1;
    pS.puntYds = (pS.puntYds || 0) + gY;
    pS.puntNetYds = (pS.puntNetYds || 0) + nY;
    pS.puntTB = (pS.puntTB || 0) + tb;
    pS.puntIn20 = (pS.puntIn20 || 0) + in20;
    pS.puntIn10 = (pS.puntIn10 || 0) + in10;
    if (typeof addCareerDelta === 'function') {
      addCareerDelta(player, 'puntAtt', 1);
      addCareerDelta(player, 'puntYds', gY);
      addCareerDelta(player, 'puntNetYds', nY);
      if (tb) addCareerDelta(player, 'puntTB', 1);
      if (in20) addCareerDelta(player, 'puntIn20', 1);
      if (in10) addCareerDelta(player, 'puntIn10', 1);
    }
  }
  updateLiveStatsUI();
}

function recordKickoffStat(side, team, player, kickYds, inLandingZone = false, isTB = false, oppStartYd = 30) {
  if (!player) return;
  const kY = Math.max(0, Math.round(Number(kickYds || 0)));
  const startY = Math.max(1, Math.min(99, Math.round(Number(oppStartYd || 30))));
  const lz = inLandingZone ? 1 : 0;
  const tb = isTB ? 1 : 0;
  const o20 = (startY < 20) ? 1 : 0;
  if (!match.gameStats) match.gameStats = createEmptyGameStats();
  const sObj = match.gameStats[side];
  if (sObj) {
    sObj.koAtt = (sObj.koAtt || 0) + 1;
    sObj.koYds = (sObj.koYds || 0) + kY;
    sObj.koLz = (sObj.koLz || 0) + lz;
    sObj.koTB = (sObj.koTB || 0) + tb;
    sObj.koO20 = (sObj.koO20 || 0) + o20;
    sObj.koOppStartSum = (sObj.koOppStartSum || 0) + startY;
    const pE = ensureLivePlayerEntry(sObj, player);
    if (pE) {
      pE.koAtt = (pE.koAtt || 0) + 1;
      pE.koYds = (pE.koYds || 0) + kY;
      pE.koLz = (pE.koLz || 0) + lz;
      pE.koTB = (pE.koTB || 0) + tb;
      pE.koO20 = (pE.koO20 || 0) + o20;
      pE.koOppStartSum = (pE.koOppStartSum || 0) + startY;
    }
  }
  const sd = appState.seasonData;
  if (match.seasonContext && sd && sd.phase !== 'setup' && typeof ensurePlayerStatEntry === 'function' && team) {
    const pS = ensurePlayerStatEntry(sd, team.id, player);
    pS.koAtt = (pS.koAtt || 0) + 1;
    pS.koYds = (pS.koYds || 0) + kY;
    pS.koLz = (pS.koLz || 0) + lz;
    pS.koTB = (pS.koTB || 0) + tb;
    pS.koO20 = (pS.koO20 || 0) + o20;
    pS.koOppStartSum = (pS.koOppStartSum || 0) + startY;
    if (typeof addCareerDelta === 'function') {
      addCareerDelta(player, 'koAtt', 1);
      addCareerDelta(player, 'koYds', kY);
      if (lz) addCareerDelta(player, 'koLz', 1);
      if (tb) addCareerDelta(player, 'koTB', 1);
      if (o20) addCareerDelta(player, 'koO20', 1);
      addCareerDelta(player, 'koOppStartSum', startY);
    }
  }
  updateLiveStatsUI();
}

function recordFgPatStat(side, team, player, kind, distYd, isMade) {
  if (!player) return;
  const dY = Math.max(0, Math.round(Number(distYd || 0)));
  const made = isMade ? 1 : 0;
  if (!match.gameStats) match.gameStats = createEmptyGameStats();
  const sObj = match.gameStats[side];
  if (sObj) {
    if (kind === 'fg') {
      sObj.fgAtt = (sObj.fgAtt || 0) + 1;
      sObj.fgMade = (sObj.fgMade || 0) + made;
      if (isMade) sObj.fgLong = Math.max(sObj.fgLong || 0, dY);
    } else {
      sObj.patAtt = (sObj.patAtt || 0) + 1;
      sObj.patMade = (sObj.patMade || 0) + made;
    }
    const pE = ensureLivePlayerEntry(sObj, player);
    if (pE) {
      if (kind === 'fg') {
        pE.fgAtt = (pE.fgAtt || 0) + 1;
        pE.fgMade = (pE.fgMade || 0) + made;
        if (isMade) pE.fgLong = Math.max(pE.fgLong || 0, dY);
      } else {
        pE.patAtt = (pE.patAtt || 0) + 1;
        pE.patMade = (pE.patMade || 0) + made;
      }
    }
  }
  const sd = appState.seasonData;
  if (match.seasonContext && sd && sd.phase !== 'setup' && typeof ensurePlayerStatEntry === 'function' && team) {
    const pS = ensurePlayerStatEntry(sd, team.id, player);
    if (kind === 'fg') {
      pS.fgAtt = (pS.fgAtt || 0) + 1;
      pS.fgMade = (pS.fgMade || 0) + made;
      if (isMade) pS.fgLong = Math.max(pS.fgLong || 0, dY);
    } else {
      pS.patAtt = (pS.patAtt || 0) + 1;
      pS.patMade = (pS.patMade || 0) + made;
    }
    if (typeof addCareerDelta === 'function') {
      if (kind === 'fg') {
        addCareerDelta(player, 'fgAtt', 1);
        if (made) addCareerDelta(player, 'fgMade', 1);
        if (isMade && sd.careerPlayerStats && sd.careerPlayerStats[player.id]) {
          sd.careerPlayerStats[player.id].fgLong = Math.max(sd.careerPlayerStats[player.id].fgLong || 0, dY);
        }
      } else {
        addCareerDelta(player, 'patAtt', 1);
        if (made) addCareerDelta(player, 'patMade', 1);
      }
    }
  }
  updateLiveStatsUI();
}

function formatPuntSummaryCell(s) {
  const att = s.puntAtt || 0;
  if (!att) return '0回';
  const avg = (s.puntYds / att).toFixed(1);
  const net = ((s.puntNetYds || 0) / att).toFixed(1);
  const in20Pct = Math.round(((s.puntIn20 || 0) / att) * 100);
  return `${att}回 平均${avg}/Net${net}Y • IN20:${s.puntIn20||0}(${in20Pct}%)${s.puntIn10?` IN10:${s.puntIn10}`:''}`;
}

function formatKoSummaryCell(s) {
  const att = s.koAtt || 0;
  if (!att) return '0回';
  const avgY = (s.koYds / att).toFixed(1);
  const lzPct = Math.round(((s.koLz || 0) / att) * 100);
  const o20Pct = Math.round(((s.koO20 || 0) / att) * 100);
  const oppStart = ((s.koOppStartSum || 0) / att).toFixed(1);
  return `${att}回 ${avgY}Y • LZ:${lzPct}% O20:${o20Pct}% 開始${oppStart}Y`;
}

function formatFgPatSummaryCell(s) {
  const fA = s.fgAtt || 0, fM = s.fgMade || 0, pA = s.patAtt || 0, pM = s.patMade || 0;
  const fTxt = fA > 0 ? `FG ${fM}/${fA}(${Math.round((fM/fA)*100)}%${s.fgLong?` 最長${s.fgLong}Y`:''})` : 'FG 0/0';
  const pTxt = pA > 0 ? `PAT ${pM}/${pA}` : 'PAT 0/0';
  return `${fTxt} • ${pTxt}`;
}

function getPlayoffRoundMeta(ctx = null) {
  const sc = ctx || (typeof match !== 'undefined' ? match.seasonContext : null);
  if (!sc || sc.type !== 'playoff') return { isPlayoff: false, roundKey: '', title: '', shortTitle: '', badge: '', themeCls: '', subtitle: '' };
  const rk = sc.roundKey || (appState.seasonData && appState.seasonData.playoffs ? ['wc','div','conf','sb'][appState.seasonData.playoffs.round] : 'wc') || 'wc';
  const map = {
    wc:   { title: 'WILD CARD ROUND', shortTitle: 'WILD CARD', badge: '🔥 WILD CARD', themeCls: 'po-wc',   subtitle: 'WIN OR GO HOME — プレイオフ1回戦' },
    div:  { title: 'DIVISIONAL ROUND', shortTitle: 'DIVISIONAL', badge: '⚡ DIVISIONAL', themeCls: 'po-div',  subtitle: 'WIN OR GO HOME — 地区決勝進出を懸けた死闘' },
    conf: { title: 'CONFERENCE CHAMPIONSHIP', shortTitle: 'CONF CHAMP', badge: '👑 CONF FINAL', themeCls: 'po-conf', subtitle: 'WIN OR GO HOME — 世界決勝への最終関門' },
    sb:   { title: 'WORLD CHAMPIONSHIP BOWL', shortTitle: 'CHAMPIONSHIP', badge: '🏆 WORLD BOWL', themeCls: 'po-sb',   subtitle: 'THE ULTIMATE STAGE — 世界王座決定戦' }
  };
  const m = map[rk] || map.wc;
  return { isPlayoff: true, roundKey: rk, ...m };
}

function recordReturnStat(side, team, player, yards, isTD = false) {
  if (!player) return;
  const yds = Math.max(0, Math.round(Number(yards || 0)));
  if (!match.gameStats) match.gameStats = createEmptyGameStats();
  const sObj = match.gameStats[side];
  if (sObj) {
    sObj.retAtt = (sObj.retAtt || 0) + 1;
    sObj.retYds = (sObj.retYds || 0) + yds;
    if (isTD) sObj.retTD = (sObj.retTD || 0) + 1;
    const pE = ensureLivePlayerEntry(sObj, player);
    if (pE) {
      pE.retAtt = (pE.retAtt || 0) + 1;
      pE.retYds = (pE.retYds || 0) + yds;
      if (isTD) pE.retTD = (pE.retTD || 0) + 1;
    }
  }
  const sd = appState.seasonData;
  if (match.seasonContext && sd && sd.phase !== 'setup' && typeof ensurePlayerStatEntry === 'function' && team) {
    const pS = ensurePlayerStatEntry(sd, team.id, player);
    pS.retAtt = (pS.retAtt || 0) + 1;
    pS.retYds = (pS.retYds || 0) + yds;
    if (isTD) pS.retTD = (pS.retTD || 0) + 1;
    if (typeof addCareerDelta === 'function') {
      addCareerDelta(player, 'retAtt', 1);
      addCareerDelta(player, 'retYds', yds);
      if (isTD) addCareerDelta(player, 'retTD', 1);
    }
  }
  updateLiveStatsUI();
}

function updateLiveGameStatsFromPlay(res, clkStep) {
  if (!match.gameStats) match.gameStats = createEmptyGameStats();
  const offSide = match.possession;
  const defSide = offSide === 'user' ? 'opp' : 'user';
  const oS = match.gameStats[offSide];
  const dS = match.gameStats[defSide];
  const yds = Math.round(Number(res.yards || 0));
  const offTeam = getActiveOffTeam();
  const defTeam = getActiveDefTeam();

  oS.plays = (oS.plays || 0) + 1;
  oS.topSec += Math.max(0, Math.round(Number(clkStep || 0)));

  const isThirdDown = (match.down === 3);
  const converted = (res.type === 'td' || (res.type !== 'interception' && res.type !== 'fumble' && yds >= match.toGo));
  if (isThirdDown) {
    oS.thirdAtt = (oS.thirdAtt || 0) + 1;
    if (converted) oS.thirdConv = (oS.thirdConv || 0) + 1;
  }

  const qb = getPosPlayer(offTeam, 'QB');
  const rb = getPosPlayer(offTeam, 'RB');
  // v82: 実際に捕球した選手（RBチェックダウン・WR2/3・TE・指定1st含む）を正確に参照
  const actualRecObj = (typeof ball !== 'undefined' && ball && ball.holder && ball.holder.id !== 'QB')
    ? ball.holder
    : ((typeof ball !== 'undefined' && ball && ball.targetRec) ? ball.targetRec : null);
  const recId = (actualRecObj && actualRecObj.id) || (activeOffPlay && activeOffPlay.primary) || 'WR1';
  const rec = (actualRecObj && actualRecObj.rosterRef)
    ? actualRecObj.rosterRef
    : (recId === 'RB' ? rb
      : (recId === 'WR2' ? getPosPlayer(offTeam, 'WR', 1)
      : (recId === 'WR3' ? getPosPlayer(offTeam, 'WR', 2)
      : (recId === 'TE' ? getPosPlayer(offTeam, 'TE', 0) : getPosPlayer(offTeam, 'WR', 0)))));
  const dl = getPosPlayer(defTeam, 'DL');
  const db = getPosPlayer(defTeam, 'DB');

  const isPass = activeOffPlay && activeOffPlay.type === 'pass';
  if (isPass) {
    if (res.isSack) {
      oS.totalYds = Math.round(oS.totalYds + yds);
      dS.sacks++;
      const dlE = ensureLivePlayerEntry(dS, dl);
      if (dlE) dlE.sacks++;
      if (res.type === 'fumble') {
        oS.tov++; oS.fumblesLost = (oS.fumblesLost || 0) + 1;
        dS.fumbleForce = (dS.fumbleForce || 0) + 1; dS.fumbleRec = (dS.fumbleRec || 0) + 1;
        if (dlE) { dlE.fumbleForce = (dlE.fumbleForce || 0) + 1; dlE.fumbleRec = (dlE.fumbleRec || 0) + 1; }
      }
    } else if (res.type === 'interception') {
      oS.passAtt++;
      oS.tov++;
      oS.intsThrown = (oS.intsThrown || 0) + 1;
      dS.defInts = (dS.defInts || 0) + 1;
      const qbE = ensureLivePlayerEntry(oS, qb);
      if (qbE) { qbE.passAtt++; qbE.passInts = (qbE.passInts || 0) + 1; }
      const dbE = ensureLivePlayerEntry(dS, db);
      if (dbE) dbE.ints++;
    } else if (res.type === 'incomplete') {
      oS.passAtt++;
      const qbE = ensureLivePlayerEntry(oS, qb);
      if (qbE) qbE.passAtt++;
    } else {
      oS.passAtt++;
      oS.passComp++;
      oS.passYds = Math.round(oS.passYds + yds);
      oS.totalYds = Math.round(oS.totalYds + yds);
      if (res.type === 'td') oS.passTD++;
      const qbE = ensureLivePlayerEntry(oS, qb);
      if (qbE) { qbE.passAtt++; qbE.passComp++; qbE.passYds = Math.round(qbE.passYds + yds); if (res.type === 'td') qbE.passTD++; }
      const recE = ensureLivePlayerEntry(oS, rec);
      if (recE) { recE.recYds = Math.round(recE.recYds + yds); if (res.type === 'td') recE.recTD++; }
      if (res.type === 'fumble') {
        oS.tov++; oS.fumblesLost = (oS.fumblesLost || 0) + 1;
        dS.fumbleForce = (dS.fumbleForce || 0) + 1; dS.fumbleRec = (dS.fumbleRec || 0) + 1;
        if (recE) recE.fumblesLost = (recE.fumblesLost || 0) + 1;
        const lbDef = getPosPlayer(defTeam, 'LB');
        const ffE = ensureLivePlayerEntry(dS, lbDef || dl);
        const frE = ensureLivePlayerEntry(dS, db || lbDef);
        if (ffE) ffE.fumbleForce = (ffE.fumbleForce || 0) + 1;
        if (frE) frE.fumbleRec = (frE.fumbleRec || 0) + 1;
      }
    }
  } else {
    oS.rushAtt++;
    oS.rushYds = Math.round(oS.rushYds + yds);
    oS.totalYds = Math.round(oS.totalYds + yds);
    if (res.type === 'td') oS.rushTD++;
    const rbE = ensureLivePlayerEntry(oS, rb);
    if (rbE) { rbE.rushYds = Math.round(rbE.rushYds + yds); if (res.type === 'td') rbE.rushTD++; }
    if (res.type === 'fumble') {
      oS.tov++; oS.fumblesLost = (oS.fumblesLost || 0) + 1;
      dS.fumbleForce = (dS.fumbleForce || 0) + 1; dS.fumbleRec = (dS.fumbleRec || 0) + 1;
      if (rbE) rbE.fumblesLost = (rbE.fumblesLost || 0) + 1;
      const lbDef = getPosPlayer(defTeam, 'LB');
      const ffE = ensureLivePlayerEntry(dS, dl || lbDef);
      const frE = ensureLivePlayerEntry(dS, lbDef || db);
      if (ffE) ffE.fumbleForce = (ffE.fumbleForce || 0) + 1;
      if (frE) frE.fumbleRec = (frE.fumbleRec || 0) + 1;
    }
  }

  if (converted) {
    oS.firstDowns++;
  }
  updateLiveStatsUI();
}

function formatThirdDownStr(s) {
  const att = s.thirdAtt || 0, conv = s.thirdConv || 0;
  const pct = att > 0 ? Math.round((conv / att) * 100) : 0;
  return `${conv}/${att} (${pct}%)`;
}

function updateLiveStatsUI() {
  const sumEl = document.getElementById('live-stats-summary');
  const drwEl = document.getElementById('live-stats-drawer');
  if (!sumEl || !drwEl) return;
  if (!match.gameStats) match.gameStats = createEmptyGameStats();
  const uTeam = getTeam(appState.userTeamId), oTeam = getTeam(appState.oppTeamId);
  const u = match.gameStats.user, o = match.gameStats.opp;
  const uTot = Math.round(u.totalYds || 0), uPas = Math.round(u.passYds || 0), uRsh = Math.round(u.rushYds || 0);
  const oTot = Math.round(o.totalYds || 0), oPas = Math.round(o.passYds || 0), oRsh = Math.round(o.rushYds || 0);
  sumEl.textContent = `📊 ${uTeam.abbr} ${uTot}YD (パス${uPas}/ラン${uRsh}) | ${oTeam.abbr} ${oTot}YD (パス${oPas}/ラン${oRsh})`;

  const fmtTop = (sec) => `${Math.floor(sec/60)}:${String(Math.floor(sec%60)).padStart(2,'0')}`;
  const topPerformers = (sideObj) => {
    const list = Object.values(sideObj.players || {});
    if (list.length === 0) return '<span class="small-hint">記録なし</span>';
    return list
      .sort((a, b) => (b.passYds + b.rushYds + b.recYds + (b.retYds||0)*0.9 + (b.retTD||0)*40 + b.sacks*25 + b.ints*30) - (a.passYds + a.rushYds + a.recYds + (a.retYds||0)*0.9 + (a.retTD||0)*40 + a.sacks*25 + a.ints*30))
      .slice(0, 3)
      .map(p => {
        const parts = [];
        const pY = Math.round(p.passYds || 0), rY = Math.round(p.rushYds || 0), cY = Math.round(p.recYds || 0);
        if (pY) parts.push(`パス${pY}YD${p.passTD?`(${p.passTD}TD)`:''}`);
        if (rY) parts.push(`ラン${rY}YD${p.rushTD?`(${p.rushTD}TD)`:''}`);
        if (cY) parts.push(`捕球${cY}YD${p.recTD?`(${p.recTD}TD)`:''}`);
        if (p.retYds) parts.push(`RET${Math.round(p.retYds)}YD${p.retTD?`(${p.retTD}TD)`:''}`);
        if (p.sacks) parts.push(`${p.sacks}サック`);
        if (p.ints)  parts.push(`${p.ints}INT`);
        return `<div>#${p.num} ${p.name}(${p.pos}): <b style="color:#fde047;">${parts.join(' / ') || '出場'}</b></div>`;
      }).join('');
  };

  drwEl.innerHTML = `
    <table class="lstat-table">
      <thead>
        <tr><th>${uTeam.abbr} (YOU)</th><th>チームスタッツ</th><th>${oTeam.abbr} (CPU)</th></tr>
      </thead>
      <tbody>
        <tr><td><b>${uTot} YD</b></td><td>総獲得ヤード</td><td><b>${oTot} YD</b></td></tr>
        <tr><td>${u.plays || 0} 回</td><td>総攻撃プレー数</td><td>${o.plays || 0} 回</td></tr>
        <tr><td>${uPas} YD (${u.passComp}/${u.passAtt})</td><td>パス獲得 / 成功</td><td>${oPas} YD (${o.passComp}/${o.passAtt})</td></tr>
        <tr><td>${uRsh} YD (${u.rushAtt}回)</td><td>ラン獲得 / 回数</td><td>${oRsh} YD (${o.rushAtt}回)</td></tr>
        <tr><td>${Math.round(u.retYds||0)} YD (${u.retAtt||0}回${u.retTD?`/${u.retTD}TD`:''})</td><td>リターン獲得 / 回数</td><td>${Math.round(o.retYds||0)} YD (${o.retAtt||0}回${o.retTD?`/${o.retTD}TD`:''})</td></tr>
        <tr><td style="font-size:0.72rem;">${formatPuntSummaryCell(u)}</td><td>パント (IN20%)</td><td style="font-size:0.72rem;">${formatPuntSummaryCell(o)}</td></tr>
        <tr><td style="font-size:0.72rem;">${formatKoSummaryCell(u)}</td><td>キックオフ (LZ/O20)</td><td style="font-size:0.72rem;">${formatKoSummaryCell(o)}</td></tr>
        <tr><td style="font-size:0.72rem;">${formatFgPatSummaryCell(u)}</td><td>FG / PAT 成功</td><td style="font-size:0.72rem;">${formatFgPatSummaryCell(o)}</td></tr>
        <tr><td>${u.firstDowns}</td><td>1stダウン獲得</td><td>${o.firstDowns}</td></tr>
        <tr><td>${formatThirdDownStr(u)}</td><td>3rdダウン成功率</td><td>${formatThirdDownStr(o)}</td></tr>
        <tr><td style="color:#38bdf8;font-weight:900;">${calcQbPasserRating(u.passComp, u.passAtt, u.passYds, u.passTD, u.intsThrown || 0).toFixed(1)}</td><td>🎯 QBレイティング</td><td style="color:#38bdf8;font-weight:900;">${calcQbPasserRating(o.passComp, o.passAtt, o.passYds, o.passTD, o.intsThrown || 0).toFixed(1)}</td></tr>
        <tr><td>${u.sacks} / ${u.defInts || 0} / ${u.fumbleForce || 0}FF・${u.fumbleRec || 0}FR</td><td>🛡️ SCK / 奪INT / FF・FR</td><td>${o.sacks} / ${o.defInts || 0} / ${o.fumbleForce || 0}FF・${o.fumbleRec || 0}FR</td></tr>
        <tr><td>${u.tov} (被INT:${u.intsThrown || 0} / 失F:${u.fumblesLost || 0})</td><td>💥 GIVE AWAY (喪失)</td><td>${o.tov} (被INT:${o.intsThrown || 0} / 失F:${o.fumblesLost || 0})</td></tr>
        ${(() => {
          const uTA = (u.defInts || 0) + (u.fumbleRec || 0), oTA = (o.defInts || 0) + (o.fumbleRec || 0);
          const uGA = (u.intsThrown || 0) + (u.fumblesLost || 0), oGA = (o.intsThrown || 0) + (o.fumblesLost || 0);
          const uDiff = uTA - uGA, oDiff = oTA - oGA;
          const fmtD = (v) => `<b style="color:${v>0?'#4ade80':(v<0?'#f87171':'#e2e8f0')};">${v>0?'+'+v:(v<0?v:'±0')}</b>`;
          return `<tr><td>TA:${uTA} / GA:${uGA} (${fmtD(uDiff)})</td><td>⚖️ TO収支 (+/-)</td><td>TA:${oTA} / GA:${oGA} (${fmtD(oDiff)})</td></tr>`;
        })()}
        <tr><td style="color:#fbbf24;">${(match.penalties && match.penalties.user) || 0}回 (${(match.penalties && match.penalties.userYds) || 0}YD)</td><td>🚩 反則 / ペナルティYD</td><td style="color:#fbbf24;">${(match.penalties && match.penalties.opp) || 0}回 (${(match.penalties && match.penalties.oppYds) || 0}YD)</td></tr>
        <tr><td>${fmtTop(u.topSec)}</td><td>ボール支配時間</td><td>${fmtTop(o.topSec)}</td></tr>
      </tbody>
    </table>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:6px;font-size:0.77rem;">
      <div style="background:#0f172a;padding:5px;border-radius:6px;"><div style="color:var(--cyan);font-weight:900;margin-bottom:2px;">⭐ ${uTeam.abbr} 個人成績</div>${topPerformers(u)}</div>
      <div style="background:#0f172a;padding:5px;border-radius:6px;"><div style="color:#fca5a5;font-weight:900;margin-bottom:2px;">⭐ ${oTeam.abbr} 個人成績</div>${topPerformers(o)}</div>
    </div>
  `;
}

document.getElementById('live-stats-strip').onclick = () => {
  const drw = document.getElementById('live-stats-drawer');
  const lbl = document.getElementById('live-stats-toggle-lbl');
  if (!drw) return;
  const isOpen = drw.classList.toggle('open');
  if (lbl) lbl.textContent = isOpen ? '▲ 閉じる' : '▼ 詳細';
  updateLiveStatsUI();
};

function resetMatch(rerollWeather = true, seasonCtx = null, withOpening = false) {
  if (autoTimer) { clearTimeout(autoTimer); autoTimer = null; }
  match.seasonContext = seasonCtx;
  const homeTeam = (seasonCtx && !seasonCtx.userIsHome) ? getTeam(appState.oppTeamId) : getTeam(appState.userTeamId);
  const awayTeam = (homeTeam.id === appState.userTeamId) ? getTeam(appState.oppTeamId) : getTeam(appState.userTeamId);
  const isNeutralSb = !!(seasonCtx && (seasonCtx.isNeutralSite || seasonCtx.roundKey === 'sb'));
  const sbHostId = (seasonCtx && seasonCtx.neutralHostTeamId)
    || (isNeutralSb && appState.seasonData && appState.seasonData.playoffs && appState.seasonData.playoffs.sbHostTeamId)
    || null;
  const venueTeam = (isNeutralSb && sbHostId && getTeam(sbHostId)) ? getTeam(sbHostId) : homeTeam;
  match.isNeutralSite = isNeutralSb;
  match.neutralHostTeamId = isNeutralSb ? venueTeam.id : null;
  match.isNightGame = !!(seasonCtx && (seasonCtx.isNightGame || isNeutralSb));
  if (rerollWeather) weather = rollWeatherForStadium(venueTeam, appState.season, match.isNightGame);
  const uSMon = getTeamSeasonMomentum(getTeam(appState.userTeamId));
  const oSMon = getTeamSeasonMomentum(getTeam(appState.oppTeamId));
  const amb = (appState.seasonData && appState.seasonData.activeMediaBuff) || null;
  const mediaMomAdd = amb ? Number(amb.momBonus || 0) : 0;
  match.momentum = {
    user: Math.max(-2, Math.min(3, Math.round(uSMon * 0.6) + mediaMomAdd)),
    opp:  Math.max(-2, Math.min(2, Math.round(oSMon * 0.6)))
  };
  matchHTA = calcMatchHTA(homeTeam, awayTeam, weather, isNeutralSb);
  resolveMatchKitColors(homeTeam, awayTeam);
  matchBurstState = {
    [homeTeam.id]: rollMatchBursts(homeTeam),
    [awayTeam.id]: rollMatchBursts(awayTeam)
  };
  // v66: テレビ特集注目選手バフ（主要能力+3〜+5相当の試合限定覚醒）
  if (amb && amb.featuredPlayerId) {
    const uT = getTeam(appState.userTeamId);
    const fp = uT && uT.roster ? uT.roster.find(x => x.id === amb.featuredPlayerId) : null;
    if (fp) {
      if (!Array.isArray(matchBurstState[uT.id])) matchBurstState[uT.id] = [];
      if (!matchBurstState[uT.id].some(b => b.id === fp.id)) {
        matchBurstState[uT.id].push({ id: fp.id, num: fp.num, name: fp.name, pos: fp.pos, bonus: Number(amb.statBonus || 4), isMediaSpotlight: true });
      }
    }
  }
  match.quarter = 1; match.clockSec = QUARTER_SEC; match.userScore = 0; match.oppScore = 0;
  match.possession = 'user'; match.down = 1; match.toGo = 10; match.losYard = 25; match.playStartLosYard = 25;
  match.attackDir = 0; match.userTimeouts = 3; match.oppTimeouts = 3; match.clockStopped = false;
  match.offTimeoutBuff = null; match.defIceKicker = false;
  match.preSnapAudible = { overridePrimaryId: null, runDir: 'orig', runStyle: 'normal', defFocus: 'normal', keyMarkId: null, playId: null };
  match.otState = null; match.otPending = false;
  match.twoMinWarnDone = { 2: false, 4: false };
  match.penalties = { user: 0, opp: 0, userYds: 0, oppYds: 0 };
  match.activeFlag = null;
  match.gameStats = createEmptyGameStats();
  match.attendance = calcMatchAttendance(homeTeam, awayTeam, weather, seasonCtx);
  if (amb && amb.attBonusPct > 0 && homeTeam.id === appState.userTeamId && match.attendance) {
    const cap = Math.round(match.attendance.count / Math.max(0.1, (match.attendance.pct || 80) / 100));
    const newPct = Math.min(100, Math.round((match.attendance.pct || 80) + amb.attBonusPct));
    match.attendance.pct = newPct;
    match.attendance.count = Math.min(cap, Math.round(cap * (newPct / 100)));
    if (newPct >= 98) match.attendance.sellout = true;
  }
  match.playByPlayLog = [];
  match.noHuddleUser = false;
  match.halftimeAdj = { user: 0, opp: 0 };
  match.garbageTimeAnnounced = false;
  // v83: 連戦による累積疲労（p.seasonFatigue: 0〜42%）を試合開始時の初期疲労へ引き継ぐ（第1シードBYE明けは0%スタート）
  matchFatigue = {};
  [getTeam(appState.userTeamId), getTeam(appState.oppTeamId)].forEach(tm => {
    if (!tm || !tm.roster) return;
    tm.roster.forEach(pl => {
      const sf = Math.min(42, Math.max(0, Number(pl.seasonFatigue || 0)));
      if (sf > 0) matchFatigue[pl.id] = sf;
    });
  });
  match.halfSwitchPending = false; match.secondHalfReceiver = 'opp'; match.playHistory = { userOff: [], oppOff: [], userDef: [], oppDef: [] }; halftimeAnimState = null; match.gameOver = false;
  updateLiveStatsUI();
  updateScoreboardUI();
  renderGameFiltersAndPlays();
  setupFormation();
  const uBursts = matchBurstState[appState.userTeamId] || [];
  const burstMsg = uBursts.length > 0 ? ` | 🔥ジム覚醒: ${uBursts.map(b => '#'+b.num+'(+'+b.bonus+')').join(',')}` : '';
  const kitMsg = matchKitState.autoAdjusted ? ` | 🎨${matchKitState.note}` : '';
  const spotMsg = (seasonCtx && seasonCtx.spotPrize)
    ? ` | 💰特別マッチ: ${seasonCtx.spotPrize.sponsorIcon}${seasonCtx.spotPrize.sponsorName} 勝者+$${seasonCtx.spotPrize.prizeAmt.toFixed(1)}M`
    : '';
  appState.gameMode = 'season';
  appState.seasonScene = 'gameday';
  updateModeStripUI();
  const attTxt = match.attendance ? ` / 👥${match.attendance.count.toLocaleString()}人(${match.attendance.pct}%${match.attendance.sellout?'🔥満員':''})` : '';
  setTicker('キックオフ！ 1st & 10 から試合開始', `${homeTeam.stadium}${attTxt} / ${weather.label}${spotMsg}${burstMsg}${kitMsg}`, '#38bdf8');
  if (withOpening) openPreGameBroadcast(seasonCtx);
}

function formatYard(yd) { return yd === 50 ? '50YD' : (yd < 50 ? `自陣${yd}` : `敵陣${100 - yd}`); }
function formatClock(sec) {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`;
}

function updateScoreboardUI() {
  const uTeam = getTeam(appState.userTeamId), oTeam = getTeam(appState.oppTeamId);
  const uRender = getRenderTeamForMatch(uTeam), oRender = getRenderTeamForMatch(oTeam);
  document.getElementById('sb-user-logo').innerHTML = createHelmetSVG(uRender, 26, 'right');
  document.getElementById('sb-user-abbr').textContent = uTeam.abbr;
  document.getElementById('sb-user-score').textContent = match.userScore;
  document.getElementById('sb-opp-logo').innerHTML = createHelmetSVG(oRender, 26, 'left');
  document.getElementById('sb-opp-abbr').textContent = oTeam.abbr;
  document.getElementById('sb-opp-score').textContent = match.oppScore;

  document.getElementById('sb-user-box').classList.toggle('has-ball', match.possession === 'user');
  document.getElementById('sb-opp-box').classList.toggle('has-ball', match.possession === 'opp');

  // v77: 両軍の残りタイムアウト3本バー（OT時は2本）を常時描画
  const maxToCnt = match.otState ? 2 : 3;
  const renderToBars = (rem) => Array.from({ length: maxToCnt }, (_, i) => `<span class="to-pip ${i < (rem || 0) ? 'on' : ''}"></span>`).join('');
  const sbUserTo = document.getElementById('sb-user-to');
  const sbOppTo  = document.getElementById('sb-opp-to');
  if (sbUserTo) sbUserTo.innerHTML = renderToBars(match.userTimeouts);
  if (sbOppTo)  sbOppTo.innerHTML  = renderToBars(match.oppTimeouts);

  const otS = match.otState;
  const otPhaseTag = otS
    ? (otS.phase === 'sudden_death' ? ' [SUDDEN DEATH]' : (otS.phase === 'second_poss' ? ' [2nd POSS]' : ' [1st POSS]'))
    : '';
  const clkLabel = match.gameOver
    ? (otS ? 'FINAL / OT' : 'FINAL')
    : (otS ? `OT${otS.period} ${formatClock(match.clockSec)}` : `Q${match.quarter} ${formatClock(match.clockSec)}`);
  document.getElementById('sb-clock').textContent = clkLabel;
  const ord = ['','1st','2nd','3rd','4th'][match.down] || '1st';
  const gTxt = (match.losYard + match.toGo >= 100) ? 'Goal' : match.toGo;
  const toBuffNote = (match.offTimeoutBuff && match.offTimeoutBuff.side === match.possession) ? ' • ⏱️TO作戦UP' : '';
  document.getElementById('sb-down').textContent = `${ord} & ${gTxt} • ${formatYard(match.losYard)} (${match.possession === 'user' ? '自軍' : 'CPU'})${otPhaseTag}${toBuffNote}`;

  const venueT = (match.isNeutralSite && match.neutralHostTeamId && getTeam(match.neutralHostTeamId))
    ? getTeam(match.neutralHostTeamId)
    : ((match.seasonContext && match.seasonContext.userIsHome === false) ? oTeam : uTeam);
  const vSpec = getStadiumSpec(venueT);
  const turfLabel = { natural:'天然芝', artificial:'人工芝', hybrid:'ハイブリッド芝', worn:'荒れた芝' }[vSpec.turf] || '天然芝';
  const roofLabel = { open:'屋外', dome:'ドーム', retractable:'開閉式' }[vSpec.roof] || '屋外';
  const rw = getRelativeWind(weather, match.attackDir);
  const dirTag = match.attackDir === 0 ? '前半(北攻)' : '後半(南攻)';
  const neutTag = match.isNeutralSite ? '【中立地・HTA無効】' : '';
  document.getElementById('sb-stadium').textContent = `🏟️ ${venueT.stadium}${neutTag} (${roofLabel}/${turfLabel}) • ${dirTag}`;
  const tempStr = typeof weather.tempC === 'number' ? ` ${weather.tempC}℃` : '';
  document.getElementById('sb-weather').textContent = `${weather.label}${tempStr} / ${rw.speed > 0 ? rw.relLabel + rw.speed + 'm/s' : '無風'}`;
  const attEl = document.getElementById('sb-attendance');
  if (attEl && match.attendance) {
    attEl.textContent = `👥 ${match.attendance.count.toLocaleString()}人${match.attendance.sellout ? '🔥' : `(${match.attendance.pct}%)`}`;
  }
  const cfTxt = document.getElementById('cf-score-txt');
  if (cfTxt) {
    const clkStr = clkLabel;
    cfTxt.textContent = `${uTeam.abbr} ${match.userScore} - ${match.oppScore} ${oTeam.abbr} | ${clkStr} | ${ord}&${gTxt} ${formatYard(match.losYard)}`;
  }
  const isTwoMinNow = !match.gameOver && (match.quarter === 2 || match.quarter === 4) && match.clockSec <= 120;
  const isRedZoneNow = !match.gameOver && match.losYard >= 80;
  const isFourthNow = !match.gameOver && match.down === 4;
  const isThirdNow = !match.gameOver && match.down === 3;

  const poMeta = getPlayoffRoundMeta();
  const sbEl = document.getElementById('topbar');
  const poStrip = document.getElementById('po-banner-strip');
  if (sbEl) {
    sbEl.classList.toggle('po-mode', poMeta.isPlayoff);
    sbEl.classList.remove('po-wc', 'po-div', 'po-conf', 'po-sb');
    if (poMeta.isPlayoff && poMeta.themeCls) sbEl.classList.add(poMeta.themeCls);
  }
  if (poStrip) {
    if (poMeta.isPlayoff) {
      poStrip.style.display = 'flex';
      poStrip.innerHTML = `<span class="po-round-badge">${poMeta.badge}</span><span class="po-win-tag">WIN OR GO HOME</span><span class="po-sub-txt">${poMeta.title}</span>`;
    } else {
      poStrip.style.display = 'none';
    }
  }
  const fsEl = document.getElementById('field-stage');
  if (fsEl) {
    fsEl.classList.toggle('clutch-redzone', isRedZoneNow);
    fsEl.classList.toggle('clutch-2min', !isRedZoneNow && isTwoMinNow);
    fsEl.classList.toggle('clutch-3rd', !isRedZoneNow && !isTwoMinNow && (isThirdNow || isFourthNow));
  }

  // スタジアム全面背景イラストの更新（拡大モードでフル表示）
  const bgArtEl = document.getElementById('stage-bg-art');
  if (bgArtEl && typeof AssetManager !== 'undefined') {
    const bgHomeTeam = (match.seasonContext && !match.seasonContext.userIsHome) ? oTeam : uTeam;
    let bgSrc = null;
    if (match.isNightGame && AssetManager.getSrc('event_primetime') && (!weather || ['clear','cloudy','dome'].includes(weather.type))) {
      bgSrc = AssetManager.getSrc('event_primetime');
    } else {
      bgSrc = AssetManager.getSrc(AssetManager.getStadiumArtKey(bgHomeTeam, weather));
    }
    if (bgSrc) {
      bgArtEl.style.backgroundImage = `url('${bgSrc}')`;
    }
  }

  const mm = match.momentum || { user: 0, opp: 0 };
  const uSharePct = Math.round(Math.max(15, Math.min(85, 50 + (mm.user - mm.opp) * 10)));
  const isGarbUI = (typeof isGarbageTimeNow === 'function') ? isGarbageTimeNow() : false;
  const isNhUI   = (typeof isNoHuddleNow === 'function') ? isNoHuddleNow(match.possession) : false;
  let centerBadgeHtml = match.isNightGame
    ? '<span class="night-badge">🌙 PRIMETIME</span>'
    : '<span class="day-badge">☀️ DAY</span>';
  if (isGarbUI && !match.gameOver) centerBadgeHtml = '<span class="clutch-pill garbage">🛡️ 主力温存</span>';
  else if (isNhUI && !match.gameOver) centerBadgeHtml = '<span class="clutch-pill nohuddle">⚡ NO-HUDDLE</span>';
  else if (isRedZoneNow) centerBadgeHtml = '<span class="clutch-pill redzone">🚨 RED ZONE</span>';
  else if (isTwoMinNow) centerBadgeHtml = '<span class="clutch-pill twomin">⏱️ 2-MIN DRILL</span>';
  else if (isFourthNow) centerBadgeHtml = `<span class="clutch-pill fourth">⚡ 4TH &amp; ${gTxt}</span>`;
  else if (isThirdNow) centerBadgeHtml = `<span class="clutch-pill third">🔥 3RD &amp; ${gTxt}</span>`;

  const mU = document.getElementById('mom-user-ui');
  const mO = document.getElementById('mom-opp-ui');
  const mT = document.getElementById('mom-tod-badge');
  if (mU && mO && mT) {
    mU.innerHTML = `<span class="mom-helmet-wrap ${match.possession==='user'?'has-ball-glow':''}">${createHelmetSVG(uRender, 22, 'right')}${renderMomentumGaugeHTML(mm.user, uTeam.abbr)}</span>`;
    mO.innerHTML = `<span class="mom-helmet-wrap ${match.possession==='opp'?'has-ball-glow':''}">${renderMomentumGaugeHTML(mm.opp, oTeam.abbr)}${createHelmetSVG(oRender, 22, 'left')}</span>`;
    mT.innerHTML = centerBadgeHtml;
  }

  // 画面拡大モード用・両軍ヘルメット対峙オーバーレイHUD
  const expU = document.getElementById('exp-vs-user');
  const expO = document.getElementById('exp-vs-opp');
  const expC = document.getElementById('exp-vs-center');
  if (expU && expO && expC) {
    const clkStrExp = match.gameOver ? 'FINAL' : `Q${match.quarter} ${formatClock(match.clockSec)}`;
    expU.innerHTML = `${createHelmetSVG(uRender, 34, 'right')}<div><div class="exp-vs-score">${match.userScore}</div><div class="exp-vs-meta">${uTeam.abbr} ${match.possession==='user'?'🏈':''}</div><div class="exp-to-bars">${renderToBars(match.userTimeouts)}</div></div>`;
    expO.innerHTML = `${createHelmetSVG(oRender, 34, 'left')}<div><div class="exp-vs-score">${match.oppScore}</div><div class="exp-vs-meta">${match.possession==='opp'?'🏈':''} ${oTeam.abbr}</div><div class="exp-to-bars" style="justify-content:flex-end;">${renderToBars(match.oppTimeouts)}</div></div>`;
    expC.innerHTML = `
      <div style="display:flex;align-items:center;gap:5px;font-size:0.75rem;font-weight:900;color:#fde047;">
        <span>${clkStrExp}</span>
        <span>${ord}&amp;${gTxt} ${formatYard(match.losYard)}</span>
      </div>
      <div class="vs-clash-bar"><div class="vs-clash-u" style="width:${uSharePct}%;"></div><div class="vs-clash-o" style="width:${100-uSharePct}%;"></div></div>
      <div>${centerBadgeHtml}</div>
    `;
  }

  const wArrow = document.getElementById('wind-arrow');
  const wTxt = document.getElementById('wind-hud-txt');
  if (wArrow && wTxt) {
    if (rw.speed <= 0) {
      wArrow.textContent = '●'; wArrow.style.transform = 'rotate(0deg)';
      wTxt.textContent = `無風 (${dirTag})`;
    } else {
      wArrow.textContent = '↑';
      wArrow.style.transform = `rotate(${Math.round(rw.relDeg)}deg)`;
      wTxt.textContent = `${rw.dirLabel} ${rw.speed}m/s (${rw.relLabel})`;
    }
  }

  ['mute-btn', 'mode-mute-btn'].forEach(mid => {
    const mBtn = document.getElementById(mid);
    if (mBtn) {
      mBtn.textContent = appState.soundMuted ? '🔇 音OFF' : '🔊 音ON';
      mBtn.classList.toggle('muted', !!appState.soundMuted);
    }
  });

  const isUserOff = match.possession === 'user' && !match.gameOver;
  document.getElementById('punt-btn').disabled = !isUserOff || isSimulating || !!halftimeAnimState;
  document.getElementById('fg-btn').disabled = !isUserOff || isSimulating || !!halftimeAnimState;
  const t4b = document.getElementById('trick4-btn');
  if (t4b) t4b.disabled = !isUserOff || isSimulating || !!halftimeAnimState;
  const toBtn = document.getElementById('to-btn');
  if (toBtn) {
    toBtn.textContent = `⏱️TO(${match.userTimeouts})`;
    toBtn.disabled = match.gameOver || isSimulating || !!halftimeAnimState || match.userTimeouts <= 0 || match.clockStopped;
  }
  const nhBtn = document.getElementById('nohuddle-btn');
  if (nhBtn) {
    const nhActive = !!match.noHuddleUser || ((typeof isAutoNoHuddleActive === 'function') && match.possession === 'user' && isAutoNoHuddleActive('user'));
    nhBtn.classList.toggle('on', nhActive);
    nhBtn.textContent = nhActive ? '⚡ノーハドルON' : '⚡ノーハドル';
    nhBtn.disabled = match.gameOver;
  }
  document.getElementById('snap-btn').textContent = match.gameOver ? '🔄 再戦' : '🏈 SNAP!';
  const cfSnap = document.getElementById('cf-snap-btn');
  if (cfSnap) {
    cfSnap.textContent = match.gameOver ? '🔄 再戦' : '🏈 SNAP';
    cfSnap.disabled = isSimulating || !!halftimeAnimState;
  }
  const skipRestBtn = document.getElementById('skip-rest-btn');
  if (skipRestBtn) {
    skipRestBtn.disabled = match.gameOver || isSimulating || !!halftimeAnimState;
  }
}

// =========================================================================
// v51: 専属秘書システム（全8タイプ・状況自動診断アドバイス・いつでも交代可能）
// =========================================================================
const SECRETARY_CATALOG = [
  {
    id: 'sec_1', name: 'エレナ', role: '王道エリート秘書', icon: '📋', color: '#1d4ed8',
    specialty: '経営・編成・試合準備の総合サポート',
    bio: '丁寧で知的な敬語でGMを支える万能エリート秘書。優先課題をバランス良く整理して報告します。',
    open: 'GM、現在のチーム状況を確認いたしました。',
    close: 'ご判断の参考になさってくださいませ。'
  },
  {
    id: 'sec_2', name: 'ミナ', role: 'データ分析官・アナリスト', icon: '📊', color: '#0284c7',
    specialty: '数値・戦術相性・勝率＆コスパ分析',
    bio: '冷静沈着なロジカル派。戦術相性・期待値・費用対効果の観点から最適解を提示します。',
    open: '最新の集計データを解析しました。結論から申し上げます。',
    close: '期待値ベースで見ても、この手が最も合理的です。'
  },
  {
    id: 'sec_3', name: 'ハルカ', role: '熱血チアリーダー系マネージャー', icon: '📣', color: '#d97706',
    specialty: 'モメンタム・選手育成・ファン動員',
    bio: '明るく情熱的なムードメーカー！チームの勢いと選手の成長、スタジアムの盛り上がりを全力応援します。',
    open: 'GM、お疲れさまです！今日もチームを最高に盛り上げていきましょう！',
    close: 'きっと最高のシーズンになりますよ！一緒に頑張りましょう！'
  },
  {
    id: 'sec_4', name: 'ソフィア', role: '国際派バイリンガル広報', icon: '🌍', color: '#7c3aed',
    specialty: '世界36球団の経済・スポンサー・同国選手優遇',
    bio: 'グローバルな視点を持つ洗練された広報ディレクター。スポンサー戦略や同国選手優遇に精通しています。',
    open: 'Good day, GM. グローバル市場と球団ブランディングの視点からご報告です。',
    close: '世界36球団の中で一歩リードするための重要なポイントですわ。'
  },
  {
    id: 'sec_5', name: 'マーガレット', role: 'ベテラン女性顧問・球団アドバイザー', icon: '🏛️', color: '#475569',
    specialty: '15季王朝運営・世代交代・維持費管理',
    bio: '長年の球団経営を知る優雅で頼れる女性顧問。目先の勝利だけでなく15シーズン続く黄金期の礎を築きます。',
    open: 'お呼びでしょうか、GM。長期的な王朝建設の視点から助言いたしますわ。',
    close: '焦らず着実な一手こそが、名門球団への王道でございますわ。'
  },
  {
    id: 'sec_6', name: 'アオイ', role: '財務・キャップスペシャリスト', icon: '💹', color: '#0f766e',
    specialty: '総年俸・余剰貯金・施設維持費の収支管理',
    bio: '数字に厳しい現実派の財務スペシャリスト。無駄な出費を抑え、施設投資の原資をしっかり確保します。',
    open: 'GM、最新の収支バランスシートを精査しました。現実的な数字をお伝えします。',
    close: '健全なキャッシュフローが、結果的に最強の戦力を作りますよ。'
  },
  {
    id: 'sec_7', name: 'リナ', role: '若手スカウトインターン', icon: '⏱️', color: '#16a34a',
    specialty: 'ドラフト発掘・成長曲線・RS発掘',
    bio: 'フットワーク抜群の若手スカウト！原石や晩成型の逸材、電光リターナーの発掘に目を輝かせます。',
    open: 'GM！グラウンドとスカウト網からホットな情報を拾ってきました！',
    close: '掘り出し物を見つけたらすぐ報告しますね！ワクワクします！'
  },
  {
    id: 'sec_8', name: 'レイナ', role: 'クールな敏腕ネゴシエーター', icon: '🤝', color: '#9f1239',
    specialty: '契約更改・FA獲得・トレードの駆け引き',
    bio: '頼れる姉御肌の凄腕交渉人。選手や他球団GMとの駆け引きで、チームに有利な条件を引き出します。',
    open: 'GM、交渉のテーブルにつく前に押さえておくべき要点があるわ。',
    close: '主導権はこっちが握るのよ。強気でいきましょ。'
  }
];

const _secretaryAdviceCursor = {}; // contextKey -> index

// v68: 専属秘書8人の超大物トレード交渉プロファイル（得意・不得意＆テーマ適正）
const SECRETARY_TRADE_PROFILES = {
  sec_1: {
    rating: '○ バランス交渉', tier: 'good', valBonus: 1.5, extraOfferChance: 0.35,
    prefThemes: ['balanced', 'offense', 'defense'],
    pitchNote: '他球団のニーズと自軍の戦力バランスを丁寧に精査し、手堅い大型パッケージをまとめました。'
  },
  sec_2: {
    rating: '◎ データ最適解', tier: 'great', valBonus: 2.6, extraOfferChance: 0.55,
    prefThemes: ['youth', 'balanced'],
    pitchNote: '年齢曲線と年俸コスパを算出しました。期待値ベースで自軍が大きく得をする組み合わせです。'
  },
  sec_3: {
    rating: '△ 交渉やや不得手（安全志向）', tier: 'weak', valBonus: -1.6, extraOfferChance: 0.15,
    prefThemes: ['balanced'],
    pitchNote: '大型交渉は少し緊張しますが、チームの雰囲気を壊しにくい安全寄りのパッケージを探してきました！'
  },
  sec_4: {
    rating: '◎ スター獲得・広報特化', tier: 'great', valBonus: 2.3, extraOfferChance: 0.50,
    prefThemes: ['winnow', 'offense'],
    pitchNote: '全米メディアが飛びつく話題性とスター性を重視し、華やかなブロックバスター案を交渉しましたわ。'
  },
  sec_5: {
    rating: '○ 王朝再建・世代交代', tier: 'good', valBonus: 2.0, extraOfferChance: 0.45,
    prefThemes: ['youth', 'defense'],
    pitchNote: '目先の勝敗だけでなく数年後の黄金期を見据え、世代交代に資する大型案を厳選いたしましたわ。'
  },
  sec_6: {
    rating: '◎ キャップ圧縮の鬼', tier: 'great', valBonus: 2.5, extraOfferChance: 0.50,
    prefThemes: ['balanced', 'youth'],
    pitchNote: '総年俸の圧迫を解消しつつ戦力を落とさない、財務目線で極めて優秀なパッケージをまとめました。'
  },
  sec_7: {
    rating: '◎ 若手発掘の目利き', tier: 'great', valBonus: 2.7, extraOfferChance: 0.65,
    prefThemes: ['youth', 'offense'],
    pitchNote: '他球団で燻っている22〜24歳の原石を複数絡めた、将来性抜群の大型トレード案を拾ってきました！'
  },
  sec_8: {
    rating: '★ 超大物交渉の切り札', tier: 'elite', valBonus: 4.0, extraOfferChance: 0.85,
    prefThemes: ['winnow', 'offense', 'defense'],
    pitchNote: '相手GMの弱みに付け込んで有利な条件を引き出したわ。リーグを揺るがす超大物案件よ。'
  }
};

function getSecretaryTradeProfile(secId) {
  const id = secId || (appState && appState.secretaryId) || 'sec_1';
  return SECRETARY_TRADE_PROFILES[id] || SECRETARY_TRADE_PROFILES.sec_1;
}

function getCurrentSecretary() {
  const id = (appState && appState.secretaryId) || 'sec_1';
  return SECRETARY_CATALOG.find(s => s.id === id) || SECRETARY_CATALOG[0];
}

function buildSecretaryAdviceList(contextKey, team) {
  const t = team || getTeam(appState.userTeamId);
  if (!t) return [];
  ensureTeamColorsAndFinance(t);
  const sec = getCurrentSecretary();
  const sd = appState.seasonData || {};
  const funds = Number((t.finance && t.finance.funds) || 0);
  const payroll = getTeamPayroll(t);
  const surplus = getTeamSurplus(t);
  const facTotalLv = getTeamFacilityTotalLevel(t);
  const annualUpkeep = getTeamAnnualUpkeep(t);
  const scoutLv = getFacilityLevel(t, 'scouting');
  const warLv = getFacilityLevel(t, 'warroom');
  const medLv = getFacilityLevel(t, 'medical');
  const pracLv = getFacilityLevel(t, 'practice');
  const injuredList = (t.roster || []).filter(p => p.injuredWeeks > 0);
  const expCnt = (t.roster || []).filter(p => (p.contractYears || 0) === 0).length;
  const homeCountry = getTeamHomeCountry(t);
  const homeCnt = (t.roster || []).filter(p => isHomeCountryPlayer(t, p)).length;
  const wt = appState.weeklyTraining || { offIds: [], defIds: [] };
  const rsCount = (t.roster || []).filter(p => typeof getReturnSpecialistTraits === 'function' && getReturnSpecialistTraits(p).isRS).length;

  // ポジション別戦力・年齢の診断
  const corePos = ['QB','RB','WR','TE','OL','DL','LB','CB','S'];
  let weakPos = 'OL', weakOvr = 999, oldPos = 'QB', oldAge = 0;
  corePos.forEach(pos => {
    const grp = (t.roster || []).filter(p => p.pos === pos).sort((a, b) => b.ovr - a.ovr);
    const topOvr = grp[0] ? grp[0].ovr : 60;
    const avgAge = grp.length ? grp.reduce((a, p) => a + (p.age || 25), 0) / grp.length : 25;
    if (topOvr < weakOvr) { weakOvr = topOvr; weakPos = pos; }
    if (avgAge > oldAge) { oldAge = avgAge; oldPos = pos; }
  });

  // 1. ドラフト助言
  const recStrat = weakPos === 'QB' ? 'QB最優先' : (['OL','DL'].includes(weakPos) ? 'トレンチ支配(OL/DL)' : (['CB','S'].includes(weakPos) ? 'セカンダリー強化' : '総合バランス重視'));
  const draftCore = `自軍で最も手薄なのは <b>${weakPos}</b>（主力評価 ${valToRank(weakOvr)}）、高齢化が進んでいるのは <b>${oldPos}</b>（平均 ${oldAge.toFixed(1)}歳）です。スカウト施設は <b>Lv.${scoutLv}</b> なので、予測レンジを見極めつつ「<b>${recStrat}</b>」方針がおすすめ。${rsCount < 2 ? '⚡電光リターナーや🧤マフ知らず持ちのRS候補も狙い目です！' : `現在RS適性選手が${rsCount}名おりリターン陣は頼もしいです。`}`;

  // 2. 施設拡充メリット助言
  const upgradeable = FACILITY_DEFS
    .map(f => ({ f, lv: getFacilityLevel(t, f.id), cost: getFacilityLevel(t, f.id) < FACILITY_MAX_LV ? f.costs[getFacilityLevel(t, f.id)] : 9999 }))
    .filter(x => x.lv < FACILITY_MAX_LV);
  const affordable = upgradeable.filter(x => funds >= x.cost).sort((a, b) => a.lv - b.lv);
  let facCore = '';
  if (affordable.length > 0) {
    const best = affordable[0];
    const meritMap = {
      warroom: '全プレーの戦術相性＆作戦理解度が底上げされ、格上撃破に直結',
      medical: '試合中のケガ発生率と離脱週数を大幅に削減',
      practice: '若手の週次成長＋雨・雪・強風など悪天候耐性を強化',
      scouting: 'ドラフト予測誤差の縮小＋新人能力ボーナス発掘',
      gym: '試合中のフィジカル覚醒バフ＆オフの身体能力成長UP',
      recovery: '後半のスタミナ維持＆連戦の疲労回復スピード向上',
      clubhouse: '選手＆HC間の性格衝突を緩和しケミストリー向上',
      coachlab: 'HC特性・規律・クラッチ力の効果を大幅増幅'
    };
    facCore = `現在資金 <b>$${funds.toFixed(1)}M</b> で <b>${best.f.icon}${best.f.name} Lv.${best.lv + 1}</b>（$${best.cost.toFixed(1)}M）へ強化可能です！メリットは「<b>${meritMap[best.f.id] || best.f.desc}</b>」。なお施設合計 Lv.${facTotalLv}/48 で年間維持費は <b>-$${annualUpkeep.toFixed(1)}M</b> なので、資金余力と相談して段階的に拡充しましょう。`;
  } else if (upgradeable.length > 0) {
    const cheapest = [...upgradeable].sort((a, b) => a.cost - b.cost)[0];
    facCore = `施設合計 <b>Lv.${facTotalLv}/48</b>（年間維持費 <b>-$${annualUpkeep.toFixed(1)}M</b>）。次の強化候補 ${cheapest.f.icon}${cheapest.f.name}（$${cheapest.cost.toFixed(1)}M）まであと <b>$${Math.max(0, cheapest.cost - funds).toFixed(1)}M</b> です。総年俸を抑えて余剰貯金やスポンサー特別マッチ賞金を貯めましょう。`;
  } else {
    facCore = `全8施設が最大グレード <b>Lv.48/48</b> に到達しています！年間維持費 <b>-$${annualUpkeep.toFixed(1)}M</b> を安定して賄えるよう、スポンサー契約と勝率維持を続けましょう。`;
  }

  // 3. 契約・FA・財政助言
  const contractCore = `${expCnt > 0 ? `契約満了の選手が <b>${expCnt}名</b> います！流出前に交渉ルームで引き留めをご検討ください。` : '現時点で契約満了の選手はおらず安心です。'} 総年俸は <b>$${payroll.toFixed(1)}M</b>（基準 $${SALARY_BUDGET_BASE.toFixed(0)}M / 年間余剰 <b>+$${surplus.toFixed(1)}M</b>）。本拠地国（${t.flag || ''}${homeCountry}）の同国選手は現在 <b>${homeCnt}名</b>—<b>年俸-15%割引＆残留率+15%優遇</b>を活かせば資金効率が劇的に上がります。`;

  // 4. 次戦・試合準備助言
  let nextCore = '';
  if (typeof getNextMatchPreview === 'function' && appState.gameMode !== 'offseason') {
    const nm = getNextMatchPreview();
    const oT = nm.oppTeam;
    const trCnt = (wt.offIds ? wt.offIds.length : 0) + (wt.defIds ? wt.defIds.length : 0);
    const trNote = trCnt < 6 ? `週次トレーニングが <b>${trCnt}/6</b> です（練習した作戦は次戦で成功率+8%！）。` : '週次トレーニングは6/6設定済みで万全です！';
    const oppStyle = oT && oT.coach ? (oT.coach.offStyle === 'pass_heavy' ? 'パス重視なのでNickel/Dime守備が有効' : (oT.coach.offStyle === 'run_heavy' ? 'ラン重視なので4-3/46 Bearのラン警戒が有効' : 'バランス型なので得意隊形で主導権を握るのが鍵')) : '';
    const injNote = injuredList.length > 0 ? `負傷者が <b>${injuredList.length}名</b> いるため、ロースター状態と交代閾値もご確認ください。` : '負傷者ゼロでコンディションは良好です。';
    nextCore = `次戦 ${nm.label}（vs <b>${oT ? oT.abbr : 'CPU'}</b>）は${oppStyle}。${trNote} ${injNote}`;
  } else {
    nextCore = `現在はシーズンオフ編成期間です。契約更改・ドラフト・施設投資・複数年スポンサー契約を整えて、新シーズンの王者を目指しましょう！`;
  }

  // 5. キャラ固有のイチオシ専門アドバイス
  const specMap = {
    sec_1: `作戦室(Lv.${warLv})・練習場(Lv.${pracLv})・メディカル(Lv.${medLv})の3本柱をバランス良く伸ばすと、試合の安定感と長期育成の両面で大きな効果が出ます。`,
    sec_2: `NFL基準データではランは平均4.4YD・TO率0.7%の安定型、パスは平均6.8YD・TO率2.7%の爆発型。リード時はラン比率を高め、3rd&ロングは得意隊形パスで期待値を最大化しましょう。`,
    sec_3: `試合中のモメンタムが+2〜+3に乗ると作戦成功率が跳ね上がります！パントリターンの「⚡ウォール」やキックオフの積極リターンで流れを一気に引き寄せましょう！`,
    sec_4: `同大陸のスポンサー企業は年間契約金が+25%優遇されます。メイン1枠＋サブ3枠をしっかり埋めて、毎季の固定収入を最大化するのが世界リーグ制覇の近道ですわ。`,
    sec_5: `選手は37歳で引退を迎えます。31歳以降の衰えが始まる前に、晩成型や鉄人型の若手をドラフトで育てておくと、15シーズン続く盤石な王朝を築けますわよ。`,
    sec_6: `施設はLv1上がるごとに年間維持費が+$${FACILITY_UPKEEP_PER_LV.toFixed(2)}M増えます。手元資金をギリギリまで使い切らず、維持費2年分ほどのキャッシュを残すのが鉄則です。`,
    sec_7: `ドラフトではOVRだけでなく「⚡電光リターナー」「🧤マフ知らず」持ちのWR/RB/CB/Sに注目！専任KR/PRに置くと平均リターン距離もTD率もグンと伸びますよ！`,
    sec_8: `トレード交渉はスカウト施設Lvが高いほど有利に働きます。相手球団の薄いポジションに余剰戦力をぶつけると、格上選手でも好条件で引き抜けるわよ。`
  };

  const items = [
    { key: 'next',     badge: '🏈 試合準備・次戦対策', text: nextCore },
    { key: 'facility', badge: '🏗️ 施設拡充メリット',   text: facCore },
    { key: 'draft',    badge: '🎓 ドラフト・育成診断', text: draftCore },
    { key: 'contract', badge: '💰 契約・FA・収支診断', text: contractCore },
    { key: 'special',  badge: `${sec.icon} ${sec.name}の専門助言`, text: specMap[sec.id] || specMap.sec_1 }
  ];

  // コンテキストに応じて最優先トピックを先頭に並べ替え
  const orderByCtx = {
    clubhouse: ['next', 'special', 'facility', 'draft', 'contract'],
    office:    ['contract', 'facility', 'draft', 'special', 'next'],
    facility:  ['facility', 'contract', 'special', 'draft', 'next'],
    draft:     ['draft', 'special', 'contract', 'facility', 'next'],
    contract:  ['contract', 'special', 'facility', 'draft', 'next']
  };
  const order = orderByCtx[contextKey] || orderByCtx.clubhouse;
  return order.map(k => items.find(x => x.key === k)).filter(Boolean).map(it => ({
    ...it,
    fullHtml: `<span style="color:#93c5fd;font-size:0.74rem;">${sec.open}</span><br>${it.text}<br><span style="color:#cbd5e1;font-size:0.74rem;">${sec.close}</span>`
  }));
}

function renderSecretaryCardHTML(contextKey = 'clubhouse', team = null) {
  const sec = getCurrentSecretary();
  const list = buildSecretaryAdviceList(contextKey, team);
  if (list.length === 0) return '';
  const idx = (_secretaryAdviceCursor[contextKey] || 0) % list.length;
  const cur = list[idx];
  const portraitHtml = (typeof AssetManager !== 'undefined')
    ? AssetManager.renderImgOrFallback(sec.id, createSecretaryFallbackSVG(sec, 62), 'art-img-cover', sec.name)
    : createSecretaryFallbackSVG(sec, 62);

  return `
    <div class="sec-advice-card" data-sec-ctx="${contextKey}">
      <div class="sec-card-top">
        <div class="sec-portrait" style="border-color:${sec.color};">${portraitHtml}</div>
        <div class="sec-main">
          <div class="sec-header-row">
            <div class="sec-name-line">
              <span>${sec.icon} ${sec.name}</span>
              <span class="sec-role-tag">${sec.role}</span>
            </div>
            <span class="sec-topic-pill">${cur.badge} (${idx + 1}/${list.length})</span>
          </div>
          <div class="sec-bubble" data-sec-next="${contextKey}" title="タップで別のアドバイスを聞く">
            ${cur.fullHtml}
          </div>
          <div class="sec-actions">
            <button class="btn btn-sm btn-blue" data-sec-next="${contextKey}" style="padding:3px 9px;font-size:0.74rem;">💬 別のアドバイスを聞く</button>
            <button class="btn btn-sm" data-sec-change="${contextKey}" style="padding:3px 9px;font-size:0.74rem;background:#334155;">👤 秘書を変更</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

function openSecretaryPickerModal(onChanged = null) {
  const overlay = document.getElementById('modal-overlay');
  const body = document.getElementById('modal-body');
  if (!overlay || !body) return;
  const curId = (appState && appState.secretaryId) || 'sec_1';

  const cardsHtml = SECRETARY_CATALOG.map(s => {
    const isSel = s.id === curId;
    const thumb = (typeof AssetManager !== 'undefined')
      ? AssetManager.renderImgOrFallback(s.id, createSecretaryFallbackSVG(s, 52), 'art-img-cover', s.name)
      : createSecretaryFallbackSVG(s, 52);
    return `
      <div class="sec-pick-card ${isSel ? 'selected' : ''}" data-pick-sec="${s.id}">
        <div class="sec-pick-head">
          <div class="sec-pick-thumb">${thumb}</div>
          <div style="min-width:0;flex:1;">
            <div style="font-weight:900;font-size:0.86rem;color:${isSel ? '#fde047' : '#fff'};">${s.icon} ${s.name} ${isSel ? '✓' : ''}</div>
            <div style="font-size:0.70rem;color:#7dd3fc;font-weight:800;">${s.role}</div>
          </div>
        </div>
        <div style="font-size:0.71rem;color:#fde047;font-weight:800;">得意: ${s.specialty}</div>
        <div class="small-hint" style="font-size:0.71rem;line-height:1.35;">${s.bio}</div>
      </div>
    `;
  }).join('');

  body.innerHTML = `
    <div class="section-title" style="margin-bottom:4px;">
      <span>👤 専属秘書を選択（全8タイプ）</span>
      <span class="ovr-pill">いつでも変更可</span>
    </div>
    <div class="small-hint" style="margin-bottom:6px;">
      選んだ秘書が拠点・ドラフト・施設・契約画面で、チーム状況に合わせた実践的なアドバイスをお届けします。
    </div>
    <div class="sec-grid">${cardsHtml}</div>
    <button class="btn" id="sec-modal-close" style="width:100%;margin-top:10px;">閉じる</button>
  `;
  overlay.classList.add('open');

  body.querySelectorAll('[data-pick-sec]').forEach(card => {
    card.onclick = () => {
      appState.secretaryId = card.dataset.pickSec;
      Object.keys(_secretaryAdviceCursor).forEach(k => { _secretaryAdviceCursor[k] = 0; });
      saveState();
      overlay.classList.remove('open');
      if (typeof onChanged === 'function') onChanged();
    };
  });
  body.querySelector('#sec-modal-close').onclick = () => overlay.classList.remove('open');
}

function bindSecretaryCardEvents(container, contextKey, onRefresh) {
  if (!container) return;
  container.querySelectorAll(`[data-sec-next="${contextKey}"]`).forEach(el => {
    el.onclick = () => {
      _secretaryAdviceCursor[contextKey] = (_secretaryAdviceCursor[contextKey] || 0) + 1;
      if (typeof onRefresh === 'function') onRefresh();
    };
  });
  container.querySelectorAll(`[data-sec-change="${contextKey}"]`).forEach(el => {
    el.onclick = () => openSecretaryPickerModal(onRefresh);
  });
}
