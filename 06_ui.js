// v96: 拠点・プレイオフ・シーズン画面から確実に参照できるよう最上部に配置
function pickV85SceneSrc(slotIdx = 0) {
  if (typeof AssetManager === 'undefined' || !AssetManager.V85_IMMERSION_KEYS) return null;
  const keys = AssetManager.V85_IMMERSION_KEYS;
  if (!keys.length) return null;
  const k = keys[Math.abs(Number(slotIdx || 0)) % keys.length];
  return AssetManager.getSrc(k);
}
function renderTeamHelmetShowcaseHTML(uTeam, oTeam, subtitle = '') {
  if (!uTeam) return '';
  const uR = (typeof getRenderTeamForMatch === 'function') ? getRenderTeamForMatch(uTeam) : uTeam;
  const oR = oTeam ? ((typeof getRenderTeamForMatch === 'function') ? getRenderTeamForMatch(oTeam) : oTeam) : null;
  return `<div class="v85-helmet-showcase">
    <div class="v85-helmet-pair">
      ${createHelmetSVG(uR, 52, 'right')}
      ${oR ? createHelmetSVG(oR, 46, 'left') : ''}
    </div>
    <div style="min-width:0;flex:1;">
      <div style="font-size:0.84rem;font-weight:900;color:#fff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
        ${uTeam.flag||''} ${uTeam.city} ${uTeam.name}${oR ? ` <span style="color:#94a3b8;font-size:0.74rem;">vs</span> ${oTeam.abbr}` : ''}
      </div>
      ${subtitle ? `<div class="small-hint" style="color:#fde047;margin-top:2px;">${subtitle}</div>` : ''}
    </div>
  </div>`;
}

'use strict';

// =========================================================================
// 7. TAB 2: 作戦作成
// =========================================================================
const dCanvas = document.getElementById('designCanvas'), dCtx = dCanvas.getContext('2d');
const dWrap = document.getElementById('design-canvas-wrap');
let dScale = 1, dCssW = 300, dCssH = 260;

const EDITOR_PLAYERS = [
  { id:'WR1', num:81, x:5.8, y:LOS_SCREEN_Y+0.9 },
  { id:'WR3', num:11, x:13.5, y:LOS_SCREEN_Y+1.7 },
  { id:'RB',  num:28, x:26.65, y:LOS_SCREEN_Y+7.4 },
  { id:'TE',  num:85, x:33.05, y:LOS_SCREEN_Y+1.2 },
  { id:'WR2', num:88, x:47.5, y:LOS_SCREEN_Y+0.9 }
];
let editSelectedId = 'WR1';
let editRoutes = {
  WR1:[{x:5.8,y:25},{x:22,y:13}], WR2:[{x:47.5,y:29},{x:34,y:22}],
  WR3:[{x:13.5,y:31}], TE:[{x:33,y:29}], RB:[{x:26.65,y:35}]
};

function resizeDesignCanvas() {
  const availW = Math.max(200, dWrap.clientWidth - 10), availH = Math.max(150, dWrap.clientHeight - 10);
  const aspect = FIELD_W / VISIBLE_H;
  let w = availW, h = w / aspect;
  if (h > availH) { h = availH; w = h * aspect; }
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  dCssW = Math.floor(w); dCssH = Math.floor(h);
  dCanvas.style.width = `${dCssW}px`; dCanvas.style.height = `${dCssH}px`;
  dCanvas.width = Math.floor(dCssW * dpr); dCanvas.height = Math.floor(dCssH * dpr);
  dCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  dScale = dCssW / FIELD_W;
  renderDesigner();
}

function renderDesigner() {
  const ctx = dCtx, w = dCssW, h = dCssH, s = dScale;
  ctx.fillStyle = '#15803d'; ctx.fillRect(0, 0, w, h);
  for (let y = 0; y <= VISIBLE_H; y += 5) {
    ctx.strokeStyle = 'rgba(255,255,255,0.32)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, y*s); ctx.lineTo(w, y*s); ctx.stroke();
  }
  ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(0, LOS_SCREEN_Y*s); ctx.lineTo(w, LOS_SCREEN_Y*s); ctx.stroke();

  const mid = FIELD_W / 2, ly = LOS_SCREEN_Y;
  [[mid,ly+0.9],[mid-2.1,ly+1],[mid+2.1,ly+1],[mid-4.2,ly+1.2],[mid+4.2,ly+1.2],[mid,ly+4.2]].forEach(([x,y], i) => {
    ctx.fillStyle = i === 5 ? '#1d4ed8' : '#475569';
    ctx.beginPath(); ctx.arc(x*s, y*s, Math.max(5.5, s*0.85), 0, Math.PI*2); ctx.fill();
    if (i === 5) { ctx.fillStyle = '#fff'; ctx.font = 'bold 8.5px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('QB', x*s, y*s); }
  });

  const pri = document.getElementById('design-primary').value;
  EDITOR_PLAYERS.forEach(p => {
    const pts = editRoutes[p.id] || [];
    if (pts.length > 0) {
      ctx.strokeStyle = p.id === editSelectedId ? '#facc15' : (p.id === pri ? '#38bdf8' : 'rgba(255,255,255,0.62)');
      ctx.lineWidth = p.id === editSelectedId ? 2.8 : 1.7;
      ctx.beginPath(); ctx.moveTo(p.x*s, p.y*s);
      pts.forEach(pt => ctx.lineTo(pt.x*s, pt.y*s));
      ctx.stroke();
      pts.forEach(pt => { ctx.fillStyle = p.id === editSelectedId ? '#facc15' : '#fff'; ctx.beginPath(); ctx.arc(pt.x*s, pt.y*s, 3, 0, Math.PI*2); ctx.fill(); });
    }
  });

  EDITOR_PLAYERS.forEach(p => {
    const r = Math.max(7.5, s * 1.02);
    if (p.id === editSelectedId) { ctx.strokeStyle = '#facc15'; ctx.lineWidth = 2.8; ctx.beginPath(); ctx.arc(p.x*s, p.y*s, r+3, 0, Math.PI*2); ctx.stroke(); }
    ctx.fillStyle = '#2563eb'; ctx.beginPath(); ctx.arc(p.x*s, p.y*s, r, 0, Math.PI*2); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 8.5px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(p.id, p.x*s, p.y*s);
  });
}

dCanvas.addEventListener('pointerdown', (e) => {
  const rect = dCanvas.getBoundingClientRect();
  const xYd = (e.clientX - rect.left) / dScale, yYd = (e.clientY - rect.top) / dScale;
  for (const p of EDITOR_PLAYERS) {
    if (Math.hypot(p.x - xYd, p.y - yYd) < 3.4) {
      editSelectedId = p.id;
      document.getElementById('design-status').textContent = `選択中: ${p.id} — フィールドをタップで経由点追加`;
      renderDesigner(); return;
    }
  }
  if (!editRoutes[editSelectedId]) editRoutes[editSelectedId] = [];
  if (editRoutes[editSelectedId].length >= 4) editRoutes[editSelectedId].shift();
  editRoutes[editSelectedId].push({ x: Number(xYd.toFixed(1)), y: Number(yYd.toFixed(1)) });
  renderDesigner();
});

document.getElementById('design-clear-route').onclick = () => { editRoutes[editSelectedId] = []; renderDesigner(); };
document.querySelectorAll('[data-preset]').forEach(btn => {
  btn.onclick = () => {
    const p = EDITOR_PLAYERS.find(ep => ep.id === editSelectedId); if (!p) return;
    const side = p.x < FIELD_W / 2 ? 1 : -1, pr = btn.dataset.preset;
    if (pr === 'fly') editRoutes[p.id] = [{ x: p.x, y: Math.max(9, p.y - 24) }];
    if (pr === 'slant') editRoutes[p.id] = [{ x: p.x, y: p.y - 5 }, { x: p.x + side * 14, y: p.y - 12 }];
    if (pr === 'post') editRoutes[p.id] = [{ x: p.x, y: p.y - 12 }, { x: FIELD_W / 2, y: Math.max(9, p.y - 26) }];
    if (pr === 'out') editRoutes[p.id] = [{ x: p.x, y: p.y - 9 }, { x: p.x - side * 10, y: p.y - 9 }];
    if (pr === 'corner') editRoutes[p.id] = [{ x: p.x, y: p.y - 11 }, { x: Math.min(FIELD_W - 2, Math.max(2, p.x - side * 12)), y: Math.max(9, p.y - 23) }];
    if (pr === 'dive') editRoutes[p.id] = [{ x: FIELD_W / 2 + 0.6, y: LOS_SCREEN_Y + 5 }, { x: FIELD_W / 2 + 0.8, y: LOS_SCREEN_Y - 14 }];
    renderDesigner();
  };
});

document.getElementById('design-save').onclick = () => {
  const name = document.getElementById('design-name').value.trim() || `自作作戦 ${appState.customPlays.length + 1}`;
  appState.customPlays.push({
    id: 'custom_' + Date.now(), name, category: 'custom', formation: 'Custom',
    playGroup: document.getElementById('design-type').value === 'run' ? 'run' : 'pass',
    type: document.getElementById('design-type').value,
    primary: document.getElementById('design-primary').value,
    secondary: document.getElementById('design-secondary').value,
    routes: JSON.parse(JSON.stringify(editRoutes))
  });
  saveState(); document.getElementById('design-name').value = '';
  renderSavedPlayChips(); renderGameFiltersAndPlays();
  document.getElementById('design-status').textContent = `✅ 「${name}」を保存しました！`;
};

function renderSavedPlayChips() {
  const wrap = document.getElementById('saved-plays-chips');
  wrap.innerHTML = `<span class="small-hint">自作作戦(${appState.customPlays.length}):</span>`;
  appState.customPlays.forEach(p => {
    const el = document.createElement('button');
    el.className = 'btn btn-sm btn-blue'; el.textContent = p.name + ' ×';
    el.onclick = () => {
      if (confirm(`自作作戦「${p.name}」を削除しますか？（キャンセルで読込）`)) {
        appState.customPlays = appState.customPlays.filter(x => x.id !== p.id);
        saveState(); renderSavedPlayChips(); renderGameFiltersAndPlays(); return;
      }
      editRoutes = JSON.parse(JSON.stringify(p.routes));
      document.getElementById('design-name').value = p.name;
      document.getElementById('design-type').value = p.type;
      document.getElementById('design-primary').value = p.primary;
      document.getElementById('design-secondary').value = p.secondary;
      renderDesigner();
    };
    wrap.appendChild(el);
  });
}

// =========================================================================
// 8. TAB 3: ゲームプラン
// =========================================================================
function renderGamePlanTable() {
  const tbl = document.getElementById('gameplan-table');
  let html = '<thead><tr><th>状況</th>';
  PLAN_CATS.forEach(c => html += `<th>${c.label}</th>`);
  html += '<th>合計</th></tr></thead><tbody>';

  PLAN_SITUATIONS.forEach(sit => {
    const row = appState.gamePlan[sit.id] || {}; let sum = 0;
    html += `<tr><td style="text-align:left;font-weight:700;">${sit.label}</td>`;
    PLAN_CATS.forEach(c => {
      const val = Number(row[c.id] ?? 0); sum += val;
      html += `<td><input type="number" min="0" max="100" class="plan-input" data-sit="${sit.id}" data-cat="${c.id}" value="${val}"></td>`;
    });
    html += `<td class="${sum === 100 ? 'sum-ok' : 'sum-warn'}" id="sum_${sit.id}">${sum}%</td></tr>`;
  });
  html += '</tbody>';
  tbl.innerHTML = html;

  tbl.querySelectorAll('.plan-input').forEach(inp => {
    inp.addEventListener('input', () => {
      const sit = inp.dataset.sit, cat = inp.dataset.cat;
      if (!appState.gamePlan[sit]) appState.gamePlan[sit] = {};
      appState.gamePlan[sit][cat] = Math.max(0, Math.min(100, Number(inp.value) || 0));
      let s = 0; PLAN_CATS.forEach(c => s += Number(appState.gamePlan[sit][c.id] || 0));
      const cell = document.getElementById(`sum_${sit}`);
      cell.textContent = `${s}%`; cell.className = s === 100 ? 'sum-ok' : 'sum-warn';
    });
  });
  document.getElementById('def-plan-style').value = appState.defPlanStyle || 'balanced';
}

document.getElementById('plan-save-btn').onclick = () => {
  appState.defPlanStyle = document.getElementById('def-plan-style').value;
  saveState(); alert('ゲームプランを保存しました！');
};

// =========================================================================
// 9. TAB 4: リーグ・選手トレーディングカード・編集・トレード・JSON
// =========================================================================
let leagueSubTab = 'season';
let editTeamId = appState.userTeamId;
let tradePartnerId = appState.oppTeamId;


let facilityTeamId = appState.userTeamId;

function renderFacilitySubTab(el) {
  if (!getTeam(facilityTeamId)) facilityTeamId = appState.userTeamId;
  const team = getTeam(facilityTeamId);
  ensureTeamColorsAndFinance(team);

  const payroll = getTeamPayroll(team);
  const surplus = getTeamSurplus(team);
  const weekSurplus = Number((surplus / (appState.seasonData && appState.seasonData.totalWeeks ? appState.seasonData.totalWeeks : 17)).toFixed(1));
  const funds = Number((team.finance.funds || 0).toFixed(1));
  const totalSaved = Number((team.finance.totalSaved || 0).toFixed(1));
  const ratings = calcTeamRatings(team);
  const bursts = matchBurstState[team.id] || [];

  const teamOpts = appState.teams.map(t => `<option value="${t.id}" ${t.id===facilityTeamId?'selected':''}>${t.city} ${t.name} (${t.abbr}) — 資金 $${Number((t.finance&&t.finance.funds)||0).toFixed(1)}M</option>`).join('');

  const facCardsHtml = FACILITY_DEFS.map(f => {
    const lv = getFacilityLevel(team, f.id);
    const isMax = lv >= FACILITY_MAX_LV;
    const nextCost = isMax ? 0 : f.costs[lv];
    const canBuy = !isMax && funds >= nextCost;
    const pips = Array.from({ length: FACILITY_MAX_LV }, (_, i) => `<div class="fac-pip ${i < lv ? 'on' : ''}"></div>`).join('');
    const nextEff = isMax ? '最大グレード到達！' : f.effectText(lv + 1);
    const facArtKey = AssetManager.getFacilityArtKey(f.id, lv);
    const facSvg = facArtKey
      ? AssetManager.renderImgOrFallback(facArtKey, createFacilityIllustrationSVG(f.id, lv, team.color1, team.color2), 'art-img-cover', f.name)
      : createFacilityIllustrationSVG(f.id, lv, team.color1, team.color2);
    return `
      <div class="fac-card ${isMax ? 'lv-max' : ''}">
        <div class="fac-art-box">${facSvg}</div>
        <div class="fac-head">
          <div class="fac-name">${f.icon} ${f.name}</div>
          <span class="fac-lv-badge ${isMax ? 'max' : ''}">Lv.${lv}/${FACILITY_MAX_LV}</span>
        </div>
        <div class="small-hint" style="font-size:0.77rem;">${f.cat} — ${f.desc}</div>
        <div class="fac-pips">${pips}</div>
        <div class="fac-eff">現在: <b>${f.effectText(lv)}</b></div>
        ${!isMax ? `<div class="small-hint" style="font-size:0.78rem;">次Lv.${lv+1}: ${nextEff}</div>` : ''}
        <button class="btn btn-sm ${isMax ? '' : (canBuy ? 'btn-gold' : '')}" data-upg-fac="${f.id}" ${isMax || !canBuy ? 'disabled' : ''} style="margin-top:auto;">
          ${isMax ? '★ MAX GRADE' : (lv === 0 ? `建設する ($${nextCost.toFixed(1)}M)` : `Lv.${lv+1}へ強化 ($${nextCost.toFixed(1)}M)`)}
        </button>
      </div>
    `;
  }).join('');

  const wp = ratings.weatherProfile || { rain:70, snow:70, wind:70, heat:70, cold:70 };
  const wresHtml = WEATHER_RES_DEFS.map(wd => `
    <div class="wres-cell">
      <div class="wres-lbl">${wd.ico}${wd.label}</div>
      <div class="wres-val">${renderRankBadge(wp[wd.key])}</div>
    </div>
  `).join('');

  const topPaid = [...team.roster].sort((a, b) => (b.salary || 0) - (a.salary || 0)).slice(0, 6).map(p => `
    <div class="roster-row" style="cursor:default;padding:4px 7px;margin-bottom:4px;">
      <span class="pos-pill">${p.pos}</span>
      <div style="flex:1;font-weight:800;font-size:0.86rem;">#${p.num} ${p.name} <span class="small-hint">(総合 ${valToRank(p.ovr)} / ${p.age}歳)</span></div>
      <span style="font-weight:900;color:#fde047;font-size:0.90rem;">$${(p.salary || 0).toFixed(1)}M</span>
    </div>
  `).join('');

  el.innerHTML = `
    ${typeof renderSecretaryCardHTML === 'function' ? renderSecretaryCardHTML('facility', team) : ''}
    <div class="section-card">
      <div class="section-title">
        <span>💰 チーム資金・年俸管理（サラリーキャップなし）</span>
        <span class="ovr-pill">資金 $${funds.toFixed(1)}M</span>
      </div>
      <div class="row-flex" style="margin-bottom:8px;">
        <select id="fac-team-sel" class="input-dark" style="flex:1;">${teamOpts}</select>
        <button class="btn btn-sm ${appState.autoFacilityInvest?'btn-green':''}" id="fac-auto-inv-btn">
          🤖 オフ自動投資: ${appState.autoFacilityInvest?'ON':'OFF'}
        </button>
      </div>
      <div class="finance-grid">
        <div class="fin-box">
          <div class="fin-lbl">現在のチーム資金残高</div>
          <div class="fin-val">$${funds.toFixed(1)}M</div>
          <div class="fin-sub">累計貯金額: $${totalSaved.toFixed(1)}M</div>
        </div>
        <div class="fin-box">
          <div class="fin-lbl">チーム総年俸 / 基準予算</div>
          <div class="fin-val" style="color:${payroll <= SALARY_BUDGET_BASE ? '#4ade80' : '#f87171'};">$${payroll.toFixed(1)}M</div>
          <div class="fin-sub">基準ライン: $${SALARY_BUDGET_BASE.toFixed(1)}M（上限規制なし）</div>
        </div>
        <div class="fin-box">
          <div class="fin-lbl">年間余剰貯金見込 (基準 − 総年俸)</div>
          <div class="fin-val" style="color:${surplus > 0 ? '#38bdf8' : '#94a3b8'};">+$${surplus.toFixed(1)}M / 年</div>
          <div class="fin-sub">試合/週ごと +$${weekSurplus.toFixed(1)}M 自動蓄積</div>
        </div>
        <div class="fin-box">
          <div class="fin-lbl">施設完遂度 ＆ 年間維持費</div>
          <div class="fin-val" style="color:#38bdf8;">Lv.${getTeamFacilityTotalLevel(team)} / 48</div>
          <div class="fin-sub">年間維持費: <b style="color:#f87171;">-$${getTeamAnnualUpkeep(team).toFixed(1)}M/年</b> (目安: 約15季で全MAX)</div>
        </div>
      </div>
      <div class="wres-grid">${wresHtml}</div>
    </div>

    <div class="section-card">
      <div class="section-title">
        <span>🏗️ チーム施設（8種類 × 6グレード）</span>
        <span class="small-hint">余剰資金で建設・強化</span>
      </div>
      <div class="fac-grid">${facCardsHtml}</div>
    </div>

    <div class="section-card">
      <div class="section-title">
        <span>🏆 昨季スポンサー賞金(50社×25種)＆施設強化ログ</span>
        <span class="ovr-pill">+$${Number((team.finance&&team.finance.lastPrize)||0).toFixed(1)}M</span>
      </div>
      ${((team.finance && team.finance.lastSponsorAwards) || []).length > 0
        ? `<div style="max-height:175px;overflow-y:auto;">${team.finance.lastSponsorAwards.map(sa => `
            <div class="sponsor-row">
              <div style="min-width:0;flex:1;">
                <div style="font-weight:800;color:#fff;">${sa.sponsorIcon} ${sa.sponsorName} <span class="tier-tag ${sa.tierCls}">${sa.tierLabel}</span></div>
                <div class="small-hint" style="font-size:0.78rem;">${sa.bonusLabel}</div>
              </div>
              <b style="color:#4ade80;white-space:nowrap;">+$${sa.amt.toFixed(1)}M</b>
            </div>`).join('')}</div>`
        : (((team.finance && team.finance.lastPrizeBreakdown) || []).map(b => `<div class="prize-row"><span>${b.label}</span><b style="color:#4ade80;">+$${b.amt.toFixed(1)}M</b></div>`).join('') || '<div class="small-hint">シーズン終了後にスポンサー賞金が支給されます</div>')
      }
      <div class="small-hint" style="margin-top:6px;">直近オフ強化: <b style="color:#38bdf8;">${((team.finance && team.finance.lastFacilityLog) || []).join(' / ') || 'なし'}</b></div>
    </div>

    <div class="section-card">
      <div class="section-title"><span>💵 チーム内 高額年俸プレイヤー TOP6</span></div>
      ${topPaid}
      <div class="small-hint" style="margin-top:4px;">※総年俸の上限（サラリーキャップ）はありませんが、基準予算($${SALARY_BUDGET_BASE.toFixed(0)}M)以下に抑えることで差額がチーム資金として貯金され、施設強化に投資できます。</div>
    </div>
  `;

  if (typeof bindSecretaryCardEvents === 'function') {
    bindSecretaryCardEvents(el, 'facility', () => {
      if (document.getElementById('tab-hub').classList.contains('active')) renderHubView();
      else renderLeagueView();
    });
  }
  el.querySelector('#fac-team-sel').onchange = (e) => { facilityTeamId = e.target.value; renderLeagueView(); };
  el.querySelector('#fac-auto-inv-btn').onclick = () => {
    appState.autoFacilityInvest = !appState.autoFacilityInvest;
    saveState(); renderLeagueView();
  };
  el.querySelectorAll('[data-upg-fac]').forEach(btn => {
    btn.onclick = () => {
      const fid = btn.dataset.upgFac;
      const fDef = FACILITY_DEFS.find(x => x.id === fid);
      if (!fDef) return;
      const curLv = getFacilityLevel(team, fid);
      if (curLv >= FACILITY_MAX_LV) return;
      const cost = fDef.costs[curLv];
      if (team.finance.funds < cost) return;
      team.finance.funds = Number((team.finance.funds - cost).toFixed(1));
      team.facilities[fid] = curLv + 1;
      saveState();
      renderLeagueView();
    };
  });
}


let teamStatsView = 'table'; // 'table' | 'map' | 'pie'
let teamStatsMode = 'ratings';
let teamStatsSortKey = 'ovr';
let mapGroupMode = 'div'; // 'div' | 'region' | 'conf'
let mapFilterKey = 'ALL';
let mapSelectedTeamId = appState.userTeamId || 'SFM';
let pieChartMode = 'offense'; // 'offense' | 'finance' | 'league'
let pieChartTeamId = appState.userTeamId || 'SFM';
let pieLeagueMetric = 'wins'; // 'wins' | 'funds'
let pieLeagueGroup = 'div'; // 'div' | 'region'

// 世界36球団の本拠地都市SVG座標 (viewBox 0 0 720 360)
const TEAM_MAP_COORDS = {
  // 北米 (24都市 — 重なりを避けつつ実地理に準拠)
  SEA:[96,102],  SFM:[86,132],  LAR:[100,152], DEN:[138,128],
  MIN:[168,104], GBF:[184,108], CHI:[176,124], DET:[198,118],
  KCM:[164,140], DAL:[154,162], HOU:[164,176], NOS:[182,172],
  IND:[190,134], CIN:[202,138], NSH:[192,152], ATL:[208,162],
  MIA:[222,184], PIT:[214,128], BAL:[224,136], PHI:[232,126],
  BUF:[218,112], NYT:[240,120], NYE:[248,130], BOS:[254,110],
  // 欧州 (5都市)
  LON:[344,100], PAR:[358,114], MAD:[342,132], BER:[384,100], MIL:[374,124],
  // アフリカ (3都市)
  LAG:[364,210], JNB:[412,286], CAI:[420,162],
  // アジア (4都市)
  TOK:[616,134], SEL:[592,130], SGP:[546,214], BKK:[536,192],
  // 南米 (4都市)
  BOG:[210,214], SAO:[262,270], BUE:[238,302], SCL:[216,296]
};

const MAP_DIV_COLORS = {
  'AGC America East':        '#38bdf8',
  'AGC America Central':     '#818cf8',
  'AGC Atlantic & Africa':   '#fb923c',
  'AGC Europe':              '#facc15',
  'NGC America North':       '#4ade80',
  'NGC America West':        '#f43f5e',
  'NGC Asia & Pacific':      '#e879f9',
  'NGC South America & Gulf':'#2dd4bf'
};
const MAP_REG_COLORS = {
  NA: '#38bdf8',
  EU: '#facc15',
  AF: '#fb923c',
  AS: '#f43f5e',
  SA: '#4ade80'
};
const MAP_CONF_COLORS = {
  AGC: '#38bdf8',
  NGC: '#f43f5e'
};

function createDonutPieSVG(slices, centerTop = '', centerSub = '') {
  const cx = 88, cy = 88, rOuter = 74, rInner = 42;
  const total = slices.reduce((a, s) => a + Math.max(0, Number(s.value || 0)), 0);
  if (total <= 0) {
    return `<svg viewBox="0 0 176 176" width="176" height="176" xmlns="http://www.w3.org/2000/svg">
      <circle cx="${cx}" cy="${cy}" r="${rOuter}" fill="#1e293b" stroke="#334155" stroke-width="2"/>
      <circle cx="${cx}" cy="${cy}" r="${rInner}" fill="#0a111f"/>
      <text x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="middle" fill="#94a3b8" font-size="11" font-weight="800">データなし</text>
    </svg>`;
  }

  let accAng = -Math.PI / 2;
  let paths = '';
  const validSlices = slices.filter(s => (Number(s.value) || 0) > 0);
  if (validSlices.length === 1) {
    paths = `<circle cx="${cx}" cy="${cy}" r="${rOuter}" fill="${validSlices[0].color}" stroke="#0a111f" stroke-width="2"/>`;
  } else {
    validSlices.forEach(s => {
      const frac = Number(s.value) / total;
      const sweep = frac * Math.PI * 2;
      const endAng = accAng + sweep;
      const x1 = cx + rOuter * Math.cos(accAng), y1 = cy + rOuter * Math.sin(accAng);
      const x2 = cx + rOuter * Math.cos(endAng), y2 = cy + rOuter * Math.sin(endAng);
      const ix1 = cx + rInner * Math.cos(endAng), iy1 = cy + rInner * Math.sin(endAng);
      const ix2 = cx + rInner * Math.cos(accAng), iy2 = cy + rInner * Math.sin(accAng);
      const large = sweep > Math.PI ? 1 : 0;
      const d = `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${rOuter} ${rOuter} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} L ${ix1.toFixed(2)} ${iy1.toFixed(2)} A ${rInner} ${rInner} 0 ${large} 0 ${ix2.toFixed(2)} ${iy2.toFixed(2)} Z`;
      paths += `<path d="${d}" fill="${s.color}" stroke="#0a111f" stroke-width="1.8"/>`;
      accAng = endAng;
    });
  }

  return `<svg viewBox="0 0 176 176" width="176" height="176" xmlns="http://www.w3.org/2000/svg">
    ${paths}
    <circle cx="${cx}" cy="${cy}" r="${rInner - 1}" fill="#0a111f"/>
    <text x="${cx}" y="${cy - 6}" text-anchor="middle" dominant-baseline="middle" fill="#fde047" font-size="12.5" font-weight="900" font-family="sans-serif">${centerTop}</text>
    <text x="${cx}" y="${cy + 11}" text-anchor="middle" dominant-baseline="middle" fill="#cbd5e1" font-size="9.5" font-weight="700" font-family="sans-serif">${centerSub}</text>
  </svg>`;
}

function renderTeamStatsWorldMap(rows, sd) {
  if (!getTeam(mapSelectedTeamId)) mapSelectedTeamId = appState.userTeamId;
  const getGroupKey = (t) => {
    if (mapGroupMode === 'region') return t.region || 'NA';
    if (mapGroupMode === 'conf') return t.conf || 'AGC';
    return `${t.conf} ${t.div}`;
  };
  const getGroupLabel = (k) => {
    if (mapGroupMode === 'region') return (REGION_META[k] && REGION_META[k].label) || k;
    return k;
  };
  const getGroupColor = (t) => {
    if (mapGroupMode === 'region') return MAP_REG_COLORS[t.region || 'NA'] || '#38bdf8';
    if (mapGroupMode === 'conf') return MAP_CONF_COLORS[t.conf || 'AGC'] || '#38bdf8';
    return MAP_DIV_COLORS[`${t.conf} ${t.div}`] || '#38bdf8';
  };

  const groupKeys = [...new Set(rows.map(x => getGroupKey(x.team)))];
  if (mapFilterKey !== 'ALL' && !groupKeys.includes(mapFilterKey)) mapFilterKey = 'ALL';

  // 簡易世界地図SVG（ダーク海＋立体大陸シルエット＋緯度経度グリッド＋36球団ピン）
  const pinsSvg = rows.map(x => {
    const t = x.team;
    const [px, py] = TEAM_MAP_COORDS[t.id] || [360, 180];
    const gKey = getGroupKey(t);
    const col = getGroupColor(t);
    const isSel = (t.id === mapSelectedTeamId);
    const isUser = (t.id === appState.userTeamId);
    const isDim = (mapFilterKey !== 'ALL' && gKey !== mapFilterKey);
    const r = isSel ? 8.5 : (isUser ? 7.2 : 5.6);
    const strokeCol = isSel ? '#fde047' : (isUser ? '#ffffff' : '#090e17');
    const strokeW = isSel ? 2.6 : (isUser ? 2.0 : 1.3);
    return `<g class="wmap-pin ${isDim ? 'dimmed' : ''}" data-wmap-tid="${t.id}">
      ${isSel ? `<circle cx="${px}" cy="${py}" r="13.5" fill="none" stroke="#fde047" stroke-width="1.6" stroke-dasharray="3,2"/>` : ''}
      <circle cx="${px}" cy="${py}" r="${r}" fill="${col}" stroke="${strokeCol}" stroke-width="${strokeW}"/>
      <text x="${px}" y="${py - r - 2.5}" text-anchor="middle" font-size="${isSel ? '9.5' : '7.4'}" font-weight="900" fill="${isSel ? '#fde047' : '#e2e8f0'}" stroke="#070e1c" stroke-width="2.2" paint-order="stroke">${t.abbr}</text>
    </g>`;
  }).join('');

  const mapSvg = `
    <svg class="world-map-svg" viewBox="0 0 720 360" xmlns="http://www.w3.org/2000/svg">
      <!-- 経度・緯度グリッド -->
      <g stroke="rgba(125,211,252,0.12)" stroke-width="1">
        <line x1="0" y1="90" x2="720" y2="90"/><line x1="0" y1="180" x2="720" y2="180"/><line x1="0" y1="270" x2="720" y2="270"/>
        <line x1="180" y1="0" x2="180" y2="360"/><line x1="360" y1="0" x2="360" y2="360"/><line x1="540" y1="0" x2="540" y2="360"/>
      </g>
      <!-- 6大陸シルエット -->
      <g fill="#1c3554" stroke="#3b648f" stroke-width="1.4" stroke-linejoin="round">
        <!-- 北米 -->
        <path d="M52,66 L132,48 L224,52 L272,88 L266,124 L238,148 L218,192 L182,190 L146,184 L122,172 L96,154 L76,124 L62,92 Z"/>
        <!-- グリーンランド -->
        <path d="M242,24 L298,20 L314,54 L274,68 L248,50 Z"/>
        <!-- 南米 -->
        <path d="M196,196 L246,198 L286,236 L278,278 L244,328 L220,334 L208,296 L192,248 Z"/>
        <!-- 欧州 -->
        <path d="M324,78 L368,62 L428,66 L444,104 L418,136 L376,142 L336,138 L322,114 Z"/>
        <!-- アフリカ -->
        <path d="M332,152 L396,148 L442,174 L462,218 L434,296 L402,312 L374,274 L362,226 L326,204 Z"/>
        <!-- アジア -->
        <path d="M432,62 L554,54 L642,74 L654,126 L628,158 L588,186 L558,224 L524,222 L494,186 L454,166 L432,130 Z"/>
        <!-- 日本列島・東南アジア島嶼 -->
        <path d="M610,122 L624,118 L628,144 L612,148 Z"/>
        <!-- オーストラリア -->
        <path d="M562,248 L636,244 L658,284 L624,312 L572,302 Z"/>
      </g>
      ${pinsSvg}
    </svg>
  `;

  // 選択中チームのクイックバー
  const selRow = rows.find(x => x.team.id === mapSelectedTeamId) || rows[0];
  const st = selRow.team;
  const estAtt = getStadiumCapacity(st);

  // 地区／大陸サマリーカード
  const divCardsHtml = groupKeys.map(gk => {
    const grpRows = rows.filter(x => getGroupKey(x.team) === gk);
    const avgOvr = Math.round(grpRows.reduce((a, x) => a + x.ovr, 0) / Math.max(1, grpRows.length));
    const avgCap = Math.round(grpRows.reduce((a, x) => a + getStadiumCapacity(x.team), 0) / Math.max(1, grpRows.length));
    const leader = [...grpRows].sort((a, b) => (b.pct - a.pct) || (b.diff - a.diff) || (b.ovr - a.ovr))[0];
    const dotCol = getGroupColor(grpRows[0].team);
    const activeCls = mapFilterKey === gk ? 'active' : '';
    return `
      <div class="wmap-div-card ${activeCls}" data-wmap-filter="${gk}">
        <div style="display:flex;align-items:center;gap:5px;font-size:0.80rem;font-weight:900;color:#fff;margin-bottom:3px;">
          <span class="pie-dot" style="background:${dotCol};"></span>
          <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${getGroupLabel(gk)} (${grpRows.length})</span>
        </div>
        <div class="small-hint" style="font-size:0.74rem;">
          平均総合: ${renderRankBadge(avgOvr)} • 平均収容 ${(avgCap/1000).toFixed(1)}千人
        </div>
        <div class="small-hint" style="font-size:0.74rem;color:#fde047;">
          首位: ${leader ? `${leader.team.flag||''}${leader.team.abbr} (${leader.w}-${leader.l})` : '--'}
        </div>
      </div>
    `;
  }).join('');

  return `
    <div class="row-flex" style="margin-bottom:6px;">
      <button class="cat-pill ${mapGroupMode==='div'?'active':''}" data-map-gmode="div">🏆 6地区別</button>
      <button class="cat-pill ${mapGroupMode==='region'?'active':''}" data-map-gmode="region">🌍 5大陸別</button>
      <button class="cat-pill ${mapGroupMode==='conf'?'active':''}" data-map-gmode="conf">⚡ 2カンファレンス別</button>
      ${mapFilterKey !== 'ALL' ? `<button class="btn btn-sm" id="wmap-clear-filter" style="margin-left:auto;padding:3px 8px;font-size:0.76rem;">全表示に戻す</button>` : ''}
    </div>

    <div class="world-map-wrap">${mapSvg}</div>

    <div class="wmap-selected-bar">
      <div style="display:flex;align-items:center;gap:8px;min-width:0;flex:1;">
        ${createHelmetSVG(st, 36, 'right')}
        <div style="min-width:0;">
          <div style="font-size:0.90rem;font-weight:900;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
            ${st.flag||''} ${st.city} ${st.name} ${renderRankBadge(selRow.ovr)}
          </div>
          <div class="small-hint" style="font-size:0.75rem;">
            ${st.conf} ${st.div} • ${selRow.w}勝${selRow.l}敗 • 資金$${selRow.funds.toFixed(1)}M • 収容${estAtt.toLocaleString()}人
          </div>
        </div>
      </div>
      <button class="btn btn-gold btn-sm" data-team-detail="${st.id}" data-tdtab="profile">球団詳細</button>
    </div>

    <div class="small-hint" style="margin-bottom:4px;">地区／大陸カードをタップすると地図上で該当グループを強調表示します：</div>
    <div class="wmap-div-grid">${divCardsHtml}</div>
  `;
}

function renderTeamStatsPieView(rows, sd) {
  if (!getTeam(pieChartTeamId)) pieChartTeamId = appState.userTeamId;
  const selRow = rows.find(x => x.team.id === pieChartTeamId) || rows[0];
  const t = selRow.team;
  ensureTeamColorsAndFinance(t);

  const teamOpts = appState.teams.map(tm => `<option value="${tm.id}" ${tm.id===pieChartTeamId?'selected':''}>${tm.flag||''} ${tm.city} ${tm.name} (${tm.abbr})</option>`).join('');

  let chartHtml = '';
  if (pieChartMode === 'offense') {
    const pY = selRow.passYds || 0;
    const rY = selRow.rushYds || 0;
    const hasSeasonData = (pY + rY) > 0;
    const rObj = calcTeamRatings(t);
    const valPass = hasSeasonData ? pY : rObj.passOff;
    const valRush = hasSeasonData ? rY : rObj.runOff;
    const tot = Math.max(1, valPass + valRush);
    const pPct = Math.round((valPass / tot) * 100);
    const rPct = 100 - pPct;

    const slices = [
      { label: hasSeasonData ? 'パス獲得ヤード' : 'パス攻撃力比率(開幕前参考)', value: valPass, disp: hasSeasonData ? `${pY.toLocaleString()} YD` : `評価 ${valToRank(rObj.passOff)}`, pct: pPct, color: '#38bdf8' },
      { label: hasSeasonData ? 'ラン獲得ヤード' : 'ラン攻撃力比率(開幕前参考)', value: valRush, disp: hasSeasonData ? `${rY.toLocaleString()} YD` : `評価 ${valToRank(rObj.runOff)}`, pct: rPct, color: '#4ade80' }
    ];

    const lgPass = rows.reduce((a, x) => a + (x.passYds || 0), 0);
    const lgRush = rows.reduce((a, x) => a + (x.rushYds || 0), 0);
    const lgTot = lgPass + lgRush;
    const lgNote = lgTot > 0
      ? `リーグ全体平均バランス: パス ${Math.round((lgPass/lgTot)*100)}% / ラン ${Math.round((lgRush/lgTot)*100)}%`
      : 'シーズン試合が進行すると実獲得ヤードの比率へ自動反映されます（現在はチーム戦力ポテンシャル比を表示中）。';

    chartHtml = `
      <div class="row-flex" style="margin-bottom:8px;">
        <select id="pie-team-sel" class="input-dark" style="flex:1;">${teamOpts}</select>
      </div>
      <div class="pie-card-layout">
        <div class="pie-svg-wrap">${createDonutPieSVG(slices, hasSeasonData ? `${(pY+rY).toLocaleString()}YD` : `攻撃 ${valToRank(selRow.off)}`, `パス ${pPct}%`)}</div>
        <div class="pie-legend">
          ${slices.map(s => `
            <div class="pie-legend-row">
              <div class="pie-legend-left"><span class="pie-dot" style="background:${s.color};"></span><b>${s.label}</b></div>
              <span style="font-weight:900;color:#fde047;">${s.disp} (${s.pct}%)</span>
            </div>
          `).join('')}
          <div class="small-hint" style="margin-top:4px;">${lgNote}</div>
        </div>
      </div>
    `;
  } else if (pieChartMode === 'finance') {
    const econ = getCityEconomyProfile(t);
    const staffSal = Number((((t.coach && t.coach.salary) || 0) + ((t.oc && t.oc.salary) || 0) + ((t.dc && t.dc.salary) || 0)).toFixed(1));
    const playerSal = Number(Math.max(0, getTeamPayroll(t) - staffSal * (1 - (econ.salaryDisc || 0))).toFixed(1));
    const upkeep = getTeamAnnualUpkeep(t);
    const surplus = getTeamSurplus(t);
    const rawSlices = [
      { label: '選手総年俸', value: playerSal, color: '#f87171' },
      { label: 'OC/DCコーチ年俸', value: staffSal, color: '#fb923c' },
      { label: '施設年間維持費', value: upkeep, color: '#a855f7' },
      { label: '年間余剰予算(貯金枠)', value: surplus, color: '#4ade80' }
    ];
    const tot = Math.max(0.1, rawSlices.reduce((a, s) => a + s.value, 0));
    const slices = rawSlices.map(s => ({ ...s, pct: Math.round((s.value / tot) * 100), disp: `$${s.value.toFixed(1)}M` }));

    chartHtml = `
      <div class="row-flex" style="margin-bottom:8px;">
        <select id="pie-team-sel" class="input-dark" style="flex:1;">${teamOpts}</select>
      </div>
      <div class="pie-card-layout">
        <div class="pie-svg-wrap">${createDonutPieSVG(slices, `$${Number(t.finance.funds||0).toFixed(1)}M`, '現在保有資金')}</div>
        <div class="pie-legend">
          ${slices.map(s => `
            <div class="pie-legend-row">
              <div class="pie-legend-left"><span class="pie-dot" style="background:${s.color};"></span><b>${s.label}</b></div>
              <span style="font-weight:900;color:#fde047;">${s.disp} (${s.pct}%)</span>
            </div>
          `).join('')}
          <div class="small-hint" style="margin-top:4px;">基準予算ライン $${SALARY_BUDGET_BASE.toFixed(0)}M に対する年間支出・余剰構成（施設合計 Lv.${selRow.facSum}/48）。</div>
        </div>
      </div>
    `;
  } else {
    // リーグ勢力図（6地区別 or 5大陸別）
    const gKeys = pieLeagueGroup === 'region'
      ? ['NA','EU','AF','AS','SA']
      : Object.keys(MAP_DIV_COLORS);
    const totalWinsAll = rows.reduce((a, x) => a + x.w, 0);
    const useEliteFallback = (pieLeagueMetric === 'wins' && totalWinsAll === 0);

    const rawSlices = gKeys.map(gk => {
      const grp = rows.filter(x => pieLeagueGroup === 'region' ? (x.team.region || 'NA') === gk : `${x.team.conf} ${x.team.div}` === gk);
      let val = 0;
      if (pieLeagueMetric === 'funds') {
        val = Number(grp.reduce((a, x) => a + x.funds, 0).toFixed(1));
      } else if (useEliteFallback) {
        val = grp.reduce((a, x) => a + x.team.roster.filter(p => p.ovr >= 80).length, 0);
      } else {
        val = grp.reduce((a, x) => a + x.w, 0);
      }
      const lbl = pieLeagueGroup === 'region' ? ((REGION_META[gk] && REGION_META[gk].label) || gk) : gk;
      const col = pieLeagueGroup === 'region' ? (MAP_REG_COLORS[gk] || '#38bdf8') : (MAP_DIV_COLORS[gk] || '#38bdf8');
      return { label: lbl, value: val, color: col };
    });
    const tot = Math.max(0.1, rawSlices.reduce((a, s) => a + s.value, 0));
    const slices = rawSlices.map(s => ({
      ...s,
      pct: Math.round((s.value / tot) * 100),
      disp: pieLeagueMetric === 'funds' ? `$${s.value.toFixed(1)}M` : (useEliteFallback ? `${s.value}名` : `${s.value}勝`)
    }));

    const centerTop = pieLeagueMetric === 'funds' ? `$${tot.toFixed(0)}M` : (useEliteFallback ? `${Math.round(tot)}名` : `${Math.round(tot)}勝`);
    const centerSub = pieLeagueMetric === 'funds' ? '全36球団総資金' : (useEliteFallback ? 'A以上精鋭分布' : 'リーグ総勝利数');

    chartHtml = `
      <div class="row-flex" style="margin-bottom:8px;">
        <button class="cat-pill ${pieLeagueGroup==='div'?'active':''}" data-pielg-grp="div">🏆 6地区別</button>
        <button class="cat-pill ${pieLeagueGroup==='region'?'active':''}" data-pielg-grp="region">🌍 5大陸別</button>
        <button class="cat-pill step2 ${pieLeagueMetric==='wins'?'active':''}" data-pielg-met="wins">${useEliteFallback ? '⭐ 上位選手シェア' : '🏅 勝利数シェア'}</button>
        <button class="cat-pill step2 ${pieLeagueMetric==='funds'?'active':''}" data-pielg-met="funds">💰 保有資金シェア</button>
      </div>
      <div class="pie-card-layout">
        <div class="pie-svg-wrap">${createDonutPieSVG(slices, centerTop, centerSub)}</div>
        <div class="pie-legend">
          ${slices.map(s => `
            <div class="pie-legend-row">
              <div class="pie-legend-left"><span class="pie-dot" style="background:${s.color};"></span><b style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${s.label}</b></div>
              <span style="font-weight:900;color:#fde047;white-space:nowrap;">${s.disp} (${s.pct}%)</span>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  return `
    <div class="row-flex" style="margin-bottom:8px;">
      <button class="cat-pill ${pieChartMode==='offense'?'active':''}" data-piemode="offense">🏈 攻撃バランス</button>
      <button class="cat-pill ${pieChartMode==='finance'?'active':''}" data-piemode="finance">💰 財務・予算構成</button>
      <button class="cat-pill ${pieChartMode==='league'?'active':''}" data-piemode="league">🌐 リーグ勢力図</button>
    </div>
    ${chartHtml}
  `;
}

function renderTeamStatsSubTab(el) {
  const sd = appState.seasonData || {};
  const rows = appState.teams.map(t => {
    ensureTeamColorsAndFinance(t);
    const r = calcTeamRatings(t);
    const ovr = getTeamOverall(t);
    const st = (sd.standings && sd.standings[t.id]) || { w:0, l:0, t:0, pf:0, pa:0 };
    const games = st.w + st.l + st.t;
    const pct = games > 0 ? (st.w + st.t * 0.5) / games : 0;
    const payroll = getTeamPayroll(t);
    const surplus = getTeamSurplus(t);
    const funds = Number((t.finance && t.finance.funds) || 0);
    const facSum = FACILITY_DEFS.reduce((a, f) => a + getFacilityLevel(t, f.id), 0);
    const spotSum = ((t.finance && t.finance.spotPrizeLog) || []).reduce((a, x) => a + (x.amt || 0), 0);
    const pStats = Object.values((sd.playerStats) || {}).filter(p => p.teamId === t.id);
    const passYds = Math.round(pStats.reduce((a, p) => a + (p.passYds || 0), 0));
    const rushYds = Math.round(pStats.reduce((a, p) => a + (p.rushYds || 0), 0));
    const tm = (sd.teamMetrics && sd.teamMetrics[t.id]) || {};
    const penCnt = tm.penaltiesTotal || 0;
    const penYds = tm.penaltyYdsTotal || 0;
    const penYpg = games > 0 ? (penYds / games) : 0;
    return {
      team: t, ovr, off: Math.round((r.passOff + r.runOff) / 2), def: Math.round((r.passCov + r.runDef) / 2),
      chem: r.chemistry, mom: getTeamSeasonMomentum(t),
      w: st.w, l: st.l, pct, pf: st.pf, pa: st.pa, diff: st.pf - st.pa,
      ppg: games > 0 ? (st.pf / games) : 0, papg: games > 0 ? (st.pa / games) : 0,
      passYds, rushYds, penCnt, penYds, penYpg, negPenYds: -penYds, funds, payroll, surplus, spotSum, facSum
    };
  });

  rows.sort((a, b) => (b[teamStatsSortKey] ?? 0) - (a[teamStatsSortKey] ?? 0));

  let mainBodyHtml = '';
  if (teamStatsView === 'map') {
    mainBodyHtml = renderTeamStatsWorldMap(rows, sd);
  } else if (teamStatsView === 'pie') {
    mainBodyHtml = renderTeamStatsPieView(rows, sd);
  } else {
    let thead = '', tbody = '';
    if (teamStatsMode === 'ratings') {
      thead = `<tr><th data-tsort="ovr">球団</th><th data-tsort="ovr">OVR</th><th data-tsort="off">攻撃</th><th data-tsort="def">守備</th><th data-tsort="chem">ケミ</th><th data-tsort="mom">勢い</th></tr>`;
      tbody = rows.map(x => `<tr class="${x.team.id===appState.userTeamId?'user-row':''}">
        <td style="text-align:left;font-weight:800;"><span class="tap-team-link" data-team-detail="${x.team.id}" data-tdtab="profile">${x.team.flag||''} ${x.team.abbr}</span></td>
        <td>${renderRankBadge(x.ovr)}</td><td>${renderRankBadge(x.off)}</td><td>${renderRankBadge(x.def)}</td><td>${renderRankBadge(x.chem)}</td>
        <td>${renderMomentumGaugeHTML(x.mom)}</td>
      </tr>`).join('');
    } else if (teamStatsMode === 'record') {
      thead = `<tr><th data-tsort="pct">球団</th><th data-tsort="w">勝敗</th><th data-tsort="ppg">得点</th><th data-tsort="papg">失点</th><th data-tsort="diff">差</th><th data-tsort="passYds">パスYD</th><th data-tsort="rushYds">ランYD</th><th data-tsort="negPenYds">🚩反則YD(少)</th></tr>`;
      tbody = rows.map(x => `<tr class="${x.team.id===appState.userTeamId?'user-row':''}">
        <td style="text-align:left;font-weight:800;"><span class="tap-team-link" data-team-detail="${x.team.id}" data-tdtab="profile">${x.team.flag||''} ${x.team.abbr}</span></td>
        <td><b>${x.w}-${x.l}</b></td><td>${x.ppg.toFixed(1)}</td><td>${x.papg.toFixed(1)}</td>
        <td style="color:${x.diff>=0?'#4ade80':'#f87171'};">${x.diff>=0?'+':''}${x.diff}</td>
        <td>${x.passYds}</td><td>${x.rushYds}</td>
        <td style="color:#fbbf24;">${x.penYds}Y<span style="font-size:0.68rem;color:#94a3b8;">(${x.penCnt})</span></td>
      </tr>`).join('');
    } else {
      thead = `<tr><th data-tsort="funds">球団</th><th data-tsort="funds">資金</th><th data-tsort="payroll">総年俸</th><th data-tsort="surplus">余剰</th><th data-tsort="facSum">維持費</th><th data-tsort="facSum">施設計</th></tr>`;
      tbody = rows.map(x => `<tr class="${x.team.id===appState.userTeamId?'user-row':''}">
        <td style="text-align:left;font-weight:800;"><span class="tap-team-link" data-team-detail="${x.team.id}" data-tdtab="profile">${x.team.flag||''} ${x.team.abbr}</span></td>
        <td style="color:#fde047;font-weight:900;">$${x.funds.toFixed(1)}M</td>
        <td>$${x.payroll.toFixed(1)}M</td>
        <td style="color:#4ade80;">+$${x.surplus.toFixed(1)}M</td>
        <td style="color:#f87171;">-$${(x.facSum * FACILITY_UPKEEP_PER_LV).toFixed(1)}M</td>
        <td><b>Lv.${x.facSum}/48</b></td>
      </tr>`).join('');
    }

    mainBodyHtml = `
      <div class="row-flex" style="margin-bottom:8px;">
        <button class="btn btn-sm ${teamStatsMode==='ratings'?'btn-gold':''}" data-tsmode="ratings">⚡ 能力・勢い</button>
        <button class="btn btn-sm ${teamStatsMode==='record'?'btn-gold':''}" data-tsmode="record">🏆 シーズン成績</button>
        <button class="btn btn-sm ${teamStatsMode==='finance'?'btn-gold':''}" data-tsmode="finance">💰 収支・施設</button>
      </div>
      <div class="small-hint" style="margin-bottom:6px;">※表のヘッダーをタップするとその項目で降順ソートできます。</div>
      <div style="overflow-x:auto;">
        <table class="tstats-table"><thead>${thead}</thead><tbody>${tbody}</tbody></table>
      </div>
    `;
  }

  el.innerHTML = `
    <div class="section-card">
      <div class="section-title">
        <span>📊 全36球団 チーム統計（テーブル・世界地図・円グラフ）</span>
      </div>
      <div class="hub-subtab-bar" style="margin-bottom:10px;">
        <button class="hub-subtab-btn ${teamStatsView==='table'?'active':''}" data-tsview="table">📋 テーブル比較</button>
        <button class="hub-subtab-btn ${teamStatsView==='map'?'active':''}" data-tsview="map">🌍 世界地図ビュー</button>
        <button class="hub-subtab-btn ${teamStatsView==='pie'?'active':''}" data-tsview="pie">🥧 円グラフ分析</button>
      </div>
      ${mainBodyHtml}
    </div>
  `;

  el.querySelectorAll('[data-tsview]').forEach(b => {
    b.onclick = () => { teamStatsView = b.dataset.tsview; renderLeagueView(); };
  });
  el.querySelectorAll('[data-tsmode]').forEach(b => {
    b.onclick = () => {
      teamStatsMode = b.dataset.tsmode;
      teamStatsSortKey = teamStatsMode === 'ratings' ? 'ovr' : (teamStatsMode === 'record' ? 'pct' : 'funds');
      renderLeagueView();
    };
  });
  el.querySelectorAll('[data-tsort]').forEach(th => {
    th.onclick = () => { teamStatsSortKey = th.dataset.tsort; renderLeagueView(); };
  });

  // 世界地図ビューのイベント結線
  el.querySelectorAll('[data-map-gmode]').forEach(b => {
    b.onclick = () => { mapGroupMode = b.dataset.mapGmode; mapFilterKey = 'ALL'; renderLeagueView(); };
  });
  const clrMapBtn = el.querySelector('#wmap-clear-filter');
  if (clrMapBtn) clrMapBtn.onclick = () => { mapFilterKey = 'ALL'; renderLeagueView(); };
  el.querySelectorAll('[data-wmap-tid]').forEach(pin => {
    pin.onclick = () => {
      const tid = pin.dataset.wmapTid;
      if (mapSelectedTeamId === tid) {
        openTeamDetailModal(tid, 'profile');
      } else {
        mapSelectedTeamId = tid;
        renderLeagueView();
      }
    };
  });
  el.querySelectorAll('[data-wmap-filter]').forEach(card => {
    card.onclick = () => {
      const fk = card.dataset.wmapFilter;
      mapFilterKey = (mapFilterKey === fk) ? 'ALL' : fk;
      renderLeagueView();
    };
  });

  // 円グラフビューのイベント結線
  el.querySelectorAll('[data-piemode]').forEach(b => {
    b.onclick = () => { pieChartMode = b.dataset.piemode; renderLeagueView(); };
  });
  const pieTeamSel = el.querySelector('#pie-team-sel');
  if (pieTeamSel) pieTeamSel.onchange = (e) => { pieChartTeamId = e.target.value; renderLeagueView(); };
  el.querySelectorAll('[data-pielg-grp]').forEach(b => {
    b.onclick = () => { pieLeagueGroup = b.dataset.pielgGrp; renderLeagueView(); };
  });
  el.querySelectorAll('[data-pielg-met]').forEach(b => {
    b.onclick = () => { pieLeagueMetric = b.dataset.pielgMet; renderLeagueView(); };
  });
}


// ==================== 🏟️ リーグ共通：チーム詳細モーダル（①プロフィール ②年間/通算成績 ③所属選手一覧） ====================
function openTeamDetailModal(teamId, activeTab = 'profile') {
  const team = getTeam(teamId);
  if (!team) return;
  ensureTeamColorsAndFinance(team);
  const sd = appState.seasonData || {};
  const r = calcTeamRatings(team);
  const ovr = getTeamOverall(team);
  const st = (sd.standings && sd.standings[team.id]) || { w:0, l:0, t:0, pf:0, pa:0 };
  const tc = (sd.teamCareerStats && sd.teamCareerStats[team.id]) || { w:st.w, l:st.l, t:st.t, pf:st.pf, pa:st.pa, seasons:0 };
  const titlesCnt = (sd.titlesCount && sd.titlesCount[team.id]) || 0;
  const pStatsList = Object.values(sd.playerStats || {}).filter(x => x.teamId === team.id);
  const sPassY = Math.round(pStatsList.reduce((a, x) => a + (x.passYds || 0), 0));
  const sRushY = Math.round(pStatsList.reduce((a, x) => a + (x.rushYds || 0), 0));
  const cStatsList = Object.values(sd.careerPlayerStats || {}).filter(x => x.teamId === team.id);
  const cPassY = Math.round(cStatsList.reduce((a, x) => a + (x.passYds || 0), 0));
  const cRushY = Math.round(cStatsList.reduce((a, x) => a + (x.rushYds || 0), 0));

  let tabBodyHtml = '';
  if (activeTab === 'profile') {
    const ratingBars = TEAM_RATING_DEFS.map(d => {
      const v = r[d.key] || 70;
      const col = v >= 85 ? '#facc15' : (v >= 75 ? '#22c55e' : '#38bdf8');
      return `<div class="stat-row"><div class="stat-head"><span style="color:#cbd5e1;">${d.label}</span><span>${renderRankBadge(v)}</span></div><div class="stat-bar-bg"><div class="stat-bar-fill" style="width:${v}%;background:${col};"></div></div></div>`;
    }).join('');
    tabBodyHtml = `
      <div class="section-card" style="margin-bottom:8px;">
        <div class="tdetail-stat-row"><span class="small-hint">本拠地 / 地区</span><b>${team.flag||''} ${team.city} (${team.conf} ${team.div})</b></div>
        <div class="tdetail-stat-row"><span class="small-hint">スタジアム / 環境</span><b>🏟️ ${team.stadium} (${team.climate})</b></div>
        <div class="tdetail-stat-row"><span class="small-hint">HC / OC / DC</span><b style="font-size:0.78rem;">HC ${team.coach.name} / OC ${team.oc.name}(IQ ${valToRank(team.oc.iq)}) / DC ${team.dc.name}(IQ ${valToRank(team.dc.iq)})</b></div>
        <div class="tdetail-stat-row"><span class="small-hint">資金 / 総年俸 / 施設</span><b>$${Number(team.finance.funds||0).toFixed(1)}M / $${getTeamPayroll(team).toFixed(1)}M / Lv.${getTeamFacilityTotalLevel(team)}/48</b></div>
      </div>
      <div class="team-rating-grid">${ratingBars}</div>
    `;
  } else if (activeTab === 'records') {
    const pastTitles = (sd.history || []).filter(h => h.championId === team.id);
    const tmRec = (sd.teamMetrics && sd.teamMetrics[team.id]) || {};
    const tHistChart = (typeof buildTeamHistoryChartSectionHTML === 'function') ? buildTeamHistoryChartSectionHTML(team.id, sd) : '';
    tabBodyHtml = `
      <div class="section-card" style="margin-bottom:8px;">
        <div class="section-title"><span>📅 今季 (${sd.year||2026}) シーズン成績</span><span class="ovr-pill">${st.w}勝${st.l}敗${st.t?st.t+'分':''}</span></div>
        <div class="tdetail-stat-row"><span class="small-hint">総得点 / 総失点</span><b>${st.pf}点 / ${st.pa}点 (得失差 ${st.pf-st.pa>=0?'+':''}${st.pf-st.pa})</b></div>
        <div class="tdetail-stat-row"><span class="small-hint">今季 攻撃パス / ランYD</span><b>パス ${sPassY}YD / ラン ${sRushY}YD</b></div>
        <div class="tdetail-stat-row"><span class="small-hint">🎯 今季 チームQBレイティング / 被INT</span><b style="color:#38bdf8;">${calcQbPasserRating(pStatsList.reduce((a,x)=>a+(x.passComp||0),0), pStatsList.reduce((a,x)=>a+(x.passAtt||0),0), sPassY, pStatsList.reduce((a,x)=>a+(x.passTD||0),0), pStatsList.reduce((a,x)=>a+(x.ints||0),0)).toFixed(1)} / ${pStatsList.reduce((a,x)=>a+(x.ints||0),0)}INT</b></div>
        <div class="tdetail-stat-row"><span class="small-hint">🛡️ 今季 奪INT / FF・FR</span><b style="color:#c084fc;">${pStatsList.reduce((a,x)=>a+(x.defInts||0),0)}INT / ${pStatsList.reduce((a,x)=>a+(x.fumbleForce||0),0)}FF・${pStatsList.reduce((a,x)=>a+(x.fumbleRec||0),0)}FR</b></div>
        <div class="tdetail-stat-row"><span class="small-hint">🚩 今季 反則回数 / 反則YD</span><b style="color:#fbbf24;">${tmRec.penaltiesTotal||0}回 / ${tmRec.penaltyYdsTotal||0}YD</b></div>
      </div>
      ${tHistChart}
      <div class="section-card" style="margin-bottom:8px;">
        <div class="section-title"><span>🏆 通算成績＆優勝実績</span><span class="ovr-pill">優勝 ${titlesCnt}回</span></div>
        <div class="tdetail-stat-row"><span class="small-hint">通算 勝敗</span><b>${tc.w}勝${tc.l}敗${tc.t?tc.t+'分':''}</b></div>
        <div class="tdetail-stat-row"><span class="small-hint">通算 総得点 / 総失点</span><b>${tc.pf}点 / ${tc.pa}点</b></div>
        <div class="tdetail-stat-row"><span class="small-hint">通算 攻撃パス / ランYD</span><b>パス ${cPassY}YD / ラン ${cRushY}YD</b></div>
      </div>
      <div class="section-card" style="margin-bottom:0;">
        <div class="section-title"><span>📜 優勝履歴</span></div>
        ${pastTitles.length > 0
          ? pastTitles.map(h => `<div class="tdetail-stat-row"><span><b>${h.year}年 優勝</b></span><span style="color:var(--gold);">🏆 ${h.score} (vs ${h.runnerUpName})</span></div>`).join('')
          : '<div class="small-hint">まだチャンピオンシップ優勝記録はありません</div>'
        }
      </div>
    `;
  } else {
    // 所属選手一覧（タップで選手プロフィールカードへ遷移）
    const pRows = team.roster.map((p, idx) => {
      const sRec = (sd.playerStats && sd.playerStats[p.id]) || {};
      const stSumm = [
        sRec.passYds ? `P:${Math.round(sRec.passYds)}Y` : '',
        sRec.rushYds ? `R:${Math.round(sRec.rushYds)}Y` : '',
        sRec.recYds  ? `C:${Math.round(sRec.recYds)}Y`  : '',
        (sRec.sacks || sRec.defInts) ? `${sRec.sacks}S/${sRec.defInts}I` : ''
      ].filter(Boolean).join(' ') || '—';
      return `<div class="roster-row" style="padding:5px 7px;margin-bottom:4px;" data-td-player-idx="${idx}">
        <span class="pos-pill">${p.pos}</span>
        <div style="flex:1;min-width:0;">
          <div style="font-weight:800;font-size:0.86rem;"><span class="tap-player-link">#${p.num} ${p.name}</span> ${p.isFranchise ? renderFranchiseBadge() : ''} <span class="grade-pill g-${p.grade}">${p.grade}</span></div>
          <div class="small-hint" style="font-size:0.74rem;">${p.age}歳 • 年俸$${(p.salary||0).toFixed(1)}M • 今季: <span style="color:#7dd3fc;">${stSumm}</span></div>
        </div>
        ${renderRankBadge(p.ovr)}
      </div>`;
    }).join('');
    tabBodyHtml = `<div style="max-height:56dvh;overflow-y:auto;">${pRows}</div>`;
  }

  const overlay = document.getElementById('modal-overlay');
  const body = document.getElementById('modal-body');
  body.innerHTML = `
    <div class="tdetail-hero">
      <div style="display:flex;align-items:center;gap:4px;flex-shrink:0;">
        ${createTeamLogoSVG(team, 42)}${createHelmetSVG(team, 44, 'right')}
      </div>
      <div style="flex:1;min-width:0;">
        <div style="font-size:1.02rem;font-weight:900;color:#fff;">${team.flag||''} ${team.city} ${team.name}</div>
        <div class="small-hint" style="color:var(--gold);">総合 ${renderRankBadge(ovr)} • ${st.w}勝${st.l}敗 • 優勝 ${titlesCnt}回</div>
      </div>
    </div>
    <div class="modal-tab-bar">
      <button class="modal-tab-btn ${activeTab==='profile'?'active':''}" data-tdtab-btn="profile">① プロフィール</button>
      <button class="modal-tab-btn ${activeTab==='records'?'active':''}" data-tdtab-btn="records">② 年間・通算成績</button>
      <button class="modal-tab-btn ${activeTab==='roster'?'active':''}" data-tdtab-btn="roster">③ 所属選手(${team.roster.length})</button>
    </div>
    <div id="tdetail-tab-body">${tabBodyHtml}</div>
    <div class="row-flex" style="margin-top:10px;justify-content:flex-end;">
      <button class="btn" id="td-close" style="width:100%;">閉じる</button>
    </div>
  `;
  overlay.classList.add('open');
  body.querySelectorAll('[data-tdtab-btn]').forEach(b => {
    b.onclick = () => openTeamDetailModal(team.id, b.dataset.tdtabBtn);
  });
  body.querySelectorAll('[data-td-player-idx]').forEach(row => {
    row.onclick = () => {
      const idx = Number(row.dataset.tdPlayerIdx);
      openPlayerCardModal(team, idx, false, 'profile');
    };
  });
  body.querySelector('#td-close').onclick = closePlayerModalAndResume;
}

function bindClickableTeamLinks(container) {
  if (!container) return;
  container.querySelectorAll('[data-team-detail]').forEach(el => {
    el.onclick = (e) => {
      e.stopPropagation();
      openTeamDetailModal(el.dataset.teamDetail, el.dataset.tdtab || 'profile');
    };
  });
}


// =========================================================================
// 9.18 テレビ中継風 フォーメーション別スタメン／控え陣形図タブ（デプスチャート）
// =========================================================================
let depthChartTeamId = appState.userTeamId;
let depthChartSide = 'off'; // 'off' | 'def'
let depthChartFormIdx = 0;  // 0: 第1得意隊形 / 1: 第2得意隊形

// 全攻撃8隊形・全守備7隊形の「9名完全非重複」テレビ中継風レイアウト定義
// ボード高さ446px・縦4段(17%, 38%, 60%, 84%)・横最大4列(13%, 38%, 62%, 87%)で全幅重なりゼロを保証
function getDepthChartSlotsForFormation(formName, isOff) {
  if (isOff) {
    const mapOff = {
      'Spread': [
        { slot:'WR1', pos:'WR', idx:0, backupIdx:3, left:12.5, top:19 },
        { slot:'WR3', pos:'WR', idx:2, backupIdx:3, left:37.5, top:19 },
        { slot:'TE',  pos:'TE', idx:0, backupIdx:1, left:62.5, top:19 },
        { slot:'WR2', pos:'WR', idx:1, backupIdx:3, left:87.5, top:19 },
        { slot:'LT',  pos:'OL', idx:1, backupIdx:3, left:17, top:43 },
        { slot:'C',   pos:'OL', idx:0, backupIdx:3, left:50, top:43 },
        { slot:'RT',  pos:'OL', idx:2, backupIdx:3, left:83, top:43 },
        { slot:'QB',  pos:'QB', idx:0, backupIdx:1, left:36, top:74 },
        { slot:'RB',  pos:'RB', idx:0, backupIdx:1, left:66, top:74 }
      ],
      'Empty': [
        { slot:'WR1', pos:'WR', idx:0, backupIdx:3, left:12.5, top:19 },
        { slot:'WR3', pos:'WR', idx:2, backupIdx:3, left:37.5, top:19 },
        { slot:'TE',  pos:'TE', idx:0, backupIdx:1, left:62.5, top:19 },
        { slot:'WR2', pos:'WR', idx:1, backupIdx:3, left:87.5, top:19 },
        { slot:'LT',  pos:'OL', idx:1, backupIdx:3, left:17, top:45 },
        { slot:'C',   pos:'OL', idx:0, backupIdx:3, left:50, top:45 },
        { slot:'RT',  pos:'OL', idx:2, backupIdx:3, left:83, top:45 },
        { slot:'RB(Slot)', pos:'RB', idx:0, backupIdx:1, left:18, top:74 },
        { slot:'QB',  pos:'QB', idx:0, backupIdx:1, left:50, top:74 }
      ],
      'I-Form': [
        { slot:'WR1', pos:'WR', idx:0, backupIdx:3, left:14, top:19 },
        { slot:'TE',  pos:'TE', idx:0, backupIdx:1, left:50, top:19 },
        { slot:'WR2', pos:'WR', idx:1, backupIdx:3, left:86, top:19 },
        { slot:'LT',  pos:'OL', idx:1, backupIdx:3, left:17, top:41 },
        { slot:'C',   pos:'OL', idx:0, backupIdx:3, left:50, top:41 },
        { slot:'RT',  pos:'OL', idx:2, backupIdx:3, left:83, top:41 },
        { slot:'QB',  pos:'QB', idx:0, backupIdx:1, left:50, top:62 },
        { slot:'FB/WR3', pos:'WR', idx:2, backupIdx:3, left:26, top:84 },
        { slot:'RB',  pos:'RB', idx:0, backupIdx:1, left:66, top:84 }
      ],
      'Jumbo': [
        { slot:'WR1', pos:'WR', idx:0, backupIdx:3, left:15, top:19 },
        { slot:'TE',  pos:'TE', idx:0, backupIdx:1, left:50, top:19 },
        { slot:'WR2', pos:'WR', idx:1, backupIdx:3, left:85, top:19 },
        { slot:'LT',  pos:'OL', idx:1, backupIdx:3, left:17, top:41 },
        { slot:'C',   pos:'OL', idx:0, backupIdx:3, left:50, top:41 },
        { slot:'RT',  pos:'OL', idx:2, backupIdx:3, left:83, top:41 },
        { slot:'WR3(Blk)', pos:'WR', idx:2, backupIdx:3, left:20, top:64 },
        { slot:'QB',  pos:'QB', idx:0, backupIdx:1, left:50, top:64 },
        { slot:'RB',  pos:'RB', idx:0, backupIdx:1, left:50, top:86 }
      ],
      'Shotgun': [
        { slot:'WR1', pos:'WR', idx:0, backupIdx:3, left:12.5, top:19 },
        { slot:'WR3', pos:'WR', idx:2, backupIdx:3, left:37.5, top:19 },
        { slot:'TE',  pos:'TE', idx:0, backupIdx:1, left:62.5, top:19 },
        { slot:'WR2', pos:'WR', idx:1, backupIdx:3, left:87.5, top:19 },
        { slot:'LT',  pos:'OL', idx:1, backupIdx:3, left:17, top:43 },
        { slot:'C',   pos:'OL', idx:0, backupIdx:3, left:50, top:43 },
        { slot:'RT',  pos:'OL', idx:2, backupIdx:3, left:83, top:43 },
        { slot:'RB',  pos:'RB', idx:0, backupIdx:1, left:32, top:74 },
        { slot:'QB',  pos:'QB', idx:0, backupIdx:1, left:62.5, top:74 }
      ],
      'Pistol': [
        { slot:'WR1', pos:'WR', idx:0, backupIdx:3, left:12.5, top:19 },
        { slot:'WR3', pos:'WR', idx:2, backupIdx:3, left:37.5, top:19 },
        { slot:'TE',  pos:'TE', idx:0, backupIdx:1, left:62.5, top:19 },
        { slot:'WR2', pos:'WR', idx:1, backupIdx:3, left:87.5, top:19 },
        { slot:'LT',  pos:'OL', idx:1, backupIdx:3, left:17, top:41 },
        { slot:'C',   pos:'OL', idx:0, backupIdx:3, left:50, top:41 },
        { slot:'RT',  pos:'OL', idx:2, backupIdx:3, left:83, top:41 },
        { slot:'QB',  pos:'QB', idx:0, backupIdx:1, left:50, top:63 },
        { slot:'RB',  pos:'RB', idx:0, backupIdx:1, left:50, top:85 }
      ]
    };
    // Singleback / Pro Set / デフォルト
    return mapOff[formName] || [
      { slot:'WR1', pos:'WR', idx:0, backupIdx:3, left:12.5, top:19 },
      { slot:'WR3', pos:'WR', idx:2, backupIdx:3, left:37.5, top:19 },
      { slot:'TE',  pos:'TE', idx:0, backupIdx:1, left:62.5, top:19 },
      { slot:'WR2', pos:'WR', idx:1, backupIdx:3, left:87.5, top:19 },
      { slot:'LT',  pos:'OL', idx:1, backupIdx:3, left:17, top:41 },
      { slot:'C',   pos:'OL', idx:0, backupIdx:3, left:50, top:41 },
      { slot:'RT',  pos:'OL', idx:2, backupIdx:3, left:83, top:41 },
      { slot:'QB',  pos:'QB', idx:0, backupIdx:1, left:50, top:63 },
      { slot:'RB',  pos:'RB', idx:0, backupIdx:1, left:50, top:85 }
    ];
  } else {
    const mapDef = {
      '3-4': [
        { slot:'FS',  pos:'S',  idx:0, backupIdx:2, left:30, top:19 },
        { slot:'SS',  pos:'S',  idx:1, backupIdx:2, left:70, top:19 },
        { slot:'CB1', pos:'CB', idx:0, backupIdx:2, left:14, top:42 },
        { slot:'CB2', pos:'CB', idx:1, backupIdx:2, left:86, top:42 },
        { slot:'OLB1',pos:'LB', idx:1, backupIdx:2, left:17, top:64 },
        { slot:'MLB', pos:'LB', idx:0, backupIdx:2, left:50, top:64 },
        { slot:'OLB2',pos:'LB', idx:2, backupIdx:1, left:83, top:64 },
        { slot:'DE1', pos:'DL', idx:0, backupIdx:3, left:30, top:86 },
        { slot:'DE2', pos:'DL', idx:1, backupIdx:3, left:70, top:86 }
      ],
      'Nickel': [
        { slot:'FS',  pos:'S',  idx:0, backupIdx:2, left:30, top:19 },
        { slot:'SS',  pos:'S',  idx:1, backupIdx:2, left:70, top:19 },
        { slot:'CB1', pos:'CB', idx:0, backupIdx:2, left:14, top:43 },
        { slot:'NB',  pos:'CB', idx:2, backupIdx:1, left:50, top:43 },
        { slot:'CB2', pos:'CB', idx:1, backupIdx:2, left:86, top:43 },
        { slot:'MLB', pos:'LB', idx:0, backupIdx:2, left:50, top:65 },
        { slot:'DE1', pos:'DL', idx:0, backupIdx:3, left:17, top:86 },
        { slot:'DT1', pos:'DL', idx:1, backupIdx:3, left:50, top:86 },
        { slot:'DE2', pos:'DL', idx:2, backupIdx:3, left:83, top:86 }
      ],
      'Dime': [
        { slot:'FS',  pos:'S',  idx:0, backupIdx:2, left:30, top:19 },
        { slot:'SS',  pos:'S',  idx:1, backupIdx:2, left:70, top:19 },
        { slot:'CB1', pos:'CB', idx:0, backupIdx:2, left:12.5, top:43 },
        { slot:'NB1', pos:'CB', idx:2, backupIdx:1, left:37.5, top:43 },
        { slot:'DB4', pos:'LB', idx:1, backupIdx:2, left:62.5, top:43 },
        { slot:'CB2', pos:'CB', idx:1, backupIdx:2, left:87.5, top:43 },
        { slot:'MLB', pos:'LB', idx:0, backupIdx:2, left:50, top:65 },
        { slot:'DE1', pos:'DL', idx:0, backupIdx:3, left:30, top:86 },
        { slot:'DE2', pos:'DL', idx:1, backupIdx:3, left:70, top:86 }
      ],
      '46 Bear': [
        { slot:'FS',  pos:'S',  idx:0, backupIdx:2, left:50, top:19 },
        { slot:'CB1', pos:'CB', idx:0, backupIdx:2, left:15, top:40 },
        { slot:'SS',  pos:'S',  idx:1, backupIdx:2, left:50, top:40 },
        { slot:'CB2', pos:'CB', idx:1, backupIdx:2, left:85, top:40 },
        { slot:'MLB', pos:'LB', idx:0, backupIdx:2, left:30, top:63 },
        { slot:'OLB', pos:'LB', idx:1, backupIdx:2, left:70, top:63 },
        { slot:'DE1', pos:'DL', idx:0, backupIdx:3, left:17, top:86 },
        { slot:'DT1', pos:'DL', idx:1, backupIdx:3, left:50, top:86 },
        { slot:'DE2', pos:'DL', idx:2, backupIdx:3, left:83, top:86 }
      ],
      'Goal Line': [
        { slot:'FS',  pos:'S',  idx:0, backupIdx:2, left:50, top:19 },
        { slot:'CB1', pos:'CB', idx:0, backupIdx:2, left:15, top:41 },
        { slot:'CB2', pos:'CB', idx:1, backupIdx:2, left:85, top:41 },
        { slot:'MLB', pos:'LB', idx:0, backupIdx:2, left:30, top:63 },
        { slot:'OLB', pos:'LB', idx:1, backupIdx:2, left:70, top:63 },
        { slot:'DE1', pos:'DL', idx:0, backupIdx:3, left:12.5, top:86 },
        { slot:'DT1', pos:'DL', idx:1, backupIdx:3, left:37.5, top:86 },
        { slot:'DT2', pos:'DL', idx:2, backupIdx:3, left:62.5, top:86 },
        { slot:'DE2', pos:'DL', idx:3, backupIdx:2, left:87.5, top:86 }
      ]
    };
    // 4-3 / Prevent / デフォルト
    return mapDef[formName] || [
      { slot:'FS',  pos:'S',  idx:0, backupIdx:2, left:30, top:19 },
      { slot:'SS',  pos:'S',  idx:1, backupIdx:2, left:70, top:19 },
      { slot:'CB1', pos:'CB', idx:0, backupIdx:2, left:14, top:42 },
      { slot:'CB2', pos:'CB', idx:1, backupIdx:2, left:86, top:42 },
      { slot:'MLB', pos:'LB', idx:0, backupIdx:2, left:32, top:64 },
      { slot:'OLB', pos:'LB', idx:1, backupIdx:2, left:68, top:64 },
      { slot:'DE1', pos:'DL', idx:0, backupIdx:3, left:17, top:86 },
      { slot:'DT1', pos:'DL', idx:1, backupIdx:3, left:50, top:86 },
      { slot:'DE2', pos:'DL', idx:2, backupIdx:3, left:83, top:86 }
    ];
  }
}

function renderDepthChartSubTab(el) {
  if (!getTeam(depthChartTeamId)) depthChartTeamId = appState.userTeamId;
  const team = getTeam(depthChartTeamId);
  ensureTeamColorsAndFinance(team);

  const favForms = getTeamFavoriteFormations(team);
  const isOff = (depthChartSide === 'off');
  const sideFavs = isOff ? favForms.off : favForms.def;
  const activeForm = sideFavs[depthChartFormIdx % sideFavs.length] || (isOff ? 'Singleback' : '4-3');
  const coachName = isOff ? `OC ${team.oc.name}` : `DC ${team.dc.name}`;
  const bonusPct = Math.round((isOff ? favForms.offBonus : favForms.defBonus) * 100);

  const teamOpts = appState.teams.map(t => `<option value="${t.id}" ${t.id===depthChartTeamId?'selected':''}>${t.flag||''} ${t.city} ${t.name} (総合 ${valToRank(getTeamOverall(t))})</option>`).join('');

  const byPos = (pos) => team.roster
    .filter(p => p.pos === pos)
    .sort((a, b) => (isPlayerOut(a) ? -99 : getPlayerEffectiveOvr(b)) - (isPlayerOut(b) ? -99 : getPlayerEffectiveOvr(a)));

  const slots = getDepthChartSlotsForFormation(activeForm, isOff);
  const starterIds = new Set();

  const nodesHtml = slots.map(sl => {
    const list = byPos(sl.pos);
    const p = list[sl.idx] || list[0];
    if (!p) return '';
    starterIds.add(p.id);
    const rIdx = team.roster.indexOf(p);
    const bk = list[sl.backupIdx] && list[sl.backupIdx].id !== p.id ? list[sl.backupIdx] : null;
    const injMark = p.injuredWeeks > 0 ? (isPlayerQuestionable(p) ? '🩹' : '🏥') : '';
    const lastName = (p.name || '').split(' ').pop();
    const bkLast = bk ? (bk.name || '').split(' ').pop() : '';

    return `
      <div class="tv-pos-node ${isOff ? '' : 'is-def'} ${p.isFranchise ? 'is-franchise' : ''}" style="left:${sl.left}%;top:${sl.top}%;" data-dc-card="${rIdx}">
        <div class="tv-pos-top">
          <span>${p.isFranchise ? '👑' : ''}${sl.slot}</span>
          ${renderRankBadge(p.ovr)}
        </div>
        <div class="tv-pos-main">
          <div class="tv-pos-av">${createPlayerAvatarSVG(p, team.color1, 20)}</div>
          <div class="tv-pos-name">${injMark}#${p.num} ${lastName}</div>
        </div>
        <div class="tv-pos-sub">${bk ? `控:#${bk.num} ${bkLast}(${valToRank(bk.ovr)})` : '控: なし'}</div>
      </div>
    `;
  }).join('');

  const stPositions = ['K', 'P'];
  const stHtml = stPositions.map(pos => {
    const p = byPos(pos)[0];
    if (!p) return '';
    const rIdx = team.roster.indexOf(p);
    return `<div class="roster-row" style="padding:5px 8px;margin-bottom:4px;" data-dc-card="${rIdx}">
      <span class="pos-pill">${pos}</span>
      <div style="flex:1;font-weight:800;font-size:0.86rem;">#${p.num} ${p.name} <span class="small-hint">(${p.age}歳)</span></div>
      ${renderRankBadge(p.ovr)}
    </div>`;
  }).join('');

  const sidePosSet = isOff ? new Set(['QB','RB','FB','WR','TE','OL']) : new Set(['DL','LB','CB','S']);
  const benchList = team.roster
    .map((p, idx) => ({ p, idx }))
    .filter(({ p }) => sidePosSet.has(p.pos) && !starterIds.has(p.id));

  const benchHtml = benchList.length > 0 ? benchList.map(({ p, idx }) => `
    <div class="roster-row" style="padding:5px 8px;margin-bottom:4px;" data-dc-card="${idx}">
      <span class="pos-pill">${p.pos}</span>
      <div style="flex:1;font-weight:800;font-size:0.86rem;">#${p.num} ${p.name} ${p.isFranchise ? renderFranchiseBadge() : ''} <span class="small-hint">(${p.age}歳 / ${getPersonalityObj(p.personality).label})</span></div>
      ${renderRankBadge(p.ovr)}
    </div>
  `).join('') : '<div class="small-hint">このユニットの控え選手はいません</div>';

  const losTop = isOff ? '32%' : '76%';
  const fdTop  = isOff ? '11%' : '93%';

  el.innerHTML = `
    <div class="section-card">
      <div class="section-title">
        <span>📺 スターティング陣形図（得意隊形連動）</span>
        ${renderRankBadge(getTeamOverall(team), '総合 ')}
      </div>
      <div class="row-flex" style="margin-bottom:8px;">
        <select id="dc-team-sel" class="input-dark" style="flex:1;">${teamOpts}</select>
      </div>
      <div class="row-flex" style="margin-bottom:6px;">
        <button class="btn btn-sm ${isOff?'btn-blue':''}" id="dc-side-off" style="flex:1;">🏈 オフェンス (9人制)</button>
        <button class="btn btn-sm ${!isOff?'btn-red':''}" id="dc-side-def" style="flex:1;">🛡️ ディフェンス (9人制)</button>
      </div>
      <div class="row-flex" style="margin-bottom:8px;">
        ${sideFavs.map((fm, fi) => `<button class="cat-pill is-fav-form ${depthChartFormIdx%sideFavs.length===fi?'active':''}" data-dc-fidx="${fi}" style="flex:1;">⭐得意${fi+1}: ${fm}</button>`).join('')}
      </div>

      <div class="tv-field-board">
        <div class="tv-field-hash" style="left:36%;"></div>
        <div class="tv-field-hash" style="left:64%;"></div>
        <div class="tv-field-los" style="top:${losTop};"></div>
        <div class="tv-field-fd" style="top:${fdTop};"></div>
        <div class="tv-field-form-tag">
          <span>${team.flag||''} ${team.abbr} — ⭐得意隊形: ${activeForm}</span>
          <span style="color:#7dd3fc;">${coachName} (補正+${bonusPct}%)</span>
        </div>
        ${nodesHtml}
      </div>
      <div class="small-hint">※各選手カードをタップすると詳細プロフィール＆成績カードが開きます（右スワイプで元の画面に戻れます）。</div>
    </div>

    <div class="section-card">
      <div class="section-title"><span>🪑 ${isOff ? 'オフェンス' : 'ディフェンス'} 控えメンバー (${benchList.length}名)</span></div>
      ${benchHtml}
    </div>

    <div class="section-card">
      <div class="section-title"><span>🦶 スペシャルチーム主力</span></div>
      ${stHtml}
    </div>
  `;

  el.querySelector('#dc-team-sel').onchange = (e) => { depthChartTeamId = e.target.value; depthChartFormIdx = 0; renderLeagueView(); };
  el.querySelector('#dc-side-off').onclick = () => { depthChartSide = 'off'; depthChartFormIdx = 0; renderLeagueView(); };
  el.querySelector('#dc-side-def').onclick = () => { depthChartSide = 'def'; depthChartFormIdx = 0; renderLeagueView(); };
  el.querySelectorAll('[data-dc-fidx]').forEach(b => {
    b.onclick = () => { depthChartFormIdx = Number(b.dataset.dcFidx); renderLeagueView(); };
  });
  el.querySelectorAll('[data-dc-card]').forEach(node => {
    node.onclick = () => openPlayerCardModal(team, Number(node.dataset.dcCard), false, 'profile');
  });
}

function renderLeagueView() {
  const el = document.getElementById('league-sub-content');
  if (leagueSubTab === 'season') renderSeasonSubTab(el);
  else if (leagueSubTab === 'depth') renderDepthChartSubTab(el);
  else if (leagueSubTab === 'teamstats') renderTeamStatsSubTab(el);
  else if (leagueSubTab === 'facility') renderFacilitySubTab(el);
  else if (leagueSubTab === 'teams') renderTeamsSubTab(el);
  else if (leagueSubTab === 'editor') renderEditorSubTab(el);
  else if (leagueSubTab === 'trade') renderTradeSubTab(el);
  else renderDataSubTab(el);
  bindClickableTeamLinks(el);
}


// =========================================================================
// 9.2 NFL方式 レギュラーシーズン＆14チーム制プレイオフ＆個人成績・タイトルエンジン
// =========================================================================
function makeEmptyStatRecord(id, teamId, name, pos, num) {
  return {
    id, teamId, name, pos, num,
    passAtt: 0, passComp: 0, passYds: 0, passTD: 0, ints: 0,
    rushYds: 0, rushTD: 0,
    recYds: 0, recTD: 0,
    retAtt: 0, retYds: 0, retTD: 0,
    puntAtt: 0, puntYds: 0, puntNetYds: 0, puntTB: 0, puntIn20: 0, puntIn10: 0,
    koAtt: 0, koYds: 0, koLz: 0, koTB: 0, koO20: 0, koOppStartSum: 0,
    fgAtt: 0, fgMade: 0, fgLong: 0, patAtt: 0, patMade: 0,
    tackles: 0, sacks: 0, defInts: 0, fumbleForce: 0, fumbleRec: 0, fumblesLost: 0
  };
}
function ensurePlayerStatEntry(sd, teamId, p) {
  if (!sd.playerStats) sd.playerStats = {};
  if (!sd.careerPlayerStats) sd.careerPlayerStats = {};
  if (!sd.playerStats[p.id]) {
    sd.playerStats[p.id] = makeEmptyStatRecord(p.id, teamId, p.name, p.pos, p.num);
  }
  if (!sd.careerPlayerStats[p.id]) {
    sd.careerPlayerStats[p.id] = makeEmptyStatRecord(p.id, teamId, p.name, p.pos, p.num);
  }
  sd.playerStats[p.id].name = p.name;
  sd.playerStats[p.id].num = p.num;
  sd.careerPlayerStats[p.id].name = p.name;
  sd.careerPlayerStats[p.id].num = p.num;
  sd.careerPlayerStats[p.id].teamId = teamId;
  return sd.playerStats[p.id];
}
function addCareerDelta(p, field, delta) {
  const sd = appState.seasonData;
  if (!sd || !p || !delta) return;
  if (!sd.careerPlayerStats) sd.careerPlayerStats = {};
  if (!sd.careerPlayerStats[p.id]) {
    const tOwner = appState.teams.find(t => t.roster.some(x => x.id === p.id));
    sd.careerPlayerStats[p.id] = makeEmptyStatRecord(p.id, tOwner ? tOwner.id : '', p.name, p.pos, p.num);
  }
  sd.careerPlayerStats[p.id][field] = (sd.careerPlayerStats[p.id][field] || 0) + delta;
}

function recordLivePlayerStatForPlay(res) {
  const sd = appState.seasonData;
  const offTeam = getActiveOffTeam();
  const defTeam = getActiveDefTeam();
  const yds = Math.round(Number(res.yards || 0));
  const qb = getPosPlayer(offTeam, 'QB');
  const rb = getPosPlayer(offTeam, 'RB');
  const wr1 = getPosPlayer(offTeam, 'WR', 0);
  const wr2 = getPosPlayer(offTeam, 'WR', 1);
  const te = getPosPlayer(offTeam, 'TE');
  const dl = getPosPlayer(defTeam, 'DL');
  const lb = getPosPlayer(defTeam, 'LB');
  const db = getPosPlayer(defTeam, 'DB');

  const qbS = ensurePlayerStatEntry(sd, offTeam.id, qb);
  const rbS = ensurePlayerStatEntry(sd, offTeam.id, rb);
  const dlS = ensurePlayerStatEntry(sd, defTeam.id, dl);
  const lbS = ensurePlayerStatEntry(sd, defTeam.id, lb);
  const dbS = ensurePlayerStatEntry(sd, defTeam.id, db);

  if (activeOffPlay && activeOffPlay.type === 'run') {
    rbS.rushYds += yds; addCareerDelta(rb, 'rushYds', yds);
    if (res.type === 'td') { rbS.rushTD++; addCareerDelta(rb, 'rushTD', 1); }
    lbS.tackles++; addCareerDelta(lb, 'tackles', 1);
    if (res.type === 'fumble') {
      rbS.fumblesLost = (rbS.fumblesLost || 0) + 1; addCareerDelta(rb, 'fumblesLost', 1);
      dlS.fumbleForce = (dlS.fumbleForce || 0) + 1; addCareerDelta(dl, 'fumbleForce', 1);
      lbS.fumbleRec = (lbS.fumbleRec || 0) + 1; addCareerDelta(lb, 'fumbleRec', 1);
    }
  } else {
    if (res.isQbScramble) {
      const scY = Math.round(Number(res.qbScrambleYds || 0));
      const scT = Number(res.qbScrambleTd || 0);
      qbS.rushYds = (qbS.rushYds || 0) + scY;
      addCareerDelta(qb, 'rushYds', scY);
      if (scT > 0) {
        qbS.rushTD = (qbS.rushTD || 0) + scT;
        addCareerDelta(qb, 'rushTD', scT);
      }
    }
    if (res.isSack) {
      dlS.sacks++; addCareerDelta(dl, 'sacks', 1);
      dlS.tackles++; addCareerDelta(dl, 'tackles', 1);
      if (res.type === 'fumble') {
        qbS.fumblesLost = (qbS.fumblesLost || 0) + 1; addCareerDelta(qb, 'fumblesLost', 1);
        dlS.fumbleForce = (dlS.fumbleForce || 0) + 1; addCareerDelta(dl, 'fumbleForce', 1);
        lbS.fumbleRec = (lbS.fumbleRec || 0) + 1; addCareerDelta(lb, 'fumbleRec', 1);
      }
    } else if (res.type === 'interception') {
      qbS.passAtt = (qbS.passAtt || 0) + 1; addCareerDelta(qb, 'passAtt', 1);
      qbS.ints++; addCareerDelta(qb, 'ints', 1);
      dbS.defInts++; addCareerDelta(db, 'defInts', 1);
    } else if (res.type === 'incomplete') {
      qbS.passAtt = (qbS.passAtt || 0) + 1; addCareerDelta(qb, 'passAtt', 1);
    } else {
      qbS.passAtt = (qbS.passAtt || 0) + 1; qbS.passComp = (qbS.passComp || 0) + 1;
      addCareerDelta(qb, 'passAtt', 1); addCareerDelta(qb, 'passComp', 1);
      qbS.passYds += yds; addCareerDelta(qb, 'passYds', yds);
      if (res.type === 'td') { qbS.passTD++; addCareerDelta(qb, 'passTD', 1); }
      // v82: 実際に捕球した選手（RB・WR3・TE・2ndターゲット含む）へ正確にrecYds/recTDを加算
      const liveRecObj = (typeof ball !== 'undefined' && ball && ball.holder && ball.holder.id !== 'QB')
        ? ball.holder
        : ((typeof ball !== 'undefined' && ball && ball.targetRec) ? ball.targetRec : null);
      const liveRecId = (liveRecObj && liveRecObj.id) || (activeOffPlay && activeOffPlay.primary) || 'WR1';
      const recP = (liveRecObj && liveRecObj.rosterRef)
        ? liveRecObj.rosterRef
        : (liveRecId === 'RB' ? rb
          : (liveRecId === 'WR2' ? wr2
          : (liveRecId === 'WR3' ? getPosPlayer(offTeam, 'WR', 2)
          : (liveRecId === 'TE' ? te : wr1))));
      const recS = ensurePlayerStatEntry(sd, offTeam.id, recP);
      recS.recYds += yds; addCareerDelta(recP, 'recYds', yds);
      if (res.type === 'td') { recS.recTD++; addCareerDelta(recP, 'recTD', 1); }
      dbS.tackles++; addCareerDelta(db, 'tackles', 1);
      if (res.type === 'fumble') {
        recS.fumblesLost = (recS.fumblesLost || 0) + 1; addCareerDelta(recP, 'fumblesLost', 1);
        lbS.fumbleForce = (lbS.fumbleForce || 0) + 1; addCareerDelta(lb, 'fumbleForce', 1);
        dbS.fumbleRec = (dbS.fumbleRec || 0) + 1; addCareerDelta(db, 'fumbleRec', 1);
      }
    }
  }
}

// v66: 現実NFL準拠 17試合スケジュール生成（36球団: 固定ローテーション14試合 ＋ 前年同順位調整3試合）
function getSeasonDivisionGroupsOrdered() {
  const sd = appState.seasonData || {};
  const prevRanks = sd.prevDivRanks || {};
  const confOrder = ['AGC', 'NGC'];
  const groups = [];
  confOrder.forEach(conf => {
    const divs = [...new Set(appState.teams.filter(t => t.conf === conf).map(t => t.div))];
    divs.forEach(div => {
      const list = appState.teams.filter(t => t.conf === conf && t.div === div).sort((a, b) => {
        const ra = typeof prevRanks[a.id] === 'number' ? prevRanks[a.id] : (100 - getTeamOverall(a));
        const rb = typeof prevRanks[b.id] === 'number' ? prevRanks[b.id] : (100 - getTeamOverall(b));
        return ra - rb;
      });
      groups.push({ conf, div, ids: list.map(t => t.id) });
    });
  });
  return groups;
}

function generateSeasonSchedule(totalWeeks) {
  const groups = getSeasonDivisionGroupsOrdered();
  const isStd40 = (groups.length === 8 && groups.every(g => g.ids.length === 5));
  if (!isStd40) {
    const ids = appState.teams.map(t => t.id);
    const arr = [...ids];
    const schedule = [];
    const fixed = arr[0];
    let rot = arr.slice(1);
    for (let w = 0; w < totalWeeks; w++) {
      const weekGames = [];
      const order = [fixed, ...rot];
      const halfN = Math.floor(order.length / 2);
      for (let i = 0; i < halfN; i++) {
        const tA = order[i], tB = order[order.length - 1 - i];
        const swap = (w + i) % 2 === 1;
        weekGames.push({ home: swap ? tB : tA, away: swap ? tA : tB, homeScore: null, awayScore: null, played: false });
      }
      schedule.push(weekGames);
      rot = [rot[rot.length - 1], ...rot.slice(0, rot.length - 1)];
    }
    return schedule;
  }

  const yearShift = Math.max(0, ((appState.seasonData && appState.seasonData.year) || 2026) - 2026);
  const homeCount = {};
  appState.teams.forEach(t => { homeCount[t.id] = 0; });

  const mkGame = (tA, tB, meta = {}) => {
    const hA = homeCount[tA] || 0, hB = homeCount[tB] || 0;
    const aHome = (hA < hB) ? true : (hB < hA ? false : Math.random() < 0.5);
    const home = aHome ? tA : tB;
    const away = aHome ? tB : tA;
    homeCount[home] = (homeCount[home] || 0) + 1;
    return {
      home, away, homeScore: null, awayScore: null, played: false,
      isDivMatch: !!meta.isDivMatch,
      isSameRankMatch: !!meta.isSameRankMatch,
      schedKind: meta.schedKind || 'rot'
    };
  };

  const k5Inside = [
    [[1,4],[2,3]],
    [[0,2],[3,4]],
    [[0,4],[1,3]],
    [[0,1],[2,4]],
    [[0,3],[1,2]]
  ];

  const buildDivPlusSameRank5Weeks = (divPairs, flipHome = false) => {
    const weeks5 = [];
    for (let r = 0; r < 5; r++) {
      const wg = [];
      divPairs.forEach(([gA, gB]) => {
        k5Inside[r].forEach(([i, j]) => {
          const a1 = flipHome ? groups[gA].ids[j] : groups[gA].ids[i];
          const a2 = flipHome ? groups[gA].ids[i] : groups[gA].ids[j];
          const b1 = flipHome ? groups[gB].ids[j] : groups[gB].ids[i];
          const b2 = flipHome ? groups[gB].ids[i] : groups[gB].ids[j];
          wg.push(mkGame(a1, a2, { isDivMatch: true, schedKind: 'div' }));
          wg.push(mkGame(b1, b2, { isDivMatch: true, schedKind: 'div' }));
        });
        wg.push(mkGame(groups[gA].ids[r], groups[gB].ids[r], { isSameRankMatch: true, schedKind: 'same_rank' }));
      });
      weeks5.push(wg);
    }
    return weeks5;
  };

  const pairTwoDivs5 = (gA, gB, shift, isSameRank) => {
    const out = [];
    for (let i = 0; i < 5; i++) {
      const j = isSameRank ? i : ((i + shift) % 5);
      out.push(mkGame(groups[gA].ids[i], groups[gB].ids[j], {
        isSameRankMatch: !!isSameRank,
        schedKind: isSameRank ? 'same_rank' : 'rot'
      }));
    }
    return out;
  };

  const divBlock1 = buildDivPlusSameRank5Weeks([[0,1],[2,3],[4,5],[6,7]], false);
  const divBlock2 = buildDivPlusSameRank5Weeks([[0,2],[1,3],[4,6],[5,7]], true);
  const divWeeks10 = [...divBlock1, ...divBlock2];

  const sameRankWeeks4 = [
    [...pairTwoDivs5(0,3,0,true), ...pairTwoDivs5(1,2,0,true), ...pairTwoDivs5(4,7,0,true), ...pairTwoDivs5(5,6,0,true)],
    ...[0, 1, 2].map(k => {
      const off = (yearShift + k) % 4;
      return [
        ...pairTwoDivs5(0, 4 + ((0 + off) % 4), 0, true),
        ...pairTwoDivs5(1, 4 + ((1 + off) % 4), 0, true),
        ...pairTwoDivs5(2, 4 + ((2 + off) % 4), 0, true),
        ...pairTwoDivs5(3, 4 + ((3 + off) % 4), 0, true)
      ];
    })
  ];

  const rotOff = (yearShift + 3) % 4;
  const rotWeeks3 = [1, 2, 3].map(sh => [
    ...pairTwoDivs5(0, 4 + ((0 + rotOff) % 4), sh, false),
    ...pairTwoDivs5(1, 4 + ((1 + rotOff) % 4), sh, false),
    ...pairTwoDivs5(2, 4 + ((2 + rotOff) % 4), sh, false),
    ...pairTwoDivs5(3, 4 + ((3 + rotOff) % 4), sh, false)
  ]);

  const otherWeeks7 = [
    sameRankWeeks4[0], rotWeeks3[0], sameRankWeeks4[1],
    rotWeeks3[1], sameRankWeeks4[2], rotWeeks3[2], sameRankWeeks4[3]
  ];
  const divSlotSet = new Set([0, 2, 4, 6, 8, 10, 12, 14, 15, 16]);
  const all17 = [];
  let di = 0, oi = 0;
  for (let w = 0; w < 17; w++) {
    if (divSlotSet.has(w) && di < divWeeks10.length) all17.push(divWeeks10[di++]);
    else if (oi < otherWeeks7.length) all17.push(otherWeeks7[oi++]);
    else if (di < divWeeks10.length) all17.push(divWeeks10[di++]);
  }
  return all17.slice(0, Math.max(1, totalWeeks || 17));
}

// =========================================================================
// 9.15 レギュラーシーズン スポット賞金（ライバル戦／ビッグゲーム）＆ 複数年スポンサー契約
// =========================================================================
function evaluateSpotSponsorForGame(homeId, awayId, weekNum = 1) {
  const hT = getTeam(homeId), aT = getTeam(awayId);
  if (!hT || !aT) return null;
  const isDivisionRival = (hT.conf === aT.conf && hT.div === aT.div);
  const sd = appState.seasonData || {};
  const hRec = (sd.standings && sd.standings[homeId]) || { w:0, l:0, t:0 };
  const aRec = (sd.standings && sd.standings[awayId]) || { w:0, l:0, t:0 };
  const hOvr = getTeamOverall(hT), aOvr = getTeamOverall(aT);
  const isTopClash = (weekNum >= 3 && getWinPct(hRec) >= 0.55 && getWinPct(aRec) >= 0.55);
  const isPowerClash = (hOvr >= 79 && aOvr >= 79);
  const hash = (homeId.charCodeAt(0) * 17 + awayId.charCodeAt(0) * 31 + weekNum * 13);
  const isPrimetime = (hash % 5 === 0);

  if (!isDivisionRival && !isTopClash && !isPowerClash && !isPrimetime) return null;

  let kindLabel = '🌟 注目プライムタイムマッチ';
  let baseAmt = 2.0;
  if (isDivisionRival) { kindLabel = '🔥 同地区ライバル決戦'; baseAmt = 2.8; }
  else if (isTopClash) { kindLabel = '👑 上位対決ビッグゲーム'; baseAmt = 3.2; }
  else if (isPowerClash) { kindLabel = '⚡ 強豪激突ビッグゲーム'; baseAmt = 2.6; }

  const hEcon = getCityEconomyProfile(hT);
  const spPool = hEcon.megaBoost >= 2 ? SPONSOR_COMPANIES.filter(s => s.tier === 'mega' || s.tier === 'major') : SPONSOR_COMPANIES;
  const sp = spPool[hash % spPool.length] || SPONSOR_COMPANIES[hash % SPONSOR_COMPANIES.length];
  const tInfo = SPONSOR_TIERS[sp.tier] || SPONSOR_TIERS.mid;
  const prizeAmt = Number((baseAmt * tInfo.mul * (hEcon.spotMul || 1.0)).toFixed(1));
  return {
    kindLabel, sponsorName: sp.name, sponsorIcon: sp.icon,
    tier: sp.tier, tierLabel: tInfo.label, tierCls: tInfo.cls, prizeAmt
  };
}

function awardSpotPrizeToWinner(winnerId, spotInfo, oppAbbr, weekNum) {
  if (!spotInfo || !winnerId) return;
  const wt = getTeam(winnerId);
  ensureTeamColorsAndFinance(wt);
  wt.finance.funds = Number((wt.finance.funds + spotInfo.prizeAmt).toFixed(1));
  wt.finance.totalSaved = Number(((wt.finance.totalSaved || 0) + spotInfo.prizeAmt).toFixed(1));
  wt.finance.spotPrizeLog.unshift({
    week: weekNum, opp: oppAbbr, kindLabel: spotInfo.kindLabel,
    sponsor: `${spotInfo.sponsorIcon}${spotInfo.sponsorName}`,
    tierLabel: spotInfo.tierLabel, amt: spotInfo.prizeAmt
  });
  if (wt.finance.spotPrizeLog.length > 20) wt.finance.spotPrizeLog.pop();
}

// シーズン開幕時：複数年スポンサー固定契約金の支給 ＆ 施設年間維持費の精算
function payAnnualSponsorContractsAllTeams() {
  appState.teams.forEach((t, ti) => {
    ensureTeamColorsAndFinance(t, ti);
    let fixedSum = 0;
    t.sponsorContracts.forEach(sc => {
      if (sc.yearsLeft > 0) fixedSum += Number(sc.annualFee || 0);
    });
    const upkeep = getTeamAnnualUpkeep(t);
    t.finance.lastUpkeep = upkeep;
    const netDelta = Number((fixedSum - upkeep).toFixed(1));
    t.finance.funds = Math.max(0, Number((t.finance.funds + netDelta).toFixed(1)));
    if (fixedSum > 0) {
      t.finance.totalSaved = Number(((t.finance.totalSaved || 0) + fixedSum).toFixed(1));
    }
  });
}

// オフシーズン突入時：選手契約年数-1、スポンサー契約年数-1、FA市場生成
function prepareOffseasonContractsAndSponsors() {
  const year = (appState.seasonData ? appState.seasonData.year : 2026) + 1;
  appState.coordinatorMarket = generateCoordinatorMarket(year);
  appState.teams.forEach((t, ti) => {
    ensureTeamColorsAndFinance(t, ti);
    // スポンサー契約年数-1（0になったものは満了で自動削除、CPUは自動再契約）
    t.sponsorContracts.forEach(sc => { sc.yearsLeft = Math.max(0, (sc.yearsLeft || 1) - 1); });
    t.sponsorContracts = t.sponsorContracts.filter(sc => sc.yearsLeft > 0);
    if (t.id !== appState.userTeamId && t.sponsorContracts.length < 2) {
      const sp = SPONSOR_COMPANIES[(ti * 7 + year * 5) % SPONSOR_COMPANIES.length];
      const tiObj = SPONSOR_TIERS[sp.tier];
      t.sponsorContracts.push({
        slot: t.sponsorContracts.length === 0 ? 'main' : 'sub',
        sponsorId: sp.id, name: sp.name, icon: sp.icon, industry: sp.industry,
        tier: sp.tier, tierLabel: tiObj.label, tierCls: tiObj.cls,
        annualFee: Number(((t.sponsorContracts.length === 0 ? 4.8 : 2.4) * tiObj.mul).toFixed(1)),
        yearsLeft: 2, totalYears: 2
      });
    }
    // 選手契約年数-1（CPUは自動再契約、自軍は0年選手を引き留め交渉対象として残す）
    t.roster.forEach(p => {
      p.contractYears = Math.max(0, (typeof p.contractYears === 'number' ? p.contractYears : 2) - 1);
      if (t.id !== appState.userTeamId && p.contractYears === 0) {
        p.contractYears = 1 + Math.floor(Math.random() * 3);
      }
    });
  });

  appState.offseasonFA = generateFreeAgentPool(year);
}

// v54: FA市場プール生成を独立関数化（シーズン中に開いても契約年数が減らない）
function generateFreeAgentPool(year = 2026) {
  const faPos = ['QB','QB','RB','RB','RB','WR','WR','WR','WR','TE','TE','OL','OL','OL','DL','DL','DL','LB','LB','LB','CB','CB','S','K'];
  return faPos.map((pos, i) => {
    const seed = year * 3137 + i * 67 + 11;
    const origF = pickPlayerOrigin(seed + 3);
    const tier = 68 + Math.floor(seededRand(seed) * 15);
    const stats = applyRegionTendencyBalanced(generateStatsForPos(pos, tier, seed + 5), pos, origF.region);
    const specials = generateSpecialsForTier(tier, seed + 9);
    const ovr = calcOvr(pos, stats);
    const grade = calcGrade(ovr, specials);
    const body = generateBodyProfile(pos, seed + 13);
    const rNameF = generateRegionalName(origF.country, origF.region, seed + 15);
    const pObj = {
      id: `FA_${year}_${i}`, pos, num: 1 + (i % 98),
      name: rNameF.full,
      age: 24 + Math.floor(seededRand(seed + 17) * 9),
      draft: generateDraftString(ovr, seed), heightCm: body.heightCm, weightKg: body.weightKg,
      hometown: generateRegionalHometown(origF.country, seed + 19),
      country: origF.country, flag: origF.flag, region: origF.region,
      stats, specials, ovr, grade,
      growthCurve: GROWTH_CURVES[i % GROWTH_CURVES.length].id,
      personality: PERSONALITIES[(i * 3 + year) % PERSONALITIES.length].id,
      weatherRes: generateWeatherRes('mild', seed + 23, false),
      injuredWeeks: 0, injuryStatus: 'healthy', contractYears: 0,
      appearance: generateRegionalAppearance(origF.region, origF.country, pos, seed + 29)
    };
    if (['WR', 'RB', 'CB', 'S'].includes(pos) && seededRand(seed + 37) < 0.25) {
      pObj.isReturnSpecialist = true;
      const trPick = seededRand(seed + 41);
      pObj.returnTrait = trPick < 0.45 ? 'elec' : (trPick < 0.80 ? 'sure' : 'both');
      if (pObj.returnTrait === 'elec' || pObj.returnTrait === 'both') {
        pObj.stats.spd = Math.min(99, Math.max(88, (pObj.stats.spd || 78) + 5));
        pObj.stats.agi = Math.min(99, Math.max(85, (pObj.stats.agi || 78) + 4));
        pObj.stats.acc = Math.min(99, Math.max(85, (pObj.stats.acc || 78) + 4));
      }
      if (pObj.returnTrait === 'sure' || pObj.returnTrait === 'both') {
        pObj.stats.cth = Math.min(99, Math.max(86, (pObj.stats.cth || 76) + 5));
      }
      pObj.ovr = calcOvr(pos, pObj.stats);
      pObj.grade = calcGrade(pObj.ovr, pObj.specials);
    }
    pObj.salary = calcPlayerSalary(pObj);
    return pObj;
  }).sort((a, b) => b.ovr - a.ovr);
}

// v54: プレシーズン・エキシビション精算（上限4試合・勝敗別出場賞金・CPU他35球団へも公平計上）
function completePreseasonExhibitionMatch(userPts, oppPts) {
  const sd = appState.seasonData || createDefaultSeasonData();
  const maxG = (typeof PRESEASON_MAX_GAMES !== 'undefined') ? PRESEASON_MAX_GAMES : 4;
  sd.preseasonGamesPlayed = Math.min(maxG, (sd.preseasonGamesPlayed || 0) + 1);

  const userWon = userPts > oppPts;
  const userPrize = userWon ? 2.5 : 1.2;
  const uTeam = getTeam(appState.userTeamId);
  ensureTeamColorsAndFinance(uTeam);
  uTeam.finance.funds = Number((uTeam.finance.funds + userPrize).toFixed(1));
  uTeam.finance.totalSaved = Number(((uTeam.finance.totalSaved || 0) + userPrize).toFixed(1));
  uTeam.finance.lastSurplusAdded = userPrize;

  // CPU他35球団へのプレシーズン賞金配分：チーム力(OVR)と都市経済規模(CITY_ECONOMY_RANK S/A/B/C)に応じて変動
  appState.teams.forEach((t, ti) => {
    if (t.id === appState.userTeamId) return;
    ensureTeamColorsAndFinance(t, ti);
    const ovr = getTeamOverall(t);
    const econ = getCityEconomyProfile(t);
    const econRankMul = { S: 1.38, A: 1.18, B: 1.00, C: 0.84 }[econ.rank] || 1.0;
    const winProb = Math.min(0.74, Math.max(0.28, 0.50 + (ovr - 75) * 0.018));
    const cpuWon = (t.id === appState.oppTeamId) ? (oppPts > userPts) : (Math.random() < winProb);
    const baseMatchPrize = cpuWon ? 2.4 : 1.1;
    const ovrSponsorBonus = Math.max(0.2, (ovr - 66) * 0.065);
    const marketGateRev = (0.75 * econRankMul) * (econ.revMul || 1.0);
    const cpuAdd = Number(Math.max(1.2, Math.min(6.2, (baseMatchPrize * (0.85 + econRankMul * 0.15)) + ovrSponsorBonus + marketGateRev)).toFixed(1));
    t.finance.funds = Number((t.finance.funds + cpuAdd).toFixed(1));
    t.finance.totalSaved = Number(((t.finance.totalSaved || 0) + cpuAdd).toFixed(1));
    t.finance.lastSurplusAdded = cpuAdd;
  });
  saveState();
  return { userPrize, played: sd.preseasonGamesPlayed, max: maxG };
}

function startNewSeason(totalWeeks) {
  const sd = appState.seasonData;
  sd.phase = 'regular';
  sd.totalWeeks = totalWeeks;
  sd.currentWeek = 1;
  sd.preseasonPowerRank = {};
  [...appState.teams].sort((a, b) => getTeamOverall(b) - getTeamOverall(a)).forEach((t, idx) => {
    sd.preseasonPowerRank[t.id] = idx + 1;
  });
  if (!sd.prevDivRanks || Object.keys(sd.prevDivRanks).length < appState.teams.length) {
    sd.prevDivRanks = {};
    ['AGC', 'NGC'].forEach(conf => {
      [...new Set(appState.teams.filter(t => t.conf === conf).map(t => t.div))].forEach(div => {
        appState.teams.filter(t => t.conf === conf && t.div === div)
          .sort((a, b) => getTeamOverall(b) - getTeamOverall(a))
          .forEach((t, idx) => { sd.prevDivRanks[t.id] = idx + 1; });
      });
    });
  }
  sd.mediaNewsLog = [];
  sd.activeMediaBuff = null;
  sd.weeklyNewInjuries = [];

  sd.schedule = generateSeasonSchedule(totalWeeks);
  sd.standings = {};
  sd.playerStats = {};
  sd.teamMetrics = {};
  sd.playoffs = null;
  appState.teams.forEach(t => {
    sd.standings[t.id] = { w: 0, l: 0, t: 0, pf: 0, pa: 0 };
  });
  // 各週18試合から注目度上位4試合を「🌙 ナイトゲーム（世界中継スペシャル）」に設定し高額スポンサー付与
  sd.schedule.forEach((wg, wi) => {
    const scored = wg.map((g, gi) => {
      const hT = getTeam(g.home), aT = getTeam(g.away);
      let sc = (getTeamOverall(hT) + getTeamOverall(aT)) * 0.5;
      if (hT.conf === aT.conf && hT.div === aT.div) sc += 12;
      if (hT.region !== aT.region) sc += 9;
      sc += ((wi * 17 + gi * 13) % 7);
      return { g, sc };
    }).sort((a, b) => b.sc - a.sc);
    const nightSet = new Set(scored.slice(0, 4).map(x => x.g));
    wg.forEach((g, gi) => {
      g.isNightGame = nightSet.has(g);
      if (g.isNightGame) {
        const megaPool = SPONSOR_COMPANIES.filter(s => s.tier === 'mega' || s.tier === 'major');
        const sp = megaPool[(wi * 5 + gi * 3) % megaPool.length];
        const tInfo = SPONSOR_TIERS[sp.tier] || SPONSOR_TIERS.mega;
        g.spotPrize = {
          kindLabel: '🌙 WORLD PRIMETIME 世界中継スペシャル',
          sponsorName: sp.name, sponsorIcon: sp.icon,
          tier: sp.tier, tierLabel: tInfo.label, tierCls: tInfo.cls,
          prizeAmt: Number((5.2 * tInfo.mul).toFixed(1)),
          appearBonus: 1.5,
          isNightGame: true
        };
      } else {
        g.spotPrize = evaluateSpotSponsorForGame(g.home, g.away, wi + 1);
      }
    });
  });
  sd.preseasonGamesPlayed = 0;
  if (!Array.isArray(appState.offseasonFA) || appState.offseasonFA.length < 12) {
    appState.offseasonFA = generateFreeAgentPool(sd.year || 2026);
  }
  payAnnualSponsorContractsAllTeams();
  appState.gameMode = 'season';
  appState.seasonScene = 'clubhouse';
  appState.weeklyTraining = { offIds: [], defIds: [] };
  saveState();
  updateModeStripUI();
  switchMainTab('hub');
}

// バックグラウンド試合シミュレータ（NFL実データ分布近似：平均20〜24点・QB 3500-4800YD/17試合等）
// 2025年最新NFLオーバータイムルール・シミュレーター（両軍最低1ポゼッション保証→サドンデス、RS=10分1ピリオド制／PO=無制限）
function simulateNfl2025Overtime(homeOvr, awayOvr, allowTie = true) {
  const hEdge = Math.max(-0.08, Math.min(0.08, (homeOvr - awayOvr) * 0.006));
  const rollDrivePts = (isHome) => {
    const e = isHome ? hEdge : -hEdge;
    const r = Math.random();
    const tdP = Math.max(0.14, Math.min(0.42, 0.27 + e));
    const fgP = Math.max(0.14, Math.min(0.32, 0.23 + e * 0.5));
    if (r < tdP) return Math.random() < 0.94 ? 7 : 6;
    if (r < tdP + fgP) return 3;
    return 0;
  };
  let hAdd = 0, aAdd = 0, periods = 0;
  const maxPeriods = allowTie ? 1 : 6;
  while (periods < maxPeriods) {
    periods++;
    const firstIsHome = Math.random() < 0.5;
    // 1st possession (guaranteed)
    const p1 = rollDrivePts(firstIsHome);
    if (firstIsHome) hAdd += p1; else aAdd += p1;
    // 2nd possession (2025 rule: guaranteed even after 1st poss TD)
    const p2 = rollDrivePts(!firstIsHome);
    if (firstIsHome) aAdd += p2; else hAdd += p2;
    if (hAdd !== aAdd) return { homeAdd: hAdd, awayAdd: aAdd, periods };

    // Sudden death within remaining OT clock (RS 10min -> ~2-3 remaining drives; PO 15min -> ~4 drives)
    const remDrives = allowTie ? 3 : 5;
    let curHome = firstIsHome;
    for (let d = 0; d < remDrives; d++) {
      const pd = rollDrivePts(curHome);
      if (pd > 0) {
        if (curHome) hAdd += pd; else aAdd += pd;
        return { homeAdd: hAdd, awayAdd: aAdd, periods };
      }
      curHome = !curHome;
    }
  }
  if (!allowTie && hAdd === aAdd) {
    if (Math.random() < 0.5 + hEdge) hAdd += 3; else aAdd += 3;
  }
  return { homeAdd: hAdd, awayAdd: aAdd, periods };
}

function simulateBackgroundGame(homeId, awayId, allowTie = true, isNeutralSite = false, neutralHostId = null) {
  const hTeam = getTeam(homeId), aTeam = getTeam(awayId);
  const vTeam = (isNeutralSite && neutralHostId && getTeam(neutralHostId)) ? getTeam(neutralHostId) : hTeam;
  const wth = rollWeatherForStadium(vTeam, appState.season, !!isNeutralSite);
  // v66: エースQB・主力スター負傷離脱の実効戦力インパクト計算（現実NFLの急降下・下剋上を再現）
  const calcInjuryPenalty = (team) => {
    const qbs = (team.roster || []).filter(p => p.pos === 'QB').sort((a, b) => b.ovr - a.ovr);
    let pen = 0;
    if (qbs[0] && qbs[0].injuredWeeks > 0) {
      const qbGap = qbs[1] ? Math.max(3, qbs[0].ovr - qbs[1].ovr) : 8;
      pen += (qbs[0].injuryStatus === 'out') ? Math.min(7.5, 3.2 + qbGap * 0.42) : 1.6;
    }
    (team.roster || []).forEach(p => {
      if (p.pos !== 'QB' && p.injuredWeeks > 0) {
        if (p.injuryStatus === 'out') pen += (p.ovr >= 82 ? 1.5 : 0.7);
        else pen += (p.ovr >= 82 ? 0.55 : 0.25);
      }
    });
    return Math.min(12.0, pen);
  };
  const hOvr = getTeamOverall(hTeam) - calcInjuryPenalty(hTeam);
  const aOvr = getTeamOverall(aTeam) - calcInjuryPenalty(aTeam);
  const hR = calcTeamRatings(hTeam), aR = calcTeamRatings(aTeam);
  const hMom = getTeamSeasonMomentum(hTeam), aMom = getTeamSeasonMomentum(aTeam);
  const weatherScoreMod = (wth.type === 'blizzard' || wth.type === 'wind' || wth.type === 'storm') ? 0.88 : 1.0;

  // v73: HTA強化によるホーム金星アップセット調整（スーパーボウル中立地はHTA=0完全中立）
  const hChem = (hR.chemistry || 74), aChem = (aR.chemistry || 74);
  const hDisc = (hR.discipline || 74), aDisc = (aR.discipline || 74);
  const htaHomeAdd = isNeutralSite ? 0 : (((hR.homeMastery || 75) - 72) * 0.11 + (wth.htaEnv || 2) * 0.16);
  const htaAwayAdd = isNeutralSite ? 0 : (((aR.roadResilience || 75) - 76) * 0.09);
  const baseH = isNeutralSite ? 22.2 : 23.6;
  const baseA = isNeutralSite ? 22.2 : 21.0;
  const hEdge = (hChem - aChem) * 0.22 + (hDisc - aDisc) * 0.13 + htaHomeAdd + ((hR.clutch || 75) - (aR.clutch || 75)) * 0.06 + ((hR.rosterDepth || 75) - (aR.rosterDepth || 75)) * 0.04;
  const aEdge = (aChem - hChem) * 0.22 + (aDisc - hDisc) * 0.13 + htaAwayAdd + ((aR.clutch || 75) - (hR.clutch || 75)) * 0.06 + ((aR.rosterDepth || 75) - (hR.rosterDepth || 75)) * 0.04;
  const rawH = baseH + (hOvr - aOvr) * 0.24 + hEdge + (hMom - aMom) * 1.25 + (Math.random() - 0.5) * 25.0;
  const rawA = baseA + (aOvr - hOvr) * 0.24 + aEdge + (aMom - hMom) * 1.25 + (Math.random() - 0.5) * 25.0;
  let hPts = Math.min(44, Math.max(3, Math.round(rawH * weatherScoreMod)));
  let aPts = Math.min(44, Math.max(3, Math.round(rawA * weatherScoreMod)));
  // Q4終了時同点（約6%前後でOT突入）→ 2025年NFLオーバータイムルール（RS引き分け率 約0.4〜0.5%、PO 0%）
  if (hPts === aPts || (Math.abs(hPts - aPts) === 1 && Math.random() < 0.14)) {
    if (hPts !== aPts) aPts = hPts;
    const otRes = simulateNfl2025Overtime(hOvr, aOvr, allowTie);
    hPts += otRes.homeAdd;
    aPts += otRes.awayAdd;
  }

  const sd = appState.seasonData;
  const addTeamStats = (team, pts) => {
    let boxSacks = 0, boxDefInts = 0, boxFumRec = 0, boxFumLost = 0;
    const qb = getPosPlayer(team, 'QB'), rb = getPosPlayer(team, 'RB');
    const wr1 = getPosPlayer(team, 'WR', 0), wr2 = getPosPlayer(team, 'WR', 1), te = getPosPlayer(team, 'TE');
    const dl = getPosPlayer(team, 'DL'), lb = getPosPlayer(team, 'LB'), db = getPosPlayer(team, 'DB');

    const tds = Math.max(0, Math.floor(pts / 7.4));
    const passBias = team.coach.offStyle === 'pass_heavy' ? 0.68 : (team.coach.offStyle === 'run_heavy' ? 0.48 : 0.60);
    const passTD = Math.round(tds * passBias);
    const rushTD = Math.max(0, tds - passTD);

    const passYds = Math.round((145 + (qb.stats.tha || 75) * 0.96 + (Math.random() - 0.50) * 86) * weatherScoreMod * (0.85 + passBias * 0.3));
    const rushYds = Math.round((80 + (rb.stats.spd || 75) * 0.46 + (Math.random() - 0.50) * 48) * (1.22 - passBias * 0.35));
    const ints = Math.random() < (0.58 + (78 - (qb.stats.iq || 75)) * 0.012) ? (Math.random() < 0.25 ? 2 : 1) : 0;

    const pYFinal = Math.max(90, passYds);
    const rYFinal = Math.max(20, rushYds);
    const w1Y = Math.round(passYds * 0.35), w1T = Math.round(passTD * 0.38);
    const w2Y = Math.round(passYds * 0.27), w2T = Math.round(passTD * 0.26);
    const teY = Math.round(passYds * 0.20), teT = Math.round(passTD * 0.20);
    const rbRecY = Math.max(0, Math.round(passYds * 0.18)), rbRecT = Math.max(0, passTD - w1T - w2T - teT);

    // v75: QBレイティング平均適正化キャリブレーション（平均86.0〜88.5 / 既存passYds・passTD・ints非干渉）
    const qTha = (qb.stats && qb.stats.tha) || 75;
    const qIq  = (qb.stats && qb.stats.iq) || 75;
    const targetYpa = Math.max(5.0, Math.min(9.0, 6.85 + (qTha - 76.5) * 0.105 + (qIq - 76.0) * 0.035 + (Math.random() - 0.5) * 1.1));
    const pAtt = Math.max(16, Math.min(52, Math.round(pYFinal / targetYpa)));
    const compRate = Math.max(0.44, Math.min(0.77, 0.625 + (qTha - 76.5) * 0.0080 + (qIq - 76.0) * 0.0028 + (Math.random() - 0.5) * 0.06));
    const pComp = Math.max(6, Math.min(pAtt, Math.round(pAtt * compRate)));
    const qbS = ensurePlayerStatEntry(sd, team.id, qb);
    qbS.passAtt = (qbS.passAtt || 0) + pAtt;
    qbS.passComp = (qbS.passComp || 0) + pComp;
    qbS.passYds += pYFinal; qbS.passTD += passTD; qbS.ints += ints;
    addCareerDelta(qb, 'passAtt', pAtt); addCareerDelta(qb, 'passComp', pComp);
    addCareerDelta(qb, 'passYds', pYFinal); addCareerDelta(qb, 'passTD', passTD); addCareerDelta(qb, 'ints', ints);

    const rbS = ensurePlayerStatEntry(sd, team.id, rb);
    rbS.rushYds += rYFinal; rbS.rushTD += rushTD;
    addCareerDelta(rb, 'rushYds', rYFinal); addCareerDelta(rb, 'rushTD', rushTD);

    const wr1S = ensurePlayerStatEntry(sd, team.id, wr1);
    const wr2S = ensurePlayerStatEntry(sd, team.id, wr2);
    const teS  = ensurePlayerStatEntry(sd, team.id, te);
    wr1S.recYds += w1Y; wr1S.recTD += w1T; addCareerDelta(wr1, 'recYds', w1Y); addCareerDelta(wr1, 'recTD', w1T);
    wr2S.recYds += w2Y; wr2S.recTD += w2T; addCareerDelta(wr2, 'recYds', w2Y); addCareerDelta(wr2, 'recTD', w2T);
    teS.recYds  += teY; teS.recTD  += teT; addCareerDelta(te, 'recYds', teY); addCareerDelta(te, 'recTD', teT);
    rbS.recYds  += rbRecY; rbS.recTD += rbRecT; addCareerDelta(rb, 'recYds', rbRecY); addCareerDelta(rb, 'recTD', rbRecT);

    const dlS = ensurePlayerStatEntry(sd, team.id, dl);
    const lbS = ensurePlayerStatEntry(sd, team.id, lb);
    const dbS = ensurePlayerStatEntry(sd, team.id, db);
    const dlSck = Math.max(0, Math.round(1.65 + ((dl.stats.pwr || 75) - 75) * 0.03 + (Math.random() - 0.48) * 2.2));
    const dlTkl = 2 + Math.floor(Math.random() * 3);
    const lbTkl = 5 + Math.floor(Math.random() * 4);
    const lbSck = Math.random() < 0.62 ? (Math.random() < 0.22 ? 2 : 1) : 0;
    const dbTkl = 3 + Math.floor(Math.random() * 3);
    const dbInt = (Math.random() < 0.24 + ((db.stats.iq || 75) - 72) * 0.008) ? 1 : 0;
    // v73: ファンブルフォース(FF) ＆ ファンブルリカバー(FR)のバックグラウンド集計
    const dlFf = Math.random() < (0.14 + Math.max(0, ((dl.stats && dl.stats.pwr) || 75) - 75) * 0.006) ? 1 : 0;
    const lbFf = Math.random() < (0.15 + Math.max(0, ((lb.stats && lb.stats.tak) || 75) - 75) * 0.006) ? 1 : 0;
    const dbFr = (dlFf || lbFf || Math.random() < 0.14) ? (Math.random() < 0.65 ? 1 : 0) : 0;
    const lbFr = (dlFf && !dbFr) ? (Math.random() < 0.65 ? 1 : 0) : 0;
    boxSacks = dlSck + lbSck;
    boxDefInts = dbInt;
    boxFumRec = dbFr + lbFr;
    boxFumLost = (Math.random() < 0.24 ? 1 : 0);
    dlS.sacks += dlSck; dlS.tackles += dlTkl; dlS.fumbleForce = (dlS.fumbleForce || 0) + dlFf;
    lbS.tackles += lbTkl; lbS.sacks += lbSck; lbS.fumbleForce = (lbS.fumbleForce || 0) + lbFf; lbS.fumbleRec = (lbS.fumbleRec || 0) + lbFr;
    dbS.tackles += dbTkl; dbS.defInts += dbInt; dbS.fumbleRec = (dbS.fumbleRec || 0) + dbFr;
    addCareerDelta(dl, 'sacks', dlSck); addCareerDelta(dl, 'tackles', dlTkl); if (dlFf) addCareerDelta(dl, 'fumbleForce', dlFf);
    addCareerDelta(lb, 'tackles', lbTkl); addCareerDelta(lb, 'sacks', lbSck); if (lbFf) addCareerDelta(lb, 'fumbleForce', lbFf); if (lbFr) addCareerDelta(lb, 'fumbleRec', lbFr);
    addCareerDelta(db, 'tackles', dbTkl); addCareerDelta(db, 'defInts', dbInt); if (dbFr) addCareerDelta(db, 'fumbleRec', dbFr);

    // キックオフ＆パントリターン成績のバックグラウンド集計
    const krP = (typeof getSpecialistPlayer === 'function') ? getSpecialistPlayer(team, 'KR') : wr2;
    if (krP) {
      const krAtt = 2 + Math.floor(Math.random() * 3);
      const krSpd = ((krP.stats && krP.stats.spd) || 78);
      const krYds = Math.round(krAtt * (19 + (krSpd - 72) * 0.35 + (Math.random() - 0.3) * 8));
      const krTD = Math.random() < (0.025 + Math.max(0, krSpd - 82) * 0.002) ? 1 : 0;
      const krS = ensurePlayerStatEntry(sd, team.id, krP);
      krS.retAtt = (krS.retAtt || 0) + krAtt;
      const finalKrY = Math.max(10, krYds);
      krS.retYds = (krS.retYds || 0) + finalKrY;
      krS.retTD  = (krS.retTD || 0) + krTD;
      const tmKr = ensureTeamMetric(sd, team.id);
      tmKr.retYdsTotal = (tmKr.retYdsTotal || 0) + finalKrY;
      addCareerDelta(krP, 'retAtt', krAtt);
      addCareerDelta(krP, 'retYds', Math.max(10, krYds));
      if (krTD) addCareerDelta(krP, 'retTD', krTD);
    }

    // キッキング（FG/PAT・パント・ダイナミックキックオフ）のバックグラウンド集計
    const kP = (typeof getSpecialistPlayer === 'function') ? getSpecialistPlayer(team, 'K') : null;
    const pP = (typeof getSpecialistPlayer === 'function') ? getSpecialistPlayer(team, 'P') : null;
    if (kP) {
      const kS = ensurePlayerStatEntry(sd, team.id, kP);
      const kTha = (kP.stats && kP.stats.tha) || 75;
      const kPwr = (kP.stats && kP.stats.pwr) || 75;
      const fgMadeCnt = Math.min(4, Math.max(0, Math.round((pts - tds * 7) / 3)));
      const fgMissCnt = Math.random() < Math.max(0.10, 0.28 - (kTha - 72) * 0.005) ? 1 : 0;
      const fgAttCnt = fgMadeCnt + fgMissCnt;
      const patAttCnt = tds;
      let patMadeCnt = 0;
      const patRate = Math.min(0.98, Math.max(0.84, 0.935 + (kTha - 75) * 0.002));
      for (let i = 0; i < patAttCnt; i++) if (Math.random() < patRate) patMadeCnt++;
      let longFg = 0;
      for (let i = 0; i < fgMadeCnt; i++) {
        const d = Math.min(62, Math.max(22, Math.round(33 + Math.random() * 19 + (kPwr - 75) * 0.25)));
        if (d > longFg) longFg = d;
      }
      kS.fgAtt = (kS.fgAtt || 0) + fgAttCnt;
      kS.fgMade = (kS.fgMade || 0) + fgMadeCnt;
      if (longFg > (kS.fgLong || 0)) kS.fgLong = longFg;
      kS.patAtt = (kS.patAtt || 0) + patAttCnt;
      kS.patMade = (kS.patMade || 0) + patMadeCnt;
      addCareerDelta(kP, 'fgAtt', fgAttCnt);
      if (fgMadeCnt) addCareerDelta(kP, 'fgMade', fgMadeCnt);
      if (longFg && sd.careerPlayerStats && sd.careerPlayerStats[kP.id]) {
        sd.careerPlayerStats[kP.id].fgLong = Math.max(sd.careerPlayerStats[kP.id].fgLong || 0, longFg);
      }
      if (patAttCnt) addCareerDelta(kP, 'patAtt', patAttCnt);
      if (patMadeCnt) addCareerDelta(kP, 'patMade', patMadeCnt);

      const koCnt = Math.max(2, tds + fgMadeCnt + 1);
      const lzProb = Math.min(0.84, Math.max(0.62, 0.74 + (kTha - 75) * 0.004));
      for (let i = 0; i < koCnt; i++) {
        const inLz = Math.random() < lzProb;
        const isTb = !inLz;
        const kDist = inLz ? Math.round(52 + Math.random() * 12) : Math.round(66 + Math.random() * 6);
        let oppStart = 35;
        if (inLz) {
          const cSpot = Math.max(1, 65 - kDist);
          const retY = Math.max(10, Math.round(23.5 + (Math.random() - 0.5) * 14 - (kPwr - 75) * 0.10));
          oppStart = Math.min(55, Math.max(12, cSpot + retY));
        }
        const o20 = oppStart < 20 ? 1 : 0;
        kS.koAtt = (kS.koAtt || 0) + 1;
        kS.koYds = (kS.koYds || 0) + kDist;
        kS.koLz = (kS.koLz || 0) + (inLz ? 1 : 0);
        kS.koTB = (kS.koTB || 0) + (isTb ? 1 : 0);
        kS.koO20 = (kS.koO20 || 0) + o20;
        kS.koOppStartSum = (kS.koOppStartSum || 0) + oppStart;
        addCareerDelta(kP, 'koAtt', 1);
        addCareerDelta(kP, 'koYds', kDist);
        if (inLz) addCareerDelta(kP, 'koLz', 1);
        if (isTb) addCareerDelta(kP, 'koTB', 1);
        if (o20) addCareerDelta(kP, 'koO20', 1);
        addCareerDelta(kP, 'koOppStartSum', oppStart);
      }
    }
    if (pP) {
      const pS = ensurePlayerStatEntry(sd, team.id, pP);
      const pPwr = (pP.stats && pP.stats.pwr) || 75;
      const pTha = (pP.stats && pP.stats.tha) || 75;
      const puntCnt = Math.max(2, Math.min(7, Math.round(5.4 - pts * 0.08 + (Math.random() - 0.5) * 2)));
      const in20Rate = Math.min(0.56, Math.max(0.28, 0.39 + (pTha - 75) * 0.008 + (pPwr - 75) * 0.003));
      for (let i = 0; i < puntCnt; i++) {
        const gross = Math.max(32, Math.min(62, Math.round(44.5 + (pPwr - 75) * 0.22 + (Math.random() - 0.5) * 10)));
        const isTb = Math.random() < Math.max(0.04, 0.075 - (pTha - 75) * 0.0015);
        const isIn20 = !isTb && (Math.random() < in20Rate);
        const isIn10 = isIn20 && (Math.random() < 0.34);
        const net = isTb ? Math.max(20, gross - 16) : Math.max(24, gross - Math.round(Math.random() * 8));
        pS.puntAtt = (pS.puntAtt || 0) + 1;
        pS.puntYds = (pS.puntYds || 0) + gross;
        pS.puntNetYds = (pS.puntNetYds || 0) + net;
        pS.puntTB = (pS.puntTB || 0) + (isTb ? 1 : 0);
        pS.puntIn20 = (pS.puntIn20 || 0) + (isIn20 ? 1 : 0);
        pS.puntIn10 = (pS.puntIn10 || 0) + (isIn10 ? 1 : 0);
        addCareerDelta(pP, 'puntAtt', 1);
        addCareerDelta(pP, 'puntYds', gross);
        addCareerDelta(pP, 'puntNetYds', net);
        if (isTb) addCareerDelta(pP, 'puntTB', 1);
        if (isIn20) addCareerDelta(pP, 'puntIn20', 1);
        if (isIn10) addCareerDelta(pP, 'puntIn10', 1);
      }
    }

    const qRtg = calcQbPasserRating(pComp, pAtt, pYFinal, passTD, ints);
    const discV = calcTeamRatings(team).discipline || 74;
    const penC = Math.max(1, Math.round(6.3 - (discV - 72) * 0.14 + (Math.random() - 0.5) * 3.0));
    const penY = Math.round(penC * (7.6 + Math.random() * 2.6));
    return {
      passAtt: pAtt, passComp: pComp, passYds: pYFinal, passTD, intsThrown: ints, qbRating: qRtg,
      rushYds: rYFinal, rushTD, totalYds: pYFinal + rYFinal,
      sacks: boxSacks, defInts: boxDefInts, fumRec: boxFumRec, fumLost: boxFumLost,
      pen: penC, penYds: penY,
      qbName: `#${qb.num} ${qb.name}`, rbName: `#${rb.num} ${rb.name}`, wrName: `#${wr1.num} ${wr1.name}`,
      wr1Yds: w1Y, wr1TD: w1T
    };
  };

  const hBox = addTeamStats(hTeam, hPts);
  const aBox = addTeamStats(aTeam, aPts);
  // 相互整合: 相手の奪INT＝自軍の被INT、自軍の奪FR＝相手の失F
  hBox.defInts = aBox.intsThrown;
  aBox.defInts = hBox.intsThrown;
  hBox.fumRec = aBox.fumLost;
  aBox.fumRec = hBox.fumLost;
  hBox.takeaways = hBox.defInts + hBox.fumRec;
  hBox.giveaways = hBox.intsThrown + hBox.fumLost;
  aBox.takeaways = aBox.defInts + aBox.fumRec;
  aBox.giveaways = aBox.intsThrown + aBox.fumLost;

  if (hPts > aPts) {
    hTeam.seasonMomentum = clampMomentum(getTeamSeasonMomentum(hTeam) + 1);
    aTeam.seasonMomentum = clampMomentum(getTeamSeasonMomentum(aTeam) - 1);
  } else if (aPts > hPts) {
    aTeam.seasonMomentum = clampMomentum(getTeamSeasonMomentum(aTeam) + 1);
    hTeam.seasonMomentum = clampMomentum(getTeamSeasonMomentum(hTeam) - 1);
  }
  return { homeScore: hPts, awayScore: aPts, boxScore: { home: hBox, away: aBox } };
}

function ensureTeamMetric(sd, tid) {
  if (!sd.teamMetrics) sd.teamMetrics = {};
  if (!sd.teamMetrics[tid]) {
    sd.teamMetrics[tid] = { curStreak:0, maxStreak:0, homeWins:0, awayWins:0, closeWins:0, highScoreGames:0, lowAllowGames:0, badWeatherWins:0, penaltiesTotal:0, penaltyYdsTotal:0, offYdsTotal:0, defYdsTotal:0, tdsTotal:0, sacksTotal:0, games:0 };
  }
  const m = sd.teamMetrics[tid];
  if (typeof m.penaltyYdsTotal !== 'number') m.penaltyYdsTotal = 0;
  if (typeof m.offYdsTotal !== 'number') m.offYdsTotal = 0;
  if (typeof m.defYdsTotal !== 'number') m.defYdsTotal = 0;
  if (typeof m.tdsTotal !== 'number') m.tdsTotal = 0;
  if (typeof m.sacksTotal !== 'number') m.sacksTotal = 0;
  if (typeof m.retYdsTotal !== 'number') m.retYdsTotal = 0;
  if (typeof m.takeawaysTotal !== 'number') m.takeawaysTotal = 0;
  if (typeof m.giveawaysTotal !== 'number') m.giveawaysTotal = 0;
  return m;
}

function applyStandingResult(homeId, awayId, hScore, aScore, gameDetail = null) {
  const sd = appState.seasonData;
  const st = sd.standings;
  if (!st[homeId]) st[homeId] = { w:0, l:0, t:0, pf:0, pa:0 };
  if (!st[awayId]) st[awayId] = { w:0, l:0, t:0, pf:0, pa:0 };
  st[homeId].pf += hScore; st[homeId].pa += aScore;
  st[awayId].pf += aScore; st[awayId].pa += hScore;

  const hm = ensureTeamMetric(sd, homeId), am = ensureTeamMetric(sd, awayId);
  hm.games++; am.games++;
  const hRStat = calcTeamRatings(getTeam(homeId)), aRStat = calcTeamRatings(getTeam(awayId));
  const hDisc = hRStat.discipline || 74, aDisc = aRStat.discipline || 74;
  const hPenCnt = (gameDetail && typeof gameDetail.hPen === 'number') ? gameDetail.hPen : Math.max(1, Math.round(6.2 - (hDisc - 72) * 0.14 + (Math.random() - 0.5) * 3.0));
  const aPenCnt = (gameDetail && typeof gameDetail.aPen === 'number') ? gameDetail.aPen : Math.max(1, Math.round(6.5 - (aDisc - 72) * 0.14 + (Math.random() - 0.5) * 3.0));
  const hPenYds = (gameDetail && typeof gameDetail.hPenYds === 'number') ? gameDetail.hPenYds : Math.round(hPenCnt * (7.6 + Math.random() * 2.6));
  const aPenYds = (gameDetail && typeof gameDetail.aPenYds === 'number') ? gameDetail.aPenYds : Math.round(aPenCnt * (7.6 + Math.random() * 2.6));
  hm.penaltiesTotal += hPenCnt; hm.penaltyYdsTotal += hPenYds;
  am.penaltiesTotal += aPenCnt; am.penaltyYdsTotal += aPenYds;
  const hOffY = (gameDetail && typeof gameDetail.hOffYds === 'number') ? gameDetail.hOffYds : Math.max(180, Math.round(255 + hScore * 4.1 + ((hRStat.passOff + hRStat.runOff) * 0.5 - 75) * 2.4 + (Math.random() - 0.5) * 70));
  const aOffY = (gameDetail && typeof gameDetail.aOffYds === 'number') ? gameDetail.aOffYds : Math.max(180, Math.round(250 + aScore * 4.1 + ((aRStat.passOff + aRStat.runOff) * 0.5 - 75) * 2.4 + (Math.random() - 0.5) * 70));
  hm.offYdsTotal += hOffY; hm.defYdsTotal += aOffY;
  am.offYdsTotal += aOffY; am.defYdsTotal += hOffY;
  hm.tdsTotal += (gameDetail && typeof gameDetail.hTds === 'number') ? gameDetail.hTds : Math.max(0, Math.floor(hScore / 7.2));
  am.tdsTotal += (gameDetail && typeof gameDetail.aTds === 'number') ? gameDetail.aTds : Math.max(0, Math.floor(aScore / 7.2));
  hm.sacksTotal += (gameDetail && typeof gameDetail.hSacks === 'number') ? gameDetail.hSacks : Math.max(0, Math.round(2.1 + ((hRStat.passRush || 75) - (aRStat.passPro || 75)) * 0.08 + (Math.random() - 0.5) * 2.2));
  am.sacksTotal += (gameDetail && typeof gameDetail.aSacks === 'number') ? gameDetail.aSacks : Math.max(0, Math.round(2.1 + ((aRStat.passRush || 75) - (hRStat.passPro || 75)) * 0.08 + (Math.random() - 0.5) * 2.2));
  if (gameDetail && typeof gameDetail.hRetYds === 'number') hm.retYdsTotal += gameDetail.hRetYds;
  if (gameDetail && typeof gameDetail.aRetYds === 'number') am.retYdsTotal += gameDetail.aRetYds;
  if (gameDetail && typeof gameDetail.hTA === 'number') {
    hm.takeawaysTotal += gameDetail.hTA; hm.giveawaysTotal += (gameDetail.hGA || 0);
    am.takeawaysTotal += (gameDetail.aTA || 0); am.giveawaysTotal += (gameDetail.aGA || 0);
  } else {
    const hTov = Math.floor(Math.random() * 3), aTov = Math.floor(Math.random() * 3);
    hm.takeawaysTotal += aTov; hm.giveawaysTotal += hTov;
    am.takeawaysTotal += hTov; am.giveawaysTotal += aTov;
  }
  if (hScore >= 35) hm.highScoreGames++;
  if (aScore >= 35) am.highScoreGames++;
  if (aScore <= 10) hm.lowAllowGames++;
  if (hScore <= 10) am.lowAllowGames++;
  const isClose = Math.abs(hScore - aScore) <= 7;
  const isBadHomeW = ['cold','rainy','windy','highland'].includes(getTeam(homeId).climate) && Math.random() < 0.45;

  if (hScore > aScore) {
    st[homeId].w++; st[awayId].l++;
    hm.curStreak++; hm.maxStreak = Math.max(hm.maxStreak, hm.curStreak); am.curStreak = 0;
    hm.homeWins++; if (isClose) hm.closeWins++; if (isBadHomeW) hm.badWeatherWins++;
  } else if (aScore > hScore) {
    st[awayId].w++; st[homeId].l++;
    am.curStreak++; am.maxStreak = Math.max(am.maxStreak, am.curStreak); hm.curStreak = 0;
    am.awayWins++; if (isClose) am.closeWins++; if (isBadHomeW) am.badWeatherWins++;
  } else {
    st[homeId].t++; st[awayId].t++;
    hm.curStreak = 0; am.curStreak = 0;
  }
  if (!sd.teamCareerStats) sd.teamCareerStats = {};
  const ensureTC = (tid) => {
    if (!sd.teamCareerStats[tid]) sd.teamCareerStats[tid] = { w:0, l:0, t:0, pf:0, pa:0, seasons:0 };
    return sd.teamCareerStats[tid];
  };
  const tcH = ensureTC(homeId), tcA = ensureTC(awayId);
  tcH.pf += hScore; tcH.pa += aScore; tcA.pf += aScore; tcA.pa += hScore;
  if (hScore > aScore) { tcH.w++; tcA.l++; }
  else if (aScore > hScore) { tcA.w++; tcH.l++; }
  else { tcH.t++; tcA.t++; }
}

function getWinPct(rec) {
  const g = rec.w + rec.l + rec.t;
  return g === 0 ? 0 : (rec.w + rec.t * 0.5) / g;
}

// 各カンファレンスのシード1〜7（地区優勝4＋ワイルドカード3）を計算
function computeConferenceSeeds(conf) {
  const sd = appState.seasonData;
  const cmp = (a, b) => {
    const ra = sd.standings[a.id] || { w:0, l:0, t:0, pf:0, pa:0 };
    const rb = sd.standings[b.id] || { w:0, l:0, t:0, pf:0, pa:0 };
    const diffPct = getWinPct(rb) - getWinPct(ra);
    if (Math.abs(diffPct) > 0.0001) return diffPct;
    const diffPt = (rb.pf - rb.pa) - (ra.pf - ra.pa);
    if (diffPt !== 0) return diffPt;
    return rb.pf - ra.pf;
  };

  const divWinners = [];
  const others = [];
  const confDivs = [...new Set(appState.teams.filter(t => t.conf === conf).map(t => t.div))];
  confDivs.forEach(div => {
    const list = appState.teams.filter(t => t.conf === conf && t.div === div).sort(cmp);
    if (list.length > 0) {
      divWinners.push(list[0]);
      others.push(...list.slice(1));
    }
  });
  divWinners.sort(cmp);
  others.sort(cmp);
  // v83: パターンA（4地区優勝 + ワイルドカード3 = 各カンファレンス7チーム・計14チーム制／第1シードBYE）
  const wcNeed = Math.max(0, 7 - divWinners.length);
  return [...divWinners, ...others.slice(0, wcNeed)].map((t, i) => ({ seed: i + 1, teamId: t.id, isDivWinner: i < divWinners.length }));
}

// プレイオフ初期化（14チーム制：第1シードBYE＋WC 6試合）
function initPlayoffs() {
  const sd = appState.seasonData;
  sd.prevDivRanks = {};
  ['AGC', 'NGC'].forEach(conf => {
    [...new Set(appState.teams.filter(t => t.conf === conf).map(t => t.div))].forEach(div => {
      appState.teams.filter(t => t.conf === conf && t.div === div)
        .sort((a, b) => {
          const ra = sd.standings[a.id] || { w:0,l:0,t:0,pf:0,pa:0 };
          const rb = sd.standings[b.id] || { w:0,l:0,t:0,pf:0,pa:0 };
          return (getWinPct(rb) - getWinPct(ra)) || ((rb.pf - rb.pa) - (ra.pf - ra.pa));
        })
        .forEach((t, idx) => { sd.prevDivRanks[t.id] = idx + 1; });
    });
  });
  const agcSeeds = computeConferenceSeeds('AGC');
  const ngcSeeds = computeConferenceSeeds('NGC');
  if (typeof recordSeasonYearHistory === 'function') {
    recordSeasonYearHistory(sd, agcSeeds, ngcSeeds);
  }
  // v83: パターンA（第1シードは1回戦免除BYE / WCは2v7, 3v6, 4v5の各3試合・計6試合）
  const mkWC = (conf, seeds) => [
    { conf, home: seeds[1].teamId, away: seeds[6].teamId, hSeed: 2, aSeed: 7, homeScore: null, awayScore: null, played: false },
    { conf, home: seeds[2].teamId, away: seeds[5].teamId, hSeed: 3, aSeed: 6, homeScore: null, awayScore: null, played: false },
    { conf, home: seeds[3].teamId, away: seeds[4].teamId, hSeed: 4, aSeed: 5, homeScore: null, awayScore: null, played: false }
  ];
  sd.phase = 'playoffs';
  // v73: スーパーボウル開催地を40球団のスタジアムから毎年順番ローテーションで選定
  const hostIdx = Math.abs((sd.year || 2026) - 2026) % Math.max(1, appState.teams.length);
  const sbHostTeam = appState.teams[hostIdx] || appState.teams[0];
  const poMegaPool = [
    { name: 'Global Prime Bowl Partners', icon: '🌐', tvRights: 'WSN WORLD BROADCAST' },
    { name: 'Apex Zenith Championship Corp', icon: '👑', tvRights: 'PRIME GRIDIRON GLOBAL' },
    { name: 'Quantum Titan World Sports', icon: '⚡', tvRights: 'GLOBAL FOOTBALL NETWORK' }
  ];
  const poMegaSponsor = poMegaPool[Math.abs((sd.year || 2026) - 2026) % poMegaPool.length];
  sd.playoffs = {
    round: 0, // 0:WC, 1:DIV, 2:CONF, 3:SB
    seeds: { AGC: agcSeeds, NGC: ngcSeeds },
    games: {
      wc: [...mkWC('AGC', agcSeeds), ...mkWC('NGC', ngcSeeds)],
      div: [],
      conf: [],
      sb: []
    },
    sbHostTeamId: sbHostTeam ? sbHostTeam.id : 'SFM',
    sbHostStadium: sbHostTeam ? `${sbHostTeam.city} ${sbHostTeam.stadium}` : 'World Stadium',
    poMegaSponsor,
    champion: null,
    runnerUp: null,
    sbScore: ''
  };
}

function advancePlayoffRoundIfReady() {
  const sd = appState.seasonData;
  const po = sd.playoffs;
  if (!po) return;
  const roundKeys = ['wc', 'div', 'conf', 'sb'];
  const rKey = roundKeys[po.round];
  const curGames = po.games[rKey];
  if (!curGames || curGames.some(g => !g.played)) return;

  const winnerOf = (g) => g.homeScore >= g.awayScore
    ? { teamId: g.home, seed: g.hSeed }
    : { teamId: g.away, seed: g.aSeed };

  if (po.round === 0) {
    // v83: パターンA ワイルドカード(6試合) → ディビジョナル(4試合：第1シードBYE合流 vs 最低シード勝者)
    // 第1シードBYE特典：連戦疲労0%へ完全リセット＋ケガ回復1週分追加進行
    ['AGC', 'NGC'].forEach(conf => {
      const byeSeed = po.seeds && po.seeds[conf] && po.seeds[conf][0];
      const byeTeam = byeSeed ? getTeam(byeSeed.teamId) : null;
      if (byeTeam && byeTeam.roster) {
        byeTeam.roster.forEach(pl => {
          pl.seasonFatigue = 0;
          if (pl.injuredWeeks > 0) {
            pl.injuredWeeks = Math.max(0, pl.injuredWeeks - 1);
            if (pl.injuredWeeks === 0) pl.injuryStatus = 'healthy';
          }
        });
      }
    });
    // WCを戦ったチームには連戦疲労を加算
    curGames.forEach(g => {
      [getTeam(g.home), getTeam(g.away)].forEach(tm => {
        if (!tm || !tm.roster) return;
        const recLv = getFacilityLevel(tm, 'recovery');
        tm.roster.forEach((pl, idx) => {
          const addF = (idx < 14 ? 10 : 3) - recLv * 1.8;
          pl.seasonFatigue = Math.min(42, Math.max(0, Math.round((pl.seasonFatigue || 0) + addF)));
        });
      });
    });
    const buildDiv = (conf) => {
      const byeSeed = po.seeds[conf][0];
      const wcWinners = curGames.filter(g => g.conf === conf).map(winnerOf).sort((a, b) => a.seed - b.seed);
      return [
        { conf, home: byeSeed.teamId, away: wcWinners[2].teamId, hSeed: 1, aSeed: wcWinners[2].seed, homeScore: null, awayScore: null, played: false },
        { conf, home: wcWinners[0].teamId, away: wcWinners[1].teamId, hSeed: wcWinners[0].seed, aSeed: wcWinners[1].seed, homeScore: null, awayScore: null, played: false }
      ];
    };
    po.games.div = [...buildDiv('AGC'), ...buildDiv('NGC')];
    po.round = 1;
  } else if (po.round === 1) {
    // ディビジョナル → カンファレンス決勝
    const buildConf = (conf) => {
      const winners = curGames.filter(g => g.conf === conf).map(winnerOf).sort((a, b) => a.seed - b.seed);
      return { conf, home: winners[0].teamId, away: winners[1].teamId, hSeed: winners[0].seed, aSeed: winners[1].seed, homeScore: null, awayScore: null, played: false };
    };
    po.games.conf = [buildConf('AGC'), buildConf('NGC')];
    po.round = 2;
  } else if (po.round === 2) {
    // カンファレンス決勝 → チャンピオンシップボウル
    const agcW = winnerOf(curGames[0]);
    const ngcW = winnerOf(curGames[1]);
    po.games.sb = [{ conf: 'CHAMP', home: agcW.teamId, away: ngcW.teamId, hSeed: agcW.seed, aSeed: ngcW.seed, homeScore: null, awayScore: null, played: false }];
    po.round = 3;
  } else if (po.round === 3) {
    // シーズン優勝決定＆個人タイトル選出
    const sb = curGames[0];
    const champId = sb.homeScore >= sb.awayScore ? sb.home : sb.away;
    const runUpId = sb.homeScore >= sb.awayScore ? sb.away : sb.home;
    po.champion = champId;
    po.runnerUp = runUpId;
    po.sbScore = `${Math.max(sb.homeScore, sb.awayScore)} - ${Math.min(sb.homeScore, sb.awayScore)}`;
    sd.phase = 'finished';
    if (!sd.titlesCount) sd.titlesCount = {};
    sd.titlesCount[champId] = (sd.titlesCount[champId] || 0) + 1;

    const awards = computeSeasonAwards(sd);
    distributeSeasonPrizesAndReport(sd, awards);
    sd.history.unshift({
      year: sd.year,
      championId: champId,
      championName: `${getTeam(champId).city} ${getTeam(champId).name}`,
      runnerUpName: `${getTeam(runUpId).city} ${getTeam(runUpId).name}`,
      score: po.sbScore,
      awards
    });
  }
}

// 個人タイトル算出（MVP・パス王・ラン王・レシーブ王・守備MVP）
function computeSeasonAwards(sd) {
  const all = Object.values(sd.playerStats || {});
  if (all.length === 0) return {};
  const topBy = (fn) => [...all].sort((a, b) => fn(b) - fn(a))[0];

  const passL = topBy(p => p.passYds + p.passTD * 20);
  const rushL = topBy(p => p.rushYds + p.rushTD * 25);
  const recL  = topBy(p => p.recYds + p.recTD * 25);
  const retL  = topBy(p => (p.retYds || 0) + (p.retTD || 0) * 60);
  const defL  = topBy(p => p.sacks * 18 + p.defInts * 24 + p.tackles * 1.2);
  const mvp   = topBy(p => {
    const rec = sd.standings[p.teamId] || { w: 0 };
    const teamBonus = rec.w * 25;
    return p.passYds * 0.08 + p.passTD * 16 - p.ints * 10 + p.rushYds * 0.16 + p.rushTD * 22 + p.recYds * 0.16 + p.recTD * 22 + teamBonus;
  });

  const fmt = (p, statTxt) => p ? { name: p.name, teamId: p.teamId, pos: p.pos, stat: statTxt } : null;
  return {
    mvp: fmt(mvp, mvp ? (mvp.pos==='QB' ? `${Math.round(mvp.passYds)}YD / ${mvp.passTD}TD` : `${Math.round(mvp.rushYds + mvp.recYds)}YD / ${mvp.rushTD + mvp.recTD}TD`) : ''),
    passLeader: fmt(passL, passL ? `${Math.round(passL.passYds)}YD / ${passL.passTD}TD` : ''),
    rushLeader: fmt(rushL, rushL ? `${Math.round(rushL.rushYds)}YD / ${rushL.rushTD}TD` : ''),
    recLeader:    fmt(recL,  recL  ? `${Math.round(recL.recYds)}YD / ${recL.recTD}TD` : ''),
    returnLeader: fmt(retL && (retL.retYds || 0) > 0 ? retL : null, retL && (retL.retYds || 0) > 0 ? `${Math.round(retL.retYds)}YD (${retL.retAtt||0}回 / ${retL.retTD||0}TD)` : ''),
    defMvp:       fmt(defL,  defL  ? `${defL.tackles}TKL / ${defL.sacks}SCK / ${defL.defInts}INT` : '')
  };
}


function processWeeklyTeamManagement(totalWeeks) {
  const divW = Math.max(1, totalWeeks || 17);
  const sd = appState.seasonData;
  if (sd) sd.weeklyNewInjuries = [];
  appState.teams.forEach((t, ti) => {
    ensureTeamColorsAndFinance(t, ti);
    if (!t.cohesion) t.cohesion = { gamesTogether: 0, seasonsTogether: 0 };
    t.cohesion.gamesTogether++;

    const surplus = getTeamSurplus(t);
    const weekAdd = Number((surplus / divW).toFixed(1));
    if (weekAdd > 0) {
      t.finance.funds = Number((t.finance.funds + weekAdd).toFixed(1));
      t.finance.totalSaved = Number(((t.finance.totalSaved || 0) + weekAdd).toFixed(1));
      t.finance.lastSurplusAdded = weekAdd;
    }

    const medLv = getFacilityLevel(t, 'medical');
    const recLvW = getFacilityLevel(t, 'recovery');
    const healStep = (medLv >= 4 && Math.random() < 0.45) ? 2 : 1;
    // v83: 連戦による累積疲労（主力ほど蓄積・リカバリー施設で軽減・最大42%上限・離脱中は回復）
    const posRankCount = {};
    const sortedByOvr = [...t.roster].sort((a, b) => (b.ovr || 70) - (a.ovr || 70));
    const starterSet = new Set();
    sortedByOvr.forEach(pl => {
      const c = posRankCount[pl.pos] || 0;
      const limit = (pl.pos === 'OL' || pl.pos === 'DL' || pl.pos === 'WR' || pl.pos === 'DB' || pl.pos === 'CB') ? 2 : 1;
      if (c < limit) { starterSet.add(pl.id); posRankCount[pl.pos] = c + 1; }
    });
    t.roster.forEach(pl => {
      if (pl.injuredWeeks > 0) {
        const wasOut = (pl.injuryStatus === 'out');
        pl.injuredWeeks = Math.max(0, pl.injuredWeeks - healStep);
        if (pl.injuredWeeks === 0) {
          pl.injuryStatus = 'healthy';
          if (wasOut && t.id === appState.userTeamId && sd && t.roster.some(x => x.isShortTermFa)) {
            sd.pendingShortTermFaDecision = true;
          }
        }
        pl.seasonFatigue = Math.max(0, Math.round((pl.seasonFatigue || 0) - (14 + recLvW * 2)));
      } else {
        const isStarter = starterSet.has(pl.id);
        const ageFat = (pl.age || 25) >= 31 ? 2.5 : 0;
        const durSave = (((pl.specials && pl.specials.durability) || 75) - 75) * 0.08;
        const rawGain = (isStarter ? 10.5 : 3.2) + ageFat - durSave - (recLvW * 2.4);
        pl.seasonFatigue = Math.min(42, Math.max(0, Math.round((pl.seasonFatigue || 0) + Math.max(1.5, rawGain))));
      }
    });
    // 週次コンタクト・練習ケガロール（25人ロースター＆緊急FA連動：平均3回/季の緊急FA発動水準・ポジション全滅防止付き）
    const isUserT = (t.id === appState.userTeamId);
    const weeklyBaseRate = (isUserT ? 0.17 : 0.34) * Math.max(0.38, 1 - medLv * 0.085);
    if (Math.random() < weeklyBaseRate) {
      const healthyPool = t.roster.filter(pl => !(pl.injuredWeeks > 0) && pl.pos !== 'K' && pl.pos !== 'P');
      if (healthyPool.length > 0) {
        // 耐久力(durability)が低い・高齢選手ほど選ばれやすい重み付け抽選
        const weights = healthyPool.map(pl => {
          const dur = (pl.specials && pl.specials.durability) || 75;
          const ageM = (pl.age || 25) >= 31 ? 1.40 : ((pl.age || 25) <= 24 ? 0.80 : 1.0);
          const fatM = 1.0 + Math.max(0, (pl.seasonFatigue || 0) - 18) * 0.018;
          return Math.max(4, (105 - dur) * ageM * fatM);
        });
        const wSum = weights.reduce((a, b) => a + b, 0);
        let r = Math.random() * wSum;
        let victim = healthyPool[0];
        for (let vi = 0; vi < healthyPool.length; vi++) {
          r -= weights[vi];
          if (r <= 0) { victim = healthyPool[vi]; break; }
        }
        const healthySamePos = t.roster.filter(x => x.id !== victim.id && x.pos === victim.pos && !(x.injuredWeeks > 0 && x.injuryStatus === 'out')).length;
        const isSevere = (Math.random() < 0.34) && (healthySamePos >= 1);
        const rawWks = isSevere ? (2 + Math.floor(Math.random() * 3)) : (1 + Math.floor(Math.random() * 2));
        const cutWks = medLv >= 5 ? 2 : (medLv >= 3 ? 1 : 0);
        victim.injuredWeeks = Math.max(1, rawWks - cutWks);
        victim.injuryStatus = isSevere ? 'out' : 'questionable';
        if (sd && isSevere && (victim.pos === 'QB' || victim.ovr >= 79 || isUserT)) {
          sd.weeklyNewInjuries.push({
            teamId: t.id, teamAbbr: t.abbr, teamName: `${t.city} ${t.name}`,
            playerId: victim.id, playerName: victim.name, pos: victim.pos, num: victim.num,
            ovr: victim.ovr, weeks: victim.injuredWeeks, isUser: isUserT
          });
        }
      }
    }

    const pracLv = getFacilityLevel(t, 'practice');
    if (pracLv > 0 && Math.random() < pracLv * 0.14) {
      const young = t.roster.filter(pl => pl.age <= 26);
      if (young.length > 0) {
        const target = young[Math.floor(Math.random() * young.length)];
        const sKeys = ['spd','acc','agi','thp','tha','cth','blk','tak','iq'];
        const sk = sKeys[Math.floor(Math.random() * sKeys.length)];
        if (target.stats && target.stats[sk] < 99) {
          target.stats[sk] = Math.min(99, target.stats[sk] + 1);
          target.ovr = calcOvr(target.pos, target.stats);
          target.grade = calcGrade(target.ovr, target.specials);
          target.salary = calcPlayerSalary(target);
        }
      }
    }
  });
}


// =========================================================================
// 9.25 シーズン賞金配分・オフシーズン自動施設強化・5巡ドラフトエンジン
// =========================================================================
function distributeSeasonPrizesAndReport(sd, awards) {
  const po = sd.playoffs;
  const champId = po ? po.champion : null;
  const runUpId = po ? po.runnerUp : null;
  const divWinners = new Set();
  const poTeams = new Set();
  if (po && po.seeds) {
    ['AGC','NGC'].forEach(c => {
      (po.seeds[c] || []).forEach(s => {
        poTeams.add(s.teamId);
        if (s.isDivWinner) divWinners.add(s.teamId);
      });
    });
  }
  const confWinners = new Set();
  if (po && po.games) {
    (po.games.sb || []).forEach(g => { confWinners.add(g.home); confWinners.add(g.away); });
  }
  const titleHolderCount = {};
  if (awards) {
    Object.values(awards).forEach(a => {
      if (a && a.teamId) titleHolderCount[a.teamId] = (titleHolderCount[a.teamId] || 0) + 1;
    });
  }

  // チーム別のシーズン統計ランキングを集計
  const agg = {};
  appState.teams.forEach(t => { agg[t.id] = { passYds:0, rushYds:0, sacks:0, defInts:0, pa:(sd.standings[t.id]&&sd.standings[t.id].pa)||999 }; });
  Object.values(sd.playerStats || {}).forEach(ps => {
    if (!agg[ps.teamId]) return;
    agg[ps.teamId].passYds += ps.passYds || 0;
    agg[ps.teamId].rushYds += ps.rushYds || 0;
    agg[ps.teamId].sacks   += ps.sacks || 0;
    agg[ps.teamId].defInts += ps.defInts || 0;
  });
  const rankOf = (key, asc = false) => {
    const sorted = [...appState.teams].sort((a,b) => asc ? (agg[a.id][key]-agg[b.id][key]) : (agg[b.id][key]-agg[a.id][key]));
    const mp = {}; sorted.forEach((t,i) => { mp[t.id] = i + 1; }); return mp;
  };
  const passRk = rankOf('passYds'), rushRk = rankOf('rushYds'), defRk = rankOf('pa', true), sackRk = rankOf('sacks'), intRk = rankOf('defInts');

  const report = {};
  appState.teams.forEach((t, ti) => {
    ensureTeamColorsAndFinance(t, ti);
    const rec = (sd.standings && sd.standings[t.id]) || { w: 0, l: 0, t: 0 };
    const m = ensureTeamMetric(sd, t.id);
    const ratings = calcTeamRatings(t);
    const gc = getGradeCounts(t);
    const starters = getTeamStarters(t);
    const avgAge = starters.reduce((a,p) => a + (p.age||26), 0) / Math.max(1, starters.length);

    const ctx = {
      stars: (gc.Legend || 0) + (gc.Superstar || 0),
      maxStreak: m.maxStreak || 0,
      ratings,
      avgPenalties: m.games > 0 ? (m.penaltiesTotal / m.games) : 3.0,
      passRank: passRk[t.id] || 16, rushRank: rushRk[t.id] || 16, defRank: defRk[t.id] || 16,
      intRank: intRk[t.id] || 16, sackRank: sackRk[t.id] || 16,
      closeWins: m.closeWins || 0, badWeatherWins: m.badWeatherWins || 0,
      awayWins: m.awayWins || 0, homeWins: m.homeWins || 0,
      totalWeeks: sd.totalWeeks || 17,
      youngStarters: starters.filter(p => p.age <= 23).length,
      vetStarters: starters.filter(p => p.age >= 31).length,
      avgAge,
      titles: titleHolderCount[t.id] || 0,
      isDivWinner: divWinners.has(t.id),
      isPoTeam: poTeams.has(t.id),
      isConfWinner: confWinners.has(t.id),
      isChamp: t.id === champId,
      highScoreGames: m.highScoreGames || 0,
      lowAllowGames: m.lowAllowGames || 0
    };

    const bd = [];
    const sponsorAwards = [];
    let total = 0;

    // 基本勝利賞金
    if (rec.w > 0) {
      const wAmt = Number((rec.w * 1.6).toFixed(1));
      bd.push({ label:`リーグ勝利賞金 (${rec.w}勝 × $1.6M)`, amt: wAmt });
      total += wAmt;
    }

    // v73: プレイオフ賞金テーブル大幅増額 ＆ プレイオフ限定冠メガスポンサー＆特別放映権ボーナス
    if (po && poTeams.has(t.id)) {
      const megaSp = po.poMegaSponsor || { name: 'Global Prime Bowl Partners', icon: '🌐', tvRights: 'WSN WORLD BROADCAST' };
      const wonInRound = (arr) => (arr || []).some(g => g.played && ((g.home === t.id && g.homeScore >= g.awayScore) || (g.away === t.id && g.awayScore > g.homeScore)));
      const wcWin = wonInRound(po.games && po.games.wc);
      const divWin = wonInRound(po.games && po.games.div);
      const confWin = confWinners.has(t.id);
      const isChampNow = (t.id === champId);
      const isRunUpNow = (t.id === runUpId);

      const wcApp = 8.0, wcSp = 4.5;
      bd.push({ label: '🏆 プレイオフ進出賞金 (WC出場)', amt: wcApp });
      bd.push({ label: `${megaSp.icon}${megaSp.name}: PO出場冠スポンサー`, amt: wcSp });
      total += (wcApp + wcSp);
      if (wcWin) {
        bd.push({ label: '🔥 ワイルドカード勝利賞金', amt: 10.0 });
        bd.push({ label: `📺 ${megaSp.tvRights}: DIV進出放映権`, amt: 5.0 });
        total += 15.0;
      }
      if (divWin) {
        bd.push({ label: '⚡ ディビジョナル勝利賞金', amt: 14.0 });
        bd.push({ label: `${megaSp.icon}${megaSp.name}: 準決勝特別ボーナス`, amt: 6.5 });
        total += 20.5;
      }
      if (confWin) {
        bd.push({ label: '👑 カンファレンス優勝賞金', amt: 18.0 });
        bd.push({ label: `📺 ${megaSp.tvRights}: 決勝戦世界放映権`, amt: 10.0 });
        total += 28.0;
      }
      if (isChampNow) {
        bd.push({ label: '🏆 チャンピオンシップボウル優勝賞金', amt: 35.0 });
        bd.push({ label: `${megaSp.icon}${megaSp.name}: 王者メガボーナス`, amt: 15.0 });
        total += 50.0;
      } else if (isRunUpNow) {
        bd.push({ label: '🥈 チャンピオンシップボウル準優勝賞金', amt: 14.0 });
        total += 14.0;
      }
      sponsorAwards.push({
        sponsorName: megaSp.name, sponsorIcon: megaSp.icon, industry: 'プレイオフ公式冠スポンサー',
        tier: 'mega', tierLabel: 'PO MEGA', tierCls: 'tier-mega',
        bonusLabel: isChampNow ? '王者メガボーナス＆世界放映権' : (confWin ? '決勝戦進出冠ボーナス' : 'ポストシーズン公式ボーナス'),
        amt: Number((wcSp + (wcWin ? 5.0 : 0) + (divWin ? 6.5 : 0) + (confWin ? 10.0 : 0) + (isChampNow ? 15.0 : 0)).toFixed(1))
      });
    }

    // 25種ボーナス判定 × 契約中スポンサー優先(＋15%優遇)＆50社スポンサー企業から規模に応じた賞金付与
    const contracted = (t.sponsorContracts || []).filter(sc => sc.yearsLeft > 0);
    SPONSOR_BONUS_DEFS.forEach((bDef, bIdx) => {
      if (!bDef.check(t, ctx)) return;
      const useContracted = contracted.length > 0 && (bIdx % 2 === 0);
      const sp = useContracted
        ? (SPONSOR_COMPANIES.find(x => x.id === contracted[bIdx % contracted.length].sponsorId) || SPONSOR_COMPANIES[0])
        : SPONSOR_COMPANIES[(ti * 7 + bIdx * 3 + (sd.year || 2026)) % SPONSOR_COMPANIES.length];
      const tierInfo = SPONSOR_TIERS[sp.tier] || SPONSOR_TIERS.mid;
      const amt = Number((bDef.base * tierInfo.mul * (useContracted ? 1.15 : 1.0)).toFixed(1));
      total += amt;
      bd.push({ label:`${sp.icon}${sp.name}: ${bDef.label}`, amt });
      sponsorAwards.push({
        sponsorName: sp.name, sponsorIcon: sp.icon, industry: sp.industry,
        tier: sp.tier, tierLabel: tierInfo.label, tierCls: tierInfo.cls,
        bonusLabel: bDef.label, amt
      });
    });

    total = Number(total.toFixed(1));
    t.finance.funds = Number((t.finance.funds + total).toFixed(1));
    t.finance.totalSaved = Number(((t.finance.totalSaved || 0) + total).toFixed(1));
    t.finance.lastPrize = total;
    t.finance.lastPrizeBreakdown = bd;
    t.finance.lastSponsorAwards = sponsorAwards;
    report[t.id] = { total, breakdown: bd, sponsorAwards };
  });
  sd.lastPrizeReport = report;
}

function runOffseasonFacilityUpgrades() {
  appState.teams.forEach((t, ti) => {
    ensureTeamColorsAndFinance(t, ti);
    t.finance.lastFacilityLog = [];
    const isUser = (t.id === appState.userTeamId);
    if (isUser && !appState.autoFacilityInvest) return;

    // チーム方針に応じた優先施設リストを構築
    const prefOrder = (() => {
      const os = t.coach && t.coach.offStyle;
      const tr = t.coach && t.coach.trait;
      if (tr === 'developer' || tr === 'analyst') return ['scouting','warroom','practice','gym','coachlab','medical','recovery','clubhouse'];
      if (os === 'pass_heavy') return ['warroom','practice','coachlab','gym','clubhouse','recovery','medical','scouting'];
      if (os === 'run_heavy') return ['gym','recovery','medical','practice','clubhouse','warroom','scouting','coachlab'];
      return ['gym','practice','medical','warroom','clubhouse','recovery','scouting','coachlab'];
    })();

    // 毎年最大3段階まで、保有資金内でレベルが低い施設を中心に自動強化
    let upgrades = 0;
    const maxUp = isUser ? 2 : 3;
    while (upgrades < maxUp) {
      const candidates = prefOrder
        .map(fid => ({ def: FACILITY_DEFS.find(f => f.id === fid), lv: getFacilityLevel(t, fid) }))
        .filter(x => x.def && x.lv < FACILITY_MAX_LV && t.finance.funds >= x.def.costs[x.lv])
        .sort((a, b) => a.lv - b.lv);
      if (candidates.length === 0) break;
      const pick = candidates[0];
      const cost = pick.def.costs[pick.lv];
      t.finance.funds = Number((t.finance.funds - cost).toFixed(1));
      t.facilities[pick.def.id] = pick.lv + 1;
      t.finance.lastFacilityLog.push(`${pick.def.icon}${pick.def.name} Lv.${pick.lv+1} (-$${cost.toFixed(1)}M)`);
      upgrades++;
    }
  });
}

// ウェーバー方式ドラフト指名順（前年度弱かったチームから1番目〜王者32番目）
function computeDraftOrder(sd) {
  const po = sd.playoffs;
  const champId = po ? po.champion : null;
  const runUpId = po ? po.runnerUp : null;
  const poExitTier = {};
  appState.teams.forEach(t => { poExitTier[t.id] = 0; });
  if (po && po.seeds) {
    ['AGC','NGC'].forEach(c => (po.seeds[c] || []).forEach(s => { poExitTier[s.teamId] = 1; }));
  }
  if (po && po.games) {
    (po.games.div || []).forEach(g => { poExitTier[g.home] = Math.max(poExitTier[g.home], 2); poExitTier[g.away] = Math.max(poExitTier[g.away], 2); });
    (po.games.conf || []).forEach(g => { poExitTier[g.home] = Math.max(poExitTier[g.home], 3); poExitTier[g.away] = Math.max(poExitTier[g.away], 3); });
  }
  if (runUpId) poExitTier[runUpId] = 4;
  if (champId) poExitTier[champId] = 5;

  return [...appState.teams].sort((a, b) => {
    const ta = poExitTier[a.id] || 0, tb = poExitTier[b.id] || 0;
    if (ta !== tb) return ta - tb;
    const ra = (sd.standings && sd.standings[a.id]) || { w:0, l:0, t:0, pf:0, pa:0 };
    const rb = (sd.standings && sd.standings[b.id]) || { w:0, l:0, t:0, pf:0, pa:0 };
    const pctDiff = getWinPct(ra) - getWinPct(rb);
    if (Math.abs(pctDiff) > 0.0001) return pctDiff;
    const ptDiff = (ra.pf - ra.pa) - (rb.pf - rb.pa);
    if (ptDiff !== 0) return ptDiff;
    return getTeamOverall(a) - getTeamOverall(b);
  }).map(t => t.id);
}

// 5巡×36球団（180名）をカバーする新人候補プール228名を生成
function generateDraftProspects(year) {
  const posPool = [
    ...Array(16).fill('QB'), ...Array(20).fill('RB'), ...Array(4).fill('FB'),
    ...Array(32).fill('WR'), ...Array(16).fill('TE'), ...Array(32).fill('OL'),
    ...Array(32).fill('DL'), ...Array(26).fill('LB'), ...Array(24).fill('CB'),
    ...Array(18).fill('S'), ...Array(3).fill('K'), ...Array(3).fill('P'), ...Array(2).fill('LS')
  ]; // 計228名
  const firstPool = [...FIRST_NAMES, 'Dylan','Ethan','Mason','Logan','Aiden','Owen','Carter','Wyatt','Luke','Isaac','Gavin','Chase','Cole','Miles','Trey','Zack','Kobe','Malik','Desmond','Rashad'];
  const lastPool  = [...LAST_NAMES, 'Brooks','Bennett','Gray','James','Watson','Kelly','Sanders','Price','Wood','Barnes','Ross','Henderson','Coleman','Jenkins','Perry','Powell','Long','Patterson','Hughes','Flores'];

  const list = posPool.map((pos, i) => {
    const seed = year * 4099 + i * 71 + 19;
    const r = seededRand(seed);
    // 1巡目級(82〜88)〜中堅(70〜79)〜下位(60〜69)の自然な分布
    let baseTier = 62 + Math.floor(r * 16);
    if (i % 14 === 0) baseTier = 81 + Math.floor(seededRand(seed + 3) * 8);
    else if (i % 5 === 0) baseTier = 74 + Math.floor(seededRand(seed + 5) * 8);

    const origD = pickPlayerOrigin(seed + 7);
    const stats = applyRegionTendencyBalanced(generateStatsForPos(pos, baseTier, seed + 11), pos, origD.region);
    const specials = generateSpecialsForTier(baseTier, seed + 17);
    const ovr = calcOvr(pos, stats);
    const grade = calcGrade(ovr, specials);
    const body = generateBodyProfile(pos, seed + 23);
    const age = 21 + Math.floor(seededRand(seed + 29) * 3);
    const rNameD = generateRegionalName(origD.country, origD.region, seed + 31);
    const climates = ['cold','warm','windy','rainy','highland','mild'];
    const pObj = {
      id: `ROOK_${year}_${i}`,
      pos, num: 1 + (i % 98), name: rNameD.full,
      age, draft: '未指名', heightCm: body.heightCm, weightKg: body.weightKg,
      hometown: generateRegionalHometown(origD.country, seed + 33),
      country: origD.country, flag: origD.flag, region: origD.region,
      stats, specials, ovr, grade,
      growthCurve: GROWTH_CURVES[Math.floor(seededRand(seed + 41) * GROWTH_CURVES.length)].id,
      personality: PERSONALITIES[Math.floor(seededRand(seed + 43) * PERSONALITIES.length)].id,
      weatherRes: generateWeatherRes(climates[i % climates.length], seed + 47, false),
      injuredWeeks: 0,
      appearance: generateRegionalAppearance(origD.region, origD.country, pos, seed + 53)
    };
    if (['WR', 'RB', 'CB', 'S'].includes(pos) && seededRand(seed + 59) < 0.16) {
      pObj.isReturnSpecialist = true;
      const trPick = seededRand(seed + 61);
      pObj.returnTrait = trPick < 0.45 ? 'elec' : (trPick < 0.80 ? 'sure' : 'both');
      if (pObj.returnTrait === 'elec' || pObj.returnTrait === 'both') {
        pObj.stats.spd = Math.min(99, Math.max(88, (pObj.stats.spd || 78) + 6));
        pObj.stats.agi = Math.min(99, Math.max(86, (pObj.stats.agi || 78) + 5));
        pObj.stats.acc = Math.min(99, Math.max(86, (pObj.stats.acc || 78) + 5));
      }
      if (pObj.returnTrait === 'sure' || pObj.returnTrait === 'both') {
        pObj.stats.cth = Math.min(99, Math.max(86, (pObj.stats.cth || 76) + 6));
        pObj.stats.agi = Math.min(99, Math.max(83, (pObj.stats.agi || 76) + 3));
      }
      pObj.ovr = calcOvr(pos, pObj.stats);
      pObj.grade = calcGrade(pObj.ovr, pObj.specials);
    }
    pObj.salary = calcPlayerSalary(pObj);
    return pObj;
  });
  list.sort((a, b) => b.ovr - a.ovr);
  return list;
}

function scoreProspectForStrategy(p, team, strategyId) {
  const scoutLv = getFacilityLevel(team, 'scouting');
  // スカウトレベルが低いほど評価誤差が大きい
  const noiseAmp = Math.max(0.5, 6.5 - scoutLv * 1.0);
  const noise = (Math.random() - 0.5) * noiseAmp;
  const starterAtPos = getPosPlayer(team, p.pos, 0);
  const needGap = Math.max(0, 82 - (starterAtPos ? starterAtPos.ovr : 70)) * 0.45;
  let score = p.ovr * 1.0 + needGap * 0.4 + noise;

  const isOff = ['QB','RB','FB','WR','TE','OL'].includes(p.pos);
  const isDef = ['DL','LB','CB','S'].includes(p.pos);
  const hcObj = getHcTraitObj(team.coach && team.coach.trait);
  const wAvg = p.weatherRes ? (p.weatherRes.rain + p.weatherRes.snow + p.weatherRes.wind + p.weatherRes.heat + p.weatherRes.cold) / 5 : 68;

  switch (strategyId) {
    case 'qb_focus':      if (p.pos === 'QB') score += 14; break;
    case 'offense':       if (isOff) score += 8; break;
    case 'defense':       if (isDef) score += 8; break;
    case 'air_raid':      if (['QB','WR','TE'].includes(p.pos)) score += 10; break;
    case 'ground_pound':  if (['RB','OL','FB'].includes(p.pos)) score += 10; break;
    case 'trenches':      if (['OL','DL'].includes(p.pos)) score += 11; break;
    case 'secondary':     if (['CB','S'].includes(p.pos)) score += 11; break;
    case 'front7':        if (['DL','LB'].includes(p.pos)) score += 10; break;
    case 'speed':         score += ((p.stats.spd + p.stats.acc + p.stats.agi) / 3 - 70) * 0.55; break;
    case 'win_now':       score += p.ovr * 0.35; break;
    case 'potential':
      if (['prodigy','ironman','late','second_wind','sage'].includes(p.growthCurve)) score += 9;
      if (p.age <= 21) score += 4;
      break;
    case 'chemistry':
      if (hcObj.good.includes(p.personality)) score += 10;
      if (hcObj.bad.includes(p.personality)) score -= 8;
      score += (((p.specials && p.specials.teamwork) || 70) - 70) * 0.35;
      break;
    case 'clutch_star':
      score += ((((p.specials && p.specials.star) || 70) + ((p.specials && p.specials.clutch) || 70)) / 2 - 70) * 0.55;
      break;
    case 'weather_tough':
      score += (wAvg - 68) * 0.45 + ((((p.specials && p.specials.durability) || 70) - 70) * 0.35);
      break;
    default: // balanced
      score += needGap * 0.35;
      break;
  }
  // K/P/LSは下位巡（9巡以降）まで優先度を下げる
  if (['K','P','LS'].includes(p.pos)) score -= 18;
  return score;
}

function pickCpuDraftStrategy(team) {
  const tr = team.coach && team.coach.trait;
  const os = team.coach && team.coach.offStyle;
  const qb = getPosPlayer(team, 'QB');
  if (qb && qb.ovr < 75) return 'qb_focus';
  if (tr === 'air_raid' || os === 'pass_heavy') return 'air_raid';
  if (tr === 'ground_pound' || os === 'run_heavy') return 'ground_pound';
  if (tr === 'def_genius') return 'defense';
  if (tr === 'developer') return 'potential';
  if (tr === 'players_coach') return 'chemistry';
  return 'balanced';
}

function trimRosterTo25(team) {
  const minKeep = { QB:1, RB:2, WR:3, TE:1, OL:4, DL:4, LB:3, CB:2, S:2, K:1, P:1 };
  while (team.roster.length > 26) {
    const counts = {};
    team.roster.forEach(p => { counts[p.pos] = (counts[p.pos] || 0) + 1; });
    const nonFp = team.roster.filter(p => !p.isFranchise);
    const cuttable = nonFp.filter(p => (counts[p.pos] || 0) > (minKeep[p.pos] || 0));
    const pool = cuttable.length > 0 ? cuttable : (nonFp.length > 0 ? nonFp : team.roster);
    // OVRが低く高齢な控えから優先的に整理
    pool.sort((a, b) => (a.ovr - a.age * 0.35) - (b.ovr - b.age * 0.35));
    const victim = pool[0];
    const idx = team.roster.indexOf(victim);
    if (idx >= 0) team.roster.splice(idx, 1); else break;
  }
  const posOrder = ['QB','RB','FB','WR','TE','OL','DL','LB','CB','S','K','P','LS'];
  team.roster.sort((a, b) => (posOrder.indexOf(a.pos) - posOrder.indexOf(b.pos)) || (b.ovr - a.ovr));
}
const trimRosterTo53 = trimRosterTo25;

// =========================================================================
// v55: ドラフト会議＆契約更改・FA争奪戦 リッチイベント用スタイル動的注入
// =========================================================================
function ensureOffseasonEventStyles() {
  if (typeof document === 'undefined' || !document.head) return;
  if (document.getElementById('pmf-v55-event-styles')) return;
  const st = document.createElement('style');
  st.id = 'pmf-v55-event-styles';
  st.textContent = `
    @keyframes pmfPopIn { 0% { opacity:0; transform:scale(0.92) translateY(8px); } 100% { opacity:1; transform:scale(1) translateY(0); } }
    @keyframes pmfGoldPulse { 0%,100% { box-shadow:0 0 0 0 rgba(250,204,21,0.55); } 50% { box-shadow:0 0 18px 2px rgba(250,204,21,0.45); } }
    @keyframes pmfAlertFlash { 0%,100% { border-color:#ef4444; background:rgba(127,29,29,0.55); } 50% { border-color:#fde047; background:rgba(185,28,28,0.72); } }
    .dr-stepper { display:grid; grid-template-columns:repeat(5,1fr); gap:4px; margin-bottom:8px; }
    .dr-step { text-align:center; padding:5px 2px; border-radius:6px; font-size:0.74rem; font-weight:900; background:#0f172a; border:1px solid #334155; color:#94a3b8; }
    .dr-step.done { background:#14532d; border-color:#22c55e; color:#bbf7d0; }
    .dr-step.active { background:linear-gradient(135deg,#92400e,#d97706); border-color:#fde047; color:#fff; box-shadow:0 0 10px rgba(250,204,21,0.35); }
    .dr-clock-stage { background:linear-gradient(135deg,#0f172a,#1e293b); border:2px solid #38bdf8; border-radius:10px; padding:10px 12px; margin-bottom:8px; }
    .dr-clock-stage.is-user { background:linear-gradient(135deg,#1e1b4b,#78350f); border-color:#facc15; animation:pmfGoldPulse 1.8s infinite; }
    .dr-clock-top { display:flex; align-items:center; gap:10px; }
    .dr-clock-badge { display:inline-block; padding:2px 7px; border-radius:999px; font-size:0.72rem; font-weight:900; letter-spacing:0.5px; background:#0284c7; color:#fff; }
    .dr-clock-stage.is-user .dr-clock-badge { background:#facc15; color:#090e17; }
    .dr-ticker-bar { background:#090f1d; border:1px solid #334155; border-left:4px solid #38bdf8; border-radius:7px; padding:6px 9px; margin-bottom:8px; font-size:0.80rem; color:#e2e8f0; }
    .dr-ticker-bar.is-alert { border-left-color:#ef4444; animation:pmfAlertFlash 0.9s ease-in-out 2; color:#fef2f2; font-weight:800; }
    .dr-reveal-card { background:linear-gradient(135deg,#172554 0%,#1e1b4b 55%,#78350f 100%); border:2px solid #facc15; border-radius:12px; padding:11px 12px; margin-bottom:10px; animation:pmfPopIn 0.32s ease-out; }
    .dr-reveal-head { font-size:0.76rem; font-weight:900; color:#fde047; letter-spacing:1px; margin-bottom:4px; }
    .dr-reveal-main { display:flex; align-items:center; gap:10px; margin-bottom:8px; }
    .dr-reveal-compare { display:grid; grid-template-columns:1fr 1fr; gap:6px; background:rgba(8,13,22,0.72); border:1px solid rgba(250,204,21,0.35); border-radius:8px; padding:7px 9px; margin-bottom:8px; font-size:0.80rem; }
    .dr-verdict-pill { display:inline-block; padding:2px 8px; border-radius:999px; font-size:0.74rem; font-weight:900; }
    .dr-verdict-steal { background:#facc15; color:#090e17; }
    .dr-verdict-solid { background:#22c55e; color:#052e16; }
    .dr-verdict-reach { background:#475569; color:#e2e8f0; }
    .dr-star-btn { background:#1e293b; border:1px solid #475569; color:#94a3b8; border-radius:6px; padding:3px 7px; font-size:0.82rem; font-weight:900; cursor:pointer; flex-shrink:0; }
    .dr-star-btn.on { background:#78350f; border-color:#facc15; color:#fde047; }
    .dr-watch-chip { display:inline-flex; align-items:center; gap:4px; background:#1e293b; border:1px solid #facc15; border-radius:999px; padding:2px 8px; font-size:0.74rem; font-weight:800; color:#fde047; }
    .dr-watch-chip.gone { border-color:#ef4444; color:#fca5a5; text-decoration:line-through; opacity:0.75; }
    .dr-grade-big { display:inline-flex; align-items:center; justify-content:center; width:44px; height:44px; border-radius:10px; font-size:1.35rem; font-weight:900; background:linear-gradient(135deg,#facc15,#d97706); color:#090e17; flex-shrink:0; }
    .ct-stepper { display:grid; grid-template-columns:1fr 1fr; gap:6px; margin-top:7px; }
    .ct-step-btn { padding:7px 8px; border-radius:8px; border:1px solid #334155; background:#0f172a; color:#cbd5e1; font-weight:900; font-size:0.82rem; cursor:pointer; text-align:center; }
    .ct-step-btn.active { background:linear-gradient(135deg,#1d4ed8,#0284c7); border-color:#7dd3fc; color:#fff; }
    .ct-step-btn.active.fa-tab { background:linear-gradient(135deg,#b45309,#d97706); border-color:#fde047; color:#fff; }
    .ct-result-banner { border-radius:10px; padding:10px 12px; margin-bottom:10px; animation:pmfPopIn 0.28s ease-out; }
    .ct-result-banner.ok { background:linear-gradient(135deg,#052e16,#14532d); border:2px solid #4ade80; color:#dcfce7; }
    .ct-result-banner.ng { background:linear-gradient(135deg,#450a0a,#7f1d1d); border:2px solid #f87171; color:#fee2e2; }
    .ct-result-banner.info { background:linear-gradient(135deg,#0c4a6e,#1e3a8a); border:2px solid #38bdf8; color:#e0f2fe; }
    .ct-prob-strip { display:flex; align-items:center; gap:6px; margin-top:4px; font-size:0.75rem; }
    .ct-prob-bar { flex:1; height:6px; background:#1e293b; border-radius:999px; overflow:hidden; }
    .ct-prob-fill { height:100%; border-radius:999px; transition:width 0.25s; }
    .fa-spot-grid { display:grid; grid-template-columns:1fr; gap:7px; margin-bottom:8px; }
    .fa-spot-card { background:linear-gradient(135deg,#1e1b4b 0%,#0f172a 65%,#451a03 100%); border:1.5px solid #f59e0b; border-radius:10px; padding:8px 10px; }
    .fa-rival-pill { display:inline-block; padding:1px 6px; border-radius:999px; font-size:0.70rem; font-weight:900; background:rgba(239,68,68,0.22); border:1px solid #f87171; color:#fecaca; }
    .fa-bid-panel { margin-top:7px; padding:8px 9px; background:#090f1d; border:1px solid #facc15; border-radius:8px; animation:pmfPopIn 0.2s ease-out; }
    .fa-signing-card { background:linear-gradient(135deg,#064e3b,#0f172a 65%,#78350f); border:2px solid #facc15; border-radius:11px; padding:11px 12px; margin-bottom:10px; animation:pmfPopIn 0.3s ease-out; }
  `;
  document.head.appendChild(st);
}

let draftLiveTimer = null;
let draftLiveRunning = false;

function stopDraftLiveSim() {
  if (draftLiveTimer) {
    clearTimeout(draftLiveTimer);
    draftLiveTimer = null;
  }
  draftLiveRunning = false;
}

function startOffseasonDraft() {
  stopDraftLiveSim();
  const sd = appState.seasonData;
  applyOffseasonGrowthAllTeams();
  runOffseasonFacilityUpgrades();
  const order = computeDraftOrder(sd);
  const prospects = generateDraftProspects(sd.year + 1);
  sd.phase = 'draft';
  sd.draftState = {
    year: sd.year + 1,
    round: 1,
    pickInRound: 0, // 0..35
    overallPick: 1,
    order,
    prospects,
    picksLog: [],
    userPicks: [],
    watchlist: [],
    lastReveal: null,
    liveAlert: null,
    posFilter: 'ALL',
    finished: false
  };
  saveState();
  renderLeagueView();
}

function executeSingleDraftPick(manualProspectId = null, cutPlayerId = null) {
  const sd = appState.seasonData;
  const ds = sd.draftState;
  if (!ds || ds.finished) return false;
  if (!Array.isArray(ds.watchlist)) ds.watchlist = [];

  const teamId = ds.order[ds.pickInRound];
  const team = getTeam(teamId);
  const isUser = (teamId === appState.userTeamId);
  const uTeam = getTeam(appState.userTeamId);
  const uScoutLv = getFacilityLevel(uTeam, 'scouting');

  let chosenIdx = -1;
  if (isUser && manualProspectId) {
    chosenIdx = ds.prospects.findIndex(p => p.id === manualProspectId);
  }
  if (chosenIdx < 0) {
    const strat = isUser ? (appState.draftStrategy || 'balanced') : pickCpuDraftStrategy(team);
    let bestScore = -9999;
    const scanLimit = Math.min(ds.prospects.length, 85);
    for (let i = 0; i < scanLimit; i++) {
      const sc = scoreProspectForStrategy(ds.prospects[i], team, strat);
      if (sc > bestScore) { bestScore = sc; chosenIdx = i; }
    }
    if (chosenIdx < 0) chosenIdx = 0;
  }

  const rookie = ds.prospects.splice(chosenIdx, 1)[0];
  if (!rookie) { ds.finished = true; return false; }

  // 指名前（スカウト施設補正前）の予測レンジを保存
  const preScoutRange = getScoutRangeForProspect(rookie, uScoutLv);
  const wasWatched = ds.watchlist.includes(rookie.id);

  // スカウト・分析オフィスの施設レベルによる新人素質発掘ボーナス
  const scoutLv = getFacilityLevel(team, 'scouting');
  if (scoutLv >= 2) {
    const bonus = scoutLv >= 5 ? 3 : (scoutLv >= 3 ? 2 : 1);
    Object.keys(rookie.stats).forEach(k => { rookie.stats[k] = Math.min(99, rookie.stats[k] + bonus); });
    rookie.ovr = calcOvr(rookie.pos, rookie.stats);
    rookie.grade = calcGrade(rookie.ovr, rookie.specials);
    rookie.salary = calcPlayerSalary(rookie);
  }

  if (isUser && cutPlayerId) {
    const cIdx = team.roster.findIndex(x => x.id === cutPlayerId);
    if (cIdx >= 0) {
      const cutP = team.roster.splice(cIdx, 1)[0];
      cutP.contractYears = 0;
      if (Array.isArray(appState.offseasonFA)) appState.offseasonFA.unshift(cutP);
    }
  }
  const usedNums = new Set(team.roster.map(p => p.num));
  rookie.num = assignJerseyNum(rookie.pos, usedNums, ds.overallPick * 37);
  rookie.draft = `${ds.round}巡 ${ds.overallPick}位`;
  team.roster.push(rookie);

  const pickRound = ds.round;
  const pickOverall = ds.overallPick;

  const logEntry = {
    id: rookie.id,
    round: pickRound, pick: pickOverall, teamId, teamAbbr: team.abbr,
    name: rookie.name, pos: rookie.pos, ovr: rookie.ovr, grade: rookie.grade,
    flag: rookie.flag || '', age: rookie.age, growthCurve: rookie.growthCurve,
    isUser, wasWatched
  };
  ds.picksLog.unshift(logEntry);
  if (ds.picksLog.length > 90) ds.picksLog.pop();

  if (isUser) {
    ds.userPicks.push(logEntry);
    const midPred = (preScoutRange.min + preScoutRange.max) / 2;
    let verdict = { cls: 'dr-verdict-solid', label: '✅ 堅実な補強' };
    if (rookie.ovr >= preScoutRange.max || rookie.ovr >= 82) {
      verdict = { cls: 'dr-verdict-steal', label: '🔥 大当たり・掘り出し物！' };
    } else if (rookie.ovr < midPred - 2) {
      verdict = { cls: 'dr-verdict-reach', label: '🌱 育成枠・将来性に期待' };
    }
    ds.lastReveal = {
      round: pickRound,
      pick: pickOverall,
      teamAbbr: team.abbr,
      rookie: {
        id: rookie.id, name: rookie.name, pos: rookie.pos, num: rookie.num,
        ovr: rookie.ovr, grade: rookie.grade, age: rookie.age, flag: rookie.flag || '',
        personality: rookie.personality, growthCurve: rookie.growthCurve,
        salary: rookie.salary, appearance: rookie.appearance,
        isReturnSpecialist: !!rookie.isReturnSpecialist, returnTrait: rookie.returnTrait || null
      },
      scoutRange: preScoutRange,
      verdict,
      isAuto: !manualProspectId
    };
    ds.liveAlert = null;
  } else {
    if (wasWatched) {
      ds.liveAlert = {
        isWatchHit: true,
        text: `🚨 注目選手を奪われた！ ${pickRound}巡#${pickOverall} ${team.abbr} が [${rookie.pos}] ${rookie.name} (評価 ${valToRank(rookie.ovr)}) を指名！`
      };
    } else if (rookie.ovr >= 83) {
      ds.liveAlert = {
        isWatchHit: false,
        text: `⚡ 大物指名速報！ ${pickRound}巡#${pickOverall} ${team.abbr} が [${rookie.pos}] ${rookie.name} (評価 ${valToRank(rookie.ovr)}) を獲得！`
      };
    }
  }

  ds.overallPick++;
  ds.pickInRound++;
  if (ds.pickInRound >= ds.order.length) {
    ds.pickInRound = 0;
    ds.round++;
    if (ds.round > DRAFT_ROUNDS) {
      ds.finished = true;
      appState.teams.forEach(t => trimRosterTo25(t));
    }
  }
  return logEntry;
}

function runDraftLiveToUserTurn(onTick, onDone) {
  stopDraftLiveSim();
  const ds = appState.seasonData && appState.seasonData.draftState;
  if (!ds || ds.finished) { if (onDone) onDone(); return; }
  if (ds.order[ds.pickInRound] === appState.userTeamId) { if (onDone) onDone(); return; }

  draftLiveRunning = true;
  ds.lastReveal = null;

  const step = () => {
    if (!draftLiveRunning || !ds || ds.finished) {
      stopDraftLiveSim();
      saveState();
      if (onDone) onDone();
      return;
    }
    if (ds.order[ds.pickInRound] === appState.userTeamId) {
      stopDraftLiveSim();
      saveState();
      if (typeof SoundEngine !== 'undefined') SoundEngine.playWhistle('snap');
      if (onDone) onDone();
      return;
    }
    const res = executeSingleDraftPick(null);
    if (res && res.wasWatched && typeof SoundEngine !== 'undefined') {
      SoundEngine.playWhistle('turnover');
    }
    if (onTick) onTick(res);

    if (ds.finished || ds.order[ds.pickInRound] === appState.userTeamId) {
      stopDraftLiveSim();
      saveState();
      if (!ds.finished && typeof SoundEngine !== 'undefined') SoundEngine.playWhistle('snap');
      if (onDone) onDone();
      return;
    }
    const delay = (res && res.wasWatched) ? 480 : 65;
    draftLiveTimer = setTimeout(step, delay);
  };
  draftLiveTimer = setTimeout(step, 50);
}

function renderDraftPhase(el, opts = {}) {
  ensureOffseasonEventStyles();
  const sd = appState.seasonData;
  const ds = sd.draftState;
  if (!ds) return;
  if (!Array.isArray(ds.watchlist)) ds.watchlist = [];

  const doRefresh = typeof opts.onRefresh === 'function' ? opts.onRefresh : () => renderLeagueView();
  const uTeam = getTeam(appState.userTeamId);
  const curTeamId = ds.finished ? null : ds.order[ds.pickInRound];
  const isUserTurn = !ds.finished && curTeamId === appState.userTeamId;
  const curTeam = curTeamId ? getTeam(curTeamId) : null;
  const userOrderPos = ds.order.indexOf(appState.userTeamId) + 1;
  const uScoutLv = getFacilityLevel(uTeam, 'scouting');

  // 自軍番まであと何球団か計算
  let picksUntilUser = 0;
  if (!ds.finished && !isUserTurn) {
    const uIdx = ds.order.indexOf(appState.userTeamId);
    if (uIdx >= ds.pickInRound) picksUntilUser = uIdx - ds.pickInRound;
    else picksUntilUser = (ds.order.length - ds.pickInRound) + uIdx;
  }

  // ラウンド進捗ステッパー (1巡〜5巡)
  const stepperHtml = Array.from({ length: DRAFT_ROUNDS }, (_, i) => {
    const r = i + 1;
    const isDone = ds.finished || r < ds.round;
    const isAct = !ds.finished && r === ds.round;
    const picked = (ds.userPicks || []).find(u => u.round === r);
    return `<div class="dr-step ${isDone ? 'done' : (isAct ? 'active' : '')}">${r}巡${picked ? ' ✓' : ''}</div>`;
  }).join('');

  // ウォッチリスト表示チップ
  const watchChipsHtml = ds.watchlist.length > 0
    ? `<div class="row-flex" style="margin-bottom:6px;gap:5px;">
        <span class="small-hint" style="font-weight:800;color:#fde047;">★注目候補:</span>
        ${ds.watchlist.map(wid => {
          const alive = ds.prospects.find(x => x.id === wid);
          if (alive) return `<span class="dr-watch-chip">★ [${alive.pos}] ${alive.name}</span>`;
          const taken = (ds.picksLog || []).find(l => l.id === wid);
          return `<span class="dr-watch-chip gone">${taken ? `[${taken.pos}] ${taken.name} (${taken.teamAbbr}指名)` : '指名済'}</span>`;
        }).join('')}
      </div>`
    : '';

  // 直近の自軍指名発表セレモニーカード（アンベール演出）
  let revealHtml = '';
  if (ds.lastReveal) {
    const rv = ds.lastReveal;
    const rk = rv.rookie;
    const gcObj = getGrowthCurveObj(rk.growthCurve);
    const persObj = getPersonalityObj(rk.personality);
    const nextRoundLabel = ds.finished ? 'ドラフト総括を見る' : (isUserTurn ? '続けて指名する' : `▶️ 次の自軍番（${ds.round}巡目）へライブ進行`);
    revealHtml = `
      <div class="dr-reveal-card">
        <div class="dr-reveal-head">🎉 WITH THE #${rv.pick} PICK (${rv.round}巡目) — ${rv.teamAbbr} 指名確定！</div>
        <div class="dr-reveal-main">
          <div style="width:58px;height:58px;border-radius:10px;overflow:hidden;border:2px solid #facc15;flex-shrink:0;">
            ${createPlayerAvatarSVG(rk, uTeam.color1, 58)}
          </div>
          <div style="flex:1;min-width:0;">
            <div style="font-size:1.02rem;font-weight:900;color:#fff;">
              <span class="pos-pill" style="margin-right:4px;">${rk.pos}</span>${rk.flag} #${rk.num} ${rk.name}
            </div>
            <div class="small-hint" style="color:#fde047;margin-top:2px;">
              ${rk.age}歳 • 成長: <b>${gcObj.label}</b> • ${persObj.label}
            </div>
            <div style="margin-top:3px;"><span class="dr-verdict-pill ${rv.verdict.cls}">${rv.verdict.label}</span></div>
          </div>
        </div>
        <div class="dr-reveal-compare">
          <div>
            <div class="small-hint" style="font-size:0.70rem;">スカウト事前予想 (Lv.${rv.scoutRange.scoutLv})</div>
            <div style="font-weight:900;color:#cbd5e1;font-size:0.90rem;">予想 ${rv.scoutRange.label} (${rv.scoutRange.rankLabel})</div>
          </div>
          <div style="border-left:1px solid #334155;padding-left:8px;">
            <div class="small-hint" style="font-size:0.70rem;color:#fde047;">✨ 判明した真の実力！</div>
            <div style="font-weight:900;color:#4ade80;font-size:0.95rem;">OVR ${rk.ovr} ${renderRankBadge(rk.ovr)} <span class="grade-pill g-${rk.grade}">${rk.grade}</span></div>
          </div>
        </div>
        <div class="row-flex">
          ${!ds.finished && !isUserTurn
            ? `<button class="btn btn-gold" id="dr-reveal-next" style="flex:1.4;">${nextRoundLabel}</button>`
            : ''
          }
          <button class="btn btn-sm" id="dr-reveal-dismiss" style="flex:0.6;">確認OK</button>
        </div>
      </div>
    `;
  }

  // ライブ速報ティッカー（最新指名 or 注目アラート）
  const latestLog = (ds.picksLog && ds.picksLog[0]) || null;
  let tickerHtml = '';
  if (ds.liveAlert) {
    tickerHtml = `<div class="dr-ticker-bar ${ds.liveAlert.isWatchHit ? 'is-alert' : ''}">${ds.liveAlert.text}</div>`;
  } else if (latestLog) {
    tickerHtml = `<div class="dr-ticker-bar">📡 最新指名: <b>${latestLog.round}巡 #${latestLog.pick} ${latestLog.teamAbbr}</b> ➔ [${latestLog.pos}] ${latestLog.flag||''} ${latestLog.name} (評価 ${valToRank(latestLog.ovr)})</div>`;
  }

  // ON THE CLOCK ステージ（進行中 vs 全5巡完了総括）
  let stageHtml = '';
  if (ds.finished) {
    const picks = ds.userPicks || [];
    const avgOvr = picks.length > 0 ? Math.round(picks.reduce((a, x) => a + x.ovr, 0) / picks.length) : 70;
    const draftGrade = avgOvr >= 80 ? 'S' : (avgOvr >= 76 ? 'A' : (avgOvr >= 72 ? 'B' : 'C'));
    stageHtml = `
      <div class="dr-clock-stage is-user">
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:8px;">
          <div class="dr-grade-big">${draftGrade}</div>
          <div style="flex:1;">
            <div style="font-size:0.96rem;font-weight:900;color:#fde047;">🏆 ${ds.year}年 ドラフト全5巡完了！総括評価「${draftGrade}」</div>
            <div class="small-hint" style="color:#e2e8f0;">獲得新人 ${picks.length}名（平均実力 ${renderRankBadge(avgOvr)}）• 全36球団の25人ロースター整理完了</div>
          </div>
        </div>
        <button class="btn btn-gold" id="dr-finish-btn" style="width:100%;font-size:0.95rem;">🏈 ドラフト完了！${ds.year}年シーズン開幕へ</button>
      </div>
    `;
  } else {
    const stratOpts = DRAFT_STRATEGIES.map(s => `<option value="${s.id}" ${(appState.draftStrategy||'balanced')===s.id?'selected':''}>${s.label}</option>`).join('');
    stageHtml = `
      <div class="dr-clock-stage ${isUserTurn ? 'is-user' : ''}">
        <div class="dr-clock-top">
          ${curTeam ? createHelmetSVG(curTeam, 42, 'right') : ''}
          <div style="flex:1;min-width:0;">
            <span class="dr-clock-badge">${isUserTurn ? '🔔 YOUR TURN — ON THE CLOCK!' : (draftLiveRunning ? '📡 LIVE DRAFT 進行中...' : '⏱️ ON THE CLOCK')}</span>
            <div style="font-size:0.96rem;font-weight:900;color:#fff;margin-top:2px;">
              ${ds.round}巡目 #${ds.overallPick}位：${curTeam ? `${curTeam.flag||''} ${curTeam.abbr} ${curTeam.name}` : ''}
            </div>
            <div class="small-hint" style="color:#cbd5e1;">
              自軍ウェーバー順: <b>${userOrderPos}位</b> ${isUserTurn ? '— 下のリストから選手を指名してください！' : `— 自軍番まであと <b>${picksUntilUser}</b> 球団`}
            </div>
          </div>
        </div>
        <div class="row-flex" style="margin-top:8px;">
          ${isUserTurn
            ? `<button class="btn btn-gold btn-sm" id="dr-pick-auto-one" style="flex:1.2;">🤖 方針でおまかせ1名指名</button>
               <button class="btn btn-sm" id="dr-auto-all" style="flex:0.8;background:#334155;">⏩ 残り全巡自動</button>`
            : (draftLiveRunning
              ? `<button class="btn btn-gold btn-sm" id="dr-skip-instant" style="flex:1.3;">⚡ 今すぐ自軍番へスキップ</button>
                 <button class="btn btn-red btn-sm" id="dr-stop-live" style="flex:0.7;">⏸ 停止</button>`
              : `<button class="btn btn-green btn-sm" id="dr-live-to-user" style="flex:1.4;">▶️ 自軍番までライブ進行 (${picksUntilUser}球団)</button>
                 <button class="btn btn-blue btn-sm" id="dr-auto-round" style="flex:0.8;">⏩ 1巡自動</button>
                 <button class="btn btn-sm" id="dr-auto-all" style="flex:0.8;background:#334155;">🤖 全5巡自動</button>`)
          }
        </div>
        <div class="row-flex" style="margin-top:6px;">
          <label class="small-hint" style="white-space:nowrap;">おまかせ方針:</label>
          <select id="draft-strat-sel" class="input-dark" style="flex:1;font-size:0.78rem;padding:3px 6px;">${stratOpts}</select>
        </div>
      </div>
    `;
  }

  const posFilters = ['ALL','QB','RB','WR','TE','OL','DL','LB','CB','S'];
  const pfHtml = posFilters.map(pf => `<button class="cat-pill ${ds.posFilter===pf?'active':''}" data-dpf="${pf}">${pf}</button>`).join('');

  const shownProspects = ds.prospects
    .filter(p => ds.posFilter === 'ALL' || p.pos === ds.posFilter)
    .slice(0, 26);

  const prospectRows = shownProspects.map(p => {
    const sr = getScoutRangeForProspect(p, uScoutLv);
    const isW = ds.watchlist.includes(p.id);
    return `
      <div class="roster-row" style="padding:5px 7px;margin-bottom:4px;cursor:default;${isW ? 'border-color:#facc15;background:rgba(120,53,15,0.22);' : ''}">
        <button class="dr-star-btn ${isW ? 'on' : ''}" data-watch-id="${p.id}" title="注目リスト登録（他球団に獲られると速報通知）">${isW ? '★' : '☆'}</button>
        <span class="pos-pill">${p.pos}</span>
        <div style="flex:1;min-width:0;">
          <div style="font-weight:800;font-size:0.87rem;">${p.flag||''} ${p.name}${typeof renderReturnTraitBadges==='function'?renderReturnTraitBadges(p):''}</div>
          <div class="small-hint">${p.age}歳 • 予想 <b>${sr.rankLabel}</b> (${sr.label}) • ${getPersonalityObj(p.personality).label}</div>
        </div>
        ${isUserTurn
          ? `<button class="btn btn-gold btn-sm" data-draft-pick="${p.id}">🏈 指名</button>`
          : `<span class="scout-range-pill">予想 ${sr.label}</span>`
        }
      </div>
    `;
  }).join('');

  const userPicksHtml = (ds.userPicks || []).map(l => `
    <div class="draft-log-item is-user">
      <span>${l.round}巡 #${l.pick}</span>
      <span>[${l.pos}] ${l.flag||''} ${l.name} (${renderRankBadge(l.ovr)} / ${l.grade})</span>
    </div>
  `).join('') || '<div class="small-hint">自軍の指名はまだありません</div>';

  const logHtml = (ds.picksLog || []).slice(0, 28).map(l => `
    <div class="draft-log-item ${l.isUser ? 'is-user' : ''}">
      <span>${l.round}巡 #${l.pick} <b>${l.teamAbbr}</b></span>
      <span>[${l.pos}] ${l.name} (${valToRank(l.ovr)})</span>
    </div>
  `).join('') || '<div class="small-hint">まだ指名はありません</div>';

  const drArt = !opts.inEventOverlay ? AssetManager.getFirstAvailableSrc(['event_draft_warroom', 'event_draft']) : null;
  el.innerHTML = `
    ${drArt ? `<div class="art-banner-box"><img src="${drArt}" alt="Draft War Room"><div class="art-banner-cap">🎓 ${ds.year} WORLD DRAFT WAR ROOM</div></div>` : ''}
    <div class="dr-stepper">${stepperHtml}</div>
    ${revealHtml}
    ${stageHtml}
    ${tickerHtml}
    ${watchChipsHtml}
    ${typeof renderSecretaryCardHTML === 'function' ? renderSecretaryCardHTML('draft', uTeam) : ''}

    ${!ds.finished ? `
      <div class="section-card">
        <div class="section-title">
          <span>📋 新人候補リスト (残 ${ds.prospects.length}名)</span>
          <span class="small-hint">☆タップで注目監視(最大3)</span>
        </div>
        <div class="roster-filter-row">${pfHtml}</div>
        ${prospectRows}
      </div>
    ` : ''}

    <div class="section-card">
      <div class="section-title"><span>⭐ 自軍ドラフト指名結果 (${ds.userPicks.length}/${DRAFT_ROUNDS})</span></div>
      <div class="draft-log-box">${userPicksHtml}</div>
    </div>

    <div class="section-card">
      <div class="section-title"><span>📜 全体指名ログ（最新28件）</span></div>
      <div class="draft-log-box">${logHtml}</div>
    </div>
  `;

  if (typeof bindSecretaryCardEvents === 'function') {
    bindSecretaryCardEvents(el, 'draft', doRefresh);
  }
  const stratSel = el.querySelector('#draft-strat-sel');
  if (stratSel) stratSel.onchange = (e) => { appState.draftStrategy = e.target.value; saveState(); doRefresh(); };

  const rvNext = el.querySelector('#dr-reveal-next');
  if (rvNext) rvNext.onclick = () => {
    ds.lastReveal = null;
    runDraftLiveToUserTurn(() => doRefresh(), () => doRefresh());
  };
  const rvDis = el.querySelector('#dr-reveal-dismiss');
  if (rvDis) rvDis.onclick = () => { ds.lastReveal = null; doRefresh(); };

  if (ds.finished) {
    const finBtn = el.querySelector('#dr-finish-btn');
    if (finBtn) finBtn.onclick = () => {
      stopDraftLiveSim();
      sd.year += 1;
      sd.phase = 'setup';
      sd.preseasonGamesPlayed = 0;
      sd.draftState = null;
      saveState();
      if (typeof opts.onFinish === 'function') opts.onFinish();
      else renderLeagueView();
    };
  } else {
    const liveBtn = el.querySelector('#dr-live-to-user');
    if (liveBtn) liveBtn.onclick = () => {
      runDraftLiveToUserTurn(() => doRefresh(), () => doRefresh());
    };
    const skipBtn = el.querySelector('#dr-skip-instant');
    if (skipBtn) skipBtn.onclick = () => {
      stopDraftLiveSim();
      while (!ds.finished && ds.order[ds.pickInRound] !== appState.userTeamId) executeSingleDraftPick(null);
      saveState();
      if (!ds.finished && typeof SoundEngine !== 'undefined') SoundEngine.playWhistle('snap');
      doRefresh();
    };
    const stopBtn = el.querySelector('#dr-stop-live');
    if (stopBtn) stopBtn.onclick = () => { stopDraftLiveSim(); saveState(); doRefresh(); };

    const pickOneAuto = el.querySelector('#dr-pick-auto-one');
    if (pickOneAuto) pickOneAuto.onclick = () => {
      stopDraftLiveSim();
      const picked = executeSingleDraftPick(null);
      if (picked && typeof SoundEngine !== 'undefined') {
        SoundEngine.playMelody((picked.round === 1 || picked.ovr >= 83) ? 'td' : 'bigplay');
      }
      saveState(); doRefresh();
    };
    const autoAll = el.querySelector('#dr-auto-all');
    if (autoAll) autoAll.onclick = () => {
      stopDraftLiveSim();
      while (!ds.finished) executeSingleDraftPick(null);
      saveState();
      if (typeof SoundEngine !== 'undefined') SoundEngine.playMelody('win');
      doRefresh();
    };
    const autoRd = el.querySelector('#dr-auto-round');
    if (autoRd) autoRd.onclick = () => {
      stopDraftLiveSim();
      const startR = ds.round;
      while (!ds.finished && ds.round === startR) executeSingleDraftPick(null);
      saveState(); doRefresh();
    };
    el.querySelectorAll('[data-dpf]').forEach(b => {
      b.onclick = () => { ds.posFilter = b.dataset.dpf; doRefresh(); };
    });
    el.querySelectorAll('[data-watch-id]').forEach(b => {
      b.onclick = () => {
        const wid = b.dataset.watchId;
        const wi = ds.watchlist.indexOf(wid);
        if (wi >= 0) ds.watchlist.splice(wi, 1);
        else {
          if (ds.watchlist.length >= 3) ds.watchlist.shift();
          ds.watchlist.push(wid);
        }
        saveState(); doRefresh();
      };
    });
    el.querySelectorAll('[data-draft-pick]').forEach(b => {
      b.onclick = () => {
        stopDraftLiveSim();
        const pid = b.dataset.draftPick;
        const uT = getTeam(appState.userTeamId);
        const prospect = ds.prospects.find(x => x.id === pid);
        const doDraftNow = (cutId = null) => {
          const picked = executeSingleDraftPick(pid, cutId);
          if (picked && typeof SoundEngine !== 'undefined') {
            SoundEngine.playMelody((picked.round === 1 || picked.ovr >= 83) ? 'td' : 'bigplay');
          }
          saveState(); doRefresh();
        };
        if (uT && prospect && uT.roster.length >= 26) {
          openRosterCutComparisonModal(uT, prospect, '🎓 ドラフト指名 — ロースター上限(25/25)調整', (cutId) => doDraftNow(cutId));
          return;
        }
        doDraftNow(null);
      };
    });
  }
}

// 自軍のシーズン／プレイオフ試合完了時の処理（他試合も自動シミュレート）

// =========================================================================
// v66: テレビ局ブレイキングニュース（地元局／全国ネット）＆ リーグ全体ニュース・メディア効果
// =========================================================================
function getLocalTvStationName(team) {
  const c = (team && team.city) ? team.city : 'LOCAL';
  return `${c.toUpperCase()} TV-7 SPORTS`;
}

function getNationalTvNetworkName(weekNum = 1) {
  const nets = ['WORLD SPORTS NETWORK (WSN)', 'PRIME GRIDIRON TV', 'GLOBAL FOOTBALL NETWORK'];
  return nets[Math.abs(weekNum || 1) % nets.length];
}

function generateWeeklyMediaNewsAndEffects(weekNum, playedGames, userCtx = null) {
  const sd = appState.seasonData;
  if (!sd) return [];
  if (!Array.isArray(sd.mediaNewsLog)) sd.mediaNewsLog = [];
  sd.activeMediaBuff = null;

  const uTeam = getTeam(appState.userTeamId);
  const uClubLv = getFacilityLevel(uTeam, 'clubhouse');
  const uEcon = getCityEconomyProfile(uTeam);
  const uMet = (sd.teamMetrics && sd.teamMetrics[uTeam.id]) || { curStreak: 0 };
  const newItems = [];

  // 1. リーグ全体のスター選手重症負傷離脱速報（v70: 離脱選手履歴＋2番手控え比較スナップショット付き）
  const starInjs = (sd.weeklyNewInjuries || []).sort((a, b) => (b.isUser ? 100 : 0) - (a.isUser ? 100 : 0) + (b.pos === 'QB' ? 20 : 0) - (a.pos === 'QB' ? 20 : 0) + (b.ovr - a.ovr));
  starInjs.slice(0, 2).forEach(inj => {
    const isNationalInj = (inj.pos === 'QB' || inj.ovr >= 82 || inj.isUser);
    const injTeam = getTeam(inj.teamId);
    const station = isNationalInj ? getNationalTvNetworkName(weekNum) : getLocalTvStationName(injTeam);
    const injPl = injTeam && injTeam.roster ? injTeam.roster.find(x => x.id === inj.playerId) : null;
    const backupPl = injTeam && injTeam.roster
      ? injTeam.roster.filter(x => x.id !== inj.playerId && x.pos === inj.pos && !(x.injuredWeeks > 0 && x.injuryStatus === 'out')).sort((a, b) => b.ovr - a.ovr)[0]
      : null;
    const ovrDrop = backupPl ? Math.max(1, (inj.ovr || 75) - (backupPl.ovr || 68)) : 8;
    newItems.push({
      id: `NEWS_INJ_${weekNum}_${inj.playerId}`,
      week: weekNum,
      kind: 'injury',
      scope: isNationalInj ? 'national' : 'local',
      artKey: 'news_breaking_anchor',
      station,
      badge: '🚨 BREAKING INJURY',
      headline: `${inj.teamAbbr}に衝撃！${inj.pos} #${inj.num} ${inj.playerName}(${valToRank(inj.ovr)})が重症離脱（見込み${inj.weeks}週）`,
      body: inj.pos === 'QB'
        ? `司令塔の長期離脱は優勝戦線に甚大な打撃。控えQBの踏ん張りがシーズンを左右する！`
        : `主力スターの負傷により${inj.teamName}の戦力バランスに暗雲。他球団にも波紋が広がっている。`,
      perks: [],
      detail: {
        type: 'injury',
        teamId: inj.teamId,
        teamAbbr: inj.teamAbbr,
        weeksOut: inj.weeks,
        ovrDrop,
        injuredPlayer: injPl ? buildPlayerCareerHistorySnapshot(injPl, inj.teamId) : { name: inj.playerName, pos: inj.pos, num: inj.num, ovr: inj.ovr, age: 26, salary: 5, careerSummary: '記録集計中' },
        backupPlayer: backupPl ? buildPlayerCareerHistorySnapshot(backupPl, inj.teamId) : null
      }
    });
  });

  // 2. 自軍特集（連勝・連敗・劇的勝利・注目選手ピックアップ）
  const uGame = (playedGames || []).find(g => g.home === uTeam.id || g.away === uTeam.id);
  if (uGame) {
    const uIsHome = (uGame.home === uTeam.id);
    const uPts = uIsHome ? uGame.homeScore : uGame.awayScore;
    const oPts = uIsHome ? uGame.awayScore : uGame.homeScore;
    const oTeam = getTeam(uIsHome ? uGame.away : uGame.home);
    const won = uPts > oPts;
    const lost = uPts < oPts;
    const margin = Math.abs(uPts - oPts);
    const isCloseWin = won && margin <= 7;
    const isBlowoutWin = won && margin >= 20;
    const isOtWin = !!(won && userCtx && userCtx.wasOt);
    const winStreak = won ? (uMet.curStreak || 1) : 0;

    let loseStreak = 0;
    if (lost) {
      loseStreak = 1;
      for (let wi = weekNum - 2; wi >= 0; wi--) {
        const wg = sd.schedule[wi] || [];
        const gPrev = wg.find(x => x.played && (x.home === uTeam.id || x.away === uTeam.id));
        if (!gPrev) break;
        const pU = gPrev.home === uTeam.id ? gPrev.homeScore : gPrev.awayScore;
        const pO = gPrev.home === uTeam.id ? gPrev.awayScore : gPrev.homeScore;
        if (pU < pO) loseStreak++; else break;
      }
    }

    let starPerf = null;
    if (userCtx && userCtx.topPlayer) {
      starPerf = userCtx.topPlayer;
    } else if (won) {
      const qb = getPosPlayer(uTeam, 'QB');
      if (qb && Math.random() < 0.45) {
        starPerf = { id: qb.id, name: qb.name, pos: qb.pos, num: qb.num, note: '勝利の立役者として圧巻の指揮' };
      }
    }

    const canNational = (uClubLv >= 3 || uEcon.rank === 'S' || uEcon.rank === 'A');
    const bigTopic = (winStreak >= 5 || isOtWin || isBlowoutWin || (won && weekNum >= 15) || (starPerf && starPerf.isMega));
    const localTopic = (winStreak >= 3 || isCloseWin || loseStreak >= 3 || !!starPerf || (won && Math.random() < (0.35 + uClubLv * 0.12)));

    if (canNational && bigTopic && won) {
      const bonusMoney = Number((1.5 + Math.min(1.5, uClubLv * 0.25 + (uEcon.rank === 'S' ? 0.5 : 0.2))).toFixed(1));
      const attPct = 8 + Math.min(4, uClubLv);
      uTeam.finance.funds = Number((uTeam.finance.funds + bonusMoney).toFixed(1));
      uTeam.finance.totalSaved = Number(((uTeam.finance.totalSaved || 0) + bonusMoney).toFixed(1));
      sd.activeMediaBuff = {
        scope: 'national',
        label: '📺 全国ネット特集ブースト',
        momBonus: 2,
        attBonusPct: attPct,
        featuredPlayerId: starPerf ? starPerf.id : null,
        featuredPlayerName: starPerf ? `${starPerf.pos} #${starPerf.num} ${starPerf.name}` : null,
        statBonus: 5
      };
      const nextWg = sd.schedule[weekNum];
      if (nextWg) {
        const nextUg = nextWg.find(g => g.home === uTeam.id || g.away === uTeam.id);
        if (nextUg && !nextUg.spotPrize) {
          nextUg.spotPrize = {
            kindLabel: '📺 全国ネット特需スポットマッチ',
            sponsorName: 'Global Prime Media', sponsorIcon: '📺',
            tier: 'major', tierLabel: 'MAJOR', tierCls: 'tier-major', prizeAmt: 3.2
          };
        }
      }
      const headTxt = winStreak >= 5
        ? `【全国速報】${uTeam.city} ${uTeam.name} 怒涛の${winStreak}連勝！世界が注目する優勝候補へ！`
        : (isOtWin ? `【全国速報】劇的OT制覇！${uTeam.abbr}が${oTeam.abbr}との死闘を制しニュース席巻！`
        : (starPerf ? `【全国特集】${uTeam.abbr} ${starPerf.pos} #${starPerf.num} ${starPerf.name} が異次元の大暴れ！`
        : `【全国速報】${uTeam.abbr}が${oTeam.abbr}を${uPts}-${oPts}で圧倒！全国ネットが特別番組を編成！`));
      newItems.unshift({
        id: `NEWS_NAT_${weekNum}_${uTeam.id}`,
        week: weekNum, kind: 'national', scope: 'national',
        station: getNationalTvNetworkName(weekNum),
        badge: '📺 NATIONAL BREAKING',
        headline: headTxt,
        body: `クラブハウス広報力(Lv.${uClubLv})と圧巻のパフォーマンスが全国ネットのゴールデンタイムで特集された！`,
        perks: [
          `💰 特別放映権/スポンサー +$${bonusMoney.toFixed(1)}M`,
          `👥 次戦ホーム動員 +${attPct}%`,
          `🔥 次戦開幕モメンタム +2`,
          ...(starPerf ? [`⭐ ${starPerf.name} 次戦能力+5覚醒`] : [])
        ]
      });
    } else if (localTopic) {
      const isSlump = (loseStreak >= 3);
      const bonusMoney = isSlump ? 0 : Number((0.6 + Math.min(0.6, uClubLv * 0.12)).toFixed(1));
      const attPct = isSlump ? 2 : (4 + Math.min(2, Math.floor(uClubLv / 2)));
      if (bonusMoney > 0) {
        uTeam.finance.funds = Number((uTeam.finance.funds + bonusMoney).toFixed(1));
        uTeam.finance.totalSaved = Number(((uTeam.finance.totalSaved || 0) + bonusMoney).toFixed(1));
      }
      sd.activeMediaBuff = {
        scope: 'local',
        label: isSlump ? '🔥 地元TV緊急特集・背水の陣バフ' : '📺 地元TV特集ブースト',
        momBonus: 1,
        attBonusPct: attPct,
        featuredPlayerId: (!isSlump && starPerf) ? starPerf.id : null,
        featuredPlayerName: (!isSlump && starPerf) ? `${starPerf.pos} #${starPerf.num} ${starPerf.name}` : null,
        statBonus: 3
      };
      const headTxt = isSlump
        ? `【地元緊急特集】${uTeam.abbr} 苦しい${loseStreak}連敗…地元ファンから奮起を望む声`
        : (winStreak >= 3 ? `【地元速報】${uTeam.city}熱狂！${uTeam.name} ${winStreak}連勝で勢い加速！`
        : (starPerf ? `【地元注目】${uTeam.abbr} ${starPerf.pos} #${starPerf.num} ${starPerf.name} を地元局が独占インタビュー！`
        : `【地元速報】${uTeam.abbr}が${oTeam.abbr}に${uPts}-${oPts}で勝利！地元ニュースがハイライト特集！`));
      newItems.unshift({
        id: `NEWS_LOC_${weekNum}_${uTeam.id}`,
        week: weekNum, kind: 'local', scope: 'local',
        station: getLocalTvStationName(uTeam),
        badge: isSlump ? '📺 LOCAL SPECIAL' : '📺 LOCAL BREAKING',
        headline: headTxt,
        body: isSlump
          ? `厳しい論調に選手たちが団結。「次の試合で必ずやり返す」とロッカールームの士気が高まった！`
          : `地元テレビ局のスポーツコーナーで大きく取り上げられ、地域の注目度とグッズ売上が急上昇！`,
        perks: isSlump
          ? ['🔥 背水の陣バフ：次戦開幕モメンタム +1']
          : [
              `💰 地元放映権/グッズ +$${bonusMoney.toFixed(1)}M`,
              `👥 次戦ホーム動員 +${attPct}%`,
              `🔥 次戦開幕モメンタム +1`,
              ...(starPerf ? [`⭐ ${starPerf.name} 次戦能力+3覚醒`] : [])
            ]
      });
    }
  }

  // 3. 週次通常ニュース（首位攻防戦 / けが人急降下 / 下馬評覆し躍進 / Week16-17 PO争い）
  const standingsList = appState.teams.map(t => {
    const r = sd.standings[t.id] || { w:0, l:0, t:0, pf:0, pa:0 };
    const injCnt = (t.roster || []).filter(p => p.injuredWeeks > 0).length;
    const preRank = (sd.preseasonPowerRank && sd.preseasonPowerRank[t.id]) || 18;
    return { team: t, rec: r, pct: getWinPct(r), injCnt, preRank };
  });

  if (weekNum >= 4 && playedGames && playedGames.length > 0) {
    const topClash = playedGames.find(g => {
      const rH = sd.standings[g.home] || { w:0,l:0,t:0 };
      const rA = sd.standings[g.away] || { w:0,l:0,t:0 };
      return getWinPct(rH) >= 0.58 && getWinPct(rA) >= 0.58;
    });
    if (topClash) {
      const hT = getTeam(topClash.home), aT = getTeam(topClash.away);
      const rH = sd.standings[hT.id] || { w:0,l:0,t:0,pf:0,pa:0 };
      const rA = sd.standings[aT.id] || { w:0,l:0,t:0,pf:0,pa:0 };
      newItems.push({
        id: `NEWS_TOP_${weekNum}_${hT.id}`,
        week: weekNum, kind: 'digest', scope: 'national',
        artKey: 'news_analysts_desk',
        station: getNationalTvNetworkName(weekNum),
        badge: '📰 首位攻防戦',
        headline: `上位激突！${hT.abbr} vs ${aT.abbr} は ${topClash.homeScore}-${topClash.awayScore} で決着`,
        body: `カンファレンス上位の座を懸けたビッグマッチ。勝者はポストシーズンシード争いで大きな一歩を踏み出した。`,
        perks: [],
        detail: {
          type: 'standing', subKind: 'top_clash',
          teams: [
            { id: hT.id, abbr: hT.abbr, name: hT.name, score: topClash.homeScore, rec: `${rH.w}-${rH.l}${rH.t?'-'+rH.t:''}`, diff: (rH.pf||0)-(rH.pa||0), preRank: (sd.preseasonPowerRank && sd.preseasonPowerRank[hT.id]) || 18 },
            { id: aT.id, abbr: aT.abbr, name: aT.name, score: topClash.awayScore, rec: `${rA.w}-${rA.l}${rA.t?'-'+rA.t:''}`, diff: (rA.pf||0)-(rA.pa||0), preRank: (sd.preseasonPowerRank && sd.preseasonPowerRank[aT.id]) || 18 }
          ]
        }
      });
    }
  }

  if (weekNum >= 5) {
    const cinderella = standingsList.filter(x => x.preRank >= 22 && x.pct >= 0.58).sort((a, b) => b.pct - a.pct)[0];
    if (cinderella) {
      const curLeagueRankC = [...standingsList].sort((a, b) => b.pct - a.pct || ((b.rec.pf-b.rec.pa)-(a.rec.pf-a.rec.pa))).findIndex(x => x.team.id === cinderella.team.id) + 1;
      newItems.push({
        id: `NEWS_CIND_${weekNum}_${cinderella.team.id}`,
        week: weekNum, kind: 'digest', scope: 'national',
        artKey: 'news_analysts_desk',
        station: getNationalTvNetworkName(weekNum + 1),
        badge: '📰 下剋上・予想外の躍進',
        headline: `開幕前予想${cinderella.preRank}位の${cinderella.team.city} ${cinderella.team.name}が${cinderella.rec.w}勝${cinderella.rec.l}敗の大躍進！`,
        body: `シーズン前の低評価を完全に覆す快進撃。NFL屈指の戦力均衡を象徴するシンデレラストーリーに全米が沸いている。`,
        perks: [],
        detail: {
          type: 'standing', subKind: 'cinderella',
          teamId: cinderella.team.id, abbr: cinderella.team.abbr, name: `${cinderella.team.city} ${cinderella.team.name}`,
          preRank: cinderella.preRank, curRank: curLeagueRankC,
          rec: `${cinderella.rec.w}-${cinderella.rec.l}${cinderella.rec.t?'-'+cinderella.rec.t:''}`,
          diff: (cinderella.rec.pf||0) - (cinderella.rec.pa||0)
        }
      });
    }
  }

  if (weekNum >= 4) {
    const falling = standingsList.filter(x => x.injCnt >= 2 && x.pct <= 0.45 && x.preRank <= 16).sort((a, b) => b.injCnt - a.injCnt)[0];
    if (falling) {
      const curLeagueRankF = [...standingsList].sort((a, b) => b.pct - a.pct || ((b.rec.pf-b.rec.pa)-(a.rec.pf-a.rec.pa))).findIndex(x => x.team.id === falling.team.id) + 1;
      newItems.push({
        id: `NEWS_FALL_${weekNum}_${falling.team.id}`,
        week: weekNum, kind: 'digest', scope: 'local',
        artKey: 'news_studio_local',
        station: getLocalTvStationName(falling.team),
        badge: '📰 負傷者続出・急降下',
        headline: `野戦病院化…${falling.team.abbr}（現在負傷${falling.injCnt}名）が${falling.rec.w}勝${falling.rec.l}敗と苦境に`,
        body: `開幕前${falling.preRank}位評価の強豪も相次ぐ主力離脱で急失速。層の厚さと控え陣の奮起が急務となっている。`,
        perks: [],
        detail: {
          type: 'standing', subKind: 'falling',
          teamId: falling.team.id, abbr: falling.team.abbr, name: `${falling.team.city} ${falling.team.name}`,
          preRank: falling.preRank, curRank: curLeagueRankF, injCnt: falling.injCnt,
          rec: `${falling.rec.w}-${falling.rec.l}${falling.rec.t?'-'+falling.rec.t:''}`,
          diff: (falling.rec.pf||0) - (falling.rec.pa||0)
        }
      });
    }
  }

  if (weekNum === 15 || weekNum === 16 || weekNum === 17) {
    const agcSeeds = computeConferenceSeeds('AGC');
    const ngcSeeds = computeConferenceSeeds('NGC');
    const agcBubble = agcSeeds[6] ? getTeam(agcSeeds[6].teamId) : null;
    const ngcBubble = ngcSeeds[6] ? getTeam(ngcSeeds[6].teamId) : null;
    newItems.push({
      id: `NEWS_PO_RACE_${weekNum}`,
      week: weekNum, kind: 'national', scope: 'national',
      station: getNationalTvNetworkName(weekNum),
      badge: `🔥 WEEK ${Math.min(17, weekNum + (weekNum < 17 ? 1 : 0))} PO進出大一番`,
      headline: `ポストシーズン争い最終局面！同地区直接対決で最後の切符を掴むのはどの球団か！？`,
      body: `現在ボーダーライン上の${agcBubble ? agcBubble.abbr : 'AGC勢'}・${ngcBubble ? ngcBubble.abbr : 'NGC勢'}を含め、1勝の重みが極限まで高まっている！`,
      perks: []
    });
  }

  newItems.reverse().forEach(it => sd.mediaNewsLog.unshift(it));
  if (sd.mediaNewsLog.length > 24) sd.mediaNewsLog.length = 24;
  return newItems;
}

// =========================================================================
// v70: テレビ局スポーツ報道番組風「📺 BREAKING NEWS」専用モーダル ＆ 履歴スナップショット
// =========================================================================
function pickTvNewsHeroArtSrc(newsObj) {
  if (!newsObj || typeof AssetManager === 'undefined') return null;
  let cands = ['news_studio_national', 'event_press_conference'];
  if (newsObj.isOffseasonTrade) {
    cands = newsObj.isUserInvolved
      ? ['event_trade_unveiling', 'news_breaking_anchor', 'event_trade_breaking', 'news_analysts_desk']
      : ['news_breaking_anchor', 'event_trade_breaking', 'news_analysts_desk'];
  } else if (newsObj.kind === 'injury') {
    cands = ['news_breaking_anchor', 'event_medical_severe', 'news_studio_national'];
  } else if (newsObj.artKey) {
    cands = [newsObj.artKey, 'news_analysts_desk', 'news_studio_national'];
  } else if (newsObj.kind === 'local') {
    cands = ['news_studio_local', 'news_sideline_reporter', 'event_press_conference'];
  } else if (newsObj.kind === 'digest') {
    const hD = String(newsObj.headline || '');
    cands = (hD.includes('ポストシーズン') || hD.includes('PO進出') || Number(newsObj.week || 0) >= 15)
      ? ['season_stretch_race', 'season_clinch_celebration', 'news_analysts_desk', 'news_studio_national']
      : ['news_analysts_desk', 'news_studio_national', 'event_press_conference'];
  } else if (newsObj.kind === 'national') {
    const h = String(newsObj.headline || '');
    cands = (h.includes('逆転') || h.includes('OT') || h.includes('死闘'))
      ? ['news_sideline_reporter', 'news_studio_national', 'crowd_hype_chance']
      : ['news_studio_national', 'news_breaking_anchor', 'event_press_conference'];
  }
  return AssetManager.getFirstAvailableSrc(cands);
}

function buildPlayerCareerHistorySnapshot(p, teamId = null) {
  if (!p) return null;
  const sd = appState.seasonData || {};
  const cs = (sd.careerPlayerStats && sd.careerPlayerStats[p.id]) || {};
  const curS = (sd.playerStats && sd.playerStats[p.id]) || {};
  const fmtStats = (st) => {
    const parts = [];
    if ((st.passYds || 0) > 0 || (st.passTD || 0) > 0) parts.push(`パス${Math.round(st.passYds || 0)}YD/${st.passTD || 0}TD`);
    if ((st.rushYds || 0) > 0 || (st.rushTD || 0) > 0) parts.push(`ラン${Math.round(st.rushYds || 0)}YD/${st.rushTD || 0}TD`);
    if ((st.recYds || 0) > 0 || (st.recTD || 0) > 0) parts.push(`捕球${Math.round(st.recYds || 0)}YD/${st.recTD || 0}TD`);
    if ((st.sacks || 0) > 0) parts.push(`${st.sacks}サック`);
    if ((st.ints || 0) > 0) parts.push(`${st.ints}INT`);
    if ((st.retTD || 0) > 0) parts.push(`リターン${st.retTD}TD`);
    return parts.length ? parts.join('・') : '出場記録集計中';
  };
  const gcMap = { early: '早熟型', normal: '標準型', late: '晩成型' };
  const traits = [];
  if (p.isFranchise) traits.push('👑FRANCHISE');
  if (p.specials && p.specials.returnSpecialist) traits.push('⚡RS');
  if (p.grade) traits.push(p.grade);
  return {
    id: p.id, name: p.name, pos: p.pos, num: p.num,
    ovr: p.ovr, rank: valToRank(p.ovr), age: p.age || 25,
    salary: Number(p.salary || 0), contractYears: Number(p.contractYears || 1),
    growthLabel: gcMap[p.growthCurve] || '標準型',
    traits,
    careerSummary: fmtStats(cs),
    seasonSummary: fmtStats(curS),
    teamId
  };
}

function buildTeamContextSnapshot(team, beforeOvr, beforePayroll) {
  if (!team) return null;
  const sd = appState.seasonData || {};
  const rec = (sd.standings && sd.standings[team.id]) || { w:0, l:0, t:0, pf:0, pa:0 };
  const divRank = (sd.prevDivRanks && sd.prevDivRanks[team.id]) || null;
  const preRank = (sd.preseasonPowerRank && sd.preseasonPowerRank[team.id]) || null;
  const hcObj = getHcTraitObj(team.coach && team.coach.trait);
  const afterOvr = getTeamOverall(team);
  const afterPayroll = getTeamPayroll(team);
  return {
    id: team.id, abbr: team.abbr, name: `${team.city} ${team.name}`,
    color1: team.color1 || '#2563eb',
    recStr: `${rec.w}勝${rec.l}敗${rec.t ? rec.t + '分' : ''}`,
    divRank, preRank,
    hcLabel: hcObj ? hcObj.label : 'バランス',
    beforeOvr, afterOvr,
    beforePayroll: Number(beforePayroll || 0),
    afterPayroll: Number(afterPayroll || 0)
  };
}

function closeTvNewsBroadcastModal() {
  const ov = document.getElementById('tvnews-overlay');
  if (ov) ov.classList.remove('open');
}

function openTvNewsBroadcastModal(newsOrId) {
  const sd = appState.seasonData || {};
  const news = (typeof newsOrId === 'string')
    ? (sd.mediaNewsLog || []).find(x => x.id === newsOrId)
    : newsOrId;
  if (!news) return;
  const ov = document.getElementById('tvnews-overlay');
  const body = document.getElementById('tvnews-body');
  if (!ov || !body) return;

  const themeCls = news.isOffseasonTrade ? 'theme-trade' : (news.kind === 'injury' ? 'theme-injury' : (news.kind === 'local' ? 'theme-local' : 'theme-national'));
  body.className = `tvnews-shell ${themeCls}`;
  const heroSrc = pickTvNewsHeroArtSrc(news);
  const det = news.detail || null;

  let detailHtml = '';
  if (det && det.type === 'trade' && det.teamA && det.teamB) {
    const renderTeamCard = (tSnap, roleLbl) => {
      const tObj = getTeam(tSnap.id);
      const ovrDiff = (tSnap.afterOvr || 0) - (tSnap.beforeOvr || 0);
      const payDiff = (tSnap.afterPayroll || 0) - (tSnap.beforePayroll || 0);
      return `
        <div class="tvnews-team-card" style="border-top:3px solid ${tSnap.color1};">
          <div style="display:flex;align-items:center;gap:6px;margin-bottom:4px;">
            ${tObj ? createHelmetSVG(tObj, 26, 'right') : ''}
            <div>
              <div style="font-weight:900;color:#fff;font-size:0.84rem;">${tSnap.abbr} <span style="font-size:0.68rem;color:#94a3b8;">${roleLbl}</span></div>
              <div style="font-size:0.69rem;color:#cbd5e1;">${tSnap.recStr}${tSnap.divRank ? ` / 地区${tSnap.divRank}位` : ''}${tSnap.preRank ? ` / 予想#${tSnap.preRank}` : ''}</div>
            </div>
          </div>
          <div style="font-size:0.70rem;color:#fde047;margin-bottom:3px;">🧢 ${tSnap.hcLabel}</div>
          <div style="font-size:0.72rem;color:#e2e8f0;">
            総合: <b>${valToRank(tSnap.beforeOvr)}</b> → <b style="color:${ovrDiff>=0?'#4ade80':'#f87171'};">${valToRank(tSnap.afterOvr)}</b> (${ovrDiff>=0?'+':''}${ovrDiff})<br>
            年俸: $${tSnap.beforePayroll.toFixed(1)}M → <b style="color:${payDiff<=0?'#4ade80':'#fbbf24'};">$${tSnap.afterPayroll.toFixed(1)}M</b>
          </div>
        </div>
      `;
    };
    const renderHistCards = (arr, dirLbl, col) => (arr || []).map(p => `
      <div class="tvnews-player-hist-card ${(p.ovr||0)>=82 ? 'star' : ''}">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:2px;">
          <div><span class="pos-pill">${p.pos}</span> <b>#${p.num} ${p.name}</b> <span style="font-size:0.70rem;color:${col};font-weight:900;">${dirLbl}</span></div>
          <span class="ovr-pill" style="font-size:0.70rem;">${p.rank || valToRank(p.ovr)} (${p.age}歳)</span>
        </div>
        <div style="font-size:0.71rem;color:#cbd5e1;">
          年俸 <b>$${Number(p.salary||0).toFixed(1)}M</b> (残${p.contractYears||1}年) • ${p.growthLabel || '標準型'} ${(p.traits && p.traits.length) ? '• ' + p.traits.join(' ') : ''}
        </div>
        <div style="font-size:0.71rem;color:#fde047;margin-top:2px;">📊 通算実績: ${p.careerSummary || '記録集計中'}</div>
        ${p.seasonSummary && p.seasonSummary !== '出場記録集計中' ? `<div style="font-size:0.69rem;color:#93c5fd;">📅 昨季/今季: ${p.seasonSummary}</div>` : ''}
      </div>
    `).join('');

    detailHtml = `
      <div style="font-size:0.78rem;font-weight:900;color:#fde047;margin-bottom:5px;">📊 両球団のチーム状況 ＆ 戦力ビフォーアフター</div>
      <div class="tvnews-compare-grid">
        ${renderTeamCard(det.teamA, '獲得側')}
        ${renderTeamCard(det.teamB, '相手側')}
      </div>
      <div style="font-size:0.78rem;font-weight:900;color:#7dd3fc;margin-bottom:5px;">🏈 移籍選手のプロフィール ＆ 通算実績</div>
      ${renderHistCards(det.aReceives, `→ ${det.teamA.abbr}へ移籍`, '#4ade80')}
      ${renderHistCards(det.bReceives, `→ ${det.teamB.abbr}へ移籍`, '#fb923c')}
    `;
  } else if (det && det.type === 'injury' && det.injuredPlayer) {
    const ip = det.injuredPlayer, bp = det.backupPlayer;
    detailHtml = `
      <div style="font-size:0.78rem;font-weight:900;color:#fca5a5;margin-bottom:5px;">🏥 メディカル速報：離脱選手実績 ＆ 代役比較</div>
      <div class="tvnews-player-hist-card star">
        <div><span class="pos-pill">${ip.pos}</span> <b>#${ip.num} ${ip.name}</b> (${ip.rank || valToRank(ip.ovr)} / ${ip.age}歳) — <b style="color:#f87171;">離脱見込み ${det.weeksOut}週</b></div>
        <div style="font-size:0.72rem;color:#fde047;margin-top:2px;">📊 通算実績: ${ip.careerSummary || '記録集計中'}</div>
        ${ip.seasonSummary && ip.seasonSummary !== '出場記録集計中' ? `<div style="font-size:0.70rem;color:#93c5fd;">📅 今季成績: ${ip.seasonSummary}</div>` : ''}
      </div>
      <div class="tvnews-player-hist-card">
        <div style="font-size:0.75rem;color:#e2e8f0;">
          <b>代役候補:</b> ${bp ? `${bp.pos} #${bp.num} ${bp.name} (${bp.rank || valToRank(bp.ovr)} / ${bp.age}歳)` : '緊急FA補充が必要'}
          <span style="color:#f87171;font-weight:900;margin-left:6px;">ポジション戦力 -${det.ovrDrop}</span>
        </div>
      </div>
    `;
  } else if (det && det.type === 'standing') {
    if (det.subKind === 'top_clash' && Array.isArray(det.teams)) {
      detailHtml = `
        <div style="font-size:0.78rem;font-weight:900;color:#fde047;margin-bottom:5px;">👑 首位攻防戦 番組スコアボード</div>
        <div class="tvnews-compare-grid">
          ${det.teams.map(t => `
            <div class="tvnews-team-card">
              <div style="font-weight:900;font-size:0.92rem;color:#fff;">${t.abbr} <span style="color:#fde047;font-size:1.05rem;">${t.score}</span></div>
              <div style="font-size:0.72rem;color:#cbd5e1;">通算 ${t.rec} / 得失 ${t.diff>=0?'+':''}${t.diff} / 予想#${t.preRank}</div>
            </div>
          `).join('')}
        </div>
      `;
    } else if (det.preRank && det.curRank) {
      const jump = det.preRank - det.curRank;
      detailHtml = `
        <div style="background:rgba(15,23,42,0.9);border:1px solid ${jump>=0?'#4ade80':'#f87171'};border-radius:9px;padding:9px;margin-bottom:8px;">
          <div style="font-size:0.74rem;color:#94a3b8;font-weight:800;">📈 パワーランキング推移ボード</div>
          <div style="font-size:0.96rem;font-weight:900;color:#fff;margin-top:2px;">
            ${det.name || det.abbr}：開幕前予想 <b>#${det.preRank}</b> → 現在 <b style="color:${jump>=0?'#4ade80':'#f87171'};">#${det.curRank} (${jump>=0?'+'+jump+'UP':jump+'DOWN'})</b>
          </div>
          <div style="font-size:0.76rem;color:#cbd5e1;margin-top:3px;">現在戦績: <b>${det.rec}</b> / 得失点差: <b>${det.diff>=0?'+':''}${det.diff}</b>${det.injCnt ? ` / 負傷者: <b style="color:#fca5a5;">${det.injCnt}名</b>` : ''}</div>
        </div>
      `;
    }
  }

  const perksLine = (news.perks && news.perks.length)
    ? news.perks.map(pk => `<span class="tv-perk-pill">${pk}</span>`).join('')
    : `<span>📺 ${news.station} — LEAGUE BREAKING COVERAGE</span>`;

  body.innerHTML = `
    <div class="tvnews-header">
      <div style="display:flex;align-items:center;gap:7px;">
        <span class="tvnews-live-dot">🔴 LIVE</span>
        <span style="font-size:0.78rem;font-weight:900;color:#fff;">${news.station || 'WSN SPORTS'}</span>
      </div>
      <div style="display:flex;align-items:center;gap:6px;">
        <span style="font-size:0.72rem;color:#fef08a;font-weight:800;">${String(news.week || '').startsWith('OFF') ? news.week : 'Week ' + news.week}</span>
        <button class="btn btn-sm" id="tvnews-close-top" style="background:rgba(15,23,42,0.75);padding:3px 9px;">✕</button>
      </div>
    </div>
    ${heroSrc ? `
      <div class="tvnews-hero-wrap">
        <img src="${heroSrc}" alt="TV Broadcast" decoding="async">
        <div class="tvnews-chyron">
          <span class="tvnews-chyron-tag">${news.badge || '📺 BREAKING NEWS'}</span>
          <div class="tvnews-chyron-title">${news.headline}</div>
        </div>
      </div>
    ` : `
      <div style="padding:12px;background:#0f172a;border-bottom:1px solid #334155;">
        <span class="tvnews-chyron-tag">${news.badge || '📺 BREAKING NEWS'}</span>
        <div class="tvnews-chyron-title">${news.headline}</div>
      </div>
    `}
    <div class="tvnews-body-pad">
      <div class="tvnews-comment-box">🎙️ <b>キャスター解説：</b>${news.body}</div>
      ${detailHtml}
      <button class="btn btn-gold" id="tvnews-close-btm" style="width:100%;margin-top:4px;">📺 番組を閉じて戻る</button>
    </div>
    <div class="tvnews-bottom-ticker">${perksLine}</div>
  `;

  ov.classList.add('open');
  body.querySelector('#tvnews-close-top').onclick = closeTvNewsBroadcastModal;
  body.querySelector('#tvnews-close-btm').onclick = closeTvNewsBroadcastModal;
  ov.onclick = (e) => { if (e.target === ov) closeTvNewsBroadcastModal(); };
}

function buildTvNewsThumbCardHTML(n) {
  const cls = n.kind === 'national' ? 'tv-national' : (n.kind === 'injury' ? 'tv-injury' : (n.kind === 'digest' ? 'tv-digest' : ''));
  const thumbSrc = pickTvNewsHeroArtSrc(n);
  return `
    <div class="tv-thumb-card ${cls}" data-open-tvnews="${n.id}">
      ${thumbSrc ? `<div class="tv-thumb-img"><img src="${thumbSrc}" alt="TV News" loading="lazy" decoding="async"></div>` : ''}
      <div style="flex:1;min-width:0;">
        <div style="display:flex;justify-content:space-between;font-size:0.68rem;color:#94a3b8;margin-bottom:2px;">
          <b style="color:${n.kind==='national'?'#fde047':(n.kind==='injury'?'#fca5a5':'#7dd3fc')};">${n.badge}</b>
          <span>${String(n.week || '').startsWith('OFF') ? n.week : 'W' + n.week}</span>
        </div>
        <div style="font-weight:900;color:#fff;font-size:0.80rem;line-height:1.3;">${n.headline}</div>
        ${n.perks && n.perks.length ? `<div class="tv-perk-row">${n.perks.slice(0, 2).map(pk => `<span class="tv-perk-pill">${pk}</span>`).join('')}</div>` : ''}
        <div class="tv-thumb-open-pill">▶ タップでテレビ速報番組を見る</div>
      </div>
    </div>
  `;
}

function renderLatestBreakingNewsBannerHTML() {
  const sd = appState.seasonData;
  if (!sd || !Array.isArray(sd.mediaNewsLog) || sd.mediaNewsLog.length === 0) return '';
  return buildTvNewsThumbCardHTML(sd.mediaNewsLog[0]);
}

function renderClubhouseMediaSectionHTML(uTeam) {
  const sd = appState.seasonData || {};
  const log = Array.isArray(sd.mediaNewsLog) ? sd.mediaNewsLog : [];
  const amb = sd.activeMediaBuff || null;
  const clubLv = getFacilityLevel(uTeam, 'clubhouse');
  const preRank = (sd.preseasonPowerRank && sd.preseasonPowerRank[uTeam.id]) || null;

  // v92: 明るい背景カード内でも常に高コントラストで読める濃紺・金枠バナー
  const buffHtml = amb ? `
    <div style="background:linear-gradient(135deg,#0f172a 0%,#1e293b 100%);border:1.5px solid #f59e0b;border-radius:8px;padding:7px 9px;margin-bottom:7px;font-size:0.78rem;color:#fef08a;box-shadow:0 2px 6px rgba(15,23,42,0.14);">
      <b style="color:#fde047;">${amb.label} 発動中！</b> <span style="color:#f8fafc;">（次戦開幕モメンタム +${amb.momBonus} / ホーム動員 +${amb.attBonusPct}%${amb.featuredPlayerName ? ` / ⭐ ${amb.featuredPlayerName} 能力+${amb.statBonus}` : ''}）</span>
    </div>
  ` : '';

  const listHtml = log.length > 0 ? `
    <div class="tv-ticker-list" style="max-height:280px;">
      ${log.slice(0, 8).map(n => buildTvNewsThumbCardHTML(n)).join('')}
    </div>
  ` : `<div class="small-hint">シーズンが開幕すると、地元テレビ局や全国ネットのブレイキングニュース・リーグ速報がここに届きます（クラブハウスLv.${clubLv}${clubLv < 3 ? ' → Lv.3以上で全国ネット露出解放' : ' • 全国ネット対応済み'}）。</div>`;

  return `
    <div class="section-card">
      <div class="section-title">
        <span>📺 テレビ局スポーツ報道 ＆ 速報</span>
        <span class="ovr-pill">${preRank ? `開幕前予想 #${preRank}` : `広報Lv.${clubLv}`}</span>
      </div>
      ${buffHtml}
      ${listHtml}
    </div>
  `;
}

function completeUserSeasonMatch(ctx, userPts, oppPts) {
  const sd = appState.seasonData;
  if (ctx.type === 'regular') {
    const weekGames = sd.schedule[ctx.week - 1];
    if (!weekGames) return;
    const g = weekGames[ctx.gameIdx];
    if (g && !g.played) {
      g.homeScore = ctx.userIsHome ? userPts : oppPts;
      g.awayScore = ctx.userIsHome ? oppPts : userPts;
      g.played = true;
      const gsU = (typeof match !== 'undefined' && match && match.gameStats) ? match.gameStats : null;
      const penM = (typeof match !== 'undefined' && match && match.penalties) ? match.penalties : { user:0, opp:0, userYds:0, oppYds:0 };
      const uIsH = !!ctx.userIsHome;
      const mkLiveSideBox = (sObj, pCnt, pYds, tObj) => {
        const ta = (sObj.defInts || 0) + (sObj.fumbleRec || 0);
        const ga = (sObj.intsThrown || 0) + (sObj.fumblesLost || 0);
        const qbP = getPosPlayer(tObj, 'QB'), rbP = getPosPlayer(tObj, 'RB'), wrP = getPosPlayer(tObj, 'WR', 0);
        return {
          passAtt: sObj.passAtt || 0, passComp: sObj.passComp || 0, passYds: Math.round(sObj.passYds || 0),
          passTD: sObj.passTD || 0, intsThrown: sObj.intsThrown || 0,
          qbRating: calcQbPasserRating(sObj.passComp, sObj.passAtt, sObj.passYds, sObj.passTD, sObj.intsThrown || 0),
          rushYds: Math.round(sObj.rushYds || 0), rushTD: sObj.rushTD || 0, totalYds: Math.round(sObj.totalYds || 0),
          sacks: sObj.sacks || 0, defInts: sObj.defInts || 0, fumRec: sObj.fumbleRec || 0, fumLost: sObj.fumblesLost || 0,
          takeaways: ta, giveaways: ga, pen: pCnt || 0, penYds: pYds || 0,
          qbName: qbP ? `#${qbP.num} ${qbP.name}` : 'QB', rbName: rbP ? `#${rbP.num} ${rbP.name}` : 'RB', wrName: wrP ? `#${wrP.num} ${wrP.name}` : 'WR'
        };
      };
      if (gsU) {
        const hBoxL = uIsH ? mkLiveSideBox(gsU.user, penM.user, penM.userYds, getTeam(g.home)) : mkLiveSideBox(gsU.opp, penM.opp, penM.oppYds, getTeam(g.home));
        const aBoxL = uIsH ? mkLiveSideBox(gsU.opp, penM.opp, penM.oppYds, getTeam(g.away)) : mkLiveSideBox(gsU.user, penM.user, penM.userYds, getTeam(g.away));
        g.boxScore = { home: hBoxL, away: aBoxL };
      }
      applyStandingResult(g.home, g.away, g.homeScore, g.awayScore, gsU ? {
        hPen: uIsH ? (penM.user || 0) : (penM.opp || 0),
        aPen: uIsH ? (penM.opp || 0) : (penM.user || 0),
        hPenYds: uIsH ? (penM.userYds || 0) : (penM.oppYds || 0),
        aPenYds: uIsH ? (penM.oppYds || 0) : (penM.userYds || 0),
        hOffYds: Math.round((uIsH ? gsU.user.totalYds : gsU.opp.totalYds) || 0),
        aOffYds: Math.round((uIsH ? gsU.opp.totalYds : gsU.user.totalYds) || 0),
        hSacks: (uIsH ? gsU.opp.sacks : gsU.user.sacks) || 0,
        aSacks: (uIsH ? gsU.user.sacks : gsU.opp.sacks) || 0,
        hRetYds: Math.round((uIsH ? gsU.user.retYds : gsU.opp.retYds) || 0),
        aRetYds: Math.round((uIsH ? gsU.opp.retYds : gsU.user.retYds) || 0),
        hTA: g.boxScore ? g.boxScore.home.takeaways : 0, hGA: g.boxScore ? g.boxScore.home.giveaways : 0,
        aTA: g.boxScore ? g.boxScore.away.takeaways : 0, aGA: g.boxScore ? g.boxScore.away.giveaways : 0
      } : null);
      if (g.spotPrize && g.homeScore !== g.awayScore) {
        const wId = g.homeScore > g.awayScore ? g.home : g.away;
        const lId = g.homeScore > g.awayScore ? g.away : g.home;
        awardSpotPrizeToWinner(wId, g.spotPrize, lId, ctx.week);
      }
    }
    // 同週の残り15試合をシミュレート
    weekGames.forEach(og => {
      if (!og.played) {
        const res = simulateBackgroundGame(og.home, og.away, true);
        og.homeScore = res.homeScore; og.awayScore = res.awayScore; og.played = true;
        if (res.boxScore) og.boxScore = res.boxScore;
        applyStandingResult(og.home, og.away, og.homeScore, og.awayScore, res.boxScore ? {
          hPen: res.boxScore.home.pen, aPen: res.boxScore.away.pen,
          hPenYds: res.boxScore.home.penYds, aPenYds: res.boxScore.away.penYds,
          hOffYds: res.boxScore.home.totalYds, aOffYds: res.boxScore.away.totalYds,
          hSacks: res.boxScore.home.sacks, aSacks: res.boxScore.away.sacks,
          hTA: res.boxScore.home.takeaways, hGA: res.boxScore.home.giveaways,
          aTA: res.boxScore.away.takeaways, aGA: res.boxScore.away.giveaways
        } : null);
        if (og.spotPrize && og.homeScore !== og.awayScore) {
          const wId = og.homeScore > og.awayScore ? og.home : og.away;
          const lId = og.homeScore > og.awayScore ? og.away : og.home;
          awardSpotPrizeToWinner(wId, og.spotPrize, lId, ctx.week);
        }
      }
    });
    appState.seasonScene = 'clubhouse';
    if (appState.ocDelegate || appState.dcDelegate) {
      autoAssignWeeklyTrainingByCoordinators(getTeam(appState.userTeamId));
    } else {
      appState.weeklyTraining = { offIds: [], defIds: [] };
    }
    processWeeklyTeamManagement(sd.totalWeeks);
    let topPerf = null;
    if (typeof match !== 'undefined' && match && match.gameStats && match.gameStats.user && match.gameStats.user.players) {
      const pList = Object.entries(match.gameStats.user.players).map(([pid, st]) => ({
        id: pid, name: st.name, pos: st.pos, num: st.num,
        sc: (st.passYds||0)*0.08 + (st.rushYds||0)*0.22 + (st.recYds||0)*0.22 + ((st.passTD||0)+(st.rushTD||0)+(st.recTD||0)+(st.retTD||0))*14 + (st.sacks||0)*12 + (st.ints||0)*14,
        isMega: ((st.passYds||0) >= 300 || (st.rushYds||0) >= 120 || ((st.passTD||0)+(st.rushTD||0)+(st.recTD||0)) >= 3 || (st.sacks||0) >= 2 || (st.ints||0) >= 2)
      })).sort((a, b) => b.sc - a.sc);
      if (pList[0] && pList[0].sc >= 16) topPerf = pList[0];
    }
    generateWeeklyMediaNewsAndEffects(ctx.week, weekGames, {
      wasOt: !!(typeof match !== 'undefined' && match && match.otState),
      topPlayer: topPerf
    });
    if (sd.currentWeek < sd.totalWeeks) sd.currentWeek++;
    else initPlayoffs();
  } else if (ctx.type === 'playoff' && sd.playoffs) {
    const games = sd.playoffs.games[ctx.roundKey];
    const g = games && games[ctx.matchIdx];
    if (g && !g.played) {
      g.homeScore = ctx.userIsHome ? userPts : oppPts;
      g.awayScore = ctx.userIsHome ? oppPts : userPts;
      g.played = true;
      const gsPo = (typeof match !== 'undefined' && match && match.gameStats) ? match.gameStats : null;
      const penPo = (typeof match !== 'undefined' && match && match.penalties) ? match.penalties : { user:0, opp:0, userYds:0, oppYds:0 };
      const uIsHPo = !!ctx.userIsHome;
      const mkPoSideBox = (sObj, pCnt, pYds, tObj) => {
        const ta = (sObj.defInts || 0) + (sObj.fumbleRec || 0);
        const ga = (sObj.intsThrown || 0) + (sObj.fumblesLost || 0);
        const qbP = getPosPlayer(tObj, 'QB'), rbP = getPosPlayer(tObj, 'RB'), wrP = getPosPlayer(tObj, 'WR', 0);
        return {
          passAtt: sObj.passAtt || 0, passComp: sObj.passComp || 0, passYds: Math.round(sObj.passYds || 0),
          passTD: sObj.passTD || 0, intsThrown: sObj.intsThrown || 0,
          qbRating: calcQbPasserRating(sObj.passComp, sObj.passAtt, sObj.passYds, sObj.passTD, sObj.intsThrown || 0),
          rushYds: Math.round(sObj.rushYds || 0), rushTD: sObj.rushTD || 0, totalYds: Math.round(sObj.totalYds || 0),
          sacks: sObj.sacks || 0, defInts: sObj.defInts || 0, fumRec: sObj.fumbleRec || 0, fumLost: sObj.fumblesLost || 0,
          takeaways: ta, giveaways: ga, pen: pCnt || 0, penYds: pYds || 0,
          qbName: qbP ? `#${qbP.num} ${qbP.name}` : 'QB', rbName: rbP ? `#${rbP.num} ${rbP.name}` : 'RB', wrName: wrP ? `#${wrP.num} ${wrP.name}` : 'WR'
        };
      };
      if (gsPo) {
        g.boxScore = {
          home: uIsHPo ? mkPoSideBox(gsPo.user, penPo.user, penPo.userYds, getTeam(g.home)) : mkPoSideBox(gsPo.opp, penPo.opp, penPo.oppYds, getTeam(g.home)),
          away: uIsHPo ? mkPoSideBox(gsPo.opp, penPo.opp, penPo.oppYds, getTeam(g.away)) : mkPoSideBox(gsPo.user, penPo.user, penPo.userYds, getTeam(g.away))
        };
      }
    }
    // 同ラウンドの残り試合をシミュレート（スーパーボウルは中立地HTA無効）
    if (games) {
      const isSbNow = (ctx.roundKey === 'sb');
      const sbHostIdNow = sd.playoffs ? sd.playoffs.sbHostTeamId : null;
      games.forEach(og => {
        if (!og.played) {
          const res = simulateBackgroundGame(og.home, og.away, false, isSbNow, sbHostIdNow);
          og.homeScore = res.homeScore; og.awayScore = res.awayScore; og.played = true;
          if (res.boxScore) og.boxScore = res.boxScore;
        }
      });
    }
    advancePlayoffRoundIfReady();
  }
  saveState();
}

function skipCurrentSeasonWeek() {
  const sd = appState.seasonData;
  if (sd.phase === 'regular') {
    const weekGames = sd.schedule[sd.currentWeek - 1];
    weekGames.forEach(g => {
      if (!g.played) {
        const res = simulateBackgroundGame(g.home, g.away, true);
        g.homeScore = res.homeScore; g.awayScore = res.awayScore; g.played = true;
        if (res.boxScore) g.boxScore = res.boxScore;
        applyStandingResult(g.home, g.away, g.homeScore, g.awayScore, res.boxScore ? {
          hPen: res.boxScore.home.pen, aPen: res.boxScore.away.pen,
          hPenYds: res.boxScore.home.penYds, aPenYds: res.boxScore.away.penYds,
          hOffYds: res.boxScore.home.totalYds, aOffYds: res.boxScore.away.totalYds,
          hSacks: res.boxScore.home.sacks, aSacks: res.boxScore.away.sacks,
          hTA: res.boxScore.home.takeaways, hGA: res.boxScore.home.giveaways,
          aTA: res.boxScore.away.takeaways, aGA: res.boxScore.away.giveaways
        } : null);
        if (g.spotPrize && g.homeScore !== g.awayScore) {
          const wId = g.homeScore > g.awayScore ? g.home : g.away;
          const lId = g.homeScore > g.awayScore ? g.away : g.home;
          awardSpotPrizeToWinner(wId, g.spotPrize, lId, sd.currentWeek);
        }
      }
    });
    appState.seasonScene = 'clubhouse';
    appState.weeklyTraining = { offIds: [], defIds: [] };
    processWeeklyTeamManagement(sd.totalWeeks);
    generateWeeklyMediaNewsAndEffects(sd.currentWeek, weekGames, null);
    if (sd.currentWeek < sd.totalWeeks) sd.currentWeek++;
    else initPlayoffs();
  } else if (sd.phase === 'playoffs' && sd.playoffs) {
    const rKey = ['wc','div','conf','sb'][sd.playoffs.round];
    const games = sd.playoffs.games[rKey] || [];
    const isSbSkip = (rKey === 'sb');
    const sbHostSkip = sd.playoffs ? sd.playoffs.sbHostTeamId : null;
    games.forEach(g => {
      if (!g.played) {
        const res = simulateBackgroundGame(g.home, g.away, false, isSbSkip, sbHostSkip);
        g.homeScore = res.homeScore; g.awayScore = res.awayScore; g.played = true;
        if (res.boxScore) g.boxScore = res.boxScore;
      }
    });
    advancePlayoffRoundIfReady();
  }
  saveState();
  if (activeMainTabKey === 'playoffs') renderPlayoffsModeView();
  else renderLeagueView();
  updateBottomNavState(activeMainTabKey);
}

// 「📅 シーズン」サブタブのレンダリング

// =========================================================================
// v72: 年次履歴自動蓄積（最大10シーズン）・推移SVGグラフ・個人ランキング・プレイオフ7角形レーダー
// =========================================================================
let leagueLeaderScope = 'ALL'; // 'ALL' | 'AGC' | 'NGC'
let leagueLeaderCat = 'qbr';   // v75: QBレイティングをデフォルト最優先に
let teamHistChartMetric = 'ovr'; // 'ovr' | 'rank' | 'pct'

function recordSeasonYearHistory(sd, agcSeeds = [], ngcSeeds = []) {
  if (!sd) return;
  if (!sd.teamYearHistory || typeof sd.teamYearHistory !== 'object') sd.teamYearHistory = {};
  if (!sd.playerYearHistory || typeof sd.playerYearHistory !== 'object') sd.playerYearHistory = {};
  const yr = sd.year || 2026;
  const poSet = new Set([...(agcSeeds || []).map(x => x.teamId), ...(ngcSeeds || []).map(x => x.teamId)]);

  const leagueSorted = [...appState.teams].sort((a, b) => {
    const ra = (sd.standings && sd.standings[a.id]) || { w:0,l:0,t:0,pf:0,pa:0 };
    const rb = (sd.standings && sd.standings[b.id]) || { w:0,l:0,t:0,pf:0,pa:0 };
    return (getWinPct(rb) - getWinPct(ra)) || ((rb.pf - rb.pa) - (ra.pf - ra.pa)) || (rb.pf - ra.pf);
  });

  leagueSorted.forEach((t, idx) => {
    const st = (sd.standings && sd.standings[t.id]) || { w:0,l:0,t:0,pf:0,pa:0 };
    const recArr = Array.isArray(sd.teamYearHistory[t.id]) ? sd.teamYearHistory[t.id] : [];
    const entry = {
      year: yr,
      w: st.w, l: st.l, t: st.t,
      pct: Number(getWinPct(st).toFixed(3)),
      leagueRank: idx + 1,
      divRank: (sd.prevDivRanks && sd.prevDivRanks[t.id]) || 3,
      ovr: getTeamOverall(t),
      pf: st.pf || 0,
      pa: st.pa || 0,
      madePo: poSet.has(t.id)
    };
    const existIdx = recArr.findIndex(x => x.year === yr);
    if (existIdx >= 0) recArr[existIdx] = entry; else recArr.push(entry);
    if (recArr.length > 10) recArr.splice(0, recArr.length - 10);
    sd.teamYearHistory[t.id] = recArr;

    (t.roster || []).forEach(p => {
      const ps = (sd.playerStats && sd.playerStats[p.id]) || {};
      const pArr = Array.isArray(sd.playerYearHistory[p.id]) ? sd.playerYearHistory[p.id] : [];
      const pEntry = {
        year: yr, age: p.age || 25, ovr: p.ovr || 70, pos: p.pos,
        passYds: Math.round(ps.passYds || 0),
        rushYds: Math.round(ps.rushYds || 0),
        recYds: Math.round(ps.recYds || 0),
        tds: (ps.passTD || 0) + (ps.rushTD || 0) + (ps.recTD || 0) + (ps.retTD || 0),
        sacks: ps.sacks || 0,
        ints: ps.defInts || 0
      };
      const peIdx = pArr.findIndex(x => x.year === yr);
      if (peIdx >= 0) pArr[peIdx] = pEntry; else pArr.push(pEntry);
      if (pArr.length > 10) pArr.splice(0, pArr.length - 10);
      sd.playerYearHistory[p.id] = pArr;
    });
  });
}

function createLineOrBarHistorySVG(points, opts = {}) {
  const W = 320, H = 128, padL = 30, padR = 14, padT = 16, padB = 22;
  const plotW = W - padL - padR, plotH = H - padT - padB;
  if (!Array.isArray(points) || points.length === 0) {
    return `<div class="small-hint" style="padding:12px 0;text-align:center;">シーズン終了ごとに最大10年分の推移グラフが自動蓄積されます。</div>`;
  }
  const vals = points.map(pt => Number(pt.val || 0));
  const minV = typeof opts.minV === 'number' ? opts.minV : Math.min(...vals, 0);
  const maxV = typeof opts.maxV === 'number' ? opts.maxV : Math.max(...vals, minV + 1);
  const span = Math.max(0.001, maxV - minV);
  const invertY = !!opts.invertY;
  const col = opts.color || '#38bdf8';

  const getX = (i) => points.length === 1 ? (padL + plotW * 0.5) : (padL + (i / (points.length - 1)) * plotW);
  const getY = (v) => {
    const norm = Math.max(0, Math.min(1, (v - minV) / span));
    return invertY ? (padT + norm * plotH) : (padT + (1 - norm) * plotH);
  };

  let gridHtml = '';
  [0, 0.5, 1].forEach(f => {
    const gy = padT + f * plotH;
    const gv = invertY ? (minV + f * span) : (maxV - f * span);
    const lbl = opts.fmtAxis ? opts.fmtAxis(gv) : Math.round(gv);
    gridHtml += `<line x1="${padL}" y1="${gy.toFixed(1)}" x2="${W - padR}" y2="${gy.toFixed(1)}" stroke="#1e293b" stroke-width="1"/>`;
    gridHtml += `<text x="${padL - 4}" y="${(gy + 3).toFixed(1)}" text-anchor="end" fill="#94a3b8" font-size="8.5" font-weight="700">${lbl}</text>`;
  });

  let shapeHtml = '';
  if (opts.type === 'bar') {
    const bw = Math.min(26, Math.max(10, (plotW / Math.max(1, points.length)) * 0.62));
    points.forEach((pt, i) => {
      const cx = getX(i), yTop = getY(pt.val), yBot = padT + plotH;
      const bh = Math.max(2, yBot - yTop);
      shapeHtml += `<rect x="${(cx - bw / 2).toFixed(1)}" y="${yTop.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="3" fill="${pt.barColor || col}" opacity="0.9"/>`;
      shapeHtml += `<text x="${cx.toFixed(1)}" y="${Math.max(10, yTop - 3).toFixed(1)}" text-anchor="middle" fill="#f8fafc" font-size="8.5" font-weight="800">${pt.disp || pt.val}</text>`;
      shapeHtml += `<text x="${cx.toFixed(1)}" y="${H - 5}" text-anchor="middle" fill="#94a3b8" font-size="8">${pt.label}</text>`;
    });
  } else {
    const coords = points.map((pt, i) => [getX(i), getY(pt.val)]);
    if (coords.length >= 2) {
      const polyPts = coords.map(c => `${c[0].toFixed(1)},${c[1].toFixed(1)}`).join(' ');
      shapeHtml += `<polyline fill="none" stroke="${col}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" points="${polyPts}"/>`;
    }
    points.forEach((pt, i) => {
      const [cx, cy] = coords[i];
      shapeHtml += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="3.6" fill="${pt.dotColor || col}" stroke="#0f172a" stroke-width="1.2"/>`;
      shapeHtml += `<text x="${cx.toFixed(1)}" y="${Math.max(10, cy - 6).toFixed(1)}" text-anchor="middle" fill="#fde047" font-size="8.5" font-weight="800">${pt.disp || pt.val}</text>`;
      shapeHtml += `<text x="${cx.toFixed(1)}" y="${H - 5}" text-anchor="middle" fill="#94a3b8" font-size="8">${pt.label}</text>`;
    });
  }

  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;max-width:360px;height:auto;display:block;margin:0 auto;" xmlns="http://www.w3.org/2000/svg">${gridHtml}${shapeHtml}</svg>`;
}

function buildTeamHistoryChartSectionHTML(teamId, sd) {
  const hist = (sd && sd.teamYearHistory && Array.isArray(sd.teamYearHistory[teamId])) ? sd.teamYearHistory[teamId] : [];
  const team = getTeam(teamId);
  const curOvr = team ? getTeamOverall(team) : 75;
  const stNow = (sd && sd.standings && sd.standings[teamId]) || { w:0, l:0, t:0 };
  const livePts = hist.length > 0 ? hist : [{
    year: (sd && sd.year) || 2026, ovr: curOvr, leagueRank: (sd && sd.preseasonPowerRank && sd.preseasonPowerRank[teamId]) || 20,
    pct: Number(getWinPct(stNow).toFixed(3)), madePo: false
  }];

  let svgHtml = '';
  if (teamHistChartMetric === 'rank') {
    const pts = livePts.map(h => ({ label: String(h.year).slice(-2) + '年', val: h.leagueRank || 20, disp: `#${h.leagueRank||20}`, dotColor: h.madePo ? '#facc15' : '#38bdf8' }));
    svgHtml = createLineOrBarHistorySVG(pts, { type: 'line', minV: 1, maxV: appState.teams.length || 40, invertY: true, color: '#38bdf8', fmtAxis: v => `#${Math.round(v)}` });
  } else if (teamHistChartMetric === 'pct') {
    const pts = livePts.map(h => ({ label: String(h.year).slice(-2) + '年', val: Math.round((h.pct || 0) * 100), disp: `${Math.round((h.pct||0)*100)}%`, barColor: h.madePo ? '#facc15' : '#4ade80' }));
    svgHtml = createLineOrBarHistorySVG(pts, { type: 'bar', minV: 0, maxV: 100, color: '#4ade80', fmtAxis: v => `${Math.round(v)}%` });
  } else {
    const pts = livePts.map(h => ({ label: String(h.year).slice(-2) + '年', val: h.ovr || 75, disp: String(h.ovr || 75) }));
    svgHtml = createLineOrBarHistorySVG(pts, { type: 'line', minV: 60, maxV: 95, color: '#facc15' });
  }

  return `
    <div class="hist-chart-card">
      <div class="section-title" style="margin-bottom:5px;">
        <span>📈 チーム推移グラフ (最大10年)</span>
        <span class="ovr-pill">${hist.length}季記録</span>
      </div>
      <div class="row-flex" style="margin-bottom:6px;">
        <button class="btn btn-sm ${teamHistChartMetric==='ovr'?'btn-gold':''}" data-thchart="ovr" data-thteam="${teamId}" style="flex:1;">⚡ 総合OVR</button>
        <button class="btn btn-sm ${teamHistChartMetric==='rank'?'btn-gold':''}" data-thchart="rank" data-thteam="${teamId}" style="flex:1;">🏆 順位推移</button>
        <button class="btn btn-sm ${teamHistChartMetric==='pct'?'btn-gold':''}" data-thchart="pct" data-thteam="${teamId}" style="flex:1;">📊 勝率棒</button>
      </div>
      ${svgHtml}
      <div class="small-hint" style="text-align:center;margin-top:3px;">${hist.length === 0 ? '※現在は初年度データです。シーズン終了ごとに自動追記されます。' : '※黄色ドット／棒はプレイオフ進出シーズン'}</div>
    </div>
  `;
}

function buildPlayerCareerChartsHTML(player, sd) {
  const hist = (sd && sd.playerYearHistory && Array.isArray(sd.playerYearHistory[player.id])) ? sd.playerYearHistory[player.id] : [];
  const curPs = (sd && sd.playerStats && sd.playerStats[player.id]) || {};
  const liveHist = hist.length > 0 ? hist : [{
    year: (sd && sd.year) || 2026, age: player.age || 25, ovr: player.ovr || 70, pos: player.pos,
    passYds: Math.round(curPs.passYds || 0), rushYds: Math.round(curPs.rushYds || 0), recYds: Math.round(curPs.recYds || 0),
    tds: (curPs.passTD||0)+(curPs.rushTD||0)+(curPs.recTD||0), sacks: curPs.sacks||0, ints: curPs.defInts||0
  }];

  const ovrPts = liveHist.map(h => ({ label: `${h.age}歳`, val: h.ovr || 70, disp: String(h.ovr || 70) }));
  const ovrSvg = createLineOrBarHistorySVG(ovrPts, { type: 'line', minV: 55, maxV: 99, color: '#facc15' });

  let statTitle = '年度別 ランYD推移', statPts = [], statCol = '#4ade80';
  if (player.pos === 'QB') {
    statTitle = '年度別 パスYD推移'; statCol = '#38bdf8';
    statPts = liveHist.map(h => ({ label: String(h.year).slice(-2)+'年', val: h.passYds || 0, disp: `${h.passYds||0}` }));
  } else if (player.pos === 'WR' || player.pos === 'TE') {
    statTitle = '年度別 捕球YD推移'; statCol = '#fde047';
    statPts = liveHist.map(h => ({ label: String(h.year).slice(-2)+'年', val: h.recYds || 0, disp: `${h.recYds||0}` }));
  } else if (['DL','LB','CB','S','DB'].includes(player.pos)) {
    statTitle = '年度別 サック＋INT推移'; statCol = '#c084fc';
    statPts = liveHist.map(h => ({ label: String(h.year).slice(-2)+'年', val: (h.sacks||0)+(h.ints||0), disp: `${h.sacks||0}S/${h.ints||0}I` }));
  } else {
    statTitle = '年度別 ランYD推移'; statCol = '#4ade80';
    statPts = liveHist.map(h => ({ label: String(h.year).slice(-2)+'年', val: h.rushYds || 0, disp: `${h.rushYds||0}` }));
  }
  const statSvg = createLineOrBarHistorySVG(statPts, { type: 'bar', minV: 0, color: statCol });

  return `
    <div class="hist-chart-card" style="margin-top:8px;">
      <div class="small-hint" style="color:#fde047;font-weight:900;margin-bottom:3px;">📈 OVR 成長曲線 (${liveHist.length}季)</div>
      ${ovrSvg}
      <div class="small-hint" style="color:${statCol};font-weight:900;margin:6px 0 3px;">📊 ${statTitle}</div>
      ${statSvg}
    </div>
  `;
}

function renderLeagueLeadersBoardHTML(sd) {
  const allEntries = Object.values((sd && sd.playerStats) || {});
  const teamConfMap = {};
  appState.teams.forEach(t => { teamConfMap[t.id] = t.conf; });

  const filtered = allEntries.filter(p => leagueLeaderScope === 'ALL' || teamConfMap[p.teamId] === leagueLeaderScope);
  const catDefs = [
    { id:'pass',  label:'パスYD',    val: p => Math.round(p.passYds || 0), fmt: p => `${Math.round(p.passYds||0)}YD (${p.passTD||0}TD/${p.ints||0}INT)` },
    { id:'qbr',   label:'QBレート',  val: p => ((p.passAtt||0) >= 20 ? calcQbPasserRating(p.passComp, p.passAtt, p.passYds, p.passTD, p.ints) : 0), fmt: p => `${calcQbPasserRating(p.passComp, p.passAtt, p.passYds, p.passTD, p.ints).toFixed(1)} (${p.passComp||0}/${p.passAtt||0})` },
    { id:'rush',  label:'ランYD',    val: p => Math.round(p.rushYds || 0), fmt: p => `${Math.round(p.rushYds||0)}YD (${p.rushTD||0}TD)` },
    { id:'rec',   label:'捕球YD',    val: p => Math.round(p.recYds || 0),  fmt: p => `${Math.round(p.recYds||0)}YD (${p.recTD||0}TD)` },
    { id:'td',    label:'総TD',      val: p => (p.passTD||0)+(p.rushTD||0)+(p.recTD||0)+(p.retTD||0), fmt: p => `${(p.passTD||0)+(p.rushTD||0)+(p.recTD||0)+(p.retTD||0)} TD` },
    { id:'sack',  label:'サック',    val: p => p.sacks || 0,               fmt: p => `${p.sacks||0} SCK (${p.tackles||0}TKL)` },
    { id:'int',   label:'守備INT',   val: p => p.defInts || 0,             fmt: p => `${p.defInts||0} INT (${p.tackles||0}TKL)` },
    { id:'fffr',  label:'FF/FR',     val: p => (p.fumbleForce||0) + (p.fumbleRec||0), fmt: p => `${p.fumbleForce||0}FF / ${p.fumbleRec||0}FR` },
    { id:'k_ret', label:'K/リターン', val: p => (p.fgMade||0)*30 + Math.round(p.retYds||0) + (p.retTD||0)*80, fmt: p => p.fgAtt > 0 ? `FG ${p.fgMade}/${p.fgAtt} (最長${p.fgLong||0}Y)` : `RET ${Math.round(p.retYds||0)}Y (${p.retTD||0}TD)` }
  ];
  const curCat = catDefs.find(c => c.id === leagueLeaderCat) || catDefs[0];
  const top10 = [...filtered].filter(p => curCat.val(p) > 0).sort((a, b) => curCat.val(b) - curCat.val(a)).slice(0, 10);

  const scopeBtns = [
    ['ALL', '🌐 リーグ全体(40)'], ['AGC', '🔵 AGC'], ['NGC', '🔴 NGC']
  ].map(([k, lbl]) => `<button class="btn btn-sm ${leagueLeaderScope===k?'btn-gold':''}" data-lscope="${k}" style="padding:3px 7px;font-size:0.71rem;">${lbl}</button>`).join('');

  const catBtns = catDefs.map(c => `<button class="btn btn-sm ${leagueLeaderCat===c.id?'btn-blue':''}" data-lcat="${c.id}" style="padding:3px 7px;font-size:0.71rem;">${c.label}</button>`).join('');

  const rowsHtml = top10.length > 0 ? `
    <table class="leader-rank-table">
      <thead><tr><th>#</th><th>選手</th><th>球団</th><th>Pos</th><th style="text-align:right;">成績</th></tr></thead>
      <tbody>
        ${top10.map((p, i) => `
          <tr class="${p.teamId===appState.userTeamId?'user-row':''}">
            <td style="font-weight:900;color:${i<3?'#fde047':'#94a3b8'};">${i+1}</td>
            <td style="font-weight:800;color:#fff;">#${p.num} ${p.name}</td>
            <td><span class="tap-team-link" data-team-detail="${p.teamId}" data-tdtab="roster">${p.teamId}</span></td>
            <td><span class="pos-pill">${p.pos}</span></td>
            <td style="text-align:right;font-weight:800;color:#7dd3fc;">${curCat.fmt(p)}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  ` : '<div class="small-hint" style="padding:8px 0;">試合が進むと個人成績ランキングが集計されます。</div>';

  return `
    <div class="section-card">
      <div class="section-title"><span>🏅 個人成績ランキング (${leagueLeaderScope} • ${curCat.label})</span></div>
      <div class="leader-filter-bar">${scopeBtns}</div>
      <div class="leader-filter-bar">${catBtns}</div>
      <div style="overflow-x:auto;">${rowsHtml}</div>
    </div>
  `;
}

function computeTeamSeason8MetricsRankings(sd) {
  const retByTeam = {};
  Object.values((sd && sd.playerStats) || {}).forEach(ps => {
    if (!ps || !ps.teamId) return;
    retByTeam[ps.teamId] = (retByTeam[ps.teamId] || 0) + Math.round(ps.retYds || 0);
  });
  const list = appState.teams.map(t => {
    const st = (sd && sd.standings && sd.standings[t.id]) || { w:0, l:0, t:0, pf:0, pa:0 };
    const tm = (sd && sd.teamMetrics && sd.teamMetrics[t.id]) || {};
    const g = Math.max(1, (st.w || 0) + (st.l || 0) + (st.t || 0));
    const retY = Math.max(tm.retYdsTotal || 0, retByTeam[t.id] || 0);
    return {
      id: t.id,
      pf: st.pf || 0,
      pa: st.pa || 0,
      offYds: tm.offYdsTotal || Math.round((st.pf || 0) * 14.5),
      defYds: tm.defYdsTotal || Math.round((st.pa || 0) * 14.5),
      tds: tm.tdsTotal || Math.floor((st.pf || 0) / 7.2),
      sacks: tm.sacksTotal || Math.round(g * 2.2),
      penYds: tm.penaltyYdsTotal || Math.round(g * 48),
      retYds: retY || Math.round(g * 62)
    };
  });
  const totalN = Math.max(1, list.length);
  const rankMap = {};
  list.forEach(x => { rankMap[x.id] = { ...x, ranks: {} }; });

  const defs = [
    { key:'pf',     label:'得点',       asc:false },
    { key:'pa',     label:'失点(少)',   asc:true  },
    { key:'offYds', label:'攻撃YD',     asc:false },
    { key:'defYds', label:'守備YD(少)', asc:true  },
    { key:'tds',    label:'総TD',       asc:false },
    { key:'sacks',  label:'サック',     asc:false },
    { key:'penYds', label:'反則YD(少)', asc:true  },
    { key:'retYds', label:'リターンYD', asc:false }
  ];
  defs.forEach(d => {
    const sorted = [...list].sort((a, b) => d.asc ? (a[d.key] - b[d.key]) : (b[d.key] - a[d.key]));
    sorted.forEach((item, idx) => { rankMap[item.id].ranks[d.key] = idx + 1; });
  });
  return { rankMap, defs, totalN };
}

function createMatchup8RadarSVG(hTeam, aTeam, hData, aData, defs, totalN) {
  const W = 290, H = 256, cx = 145, cy = 130, R = 84;
  const N = defs.length; // 8 (オクタゴン)
  const toScore = (rk) => Math.max(0.14, 1.0 - ((rk - 1) / Math.max(1, totalN - 1)) * 0.86);
  const ptAt = (idx, rad) => {
    const ang = -Math.PI / 2 + (idx * 2 * Math.PI) / N;
    return [cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad];
  };

  // v88: 明るい背景カード向けに実線グリッド＆高コントラスト濃色ラベル（破線を廃止して視認性大幅UP）
  let grid = '';
  [0.25, 0.5, 0.75, 1.0].forEach(f => {
    const poly = defs.map((_, i) => ptAt(i, R * f).map(v => v.toFixed(1)).join(',')).join(' ');
    grid += `<polygon points="${poly}" fill="${f === 1.0 ? '#ffffff' : 'none'}" stroke="#94a3b8" stroke-width="${f === 1.0 ? '1.6' : '1.0'}"/>`;
  });
  let labels = '';
  defs.forEach((d, i) => {
    const [ax, ay] = ptAt(i, R);
    const [lx, ly] = ptAt(i, R + 22);
    grid += `<line x1="${cx}" y1="${cy}" x2="${ax.toFixed(1)}" y2="${ay.toFixed(1)}" stroke="#94a3b8" stroke-width="1.0"/>`;
    labels += `<text x="${lx.toFixed(1)}" y="${(ly + 3).toFixed(1)}" text-anchor="middle" fill="#0f172a" font-size="9.5" font-weight="900">${d.label}</text>`;
  });

  const hPoly = defs.map((d, i) => ptAt(i, R * toScore(hData.ranks[d.key])).map(v => v.toFixed(1)).join(',')).join(' ');
  const aPoly = defs.map((d, i) => ptAt(i, R * toScore(aData.ranks[d.key])).map(v => v.toFixed(1)).join(',')).join(' ');
  const hCol = (hTeam && hTeam.color1) || '#0284c7';
  const aCol = (aTeam && aTeam.color1) || '#e11d48';

  return `
    <svg viewBox="0 0 ${W} ${H}" style="width:100%;max-width:300px;height:auto;display:block;margin:0 auto;" xmlns="http://www.w3.org/2000/svg">
      ${grid}
      <polygon points="${hPoly}" fill="${hCol}" fill-opacity="0.28" stroke="${hCol}" stroke-width="2.8"/>
      <polygon points="${aPoly}" fill="${aCol}" fill-opacity="0.20" stroke="${aCol}" stroke-width="2.6"/>
      ${labels}
    </svg>
  `;
}

function openPlayoffMatchupCompareModal(homeId, awayId, roundLabel = 'プレイオフ') {
  const hTeam = getTeam(homeId), aTeam = getTeam(awayId);
  const ov = document.getElementById('modal-overlay');
  const body = document.getElementById('modal-body');
  if (!hTeam || !aTeam || !ov || !body) return;
  const sd = appState.seasonData || {};
  const { rankMap, defs, totalN } = computeTeamSeason8MetricsRankings(sd);
  const hD = rankMap[homeId], aD = rankMap[awayId];
  const hSt = (sd.standings && sd.standings[homeId]) || { w:0, l:0, t:0 };
  const aSt = (sd.standings && sd.standings[awayId]) || { w:0, l:0, t:0 };

  const fmtVal = (k, v) => (k === 'offYds' || k === 'defYds' || k === 'penYds' || k === 'retYds') ? `${Math.round(v)}YD` : String(Math.round(v));
  const rkCls = (rk) => rk <= 10 ? 'top' : (rk >= totalN - 9 ? 'low' : '');

  const rowsHtml = defs.map(d => {
    const hRk = hD.ranks[d.key], aRk = aD.ranks[d.key];
    return `
      <tr>
        <td style="font-weight:800;color:#fff;">${fmtVal(d.key, hD[d.key])} <span class="po-rank-pill ${rkCls(hRk)}">${hRk}位</span></td>
        <td style="color:#94a3b8;font-weight:800;">${d.label}</td>
        <td style="font-weight:800;color:#fff;">${fmtVal(d.key, aD[d.key])} <span class="po-rank-pill ${rkCls(aRk)}">${aRk}位</span></td>
      </tr>
    `;
  }).join('');

  body.innerHTML = `
    <div class="section-title" style="margin-bottom:6px;">
      <span>📊 ${roundLabel} 8項目シーズン比較</span>
      <span class="ovr-pill">全${totalN}球団順位</span>
    </div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;padding:6px 8px;background:#0a1222;border-radius:8px;">
      <div style="display:flex;align-items:center;gap:6px;">
        ${createHelmetSVG(hTeam, 30, 'right')}
        <div>
          <div style="font-weight:900;color:${hTeam.color1||'#38bdf8'};">${hTeam.abbr}</div>
          <div class="small-hint">${hSt.w}勝${hSt.l}敗 • OVR ${valToRank(getTeamOverall(hTeam))}</div>
        </div>
      </div>
      <b style="color:var(--gold);">VS</b>
      <div style="display:flex;align-items:center;gap:6px;text-align:right;">
        <div>
          <div style="font-weight:900;color:${aTeam.color1||'#f43f5e'};">${aTeam.abbr}</div>
          <div class="small-hint">${aSt.w}勝${aSt.l}敗 • OVR ${valToRank(getTeamOverall(aTeam))}</div>
        </div>
        ${createHelmetSVG(aTeam, 30, 'left')}
      </div>
    </div>
    <div class="po-radar-box">
      ${createMatchup8RadarSVG(hTeam, aTeam, hD, aD, defs, totalN)}
      <div style="display:flex;justify-content:center;gap:14px;font-size:0.73rem;margin-top:4px;">
        <span style="color:#0f172a;font-weight:800;"><b style="color:${hTeam.color1||'#0284c7'};">■</b> ${hTeam.abbr}</span>
        <span style="color:#0f172a;font-weight:800;"><b style="color:${aTeam.color1||'#e11d48'};">■</b> ${aTeam.abbr}</span>
      </div>
    </div>
    <table class="po-cmp-table">
      <thead><tr><th>${hTeam.abbr}</th><th>シーズン8項目</th><th>${aTeam.abbr}</th></tr></thead>
      <tbody>${rowsHtml}</tbody>
    </table>
    <button class="btn btn-gold" id="po-cmp-close" style="width:100%;margin-top:10px;">閉じる</button>
  `;
  ov.classList.add('open');
  body.querySelector('#po-cmp-close').onclick = closePlayerModalAndResume;
}

function renderSeasonSubTab(el) {
  const sd = appState.seasonData || createDefaultSeasonData();
  const uTeam = getTeam(appState.userTeamId);

  // 1. シーズン開始前セットアップ
  if (sd.phase === 'setup') {
    const histHtml = (sd.history || []).map(h => `
      <div class="roster-row" style="cursor:default;">
        <span class="pos-pill">${h.year}</span>
        <div style="flex:1;">
          <div style="font-weight:900;color:var(--gold);">🏆 ${h.championName} (${h.score})</div>
          <div class="small-hint">MVP: ${h.awards && h.awards.mvp ? h.awards.mvp.name : '--'} / 準優勝: ${h.runnerUpName}</div>
        </div>
      </div>
    `).join('');

    el.innerHTML = `
      <div class="season-hero">
        <div class="section-title" style="margin-bottom:4px;"><span>🏆 ${sd.year} NFL方式シーズン＆プレイオフ</span></div>
        <p class="small-hint" style="color:#e2e8f0;margin-bottom:10px;">
          自軍 <b>${uTeam.city} ${uTeam.name}</b> で32チーム制レギュラーシーズンを戦い、各カンファレンス上位7チーム（全14球団）によるプレイオフ制覇を目指しましょう。
        </p>
        <div class="row-flex">
          <button class="btn btn-gold" id="sn-start-17" style="flex:1;">🏈 フル17試合で開幕</button>
          <button class="btn btn-blue" id="sn-start-8" style="flex:1;">⚡ 短縮8試合で開幕</button>
        </div>
      </div>
      ${histHtml ? `<div class="section-card"><div class="section-title"><span>📜 歴代チャンピオン履歴</span></div>${histHtml}</div>` : ''}
    `;
    el.querySelector('#sn-start-17').onclick = () => startNewSeason(17);
    el.querySelector('#sn-start-8').onclick = () => startNewSeason(8);
    return;
  }

  // 2. レギュラーシーズン中
  if (sd.phase === 'regular') {
    const weekGames = sd.schedule[sd.currentWeek - 1] || [];
    const uIdx = weekGames.findIndex(g => g.home === uTeam.id || g.away === uTeam.id);
    const ug = weekGames[uIdx];
    const userIsHome = ug ? (ug.home === uTeam.id) : true;
    const oppId = ug ? (userIsHome ? ug.away : ug.home) : appState.oppTeamId;
    const oTeam = getTeam(oppId);
    const uRec = sd.standings[uTeam.id] || { w:0, l:0, t:0 };
    const oRec = sd.standings[oTeam.id] || { w:0, l:0, t:0 };

    const renderConfStandings = (conf) => {
      const seeds = computeConferenceSeeds(conf);
      const seedMap = {};
      seeds.forEach(s => seedMap[s.teamId] = s);
      let out = '';
      [...new Set(appState.teams.filter(t => t.conf === conf).map(t => t.div))].forEach(div => {
        const list = appState.teams.filter(t => t.conf === conf && t.div === div).sort((a, b) => {
          const ra = sd.standings[a.id] || { w:0,l:0,t:0,pf:0,pa:0 };
          const rb = sd.standings[b.id] || { w:0,l:0,t:0,pf:0,pa:0 };
          return (getWinPct(rb) - getWinPct(ra)) || ((rb.pf - rb.pa) - (ra.pf - ra.pa));
        });
        out += `<div style="font-size:0.86rem;font-weight:900;color:var(--gold);margin:6px 0 3px;">${conf} ${div}</div>
          <table class="standings-table"><thead><tr><th style="text-align:left;padding-left:4px;">チーム</th><th>勝</th><th>敗</th><th>分</th><th>勝率</th><th>得失</th></tr></thead><tbody>`;
        list.forEach(t => {
          const r = sd.standings[t.id] || { w:0,l:0,t:0,pf:0,pa:0 };
          const sInfo = seedMap[t.id];
          const pill = sInfo ? `<span class="seed-pill ${sInfo.seed===1?'seed-bye':(sInfo.isDivWinner?'seed-div':'seed-wc')}">#${sInfo.seed}${sInfo.seed===1?' BYE':''}</span>` : '';
          const rowCls = t.id === uTeam.id ? 'user-row' : (sInfo ? 'po-in' : '');
          const diff = r.pf - r.pa;
          out += `<tr class="${rowCls}">
            <td style="text-align:left;font-weight:800;white-space:nowrap;"><span class="tap-team-link" data-team-detail="${t.id}" data-tdtab="profile">${t.abbr} ${t.name}</span>${pill}</td>
            <td>${r.w}</td><td>${r.l}</td><td>${r.t}</td>
            <td>${(() => { const wp = getWinPct(r); return wp >= 1 ? '1.000' : wp.toFixed(3).slice(1); })()}</td>
            <td style="color:${diff>=0?'#4ade80':'#f87171'};">${diff>=0?'+':''}${diff}</td>
          </tr>`;
        });
        out += '</tbody></table>';
      });
      return out;
    };

    const awardsPreview = computeSeasonAwards(sd);
    const leaderHtml = ['passLeader','rushLeader','recLeader','returnLeader','defMvp'].map(k => {
      const lbl = { passLeader:'パス王', rushLeader:'ラン王', recLeader:'レシーブ王', returnLeader:'🏃 ベストリターナー', defMvp:'守備王' }[k];
      const d = awardsPreview[k];
      return `<div class="award-card"><div class="award-title">${lbl}</div><div class="award-player">${d ? d.name : '--'}</div><div class="award-stat">${d ? `${d.teamId} • ${d.stat}` : '記録なし'}</div></div>`;
    }).join('');

    el.innerHTML = `
      <div class="season-hero">
        <div class="section-title" style="margin-bottom:6px;">
          <span>📅 ${sd.year}シーズン Week ${sd.currentWeek} / ${sd.totalWeeks}</span>
          <button class="btn btn-red btn-sm" id="sn-abort">シーズン終了</button>
        </div>
        <div class="matchup-banner" style="margin-bottom:8px;">
          <div class="matchup-side">
            <div style="display:flex;align-items:center;gap:4px;">${createTeamLogoSVG(uTeam, 34)}${createHelmetSVG(uTeam, 40, 'right')}</div>
            <div style="font-size:0.90rem;font-weight:900;">${uTeam.abbr} (${uRec.w}-${uRec.l}${uRec.t?'-'+uRec.t:''})</div>
            <div class="small-hint">${userIsHome ? 'HOME' : 'AWAY'}</div>
          </div>
          <div style="font-weight:900;color:var(--gold);font-size:0.95rem;">VS</div>
          <div class="matchup-side">
            <div style="display:flex;align-items:center;gap:4px;">${createHelmetSVG(oTeam, 40, 'left')}${createTeamLogoSVG(oTeam, 34)}</div>
            <div style="font-size:0.90rem;font-weight:900;">${oTeam.abbr} (${oRec.w}-${oRec.l}${oRec.t?'-'+oRec.t:''})</div>
            <div class="small-hint">総合 ${renderRankBadge(getTeamOverall(oTeam))}</div>
          </div>
        </div>
        <div class="row-flex">
          <button class="btn btn-gold" id="sn-play-week" style="flex:1.3;">🏈 今週の試合をプレイ</button>
          <button class="btn btn-blue" id="sn-skip-week" style="flex:0.9;">⏩ スキップ</button>
          ${sd.currentWeek >= 15 ? `<button class="btn btn-sm" id="sn-w15-cmp" style="background:#0e7490;color:#fff;font-weight:900;">📊 8角形比較</button>` : ''}
        </div>
      </div>

      ${sd.currentWeek >= 15 ? `
        <div class="section-card">
          <div class="section-title"><span>🔥 Week ${sd.currentWeek} 終盤大一番 — 全試合 8角形レーダー比較</span><span class="ovr-pill">タップで比較</span></div>
          <div style="max-height:220px;overflow-y:auto;">
            ${(sd.schedule[sd.currentWeek - 1] || []).map(wg => {
              const ht = getTeam(wg.home), at = getTeam(wg.away);
              const hR = (sd.standings && sd.standings[wg.home]) || { w:0, l:0 };
              const aR = (sd.standings && sd.standings[wg.away]) || { w:0, l:0 };
              const isU = wg.home === uTeam.id || wg.away === uTeam.id;
              return `<div class="w15-match-row ${isU ? 'is-user' : ''}" data-po-cmp-h="${ht.id}" data-po-cmp-a="${at.id}" data-po-cmp-r="Week ${sd.currentWeek} 終盤決戦">
                <span style="flex:1;font-weight:800;">${ht.abbr} <span class="small-hint">(${hR.w}-${hR.l})</span></span>
                <span style="color:var(--gold);font-weight:900;font-size:0.72rem;">VS</span>
                <span style="flex:1;text-align:right;font-weight:800;">${at.abbr} <span class="small-hint">(${aR.w}-${aR.l})</span></span>
                <button class="po-cmp-btn" data-po-cmp-h="${ht.id}" data-po-cmp-a="${at.id}" data-po-cmp-r="Week ${sd.currentWeek} 終盤決戦">📊 比較</button>
              </div>`;
            }).join('')}
          </div>
        </div>
      ` : ''}

      <div class="section-card">
        <div class="section-title"><span>⭐ 現在の個人成績リーダー</span></div>
        <div class="award-grid">${leaderHtml}</div>
      </div>
      ${renderLeagueLeadersBoardHTML(sd)}

      <div class="section-card">
        <div class="section-title"><span>📊 AGC 順位表（4地区優勝＋WC4＝計8球団がPO進出）</span></div>
        ${renderConfStandings('AGC')}
      </div>
      <div class="section-card">
        <div class="section-title"><span>📊 NGC 順位表（4地区優勝＋WC4＝計8球団がPO進出）</span></div>
        ${renderConfStandings('NGC')}
      </div>
    `;

    el.querySelector('#sn-play-week').onclick = () => {
      appState.oppTeamId = oppId;
      saveState();
      resetMatch(true, { type: 'regular', week: sd.currentWeek, gameIdx: uIdx, userIsHome }, true);
      switchMainTab('game');
    };
    el.querySelector('#sn-skip-week').onclick = skipCurrentSeasonWeek;
    el.querySelectorAll('[data-lscope]').forEach(b => { b.onclick = () => { leagueLeaderScope = b.dataset.lscope; renderLeagueView(); }; });
    el.querySelectorAll('[data-lcat]').forEach(b => { b.onclick = () => { leagueLeaderCat = b.dataset.lcat; renderLeagueView(); }; });
    const w15Btn = el.querySelector('#sn-w15-cmp');
    if (w15Btn) w15Btn.onclick = () => openPlayoffMatchupCompareModal(userIsHome ? uTeam.id : oppId, userIsHome ? oppId : uTeam.id, `Week ${sd.currentWeek} 終盤決戦`);
    el.querySelectorAll('[data-po-cmp-h]').forEach(elm => {
      elm.onclick = (e) => {
        e.stopPropagation();
        openPlayoffMatchupCompareModal(elm.dataset.poCmpH, elm.dataset.poCmpA, elm.dataset.poCmpR);
      };
    });
    el.querySelector('#sn-abort').onclick = () => {
      if (confirm('進行中のシーズンを中断してセットアップ画面に戻りますか？')) {
        sd.phase = 'setup'; saveState(); renderLeagueView();
      }
    };
    return;
  }

  // 3. v73: 豪華プレイオフ・ビジュアルトーナメントブラケット表 ＆ 限定メガスポンサー演出
  if (sd.phase === 'playoffs' && sd.playoffs) {
    const po = sd.playoffs;
    const rNames = ['ワイルドカード (1回戦)', 'ディビジョナル (準々決勝)', 'カンファレンス決勝', '🏆 チャンピオンシップボウル'];
    const rKeys = ['wc', 'div', 'conf', 'sb'];
    const curKey = rKeys[po.round];
    const curGames = po.games[curKey] || [];
    const uMatchIdx = curGames.findIndex(g => !g.played && (g.home === uTeam.id || g.away === uTeam.id));
    const uGame = uMatchIdx >= 0 ? curGames[uMatchIdx] : null;

    if (!po.sbHostTeamId) {
      const hi = Math.abs((sd.year || 2026) - 2026) % Math.max(1, appState.teams.length);
      const ht0 = appState.teams[hi] || appState.teams[0];
      po.sbHostTeamId = ht0.id;
      po.sbHostStadium = `${ht0.city} ${ht0.stadium}`;
    }
    const sbHostTeam = getTeam(po.sbHostTeamId) || appState.teams[0];
    const megaSp = po.poMegaSponsor || { name: 'Global Prime Bowl Partners', icon: '🌐', tvRights: 'WSN WORLD BROADCAST' };
    const poArtKeyMap = ['po_night_atmosphere', 'po_clutch_drive', 'po_conf_trophy', 'sb_opening_ceremony'];
    const poArtSrc = AssetManager.getFirstAvailableSrc([poArtKeyMap[po.round], 'event_playoffs', 'event_trophy']);
    const roundPrizeStr = [
      'WC出場 $8M＋冠SP $4.5M / 勝利+$15M',
      'DIV勝利 $14M＋冠SP $6.5M',
      'カンファ優勝 $18M＋世界放映権 $10M',
      '👑 優勝 $35M＋王者メガSP $15M'
    ][po.round] || '';

    const renderPoCard = (g, rIdx, titleLbl) => {
      if (!g) {
        return `<div class="po-card" style="opacity:0.45;text-align:center;padding:12px 6px;"><span class="small-hint">勝者進出待ち</span></div>`;
      }
      const ht = getTeam(g.home), at = getTeam(g.away);
      const isU = g.home === uTeam.id || g.away === uTeam.id;
      const hWin = g.played && g.homeScore >= g.awayScore;
      const aWin = g.played && g.awayScore > g.homeScore;
      return `
        <div class="po-card ${rIdx === po.round ? 'is-active-round' : ''} ${isU ? 'is-user-game' : ''}" data-po-cmp-h="${ht.id}" data-po-cmp-a="${at.id}" data-po-cmp-r="${titleLbl}">
          <div class="po-team-line ${hWin ? 'winner' : ''}" style="border-left-color:${ht.color1 || '#38bdf8'};">
            <div style="display:flex;align-items:center;gap:4px;min-width:0;">
              <span class="po-seed-tag">#${g.hSeed}</span>
              ${createHelmetSVG(ht, 18, 'right')}
              <span class="tap-team-link" data-team-detail="${ht.id}" data-tdtab="profile" style="font-weight:800;">${ht.abbr}</span>
            </div>
            <b style="color:${hWin ? '#fde047' : '#e2e8f0'};">${g.played ? g.homeScore : '—'}</b>
          </div>
          <div class="po-team-line ${aWin ? 'winner' : ''}" style="border-left-color:${at.color1 || '#f43f5e'};margin-bottom:4px;">
            <div style="display:flex;align-items:center;gap:4px;min-width:0;">
              <span class="po-seed-tag">#${g.aSeed}</span>
              ${createHelmetSVG(at, 18, 'right')}
              <span class="tap-team-link" data-team-detail="${at.id}" data-tdtab="profile" style="font-weight:800;">${at.abbr}</span>
            </div>
            <b style="color:${aWin ? '#fde047' : '#e2e8f0'};">${g.played ? g.awayScore : '—'}</b>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <span style="font-size:0.66rem;color:#94a3b8;">${g.played ? 'FINAL' : (rIdx === po.round ? '🔥 開催中' : '予定')}</span>
            <button class="po-cmp-btn" style="margin-left:0;" data-po-cmp-h="${ht.id}" data-po-cmp-a="${at.id}" data-po-cmp-r="${titleLbl}">📊 8角形比較</button>
          </div>
        </div>
      `;
    };

    const renderConfBracket = (conf, confCol) => {
      const wcG = (po.games.wc || []).filter(g => g.conf === conf);
      const divG = (po.games.div || []).filter(g => g.conf === conf);
      const confG = (po.games.conf || []).filter(g => g.conf === conf);
      return `
        <div class="section-card" style="border-top:3px solid ${confCol};padding:9px;">
          <div class="section-title" style="margin-bottom:6px;">
            <span style="color:${confCol};">🏆 ${conf} トーナメントブラケット</span>
            <span class="small-hint">横スクロール対応</span>
          </div>
          <div class="po-bracket-scroll">
            <div class="po-bracket-grid">
              <div class="po-bracket-col">
                <div class="po-col-head ${po.round===0?'active-round':''}">ワイルドカード (3試合 + #1 BYE)</div>
                ${(() => {
                  const s1 = po.seeds && po.seeds[conf] && po.seeds[conf][0];
                  const t1 = s1 ? getTeam(s1.teamId) : null;
                  if (!t1) return '';
                  return `<div class="po-match-card ${t1.id === uTeam.id ? 'is-user' : ''}" style="border-color:#facc15;background:linear-gradient(135deg,rgba(202,138,4,0.22),rgba(15,23,42,0.92));">
                    <div class="po-team-line winner" style="border-left-color:${t1.color1 || '#facc15'};margin-bottom:3px;">
                      <div style="display:flex;align-items:center;gap:4px;min-width:0;">
                        <span class="po-seed-tag" style="background:#facc15;color:#090d16;">#1</span>
                        ${createHelmetSVG(t1, 18, 'right')}
                        <span class="tap-team-link" data-team-detail="${t1.id}" data-tdtab="profile" style="font-weight:900;color:#fde047;">${t1.abbr}</span>
                      </div>
                      <span style="font-size:0.68rem;font-weight:900;color:#4ade80;">👑 BYE</span>
                    </div>
                    <div style="font-size:0.66rem;color:#fef08a;font-weight:800;">1回戦免除・疲労0%全回復アドバンテージ</div>
                  </div>`;
                })()}
                ${[0,1,2].map(i => renderPoCard(wcG[i], 0, `${conf} ワイルドカード`)).join('')}
              </div>
              <div class="po-bracket-col">
                <div class="po-col-head ${po.round===1?'active-round':''}">ディビジョナル (2試合)</div>
                ${[0,1].map(i => renderPoCard(divG[i], 1, `${conf} ディビジョナル`)).join('')}
              </div>
              <div class="po-bracket-col">
                <div class="po-col-head ${po.round===2?'active-round':''}">👑 ${conf} 決勝</div>
                ${renderPoCard(confG[0], 2, `${conf} カンファレンス決勝`)}
              </div>
            </div>
          </div>
        </div>
      `;
    };

    const sbG = (po.games.sb && po.games.sb[0]) || null;
    const sbShowcaseHtml = `
      <div class="po-sb-showcase">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px;">
          <span style="font-size:0.92rem;font-weight:900;color:#fde047;">🏆 ${sd.year} WORLD CHAMPIONSHIP BOWL</span>
          <span class="ovr-pill" style="background:#b45309;color:#fff;">優勝賞金+$50M</span>
        </div>
        <div class="small-hint" style="color:#fef08a;margin-bottom:7px;">
          🏟️ 開催地：<b>${sbHostTeam.flag||''} ${sbHostTeam.city} ${sbHostTeam.stadium}</b>（中立地・HTA無効 / 40球場ローテ #${(Math.abs((sd.year||2026)-2026) % appState.teams.length) + 1}）
        </div>
        ${sbG ? renderPoCard(sbG, 3, '🏆 チャンピオンシップボウル') : '<div class="small-hint" style="text-align:center;padding:8px;color:#cbd5e1;">AGC王者 vs NGC王者 の決勝カード決定待ち</div>'}
      </div>
    `;

    // v95: 自軍が今ラウンドのプレイオフ試合に出場する場合のみ対戦相手を表示（未進出・BYE時は自軍シード／進捗を表示）
    const activePoGame = (uGame && (uGame.home === uTeam.id || uGame.away === uTeam.id)) ? uGame : null;
    const oTeamPo = activePoGame ? getTeam(activePoGame.home === uTeam.id ? activePoGame.away : activePoGame.home) : null;
    const isSeed1ByeRound = (!activePoGame && po.round === 0 && po.seeds && ((po.seeds.AGC[0] && po.seeds.AGC[0].teamId === uTeam.id) || (po.seeds.NGC[0] && po.seeds.NGC[0].teamId === uTeam.id)));
    const poHeaderSub = oTeamPo
      ? `POSTSEASON • ${rNames[po.round] || 'PLAYOFFS'} • vs ${oTeamPo.abbr}`
      : (isSeed1ByeRound
          ? `POSTSEASON • ${rNames[po.round] || 'PLAYOFFS'} • #1シード 1回戦免除(BYE)`
          : `POSTSEASON • ${rNames[po.round] || 'PLAYOFFS'} • トーナメント速報`);

    const v85PoScene = pickV85SceneSrc(po.round === 0 ? 1 : (po.round === 3 ? 6 : 8));
    el.innerHTML = `
      ${renderTeamHelmetShowcaseHTML(uTeam, oTeamPo, poHeaderSub)}
      ${v85PoScene ? `<div class="art-banner-box v85-scene-strip" style="height:90px;"><img src="${v85PoScene}" alt="Playoff Scene"><div class="art-banner-cap">🏆 POSTSEASON SHOWDOWN — ${rNames[po.round]}</div></div>` : ''}
      <div class="po-hero-banner">
        ${poArtSrc ? `<div class="art-banner-box" style="height:108px;margin-bottom:8px;"><img src="${poArtSrc}" alt="Playoffs" loading="lazy" decoding="async"><div class="art-banner-cap">🏆 ${sd.year} POSTSEASON — ${rNames[po.round]}</div></div>` : ''}
        <div class="section-title" style="margin-bottom:3px;"><span style="color:#fde047;">🏆 ${sd.year} プレイオフ — ${rNames[po.round]}</span></div>
        <div class="po-sponsor-strip">
          <span class="po-sponsor-pill">${megaSp.icon} 冠SP: ${megaSp.name}</span>
          <span class="po-sponsor-pill">💰 ${roundPrizeStr}</span>
        </div>
        ${(!uGame && po.round === 0 && po.seeds && ((po.seeds.AGC[0] && po.seeds.AGC[0].teamId === uTeam.id) || (po.seeds.NGC[0] && po.seeds.NGC[0].teamId === uTeam.id)))
          ? `<div style="background:rgba(74,222,128,0.16);border:1px solid #4ade80;border-radius:8px;padding:6px 8px;margin-bottom:6px;font-size:0.78rem;font-weight:900;color:#86efac;">👑 第1シード獲得！ワイルドカード1回戦免除（BYE）— 全選手の連戦疲労が0%へ全回復してディビジョナルへ臨めます！</div>`
          : ''}
        <div class="row-flex">
          ${uGame ? `<button class="btn btn-gold" id="po-play-btn" style="flex:1.4;">🏈 自軍PO試合をプレイ</button>` : ''}
          <button class="btn btn-blue" id="po-sim-btn" style="flex:1;">${(!uGame && po.round === 0) ? '⏩ WCを進行してディビジョナルへ' : '⏩ このラウンドをシミュレート'}</button>
        </div>
      </div>
      ${sbShowcaseHtml}
      ${renderConfBracket('AGC', '#38bdf8')}
      ${renderConfBracket('NGC', '#f43f5e')}
    `;

    if (uGame) {
      el.querySelector('#po-play-btn').onclick = () => {
        const userIsHome = uGame.home === uTeam.id;
        appState.oppTeamId = userIsHome ? uGame.away : uGame.home;
        saveState();
        const isSbPlay = (curKey === 'sb');
        resetMatch(true, {
          type: 'playoff', roundKey: curKey, matchIdx: uMatchIdx, userIsHome,
          isNeutralSite: isSbPlay,
          neutralHostTeamId: isSbPlay ? po.sbHostTeamId : null
        }, true);
        switchMainTab('game');
      };
    }
    el.querySelector('#po-sim-btn').onclick = skipCurrentSeasonWeek;
    el.querySelectorAll('[data-po-cmp-h]').forEach(elm => {
      elm.onclick = (e) => {
        if (e.target && e.target.closest && e.target.closest('.tap-team-link')) return;
        e.stopPropagation();
        openPlayoffMatchupCompareModal(elm.dataset.poCmpH, elm.dataset.poCmpA, elm.dataset.poCmpR);
      };
    });
    return;
  }

  // 3.5 オフシーズン5ラウンド制ドラフト中
  if (sd.phase === 'draft' && sd.draftState) {
    renderDraftPhase(el);
    return;
  }

  // 4. シーズン終了・優勝＆個人タイトル表彰＆賞金配分
  const po = sd.playoffs;
  const champTeam = po && po.champion ? getTeam(po.champion) : uTeam;
  const latest = sd.history[0] || {};
  const aw = latest.awards || computeSeasonAwards(sd);
  const awCards = [
    ['👑 シーズンMVP', aw.mvp],
    ['🏈 パス王', aw.passLeader],
    ['🏃 ラン王', aw.rushLeader],
    ['🙌 レシーブ王', aw.recLeader],
    ['🏃 ベストリターナー', aw.returnLeader],
    ['🛡️ 守備MVP', aw.defMvp]
  ].map(([t, d]) => `
    <div class="award-card">
      <div class="award-title">${t}</div>
      <div class="award-player">${d ? d.name : '--'}</div>
      <div class="award-stat">${d ? `${d.teamId} (${d.pos}) • ${d.stat}` : '--'}</div>
    </div>
  `).join('');

  const titlesWon = (sd.titlesCount && sd.titlesCount[champTeam.id]) || 1;
  const trArt = AssetManager.getSrc('event_trophy');
  el.innerHTML = `
    ${trArt ? `<div class="art-banner-box" style="height:142px;"><img src="${trArt}" alt="Championship Trophy"><div class="art-banner-cap">🏆 ${sd.year} CHAMPIONSHIP BOWL CEREMONY</div></div>` : ''}
    <div class="season-hero" style="text-align:center;">
      <div style="font-size:0.94rem;font-weight:900;color:var(--gold);margin-bottom:6px;">🎉 ${sd.year} チャンピオンシップボウル王者 🎉</div>
      <div style="display:flex;justify-content:center;align-items:center;gap:10px;margin-bottom:6px;">
        ${createHelmetSVG(champTeam, 54, 'right')}${createTeamLogoSVG(champTeam, 66)}${createHelmetSVG(champTeam, 54, 'left')}
      </div>
      <div style="font-size:1.10rem;font-weight:900;color:#fff;">${champTeam.city} ${champTeam.name}</div>
      <div class="small-hint" style="color:var(--cyan);margin:4px 0 10px;">決勝スコア ${po ? po.sbScore : ''} • 通算優勝 ${titlesWon}回</div>
      <button class="btn btn-gold" id="sn-next-year" style="width:100%;">🏢 シーズンオフ【フロントオフィス】へ進む（ドラフト・契約・施設・スポンサー）</button>
    </div>

    <div class="section-card">
      <div class="section-title">
        <span>💰 ${sd.year} スポンサー賞金内訳 (${uTeam.abbr})</span>
        <span class="ovr-pill">+$${Number((uTeam.finance && uTeam.finance.lastPrize) || 0).toFixed(1)}M</span>
      </div>
      ${((uTeam.finance && uTeam.finance.lastSponsorAwards) || []).length > 0
        ? `<div style="max-height:190px;overflow-y:auto;">${uTeam.finance.lastSponsorAwards.map(sa => `
            <div class="sponsor-row">
              <div style="min-width:0;flex:1;">
                <div style="font-weight:800;color:#fff;">${sa.sponsorIcon} ${sa.sponsorName} <span class="tier-tag ${sa.tierCls}">${sa.tierLabel}</span></div>
                <div class="small-hint" style="font-size:0.78rem;">${sa.bonusLabel}</div>
              </div>
              <b style="color:#4ade80;white-space:nowrap;">+$${sa.amt.toFixed(1)}M</b>
            </div>`).join('')}</div>`
        : (((uTeam.finance && uTeam.finance.lastPrizeBreakdown) || []).map(b => `<div class="prize-row"><span>${b.label}</span><b style="color:#4ade80;">+$${b.amt.toFixed(1)}M</b></div>`).join('') || '<div class="small-hint">賞金記録なし</div>')
      }
    </div>

    <div class="section-card">
      <div class="section-title"><span>🏅 ${sd.year} 個人タイトル受賞者</span></div>
      ${(() => { const awSrc = AssetManager.pickVariantSrc(['event_mvp_ceremony', 'event_champ_parade', 'event_awards'], ['event_awards', 'event_trophy']); return awSrc ? `<div class="art-banner-box" style="height:112px;"><img src="${awSrc}" alt="Season Awards" loading="lazy" decoding="async"><div class="art-banner-cap">🏅 ${sd.year} SEASON AWARDS GALA</div></div>` : ''; })()}
      <div class="award-grid">${awCards}</div>
    </div>

    <div class="section-card">
      <div class="section-title"><span>📜 通算優勝履歴</span></div>
      ${(sd.history || []).map(h => `
        <div class="roster-row" style="cursor:default;">
          <span class="pos-pill">${h.year}</span>
          <div style="flex:1;"><b>🏆 ${h.championName}</b> (${h.score})<div class="small-hint">準優勝: ${h.runnerUpName}</div></div>
        </div>
      `).join('')}
    </div>
  `;

  el.querySelector('#sn-next-year').onclick = () => {
    enterOffseasonOfficeMode();
  };
}

function renderTeamsSubTab(el) {
  const uTeam = getTeam(appState.userTeamId);

  let html = `
    <div class="section-card">
      <div class="section-title">
        <span>🌍 全36球団ディレクトリ（2カンファレンス × 6地区）</span>
        <select id="season-select" class="input-dark" style="font-size:0.82rem;padding:3px 6px;">
          <option value="autumn" ${appState.season==='autumn'?'selected':''}>季節: 秋</option>
          <option value="late_autumn" ${appState.season==='late_autumn'?'selected':''}>季節: 晩秋</option>
          <option value="winter" ${appState.season==='winter'?'selected':''}>季節: 真冬</option>
        </select>
      </div>
      <div class="row-flex" style="justify-content:space-between;margin-top:2px;">
        <span class="small-hint">各球団カードをタップすると、球団詳細（プロフィール・年間/通算成績・所属選手）を確認できます。</span>
        <button class="btn btn-blue btn-sm" id="btn-open-wizard">🔄 新規チームで始める</button>
      </div>
    </div>
  `;

  ['AGC','NGC'].forEach(conf => {
    [...new Set(appState.teams.filter(t => t.conf === conf).map(t => t.div))].forEach(div => {
      const list = appState.teams.filter(t => t.conf === conf && t.div === div);
      html += `<div class="section-card"><div class="section-title"><span>${conf} ${div}</span></div><div class="team-grid">`;
      list.forEach(t => {
        const isU = t.id === appState.userTeamId;
        const ec = getCityEconomyProfile(t);
        const fav = getTeamFavoriteFormations(t);
        html += `
          <div class="team-card ${isU?'is-user':''}" data-team-detail="${t.id}" data-tdtab="profile" style="cursor:pointer;">
            <div class="team-card-head">
              ${createHelmetSVG(t, 36, 'right')}
              <div style="min-width:0;flex:1;">
                <div style="font-size:0.92rem;font-weight:900;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${t.flag||''} ${t.city} ${t.name}${isU?' <span class="starter-tag">自軍</span>':''}</div>
                <div style="font-size:0.80rem;color:var(--muted);">総合 ${renderRankBadge(getTeamOverall(t))} <span class="econ-pill econ-${ec.rank}">経済${ec.rank}</span></div>
              </div>
            </div>
            <div class="small-hint" style="font-size:0.74rem;color:#fde047;margin-bottom:2px;">⭐得意: 攻${fav.off[0]} / 守${fav.def[0]}</div>
            <div class="small-hint" style="font-size:0.73rem;color:#bae6fd;">${ec.perkLabel}</div>
          </div>
        `;
      });
      html += '</div></div>';
    });
  });

  el.innerHTML = html;
  el.querySelector('#season-select').onchange = (e) => {
    appState.season = e.target.value; weather = rollWeatherForStadium(uTeam, appState.season);
    saveState(); updateScoreboardUI(); renderLeagueView();
  };
  const wizBtnT = el.querySelector('#btn-open-wizard');
  if (wizBtnT) wizBtnT.onclick = () => openOnboardingWizard(false);
}


// ゲーム開始後の能力変更ロック判定（うっかり変更・チート防止）
let commissionerEditUnlocked = false;
function isStatEditLocked() {
  if (commissionerEditUnlocked) return false;
  return !!(appState && (appState.onboardingDone || (appState.seasonData && appState.seasonData.phase !== 'setup')));
}
function requestCommissionerUnlock(onUnlocked) {
  if (!confirm('⚠️ ゲーム開始後の選手・チーム能力変更はロックされています。\nコミッショナー権限で一時解除しますか？')) return;
  const code = prompt('変更を許可するには解除コード「UNLOCK」を半角大文字で入力してください:');
  if (code && code.trim() === 'UNLOCK') {
    commissionerEditUnlocked = true;
    alert('🔓 コミッショナー権限で能力編集を一時解除しました（ページ再読込で再ロックされます）。');
    if (onUnlocked) onUnlocked();
  } else if (code !== null) {
    alert('❌ 解除コードが一致しません。ロックを維持します。');
  }
}

let rosterFilter = 'all';

function renderEditorSubTab(el) {
  const team = getTeam(editTeamId);
  ensureTeamColorsAndFinance(team);
  const opts = appState.teams.map(t => `<option value="${t.id}" ${t.id===editTeamId?'selected':''}>${t.city} ${t.name} (${t.abbr}) — ${t.roster.length}人</option>`).join('');
  const ratings = calcTeamRatings(team);
  const gCounts = getGradeCounts(team);
  const startersSet = new Set(getTeamStarters(team).map(p => p.id));
  const coh = team.cohesion || { gamesTogether: 0, seasonsTogether: 0 };
  const statLocked = isStatEditLocked();

  const barCol = (v) => v >= 85 ? '#facc15' : (v >= 76 ? '#22c55e' : (v >= 65 ? '#38bdf8' : '#94a3b8'));
  const teamRatingHtml = TEAM_RATING_DEFS.map(d => {
    const v = ratings[d.key];
    return `
      <div class="stat-row">
        <div class="stat-head"><span style="color:#cbd5e1;">${d.label}</span><span>${renderRankBadge(v)}</span></div>
        <div class="stat-bar-bg"><div class="stat-bar-fill" style="width:${v}%;background:${barCol(v)};"></div></div>
      </div>
    `;
  }).join('');

  const offPos = new Set(['QB','RB','FB','WR','TE','OL']);
  const defPos = new Set(['DL','LB','CB','S','DB']);
  const stPos  = new Set(['K','P','LS']);

  const indexedRoster = team.roster.map((p, idx) => ({ p, idx })).filter(({ p }) => {
    if (rosterFilter === 'off') return offPos.has(p.pos);
    if (rosterFilter === 'def') return defPos.has(p.pos);
    if (rosterFilter === 'st')  return stPos.has(p.pos);
    if (rosterFilter === 'elite') return ['Legend','Superstar','Pro'].includes(p.grade || calcGrade(p.ovr, p.specials));
    return true;
  });

  const rosterHtml = indexedRoster.map(({ p, idx }) => {
    const gr = p.grade || calcGrade(p.ovr, p.specials);
    const isSt = startersSet.has(p.id);
    const pers = getPersonalityObj(p.personality);
    return `
      <div class="roster-row" data-open-card="${idx}">
        <div class="avatar-thumb">${createPlayerAvatarSVG(p, team.color1, 42)}</div>
        <span class="pos-pill">${p.pos}</span>
        <div style="flex:1;min-width:0;">
          <div style="font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
            #${p.num} ${p.name}
            ${p.isFranchise ? renderFranchiseBadge() : ''}${typeof renderReturnTraitBadges === 'function' ? renderReturnTraitBadges(p) : ''}
            ${isSt ? '<span class="starter-tag">先発</span>' : ''}
            ${p.injuredWeeks > 0 ? `<span class="inj-tag">🏥残${p.injuredWeeks}週</span>` : ''}
          </div>
          <div class="small-hint">
            <span class="grade-pill g-${gr}">${gr}</span>
            ${p.age}歳 • <b style="color:#fde047;">$${(p.salary||calcPlayerSalary(p)).toFixed(1)}M</b> • ${pers.label}
          </div>
        </div>
        ${renderRankBadge(p.ovr)}
        <button class="btn btn-sm btn-gold">カード</button>
      </div>
    `;
  }).join('');

  el.innerHTML = `
    <div class="section-card">
      <div class="section-title">
        <span>📊 チーム能力14項目 & 天候耐性・HC相性</span>
        <span class="ovr-pill">総合 ${valToRank(getTeamOverall(team))}</span>
      </div>
      <div class="row-flex" style="margin-bottom:6px;">
        <select id="ed-team-sel" class="input-dark" style="flex:1;">${opts}</select>
      </div>
      <div class="cap-bar">
        <span style="color:#fde047;">👑 Legend: ${gCounts.Legend}/${GRADE_LIMITS.Legend.max}</span>
        <span style="color:#fb923c;">⭐ Superstar: ${gCounts.Superstar}/${GRADE_LIMITS.Superstar.max}</span>
        <span style="color:#38bdf8;">💎 Pro: ${gCounts.Pro}/${GRADE_LIMITS.Pro.max}</span>
        <span style="color:#4ade80;">🤝 継続: ${coh.gamesTogether}試合 / ${coh.seasonsTogether}季 (+${ratings.continuityBonus})</span>
        <span style="color:#e2e8f0;">✨ オーラ:+${ratings.starAura} / 選手相性:${ratings.affinityMod>=0?'+':''}${ratings.affinityMod} / HC相性:${ratings.hcAffinityMod>=0?'+':''}${ratings.hcAffinityMod}</span>
      </div>
      <div class="team-rating-grid">${teamRatingHtml}</div>
      <div class="wres-grid">
        ${WEATHER_RES_DEFS.map(wd => {
          const v = (ratings.weatherProfile && ratings.weatherProfile[wd.key]) || 70;
          return `<div class="wres-cell"><div class="wres-lbl">${wd.ico}${wd.label}耐性</div><div class="wres-val">${renderRankBadge(v)}</div></div>`;
        }).join('')}
      </div>
    </div>

    <div class="section-card">
      <div class="section-title">
        <span>✏️ チーム外観・スタジアム編集${statLocked ? ' <span class="inj-tag">🔒能力ロック中</span>' : ''}</span>
        <div id="ed-logo-live" style="display:flex;align-items:center;gap:4px;">${createTeamLogoSVG(team, 38)}${createHelmetSVG(team, 42, 'right')}</div>
      </div>
      ${statLocked ? `
        <div style="background:rgba(239,68,68,0.14);border:1px solid #ef4444;border-radius:7px;padding:6px 8px;margin-bottom:7px;display:flex;justify-content:space-between;align-items:center;gap:6px;">
          <span class="small-hint" style="color:#fecaca;">🔒 ゲーム開始後はチーム能力・HC特性・芝/気候/屋根・選手能力の変更がロックされます（チーム名・色・ロゴ等の外観のみ変更可）。</span>
          <button class="btn btn-sm" id="btn-comm-unlock" style="background:#7f1d1d;white-space:nowrap;">🔑 解除</button>
        </div>
      ` : ''}
      <div class="row-flex" style="margin-bottom:6px;">
        <input id="ed-city" class="input-dark" style="flex:1;" value="${team.city}" placeholder="都市名">
        <input id="ed-name" class="input-dark" style="flex:1;" value="${team.name}" placeholder="チーム名">
        <input id="ed-abbr" class="input-dark" style="width:62px;" maxlength="3" value="${team.abbr}" placeholder="略称">
      </div>
      <div class="row-flex" style="margin-bottom:6px;">
        <input id="ed-stadium" class="input-dark" style="flex:1.4;" value="${team.stadium}" placeholder="スタジアム名">
        <select id="ed-emblem" class="input-dark" style="flex:1;">
          ${EMBLEM_CATALOG.map(([val, lbl]) => `<option value="${val}" ${team.emblem===val?'selected':''}>${lbl}</option>`).join('')}
        </select>
      </div>
      <div class="row-flex" style="margin-bottom:6px;">
        <select id="ed-roof" ${statLocked ? "disabled" : ""} class="input-dark" style="flex:1;">
          <option value="open" ${getStadiumSpec(team).roof==='open'?'selected':''}>屋根: 屋外オープン</option>
          <option value="dome" ${getStadiumSpec(team).roof==='dome'?'selected':''}>屋根: 固定ドーム</option>
          <option value="retractable" ${getStadiumSpec(team).roof==='retractable'?'selected':''}>屋根: 開閉型ドーム</option>
        </select>
        <select id="ed-turf" ${statLocked ? "disabled" : ""} class="input-dark" style="flex:1;">
          <option value="natural" ${getStadiumSpec(team).turf==='natural'?'selected':''}>芝: 天然芝</option>
          <option value="artificial" ${getStadiumSpec(team).turf==='artificial'?'selected':''}>芝: 人工芝</option>
          <option value="hybrid" ${getStadiumSpec(team).turf==='hybrid'?'selected':''}>芝: ハイブリッド芝</option>
          <option value="worn" ${getStadiumSpec(team).turf==='worn'?'selected':''}>芝: 荒れた芝</option>
        </select>
        <select id="ed-board" class="input-dark" style="flex:1;">
          <option value="mega" ${getStadiumSpec(team).board==='mega'?'selected':''}>掲示板: 超大型ビジョン</option>
          <option value="twin" ${getStadiumSpec(team).board==='twin'?'selected':''}>掲示板: 左右ツイン</option>
          <option value="ribbon360" ${getStadiumSpec(team).board==='ribbon360'?'selected':''}>掲示板: 360度リボン</option>
          <option value="retro" ${getStadiumSpec(team).board==='retro'?'selected':''}>掲示板: レトロ電球</option>
          <option value="tower" ${getStadiumSpec(team).board==='tower'?'selected':''}>掲示板: タワー型</option>
          <option value="arch" ${getStadiumSpec(team).board==='arch'?'selected':''}>掲示板: アーチ型</option>
        </select>
      </div>
      <div class="row-flex" style="margin-bottom:6px;">
        <select id="ed-scenery" class="input-dark" style="flex:1;">
          <option value="city" ${team.scenery==='city'?'selected':''}>風景: 都会</option>
          <option value="mountain" ${team.scenery==='mountain'?'selected':''}>風景: 山岳</option>
          <option value="beach" ${team.scenery==='beach'?'selected':''}>風景: 海辺</option>
          <option value="dome" ${team.scenery==='dome'?'selected':''}>風景: ドーム</option>
        </select>
        <select id="ed-climate" ${statLocked ? "disabled" : ""} class="input-dark" style="flex:1;">
          <option value="dome" ${team.climate==='dome'?'selected':''}>気候: ドーム</option>
          <option value="cold" ${team.climate==='cold'?'selected':''}>気候: 寒冷地</option>
          <option value="warm" ${team.climate==='warm'?'selected':''}>気候: 温暖地</option>
          <option value="windy" ${team.climate==='windy'?'selected':''}>気候: 強風</option>
          <option value="rainy" ${team.climate==='rainy'?'selected':''}>気候: 多雨</option>
          <option value="highland" ${team.climate==='highland'?'selected':''}>気候: 高地</option>
          <option value="mild" ${team.climate==='mild'?'selected':''}>気候: 穏やか</option>
        </select>
      </div>
      <div class="row-flex" style="margin-bottom:6px;">
        <label class="small-hint">ホーム主:</label><input type="color" id="ed-c1" value="${team.homeColors.main}">
        <label class="small-hint">副:</label><input type="color" id="ed-c2" value="${team.homeColors.sub}">
        <label class="small-hint">アウェイ主:</label><input type="color" id="ed-ac1" value="${team.awayColors.main}">
        <label class="small-hint">副:</label><input type="color" id="ed-ac2" value="${team.awayColors.sub}">
        <label class="small-hint">EZ:</label><input type="color" id="ed-ez" value="${team.endzoneColor || team.color1}">
      </div>
      <div class="row-flex" style="margin-bottom:6px;">
        <input id="ed-coach" class="input-dark" style="flex:1;" value="${team.coach.name}" placeholder="監督名">
      </div>
      <div class="row-flex" style="margin-bottom:6px;">
        <select id="ed-hc-trait" ${statLocked ? "disabled" : ""} class="input-dark" style="flex:1.4;" title="ヘッドコーチ特性12種（変更可）">
          ${HC_TRAITS.map(ht => `<option value="${ht.id}" ${team.coach.trait===ht.id?'selected':''}>HC特性: ${ht.label}</option>`).join('')}
        </select>
        <select id="ed-off-st" ${statLocked ? "disabled" : ""} class="input-dark" style="flex:0.9;">
          <option value="balanced" ${team.coach.offStyle==='balanced'?'selected':''}>攻撃: バランス</option>
          <option value="pass_heavy" ${team.coach.offStyle==='pass_heavy'?'selected':''}>攻撃: パス重視</option>
          <option value="run_heavy" ${team.coach.offStyle==='run_heavy'?'selected':''}>攻撃: ラン重視</option>
        </select>
        <button class="btn btn-green btn-sm" id="ed-save-team">チーム保存</button>
      </div>
      <div class="small-hint" id="ed-hc-desc" style="color:#38bdf8;">${getHcTraitObj(team.coach.trait).desc}</div>
    </div>

    <div class="section-card">
      <div class="section-title"><span>🃏 25人ロースター（タップでカード表示・編集）</span></div>
      <div class="roster-filter-row" id="roster-filter-row">
        <button class="cat-pill ${rosterFilter==='all'?'active':''}" data-rf="all">全体(${team.roster.length})</button>
        <button class="cat-pill ${rosterFilter==='off'?'active':''}" data-rf="off">🏈 攻撃</button>
        <button class="cat-pill ${rosterFilter==='def'?'active':''}" data-rf="def">🛡️ 守備</button>
        <button class="cat-pill ${rosterFilter==='st'?'active':''}" data-rf="st">🦶 ST</button>
        <button class="cat-pill ${rosterFilter==='elite'?'active':''}" data-rf="elite">👑 上位グレード</button>
      </div>
      ${rosterHtml}
    </div>
  `;

  el.querySelector('#ed-team-sel').onchange = (e) => { editTeamId = e.target.value; renderLeagueView(); };
  const unlockBtn = el.querySelector('#btn-comm-unlock');
  if (unlockBtn) unlockBtn.onclick = () => requestCommissionerUnlock(() => renderLeagueView());
  el.querySelectorAll('[data-rf]').forEach(b => {
    b.onclick = () => { rosterFilter = b.dataset.rf; renderLeagueView(); };
  });
  const updateLiveLogo = () => {
    const tmp = {
      color1: el.querySelector('#ed-c1').value,
      color2: el.querySelector('#ed-c2').value,
      emblem: el.querySelector('#ed-emblem').value,
      abbr: (el.querySelector('#ed-abbr').value.trim().toUpperCase() || team.abbr).slice(0,3)
    };
    el.querySelector('#ed-logo-live').innerHTML = createTeamLogoSVG(tmp, 38) + createHelmetSVG(tmp, 42, 'right');
  };
  ['#ed-emblem','#ed-c1','#ed-c2','#ed-abbr'].forEach(sel => el.querySelector(sel).addEventListener('input', updateLiveLogo));
  el.querySelector('#ed-hc-trait').addEventListener('change', (e) => {
    el.querySelector('#ed-hc-desc').textContent = getHcTraitObj(e.target.value).desc;
  });
  el.querySelector('#ed-save-team').onclick = () => {
    team.city = el.querySelector('#ed-city').value.trim() || team.city;
    team.name = el.querySelector('#ed-name').value.trim() || team.name;
    team.abbr = (el.querySelector('#ed-abbr').value.trim().toUpperCase() || team.abbr).slice(0,3);
    team.stadium = el.querySelector('#ed-stadium').value.trim() || team.stadium;
    team.emblem = el.querySelector('#ed-emblem').value;
    const curSpec = getStadiumSpec(team);
    curSpec.roof = el.querySelector('#ed-roof').value;
    curSpec.turf = el.querySelector('#ed-turf').value;
    curSpec.board = el.querySelector('#ed-board').value;
    team.stadiumSpec = curSpec;
    team.turf = curSpec.turf;
    team.scenery = el.querySelector('#ed-scenery').value;
    team.climate = el.querySelector('#ed-climate').value;
    team.isDome = curSpec.roof === 'dome';
    team.color1 = el.querySelector('#ed-c1').value;
    team.color2 = el.querySelector('#ed-c2').value;
    team.homeColors = { main: team.color1, sub: team.color2 };
    team.awayColors = { main: el.querySelector('#ed-ac1').value, sub: el.querySelector('#ed-ac2').value };
    team.endzoneColor = el.querySelector('#ed-ez').value;
    resolveMatchKitColors(getTeam(matchKitState.homeId || appState.userTeamId), getTeam((matchKitState.homeId || appState.userTeamId) === appState.userTeamId ? appState.oppTeamId : appState.userTeamId));
    team.coach.name = el.querySelector('#ed-coach').value.trim() || team.coach.name;
    team.coach.trait = el.querySelector('#ed-hc-trait').value;
    team.coach.offStyle = el.querySelector('#ed-off-st').value;
    matchHTA = calcMatchHTA(getTeam(appState.userTeamId), getTeam(appState.oppTeamId), weather);
    saveState(); updateScoreboardUI(); renderGame(); renderLeagueView();
    alert('チーム・スタジアム・HC特性を保存しました！');
  };
  el.querySelectorAll('[data-open-card]').forEach(row => {
    row.onclick = () => openPlayerCardModal(team, Number(row.dataset.openCard), false);
  });
}

// トレーディングカード風 選手カードモーダル（5段階グレードデザイン・特殊能力5種・成長曲線・10種性格）
function closePlayerModalAndResume() {
  document.getElementById('modal-overlay').classList.remove('open');
  if (simPausedForModal) {
    simPausedForModal = false;
    if (isSimulating && !playFinished) {
      lastTs = performance.now();
      animId = requestAnimationFrame(simLoop);
    }
  }
}

function openPlayerCardModal(team, idx, editMode = false, cardTab = 'profile') {
  const p = normalizePlayer(team.roster[idx], idx);
  const overlay = document.getElementById('modal-overlay');
  const body = document.getElementById('modal-body');

  const gr = p.grade || calcGrade(p.ovr, p.specials);
  const grIcon = { Legend:'👑', Superstar:'⭐', Pro:'💎', Average:'🛡️', Backup:'🔩' }[gr] || '';
  const barCol = (v) => v >= 85 ? '#facc15' : (v >= 75 ? '#22c55e' : (v >= 62 ? '#38bdf8' : '#94a3b8'));
  const gcObj = getGrowthCurveObj(p.growthCurve);
  const persObj = getPersonalityObj(p.personality);

  if (!editMode) {
    const heroBg = gr === 'Legend'
      ? `linear-gradient(135deg, #1e1b4b 0%, ${team.color1} 52%, #78350f 100%)`
      : (gr === 'Superstar'
        ? `linear-gradient(135deg, ${team.color1} 0%, #92400e 100%)`
        : (gr === 'Pro'
          ? `linear-gradient(135deg, ${team.color1} 0%, #0f4c5c 100%)`
          : `linear-gradient(135deg, ${team.color1} 0%, #0f172a 100%)`));

    const specHtml = SPECIAL_DEFS.map(sd => {
      const val = (p.specials && p.specials[sd.key]) || 65;
      return `<div class="spec-cell" title="${sd.desc}">
        <div class="spec-lbl">${sd.label}</div>
        <div class="spec-val">${renderRankBadge(val)}</div>
      </div>`;
    }).join('');

    const statsHtml = STAT_DEFS.map(sd => {
      const val = p.stats[sd.key] || 60;
      return `
        <div class="stat-row">
          <div class="stat-head">
            <span style="color:#cbd5e1;">${sd.label}</span>
            <span>${renderRankBadge(val)}</span>
          </div>
          <div class="stat-bar-bg"><div class="stat-bar-fill" style="width:${val}%;background:${barCol(val)};"></div></div>
        </div>
      `;
    }).join('');

    const goodNames = persObj.good.map(id => getPersonalityObj(id).label.split(' ')[1] || id).join('・');
    const badNames  = persObj.bad.map(id => getPersonalityObj(id).label.split(' ')[1] || id).join('・');

    body.innerHTML = `
      <div class="pcard-frame grade-${gr}">
        <div class="pcard-inner">
          <div class="pcard-hero" style="background:${heroBg};">
            <div class="pcard-ovr-box">
              <div class="pcard-ovr-num" style="color:${getRankColor(p.ovr)};">${valToRank(p.ovr)}</div>
              <div class="pcard-ovr-pos">${p.pos}</div>
              <span class="grade-pill g-${gr}" style="margin-top:3px;">${grIcon} ${gr}</span>
            </div>
            <div class="pcard-portrait">${
              (gr === 'Legend' || gr === 'Superstar' || p.isFranchise || (typeof getReturnSpecialistTraits === 'function' && getReturnSpecialistTraits(p).isRS))
                ? AssetManager.renderImgOrFallback(AssetManager.getPlayerCardArtKey(p.pos, p), createPlayerAvatarSVG(p, team.color1, 96), 'art-img-cover', p.name)
                : createPlayerAvatarSVG(p, team.color1, 96)
            }</div>
            <div class="pcard-head-info">
              <div class="pcard-name">${p.flag || '🇺🇸'} #${p.num} ${p.name} ${p.isFranchise ? renderFranchiseBadge() : ''}${typeof renderReturnTraitBadges === 'function' ? renderReturnTraitBadges(p) : ''}</div>
              <div class="pcard-teamline">${createHelmetSVG(team, 28, 'right')}${createTeamLogoSVG(team, 22)}<span>${team.flag || '🇺🇸'} ${team.city} ${team.name}</span></div>
              <div class="small-hint" style="color:#7dd3fc;">出身: ${p.flag || '🇺🇸'} ${p.country || 'USA'} (${(REGION_STAT_PROFILES[p.region]||REGION_STAT_PROFILES.NA).label})</div>
              <div class="small-hint" style="color:#e2e8f0;">性格: ${persObj.label}</div>
              <div class="small-hint" style="color:#fde047;">成長: ${gcObj.label} ${p.injuredWeeks > 0 ? `<span class="inj-tag">🏥残${p.injuredWeeks}週</span>` : ''}</div>
            </div>
          </div>

          <div class="spec-box">${specHtml}</div>

          <div class="pcard-bio-grid">
            <div class="bio-cell"><div class="bio-lbl">年齢</div><div class="bio-val">${p.age}歳</div></div>
            <div class="bio-cell"><div class="bio-lbl">ドラフト順位</div><div class="bio-val">${p.draft}</div></div>
            <div class="bio-cell"><div class="bio-lbl">身長</div><div class="bio-val">${p.heightCm}cm (${cmToFeetInch(p.heightCm)})</div></div>
            <div class="bio-cell"><div class="bio-lbl">体重</div><div class="bio-val">${p.weightKg}kg (${kgToLbs(p.weightKg)}lb)</div></div>
            <div class="bio-cell"><div class="bio-lbl">出身地</div><div class="bio-val">${p.hometown}</div></div>
            <div class="bio-cell"><div class="bio-lbl">年俸 (サラリー)</div><div class="bio-val" style="color:#fde047;">$${(p.salary || calcPlayerSalary(p)).toFixed(1)}M</div></div>
          </div>
          <div class="wres-grid" style="padding:0 10px 6px;background:#0a101d;">
            ${WEATHER_RES_DEFS.map(wd => `<div class="wres-cell"><div class="wres-lbl">${wd.ico}${wd.label}</div><div class="wres-val">${renderRankBadge((p.weatherRes && p.weatherRes[wd.key]) || 68)}</div></div>`).join('')}
          </div>

          <div style="padding:5px 10px;background:#0a101d;border-bottom:1px solid #1f2d45;font-size:0.79rem;color:#cbd5e1;">
            <div><b style="color:#4ade80;">好相性:</b> ${goodNames} / <b style="color:#f87171;">衝突注意:</b> ${badNames}</div>
          </div>

          <div class="modal-tab-bar" style="margin:8px 10px 4px;">
            <button class="modal-tab-btn ${cardTab==='profile'?'active':''}" data-pctab="profile">📊 能力・プロフィール</button>
            <button class="modal-tab-btn ${cardTab==='season'?'active':''}" data-pctab="season">📅 今季(年間)成績</button>
            <button class="modal-tab-btn ${cardTab==='career'?'active':''}" data-pctab="career">🏆 通算成績</button>
          </div>
          ${(() => {
            if (cardTab === 'profile') {
              return `<div class="pcard-stats-grid">${statsHtml}</div>`;
            }
            const sdNow = appState.seasonData || {};
            const stRec = cardTab === 'season'
              ? ((sdNow.playerStats && sdNow.playerStats[p.id]) || {})
              : ((sdNow.careerPlayerStats && sdNow.careerPlayerStats[p.id]) || (sdNow.playerStats && sdNow.playerStats[p.id]) || {});
            const passA = stRec.passAtt || 0, passC = stRec.passComp || 0;
            const passY = Math.round(stRec.passYds || 0), passTD = stRec.passTD || 0, ints = stRec.ints || 0;
            const qbRt  = calcQbPasserRating(passC, passA, passY, passTD, ints);
            const rushY = Math.round(stRec.rushYds || 0), rushTD = stRec.rushTD || 0;
            const recY  = Math.round(stRec.recYds  || 0), recTD  = stRec.recTD  || 0;
            const tkl   = stRec.tackles || 0, sck = stRec.sacks || 0, dInt = stRec.defInts || 0;
            const ff    = stRec.fumbleForce || 0, fr = stRec.fumbleRec || 0;
            const retY  = Math.round(stRec.retYds || 0), retA = stRec.retAtt || 0, retT = stRec.retTD || 0;
            const fgA = stRec.fgAtt || 0, fgM = stRec.fgMade || 0, fgL = stRec.fgLong || 0;
            const patA = stRec.patAtt || 0, patM = stRec.patMade || 0;
            const pA = stRec.puntAtt || 0, pAvg = pA ? (stRec.puntYds / pA).toFixed(1) : '0.0', pNet = pA ? ((stRec.puntNetYds || 0) / pA).toFixed(1) : '0.0';
            const pIn20 = stRec.puntIn20 || 0, pIn20Pct = pA ? Math.round((pIn20 / pA) * 100) : 0, pIn10 = stRec.puntIn10 || 0;
            const koA = stRec.koAtt || 0, koAvg = koA ? (stRec.koYds / koA).toFixed(1) : '0.0';
            const koLzPct = koA ? Math.round(((stRec.koLz || 0) / koA) * 100) : 0;
            const koO20Pct = koA ? Math.round(((stRec.koO20 || 0) / koA) * 100) : 0;
            const koOppSt = koA ? ((stRec.koOppStartSum || 0) / koA).toFixed(1) : '—';
            const showKickBoxes = (p.pos === 'K' || p.pos === 'P' || fgA > 0 || patA > 0 || pA > 0 || koA > 0);
            const badgeLbl = cardTab === 'season' ? `${sdNow.year || 2026}年 シーズン成績` : 'キャリア通算成績（累計）';
            return `<div style="padding:8px 11px 12px;background:#0e1626;">
              <div class="small-hint" style="color:var(--gold);font-weight:900;margin-bottom:6px;">${badgeLbl}</div>
              <div class="pb-record-grid">
                <div class="pb-rec-box"><div class="pb-rec-lbl">パス獲得</div><div class="pb-rec-val" style="color:#38bdf8;">${passY}YD</div></div>
                <div class="pb-rec-box"><div class="pb-rec-lbl">🎯 QBレイティング / 成功率</div><div class="pb-rec-val" style="color:#38bdf8;">${qbRt.toFixed(1)} <span style="font-size:0.70rem;color:#cbd5e1;">(${passA?Math.round(passC/passA*100):0}% • ${passTD}TD/${ints}INT)</span></div></div>
                <div class="pb-rec-box"><div class="pb-rec-lbl">ラン獲得/TD</div><div class="pb-rec-val" style="color:#4ade80;">${rushY}YD (${rushTD}TD)</div></div>
                <div class="pb-rec-box"><div class="pb-rec-lbl">捕球獲得/TD</div><div class="pb-rec-val" style="color:#fde047;">${recY}YD (${recTD}TD)</div></div>
                <div class="pb-rec-box"><div class="pb-rec-lbl">リターン獲得</div><div class="pb-rec-val" style="color:#fb923c;">${retY}YD (${retA}回/${retT}TD)</div></div>
                <div class="pb-rec-box"><div class="pb-rec-lbl">TKL / SCK / INT / FF・FR</div><div class="pb-rec-val" style="color:#c084fc;font-size:0.78rem;">${tkl}/${sck}/${dInt} • ${ff}FF/${fr}FR</div></div>
                ${showKickBoxes ? `
                  <div class="pb-rec-box"><div class="pb-rec-lbl">FG / PAT</div><div class="pb-rec-val" style="color:#4ade80;font-size:0.78rem;">FG ${fgM}/${fgA}(${fgA?Math.round(fgM/fgA*100):0}%)${fgL?` 最長${fgL}Y`:''}<br>PAT ${patM}/${patA}</div></div>
                  <div class="pb-rec-box"><div class="pb-rec-lbl">パント (IN20%)</div><div class="pb-rec-val" style="color:#38bdf8;font-size:0.78rem;">${pA}回 ${pAvg}/Net${pNet}Y<br>IN20:${pIn20}(${pIn20Pct}%) IN10:${pIn10}</div></div>
                  <div class="pb-rec-box" style="grid-column:span 2;"><div class="pb-rec-lbl">キックオフ (ダイナミック指標)</div><div class="pb-rec-val" style="color:#fde047;font-size:0.78rem;">${koA}回 平均${koAvg}Y • LZ着地:${koLzPct}% • O20抑止:${koO20Pct}% • 相手平均開始:${koOppSt}Y</div></div>
                ` : ''}
              </div>
              ${cardTab === 'career' && typeof buildPlayerCareerChartsHTML === 'function' ? buildPlayerCareerChartsHTML(p, sdNow) : ''}
            </div>`;
          })()}
        </div>
      </div>

      <div class="row-flex" style="justify-content:space-between;">
        ${isStatEditLocked()
          ? `<button class="btn" id="pc-to-edit-locked" style="flex:1;background:#475569;color:#cbd5e1;">🔒 ゲーム開始後は能力変更ロック中（タップで解除手順）</button>`
          : `<button class="btn btn-blue" id="pc-to-edit" style="flex:1;">✏️ 能力・特殊5種・性格・成長を編集</button>`
        }
        <button class="btn" id="pc-close">閉じる</button>
      </div>
    `;
    overlay.classList.add('open');
    body.querySelectorAll('[data-pctab]').forEach(tb => {
      tb.onclick = () => openPlayerCardModal(team, idx, false, tb.dataset.pctab);
    });
    body.querySelector('#pc-close').onclick = closePlayerModalAndResume;
    const editBtn = body.querySelector('#pc-to-edit');
    if (editBtn) editBtn.onclick = () => openPlayerCardModal(team, idx, true);
    const lockedBtn = body.querySelector('#pc-to-edit-locked');
    if (lockedBtn) lockedBtn.onclick = () => requestCommissionerUnlock(() => openPlayerCardModal(team, idx, true));
    return;
  }

  if (isStatEditLocked()) { openPlayerCardModal(team, idx, false); return; }
  // 編集モード
  const ap = p.appearance;
  const slidersHtml = STAT_DEFS.map(sd => {
    const v = p.stats[sd.key] || 65;
    return `
      <label class="small-hint" style="display:flex;flex-direction:column;">
        <span>${sd.label} (${sd.short}): <b id="ev_${sd.key}" style="color:#fff;">${v}</b></span>
        <input type="range" min="40" max="99" value="${v}" id="es_${sd.key}" style="width:100%;">
      </label>
    `;
  }).join('');

  const specSlidersHtml = SPECIAL_DEFS.map(sd => {
    const v = (p.specials && p.specials[sd.key]) || 65;
    return `
      <label class="small-hint" style="display:flex;flex-direction:column;">
        <span>${sd.label}: <b id="spv_${sd.key}" style="color:#fde047;">${v}</b></span>
        <input type="range" min="40" max="99" value="${v}" id="sps_${sd.key}" style="width:100%;">
      </label>
    `;
  }).join('');

  body.innerHTML = `
    <div class="section-title">
      <span>✏️ 選手カード編集 (${p.pos})</span>
      <button class="btn btn-sm" id="pe-back">カード表示へ</button>
    </div>
    <div style="display:flex;gap:10px;align-items:center;margin-bottom:8px;">
      <div id="pe-av" style="width:74px;height:74px;border-radius:10px;overflow:hidden;border:2px solid var(--gold);flex-shrink:0;">
        ${createPlayerAvatarSVG(p, team.color1, 74)}
      </div>
      <div style="flex:1;display:flex;flex-direction:column;gap:5px;">
        <input id="pe-name" class="input-dark" value="${p.name}" placeholder="選手名">
        <div class="row-flex">
          <input id="pe-num" type="number" min="1" max="99" class="input-dark" style="width:58px;" value="${p.num}" title="背番号">
          <input id="pe-age" type="number" min="18" max="45" class="input-dark" style="width:58px;" value="${p.age}" title="年齢">
          <span class="ovr-pill" id="pe-ovr">OVR ${p.ovr} (${gr})</span>
        </div>
      </div>
    </div>

    <div style="display:grid;grid-template-columns:1fr 1fr;gap:5px;margin-bottom:8px;">
      <select id="pe-pers" class="input-dark">
        ${PERSONALITIES.map(pr => `<option value="${pr.id}" ${p.personality===pr.id?'selected':''}>${pr.label}</option>`).join('')}
      </select>
      <select id="pe-growth" class="input-dark">
        ${GROWTH_CURVES.map(g => `<option value="${g.id}" ${p.growthCurve===g.id?'selected':''}>成長: ${g.label}</option>`).join('')}
      </select>
      <input id="pe-draft" class="input-dark" value="${p.draft}" placeholder="ドラフト順位">
      <input id="pe-home" class="input-dark" value="${p.hometown}" placeholder="出身地">
      <input id="pe-ht" type="number" min="160" max="215" class="input-dark" value="${p.heightCm}" placeholder="身長(cm)">
      <input id="pe-wt" type="number" min="70" max="175" class="input-dark" value="${p.weightKg}" placeholder="体重(kg)">
    </div>

    <div style="display:grid;grid-template-columns:1fr 1fr;gap:5px;margin-bottom:8px;">
      <select id="ap-skin" class="input-dark">
        <option value="fair" ${ap.skin==='fair'?'selected':''}>肌: 色白</option>
        <option value="light" ${ap.skin==='light'?'selected':''}>肌: 明るめ</option>
        <option value="medium" ${ap.skin==='medium'?'selected':''}>肌: 標準</option>
        <option value="tan" ${ap.skin==='tan'?'selected':''}>肌: 小麦色</option>
        <option value="deep" ${ap.skin==='deep'?'selected':''}>肌: 褐色</option>
      </select>
      <select id="ap-build" class="input-dark">
        <option value="slim" ${ap.build==='slim'?'selected':''}>体格: スリム</option>
        <option value="standard" ${ap.build==='standard'?'selected':''}>体格: 標準</option>
        <option value="heavy" ${ap.build==='heavy'?'selected':''}>体格: 巨漢</option>
      </select>
      <select id="ap-hair" class="input-dark">
        <option value="short" ${ap.hairStyle==='short'?'selected':''}>髪型: ショート</option>
        <option value="buzz" ${ap.hairStyle==='buzz'?'selected':''}>髪型: ボウズ</option>
        <option value="afro" ${ap.hairStyle==='afro'?'selected':''}>髪型: アフロ</option>
        <option value="long" ${ap.hairStyle==='long'?'selected':''}>髪型: ロング</option>
        <option value="mohawk" ${ap.hairStyle==='mohawk'?'selected':''}>髪型: モヒカン</option>
        <option value="bald" ${ap.hairStyle==='bald'?'selected':''}>髪型: スキン</option>
      </select>
      <select id="ap-hcol" class="input-dark">
        <option value="black" ${ap.hairColor==='black'?'selected':''}>髪色: 黒</option>
        <option value="brown" ${ap.hairColor==='brown'?'selected':''}>髪色: 茶</option>
        <option value="blonde" ${ap.hairColor==='blonde'?'selected':''}>髪色: 金</option>
        <option value="red" ${ap.hairColor==='red'?'selected':''}>髪色: 赤茶</option>
        <option value="gray" ${ap.hairColor==='gray'?'selected':''}>髪色: 銀</option>
        <option value="white" ${ap.hairColor==='white'?'selected':''}>髪色: 白</option>
        <option value="yellow" ${ap.hairColor==='yellow'?'selected':''}>髪色: 黄</option>
        <option value="lime" ${ap.hairColor==='lime'?'selected':''}>髪色: 黄緑</option>
      </select>
      <select id="ap-beard" class="input-dark" style="grid-column:1/-1;">
        <option value="none" ${ap.beard==='none'?'selected':''}>ヒゲ: なし</option>
        <option value="stubble" ${ap.beard==='stubble'?'selected':''}>ヒゲ: 無精ヒゲ</option>
        <option value="mustache" ${ap.beard==='mustache'?'selected':''}>ヒゲ: 口ヒゲ</option>
        <option value="goatee" ${ap.beard==='goatee'?'selected':''}>ヒゲ: あごヒゲ</option>
        <option value="full" ${ap.beard==='full'?'selected':''}>ヒゲ: フルビアード</option>
      </select>
    </div>

    <div style="font-size:0.86rem;font-weight:800;color:var(--gold);margin-bottom:4px;">✨ 特殊能力5種</div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:5px 10px;margin-bottom:8px;">
      ${specSlidersHtml}
    </div>

    <div style="font-size:0.86rem;font-weight:800;color:var(--cyan);margin-bottom:4px;">📊 基本能力10種</div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px 10px;margin-bottom:10px;">
      ${slidersHtml}
    </div>

    <button class="btn btn-green" id="pe-save" style="width:100%;">保存してカードを見る</button>
  `;
  overlay.classList.add('open');

  const refreshAv = () => {
    const tmp = {
      num: Number(body.querySelector('#pe-num').value) || p.num,
      appearance: {
        skin: body.querySelector('#ap-skin').value,
        build: body.querySelector('#ap-build').value,
        hairStyle: body.querySelector('#ap-hair').value,
        hairColor: body.querySelector('#ap-hcol').value,
        beard: body.querySelector('#ap-beard').value
      }
    };
    body.querySelector('#pe-av').innerHTML = createPlayerAvatarSVG(tmp, team.color1, 74);
  };
  ['#ap-skin','#ap-build','#ap-hair','#ap-hcol','#ap-beard','#pe-num'].forEach(sel => {
    body.querySelector(sel).addEventListener('input', refreshAv);
  });

  const refreshOvrLabel = () => {
    const tmpS = {}, tmpSp = {};
    STAT_DEFS.forEach(x => {
      const val = Number(body.querySelector(`#es_${x.key}`).value);
      tmpS[x.key] = val;
      body.querySelector(`#ev_${x.key}`).textContent = val;
    });
    SPECIAL_DEFS.forEach(x => {
      const val = Number(body.querySelector(`#sps_${x.key}`).value);
      tmpSp[x.key] = val;
      body.querySelector(`#spv_${x.key}`).textContent = val;
    });
    const o = calcOvr(p.pos, tmpS);
    body.querySelector('#pe-ovr').textContent = `OVR ${o} (${calcGrade(o, tmpSp)})`;
  };
  STAT_DEFS.forEach(sd => body.querySelector(`#es_${sd.key}`).addEventListener('input', refreshOvrLabel));
  SPECIAL_DEFS.forEach(sd => body.querySelector(`#sps_${sd.key}`).addEventListener('input', refreshOvrLabel));

  body.querySelector('#pe-back').onclick = () => openPlayerCardModal(team, idx, false);
  body.querySelector('#pe-save').onclick = () => {
    p.name = body.querySelector('#pe-name').value.trim() || p.name;
    p.num = Math.min(99, Math.max(1, Number(body.querySelector('#pe-num').value) || p.num));
    p.age = Math.min(45, Math.max(18, Number(body.querySelector('#pe-age').value) || p.age));
    p.personality = body.querySelector('#pe-pers').value;
    p.growthCurve = body.querySelector('#pe-growth').value;
    p.draft = body.querySelector('#pe-draft').value.trim() || p.draft;
    p.hometown = body.querySelector('#pe-home').value.trim() || p.hometown;
    p.heightCm = Math.min(215, Math.max(160, Number(body.querySelector('#pe-ht').value) || p.heightCm));
    p.weightKg = Math.min(175, Math.max(70, Number(body.querySelector('#pe-wt').value) || p.weightKg));
    p.appearance = {
      skin: body.querySelector('#ap-skin').value,
      build: body.querySelector('#ap-build').value,
      hairStyle: body.querySelector('#ap-hair').value,
      hairColor: body.querySelector('#ap-hcol').value,
      beard: body.querySelector('#ap-beard').value
    };
    STAT_DEFS.forEach(sd => { p.stats[sd.key] = Number(body.querySelector(`#es_${sd.key}`).value); });
    if (!p.specials) p.specials = {};
    SPECIAL_DEFS.forEach(sd => { p.specials[sd.key] = Number(body.querySelector(`#sps_${sd.key}`).value); });
    p.ovr = calcOvr(p.pos, p.stats);
    p.grade = calcGrade(p.ovr, p.specials);
    saveState(); renderLeagueView();
    openPlayerCardModal(team, idx, false);
  };
}

// =========================================================================
// v60: 25人ロースター上限時の「新規契約 vs 放出候補」左右比較カード選択モーダル
// =========================================================================
function buildMiniPlayerCompareCardHTML(p, teamCol, badgeTxt, boxCls) {
  if (!p) return '<div class="cut-card-box">選手を選択してください</div>';
  const g = p.grade || calcGrade(p.ovr, p.specials);
  const gcObj = getGrowthCurveObj(p.growthCurve);
  const persObj = getPersonalityObj(p.personality);
  const st = p.stats || {};
  const sal = Number(p.salary || calcPlayerSalary(p) || 1.0);
  const topKeys = ['spd','agi','pwr','thp','tha','cth','blk','tak','iq'].filter(k => typeof st[k] === 'number').slice(0, 6);
  return `
    <div class="cut-card-box ${boxCls}">
      <div style="font-size:0.70rem;font-weight:900;color:${boxCls==='incoming'?'#4ade80':'#f87171'};">${badgeTxt}</div>
      <div style="display:flex;align-items:center;gap:6px;">
        <div style="width:42px;height:42px;border-radius:7px;overflow:hidden;border:1.5px solid ${boxCls==='incoming'?'#22c55e':'#ef4444'};flex-shrink:0;">
          ${createPlayerAvatarSVG(p, teamCol || '#2563eb', 42)}
        </div>
        <div style="min-width:0;flex:1;">
          <div style="font-weight:900;font-size:0.84rem;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
            <span class="pos-pill">${p.pos}</span> ${p.name}
          </div>
          <div style="font-size:0.73rem;color:#fde047;">評価 ${renderRankBadge(p.ovr)} <span class="grade-pill g-${g}">${g}</span></div>
        </div>
      </div>
      <div style="font-size:0.72rem;color:#cbd5e1;">
        ${p.age}歳 • 年俸 <b>$${sal.toFixed(1)}M</b> ${p.isFranchise ? renderFranchiseBadge() : ''} ${p.injuredWeeks > 0 ? `<span class="inj-tag">🏥残${p.injuredWeeks}週</span>` : ''}
      </div>
      <div style="font-size:0.70rem;color:#94a3b8;">${gcObj.label} / ${persObj.label}</div>
      <div class="cut-stat-mini">
        ${topKeys.map(k => `<div><span style="color:#94a3b8;">${k.toUpperCase()}</span><br><b style="color:#fff;">${valToRank(st[k])}</b></div>`).join('')}
      </div>
    </div>
  `;
}

function openRosterCutComparisonModal(team, incomingPlayer, contextLabel, onConfirmCut) {
  const overlay = document.getElementById('modal-overlay');
  const mBody = document.getElementById('modal-body');
  if (!overlay || !mBody || !team || !incomingPlayer) return;

  const candidates = [...team.roster].sort((a, b) =>
    (a.pos === incomingPlayer.pos ? -1 : 1) - (b.pos === incomingPlayer.pos ? -1 : 1) || (a.ovr - b.ovr)
  );
  let selectedCutId = candidates[0] ? candidates[0].id : null;

  const drawModal = () => {
    const selCut = team.roster.find(x => x.id === selectedCutId) || candidates[0];
    mBody.innerHTML = `
      <div class="section-title" style="margin-bottom:4px;">
        <span>⚠️ ${contextLabel}</span>
        <span class="ovr-pill" style="background:#7f1d1d;color:#fecaca;">現在 ${team.roster.length}/26人</span>
      </div>
      <div class="small-hint" style="color:#fde047;margin-bottom:7px;">
        ロースター枠が上限(26人)のため、新規契約と同時に放出する自軍選手を1名比較選択してください。
      </div>
      <div class="cut-compare-grid">
        ${buildMiniPlayerCompareCardHTML(incomingPlayer, '#16a34a', '✨ 新規獲得予定', 'incoming')}
        ${buildMiniPlayerCompareCardHTML(selCut, team.color1, '📤 放出候補 (選択中)', 'outgoing')}
      </div>
      ${selCut && selCut.isFranchise ? `<div style="background:rgba(239,68,68,0.2);border:1px solid #ef4444;border-radius:7px;padding:5px 8px;margin-bottom:6px;font-size:0.76rem;color:#fecaca;font-weight:800;">⚠️ 注意: 選択中の #${selCut.num} ${selCut.name} は 👑フランチャイズ選手 です！</div>` : ''}
      <div class="small-hint" style="margin-bottom:4px;font-weight:800;color:#cbd5e1;">放出候補を選択（同ポジション・低OVR順／全${candidates.length}名）:</div>
      <div style="max-height:34dvh;overflow-y:auto;margin-bottom:8px;">
        ${candidates.map(cp => `
          <div class="cut-cand-row ${cp.id === selectedCutId ? 'selected' : ''}" data-pick-cut="${cp.id}">
            <span class="pos-pill">${cp.pos}</span>
            <div style="flex:1;min-width:0;">
              <div style="font-weight:800;font-size:0.83rem;color:#fff;">#${cp.num} ${cp.name} ${cp.isFranchise ? renderFranchiseBadge() : ''} ${cp.injuredWeeks>0?`<span class="inj-tag">🏥残${cp.injuredWeeks}週</span>`:''}</div>
              <div class="small-hint" style="font-size:0.72rem;">評価 ${valToRank(cp.ovr)} • ${cp.age}歳 • 年俸$${(cp.salary||0).toFixed(1)}M${cp.pos===incomingPlayer.pos?' • <b style="color:#fde047;">同ポジ</b>':''}</div>
            </div>
            <span style="font-size:0.74rem;font-weight:900;color:${cp.id===selectedCutId?'#f87171':'#64748b'};">${cp.id===selectedCutId?'選択中':'比較'}</span>
          </div>
        `).join('')}
      </div>
      <div class="row-flex">
        <button class="btn" id="cut-cmp-cancel" style="flex:0.8;background:#334155;">キャンセル</button>
        <button class="btn btn-red" id="cut-cmp-confirm" style="flex:1.4;">📤 #${selCut ? selCut.num : ''} ${selCut ? selCut.name : ''} を放出して契約確定</button>
      </div>
    `;
    mBody.querySelectorAll('[data-pick-cut]').forEach(row => {
      row.onclick = () => { selectedCutId = row.dataset.pickCut; drawModal(); };
    });
    mBody.querySelector('#cut-cmp-cancel').onclick = () => {
      overlay.classList.remove('open');
      overlay.style.zIndex = '';
    };
    mBody.querySelector('#cut-cmp-confirm').onclick = () => {
      if (!selCut) return;
      if (selCut.isFranchise && !confirm(`⚠️ チームの顔（👑 FRANCHISE）である #${selCut.num} ${selCut.name} を本当に放出しますか？`)) return;
      overlay.classList.remove('open');
      overlay.style.zIndex = '';
      if (typeof onConfirmCut === 'function') onConfirmCut(selCut.id);
    };
  };

  overlay.style.zIndex = '1060';
  overlay.classList.add('open');
  drawModal();
}

// =========================================================================
// v68: 超大物パッケージトレード限定制（3人以上関与・HC趣向×スカウト室Lv×専属秘書8人連動）
//     ＋ CPU他球団同士のメガトレード自動発生 ＆ オフシーズン全国ネット速報
// =========================================================================
const BLOCKBUSTER_TRADE_THEMES = {
  offense:  { id:'offense',  label:'🔥 攻撃の即戦力獲得',       posPref:['QB','WR','RB','TE','OL'], desc:'エースQB/WR/RBを中心に攻撃力を一気に引き上げる大型補強' },
  defense:  { id:'defense',  label:'🛡️ 守備の即戦力獲得',       posPref:['DL','LB','CB','S','DB'],  desc:'パスラッシャーやシャットダウンDBを軸に鉄壁守備を構築' },
  youth:    { id:'youth',    label:'🌱 チームの若返り再建',     posPref:['QB','WR','RB','DL','LB','CB','S'], desc:'高年俸ベテランを放出し、22〜24歳の有望若手を複数獲得' },
  winnow:   { id:'winnow',   label:'👑 ウインナウ大博打',       posPref:['QB','WR','DL','CB','RB'], desc:'複数選手を束ねてリーグ屈指のスーパースター1名を強奪' },
  balanced: { id:'balanced', label:'⚖️ 攻守再編＆キャップ最適化', posPref:['QB','WR','RB','OL','DL','LB','CB','S'], desc:'攻守のバランスを整えつつ総年俸の健全化を図る大型再編' }
};

function getHcTradeThemePlan(team) {
  const tr = (team && team.coach && team.coach.trait) || 'off_maestro';
  const map = {
    off_maestro:    ['offense', 'offense', 'winnow', 'balanced'],
    air_raid:       ['offense', 'offense', 'winnow', 'youth'],
    ground_pound:   ['offense', 'balanced', 'defense', 'winnow'],
    def_genius:     ['defense', 'defense', 'winnow', 'balanced'],
    developer:      ['youth', 'youth', 'balanced', 'offense'],
    gambler:        ['winnow', 'winnow', 'offense', 'defense'],
    clutch_master:  ['winnow', 'offense', 'defense', 'balanced'],
    disciplinarian: ['balanced', 'defense', 'youth', 'offense'],
    motivator:      ['balanced', 'offense', 'defense', 'winnow'],
    analyst:        ['balanced', 'youth', 'defense', 'offense'],
    vet_commander:  ['winnow', 'balanced', 'defense', 'offense'],
    players_coach:  ['balanced', 'youth', 'offense', 'defense']
  };
  return map[tr] || ['balanced', 'offense', 'defense', 'youth'];
}

function calcTradeAssetValue(p) {
  if (!p) return 0;
  const posW = { QB:1.22, WR:1.08, DL:1.08, CB:1.07, S:1.04, DB:1.06, OL:1.05, LB:1.03, RB:1.02, TE:1.00 };
  const ageMod = p.age <= 24 ? 4.5 : (p.age <= 26 ? 2.0 : (p.age >= 31 ? -4.0 : 0));
  const gcMod = p.growthCurve === 'early' ? 1.0 : (p.growthCurve === 'late' ? 2.0 : 0);
  return Number(((p.ovr || 70) * (posW[p.pos] || 1.0) + ageMod + gcMod).toFixed(1));
}


// =========================================================================
// v84: 2人以上の重症ケガ時「緊急FA（短期ワンポイント契約）」＆ 回復時の選択モーダル
// =========================================================================
function openEmergencyShortTermFaModal(uTeam) {
  const overlay = document.getElementById('modal-overlay');
  const body = document.getElementById('modal-body');
  if (!overlay || !body || !uTeam) return;

  const severeList = uTeam.roster.filter(p => isPlayerOut(p));
  if (severeList.length < 2) {
    alert('緊急FA（短期契約）は、重症離脱者（OUT）が2名以上発生している時に利用できます。');
    return;
  }
  const needPosSet = new Set(severeList.map(p => p.pos));
  if (!Array.isArray(appState.offseasonFA) || appState.offseasonFA.length < 8) {
    appState.offseasonFA = generateFreeAgentPool((appState.seasonData && appState.seasonData.year) || 2026);
  }
  const cands = [...appState.offseasonFA]
    .sort((a, b) => ((needPosSet.has(a.pos) ? -1 : 1) - (needPosSet.has(b.pos) ? -1 : 1)) || ((b.ovr || 70) - (a.ovr || 70)))
    .slice(0, 12);

  body.innerHTML = `
    <div class="section-title" style="margin-bottom:4px;">
      <span>🚨 緊急FA補強（短期ワンポイント契約）</span>
      <span class="ovr-pill" style="background:#991b1b;color:#fecaca;">重症OUT ${severeList.length}名</span>
    </div>
    <div class="small-hint" style="color:#fde047;margin-bottom:8px;line-height:1.45;">
      2名以上の重症離脱が発生中のため、26人枠を一時超過して<b>短期ワンポイントFA（年俸$1.2M）</b>を即座に補強できます。<br>
      負傷者が回復したタイミングで<b>「短期FAを即解雇」</b>か<b>「短期FAを残して自軍の別メンバーを放出」</b>かを選択できます。
    </div>
    <div style="max-height:46dvh;overflow-y:auto;margin-bottom:8px;">
      ${cands.map(fa => `
        <div class="cut-cand-row" style="align-items:center;">
          <span class="pos-pill">${fa.pos}</span>
          <div style="flex:1;min-width:0;">
            <div style="font-weight:900;font-size:0.84rem;color:#fff;">
              #${fa.num} ${fa.name} ${needPosSet.has(fa.pos) ? '<span class="mastery-badge" style="background:#dc2626;color:#fff;">離脱枠一致</span>' : ''}
            </div>
            <div class="small-hint" style="font-size:0.72rem;">評価 <b style="color:#fde047;">${valToRank(fa.ovr)}</b> • ${fa.age}歳 • 短期契約 $1.2M</div>
          </div>
          <button class="btn btn-sm btn-gold" data-sign-efa="${fa.id}">✍️ 短期契約</button>
        </div>
      `).join('')}
    </div>
    <button class="btn" id="efa-close-btn" style="width:100%;background:#334155;">閉じる</button>
  `;
  overlay.classList.add('open');
  body.querySelector('#efa-close-btn').onclick = () => overlay.classList.remove('open');
  body.querySelectorAll('[data-sign-efa]').forEach(btn => {
    btn.onclick = () => {
      const idx = appState.offseasonFA.findIndex(x => x.id === btn.dataset.signEfa);
      if (idx < 0) return;
      const signed = appState.offseasonFA.splice(idx, 1)[0];
      signed.isShortTermFa = true;
      signed.contractYears = 1;
      signed.salary = 1.2;
      signed.seasonFatigue = 0;
      uTeam.roster.push(signed);
      saveState();
      overlay.classList.remove('open');
      renderHubView();
      alert(`🚨 緊急FA補強完了！ ${signed.pos} #${signed.num} ${signed.name} と短期ワンポイント契約を結びました（現在 ${uTeam.roster.length}名）。`);
    };
  });
}

function openShortTermFaDecisionModal(uTeam) {
  const overlay = document.getElementById('modal-overlay');
  const body = document.getElementById('modal-body');
  if (!overlay || !body || !uTeam) return;
  const stFaList = uTeam.roster.filter(p => p.isShortTermFa);
  if (stFaList.length === 0) return;
  const stFa = stFaList[0];

  body.innerHTML = `
    <div class="section-title" style="margin-bottom:4px;">
      <span>🏥 ケガ回復 ＆ 短期契約FAの去就選択</span>
      <span class="ovr-pill" style="background:#b45309;color:#fff;">現在 ${uTeam.roster.length}/26人</span>
    </div>
    <div class="small-hint" style="color:#e2e8f0;margin-bottom:10px;line-height:1.5;">
      負傷していた主力メンバーが復帰しました！<br>
      緊急補強した短期契約ワンポイントFA <b style="color:#fde047;">${stFa.pos} #${stFa.num} ${stFa.name}（評価 ${valToRank(stFa.ovr)} / ${stFa.age}歳）</b> の扱いを選択してください。
    </div>
    <div style="display:flex;flex-direction:column;gap:8px;">
      <button class="btn btn-gold" id="stfa-release-temp">
        👋 短期FA（#${stFa.num} ${stFa.name}）を契約満了で即時解雇する
      </button>
      <button class="btn btn-blue" id="stfa-keep-cut-other">
        ✨ 短期FAを正式登録し、自軍の別メンバーを1名放出する
      </button>
    </div>
  `;
  overlay.classList.add('open');

  body.querySelector('#stfa-release-temp').onclick = () => {
    const idx = uTeam.roster.findIndex(p => p.id === stFa.id);
    if (idx >= 0) {
      const rem = uTeam.roster.splice(idx, 1)[0];
      rem.isShortTermFa = false;
      rem.contractYears = 0;
      if (Array.isArray(appState.offseasonFA)) appState.offseasonFA.unshift(rem);
    }
    if (appState.seasonData) appState.seasonData.pendingShortTermFaDecision = false;
    saveState();
    overlay.classList.remove('open');
    renderHubView();
  };

  body.querySelector('#stfa-keep-cut-other').onclick = () => {
    overlay.classList.remove('open');
    const tempIdx = uTeam.roster.findIndex(p => p.id === stFa.id);
    if (tempIdx < 0) return;
    const tempHolder = uTeam.roster.splice(tempIdx, 1)[0];
    openRosterCutComparisonModal(uTeam, tempHolder, '短期FA正式昇格・放出メンバー選択', (cutId) => {
      const cIdx = uTeam.roster.findIndex(p => p.id === cutId);
      if (cIdx >= 0) {
        const cutP = uTeam.roster.splice(cIdx, 1)[0];
        cutP.contractYears = 0;
        if (Array.isArray(appState.offseasonFA)) appState.offseasonFA.unshift(cutP);
      }
      tempHolder.isShortTermFa = false;
      uTeam.roster.push(tempHolder);
      if (appState.seasonData) appState.seasonData.pendingShortTermFaDecision = false;
      saveState();
      renderHubView();
    });
    const cancelBtn = document.getElementById('cut-cmp-cancel');
    if (cancelBtn) {
      const origCancel = cancelBtn.onclick;
      cancelBtn.onclick = () => {
        if (!uTeam.roster.some(p => p.id === tempHolder.id)) uTeam.roster.push(tempHolder);
        if (typeof origCancel === 'function') origCancel();
      };
    }
  };
}

function trimTeamRosterTo25Safe(team) {
  if (!team || !Array.isArray(team.roster)) return;
  while (team.roster.length > 26) {
    const cutCand = [...team.roster]
      .filter(p => !p.isFranchise && p.pos !== 'K' && p.pos !== 'P')
      .sort((a, b) => a.ovr - b.ovr)[0] || team.roster[team.roster.length - 1];
    const idx = team.roster.indexOf(cutCand);
    if (idx < 0) break;
    const removed = team.roster.splice(idx, 1)[0];
    removed.contractYears = 0;
    if (Array.isArray(appState.offseasonFA)) appState.offseasonFA.unshift(removed);
  }
}

function pushOffseasonTradeBreakingNews(teamA, teamB, aReceives, bReceives, themeLabel, isUserInvolved = false, beforeMeta = null) {
  const sd = appState.seasonData;
  if (!sd) return null;
  if (!Array.isArray(sd.mediaNewsLog)) sd.mediaNewsLog = [];
  const fmtList = (arr) => arr.map(p => `${p.pos} ${p.name}(${valToRank(p.ovr)}/${p.age}歳)`).join('・');
  const totalInvolved = aReceives.length + bReceives.length;
  const bA = (beforeMeta && beforeMeta.aOvr) ? beforeMeta.aOvr : getTeamOverall(teamA);
  const bB = (beforeMeta && beforeMeta.bOvr) ? beforeMeta.bOvr : getTeamOverall(teamB);
  const pA = (beforeMeta && typeof beforeMeta.aPay === 'number') ? beforeMeta.aPay : getTeamPayroll(teamA);
  const pB = (beforeMeta && typeof beforeMeta.bPay === 'number') ? beforeMeta.bPay : getTeamPayroll(teamB);

  const newsObj = {
    id: `NEWS_TRADE_${Date.now()}_${Math.floor(Math.random() * 9999)}`,
    week: `OFF ${sd.year || 2026}`,
    kind: 'national',
    scope: 'national',
    isOffseasonTrade: true,
    isUserInvolved: !!isUserInvolved,
    station: 'WORLD SPORTS NETWORK (WSN) — OFFSEASON SPECIAL',
    badge: '🚨 OFFSEASON BREAKING TRADE',
    headline: `【電撃メガトレード成立】${teamA.abbr} ⇄ ${teamB.abbr}（計${totalInvolved}名移動 / ${themeLabel}）`,
    body: `${teamA.abbr}が[${fmtList(aReceives)}]を獲得し、${teamB.abbr}へ[${fmtList(bReceives)}]を放出！リーグの勢力図を塗り替える超大物ディールが成立した！`,
    perks: isUserInvolved
      ? ['📺 全国ネット特集決定', '🔥 来季開幕モメンタム +2', '👥 来季開幕ホーム動員 +10%']
      : ['🌐 リーグ勢力図変動'],
    detail: {
      type: 'trade',
      themeLabel,
      teamA: buildTeamContextSnapshot(teamA, bA, pA),
      teamB: buildTeamContextSnapshot(teamB, bB, pB),
      aReceives: aReceives.map(p => buildPlayerCareerHistorySnapshot(p, teamA.id)),
      bReceives: bReceives.map(p => buildPlayerCareerHistorySnapshot(p, teamB.id))
    }
  };
  sd.mediaNewsLog.unshift(newsObj);
  if (sd.mediaNewsLog.length > 28) sd.mediaNewsLog.length = 28;
  if (isUserInvolved) {
    const topStar = [...aReceives].sort((a, b) => b.ovr - a.ovr)[0];
    sd.activeMediaBuff = {
      scope: 'national',
      label: '🚨 超大物トレード全国ネット特需',
      momBonus: 2,
      attBonusPct: 10,
      featuredPlayerId: topStar ? topStar.id : null,
      featuredPlayerName: topStar ? `${topStar.pos} #${topStar.num} ${topStar.name}` : null,
      statBonus: 4
    };
  }
  return newsObj;
}

// 毎年3〜4件、3人以上が絡む超大物パッケージトレード提案を生成（HC趣向 × スカウト室Lv × 秘書8人）
function generateOffseasonCpuTradeOffers() {
  const sd = appState.seasonData;
  const uTeam = getTeam(appState.userTeamId);
  if (!sd || !uTeam) return [];

  const scoutLv = getFacilityLevel(uTeam, 'scouting');
  const sec = (typeof getCurrentSecretary === 'function') ? getCurrentSecretary() : { id:'sec_1', name:'エレナ', icon:'📋' };
  const secProf = (typeof getSecretaryTradeProfile === 'function')
    ? getSecretaryTradeProfile(sec.id)
    : { rating:'○ バランス交渉', tier:'good', valBonus:1.5, extraOfferChance:0.35, prefThemes:['balanced'], pitchNote:'' };

  const hcObj = getHcTraitObj(uTeam.coach && uTeam.coach.trait);
  const hcThemes = getHcTradeThemePlan(uTeam);
  const extra4th = (scoutLv >= 3 || Math.random() < (0.30 + scoutLv * 0.14 + secProf.extraOfferChance * 0.45));
  const targetCount = extra4th ? 4 : 3; // 毎年3〜4件

  const otherTeams = appState.teams.filter(t => t.id !== uTeam.id);
  const usedTeams = new Set();
  const offers = [];

  const uTradableAll = uTeam.roster.filter(p => p.pos !== 'K' && p.pos !== 'P');
  if (uTradableAll.length < 3) { sd.offseasonTradeOffers = []; return []; }

  for (let i = 0; i < targetCount; i++) {
    const tCands = otherTeams.filter(t => !usedTeams.has(t.id));
    if (tCands.length === 0) break;
    const cpuTeam = tCands[Math.floor(Math.random() * tCands.length)];
    usedTeams.add(cpuTeam.id);

    // テーマ選択：最初の2〜3件はHC趣向を強く反映、最後の1件は秘書の得意テーマを優先ブレンド
    let themeId = hcThemes[i % hcThemes.length];
    if (i === targetCount - 1 && secProf.prefThemes && secProf.prefThemes.length > 0 && Math.random() < 0.65) {
      themeId = secProf.prefThemes[Math.floor(Math.random() * secProf.prefThemes.length)];
    }
    const theme = BLOCKBUSTER_TRADE_THEMES[themeId] || BLOCKBUSTER_TRADE_THEMES.balanced;

    const cPool = cpuTeam.roster.filter(p => p.pos !== 'K' && p.pos !== 'P');
    const uNonFr = uTradableAll.filter(p => !p.isFranchise);
    const uPool = uNonFr.length >= 3 ? uNonFr : uTradableAll;
    if (cPool.length < 3 || uPool.length < 3) continue;

    // パッケージ構成（必ず計3名以上: 2対1, 1対2, 2対2, 3対1）
    const qualityBoost = scoutLv * 1.3 + secProf.valBonus;
    let recPlayers = [];
    let sendPlayers = [];
    let pkgShape = '2対1';

    if (themeId === 'winnow') {
      // ウインナウ大博打：リーグ屈指のスター1名獲得 vs 自軍2〜3名放出（1対2 or 1対3）
      const starCand = [...cPool].sort((a, b) => b.ovr - a.ovr)[Math.floor(Math.random() * Math.min(3, cPool.length))];
      recPlayers = [starCand];
      const sendCount = (starCand.ovr >= 85 && qualityBoost < 4.0) ? 3 : 2;
      pkgShape = `獲得1 ⇄ 放出${sendCount}`;
      const sortedU = [...uPool].sort((a, b) => (b.ovr - a.ovr) + (Math.random() - 0.5) * 6);
      sendPlayers = sortedU.slice(0, sendCount);
    } else if (themeId === 'youth') {
      // 若返り再建：高年俸ベテラン1名放出 vs 22〜25歳の有望若手2名獲得（2対1）
      const vets = [...uPool].sort((a, b) => (b.age * 1.4 + b.ovr * 0.6) - (a.age * 1.4 + a.ovr * 0.6));
      sendPlayers = [vets[0]];
      const youngs = [...cPool]
        .filter(p => p.age <= 26)
        .sort((a, b) => ((b.ovr + (27 - b.age) * 1.8) - (a.ovr + (27 - a.age) * 1.8)));
      const yList = youngs.length >= 2 ? youngs : [...cPool].sort((a, b) => a.age - b.age);
      recPlayers = yList.slice(0, 2);
      pkgShape = '獲得2 ⇄ 放出1';
    } else if (themeId === 'offense' || themeId === 'defense') {
      // 攻撃／守備の即戦力獲得：2対2 または 1対2（スター＋中堅の大型交換）
      const prefC = cPool.filter(p => theme.posPref.includes(p.pos)).sort((a, b) => b.ovr - a.ovr);
      const starC = prefC[0] || [...cPool].sort((a, b) => b.ovr - a.ovr)[0];
      const use2v2 = Math.random() < 0.55;
      if (use2v2) {
        const subC = cPool.filter(p => p.id !== starC.id).sort((a, b) => b.ovr - a.ovr)[Math.min(3, Math.max(0, cPool.length - 2))];
        recPlayers = subC ? [starC, subC] : [starC];
        const sortedU = [...uPool].sort((a, b) => (theme.posPref.includes(a.pos) ? 1 : -1) || (b.ovr - a.ovr));
        sendPlayers = sortedU.slice(0, 2);
        pkgShape = `獲得${recPlayers.length} ⇄ 放出${sendPlayers.length}`;
      } else {
        recPlayers = [starC];
        const sortedU = [...uPool].sort((a, b) => (theme.posPref.includes(a.pos) ? 1 : -1) || (b.ovr - a.ovr));
        sendPlayers = sortedU.slice(0, 2);
        pkgShape = '獲得1 ⇄ 放出2';
      }
    } else {
      // バランス再編＆キャップ最適化（2対2 または 2対1）
      const highSalU = [...uPool].sort((a, b) => (b.salary || 0) - (a.salary || 0));
      const lowSalC = [...cPool].sort((a, b) => (b.ovr - (b.salary || 0) * 0.8) - (a.ovr - (a.salary || 0) * 0.8));
      if (Math.random() < 0.5) {
        recPlayers = lowSalC.slice(0, 2);
        sendPlayers = [highSalU[0]];
        pkgShape = '獲得2 ⇄ 放出1';
      } else {
        recPlayers = lowSalC.slice(0, 2);
        sendPlayers = highSalU.slice(0, 2);
        pkgShape = '獲得2 ⇄ 放出2';
      }
    }

    // 重複排除＆最低3名関与の保証
    recPlayers = recPlayers.filter((p, idx, arr) => p && arr.findIndex(x => x.id === p.id) === idx);
    sendPlayers = sendPlayers.filter((p, idx, arr) => p && arr.findIndex(x => x.id === p.id) === idx);
    if (recPlayers.length + sendPlayers.length < 3) {
      const extraU = uPool.find(p => !sendPlayers.some(x => x.id === p.id));
      if (extraU) sendPlayers.push(extraU);
    }
    if (recPlayers.length === 0 || sendPlayers.length === 0 || (recPlayers.length + sendPlayers.length) < 3) continue;

    // スカウト室Lv＋秘書ボーナスが高いほど、相手側の目玉選手を上位へアップグレード
    if (qualityBoost >= 4.5 && recPlayers[0].ovr < 82) {
      const betterStar = [...cPool].filter(p => !recPlayers.some(x => x.id === p.id)).sort((a, b) => b.ovr - a.ovr)[0];
      if (betterStar && betterStar.ovr > recPlayers[0].ovr) recPlayers[0] = betterStar;
    }

    const maxOvrInvolved = Math.max(...recPlayers.map(p => p.ovr), ...sendPlayers.map(p => p.ovr));
    const isMega = (maxOvrInvolved >= 83 || (recPlayers.length + sendPlayers.length) >= 4);
    const proposer = (i % 2 === 0)
      ? `🔍 スカウト室(Lv.${scoutLv}) × HC(${hcObj.label})`
      : `${sec.icon} 秘書${sec.name} (${secProf.rating})`;
    const pitch = (i % 2 === 0)
      ? `HC「${hcObj.label}」の方針に基づき、スカウト室が${cpuTeam.city}との${recPlayers.length}対${sendPlayers.length}大型パッケージを構築しました。${theme.desc}。`
      : `${sec.name}: 「${secProf.pitchNote} ${cpuTeam.abbr}との${recPlayers.length}対${sendPlayers.length}大型案です！」`;

    offers.push({
      id: `PKG_${Date.now()}_${i}_${Math.floor(Math.random() * 999)}`,
      fromTeamId: cpuTeam.id,
      themeId: theme.id,
      themeLabel: theme.label,
      pkgShape,
      isMega,
      proposer,
      secTier: secProf.tier,
      secRating: secProf.rating,
      receivePlayerIds: recPlayers.map(p => p.id),
      sendPlayerIds: sendPlayers.map(p => p.id),
      pitch,
      status: 'pending'
    });
  }

  sd.offseasonTradeOffers = offers;
  saveState();
  return offers;
}

// CPU他球団同士の超大物トレード（毎年2〜3件）を自動成立させオフ速報へ配信
function simulateCpuBlockbusterTrades(forceRun = false) {
  const sd = appState.seasonData;
  if (!sd) return [];
  const curY = sd.year || 2026;
  if (!forceRun && sd.offseasonCpuTradesDoneYear === curY) return [];
  sd.offseasonCpuTradesDoneYear = curY;

  const cpuTeams = appState.teams.filter(t => t.id !== appState.userTeamId);
  const usedIds = new Set();
  const dealCount = 2 + (Math.random() < 0.55 ? 1 : 0); // 2〜3件
  const themes = ['🔥 優勝への大型補強', '🌱 若返り再建パッケージ', '🛡️ 守備陣大刷新ディール', '👑 スーパースター電撃移籍'];
  const doneDeals = [];

  for (let i = 0; i < dealCount; i++) {
    const avail = cpuTeams.filter(t => !usedIds.has(t.id));
    if (avail.length < 2) break;
    const tA = avail[Math.floor(Math.random() * avail.length)];
    usedIds.add(tA.id);
    const availB = avail.filter(t => t.id !== tA.id);
    const tB = availB[Math.floor(Math.random() * availB.length)];
    usedIds.add(tB.id);

    const poolA = tA.roster.filter(p => !p.isFranchise && p.pos !== 'K' && p.pos !== 'P');
    const poolB = tB.roster.filter(p => !p.isFranchise && p.pos !== 'K' && p.pos !== 'P');
    if (poolA.length < 3 || poolB.length < 3) continue;

    // 2対1 または 2対2（必ず3人以上が絡み、スター級を含む）
    const starB = [...poolB].sort((a, b) => b.ovr - a.ovr)[0];
    const is2v2 = Math.random() < 0.45;
    const bSend = is2v2
      ? [starB, [...poolB].filter(p => p.id !== starB.id).sort((a, b) => a.age - b.age)[0]].filter(Boolean)
      : [starB];
    const aSend = [...poolA].sort((a, b) => b.ovr - a.ovr).slice(0, 2);
    if (aSend.length + bSend.length < 3) continue;

    // 交換前の戦力・総年俸スナップショットを記録
    const beforeMetaCpu = { aOvr: getTeamOverall(tA), bOvr: getTeamOverall(tB), aPay: getTeamPayroll(tA), bPay: getTeamPayroll(tB) };
    // 実ロースター入れ替え
    aSend.forEach(p => { const ix = tA.roster.indexOf(p); if (ix >= 0) tA.roster.splice(ix, 1); });
    bSend.forEach(p => { const ix = tB.roster.indexOf(p); if (ix >= 0) tB.roster.splice(ix, 1); });
    bSend.forEach(p => tA.roster.push(p));
    aSend.forEach(p => tB.roster.push(p));
    trimTeamRosterTo25Safe(tA);
    trimTeamRosterTo25Safe(tB);

    const themeLbl = themes[i % themes.length];
    pushOffseasonTradeBreakingNews(tA, tB, bSend, aSend, themeLbl, false, beforeMetaCpu);
    doneDeals.push({ teamA: tA.abbr, teamB: tB.abbr, aReceives: bSend.length, bReceives: aSend.length, theme: themeLbl });
  }
  saveState();
  return doneDeals;
}

// ユーザーによる超大物パッケージトレード承諾実行（25人上限比較モーダル連動・フランチャイズ保護）
function acceptBlockbusterTradeOffer(offerId) {
  const sd = appState.seasonData || {};
  const uTeam = getTeam(appState.userTeamId);
  const of = (sd.offseasonTradeOffers || []).find(x => x.id === offerId && x.status === 'pending');
  if (!of || !uTeam) return;
  const fTeam = getTeam(of.fromTeamId);
  if (!fTeam) { of.status = 'expired'; saveState(); renderHubView(); return; }

  const recPlayers = (of.receivePlayerIds || []).map(id => fTeam.roster.find(x => x.id === id)).filter(Boolean);
  const sendPlayers = (of.sendPlayerIds || []).map(id => uTeam.roster.find(x => x.id === id)).filter(Boolean);
  if (recPlayers.length !== (of.receivePlayerIds || []).length || sendPlayers.length !== (of.sendPlayerIds || []).length) {
    of.status = 'expired';
    saveState();
    alert('⚠️ 対象選手の状況が変わったため、この提案は失効しました。');
    renderHubView();
    return;
  }

  // フランチャイズ選手が含まれる場合の保護警告
  const frSend = sendPlayers.filter(p => p.isFranchise);
  if (frSend.length > 0) {
    const names = frSend.map(p => `#${p.num} ${p.name}(${p.pos})`).join(' / ');
    if (!confirm(`⚠️ チームの顔（👑 FRANCHISE）である ${names} が放出対象に含まれています！本当にこの超大物トレードを承諾しますか？`)) return;
  }

  // 実際の交換処理（余剰分は25人上限比較モーダルで1名ずつ安全に放出）
  const finalizeExchange = (extraCutIds = []) => {
    const beforeMetaUser = { aOvr: getTeamOverall(uTeam), bOvr: getTeamOverall(fTeam), aPay: getTeamPayroll(uTeam), bPay: getTeamPayroll(fTeam) };
    // 1. 放出＆追加カット選手を自軍から除去
    const sendSet = new Set(sendPlayers.map(p => p.id));
    const cutSet = new Set(extraCutIds);
    const removedCuts = [];
    uTeam.roster = uTeam.roster.filter(p => {
      if (sendSet.has(p.id)) return false;
      if (cutSet.has(p.id)) { removedCuts.push(p); return false; }
      return true;
    });
    removedCuts.forEach(cp => {
      cp.contractYears = 0;
      if (Array.isArray(appState.offseasonFA)) appState.offseasonFA.unshift(cp);
    });

    // 2. 相手球団から獲得選手を除去し、自軍放出選手を相手へ移籍
    const recSet = new Set(recPlayers.map(p => p.id));
    fTeam.roster = fTeam.roster.filter(p => !recSet.has(p.id));
    recPlayers.forEach(p => uTeam.roster.push(p));
    sendPlayers.forEach(p => fTeam.roster.push(p));
    trimTeamRosterTo25Safe(fTeam);

    // 継続連携の微調整
    if (uTeam.cohesion) uTeam.cohesion.gamesTogether = Math.max(0, uTeam.cohesion.gamesTogether - 3);
    if (fTeam.cohesion) fTeam.cohesion.gamesTogether = Math.max(0, fTeam.cohesion.gamesTogether - 3);

    of.status = 'accepted';
    // 同じ選手を使う他の未処理オファーを自動失効
    (sd.offseasonTradeOffers || []).forEach(other => {
      if (other.id !== of.id && other.status === 'pending') {
        const conflict = (other.sendPlayerIds || []).some(id => sendSet.has(id) || cutSet.has(id));
        if (conflict) other.status = 'expired';
      }
    });

    const createdTradeNews = pushOffseasonTradeBreakingNews(uTeam, fTeam, recPlayers, sendPlayers, of.themeLabel, true, beforeMetaUser);
    if (typeof SoundEngine !== 'undefined') SoundEngine.playMelody('td');
    saveState();
    renderHubView();
    if (createdTradeNews && typeof openTvNewsBroadcastModal === 'function') {
      openTvNewsBroadcastModal(createdTradeNews);
    }
  };

  // 25人枠超過チェック（獲得人数 > 放出人数 で 25人を超える場合）
  const projectedLen = uTeam.roster.length - sendPlayers.length + recPlayers.length;
  const needCuts = Math.max(0, projectedLen - 26);
  if (needCuts > 0 && typeof openRosterCutComparisonModal === 'function') {
    const sendSet = new Set(sendPlayers.map(p => p.id));
    const chosenCutIds = [];
    const pickNextCut = (stepIdx) => {
      if (stepIdx >= needCuts) {
        finalizeExchange(chosenCutIds);
        return;
      }
      // 一時的に今回の放出選手＆既選択カットを除いた候補チームオブジェクトで比較モーダルを開く
      const tempTeam = {
        ...uTeam,
        roster: uTeam.roster.filter(p => !sendSet.has(p.id) && !chosenCutIds.includes(p.id))
      };
      const incomingPreview = recPlayers[Math.min(stepIdx, recPlayers.length - 1)];
      openRosterCutComparisonModal(
        tempTeam,
        incomingPreview,
        `🚨 大型トレード枠調整 (${stepIdx + 1}/${needCuts}名放出)`,
        (cutId) => {
          chosenCutIds.push(cutId);
          pickNextCut(stepIdx + 1);
        }
      );
    };
    pickNextCut(0);
    return;
  }

  finalizeExchange([]);
}

function renderTradeSubTab(el) {
  const uTeam = getTeam(appState.userTeamId);
  const tdArt = AssetManager.pickVariantSrc(
    ['event_trade_blockbuster', 'event_trade_warroom', 'event_trade_unveiling', 'event_trade_breaking'],
    ['event_trade_desk', 'event_contract']
  );

  if (appState.gameMode !== 'offseason') {
    el.innerHTML = `
      ${tdArt ? `<div class="art-banner-box" style="height:106px;"><img src="${tdArt}" alt="Trade Desk" loading="lazy" decoding="async"><div class="art-banner-cap">🔒 OFFSEASON ONLY — BLOCKBUSTER TRADE DESK CLOSED</div></div>` : ''}
      <div class="section-card">
        <div class="section-title"><span>🔒 シーズン中のトレードは閉鎖中</span></div>
        <div style="background:rgba(239,68,68,0.14);border:1px solid #ef4444;border-radius:8px;padding:10px;font-size:0.84rem;color:#fecaca;line-height:1.5;">
          <b>トレードはシーズンオフ限定の「超大物パッケージ提案制（3人以上関与）」に一本化されています。</b><br>
          レギュラーシーズン〜プレイオフ期間中は「緊急FA補強」で負傷枠を補い、シーズンオフにスカウト室＆秘書から届く大型パッケージ案をご検討ください。
        </div>
      </div>
    `;
    return;
  }

  const sdTr = appState.seasonData || {};
  if (!Array.isArray(sdTr.offseasonTradeOffers) || sdTr.offseasonTradeOffers.some(o => o && (!Array.isArray(o.receivePlayerIds) || !Array.isArray(o.sendPlayerIds)))) {
    generateOffseasonCpuTradeOffers();
  }
  const pendingOffers = (sdTr.offseasonTradeOffers || []).filter(o => o.status === 'pending');
  const scoutLv = getFacilityLevel(uTeam, 'scouting');
  const sec = (typeof getCurrentSecretary === 'function') ? getCurrentSecretary() : { id:'sec_1', name:'エレナ', icon:'📋' };
  const secProf = (typeof getSecretaryTradeProfile === 'function') ? getSecretaryTradeProfile(sec.id) : { rating:'○ バランス交渉', tier:'good' };
  const hcObj = getHcTraitObj(uTeam.coach && uTeam.coach.trait);

  const renderMiniList = (players) => players.map(p => `
    <div class="trade-mini-row ${p.ovr >= 82 || p.isFranchise ? 'star' : ''}">
      <div><span class="pos-pill">${p.pos}</span> <b>#${p.num} ${p.name}</b> ${p.isFranchise ? renderFranchiseBadge() : ''}</div>
      <div style="color:#cbd5e1;font-size:0.70rem;">評価 <b style="color:#fde047;">${valToRank(p.ovr)}</b> • ${p.age}歳 • 年俸$${Number(p.salary||0).toFixed(1)}M</div>
    </div>
  `).join('');

  const offersHtml = pendingOffers.length > 0 ? pendingOffers.map(of => {
    const fTeam = getTeam(of.fromTeamId);
    if (!fTeam) return '';
    const recPs = (of.receivePlayerIds || []).map(id => fTeam.roster.find(x => x.id === id)).filter(Boolean);
    const sendPs = (of.sendPlayerIds || []).map(id => uTeam.roster.find(x => x.id === id)).filter(Boolean);
    if (recPs.length === 0 || sendPs.length === 0) return '';

    const recSal = recPs.reduce((s, p) => s + Number(p.salary || 0), 0);
    const sendSal = sendPs.reduce((s, p) => s + Number(p.salary || 0), 0);
    const salDiff = recSal - sendSal;
    const cntDiff = recPs.length - sendPs.length;
    const newRosterCnt = uTeam.roster.length + cntDiff;
    const hasFranchiseOut = sendPs.some(p => p.isFranchise);

    return `
      <div class="trade-pkg-card ${of.isMega ? 'mega-tier' : ''}">
        <div class="trade-pkg-head">
          <div>
            <span class="trade-theme-pill ${of.isMega ? 'mega' : ''}">${of.isMega ? '🚨 MEGA ' : ''}${of.themeLabel}</span>
            <div style="font-size:0.84rem;font-weight:900;color:#fff;margin-top:4px;">
              🤝 vs ${fTeam.flag||''} ${fTeam.city} ${fTeam.name} <span style="color:#94a3b8;font-size:0.74rem;">(${of.pkgShape})</span>
            </div>
          </div>
          <span class="ovr-pill">相手総合 ${valToRank(getTeamOverall(fTeam))}</span>
        </div>
        <div class="small-hint" style="color:#fde047;font-size:0.74rem;margin-bottom:3px;">提案元: <b>${of.proposer}</b></div>
        <div class="small-hint" style="color:#e2e8f0;margin-bottom:6px;line-height:1.4;">${of.pitch}</div>

        <div class="trade-side-grid">
          <div class="trade-side-col incoming">
            <div class="trade-side-title" style="color:#4ade80;"><span>✨ 自軍獲得 (${recPs.length}名)</span><span>$${recSal.toFixed(1)}M</span></div>
            ${renderMiniList(recPs)}
          </div>
          <div class="trade-side-col outgoing">
            <div class="trade-side-title" style="color:#f87171;"><span>📤 自軍放出 (${sendPs.length}名)</span><span>$${sendSal.toFixed(1)}M</span></div>
            ${renderMiniList(sendPs)}
          </div>
        </div>

        <div class="trade-delta-bar">
          <span>💰 総年俸差: <b style="color:${salDiff<=0?'#4ade80':'#fbbf24'};">${salDiff>=0?'+':''}$${salDiff.toFixed(1)}M</b></span>
          <span>👥 枠変動: <b style="color:${newRosterCnt>25?'#f87171':'#7dd3fc'};">${uTeam.roster.length} → ${newRosterCnt}/25人${newRosterCnt>25?' (要放出調整)':''}</b></span>
          ${hasFranchiseOut ? `<span style="color:#fca5a5;font-weight:900;">⚠️ 👑FRANCHISE放出含む</span>` : ''}
        </div>

        <div class="row-flex">
          <button class="btn btn-green btn-sm" data-acc-pkg="${of.id}" style="flex:1.3;">🤝 この超大物案を承諾</button>
          <button class="btn btn-sm" data-dec-pkg="${of.id}" style="flex:0.7;background:#334155;">✖ 見送る</button>
        </div>
      </div>
    `;
  }).join('') : '<div class="small-hint" style="padding:8px 0;">現在提示中の超大物パッケージ案はありません。「🔄 新規パッケージ再調査」でスカウト室に再探索させられます。</div>';

  // オフシーズンのリーグ全体・超大物トレード速報（最新5件）
  const tradeNews = (sdTr.mediaNewsLog || []).filter(n => n.isOffseasonTrade).slice(0, 5);
  const tradeBreakArt = AssetManager.getSrc('event_trade_breaking');
  const tradeNewsHtml = tradeNews.length > 0 ? `
    <div class="section-card">
      <div class="section-title"><span>🚨 オフシーズン超大物トレード速報（リーグ全体）</span><span class="ovr-pill">${tradeNews.length}件</span></div>
      ${tradeBreakArt ? `<div class="art-banner-box" style="height:88px;margin-bottom:7px;"><img src="${tradeBreakArt}" alt="Breaking Trade News" loading="lazy" decoding="async"><div class="art-banner-cap">📺 WSN OFFSEASON BLOCKBUSTER TRADE BREAKING NEWS</div></div>` : ''}
      <div class="tv-ticker-list" style="max-height:280px;">
        ${tradeNews.map(n => buildTvNewsThumbCardHTML(n)).join('')}
      </div>
    </div>
  ` : '';

  el.innerHTML = `
    ${tdArt ? `<div class="art-banner-box" style="height:112px;"><img src="${tdArt}" alt="Blockbuster Trade Desk" loading="lazy" decoding="async"><div class="art-banner-cap">🚨 OFFSEASON BLOCKBUSTER TRADE DESK — 3+ PLAYER PACKAGES ONLY</div></div>` : ''}
    <div class="section-card">
      <div class="section-title">
        <span>📋 スカウト室＆秘書 大型トレード提案 (${pendingOffers.length}件)</span>
        <button class="btn btn-sm btn-blue" id="tr-gen-offers">🔄 再調査</button>
      </div>
      <div class="small-hint" style="margin-bottom:8px;line-height:1.45;color:#cbd5e1;">
        手動1対1トレードに代わり、<b>3人以上が絡む超大物パッケージ限定</b>で毎年3〜4件を自動提案します。<br>
        🧢 HC方針: <b style="color:#fde047;">${hcObj.label}</b> ／ 🔍 スカウト室: <b>Lv.${scoutLv}</b> ／ ${sec.icon} 秘書${sec.name}: <span class="sec-trade-pill ${secProf.tier}">${secProf.rating}</span>
      </div>
      ${offersHtml}
    </div>
    ${tradeNewsHtml}
  `;

  const genBtn = el.querySelector('#tr-gen-offers');
  if (genBtn) genBtn.onclick = () => { generateOffseasonCpuTradeOffers(); renderHubView(); };
  el.querySelectorAll('[data-acc-pkg]').forEach(btn => {
    btn.onclick = () => acceptBlockbusterTradeOffer(btn.dataset.accPkg);
  });
  el.querySelectorAll('[data-dec-pkg]').forEach(btn => {
    btn.onclick = () => {
      const of = (sdTr.offseasonTradeOffers || []).find(x => x.id === btn.dataset.decPkg);
      if (of) of.status = 'declined';
      saveState();
      renderHubView();
    };
  });
}

function renderDataSubTab(el) {
  el.innerHTML = `
    <div class="section-card">
      <div class="section-title"><span>💾 カスタムデータ (JSON インポート / エクスポート)</span></div>
      <p class="small-hint" style="margin-bottom:8px;">
        32チーム・全選手・スタジアム・自作作戦・ゲームプラン・プレイブック実績・シーズン＆プレイオフ進行データをJSON形式で書き出し・編集・再読み込みできます。
      </p>
      <div class="row-flex" style="margin-bottom:8px;">
        <button class="btn btn-blue btn-sm" id="btn-exp-txt">JSON表示</button>
        <button class="btn btn-blue btn-sm" id="btn-exp-dl">ファイル保存</button>
        <button class="btn btn-green btn-sm" id="btn-imp-txt">下のJSONを読込</button>
        <button class="btn btn-red btn-sm" id="btn-rst-all">初期化</button>
        <button class="btn btn-gold btn-sm" id="btn-open-wizard-data">🔄 新規チームで始める</button>
        <button class="btn btn-gold btn-sm" id="btn-open-pwa-guide">📲 アプリ化手順</button>
      </div>
      <textarea id="json-box" class="input-dark" style="width:100%;height:200px;font-family:monospace;font-size:0.84rem;" placeholder="JSONデータがここに表示されます"></textarea>
    </div>
  `;

  el.querySelector('#btn-exp-txt').onclick = () => { el.querySelector('#json-box').value = JSON.stringify(appState, null, 2); };
  el.querySelector('#btn-exp-dl').onclick = () => {
    const blob = new Blob([JSON.stringify(appState, null, 2)], { type:'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'playmaker_pro_data.json'; a.click();
  };
  el.querySelector('#btn-imp-txt').onclick = () => {
    try {
      const parsed = JSON.parse(el.querySelector('#json-box').value);
      if (!Array.isArray(parsed.teams) || parsed.teams.length < 2) throw new Error('有効なteams配列がありません');
      parsed.teams.forEach((t, ti) => { if (!t.cohesion) t.cohesion = { gamesTogether:0, seasonsTogether:0 }; if (!t.stadiumSpec) t.stadiumSpec = getStadiumSpec(t); if (t.coach && !t.coach.trait) t.coach.trait = HC_TRAITS[ti % HC_TRAITS.length].id; ensureTeamColorsAndFinance(t, ti); t.roster.forEach((pl, pi) => normalizePlayer(pl, ti * 53 + pi)); });
      appState = parsed;
      if (!Array.isArray(appState.customPlays)) appState.customPlays = [];
      if (!appState.playStats) appState.playStats = { offense: {}, defense: {} };
      if (!appState.playStats.offense) appState.playStats.offense = {};
      if (!appState.playStats.defense) appState.playStats.defense = {};
      if (!appState.seasonData) appState.seasonData = createDefaultSeasonData();
      if (typeof appState.soundMuted !== 'boolean') appState.soundMuted = true;
      if (typeof appState.bgmMuted !== 'boolean') appState.bgmMuted = true;
      if (typeof appState.onboardingDone !== 'boolean') appState.onboardingDone = true;
      if (typeof appState.autoFacilityInvest !== 'boolean') appState.autoFacilityInvest = false;
      if (!appState.draftStrategy) appState.draftStrategy = 'balanced';
      if (typeof appState.specialistAuto !== 'boolean') appState.specialistAuto = true;
      if (typeof appState.userFatigueThreshold !== 'number') appState.userFatigueThreshold = null;
      if (!appState.gameMode) appState.gameMode = 'season';
      if (!appState.seasonScene) appState.seasonScene = 'clubhouse';
      if (!appState.weeklyTraining) appState.weeklyTraining = { offIds: [], defIds: [] };
      if (!Array.isArray(appState.offseasonFA)) appState.offseasonFA = [];
      saveState(); resetMatch(true); renderSavedPlayChips(); renderGamePlanTable();
      alert('カスタムJSONを読み込みました！');
    } catch (e) { alert('JSON読込エラー: ' + e.message); }
  };
  const pwaGuideBtn = el.querySelector('#btn-open-pwa-guide');
  if (pwaGuideBtn) pwaGuideBtn.onclick = openPwaInstallModal;
  const wizBtnD = el.querySelector('#btn-open-wizard-data');
  if (wizBtnD) wizBtnD.onclick = () => openOnboardingWizard(false);
  el.querySelector('#btn-rst-all').onclick = () => {
    if (confirm('全データを初期状態に戻し、チーム選択から始めますか？')) {
      localStorage.removeItem(STORAGE_KEY);
      appState = loadState(); saveState(); resetMatch(true);
      renderSavedPlayChips(); renderGamePlanTable(); renderLeagueView();
      openOnboardingWizard(true);
    }
  };
}

document.querySelectorAll('#league-sub-tabs .sub-tab').forEach(st => {
  st.onclick = () => {
    document.querySelectorAll('#league-sub-tabs .sub-tab').forEach(x => x.classList.remove('active'));
    st.classList.add('active'); leagueSubTab = st.dataset.sub; renderLeagueView();
  };
});

// =========================================================================
// 9.5 TAB 4(NEW): プレイブック（作戦解説・5指標・適性度・実績・相性ガイド）
// =========================================================================
let pbSubTab = 'off'; // 'off' | 'def' | 'guide'
let pbOffForm = 'ALL';
let pbOffGroup = 'ALL';
let pbOffSort = 'default'; // 'default' | 'fit' | 'calls' | 'avg'
let pbDefForm = 'ALL';
let pbDefConcept = 'ALL';
let pbDefSort = 'default'; // 'default' | 'fit' | 'calls' | 'stop'

const OFF_METRIC_DEFS = [
  { key:'exp', label:'爆発力' },
  { key:'con', label:'安定性' },
  { key:'saf', label:'リスク耐性' },
  { key:'tmp', label:'展開スピード' },
  { key:'dec', label:'奇襲・心理度' }
];
const DEF_METRIC_DEFS = [
  { key:'run', label:'ラン阻止力' },
  { key:'cov', label:'パスカバー力' },
  { key:'rsh', label:'パスラッシュ' },
  { key:'dep', label:'長距離耐性' },
  { key:'tov', label:'TO誘発力' }
];

// 攻撃作戦の5能力指標（1〜100）を算出
function getOffenseMetrics(play) {
  const cl = (v) => Math.min(99, Math.max(25, Math.round(v)));
  const fm = play.formation || 'Shotgun';
  const grp = play.playGroup || (play.type === 'run' ? 'run' : (play.category === 'special' ? 'special' : 'pass'));
  const cat = play.category || 'mid';

  // ターゲットのルート深さから爆発力・展開スピードを微調整
  const priPts = (play.routes && play.routes[play.primary]) || [];
  const maxDepth = priPts.length > 0 ? Math.max(...priPts.map(pt => Math.max(0, LOS_SCREEN_Y - pt.y))) : 8;

  let exp = 55, con = 68, saf = 72, tmp = 65, dec = 52;
  if (grp === 'run') {
    exp = 52 + (fm === 'Spread' || fm === 'Pistol' ? 12 : 0) + (play.primary === 'WR1' || play.primary === 'WR2' ? 16 : 0);
    con = 78 + (fm === 'I-Form' || fm === 'Jumbo' ? 10 : 0);
    saf = 86 - (play.name.includes('スイープ') || play.name.includes('トス') ? 8 : 0);
    tmp = 74 + (play.name.includes('ダイブ') || play.name.includes('ブラスト') ? 14 : -4);
    dec = 48 + (play.name.includes('カウンター') || play.name.includes('トラップ') || play.name.includes('ドロー') || play.name.includes('ジェット') ? 28 : 0);
  } else if (grp === 'special') {
    exp = 74 + Math.min(18, maxDepth * 0.7);
    con = 66 + (play.name.includes('スクリーン') || play.name.includes('RPO') ? 10 : 0);
    saf = 62 + (play.name.includes('スクリーン') ? 12 : -6);
    tmp = play.name.includes('RPO') || play.name.includes('バブル') ? 82 : 52;
    dec = 86 + (play.name.includes('フリッカー') ? 12 : 4);
  } else {
    if (cat === 'short') { exp = 56; con = 82; saf = 80; tmp = 88; dec = 58; }
    else if (cat === 'long') { exp = 92; con = 48; saf = 46; tmp = 42; dec = 66; }
    else { exp = 74; con = 68; saf = 64; tmp = 64; dec = 64; }
    if (fm === 'Empty' || fm === 'Spread') { exp += 6; tmp += 5; saf -= 4; }
    if (fm === 'I-Form' || fm === 'Jumbo') { dec += 10; saf += 5; }
  }
  return { exp: cl(exp), con: cl(con), saf: cl(saf), tmp: cl(tmp), dec: cl(dec) };
}

// 守備作戦の5能力指標（1〜100）を算出
function getDefenseMetrics(dPlay) {
  const cl = (v) => Math.min(99, Math.max(25, Math.round(v)));
  const fm = dPlay.formation || '4-3';
  const con = dPlay.concept || 'man';

  let run = 62 + (dPlay.runBonus - 1.0) * 140;
  let cov = 64 + (dPlay.passBonus - 1.0) * 150;
  let rsh = 56 + (dPlay.sackBonus - 1.0) * 125 + (dPlay.blitzCnt || 0) * 8;
  let dep = 48 + (dPlay.deep || 1) * 12;
  let tov = 56 + (con === 'blitz' ? 14 : 0) + (con === 'zone' ? 10 : 0) + (dPlay.passBonus > 1.1 ? 8 : 0);

  if (fm === 'Goal Line' || fm === '46 Bear') { run += 14; dep -= 14; rsh += 6; }
  if (fm === 'Dime' || fm === 'Nickel') { cov += 8; run -= 8; dep += 6; }
  if (fm === 'Prevent') { dep += 16; cov += 10; run -= 16; rsh -= 14; }

  return { run: cl(run), cov: cl(cov), rsh: cl(rsh), dep: cl(dep), tov: cl(tov) };
}

function rankFromScore(score) {
  if (score >= 86) return 'S';
  if (score >= 79) return 'A';
  if (score >= 72) return 'B';
  if (score >= 65) return 'C';
  return 'D';
}

// 求められる選手能力トップ3 & 自軍チーム適性度（S〜D, %）を算出
function getPlayRequirementsAndFit(play, isOff, team) {
  const statLabel = (k) => (STAT_DEFS.find(x => x.key === k) || { short: k.toUpperCase(), label: k }).label;
  let reqs = []; // [{ pos, statKey, text }]

  if (isOff) {
    const grp = play.playGroup || (play.type === 'run' ? 'run' : (play.category === 'special' ? 'special' : 'pass'));
    const pri = play.primary || 'WR1';
    const priPos = pri.startsWith('WR') ? 'WR' : (pri === 'QB' ? 'QB' : (pri === 'TE' ? 'TE' : 'RB'));
    const priIdx = pri === 'WR2' ? 1 : 0;

    if (grp === 'run') {
      if (play.name.includes('スイープ') || play.name.includes('アウトサイド') || play.name.includes('ジェット')) {
        reqs = [
          { pos: priPos, idx: priIdx, key: 'spd', text: `${pri} スピード` },
          { pos: priPos, idx: priIdx, key: 'agi', text: `${pri} アジリティ` },
          { pos: 'OL', idx: 0, key: 'blk', text: 'OL ブロック力' }
        ];
      } else {
        reqs = [
          { pos: 'OL', idx: 0, key: 'blk', text: 'OL ブロック力' },
          { pos: priPos, idx: priIdx, key: 'pwr', text: `${pri} パワー` },
          { pos: priPos, idx: priIdx, key: 'acc', text: `${pri} 加速力` }
        ];
      }
    } else if (play.category === 'long') {
      reqs = [
        { pos: 'QB', idx: 0, key: 'thp', text: 'QB スロー力' },
        { pos: priPos, idx: priIdx, key: 'spd', text: `${pri} スピード` },
        { pos: priPos, idx: priIdx, key: 'cth', text: `${pri} キャッチ力` }
      ];
    } else if (play.category === 'short') {
      reqs = [
        { pos: 'QB', idx: 0, key: 'tha', text: 'QB スロー精度' },
        { pos: priPos, idx: priIdx, key: 'agi', text: `${pri} アジリティ` },
        { pos: priPos, idx: priIdx, key: 'cth', text: `${pri} キャッチ力` }
      ];
    } else if (grp === 'special') {
      reqs = [
        { pos: 'QB', idx: 0, key: 'iq', text: 'QB 戦術IQ' },
        { pos: priPos, idx: priIdx, key: 'cth', text: `${pri} キャッチ力` },
        { pos: 'OL', idx: 0, key: 'blk', text: 'OL ブロック力' }
      ];
    } else {
      reqs = [
        { pos: 'QB', idx: 0, key: 'tha', text: 'QB スロー精度' },
        { pos: priPos, idx: priIdx, key: 'cth', text: `${pri} キャッチ力` },
        { pos: 'QB', idx: 0, key: 'iq', text: 'QB 戦術IQ' }
      ];
    }
  } else {
    const con = play.concept || 'man';
    if (con === 'blitz') {
      reqs = [
        { pos: 'LB', idx: 0, key: 'acc', text: 'LB 加速力' },
        { pos: 'DL', idx: 0, key: 'pwr', text: 'DL パワー' },
        { pos: 'DB', idx: 0, key: 'spd', text: 'DB スピード' }
      ];
    } else if (con === 'runstop') {
      reqs = [
        { pos: 'DL', idx: 0, key: 'pwr', text: 'DL パワー' },
        { pos: 'LB', idx: 0, key: 'tak', text: 'LB タックル力' },
        { pos: 'DL', idx: 0, key: 'tak', text: 'DL タックル力' }
      ];
    } else if (con === 'zone' || play.formation === 'Prevent') {
      reqs = [
        { pos: 'DB', idx: 0, key: 'iq', text: 'DB 戦術IQ' },
        { pos: 'DB', idx: 0, key: 'spd', text: 'DB スピード' },
        { pos: 'LB', idx: 0, key: 'iq', text: 'LB 戦術IQ' }
      ];
    } else {
      reqs = [
        { pos: 'DB', idx: 0, key: 'spd', text: 'DB スピード' },
        { pos: 'DB', idx: 0, key: 'agi', text: 'DB アジリティ' },
        { pos: 'DL', idx: 0, key: 'pwr', text: 'DL パワー' }
      ];
    }
  }

  let sum = 0;
  const enriched = reqs.map(r => {
    const p = getPosPlayer(team, r.pos, r.idx || 0);
    const val = (p.stats && p.stats[r.key]) ? p.stats[r.key] : 72;
    sum += val;
    return { ...r, val, statName: statLabel(r.key) };
  });
  const warBonus = getFacilityLevel(team, 'warroom') * 2;
  const fitPct = Math.min(99, Math.max(40, Math.round(sum / enriched.length) + warBonus));
  return { reqs: enriched, fitPct, rank: rankFromScore(fitPct) };
}

// 作戦解説テキスト（狙い・推奨状況・得意/苦手）
function getPlayTacticalGuide(play, isOff) {
  if (isOff) {
    if (play.guide) return play.guide;
    const fm = play.formation || 'Custom';
    const grp = play.playGroup || (play.type === 'run' ? 'run' : 'pass');
    if (grp === 'run') {
      return {
        aim: `${fm}隊形から${play.primary}へボールを託し、確実な地上戦ゲインと時間消費を狙うランプレイ。`,
        situations: '1stダウン / 3rdダウン残り短(≦4YD) / リード終盤の時計消化',
        goodVs: 'Dime / Prevent / ゾーン守備',
        badVs: 'Goal Line / 46 Bear / ラン徹底警戒'
      };
    }
    if (grp === 'special') {
      return {
        aim: `${fm}隊形からランのフェイクやスクリーンで守備の勢いを逆手に取る心理戦プレイ。`,
        situations: '1st&10 / ブリッツが予想される場面 / 敵陣レッドゾーン',
        goodVs: 'ブリッツ多用 / 46 Bear / ラン警戒',
        badVs: '冷静なゾーン守備 / Dime'
      };
    }
    if (play.category === 'long') {
      return {
        aim: `${fm}隊形から${play.primary}の縦突破で一撃ビッグゲイン・TDを狙うハイリスク高火力パス。`,
        situations: '2nd&ショート / 残り2分以下の逆転ドライブ / 前傾守備の裏突き',
        goodVs: 'Goal Line / 46 Bear / Cover 0 ブリッツ',
        badVs: 'Prevent / Cover 4 ゾーン / 強風・雪'
      };
    }
    if (play.category === 'short') {
      return {
        aim: `${fm}隊形から素早く${play.primary}へ繋ぎ、パスラッシュを受ける前に安定して前進するクイックパス。`,
        situations: '3rd&ショート〜ミドル / ブリッツ対策 / 悪天候時の堅実な前進',
        goodVs: 'Prevent / ブリッツ / 深いゾーン',
        badVs: 'プレスマン / タイトカバー'
      };
    }
    return {
      aim: `${fm}隊形から中距離ゾーンの隙間を突き、ファーストダウン更新を狙うバランス型パス。`,
      situations: '2nd&ミドル / 3rd&ミドル〜ロング / 敵陣ドライブ',
      goodVs: 'ラン警戒 / 4-3・3-4 標準隊形',
      badVs: 'Dime・Nickel のゾーン守備'
    };
  } else {
    const fm = play.formation, con = play.concept;
    if (con === 'blitz') {
      return {
        aim: `${fm}からラインバッカーやDBを突撃させ、QBサックやロスタックルを一気に狙う攻撃的守備。`,
        situations: '3rd&ロング / 相手自陣深くでのプレッシャー / 流れを変えたい場面',
        goodVs: 'ドロップバックの深いロングパス / 標準パス',
        badVs: 'PA・スクリーン / クイックスラント'
      };
    }
    if (con === 'runstop') {
      return {
        aim: `${fm}のフロントを厚くしてA/Bギャップを封鎖し、相手のランプレイをマイナスヤードに抑え込む。`,
        situations: 'ゴール前 / 3rd&ショート / 強風・雪のラン中心展開',
        goodVs: 'Jumbo / I-Form / 中央ダイブ系',
        badVs: 'Spread・Empty のパス / プレイアクション'
      };
    }
    if (con === 'zone' || fm === 'Prevent') {
      return {
        aim: `${fm}でフィールド後方をエリア分担して守り、ビッグプレイ防止とインターセプトを狙う堅実守備。`,
        situations: '3rd&ロング / リード終盤 / パス重視チーム戦',
        goodVs: 'ロングパス / Spread・Empty パス',
        badVs: 'Jumbo・I-Form のパワーラン / 浅いチェックダウン'
      };
    }
    return {
      aim: `${fm}から各レシーバーに1対1で張り付き、ショート〜ミドルパスのタイミングを狂わせる基本守備。`,
      situations: '1st&10 / バランス展開 / 相手WRより自軍DBのスピードが勝るとき',
      goodVs: 'クイックパス / ミドルパス',
      badVs: 'クロスルート / 俊足WRのスピード勝負'
    };
  }
}

// ミニ戦術図SVG生成（攻撃ルート / 守備アサインメント）
function createMiniDiagramSVG(play, isOff, teamColor = '#2563eb') {
  const W = 136, H = 104;
  const mapX = (x) => (x / FIELD_W) * W;
  const mapY = (y) => Math.max(6, Math.min(H - 6, ((y - 9) / 36) * H));
  const losY = mapY(LOS_SCREEN_Y);

  let inner = `
    <rect width="${W}" height="${H}" rx="6" fill="#15803d"/>
    <line x1="0" y1="${losY}" x2="${W}" y2="${losY}" stroke="#38bdf8" stroke-width="1.6"/>
    <line x1="0" y1="${mapY(LOS_SCREEN_Y - 10)}" x2="${W}" y2="${mapY(LOS_SCREEN_Y - 10)}" stroke="#facc15" stroke-width="1.2" stroke-dasharray="3,2"/>
  `;

  if (isOff) {
    const coords = getOffenseFormationCoords(play.formation);
    // ルート描画
    ['RB','WR1','WR2','WR3','TE','QB'].forEach(id => {
      const start = coords[id];
      const pts = (play.routes && play.routes[id]) || [];
      if (!start || pts.length === 0) return;
      const isPri = id === play.primary, isSec = id === play.secondary;
      const col = isPri ? '#facc15' : (isSec ? '#38bdf8' : 'rgba(255,255,255,0.55)');
      const sw = isPri ? 2.2 : (isSec ? 1.5 : 1.0);
      const dash = isPri ? '' : 'stroke-dasharray="3,2"';
      const dStr = `M${mapX(start[0]).toFixed(1)},${mapY(start[1]).toFixed(1)} ` + pts.map(p => `L${mapX(p.x).toFixed(1)},${mapY(p.y).toFixed(1)}`).join(' ');
      inner += `<path d="${dStr}" fill="none" stroke="${col}" stroke-width="${sw}" ${dash} stroke-linecap="round" stroke-linejoin="round"/>`;
      const last = pts[pts.length - 1];
      inner += `<circle cx="${mapX(last.x).toFixed(1)}" cy="${mapY(last.y).toFixed(1)}" r="${isPri ? 2.6 : 1.8}" fill="${col}"/>`;
    });
    // 選手ドット
    Object.keys(coords).forEach(id => {
      const [x, y] = coords[id];
      const isOL = ['C','LG','RG','LT','RT'].includes(id);
      const isPri = id === play.primary;
      inner += `<circle cx="${mapX(x).toFixed(1)}" cy="${mapY(y).toFixed(1)}" r="${isOL ? 2.8 : 3.4}" fill="${isOL ? '#475569' : teamColor}" stroke="${isPri ? '#facc15' : '#fff'}" stroke-width="${isPri ? 1.5 : 0.9}"/>`;
    });
  } else {
    const layout = getDefenseFormationCoords(play.formation, play);
    // 守備アサインメント（ゾーン円 / ブリッツ線）
    layout.forEach(d => {
      const x1 = mapX(d.x), y1 = mapY(d.y);
      if (d.blitz || d.role === 'DL') {
        inner += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${mapX(FIELD_W/2).toFixed(1)}" y2="${(losY + 8).toFixed(1)}" stroke="#f87171" stroke-width="${d.blitz ? 1.8 : 1.0}" stroke-dasharray="${d.blitz ? '' : '2,2'}"/>`;
      } else if (d.zoneX && !d.mark) {
        const zx = mapX(d.zoneX), zy = mapY(d.zoneY);
        inner += `<ellipse cx="${zx.toFixed(1)}" cy="${zy.toFixed(1)}" rx="12" ry="7" fill="rgba(56,189,248,0.22)" stroke="#38bdf8" stroke-width="0.9"/>`;
        inner += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${zx.toFixed(1)}" y2="${zy.toFixed(1)}" stroke="#38bdf8" stroke-width="1.0"/>`;
      } else if (d.mark) {
        inner += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x1.toFixed(1)}" y2="${(losY + 3).toFixed(1)}" stroke="#facc15" stroke-width="1.1" stroke-dasharray="2,2"/>`;
      }
    });
    layout.forEach(d => {
      inner += `<circle cx="${mapX(d.x).toFixed(1)}" cy="${mapY(d.y).toFixed(1)}" r="3.2" fill="#dc2626" stroke="#fff" stroke-width="0.9"/>`;
    });
  }

  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" style="border-radius:6px;border:1px solid #334155;flex-shrink:0;" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;
}

// 5角形レーダーチャートSVG生成
function createRadarSVG(defs, metrics, color = '#38bdf8') {
  const cx = 62, cy = 58, maxR = 38;
  const pt = (i, r) => {
    const ang = -Math.PI / 2 + (i * Math.PI * 2) / 5;
    return [cx + Math.cos(ang) * r, cy + Math.sin(ang) * r];
  };
  let grid = '';
  [0.33, 0.66, 1.0].forEach(f => {
    const pts = defs.map((_, i) => pt(i, maxR * f).map(v => v.toFixed(1)).join(',')).join(' ');
    grid += `<polygon points="${pts}" fill="none" stroke="#2a3b55" stroke-width="0.9"/>`;
  });
  defs.forEach((d, i) => {
    const [x, y] = pt(i, maxR);
    const [lx, ly] = pt(i, maxR + 12);
    grid += `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#2a3b55" stroke-width="0.8"/>`;
    grid += `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" dominant-baseline="middle" font-size="7.2" font-weight="800" fill="#cbd5e1">${d.label.slice(0,4)}</text>`;
  });
  const dataPts = defs.map((d, i) => pt(i, maxR * ((metrics[d.key] || 50) / 100)).map(v => v.toFixed(1)).join(',')).join(' ');
  return `<svg viewBox="0 0 124 116" width="124" height="116" style="flex-shrink:0;" xmlns="http://www.w3.org/2000/svg">
    ${grid}
    <polygon points="${dataPts}" fill="${color}" fill-opacity="0.32" stroke="${color}" stroke-width="2"/>
  </svg>`;
}

// プレイブック詳細モーダルを開く
function openPlaybookDetailModal(play, isOff) {
  const uTeam = getTeam(appState.userTeamId);
  const metrics = isOff ? getOffenseMetrics(play) : getDefenseMetrics(play);
  const mDefs = isOff ? OFF_METRIC_DEFS : DEF_METRIC_DEFS;
  const fit = getPlayRequirementsAndFit(play, isOff, uTeam);
  const guide = getPlayTacticalGuide(play, isOff);
  const accent = isOff ? '#38bdf8' : '#f87171';

  const barsHtml = mDefs.map(d => {
    const v = metrics[d.key];
    const col = v >= 82 ? '#facc15' : (v >= 68 ? '#22c55e' : (v >= 55 ? '#38bdf8' : '#94a3b8'));
    return `
      <div class="stat-row">
        <div class="stat-head"><span style="color:#cbd5e1;">${d.label}</span><span>${renderRankBadge(v)}</span></div>
        <div class="stat-bar-bg"><div class="stat-bar-fill" style="width:${v}%;background:${col};"></div></div>
      </div>
    `;
  }).join('');

  const reqHtml = fit.reqs.map(r => `<span class="pb-req-pill">${r.text} ${renderRankBadge(r.val)}</span>`).join('');

  // 実績データ取得
  let recordHtml = '';
  if (isOff) {
    const st = (appState.playStats && appState.playStats.offense[play.id]) || { calls:0, successes:0, totalYards:0, maxYards:0, tds:0, turnovers:0 };
    const avg = st.calls > 0 ? (st.totalYards / st.calls).toFixed(1) : '--';
    const rate = st.calls > 0 ? Math.round((st.successes / st.calls) * 100) + '%' : '--';
    const maxY = st.calls > 0 ? `${st.maxYards}YD` : '--';
    recordHtml = `
      <div class="pb-record-grid">
        <div class="pb-rec-box"><div class="pb-rec-lbl">実行回数</div><div class="pb-rec-val">${st.calls}回</div></div>
        <div class="pb-rec-box"><div class="pb-rec-lbl">成功率</div><div class="pb-rec-val" style="color:#4ade80;">${rate}</div></div>
        <div class="pb-rec-box"><div class="pb-rec-lbl">平均獲得</div><div class="pb-rec-val" style="color:#38bdf8;">${avg}${st.calls>0?'YD':''}</div></div>
        <div class="pb-rec-box"><div class="pb-rec-lbl">最大獲得</div><div class="pb-rec-val">${maxY}</div></div>
        <div class="pb-rec-box"><div class="pb-rec-lbl">TD数</div><div class="pb-rec-val" style="color:#facc15;">${st.tds}</div></div>
        <div class="pb-rec-box"><div class="pb-rec-lbl">TO(失策)</div><div class="pb-rec-val" style="color:#f87171;">${st.turnovers}</div></div>
      </div>
    `;
  } else {
    const st = (appState.playStats && appState.playStats.defense[play.id]) || { calls:0, stops:0, totalYardsAllowed:0, sacks:0, turnovers:0 };
    const avg = st.calls > 0 ? (st.totalYardsAllowed / st.calls).toFixed(1) : '--';
    const stopRate = st.calls > 0 ? Math.round((st.stops / st.calls) * 100) + '%' : '--';
    recordHtml = `
      <div class="pb-record-grid">
        <div class="pb-rec-box"><div class="pb-rec-lbl">実行回数</div><div class="pb-rec-val">${st.calls}回</div></div>
        <div class="pb-rec-box"><div class="pb-rec-lbl">阻止率(≦3YD)</div><div class="pb-rec-val" style="color:#4ade80;">${stopRate}</div></div>
        <div class="pb-rec-box"><div class="pb-rec-lbl">平均被YD</div><div class="pb-rec-val" style="color:#38bdf8;">${avg}${st.calls>0?'YD':''}</div></div>
        <div class="pb-rec-box"><div class="pb-rec-lbl">サック数</div><div class="pb-rec-val" style="color:#facc15;">${st.sacks}</div></div>
        <div class="pb-rec-box"><div class="pb-rec-lbl">TO奪取</div><div class="pb-rec-val" style="color:#4ade80;">${st.turnovers}</div></div>
        <div class="pb-rec-box"><div class="pb-rec-lbl">自軍適性</div><div class="pb-rec-val">${fit.rank} (${fit.fitPct}%)</div></div>
      </div>
    `;
  }

  const overlay = document.getElementById('modal-overlay');
  const body = document.getElementById('modal-body');
  body.innerHTML = `
    <div class="section-title">
      <span>${isOff ? '🏈' : '🛡️'} ${play.name}</span>
      <span class="rank-badge rank-${fit.rank}">自軍適性 ${fit.rank} (${fit.fitPct}%)</span>
    </div>

    <div class="pb-detail-hero">
      ${createMiniDiagramSVG(play, isOff, uTeam.color1)}
      <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:4px;">
        <div style="font-size:0.88rem;font-weight:800;color:var(--gold);">隊形: ${play.formation}</div>
        <div class="small-hint" style="color:#e2e8f0;">${guide.aim}</div>
        <div class="small-hint"><b style="color:#4ade80;">得意:</b> ${guide.goodVs}</div>
        <div class="small-hint"><b style="color:#f87171;">苦手:</b> ${guide.badVs}</div>
      </div>
    </div>

    <div class="small-hint" style="margin-bottom:8px;"><b>推奨状況:</b> ${guide.situations}</div>

    <div style="display:flex;gap:8px;align-items:center;background:#0b111c;border:1px solid var(--border);border-radius:8px;padding:7px;margin-bottom:8px;">
      ${createRadarSVG(mDefs, metrics, accent)}
      <div style="flex:1;display:flex;flex-direction:column;gap:4px;">${barsHtml}</div>
    </div>

    <div style="margin-bottom:9px;">
      <div class="small-hint" style="font-weight:800;color:var(--cyan);margin-bottom:4px;">求められる重要能力トップ3（現在の自軍数値）:</div>
      <div class="row-flex">${reqHtml}</div>
    </div>

    <div style="margin-bottom:10px;">
      <div class="small-hint" style="font-weight:800;color:var(--gold);">📊 この作戦の通算実績:</div>
      ${recordHtml}
    </div>

    <div class="row-flex" style="justify-content:space-between;">
      <button class="btn btn-gold" id="pb-set-game" style="flex:1;">🏈 この作戦を試合画面にセット</button>
      <button class="btn" id="pb-close">閉じる</button>
    </div>
  `;
  overlay.classList.add('open');
  body.querySelector('#pb-close').onclick = () => overlay.classList.remove('open');
  body.querySelector('#pb-set-game').onclick = () => {
    if (isOff) {
      match.offFormFilter = play.formation === 'Custom' ? 'Custom' : play.formation;
      if (play.playGroup) match.offGroupFilter = play.playGroup;
      match.selectedOffPlayId = play.id;
    } else {
      match.defFormFilter = play.formation;
      match.defConceptFilter = play.concept;
      match.selectedDefPlayId = play.id;
    }
    overlay.classList.remove('open');
    switchMainTab('game');
    setupFormation();
  };
}

function renderPlaybookSummaryCard() {
  const offMap = (appState.playStats && appState.playStats.offense) || {};
  const defMap = (appState.playStats && appState.playStats.defense) || {};
  const allOff = getAllOffensePlays();

  // 1. 最も多く使った作戦（攻守合計）
  let topUsedName = 'まだ記録なし', topUsedSub = '試合で自動記録';
  let maxCalls = 0;
  allOff.forEach(p => {
    const c = (offMap[p.id] && offMap[p.id].calls) || 0;
    if (c > maxCalls) { maxCalls = c; topUsedName = p.name; topUsedSub = `攻撃 ${c}回`; }
  });
  DEFENSE_PLAYBOOK.forEach(d => {
    const c = (defMap[d.id] && defMap[d.id].calls) || 0;
    if (c > maxCalls) { maxCalls = c; topUsedName = d.name; topUsedSub = `守備 ${c}回`; }
  });

  // 2. 平均獲得ヤードTOP（攻撃）
  let topAvgName = '--', topAvgSub = '記録なし', bestAvg = -99;
  allOff.forEach(p => {
    const st = offMap[p.id];
    if (st && st.calls >= 1) {
      const avg = st.totalYards / st.calls;
      if (avg > bestAvg) { bestAvg = avg; topAvgName = p.name; topAvgSub = `平均 ${avg.toFixed(1)}YD (${st.calls}回)`; }
    }
  });

  // 3. 阻止率TOP（守備）
  let topStopName = '--', topStopSub = '記録なし', bestStop = -1;
  DEFENSE_PLAYBOOK.forEach(d => {
    const st = defMap[d.id];
    if (st && st.calls >= 1) {
      const rate = (st.stops / st.calls) * 100;
      if (rate > bestStop) { bestStop = rate; topStopName = d.name; topStopSub = `阻止率 ${Math.round(rate)}% (${st.calls}回)`; }
    }
  });

  return `
    <div class="section-card">
      <div class="section-title">
        <span>🏆 プレイブック通算実績ランキング</span>
        <button class="btn btn-red btn-sm" id="pb-reset-stats">実績リセット</button>
      </div>
      <div class="pb-summary-grid">
        <div class="pb-sum-card">
          <div class="pb-sum-lbl">よく使う作戦</div>
          <div class="pb-sum-val">${topUsedName}</div>
          <div class="pb-sum-sub">${topUsedSub}</div>
        </div>
        <div class="pb-sum-card">
          <div class="pb-sum-lbl">平均獲得YD TOP</div>
          <div class="pb-sum-val">${topAvgName}</div>
          <div class="pb-sum-sub">${topAvgSub}</div>
        </div>
        <div class="pb-sum-card">
          <div class="pb-sum-lbl">守備阻止率 TOP</div>
          <div class="pb-sum-val">${topStopName}</div>
          <div class="pb-sum-sub">${topStopSub}</div>
        </div>
      </div>
    </div>
  `;
}

function renderPlaybookView() {
  const el = document.getElementById('playbook-sub-content');
  const uTeam = getTeam(appState.userTeamId);

  if (pbSubTab === 'manual') {
    renderManualGuideTab(el);
    return;
  }
  if (pbSubTab === 'off') {
    const allOff = getAllOffensePlays();
    const offStats = (appState.playStats && appState.playStats.offense) || {};
    let list = allOff.filter(p => {
      const okF = pbOffForm === 'ALL' || p.formation === pbOffForm;
      const okG = pbOffGroup === 'ALL' || (p.playGroup || (p.type === 'run' ? 'run' : 'pass')) === pbOffGroup;
      return okF && okG;
    }).map(p => {
      const fit = getPlayRequirementsAndFit(p, true, uTeam);
      const st = offStats[p.id] || { calls: 0, successes: 0, totalYards: 0 };
      const avg = st.calls > 0 ? st.totalYards / st.calls : -99;
      return { play: p, fit, st, avg };
    });

    if (pbOffSort === 'fit') list.sort((a, b) => b.fit.fitPct - a.fit.fitPct);
    else if (pbOffSort === 'calls') list.sort((a, b) => b.st.calls - a.st.calls);
    else if (pbOffSort === 'avg') list.sort((a, b) => b.avg - a.avg);

    const curOffForms = [...new Set(allOff.map(p => p.formation).filter(Boolean))];
    if (pbOffForm !== 'ALL' && !curOffForms.includes(pbOffForm)) pbOffForm = 'ALL';
    const formOpts = ['ALL', ...curOffForms].map(f => `<option value="${f}" ${pbOffForm===f?'selected':''}>隊形: ${f==='ALL'?'すべて':f}</option>`).join('');
    const cardsHtml = list.map(item => {
      const p = item.play, st = item.st;
      const avgTxt = st.calls > 0 ? `平均${(st.totalYards / st.calls).toFixed(1)}YD` : '未実行';
      const sucTxt = st.calls > 0 ? `成功${Math.round((st.successes / st.calls) * 100)}%` : `適性${item.fit.fitPct}%`;
      return `
        <div class="pb-card" data-pb-off="${p.id}">
          <div class="pb-card-top">
            <div class="pb-card-name">${p.name}</div>
            <span class="rank-badge rank-${item.fit.rank}">${item.fit.rank}</span>
          </div>
          <div class="pb-card-meta">${p.formation} • ${p.type==='run'?'🏃ラン':'🏈パス'} (${p.primary})</div>
          <div class="pb-mini-stats">
            <span>${st.calls}回</span><span>${avgTxt}</span><span>${sucTxt}</span>
          </div>
        </div>
      `;
    }).join('');

    el.innerHTML = `
      ${renderPlaybookSummaryCard()}
      <div class="section-card">
        <div class="section-title"><span>🏈 攻撃プレイブック (${list.length}件)</span></div>
        <div class="row-flex" style="margin-bottom:8px;">
          <select id="pb-off-form" class="input-dark" style="flex:1;">${formOpts}</select>
          <select id="pb-off-grp" class="input-dark" style="flex:0.8;">
            <option value="ALL" ${pbOffGroup==='ALL'?'selected':''}>種別: 全</option>
            <option value="run" ${pbOffGroup==='run'?'selected':''}>🏃 ラン</option>
            <option value="pass" ${pbOffGroup==='pass'?'selected':''}>🏈 パス</option>
            <option value="special" ${pbOffGroup==='special'?'selected':''}>✨ 特殊・PA</option>
          </select>
          <select id="pb-off-sort" class="input-dark" style="flex:0.85;">
            <option value="default" ${pbOffSort==='default'?'selected':''}>標準順</option>
            <option value="fit" ${pbOffSort==='fit'?'selected':''}>自軍適性順</option>
            <option value="calls" ${pbOffSort==='calls'?'selected':''}>使用回数順</option>
            <option value="avg" ${pbOffSort==='avg'?'selected':''}>平均YD順</option>
          </select>
        </div>
        <div class="pb-list-grid">${cardsHtml}</div>
      </div>
    `;

    el.querySelector('#pb-off-form').onchange = (e) => { pbOffForm = e.target.value; renderPlaybookView(); };
    el.querySelector('#pb-off-grp').onchange = (e) => { pbOffGroup = e.target.value; renderPlaybookView(); };
    el.querySelector('#pb-off-sort').onchange = (e) => { pbOffSort = e.target.value; renderPlaybookView(); };
    el.querySelectorAll('[data-pb-off]').forEach(c => {
      c.onclick = () => {
        const found = allOff.find(x => x.id === c.dataset.pbOff);
        if (found) openPlaybookDetailModal(found, true);
      };
    });
  } else if (pbSubTab === 'def') {
    const defStats = (appState.playStats && appState.playStats.defense) || {};
    const allDefList = getTeamDefensePlays(uTeam);
    let list = allDefList.filter(d => {
      const okF = pbDefForm === 'ALL' || d.formation === pbDefForm;
      const okC = pbDefConcept === 'ALL' || d.concept === pbDefConcept;
      return okF && okC;
    }).map(d => {
      const fit = getPlayRequirementsAndFit(d, false, uTeam);
      const st = defStats[d.id] || { calls: 0, stops: 0, totalYardsAllowed: 0 };
      const stopRate = st.calls > 0 ? (st.stops / st.calls) * 100 : -1;
      return { play: d, fit, st, stopRate };
    });

    if (pbDefSort === 'fit') list.sort((a, b) => b.fit.fitPct - a.fit.fitPct);
    else if (pbDefSort === 'calls') list.sort((a, b) => b.st.calls - a.st.calls);
    else if (pbDefSort === 'stop') list.sort((a, b) => b.stopRate - a.stopRate);

    const curDefForms = [...new Set(allDefList.map(d => d.formation).filter(Boolean))];
    if (pbDefForm !== 'ALL' && !curDefForms.includes(pbDefForm)) pbDefForm = 'ALL';
    const formOpts = ['ALL', ...curDefForms].map(f => `<option value="${f}" ${pbDefForm===f?'selected':''}>隊形: ${f==='ALL'?'すべて':f}</option>`).join('');
    const cardsHtml = list.map(item => {
      const d = item.play, st = item.st;
      const avgTxt = st.calls > 0 ? `被${(st.totalYardsAllowed / st.calls).toFixed(1)}YD` : '未実行';
      const stpTxt = st.calls > 0 ? `阻止${Math.round(item.stopRate)}%` : `適性${item.fit.fitPct}%`;
      return `
        <div class="pb-card" data-pb-def="${d.id}">
          <div class="pb-card-top">
            <div class="pb-card-name">🛡️ ${d.name}</div>
            <span class="rank-badge rank-${item.fit.rank}">${item.fit.rank}</span>
          </div>
          <div class="pb-card-meta">${d.tag}</div>
          <div class="pb-mini-stats">
            <span>${st.calls}回</span><span>${avgTxt}</span><span>${stpTxt}</span>
          </div>
        </div>
      `;
    }).join('');

    el.innerHTML = `
      ${renderPlaybookSummaryCard()}
      <div class="section-card">
        <div class="section-title"><span>🛡️ 守備プレイブック (${list.length}件)</span></div>
        <div class="row-flex" style="margin-bottom:8px;">
          <select id="pb-def-form" class="input-dark" style="flex:1;">${formOpts}</select>
          <select id="pb-def-con" class="input-dark" style="flex:0.85;">
            <option value="ALL" ${pbDefConcept==='ALL'?'selected':''}>方針: 全</option>
            <option value="man" ${pbDefConcept==='man'?'selected':''}>👤 マン</option>
            <option value="zone" ${pbDefConcept==='zone'?'selected':''}>🛡️ ゾーン</option>
            <option value="blitz" ${pbDefConcept==='blitz'?'selected':''}>🔥 ブリッツ</option>
            <option value="runstop" ${pbDefConcept==='runstop'?'selected':''}>🧱 ラン警戒</option>
          </select>
          <select id="pb-def-sort" class="input-dark" style="flex:0.85;">
            <option value="default" ${pbDefSort==='default'?'selected':''}>標準順</option>
            <option value="fit" ${pbDefSort==='fit'?'selected':''}>自軍適性順</option>
            <option value="calls" ${pbDefSort==='calls'?'selected':''}>使用回数順</option>
            <option value="stop" ${pbDefSort==='stop'?'selected':''}>阻止率順</option>
          </select>
        </div>
        <div class="pb-list-grid">${cardsHtml}</div>
      </div>
    `;

    el.querySelector('#pb-def-form').onchange = (e) => { pbDefForm = e.target.value; renderPlaybookView(); };
    el.querySelector('#pb-def-con').onchange = (e) => { pbDefConcept = e.target.value; renderPlaybookView(); };
    el.querySelector('#pb-def-sort').onchange = (e) => { pbDefSort = e.target.value; renderPlaybookView(); };
    el.querySelectorAll('[data-pb-def]').forEach(c => {
      c.onclick = () => {
        const found = getTeamDefensePlays(uTeam).find(x => x.id === c.dataset.pbDef);
        if (found) openPlaybookDetailModal(found, false);
      };
    });
  } else {
    // フォーメーション＆相性ガイド
    const buildMatrix = (grpLabel, grpKey) => {
      let m = `<table class="matrix-table"><thead><tr><th>${grpLabel}＼守備</th>`;
      DEF_FORMATIONS.forEach(df => m += `<th>${df.replace('Goal Line','GL').replace('46 Bear','46')}</th>`);
      m += '</tr></thead><tbody>';
      OFF_FORMATIONS.forEach(of => {
        m += `<tr><th style="text-align:left;padding-left:4px;">${of}</th>`;
        DEF_FORMATIONS.forEach(df => {
          const dummyOff = { formation: of, playGroup: grpKey, category: grpKey === 'pass' ? 'mid' : grpKey, type: grpKey === 'run' ? 'run' : 'pass' };
          const dummyDef = { formation: df, concept: df === 'Goal Line' ? 'runstop' : (df === 'Prevent' ? 'zone' : 'man') };
          const ev = evaluateTacticalMatchup(dummyOff, dummyDef);
          const cls = ev.pct >= 10 ? 'mx-pos' : (ev.pct <= -10 ? 'mx-neg' : 'mx-neu');
          m += `<td class="${cls}">${ev.pct > 0 ? '+' : ''}${ev.pct}%</td>`;
        });
        m += '</tr>';
      });
      m += '</tbody></table>';
      return m;
    };

    const offGuides = [
      ['I-Form', 'QBの背後にFBとRBが縦並び。中央突破ランとプレイアクションの王道隊形。'],
      ['Singleback', '1RB＋1TE＋3WRの万能バランス隊形。ラン・パスどちらも読まれにくい。'],
      ['Pro Set', 'バック2人が左右に並ぶクラシック隊形。カウンターランとフラットパスに強い。'],
      ['Shotgun', 'QBが深く構えパス視野を広く確保。パス保護とドローランの両立が可能。'],
      ['Spread', 'レシーバーを広く展開して守備ボックスを薄くする現代的オフェンス。'],
      ['Empty', '5人全員がレシーバーの完全パス特化隊形。前傾守備の裏を突く破壊力が魅力。'],
      ['Pistol', 'Shotgunの中間距離＋縦並びRB。ランの勢いとパス視野を両立。'],
      ['Jumbo', 'ライン周囲にブロッカーを密集させる超重量ラン隊形。ショートヤーデージ最強。']
    ];
    const defGuides = [
      ['4-3', '4DL＋3LBの標準バランス守備。ランとパスの両方に安定した対応力。'],
      ['3-4', '3DL＋4LBでどこからブリッツが来るか読まれにくい変幻自在のフロント。'],
      ['Nickel', 'DBを5人に増員した現代の標準パス対応隊形。3WRオフェンスに最適。'],
      ['Dime', 'DBを6人に増員したパス特化布陣。Spread/Emptyを封じるがヘビーランに弱い。'],
      ['46 Bear', 'ボックス内に8人密集させる超攻撃的プレッシャー隊形。ラン・サックに強いが裏に弱い。'],
      ['Goal Line', '5DLの超前傾ラン封じ隊形。ゴール前・ショートダウン専用。'],
      ['Prevent', 'ディープゾーンを4人で固める長距離パス完全封鎖隊形。']
    ];

    el.innerHTML = `
      <div class="section-card">
        <div class="section-title"><span>📐 フォーメーション相性マトリクス（ラン時）</span></div>
        <p class="small-hint" style="margin-bottom:6px;">緑(+%)は攻撃有利、赤(-%)は守備有利。さらに守備コンセプト（ラン警戒・ブリッツ等）で変動します。</p>
        <div style="overflow-x:auto;">${buildMatrix('ラン隊形', 'run')}</div>
      </div>

      <div class="section-card">
        <div class="section-title"><span>📐 フォーメーション相性マトリクス（パス時）</span></div>
        <div style="overflow-x:auto;">${buildMatrix('パス隊形', 'pass')}</div>
      </div>

      <div class="section-card">
        <div class="section-title"><span>🏈 攻撃8フォーメーションの特徴</span></div>
        ${offGuides.map(([k, v]) => `<div class="small-hint" style="margin-bottom:5px;"><b style="color:var(--gold);">${k}:</b> ${v}</div>`).join('')}
      </div>

      <div class="section-card">
        <div class="section-title"><span>🛡️ 守備7フォーメーションの特徴</span></div>
        ${defGuides.map(([k, v]) => `<div class="small-hint" style="margin-bottom:5px;"><b style="color:#f87171;">${k}:</b> ${v}</div>`).join('')}
      </div>
    `;
  }

  const rstBtn = el.querySelector('#pb-reset-stats');
  if (rstBtn) {
    rstBtn.onclick = () => {
      if (confirm('記録されているすべての作戦実績をリセットしますか？')) {
        appState.playStats = { offense: {}, defense: {} };
        saveState();
        renderPlaybookView();
      }
    };
  }
}

function switchPlaybookUnifiedSub(sub) {
  pbSubTab = sub;
  document.querySelectorAll('#pb-sub-tabs .sub-tab').forEach(x => x.classList.toggle('active', x.dataset.pbsub === sub));
  const pbBody = document.getElementById('playbook-sub-content');
  const dv = document.getElementById('tac-view-design');
  const pv = document.getElementById('tac-view-plan');
  const isDes = (sub === 'design'), isPln = (sub === 'plan');
  if (pbBody) pbBody.style.display = (!isDes && !isPln) ? 'block' : 'none';
  if (dv) dv.style.display = isDes ? 'flex' : 'none';
  if (pv) pv.style.display = isPln ? 'block' : 'none';
  if (isDes) { tacticsSubTab = 'design'; resizeDesignCanvas(); renderSavedPlayChips(); }
  else if (isPln) { tacticsSubTab = 'plan'; renderGamePlanTable(); }
  else { renderPlaybookView(); }
}
document.querySelectorAll('#pb-sub-tabs .sub-tab').forEach(st => {
  st.onclick = () => switchPlaybookUnifiedSub(st.dataset.pbsub);
});


// =========================================================================
// 9.8 時期・場面ステータスバー / クラブハウス / フロントオフィス / 総合ガイド
// =========================================================================
let hubSceneTab = 'warroom'; // 'warroom' (現場・作戦会議) | 'frontoffice' (経営・人事ルーム)
let officeSubTab = 'coaches'; // 'coaches' | 'trade' | 'facility' | 'sponsors'
let clubTrainTab = 'off';
let clubTrainForm = 'I-Form';
let clubTrainDefForm = '4-3';
let guideSection = 'howto_basic';

function updateModeStripUI() {
  const strip = document.getElementById('mode-strip');
  const txt = document.getElementById('mode-strip-text');
  const btn = document.getElementById('mode-jump-btn');
  const navIco = document.getElementById('nav-hub-ico');
  const navLbl = document.getElementById('nav-hub-lbl');
  if (!strip || !txt || !btn) return;

  const sd = appState.seasonData || {};
  if (appState.gameMode === 'offseason') {
    strip.className = 'mode-offseason';
    txt.textContent = `🏢 シーズンオフ【フロントオフィス】${sd.year || 2026} オフ編成・契約`;
    btn.textContent = '🏢 拠点へ';
    btn.onclick = () => switchMainTab('hub');
    if (navIco) navIco.textContent = '🏢';
    if (navLbl) navLbl.textContent = '拠点';
  } else if (appState.seasonScene === 'gameday') {
    strip.className = 'mode-gameday';
    const wk = sd.phase === 'regular' ? `Week ${sd.currentWeek}` : (sd.phase === 'playoffs' ? 'プレイオフ' : '試合');
    const spTxt = (match.seasonContext && match.seasonContext.spotPrize) ? ` • 💰+$${match.seasonContext.spotPrize.prizeAmt.toFixed(1)}M` : '';
    if (match.gameOver) {
      txt.textContent = `🏁 試合終了【FINAL】${wk}${spTxt}`;
      btn.style.display = 'inline-block';
      btn.textContent = '🏠 拠点へ戻る';
      btn.onclick = () => { appState.seasonScene = 'clubhouse'; updateModeStripUI(); switchMainTab('hub'); };
    } else {
      txt.textContent = `🏟️ GAMEDAY LIVE — ${wk} 試合進行中${spTxt}`;
      btn.style.display = 'inline-block';
      btn.textContent = '📊 試合スタッツ';
      btn.onclick = () => {
        switchMainTab('game');
        const drw = document.getElementById('live-stats-drawer');
        const lbl = document.getElementById('live-stats-toggle-lbl');
        if (drw) { const op = drw.classList.toggle('open'); if (lbl) lbl.textContent = op ? '▲ 閉じる' : '▼ 詳細'; updateLiveStatsUI(); }
      };
    }
    if (navIco) navIco.textContent = '🏠';
    if (navLbl) navLbl.textContent = '拠点';
  } else {
    strip.className = 'mode-clubhouse';
    const wk = sd.phase === 'regular' ? `Week ${sd.currentWeek}/${sd.totalWeeks}` : (sd.phase === 'playoffs' ? 'プレイオフ' : 'エキシビション');
    txt.textContent = `🏠 シーズン中【拠点】${wk} — 現場・作戦会議 / 経営・人事`;
    btn.textContent = '🏟️ フィールドへ';
    btn.onclick = () => { appState.seasonScene = 'gameday'; updateModeStripUI(); switchMainTab('game'); };
    if (navIco) navIco.textContent = '🏠';
    if (navLbl) navLbl.textContent = '拠点';
  }
}

function enterOffseasonOfficeMode() {
  appState.gameMode = 'offseason';
  hubSceneTab = 'frontoffice';
  officeSubTab = 'coaches';
  prepareOffseasonContractsAndSponsors();
  simulateCpuBlockbusterTrades(true);
  generateOffseasonCpuTradeOffers();
  startOffseasonDraft();
  updateModeStripUI();
  switchMainTab('hub');
  // シーズンオフ突入時は一大イベント「契約更改ルーム」独立画面を自動起動
  openContractEventScreen(true, true);
}

function getNextMatchPreview() {
  const sd = appState.seasonData || {};
  const uTeam = getTeam(appState.userTeamId);
  if (sd.phase === 'regular') {
    const wg = sd.schedule[sd.currentWeek - 1] || [];
    const idx = wg.findIndex(g => g.home === uTeam.id || g.away === uTeam.id);
    const g = wg[idx];
    if (g) {
      const userIsHome = (g.home === uTeam.id);
      const oppId = userIsHome ? g.away : g.home;
      return { type:'regular', week:sd.currentWeek, gameIdx:idx, userIsHome, oppTeam:getTeam(oppId), spotPrize: g.spotPrize || evaluateSpotSponsorForGame(g.home, g.away, sd.currentWeek), label:`Week ${sd.currentWeek}` };
    }
  } else if (sd.phase === 'playoffs' && sd.playoffs) {
    const rKeys = ['wc','div','conf','sb'];
    const rKey = rKeys[sd.playoffs.round];
    const games = sd.playoffs.games[rKey] || [];
    const idx = games.findIndex(g => !g.played && (g.home === uTeam.id || g.away === uTeam.id));
    const g = games[idx];
    if (g) {
      const userIsHome = (g.home === uTeam.id);
      const oppId = userIsHome ? g.away : g.home;
      return { type:'playoff', roundKey:rKey, matchIdx:idx, userIsHome, oppTeam:getTeam(oppId), spotPrize: evaluateSpotSponsorForGame(g.home, g.away, 18 + sd.playoffs.round), label:`プレイオフ (${rKey.toUpperCase()})` };
    }
  }
  return { type:'exhibition', userIsHome:true, oppTeam:getTeam(appState.oppTeamId), spotPrize: evaluateSpotSponsorForGame(uTeam.id, appState.oppTeamId, 1), label:'エキシビション' };
}

function renderHubSceneSwitchBar(uTeam) {
  const expCnt = uTeam.roster.filter(p => (p.contractYears || 0) === 0).length;
  const injCnt = uTeam.roster.filter(p => p.injuredWeeks > 0).length;
  return `
    <div class="hub-scene-bar">
      <button class="hub-scene-btn warroom ${hubSceneTab==='warroom'?'active':''}" id="btn-scene-warroom">
        📋 現場・作戦会議 ${injCnt>0 ? `<span class="inj-tag">傷${injCnt}</span>` : ''}
      </button>
      <button class="hub-scene-btn frontoffice ${hubSceneTab==='frontoffice'?'active':''}" id="btn-scene-frontoffice">
        💼 経営・人事ルーム ${expCnt>0 ? `<span class="contract-pill expiring">満了${expCnt}</span>` : ''}
      </button>
    </div>
  `;
}

function bindHubSceneSwitchBar(el) {
  const bW = el.querySelector('#btn-scene-warroom');
  const bF = el.querySelector('#btn-scene-frontoffice');
  if (bW) bW.onclick = () => { hubSceneTab = 'warroom'; renderHubView(); };
  if (bF) bF.onclick = () => { hubSceneTab = 'frontoffice'; renderHubView(); };
}

function isV86BrightView(scopeKey, seedNum = 1) {
  const yr = (appState.seasonData && appState.seasonData.year) || 2026;
  const keyOffset = String(scopeKey || '').split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  return ((Math.abs(Number(seedNum || 1)) + Math.abs(Number(yr)) + keyOffset) % 2 === 0);
}

function applyV86BrightSurface(containerEl, scopeKey, seedNum = 1) {
  if (!containerEl) return false;
  const isBright = isV86BrightView(scopeKey, seedNum);
  containerEl.classList.toggle('v86-light-mode', !!isBright);
  return !!isBright;
}

function renderHubView() {
  const el = document.getElementById('hub-content');
  if (!el) return;
  const sdH = appState.seasonData || {};
  const seedH = (sdH.year || 2026) + (sdH.currentWeek || 1);
  if (hubSceneTab === 'frontoffice') {
    el.classList.remove('v86-light-mode');
    el.classList.add('v88-office-light');
    el.classList.remove('ofc-coaches', 'ofc-facility', 'ofc-sponsors', 'ofc-trade');
    el.classList.add(`ofc-${officeSubTab || 'coaches'}`);
    renderFrontOfficeHub(el);
  } else {
    el.classList.remove('v88-office-light', 'ofc-coaches', 'ofc-facility', 'ofc-sponsors', 'ofc-trade');
    applyV86BrightSurface(el, 'hub_warroom', seedH);
    renderClubhouseHub(el);
  }
}

let clubSubTab = 'overview'; // 'overview' | 'scout' | 'roster' | 'training' | 'st'

// ==================== 📋 シーン1: 現場・作戦会議（チーム・戦術・成績推移 — 優雅なサブタブ分割） ====================
function renderClubhouseHub(el) {
  const uTeam = getTeam(appState.userTeamId);
  ensureTeamColorsAndFinance(uTeam);
  const sd = appState.seasonData || {};
  const isOff = (appState.gameMode === 'offseason');
  const nextM = getNextMatchPreview();
  const oTeam = nextM.oppTeam;
  const uR = calcTeamRatings(uTeam);
  const uHc = getHcTraitObj(uTeam.coach && uTeam.coach.trait);
  const oHc = getHcTraitObj(oTeam.coach && oTeam.coach.trait);
  const uRec = (sd.standings && sd.standings[uTeam.id]) || { w:0, l:0, t:0, pf:0, pa:0 };
  const injuredList = uTeam.roster.filter(p => p.injuredWeeks > 0);
  const venueTeam = nextM.userIsHome ? uTeam : oTeam;
  const previewW = rollWeatherForStadium(venueTeam, appState.season);
  const previewHTA = calcMatchHTA(venueTeam, nextM.userIsHome ? oTeam : uTeam, previewW);

  const activeFacs = FACILITY_DEFS.filter(f => getFacilityLevel(uTeam, f.id) > 0).map(f => `${f.icon}Lv.${getFacilityLevel(uTeam, f.id)}`).join(' / ') || '未建設（経営・人事ルームで投資可）';
  const coachStatusMsg = isOff
    ? `「${uTeam.name}、今季の戦績は<b>${uRec.w}勝${uRec.l}敗</b>だった。現在はシーズンオフ期間だ。『経営・人事ルーム』で契約更改やドラフトを終えたら、新シーズンへ挑もう！」`
    : `「${uTeam.name}、${nextM.label}に向けて準備はいいか？ ケミストリー<b>${valToRank(uR.chemistry)}</b>・規律<b>${valToRank(uR.discipline)}</b>。${injuredList.length > 0 ? `負傷者は${injuredList.length}名（軽傷は能力低下で出場可、重症は控え自動補充）。` : '全員万全だ！'} 施設: ${activeFacs}」`;

  const wt = appState.weeklyTraining || { offIds:[], defIds:[] };
  const poDirectBannerHtml = (sd.phase === 'playoffs' && sd.playoffs) ? `
    <div class="po-hub-direct-banner" id="hub-open-po-mode">
      ${AssetManager.getFirstAvailableSrc(['po_night_atmosphere', 'sb_opening_ceremony']) ? `<div class="art-banner-box" style="height:86px;margin-bottom:6px;"><img src="${AssetManager.getFirstAvailableSrc([sd.playoffs.round===3?'sb_opening_ceremony':'po_night_atmosphere', 'po_clutch_drive'])}" alt="Playoffs"><div class="art-banner-cap">🏆 POSTSEASON LIVE — タップでプレイオフ専用モードへ</div></div>` : ''}
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <div>
          <div style="font-size:0.95rem;font-weight:900;color:#fde047;">🏆 プレイオフ専用モード開催中！</div>
          <div class="small-hint" style="color:#fff;">トーナメント表・8角形比較・PO MVPレース・スーパーボウル開催地を見る</div>
        </div>
        <span class="btn btn-gold btn-sm">開く ▶</span>
      </div>
    </div>
  ` : ((sd.phase === 'regular' && sd.currentWeek >= 15 && AssetManager.getFirstAvailableSrc(['season_stretch_race', 'season_win_or_go_home'])) ? `
    <div class="art-banner-box" style="height:84px;margin-bottom:8px;">
      <img src="${AssetManager.getFirstAvailableSrc([sd.currentWeek===17?'season_win_or_go_home':'season_stretch_race', 'season_clinch_celebration'])}" alt="Stretch Run">
      <div class="art-banner-cap">🔥 WEEK ${sd.currentWeek} 終盤PO争い大一番 — ${sd.currentWeek===17?'WIN OR GO HOME!':'STRETCH RUN!'}</div>
    </div>
  ` : '');

  const spotHtml = (!isOff && nextM.spotPrize) ? `
    <div class="spot-banner">
      <div style="font-size:0.88rem;font-weight:900;color:#fde047;">💰 スポンサー特別マッチ！ ${nextM.spotPrize.kindLabel}</div>
      <div class="small-hint" style="color:#fff;margin-top:2px;">
        提供: <b>${nextM.spotPrize.sponsorIcon} ${nextM.spotPrize.sponsorName}</b> <span class="tier-tag ${nextM.spotPrize.tierCls}">${nextM.spotPrize.tierLabel}</span> — 勝利で <b>+$${nextM.spotPrize.prizeAmt.toFixed(1)}M</b>
      </div>
    </div>
  ` : '';

  const chBgm = SoundEngine.getHubBgmInfo(uTeam);
  const chBgmOn = !appState.soundMuted && !appState.bgmMuted;

  // 選択中のサブタブに応じて本体パネルのみを描画（1画面をスッキリ保つ）
  let subBodyHtml = '';
  if (clubSubTab === 'overview') {
    subBodyHtml = `
      <div class="hub-hero clubhouse-hero">
        <div class="section-title" style="margin-bottom:6px;">
          <span>📋 ${isOff ? 'シーズンオフ総括・戦術会議' : `${nextM.label} ゲームデイ準備`}</span>
          <span class="ovr-pill">総合 ${valToRank(getTeamOverall(uTeam))} (${uRec.w}勝${uRec.l}敗)</span>
        </div>
        ${poDirectBannerHtml}
        ${spotHtml}
        ${(() => {
          const isWk2OrLater = (sd.phase === 'playoffs') || (sd.phase === 'regular' && (sd.currentWeek || 1) >= 2);
          if (!isWk2OrLater || isOff || !oTeam) return '';
          try {
            const { rankMap, defs, totalN } = computeTeamSeason8MetricsRankings(sd);
            const hD = rankMap[uTeam.id], aD = rankMap[oTeam.id];
            if (!hD || !aD) return '';
            return `<div class="po-radar-box-inline">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
                <span style="font-size:0.78rem;font-weight:900;color:#0f172a;">📊 8項目マッチアップ比較（第${sd.currentWeek || 1}週 / 全${totalN}球団順位）</span>
              </div>
              ${createMatchup8RadarSVG(uTeam, oTeam, hD, aD, defs, totalN)}
              <div style="display:flex;justify-content:center;gap:14px;font-size:0.73rem;margin-top:4px;font-weight:900;color:#0f172a;">
                <span style="display:inline-flex;align-items:center;gap:4px;background:#ffffff;padding:2px 7px;border-radius:6px;border:1px solid #cbd5e1;"><span style="display:inline-block;width:11px;height:11px;border-radius:2px;background:${uTeam.color1||'#0284c7'};border:1.5px solid #0f172a;"></span>自軍 ${uTeam.abbr}</span>
                <span style="display:inline-flex;align-items:center;gap:4px;background:#ffffff;padding:2px 7px;border-radius:6px;border:1px solid #cbd5e1;"><span style="display:inline-block;width:11px;height:11px;border-radius:2px;background:${oTeam.color1||'#e11d48'};border:1.5px solid #0f172a;"></span>相手 ${oTeam.abbr}</span>
              </div>
            </div>`;
          } catch (e) { return ''; }
        })()}
        ${(() => {
          const isPre = (!isOff && nextM.type === 'exhibition');
          const preMax = (typeof PRESEASON_MAX_GAMES !== 'undefined') ? PRESEASON_MAX_GAMES : 4;
          const prePlayed = (sd.preseasonGamesPlayed || 0);
          const preRem = Math.max(0, preMax - prePlayed);
          if (isOff) {
            return `<button class="btn btn-gold" id="ch-go-offseason-event" style="width:100%;font-size:0.95rem;">💼 経営・人事ルーム（契約・ドラフト）へ進む</button>`;
          }
          if (isPre) {
            if (preRem <= 0) {
              return `<div class="small-hint" style="color:#fde047;margin-bottom:6px;font-weight:800;">🏁 プレシーズン戦 上限到達 (${prePlayed}/${preMax}試合消化) — リーグタブからレギュラーシーズンを開幕してください！</div>
                <button class="btn btn-gold" id="ch-go-season-start" style="width:100%;font-size:0.95rem;">📅 レギュラーシーズン開幕へ進む</button>`;
            }
            return `<div class="small-hint" style="color:#7dd3fc;margin-bottom:6px;font-weight:800;">🏟️ プレシーズン戦：残り <b>${preRem} / ${preMax}試合</b>（勝利 +$2.5M / 敗戦・引分 +$1.2M 保証 • CPUも公平計上）</div>
              <button class="btn btn-gold" id="ch-go-gameday" style="width:100%;font-size:0.98rem;">🏟️ プレシーズン戦へ出陣！（vs ${oTeam.abbr} ${oTeam.name}）</button>`;
          }
          return `<button class="btn btn-gold" id="ch-go-gameday" style="width:100%;font-size:0.98rem;">🏟️ ゲームデイへ出陣！（vs ${oTeam.abbr} ${oTeam.name}）</button>`;
        })()}
      </div>

      ${renderClubhouseMediaSectionHTML(uTeam)}
      <div class="section-card">
        <div class="section-title"><span>📣 コーチングスタッフ報告 (HC ${uTeam.coach.name})</span><span class="ovr-pill">${uHc.label}</span></div>
        <div class="coach-row-box">
          <div class="coach-portrait">${AssetManager.renderImgOrFallback('card_hc', createCoachAvatarSVG(uTeam.coach, uTeam, 48), 'art-img-cover', 'Head Coach')}</div>
          <div class="coach-bubble" style="flex:1;margin-bottom:0;">${coachStatusMsg}</div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:8px;">
          <div style="background:#0b111c;border:1px solid #243654;border-radius:7px;padding:7px;">
            <div style="display:flex;align-items:center;gap:6px;margin-bottom:3px;">
              <div class="coach-portrait" style="width:36px;height:36px;">${AssetManager.renderImgOrFallback('card_oc', createCoachAvatarSVG(uTeam.oc, uTeam, 36), 'art-img-cover', 'OC')}</div>
              <div style="font-size:0.79rem;font-weight:900;color:#fde047;line-height:1.2;">🏈 OC: ${uTeam.oc.name}<br>(IQ ${valToRank(uTeam.oc.iq)})</div>
            </div>
            <div class="small-hint" style="font-size:0.74rem;">${getOcArchetypeObj(uTeam.oc.archetype).label}</div>
            <div class="small-hint" style="font-size:0.72rem;color:#fde047;">⭐得意隊形: ${getTeamFavoriteFormations(uTeam).off.join(' / ')}</div>
            <button class="btn btn-sm ${appState.ocDelegate?'btn-gold':''}" id="ch-toggle-oc-del" style="width:100%;margin-top:5px;">
              ${appState.ocDelegate ? '🧠 攻撃コール: OC一任ON' : '🏈 攻撃コール: 手動'}
            </button>
          </div>
          <div style="background:#0b111c;border:1px solid #243654;border-radius:7px;padding:7px;">
            <div style="display:flex;align-items:center;gap:6px;margin-bottom:3px;">
              <div class="coach-portrait" style="width:36px;height:36px;border-color:#38bdf8;">${AssetManager.renderImgOrFallback('card_dc', createCoachAvatarSVG(uTeam.dc, uTeam, 36), 'art-img-cover', 'DC')}</div>
              <div style="font-size:0.79rem;font-weight:900;color:#7dd3fc;line-height:1.2;">🛡️ DC: ${uTeam.dc.name}<br>(IQ ${valToRank(uTeam.dc.iq)})</div>
            </div>
            <div class="small-hint" style="font-size:0.74rem;">${getDcArchetypeObj(uTeam.dc.archetype).label}</div>
            <div class="small-hint" style="font-size:0.72rem;color:#7dd3fc;">⭐得意隊形: ${getTeamFavoriteFormations(uTeam).def.join(' / ')}</div>
            <button class="btn btn-sm ${appState.dcDelegate?'btn-blue':''}" id="ch-toggle-dc-del" style="width:100%;margin-top:5px;">
              ${appState.dcDelegate ? '🧠 守備コール: DC一任ON' : '🛡️ 守備コール: 手動'}
            </button>
          </div>
        </div>
      </div>
    `;
  } else if (clubSubTab === 'scout') {
    const oppOffLbl = { pass_heavy:'パス重視', run_heavy:'ラン重視', balanced:'バランス型' }[(oTeam.coach && oTeam.coach.offStyle) || 'balanced'];
    const oppDefLbl = { blitz:'ブリッツ多用', coverage:'パスカバー重視', runstop:'ラン徹底警戒', balanced:'バランス型' }[(oTeam.coach && oTeam.coach.defStyle) || 'balanced'];
    const oppStars = [...oTeam.roster].sort((a,b) => b.ovr - a.ovr).slice(0, 3);
    const tips = [];
    if (oTeam.coach.defStyle === 'blitz') tips.push('相手はブリッツ多用 → PA/スクリーンやクイックスラントが効果抜群！');
    else if (oTeam.coach.defStyle === 'runstop') tips.push('相手はラン警戒 → Spread/Emptyからのパス攻撃で裏を突け！');
    else if (oTeam.coach.defStyle === 'coverage') tips.push('相手はパス警戒 → I-Form/Jumboのパワーランで地上戦を支配しろ！');
    else tips.push('相手はバランス守備 → 作戦会議で習熟度を上げた得意プレイを軸に組み立てよう。');
    if (oTeam.coach.offStyle === 'pass_heavy') tips.push('相手のパス攻撃が危険 → 守備はNickel/Dimeのゾーンでビッグプレイを封じろ。');
    else if (oTeam.coach.offStyle === 'run_heavy') tips.push('相手のランが強力 → 4-3/46 Bearのラン警戒でボックスを固めよう。');
    if (!['clear','cloudy','dome'].includes(previewW.type)) tips.push(`悪天候(${previewW.label})予報 → ファンブル・パス精度低下に注意しショート/ランを増やせ！`);

    subBodyHtml = isOff ? `
      <div class="section-card">
        <div class="section-title"><span>🔍 スカウティングレポート</span></div>
        <div class="small-hint">現在はシーズンオフ期間です。新シーズンが開幕すると次戦対戦相手の分析レポートが表示されます。</div>
      </div>
    ` : `
      <div class="section-card">
        <div class="section-title">
          <span>🔍 次戦スカウティング: vs ${oTeam.city} ${oTeam.name}</span>
          <span class="ovr-pill" style="background:#991b1b;">総合 ${valToRank(getTeamOverall(oTeam))}</span>
        </div>
        <div class="small-hint" style="margin-bottom:8px;">
          HC: <b>${oHc.label}</b> / 攻撃傾向: <b>${oppOffLbl}</b> / 守備傾向: <b>${oppDefLbl}</b><br>
          会場: <b>${venueTeam.stadium}</b> (${nextM.userIsHome?'HOME':'AWAY'}) • 予報: <b>${previewW.label}</b> • ${previewHTA.label}
        </div>
        <div class="small-hint" style="color:#fde047;margin-bottom:8px;">
          ⚠️ 要注意選手: ${oppStars.map(p => `[${p.pos}] #${p.num} ${p.name}(${valToRank(p.ovr)})`).join(' / ')}
        </div>
        <div class="coach-bubble" style="border-left-color:#f59e0b;margin-bottom:0;">
          <b>📋 攻略ヒント：</b><br>${tips.map(t => '• ' + t).join('<br>')}
        </div>
      </div>
    `;
  } else if (clubSubTab === 'roster') {
    const mySeasonStats = Object.values((sd.playerStats) || {}).filter(x => x.teamId === uTeam.id);
    const statByPid = {};
    mySeasonStats.forEach(s => { statByPid[s.id] = s; });
    const rosterCondHtml = uTeam.roster.slice(0, 25).map(p => {
      const st = statByPid[p.id];
      const stLine = st
        ? [
            st.passYds ? `パス${Math.round(st.passYds)}YD(${st.passTD}TD)` : '',
            st.rushYds ? `ラン${Math.round(st.rushYds)}YD(${st.rushTD}TD)` : '',
            st.recYds  ? `捕球${Math.round(st.recYds)}YD(${st.recTD}TD)` : '',
            (st.tackles || st.sacks || st.defInts) ? `${st.tackles}TKL/${st.sacks}SCK/${st.defInts}INT` : ''
          ].filter(Boolean).join(' ')
        : '今季記録待機中';
      const injBadge = p.injuredWeeks > 0
        ? (isPlayerQuestionable(p) ? `<span class="inj-tag" style="background:#b45309;">🩹軽傷残${p.injuredWeeks}週(能力-14%)</span>` : `<span class="inj-tag">🏥欠場残${p.injuredWeeks}週</span>`)
        : '<span style="color:#4ade80;font-size:0.74rem;font-weight:800;">● 万全</span>';
      return `<div style="display:flex;justify-content:space-between;align-items:center;padding:5px 7px;border-bottom:1px solid #1e293b;font-size:0.80rem;">
        <div style="min-width:0;flex:1;">
          <span class="pos-pill">${p.pos}</span> <span class="tap-player-link" data-hub-player-id="${p.id}">#${p.num} ${p.name}</span> ${p.isFranchise ? renderFranchiseBadge() : ''} ${p.isShortTermFa ? '<span class="mastery-badge" style="background:#0284c7;color:#fff;">短期FA</span>' : ''} <span class="small-hint">(評価 ${valToRank(p.ovr)} / ${p.age}歳${(p.seasonFatigue||0)>0?` • 疲労${Math.round(p.seasonFatigue)}%`:''})</span>
          <div class="small-hint" style="font-size:0.73rem;color:#93c5fd;">${stLine}</div>
        </div>
        <div style="flex-shrink:0;margin-left:6px;">${injBadge}</div>
      </div>`;
    }).join('');
    const hasSevereInj = injuredList.some(p => isPlayerOut(p));
    const medBannerKey = injuredList.length > 0 ? (hasSevereInj ? 'event_medical_severe' : 'event_medical_minor') : null;
    const medBannerSrc = medBannerKey ? AssetManager.getFirstAvailableSrc([medBannerKey, 'event_medical_minor', 'event_medical_severe']) : null;





    const severeOutCnt = uTeam.roster.filter(p => isPlayerOut(p)).length;
    const v85HubBanner = pickV85SceneSrc(severeOutCnt >= 2 ? 0 : (uTeam.roster.length >= 26 ? 3 : 4));
    const hasStFa = uTeam.roster.some(p => p.isShortTermFa);
    const needStFaDec = hasStFa && ((sd && sd.pendingShortTermFaDecision) || uTeam.roster.length > 26 || severeOutCnt < 2);
    subBodyHtml = `
      ${renderTeamHelmetShowcaseHTML(uTeam, null, `ロースター ${uTeam.roster.length}/26名 • 連戦疲労＆コンディション管理`)}
      ${v85HubBanner ? `<div class="art-banner-box v85-scene-strip" style="height:92px;"><img src="${v85HubBanner}" alt="Squad Scene"><div class="art-banner-cap">🏈 SQUAD &amp; CONDITION — 26-MAN ROSTER</div></div>` : ''}
      ${medBannerSrc ? `<div class="art-banner-box" style="height:106px;"><img src="${medBannerSrc}" alt="Medical Report"><div class="art-banner-cap">${hasSevereInj ? '🏥 MEDICAL REPORT — 重症離脱者あり' : '🩹 MEDICAL TENT — 軽傷者ケア中'} (${injuredList.length}名)</div></div>` : ''}
      ${needStFaDec ? `<div style="background:rgba(202,138,4,0.22);border:1.5px solid #facc15;border-radius:9px;padding:8px 10px;margin-bottom:8px;display:flex;align-items:center;justify-content:space-between;gap:8px;"><div style="font-size:0.78rem;color:#fef08a;font-weight:900;">🏥 負傷者が回復！短期契約FAの去就（即時解雇 or 別メンバー放出）を選択してください</div><button class="btn btn-sm btn-gold" id="ch-stfa-decide-btn">選択する</button></div>` : ''}
      ${severeOutCnt >= 2 ? `<div style="background:rgba(220,38,38,0.20);border:1.5px solid #ef4444;border-radius:9px;padding:8px 10px;margin-bottom:8px;display:flex;align-items:center;justify-content:space-between;gap:8px;"><div style="font-size:0.78rem;color:#fecaca;font-weight:900;">🚨 重症離脱者 ${severeOutCnt}名発生中！緊急FA（短期ワンポイント契約）で補強可能</div><button class="btn btn-sm btn-gold" id="ch-emergency-fa-btn">🚨 緊急FA補強</button></div>` : ''}
      <div class="section-card">
        <div class="section-title">
          <span>📊 26人ロースター コンディション＆連戦疲労</span>
          <span class="ovr-pill">${uTeam.roster.length}/26人</span>
        </div>
        <div style="max-height:360px;overflow-y:auto;background:#090f1d;border:1px solid #1e293b;border-radius:7px;">
          ${rosterCondHtml}
        </div>
      </div>
    `;
  } else if (clubSubTab === 'training') {
    const allOff = getAllOffensePlays();
    const allDef = getTeamDefensePlays(uTeam);
    const availOffForms = [...new Set(allOff.map(p => p.formation).filter(Boolean))];
    const availDefForms = [...new Set(allDef.map(d => d.formation).filter(Boolean))];
    if (clubTrainForm !== 'CoachSig' && clubTrainForm !== 'Custom' && !availOffForms.includes(clubTrainForm)) {
      clubTrainForm = availOffForms[0] || 'CoachSig';
    }
    if (clubTrainDefForm !== 'CoachSig' && !availDefForms.includes(clubTrainDefForm)) {
      clubTrainDefForm = availDefForms[0] || 'CoachSig';
    }
    const offFiltered = (clubTrainForm === 'CoachSig'
      ? allOff.filter(p => p.isCoachSig)
      : (clubTrainForm === 'Custom' ? appState.customPlays : allOff.filter(p => p.formation === clubTrainForm))).slice(0, 18);
    const defFiltered = (clubTrainDefForm === 'CoachSig'
      ? allDef.filter(d => d.isCoachSig)
      : allDef.filter(d => d.formation === clubTrainDefForm)).slice(0, 18);

    const trainListHtml = clubTrainTab === 'off'
      ? offFiltered.map(p => {
          const sel = wt.offIds.includes(p.id);
          return `<div class="train-chip ${sel?'selected':''}">
            <div><b>${p.name}</b> <span class="small-hint">(${p.formation} • ${p.type==='run'?'ラン':'パス'})</span></div>
            <button class="btn btn-sm ${sel?'btn-gold':'btn-blue'}" data-tr-off="${p.id}">${sel?'🔥選択中':'選択'}</button>
          </div>`;
        }).join('')
      : defFiltered.map(d => {
          const sel = wt.defIds.includes(d.id);
          return `<div class="train-chip ${sel?'selected':''}">
            <div><b>🛡️ ${d.name}</b> <span class="small-hint">(${d.tag})</span></div>
            <button class="btn btn-sm ${sel?'btn-gold':'btn-red'}" data-tr-def="${d.id}">${sel?'🔥選択中':'選択'}</button>
          </div>`;
        }).join('');

    subBodyHtml = `
      <div class="section-card">
        <div class="section-title">
          <span>🔥 作戦会議・トレーニング（次戦の習熟度UP）</span>
          <button class="btn btn-sm btn-green" id="ch-auto-train">✨OC/DC自動選択</button>
        </div>
        <div class="small-hint" style="margin-bottom:6px;">
          攻撃プレイ最大3つ・守備プレイ最大3つを重点練習すると、次の試合で成功率＆相性補正が大幅UPします（現在: <b>攻${wt.offIds.length}/3</b> • <b>守${wt.defIds.length}/3</b>）。
        </div>
        <div class="row-flex" style="margin-bottom:6px;">
          <button class="btn btn-sm ${clubTrainTab==='off'?'btn-blue':''}" id="ch-tr-tab-off" style="flex:1;">🏈 攻撃練習 (${wt.offIds.length}/3)</button>
          <button class="btn btn-sm ${clubTrainTab==='def'?'btn-red':''}" id="ch-tr-tab-def" style="flex:1;">🛡️ 守備練習 (${wt.defIds.length}/3)</button>
        </div>
        <div class="row-flex" style="margin-bottom:6px;">
          ${clubTrainTab === 'off'
            ? `<select id="ch-tr-form" class="input-dark" style="flex:1;">${['CoachSig',...availOffForms,'Custom'].map(f=>`<option value="${f}" ${clubTrainForm===f?'selected':''}>${f==='CoachSig'?'★OC固有シグネチャー作戦':(f==='Custom'?'✏️自作作戦':'隊形: '+f)}</option>`).join('')}</select>`
            : `<select id="ch-tr-dform" class="input-dark" style="flex:1;">${['CoachSig',...availDefForms].map(f=>`<option value="${f}" ${clubTrainDefForm===f?'selected':''}>${f==='CoachSig'?'★DC固有シグネチャー作戦':'守備隊形: '+f}</option>`).join('')}</select>`
          }
        </div>
        <div style="max-height:280px;overflow-y:auto;">${trainListHtml}</div>
      </div>
    `;
  } else {
    subBodyHtml = `
      <div class="section-card">
        <div class="section-title">
          <span>🦶 スペシャルチーム専任設定</span>
          <span class="ovr-pill">ST総合 ${valToRank(uR.specialTeams)}</span>
        </div>
        <div class="st-role-grid" id="ch-st-roles-wrap">${renderSpecialTeamsAssignmentHTML(uTeam)}</div>
      </div>
    `;
  }

  el.innerHTML = `
    <div class="city-banner-wrap">
      ${AssetManager.renderImgOrFallback(AssetManager.getHubArtKey(uTeam, isOff ? 'offseason' : 'clubhouse'), createCityLandmarkBannerSVG(uTeam, isOff ? 'offseason' : 'clubhouse'), 'art-img-cover', 'Clubhouse')}
      <div class="city-banner-overlay">
        <div class="city-banner-top-row">
          <span class="city-banner-title-pill">${uTeam.flag||''} ${uTeam.city} — 現場・作戦会議室</span>
          <span class="ovr-pill" style="background:rgba(15,23,42,0.72);border:1px solid rgba(125,211,252,0.45);">施設 Lv.${getTeamFacilityTotalLevel(uTeam)}/48</span>
        </div>
        <div class="city-bgm-bar">
          <span>🎵 ${chBgm.title}</span>
          <button class="bgm-toggle-btn ${chBgmOn?'':'off'}" id="hub-bgm-toggle">${chBgmOn?'🔊 ON':'🔇 OFF'}</button>
        </div>
      </div>
    </div>

    <div class="hub-tabs-stack">
      ${renderHubSceneSwitchBar(uTeam)}
      <div class="hub-subtab-bar">
        <button class="hub-subtab-btn ${clubSubTab==='overview'?'active':''}" data-chsub="overview">📣 概要/次戦</button>
        <button class="hub-subtab-btn ${clubSubTab==='scout'?'active':''}" data-chsub="scout">🔍 スカウト</button>
        <button class="hub-subtab-btn ${clubSubTab==='roster'?'active':''}" data-chsub="roster">📊 ロースター${injuredList.length>0?`(${injuredList.length}傷)`:''}</button>
        <button class="hub-subtab-btn ${clubSubTab==='training'?'active':''}" data-chsub="training">🔥 練習(${wt.offIds.length+wt.defIds.length}/6)</button>
        <button class="hub-subtab-btn ${clubSubTab==='st'?'active':''}" data-chsub="st">🦶 ST設定</button>
      </div>
    </div>

    ${typeof renderSecretaryCardHTML === 'function' ? renderSecretaryCardHTML('clubhouse', uTeam) : ''}
    ${subBodyHtml}
  `;

  bindHubSceneSwitchBar(el);
  if (typeof bindSecretaryCardEvents === 'function') bindSecretaryCardEvents(el, 'clubhouse', () => renderHubView());
  el.querySelectorAll('[data-chsub]').forEach(b => {
    b.onclick = () => { clubSubTab = b.dataset.chsub; renderHubView(); };
  });

  const bgmBtnCh = el.querySelector('#hub-bgm-toggle');
  if (bgmBtnCh) bgmBtnCh.onclick = () => {
    appState.bgmMuted = !appState.bgmMuted;
    saveState();
    SoundEngine.syncHubBgm('hub');
    renderHubView();
  };

  const goGame = el.querySelector('#ch-go-gameday');
  if (goGame) goGame.onclick = () => {
    appState.oppTeamId = oTeam.id;
    saveState();
    const ctx = nextM.type === 'regular'
      ? { type:'regular', week:nextM.week, gameIdx:nextM.gameIdx, userIsHome:nextM.userIsHome, spotPrize:nextM.spotPrize }
      : (nextM.type === 'playoff'
        ? { type:'playoff', roundKey:nextM.roundKey, matchIdx:nextM.matchIdx, userIsHome:nextM.userIsHome, spotPrize:nextM.spotPrize }
        : { type:'exhibition', userIsHome:true, spotPrize:nextM.spotPrize });
    weather = previewW;
    switchMainTab('game');
    resetMatch(false, ctx, true);
  };
  const poDirectBtn = el.querySelector('#hub-open-po-mode');
  if (poDirectBtn) poDirectBtn.onclick = () => switchMainTab('playoffs');
  const goOffEv = el.querySelector('#ch-go-offseason-event');
  if (goOffEv) goOffEv.onclick = () => { hubSceneTab = 'frontoffice'; renderHubView(); };
  const goSnStart = el.querySelector('#ch-go-season-start');
  if (goSnStart) goSnStart.onclick = () => { leagueSubTab = 'season'; switchMainTab('league'); };

  const ocDelBtn = el.querySelector('#ch-toggle-oc-del');
  if (ocDelBtn) ocDelBtn.onclick = () => { appState.ocDelegate = !appState.ocDelegate; saveState(); renderHubView(); };
  const dcDelBtn = el.querySelector('#ch-toggle-dc-del');
  if (dcDelBtn) dcDelBtn.onclick = () => { appState.dcDelegate = !appState.dcDelegate; saveState(); renderHubView(); };

  const trOffTab = el.querySelector('#ch-tr-tab-off');
  if (trOffTab) trOffTab.onclick = () => { clubTrainTab = 'off'; renderHubView(); };
  const trDefTab = el.querySelector('#ch-tr-tab-def');
  if (trDefTab) trDefTab.onclick = () => { clubTrainTab = 'def'; renderHubView(); };
  const fSel = el.querySelector('#ch-tr-form');
  if (fSel) fSel.onchange = (e) => { clubTrainForm = e.target.value; renderHubView(); };
  const dfSel = el.querySelector('#ch-tr-dform');
  if (dfSel) dfSel.onchange = (e) => { clubTrainDefForm = e.target.value; renderHubView(); };

  if (clubSubTab === 'st') bindSpecialTeamsAssignmentEvents(el, uTeam, () => renderHubView());

  const efaBtn = el.querySelector('#ch-emergency-fa-btn');
  if (efaBtn) efaBtn.onclick = () => openEmergencyShortTermFaModal(uTeam);
  const stDecBtn = el.querySelector('#ch-stfa-decide-btn');
  if (stDecBtn) stDecBtn.onclick = () => openShortTermFaDecisionModal(uTeam);

  el.querySelectorAll('[data-hub-player-id]').forEach(span => {
    span.onclick = (e) => {
      e.stopPropagation();
      const pid = span.dataset.hubPlayerId;
      const pIdx = uTeam.roster.findIndex(x => x.id === pid);
      if (pIdx >= 0) openPlayerCardModal(uTeam, pIdx, false, 'profile');
    };
  });

  const autoTrBtn = el.querySelector('#ch-auto-train');
  if (autoTrBtn) autoTrBtn.onclick = () => {
    autoAssignWeeklyTrainingByCoordinators(uTeam);
    saveState(); renderHubView();
  };

  el.querySelectorAll('[data-tr-off]').forEach(b => {
    b.onclick = () => {
      const id = b.dataset.trOff;
      const arr = appState.weeklyTraining.offIds;
      const i = arr.indexOf(id);
      if (i >= 0) arr.splice(i, 1);
      else { if (arr.length >= 3) arr.shift(); arr.push(id); }
      saveState(); renderHubView();
    };
  });
  el.querySelectorAll('[data-tr-def]').forEach(b => {
    b.onclick = () => {
      const id = b.dataset.trDef;
      const arr = appState.weeklyTraining.defIds;
      const i = arr.indexOf(id);
      if (i >= 0) arr.splice(i, 1);
      else { if (arr.length >= 3) arr.shift(); arr.push(id); }
      saveState(); renderHubView();
    };
  });
}

// ==================== 💼 シーン2: 経営・人事ルーム（優雅なGM執務レイアウト） ====================
function renderFrontOfficeHub(el) {
  const uTeam = getTeam(appState.userTeamId);
  ensureTeamColorsAndFinance(uTeam);
  const sd = appState.seasonData || {};
  const isOff = (appState.gameMode === 'offseason');
  const expCnt = uTeam.roster.filter(p => (p.contractYears || 0) === 0).length;
  const payroll = getTeamPayroll(uTeam);
  const surplus = getTeamSurplus(uTeam);

  const pendTrCnt = (sd.offseasonTradeOffers || []).filter(o => o.status === 'pending').length;
  const tabs = isOff ? [
    ['coaches',   '🧢 HC/OC/DC人事'],
    ['trade',     `🤝 トレード${pendTrCnt > 0 ? `(${pendTrCnt})` : ''}`],
    ['facility',  '🏗️ 施設投資'],
    ['sponsors',  '💼 スポンサー']
  ] : [
    ['coaches',   '🧢 HC/OC/DC人事'],
    ['facility',  '🏗️ 施設投資'],
    ['sponsors',  '💼 スポンサー']
  ];
  if (!isOff && officeSubTab === 'trade') officeSubTab = 'coaches';

  const ofcBgm = SoundEngine.getHubBgmInfo(uTeam);
  const ofcBgmOn = !appState.soundMuted && !appState.bgmMuted;
  el.innerHTML = `
    <div class="city-banner-wrap">
      ${AssetManager.renderImgOrFallback(AssetManager.getHubArtKey(uTeam, 'offseason'), createCityLandmarkBannerSVG(uTeam, 'offseason'), 'art-img-cover', 'Front Office')}
      <div class="city-banner-overlay">
        <div class="city-banner-top-row">
          <span class="city-banner-title-pill">${uTeam.flag||''} ${uTeam.city} — GM 経営・人事ルーム</span>
          <span class="ovr-pill" style="background:rgba(15,23,42,0.72);border:1px solid rgba(250,204,21,0.5);">資金 $${Number(uTeam.finance.funds||0).toFixed(1)}M</span>
        </div>
        <div class="city-bgm-bar">
          <span>🎵 ${ofcBgm.title}</span>
          <button class="bgm-toggle-btn ${ofcBgmOn?'':'off'}" id="hub-bgm-toggle">${ofcBgmOn?'🔊 ON':'🔇 OFF'}</button>
        </div>
      </div>
    </div>

    <div class="hub-tabs-stack">
      ${renderHubSceneSwitchBar(uTeam)}
      <div class="hub-subtab-bar">
        ${tabs.map(([k, lbl]) => `<button class="hub-subtab-btn office-tab ${officeSubTab===k?'active':''}" data-ofctab="${k}">${lbl}</button>`).join('')}
      </div>
    </div>

    ${typeof renderSecretaryCardHTML === 'function' ? renderSecretaryCardHTML('office', uTeam) : ''}
    ${(isOff && typeof renderLatestBreakingNewsBannerHTML === 'function') ? renderLatestBreakingNewsBannerHTML() : ''}

    <div class="hub-hero office-hero">
      <div class="section-title" style="margin-bottom:4px;">
        <span>💼 GM 執務サマリー (${isOff ? 'シーズンオフ編成' : 'シーズン中運営'})</span>
        <span class="small-hint" style="color:#fde047;">施設 Lv.${getTeamFacilityTotalLevel(uTeam)}/48</span>
      </div>
      <div class="gm-summary-strip">
        <div class="gm-kpi-box">
          <div class="gm-kpi-lbl">ロースター枠</div>
          <div class="gm-kpi-val">${uTeam.roster.length} / 26人</div>
        </div>
        <div class="gm-kpi-box">
          <div class="gm-kpi-lbl">総年俸 / 基準</div>
          <div class="gm-kpi-val" style="color:${payroll<=SALARY_BUDGET_BASE?'#4ade80':'#f87171'};">$${payroll.toFixed(1)}M</div>
        </div>
        <div class="gm-kpi-box">
          <div class="gm-kpi-lbl">年間余剰貯金</div>
          <div class="gm-kpi-val" style="color:#38bdf8;">+$${surplus.toFixed(1)}M</div>
        </div>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:${isOff?'8px':'0'};">
        <button class="btn btn-blue" id="open-contract-event-btn" style="padding:8px 6px;font-size:0.84rem;">
          ✍️ 契約交渉・FA${expCnt>0 ? ` (${expCnt}満了)` : ''}
        </button>
        <button class="btn btn-gold" id="open-draft-event-btn" style="padding:8px 6px;font-size:0.84rem;">
          🎓 ${isOff ? '新人ドラフト会場' : 'ドラフト候補'}
        </button>
      </div>
      ${isOff ? `
        <button class="btn btn-green" id="ofc-start-season" style="width:100%;">
          🏈 オフ編成完了！新シーズン開幕へ進む
        </button>
      ` : ''}
    </div>

    <div id="office-body"></div>
  `;

  bindHubSceneSwitchBar(el);
  if (typeof bindSecretaryCardEvents === 'function') bindSecretaryCardEvents(el, 'office', () => renderHubView());
  const bgmBtnOfc = el.querySelector('#hub-bgm-toggle');
  if (bgmBtnOfc) bgmBtnOfc.onclick = () => {
    appState.bgmMuted = !appState.bgmMuted;
    saveState();
    SoundEngine.syncHubBgm('hub');
    renderHubView();
  };

  el.querySelector('#open-contract-event-btn').onclick = () => openContractEventScreen(false, true);
  el.querySelector('#open-draft-event-btn').onclick = () => openDraftEventScreen();

  el.querySelectorAll('[data-ofctab]').forEach(b => {
    b.onclick = () => { officeSubTab = b.dataset.ofctab; renderHubView(); };
  });

  const startSeasonBtn = el.querySelector('#ofc-start-season');
  if (startSeasonBtn) {
    startSeasonBtn.onclick = () => {
      const remainExp = uTeam.roster.filter(p => (p.contractYears || 0) === 0);
      if (remainExp.length > 0 && !confirm(`契約満了の選手が${remainExp.length}名残っています。標準条件で自動1年延長してシーズンへ進みますか？`)) return;
      remainExp.forEach(p => { p.contractYears = 1; });
      trimRosterTo25(uTeam);
      appState.gameMode = 'season';
      appState.seasonScene = 'clubhouse';
      hubSceneTab = 'warroom';
      if (sd.phase === 'draft' || sd.phase === 'finished') {
        sd.year = (sd.draftState && sd.draftState.year) ? sd.draftState.year : (sd.year + 1);
        sd.draftState = null;
        startNewSeason(sd.totalWeeks || 17);
      } else {
        saveState();
        updateModeStripUI();
        renderHubView();
      }
    };
  }

  const body = el.querySelector('#office-body');
  if (officeSubTab === 'coaches') {
    renderOfficeCoachesSub(body, uTeam);
  } else if (officeSubTab === 'trade') {
    renderTradeSubTab(body);
  } else if (officeSubTab === 'facility') {
    facilityTeamId = uTeam.id;
    renderFacilitySubTab(body);
  } else if (officeSubTab === 'sponsors') {
    renderOfficeSponsorsSub(body, uTeam);
  }
}


// ==================== ✍️ 独立イベント画面①: 契約更改・FA争奪戦ルーム ====================
let contractEventState = { tab: 'renew', lastBanner: null, biddingFaId: null, posFilter: 'ALL' };

function closeEventOverlay() {
  stopDraftLiveSim();
  const ov = document.getElementById('event-overlay');
  if (ov) ov.classList.remove('open');
  renderHubView();
}

function openContractEventScreen(autoChainToDraft = false, resetView = false) {
  ensureOffseasonEventStyles();
  const ov = document.getElementById('event-overlay');
  const shell = document.getElementById('event-shell-body');
  const uTeam = getTeam(appState.userTeamId);
  ensureTeamColorsAndFinance(uTeam);
  if (!Array.isArray(appState.offseasonFA) || appState.offseasonFA.length === 0) {
    appState.offseasonFA = generateFreeAgentPool((appState.seasonData && appState.seasonData.year) || 2026);
    saveState();
  }

  const expCnt = uTeam.roster.filter(p => (p.contractYears || 0) === 0).length;
  if (resetView) {
    contractEventState.lastBanner = null;
    contractEventState.biddingFaId = null;
    contractEventState.tab = expCnt > 0 ? 'renew' : 'fa';
  }
  if (contractEventState.tab !== 'renew' && contractEventState.tab !== 'fa') {
    contractEventState.tab = expCnt > 0 ? 'renew' : 'fa';
  }

  const ctNegArt = contractEventState.tab === 'fa'
    ? AssetManager.pickVariantSrc(['event_fa_bidding', 'event_press_conference'], ['event_contract', 'event_trade_desk'])
    : AssetManager.pickVariantSrc(['event_contract', 'event_press_conference'], ['event_contract', 'event_trade_desk']);
  const payroll = getTeamPayroll(uTeam);
  const faCnt = (appState.offseasonFA || []).length;

  shell.innerHTML = `
    <div class="event-header">
      ${ctNegArt ? `<div class="art-banner-box" style="height:88px;margin-bottom:6px;"><img src="${ctNegArt}" alt="Contract Negotiation"><div class="art-banner-cap">✍️ OFFSEASON CONTRACT &amp; FREE AGENCY SHOWDOWN</div></div>` : ''}
      <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
        <span style="font-size:0.98rem;font-weight:900;color:var(--gold);">✍️ 契約更改 ＆ FA争奪戦</span>
        <span class="ovr-pill">枠 ${uTeam.roster.length}/26 • $${payroll.toFixed(1)}M/$${SALARY_BUDGET_BASE.toFixed(0)}M</span>
      </div>
      <div class="small-hint" style="color:#cbd5e1;margin-top:2px;">
        保有資金: <b style="color:#4ade80;">$${Number(uTeam.finance.funds||0).toFixed(1)}M</b> • 契約満了: <b style="color:#fde047;">${expCnt}名</b>（🏠同国出身: 年俸-15%＆残留+15%）
      </div>
      <div class="ct-stepper">
        <button class="ct-step-btn ${contractEventState.tab==='renew'?'active':''}" id="ct-tab-renew">STEP 1: ✍️ 契約更改 (${expCnt})</button>
        <button class="ct-step-btn fa-tab ${contractEventState.tab==='fa'?'active':''}" id="ct-tab-fa">STEP 2: 🌐 FA争奪戦 (${faCnt})</button>
      </div>
    </div>
    <div class="event-scroll" id="ev-contract-scroll"></div>
    <div class="event-footer">
      ${contractEventState.tab === 'renew'
        ? `<button class="btn btn-blue" id="ev-ct-to-fa" style="flex:1.1;">🌐 STEP 2: FA争奪戦へ進む →</button>`
        : `<button class="btn" id="ev-ct-to-renew" style="flex:0.8;background:#334155;">← 契約更改</button>`
      }
      ${autoChainToDraft
        ? `<button class="btn btn-gold" id="ev-ct-next-draft" style="flex:1.2;">🎓 ドラフト会場へ →</button>`
        : `<button class="btn btn-gold" id="ev-ct-done" style="flex:1.1;">✅ 経営ルームへ戻る</button>`
      }
    </div>
  `;
  ov.classList.add('open');

  const reRender = () => openContractEventScreen(autoChainToDraft, false);
  const scrollArea = shell.querySelector('#ev-contract-scroll');
  renderOfficeContractsSub(scrollArea, uTeam, { onRefresh: reRender, activeStep: contractEventState.tab });

  shell.querySelector('#ct-tab-renew').onclick = () => {
    contractEventState.tab = 'renew';
    contractEventState.biddingFaId = null;
    reRender();
  };
  shell.querySelector('#ct-tab-fa').onclick = () => {
    contractEventState.tab = 'fa';
    reRender();
  };
  const toFaBtn = shell.querySelector('#ev-ct-to-fa');
  if (toFaBtn) toFaBtn.onclick = () => { contractEventState.tab = 'fa'; reRender(); };
  const toRenBtn = shell.querySelector('#ev-ct-to-renew');
  if (toRenBtn) toRenBtn.onclick = () => { contractEventState.tab = 'renew'; reRender(); };

  const doneBtn = shell.querySelector('#ev-ct-done');
  if (doneBtn) doneBtn.onclick = closeEventOverlay;
  const nextDrBtn = shell.querySelector('#ev-ct-next-draft');
  if (nextDrBtn) nextDrBtn.onclick = () => openDraftEventScreen();
}

// ==================== 🎓 独立イベント画面②: 新人ドラフト会議会場 ====================
function openDraftEventScreen() {
  ensureOffseasonEventStyles();
  const ov = document.getElementById('event-overlay');
  const shell = document.getElementById('event-shell-body');
  const sd = appState.seasonData || createDefaultSeasonData();
  const uTeam = getTeam(appState.userTeamId);
  const drArt = AssetManager.getFirstAvailableSrc(['event_draft_warroom', 'event_draft']);

  if (!sd.draftState && appState.gameMode === 'offseason') {
    startOffseasonDraft();
  }

  const isLiveDraft = !!(sd.draftState);
  shell.innerHTML = `
    <div class="event-header">
      ${drArt ? `<div class="art-banner-box" style="height:92px;margin-bottom:6px;"><img src="${drArt}" alt="World Draft War Room"><div class="art-banner-cap">🎓 WORLD ROOKIE DRAFT WAR ROOM — LIVE</div></div>` : ''}
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <span style="font-size:0.98rem;font-weight:900;color:var(--gold);">🎓 ${isLiveDraft ? `${sd.draftState.year}年 新人ドラフト会議` : '次期ドラフト候補スカウトボード'}</span>
        <span class="ovr-pill">自軍枠 ${uTeam.roster.length}/25人</span>
      </div>
    </div>
    <div class="event-scroll" id="ev-draft-scroll"></div>
    <div class="event-footer">
      <button class="btn btn-blue" id="ev-dr-close" style="flex:1;">💼 経営・人事ルームへ戻る</button>
    </div>
  `;
  ov.classList.add('open');

  const scrollArea = shell.querySelector('#ev-draft-scroll');
  if (isLiveDraft) {
    renderDraftPhase(scrollArea, {
      inEventOverlay: true,
      onRefresh: () => {
        if (document.getElementById('event-overlay').classList.contains('open')) openDraftEventScreen();
      },
      onFinish: () => closeEventOverlay()
    });
  } else {
    const previewList = generateDraftProspects((sd.year || 2026) + 1).slice(0, 24);
    scrollArea.innerHTML = `
      ${typeof renderSecretaryCardHTML === 'function' ? renderSecretaryCardHTML('draft', uTeam) : ''}
      <div class="section-card">
        <div class="section-title"><span>🔍 次期ドラフト注目候補 TOP24（スカウトLv.${getFacilityLevel(uTeam,'scouting')}）</span></div>
        <div class="small-hint" style="margin-bottom:8px;">シーズン終了後のオフシーズンに入ると、ここから5ラウンド制ライブドラフト会議が正式開催されます。</div>
        ${previewList.map(p => {
          const sr = getScoutRangeForProspect(p, getFacilityLevel(uTeam, 'scouting'));
          return `
          <div class="roster-row" style="padding:5px 7px;margin-bottom:4px;cursor:default;">
            <span class="pos-pill">${p.pos}</span>
            <div style="flex:1;min-width:0;">
              <div style="font-weight:800;font-size:0.88rem;">${p.flag||''} ${p.name}${typeof renderReturnTraitBadges==='function'?renderReturnTraitBadges(p):''}</div>
              <div class="small-hint">${p.age}歳 • 予測ランク <b>${sr.rankLabel}</b> • ${getPersonalityObj(p.personality).label}</div>
            </div>
            <span class="scout-range-pill">予想 ${sr.label}</span>
          </div>`;
        }).join('')}
      </div>
    `;
    if (typeof bindSecretaryCardEvents === 'function') {
      bindSecretaryCardEvents(scrollArea, 'draft', () => openDraftEventScreen());
    }
  }
  shell.querySelector('#ev-dr-close').onclick = closeEventOverlay;
}

// フロントオフィス：🧢 HC / OC / DC コーチングスタッフ人事・雇用ルーム (v58: HC年俸制・招聘市場・シナジー・固有プレイブック制)
function renderOfficeCoachesSub(el, team) {
  ensureTeamCoordinators(team);
  if (!Array.isArray(appState.coordinatorMarket) || appState.coordinatorMarket.length === 0 || !appState.coordinatorMarket.some(c => c && c.role === 'HC')) {
    appState.coordinatorMarket = generateCoordinatorMarket((appState.seasonData && appState.seasonData.year) || 2026);
  }
  const curHc = team.coach;
  const curOc = team.oc;
  const curDc = team.dc;
  const hcTrait = getHcTraitObj(curHc.trait);
  const ocArch = getOcArchetypeObj(curOc.archetype);
  const dcArch = getDcArchetypeObj(curDc.archetype);
  const syn = getCoachSynergyInfo(team);
  const offPbCnt = getTeamOffensePlays(team).filter(p => !p.id || !String(p.id).startsWith('custom_')).length;
  const defPbCnt = getTeamDefensePlays(team).length;
  const totalStaffSal = Number(((curHc.salary || 0) + (curOc.salary || 0) + (curDc.salary || 0)).toFixed(1));

  const renderHcCandList = () => {
    const cands = appState.coordinatorMarket.filter(c => c.role === 'HC');
    return cands.map(c => {
      const tr = getHcTraitObj(c.trait);
      const hireCost = Number((c.salary * 0.5).toFixed(1));
      const canHire = (team.finance.funds || 0) >= hireCost;
      const synOcHit = tr.synOc && tr.synOc.includes(curOc.archetype);
      const synDcHit = tr.synDc && tr.synDc.includes(curDc.archetype);
      const synBadge = (synOcHit && synDcHit) ? '<span class="mastery-badge">⚡OC/DC両シナジー</span>'
                     : (synOcHit ? '<span class="mastery-badge">🔥OCシナジー</span>'
                     : (synDcHit ? '<span class="mastery-badge">🛡️DCシナジー</span>' : ''));
      return `
        <div class="roster-row" style="flex-direction:column;align-items:stretch;cursor:default;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
            <div>
              <b style="font-size:0.90rem;color:#fff;">${c.flag||'🇺🇸'} ${c.name}</b>
              <span class="ovr-pill" style="margin-left:4px;">IQ ${valToRank(c.iq)}</span> ${synBadge}
              <div class="small-hint" style="color:var(--gold);margin-top:2px;">${tr.label} • 年俸 $${c.salary.toFixed(1)}M</div>
            </div>
            <button class="btn btn-sm ${canHire?'btn-gold':''}" data-hire-coach="${c.id}" ${canHire?'':'disabled'}>
              HC招聘 (-$${hireCost.toFixed(1)}M)
            </button>
          </div>
          <div class="small-hint" style="margin-top:3px;">${tr.desc}</div>
          <div class="small-hint" style="color:var(--cyan);font-size:0.74rem;">
            若手成長+${Math.round((tr.growthMod||0)*100)}% / 残留交渉+${Math.round((tr.renewMod||0)*100)}% / 後半修正+${((tr.htBonus||0)*100).toFixed(1)}%
          </div>
        </div>
      `;
    }).join('') || '<div class="small-hint">HC候補なし（「候補更新」で補充できます）</div>';
  };

  const renderCandList = (role) => {
    const cands = appState.coordinatorMarket.filter(c => c.role === role);
    return cands.map(c => {
      const aObj = role === 'OC' ? getOcArchetypeObj(c.archetype) : getDcArchetypeObj(c.archetype);
      const sigNames = (aObj.sigPlays || []).map(s => s.name.replace(/^★(OC|DC)特注:\s*/, '')).join(' / ');
      const hireCost = Number((c.salary * 0.5).toFixed(1));
      const canHire = (team.finance.funds || 0) >= hireCost;
      const isSyn = role === 'OC'
        ? (hcTrait.synOc && hcTrait.synOc.includes(c.archetype))
        : (hcTrait.synDc && hcTrait.synDc.includes(c.archetype));
      const pbForms = (aObj.pbForms || aObj.favForms || []).join(' / ');
      return `
        <div class="roster-row" style="flex-direction:column;align-items:stretch;cursor:default;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
            <div>
              <b style="font-size:0.90rem;color:#fff;">${c.flag||'🇺🇸'} ${c.name}</b>
              <span class="ovr-pill" style="margin-left:4px;">IQ ${valToRank(c.iq)}</span>
              ${isSyn ? '<span class="mastery-badge">⚡HC好相性</span>' : ''}
              <div class="small-hint" style="color:var(--gold);margin-top:2px;">${aObj.label} • 年俸 $${c.salary.toFixed(1)}M</div>
            </div>
            <button class="btn btn-sm ${canHire?'btn-gold':''}" data-hire-coach="${c.id}" ${canHire?'':'disabled'}>
              招聘契約 (-$${hireCost.toFixed(1)}M)
            </button>
          </div>
          <div class="small-hint" style="margin-top:3px;">${aObj.desc}</div>
          <div class="small-hint" style="color:#fde047;font-size:0.75rem;">📖 固有プレイブック: <b>${pbForms}</b> (約33〜34種) • ${role==='OC'?'🔥セットアップ':'🎭偽装守備'}コンボ <b>${Math.min(role==='OC'?8:6, (aObj.comboBaseCount||3) + ((c.iq||78)>=85?1:0))}組</b></div>
          <div class="small-hint" style="color:var(--cyan);font-size:0.75rem;">特注作戦: ${sigNames}</div>
        </div>
      `;
    }).join('');
  };

  el.innerHTML = `
    <div class="section-card">
      <div class="section-title">
        <span>🧢 現在のコーチング体制 (${team.abbr})</span>
        <span class="ovr-pill">コーチ総年俸 $${totalStaffSal.toFixed(1)}M</span>
      </div>
      <div style="margin-bottom:7px;"><span class="coach-synergy-pill">${syn.label}</span></div>

      <div style="background:linear-gradient(135deg,#172554,#0b111c);border:1.5px solid #facc15;border-radius:9px;padding:9px;margin-bottom:8px;">
        <div style="display:flex;align-items:center;gap:9px;margin-bottom:4px;">
          <div class="coach-portrait" style="width:46px;height:46px;border-color:#facc15;">${AssetManager.renderImgOrFallback('card_hc', createCoachAvatarSVG(curHc, team, 46), 'art-img-cover', 'HC')}</div>
          <div style="flex:1;min-width:0;">
            <div style="font-size:0.78rem;font-weight:900;color:#fde047;">👑 HC（ヘッドコーチ・組織＆試合マネジメント）</div>
            <div style="font-size:0.95rem;font-weight:900;color:#fff;">${curHc.name} <span class="ovr-pill">IQ ${valToRank(curHc.iq)}</span> <span style="color:#fde047;font-size:0.82rem;">年俸 $${Number(curHc.salary||3.5).toFixed(1)}M</span></div>
          </div>
        </div>
        <div class="small-hint" style="color:#fef08a;font-weight:800;">${hcTrait.label} — ${hcTrait.desc}</div>
        <div class="small-hint" style="color:var(--cyan);font-size:0.74rem;margin-top:2px;">
          若手成長補正 +${Math.round((hcTrait.growthMod||0)*100)}% • 契約残留 +${Math.round((hcTrait.renewMod||0)*100)}% • ハーフタイム修正 +${((hcTrait.htBonus||0)*100).toFixed(1)}% • 交代閾値 ${HC_FATIGUE_THRESHOLDS[curHc.trait]||72}%
        </div>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px;">
        <div style="background:#0b111c;border:1px solid ${syn.ocMatch ? '#facc15' : '#334155'};border-radius:8px;padding:8px;">
          <div style="display:flex;align-items:center;gap:7px;margin-bottom:4px;">
            <div class="coach-portrait" style="width:40px;height:40px;">${AssetManager.renderImgOrFallback('card_oc', createCoachAvatarSVG(curOc, team, 40), 'art-img-cover', 'OC')}</div>
            <div>
              <div style="font-size:0.76rem;font-weight:900;color:#fde047;">🏈 OC（攻撃プレイブック）</div>
              <div style="font-size:0.88rem;font-weight:900;color:#fff;">${curOc.name} (${valToRank(curOc.iq)})</div>
            </div>
          </div>
          <div class="small-hint" style="color:#fde047;">${ocArch.label}</div>
          <div class="small-hint" style="font-size:0.73rem;color:#fef08a;">📖 ${offPbCnt}種: ${(ocArch.pbForms||ocArch.favForms||[]).join(' / ')} • 🔥コンボ <b>${getCoachActiveCombos(team, 'OC').length}組</b></div>
          <div class="small-hint" style="margin-top:2px;">年俸: $${curOc.salary.toFixed(1)}M/年 ${syn.ocMatch ? '• <b style="color:#4ade80;">⚡シナジー中</b>' : ''}</div>
        </div>
        <div style="background:#0b111c;border:1px solid ${syn.dcMatch ? '#38bdf8' : '#334155'};border-radius:8px;padding:8px;">
          <div style="display:flex;align-items:center;gap:7px;margin-bottom:4px;">
            <div class="coach-portrait" style="width:40px;height:40px;border-color:#38bdf8;">${AssetManager.renderImgOrFallback('card_dc', createCoachAvatarSVG(curDc, team, 40), 'art-img-cover', 'DC')}</div>
            <div>
              <div style="font-size:0.76rem;font-weight:900;color:#7dd3fc;">🛡️ DC（守備プレイブック）</div>
              <div style="font-size:0.88rem;font-weight:900;color:#fff;">${curDc.name} (${valToRank(curDc.iq)})</div>
            </div>
          </div>
          <div class="small-hint" style="color:#7dd3fc;">${dcArch.label}</div>
          <div class="small-hint" style="font-size:0.73rem;color:#bae6fd;">📖 ${defPbCnt}種: ${(dcArch.pbForms||dcArch.favForms||[]).join(' / ')} • 🎭偽装 <b>${getCoachActiveCombos(team, 'DC').length}組</b></div>
          <div class="small-hint" style="margin-top:2px;">年俸: $${curDc.salary.toFixed(1)}M/年 ${syn.dcMatch ? '• <b style="color:#4ade80;">⚡シナジー中</b>' : ''}</div>
        </div>
      </div>
      <div class="row-flex">
        <button class="btn btn-sm ${appState.ocDelegate?'btn-gold':''}" id="ofc-oc-del" style="flex:1;">
          ${appState.ocDelegate ? '🧠 OC自動コール＆練習: ON' : '🏈 OC自動コール＆練習: OFF'}
        </button>
        <button class="btn btn-sm ${appState.dcDelegate?'btn-blue':''}" id="ofc-dc-del" style="flex:1;">
          ${appState.dcDelegate ? '🧠 DC自動コール＆練習: ON' : '🛡️ DC自動コール＆練習: OFF'}
        </button>
        <button class="btn btn-sm" id="ofc-refresh-coaches">🔄 候補更新</button>
      </div>
    </div>

    <div class="section-card">
      <div class="section-title"><span>👑 ヘッドコーチ (HC) 招聘市場</span><span class="ovr-pill">資金 $${Number(team.finance.funds||0).toFixed(1)}M</span></div>
      ${renderHcCandList()}
    </div>

    <div class="section-card">
      <div class="section-title"><span>🏈 オフェンシブ・コーディネーター (OC) 招聘市場</span></div>
      ${renderCandList('OC')}
    </div>

    <div class="section-card">
      <div class="section-title"><span>🛡️ ディフェンシブ・コーディネーター (DC) 招聘市場</span></div>
      ${renderCandList('DC')}
    </div>
  `;

  el.querySelector('#ofc-oc-del').onclick = () => { appState.ocDelegate = !appState.ocDelegate; saveState(); renderHubView(); };
  el.querySelector('#ofc-dc-del').onclick = () => { appState.dcDelegate = !appState.dcDelegate; saveState(); renderHubView(); };
  el.querySelector('#ofc-refresh-coaches').onclick = () => {
    appState.coordinatorMarket = generateCoordinatorMarket(Date.now() % 9999);
    saveState(); renderHubView();
  };
  el.querySelectorAll('[data-hire-coach]').forEach(btn => {
    btn.onclick = () => {
      const cid = btn.dataset.hireCoach;
      const idx = appState.coordinatorMarket.findIndex(x => x.id === cid);
      if (idx < 0) return;
      const cand = appState.coordinatorMarket[idx];
      const cost = Number((cand.salary * 0.5).toFixed(1));
      if ((team.finance.funds || 0) < cost) return;
      team.finance.funds = Number((team.finance.funds - cost).toFixed(1));
      appState.coordinatorMarket.splice(idx, 1);
      if (cand.role === 'HC') {
        appState.coordinatorMarket.push(team.coach);
        team.coach = cand;
        saveState();
        alert(`✅ 新HC ${cand.name} (${getHcTraitObj(cand.trait).label}) を招聘しました！`);
      } else if (cand.role === 'OC') {
        appState.coordinatorMarket.push(team.oc);
        team.oc = cand;
        team.coach.offStyle = getOcArchetypeObj(cand.archetype).offStyle;
        const newOffPlays = getTeamOffensePlays(team);
        if (newOffPlays[0]) match.selectedOffPlayId = newOffPlays[0].id;
        saveState();
        alert(`✅ 新OC ${cand.name} を招聘しました！固有プレイブック（${newOffPlays.length}種）へ切り替わりました。`);
      } else {
        appState.coordinatorMarket.push(team.dc);
        team.dc = cand;
        team.coach.defStyle = getDcArchetypeObj(cand.archetype).defStyle;
        const newDefPlays = getTeamDefensePlays(team);
        if (newDefPlays[0]) match.selectedDefPlayId = newDefPlays[0].id;
        saveState();
        alert(`✅ 新DC ${cand.name} を招聘しました！固有守備プレイブック（${newDefPlays.length}種）へ切り替わりました。`);
      }
      renderHubView();
    };
  });
}

// フロントオフィス：📝 選手契約（インライン契約更改交渉 ＆ FA争奪戦入札バトル）
function calcRenewProbForPlayer(team, p, mul = 1.0) {
  const ratings = calcTeamRatings(team);
  const sameReg = (p.region || 'NA') === (team.region || 'NA');
  const isHomeC = isHomeCountryPlayer(team, p);
  const regMod = (sameReg ? 0.15 : -0.08) + (isHomeC ? 0.15 : 0);
  const hcRenewMod = (team.coach ? (getHcTraitObj(team.coach.trait).renewMod || 0) : 0);
  let prob = 0.62 + (mul - 1.0) * 1.4 + (ratings.chemistry - 72) * 0.008 + regMod + hcRenewMod;
  if (p.personality === 'devoted' || p.personality === 'leader') prob += 0.12;
  if (p.personality === 'lonewolf' || p.personality === 'maverick') prob -= 0.10;
  if (p.isFranchise) prob += 0.20;
  return Math.max(0.25, Math.min(0.99, prob));
}

function getFaRivalTeams(faPlayer, userTeamId) {
  const pool = appState.teams.filter(t => t.id !== userTeamId);
  let h = 0;
  const s = String(faPlayer.id || faPlayer.name || 'fa');
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 9973;
  const cnt = faPlayer.ovr >= 80 ? 3 : (faPlayer.ovr >= 75 ? 2 : 1);
  const rivals = [];
  for (let i = 0; i < cnt && i < pool.length; i++) {
    const pick = pool[(h + i * 7) % pool.length];
    if (pick && !rivals.some(r => r.id === pick.id)) rivals.push(pick);
  }
  return rivals;
}

function calcFaBidWinProb(team, faPlayer, rivals, mul = 1.0) {
  const ratings = calcTeamRatings(team);
  const isHomeC = isHomeCountryPlayer(team, faPlayer);
  const sameReg = (faPlayer.region || 'NA') === (team.region || 'NA');
  const rivalPen = Math.max(0, (rivals.length - 1) * 0.14);
  let prob = 0.68 - rivalPen + (mul - 1.0) * 1.55 + (ratings.chemistry - 72) * 0.006;
  if (isHomeC) prob += 0.14;
  else if (sameReg) prob += 0.07;
  return Math.max(0.22, Math.min(0.98, prob));
}

function renderOfficeContractsSub(el, team, opts = {}) {
  ensureOffseasonEventStyles();
  const doRefresh = typeof opts.onRefresh === 'function' ? opts.onRefresh : () => renderHubView();
  const activeStep = opts.activeStep || 'all'; // 'renew' | 'fa' | 'all'
  const expiring = team.roster.filter(p => (p.contractYears || 0) === 0).sort((a,b) => b.ovr - a.ovr);
  const faPool = appState.offseasonFA || [];
  const payroll = getTeamPayroll(team);
  const homeCountry = getTeamHomeCountry(team);
  const homeCnt = team.roster.filter(p => isHomeCountryPlayer(team, p)).length;
  const isOffNow = (appState.gameMode === 'offseason');
  const injuredCount = team.roster.filter(p => (p.injuredWeeks || 0) > 0).length;
  const canSignFaNow = isOffNow || injuredCount >= 2;

  // 直近の交渉結果／契約合意バナー
  let bannerHtml = '';
  const bn = contractEventState.lastBanner;
  if (bn) {
    if (bn.kind === 'signing') {
      bannerHtml = `
        <div class="fa-signing-card">
          <div style="font-size:0.75rem;font-weight:900;color:#fde047;letter-spacing:1px;">📰 OFFICIAL SIGNING — 契約合意発表！</div>
          <div style="display:flex;align-items:center;gap:10px;margin:6px 0;">
            ${createHelmetSVG(team, 42, 'right')}
            <div style="flex:1;min-width:0;">
              <div style="font-size:0.98rem;font-weight:900;color:#fff;">${bn.title}</div>
              <div class="small-hint" style="color:#bbf7d0;margin-top:2px;">${bn.detail}</div>
            </div>
          </div>
          <div style="font-size:0.80rem;color:#fef08a;font-style:italic;background:rgba(8,13,22,0.5);padding:5px 8px;border-radius:6px;">${bn.quote}</div>
        </div>
      `;
    } else {
      bannerHtml = `
        <div class="ct-result-banner ${bn.cls || 'info'}">
          <div style="font-weight:900;font-size:0.92rem;">${bn.title}</div>
          <div class="small-hint" style="color:inherit;opacity:0.92;margin-top:2px;">${bn.detail}</div>
          ${bn.quote ? `<div style="font-size:0.78rem;margin-top:4px;opacity:0.9;">${bn.quote}</div>` : ''}
        </div>
      `;
    }
  }

  // ===== STEP 1: 契約更改（残留交渉） =====
  const renderRenewSection = () => {
    const expHtml = expiring.length === 0
      ? `<div class="small-hint" style="padding:10px 4px;color:#4ade80;font-weight:800;">✅ 契約満了の選手は全員交渉済みです！「STEP 2: FA争奪戦」へ進みましょう。</div>`
      : expiring.map(p => {
        const isHomeC = isHomeCountryPlayer(team, p);
        const effSal = isHomeC ? Number((p.salary * 0.85).toFixed(1)) : p.salary;
        const p100 = Math.round(calcRenewProbForPlayer(team, p, 1.0) * 100);
        const p110 = Math.round(calcRenewProbForPlayer(team, p, 1.1) * 100);
        const p120 = Math.round(calcRenewProbForPlayer(team, p, 1.2) * 100);
        const probCol = p100 >= 80 ? '#4ade80' : (p100 >= 60 ? '#facc15' : '#f87171');
        const homeBadge = isHomeC ? '<span class="home-country-pill">🏠同国(-15%/+15%)</span>' : '';
        return `
        <div class="roster-row" style="flex-direction:column;align-items:stretch;cursor:default;margin-bottom:6px;">
          <div style="display:flex;align-items:center;gap:6px;">
            <span class="pos-pill">${p.pos}</span>
            <div style="flex:1;min-width:0;">
              <b>${p.flag||''} #${p.num} ${p.name}</b> ${p.isFranchise ? renderFranchiseBadge() : ''} <span class="grade-pill g-${p.grade}">${p.grade}</span> ${homeBadge}
              <div class="small-hint">評価 ${renderRankBadge(p.ovr)} • ${p.age}歳 • 希望年俸 <b>$${effSal.toFixed(1)}M</b> • ${getPersonalityObj(p.personality).label}</div>
            </div>
          </div>
          <div class="ct-prob-strip">
            <span style="color:${probCol};font-weight:800;">標準残留率 ${p100}%</span>
            <div class="ct-prob-bar"><div class="ct-prob-fill" style="width:${p100}%;background:${probCol};"></div></div>
          </div>
          <div class="row-flex" style="margin-top:6px;">
            <select class="input-dark" id="neg-yr-${p.id}" style="font-size:0.78rem;padding:3px;">
              <option value="1">1年</option><option value="2" selected>2年</option><option value="3">3年</option><option value="4">4年</option>
            </select>
            <button class="btn btn-sm btn-blue" data-neg="${p.id}" data-mul="1.0">標準 ${p100}%</button>
            <button class="btn btn-sm btn-green" data-neg="${p.id}" data-mul="1.1">+10% (${p110}%)</button>
            <button class="btn btn-sm btn-gold" data-neg="${p.id}" data-mul="1.2">+20% (${p120}%)</button>
            <button class="btn btn-sm btn-red" data-release="${p.id}">放出</button>
          </div>
        </div>`;
      }).join('');

    const activeRosterCutHtml = team.roster.filter(p => (p.contractYears || 0) > 0).map(p => `
      <div class="roster-row" style="cursor:default;padding:4px 7px;margin-bottom:4px;">
        <span class="pos-pill">${p.pos}</span>
        <div style="flex:1;min-width:0;">
          <div style="font-weight:800;font-size:0.84rem;">#${p.num} ${p.name} ${p.isFranchise ? renderFranchiseBadge() : ''} ${p.injuredWeeks>0?`<span class="inj-tag">🏥残${p.injuredWeeks}週</span>`:''}</div>
          <div class="small-hint" style="font-size:0.74rem;">評価 ${valToRank(p.ovr)} • ${p.age}歳 • 残${p.contractYears}年 • 年俸$${(p.salary||0).toFixed(1)}M</div>
        </div>
        <button class="btn btn-sm btn-red" data-release="${p.id}" ${team.roster.length<=20?'disabled title="最低20人維持のため放出不可"':''}>放出</button>
      </div>
    `).join('');

    return `
      <div class="section-card">
        <div class="section-title">
          <span>📝 契約満了選手の引き留め交渉 (${expiring.length}名)</span>
          ${expiring.length > 0 ? `<button class="btn btn-sm btn-blue" id="ct-batch-renew">⚡ 一括標準交渉</button>` : `<span class="ovr-pill">完了</span>`}
        </div>
        <div class="small-hint" style="margin-bottom:6px;">
          本拠地国: <b>${team.flag||''} ${homeCountry}</b>（同国選手 ${homeCnt}名）— 年俸と条件を選んで残留を勝ち取りましょう。
        </div>
        ${expHtml}
      </div>
      <div class="section-card">
        <div class="section-title"><span>📋 契約中の所属選手（枠調整・任意放出 / 最低20人維持）</span></div>
        <div style="max-height:190px;overflow-y:auto;">${activeRosterCutHtml}</div>
      </div>
    `;
  };

  // ===== STEP 2: FA争奪戦（目玉スポットライト＆入札バトル） =====
  const renderFaSection = () => {
    const faLockBanner = !canSignFaNow
      ? `<div style="background:rgba(239,68,68,0.16);border:1px solid #ef4444;border-radius:8px;padding:7px 9px;margin-bottom:8px;font-size:0.82rem;color:#fecaca;font-weight:800;">🔒 シーズン中のFA補強は負傷者2名以上発生時のみ利用可能（現在の負傷者：${injuredCount}名）</div>`
      : (!isOffNow
        ? `<div style="background:rgba(34,197,94,0.16);border:1px solid #22c55e;border-radius:8px;padding:7px 9px;margin-bottom:8px;font-size:0.82rem;color:#bbf7d0;font-weight:800;">🚑 緊急補強（インジュアリーFA）解放中！（負傷者 ${injuredCount}名）</div>`
        : '');

    const renderBidPanel = (p, rivals, baseSal) => {
      const w100 = Math.round(calcFaBidWinProb(team, p, rivals, 1.0) * 100);
      const w110 = Math.round(calcFaBidWinProb(team, p, rivals, 1.1) * 100);
      const w120 = Math.round(calcFaBidWinProb(team, p, rivals, 1.2) * 100);
      const rivalBadges = rivals.map(r => `<span class="fa-rival-pill">${r.flag||''}${r.abbr}</span>`).join(' ');
      return `
        <div class="fa-bid-panel">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px;">
            <span style="font-size:0.80rem;font-weight:900;color:#fde047;">🔥 獲得オファー入札バトル</span>
            <span class="small-hint">競合: ${rivalBadges || '単独交渉'}</span>
          </div>
          <div class="row-flex" style="margin-bottom:6px;">
            <label class="small-hint">契約年数:</label>
            <select id="fa-yr-${p.id}" class="input-dark" style="font-size:0.78rem;padding:2px 6px;">
              <option value="1">1年</option><option value="2" selected>2年</option><option value="3">3年</option><option value="4">4年</option>
            </select>
            <button class="btn btn-sm" data-cancel-bid="1" style="margin-left:auto;background:#334155;">閉じる</button>
          </div>
          <div class="row-flex">
            <button class="btn btn-sm btn-blue" data-submit-fa-bid="${p.id}" data-mul="1.0" style="flex:1;">標準 $${baseSal.toFixed(1)}M<br><span style="font-size:0.70rem;">勝率目安 ${w100}%</span></button>
            <button class="btn btn-sm btn-green" data-submit-fa-bid="${p.id}" data-mul="1.1" style="flex:1;">+10% $${(baseSal*1.1).toFixed(1)}M<br><span style="font-size:0.70rem;">勝率目安 ${w110}%</span></button>
            <button class="btn btn-sm btn-gold" data-submit-fa-bid="${p.id}" data-mul="1.2" style="flex:1;">+20% $${(baseSal*1.2).toFixed(1)}M<br><span style="font-size:0.70rem;">勝率目安 ${w120}%</span></button>
          </div>
        </div>
      `;
    };

    // 目玉FA TOP3 スポットライト
    const top3 = faPool.slice(0, 3);
    const spotHtml = top3.length > 0 ? `
      <div class="section-card">
        <div class="section-title">
          <span>🔥 今オフのFA目玉選手 TOP3</span>
          <span class="small-hint">他球団との争奪戦！</span>
        </div>
        <div class="fa-spot-grid">
          ${top3.map((p, idx) => {
            const isHomeC = isHomeCountryPlayer(team, p);
            const sameReg = (p.region || 'NA') === (team.region || 'NA');
            const baseSal = Number((p.salary * (isHomeC ? 0.85 : (sameReg ? 0.90 : 1.08))).toFixed(1));
            const rivals = getFaRivalTeams(p, team.id);
            const isBidding = contractEventState.biddingFaId === p.id;
            return `
              <div class="fa-spot-card">
                <div style="display:flex;align-items:center;gap:8px;">
                  <div style="width:42px;height:42px;border-radius:8px;overflow:hidden;border:1.5px solid #facc15;flex-shrink:0;">
                    ${createPlayerAvatarSVG(p, '#b45309', 42)}
                  </div>
                  <div style="flex:1;min-width:0;">
                    <div style="font-weight:900;font-size:0.90rem;color:#fff;">
                      <span style="color:#fde047;">#${idx+1}</span> <span class="pos-pill">${p.pos}</span> ${p.flag||''} ${p.name}
                    </div>
                    <div class="small-hint" style="color:#e2e8f0;">
                      評価 ${renderRankBadge(p.ovr)} • ${p.age}歳 • 基準 $${baseSal.toFixed(1)}M • <span class="fa-rival-pill">🔥 競合${rivals.length}球団</span>
                    </div>
                  </div>
                  <button class="btn btn-sm ${canSignFaNow ? 'btn-gold' : ''}" data-open-fa-bid="${p.id}" ${canSignFaNow ? '' : 'disabled'}>
                    ${!canSignFaNow ? '🔒' : (isBidding ? '入札中' : '🤝 オファー')}
                  </button>
                </div>
                ${isBidding && canSignFaNow ? renderBidPanel(p, rivals, baseSal) : ''}
              </div>
            `;
          }).join('')}
        </div>
      </div>
    ` : '';

    // ポジションフィルタ付きFA一覧
    const posList = ['ALL','QB','RB','WR','TE','OL','DL','LB','CB','S','K'];
    const pfHtml = posList.map(pf => `<button class="cat-pill ${contractEventState.posFilter===pf?'active':''}" data-fapf="${pf}">${pf}</button>`).join('');
    const filteredFa = faPool.filter(p => contractEventState.posFilter === 'ALL' || p.pos === contractEventState.posFilter).slice(0, 18);

    const faRowsHtml = filteredFa.map(p => {
      const isHomeC = isHomeCountryPlayer(team, p);
      const sameReg = (p.region || 'NA') === (team.region || 'NA');
      const baseSal = Number((p.salary * (isHomeC ? 0.85 : (sameReg ? 0.90 : 1.08))).toFixed(1));
      const tag = isHomeC ? '<span class="home-country-pill">🏠地元(-15%)</span>' : (sameReg ? '<span class="region-pill">同大陸(-10%)</span>' : '');
      const rivals = getFaRivalTeams(p, team.id);
      const isBidding = contractEventState.biddingFaId === p.id;
      return `
        <div class="roster-row" style="flex-direction:column;align-items:stretch;cursor:default;padding:6px 8px;margin-bottom:5px;">
          <div style="display:flex;align-items:center;gap:6px;">
            <span class="pos-pill">${p.pos}</span>
            <div style="flex:1;min-width:0;">
              <div style="font-weight:800;font-size:0.87rem;">${p.flag||''} ${p.name} <span class="grade-pill g-${p.grade}">${p.grade}</span> ${tag}${typeof renderReturnTraitBadges==='function'?renderReturnTraitBadges(p):''}</div>
              <div class="small-hint">評価 ${renderRankBadge(p.ovr)} • ${p.age}歳 • 基準 $${baseSal.toFixed(1)}M • <span class="fa-rival-pill">競合${rivals.length}</span></div>
            </div>
            <button class="btn btn-sm ${canSignFaNow ? 'btn-green' : ''}" data-open-fa-bid="${p.id}" ${canSignFaNow ? '' : 'disabled'}>
              ${!canSignFaNow ? '🔒' : (isBidding ? '入札中' : '🤝 オファー')}
            </button>
          </div>
          ${isBidding && canSignFaNow ? renderBidPanel(p, rivals, baseSal) : ''}
        </div>
      `;
    }).join('') || '<div class="small-hint">該当するFA選手がいません</div>';

    return `
      ${faLockBanner}
      ${spotHtml}
      <div class="section-card">
        <div class="section-title"><span>🌐 フリーエージェント市場一覧 (${faPool.length}名)</span></div>
        <div class="roster-filter-row">${pfHtml}</div>
        ${faRowsHtml}
      </div>
    `;
  };

  el.innerHTML = `
    ${bannerHtml}
    ${typeof renderSecretaryCardHTML === 'function' ? renderSecretaryCardHTML('contract', team) : ''}
    ${activeStep === 'renew' ? renderRenewSection() : (activeStep === 'fa' ? renderFaSection() : (renderRenewSection() + renderFaSection()))}
  `;

  if (typeof bindSecretaryCardEvents === 'function') {
    bindSecretaryCardEvents(el, 'contract', doRefresh);
  }

  // 残留交渉（個別）
  el.querySelectorAll('[data-neg]').forEach(btn => {
    btn.onclick = () => {
      const pid = btn.dataset.neg;
      const mul = Number(btn.dataset.mul || 1.0);
      const p = team.roster.find(x => x.id === pid);
      if (!p) return;
      const yrsSel = el.querySelector(`#neg-yr-${pid}`);
      const yrs = yrsSel ? Number(yrsSel.value) : 2;
      const isHomeC = isHomeCountryPlayer(team, p);
      const prob = calcRenewProbForPlayer(team, p, mul);

      if (Math.random() < prob) {
        const baseSal = isHomeC ? Number((p.salary * 0.85).toFixed(1)) : p.salary;
        p.salary = Number((baseSal * mul).toFixed(1));
        p.contractYears = yrs;
        saveState();
        if (typeof SoundEngine !== 'undefined') SoundEngine.playMelody('bigplay');
        contractEventState.lastBanner = {
          kind: 'signing',
          title: `✅ 残留合意！ #${p.num} ${p.name} (${p.pos} / ${valToRank(p.ovr)})`,
          detail: `${yrs}年契約・年俸 $${p.salary.toFixed(1)}M${isHomeC ? ' (🏠同国-15%適用)' : ''} でサイン完了`,
          quote: isHomeC
            ? `「地元 ${team.city} のファンの前で戦い続けられることが誇りです！」`
            : `「最高の評価をありがとう。来季こそチャンピオンシップを獲りましょう！」`
        };
      } else {
        const idx = team.roster.findIndex(x => x.id === pid);
        if (idx >= 0) {
          const left = team.roster.splice(idx, 1)[0];
          appState.offseasonFA.unshift(left);
        }
        saveState();
        if (typeof SoundEngine !== 'undefined') SoundEngine.playMelody('lose');
        contractEventState.lastBanner = {
          kind: 'banner', cls: 'ng',
          title: `❌ 交渉決裂… ${p.name} (${p.pos}) がFA市場へ流出`,
          detail: `提示条件では合意に至らず、他球団のオファーを求めて退団しました。`,
          quote: `「自分の市場価値を確かめたい。これまでありがとう。」`
        };
      }
      doRefresh();
    };
  });

  // 満了選手 一括標準交渉
  const batchBtn = el.querySelector('#ct-batch-renew');
  if (batchBtn) {
    batchBtn.onclick = () => {
      const targets = team.roster.filter(p => (p.contractYears || 0) === 0);
      let okNames = [], ngNames = [];
      targets.forEach(p => {
        const isHomeC = isHomeCountryPlayer(team, p);
        const prob = calcRenewProbForPlayer(team, p, 1.0);
        if (Math.random() < prob) {
          p.salary = isHomeC ? Number((p.salary * 0.85).toFixed(1)) : p.salary;
          p.contractYears = 2;
          okNames.push(`${p.pos}#${p.num} ${p.name}`);
        } else {
          const i = team.roster.indexOf(p);
          if (i >= 0) appState.offseasonFA.unshift(team.roster.splice(i, 1)[0]);
          ngNames.push(`${p.pos} ${p.name}`);
        }
      });
      saveState();
      if (typeof SoundEngine !== 'undefined') SoundEngine.playMelody(okNames.length >= ngNames.length ? 'bigplay' : 'lose');
      contractEventState.lastBanner = {
        kind: 'banner', cls: ngNames.length === 0 ? 'ok' : 'info',
        title: `⚡ 一括契約更改完了（残留 ${okNames.length}名 / FA流出 ${ngNames.length}名）`,
        detail: `${okNames.length ? '残留: ' + okNames.slice(0, 4).join(', ') + (okNames.length > 4 ? ' ほか' : '') : ''}${ngNames.length ? ' ／ 流出: ' + ngNames.join(', ') : ''}`
      };
      doRefresh();
    };
  }

  // 放出
  el.querySelectorAll('[data-release]').forEach(btn => {
    btn.onclick = () => {
      if (team.roster.length <= 20) {
        contractEventState.lastBanner = { kind:'banner', cls:'ng', title:'⚠️ 放出不可', detail:'最低ロースター人数（20人）を下回るため放出できません。' };
        doRefresh();
        return;
      }
      const pid = btn.dataset.release;
      const idx = team.roster.findIndex(x => x.id === pid);
      if (idx >= 0) {
        const targetP = team.roster[idx];
        if (targetP && targetP.isFranchise) {
          if (!confirm(`⚠️ チームの顔（👑 FRANCHISE）である #${targetP.num} ${targetP.name} (${targetP.pos}) を本当に放出しますか？`)) return;
        }
        const cut = team.roster.splice(idx, 1)[0];
        cut.contractYears = 0;
        appState.offseasonFA.unshift(cut);
        saveState();
        contractEventState.lastBanner = {
          kind: 'banner', cls: 'info',
          title: `📤 #${cut.num} ${cut.name} (${cut.pos}) を放出しました`,
          detail: `ロースター枠 ${team.roster.length}/25人・FA市場へ移動`
        };
        doRefresh();
      }
    };
  });

  // FAフィルタ・入札パネル開閉
  el.querySelectorAll('[data-fapf]').forEach(b => {
    b.onclick = () => { contractEventState.posFilter = b.dataset.fapf; doRefresh(); };
  });
  el.querySelectorAll('[data-open-fa-bid]').forEach(b => {
    b.onclick = () => {
      if (!canSignFaNow) return;
      const pid = b.dataset.openFaBid;
      contractEventState.biddingFaId = (contractEventState.biddingFaId === pid) ? null : pid;
      doRefresh();
    };
  });
  el.querySelectorAll('[data-cancel-bid]').forEach(b => {
    b.onclick = () => { contractEventState.biddingFaId = null; doRefresh(); };
  });

  const completeFaSigning = (faIdx, cutPlayerId, bidMul, bidYrs) => {
    if (cutPlayerId) {
      const cIdx = team.roster.findIndex(x => x.id === cutPlayerId);
      if (cIdx >= 0) {
        const cutP = team.roster.splice(cIdx, 1)[0];
        cutP.contractYears = 0;
        appState.offseasonFA.push(cutP);
      }
    }
    const p = appState.offseasonFA.splice(faIdx, 1)[0];
    if (!p) return;
    const isHomeC = isHomeCountryPlayer(team, p);
    const sameRegFa = (p.region || 'NA') === (team.region || 'NA');
    const baseSal = p.salary * (isHomeC ? 0.85 : (sameRegFa ? 0.90 : 1.08));
    p.salary = Number((baseSal * bidMul).toFixed(1));
    p.contractYears = bidYrs;
    const usedNums = new Set(team.roster.map(x => x.num));
    p.num = assignJerseyNum(p.pos, usedNums, Date.now() % 997);
    team.roster.push(p);
    trimRosterTo25(team);
    contractEventState.biddingFaId = null;
    if (typeof SoundEngine !== 'undefined') SoundEngine.playMelody(p.ovr >= 80 ? 'td' : 'bigplay');
    contractEventState.lastBanner = {
      kind: 'signing',
      title: `🎉 FA争奪戦勝利！ [${p.pos}] #${p.num} ${p.name} (${valToRank(p.ovr)}) 獲得！`,
      detail: `${bidYrs}年契約・年俸 $${p.salary.toFixed(1)}M${isHomeC ? ' (🏠地元-15%優遇)' : ''} で電撃入団！`,
      quote: `「${team.city} ${team.name} の熱意あるオファーが決め手でした。優勝に貢献します！」`
    };
    saveState();
    doRefresh();
  };

  // FA入札実行（他球団との争奪戦判定）
  el.querySelectorAll('[data-submit-fa-bid]').forEach(btn => {
    btn.onclick = () => {
      if (!canSignFaNow) return;
      const pid = btn.dataset.submitFaBid;
      const bidMul = Number(btn.dataset.mul || 1.0);
      const yrSel = el.querySelector(`#fa-yr-${pid}`);
      const bidYrs = yrSel ? Number(yrSel.value) : 2;
      const idx = appState.offseasonFA.findIndex(x => x.id === pid);
      if (idx < 0) return;

      const faTarget = appState.offseasonFA[idx];
      const rivals = getFaRivalTeams(faTarget, team.id);
      const winProb = calcFaBidWinProb(team, faTarget, rivals, bidMul);

      // 争奪戦の勝敗判定
      if (Math.random() >= winProb) {
        const winner = rivals[Math.floor(Math.random() * rivals.length)] || appState.teams.find(t => t.id !== team.id);
        const lostP = appState.offseasonFA.splice(idx, 1)[0];
        if (winner && lostP) {
          lostP.contractYears = 2;
          winner.roster.push(lostP);
          trimRosterTo25(winner);
        }
        contractEventState.biddingFaId = null;
        if (typeof SoundEngine !== 'undefined') SoundEngine.playMelody('lose');
        contractEventState.lastBanner = {
          kind: 'banner', cls: 'ng',
          title: `💔 FA争奪戦敗退… ${faTarget.name} (${faTarget.pos}) は ${winner ? `${winner.flag||''} ${winner.abbr} ${winner.name}` : '他球団'} へ移籍！`,
          detail: `競合球団がより高額な条件を提示し契約合意。市場から姿を消しました。`
        };
        saveState();
        doRefresh();
        return;
      }

      // 勝利！25人満員時は「新規契約 vs 放出候補」左右比較カード選択モーダルを表示
      if (team.roster.length >= 26) {
        openRosterCutComparisonModal(team, faTarget, '🎉 FA契約合意 — ロースター上限(25/25)調整', (cutId) => {
          completeFaSigning(idx, cutId, bidMul, bidYrs);
        });
        return;
      }
      completeFaSigning(idx, null, bidMul, bidYrs);
    };
  });
}

// フロントオフィス：💼 スポンサー複数年契約（メイン1枠＋サブ3枠）
function renderOfficeSponsorsSub(el, team) {
  ensureTeamColorsAndFinance(team);
  const active = team.sponsorContracts || [];
  const activeIds = new Set(active.map(s => s.sponsorId));
  const hasMain = active.some(s => s.slot === 'main');
  const subCnt = active.filter(s => s.slot === 'sub').length;
  const annualTotal = active.reduce((a, s) => a + Number(s.annualFee || 0), 0);

  const activeHtml = active.map(s => `
    <div class="sponsor-row">
      <div style="flex:1;">
        <div style="font-weight:900;color:#fff;">
          <span class="pos-pill" style="margin-right:4px;">${s.slot==='main'?'メイン':'サブ'}</span>
          ${s.icon} ${s.name} <span class="tier-tag ${s.tierCls}">${s.tierLabel}</span>
        </div>
        <div class="small-hint">年間固定契約金: <b style="color:#4ade80;">+$${Number(s.annualFee).toFixed(1)}M/年</b> • 残契約 <b>${s.yearsLeft}年</b> / ${s.totalYears}年</div>
      </div>
    </div>
  `).join('') || '<div class="small-hint">現在契約中のスポンサーはありません</div>';

  // オファー候補（経済ランクS/Aはメガ・大手企業優先、同大陸企業優遇）
  const tReg = team.region || 'NA';
  const tEcon = getCityEconomyProfile(team);
  const tierWeight = (sp) => (sp.tier === 'mega' ? 3 : (sp.tier === 'major' ? 2 : (sp.tier === 'mid' ? 1 : 0)));
  const offers = SPONSOR_COMPANIES.filter(sp => !activeIds.has(sp.id))
    .sort((a, b) => {
      const scA = (a.region === tReg ? 3 : (a.region === 'GLOBAL' ? 2 : 0)) + (tEcon.megaBoost >= 2 ? tierWeight(a) * 1.4 : (tEcon.rank === 'C' ? -tierWeight(a) * 0.8 : 0));
      const scB = (b.region === tReg ? 3 : (b.region === 'GLOBAL' ? 2 : 0)) + (tEcon.megaBoost >= 2 ? tierWeight(b) * 1.4 : (tEcon.rank === 'C' ? -tierWeight(b) * 0.8 : 0));
      return scB - scA;
    }).slice(0, 18);
  const offerHtml = offers.map(sp => {
    const ti = SPONSOR_TIERS[sp.tier];
    const regMul = (sp.region === tReg ? 1.25 : (sp.region === 'GLOBAL' ? 1.05 : 0.85)) * (tEcon.sponsorMul || 1.0);
    const regTag = sp.region === tReg ? '🏠地元優遇+25%' : (sp.region === 'GLOBAL' ? '🌍グローバル' : `✈️遠隔(${sp.region})`);
    const mainFee = Number((4.8 * ti.mul * regMul).toFixed(1));
    const subFee = Number((2.4 * ti.mul * regMul).toFixed(1));
    return `
      <div class="roster-row" style="flex-direction:column;align-items:stretch;cursor:default;">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <div style="font-weight:800;font-size:0.88rem;">${sp.icon} ${sp.name} <span class="tier-tag ${ti.cls}">${ti.label}</span> <span class="region-pill">${regTag}</span></div>
          <span class="small-hint">${sp.industry}</span>
        </div>
        <div class="row-flex" style="margin-top:4px;">
          <select class="input-dark" id="sp-yr-${sp.id}" style="font-size:0.81rem;padding:2px 5px;">
            <option value="1">1年契約</option><option value="2" selected>2年契約</option><option value="3">3年契約</option>
          </select>
          ${!hasMain ? `<button class="btn btn-sm btn-gold" data-sign-sp="${sp.id}" data-slot="main">メイン契約(+$${mainFee}M/年)</button>` : ''}
          ${subCnt < 3 ? `<button class="btn btn-sm btn-blue" data-sign-sp="${sp.id}" data-slot="sub">サブ契約(+$${subFee}M/年)</button>` : ''}
        </div>
      </div>
    `;
  }).join('');

  const spArt = AssetManager.getSrc('event_sponsor');
  el.innerHTML = `
    ${spArt ? `<div class="art-banner-box" style="height:112px;"><img src="${spArt}" alt="Sponsor Signing"><div class="art-banner-cap">🤝 OFFICIAL SPONSORSHIP PARTNERSHIP</div></div>` : ''}
    <div class="section-card">
      <div class="section-title">
        <span>💼 契約中スポンサー (${active.length}/4枠)</span>
        <span class="ovr-pill">年間固定 +$${annualTotal.toFixed(1)}M</span>
      </div>
      <div class="small-hint" style="margin-bottom:6px;">
        メイン1社＋サブ最大3社と1〜3年の複数年契約を結べます。契約スポンサーは毎季固定金＋25種ボーナス達成時の賞金+15%優遇！
      </div>
      ${activeHtml}
    </div>

    <div class="section-card">
      <div class="section-title"><span>📋 新規スポンサー契約オファー（全50社より）</span></div>
      ${(hasMain && subCnt >= 3) ? '<div class="small-hint">契約枠(4/4)がすべて埋まっています。契約満了後に更新できます。</div>' : offerHtml}
    </div>
  `;

  el.querySelectorAll('[data-sign-sp]').forEach(btn => {
    btn.onclick = () => {
      const spId = btn.dataset.signSp, slot = btn.dataset.slot;
      const sp = SPONSOR_COMPANIES.find(x => x.id === spId);
      if (!sp) return;
      const yrsSel = el.querySelector(`#sp-yr-${spId}`);
      const yrs = yrsSel ? Number(yrsSel.value) : 2;
      const ti = SPONSOR_TIERS[sp.tier];
      const tEconS = getCityEconomyProfile(team);
      const regMul = (sp.region === (team.region || 'NA') ? 1.25 : (sp.region === 'GLOBAL' ? 1.05 : 0.85)) * (tEconS.sponsorMul || 1.0);
      const fee = Number(((slot === 'main' ? 4.8 : 2.4) * ti.mul * regMul * (1 + (yrs - 1) * 0.05)).toFixed(1));
      team.sponsorContracts.push({
        slot, sponsorId: sp.id, name: sp.name, icon: sp.icon, industry: sp.industry,
        tier: sp.tier, tierLabel: ti.label, tierCls: ti.cls,
        annualFee: fee, yearsLeft: yrs, totalYears: yrs
      });
      saveState(); renderHubView();
    };
  });
}

// ==================== 📚 総合ガイド・用語解説ページ ====================
function renderManualGuideTab(el) {
  const cats = [
    ['howto_basic', '🔰 遊び方(基礎)'],
    ['howto_adv',   '🎓 遊び方(応用)'],
    ['stats',       '📊 個人能力/特殊'],
    ['traits',      '🧠 成長/性格/HC'],
    ['team',        '🏟️ チーム能力14'],
    ['forms',       '📐 攻守隊形'],
    ['rules',       '⚖️ 反則/時計/環境'],
    ['economy',     '🏢 施設/スポンサー'],
    ['world',       '🌍 世界リーグ/演出']
  ];

  let content = '';
  if (guideSection === 'howto_basic') {
    content = `
      <div class="guide-card">
        <h4>🚀 はじめかた（最初の1分でわかる流れ）</h4>
        <div class="guide-row"><span class="guide-k">1. 都市＆方針選択</span><span class="guide-v">世界36都市から本拠地を選び、20種類のチーム編成スタイル（強豪・再建・エアレイド・地元愛・超ハード等）からスタートします。</span></div>
        <div class="guide-row"><span class="guide-k">2. シーズン開幕</span><span class="guide-v">「🏆 リーグ」→「📅 シーズン」で試合数（17週など）を選んでシーズンを開幕します。あとは<b>ウィークデイ → ゲームデイ → シーズンオフ</b>の循環で進みます。</span></div>
        <div class="guide-row"><span class="guide-k">3. 音のON/OFF</span><span class="guide-v">初期状態はミュート（OFF）です。右上の「🔇 音OFF」や拠点バナーのBGMボタンでいつでもONにできます。</span></div>
      </div>
      <div class="guide-card">
        <h4>🗓️ ウィークデイ（試合間の準備：🏠 クラブハウス）</h4>
        <div class="guide-row"><span class="guide-k">① 対戦相手チェック</span><span class="guide-v">次戦の相手OVR・ホーム/アウェイ・注目特別マッチ賞金の有無を確認します。</span></div>
        <div class="guide-row"><span class="guide-k">② 週次トレーニング</span><span class="guide-v"><b>最重要！</b> 攻撃3種・守備3種の作戦を選んで集中練習すると、次の試合でその作戦の成功率が<b>+8%（🔥習熟UP）</b>になります。</span></div>
        <div class="guide-row"><span class="guide-k">③ HCアドバイス</span><span class="guide-v">監督からの戦術コメントを読み、相手の弱点に合わせた作戦方針を決めましょう。</span></div>
        <div class="guide-row"><span class="guide-k">④ 試合へ出発</span><span class="guide-v">準備ができたら「🏈 試合へ進む」ボタンでゲームデイに入ります（時間がなければスキップ進行も可能）。</span></div>
      </div>
      <div class="guide-card">
        <h4>🏈 ゲームデイ（試合当日：🏈 試合タブ）</h4>
        <div class="guide-row"><span class="guide-k">① 3段階プレイコール</span><span class="guide-v">攻撃時は「①フォーメーション → ②ラン/パス/特殊 → ③作戦」を選んで<b>「🏈 SNAP!」</b>を押します。守備時は「隊形→戦術→作戦」を選びます。</span></div>
        <div class="guide-row"><span class="guide-k">② 4thダウンの判断</span><span class="guide-v">自陣なら<b>「パント」</b>、敵陣35YD以内なら<b>「FG」</b>で3点を狙うのがセオリー。奇襲の<b>「🎭フェイク」</b>もあります。</span></div>
        <div class="guide-row"><span class="guide-k">③ 時計と疲労管理</span><span class="guide-v">終盤の時計止めには<b>「⏱️TO」</b>、選手が疲れてきたら<b>「👥交代」</b>で交代閾値を調整できます。</span></div>
        <div class="guide-row"><span class="guide-k">④ 速度＆オート</span><span class="guide-v">「🐢 0.4x」で再生速度切替、「🤖 オート」ONで設定したゲームプラン通りにAI監督が自動指揮します。</span></div>
      </div>
      <div class="guide-card">
        <h4>🏢 シーズンオフ（オフシーズン経営：🏢 フロントオフィス）</h4>
        <div class="guide-row"><span class="guide-k">① 賞金＆維持費精算</span><span class="guide-v">順位・プレイオフ・25種スポンサーボーナスが資金に加算され、施設の年間維持費が精算されます。</span></div>
        <div class="guide-row"><span class="guide-k">② 契約更新＆FA補強</span><span class="guide-v">契約満了選手の引き留め交渉を行います。<b>本拠地と同国出身の選手は年俸-15%＆残留率+15%</b>の大きな特典があります。</span></div>
        <div class="guide-row"><span class="guide-k">③ 5巡ドラフト</span><span class="guide-v">15種類のドラフト方針を選んで若手を獲得します（手動指名／自動進行どちらも可能）。</span></div>
        <div class="guide-row"><span class="guide-k">④ 施設投資＆次季へ</span><span class="guide-v">貯まった資金で8種の施設を強化し、準備完了後に次のシーズンへ進みます。</span></div>
      </div>
    `;
  } else if (guideSection === 'howto_adv') {
    content = `
      <div class="guide-card">
        <h4>🎓 応用編①：戦術相性・モメンタム・環境を読む</h4>
        <div class="guide-row"><span class="guide-k">隊形じゃんけん</span><span class="guide-v">相手の守備が重厚（46 Bear / Goal Line）ならSpread/Emptyのパス、軽量（Dime / Prevent）ならJumbo/I-Formのランが最大+25%有利になります。</span></div>
        <div class="guide-row"><span class="guide-k">7段階モメンタム</span><span class="guide-v">TDやターンオーバー奪取で勢いが最大+3（⚡ゾーン）まで上昇し作戦成功率に直結します。劣勢時は確実なショートパスやランで流れを止めましょう。</span></div>
        <div class="guide-row"><span class="guide-k">風向き＆後半反転</span><span class="guide-v">左上の風HUDを確認。向かい風・強横風ではロングパスとFG精度が落ちるためラン中心に。Q3開始時に攻撃方向と風向きが反転します。</span></div>
        <div class="guide-row"><span class="guide-k">HTA（ホーム優位）</span><span class="guide-v">悪天候・高地・ドーム騒音・芝の違いでホーム有利が強まります。アウェイでは規律とメンタリティの高い選手起用が有効です。</span></div>
      </div>
      <div class="guide-card">
        <h4>🎓 応用編②：15シーズン王朝を築く経営＆育成</h4>
        <div class="guide-row"><span class="guide-k">都市経済×地域補正</span><span class="guide-v"><b>S/A大都市</b>はメガ企業スポンサーで資金を稼ぎ施設を最速強化。<b>B/C中堅・挑戦都市やアフリカ・南米</b>は地元愛年俸割引・身体能力・モメンタム・熱狂HTAを活かしてコスパ良く勝つのが王道です。</span></div>
        <div class="guide-row"><span class="guide-k">同国出身ロスター戦略</span><span class="guide-v">本拠地と同国出身の選手を集めると総年俸が大幅に浮き、余剰資金（毎年25%貯金）が急増します。長期王朝では最強の資金源になります。</span></div>
        <div class="guide-row"><span class="guide-k">施設投資の優先順位</span><span class="guide-v">序盤は<b>作戦室</b>（相性UP）・<b>練習場</b>（成長＆天候耐性）・<b>メディカル</b>（ケガ減）が効果的。ただしLv合計×$0.55Mの年間維持費がかかるため、資金残高と相談して伸ばしましょう。</span></div>
        <div class="guide-row"><span class="guide-k">成長曲線と世代交代</span><span class="guide-v">37歳で引退します。31歳以降の衰え前に高年俸ベテランを放出し、<b>晩成型・鉄人型・二段階覚醒型</b>の若手をドラフトで確保するのが黄金期維持の秘訣です。</span></div>
        <div class="guide-row"><span class="guide-k">自作作戦＆完全オート</span><span class="guide-v">「✏️ 作戦」タブでオリジナルルートを描き、「📋 ゲームプラン」で状況別確率を組めば、GM兼ヘッドコーチとして完全オート観戦でも優勝を狙えます。</span></div>
      </div>
    `;
  } else if (guideSection === 'stats') {
    const statDesc = {
      spd:'最高走速度。ラン突破・ディープパス・カバー追従に直結',
      acc:'初速の立ち上がり。ルートカット・パスラッシュ初動に影響',
      pwr:'当たり強さ・投球/キック飛距離・ブロック/ブレイクタックル',
      agi:'切り返し・タックル回避・レシーバーの分離能力',
      thp:'QBの投球スピードとロングパス飛距離',
      tha:'QBのパス精度・着弾ブレ軽減、KのFG成功率',
      cth:'レシーバーの捕球成功率・競り合い強さ',
      blk:'OL/TE/FBのパスプロテクション＆ランブロック保持力',
      tak:'守備のタックル確実性（ブレイクタックル阻止）',
      iq:'QBのターゲット切替判断・守備の反応速度・反則軽減'
    };
    content = `
      <div class="guide-card">
        <h4>📊 選手個人能力（10項目）</h4>
        ${STAT_DEFS.map(s => `<div class="guide-row"><span class="guide-k">${s.short} (${s.label})</span><span class="guide-v">${statDesc[s.key]||''}</span></div>`).join('')}
      </div>
      <div class="guide-card">
        <h4>✨ 特殊能力（5項目）＆ グレード（5段階）</h4>
        ${SPECIAL_DEFS.map(s => `<div class="guide-row"><span class="guide-k">${s.short} (${s.label})</span><span class="guide-v">${s.desc}</span></div>`).join('')}
        <div class="guide-row"><span class="guide-k">グレード基準</span><span class="guide-v"><b>Legend</b>(OVR90+ / チーム上限2) ＞ <b>Superstar</b>(84+ / 上限4) ＞ <b>Pro</b>(78+ / 上限10) ＞ <b>Average</b>(70+) ＞ <b>Backup</b></span></div>
      </div>
    `;
  } else if (guideSection === 'traits') {
    content = `
      <div class="guide-card">
        <h4>📈 成長曲線（8種類）</h4>
        ${GROWTH_CURVES.map(g => `<div class="guide-row"><span class="guide-k">${g.label}</span><span class="guide-v">全盛期 ${g.peak[0]}〜${g.peak[1]}歳 — ${g.desc}</span></div>`).join('')}
      </div>
      <div class="guide-card">
        <h4>🎭 選手性格（10種類）</h4>
        ${PERSONALITIES.map(p => `<div class="guide-row"><span class="guide-k">${p.label}</span><span class="guide-v">相性◎: ${p.good.length}種 / 衝突注意: ${p.bad.length}種（ケミストリー＆反則率に影響）</span></div>`).join('')}
      </div>
      <div class="guide-card">
        <h4>🧢 ヘッドコーチ特性（12種類 ＆ 疲労交代閾値）</h4>
        ${HC_TRAITS.map(h => `<div class="guide-row"><span class="guide-k">${h.label}</span><span class="guide-v">${h.desc}（標準交代閾値: <b>${HC_FATIGUE_THRESHOLDS[h.id]||72}%</b>）</span></div>`).join('')}
      </div>
    `;
  } else if (guideSection === 'team') {
    const tDesc = {
      passOff:'QBとWR/TEの総合パス攻撃力', runOff:'RB/FBとOLの地上戦突破力', passPro:'OLのQB保護時間',
      passCov:'DB/LBのパスカバー精度', runDef:'DL/LBのラン阻止力', passRush:'DL/LBのQBサック圧力',
      specialTeams:'K/P/LSのキック精度', clutch:'Q4・接戦時の勝負強さ', discipline:'反則発生率の抑制力',
      chemistry:'選手＆HC性格相性と継続年数による連携', rosterDepth:'控え選手層の厚さ（後半スタミナ維持）',
      homeMastery:'ホーム球場でのHTA増幅力', roadResilience:'アウェイ騒音・悪天候への耐性', weatherRes:'雨/雪/風/暑/寒の総合耐性'
    };
    content = `
      <div class="guide-card">
        <h4>🏟️ チーム能力（14項目）</h4>
        ${TEAM_RATING_DEFS.map(d => `<div class="guide-row"><span class="guide-k">${d.label}</span><span class="guide-v">${tDesc[d.key]||''}</span></div>`).join('')}
      </div>
    `;
  } else if (guideSection === 'forms') {
    const oDesc = {
      'I-Form':'FBがリードブロックする王道パワーラン＆PA隊形', 'Singleback':'ラン・パス両対応の万能バランス隊形',
      'Pro Set':'2バックで左右どちらにも展開できる古典隊形', 'Shotgun':'QBが深く構えパス視野と時間を確保',
      'Spread':'ワイドに展開し守備ボックスを薄くする現代パス隊形', 'Empty':'5人全員レシーバーの究極パス特化隊形',
      'Pistol':'Shotgunの視野とI-Formのラン威力を両立', 'Jumbo':'重厚ラインでゴール前・ショートヤーデージを突破'
    };
    const dDesc = {
      '4-3':'DL4+LB3の基本バランス守備', '3-4':'DL3+LB4でブリッツの起点を読みにくくする隊形',
      'Nickel':'DB5人で3WRパスに対抗する現代標準守備', 'Dime':'DB6人でSpread/Emptyのパスを完全封鎖',
      '46 Bear':'前線密集でラン＆QBに猛圧力をかける超攻撃守備', 'Goal Line':'ゴール前ランを絶対阻止する超前傾隊形',
      'Prevent':'ディープゾーンを守りロングTDを防ぐ終盤用隊形'
    };
    content = `
      <div class="guide-card">
        <h4>🏈 攻撃フォーメーション（8種）</h4>
        ${OFF_FORMATIONS.map(f => `<div class="guide-row"><span class="guide-k">${f}</span><span class="guide-v">${oDesc[f]||''}</span></div>`).join('')}
      </div>
      <div class="guide-card">
        <h4>🛡️ 守備フォーメーション（7種）</h4>
        ${DEF_FORMATIONS.map(f => `<div class="guide-row"><span class="guide-k">${f}</span><span class="guide-v">${dDesc[f]||''}</span></div>`).join('')}
      </div>
    `;
  } else if (guideSection === 'rules') {
    content = `
      <div class="guide-card">
        <h4>🚩 反則（ペナルティ）システム</h4>
        ${Object.values(PENALTY_CATALOG).map(p => `<div class="guide-row"><span class="guide-k">${p.name}</span><span class="guide-v">${p.side==='off'?'攻撃':'守備'} ${p.yards}YD${p.autoFirst?' / オート1st':''} — ${p.desc}</span></div>`).join('')}
        <div class="small-hint" style="margin-top:4px;">※発生率は規律・ケミストリー・戦術IQ・メンタリティ・性格・疲労・悪天候・アウェイ騒音により変動します。</div>
      </div>
      <div class="guide-card">
        <h4>⏱️ 時計・環境・疲労＆スペシャリスト起用</h4>
        <div class="guide-row"><span class="guide-k">試合時間(1Q 7分)</span><span class="guide-v">パス不成功・OOB・反則・得点・TO・2ミニッツウォーニングで時計停止。1チーム中央値25〜30点設計。</span></div>
        <div class="guide-row"><span class="guide-k">風向き＆後半反転</span><span class="guide-v">Q3開始時に攻撃方向が反転し、追い風/向かい風/横風の影響も反転します。</span></div>
        <div class="guide-row"><span class="guide-k">疲労と自動交代</span><span class="guide-v">疲労が55%を超えると能力低下＆ケガ率上昇。HC特性に応じた閾値（試合中「👥交代」で手動変更可）でサブへ自動交代。</span></div>
        <div class="guide-row"><span class="guide-k">スペシャリスト起用</span><span class="guide-v">ゴール前ランはパワーRB、ロングパスは俊足WRなど作戦に最適な選手を25人枠から自動選出。</span></div>
      </div>
    `;
  } else if (guideSection === 'world') {
    content = `
      <div class="guide-card">
        <h4>🌍 世界36球団リーグ構成（2カンファレンス×3地区）</h4>
        <div class="guide-row"><span class="guide-k">36チーム配分</span><span class="guide-v">北米24都市＋欧州4(ロンドン/ベルリン/パリ/マドリード)＋アフリカ2(ラゴス/ヨハネスブルグ)＋アジア3(東京/ソウル/シンガポール)＋南米3(サンパウロ/ブエノスアイレス/ボゴタ)</span></div>
        <div class="guide-row"><span class="guide-k">プレイオフ16制</span><span class="guide-v">各カンファレンス3地区優勝＋ワイルドカード5＝計16チームによるトーナメント</span></div>
        <div class="guide-row"><span class="guide-k">国際選手比率</span><span class="guide-v">米国30% / 世界各大陸70%。出身大陸ごとに能力配分の個性（欧州=パワー規律、アフリカ=スピード、アジア=IQ精密、南米=アジリティ技巧）があるが、OVRとチーム力期待値は完全均衡設計。</span></div>
        <div class="guide-row"><span class="guide-k">地域契約相性</span><span class="guide-v">自チーム都市と同大陸の選手は引き留め交渉+15%・FA年俸10%優遇。スポンサー100社のうち地元大陸企業は年間契約金+25%優遇。</span></div>
      </div>
      <div class="guide-card">
        <h4>🎬 試合開始シーケンス ＆ キックオフ・トリックプレイ</h4>
        <div class="guide-row"><span class="guide-k">試合開始演出</span><span class="guide-v">オープニングムービー（戦力・成績・注目選手紹介）→ コイントス → キックオフ戦術（ディープ/スクイブ/オンサイド）の流れで開幕。</span></div>
        <div class="guide-row"><span class="guide-k">トリックプレイ</span><span class="guide-v">特殊・PA枠の「🎭フリー・フリッカー / ダブルパス / WRリバース / HBオプションパス / フィリー・スペシャル」および「🎭フェイク」ボタン（フェイクパント/フェイクFG）で奇襲が可能。</span></div>
        <div class="guide-row"><span class="guide-k">🌙 ナイトゲーム</span><span class="guide-v">各週18試合のうち注目4試合のみ「WORLD PRIMETIME」として世界中継され、夜空＆ナイター照明演出と高額スポンサー賞金が付与されます。</span></div>
        <div class="guide-row"><span class="guide-k">🔥 7段階モメンタム</span><span class="guide-v">-3(氷結)〜+3(ゾーン)の7段階。試合中のビッグプレイ・TD・TOや、シーズン連勝・連敗で変動し、監督・選手特性で発生傾向が変わります。</span></div>
        <div class="guide-row"><span class="guide-k">📊 チーム統計</span><span class="guide-v">リーグタブの「📊 チーム統計」から全36球団の能力・成績・収支・維持費をワンタップで比較・ソート閲覧できます。</span></div>
        <div class="guide-row"><span class="guide-k">🌍 地域・都市文化</span><span class="guide-v">フロントオフィス・クラブハウス・スタジアムに各都市のランドマークSVG＆アニメーションを表示。選手名・監督名・外観も24カ国・5大陸の特色を反映します。</span></div>
        <div class="guide-row"><span class="guide-k">🏗️ 15季施設＆維持費</span><span class="guide-v">全8施設Lv.6(計Lv.48)まで通常プレイ約15シーズン前後で到達する収支設計。毎シーズン開幕時に施設レベルに応じた年間維持費($0.55M/Lv)が精算されます。</span></div>
        <div class="guide-row"><span class="guide-k">🎵 都市別拠点BGM</span><span class="guide-v">オフィス・クラブハウス滞在中、本拠地の大陸・都市に応じた専用ループBGM（Web Audio API）が流れます（初期設定はOFF。上部ミュートボタンまたは拠点バーでON切替）。</span></div>
        <div class="guide-row"><span class="guide-k">🏢 室内ビジュアル</span><span class="guide-v">オフィス（GMデスク・戦術ボード・トロフィー棚）とクラブハウス（ロッカー・ミーティングTV・ラウンジ）が都市別の内装と窓外ランドマークで描かれます。</span></div>
        <div class="guide-row"><span class="guide-k">🚀 初期編成ウィザード</span><span class="guide-v">新規開始時に36都市選択＋全20種類のチーム方針（超有利のメガオーナー黄金期、超ハードのどん底からの奇跡・財政破綻再建、地元出身スター軍団、トレンチ支配、ノーフライゾーン等）から自由に選べます。</span></div>
        <div class="guide-row"><span class="guide-k">🏠 同国出身契約優遇</span><span class="guide-v">自チームの本拠地国（例：東京＝Japan、ロンドン＝UK、SF＝USA等）と同じ国出身の選手は、総年俸・契約更新・FA獲得時に年俸が15%割引され、残留交渉成功率もさらに+15%優遇されます。</span></div>
        <div class="guide-row"><span class="guide-k">💹 経済格差＆地域補正</span><span class="guide-v">S/A超大都市はメガ企業スポンサーが有利。一方B/C中堅・挑戦都市やアフリカ・南米地域は身体能力・アジリティ・モメンタム・熱狂HTA・地元愛年俸割引などの固有強みを持ちます。</span></div>
      </div>
    `;
  } else {
    content = `
      <div class="guide-card">
        <h4>🏗️ チーム施設（8種 × 6グレード）</h4>
        ${FACILITY_DEFS.map(f => `<div class="guide-row"><span class="guide-k">${f.icon} ${f.name}</span><span class="guide-v">${f.desc}</span></div>`).join('')}
      </div>
      <div class="guide-card">
        <h4>💼 スポンサー契約(50社) ＆ 賞金制度</h4>
        <div class="guide-row"><span class="guide-k">複数年契約</span><span class="guide-v">オフにメイン1社＋サブ最大3社と1〜3年契約。毎季固定契約金＋ボーナス15%優遇。</span></div>
        <div class="guide-row"><span class="guide-k">スポット賞金</span><span class="guide-v">レギュラーシーズンの同地区ライバル戦・ビッグゲームで勝者総取りの特別賞金が発生！</span></div>
        <div class="guide-row"><span class="guide-k">シーズン25ボーナス</span><span class="guide-v">スター数・連勝・ケミストリー・低反則・攻守上位・優勝など25項目を50社規模に応じて表彰。</span></div>
      </div>
    `;
  }

  el.innerHTML = `
    <div class="section-card">
      <div class="section-title"><span>📚 PLAYMAKER 総合ガイド・用語解説</span></div>
      <div class="row-flex" style="margin-bottom:8px;">
        ${cats.map(([k, lbl]) => `<button class="cat-pill ${guideSection===k?'active':''}" data-gsec="${k}">${lbl}</button>`).join('')}
      </div>
      ${content}
    </div>
  `;
  el.querySelectorAll('[data-gsec]').forEach(b => {
    b.onclick = () => { guideSection = b.dataset.gsec; renderPlaybookView(); };
  });
}

// =========================================================================
// 10. 下部ナビゲーション切替 & 起動
// =========================================================================
let tacticsSubTab = 'design';
function switchTacticsSub(sub) {
  tacticsSubTab = sub;
  switchPlaybookUnifiedSub(sub === 'plan' ? 'plan' : 'design');
}

// =========================================================================
// v74: 完全独立「🏆 プレイオフ専用モード画面」 ＆ ボトムナビ4タブ整理・試合復帰動的表示
// =========================================================================
let activeMainTabKey = 'hub';

function isMatchActiveInProgress() {
  if (typeof match === 'undefined' || !match || match.gameOver) return false;
  const gs = match.gameStats;
  const playsCnt = gs ? ((gs.user && gs.user.plays) || 0) + ((gs.opp && gs.opp.plays) || 0) : 0;
  return (match.quarter > 1 || match.clockSec < QUARTER_SEC || match.userScore > 0 || match.oppScore > 0 || playsCnt > 0 || !!isSimulating);
}

function updateBottomNavState(currentKey = activeMainTabKey) {
  const retBtn = document.getElementById('nav-return-game-btn');
  if (retBtn) {
    // 拠点(非試合時)や試合画面自身にいるときは非表示。試合進行中に別タブへ移った時のみ表示！
    const showReturn = (currentKey !== 'game' && isMatchActiveInProgress());
    retBtn.style.display = showReturn ? '' : 'none';
  }
  const sd = appState.seasonData || {};
  const isPoPhase = (sd.phase === 'playoffs' && !!sd.playoffs);
  const lgBtn = document.getElementById('nav-league-btn');
  const lgLbl = document.getElementById('nav-league-lbl');
  if (lgBtn && lgLbl) {
    lgBtn.classList.toggle('nav-po-glow', isPoPhase);
    lgLbl.textContent = isPoPhase ? 'プレイオフ' : 'リーグ';
  }
}

function renderPlayoffsModeView() {
  const el = document.getElementById('playoffs-mode-content');
  if (!el) return;
  const sd = appState.seasonData || {};
  if (sd.phase !== 'playoffs' || !sd.playoffs) {
    const wkNow = sd.currentWeek || 1;
    const totWks = sd.totalWeeks || 17;
    const uRecPo = (sd.standings && sd.standings[appState.userTeamId]) || { w:0, l:0, t:0 };
    el.innerHTML = `
      <div class="section-card" style="text-align:center;padding:16px 12px;">
        ${AssetManager.getSrc('po_night_atmosphere') ? `<div class="art-banner-box" style="height:112px;margin-bottom:10px;"><img src="${AssetManager.getSrc('po_night_atmosphere')}" alt="Playoffs"><div class="art-banner-cap">🏆 ROAD TO THE CHAMPIONSHIP BOWL (14-TEAM / #1 BYE)</div></div>` : ''}
        <div style="font-size:1.02rem;font-weight:900;color:#fde047;margin-bottom:6px;">🏆 プレイオフ専用モード（現在: ${sd.phase === 'finished' ? 'シーズン終了' : `レギュラー第${wkNow}/${totWks}週`}）</div>
        <div class="small-hint" style="margin-bottom:10px;line-height:1.45;">
          現在戦績: <b>${uRecPo.w}勝${uRecPo.l}敗</b>。レギュラーシーズン全${totWks}週を消化すると、各カンファレンス7チーム（計14チーム・第1シード1回戦免除BYE）によるポストシーズンが開幕します！
        </div>
        <div class="row-flex" style="gap:6px;">
          <button class="btn btn-gold" id="po-mode-to-league" style="flex:1;">📊 リーグ・順位表へ</button>
          <button class="btn btn-blue" id="po-mode-to-hub" style="flex:1;">🏠 拠点へ戻る</button>
        </div>
      </div>
    `;
    const bLeg = el.querySelector('#po-mode-to-league');
    if (bLeg) bLeg.onclick = () => { leagueSubTab = 'season'; switchMainTab('league'); };
    const bHub = el.querySelector('#po-mode-to-hub');
    if (bHub) bHub.onclick = () => switchMainTab('hub');
    return;
  }

  applyV86BrightSurface(el, 'playoffs_view', (sd.year || 2026) + ((sd.playoffs && sd.playoffs.round) || 0));
  const bracketHost = document.createElement('div');
  renderSeasonSubTab(bracketHost);

  const po = sd.playoffs;
  const poIds = new Set();
  ['AGC', 'NGC'].forEach(c => ((po.seeds && po.seeds[c]) || []).forEach(s => poIds.add(s.teamId)));

  const mvpCands = Object.values(sd.playerStats || {})
    .filter(p => p && poIds.has(p.teamId))
    .map(p => ({
      ...p,
      mvpSc: (p.passYds || 0) * 0.04 + (p.rushYds || 0) * 0.11 + (p.recYds || 0) * 0.11 + ((p.passTD || 0) + (p.rushTD || 0) + (p.recTD || 0) + (p.retTD || 0)) * 8 + (p.sacks || 0) * 9 + (p.defInts || 0) * 12 + ((p.fumbleForce || 0) + (p.fumbleRec || 0)) * 8
    }))
    .sort((a, b) => b.mvpSc - a.mvpSc)
    .slice(0, 5);

  const upsets = [];
  ['wc', 'div', 'conf', 'sb'].forEach(rk => {
    (po.games[rk] || []).forEach(g => {
      if (!g.played) return;
      const winAway = g.awayScore > g.homeScore;
      const wSeed = winAway ? g.aSeed : g.hSeed;
      const lSeed = winAway ? g.hSeed : g.aSeed;
      if (wSeed > lSeed) {
        const wT = getTeam(winAway ? g.away : g.home);
        const lT = getTeam(winAway ? g.home : g.away);
        upsets.push(`🔥 <b>#${wSeed} ${wT.abbr}</b> が #${lSeed} ${lT.abbr} を撃破！ (${g.homeScore}-${g.awayScore})`);
      }
    });
  });

  const mvpRaceHtml = `
    <div class="section-card" style="border-top:3px solid #facc15;">
      <div class="section-title">
        <span>👑 ポストシーズン MVP レース ＆ 注目ストーリー</span>
        <button class="btn btn-sm btn-blue" id="po-mode-to-league-stats">📊 リーグ統計へ</button>
      </div>
      ${upsets.length > 0
        ? `<div style="background:rgba(239,68,68,0.12);border:1px solid rgba(248,113,113,0.45);border-radius:8px;padding:7px 9px;margin-bottom:8px;font-size:0.76rem;color:#fecaca;">
            <div style="font-weight:900;color:#fca5a5;margin-bottom:2px;">⚡ 今大会のジャイアントキリング速報</div>
            ${upsets.slice(0, 4).map(u => `<div>${u}</div>`).join('')}
          </div>`
        : `<div class="small-hint" style="margin-bottom:7px;">下位シードによるアップセットが発生すると、ここに速報が刻まれます！</div>`
      }
      ${mvpCands.map((p, i) => `
        <div class="po-mvp-row">
          <div><b style="color:${i===0?'#fde047':'#94a3b8'};">#${i+1}</b> <span class="pos-pill">${p.pos}</span> <b>#${p.num} ${p.name}</b> <span class="small-hint">(${p.teamId})</span></div>
          <div style="color:#7dd3fc;font-weight:800;font-size:0.73rem;">${p.pos==='QB' ? `パス${Math.round(p.passYds||0)}Y / ${p.passTD||0}TD / RTG ${calcQbPasserRating(p.passComp,p.passAtt,p.passYds,p.passTD,p.ints).toFixed(1)}` : (p.rushYds>p.recYds ? `ラン${Math.round(p.rushYds||0)}Y (${p.rushTD||0}TD)` : (p.recYds>0 ? `捕球${Math.round(p.recYds||0)}Y (${p.recTD||0}TD)` : `${p.sacks||0}SCK / ${p.defInts||0}INT`))}</div>
        </div>
      `).join('')}
    </div>
  `;

  el.innerHTML = '';
  el.appendChild(bracketHost);
  const extraDiv = document.createElement('div');
  extraDiv.innerHTML = mvpRaceHtml;
  el.appendChild(extraDiv);

  const toLg = el.querySelector('#po-mode-to-league-stats');
  if (toLg) toLg.onclick = () => { leagueSubTab = 'teamstats'; switchMainTab('league'); };
  bindClickableTeamLinks(el);
}


// =========================================================================
// v75: 独立「📊 成績」専用画面（個人年間/通算・チーム年間/通算・Week1〜17＆PO試合結果詳細）
// =========================================================================
let statsMainSub = 'players';    // 'players' | 'teams' | 'games'
let statsPeriod = 'season';      // 'season' | 'career'
let statsScope = 'ALL';          // 'ALL' | 'AGC' | 'NGC'
let statsPlayerCat = 'qbr';      // デフォルトはQBレイティング最優先！
let statsTeamSort = 'pct';
let statsGamesWeek = 'CUR';      // 'CUR' | 1..17 | 'PO'

function openGameBoxScoreModal(gameObj, label = '試合結果詳細') {
  if (!gameObj) return;
  const ov = document.getElementById('modal-overlay');
  const body = document.getElementById('modal-body');
  if (!ov || !body) return;
  const hT = getTeam(gameObj.home), aT = getTeam(gameObj.away);
  if (!hT || !aT) return;
  const bs = gameObj.boxScore || null;
  const fmtDiff = (v) => `<span class="to-diff-pill ${v>0?'pos':(v<0?'neg':'')}">${v>0?'+'+v:(v<0?v:'±0')}</span>`;

  let detailRows = '';
  if (bs && bs.home && bs.away) {
    const h = bs.home, a = bs.away;
    const hDiff = (h.takeaways || 0) - (h.giveaways || 0);
    const aDiff = (a.takeaways || 0) - (a.giveaways || 0);
    detailRows = `
      <table class="po-cmp-table" style="margin-bottom:8px;">
        <thead><tr><th>${hT.abbr} (HOME)</th><th>試合スタッツ詳細</th><th>${aT.abbr} (AWAY)</th></tr></thead>
        <tbody>
          <tr><td><b>${h.totalYds || 0} YD</b></td><td>総獲得ヤード</td><td><b>${a.totalYds || 0} YD</b></td></tr>
          <tr><td>${h.passYds || 0}YD (${h.passComp||0}/${h.passAtt||0}, ${h.passTD||0}TD)</td><td>パス成績</td><td>${a.passYds || 0}YD (${a.passComp||0}/${a.passAtt||0}, ${a.passTD||0}TD)</td></tr>
          <tr><td style="color:#38bdf8;font-weight:900;">${Number(h.qbRating||0).toFixed(1)}</td><td>🎯 QBレイティング</td><td style="color:#38bdf8;font-weight:900;">${Number(a.qbRating||0).toFixed(1)}</td></tr>
          <tr><td>${h.rushYds || 0}YD (${h.rushTD||0}TD)</td><td>ラン成績</td><td>${a.rushYds || 0}YD (${a.rushTD||0}TD)</td></tr>
          <tr><td>${h.sacks || 0} SCK</td><td>サック数</td><td>${a.sacks || 0} SCK</td></tr>
          <tr><td style="color:#fbbf24;">${h.pen || 0}回 (${h.penYds || 0}YD)</td><td>🚩 反則 / ペナルティYD</td><td style="color:#fbbf24;">${a.pen || 0}回 (${a.penYds || 0}YD)</td></tr>
          <tr><td style="color:#4ade80;font-weight:900;">${h.takeaways || 0} (INT:${h.defInts||0} / FR:${h.fumRec||0})</td><td>🔥 TAKE AWAY (奪取)</td><td style="color:#4ade80;font-weight:900;">${a.takeaways || 0} (INT:${a.defInts||0} / FR:${a.fumRec||0})</td></tr>
          <tr><td style="color:#fca5a5;font-weight:900;">${h.giveaways || 0} (INT:${h.intsThrown||0} / FL:${h.fumLost||0})</td><td>💥 GIVE AWAY (喪失)</td><td style="color:#fca5a5;font-weight:900;">${a.giveaways || 0} (INT:${a.intsThrown||0} / FL:${a.fumLost||0})</td></tr>
          <tr><td>${fmtDiff(hDiff)}</td><td>⚖️ ターンオーバー収支 (+/-)</td><td>${fmtDiff(aDiff)}</td></tr>
        </tbody>
      </table>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;font-size:0.74rem;margin-bottom:8px;">
        <div style="background:#0a1222;padding:6px;border-radius:7px;">
          <div style="font-weight:900;color:#7dd3fc;margin-bottom:2px;">⭐ ${hT.abbr} 主要選手</div>
          <div>QB ${h.qbName||'--'}: ${h.passYds||0}Y/${h.passTD||0}TD</div>
          <div>RB ${h.rbName||'--'}: ${h.rushYds||0}Y/${h.rushTD||0}TD</div>
        </div>
        <div style="background:#0a1222;padding:6px;border-radius:7px;">
          <div style="font-weight:900;color:#fca5a5;margin-bottom:2px;">⭐ ${aT.abbr} 主要選手</div>
          <div>QB ${a.qbName||'--'}: ${a.passYds||0}Y/${a.passTD||0}TD</div>
          <div>RB ${a.rbName||'--'}: ${a.rushYds||0}Y/${a.rushTD||0}TD</div>
        </div>
      </div>
    `;
  } else {
    detailRows = `<div class="small-hint" style="padding:10px;text-align:center;background:#0a1222;border-radius:8px;margin-bottom:8px;">※この試合は詳細ボックススコア保存前の過去記録です（v75以降の試合から詳細スタッツ・TO収支が自動記録されます）。</div>`;
  }

  body.innerHTML = `
    <div class="section-title" style="margin-bottom:6px;">
      <span>📋 ${label}</span>
      <span class="ovr-pill">${gameObj.played ? 'FINAL' : '未実施'}</span>
    </div>
    <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;background:#0a1222;border:1px solid #243654;border-radius:9px;margin-bottom:8px;">
      <div style="display:flex;align-items:center;gap:6px;">
        ${createHelmetSVG(hT, 34, 'right')}
        <div><div style="font-weight:900;">${hT.abbr}</div><div class="small-hint">HOME</div></div>
      </div>
      <div style="font-size:1.35rem;font-weight:900;color:#fde047;">${gameObj.played ? `${gameObj.homeScore} - ${gameObj.awayScore}` : 'VS'}</div>
      <div style="display:flex;align-items:center;gap:6px;text-align:right;">
        <div><div style="font-weight:900;">${aT.abbr}</div><div class="small-hint">AWAY</div></div>
        ${createHelmetSVG(aT, 34, 'left')}
      </div>
    </div>
    ${detailRows}
    <div class="row-flex">
      <button class="btn btn-blue" id="bs-open-radar" style="flex:1;">📊 8角形チーム比較</button>
      <button class="btn btn-gold" id="bs-close" style="flex:1;">閉じる</button>
    </div>
  `;
  ov.classList.add('open');
  body.querySelector('#bs-close').onclick = closePlayerModalAndResume;
  body.querySelector('#bs-open-radar').onclick = () => openPlayoffMatchupCompareModal(hT.id, aT.id, label);
}

function renderStatsModeView() {
  const el = document.getElementById('stats-mode-content');
  if (!el) return;
  const sd = appState.seasonData || {};
  applyV86BrightSurface(el, `stats_${statsMainSub || 'players'}`, (sd.year || 2026) + (sd.currentWeek || 1));
  const uId = appState.userTeamId;
  const teamConfMap = {};
  appState.teams.forEach(t => { teamConfMap[t.id] = t.conf; });

  let bodyHtml = '';
  if (statsMainSub === 'players') {
    const srcMap = statsPeriod === 'career' ? (sd.careerPlayerStats || {}) : (sd.playerStats || {});
    const allEntries = Object.values(srcMap).filter(p => p && (statsScope === 'ALL' || teamConfMap[p.teamId] === statsScope));
    const minAtt = statsPeriod === 'career' ? 30 : 12;
    const catDefs = [
      { id:'qbr',   label:'🎯 QBレート(主)', val: p => ((p.passAtt||0) >= minAtt ? calcQbPasserRating(p.passComp, p.passAtt, p.passYds, p.passTD, p.ints) : 0),
        fmt: p => `<b style="color:#38bdf8;">${calcQbPasserRating(p.passComp, p.passAtt, p.passYds, p.passTD, p.ints).toFixed(1)}</b> <span style="font-size:0.68rem;color:#cbd5e1;">(${p.passAtt?Math.round((p.passComp||0)/p.passAtt*100):0}% ${Math.round(p.passYds||0)}Y ${p.passTD||0}TD/${p.ints||0}I)</span>` },
      { id:'pass',  label:'パスYD',    val: p => Math.round(p.passYds || 0), fmt: p => `${Math.round(p.passYds||0)}YD (${p.passTD||0}TD/${p.ints||0}I)` },
      { id:'rush',  label:'ランYD',    val: p => Math.round(p.rushYds || 0), fmt: p => `${Math.round(p.rushYds||0)}YD (${p.rushTD||0}TD)` },
      { id:'rec',   label:'捕球YD',    val: p => Math.round(p.recYds || 0),  fmt: p => `${Math.round(p.recYds||0)}YD (${p.recTD||0}TD)` },
      { id:'td',    label:'総TD',      val: p => (p.passTD||0)+(p.rushTD||0)+(p.recTD||0)+(p.retTD||0), fmt: p => `${(p.passTD||0)+(p.rushTD||0)+(p.recTD||0)+(p.retTD||0)} TD` },
      { id:'sack',  label:'サック',    val: p => p.sacks || 0,               fmt: p => `${p.sacks||0} SCK (${p.tackles||0}TKL)` },
      { id:'int',   label:'守備INT',   val: p => p.defInts || 0,             fmt: p => `${p.defInts||0} INT (${p.tackles||0}TKL)` },
      { id:'fffr',  label:'FF/FR',     val: p => (p.fumbleForce||0)+(p.fumbleRec||0), fmt: p => `${p.fumbleForce||0}FF / ${p.fumbleRec||0}FR` },
      { id:'k_ret', label:'K/リターン', val: p => (p.fgMade||0)*30 + Math.round(p.retYds||0) + (p.retTD||0)*80, fmt: p => (p.fgAtt||0)>0 ? `FG ${p.fgMade}/${p.fgAtt} (最長${p.fgLong||0}Y)` : `RET ${Math.round(p.retYds||0)}Y (${p.retTD||0}TD)` }
    ];
    const curCat = catDefs.find(c => c.id === statsPlayerCat) || catDefs[0];
    const ranked = [...allEntries].filter(p => curCat.val(p) > 0).sort((a, b) => curCat.val(b) - curCat.val(a)).slice(0, 25);

    bodyHtml = `
      <div class="section-card">
        <div class="section-title">
          <span>🏅 個人成績ランキング (${statsPeriod==='career'?'🏆 キャリア通算':'📅 今季年間'})</span>
          <span class="small-hint">選手タップで成長推移グラフ</span>
        </div>
        <div class="leader-filter-bar">
          <button class="btn btn-sm ${statsPeriod==='season'?'btn-gold':''}" data-sper="season">📅 今季年間</button>
          <button class="btn btn-sm ${statsPeriod==='career'?'btn-gold':''}" data-sper="career">🏆 キャリア通算</button>
          <button class="btn btn-sm ${statsScope==='ALL'?'btn-blue':''}" data-sscp="ALL">🌐 全体(40)</button>
          <button class="btn btn-sm ${statsScope==='AGC'?'btn-blue':''}" data-sscp="AGC">🔵 AGC</button>
          <button class="btn btn-sm ${statsScope==='NGC'?'btn-blue':''}" data-sscp="NGC">🔴 NGC</button>
        </div>
        <div class="leader-filter-bar">
          ${catDefs.map(c => `<button class="btn btn-sm ${statsPlayerCat===c.id?'btn-gold':''}" data-spcat="${c.id}" style="padding:3px 7px;font-size:0.71rem;">${c.label}</button>`).join('')}
        </div>
        ${ranked.length > 0 ? `
          <div style="overflow-x:auto;">
            <table class="leader-rank-table">
              <thead><tr><th>#</th><th>選手 (タップで推移)</th><th>球団</th><th>Pos</th><th style="text-align:right;">成績</th></tr></thead>
              <tbody>
                ${ranked.map((p, i) => `
                  <tr class="${p.teamId===uId?'user-row':''}" data-open-pstat-tid="${p.teamId}" data-open-pstat-pid="${p.id}" style="cursor:pointer;">
                    <td style="font-weight:900;color:${i<3?'#fde047':'#94a3b8'};">${i+1}</td>
                    <td style="font-weight:800;color:#fff;text-decoration:underline;">#${p.num} ${p.name}</td>
                    <td>${p.teamId}</td>
                    <td><span class="pos-pill">${p.pos}</span></td>
                    <td style="text-align:right;">${curCat.fmt(p)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        ` : `<div class="small-hint" style="padding:12px 0;text-align:center;">まだ記録がありません。試合を進めると年間・通算ランキングが自動集計されます。</div>`}
      </div>
    `;
  } else if (statsMainSub === 'teams') {
    const srcPMap = statsPeriod === 'career' ? (sd.careerPlayerStats || {}) : (sd.playerStats || {});
    const tRows = appState.teams.map(t => {
      const st = statsPeriod === 'career'
        ? ((sd.teamCareerStats && sd.teamCareerStats[t.id]) || (sd.standings && sd.standings[t.id]) || { w:0,l:0,t:0,pf:0,pa:0 })
        : ((sd.standings && sd.standings[t.id]) || { w:0,l:0,t:0,pf:0,pa:0 });
      const g = Math.max(1, (st.w||0)+(st.l||0)+(st.t||0));
      const pct = ((st.w||0)+(st.t||0)*0.5) / g;
      const pList = Object.values(srcPMap).filter(p => p && p.teamId === t.id);
      const pAtt = pList.reduce((a,x)=>a+(x.passAtt||0),0), pComp = pList.reduce((a,x)=>a+(x.passComp||0),0);
      const pYds = Math.round(pList.reduce((a,x)=>a+(x.passYds||0),0)), pTD = pList.reduce((a,x)=>a+(x.passTD||0),0), pInt = pList.reduce((a,x)=>a+(x.ints||0),0);
      const rYds = Math.round(pList.reduce((a,x)=>a+(x.rushYds||0),0));
      const qbr = calcQbPasserRating(pComp, pAtt, pYds, pTD, pInt);
      const tm = (sd.teamMetrics && sd.teamMetrics[t.id]) || {};
      const toDiff = (tm.takeawaysTotal || 0) - (tm.giveawaysTotal || 0);
      return { team: t, ovr: getTeamOverall(t), w: st.w||0, l: st.l||0, pct, pf: st.pf||0, pa: st.pa||0, diff: (st.pf||0)-(st.pa||0), pYds, rYds, qbr, penYds: tm.penaltyYdsTotal||0, negPenYds: -(tm.penaltyYdsTotal||0), toDiff };
    }).sort((a, b) => (b[statsTeamSort] ?? 0) - (a[statsTeamSort] ?? 0));

    bodyHtml = `
      <div class="section-card">
        <div class="section-title">
          <span>🏟️ チーム成績 (${statsPeriod==='career'?'🏆 通算':'📅 今季年間'})</span>
          <span class="small-hint">球団タップで10年推移グラフ</span>
        </div>
        <div class="leader-filter-bar">
          <button class="btn btn-sm ${statsPeriod==='season'?'btn-gold':''}" data-sper="season">📅 今季年間</button>
          <button class="btn btn-sm ${statsPeriod==='career'?'btn-gold':''}" data-sper="career">🏆 通算成績</button>
        </div>
        <div style="overflow-x:auto;">
          <table class="tstats-table">
            <thead>
              <tr>
                <th data-sttsort="ovr">球団</th><th data-sttsort="pct">勝敗</th><th data-sttsort="diff">得失差</th>
                <th data-sttsort="qbr">QBレート</th><th data-sttsort="pYds">パスY</th><th data-sttsort="rYds">ランY</th>
                <th data-sttsort="toDiff">TO収支</th><th data-sttsort="negPenYds">反則Y</th>
              </tr>
            </thead>
            <tbody>
              ${tRows.map(x => `
                <tr class="${x.team.id===uId?'user-row':''}">
                  <td style="text-align:left;font-weight:800;"><span class="tap-team-link" data-team-detail="${x.team.id}" data-tdtab="records">${x.team.flag||''} ${x.team.abbr}</span></td>
                  <td><b>${x.w}-${x.l}</b></td>
                  <td style="color:${x.diff>=0?'#4ade80':'#f87171'};">${x.diff>=0?'+':''}${x.diff}</td>
                  <td style="color:#38bdf8;font-weight:800;">${x.qbr.toFixed(1)}</td>
                  <td>${x.pYds}</td><td>${x.rYds}</td>
                  <td style="color:${x.toDiff>0?'#4ade80':(x.toDiff<0?'#f87171':'#cbd5e1')};font-weight:900;">${x.toDiff>0?'+'+x.toDiff:(x.toDiff<0?x.toDiff:'±0')}</td>
                  <td style="color:#fbbf24;">${x.penYds}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  } else {
    // 📅 シーズン試合結果（Week 1〜17 ＋ プレイオフ）＆ タップで詳細モーダル
    const totalW = sd.totalWeeks || 17;
    const curW = Math.min(totalW, Math.max(1, (sd.currentWeek || 1) - (sd.phase === 'regular' && (sd.currentWeek || 1) > 1 ? 1 : 0)));
    const selW = (statsGamesWeek === 'CUR') ? (sd.phase === 'playoffs' ? 'PO' : curW) : statsGamesWeek;
    const pillsHtml = [
      ...Array.from({ length: totalW }, (_, i) => `<button class="stats-week-pill ${selW===(i+1)?'active':''}" data-sgwk="${i+1}">W${i+1}</button>`),
      `<button class="stats-week-pill ${selW==='PO'?'active':''}" data-sgwk="PO">🏆 PO</button>`
    ].join('');

    let gamesList = [];
    if (selW === 'PO' && sd.playoffs && sd.playoffs.games) {
      const rMap = [['wc','ワイルドカード'],['div','ディビジョナル'],['conf','カンファ決勝'],['sb','🏆 チャンピオンシップボウル']];
      rMap.forEach(([rk, rLbl]) => {
        (sd.playoffs.games[rk] || []).forEach((g, idx) => gamesList.push({ g, label: `${rLbl}`, key: `PO_${rk}_${idx}` }));
      });
    } else if (typeof selW === 'number' && sd.schedule && sd.schedule[selW - 1]) {
      sd.schedule[selW - 1].forEach((g, idx) => gamesList.push({ g, label: `Week ${selW}`, key: `W${selW}_${idx}` }));
    }

    const cardsHtml = gamesList.length > 0 ? gamesList.map((item, idx) => {
      const g = item.g;
      const ht = getTeam(g.home), at = getTeam(g.away);
      if (!ht || !at) return '';
      const isU = g.home === uId || g.away === uId;
      const toNote = (g.boxScore && g.boxScore.home)
        ? `<span style="font-size:0.67rem;color:#94a3b8;">TO ${(g.boxScore.home.takeaways - g.boxScore.home.giveaways) >= 0 ? '+' : ''}${g.boxScore.home.takeaways - g.boxScore.home.giveaways}</span>`
        : '';
      return `
        <div class="boxscore-game-card ${isU ? 'is-user' : ''}" data-open-box-idx="${idx}">
          <div style="flex:1;font-weight:800;">${ht.flag||''} ${ht.abbr} <span class="small-hint">(H)</span></div>
          <div style="text-align:center;min-width:78px;">
            <div style="font-weight:900;color:${g.played?'#fde047':'#94a3b8'};">${g.played ? `${g.homeScore} - ${g.awayScore}` : '未実施'}</div>
            ${toNote}
          </div>
          <div style="flex:1;text-align:right;font-weight:800;">${at.abbr} ${at.flag||''}</div>
          <span class="po-cmp-btn">📋 詳細</span>
        </div>
      `;
    }).join('') : `<div class="small-hint" style="padding:14px 0;text-align:center;">シーズンが開幕すると Week 1〜17 の全試合結果がここに表示されます。</div>`;

    window._v75StatsGamesCache = gamesList;
    bodyHtml = `
      <div class="section-card">
        <div class="section-title">
          <span>📅 ${sd.year || 2026} シーズン試合結果 (${selW==='PO'?'プレイオフ':'Week '+selW})</span>
          <span class="small-hint">タップで詳細・TO収支</span>
        </div>
        <div class="stats-week-pills">${pillsHtml}</div>
        <div>${cardsHtml}</div>
      </div>
    `;
  }

  el.innerHTML = `
    <div class="stats-main-bar">
      <button class="btn btn-sm ${statsMainSub==='players'?'btn-gold':''}" data-smsub="players">🏅 個人成績</button>
      <button class="btn btn-sm ${statsMainSub==='teams'?'btn-gold':''}" data-smsub="teams">🏟️ チーム成績</button>
      <button class="btn btn-sm ${statsMainSub==='games'?'btn-gold':''}" data-smsub="games">📅 試合結果</button>
    </div>
    ${bodyHtml}
  `;

  el.querySelectorAll('[data-smsub]').forEach(b => { b.onclick = () => { statsMainSub = b.dataset.smsub; renderStatsModeView(); }; });
  el.querySelectorAll('[data-sper]').forEach(b => { b.onclick = () => { statsPeriod = b.dataset.sper; renderStatsModeView(); }; });
  el.querySelectorAll('[data-sscp]').forEach(b => { b.onclick = () => { statsScope = b.dataset.sscp; renderStatsModeView(); }; });
  el.querySelectorAll('[data-spcat]').forEach(b => { b.onclick = () => { statsPlayerCat = b.dataset.spcat; renderStatsModeView(); }; });
  el.querySelectorAll('[data-sttsort]').forEach(th => { th.onclick = () => { statsTeamSort = th.dataset.sttsort; renderStatsModeView(); }; });
  el.querySelectorAll('[data-sgwk]').forEach(b => { b.onclick = () => { statsGamesWeek = b.dataset.sgwk === 'PO' ? 'PO' : Number(b.dataset.sgwk); renderStatsModeView(); }; });
  el.querySelectorAll('[data-open-pstat-pid]').forEach(tr => {
    tr.onclick = () => {
      const t = getTeam(tr.dataset.openPstatTid);
      if (!t || !t.roster) return;
      const idx = t.roster.findIndex(x => x.id === tr.dataset.openPstatPid);
      if (idx >= 0) openPlayerCardModal(t, idx, false, statsPeriod === 'career' ? 'career' : 'season');
    };
  });
  el.querySelectorAll('[data-open-box-idx]').forEach(card => {
    card.onclick = () => {
      const item = (window._v75StatsGamesCache || [])[Number(card.dataset.openBoxIdx)];
      if (item) openGameBoxScoreModal(item.g, item.label);
    };
  });
  bindClickableTeamLinks(el);
}

function switchMainTab(key) {
  // v75: 「作戦(tactics/design/plan)」はすべて「戦術・解説(playbook)」内へ後方互換リダイレクト
  if (key === 'tactics') { key = 'playbook'; pbSubTab = tacticsSubTab || 'design'; }
  if (key === 'design')  { key = 'playbook'; pbSubTab = 'design'; }
  if (key === 'plan')    { key = 'playbook'; pbSubTab = 'plan'; }
  activeMainTabKey = key;
  document.querySelectorAll('.tab-view').forEach(v => v.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  const tv = document.getElementById(`tab-${key}`);
  if (tv) tv.classList.add('active');
  const navKey = (key === 'playoffs') ? 'league' : key;
  const nb = document.querySelector(`.nav-btn[data-tab="${navKey}"]`);
  if (nb) nb.classList.add('active');

  document.body.classList.toggle('non-game-tab', key !== 'game');
  if (key !== 'game' && document.body.classList.contains('field-expanded')) {
    if (typeof toggleFieldExpanded === 'function') toggleFieldExpanded(false);
  }
  if (key === 'game') {
    if (appState.gameMode === 'season') appState.seasonScene = 'gameday';
    updateModeStripUI();
    resizeGameCanvas(); renderGameFiltersAndPlays();
  }
  if (key === 'hub') { updateModeStripUI(); renderHubView(); }
  SoundEngine.syncHubBgm(key);
  if (key === 'stats') { renderStatsModeView(); }
  if (key === 'playbook') { switchPlaybookUnifiedSub(pbSubTab || 'off'); }
  if (key === 'league') { renderLeagueView(); }
  if (key === 'playoffs') { renderPlayoffsModeView(); }
  updateBottomNavState(key);
}

document.querySelectorAll('.nav-btn').forEach(b => {
  b.onclick = () => {
    const t = b.dataset.tab;
    const sd = appState.seasonData || {};
    if (t === 'league' && sd.phase === 'playoffs' && sd.playoffs && activeMainTabKey !== 'playoffs') {
      switchMainTab('playoffs');
    } else {
      switchMainTab(t);
    }
  };
});


// =========================================================================
// 10.5 スマホアプリ化（PWA Manifest / アイコン生成 / インストールガイド / 画面常時点灯）
// =========================================================================
let deferredInstallPrompt = null;

function isStandaloneApp() {
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

function buildAppIconPngDataUrl(size) {
  const cv = document.createElement('canvas');
  cv.width = size; cv.height = size;
  const c = cv.getContext('2d');
  const r = size * 0.22;

  // 背景グラデーション
  const bg = c.createLinearGradient(0, 0, size, size);
  bg.addColorStop(0, '#172554');
  bg.addColorStop(0.55, '#0b111c');
  bg.addColorStop(1, '#080d16');
  c.fillStyle = bg;
  c.beginPath(); c.roundRect(0, 0, size, size, r); c.fill();

  // ゴールド外枠
  c.strokeStyle = '#f59e0b';
  c.lineWidth = Math.max(4, size * 0.042);
  c.beginPath(); c.roundRect(size * 0.05, size * 0.05, size * 0.90, size * 0.90, r * 0.85); c.stroke();

  // アメフトボール
  c.save();
  c.translate(size * 0.5, size * 0.46);
  c.rotate(-0.46);
  const ballGrad = c.createRadialGradient(-size*0.08, -size*0.06, size*0.04, 0, 0, size*0.36);
  ballGrad.addColorStop(0, '#d97706');
  ballGrad.addColorStop(0.55, '#92400e');
  ballGrad.addColorStop(1, '#451a03');
  c.fillStyle = ballGrad;
  c.strokeStyle = '#fef3c7';
  c.lineWidth = Math.max(3, size * 0.028);
  c.beginPath();
  c.ellipse(0, 0, size * 0.34, size * 0.20, 0, 0, Math.PI * 2);
  c.fill(); c.stroke();

  // 縫い目
  c.strokeStyle = '#ffffff';
  c.lineWidth = Math.max(2.5, size * 0.024);
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(-size * 0.14, 0); c.lineTo(size * 0.14, 0);
  for (let i = -2; i <= 2; i++) {
    const lx = i * size * 0.052;
    c.moveTo(lx, -size * 0.055); c.lineTo(lx, size * 0.055);
  }
  c.stroke();
  c.restore();

  // 下部タイトルロゴ
  c.fillStyle = '#fde047';
  c.font = `900 ${Math.round(size * 0.135)}px Impact, sans-serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('PLAYMAKER', size * 0.5, size * 0.80);

  return cv.toDataURL('image/png');
}

function initMobileAppMode() {
  try {
    const icon192 = buildAppIconPngDataUrl(192);
    const icon512 = buildAppIconPngDataUrl(512);
    const touchEl = document.getElementById('app-touch-icon');
    if (touchEl) touchEl.href = icon192;

    const manifest = {
      name: 'PLAYMAKER FOOTBALL SIM',
      short_name: 'PLAYMAKER',
      description: '32球団・25人ロースター・5巡ドラフト対応アメフトシミュレーター',
      start_url: location.href.split('#')[0],
      display: 'standalone',
      orientation: 'portrait',
      background_color: '#080d16',
      theme_color: '#080d16',
      icons: [
        { src: icon192, sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
        { src: icon512, sizes: '512x512', type: 'image/png', purpose: 'any maskable' }
      ]
    };
    const blob = new Blob([JSON.stringify(manifest)], { type: 'application/manifest+json' });
    const manifestEl = document.getElementById('app-manifest');
    if (manifestEl) manifestEl.href = URL.createObjectURL(blob);
  } catch (e) {}

  const pwaBtn = document.getElementById('pwa-install-btn');
  if (pwaBtn) {
    if (isStandaloneApp()) pwaBtn.classList.add('hidden');
    pwaBtn.onclick = openPwaInstallModal;
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    if (pwaBtn && !isStandaloneApp()) {
      pwaBtn.classList.remove('hidden');
      pwaBtn.textContent = '📲 導入';
    }
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    if (pwaBtn) pwaBtn.classList.add('hidden');
  });

  // iOS Safariのピンチ拡大ジェスチャー誤爆防止
  document.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });

  // 画面スリープ防止（Wake Lock API対応端末）
  let wakeLockObj = null;
  const reqWakeLock = async () => {
    try {
      if ('wakeLock' in navigator && document.visibilityState === 'visible') {
        wakeLockObj = await navigator.wakeLock.request('screen');
      }
    } catch (e) {}
  };
  window.addEventListener('pointerdown', () => { if (!wakeLockObj) reqWakeLock(); }, { once: true });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reqWakeLock(); });
}

function openPwaInstallModal() {
  const overlay = document.getElementById('modal-overlay');
  const body = document.getElementById('modal-body');
  const isIOS = /iP(hone|ad|od)/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isStandalone = isStandaloneApp();

  body.innerHTML = `
    <div class="section-title">
      <span>📲 スマホのアプリとして利用する</span>
      <span class="ovr-pill" style="background:${isStandalone?'#16a34a':'#1e3a8a'};">${isStandalone ? 'アプリ起動中' : 'ブラウザ起動中'}</span>
    </div>
    <p class="small-hint" style="margin-bottom:8px;">
      ホーム画面に追加すると、アドレスバーが消えて全画面のネイティブアプリのように遊べます（セーブデータも自動保存されます）。
    </p>
    ${deferredInstallPrompt ? `
      <button class="btn btn-gold" id="pwa-do-install" style="width:100%;margin-bottom:10px;">📲 今すぐホーム画面にインストール</button>
    ` : ''}
    <div class="pwa-step-list">
      <div class="pwa-step-item">
        <b>🍎 iPhone / iPad (Safari) の手順</b><br>
        1. 画面下の共有ボタン（<b>□に↑</b>）をタップ<br>
        2. メニューから<b>「ホーム画面に追加」</b>を選択<br>
        3. 右上の<b>「追加」</b>を押すと専用アイコンで起動できます
      </div>
      <div class="pwa-step-item">
        <b>🤖 Android (Chrome) の手順</b><br>
        1. 右上のメニュー（<b>︙</b>）をタップ<br>
        2. <b>「アプリをインストール」</b>または<b>「ホーム画面に追加」</b>を選択<br>
        3. ホーム画面のアイコンから全画面で起動できます
      </div>
    </div>
    <div class="small-hint" style="margin-bottom:10px;">
      ※GitHub PagesなどのWeb URL（https://〜）で開くと、Androidの自動インストールやアイコン表示が最も安定して動作します。${isIOS ? '（現在の端末: iOS検出）' : ''}
    </div>
    <button class="btn btn-blue" id="pwa-modal-close" style="width:100%;">閉じる</button>
  `;
  overlay.classList.add('open');

  const instBtn = body.querySelector('#pwa-do-install');
  if (instBtn && deferredInstallPrompt) {
    instBtn.onclick = async () => {
      try {
        deferredInstallPrompt.prompt();
        await deferredInstallPrompt.userChoice;
        deferredInstallPrompt = null;
        overlay.classList.remove('open');
      } catch (e) {}
    };
  }
  body.querySelector('#pwa-modal-close').onclick = () => overlay.classList.remove('open');
}


// =========================================================================
// 11. 初回チーム都市選択 ＆ 編成スタイル ＆ フランチャイズプレイヤー設定ウィザード (3-Step)
// =========================================================================
let wizStep = 1;
let wizRegionFilter = 'ALL';
let wizSelectedTeamId = appState.userTeamId || 'TOK';
let wizSelectedStyleId = 'balanced';
let wizFpEnabled = true;
let wizFpActiveTab = 'qb'; // 'qb' | 'def'
let wizFpDraft = null;

function createDefaultFranchiseDraft(teamId) {
  const tm = getTeam(teamId) || appState.teams[0];
  const homeC = getTeamHomeCountry(tm);
  const reg = tm.region || 'NA';
  const s1 = Date.now() % 9973 + 17;
  const s2 = s1 + 313;
  const qbName = generateRegionalName(homeC, reg, s1).full;
  const defName = generateRegionalName(homeC, reg, s2).full;
  return {
    qb: {
      enabled: true,
      pos: 'QB',
      name: qbName,
      num: 1,
      age: 21,
      country: homeC,
      archetype: 'pocket',
      personality: 'leader',
      growthCurve: 'standard',
      appearance: generateRegionalAppearance(reg, homeC, 'QB', s1 + 7)
    },
    def: {
      enabled: true,
      pos: 'DL',
      name: defName,
      num: 99,
      age: 21,
      country: homeC,
      archetype: 'dl_rusher',
      personality: 'stoic',
      growthCurve: 'ironman',
      appearance: generateRegionalAppearance(reg, homeC, 'DL', s2 + 7)
    }
  };
}

function randomizeFranchiseSlot(slotKey, teamId) {
  if (!wizFpDraft) wizFpDraft = createDefaultFranchiseDraft(teamId);
  const tm = getTeam(teamId) || appState.teams[0];
  const slot = wizFpDraft[slotKey];
  const seed = Math.floor(Math.random() * 90000) + 101;
  const useHome = Math.random() < 0.65;
  const allOrig = getAllPlayerOriginsFlat();
  const orig = useHome ? findOriginByCountry(getTeamHomeCountry(tm)) : allOrig[Math.floor(Math.random() * allOrig.length)];

  if (slotKey === 'qb') {
    slot.pos = 'QB';
    const arch = FRANCHISE_QB_ARCHETYPES[Math.floor(Math.random() * FRANCHISE_QB_ARCHETYPES.length)];
    slot.archetype = arch.id;
    slot.num = [1, 2, 3, 4, 7, 8, 9, 10, 11, 12, 15, 17][Math.floor(Math.random() * 12)];
  } else {
    const arch = FRANCHISE_DEF_ARCHETYPES[Math.floor(Math.random() * FRANCHISE_DEF_ARCHETYPES.length)];
    slot.pos = arch.pos;
    slot.archetype = arch.id;
    const defNums = { DL:[90,91,95,97,99], LB:[50,52,54,55,58], CB:[20,21,23,24,27], S:[20,22,29,31,33] }[slot.pos] || [99];
    slot.num = defNums[Math.floor(Math.random() * defNums.length)];
  }
  slot.country = orig.country;
  slot.name = generateRegionalName(orig.country, orig.region, seed).full;
  slot.age = Math.random() < 0.7 ? 21 : 22;
  const curves = ['standard','late','ironman','second_wind','prodigy','sage'];
  slot.growthCurve = curves[Math.floor(Math.random() * curves.length)];
  slot.personality = PERSONALITIES[Math.floor(Math.random() * PERSONALITIES.length)].id;
  slot.appearance = generateRegionalAppearance(orig.region, orig.country, slot.pos, seed + 13);
}

function applyOnboardingSelection(teamId, styleId, fpConfig = null) {
  appState.teams = generateInitialTeams();
  appState.userTeamId = teamId;
  const uTeam = getTeam(teamId);
  const others = appState.teams.filter(t => t.id !== teamId);
  appState.oppTeamId = (others.find(t => t.div === uTeam.div) || others[0]).id;

  const st = ONBOARDING_STYLES.find(x => x.id === styleId) || ONBOARDING_STYLES[5];
  ensureTeamColorsAndFinance(uTeam);
  uTeam.finance.funds = st.funds;
  uTeam.coach.trait = st.hc;
  uTeam.coach.offStyle = st.off;
  uTeam.coach.defStyle = st.def;

  const cl = (v) => Math.min(99, Math.max(40, Math.round(v)));
  const boostStats = (p, keys, delta) => {
    keys.forEach(k => { if (typeof p.stats[k] === 'number') p.stats[k] = cl(p.stats[k] + delta); });
  };

  uTeam.roster.forEach((p, idx) => {
    if (styleId === 'contender') {
      if (idx < 26) boostStats(p, Object.keys(p.stats), 3);
    } else if (styleId === 'rebuild') {
      p.age = Math.max(21, Math.min(25, p.age - 3));
      p.growthCurve = idx % 2 === 0 ? 'late' : 'second_wind';
      boostStats(p, Object.keys(p.stats), -2);
    } else if (styleId === 'air_raid') {
      if (['QB','WR','TE'].includes(p.pos)) boostStats(p, ['thp','tha','cth','spd','iq'], 5);
      if (p.pos === 'RB') boostStats(p, ['pwr'], -3);
    } else if (styleId === 'ground_pound') {
      if (['RB','FB','OL','TE'].includes(p.pos)) boostStats(p, ['pwr','blk','spd','acc'], 5);
      if (p.pos === 'WR') boostStats(p, ['cth'], -2);
    } else if (styleId === 'iron_defense') {
      if (['DL','LB','CB','S'].includes(p.pos)) boostStats(p, ['tak','pwr','iq','spd','agi'], 5);
      if (p.specials) p.specials.poise = cl((p.specials.poise || 70) + 5);
    } else if (styleId === 'speed_bigplay') {
      boostStats(p, ['spd','acc','agi'], 5);
    } else if (styleId === 'momentum_unity') {
      p.personality = ['leader','moodmaker','devoted'][idx % 3];
      if (p.specials) {
        p.specials.teamwork = cl((p.specials.teamwork || 70) + 8);
        p.specials.star = cl((p.specials.star || 70) + 6);
      }
    } else if (styleId === 'tactical_iq') {
      boostStats(p, ['iq','tha','blk'], 5);
      if (p.specials) {
        p.specials.clutch = cl((p.specials.clutch || 70) + 7);
        p.specials.poise = cl((p.specials.poise || 70) + 7);
      }
    } else if (styleId === 'small_market') {
      p.age = Math.max(21, Math.min(26, p.age - 2));
      boostStats(p, Object.keys(p.stats), -2);
    } else if (styleId === 'mega_owner') {
      if (idx < 30) boostStats(p, Object.keys(p.stats), 5);
      if (p.specials) {
        p.specials.star = cl((p.specials.star || 70) + 6);
        p.specials.clutch = cl((p.specials.clutch || 70) + 6);
      }
    } else if (styleId === 'rock_bottom') {
      p.age = Math.min(35, p.age + 4);
      boostStats(p, Object.keys(p.stats), -5);
    } else if (styleId === 'bankrupt_club') {
      p.age = Math.min(35, Math.max(29, p.age + 4));
      boostStats(p, Object.keys(p.stats), -1);
    } else if (styleId === 'college_stars') {
      p.age = 21 + (idx % 3);
      p.growthCurve = ['early','prodigy','second_wind'][idx % 3];
      boostStats(p, Object.keys(p.stats), -1);
    } else if (styleId === 'veteran_lastdance') {
      p.age = 30 + (idx % 6);
      p.growthCurve = idx % 2 === 0 ? 'sage' : 'ironman';
      boostStats(p, ['iq','tha','blk','tak'], 4);
      if (p.specials) {
        p.specials.clutch = cl((p.specials.clutch || 70) + 10);
        p.specials.poise = cl((p.specials.poise || 70) + 8);
      }
    } else if (styleId === 'trick_gambler') {
      p.personality = idx % 2 === 0 ? 'wildcard' : 'maverick';
      boostStats(p, ['spd','agi','thp','cth'], 4);
    } else if (styleId === 'weather_tough') {
      if (p.weatherRes) {
        ['rain','snow','wind','heat','cold'].forEach(wk => { p.weatherRes[wk] = cl((p.weatherRes[wk] || 70) + 18); });
      }
      if (p.specials) p.specials.durability = cl((p.specials.durability || 70) + 14);
      boostStats(p, ['pwr','tak','blk'], 2);
    } else if (styleId === 'hometown_heroes') {
      if (idx % 4 !== 3) {
        const hc = getTeamHomeCountry(uTeam);
        p.country = hc;
        p.flag = uTeam.flag || '🇺🇸';
        p.region = uTeam.region || 'NA';
        p.hometown = generateRegionalHometown(hc, idx * 71 + 19);
        p.name = generateRegionalName(hc, p.region, idx * 89 + 31).full;
        p.appearance = generateRegionalAppearance(p.region, hc, p.pos, idx * 53 + 7);
      }
      if (p.specials) {
        p.specials.teamwork = cl((p.specials.teamwork || 70) + 7);
        p.specials.star = cl((p.specials.star || 70) + 5);
      }
    } else if (styleId === 'trench_domination') {
      if (['OL','DL'].includes(p.pos)) boostStats(p, ['pwr','blk','tak','iq'], 7);
      if (['WR','CB'].includes(p.pos)) boostStats(p, ['spd'], -2);
    } else if (styleId === 'no_fly_zone') {
      if (['CB','S'].includes(p.pos)) boostStats(p, ['spd','acc','agi','cth','iq'], 7);
      if (p.pos === 'RB') boostStats(p, ['pwr'], -2);
    }
    p.ovr = calcOvr(p.pos, p.stats);
    p.grade = calcGrade(p.ovr, p.specials);
    if (styleId === 'small_market') p.salary = Number((calcPlayerSalary(p) * 0.80).toFixed(1));
    else if (styleId === 'bankrupt_club') p.salary = Number((calcPlayerSalary(p) * 1.28).toFixed(1));
    else p.salary = calcPlayerSalary(p);
  });

  // 編成スタイル適用後にフランチャイズプレイヤー（最大2名）を先発枠へ上書き反映（破綻防止）
  if (fpConfig && fpConfig.enabled) {
    const injectFranchise = (slotCfg, draftLbl) => {
      if (!slotCfg || !slotCfg.enabled) return;
      const fp = buildFranchisePlayer(uTeam, slotCfg, draftLbl);
      // 同一ポジションの既存先発（最高OVR）を置換してロースター総数25人を維持
      const samePos = uTeam.roster.filter(x => x.pos === fp.pos).sort((a, b) => b.ovr - a.ovr);
      const replaceTarget = samePos[0];
      if (replaceTarget) {
        const rIdx = uTeam.roster.indexOf(replaceTarget);
        uTeam.roster[rIdx] = fp;
      } else {
        uTeam.roster.unshift(fp);
      }
      // 背番号衝突があれば既存選手側を別番号へ自動退避
      const usedSet = new Set(uTeam.roster.map(x => x.num));
      uTeam.roster.forEach((other, oi) => {
        if (other !== fp && other.num === fp.num) {
          other.num = assignJerseyNum(other.pos, usedSet, oi * 31 + 19);
        }
      });
    };
    injectFranchise(fpConfig.qb, '1巡 1位');
    injectFranchise(fpConfig.def, '1巡 2位');

    const posOrder = ['QB','RB','FB','WR','TE','OL','DL','LB','CB','S','K','P','LS'];
    uTeam.roster.sort((a, b) => {
      const dp = posOrder.indexOf(a.pos) - posOrder.indexOf(b.pos);
      if (dp !== 0) return dp;
      if (a.isFranchise && !b.isFranchise) return -1;
      if (!a.isFranchise && b.isFranchise) return 1;
      return b.ovr - a.ovr;
    });
  }

  if (styleId === 'mega_owner') {
    ['gym','practice','warroom','clubhouse','medical'].forEach(fid => { uTeam.facilities[fid] = 2; });
  } else if (styleId === 'rock_bottom' || styleId === 'bankrupt_club') {
    FACILITY_DEFS.forEach(f => { uTeam.facilities[f.id] = 0; });
  }

  appState.gamePlan = createDefaultGamePlan();
  if (styleId === 'air_raid') {
    Object.keys(appState.gamePlan).forEach(k => { appState.gamePlan[k] = { run:15, short:25, mid:30, long:20, special:10, custom:0 }; });
  } else if (styleId === 'ground_pound' || styleId === 'trench_domination') {
    Object.keys(appState.gamePlan).forEach(k => { appState.gamePlan[k] = { run:60, short:20, mid:10, long:0, special:10, custom:0 }; });
  } else if (styleId === 'trick_gambler') {
    Object.keys(appState.gamePlan).forEach(k => { appState.gamePlan[k] = { run:20, short:15, mid:20, long:15, special:30, custom:0 }; });
  }
  appState.defPlanStyle = st.def;
  appState.seasonData = createDefaultSeasonData();
  appState.gameMode = 'season';
  appState.seasonScene = 'clubhouse';
  appState.onboardingDone = true;
  saveState();

  document.getElementById('wizard-overlay').classList.remove('open');
  resetMatch(true);
  switchMainTab('hub');
  updateModeStripUI();
  renderGamePlanTable();
  renderSavedPlayChips();
}

function openOnboardingWizard(isFirstLaunch = false) {
  wizStep = 1;
  wizRegionFilter = 'ALL';
  wizSelectedTeamId = appState.userTeamId || 'TOK';
  wizSelectedStyleId = 'balanced';
  wizFpEnabled = true;
  wizFpActiveTab = 'qb';
  wizFpDraft = createDefaultFranchiseDraft(wizSelectedTeamId);
  const ov = document.getElementById('wizard-overlay');
  ov.classList.add('open');
  renderOnboardingWizard(isFirstLaunch);
}

function renderOnboardingWizard(isFirstLaunch = false) {
  const ov = document.getElementById('wizard-overlay');
  if (!ov) return;

  if (wizStep === 1) {
    const regions = [
      ['ALL','🌍 全36都市'], ['NA','🇺🇸 北米'], ['EU','🇪🇺 欧州'],
      ['AS','🌏 アジア'], ['SA','🌎 南米'], ['AF','🌍 アフリカ']
    ];
    const list = appState.teams.filter(t => wizRegionFilter === 'ALL' || (t.region || 'NA') === wizRegionFilter);
    const cardsHtml = list.map(t => {
      const ec = getCityEconomyProfile(t);
      const sel = t.id === wizSelectedTeamId;
      return `
        <div class="wiz-card ${sel ? 'selected' : ''}" data-wiz-team="${t.id}">
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;">
            ${createHelmetSVG(t, 40, 'right')}
            <div style="flex:1;min-width:0;">
              <div style="font-size:0.95rem;font-weight:900;color:#fff;">${t.flag||''} ${t.city} ${t.name}</div>
              <div style="font-size:0.94rem;color:var(--cyan);font-weight:800;">
                ${t.conf} ${t.div} • <span class="econ-pill econ-${ec.rank}">経済 ${ec.label}</span>
              </div>
            </div>
          </div>
          <div class="small-hint" style="color:#e2e8f0;">${ec.perkLabel}</div>
        </div>
      `;
    }).join('');

    ov.innerHTML = `
      <div class="wiz-header">
        <div style="font-size:1.05rem;font-weight:900;color:var(--gold);">🌍 Step 1/3：本拠地・チーム都市を選択</div>
        <div class="small-hint" style="margin-top:3px;">
          大都市はスポンサー有利、中堅・挑戦都市やアフリカ・南米には身体能力・モメンタム・年俸割引などの固有強みがあります。
        </div>
        <div class="row-flex" style="margin-top:8px;">
          ${regions.map(([rk, lbl]) => `<button class="cat-pill ${wizRegionFilter===rk?'active':''}" data-wiz-reg="${rk}">${lbl}</button>`).join('')}
        </div>
      </div>
      <div class="wiz-scroll">
        <div class="wiz-style-grid">${cardsHtml}</div>
      </div>
      <div class="wiz-footer">
        ${!isFirstLaunch ? `<button class="btn" id="wiz-cancel" style="flex:0.6;">キャンセル</button>` : ''}
        <button class="btn btn-gold" id="wiz-next" style="flex:1.6;">次へ：チーム編成方針を選ぶ (20種類) →</button>
      </div>
    `;

    ov.querySelectorAll('[data-wiz-reg]').forEach(b => b.onclick = () => {
      wizRegionFilter = b.dataset.wizReg;
      renderOnboardingWizard(isFirstLaunch);
    });
    ov.querySelectorAll('[data-wiz-team]').forEach(c => c.onclick = () => {
      wizSelectedTeamId = c.dataset.wizTeam;
      wizFpDraft = createDefaultFranchiseDraft(wizSelectedTeamId);
      renderOnboardingWizard(isFirstLaunch);
    });
    const cBtn = ov.querySelector('#wiz-cancel');
    if (cBtn) cBtn.onclick = () => ov.classList.remove('open');
    ov.querySelector('#wiz-next').onclick = () => {
      wizStep = 2;
      renderOnboardingWizard(isFirstLaunch);
    };
  } else if (wizStep === 2) {
    const selTeam = getTeam(wizSelectedTeamId);
    const selEcon = getCityEconomyProfile(selTeam);
    const stylesHtml = ONBOARDING_STYLES.map(st => {
      const sel = st.id === wizSelectedStyleId;
      return `
        <div class="wiz-card ${sel ? 'selected' : ''}" data-wiz-style="${st.id}">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:3px;">
            <span style="font-size:0.95rem;font-weight:900;color:#fff;">${st.ico} ${st.name}<span class="wiz-tag ${st.tagCls||'wiz-tag-std'}">${st.tag||'標準'}</span></span>
            <span class="ovr-pill">資金 $${st.funds.toFixed(0)}M</span>
          </div>
          <div class="small-hint" style="color:#e2e8f0;">${st.desc}</div>
        </div>
      `;
    }).join('');

    ov.innerHTML = `
      <div class="wiz-header">
        <div style="font-size:1.05rem;font-weight:900;color:var(--gold);">🏈 Step 2/3：チーム編成スタイルを選択 (20種類)</div>
        <div class="small-hint" style="margin-top:3px;color:#fde047;">
          選択都市: <b>${selTeam.flag||''} ${selTeam.city} ${selTeam.name}</b> <span class="econ-pill econ-${selEcon.rank}">経済${selEcon.rank}</span> — ${selEcon.perkLabel}
        </div>
      </div>
      <div class="wiz-scroll">
        <div class="wiz-style-grid">${stylesHtml}</div>
      </div>
      <div class="wiz-footer">
        <button class="btn" id="wiz-back" style="flex:0.7;">← 都市選択へ</button>
        <button class="btn btn-gold" id="wiz-to-step3" style="flex:1.6;">次へ：👑 フランチャイズ選手設定 (任意) →</button>
      </div>
    `;

    ov.querySelectorAll('[data-wiz-style]').forEach(c => c.onclick = () => {
      wizSelectedStyleId = c.dataset.wizStyle;
      renderOnboardingWizard(isFirstLaunch);
    });
    ov.querySelector('#wiz-back').onclick = () => {
      wizStep = 1;
      renderOnboardingWizard(isFirstLaunch);
    };
    ov.querySelector('#wiz-to-step3').onclick = () => {
      if (!wizFpDraft) wizFpDraft = createDefaultFranchiseDraft(wizSelectedTeamId);
      wizStep = 3;
      renderOnboardingWizard(isFirstLaunch);
    };
  } else {
    // Step 3: フランチャイズプレイヤー設定（ON/OFF任意・攻撃の顔QB ＆ 守備の顔ディフェンダー）
    const selTeam = getTeam(wizSelectedTeamId);
    const selStyle = ONBOARDING_STYLES.find(x => x.id === wizSelectedStyleId) || ONBOARDING_STYLES[5];
    if (!wizFpDraft) wizFpDraft = createDefaultFranchiseDraft(wizSelectedTeamId);
    const homeCountry = getTeamHomeCountry(selTeam);
    const allCountries = getAllPlayerOriginsFlat();

    const curKey = wizFpActiveTab; // 'qb' | 'def'
    const slot = wizFpDraft[curKey];
    const isQb = (curKey === 'qb');
    const archList = isQb ? FRANCHISE_QB_ARCHETYPES : FRANCHISE_DEF_ARCHETYPES.filter(a => a.pos === slot.pos);
    const curArch = archList.find(a => a.id === slot.archetype) || archList[0];
    if (curArch && slot.archetype !== curArch.id) slot.archetype = curArch.id;

    const countryOpts = allCountries.map(o => {
      const isH = (o.country === homeCountry);
      return `<option value="${o.country}" ${slot.country===o.country?'selected':''}>${o.flag} ${o.country}${isH ? ' (🏠本拠地同国 -15%)' : ''}</option>`;
    }).join('');

    const curveOpts = GROWTH_CURVES.map(g => `<option value="${g.id}" ${slot.growthCurve===g.id?'selected':''}>${g.label} (全盛${g.peak[0]}-${g.peak[1]}歳)</option>`).join('');
    const persOpts = PERSONALITIES.map(p => `<option value="${p.id}" ${slot.personality===p.id?'selected':''}>${p.label}</option>`).join('');
    const archOpts = (isQb ? FRANCHISE_QB_ARCHETYPES : FRANCHISE_DEF_ARCHETYPES).map(a => `<option value="${a.id}" ${slot.archetype===a.id?'selected':''}>${a.label}</option>`).join('');

    const ap = slot.appearance || { skin:'medium', hairStyle:'short', hairColor:'black', beard:'none', build:'standard' };
    const origObj = findOriginByCountry(slot.country);

    ov.innerHTML = `
      <div class="wiz-header">
        <div style="font-size:1.05rem;font-weight:900;color:var(--gold);">👑 Step 3/3：フランチャイズプレイヤー設定（任意）</div>
        <div class="small-hint" style="margin-top:3px;">
          <b>${selTeam.flag||''} ${selTeam.city} ${selTeam.name}</b>（${selStyle.ico} ${selStyle.name}）の「チームの顔」となるドラフト1巡目ルーキー2名を作成できます。
        </div>
      </div>

      <div class="wiz-scroll">
        ${AssetManager.getSrc('event_franchise') ? `<div class="art-banner-box" style="height:108px;"><img src="${AssetManager.getSrc('event_franchise')}" alt="Franchise Star"><div class="art-banner-cap">👑 FRANCHISE STAR — チームの顔が誕生</div></div>` : ''}
        <div class="wiz-fp-toggle-bar">
          <div>
            <div style="font-size:0.92rem;font-weight:900;color:#fde047;">👑 フランチャイズ選手を作成して開幕</div>
            <div class="small-hint" style="font-size:0.75rem;">初期実力 <b>A〜A+</b>（21〜22歳・4年契約）でスタートし、将来 <b>S〜S+</b> へ育てる伸びしろ付き</div>
          </div>
          <button class="btn btn-sm ${wizFpEnabled?'btn-gold':''}" id="wiz-fp-master-toggle" style="min-width:86px;">
            ${wizFpEnabled ? '✅ ON' : 'OFF (省略)'}
          </button>
        </div>

        ${wizFpEnabled ? `
          <div class="hub-subtab-bar" style="margin-bottom:8px;">
            <button class="hub-subtab-btn ${wizFpActiveTab==='qb'?'active':''}" data-fptab="qb">
              🏈 攻撃の顔: 1巡目QB ${wizFpDraft.qb.enabled ? '✓' : '(OFF)'}
            </button>
            <button class="hub-subtab-btn office-tab ${wizFpActiveTab==='def'?'active':''}" data-fptab="def">
              🛡️ 守備の顔: 1巡目${wizFpDraft.def.pos} ${wizFpDraft.def.enabled ? '✓' : '(OFF)'}
            </button>
          </div>

          <div class="wiz-fp-card active-fp">
            <div class="wiz-fp-head">
              <div style="font-size:0.92rem;font-weight:900;color:#fff;">
                ${isQb ? '🏈 攻撃の顔：1巡 1位 スーパーQB' : `🛡️ 守備の顔：1巡 2位 スーパーディフェンダー (${slot.pos})`}
              </div>
              <div class="row-flex" style="gap:4px;">
                <button class="btn btn-sm btn-blue" id="wiz-fp-rand">🎲 おまかせ</button>
                <button class="btn btn-sm ${slot.enabled?'btn-green':''}" id="wiz-fp-slot-toggle">${slot.enabled?'作成ON':'作成OFF'}</button>
              </div>
            </div>

            ${slot.enabled ? `
              <div class="wiz-fp-preview-row">
                <div class="wiz-fp-avatar" id="wiz-fp-av-box">${createPlayerAvatarSVG({ num: slot.num, appearance: ap }, selTeam.color1, 72)}</div>
                <div style="flex:1;min-width:0;">
                  <div style="font-size:0.95rem;font-weight:900;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                    ${origObj.flag} #${slot.num} ${slot.name} ${renderFranchiseBadge()}
                  </div>
                  <div class="small-hint" style="color:#fde047;margin-top:2px;">
                    初期評価目安: ${renderRankBadge(84)}〜${renderRankBadge(86)} • ${slot.age}歳 • ルーキー4年契約
                  </div>
                  <div class="small-hint" style="font-size:0.74rem;color:#cbd5e1;margin-top:2px;">
                    ${curArch ? curArch.desc : ''}
                  </div>
                </div>
              </div>

              <div class="wiz-fp-grid">
                <div class="wiz-fp-field" style="grid-column:1/-1;">
                  <label>選手名</label>
                  <input id="fp-name" class="input-dark" value="${slot.name}" placeholder="選手名を入力">
                </div>
                <div class="wiz-fp-field">
                  <label>背番号 (1〜99)</label>
                  <input id="fp-num" type="number" min="1" max="99" class="input-dark" value="${slot.num}">
                </div>
                <div class="wiz-fp-field">
                  <label>開始年齢</label>
                  <select id="fp-age" class="input-dark">
                    <option value="21" ${slot.age===21?'selected':''}>21歳 (大卒最年少)</option>
                    <option value="22" ${slot.age===22?'selected':''}>22歳 (即戦力)</option>
                  </select>
                </div>
                <div class="wiz-fp-field" style="grid-column:1/-1;">
                  <label>${isQb ? 'QBプレースタイル（アーキタイプ）' : '守備ポジション ＆ プレースタイル'}</label>
                  <select id="fp-arch" class="input-dark">${archOpts}</select>
                </div>
                <div class="wiz-fp-field" style="grid-column:1/-1;">
                  <label>出身国（本拠地と同国出身は年俸-15%優遇）</label>
                  <select id="fp-country" class="input-dark">${countryOpts}</select>
                </div>
                <div class="wiz-fp-field">
                  <label>成長曲線（伸びしろ設計）</label>
                  <select id="fp-curve" class="input-dark">${curveOpts}</select>
                </div>
                <div class="wiz-fp-field">
                  <label>性格キャラクター</label>
                  <select id="fp-pers" class="input-dark">${persOpts}</select>
                </div>
                <div class="wiz-fp-field">
                  <label>肌の色</label>
                  <select id="fp-skin" class="input-dark">
                    <option value="fair" ${ap.skin==='fair'?'selected':''}>色白</option>
                    <option value="light" ${ap.skin==='light'?'selected':''}>明るめ</option>
                    <option value="medium" ${ap.skin==='medium'?'selected':''}>標準</option>
                    <option value="tan" ${ap.skin==='tan'?'selected':''}>小麦色</option>
                    <option value="deep" ${ap.skin==='deep'?'selected':''}>褐色</option>
                  </select>
                </div>
                <div class="wiz-fp-field">
                  <label>体格</label>
                  <select id="fp-build" class="input-dark">
                    <option value="slim" ${ap.build==='slim'?'selected':''}>スリム</option>
                    <option value="standard" ${ap.build==='standard'?'selected':''}>標準</option>
                    <option value="heavy" ${ap.build==='heavy'?'selected':''}>巨漢</option>
                  </select>
                </div>
                <div class="wiz-fp-field">
                  <label>髪型</label>
                  <select id="fp-hair" class="input-dark">
                    <option value="short" ${ap.hairStyle==='short'?'selected':''}>ショート</option>
                    <option value="buzz" ${ap.hairStyle==='buzz'?'selected':''}>ボウズ</option>
                    <option value="afro" ${ap.hairStyle==='afro'?'selected':''}>アフロ</option>
                    <option value="long" ${ap.hairStyle==='long'?'selected':''}>ロング</option>
                    <option value="mohawk" ${ap.hairStyle==='mohawk'?'selected':''}>モヒカン</option>
                    <option value="bald" ${ap.hairStyle==='bald'?'selected':''}>スキン</option>
                  </select>
                </div>
                <div class="wiz-fp-field">
                  <label>髪色</label>
                  <select id="fp-hcol" class="input-dark">
                    <option value="black" ${ap.hairColor==='black'?'selected':''}>黒</option>
                    <option value="brown" ${ap.hairColor==='brown'?'selected':''}>茶</option>
                    <option value="blonde" ${ap.hairColor==='blonde'?'selected':''}>金</option>
                    <option value="red" ${ap.hairColor==='red'?'selected':''}>赤茶</option>
                    <option value="gray" ${ap.hairColor==='gray'?'selected':''}>銀</option>
                    <option value="white" ${ap.hairColor==='white'?'selected':''}>白</option>
                    <option value="yellow" ${ap.hairColor==='yellow'?'selected':''}>黄</option>
                    <option value="lime" ${ap.hairColor==='lime'?'selected':''}>黄緑</option>
                  </select>
                </div>
                <div class="wiz-fp-field" style="grid-column:1/-1;">
                  <label>ヒゲ</label>
                  <select id="fp-beard" class="input-dark">
                    <option value="none" ${ap.beard==='none'?'selected':''}>なし</option>
                    <option value="stubble" ${ap.beard==='stubble'?'selected':''}>無精ヒゲ</option>
                    <option value="mustache" ${ap.beard==='mustache'?'selected':''}>口ヒゲ</option>
                    <option value="goatee" ${ap.beard==='goatee'?'selected':''}>あごヒゲ</option>
                    <option value="full" ${ap.beard==='full'?'selected':''}>フルビアード</option>
                  </select>
                </div>
              </div>
            ` : `
              <div class="small-hint" style="padding:10px;text-align:center;">
                この枠はOFFになっています。作成したい場合は右上の「作成OFF」ボタンを押してください。
              </div>
            `}
          </div>
        ` : `
          <div class="section-card" style="text-align:center;">
            <div class="small-hint">フランチャイズプレイヤー作成はOFFです。通常の編成スタイルのみで開幕します。</div>
          </div>
        `}
        ${(() => {
          const curSec = (typeof getCurrentSecretary === 'function') ? getCurrentSecretary() : { id:'sec_1', name:'エレナ', role:'王道エリート秘書', icon:'📋' };
          const sThumb = (typeof AssetManager !== 'undefined' && typeof createSecretaryFallbackSVG === 'function')
            ? AssetManager.renderImgOrFallback(curSec.id, createSecretaryFallbackSVG(curSec, 44), 'art-img-cover', curSec.name) : '';
          return `
            <div class="sec-wiz-bar">
              <div style="display:flex;align-items:center;gap:8px;min-width:0;flex:1;">
                <div class="sec-pick-thumb" style="width:44px;height:44px;border-color:#facc15;">${sThumb}</div>
                <div style="min-width:0;">
                  <div style="font-size:0.84rem;font-weight:900;color:#fde047;">👤 専属秘書: ${curSec.icon} ${curSec.name}</div>
                  <div class="small-hint" style="font-size:0.72rem;">${curSec.role}（開幕後もいつでも変更可）</div>
                </div>
              </div>
              <button class="btn btn-sm btn-blue" id="wiz-pick-sec">秘書を選ぶ(8人)</button>
            </div>
          `;
        })()}
      </div>

      <div class="wiz-footer">
        <button class="btn" id="wiz-back-2" style="flex:0.7;">← 編成選択へ</button>
        <button class="btn btn-gold" id="wiz-finish" style="flex:1.6;">
          🚀 ${wizFpEnabled ? 'フランチャイズ選手と共に開幕！' : 'このまま開幕する！'}
        </button>
      </div>
    `;

    ov.querySelector('#wiz-fp-master-toggle').onclick = () => {
      wizFpEnabled = !wizFpEnabled;
      renderOnboardingWizard(isFirstLaunch);
    };
    ov.querySelectorAll('[data-fptab]').forEach(b => {
      b.onclick = () => { wizFpActiveTab = b.dataset.fptab; renderOnboardingWizard(isFirstLaunch); };
    });

    if (wizFpEnabled) {
      const randBtn = ov.querySelector('#wiz-fp-rand');
      if (randBtn) randBtn.onclick = () => { randomizeFranchiseSlot(curKey, wizSelectedTeamId); renderOnboardingWizard(isFirstLaunch); };
      const slotTgl = ov.querySelector('#wiz-fp-slot-toggle');
      if (slotTgl) slotTgl.onclick = () => { slot.enabled = !slot.enabled; renderOnboardingWizard(isFirstLaunch); };

      if (slot.enabled) {
        const syncLivePreview = () => {
          const avBox = ov.querySelector('#wiz-fp-av-box');
          if (avBox) avBox.innerHTML = createPlayerAvatarSVG({ num: slot.num, appearance: slot.appearance }, selTeam.color1, 72);
        };
        ov.querySelector('#fp-name').oninput = (e) => { slot.name = e.target.value; };
        ov.querySelector('#fp-num').oninput = (e) => {
          slot.num = Math.min(99, Math.max(1, Number(e.target.value) || 1));
          syncLivePreview();
        };
        ov.querySelector('#fp-age').onchange = (e) => { slot.age = Number(e.target.value); renderOnboardingWizard(isFirstLaunch); };
        ov.querySelector('#fp-arch').onchange = (e) => {
          slot.archetype = e.target.value;
          if (!isQb) {
            const found = FRANCHISE_DEF_ARCHETYPES.find(a => a.id === slot.archetype);
            if (found) slot.pos = found.pos;
          }
          renderOnboardingWizard(isFirstLaunch);
        };
        ov.querySelector('#fp-country').onchange = (e) => { slot.country = e.target.value; renderOnboardingWizard(isFirstLaunch); };
        ov.querySelector('#fp-curve').onchange = (e) => { slot.growthCurve = e.target.value; };
        ov.querySelector('#fp-pers').onchange = (e) => { slot.personality = e.target.value; };
        ov.querySelector('#fp-skin').onchange = (e) => { slot.appearance.skin = e.target.value; syncLivePreview(); };
        ov.querySelector('#fp-build').onchange = (e) => { slot.appearance.build = e.target.value; syncLivePreview(); };
        ov.querySelector('#fp-hair').onchange = (e) => { slot.appearance.hairStyle = e.target.value; syncLivePreview(); };
        ov.querySelector('#fp-hcol').onchange = (e) => { slot.appearance.hairColor = e.target.value; syncLivePreview(); };
        ov.querySelector('#fp-beard').onchange = (e) => { slot.appearance.beard = e.target.value; syncLivePreview(); };
      }
    }

    const wizSecBtn = ov.querySelector('#wiz-pick-sec');
    if (wizSecBtn && typeof openSecretaryPickerModal === 'function') {
      wizSecBtn.onclick = () => openSecretaryPickerModal(() => renderOnboardingWizard(isFirstLaunch));
    }
    ov.querySelector('#wiz-back-2').onclick = () => {
      wizStep = 2;
      renderOnboardingWizard(isFirstLaunch);
    };
    ov.querySelector('#wiz-finish').onclick = () => {
      const fpCfg = wizFpEnabled ? { enabled: true, qb: wizFpDraft.qb, def: wizFpDraft.def } : { enabled: false };
      applyOnboardingSelection(wizSelectedTeamId, wizSelectedStyleId, fpCfg);
    };
  }
}


// 右スワイプで元の画面へ戻るタッチジェスチャー（選手/チーム詳細モーダル・契約/ドラフト画面）
(function bindSwipeRightBackOverlays() {
  const attach = (elId, closeFn) => {
    const el = document.getElementById(elId);
    if (!el) return;
    let sx = null, sy = null, ignore = false;
    el.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 1) { sx = null; return; }
      const tag = (e.target && e.target.tagName) ? e.target.tagName.toUpperCase() : '';
      const isSlider = tag === 'INPUT' && e.target.type === 'range';
      ignore = (isSlider || tag === 'SELECT' || tag === 'TEXTAREA');
      sx = e.touches[0].clientX;
      sy = e.touches[0].clientY;
    }, { passive: true });
    el.addEventListener('touchend', (e) => {
      if (ignore || sx === null || e.changedTouches.length !== 1) { sx = null; return; }
      const dx = e.changedTouches[0].clientX - sx;
      const dy = e.changedTouches[0].clientY - sy;
      sx = null; sy = null;
      if (dx >= 74 && dx > Math.abs(dy) * 1.65 && el.classList.contains('open')) {
        closeFn();
      }
    }, { passive: true });
  };
  attach('modal-overlay', closePlayerModalAndResume);
  attach('event-overlay', closeEventOverlay);
  attach('tvnews-overlay', closeTvNewsBroadcastModal);
  document.addEventListener('click', (e) => {
    const card = e.target && e.target.closest ? e.target.closest('[data-open-tvnews]') : null;
    if (card && card.dataset && card.dataset.openTvnews && typeof openTvNewsBroadcastModal === 'function') {
      openTvNewsBroadcastModal(card.dataset.openTvnews);
      return;
    }
    const thBtn = e.target && e.target.closest ? e.target.closest('[data-thchart]') : null;
    if (thBtn && thBtn.dataset && thBtn.dataset.thchart && thBtn.dataset.thteam) {
      teamHistChartMetric = thBtn.dataset.thchart;
      openTeamDetailModal(thBtn.dataset.thteam, 'records');
    }
  });
})();


// =========================================================================
// v65: 全画面・左端右スワイプによるアプリ誤離脱防止（第2層タッチガード ＋ 第3層History APIガード）
// =========================================================================
(function initAntiSwipeBackGuards() {
  if (typeof window === 'undefined' || window._pmAntiSwipeGuardInstalled) return;
  window._pmAntiSwipeGuardInstalled = true;

  // --- 第2層: 画面左端エッジスワイプのタッチガード ---
  const EDGE_ZONE_PX = 36;
  let edgeStartX = null;
  let edgeStartY = null;
  let isEdgeTouch = false;
  let bypassTarget = false;

  function findHorizontalScroller(node) {
    let cur = node;
    while (cur && cur !== document.body && cur !== document.documentElement) {
      if (cur.nodeType === 1) {
        const style = window.getComputedStyle ? window.getComputedStyle(cur) : null;
        if (style && (style.overflowX === 'auto' || style.overflowX === 'scroll') && cur.scrollWidth > cur.clientWidth + 2) {
          return cur;
        }
      }
      cur = cur.parentNode;
    }
    return null;
  }

  function isInteractiveBypass(target) {
    if (!target || !target.tagName) return false;
    const tag = target.tagName.toUpperCase();
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'OPTION') return true;
    if (target.id === 'designCanvas') return true;
    return false;
  }

  window.addEventListener('touchstart', (e) => {
    if (!e.touches || e.touches.length !== 1) {
      edgeStartX = null; isEdgeTouch = false; return;
    }
    const t = e.touches[0];
    edgeStartX = t.clientX;
    edgeStartY = t.clientY;
    bypassTarget = isInteractiveBypass(e.target);
    isEdgeTouch = !bypassTarget && (edgeStartX <= EDGE_ZONE_PX);

    // iOS Safari は画面左端(<=22px)での touchstart 時点から戻るジェスチャーを捕捉するため、
    // クリック対象でない極左端タッチは予防的にキャンセル可能にする（ボタン等のタップは壊さない）
    if (isEdgeTouch && edgeStartX <= 22) {
      const clickable = e.target && e.target.closest && e.target.closest('button, a, label, [role="button"], .sub-tab, .nav-btn, .pb-card, .roster-row, .cut-cand-row');
      if (!clickable && e.cancelable) {
        e.preventDefault();
      }
    }
  }, { passive: false, capture: true });

  window.addEventListener('touchmove', (e) => {
    if (bypassTarget || edgeStartX === null || !e.touches || e.touches.length !== 1) return;
    const t = e.touches[0];
    const dx = t.clientX - edgeStartX;
    const dy = t.clientY - edgeStartY;
    const absDx = Math.abs(dx);
    const absDy = Math.abs(dy);

    // 縦スクロール優先時は一切妨げない
    if (absDy >= absDx) return;

    // 左端からの右スワイプを確実に遮断
    if (isEdgeTouch && dx > 6 && e.cancelable) {
      e.preventDefault();
      return;
    }

    // 横スクロール要素の左端(scrollLeft===0)でさらに右へスワイプした場合の履歴バック伝播も遮断
    if (dx > 10 && absDx > absDy * 1.2) {
      const hScroller = findHorizontalScroller(e.target);
      if (!hScroller || hScroller.scrollLeft <= 0) {
        if (edgeStartX <= 64 && e.cancelable) {
          e.preventDefault();
        }
      }
    }
  }, { passive: false, capture: true });

  const resetEdge = () => { edgeStartX = null; edgeStartY = null; isEdgeTouch = false; bypassTarget = false; };
  window.addEventListener('touchend', resetEdge, { passive: true, capture: true });
  window.addEventListener('touchcancel', resetEdge, { passive: true, capture: true });

  // --- 第3層: History API (pushState / popstate) 最終離脱ガード ---
  let guardPushed = false;
  function pushGuardState(force = false) {
    if (typeof history === 'undefined' || typeof history.pushState !== 'function') return;
    if (guardPushed && !force) return;
    try {
      const st = history.state;
      if (!st || !st.pmGuard) {
        history.replaceState({ pmGuardBase: true }, '');
        history.pushState({ pmGuard: true, ts: Date.now() }, '');
      } else if (force) {
        history.pushState({ pmGuard: true, ts: Date.now() }, '');
      }
      guardPushed = true;
    } catch (e) {}
  }

  pushGuardState(false);
  const armOnInteraction = () => { pushGuardState(false); };
  window.addEventListener('pointerdown', armOnInteraction, { passive: true, once: true });
  window.addEventListener('touchstart', armOnInteraction, { passive: true, once: true });
  window.addEventListener('click', armOnInteraction, { passive: true, once: true });

  function tryCloseTopSafeOverlay() {
    const tvn = document.getElementById('tvnews-overlay');
    if (tvn && tvn.classList.contains('open') && typeof closeTvNewsBroadcastModal === 'function') {
      closeTvNewsBroadcastModal();
      return true;
    }
    const fx = document.getElementById('fx-overlay');
    if (fx && fx.classList.contains('open') && typeof closeFXOverlay === 'function') {
      closeFXOverlay();
      return true;
    }
    const mod = document.getElementById('modal-overlay');
    if (mod && mod.classList.contains('open') && typeof closePlayerModalAndResume === 'function') {
      closePlayerModalAndResume();
      return true;
    }
    const pb = document.getElementById('playbook-overlay');
    if (pb && pb.classList.contains('open') && window._pmPlaybookCancellable !== false && typeof closePlaybookOverlay === 'function') {
      closePlaybookOverlay();
      return true;
    }
    const ev = document.getElementById('event-overlay');
    if (ev && ev.classList.contains('open') && typeof closeEventOverlay === 'function') {
      closeEventOverlay();
      return true;
    }
    return false;
  }

  window.addEventListener('popstate', () => {
    // ブラウザ／OSジェスチャーで「戻る」が発火してもアプリ内に留め、開いている安全なモーダルがあれば閉じる
    tryCloseTopSafeOverlay();
    pushGuardState(true);
  });
})();

initMobileAppMode();

resetMatch(true);
appState.seasonScene = 'clubhouse';
switchMainTab('hub');
updateModeStripUI();
renderSavedPlayChips();
renderGamePlanTable();
if (!appState.onboardingDone) {
  openOnboardingWizard(true);
}
