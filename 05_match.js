'use strict';

// =========================================================================
// 6. 高精細Canvas描画（立体ポジション別選手・2層スタンド・LED・芝飛散）
// =========================================================================
const gameCanvas = document.getElementById('gameCanvas');
const gCtx = gameCanvas.getContext('2d');
const fieldStage = document.getElementById('field-stage');

let gScale = 1, gCssW = 320, gCssH = 380;
let isSimulating = false, playFinished = false;
let animId = null, lastTs = 0, simTime = 0, ambientTime = 0;
let camera = {
  mode: 'madden', // 'madden' (斜め後ろ上方) | 'ground' (グラウンド視線) | 'top' (上空ビュー)
  zoom: 1.0, targetZoom: 1.0,
  cx: FIELD_W / 2, cy: LOS_SCREEN_Y,
  targetCx: FIELD_W / 2, targetCy: LOS_SCREEN_Y
};
let trailAccum = 0;
let offense = [], defense = [], ball = null;
let effects = [], turfBits = [], floatTag = null;
let weatherParticles = [], surfacePatches = [], crowdDots = [];
let handoffDone = false, passThrown = false, brokenTackles = 0, scrollYdsAccum = 0;
let tackleSequence = null; // { timer, dur, car, tackler, vx, vy, pendingRes }
let preSnapState = null;   // { timer, dur, phase, motionWr, motionDef, motionStartX, motionTargetX, snapStartX, snapStartY }
let qbScrambling = false, qbReadIdx = 0;
let hitStopTimer = 0;      // ヒットストップ残り時間（実時間秒）
let cameraShake = { timer: 0, dur: 0.2, intensity: 0 };
let isHighlightSlowMo = false;
let longPassRoarDone = false;

function triggerImpactJuice(hitStopSec = 0.08, shakeDur = 0.24, shakeIntensity = 6.0) {
  if (hitStopSec > 0) hitStopTimer = Math.max(hitStopTimer, hitStopSec);
  if (shakeDur > 0 && shakeIntensity > 0) {
    cameraShake = { timer: shakeDur, dur: shakeDur, intensity: shakeIntensity };
  }
}
let _turfGrainCache = {};
let activeOffPlay = null, activeDefPlayObj = DEFENSE_PLAYBOOK[0];
let activeMatchup = { mod: 0, pct: 0, badge: '⚖️ 互角', reason: '' };
let canvasPlayerHitboxes = [];
let simPausedForModal = false;

function initCrowdAndEnvironment() {
  weatherParticles = [];
  const isSnowW = (weather.type === 'light_snow' || weather.type === 'blizzard' || weather.type === 'snow');
  const isRainW = (weather.type === 'light_rain' || weather.type === 'heavy_rain' || weather.type === 'storm' || weather.type === 'rain');
  const cnt = weather.type === 'blizzard' ? 90 : (weather.type === 'light_snow' ? 45 : (weather.type === 'storm' || weather.type === 'heavy_rain' ? 95 : (weather.type === 'light_rain' ? 50 : 0)));
  for (let i = 0; i < cnt; i++) {
    weatherParticles.push({
      x: Math.random() * FIELD_W,
      y: SCENERY_H_YD + Math.random() * (VISIBLE_H - SCENERY_H_YD),
      v: isSnowW ? (weather.type === 'blizzard' ? 3.5 + Math.random() * 3.0 : 1.6 + Math.random() * 1.8) : (16 + Math.random() * 10)
    });
  }
  surfacePatches = [];
  const homeTeam = getTeam(appState.userTeamId);
  const homeSpec = getStadiumSpec(homeTeam);
  if (isSnowW || isRainW || homeSpec.turf === 'worn') {
    for (let i = 0; i < 14; i++) {
      surfacePatches.push({
        x: 4 + Math.random() * (FIELD_W - 8),
        y: SCENERY_H_YD + 3 + Math.random() * (VISIBLE_H - SCENERY_H_YD - 6),
        rx: 2 + Math.random() * 3.6, ry: 1.1 + Math.random() * 1.9
      });
    }
  }
  crowdDots = [];
  const palette = [homeTeam.color1, homeTeam.color2, '#e2e8f0', '#fbbf24', '#94a3b8'];
  for (let i = 0; i < 95; i++) {
    crowdDots.push({
      rx: 0.02 + Math.random() * 0.96,
      ry: 0.48 + Math.random() * 0.44,
      col: palette[i % palette.length],
      phase: Math.random() * Math.PI * 2
    });
  }
}

function resizeGameCanvas() {
  const availW = Math.max(200, fieldStage.clientWidth - 8);
  const availH = Math.max(175, fieldStage.clientHeight - 8);
  const aspect = FIELD_W / VISIBLE_H;
  let w = availW, h = w / aspect;
  if (h > availH) { h = availH; w = h * aspect; }
  const dpr = Math.min(window.devicePixelRatio || 1, 2.2);
  gCssW = Math.floor(w); gCssH = Math.floor(h);
  gameCanvas.style.width = `${gCssW}px`; gameCanvas.style.height = `${gCssH}px`;
  gameCanvas.width = Math.floor(gCssW * dpr); gameCanvas.height = Math.floor(gCssH * dpr);
  gCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  gScale = gCssW / FIELD_W;
  renderGame();
}
window.addEventListener('resize', () => { resizeGameCanvas(); resizeDesignCanvas(); });

// 洗練された2層スタンド・LEDボード・照明塔・風景描画
function drawStadiumScenery(ctx, w, sh, team, wth, tNow = 0) {
  const stArtKey = AssetManager.getStadiumArtKey(team, wth);
  const stImg = AssetManager.getImg(stArtKey);
  if (stImg) {
    ctx.save();
    // 上部スタンド＆空が最も映えるよう上部72%をトリミングして描画
    const srcH = stImg.naturalHeight * 0.72;
    ctx.drawImage(stImg, 0, 0, stImg.naturalWidth, srcH, 0, 0, w, sh);
    // ナイトゲーム時は軽く暗調フィルター
    if (match && match.isNightGame) {
      ctx.fillStyle = 'rgba(8, 15, 36, 0.28)';
      ctx.fillRect(0, 0, w, sh);
    }
    // チームカラーのリボンLEDアクセント帯を最下部に重ねる
    ctx.fillStyle = team.color1 || '#2563eb';
    ctx.fillRect(0, sh - 6, w, 3.2);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, sh - 2.8, w, 2.8);
    ctx.restore();
    return;
  }
  const sc = team.scenery || (team.isDome ? 'dome' : 'city');
  ctx.save();

  // 1. 空・ドーム天井のグラデーション（デイゲームは明るく爽快、ナイトゲームは荘厳な夜空）
  const isNight = !!(match && match.isNightGame);
  const reg = team.region || 'NA';
  const grad = ctx.createLinearGradient(0, 0, 0, sh);
  if (sc === 'dome') {
    if (isNight) { grad.addColorStop(0, '#0f172a'); grad.addColorStop(1, '#312e81'); }
    else { grad.addColorStop(0, '#2c415e'); grad.addColorStop(1, '#4f6d94'); }
  } else if (isNight) {
    grad.addColorStop(0, '#090f24'); grad.addColorStop(0.65, '#1e2952'); grad.addColorStop(1, '#3b2f63');
  } else if (wth.type === 'heavy_rain' || wth.type === 'storm' || wth.type === 'blizzard') {
    grad.addColorStop(0, '#475569'); grad.addColorStop(1, '#94a3b8');
  } else if (reg === 'AF') {
    grad.addColorStop(0, '#0284c7'); grad.addColorStop(0.6, '#38bdf8'); grad.addColorStop(1, '#fef08a');
  } else if (reg === 'SA') {
    grad.addColorStop(0, '#0369a1'); grad.addColorStop(0.6, '#38bdf8'); grad.addColorStop(1, '#bbf7d0');
  } else if (sc === 'beach') {
    grad.addColorStop(0, '#0284c7'); grad.addColorStop(0.6, '#38bdf8'); grad.addColorStop(1, '#e0f2fe');
  } else if (sc === 'mountain') {
    grad.addColorStop(0, '#1d4ed8'); grad.addColorStop(0.65, '#60a5fa'); grad.addColorStop(1, '#eff6ff');
  } else {
    grad.addColorStop(0, '#0284c7'); grad.addColorStop(0.62, '#60a5fa'); grad.addColorStop(1, '#dbeafe');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, sh);

  // デイゲームの太陽 / ナイトゲームの星・月
  if (sc !== 'dome') {
    if (!isNight && !['heavy_rain','storm','blizzard'].includes(wth.type)) {
      const sunG = ctx.createRadialGradient(w * 0.82, sh * 0.18, 2, w * 0.82, sh * 0.18, 22);
      sunG.addColorStop(0, 'rgba(254, 249, 195, 0.95)');
      sunG.addColorStop(0.45, 'rgba(253, 224, 71, 0.35)');
      sunG.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = sunG;
      ctx.beginPath(); ctx.arc(w * 0.82, sh * 0.18, 22, 0, Math.PI * 2); ctx.fill();
    } else if (isNight) {
      ctx.fillStyle = 'rgba(254, 249, 195, 0.85)';
      [[0.08,0.12],[0.24,0.08],[0.45,0.14],[0.66,0.09],[0.91,0.15]].forEach(([sx,sy]) => {
        ctx.fillRect(w * sx, sh * sy, 1.8, 1.8);
      });
    }
  }

  // 2. 背景シルエット
  if (sc === 'dome') {
    // トラスアーチ構造
    ctx.strokeStyle = 'rgba(148,163,184,0.28)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(0, sh * (0.45 + i * 0.1));
      ctx.quadraticCurveTo(w * 0.5, -sh * (0.28 - i * 0.12), w, sh * (0.45 + i * 0.1));
      ctx.stroke();
    }
    // 天井スポットライトフレア
    [0.18, 0.38, 0.62, 0.82].forEach(lx => {
      const lg = ctx.createRadialGradient(w*lx, sh*0.16, 1, w*lx, sh*0.16, 18);
      lg.addColorStop(0, 'rgba(254, 249, 195, 0.95)');
      lg.addColorStop(0.4, 'rgba(254, 240, 138, 0.3)');
      lg.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = lg;
      ctx.beginPath(); ctx.arc(w*lx, sh*0.16, 18, 0, Math.PI*2); ctx.fill();
    });
  } else {
    if (sc === 'city') {
      const blds = [[0.02,0.07,0.62],[0.10,0.05,0.44],[0.17,0.08,0.74],[0.27,0.06,0.50],[0.42,0.07,0.66],[0.52,0.06,0.48],[0.68,0.08,0.78],[0.78,0.06,0.54],[0.87,0.09,0.66]];
      blds.forEach(([x, bw, bh]) => {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(w*x, sh*(0.55 - bh*0.45), w*bw, sh*0.5);
        ctx.fillStyle = 'rgba(253, 224, 71, 0.45)';
        for (let wy = 4; wy < sh*0.32; wy += 6) {
          ctx.fillRect(w*x + 3, sh*(0.55 - bh*0.45) + wy, 2.5, 2.5);
          ctx.fillRect(w*x + 8, sh*(0.55 - bh*0.45) + wy, 2.5, 2.5);
        }
      });
    } else if (sc === 'mountain') {
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.moveTo(0, sh*0.56); ctx.lineTo(w*0.15, sh*0.12); ctx.lineTo(w*0.32, sh*0.48);
      ctx.lineTo(w*0.50, sh*0.06); ctx.lineTo(w*0.70, sh*0.45); ctx.lineTo(w*0.86, sh*0.14);
      ctx.lineTo(w, sh*0.56); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(248,250,252,0.85)';
      ctx.beginPath(); ctx.moveTo(w*0.50, sh*0.06); ctx.lineTo(w*0.44, sh*0.24); ctx.lineTo(w*0.56, sh*0.24); ctx.closePath(); ctx.fill();
    } else if (sc === 'beach') {
      ctx.fillStyle = '#0284c7'; ctx.fillRect(0, sh*0.38, w, sh*0.18);
      [0.09, 0.89].forEach(px => {
        const bx = w*px;
        ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(bx, sh*0.55); ctx.quadraticCurveTo(bx+2, sh*0.3, bx+5, sh*0.16); ctx.stroke();
        ctx.strokeStyle = '#15803d'; ctx.lineWidth = 1.9;
        [-10,-4,4,10].forEach(dx => { ctx.beginPath(); ctx.moveTo(bx+5, sh*0.16); ctx.lineTo(bx+5+dx, sh*0.27); ctx.stroke(); });
      });
    }

    // ナイター照明塔（左右2基＋光のフレア）
    [0.14, 0.86].forEach(tx => {
      const lx = w * tx;
      ctx.strokeStyle = '#64748b'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(lx, sh*0.55); ctx.lineTo(lx, sh*0.14); ctx.stroke();
      ctx.fillStyle = '#e2e8f0'; ctx.fillRect(lx - 7, sh*0.10, 14, 5);
      const flare = ctx.createRadialGradient(lx, sh*0.13, 1, lx, sh*0.13, 20);
      flare.addColorStop(0, 'rgba(255,255,255,0.92)');
      flare.addColorStop(0.35, 'rgba(254,240,138,0.32)');
      flare.addColorStop(1, 'rgba(254,240,138,0)');
      ctx.fillStyle = flare;
      ctx.beginPath(); ctx.arc(lx, sh*0.13, 20, 0, Math.PI*2); ctx.fill();
    });
  }

  // 2.5 地域・都市固有のスタジアム外周ランドマークシルエット
  if (sc !== 'dome') {
    ctx.save();
    if (team.id === 'LON') {
      ctx.fillStyle = '#1e293b'; ctx.fillRect(w * 0.06, sh * 0.14, 9, sh * 0.38);
      ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(w * 0.06 + 4.5, sh * 0.22, 2.8, 0, Math.PI * 2); ctx.fill();
    } else if (team.id === 'PAR') {
      ctx.strokeStyle = 'rgba(226,232,240,0.65)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(w * 0.90, sh * 0.48); ctx.lineTo(w * 0.92, sh * 0.08); ctx.lineTo(w * 0.94, sh * 0.48); ctx.stroke();
    } else if (team.id === 'SFM') {
      ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 2.0;
      ctx.beginPath(); ctx.moveTo(w * 0.04, sh * 0.45); ctx.quadraticCurveTo(w * 0.14, sh * 0.18, w * 0.24, sh * 0.45); ctx.stroke();
    } else if (reg === 'AF') {
      ctx.fillStyle = 'rgba(253,224,71,0.55)';
      ctx.beginPath(); ctx.arc(w * 0.50, sh * 0.34, 15, 0, Math.PI * 2); ctx.fill();
    } else if (reg === 'SA') {
      ctx.fillStyle = 'rgba(22,163,74,0.55)';
      ctx.beginPath(); ctx.moveTo(w*0.02, sh*0.48); ctx.lineTo(w*0.14, sh*0.16); ctx.lineTo(w*0.26, sh*0.48); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  } else if (team.id === 'TOK' || team.id === 'SEL') {
    // 東京・ソウルドーム内のネオンアクセントライン
    ctx.save();
    ctx.strokeStyle = team.id === 'TOK' ? 'rgba(244,63,94,0.55)' : 'rgba(56,189,248,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, sh * 0.42); ctx.lineTo(w, sh * 0.42); ctx.stroke();
    ctx.restore();
  }

  // 3. 2層スタンド（上層＆下層）
  ctx.fillStyle = '#172033';
  ctx.fillRect(0, sh * 0.46, w, sh * 0.54);
  // 上層スタンドの仕切り（リボンLEDボード）
  ctx.fillStyle = team.color1;
  ctx.fillRect(0, sh * 0.67, w, 4.5);
  ctx.fillStyle = team.color2 === '#000000' ? '#fbbf24' : team.color2;
  ctx.fillRect(0, sh * 0.67 + 4.5, w, 1.5);

  // 観客ドット表現（少し揺れる）
  crowdDots.forEach(cd => {
    const bob = Math.sin(tNow * 3.5 + cd.phase) * 0.8;
    ctx.fillStyle = cd.col;
    ctx.fillRect(cd.rx * w, cd.ry * sh + bob, 2.3, 2.3);
  });

  // 4. 球場固有の電光掲示板デザイン（6バリエーション: mega/twin/ribbon360/retro/tower/arch）
  const stSpec = getStadiumSpec(team);
  const bType = stSpec.board || 'mega';
  const drawBoardBox = (bx, by, bw, bh, titleTxt, isRetro = false) => {
    ctx.fillStyle = isRetro ? '#1a1a12' : '#090e17';
    ctx.strokeStyle = isRetro ? '#b45309' : '#64748b'; ctx.lineWidth = 1.5;
    ctx.fillRect(bx, by, bw, bh); ctx.strokeRect(bx, by, bw, bh);
    ctx.fillStyle = team.color1; ctx.fillRect(bx + 2, by + 2, bw - 4, 3.5);
    ctx.fillStyle = isRetro ? '#fbbf24' : '#facc15';
    ctx.font = `900 ${Math.max(7, Math.round(bh * 0.40))}px sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(titleTxt, bx + bw / 2, by + bh * 0.64);
  };

  if (bType === 'twin') {
    const tw = Math.min(82, w * 0.25), th = sh * 0.34;
    drawBoardBox(w * 0.22 - tw / 2, sh * 0.14, tw, th, team.abbr + ' HOME');
    drawBoardBox(w * 0.78 - tw / 2, sh * 0.14, tw, th, team.stadium.slice(0, 10).toUpperCase());
  } else if (bType === 'ribbon360') {
    const rw = w * 0.72, rh = sh * 0.22;
    drawBoardBox((w - rw) / 2, sh * 0.22, rw, rh, `★ ${team.stadium.toUpperCase()} ★`);
  } else if (bType === 'retro') {
    const bw = Math.min(110, w * 0.33), bh = sh * 0.36;
    drawBoardBox((w - bw) / 2, sh * 0.14, bw, bh, team.stadium.slice(0, 13).toUpperCase(), true);
  } else if (bType === 'tower') {
    const bw = Math.min(88, w * 0.27), bh = sh * 0.46;
    drawBoardBox((w - bw) / 2, sh * 0.08, bw, bh, team.stadium.slice(0, 11).toUpperCase());
  } else if (bType === 'arch') {
    ctx.strokeStyle = team.color2 === '#000000' ? '#fde047' : team.color2; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(w / 2, sh * 0.48, w * 0.22, Math.PI, 0); ctx.stroke();
    const bw = Math.min(116, w * 0.35), bh = sh * 0.32;
    drawBoardBox((w - bw) / 2, sh * 0.18, bw, bh, team.stadium.slice(0, 14).toUpperCase());
  } else {
    const sbW = Math.min(132, w * 0.40), sbH = sh * 0.38;
    drawBoardBox((w - sbW) / 2, sh * 0.12, sbW, sbH, team.stadium.slice(0, 15).toUpperCase());
  }

  // 開閉型ドームの屋根アーチ表示
  if (stSpec.roof === 'retractable') {
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.48)'; ctx.lineWidth = 2.5;
    if (wth.roofClosed) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
      ctx.fillRect(0, 0, w, sh * 0.24);
    } else {
      ctx.beginPath(); ctx.moveTo(0, sh * 0.12); ctx.lineTo(w * 0.22, sh * 0.12);
      ctx.moveTo(w * 0.78, sh * 0.12); ctx.lineTo(w, sh * 0.12); ctx.stroke();
    }
  }

  // スタンド最前列の壁（フィールド境界）
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, sh - 3.5, w, 3.5);
  ctx.restore();
}

// 強化版モーション・トレイル（発光ゴールド／シアン／白縁取りチームカラーリボン＋パス軌跡）
function drawMotionTrails(ctx, s, offTeam, defTeam, projFn = null) {
  const mapPt = (wx, wy, wz = 0.08) => {
    if (projFn) return projFn(wx, wy, wz);
    return { x: wx * s, y: Math.max(SCENERY_H_YD * s + 4, wy * s), scale: s };
  };

  const drawOneTrail = (p, isCarrier, isTarget, teamCol) => {
    if (!p.trail || p.trail.length < 2) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const len = p.trail.length;
    for (let i = 1; i < len; i++) {
      const q0 = mapPt(p.trail[i - 1].x, p.trail[i - 1].y, 0.08);
      const q1 = mapPt(p.trail[i].x, p.trail[i].y, 0.08);
      if (!q0 || !q1) continue;
      const ratio = i / (len - 1);
      const baseScale = (q0.scale + q1.scale) * 0.5;
      const fade = Math.pow(ratio, 1.45);

      if (isCarrier) {
        // 外側ソフトグロー（オレンジ〜ゴールド発光）
        const glowW = Math.max(3.5, baseScale * 0.92 * ratio);
        ctx.strokeStyle = `rgba(249, 115, 22, ${(0.34 * fade).toFixed(3)})`;
        ctx.lineWidth = glowW;
        ctx.beginPath(); ctx.moveTo(q0.x, q0.y); ctx.lineTo(q1.x, q1.y); ctx.stroke();

        // コアライン（鮮烈ゴールド）
        ctx.strokeStyle = `rgba(254, 240, 138, ${(0.88 * fade).toFixed(3)})`;
        ctx.lineWidth = Math.max(1.8, baseScale * 0.44 * ratio);
        ctx.beginPath(); ctx.moveTo(q0.x, q0.y); ctx.lineTo(q1.x, q1.y); ctx.stroke();
      } else if (isTarget) {
        // 鮮やかなシアンブルー（外側グロー＋コア）
        ctx.strokeStyle = `rgba(6, 182, 212, ${(0.32 * fade).toFixed(3)})`;
        ctx.lineWidth = Math.max(3.0, baseScale * 0.72 * ratio);
        ctx.beginPath(); ctx.moveTo(q0.x, q0.y); ctx.lineTo(q1.x, q1.y); ctx.stroke();

        ctx.strokeStyle = `rgba(125, 211, 252, ${(0.78 * fade).toFixed(3)})`;
        ctx.lineWidth = Math.max(1.5, baseScale * 0.34 * ratio);
        ctx.beginPath(); ctx.moveTo(q0.x, q0.y); ctx.lineTo(q1.x, q1.y); ctx.stroke();
      } else {
        // 白縁取り付きのチームカラー半透明リボン
        const ribW = Math.max(2.2, baseScale * 0.42 * ratio);
        ctx.strokeStyle = `rgba(255, 255, 255, ${(0.45 * fade).toFixed(3)})`;
        ctx.lineWidth = ribW + 1.8;
        ctx.beginPath(); ctx.moveTo(q0.x, q0.y); ctx.lineTo(q1.x, q1.y); ctx.stroke();

        ctx.strokeStyle = hexToRgba(teamCol, 0.56 * fade);
        ctx.lineWidth = ribW;
        ctx.beginPath(); ctx.moveTo(q0.x, q0.y); ctx.lineTo(q1.x, q1.y); ctx.stroke();
      }
    }
    ctx.restore();
  };

  offense.forEach(p => {
    if (p.role === 'OL') return;
    const isCar = ball && ball.holder === p;
    const isTgt = (ball && ball.inAir && ball.targetRec === p) || (activeOffPlay && p.id === activeOffPlay.primary);
    drawOneTrail(p, isCar, isTgt, offTeam.color1);
  });

  // パス軌道の光アークトレイル
  if (ball && ball.trail && ball.trail.length >= 2) {
    ctx.save();
    ctx.lineCap = 'round';
    const len = ball.trail.length;
    for (let i = 1; i < len; i++) {
      const b0 = ball.trail[i - 1], b1 = ball.trail[i];
      const q0 = projFn ? projFn(b0.x, b0.y, b0.z) : { x: b0.x * s, y: Math.max(SCENERY_H_YD * s + 4, b0.y * s - b0.z * s * 0.72), scale: s };
      const q1 = projFn ? projFn(b1.x, b1.y, b1.z) : { x: b1.x * s, y: Math.max(SCENERY_H_YD * s + 4, b1.y * s - b1.z * s * 0.72), scale: s };
      if (!q0 || !q1) continue;
      const fade = Math.pow(i / (len - 1), 1.3);
      ctx.strokeStyle = `rgba(254, 249, 195, ${(0.68 * fade).toFixed(3)})`;
      ctx.lineWidth = Math.max(1.5, ((q0.scale + q1.scale) * 0.5) * 0.24 * (i / (len - 1)));
      ctx.beginPath(); ctx.moveTo(q0.x, q0.y); ctx.lineTo(q1.x, q1.y); ctx.stroke();
    }
    ctx.restore();
  }
}

// =========================================================================
// 擬似3D 透視投影カメラ（Madden風 斜め後ろ上方 / グラウンド視線）
// =========================================================================
function get3DProjector(w, h) {
  const isGround = camera.mode === 'ground';
  const isWide = camera.mode === 'wide';
  const pitch = isGround ? 0.15 : (isWide ? 0.56 : 0.45);
  const focal = w * (isGround ? 0.85 : (isWide ? 0.56 : 0.80));
  const hy = h * (isGround ? 0.30 : (isWide ? 0.20 : 0.22));
  const opticalCenterY = hy + Math.tan(pitch) * focal;
  const camX = isGround
    ? camera.cx * 0.85 + (FIELD_W / 2) * 0.15
    : (isWide
      ? camera.cx * 0.25 + (FIELD_W / 2) * 0.75
      : camera.cx * 0.65 + (FIELD_W / 2) * 0.35);
  const camY = camera.cy + (isGround ? 9.5 : (isWide ? 26.5 : 18.0));
  const camZ = isGround ? 2.8 : (isWide ? 19.5 : 11.4);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);

  const project = (wx, wy, wz = 0) => {
    const dx = wx - camX;
    const dyFwd = camY - wy;
    const dz = wz - camZ;
    const depth = dyFwd * cp - dz * sp;
    if (depth < 1.2) return null;
    const up = dyFwd * sp + dz * cp;
    return {
      x: w * 0.5 + (dx / depth) * focal,
      y: opticalCenterY - (up / depth) * focal,
      scale: focal / depth,
      depth
    };
  };
  return { project, hy, camX, camY, camZ };
}

// リアル立体・擬似3Dフットボール選手描画（斜め後ろ上方・グラウンド視線用）
function drawRealisticPlayer3D(ctx, p, team, proj, isOffense, emphasis, tNow) {
  const ps = Number.isFinite(proj.scale) && proj.scale > 0 ? proj.scale : 1.0;
  const px = Number.isFinite(proj.x) ? proj.x : 0;
  const py = Number.isFinite(proj.y) ? proj.y : 0;
  const isHeavy = (p.role === 'OL' || p.role === 'DL');
  const isSlim = (p.role === 'WR' || p.role === 'DB' || p.role === 'FS' || p.role === 'S');

  // ポジション別のリアル等身（高さ・肩幅）
  const hUnit = ps * (isHeavy ? 2.02 : (isSlim ? 1.92 : 1.98));
  const wUnit = ps * (isHeavy ? 0.96 : (isSlim ? 0.66 : 0.78));
  const speedMag = Math.hypot(p.vx || 0, p.vy || 0);
  const isMoving = speedMag > 0.35;
  const stride = isMoving ? Math.sin(tNow * 14 + p.num) : 0;

  // 速度ベクトルに応じた4方向向き判定（背面 / 正面・バックペダル / 左横 / 右横）
  const vx = p.vx || 0, vy = p.vy || 0;
  let facingDir = isOffense ? 'back' : 'front';
  if (isMoving) {
    if (Math.abs(vx) > Math.abs(vy) * 1.15) {
      facingDir = vx >= 0 ? 'right' : 'left';
    } else if (vy < 0) {
      // 守備DB/LBが低〜中速で下がる際は正面を向いたままのバックペダル
      facingDir = (!isOffense && !isHeavy && speedMag < 6.4) ? 'front' : 'back';
    } else {
      facingDir = 'front';
    }
  }
  const isSideView = (facingDir === 'left' || facingDir === 'right');
  const sideSign = facingDir === 'right' ? 1 : -1;

  // 3点スタンス（ラインマン静止時）や前傾スプリントによる高さ・肩幅変化
  const isCrouched = (isHeavy && !isMoving && !isSimulating);
  const sprintLeanDrop = isMoving ? Math.min(0.10, speedMag * 0.011) : 0;
  const stanceScaleY = isCrouched ? 0.74 : (1.0 - sprintLeanDrop);
  const H = hUnit * stanceScaleY;
  const W = wUnit * (isSideView ? 0.78 : 1.0);

  const jumpLift = (p.jumpTimer && p.jumpTimer > 0) ? Math.sin((p.jumpTimer / 0.38) * Math.PI) * ps * 0.95 : 0;
  const jx = (p.engaged && isSimulating) ? Math.sin(tNow * 32 + p.num) * Math.max(0.8, ps * 0.1) : 0;

  const c1 = team.color1 || '#2563eb';
  const c1Dark = shadeHex(c1, -42);
  const c1Lite = shadeHex(c1, 44);
  const c2 = (team.color2 && team.color2.toLowerCase() !== c1.toLowerCase()) ? team.color2 : '#f8fafc';
  const skinCol = '#d9a47c';

  ctx.save();
  ctx.translate(px + jx, py);

  // 1. 太陽／ナイター照明方向を意識した芝上の接地ドロップシャドウ
  const isNightSh = !!(match && match.isNightGame);
  const shScale = Math.max(0.55, 1 - (jumpLift / (ps * 2 + 1)));
  const shOffX = isNightSh ? 0 : (-W * 0.28 * shScale);
  const shOffY = isNightSh ? (H * 0.02) : (H * 0.05);
  ctx.fillStyle = isNightSh ? 'rgba(0, 0, 0, 0.36)' : 'rgba(0, 0, 0, 0.44)';
  ctx.beginPath();
  ctx.ellipse(shOffX, shOffY, W * (isNightSh ? 0.76 : 0.72) * shScale, Math.max(2, W * 0.26 * shScale), isNightSh ? 0 : -0.18, 0, Math.PI * 2);
  ctx.fill();

  // 重要選手の足元ハイライトリング
  if (emphasis) {
    const pulse = 1 + Math.sin(tNow * 9) * 0.08;
    const rx = W * 0.95 * pulse, ry = Math.max(3, W * 0.36 * pulse);
    if (emphasis === 'carrier') {
      ctx.fillStyle = 'rgba(250, 204, 21, 0.22)';
      ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.96)'; ctx.lineWidth = 2.0;
      ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
    } else if (emphasis === 'target') {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.95)'; ctx.lineWidth = 1.8;
      ctx.setLineDash([3, 2]);
      ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
    } else if (emphasis === 'tackler') {
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.95)'; ctx.lineWidth = 2.0;
      ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
    }
  }

  // ダイブタックル空中飛び込み ＆ 滑らかな倒れ込み演出
  const diveLift = (p.diveTimer && p.diveTimer > 0)
    ? Math.sin(Math.min(1, p.diveTimer / 0.36) * Math.PI) * ps * 0.72
    : 0;
  if (p.downed || (p.fallProg && p.fallProg > 0)) {
    const fp = p.fallProg ? Math.min(1, p.fallProg) : 1;
    const dirSign = p.fallDir || (isOffense ? 1 : -1);
    ctx.translate(0, fp * H * 0.16);
    ctx.rotate(dirSign * 1.38 * fp);
  } else if (p.diveTimer && p.diveTimer > 0) {
    const dSign = (p.vx || 0) >= 0 ? 1 : -1;
    ctx.rotate(dSign * 0.88);
  } else if (isMoving && !p.engaged) {
    // スプリント時の自然な前傾＆バンク角
    const leanAng = isSideView
      ? (sideSign * Math.min(0.18, speedMag * 0.020))
      : Math.max(-0.11, Math.min(0.11, vx * 0.018));
    ctx.rotate(leanAng);
  }

  ctx.translate(0, -(jumpLift + diveLift));

  // 2. 脚（太ももパッド付きパンツ・チームカラーソックス・スパイク）
  const hipY = -H * 0.42;
  const legSwingL = stride * H * 0.11;
  const legSwingR = -stride * H * 0.11;
  const legW = Math.max(2, W * 0.25);

  const drawLeg = (lx, swingY) => {
    const footY = Math.min(0, swingY);
    const kneeY = hipY * 0.52 + swingY * 0.4;
    // 太ももパッド付きパンツ
    ctx.fillStyle = '#f1f5f9';
    ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.roundRect(lx - legW * 0.62, hipY, legW * 1.24, Math.max(2, kneeY - hipY + 1), legW * 0.45);
    ctx.fill(); ctx.stroke();
    // チームカラーソックス
    ctx.fillStyle = c1;
    ctx.fillRect(lx - legW * 0.45, kneeY, legW * 0.9, Math.max(2, footY - kneeY - H * 0.05));
    // スパイク
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(lx, footY - H * 0.03, legW * 0.72, Math.max(1.5, H * 0.045), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(lx - legW * 0.35, footY - H * 0.04, legW * 0.7, Math.max(0.8, H * 0.015));
  };
  drawLeg(-W * 0.24, legSwingL);
  drawLeg(W * 0.24, legSwingR);

  // 3. 胴体（厚みのあるショルダーパッド＋ユニフォーム＋立体シェーディング）
  const shTopY = Number.isFinite(-H * 0.80) ? (-H * 0.80) : -12;
  const gX0 = Number.isFinite(-W * 0.55) ? (-W * 0.55) : -8;
  const gX1 = Number.isFinite(W * 0.55) ? (W * 0.55) : 8;
  const gY1 = Number.isFinite(hipY) ? hipY : -4;
  const torsoGrad = ctx.createLinearGradient(gX0, shTopY, gX1, gY1);
  torsoGrad.addColorStop(0, c1Lite);
  torsoGrad.addColorStop(0.45, c1);
  torsoGrad.addColorStop(1, c1Dark);

  ctx.fillStyle = torsoGrad;
  ctx.strokeStyle = c2; ctx.lineWidth = Math.max(0.8, ps * 0.07);
  ctx.beginPath();
  ctx.moveTo(-W * 0.56, shTopY + H * 0.05);
  ctx.quadraticCurveTo(0, shTopY - H * 0.06, W * 0.56, shTopY + H * 0.05); // 厚みのあるショルダーパッド
  ctx.lineTo(W * 0.38, hipY + H * 0.02);
  ctx.lineTo(-W * 0.38, hipY + H * 0.02);
  ctx.closePath();
  ctx.fill(); ctx.stroke();

  // 袖ストライプ
  ctx.fillStyle = c2;
  ctx.fillRect(-W * 0.54, shTopY + H * 0.08, W * 0.14, H * 0.06);
  ctx.fillRect(W * 0.40, shTopY + H * 0.08, W * 0.14, H * 0.06);

  // 4. 腕・肘当て・グローブ（ポジション＆状況別アクションポーズ）
  const armW = Math.max(1.8, W * 0.18);
  const drawArm = (sx, sy, ex, ey) => {
    ctx.strokeStyle = skinCol; ctx.lineWidth = armW; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
    // 肘当て（白）
    const mx = (sx + ex) * 0.5, my = (sy + ey) * 0.5;
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath(); ctx.arc(mx, my, armW * 0.55, 0, Math.PI * 2); ctx.fill();
    // グローブ（チームサブカラー）
    ctx.fillStyle = c2;
    ctx.beginPath(); ctx.arc(ex, ey, armW * 0.62, 0, Math.PI * 2); ctx.fill();
  };

  const shY = shTopY + H * 0.10;
  if (p.role === 'QB' && p.throwAnim > 0) {
    // QB投球腕振りポーズ
    drawArm(-W * 0.50, shY, -W * 0.72, shY + H * 0.16);
    drawArm(W * 0.50, shY, W * 0.62, shTopY - H * 0.18);
  } else if (p.role === 'QB' && ball && ball.holder === p) {
    // QBボール構え（耳の横・胸元）
    drawArm(-W * 0.50, shY, -W * 0.18, shY + H * 0.08);
    drawArm(W * 0.50, shY, W * 0.34, shTopY - H * 0.02);
  } else if (p.jumpTimer && p.jumpTimer > 0 && !isOffense) {
    // DBパスカット競り合いジャンプ（片手高く突き上げ＋もう片手でバランス）
    drawArm(-W * 0.48, shY, -W * 0.64, shY + H * 0.12);
    drawArm(W * 0.48, shY, W * 0.16, shTopY - H * 0.36);
  } else if ((p.jumpTimer && p.jumpTimer > 0) || (p.diveTimer && p.diveTimer > 0)) {
    // WR捕球ジャンプ または 守備ダイブタックルの両手伸ばし
    drawArm(-W * 0.48, shY, -W * 0.26, shTopY - H * 0.28);
    drawArm(W * 0.48, shY, W * 0.26, shTopY - H * 0.28);
  } else if (p.engaged) {
    // ライン戦ハンドファイト押し合い
    const pushBob = Math.sin(tNow * 24 + p.num) * H * 0.04;
    drawArm(-W * 0.50, shY, -W * 0.38, shTopY - H * 0.06 + pushBob);
    drawArm(W * 0.50, shY, W * 0.38, shTopY - H * 0.06 - pushBob);
  } else if (ball && ball.holder === p) {
    // RB/WR 片腕キャリー姿勢
    drawArm(-W * 0.50, shY, -W * 0.68, shY + H * 0.18 - stride * H * 0.08);
    drawArm(W * 0.50, shY, W * 0.24, shY + H * 0.14);
  } else {
    // 通常スプリント腕振り
    drawArm(-W * 0.50, shY, -W * 0.66, shY + H * 0.20 - stride * H * 0.09);
    drawArm(W * 0.50, shY, W * 0.66, shY + H * 0.20 + stride * H * 0.09);
  }

  // 5. ユニフォーム背番号／胸番号
  const numSize = Math.max(6.5, Math.round(H * 0.22));
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = 'rgba(0,0,0,0.75)';
  ctx.lineWidth = Math.max(1.2, numSize * 0.18);
  ctx.font = `900 ${numSize}px sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.strokeText(p.num, 0, shTopY + H * 0.22);
  ctx.fillText(p.num, 0, shTopY + H * 0.22);

  // 6. 艶ありヘルメット（ハイライト光沢＋中央ストライプ＋フェイスマスク＋チンストラップ）
  const headR = Math.max(3.2, W * 0.34);
  const headY = shTopY - headR * 0.62;

  const helmGrad = ctx.createRadialGradient(-headR * 0.32, headY - headR * 0.32, headR * 0.12, 0, headY, headR);
  helmGrad.addColorStop(0, '#ffffff');
  helmGrad.addColorStop(0.28, c1Lite);
  helmGrad.addColorStop(0.75, c1);
  helmGrad.addColorStop(1, c1Dark);

  ctx.fillStyle = helmGrad;
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.arc(0, headY, headR, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

  // ヘルメット中央ストライプ（横向き時は進行方向側へ少し寄せる）
  ctx.fillStyle = c2;
  const stripeOff = isSideView ? (-sideSign * headR * 0.22) : 0;
  ctx.fillRect(stripeOff - headR * 0.14, headY - headR * 0.94, headR * 0.28, headR * 1.65);

  // 向きに応じたフェイスマスク＆チンストラップ描画（正面・バックペダル / 左右横向き）
  if (facingDir === 'front') {
    ctx.fillStyle = '#1e293b';
    ctx.beginPath(); ctx.arc(0, headY + headR * 0.22, headR * 0.56, 0.15, Math.PI - 0.15); ctx.fill();
    ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = Math.max(0.9, headR * 0.16);
    ctx.beginPath();
    ctx.moveTo(-headR * 0.52, headY + headR * 0.22); ctx.lineTo(headR * 0.52, headY + headR * 0.22);
    ctx.moveTo(-headR * 0.44, headY + headR * 0.46); ctx.lineTo(headR * 0.44, headY + headR * 0.46);
    ctx.moveTo(0, headY + headR * 0.15); ctx.lineTo(0, headY + headR * 0.64);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(0.8, headR * 0.14);
    ctx.beginPath(); ctx.arc(0, headY + headR * 0.58, headR * 0.34, 0.2, Math.PI - 0.2); ctx.stroke();
  } else if (isSideView) {
    // 横向きフェイスマスク突起
    const fmX = sideSign * headR * 0.72;
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(sideSign > 0 ? headR * 0.35 : -headR * 1.12, headY + headR * 0.04, headR * 0.76, headR * 0.60, headR * 0.18);
    ctx.fill();
    ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = Math.max(0.9, headR * 0.16);
    ctx.beginPath();
    ctx.moveTo(sideSign * headR * 0.45, headY + headR * 0.22); ctx.lineTo(fmX + sideSign * headR * 0.42, headY + headR * 0.22);
    ctx.moveTo(sideSign * headR * 0.45, headY + headR * 0.46); ctx.lineTo(fmX + sideSign * headR * 0.36, headY + headR * 0.46);
    ctx.moveTo(fmX + sideSign * headR * 0.28, headY + headR * 0.10); ctx.lineTo(fmX + sideSign * headR * 0.22, headY + headR * 0.56);
    ctx.stroke();
  }

  // 7. 重要選手の上部コンパクトバッジ（キャリアー／ターゲット／タックラー）
  if (emphasis) {
    const labelText = emphasis === 'carrier' ? `#${p.num} ${p.role}` : `#${p.num}`;
    const bFont = Math.max(8, Math.min(12, Math.round(ps * 0.55)));
    ctx.font = `900 ${bFont}px sans-serif`;
    const tw = ctx.measureText(labelText).width;
    const bw = tw + 7, bh = bFont + 4;
    const by = headY - headR - bh * 0.65 - 2;

    ctx.fillStyle = emphasis === 'carrier'
      ? 'rgba(245, 158, 11, 0.96)'
      : (emphasis === 'target' ? 'rgba(14, 165, 233, 0.92)' : 'rgba(220, 38, 38, 0.92)');
    ctx.beginPath(); ctx.roundRect(-bw / 2, by - bh / 2, bw, bh, 4); ctx.fill();
    ctx.fillStyle = emphasis === 'carrier' ? '#080d16' : '#ffffff';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(labelText, 0, by + 0.3);
  }

  ctx.restore();
}


// 芝生イラスト（field_day/field_night）から白線を除去し、純粋な芝の質感テクスチャのみ抽出
function getCleanTurfPattern(ctx, isNight) {
  const key = isNight ? 'night' : 'day';
  if (_turfGrainCache[key]) return _turfGrainCache[key];

  const srcImg = AssetManager.getImg(isNight ? 'field_night' : 'field_day');
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const tctx = c.getContext('2d');

  if (srcImg && srcImg.complete && srcImg.naturalWidth > 0) {
    // 画像の芝生領域をサンプリングし、白線ピクセル（高輝度・低彩度）を周囲の芝色で置換
    tctx.drawImage(srcImg, srcImg.naturalWidth * 0.25, srcImg.naturalHeight * 0.35, srcImg.naturalWidth * 0.45, srcImg.naturalHeight * 0.45, 0, 0, 128, 128);
    try {
      const imgData = tctx.getImageData(0, 0, 128, 128);
      const d = imgData.data;
      const baseR = isNight ? 28 : 42, baseG = isNight ? 92 : 132, baseB = isNight ? 46 : 56;
      for (let i = 0; i < d.length; i += 4) {
        const r = d[i], g = d[i+1], b = d[i+2];
        const maxC = Math.max(r, g, b), minC = Math.min(r, g, b);
        const isWhiteLine = (maxC > 155 && (maxC - minC) < 42) || (r > 135 && b > 120 && g < r + 28);
        if (isWhiteLine) {
          const jitter = ((i * 13) % 15) - 7;
          d[i] = Math.max(0, baseR + jitter);
          d[i+1] = Math.max(0, baseG + jitter);
          d[i+2] = Math.max(0, baseB + jitter);
        }
      }
      tctx.putImageData(imgData, 0, 0);
    } catch (e) {
      // ローカルfile://等でgetImageData不可の場合はプロシージャル芝グレインへフォールバック
      tctx.fillStyle = isNight ? '#1b4d2b' : '#256b38';
      tctx.fillRect(0, 0, 128, 128);
    }
  } else {
    tctx.fillStyle = isNight ? '#1b4d2b' : '#256b38';
    tctx.fillRect(0, 0, 128, 128);
  }

  // 繊細な芝の葉ブレード粒状感を重ねる
  for (let i = 0; i < 420; i++) {
    const gx = (i * 47) % 128, gy = (i * 83) % 128;
    tctx.fillStyle = (i % 2 === 0) ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
    tctx.fillRect(gx, gy, 1.5, 3);
  }

  const pat = ctx.createPattern(c, 'repeat');
  if (srcImg && srcImg.complete) _turfGrainCache[key] = pat;
  return pat;
}

// =========================================================================
// v76/v77: SNAP前プレビュー描画 ＆ 画面拡大表示専用「SNAP直前オーディブルUI」
// =========================================================================
function ensurePreSnapAudible() {
  if (!match.preSnapAudible || typeof match.preSnapAudible !== 'object') {
    match.preSnapAudible = { overridePrimaryId: null, runDir: 'orig', runStyle: 'normal', defFocus: 'normal', keyMarkId: null, playId: null };
  }
  return match.preSnapAudible;
}

function resetPreSnapAudible() {
  match.preSnapAudible = { overridePrimaryId: null, runDir: 'orig', runStyle: 'normal', defFocus: 'normal', keyMarkId: null, playId: null };
}

function isExpandedAudibleReady() {
  return document.body.classList.contains('field-expanded')
    && !isSimulating && !playFinished && !preSnapState && !halftimeAnimState && !(match && match.gameOver);
}

// 拡大表示オーディブルの現在値を offense/defense の初期配置・ルート・役割へ即時反映
function applyPreSnapAudibleToFormation() {
  const aud = ensurePreSnapAudible();
  const mid = FIELD_W / 2, ly = LOS_SCREEN_Y;
  if (!Array.isArray(offense) || !Array.isArray(defense)) return;

  if (match.possession === 'user' && activeOffPlay && activeOffPlay.type === 'run') {
    const carrierId = activeOffPlay.primary || 'RB';
    const carrier = offense.find(o => o.id === carrierId) || offense.find(o => o.id === 'RB');
    if (carrier) {
      if (!Array.isArray(carrier._origWaypoints)) {
        carrier._origWaypoints = (carrier.waypoints || []).map(w => ({ x: w.x, y: w.y }));
      }
      if (aud.runDir === 'orig') {
        carrier.waypoints = carrier._origWaypoints.map(w => ({ x: w.x, y: w.y }));
      } else {
        const targetX1 = aud.runDir === 'left' ? (mid - 9.5) : (aud.runDir === 'right' ? (mid + 9.5) : mid);
        const targetX2 = aud.runDir === 'left' ? (mid - 13.5) : (aud.runDir === 'right' ? (mid + 13.5) : mid + (Math.random() < 0.5 ? -1.5 : 1.5));
        carrier.waypoints = [
          { x: Math.max(3.5, Math.min(FIELD_W - 3.5, targetX1)), y: ly + 2.2 },
          { x: Math.max(3.5, Math.min(FIELD_W - 3.5, targetX2)), y: Math.max(SCENERY_H_YD + 2.5, ly - 15.0) }
        ];
      }
    }
    // OLブロック方向も左右フリップ連動
    offense.filter(o => o.role === 'OL').forEach(ol => {
      const pushX = aud.runDir === 'left' ? -1.4 : (aud.runDir === 'right' ? 1.4 : (ol.id === 'C' ? -0.4 : (ol.x < mid ? -0.8 : 0.9)));
      ol.waypoints = [{ x: ol.startX + pushX, y: ly - 1.8 }];
    });
  } else if (match.possession === 'opp' && activeDefPlayObj) {
    // 守備陣を基準値へ戻してからオーディブル適用
    defense.forEach(d => {
      if (typeof d._baseY !== 'number') {
        d._baseY = d.y; d._baseBlitz = !!d.blitz; d._baseMark = d.mark || null;
        d._baseZoneY = d.zoneY;
      }
      d.y = d._baseY; d.startY = d._baseY;
      d.blitz = d._baseBlitz;
      d.mark = d._baseMark;
      d.zoneY = d._baseZoneY;
      d.isSpy = false;
      d.isKeyDouble = false;
    });
    if (aud.defFocus === 'run') {
      defense.forEach(d => {
        if (d.role === 'LB' || d.role === 'S') { d.y = Math.min(ly - 1.4, d._baseY + 2.0); d.startY = d.y; }
      });
    } else if (aud.defFocus === 'pass') {
      defense.forEach(d => {
        if (d.role === 'DB' || d.role === 'S' || d.role === 'FS' || d.role === 'LB') {
          d.y = Math.max(SCENERY_H_YD + 3.0, d._baseY - 2.2); d.startY = d.y;
          if (typeof d.zoneY === 'number') d.zoneY = Math.max(SCENERY_H_YD + 2.5, d._baseZoneY - 2.4);
        }
      });
    } else if (aud.defFocus === 'blitz') {
      const cand = defense.find(d => d.role === 'LB' && !d.blitz) || defense.find(d => d.role === 'S' && !d.blitz);
      if (cand) { cand.blitz = true; cand.mark = null; cand.y = Math.min(ly - 1.4, cand._baseY + 1.5); cand.startY = cand.y; }
    } else if (aud.defFocus === 'spy') {
      const spyLb = defense.find(d => d.id === 'MLB') || defense.find(d => d.role === 'LB');
      if (spyLb) { spyLb.isSpy = true; spyLb.blitz = false; spyLb.mark = null; spyLb.y = Math.min(ly - 2.6, ly - 3.6); spyLb.startY = spyLb.y; }
    }
    if (aud.keyMarkId) {
      const tgtOff = offense.find(o => o.id === aud.keyMarkId);
      if (tgtOff) {
        const bestDb = defense
          .filter(d => (d.role === 'DB' || d.role === 'S' || d.role === 'FS') && !d.blitz && !d.isSpy)
          .sort((a, b) => Math.hypot(a.x - tgtOff.x, a.y - tgtOff.y) - Math.hypot(b.x - tgtOff.x, b.y - tgtOff.y))[0];
        if (bestDb) { bestDb.mark = aud.keyMarkId; bestDb.isKeyDouble = true; }
      }
    }
  }
}

function drawPreSnapPlayPreview(ctx, is3D, projFn, scale2D) {
  if (isSimulating || playFinished || preSnapState || halftimeAnimState || (match && match.gameOver)) return;
  if (!Array.isArray(offense) || offense.length === 0 || !Array.isArray(defense) || defense.length === 0) return;

  const aud = ensurePreSnapAudible();
  const toPt = (wx, wy) => {
    if (!Number.isFinite(wx) || !Number.isFinite(wy)) return null;
    if (is3D) {
      const p = projFn(wx, wy, 0.08);
      if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return null;
      return p;
    }
    return { x: wx * scale2D, y: wy * scale2D, scale: scale2D };
  };

  const drawRing = (wx, wy, col, radW = 1.65) => {
    const p = toPt(wx, wy);
    if (!p) return;
    const rr = is3D ? Math.max(7, Math.min(20, (p.scale || 10) * radW * 0.62)) : Math.max(8, radW * scale2D * 0.72);
    ctx.save();
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(p.x, p.y, rr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  };

  const drawArrowPath = (worldPts, color, lineW, dashed = false) => {
    const sPts = worldPts.map(pt => toPt(pt.x, pt.y)).filter(Boolean);
    if (sPts.length < 2) return;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = lineW;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (dashed) ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(sPts[0].x, sPts[0].y);
    for (let i = 1; i < sPts.length; i++) ctx.lineTo(sPts[i].x, sPts[i].y);
    ctx.stroke();
    ctx.setLineDash([]);
    const pPrev = sPts[sPts.length - 2], pEnd = sPts[sPts.length - 1];
    const ang = Math.atan2(pEnd.y - pPrev.y, pEnd.x - pPrev.x);
    const headLen = Math.max(5.5, Math.min(11, lineW * 3.1));
    ctx.beginPath();
    ctx.moveTo(pEnd.x, pEnd.y);
    ctx.lineTo(pEnd.x - headLen * Math.cos(ang - 0.48), pEnd.y - headLen * Math.sin(ang - 0.48));
    ctx.lineTo(pEnd.x - headLen * Math.cos(ang + 0.48), pEnd.y - headLen * Math.sin(ang + 0.48));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  if (match.possession === 'user' && activeOffPlay) {
    if (activeOffPlay.type === 'run') {
      const carrierId = activeOffPlay.primary || 'RB';
      const carrier = offense.find(o => o.id === carrierId) || offense.find(o => o.id === 'RB');
      if (carrier && Array.isArray(carrier.waypoints) && carrier.waypoints.length > 0) {
        const runCol = aud.runStyle === 'power' ? 'rgba(251, 146, 60, 0.62)' : (aud.runStyle === 'speed' ? 'rgba(56, 189, 248, 0.62)' : 'rgba(74, 222, 128, 0.56)');
        drawArrowPath([{ x: carrier.x, y: carrier.y }, ...carrier.waypoints], runCol, is3D ? 3.4 : 3.6, false);
        drawRing(carrier.x, carrier.y, runCol, 1.5);
      }
      offense.filter(o => o.role === 'OL' && Array.isArray(o.waypoints) && o.waypoints.length > 0).forEach(ol => {
        drawArrowPath([{ x: ol.x, y: ol.y }, ol.waypoints[0]], 'rgba(250, 204, 21, 0.34)', 1.8, false);
      });
    } else {
      const effPriId = aud.overridePrimaryId || activeOffPlay.primary;
      ['WR1', 'WR2', 'WR3', 'TE', 'RB'].forEach(id => {
        const p = offense.find(o => o.id === id);
        if (!p || !Array.isArray(p.waypoints) || p.waypoints.length === 0) return;
        const isPri = (id === effPriId);
        const isSec = (!isPri && id === activeOffPlay.secondary);
        const col = isPri ? 'rgba(250, 204, 21, 0.68)' : (isSec ? 'rgba(56, 189, 248, 0.44)' : 'rgba(226, 232, 240, 0.30)');
        const lw = isPri ? (is3D ? 3.2 : 3.4) : (isSec ? 2.2 : 1.7);
        drawArrowPath([{ x: p.x, y: p.y }, ...p.waypoints], col, lw, !isPri && !isSec);
        if (isPri) drawRing(p.x, p.y, 'rgba(250, 204, 21, 0.85)', 1.7);
      });
    }
  } else if (match.possession === 'opp' && activeDefPlayObj) {
    const oppQb = offense.find(o => o.id === 'QB') || { x: FIELD_W * 0.5, y: LOS_SCREEN_Y + 4.0 };
    if (aud.keyMarkId) {
      const kmOff = offense.find(o => o.id === aud.keyMarkId);
      if (kmOff) drawRing(kmOff.x, kmOff.y, 'rgba(248, 113, 113, 0.90)', 1.85);
    }
    defense.forEach(d => {
      if (d.isSpy) {
        drawRing(d.x, d.y, 'rgba(34, 211, 238, 0.82)', 1.6);
        drawArrowPath([{ x: d.x, y: d.y }, { x: oppQb.x, y: oppQb.y - 2.0 }], 'rgba(34, 211, 238, 0.52)', 2.0, true);
      } else if (d.blitz) {
        drawArrowPath([{ x: d.x, y: d.y }, { x: oppQb.x, y: oppQb.y }], 'rgba(248, 113, 113, 0.62)', is3D ? 2.8 : 3.0, false);
      } else if (d.mark) {
        const mOff = offense.find(o => o.id === d.mark);
        if (mOff) {
          drawArrowPath([{ x: d.x, y: d.y }, { x: mOff.x, y: mOff.y }], d.isKeyDouble ? 'rgba(248, 113, 113, 0.65)' : 'rgba(192, 132, 252, 0.42)', d.isKeyDouble ? 2.4 : 1.8, true);
        }
      } else if (typeof d.zoneX === 'number' && typeof d.zoneY === 'number') {
        const pD = toPt(d.x, d.y);
        const pZ = toPt(d.zoneX, d.zoneY);
        if (pD && pZ) {
          ctx.save();
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.38)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([4, 4]);
          ctx.beginPath(); ctx.moveTo(pD.x, pD.y); ctx.lineTo(pZ.x, pZ.y); ctx.stroke();
          const rxW = 4.2, ryW = 3.2;
          ctx.beginPath();
          let started = false;
          for (let k = 0; k <= 16; k++) {
            const th = (k / 16) * Math.PI * 2;
            const ep = toPt(d.zoneX + Math.cos(th) * rxW, d.zoneY + Math.sin(th) * ryW);
            if (!ep) continue;
            if (!started) { ctx.moveTo(ep.x, ep.y); started = true; } else { ctx.lineTo(ep.x, ep.y); }
          }
          if (started) {
            ctx.closePath();
            ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
            ctx.fill();
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.44)';
            ctx.stroke();
          }
          ctx.setLineDash([]);
          ctx.restore();
        }
      }
    });
  }
}

function updateExpandedTacticsHud() {
  const el = document.getElementById('expanded-tactics-hud');
  if (!el) return;
  const uTeam = getTeam(appState.userTeamId), oTeam = getTeam(appState.oppTeamId);
  if (!uTeam || !oTeam) return;
  const isOff = (match.possession === 'user');
  const curPlay = isOff ? activeOffPlay : activeDefPlayObj;
  if (!curPlay) { el.innerHTML = ''; return; }
  const aud = ensurePreSnapAudible();

  const rawMod = (activeMatchup && typeof activeMatchup.mod === 'number') ? activeMatchup.mod : 0;
  const userMod = isOff ? rawMod : -rawMod;
  let advLbl = '△ 互角', advCls = 'even';
  if (userMod >= 0.10) { advLbl = '◎ 大有利'; advCls = 'great'; }
  else if (userMod >= 0.03) { advLbl = '○ 有利'; advCls = 'good'; }
  else if (userMod <= -0.05) { advLbl = '✕ 不利'; advCls = 'bad'; }

  let reason = '';
  if (weather && (weather.type === 'wind' || weather.type === 'storm' || weather.type === 'blizzard')) {
    reason = isOff ? (curPlay.type === 'run' ? '悪天候でラン有利' : '強風下・ショート重視推奨') : '悪天候でパス抑止有利';
  } else if (match.down >= 3 && match.toGo >= 8) {
    reason = isOff ? (curPlay.type === 'pass' ? 'ロング距離にパス適合' : 'ロングでラン奇襲') : (curPlay.concept === 'zone' || curPlay.formation === 'Dime' ? 'ロングにカバー適合' : 'パス警戒推奨');
  } else if (match.toGo <= 2) {
    reason = isOff ? (curPlay.type === 'run' ? 'ショート距離にラン適合' : 'PA・クイック狙い') : (curPlay.concept === 'runstop' ? 'ショートラン阻止適合' : 'ラン警戒ライン');
  } else if (activeMatchup && activeMatchup.reason) {
    reason = activeMatchup.reason;
  } else {
    reason = isOff ? `${curPlay.formation} / ${curPlay.type === 'run' ? 'ラン展開' : 'パス展開'}` : `${curPlay.formation} / ${curPlay.tag || curPlay.concept || '標準守備'}`;
  }

  let statTxt = '初使用（データなし）';
  if (isOff) {
    const st = (appState.playStats && appState.playStats.offense && appState.playStats.offense[curPlay.id]) || null;
    if (st && st.calls > 0) {
      statTxt = `過去 ${st.calls}回 / 成功率 ${Math.round((st.successes / st.calls) * 100)}% / 平均 ${(st.totalYards / st.calls).toFixed(1)}YD`;
    }
  } else {
    const st = (appState.playStats && appState.playStats.defense && appState.playStats.defense[curPlay.id]) || null;
    if (st && st.calls > 0) {
      statTxt = `過去 ${st.calls}回 / 阻止率 ${Math.round((st.stops / st.calls) * 100)}% / 平均被 ${(st.totalYardsAllowed / st.calls).toFixed(1)}YD`;
    }
  }

  const wt = appState.weeklyTraining || { offIds: [], defIds: [] };
  const isMastered = isOff ? wt.offIds.includes(curPlay.id) : wt.defIds.includes(curPlay.id);
  const adp = (typeof evaluatePlayAdaptation === 'function') ? evaluatePlayAdaptation(uTeam, oTeam, curPlay, isOff) : { repeatPen: 0, comboHit: null };
  const extraBadges = [
    isMastered ? `<span class="mastery-badge">🔥練習+UP</span>` : '',
    adp.comboHit ? `<span class="adapt-combo-badge">${adp.comboHit.label}</span>` : '',
    (adp.repeatPen >= 0.04) ? `<span class="adapt-warn-badge">⚠️ 相手が警戒中</span>` : ''
  ].filter(Boolean).join(' ');

  // v77: 画面拡大表示専用・SNAP直前オーディブルチップ行（SNAP待機中のみ表示）
  let audibleHtml = '';
  if (!isSimulating && !playFinished && !match.gameOver) {
    if (isOff && curPlay.type === 'pass') {
      const effPri = aud.overridePrimaryId || curPlay.primary || 'WR1';
      const recSlots = ['WR1', 'WR2', 'WR3', 'TE', 'RB'].map(id => {
        const p = offense.find(o => o.id === id);
        return p ? `<button class="eth-aud-chip ${effPri === id ? 'active' : ''}" data-aud-pri="${id}">${id} #${p.num}</button>` : '';
      }).join('');
      const motOnP = getPreSnapMotionMode() === 'on';
      audibleHtml = `<div class="eth-audible-row"><span class="eth-aud-lbl">🎯 1st対象:</span>${recSlots}<button class="eth-aud-chip ${motOnP ? 'active' : ''}" data-aud-motion="1" title="スナップ前の自動モーション ON/OFF">${motOnP ? '🏃モーションON' : '🚫モーションOFF'}</button></div>`;
    } else if (isOff && curPlay.type === 'run') {
      const dirChips = [
        ['left', '◀ 左'], ['mid', '▲ 中央'], ['right', '▶ 右']
      ].map(([k, lbl]) => `<button class="eth-aud-chip ${aud.runDir === k ? 'active' : ''}" data-aud-rdir="${k}">${lbl}</button>`).join('');
      const styChips = [
        ['normal', '⚖️標準'], ['power', '💥パワー'], ['speed', '⚡外速'], ['protect', '🛡️保護']
      ].map(([k, lbl]) => `<button class="eth-aud-chip ${aud.runStyle === k ? 'active' : ''}" data-aud-rsty="${k}">${lbl}</button>`).join('');
      const motOnR = getPreSnapMotionMode() === 'on';
      audibleHtml = `<div class="eth-audible-row"><span class="eth-aud-lbl">🏃 走路:</span>${dirChips}<span class="eth-aud-lbl" style="margin-left:4px;">走り:</span>${styChips}<button class="eth-aud-chip ${motOnR ? 'active' : ''}" data-aud-motion="1">${motOnR ? '🏃モーションON' : '🚫モーションOFF'}</button></div>`;
    } else if (!isOff) {
      const defChips = [
        ['normal', '⚖️標準'], ['run', '🏃ラン警戒'], ['pass', '🏈パス警戒'], ['blitz', '🔥追加ブリッツ'], ['spy', '👀QBスパイ']
      ].map(([k, lbl]) => `<button class="eth-aud-chip ${aud.defFocus === k ? 'def-active' : ''}" data-aud-dfoc="${k}">${lbl}</button>`).join('');
      const kmBadge = aud.keyMarkId ? `<button class="eth-aud-chip def-active" data-aud-kmclear="1">🎯${aud.keyMarkId}密着✕</button>` : `<span class="eth-aud-lbl" style="color:#94a3b8;">(選手タップで密着)</span>`;
      audibleHtml = `<div class="eth-audible-row"><span class="eth-aud-lbl">🛡️ 調整:</span>${defChips}${kmBadge}</div>`;
    }
  }

  const ico = isOff ? '🏈' : '🛡️';
  const kindTxt = isOff ? (curPlay.type === 'run' ? 'ラン' : 'パス') : (curPlay.concept || '守備');
  el.innerHTML = `
    <div class="eth-row-top clickable" id="eth-open-pb-row" title="タップでプレイコール選択を開く">
      <div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
        ${ico} <span style="color:#fde047;">${curPlay.name}</span> <span style="color:#94a3b8;font-size:0.69rem;">(${kindTxt} / ${curPlay.formation})</span> <span class="eth-pb-hint">📖変更</span><button class="eth-mini-rep-btn" id="eth-mini-rep-btn" title="直前のプレーをリプレイ再生" ${(Array.isArray(replayRecordFrames) && replayRecordFrames.length >= 6 && !isSimulating) ? '' : 'disabled'}>🔁</button> ${extraBadges}
      </div>
      <span class="eth-adv-pill ${advCls}">${advLbl}</span>
    </div>
    <div class="eth-row-btm">
      <span style="color:#7dd3fc;">💡 ${reason}</span>
      <span style="color:#e2e8f0;font-weight:800;">📊 ${statTxt}</span>
    </div>
    ${audibleHtml}
  `;

  // チップイベント紐付け
  el.querySelectorAll('[data-aud-pri]').forEach(b => {
    b.onclick = (e) => {
      e.stopPropagation();
      aud.overridePrimaryId = b.dataset.audPri;
      updateExpandedTacticsHud();
      renderGame();
    };
  });
  el.querySelectorAll('[data-aud-rdir]').forEach(b => {
    b.onclick = (e) => {
      e.stopPropagation();
      aud.runDir = (aud.runDir === b.dataset.audRdir) ? 'orig' : b.dataset.audRdir;
      applyPreSnapAudibleToFormation();
      updateExpandedTacticsHud();
      renderGame();
    };
  });
  el.querySelectorAll('[data-aud-rsty]').forEach(b => {
    b.onclick = (e) => {
      e.stopPropagation();
      aud.runStyle = b.dataset.audRsty;
      updateExpandedTacticsHud();
      renderGame();
    };
  });
  el.querySelectorAll('[data-aud-dfoc]').forEach(b => {
    b.onclick = (e) => {
      e.stopPropagation();
      aud.defFocus = b.dataset.audDfoc;
      applyPreSnapAudibleToFormation();
      updateExpandedTacticsHud();
      renderGame();
    };
  });
  const kmClr = el.querySelector('[data-aud-kmclear]');
  if (kmClr) kmClr.onclick = (e) => {
    e.stopPropagation();
    aud.keyMarkId = null;
    applyPreSnapAudibleToFormation();
    updateExpandedTacticsHud();
    renderGame();
  };
  const motBtn = el.querySelector('[data-aud-motion]');
  if (motBtn) motBtn.onclick = (e) => {
    e.stopPropagation();
    appState.preSnapMotionMode = (getPreSnapMotionMode() === 'on') ? 'off' : 'on';
    saveState();
    updateExpandedTacticsHud();
    renderGameFiltersAndPlays();
  };
  const miniRep = el.querySelector('#eth-mini-rep-btn');
  if (miniRep) miniRep.onclick = (e) => {
    e.stopPropagation();
    if (!isSimulating && Array.isArray(replayRecordFrames) && replayRecordFrames.length >= 6) openInstantReplayModal(replayRecordMeta);
  };
  const ethPbRow = el.querySelector('#eth-open-pb-row');
  if (ethPbRow) ethPbRow.onclick = (e) => {
    e.stopPropagation();
    if (!isSimulating && !match.gameOver) openMatchPlaybookModal();
  };
  if (typeof updateCompactFieldControls === 'function') updateCompactFieldControls();
}


// =========================================================================
// v80: 3段階指揮モード（①マニュアル / ②コーチ提案＋別案連続切替 / ③フルオート）＆ モーション制御
// =========================================================================
function getPreSnapMotionMode() {
  return (appState.preSnapMotionMode === 'on') ? 'on' : 'off';
}

function getControlMode(isOff = (match.possession === 'user')) {
  if (match.autoMode) return 'auto';
  const key = isOff ? 'offControlMode' : 'defControlMode';
  if (appState[key] === 'manual' || appState[key] === 'coach' || appState[key] === 'auto') {
    return appState[key];
  }
  const legDel = isOff ? !!appState.ocDelegate : !!appState.dcDelegate;
  return legDel ? 'coach' : 'manual';
}

function setControlMode(mode, isOff = (match.possession === 'user')) {
  const key = isOff ? 'offControlMode' : 'defControlMode';
  if (mode === 'auto') {
    appState[key] = 'coach';
    if (isOff) appState.ocDelegate = true; else appState.dcDelegate = true;
    match.autoMode = true;
  } else if (mode === 'coach') {
    match.autoMode = false;
    if (autoTimer) { clearTimeout(autoTimer); autoTimer = null; }
    appState[key] = 'coach';
    if (isOff) appState.ocDelegate = true; else appState.dcDelegate = true;
    pickNextCoachRecommendation(isOff, true);
  } else {
    match.autoMode = false;
    if (autoTimer) { clearTimeout(autoTimer); autoTimer = null; }
    appState[key] = 'manual';
    if (isOff) appState.ocDelegate = false; else appState.dcDelegate = false;
  }
  saveState();
  updateAutoBtn();
  setupFormation();
  renderGameFiltersAndPlays();
  if (match.autoMode && !isSimulating && !match.gameOver) startSnap();
}

function cycleControlMode(isOff = (match.possession === 'user')) {
  const cur = getControlMode(isOff);
  const next = cur === 'manual' ? 'coach' : (cur === 'coach' ? 'auto' : 'manual');
  setControlMode(next, isOff);
}

let _coachRecHistory = [];
function pickNextCoachRecommendation(isOff = (match.possession === 'user'), resetHist = false) {
  const uTeam = getTeam(appState.userTeamId);
  if (!uTeam) return null;
  if (resetHist) _coachRecHistory = [];
  if (isOff) {
    const allOff = getTeamOffensePlays(uTeam).filter(p => !p.isStFake);
    const curId = match.selectedOffPlayId;
    if (curId && !_coachRecHistory.includes(curId)) _coachRecHistory.push(curId);
    // まずOCおすすめを最大6回試行して別候補を探す
    let picked = null;
    for (let t = 0; t < 6; t++) {
      const cand = pickOcOffensePlay(uTeam);
      if (cand && !_coachRecHistory.includes(cand.id)) { picked = cand; break; }
    }
    if (!picked) {
      const pool = allOff.filter(p => !_coachRecHistory.includes(p.id));
      const usePool = pool.length > 0 ? pool : allOff.filter(p => p.id !== curId);
      if (usePool.length > 0) picked = usePool[Math.floor(Math.random() * usePool.length)];
    }
    if (picked) {
      if (_coachRecHistory.length >= 10) _coachRecHistory = [curId].filter(Boolean);
      _coachRecHistory.push(picked.id);
      match.selectedOffPlayId = picked.id;
      return picked;
    }
  } else {
    const allDef = getTeamDefensePlays(uTeam);
    const curId = match.selectedDefPlayId;
    if (curId && !_coachRecHistory.includes(curId)) _coachRecHistory.push(curId);
    let picked = null;
    for (let t = 0; t < 6; t++) {
      const cand = pickDcDefensePlay(uTeam);
      if (cand && !_coachRecHistory.includes(cand.id)) { picked = cand; break; }
    }
    if (!picked) {
      const pool = allDef.filter(d => !_coachRecHistory.includes(d.id));
      const usePool = pool.length > 0 ? pool : allDef.filter(d => d.id !== curId);
      if (usePool.length > 0) picked = usePool[Math.floor(Math.random() * usePool.length)];
    }
    if (picked) {
      if (_coachRecHistory.length >= 10) _coachRecHistory = [curId].filter(Boolean);
      _coachRecHistory.push(picked.id);
      match.selectedDefPlayId = picked.id;
      return picked;
    }
  }
  return null;
}

function applyCoachPreCallIfNeeded() {
  const isOff = (match.possession === 'user');
  if (getControlMode(isOff) === 'coach') {
    pickNextCoachRecommendation(isOff, true);
  }
}

function updateCompactFieldControls() {
  const isOff = (match.possession === 'user');
  const mode = getControlMode(isOff);
  const modeBtn = document.getElementById('cf-mode-btn');
  if (modeBtn) {
    modeBtn.classList.remove('mode-coach', 'mode-auto');
    if (mode === 'coach') {
      modeBtn.textContent = '🧠 ②コーチ提案';
      modeBtn.classList.add('mode-coach');
    } else if (mode === 'auto') {
      modeBtn.textContent = '🤖 ③フルオート';
      modeBtn.classList.add('mode-auto');
    } else {
      modeBtn.textContent = isOff ? '🏈 ①手動' : '🛡️ ①手動';
    }
    modeBtn.disabled = !!match.gameOver;
  }
  const actBtn = document.getElementById('cf-action-btn');
  if (actBtn) {
    actBtn.classList.remove('is-def', 'mode-coach-next');
    if (mode === 'coach') {
      actBtn.textContent = '🔄 別のおすすめ';
      actBtn.classList.add('mode-coach-next');
      actBtn.disabled = !!(isSimulating || match.gameOver);
    } else if (mode === 'auto') {
      actBtn.textContent = '🤖 オート中';
      actBtn.disabled = true;
    } else {
      actBtn.textContent = isOff ? '📖 コール選択' : '🛡️ 守備選択';
      actBtn.classList.toggle('is-def', !isOff);
      actBtn.disabled = !!(isSimulating || match.gameOver);
    }
  }
  const snapDisabled = !!(isSimulating || preSnapState || halftimeAnimState);
  const sbEl = document.getElementById('snap-btn');
  const cfSbEl = document.getElementById('cf-snap-btn');
  if (sbEl) sbEl.disabled = snapDisabled;
  if (cfSbEl) cfSbEl.disabled = snapDisabled;
}

// 擬似3D視点（斜め後ろ上方 / グラウンド視線）でのメイン描画関数
function renderGame3D() {
  const ctx = gCtx, w = gCssW, h = gCssH;
  const { project, hy } = get3DProjector(w, h);
  const homeTeam = (match && match.isNeutralSite && match.neutralHostTeamId && getTeam(match.neutralHostTeamId)) ? getTeam(match.neutralHostTeamId) : getTeam(matchKitState.homeId || appState.userTeamId);
  const offTeam = getRenderTeamForMatch(getActiveOffTeam()), defTeam = getRenderTeamForMatch(getActiveDefTeam());

  ctx.clearRect(0, 0, w, h);
  ctx.save();
  if (cameraShake.timer > 0 && cameraShake.dur > 0) {
    const mag = cameraShake.intensity * (cameraShake.timer / cameraShake.dur);
    const sx = (Math.random() * 2 - 1) * mag;
    const sy = (Math.random() * 2 - 1) * mag * 0.85;
    ctx.translate(sx, sy);
  }

  // 1. 水平線上に2層スタンド・LED・照明・背景風景を描画
  drawStadiumScenery(ctx, w, hy + 2, homeTeam, weather, ambientTime);

  // 2. フィールド周囲の暗緑スカート＋v69ハイブリッド専用サイドスタンド画像パララックス合成
  const isNight3D = !!(match && match.isNightGame);
  const hSpec = getStadiumSpec(homeTeam);
  const skirtGrad = ctx.createLinearGradient(0, hy, 0, h);
  skirtGrad.addColorStop(0, isNight3D ? '#0a1f14' : '#0f301c');
  skirtGrad.addColorStop(1, isNight3D ? '#06140c' : '#0b2415');
  ctx.fillStyle = skirtGrad;
  ctx.fillRect(0, hy, w, h - hy);

  // v70: ゴール裏専用バックスタンド画像のシームレス接続（水平線hy〜エンドゾーン後端wyGoalの無地余白を解消）
  const ezImg = (typeof AssetManager !== 'undefined' && typeof AssetManager.getEndzoneStandImage === 'function')
    ? AssetManager.getEndzoneStandImage(hSpec, isNight3D)
    : null;
  if (ezImg && ezImg.complete && ezImg.naturalWidth > 0) {
    const wyGoalBg = LOS_SCREEN_Y - (110 - match.losYard);
    const ezBaseL = project(-4.5, wyGoalBg, 0);
    const ezBaseR = project(FIELD_W + 4.5, wyGoalBg, 0);
    const ezBaseC = project(FIELD_W * 0.5, wyGoalBg, 0);
    if (ezBaseC && Number.isFinite(ezBaseC.y) && ezBaseC.y > hy + 2) {
      const panRatioEz = Math.max(-1, Math.min(1, (camera.cx - FIELD_W * 0.5) / (FIELD_W * 0.5)));
      const ezLeftX = (ezBaseL && Number.isFinite(ezBaseL.x)) ? Math.max(0, ezBaseL.x - 16) : 0;
      const ezRightX = (ezBaseR && Number.isFinite(ezBaseR.x)) ? Math.min(w, ezBaseR.x + 16) : w;
      const ezSpanW = Math.max(w * 0.55, ezRightX - ezLeftX);
      const ezBottomY = Math.min(h * 0.72, ezBaseC.y + 4);
      const ezDrawH = Math.max(24, ezBottomY - hy);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, hy, w, ezDrawH);
      ctx.clip();
      ctx.globalAlpha = isNight3D ? 0.94 : 0.96;
      const drawX = (ezLeftX + ezRightX) * 0.5 - ezSpanW * 0.62 - panRatioEz * w * 0.06;
      const drawW = ezSpanW * 1.24;
      ctx.drawImage(ezImg, 0, ezImg.naturalHeight * 0.08, ezImg.naturalWidth, ezImg.naturalHeight * 0.80, drawX, hy - 2, drawW, ezDrawH + 6);
      ctx.restore();
    }
  }

  // v69: 左右の暗緑三角形エリアへ専用サイドスタンド画像をカメラ連動（パララックス）合成
  const sideImg = (typeof AssetManager !== 'undefined' && typeof AssetManager.getSidestandImage === 'function')
    ? AssetManager.getSidestandImage(hSpec, weather, isNight3D)
    : null;
  if (sideImg && sideImg.complete && sideImg.naturalWidth > 0) {
    const wyFarRef = LOS_SCREEN_Y - (110 - match.losYard);
    const wyNearRef = Math.min(LOS_SCREEN_Y + 26, camera.cy + 20);
    const slFar = project(-3.5, Math.max(wyFarRef, LOS_SCREEN_Y - 58), 0);
    const slNear = project(-3.5, wyNearRef, 0);
    const srFar = project(FIELD_W + 3.5, Math.max(wyFarRef, LOS_SCREEN_Y - 58), 0);
    const srNear = project(FIELD_W + 3.5, wyNearRef, 0);
    const panRatio = Math.max(-1, Math.min(1, (camera.cx - FIELD_W * 0.5) / (FIELD_W * 0.5)));
    const paraShiftX = -panRatio * w * 0.08;
    const standH = (h - hy) * 0.84;

    // 左側サイドスタンド（画像を水平反転して左から中央奥へ収束）
    if (slFar && Number.isFinite(slFar.x) && slFar.x > 4) {
      const lxNear = (slNear && Number.isFinite(slNear.x)) ? slNear.x : -w * 0.25;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, hy);
      ctx.lineTo(Math.min(w * 0.52, slFar.x + 12), hy);
      ctx.lineTo(Math.min(w * 0.52, slFar.x + 6), Math.max(hy + 2, slFar.y));
      ctx.lineTo(lxNear, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.clip();
      ctx.globalAlpha = isNight3D ? 0.90 : 0.92;
      ctx.translate(w * 0.52 + paraShiftX, hy);
      ctx.scale(-1, 1);
      ctx.drawImage(sideImg, 0, 0, sideImg.naturalWidth, sideImg.naturalHeight * 0.86, 0, -4, w * 0.56, standH);
      ctx.restore();
    }
    // 右側サイドスタンド
    if (srFar && Number.isFinite(srFar.x) && srFar.x < w - 4) {
      const rxNear = (srNear && Number.isFinite(srNear.x)) ? srNear.x : w * 1.25;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(w, hy);
      ctx.lineTo(Math.max(w * 0.48, srFar.x - 12), hy);
      ctx.lineTo(Math.max(w * 0.48, srFar.x - 6), Math.max(hy + 2, srFar.y));
      ctx.lineTo(rxNear, h);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.clip();
      ctx.globalAlpha = isNight3D ? 0.90 : 0.92;
      ctx.drawImage(sideImg, 0, 0, sideImg.naturalWidth, sideImg.naturalHeight * 0.86, Math.max(w * 0.42, srFar.x - 18) + paraShiftX, hy - 4, w * 0.62, standH);
      ctx.restore();
    }
  }
  const cleanTurfPat = getCleanTurfPattern(ctx, isNight3D);
  let cEven = hSpec.cEven || '#166534', cOdd = hSpec.cOdd || '#15803d';
  if (weather.type === 'blizzard' || weather.type === 'light_snow') { cEven = '#38705b'; cOdd = '#43816a'; }
  else if (weather.type === 'heat') { cEven = shadeHex(cEven, 10); cOdd = shadeHex(cOdd, 10); }

  // 3. 5ヤードごとの台形ストライプ・エンドゾーン描画（奥から手前へ）
  const wyMin = LOS_SCREEN_Y - (110 - match.losYard); // 敵陣エンドゾーン奥
  const wyMax = Math.min(LOS_SCREEN_Y + 26, camera.cy + 20);
  const drawQuad = (x1, y1, x2, y2, fill) => {
    const p1 = project(x1, y1, 0), p2 = project(x2, y1, 0);
    const p3 = project(x2, y2, 0), p4 = project(x1, y2, 0);
    if (!p1 || !p2 || !p3 || !p4) return;
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y);
    ctx.lineTo(p3.x, p3.y); ctx.lineTo(p4.x, p4.y);
    ctx.closePath(); ctx.fill();
  };

  const startYd = Math.max(-10, match.losYard - 22);
  const endYd = Math.min(110, match.losYard + 65);
  let ezCenterY = null;

  for (let yd = endYd; yd > startYd; yd -= 5) {
    const wyFar = LOS_SCREEN_Y - (yd - match.losYard);
    const wyNear = LOS_SCREEN_Y - ((yd - 5) - match.losYard);
    let col = Math.floor((yd - 1) / 5) % 2 === 0 ? cEven : cOdd;
    let isEz = false;
    if (yd > 100) { col = homeTeam.endzoneColor || defTeam.color1; isEz = true; if (yd === 105) ezCenterY = (wyFar + wyNear) * 0.5; }
    else if (yd <= 0) { col = offTeam.color1; isEz = true; }
    drawQuad(0, wyFar, FIELD_W, wyNear, col);
    if (cleanTurfPat && !isEz) {
      ctx.save();
      ctx.globalAlpha = isNight3D ? 0.28 : 0.24;
      drawQuad(0, wyFar, FIELD_W, wyNear, cleanTurfPat);
      ctx.restore();
    }
  }
  // ナイター照明・太陽光の大気シェーディング（パース上のフィールド全体へ自然に馴染ませる）
  ctx.save();
  const lightGrad = ctx.createRadialGradient(w * 0.5, hy + (h - hy) * 0.35, 10, w * 0.5, hy + (h - hy) * 0.45, w * 0.78);
  if (isNight3D) {
    lightGrad.addColorStop(0, 'rgba(254, 249, 195, 0.14)');
    lightGrad.addColorStop(0.65, 'rgba(15, 23, 42, 0.06)');
    lightGrad.addColorStop(1, 'rgba(5, 10, 22, 0.36)');
  } else {
    lightGrad.addColorStop(0, 'rgba(255, 255, 240, 0.10)');
    lightGrad.addColorStop(0.7, 'rgba(255, 255, 255, 0)');
    lightGrad.addColorStop(1, 'rgba(0, 20, 10, 0.16)');
  }
  ctx.fillStyle = lightGrad;
  ctx.fillRect(0, hy, w, h - hy);
  ctx.restore();

  // 4. 50ヤード中央ロゴ透かし（パース縮小）
  const wy50 = LOS_SCREEN_Y - (50 - match.losYard);
  const p50 = project(FIELD_W / 2, wy50, 0);
  if (p50 && p50.y > hy + 8 && p50.y < h - 8) {
    const logoImg = getMidfieldLogoImage(homeTeam);
    const lW = p50.scale * 9.8, lH = lW * (camera.mode === 'ground' ? 0.34 : 0.56);
    ctx.save();
    ctx.globalAlpha = 0.34;
    if (logoImg && logoImg.complete && logoImg.naturalWidth > 0) {
      ctx.drawImage(logoImg, p50.x - lW / 2, p50.y - lH / 2, lW, lH);
    }
    if (isPlayoffGameNow()) {
      const poM = getPlayoffRoundMeta();
      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = Math.max(1.8, p50.scale * 0.22);
      ctx.beginPath();
      ctx.ellipse(p50.x, p50.y, lW * 0.62, lH * 0.62, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.font = `900 ${Math.max(8, Math.round(p50.scale * 0.95))}px sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(poM.roundKey === 'sb' ? '🏆 WORLD BOWL' : '🏆 PLAYOFFS', p50.x, p50.y + lH * 0.72);
    }
    ctx.restore();
  }
  // エンドゾーン両端のチームヘルメット装飾（3D投影）
  if (ezCenterY !== null) {
    const pEzL = project(9.5, ezCenterY, 0), pEzR = project(FIELD_W - 9.5, ezCenterY, 0);
    const hImgR = getHelmetImage(homeTeam, 'right'), hImgL = getHelmetImage(homeTeam, 'left');
    ctx.save(); ctx.globalAlpha = 0.72;
    if (pEzL && hImgR.complete && hImgR.naturalWidth > 0) {
      const hs = pEzL.scale * 5.2;
      ctx.drawImage(hImgR, pEzL.x - hs / 2, pEzL.y - hs * 0.35, hs, hs * 0.7);
    }
    if (pEzR && hImgL.complete && hImgL.naturalWidth > 0) {
      const hs = pEzR.scale * 5.2;
      ctx.drawImage(hImgL, pEzR.x - hs / 2, pEzR.y - hs * 0.35, hs, hs * 0.7);
    }
    if (isPlayoffGameNow()) {
      const pEzMid = project(FIELD_W / 2, ezCenterY, 0);
      if (pEzMid && pEzMid.y > hy) {
        ctx.globalAlpha = 0.78;
        ctx.fillStyle = '#fde047';
        ctx.font = `900 ${Math.max(9, Math.round(pEzMid.scale * 1.45))}px sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(getPlayoffRoundMeta().shortTitle || 'PLAYOFFS', pEzMid.x, pEzMid.y);
      }
    }
    ctx.restore();
  }

  // 5. 積雪・水たまり・荒れた芝パッチ（3D投影）
  surfacePatches.forEach(pt => {
    const qp = project(pt.x, pt.y, 0);
    if (!qp || qp.y < hy) return;
    ctx.save();
    if (weather.type === 'blizzard' || weather.type === 'light_snow') ctx.fillStyle = 'rgba(241,245,249,0.34)';
    else if (weather.type === 'heavy_rain' || weather.type === 'light_rain' || weather.type === 'storm') ctx.fillStyle = 'rgba(125,211,252,0.24)';
    else ctx.fillStyle = 'rgba(120,72,32,0.28)';
    ctx.beginPath();
    ctx.ellipse(qp.x, qp.y, pt.rx * qp.scale, pt.ry * qp.scale * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // 6. サイドライン白線・ヤード線・数字・ハッシュマーク ＆ 外周ベンチ・チェーンクルー
  const pSL1 = project(0, wyMin, 0), pSL2 = project(0, wyMax, 0);
  const pSR1 = project(FIELD_W, wyMin, 0), pSR2 = project(FIELD_W, wyMax, 0);
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2.6;
  if (pSL1 && pSL2) { ctx.beginPath(); ctx.moveTo(pSL1.x, pSL1.y); ctx.lineTo(pSL2.x, pSL2.y); ctx.stroke(); }
  if (pSR1 && pSR2) { ctx.beginPath(); ctx.moveTo(pSR1.x, pSR1.y); ctx.lineTo(pSR2.x, pSR2.y); ctx.stroke(); }

  // v66: サイドライン装飾レイヤー（コーチ陣・控え選手・審判/ラインズマン＆チェーンクルー・チアリーダー）
  // ※純粋な背景装飾であり、OOB判定・当たり判定・カメラ/スクロールには一切干渉しない
  const isSafePt = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.scale) && p.y > hy + 3 && p.y < h + 18 && p.x > -40 && p.x < w + 40;
  const cheerEnergy = (Math.abs((match.momentum && match.momentum.user) || 0) >= 2 || playFinished) ? 1.8 : 1.0;

  const drawSidelineStaffAndBench = (isLeft, tCol1, tCol2) => {
    const sideSign = isLeft ? -1 : 1;
    const wallX  = isLeft ? -5.8 : (FIELD_W + 5.8);
    const benchX = isLeft ? -3.4 : (FIELD_W + 3.4);
    const coachX = isLeft ? -2.0 : (FIELD_W + 2.0);
    ctx.save();

    // 0. チームカラーLEDリボン壁（LOSの-45YD奥〜+14YD手前まで3D台形で繋ぎ、サイドスタンド画像とフィールドを自然に融合）
    const wyWallFar = Math.max(wyMin + 2, LOS_SCREEN_Y - 46);
    const wyWallNear = Math.min(wyMax - 1, LOS_SCREEN_Y + 14);
    const wFB = project(wallX, wyWallFar, 0), wFT = project(wallX, wyWallFar, 1.85);
    const wNB = project(wallX, wyWallNear, 0), wNT = project(wallX, wyWallNear, 1.85);
    if (wFB && wFT && wNB && wNT && Number.isFinite(wFB.x) && Number.isFinite(wNB.x)) {
      ctx.fillStyle = tCol1;
      ctx.globalAlpha = 0.88;
      ctx.beginPath();
      ctx.moveTo(wFB.x, wFB.y); ctx.lineTo(wFT.x, wFT.y);
      ctx.lineTo(wNT.x, wNT.y); ctx.lineTo(wNB.x, wNB.y);
      ctx.closePath(); ctx.fill();
      // v79: サイドスタンドLEDリボンボード（スクロール電光ティッカー＆ビッグイベント時フラッシュ）
      const jbFlashOn = !!(match.jumbotronFlash && match.jumbotronFlash.until > Date.now());
      const ribFlash = jbFlashOn ? (0.55 + 0.45 * Math.abs(Math.sin((ambientTime || 0) * 14.0))) : 0.95;
      const ribCol = jbFlashOn ? ((Math.floor((ambientTime || 0) * 8) % 2 === 0) ? '#facc15' : tCol2) : tCol2;
      ctx.globalAlpha = ribFlash;
      ctx.strokeStyle = ribCol;
      ctx.lineWidth = Math.max(2.0, Math.min(4.4, (wNB.scale || 10) * 0.18));
      ctx.beginPath(); ctx.moveTo(wFT.x, wFT.y); ctx.lineTo(wNT.x, wNT.y); ctx.stroke();
      // スクロールするLEDドット／スポンサーティッカー帯
      const spList = (homeTeam && Array.isArray(homeTeam.sponsorContracts) && homeTeam.sponsorContracts.length > 0 && typeof SPONSOR_COMPANIES !== 'undefined')
        ? SPONSOR_COMPANIES.find(sc => sc.id === homeTeam.sponsorContracts[0].sponsorId)
        : null;
      const ribMsg = jbFlashOn
        ? (match.jumbotronFlash.text || 'BIG PLAY!!')
        : (match.possession === 'opp'
          ? `DEFENSE!! • MAKE NOISE • ${homeTeam.abbr}`
          : (spList ? `PRESENTED BY ${spList.name.toUpperCase()} • GO ${homeTeam.abbr}!` : `GO ${homeTeam.abbr}! • PLAYMAKER BOWL`));
      const dxR = wNT.x - wFT.x, dyR = wNT.y - wFT.y;
      const segLen = Math.hypot(dxR, dyR);
      if (segLen >= 42) {
        const angR = Math.atan2(dyR, dxR);
        const scrollFrac = ((ambientTime || 0) * 0.18) % 1.0;
        const tPos = isLeft ? (0.18 + scrollFrac * 0.62) : (0.80 - scrollFrac * 0.62);
        const txR = wFT.x + dxR * tPos;
        const tyR = wFT.y + dyR * tPos + Math.max(3, (wNB.scale || 10) * 0.30);
        if (Number.isFinite(txR) && Number.isFinite(tyR)) {
          ctx.save();
          ctx.translate(txR, tyR);
          ctx.rotate(isLeft ? angR : (angR + Math.PI));
          ctx.font = `900 ${Math.max(6, Math.min(9.5, Math.round((wNB.scale || 10) * 0.42)))}px sans-serif`;
          ctx.fillStyle = jbFlashOn ? '#fef08a' : '#e2e8f0';
          ctx.globalAlpha = 0.88;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(ribMsg, 0, 0);
          ctx.restore();
        }
      }
      ctx.globalAlpha = 1.0;
    }

    // 1. チームベンチ＆控え選手群（奥側-30YD〜手前+8YDまで展開して通常視点でも視界に入るように配置）
    const bFar = project(benchX, Math.max(wyMin + 4, LOS_SCREEN_Y - 30), 0);
    const bNear = project(benchX, Math.min(wyMax - 2, LOS_SCREEN_Y + 8), 0);
    if (isSafePt(bFar) && isSafePt(bNear)) {
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.72)';
      ctx.lineWidth = Math.max(1.8, bNear.scale * 0.25);
      ctx.beginPath(); ctx.moveTo(bFar.x, bFar.y); ctx.lineTo(bNear.x, bNear.y); ctx.stroke();
    }
    for (let k = 0; k < 10; k++) {
      const wyB = (LOS_SCREEN_Y - 28) + (k / 9) * 34;
      const pb = project(benchX + sideSign * 0.60, wyB, 0);
      if (!isSafePt(pb)) continue;
      const rB = Math.max(1.6, pb.scale * 0.34);
      ctx.fillStyle = tCol1;
      ctx.fillRect(pb.x - rB * 0.78, pb.y - rB * 2.15, rB * 1.56, rB * 1.85);
      ctx.fillStyle = tCol2;
      ctx.fillRect(pb.x - rB * 0.78, pb.y - rB * 2.15, rB * 1.56, rB * 0.35);
      ctx.fillStyle = tCol2;
      ctx.beginPath(); ctx.arc(pb.x, pb.y - rB * 2.55, rB * 0.56, 0, Math.PI * 2); ctx.fill();
    }

    // 2. メディカルブルーテント（奥側サイドラインの名物設備）
    const tentB = project(benchX + sideSign * 1.1, LOS_SCREEN_Y - 24, 0);
    const tentT = project(benchX + sideSign * 1.1, LOS_SCREEN_Y - 24, 2.7);
    if (isSafePt(tentB) && isSafePt(tentT)) {
      const tw = Math.max(8, tentB.scale * 2.1);
      const th = Math.max(6, tentB.y - tentT.y);
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(tentB.x - tw * 0.5, tentB.y - th, tw, th);
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(tentB.x - tw * 0.56, tentB.y - th);
      ctx.lineTo(tentB.x, tentB.y - th - th * 0.35);
      ctx.lineTo(tentB.x + tw * 0.56, tentB.y - th);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(tentB.x - tw * 0.08, tentB.y - th * 0.72, tw * 0.16, th * 0.42);
      ctx.fillRect(tentB.x - tw * 0.22, tentB.y - th * 0.58, tw * 0.44, th * 0.14);
    }

    // 3. ヘッドコーチ＆アシスタントコーチ陣（LOS付近＋奥側スタッフ）
    const hcOffsets = [-15.5, -2.5, 2.2];
    hcOffsets.forEach((dyC, ci) => {
      const pc = project(coachX, LOS_SCREEN_Y + dyC, 0);
      if (!isSafePt(pc)) return;
      const rc = Math.max(1.9, pc.scale * 0.38);
      const wave = ci === 1 ? Math.sin(ambientTime * 4.2) * rc * 0.25 : 0;
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(pc.x - rc * 0.52, pc.y - rc * 0.95, rc * 1.04, rc * 0.95);
      ctx.fillStyle = ci === 1 ? tCol1 : '#334155';
      ctx.fillRect(pc.x - rc * 0.75, pc.y - rc * 2.35, rc * 1.5, rc * 1.45);
      ctx.fillStyle = '#fde68a';
      ctx.beginPath(); ctx.arc(pc.x, pc.y - rc * 2.75, rc * 0.50, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = tCol1;
      ctx.fillRect(pc.x - rc * 0.55, pc.y - rc * 3.22, rc * 1.1, rc * 0.30);
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = Math.max(1.0, rc * 0.16);
      ctx.beginPath(); ctx.arc(pc.x, pc.y - rc * 2.75, rc * 0.58, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(pc.x - sideSign * rc * 0.85, pc.y - rc * 1.85 + wave, rc * 0.62, rc * 0.78);
    });

    // 4. サイドラインTVカメラマン（奥側-34YD＆-11YDに配置、赤い録画ランプ付き）
    [-34, -11].forEach((dyCam) => {
      const pcam = project(isLeft ? -2.4 : (FIELD_W + 2.4), LOS_SCREEN_Y + dyCam, 0);
      if (!isSafePt(pcam)) return;
      const rcm = Math.max(1.6, pcam.scale * 0.32);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(pcam.x - rcm * 0.6, pcam.y - rcm * 1.8, rcm * 1.2, rcm * 1.8);
      ctx.fillStyle = '#334155';
      ctx.fillRect(pcam.x - sideSign * rcm * 1.1, pcam.y - rcm * 2.1, rcm * 1.5, rcm * 0.75);
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.arc(pcam.x - sideSign * rcm * 0.9, pcam.y - rcm * 1.9, Math.max(1.2, rcm * 0.22), 0, Math.PI * 2); ctx.fill();
    });

    // 5. チアリーダー隊（奥側-40YD〜手前+12YDまで広範囲配置、ポンポン応援アニメーション）
    const cheerYs = [
      LOS_SCREEN_Y - 40, LOS_SCREEN_Y - 37, LOS_SCREEN_Y - 32,
      LOS_SCREEN_Y - 19, LOS_SCREEN_Y - 16.5, LOS_SCREEN_Y + 9.5, LOS_SCREEN_Y + 12.0
    ];
    cheerYs.forEach((wyCh, idx) => {
      const pch = project(isLeft ? -2.6 : (FIELD_W + 2.6), wyCh, 0);
      if (!isSafePt(pch)) return;
      const rch = Math.max(1.6, pch.scale * 0.35);
      const bob = Math.abs(Math.sin(ambientTime * (5.2 * cheerEnergy) + idx * 1.4)) * rch * (0.45 * cheerEnergy);
      const armLift = Math.sin(ambientTime * (6.5 * cheerEnergy) + idx) * rch * 0.55;
      ctx.fillStyle = tCol1;
      ctx.beginPath();
      ctx.moveTo(pch.x, pch.y - rch * 2.2 - bob);
      ctx.lineTo(pch.x - rch * 0.75, pch.y - rch * 0.65 - bob);
      ctx.lineTo(pch.x + rch * 0.75, pch.y - rch * 0.65 - bob);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fde68a';
      ctx.beginPath(); ctx.arc(pch.x, pch.y - rch * 2.55 - bob, rch * 0.44, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = (idx % 2 === 0) ? tCol2 : '#facc15';
      ctx.beginPath();
      ctx.arc(pch.x - rch * 0.95, pch.y - rch * 2.15 - bob - armLift, rch * 0.42, 0, Math.PI * 2);
      ctx.arc(pch.x + rch * 0.95, pch.y - rch * 2.15 - bob + armLift, rch * 0.42, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  };

  drawSidelineStaffAndBench(true, offTeam.color1 || '#2563eb', offTeam.color2 || '#f8fafc');
  drawSidelineStaffAndBench(false, defTeam.color1 || '#dc2626', defTeam.color2 || '#facc15');

  const drawStripedOfficial = (wxO, wyO) => {
    const po = project(wxO, wyO, 0);
    if (!isSafePt(po)) return;
    const ro = Math.max(2.0, po.scale * 0.36);
    ctx.save();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(po.x - ro * 0.48, po.y - ro * 0.95, ro * 0.96, ro * 0.95);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(po.x - ro * 0.68, po.y - ro * 2.25, ro * 1.36, ro * 1.35);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(po.x - ro * 0.46, po.y - ro * 2.25, ro * 0.24, ro * 1.35);
    ctx.fillRect(po.x + ro * 0.22, po.y - ro * 2.25, ro * 0.24, ro * 1.35);
    ctx.fillStyle = '#fde68a';
    ctx.beginPath(); ctx.arc(po.x, po.y - ro * 2.65, ro * 0.46, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(po.x - ro * 0.50, po.y - ro * 3.12, ro * 1.0, ro * 0.28);
    ctx.restore();
  };
  drawStripedOfficial(-1.55, LOS_SCREEN_Y);
  drawStripedOfficial(FIELD_W + 1.95, LOS_SCREEN_Y + 0.3);

  const ccLosB = project(FIELD_W + 1.5, LOS_SCREEN_Y, 0);
  const ccLosT = project(FIELD_W + 1.5, LOS_SCREEN_Y, 2.3);
  const ccFdB  = project(FIELD_W + 1.5, LOS_SCREEN_Y - match.toGo, 0);
  const ccFdT  = project(FIELD_W + 1.5, LOS_SCREEN_Y - match.toGo, 2.3);
  if (isSafePt(ccLosB) && isSafePt(ccLosT)) {
    ctx.save();
    ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = Math.max(1.4, ccLosB.scale * 0.14);
    ctx.beginPath(); ctx.moveTo(ccLosB.x, ccLosB.y); ctx.lineTo(ccLosT.x, ccLosT.y); ctx.stroke();
    const boxSz = Math.max(4, ccLosB.scale * 0.58);
    ctx.fillStyle = '#f97316'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1;
    ctx.fillRect(ccLosT.x - boxSz * 0.5, ccLosT.y - boxSz * 0.5, boxSz, boxSz);
    ctx.strokeRect(ccLosT.x - boxSz * 0.5, ccLosT.y - boxSz * 0.5, boxSz, boxSz);
    if (isSafePt(ccFdB) && isSafePt(ccFdT)) {
      ctx.strokeStyle = '#facc15'; ctx.lineWidth = 1.2; ctx.setLineDash([3, 2]);
      ctx.beginPath(); ctx.moveTo(ccLosB.x, ccLosB.y); ctx.lineTo(ccFdB.x, ccFdB.y); ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = '#f97316'; ctx.lineWidth = Math.max(1.5, ccFdB.scale * 0.15);
      ctx.beginPath(); ctx.moveTo(ccFdB.x, ccFdB.y); ctx.lineTo(ccFdT.x, ccFdT.y); ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.beginPath(); ctx.arc(ccFdT.x, ccFdT.y, Math.max(2.4, ccFdB.scale * 0.32), 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  for (let yd = Math.max(0, startYd); yd <= Math.min(100, endYd); yd += 5) {
    const wy = LOS_SCREEN_Y - (yd - match.losYard);
    const pl = project(0, wy, 0), pr = project(FIELD_W, wy, 0);
    if (!pl || !pr) continue;
    ctx.strokeStyle = (yd === 0 || yd === 100) ? '#ffffff' : (yd % 10 === 0 ? 'rgba(255,255,255,0.72)' : 'rgba(255,255,255,0.34)');
    ctx.lineWidth = (yd === 0 || yd === 100) ? 2.6 : (yd % 10 === 0 ? 1.5 : 1.0);
    ctx.beginPath(); ctx.moveTo(pl.x, pl.y); ctx.lineTo(pr.x, pr.y); ctx.stroke();

    // 10ヤード数字
    if (yd % 10 === 0 && yd > 0 && yd < 100) {
      const num = yd > 50 ? 100 - yd : yd;
      const pNL = project(6, wy, 0), pNR = project(FIELD_W - 6, wy, 0);
      if (pNL && pNR && pNL.scale > 2.2) {
        ctx.fillStyle = 'rgba(255,255,255,0.42)';
        ctx.font = `900 ${Math.max(8, Math.round(pNL.scale * 1.55))}px sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(num, pNL.x, pNL.y);
        ctx.fillText(num, pNR.x, pNR.y);
      }
    }
    // ハッシュマーク
    const ph1 = project(FIELD_W * 0.37, wy, 0), ph2 = project(FIELD_W * 0.395, wy, 0);
    const ph3 = project(FIELD_W * 0.605, wy, 0), ph4 = project(FIELD_W * 0.63, wy, 0);
    if (ph1 && ph2 && ph3 && ph4) {
      ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(ph1.x, ph1.y); ctx.lineTo(ph2.x, ph2.y);
      ctx.moveTo(ph3.x, ph3.y); ctx.lineTo(ph4.x, ph4.y);
      ctx.stroke();
    }
  }

  // 7. v70: 敵陣エンドゾーン奥の3D保護パッド壁・LEDリボン・巨大ジャンボトロン・入場トンネル・パイロン・立体Y字ゴールポスト
  const wyGoal = LOS_SCREEN_Y - (110 - match.losYard);
  const wyGoalLine = LOS_SCREEN_Y - (100 - match.losYard);
  const wyBackWall = wyGoal - 2.6;
  const hCol1 = homeTeam.color1 || '#1d4ed8';
  const hCol2 = homeTeam.color2 || '#facc15';

  // 7a. エンドゾーン後端の3D保護パッド壁 ＋ 光るLEDリボン帯
  const bwLB = project(-4.0, wyBackWall, 0), bwLT = project(-4.0, wyBackWall, 2.2);
  const bwRB = project(FIELD_W + 4.0, wyBackWall, 0), bwRT = project(FIELD_W + 4.0, wyBackWall, 2.2);
  if (bwLB && bwLT && bwRB && bwRT && Number.isFinite(bwLB.x) && Number.isFinite(bwRB.x) && bwLB.y > hy - 6) {
    ctx.save();
    ctx.fillStyle = hCol1;
    ctx.globalAlpha = 0.94;
    ctx.beginPath();
    ctx.moveTo(bwLB.x, bwLB.y); ctx.lineTo(bwLT.x, bwLT.y);
    ctx.lineTo(bwRT.x, bwRT.y); ctx.lineTo(bwRB.x, bwRB.y);
    ctx.closePath(); ctx.fill();
    // LED発光リボン帯（上部ライン）
    const ledPulse = 0.72 + 0.28 * Math.sin(ambientTime * 4.5);
    ctx.strokeStyle = hCol2;
    ctx.globalAlpha = ledPulse;
    ctx.lineWidth = Math.max(1.8, Math.min(4.2, (bwLB.scale || 8) * 0.22));
    ctx.beginPath(); ctx.moveTo(bwLT.x, bwLT.y); ctx.lineTo(bwRT.x, bwRT.y); ctx.stroke();
    // 左右コーナーの選手入場トンネルアーチ
    [7.5, FIELD_W - 7.5].forEach((tx) => {
      const tunB = project(tx, wyBackWall, 0);
      const tunT = project(tx, wyBackWall, 2.5);
      if (!tunB || !tunT || !Number.isFinite(tunB.x) || tunB.y < hy) return;
      const tw = Math.max(6, tunB.scale * 2.4);
      const th = Math.max(5, tunB.y - tunT.y);
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = '#020617';
      ctx.fillRect(tunB.x - tw * 0.5, tunB.y - th, tw, th);
      ctx.strokeStyle = hCol2; ctx.lineWidth = 1.2;
      ctx.strokeRect(tunB.x - tw * 0.5, tunB.y - th, tw, th);
    });
    // エンドゾーン裏のTVカメラマン（2名）
    [16.0, FIELD_W - 16.0].forEach((cxEz) => {
      const pCam = project(cxEz, wyGoal - 1.2, 0);
      if (!isSafePt(pCam)) return;
      const rc = Math.max(1.5, pCam.scale * 0.28);
      ctx.globalAlpha = 1.0;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(pCam.x - rc * 0.55, pCam.y - rc * 1.7, rc * 1.1, rc * 1.7);
      ctx.fillStyle = '#475569';
      ctx.fillRect(pCam.x - rc * 0.7, pCam.y - rc * 2.0, rc * 1.4, rc * 0.65);
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.arc(pCam.x, pCam.y - rc * 1.75, Math.max(1.1, rc * 0.22), 0, Math.PI * 2); ctx.fill();
    });
    ctx.restore();
  }

  // 7b. ゴールポスト背後の巨大ジャンボトロン（スタジアム大型ビジョン・試合状況リアルタイム連動）
  const jbBL = project(FIELD_W * 0.5 - 12.5, wyBackWall - 1.5, 5.4);
  const jbBR = project(FIELD_W * 0.5 + 12.5, wyBackWall - 1.5, 5.4);
  const jbTL = project(FIELD_W * 0.5 - 12.5, wyBackWall - 1.5, 13.8);
  const jbTR = project(FIELD_W * 0.5 + 12.5, wyBackWall - 1.5, 13.8);
  if (jbBL && jbBR && jbTL && jbTR && Number.isFinite(jbBL.x) && Number.isFinite(jbBR.x) && (jbBR.x - jbBL.x) >= 34 && jbBL.y > hy - 35) {
    const jx = jbTL.x, jy = jbTL.y;
    const jw = jbTR.x - jbTL.x, jh = Math.max(16, jbBL.y - jbTL.y);
    const uTNow = getTeam(appState.userTeamId), oTNow = getTeam(appState.oppTeamId);
    // v74: ジャンボトロン動的盛り上げメッセージ（イベント直後優先・守備煽り・終盤クラッチ・時期別ローテ）
    const nowMsJb = Date.now();
    let jbStatus = 'GAME DAY';
    let jbGlow = hCol2 || '#facc15';
    let jbBlink = false;
    const isSbJb = !!(match.seasonContext && match.seasonContext.roundKey === 'sb');
    const isPoJb = !!(match.seasonContext && match.seasonContext.type === 'playoff');
    const wkNumJb = (match.seasonContext && match.seasonContext.type === 'regular') ? Number(match.seasonContext.week || 0) : 0;
    const rotIdxJb = Math.floor((ambientTime || 0) / 3.4);
    const uMomJb = (match.momentum && match.momentum.user) || 0;
    const isCloseQ4Jb = (match.quarter === 4 && Math.abs(match.userScore - match.oppScore) <= 8);

    if (match.jumbotronFlash && match.jumbotronFlash.until > nowMsJb) {
      jbStatus = match.jumbotronFlash.text;
      jbGlow = match.jumbotronFlash.color || '#facc15';
      jbBlink = true;
    } else if (match.otState) {
      jbStatus = (rotIdxJb % 2 === 0) ? 'OVERTIME!!' : 'WIN OR GO HOME!';
      jbGlow = '#facc15'; jbBlink = true;
    } else if (playFinished && match.losYard >= 100) {
      jbStatus = 'TOUCHDOWN!!'; jbGlow = '#4ade80'; jbBlink = true;
    } else if (match.possession === 'opp' && (match.down >= 3 || match.losYard >= 78)) {
      const liveDb = Math.min(124, Math.round(108 + (match.down === 4 ? 7 : 4) + (match.losYard >= 80 ? 4 : 0) + Math.sin((ambientTime || 0) * 4.2) * 3.5));
      const defHype = [`LOUDER!! ${liveDb} dB`, 'STOP THEM HERE!', 'FALSE START ALERT!', 'MAKE SOME NOISE!', 'D-FENCE!!'];
      jbStatus = defHype[rotIdxJb % defHype.length];
      jbGlow = '#fb923c'; jbBlink = (match.down === 4 || match.losYard >= 85);
    } else if (match.quarter === 4 && match.clockSec <= 120) {
      const clHype = ['2-MINUTE WARNING', 'CLUTCH TIME!', isPoJb ? 'WIN OR GO HOME!' : 'EVERY PLAY COUNTS'];
      jbStatus = clHype[rotIdxJb % clHype.length];
      jbGlow = '#facc15'; jbBlink = true;
    } else if (match.possession === 'user' && match.losYard >= 80) {
      const rzHype = ['RED ZONE!', 'GO FOR SIX!', uMomJb >= 2 ? 'UNSTOPPABLE!' : 'SCORE NOW!'];
      jbStatus = rzHype[rotIdxJb % rzHype.length];
      jbGlow = '#ef4444'; jbBlink = true;
    } else if (match.down === 4) {
      jbStatus = '4TH DOWN — DO OR DIE!'; jbGlow = '#f97316'; jbBlink = true;
    } else if (match.down === 3) {
      jbStatus = isCloseQ4Jb ? 'CLUTCH 3RD DOWN!' : '3RD DOWN!'; jbGlow = '#38bdf8';
    } else if (uMomJb >= 3) {
      jbStatus = 'MOMENTUM +MAX!'; jbGlow = '#4ade80'; jbBlink = true;
    } else if (isSbJb) {
      const sbRot = ['CHAMPIONSHIP BOWL', 'WORLD TITLE GAME', 'NEUTRAL SITE'];
      jbStatus = sbRot[rotIdxJb % sbRot.length]; jbGlow = '#facc15';
    } else if (isPoJb) {
      const poRot = ['PLAYOFF FOOTBALL', 'ROAD TO THE BOWL', 'DO OR DIE'];
      jbStatus = poRot[rotIdxJb % poRot.length]; jbGlow = '#38bdf8';
    } else if (wkNumJb >= 15) {
      const stRot = ['PLAYOFF RACE!', 'STRETCH RUN!', 'CLUTCH DECEMBER'];
      jbStatus = stRot[rotIdxJb % stRot.length]; jbGlow = '#fbbf24';
    } else {
      const regRot = ['GAME DAY', `LET'S GO ${homeTeam.abbr}!`, 'HOME TURF'];
      jbStatus = regRot[rotIdxJb % regRot.length]; jbGlow = hCol2 || '#facc15';
    }

    ctx.save();
    // 支柱2本
    const pSupL = project(FIELD_W * 0.5 - 8.0, wyBackWall - 1.5, 2.0);
    const pSupR = project(FIELD_W * 0.5 + 8.0, wyBackWall - 1.5, 2.0);
    ctx.strokeStyle = '#334155'; ctx.lineWidth = Math.max(2, jw * 0.03);
    if (pSupL && Number.isFinite(pSupL.x)) { ctx.beginPath(); ctx.moveTo(jx + jw * 0.2, jbBL.y); ctx.lineTo(pSupL.x, pSupL.y); ctx.stroke(); }
    if (pSupR && Number.isFinite(pSupR.x)) { ctx.beginPath(); ctx.moveTo(jx + jw * 0.8, jbBL.y); ctx.lineTo(pSupR.x, pSupR.y); ctx.stroke(); }
    // 外枠＆LEDスクリーン本体
    ctx.fillStyle = '#020617';
    ctx.fillRect(jx - 2, jy - 2, jw + 4, jh + 4);
    ctx.strokeStyle = jbGlow; ctx.lineWidth = 1.6;
    ctx.strokeRect(jx - 1, jy - 1, jw + 2, jh + 2);
    // 左右チームカラー帯
    ctx.fillStyle = (uTNow && uTNow.color1) || '#2563eb';
    ctx.fillRect(jx, jy, jw * 0.24, jh * 0.52);
    ctx.fillStyle = (oTNow && oTNow.color1) || '#dc2626';
    ctx.fillRect(jx + jw * 0.76, jy, jw * 0.24, jh * 0.52);
    // スコア＆状況テロップ
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const scFont = Math.max(7, Math.min(14, Math.round(jh * 0.36)));
    ctx.font = `900 ${scFont}px sans-serif`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${uTNow ? uTNow.abbr : 'USR'} ${match.userScore} - ${match.oppScore} ${oTNow ? oTNow.abbr : 'CPU'}`, jx + jw * 0.5, jy + jh * 0.28);
    // 下段発光テロップ帯
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.fillRect(jx + 1, jy + jh * 0.55, jw - 2, jh * 0.43);
    ctx.font = `900 ${Math.max(6, Math.min(11, Math.round(jh * 0.28)))}px sans-serif`;
    ctx.globalAlpha = jbBlink ? (0.68 + 0.32 * Math.abs(Math.sin((ambientTime || 0) * 6.0))) : 1.0;
    ctx.fillStyle = jbGlow;
    ctx.fillText(jbStatus, jx + jw * 0.5, jy + jh * 0.77);
    ctx.globalAlpha = 1.0;
    ctx.restore();
  }

  // 7b-2. v79: エンドゾーン左右コーナーのサブ電光ビジョン（2基：左=騒音dBメーター/直近ビッグプレー、右=ダウン＆TO残数）
  const liveNoiseDb = Math.min(126, Math.round(98 + ((match.possession === 'opp' && match.down >= 3) ? 14 : 4) + (match.losYard >= 80 ? 5 : 0) + (match.jumbotronFlash && match.jumbotronFlash.until > Date.now() ? 9 : 0) + Math.sin((ambientTime || 0) * 5.0) * 3.2));
  const drawSubVision = (wxCenter, isLeftSub) => {
    const sBL = project(wxCenter - 4.4, wyBackWall - 1.2, 3.6);
    const sBR = project(wxCenter + 4.4, wyBackWall - 1.2, 3.6);
    const sTL = project(wxCenter - 4.4, wyBackWall - 1.2, 8.0);
    const sTR = project(wxCenter + 4.4, wyBackWall - 1.2, 8.0);
    if (!sBL || !sBR || !sTL || !sTR || !Number.isFinite(sBL.x) || !Number.isFinite(sBR.x) || (sBR.x - sBL.x) < 20 || sBL.y <= hy - 25) return;
    const sx = sTL.x, sy = sTL.y, sw = sTR.x - sTL.x, sh = Math.max(12, sBL.y - sTL.y);
    ctx.save();
    ctx.fillStyle = '#020617';
    ctx.fillRect(sx - 1, sy - 1, sw + 2, sh + 2);
    ctx.strokeStyle = isLeftSub ? '#38bdf8' : '#facc15';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(sx, sy, sw, sh);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const sf = Math.max(5.5, Math.min(9.5, Math.round(sh * 0.30)));
    ctx.font = `900 ${sf}px sans-serif`;
    if (isLeftSub) {
      ctx.fillStyle = liveNoiseDb >= 112 ? '#f87171' : '#38bdf8';
      ctx.fillText(`🔊 ${liveNoiseDb} dB`, sx + sw * 0.5, sy + sh * 0.32);
      // 波形バー5本
      for (let bi = 0; bi < 5; bi++) {
        const bw = (sw * 0.72) / 5;
        const bh = Math.max(2, sh * (0.14 + 0.26 * Math.abs(Math.sin((ambientTime || 0) * 6.5 + bi * 1.1))));
        ctx.fillStyle = bi >= 3 && liveNoiseDb >= 112 ? '#ef4444' : '#38bdf8';
        ctx.fillRect(sx + sw * 0.14 + bi * bw + 1, sy + sh * 0.88 - bh, Math.max(1.5, bw - 2), bh);
      }
    } else {
      const ordS = ['','1ST','2ND','3RD','4TH'][match.down] || '1ST';
      const tgS = (match.losYard + match.toGo >= 100) ? 'GOAL' : match.toGo;
      ctx.fillStyle = '#fde047';
      ctx.fillText(`${ordS} & ${tgS}`, sx + sw * 0.5, sy + sh * 0.34);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = `800 ${Math.max(5, sf - 1)}px sans-serif`;
      ctx.fillText(`TO ${match.userTimeouts || 0} - ${match.oppTimeouts || 0}`, sx + sw * 0.5, sy + sh * 0.72);
    }
    ctx.restore();
  };
  drawSubVision(7.5, true);
  drawSubVision(FIELD_W - 7.5, false);

  // 7c. エンドゾーン四隅のオレンジパイロン（4本）
  [[0.2, wyGoalLine], [FIELD_W - 0.2, wyGoalLine], [0.2, wyGoal], [FIELD_W - 0.2, wyGoal]].forEach(([pxPy, pyPy]) => {
    const pPyB = project(pxPy, pyPy, 0), pPyT = project(pxPy, pyPy, 0.85);
    if (!isSafePt(pPyB) || !pPyT || !Number.isFinite(pPyT.y)) return;
    ctx.save();
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = Math.max(2.0, pPyB.scale * 0.22);
    ctx.beginPath(); ctx.moveTo(pPyB.x, pPyB.y); ctx.lineTo(pPyT.x, pPyT.y); ctx.stroke();
    ctx.restore();
  });

  // 7d. 敵陣エンドゾーン奥の立体Y字ゴールポスト（ホームカラー保護パッド＋風向・風速連動の赤い風見リボン）
  const gpBase = project(FIELD_W / 2, wyGoal, 0);
  const gpPadTop = project(FIELD_W / 2, wyGoal, 2.2);
  const gpCrossC = project(FIELD_W / 2, wyGoal, 3.3);
  const gpCrossL = project(FIELD_W / 2 - 3.1, wyGoal, 3.3);
  const gpCrossR = project(FIELD_W / 2 + 3.1, wyGoal, 3.3);
  const gpTopL = project(FIELD_W / 2 - 3.1, wyGoal, 11.2);
  const gpTopR = project(FIELD_W / 2 + 3.1, wyGoal, 11.2);
  if (gpBase && gpCrossC && gpCrossL && gpCrossR && gpTopL && gpTopR) {
    ctx.save();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = Math.max(1.8, gpBase.scale * 0.24);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(gpBase.x, gpBase.y); ctx.lineTo(gpCrossC.x, gpCrossC.y);
    ctx.moveTo(gpCrossL.x, gpCrossL.y); ctx.lineTo(gpCrossR.x, gpCrossR.y);
    ctx.moveTo(gpCrossL.x, gpCrossL.y); ctx.lineTo(gpTopL.x, gpTopL.y);
    ctx.moveTo(gpCrossR.x, gpCrossR.y); ctx.lineTo(gpTopR.x, gpTopR.y);
    ctx.stroke();
    // 支柱下部のチームカラー保護パッド
    if (gpPadTop && Number.isFinite(gpPadTop.y)) {
      const padW = Math.max(3.6, gpBase.scale * 0.56);
      const padH = Math.max(4, gpBase.y - gpPadTop.y);
      ctx.fillStyle = hCol1;
      ctx.fillRect(gpBase.x - padW * 0.5, gpPadTop.y, padW, padH);
      ctx.strokeStyle = hCol2; ctx.lineWidth = 1;
      ctx.strokeRect(gpBase.x - padW * 0.5, gpPadTop.y, padW, padH);
    }
    // 左右アップライト先端の赤い風見リボン（当日の風速・風向に連動して揺らめく）
    const wSpd = (weather && Number(weather.windSpeed)) || 2;
    const wDir = (weather && weather.windDir) || 'E';
    const windSign = (wDir === 'W' || wDir === 'NW' || wDir === 'SW') ? -1 : 1;
    const ribLen = Math.max(4, gpBase.scale * (0.45 + Math.min(1.1, wSpd * 0.08)));
    const ribFlut = Math.sin(ambientTime * (5.5 + wSpd * 0.7)) * Math.max(1.5, ribLen * 0.22);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = Math.max(1.5, gpBase.scale * 0.14);
    [gpTopL, gpTopR].forEach((tp) => {
      if (!tp || !Number.isFinite(tp.x) || !Number.isFinite(tp.y)) return;
      ctx.beginPath();
      ctx.moveTo(tp.x, tp.y);
      ctx.quadraticCurveTo(tp.x + windSign * ribLen * 0.55, tp.y + ribFlut, tp.x + windSign * ribLen, tp.y + ribFlut * 0.5 + 1.8);
      ctx.stroke();
    });
    ctx.restore();
  }

  // 8. LOS（青）＆ファーストダウン（黄）ライン
  const plosL = project(0, LOS_SCREEN_Y, 0), plosR = project(FIELD_W, LOS_SCREEN_Y, 0);
  if (plosL && plosR) {
    ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(plosL.x, plosL.y); ctx.lineTo(plosR.x, plosR.y); ctx.stroke();
  }
  const pfdL = project(0, LOS_SCREEN_Y - match.toGo, 0), pfdR = project(FIELD_W, LOS_SCREEN_Y - match.toGo, 0);
  if (pfdL && pfdR) {
    ctx.strokeStyle = '#facc15'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(pfdL.x, pfdL.y); ctx.lineTo(pfdR.x, pfdR.y); ctx.stroke();
  }

  // 8.5 v76: SNAP前の選択中作戦うっすら3Dプレビュー描画
  drawPreSnapPlayPreview(ctx, true, project, 1);

  // 9. プリスナップ演出オーバーレイ（シフト軌道・セット溜め・ジェットモーション・ゾーン受け渡し・C->QBスナップ軌道）
  if (preSnapState) {
    const qbNow = offense.find(p => p.id === 'QB');
    // 9a. フォーメーション・シフト軌道（複数選手の同時シフト線）
    if (preSnapState.shiftList && preSnapState.shiftList.length > 0 && (preSnapState.phase === 'shift' || preSnapState.phase === 'set_hold')) {
      preSnapState.shiftList.forEach(sh => {
        const p0 = project(sh.p.x, sh.p.y, 0.08);
        const p1 = project(sh.tx, sh.ty, 0.08);
        if (p0 && p1) {
          ctx.save();
          ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.2; ctx.setLineDash([4, 3]);
          ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath(); ctx.arc(p1.x, p1.y, 3.2, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
      });
    }
    // 9b. ジェット／オービット・モーション軌道＆守備のマン追従 vs ゾーン受け渡し表示
    if (preSnapState.motionWr && (preSnapState.phase === 'set_hold' || preSnapState.phase === 'motion' || preSnapState.phase === 'cadence')) {
      const mw = preSnapState.motionWr;
      const pM0 = project(mw.x, mw.y, 0.08);
      const pM1 = project(preSnapState.motionTargetX, mw.y, 0.08);
      if (pM0 && pM1) {
        ctx.save();
        ctx.strokeStyle = '#fb923c'; ctx.lineWidth = 2.8; ctx.setLineDash([5, 3]);
        ctx.beginPath(); ctx.moveTo(pM0.x, pM0.y); ctx.lineTo(pM1.x, pM1.y); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#fb923c';
        ctx.beginPath(); ctx.arc(pM1.x, pM1.y, 4.0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      if (preSnapState.phase === 'motion' && !preSnapState.motionDef && preSnapState.zoneDbs && preSnapState.zoneDbs.length >= 2) {
        const z0 = project(preSnapState.zoneDbs[0].x, preSnapState.zoneDbs[0].y, 0.12);
        const z1 = project(preSnapState.zoneDbs[1].x, preSnapState.zoneDbs[1].y, 0.12);
        if (z0 && z1) {
          ctx.save();
          ctx.strokeStyle = 'rgba(74, 222, 128, 0.78)'; ctx.lineWidth = 2.0; ctx.setLineDash([3, 3]);
          ctx.beginPath(); ctx.moveTo(z0.x, z0.y); ctx.lineTo(z1.x, z1.y); ctx.stroke();
          ctx.restore();
        }
      }
    }
    // 9c. QBオーディブル／ケイデンス「SET, HUT!」コール吹き出し
    if (qbNow && (preSnapState.phase === 'huddle_set' || preSnapState.phase === 'set_hold' || preSnapState.phase === 'cadence')) {
      const pQb = project(qbNow.x, qbNow.y, 2.3);
      if (pQb) {
        const callTxt = preSnapState.phase === 'cadence'
          ? '📣 SET... HUT!!'
          : (preSnapState.phase === 'set_hold' ? '🔒 SET (1.0s)' : '👉 CHECK! MIKE!');
        const callCol = preSnapState.phase === 'cadence' ? '#facc15' : '#7dd3fc';
        ctx.save();
        ctx.font = '900 10.5px sans-serif';
        const tw = ctx.measureText(callTxt).width;
        ctx.fillStyle = 'rgba(8, 13, 22, 0.88)';
        ctx.strokeStyle = callCol; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.roundRect(pQb.x - tw/2 - 6, pQb.y - 10, tw + 12, 18, 5); ctx.fill(); ctx.stroke();
        ctx.fillStyle = callCol; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(callTxt, pQb.x, pQb.y - 0.5);
        ctx.restore();
      }
    }
    // 9d. C -> QB スナップ軌道
    if (preSnapState.phase === 'snap') {
      const pS0 = project(preSnapState.snapStartX, preSnapState.snapStartY, 0.2);
      const pS1 = qbNow ? project(qbNow.x, qbNow.y, 1.0) : null;
      if (pS0 && pS1) {
        ctx.save();
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.9)'; ctx.lineWidth = 2.4; ctx.setLineDash([3, 3]);
        ctx.beginPath(); ctx.moveTo(pS0.x, pS0.y); ctx.lineTo(pS1.x, pS1.y); ctx.stroke();
        ctx.restore();
      }
    }
  }

  // 9.5 スナップ前の戦術ルート図（3D投影）
  if (!isSimulating && !preSnapState && !playFinished && match.possession === 'user' && activeOffPlay) {
    offense.forEach(p => {
      if (!p.waypoints || p.waypoints.length === 0 || p.role === 'OL') return;
      const isPri = p.id === activeOffPlay.primary, isSec = p.id === activeOffPlay.secondary;
      const pStart = project(p.startX, p.startY, 0.08);
      if (!pStart) return;
      ctx.save();
      ctx.strokeStyle = isPri ? '#facc15' : (isSec ? '#38bdf8' : 'rgba(255,255,255,0.48)');
      ctx.lineWidth = isPri ? 2.8 : (isSec ? 2.0 : 1.3);
      if (!isPri) ctx.setLineDash([5, 3]);
      ctx.beginPath();
      ctx.moveTo(pStart.x, pStart.y);
      let lastProj = pStart;
      p.waypoints.forEach(wp => {
        const qp = project(wp.x, wp.y, 0.08);
        if (qp) { ctx.lineTo(qp.x, qp.y); lastProj = qp; }
      });
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = isPri ? '#facc15' : (isSec ? '#38bdf8' : 'rgba(255,255,255,0.65)');
      ctx.beginPath(); ctx.arc(lastProj.x, lastProj.y, isPri ? 4 : 2.6, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });
  }

  // 10. 強化モーション・トレイル（地面投影＋空中パスアーク）
  if (isSimulating || playFinished) {
    drawMotionTrails(ctx, gScale, offTeam, defTeam, project);
  }

  // 11. 芝の飛散パーティクル
  turfBits.forEach(tb => {
    const qp = project(tb.x, tb.y, 0.35);
    if (!qp) return;
    const a = Math.max(0, 1 - tb.el / tb.dur);
    ctx.fillStyle = tb.col.replace('A', a.toFixed(2));
    ctx.fillRect(qp.x, qp.y, 3, 3);
  });

  // 11.5 パス空中時の着弾予想ターゲットリング（地面投影）
  if (isSimulating && ball && ball.inAir && Number.isFinite(ball.targetX) && Number.isFinite(ball.targetY)) {
    const ptTgt = project(ball.targetX, ball.targetY, 0.04);
    if (ptTgt && ptTgt.y > hy) {
      const pulseR = 1.0 + Math.sin(ambientTime * 11) * 0.14;
      const rx = ptTgt.scale * 1.45 * pulseR;
      const ry = Math.max(2.5, rx * 0.42);
      ctx.save();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
      ctx.beginPath(); ctx.ellipse(ptTgt.x, ptTgt.y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.92)'; ctx.lineWidth = 1.8; ctx.setLineDash([4, 3]);
      ctx.beginPath(); ctx.ellipse(ptTgt.x, ptTgt.y, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.92)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(ptTgt.x, ptTgt.y, rx * 0.55, ry * 0.55, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
  }

  // 12. 衝撃リング（地面投影）
  effects.forEach(ef => {
    const qp = project(ef.x, ef.y, 0.05);
    if (!qp) return;
    const a = Math.max(0, 1 - ef.el / ef.dur);
    const rad = (0.8 + (ef.el / ef.dur) * 2.2) * qp.scale;
    ctx.strokeStyle = ef.col.replace('A', a.toFixed(2)); ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.ellipse(qp.x, qp.y, rad, rad * 0.42, 0, 0, Math.PI * 2); ctx.stroke();
  });

  // 13. タックル直前ディフェンダー判定 & 全エンティティZソート（奥から手前へ描画）
  let threatDef = null;
  if (isSimulating && ball && ball.holder) {
    let minD = 3.4;
    defense.forEach(d => {
      if (d.stunTimer > 0) return;
      const dd = Math.hypot(d.x - ball.holder.x, d.y - ball.holder.y);
      if (dd < minD) { minD = dd; threatDef = d; }
    });
  } else if (isSimulating && ball && ball.inAir) {
    let minD = 3.2;
    defense.forEach(d => {
      const dd = Math.hypot(d.x - ball.targetX, d.y - ball.targetY);
      if (dd < minD) { minD = dd; threatDef = d; }
    });
  }

  const drawList = [];
  defense.forEach(d => {
    const pr = project(d.x, d.y, 0);
    if (pr) drawList.push({ kind:'def', p:d, proj:pr, emp:(d === threatDef) ? 'tackler' : null });
  });
  offense.forEach(o => {
    const pr = project(o.x, o.y, 0);
    let emp = null;
    if (ball && ball.holder === o && (isSimulating || playFinished)) emp = 'carrier';
    else if (ball && ball.inAir && ball.targetRec === o) emp = 'target';
    else if (!isSimulating && !playFinished && match.possession === 'user' && activeOffPlay && o.id === activeOffPlay.primary) emp = 'target';
    if (pr) drawList.push({ kind:'off', p:o, proj:pr, emp });
  });
  if (ball) {
    const isBallFlying = ball.inAir || (ball.z > 0.05);
    const ballWz = ball.inAir ? (1.4 + ball.z * 1.1) : (0.35 + ball.z * 1.0);
    const prB = project(ball.x, ball.y, ballWz);
    const prG = project(ball.x, ball.y, 0);
    if (prB) drawList.push({ kind:'ball', proj:prB, gProj:prG, flying:isBallFlying });
  }

  // 奥(depth大)から手前(depth小)へソート
  drawList.sort((a, b) => b.proj.depth - a.proj.depth);

  canvasPlayerHitboxes = [];
  drawList.forEach(item => {
    if (item.kind === 'def') {
      drawRealisticPlayer3D(ctx, item.p, defTeam, item.proj, false, item.emp, ambientTime);
      if (item.p.rosterRef) {
        canvasPlayerHitboxes.push({
          x: item.proj.x, y: item.proj.y - item.proj.scale * 0.95,
          r: Math.max(14, item.proj.scale * 1.15), player: item.p.rosterRef, team: item.p.teamRef || defTeam
        });
      }
    } else if (item.kind === 'off') {
      drawRealisticPlayer3D(ctx, item.p, offTeam, item.proj, true, item.emp, ambientTime);
      if (item.p.rosterRef) {
        canvasPlayerHitboxes.push({
          x: item.proj.x, y: item.proj.y - item.proj.scale * 0.95,
          r: Math.max(14, item.proj.scale * 1.15), player: item.p.rosterRef, team: item.p.teamRef || offTeam
        });
      }
    } else if (item.kind === 'ball') {
      // ボールの地上影
      if ((ball.inAir || item.flying) && item.gProj) {
        ctx.fillStyle = 'rgba(0,0,0,0.34)';
        ctx.beginPath();
        ctx.ellipse(item.gProj.x, item.gProj.y, Math.max(1.8, item.gProj.scale * 0.24), Math.max(0.9, item.gProj.scale * 0.10), 0, 0, Math.PI * 2);
        ctx.fill();
      }
      const bs = Math.max(2.0, item.proj.scale * 0.21);
      ctx.save();
      ctx.translate(item.proj.x, item.proj.y);
      ctx.rotate(ball.inAir ? ball.angle * 0.4 : -0.35);
      ctx.fillStyle = '#92400e'; ctx.strokeStyle = '#fef3c7'; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.ellipse(0, 0, bs * 1.38, bs * 0.78, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      const laceOff = ball.inAir ? Math.sin(ball.spin) * bs * 0.32 : 0;
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.0;
      ctx.beginPath(); ctx.moveTo(-bs * 0.45, laceOff); ctx.lineTo(bs * 0.45, laceOff); ctx.stroke();
      ctx.restore();
    }
  });

  // 14. 雨・雪オーバーレイ
  if (weather.type === 'blizzard' || weather.type === 'light_snow') {
    ctx.fillStyle = 'rgba(241,245,249,0.08)';
    ctx.fillRect(0, 0, w, h);
  }
  if (weatherParticles.length > 0) {
    ctx.save();
    weatherParticles.forEach(pt => {
      const sx = (pt.x / FIELD_W) * w;
      const sy = (pt.y / VISIBLE_H) * h;
      if (weather.type === 'blizzard' || weather.type === 'light_snow') {
        ctx.fillStyle = 'rgba(255,255,255,0.82)';
        ctx.beginPath(); ctx.arc(sx, sy, 2.0, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.strokeStyle = 'rgba(186,230,253,0.48)'; ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx - 2.5, sy + 9); ctx.stroke();
      }
    });
    ctx.restore();
  }

  // 15. 結果フローティングタグ
  if (floatTag) {
    const qp = project(floatTag.x, floatTag.y, 2.6);
    const px = qp ? Math.min(Math.max(qp.x, 62), w - 62) : w * 0.5;
    const py = qp ? Math.min(Math.max(qp.y, hy + 16), h - 24) : h * 0.5;
    ctx.save();
    ctx.font = '900 12.5px sans-serif';
    const tw = ctx.measureText(floatTag.text).width;
    ctx.fillStyle = 'rgba(8,13,22,0.92)'; ctx.strokeStyle = floatTag.color; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(px - tw/2 - 8, py - 11, tw + 16, 22, 5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = floatTag.color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(floatTag.text, px, py + 0.5);
    ctx.restore();
  }

  // v80: ハイライト・スローモーション中の控えめ外周発光枠（視界を遮らない設計）
  if (isHighlightSlowMo && isSimulating) {
    ctx.save();
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.42)';
    ctx.lineWidth = 2.2;
    ctx.strokeRect(2, 2, w - 4, h - 4);
    ctx.restore();
  }
  ctx.restore();
}

function hexToRgba(hex, alpha) {
  if (!hex || hex[0] !== '#' || (hex.length !== 7 && hex.length !== 4)) {
    return `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
  }
  let r, g, b;
  if (hex.length === 4) {
    r = parseInt(hex[1]+hex[1], 16); g = parseInt(hex[2]+hex[2], 16); b = parseInt(hex[3]+hex[3], 16);
  } else {
    r = parseInt(hex.slice(1,3), 16); g = parseInt(hex.slice(3,5), 16); b = parseInt(hex.slice(5,7), 16);
  }
  return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
}

// ポジション別 スリム立体選手イラスト描画（Canvas / 約0.67倍スリム化＆重要選手のみ強調）
function drawDetailedPlayer(ctx, p, team, s, isOffense, emphasis, tNow) {
  const px = p.x * s;
  const py = Math.max(SCENERY_H_YD * s + 6, p.y * s);
  const speedMag = Math.hypot(p.vx || 0, p.vy || 0);
  const isMoving = speedMag > 0.35;
  const stride = isMoving ? Math.sin(tNow * 14 + p.num) : 0;

  // 進行方向角度（静止時は攻撃=上、守備=下）
  let facing = isOffense ? -Math.PI / 2 : Math.PI / 2;
  if (isMoving) facing = Math.atan2(p.vy, p.vx);

  // スリム化されたポジション別体格（従来の約0.67倍）
  const isHeavy = (p.role === 'OL' || p.role === 'DL');
  const isSlim = (p.role === 'WR' || p.role === 'DB' || p.role === 'FS' || p.role === 'S');
  const shW = s * (isHeavy ? 0.92 : (isSlim ? 0.65 : 0.77));
  const shH = s * (isHeavy ? 0.56 : (isSlim ? 0.40 : 0.46));
  const headR = s * (isHeavy ? 0.38 : 0.34);

  // キャッチジャンプ＆ダイブタックル浮遊演出
  const jumpLift = ((p.jumpTimer && p.jumpTimer > 0) ? Math.sin((p.jumpTimer / 0.38) * Math.PI) * s * 0.95 : 0)
    + ((p.diveTimer && p.diveTimer > 0) ? Math.sin(Math.min(1, p.diveTimer / 0.36) * Math.PI) * s * 0.65 : 0);

  // ブロッキング組み合い時の微振動
  const jitterX = (p.engaged && isSimulating) ? Math.sin(tNow * 32 + p.num) * 0.85 : 0;
  const jitterY = (p.engaged && isSimulating) ? Math.cos(tNow * 28 + p.num) * 0.7 : 0;

  const c1 = team.color1 || '#2563eb';
  const c2 = (team.color2 && team.color2.toLowerCase() !== c1.toLowerCase()) ? team.color2 : '#ffffff';

  ctx.save();
  ctx.translate(px + jitterX, py + jitterY);

  // 1. 動的ドロップシャドウ
  ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
  ctx.beginPath();
  ctx.ellipse(1.2, 2.2, shW * 0.9, shH * 0.92, 0, 0, Math.PI * 2);
  ctx.fill();

  // 重要選手のハイライトリング（ボール保持者・ターゲット・タックル直前守備）
  if (emphasis) {
    const pulse = 1 + Math.sin(tNow * 9) * 0.08;
    const ringR = (shW + s * 0.38) * pulse;
    if (emphasis === 'carrier') {
      ctx.fillStyle = 'rgba(250, 204, 21, 0.18)';
      ctx.beginPath(); ctx.arc(0, 0, ringR, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.95)';
      ctx.lineWidth = 1.9;
      ctx.beginPath(); ctx.arc(0, 0, ringR, 0, Math.PI * 2); ctx.stroke();
    } else if (emphasis === 'target') {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.92)';
      ctx.lineWidth = 1.7;
      ctx.setLineDash([3, 2]);
      ctx.beginPath(); ctx.arc(0, 0, ringR, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
    } else if (emphasis === 'tackler') {
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.92)';
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(0, 0, ringR, 0, Math.PI * 2); ctx.stroke();
    }
  }

  ctx.translate(0, -jumpLift);
  ctx.rotate(facing + Math.PI / 2);

  // 2. 脚のランニングサイクル（靴・パンツ）
  const legSwing = stride * s * 0.40;
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.ellipse(-shW * 0.34, legSwing * 0.65, s * 0.16, s * 0.25, 0, 0, Math.PI * 2);
  ctx.ellipse(shW * 0.34, -legSwing * 0.65, s * 0.16, s * 0.25, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#111827';
  ctx.beginPath();
  ctx.arc(-shW * 0.34, legSwing * 0.95, s * 0.12, 0, Math.PI * 2);
  ctx.arc(shW * 0.34, -legSwing * 0.95, s * 0.12, 0, Math.PI * 2);
  ctx.fill();

  // 3. 腕（ポジション別の構え・投球・ブロッキング）
  const armSwing = -stride * s * 0.32;
  ctx.strokeStyle = '#e2b89b';
  ctx.lineWidth = Math.max(1.5, s * 0.18);
  ctx.lineCap = 'round';

  if (p.role === 'QB' && p.throwAnim > 0) {
    ctx.beginPath();
    ctx.moveTo(shW * 0.72, 0); ctx.lineTo(shW * 0.95, -s * 0.68);
    ctx.moveTo(-shW * 0.72, 0); ctx.lineTo(-shW * 0.85, s * 0.25);
    ctx.stroke();
  } else if (p.engaged || isHeavy) {
    ctx.beginPath();
    ctx.moveTo(-shW * 0.76, -shH * 0.2); ctx.lineTo(-shW * 0.55, -shH * 1.15);
    ctx.moveTo(shW * 0.76, -shH * 0.2);  ctx.lineTo(shW * 0.55, -shH * 1.15);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(-shW * 0.78, 0); ctx.lineTo(-shW * 0.88, armSwing);
    ctx.moveTo(shW * 0.78, 0);  ctx.lineTo(shW * 0.88, -armSwing);
    ctx.stroke();
  }

  // 4. ショルダーパッド＆ユニフォーム胴体
  ctx.fillStyle = c1;
  ctx.strokeStyle = c2;
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  ctx.roundRect(-shW * 0.88, -shH * 0.75, shW * 1.76, shH * 1.5, shH * 0.65);
  ctx.fill();
  ctx.stroke();

  // 肩ストライプ
  ctx.fillStyle = c2;
  ctx.fillRect(-shW * 0.82, -shH * 0.22, shW * 0.24, shH * 0.44);
  ctx.fillRect(shW * 0.58, -shH * 0.22, shW * 0.24, shH * 0.44);

  // 5. ヘルメット＋中央ストライプ＋フェイスマスク
  ctx.fillStyle = c1;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.arc(0, -shH * 0.14, headR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = c2;
  ctx.fillRect(-headR * 0.16, -shH * 0.14 - headR * 0.9, headR * 0.32, headR * 1.8);

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.arc(0, -shH * 0.14 - headR * 0.52, headR * 0.55, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();

  // 回転を戻して背番号と強調ラベルを描画
  ctx.rotate(-(facing + Math.PI / 2));

  if (emphasis) {
    // 重要選手はコンパクトなピルラベルで背番号・ポジションを鮮明表示
    const labelText = emphasis === 'carrier' ? `#${p.num} ${p.role}` : `#${p.num}`;
    const badgeFont = Math.max(7.5, Math.round(s * 0.68));
    ctx.font = `900 ${badgeFont}px sans-serif`;
    const tw = ctx.measureText(labelText).width;
    const bw = tw + 6;
    const bh = badgeFont + 3.5;
    const by = shH + bh * 0.55 + 1.5;

    ctx.fillStyle = emphasis === 'carrier'
      ? 'rgba(245, 158, 11, 0.95)'
      : (emphasis === 'target' ? 'rgba(14, 165, 233, 0.92)' : 'rgba(220, 38, 38, 0.92)');
    ctx.beginPath();
    ctx.roundRect(-bw / 2, by - bh / 2, bw, bh, 3.5);
    ctx.fill();

    ctx.fillStyle = emphasis === 'carrier' ? '#080d16' : '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(labelText, 0, by + 0.3);
  } else {
    // 通常選手は控えめでスマートな小サイズ背番号
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.65)';
    ctx.lineWidth = 1.5;
    ctx.font = `800 ${Math.max(6, Math.round(s * 0.52))}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeText(p.num, 0, shH * 0.72);
    ctx.fillText(p.num, 0, shH * 0.72);
  }

  ctx.restore();
}

// AI選択ロジック

// =========================================================================
// v62: 反復ペナルティ（守備学習/攻撃学習）＆ 攻守セットアップ／偽装コンボエンジン
// =========================================================================
function ensureMatchPlayHistory() {
  if (!match.playHistory || typeof match.playHistory !== 'object') {
    match.playHistory = { userOff: [], oppOff: [], userDef: [], oppDef: [] };
  }
  ['userOff', 'oppOff', 'userDef', 'oppDef'].forEach(k => {
    if (!Array.isArray(match.playHistory[k])) match.playHistory[k] = [];
  });
  return match.playHistory;
}

function getPlayAdaptTag(play, isOff) {
  if (!play) return isOff ? 'mid' : 'zone';
  if (isOff) {
    if (play.playGroup === 'run' || play.type === 'run') return 'run';
    if (play.playGroup === 'special' || play.category === 'special') return 'special';
    if (play.category === 'short') return 'short';
    if (play.category === 'long') return 'long';
    return 'mid';
  }
  return play.concept || play.category || 'zone';
}

function recordPlayHistory(offSide, defSide, offPlay, defPlay) {
  const h = ensureMatchPlayHistory();
  if (offPlay) {
    const oKey = offSide === 'user' ? 'userOff' : 'oppOff';
    h[oKey].unshift({ id: offPlay.id, tag: getPlayAdaptTag(offPlay, true), formation: offPlay.formation || '' });
    if (h[oKey].length > 8) h[oKey].pop();
  }
  if (defPlay) {
    const dKey = defSide === 'user' ? 'userDef' : 'oppDef';
    h[dKey].unshift({ id: defPlay.id, tag: getPlayAdaptTag(defPlay, false), formation: defPlay.formation || '' });
    if (h[dKey].length > 8) h[dKey].pop();
  }
}

function evaluatePlayAdaptation(team, oppTeam, play, isOff) {
  if (!team || !play) return { mod: 0, repeatPen: 0, repeatCount: 0, sameTagStreak: 0, comboHit: null, comboBonus: 0 };
  const h = ensureMatchPlayHistory();
  const side = (team.id === appState.userTeamId) ? 'user' : 'opp';
  const hist = isOff ? (side === 'user' ? h.userOff : h.oppOff) : (side === 'user' ? h.userDef : h.oppDef);
  const tag = getPlayAdaptTag(play, isOff);

  // 1. 同一プレーID反復 & 同一系統連続カウント（直近8プレー）
  const sameIdCount = hist.filter(x => x.id === play.id).length;
  let sameTagStreak = 0;
  for (let i = 0; i < hist.length; i++) {
    if (hist[i].tag === tag) sameTagStreak++;
    else break;
  }

  // 相手コーチIQ（攻撃時は相手DCのIQ、守備時は相手OCのIQ）で学習鋭敏度をスケーリング
  const oppCoach = oppTeam ? (isOff ? oppTeam.dc : oppTeam.oc) : null;
  const oppIq = (oppCoach && oppCoach.iq) || 78;
  const iqScale = Math.max(0.75, Math.min(1.28, 0.88 + (oppIq - 72) * 0.014));

  let repeatPen = 0;
  if (sameIdCount === 1) repeatPen += 0.055 * iqScale;
  else if (sameIdCount === 2) repeatPen += 0.115 * iqScale;
  else if (sameIdCount >= 3) repeatPen += 0.165 * iqScale;
  if (sameTagStreak >= 3) repeatPen += Math.min(0.075, (sameTagStreak - 2) * 0.032) * iqScale;
  repeatPen = Math.min(0.20, repeatPen);

  // 2. コーチ保有セットアップ／偽装コンボ判定（直近6プレーにベース系統を規定回数以上見せた直後のフェイント亜型）
  const activeCombos = (typeof getCoachActiveCombos === 'function')
    ? getCoachActiveCombos(team, isOff ? 'OC' : 'DC')
    : [];
  const recent6 = hist.slice(0, 6);
  let comboHit = null;
  let comboBonus = 0;
  for (let ci = 0; ci < activeCombos.length; ci++) {
    const cb = activeCombos[ci];
    if (cb.payoffTag !== tag) continue;
    const setupCnt = recent6.filter(x => x.tag === cb.setupTag).length;
    if (setupCnt >= (cb.minSetup || 1)) {
      // 同じコンボの連続乱発は防ぐ（直前が同じpayoffTagなら発動しない）
      if (recent6[0] && recent6[0].tag === tag) continue;
      comboHit = cb;
      comboBonus = cb.bonus || 0.08;
      break;
    }
  }

  // コンボ発動時は系統ペナルティを相殺してボーナスを優先
  const effPen = comboHit ? Math.max(0, repeatPen - 0.06) : repeatPen;
  const mod = Number((comboBonus - effPen).toFixed(4));
  return { mod, repeatPen: Number(effPen.toFixed(4)), repeatCount: sameIdCount, sameTagStreak, comboHit, comboBonus };
}

function pickWeightedTopCandidate(scored, topK = 4) {
  if (!scored || scored.length === 0) return null;
  const top = scored.slice(0, Math.min(topK, scored.length));
  const maxSc = top[0].sc;
  const weights = top.map((it, idx) => Math.max(0.08, Math.exp((it.sc - maxSc) / 7.5) * (idx === 0 ? 1.15 : 1.0)));
  const sumW = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * sumW;
  for (let i = 0; i < top.length; i++) {
    r -= weights[i];
    if (r <= 0) return top[i];
  }
  return top[0];
}

function pickOcOffensePlay(team) {
  ensureTeamCoordinators(team);
  const oc = team.oc || { archetype:'west_coast_oc', iq:78 };
  const arch = getOcArchetypeObj(oc.archetype);
  const poolAll = getTeamOffensePlays(team).filter(p => !p.isStFake);
  const iq = oc.iq || 78;

  // 状況に応じたカテゴリ重み付け（IQが高いOCほどダウン＆距離・天候・点差に即応）
  let wantGroup = 'pass';
  let wantSubCat = 'mid';
  const isBadW = ['blizzard','light_snow','wind','storm','heavy_rain'].includes(weather.type);

  const offSideOc = (team.id === appState.userTeamId) ? 'user' : 'opp';
  const offScOc = offSideOc === 'user' ? match.userScore : match.oppScore;
  const defScOc = offSideOc === 'user' ? match.oppScore : match.userScore;
  const isNoHudOc = (typeof isNoHuddleNow === 'function') ? isNoHuddleNow(offSideOc) : false;
  const isGarbOc  = (typeof isGarbageTimeNow === 'function') ? isGarbageTimeNow() : false;
  const isLeadKillOc = (match.quarter === 4 && offScOc > defScOc && (match.clockSec <= 300 || (offScOc - defScOc) >= 10));

  if (isNoHudOc) {
    wantGroup = Math.random() < 0.84 ? 'pass' : 'run';
    wantSubCat = Math.random() < 0.36 ? 'short' : (Math.random() < 0.76 ? 'mid' : 'long');
  } else if (isLeadKillOc || (isGarbOc && match.losYard <= 35)) {
    // リード逃げ切り・ガベージタイム自陣奥では安全にラン中心で時計消化（無謀なロング乱発を防止）
    wantGroup = Math.random() < 0.74 ? 'run' : 'pass';
    wantSubCat = 'short';
  } else if (match.down === 3 && match.toGo <= 3) {
    wantGroup = Math.random() < (arch.offStyle === 'pass_heavy' ? 0.42 : 0.72) ? 'run' : 'pass';
    wantSubCat = 'short';
  } else if (match.down === 3 && match.toGo >= 7) {
    wantGroup = 'pass';
    wantSubCat = match.toGo >= 13 ? 'long' : 'mid';
  } else if (match.losYard >= 85) {
    wantGroup = Math.random() < (arch.offStyle === 'run_heavy' ? 0.65 : 0.45) ? 'run' : 'pass';
    wantSubCat = 'short';
  } else {
    const r = Math.random();
    const runBias = arch.offStyle === 'run_heavy' ? 0.54 : (arch.offStyle === 'pass_heavy' ? 0.28 : 0.42) + (isBadW ? 0.12 : 0);
    if (r < runBias) wantGroup = 'run';
    else if (r < runBias + 0.14) wantGroup = 'special';
    else {
      wantGroup = 'pass';
      wantSubCat = Math.random() < 0.36 ? 'short' : (Math.random() < 0.76 ? 'mid' : 'long');
    }
  }

  let cands = poolAll.filter(p => p.playGroup === wantGroup && (wantGroup !== 'pass' || p.category === wantSubCat));
  if (cands.length === 0) cands = poolAll.filter(p => p.playGroup === wantGroup);
  if (cands.length === 0) cands = poolAll;

  // v62: 反復警戒ペナルティ回避・セットアップコンボ積極狙い・Top4確率分散でオート偏りを解消
  const oppTeamOc = (team.id === appState.userTeamId) ? getTeam(appState.oppTeamId) : getTeam(appState.userTeamId);
  const favOffForms = getTeamFavoriteFormations(team).off;
  // コンボ発動可能なプレーがあれば候補プールへも合流させる
  const comboReady = poolAll.filter(p => !cands.includes(p) && evaluatePlayAdaptation(team, oppTeamOc, p, true).comboHit);
  const evalPool = (comboReady.length > 0 && Math.random() < (0.36 + Math.max(0, iq - 75) * 0.012))
    ? [...cands, ...comboReady.slice(0, 4)]
    : cands;
  const scored = evalPool.map(p => {
    const fit = (typeof getPlayRequirementsAndFit === 'function') ? getPlayRequirementsAndFit(p, true, team).fitPct : 72;
    const adp = evaluatePlayAdaptation(team, oppTeamOc, p, true);
    const repMalus = adp.repeatCount * 16 + (adp.sameTagStreak >= 2 ? (adp.sameTagStreak - 1) * 7 : 0);
    const comboBoost = adp.comboHit ? (11 + (iq - 72) * 0.22) : 0;
    const sigBoost = p.isCoachSig ? (3.5 + (iq - 72) * 0.14) : 0;
    const favBoost = favOffForms.includes(p.formation) ? 3.5 : 0;
    const noise = (Math.random() - 0.5) * Math.max(9, (104 - iq) * 0.85);
    return { p, sc: fit + sigBoost + favBoost + comboBoost - repMalus + noise };
  }).sort((a, b) => b.sc - a.sc);

  const picked = pickWeightedTopCandidate(scored, 4);
  return (picked && picked.p) || scored[0].p;
}

function pickDcDefensePlay(team) {
  ensureTeamCoordinators(team);
  const dc = team.dc || { archetype:'ballhawk_dc', iq:78 };
  const arch = getDcArchetypeObj(dc.archetype);
  const poolAll = getTeamDefensePlays(team);
  const iq = dc.iq || 78;

  const defSideDc = (team.id === appState.userTeamId) ? 'user' : 'opp';
  const defLeadDc = (defSideDc === 'user' ? (match.userScore - match.oppScore) : (match.oppScore - match.userScore));
  let wantConcept = arch.defStyle === 'coverage' ? 'zone' : (arch.defStyle === 'balanced' ? 'man' : arch.defStyle);
  if (match.quarter >= 3 && defLeadDc >= 10 && defLeadDc <= 18 && Math.random() < 0.62) {
    // 10〜18点リード時のソフトゾーン／プリベント寄り（一発TD警戒でアンダーニースを許容）
    wantConcept = 'zone';
  } else if (match.down === 3 && match.toGo >= 8) {
    wantConcept = Math.random() < 0.75 ? 'zone' : 'blitz';
  } else if (match.down >= 3 && match.toGo <= 2) {
    wantConcept = Math.random() < 0.72 ? 'runstop' : 'blitz';
  } else if (match.losYard >= 90) {
    wantConcept = 'runstop';
  } else if (Math.random() < 0.35) {
    wantConcept = ['man','zone','blitz','runstop'][Math.floor(Math.random() * 4)];
  }

  let cands = poolAll.filter(d => d.concept === wantConcept);
  if (cands.length === 0) cands = poolAll;

  const oppTeamDc = (team.id === appState.userTeamId) ? getTeam(appState.oppTeamId) : getTeam(appState.userTeamId);
  const favDefForms = getTeamFavoriteFormations(team).def;
  const comboReadyD = poolAll.filter(d => !cands.includes(d) && evaluatePlayAdaptation(team, oppTeamDc, d, false).comboHit);
  const evalPoolD = (comboReadyD.length > 0 && Math.random() < (0.34 + Math.max(0, iq - 75) * 0.012))
    ? [...cands, ...comboReadyD.slice(0, 4)]
    : cands;
  const scored = evalPoolD.map(d => {
    const fit = (typeof getPlayRequirementsAndFit === 'function') ? getPlayRequirementsAndFit(d, false, team).fitPct : 72;
    const adp = evaluatePlayAdaptation(team, oppTeamDc, d, false);
    const repMalus = adp.repeatCount * 16 + (adp.sameTagStreak >= 2 ? (adp.sameTagStreak - 1) * 7 : 0);
    const comboBoost = adp.comboHit ? (11 + (iq - 72) * 0.22) : 0;
    const sigBoost = d.isCoachSig ? (3.5 + (iq - 72) * 0.14) : 0;
    const favBoost = favDefForms.includes(d.formation) ? 3.5 : 0;
    const noise = (Math.random() - 0.5) * Math.max(9, (104 - iq) * 0.85);
    return { d, sc: fit + sigBoost + favBoost + comboBoost - repMalus + noise };
  }).sort((a, b) => b.sc - a.sc);

  const pickedD = pickWeightedTopCandidate(scored, 4);
  return (pickedD && pickedD.d) || scored[0].d;
}

function pickPlayFromGamePlan() {
  let sit = match.losYard < 50 ? 'own_territory' : (match.losYard >= 80 ? 'redzone' : 'opp_territory');
  if (match.clockSec <= 120 && (match.quarter === 2 || match.quarter === 4)) sit = 'two_min';
  else if (match.down === 3 && match.toGo <= 4) sit = 'third_short';
  else if (match.down === 3 && match.toGo >= 5) sit = 'third_long';

  const row = appState.gamePlan[sit] || {};
  let total = 0;
  const items = PLAN_CATS.map(c => { const w = Math.max(0, Number(row[c.id] || 0)); total += w; return { cat:c.id, w }; });
  let chosenCat = 'run';
  if (total > 0) {
    let r = Math.random() * total;
    for (const it of items) { r -= it.w; if (r <= 0) { chosenCat = it.cat; break; } }
  }
  const all = getAllOffensePlays();
  let pool = chosenCat === 'custom' ? appState.customPlays : all.filter(p => p.category === chosenCat);
  if (pool.length === 0) pool = all;
  return pool[Math.floor(Math.random() * pool.length)];
}

function pickCpuDefenseObj() {
  return pickDcDefensePlay(getTeam(appState.oppTeamId));
}
function _legacyPickCpuDefenseObj() {
  const style = getTeam(appState.oppTeamId).coach.defStyle;
  let cat = 'man';
  if (match.down === 3 && match.toGo >= 8) cat = Math.random() < 0.7 ? 'zone' : 'prevent';
  else if (match.down >= 3 && match.toGo <= 2) cat = Math.random() < 0.65 ? 'runstop' : 'blitz';
  else if (style === 'blitz' && Math.random() < 0.5) cat = 'blitz';
  else if (style === 'coverage' && Math.random() < 0.5) cat = 'zone';
  else if (style === 'runstop' && Math.random() < 0.5) cat = 'runstop';
  else cat = ['man','zone','blitz','runstop'][Math.floor(Math.random() * 4)];
  const pool = DEFENSE_PLAYBOOK.filter(d => d.category === cat);
  return pool[Math.floor(Math.random() * pool.length)] || DEFENSE_PLAYBOOK[0];
}

function pickUserAutoDefenseObj() {
  return pickDcDefensePlay(getTeam(appState.userTeamId));
}

function pickCpuOffensePlay() {
  return pickOcOffensePlay(getTeam(appState.oppTeamId));
}
function _legacyPickCpuOffensePlay() {
  const style = getTeam(appState.oppTeamId).coach.offStyle;
  let passProb = style === 'pass_heavy' ? 0.64 : (style === 'run_heavy' ? 0.44 : 0.55);
  if (match.down === 1) passProb -= 0.08; // 1stダウンはラン比率を高める
  if (match.down === 3 && match.toGo >= 5) passProb = 0.82;
  else if (match.down === 3 && match.toGo <= 2) passProb = 0.28;
  if (match.quarter === 4 && match.oppScore > match.userScore + 4) passProb -= 0.14; // リード終盤はランで時計消費
  if (['blizzard','light_snow','wind','storm','heavy_rain'].includes(weather.type)) passProb -= 0.14;

  const wantPass = Math.random() < Math.max(0.20, Math.min(0.88, passProb));
  let pool = DEFAULT_OFFENSE_PLAYS.filter(p => !p.isStFake && (wantPass ? p.type === 'pass' : p.type === 'run'));
  if (wantPass) {
    // 3rdダウン時はスティックス付近（short/mid）を優先し、ロング乱発を防止
    const subPool = (match.down === 3 && match.toGo <= 7)
      ? pool.filter(p => p.category === 'short' || p.category === 'mid')
      : (Math.random() < 0.76 ? pool.filter(p => p.category !== 'long') : pool);
    if (subPool.length > 0) pool = subPool;
  }
  return pool[Math.floor(Math.random() * pool.length)] || DEFAULT_OFFENSE_PLAYS[0];
}

function getActiveOffTeam() { return match.possession === 'user' ? getTeam(appState.userTeamId) : getTeam(appState.oppTeamId); }
function getActiveDefTeam() { return match.possession === 'user' ? getTeam(appState.oppTeamId) : getTeam(appState.userTeamId); }


let matchFatigue = {}; // playerId -> 0..100

function getPlayerFatigue(pid) { return Math.min(100, Math.max(0, Number((typeof matchFatigue !== 'undefined' && matchFatigue ? matchFatigue[pid] : 0) || 0))); }

// 疲労度に応じた能力倍率（60%超から低下、最大-18%）＆ケガリスク倍率（最大2.6x）
function getFatigueMultipliers(pid) {
  const f = getPlayerFatigue(pid);
  const statMul = f <= 55 ? 1.0 : Math.max(0.82, 1.0 - ((f - 55) / 45) * 0.18);
  const injMul  = f <= 50 ? 1.0 : (1.0 + ((f - 50) / 50) * 1.6);
  return { fat: f, statMul, injMul };
}

function updateMatchFatigueAfterPlay(onFieldIds, offTeam, defTeam, bigRecovery = false) {
  const isHarsh = ['heat','blizzard','heavy_rain','storm','freeze'].includes(weather.type);
  const wMul = isHarsh ? 1.25 : 1.0;

  [offTeam, defTeam].forEach(team => {
    if (!team || !team.roster) return;
    const recLv = getFacilityLevel(team, 'recovery');
    const gainMul = wMul * (1 - recLv * 0.06);
    const restRec = (bigRecovery ? 26 : 11) + recLv * 2.2;

    team.roster.forEach(p => {
      const cur = getPlayerFatigue(p.id);
      if (onFieldIds.has(p.id) && !bigRecovery) {
        const nhFatMul = (typeof isNoHuddleNow === 'function' && isNoHuddleNow(match.possession)) ? 1.18 : 1.0;
        const baseAdd = ((p.pos === 'RB' || p.pos === 'WR' || p.pos === 'CB') ? 9.5 : (p.pos === 'QB' ? 4.5 : 7.5)) * nhFatMul;
        const durFactor = 1.15 - ((p.specials && p.specials.durability) || 70) * 0.003;
        matchFatigue[p.id] = Math.min(100, Number((cur + baseAdd * gainMul * durFactor).toFixed(1)));
      } else {
        matchFatigue[p.id] = Math.max(0, Number((cur - restRec).toFixed(1)));
      }
    });
  });
}

// 作戦別スペシャリスト起用 ＆ ケガ時自動補充 ＆ 疲労交代閾値対応の選手選出
function selectPlayerForPlay(team, pos, usedIds, specHint = 'ovr', indexFallback = 0) {
  const matchPos = (p) => {
    if (pos === 'DB') return p.pos === 'CB' || p.pos === 'S' || p.pos === 'DB';
    if (pos === 'RB_POWER') return p.pos === 'RB' || p.pos === 'FB';
    return p.pos === pos;
  };
  const available = team.roster.filter(p => matchPos(p) && !isPlayerOut(p) && !usedIds.has(p.id));
  const pool = available.length > 0 ? available : team.roster.filter(p => matchPos(p) && !usedIds.has(p.id));
  if (pool.length === 0) return getPosPlayer(team, pos === 'RB_POWER' ? 'RB' : pos, indexFallback);

  const isGarbSub = (typeof isGarbageTimeNow === 'function') && isGarbageTimeNow() && !(match.seasonContext && match.seasonContext.type === 'playoff');
  const thresh = isGarbSub ? Math.min(35, getTeamFatigueThreshold(team)) : getTeamFatigueThreshold(team);
  const useSpec = (team.id === appState.userTeamId) ? (appState.specialistAuto !== false) : true;
  // ガベージタイム時は主力スターター（各ポジションOVR最上位）を温存してケガ離脱を防止
  const topOvrInPool = pool.reduce((mx, x) => Math.max(mx, x.ovr || 70), 0);

  const scoreFn = (p) => {
    const f = getPlayerFatigue(p.id);
    const injMul = getPlayerInjuryStatMul(p);
    const effOvr = (p.ovr || 70) * injMul;
    const starRestPen = (isGarbSub && pool.length >= 2 && (p.ovr || 70) >= topOvrInPool - 1) ? 26 : 0;
    const fatPen = (f >= thresh ? (22 + (f - thresh) * 0.9) : (f * 0.08)) + starRestPen;
    if (!useSpec || specHint === 'ovr') return effOvr - fatPen;
    const st = p.stats || {};
    if (specHint === 'power_run')  return p.ovr * 0.45 + (st.pwr || 70) * 0.40 + (st.blk || 65) * 0.15 - fatPen;
    if (specHint === 'speed_run')  return p.ovr * 0.45 + (st.spd || 70) * 0.35 + (st.agi || 70) * 0.20 - fatPen;
    if (specHint === 'deep_wr')    return p.ovr * 0.45 + (st.spd || 70) * 0.35 + (st.acc || 70) * 0.20 - fatPen;
    if (specHint === 'short_wr')   return p.ovr * 0.45 + (st.cth || 70) * 0.35 + (st.agi || 70) * 0.20 - fatPen;
    if (specHint === 'run_front')  return p.ovr * 0.45 + (st.pwr || 70) * 0.30 + (st.tak || 70) * 0.25 - fatPen;
    if (specHint === 'pass_cov')   return p.ovr * 0.45 + (st.spd || 70) * 0.30 + (st.iq || 70) * 0.25 - fatPen;
    return p.ovr - fatPen;
  };

  const sorted = [...pool].sort((a, b) => scoreFn(b) - scoreFn(a));
  const chosen = sorted[0];
  usedIds.add(chosen.id);
  return chosen;
}

// 選手特性・チーム規律/ケミストリー・HC特性・気候・疲労から反則発生率を計算
function rollPenaltyEvent(phase, offTeam, defTeam, isPassPlay = false) {
  const offR = calcTeamRatings(offTeam), defR = calcTeamRatings(defTeam);
  const homeIdNow = (match.seasonContext && !match.seasonContext.userIsHome) ? appState.oppTeamId : appState.userTeamId;
  const isBadW = !['clear','cloudy','dome'].includes(weather.type);
  const envBoost = (isBadW ? 0.014 : 0) + (matchHTA.pct >= 7 ? 0.012 : 0);

  const calcSideRate = (team, ratings, players) => {
    const avgIq = players.reduce((a, p) => a + ((p.stats && p.stats.iq) || 72), 0) / Math.max(1, players.length);
    const avgPoise = players.reduce((a, p) => a + ((p.specials && p.specials.poise) || 72), 0) / Math.max(1, players.length);
    const avgFat = players.reduce((a, p) => a + (p.rosterRef ? getPlayerFatigue(p.rosterRef.id) : 0), 0) / Math.max(1, players.length);
    let persMod = 0;
    players.forEach(p => {
      const pid = p.rosterRef && p.rosterRef.personality;
      if (pid === 'maverick' || pid === 'wildcard') persMod += 0.0025;
      else if (pid === 'stoic' || pid === 'craftsman' || pid === 'commander') persMod -= 0.0018;
    });
    const tr = team.coach && team.coach.trait;
    const hcMod = (tr === 'disciplinarian' || tr === 'analyst') ? -0.012 : (tr === 'gambler' ? 0.012 : 0);
    const awayNoise = (team.id !== homeIdNow) ? envBoost : (isBadW ? 0.008 : 0);
    const base = phase === 'pre' ? 0.022 : 0.036;
    const rate = base
      + (75 - ratings.discipline) * 0.0007
      + (75 - ratings.chemistry) * 0.0004
      + (75 - avgIq) * 0.0005
      + (75 - avgPoise) * 0.0004
      + Math.max(0, avgFat - 55) * 0.00055
      + persMod + hcMod + awayNoise;
    return Math.max(0.004, Math.min(0.11, rate));
  };

  const offRate = calcSideRate(offTeam, offR, offense);
  const defRate = calcSideRate(defTeam, defR, defense);
  const r = Math.random();

  if (phase === 'pre') {
    if (r < offRate) {
      const key = Math.random() < 0.78 ? 'false_start' : 'delay_of_game';
      const offender = offense[Math.floor(Math.random() * Math.min(6, offense.length))] || offense[0];
      return { key, ...PENALTY_CATALOG[key], offenderNum: offender ? offender.num : 70, offenderRole: offender ? offender.role : 'OL' };
    }
    if (r < offRate + defRate * 0.8) {
      const offender = defense[Math.floor(Math.random() * Math.min(4, defense.length))] || defense[0];
      return { key:'offside', ...PENALTY_CATALOG.offside, offenderNum: offender ? offender.num : 90, offenderRole: offender ? offender.role : 'DL' };
    }
    return null;
  }

  if (r < offRate) {
    const key = Math.random() < 0.80 ? 'off_holding' : 'illegal_form';
    const olList = offense.filter(p => p.role === 'OL');
    const offender = olList[Math.floor(Math.random() * olList.length)] || offense[0];
    return { key, ...PENALTY_CATALOG[key], offenderNum: offender ? offender.num : 72, offenderRole: offender ? offender.role : 'OL' };
  }
  if (r < offRate + defRate) {
    let key = 'facemask';
    if (isPassPlay) {
      const pRoll = Math.random();
      key = pRoll < 0.42 ? 'pass_interfere' : (pRoll < 0.72 ? 'def_holding' : 'roughing_passer');
    } else {
      key = Math.random() < 0.65 ? 'facemask' : 'def_holding';
    }
    const offender = defense[Math.floor(Math.random() * defense.length)] || defense[0];
    return { key, ...PENALTY_CATALOG[key], offenderNum: offender ? offender.num : 21, offenderRole: offender ? offender.role : 'DB' };
  }
  return null;
}

function applyPenaltyResult(pen) {
  isSimulating = false; playFinished = true;
  SoundEngine.playWhistle('turnover');
  const isOffPen = pen.side === 'off';
  const userCommitted = (isOffPen && match.possession === 'user') || (!isOffPen && match.possession === 'opp');
  if (userCommitted) { match.penalties.user++; match.penalties.userYds += pen.yards; }
  else { match.penalties.opp++; match.penalties.oppYds += pen.yards; }

  match.activeFlag = { text: `🚩 ${pen.name} (${isOffPen ? '-' : '+'}${pen.yards}YD)`, x: FIELD_W / 2, y: LOS_SCREEN_Y - 4 };
  floatTag = { x: FIELD_W / 2, y: LOS_SCREEN_Y - 5, text: `🚩 FLAG! ${pen.name}`, color: '#facc15' };

  if (isOffPen) {
    const actualLoss = Math.min(pen.yards, Math.max(1, Math.floor(match.losYard / 2)));
    match.losYard = Math.max(1, match.losYard - actualLoss);
    match.toGo = Math.min(100 - match.losYard, match.toGo + actualLoss);
  } else {
    const actualGain = Math.min(pen.yards, Math.max(1, Math.floor((100 - match.losYard) / 2)));
    match.losYard = Math.min(99, match.losYard + actualGain);
    if (pen.autoFirst || actualGain >= match.toGo) {
      match.down = 1;
      match.toGo = Math.min(10, 100 - match.losYard);
    } else {
      match.toGo = Math.max(1, match.toGo - actualGain);
    }
  }

  // 反則時は時計を止める
  match.clockStopped = true;
  const subTxt = `${isOffPen ? '攻撃側' : '守備側'} #${pen.offenderNum}(${pen.offenderRole}) — ${pen.desc}${pen.autoFirst ? ' / オートマチック1stダウン！' : ' / ダウンやり直し'} (時計停止)`;
  setTicker(`🚩 ペナルティ！ ${pen.name} (${isOffPen ? '罰退 ' + pen.yards + 'YD' : '前進 ' + pen.yards + 'YD'})`, subTxt, '#facc15');
  updateScoreboardUI();
  renderGameFiltersAndPlays();
  if (AssetManager.getSrc('cutin_penalty')) {
    const penTeam = isOffPen ? getActiveOffTeam() : getActiveDefTeam();
    triggerPlayFX(false, 'penalty', penTeam, `🚩 ${pen.name} (${isOffPen ? '-' : '+'}${pen.yards}YD)`);
  }
  document.getElementById('snap-btn').disabled = false;
  renderGame();
  scheduleAutoNextSnap(1300);
}


// =========================================================================
// 6.1 v49: NFL実データ収束エンジン（ラン/パス8段階分布・キックオフ2025ルール・パント）＆オート継続制御
// =========================================================================
let activePlayPlan = null;
let fxAutoResumeCb = null;

function scheduleAutoNextSnap(delayMs = 1350) {
  if (autoTimer) { clearTimeout(autoTimer); autoTimer = null; }
  if (!match.autoMode || match.gameOver) return;
  autoTimer = setTimeout(() => {
    autoTimer = null;
    if (match.autoMode && !match.gameOver && !isSimulating && !halftimeAnimState) {
      startSnap();
    }
  }, delayMs);
}

function sampleWeightedNfl(bins) {
  let total = 0;
  for (let i = 0; i < bins.length; i++) total += bins[i][0];
  let r = Math.random() * total;
  for (let i = 0; i < bins.length; i++) {
    r -= bins[i][0];
    if (r <= 0) return bins[i][1]();
  }
  return bins[bins.length - 1][1]();
}

function randChoice(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function randIntRange(lo, hi) { return lo + Math.floor(Math.random() * (hi - lo + 1)); }
function randGaussianNfl(mean, sd) {
  const u = (Math.random() + Math.random() + Math.random() + Math.random() - 2) * 0.866;
  return mean + u * sd;
}

// =========================================================================
// v53: NFL実データ準拠ゲームマネジメント（ノーハドル・ガベージタイム・4th判断・強烈モメンタムスイング・ハーフタイム修正）
// =========================================================================
function isPlayoffGameNow() {
  return !!(match && match.seasonContext && match.seasonContext.type === 'playoff');
}

function isGarbageTimeNow() {
  if (!match || match.gameOver) return false;
  const diff = Math.abs((match.userScore || 0) - (match.oppScore || 0));
  if (isPlayoffGameNow()) {
    return (match.quarter === 4 && match.clockSec <= 150 && diff >= 25);
  }
  return (match.quarter === 4 && ((match.clockSec <= 300 && diff >= 17) || (match.clockSec <= 390 && diff >= 21)));
}

function isAutoNoHuddleActive(offSide) {
  if (!match || match.gameOver) return false;
  const offSc = offSide === 'user' ? match.userScore : match.oppScore;
  const defSc = offSide === 'user' ? match.oppScore : match.userScore;
  const deficit = defSc - offSc;
  if (deficit <= 0 || isGarbageTimeNow()) return false;
  if (match.quarter === 2 && match.clockSec <= 120) return true;
  const maxDef = isPlayoffGameNow() ? 24 : 16;
  if (match.quarter === 4 && deficit <= maxDef) {
    if (match.clockSec <= 240) return true;
    if (deficit >= 9 && match.clockSec <= 360) return true;
  }
  return false;
}

function isNoHuddleNow(offSide) {
  if (offSide === 'user' && match && match.noHuddleUser) return true;
  return isAutoNoHuddleActive(offSide);
}

// 現実的な4thダウン挑戦判定（レギュラーシーズン大差での無謀な連発を防止・プレイオフは粘る）
function shouldGoForFourthDown(side, team) {
  const offSc = side === 'user' ? match.userScore : match.oppScore;
  const defSc = side === 'user' ? match.oppScore : match.userScore;
  const deficit = defSc - offSc;
  const isPO = isPlayoffGameNow();
  if (isGarbageTimeNow()) return false; // 大差ガベージタイムは絶対に無謀な4thをしない
  const hcTrait = (team && team.coach && team.coach.trait) || 'off_maestro';
  const los = match.losYard || 25;
  const toGo = match.toGo || 10;

  if (los <= 35) {
    // 自陣35YD以内は原則パント（Q4残り2:30以内かつ射程圏内ビハインドのみ挑戦）
    return (match.quarter === 4 && match.clockSec <= 150 && deficit >= 1 && deficit <= (isPO ? 24 : 16));
  }
  if (los >= 65) {
    // FG圏内：Q4終盤4点以上ビハインド時、またはgambler HCの4th&1のみ挑戦
    if (match.quarter === 4 && match.clockSec <= 180 && deficit >= 4 && (deficit <= 16 || isPO)) return true;
    if (toGo <= 1 && hcTrait === 'gambler' && match.quarter <= 3 && Math.random() < 0.30) return true;
    return false;
  }
  // 敵陣48〜36YD（ノーマンズランド）のショートヤーデージ
  if (los >= 52 && toGo <= 2) {
    let p = hcTrait === 'gambler' ? 0.48 : ((hcTrait === 'disciplinarian' || hcTrait === 'vet_commander') ? 0.16 : 0.28);
    if (deficit > 0 && match.quarter >= 3) p += 0.14;
    return Math.random() < p;
  }
  if (match.quarter === 4 && deficit >= 1 && deficit <= (isPO ? 24 : 16)) {
    if (match.clockSec <= 220 && los >= 40) return true;
    if (match.clockSec <= 140) return true;
  }
  return false;
}

// ビッグプレーによる強烈モメンタム・スイング（相手のプラスモメンタムを叩き落とし自軍へ+2〜+3引き寄せ）
function applyMomentumSwing(gainSide, delta, reasonTxt = '') {
  if (!match.momentum) match.momentum = { user: 0, opp: 0 };
  const loseSide = gainSide === 'user' ? 'opp' : 'user';
  const gainTeam = gainSide === 'user' ? getTeam(appState.userTeamId) : getTeam(appState.oppTeamId);
  const homeIdNow = (match.seasonContext && !match.seasonContext.userIsHome) ? appState.oppTeamId : appState.userTeamId;
  const isGainHome = (gainTeam && gainTeam.id === homeIdNow);
  const gR = calcTeamRatings(gainTeam);

  const prevOppMom = match.momentum[loseSide] || 0;
  if (prevOppMom > 0) {
    match.momentum[loseSide] = delta >= 2 ? -1 : 0;
  } else {
    match.momentum[loseSide] = Math.max(-3, prevOppMom - 1);
  }
  const homeBoost = (isGainHome && (gR.homeMastery || 75) >= 80 && Math.random() < 0.28) ? 1 : 0;
  match.momentum[gainSide] = Math.min(3, Math.max(1, (match.momentum[gainSide] || 0) + delta + homeBoost));

  if (delta >= 2 && reasonTxt && prevOppMom >= 1) {
    setTicker(`🔥 モメンタム大逆転！ ${gainTeam.abbr} が一気に流れを引き寄せた！`, `${reasonTxt} (モメンタム ${match.momentum[gainSide] > 0 ? '+' : ''}${match.momentum[gainSide]})`, '#facc15');
  }
}

// Q2→Q3 ハーフタイム修正バフ算出（HC特性のhtBonus・HC IQ・OC/DCシナジーに応じて後半戦術アジャスト）
function computeHalftimeAdjustments() {
  match.halftimeAdj = { user: 0, opp: 0 };
  const notes = [];
  [['user', getTeam(appState.userTeamId), match.userScore, match.oppScore],
   ['opp',  getTeam(appState.oppTeamId),  match.oppScore,  match.userScore]].forEach(([side, team, mySc, opSc]) => {
    if (mySc < opSc) {
      ensureTeamCoordinators(team);
      const hcObj = getHcTraitObj(team.coach && team.coach.trait);
      const hcIq = (team.coach && team.coach.iq) || 78;
      const ocIq = (team.oc && team.oc.iq) || 78;
      const syn = getCoachSynergyInfo(team);
      let adj = 0.006 + (hcObj.htBonus || 0.008) + (hcIq - 75) * 0.0006 + (ocIq - 75) * 0.0004 + ((syn.ocMatch || syn.dcMatch) ? 0.004 : 0);
      adj = Math.max(0, Math.min(0.042, adj));
      match.halftimeAdj[side] = Number(adj.toFixed(4));
      if (adj >= 0.014) {
        notes.push(`${team.abbr} HC ${team.coach.name}がハーフタイム修正(+${(adj*100).toFixed(1)}%)`);
      }
    }
  });
  return notes.join(' / ');
}

// 共通の試合状況・全選手能力コンテキスト算出（v53: 未反映能力をすべてプレー成否へ統合）
function buildPlayContextModifiers(mode, offTeam, defTeam, offPlay) {
  const offR = calcTeamRatings(offTeam), defR = calcTeamRatings(defTeam);
  const offSide = (offTeam.id === appState.userTeamId) ? 'user' : 'opp';
  const defSide = offSide === 'user' ? 'opp' : 'user';
  const offSc = offSide === 'user' ? match.userScore : match.oppScore;
  const defSc = offSide === 'user' ? match.oppScore : match.userScore;
  const scoreDiff = offSc - defSc;

  const homeIdNow = (match.seasonContext && !match.seasonContext.userIsHome) ? appState.oppTeamId : appState.userTeamId;
  const isOffHome = (offTeam.id === homeIdNow);
  const isLate = (match.quarter >= 3);
  const isClutch = ((match.quarter === 3 && match.clockSec <= 150) || match.quarter === 4) && Math.abs(scoreDiff) <= 16;
  const isTwoMin = (match.quarter === 2 || match.quarter === 4) && match.clockSec <= 120;
  const cat = (offPlay && offPlay.category) || 'mid';
  const isLeadSoft = (match.quarter >= 3 && scoreDiff <= -10 && scoreDiff >= -17);

  // 1. ホーム活用力 / アウェイ逆境耐性（ホーム逆転率~24% vs アウェー~20%の自然な差）
  const htaMod = isOffHome
    ? (((offR.homeMastery || 75) - 74) * 0.0014 + 0.007)
    : (((offR.roadResilience || 75) - 76) * 0.0012 - 0.007);
  const defHta = !isOffHome
    ? (((defR.homeMastery || 75) - 74) * 0.0012 + 0.006)
    : (((defR.roadResilience || 75) - 76) * 0.0010 - 0.006);

  // 2. 後半スタミナ・層の厚さ（rosterDepth）
  const depthMod = isLate ? (((offR.rosterDepth || 75) - (defR.rosterDepth || 75)) * 0.0020) : 0;

  // 3. クラッチ＆指揮官の情熱（specials.clutch / ratings.clutch / HC特性）
  const qbP = getPosPlayer(offTeam, 'QB');
  const rbP = getPosPlayer(offTeam, 'RB');
  const priId = (offPlay && offPlay.primary) || 'WR1';
  const recP = priId === 'WR2' ? getPosPlayer(offTeam, 'WR', 1)
             : (priId === 'WR3' ? getPosPlayer(offTeam, 'WR', 2)
             : (priId === 'TE' ? getPosPlayer(offTeam, 'TE', 0) : getPosPlayer(offTeam, 'WR', 0)));
  const olP = getPosPlayer(offTeam, 'OL');
  const dlP = getPosPlayer(defTeam, 'DL');
  const dbP = getPosPlayer(defTeam, 'DB');

  let clutchMod = 0;
  if (isClutch || isTwoMin) {
    const keyClutch = mode === 'pass' ? ((qbP.specials && qbP.specials.clutch) || 72) : ((rbP.specials && rbP.specials.clutch) || 72);
    const offClutch = (offR.clutch || 75) * 0.65 + keyClutch * 0.35;
    const defClutch = (defR.clutch || 75);
    clutchMod = (offClutch - defClutch) * 0.0026;
    if (scoreDiff < 0) {
      const hcTr = (offTeam.coach && offTeam.coach.trait) || 'off_maestro';
      const passion = ['clutch_master','motivator','gambler'].includes(hcTr) ? 0.010 : 0.004;
      clutchMod += passion + (isOffHome ? 0.006 : 0);
    }
  }

  // 4. モメンタム＆ケミストリー＆スター性＆ハーフタイム修正＆リード側ソフトゾーン
  const mm = match.momentum || { user: 0, opp: 0 };
  const momMod = ((mm[offSide] || 0) - (mm[defSide] || 0)) * 0.020;
  const chemMod = ((offR.chemistry || 75) - (defR.chemistry || 75)) * 0.0012 + ((offR.starAura || 0) - (defR.starAura || 0)) * 0.005;
  const htObj = match.halftimeAdj || { user: 0, opp: 0 };
  const htMod = isLate ? ((htObj[offSide] || 0) - (htObj[defSide] || 0)) : 0;
  const softZoneMod = (isLeadSoft && mode === 'pass' && (cat === 'short' || cat === 'mid')) ? 0.018 : 0;

  // 5. メンタリティ（poise）によるターンオーバー抑止
  const keyPoise = mode === 'pass' ? ((qbP.specials && qbP.specials.poise) || 72) : ((rbP.specials && rbP.specials.poise) || 72);
  const poiseToMul = Math.max(0.65, Math.min(1.35, 1.0 - (keyPoise - 75) * 0.012 - (isOffHome ? 0.05 : -0.05)));

  const offAdapt = evaluatePlayAdaptation(offTeam, defTeam, offPlay, true);
  const defAdapt = evaluatePlayAdaptation(defTeam, offTeam, activeDefPlayObj, false);
  const toBuffMod = (match.offTimeoutBuff && match.offTimeoutBuff.side === offSide) ? (match.offTimeoutBuff.bonus || 0.09) : 0;
  const adaptMod = Math.max(-0.14, Math.min(0.18, (offAdapt.mod - defAdapt.mod) * 0.72 + toBuffMod));

  return {
    offR, defR, qbP, rbP, recP, olP, dlP, dbP, cat,
    htaMod, defHta, depthMod, clutchMod, momMod, chemMod, htMod, softZoneMod, poiseToMul,
    offAdapt, defAdapt, adaptMod
  };
}

// NFLラッシング8段階分布（v53: OL blk/pwr・RB pwr/agi/weightKg vs DL/DB tak・クラッチ・モメンタム・層・HTA全面統合）
function planNflRushOutcome(offTeam, defTeam, offPlay, matchupMod) {
  const c = buildPlayContextModifiers('run', offTeam, defTeam, offPlay);
  const baseDiff = ((c.offR.runOff || 75) - (c.defR.runDef || 75)) * 0.0038;
  const olBlk = (c.olP.stats && c.olP.stats.blk) || 74, olPwr = (c.olP.stats && c.olP.stats.pwr) || 74;
  const dlTak = (c.dlP.stats && c.dlP.stats.tak) || 74, dlPwr = (c.dlP.stats && c.dlP.stats.pwr) || 74;
  const rbPwr = (c.rbP.stats && c.rbP.stats.pwr) || 74, rbAgi = (c.rbP.stats && c.rbP.stats.agi) || 74;
  const dbTak = (c.dbP.stats && c.dbP.stats.tak) || 72;
  const rbWt  = c.rbP.weightKg || 98;

  const trenchRun = ((olBlk * 0.6 + olPwr * 0.4) - (dlTak * 0.5 + dlPwr * 0.5)) * 0.0022;
  const physRun   = ((rbPwr * 0.5 + rbAgi * 0.5 + (rbWt - 98) * 0.55) - dlTak) * 0.0018;
  const e = Math.max(-0.20, Math.min(0.20,
    (matchupMod || 0) * 0.48 + baseDiff + trenchRun + physRun +
    c.htaMod - c.defHta + c.depthMod + c.clutchMod + c.momMod + c.chemMod + c.htMod + (c.adaptMod || 0)
  ));
  const tflShift = -trenchRun * 0.55;
  const bigShift = Math.max(-0.02, (rbAgi - dbTak) * 0.0008 + c.momMod * 0.22);

  const bins = [
    [Math.max(0.04, 0.105 - e * 0.25 + tflShift), () => -randChoice([1, 2, 2, 3, 4])],
    [Math.max(0.04, 0.085 - e * 0.15),            () => 0],
    [Math.max(0.10, 0.225 - e * 0.10),            () => randChoice([1, 2])],
    [0.23,                                        () => randChoice([3, 4])],
    [Math.max(0.08, 0.145 + e * 0.15),            () => randChoice([5, 6])],
    [Math.max(0.05, 0.095 + e * 0.15),            () => randChoice([7, 8, 9])],
    [Math.max(0.03, 0.085 + e * 0.16 + bigShift), () => Math.floor(10 + Math.pow(Math.random(), 1.75) * 9.9)],
    [Math.max(0.01, 0.028 + e * 0.06 + bigShift * 0.5), () => Math.floor(20 + Math.pow(Math.random(), 2.7) * 22.0)]
  ];
  let targetYds = sampleWeightedNfl(bins);
  const maxRem = Math.max(1, 100 - match.losYard);
  if (targetYds > maxRem) targetYds = maxRem;
  if (match.losYard + targetYds < -4) targetYds = -4 - match.losYard;

  const isWet = weather && ['light_rain','heavy_rain','storm','blizzard','light_snow'].includes(weather.type);
  const fumRate = 0.0145 * (isWet ? 1.25 : 1.0) * c.poiseToMul * Math.max(0.75, 1.0 - (rbPwr - 75) * 0.006);
  const isFumble = Math.random() < fumRate;
  return { mode: 'run', targetYds, isFumble, resolved: false };
}

// NFLパッシング8段階分布（v53: passPro vs passRush・WR cth/heightCm・QB tha/thp/poise・クラッチ・モメンタム全面統合）
function planNflPassOutcome(offTeam, defTeam, offPlay, matchupMod) {
  const c = buildPlayContextModifiers('pass', offTeam, defTeam, offPlay);
  const baseDiff   = ((c.offR.passOff || 75) - (c.defR.passCov || 75)) * 0.0036;
  const trenchPass = ((c.offR.passPro || 75) - (c.defR.passRush || 75)) * 0.0032;
  const qbTha = (c.qbP.stats && c.qbP.stats.tha) || 75;
  const qbThp = (c.qbP.stats && c.qbP.stats.thp) || 75;
  const wrCth = (c.recP.stats && c.recP.stats.cth) || 75;
  const wrH   = c.recP.heightCm || 186;
  const dbH   = c.dbP.heightCm || 182;

  const airSkill = (qbTha - 75) * 0.0022 + (wrCth - 75) * 0.0024 + (wrH - dbH) * 0.0018;
  const deepArm  = c.cat === 'long' ? (qbThp - 75) * 0.0028 : (qbThp - 75) * 0.0008;

  const e = Math.max(-0.20, Math.min(0.22,
    (matchupMod || 0) * 0.46 + baseDiff + trenchPass * 0.45 + airSkill + deepArm +
    c.htaMod - c.defHta + c.depthMod + c.clutchMod + c.momMod + c.chemMod + c.htMod + c.softZoneMod + (c.adaptMod || 0)
  ));
  const catDeep = c.cat === 'long' ? 0.028 : (c.cat === 'short' ? -0.025 : 0.0);
  const offW = getEffectiveWeatherForTeam(offTeam, weather);
  const wPen = Math.max(0, (1.0 - (offW.passMod || 1.0)) * 0.25);
  const sackShift = Math.max(-0.045, Math.min(0.055, -trenchPass * 1.25));

  const wNeg   = Math.max(0.04, 0.098 - e * 0.16 + wPen * 0.10 + sackShift);
  const wInc   = Math.max(0.18, 0.345 - e * 0.34 - (wrCth - 75) * 0.0018 + wPen + (c.cat === 'long' ? 0.06 : (c.cat === 'short' ? -0.06 : 0)));
  const w1_4   = Math.max(0.04, 0.088 + (c.cat === 'long' ? -0.03 : (c.cat === 'short' ? 0.035 : 0)));
  const w5_9   = Math.max(0.09, 0.164 + (c.cat === 'long' ? -0.02 : (c.cat === 'short' ? 0.025 : 0)) + e * 0.10);
  const w10_14 = Math.max(0.06, 0.128 + e * 0.13);
  const w15_19 = Math.max(0.04, 0.074 + e * 0.11 + catDeep * 0.3);
  const w20_29 = Math.max(0.03, 0.072 + e * 0.12 + catDeep * 0.5 + c.momMod * 0.18);
  const w30p   = Math.max(0.012, 0.036 + e * 0.08 + catDeep * 0.5 + deepArm * 0.35 + c.momMod * 0.12);

  const bins = [
    [wNeg,   () => Math.random() < 0.68 ? { outcome: 'sack', yds: -randIntRange(4, 9) } : { outcome: 'comp', yds: -randIntRange(1, 2) }],
    [wInc,   () => ({ outcome: Math.random() < 0.34 ? 'pbu' : 'inc', yds: 0 })],
    [w1_4,   () => ({ outcome: 'comp', yds: randIntRange(1, 4) })],
    [w5_9,   () => ({ outcome: 'comp', yds: randIntRange(5, 9) })],
    [w10_14, () => ({ outcome: 'comp', yds: randIntRange(10, 14) })],
    [w15_19, () => ({ outcome: 'comp', yds: randIntRange(15, 19) })],
    [w20_29, () => ({ outcome: 'comp', yds: randIntRange(20, 29) })],
    [w30p,   () => ({ outcome: 'comp', yds: Math.floor(30 + Math.pow(Math.random(), 2.0) * 24.0) })]
  ];
  const res = sampleWeightedNfl(bins);
  let outcome = res.outcome;
  let targetYds = res.yds;

  // ターンオーバー率（QB tha / WR cth / poise を反映）
  if (outcome === 'inc' || outcome === 'pbu') {
    const intBase = 0.023 * c.poiseToMul * Math.max(0.55, 1.0 - (qbTha - 75) * 0.015 - (wrCth - 75) * 0.005);
    const intProbGivenInc = Math.min(0.16, intBase / Math.max(0.18, wInc));
    if (Math.random() < intProbGivenInc) outcome = 'int';
  } else if (outcome === 'sack') {
    if (Math.random() < 0.115 * c.poiseToMul) outcome = 'fumble';
  }

  const maxRem = Math.max(1, 100 - match.losYard);
  if (outcome === 'comp' && targetYds > maxRem) targetYds = maxRem;
  if (match.losYard + targetYds < -6) targetYds = -6 - match.losYard;

  return { mode: 'pass', outcome, targetYds, isFumble: outcome === 'fumble', resolved: false };
}

function setupFormation() {
  if (animId) cancelAnimationFrame(animId);
  isSimulating = false; playFinished = false; simTime = 0;
  handoffDone = false; passThrown = false; brokenTackles = 0; scrollYdsAccum = 0; match.playStartLosYard = match.losYard; match.playStartToGo = match.toGo; tackleSequence = null; preSnapState = null; qbScrambling = false; qbReadIdx = 0; hitStopTimer = 0; cameraShake = { timer: 0, dur: 0.2, intensity: 0 }; isHighlightSlowMo = false; longPassRoarDone = false;
  effects = []; turfBits = []; floatTag = null;
  initCrowdAndEnvironment();

  const offTeam = getActiveOffTeam(), defTeam = getActiveDefTeam();
  const offRatings = calcTeamRatings(offTeam);
  const defRatings = calcTeamRatings(defTeam);

  const allOff = getTeamOffensePlays(offTeam);
  const allDef = getTeamDefensePlays(defTeam);
  // v81: ②コーチ提案モードでは先出し済み作戦やユーザー選択を上書きしない（未選択時のみ補完）
  if (match.possession === 'user' && !match.selectedOffPlayId && allOff.length > 0) {
    match.selectedOffPlayId = allOff[0].id;
  }
  if (match.possession === 'opp' && !match.selectedDefPlayId && allDef.length > 0) {
    match.selectedDefPlayId = allDef[0].id;
  }
  activeOffPlay = match.possession === 'user'
    ? (allOff.find(p => p.id === match.selectedOffPlayId) || allOff[0])
    : pickCpuOffensePlay();

  activeDefPlayObj = match.possession === 'user'
    ? pickCpuDefenseObj()
    : (allDef.find(d => d.id === match.selectedDefPlayId) || allDef[0]);

  // 作戦・シチュエーション別スペシャリスト起用ヒント決定
  const isGoalOrHeavyRun = activeOffPlay.type === 'run' && (match.losYard >= 88 || activeOffPlay.formation === 'Jumbo' || activeOffPlay.formation === 'I-Form' || activeOffPlay.name.includes('パワー') || activeOffPlay.name.includes('ダイブ') || activeOffPlay.name.includes('ブラスト'));
  const rbHint = isGoalOrHeavyRun ? 'power_run' : (activeOffPlay.type === 'run' || activeOffPlay.name.includes('スクリーン') ? 'speed_run' : 'ovr');
  const wrHint = activeOffPlay.category === 'long' ? 'deep_wr' : ((activeOffPlay.category === 'short' || match.down === 3) ? 'short_wr' : 'ovr');
  const defFrontHint = (activeDefPlayObj.concept === 'runstop' || activeDefPlayObj.formation === 'Goal Line' || activeDefPlayObj.formation === '46 Bear') ? 'run_front' : 'ovr';
  const defDbHint = (activeDefPlayObj.formation === 'Dime' || activeDefPlayObj.formation === 'Prevent' || activeDefPlayObj.concept === 'zone') ? 'pass_cov' : 'ovr';

  const usedOff = new Set();
  const qbP  = selectPlayerForPlay(offTeam, 'QB', usedOff, 'ovr', 0);
  const rbP  = selectPlayerForPlay(offTeam, isGoalOrHeavyRun ? 'RB_POWER' : 'RB', usedOff, rbHint, 0);
  const wr1P = selectPlayerForPlay(offTeam, 'WR', usedOff, wrHint, 0);
  const wr2P = selectPlayerForPlay(offTeam, 'WR', usedOff, wrHint, 1);
  const wr3P = selectPlayerForPlay(offTeam, 'WR', usedOff, 'short_wr', 2);
  const teP  = selectPlayerForPlay(offTeam, 'TE', usedOff, isGoalOrHeavyRun ? 'power_run' : 'short_wr', 0);
  const ol0 = selectPlayerForPlay(offTeam,'OL',usedOff,'ovr',0); // C
  const ol3 = selectPlayerForPlay(offTeam,'OL',usedOff,'ovr',1); // LT
  const ol4 = selectPlayerForPlay(offTeam,'OL',usedOff,'ovr',2); // RT

  const usedDef = new Set();
  const dl0 = selectPlayerForPlay(defTeam,'DL',usedDef,defFrontHint,0), dl1 = selectPlayerForPlay(defTeam,'DL',usedDef,defFrontHint,1), dl2 = selectPlayerForPlay(defTeam,'DL',usedDef,defFrontHint,2), dl3 = selectPlayerForPlay(defTeam,'DL',usedDef,defFrontHint,3);
  const lb0 = selectPlayerForPlay(defTeam,'LB',usedDef,defFrontHint,0), lb1 = selectPlayerForPlay(defTeam,'LB',usedDef,defFrontHint,1), lb2 = selectPlayerForPlay(defTeam,'LB',usedDef,defFrontHint,2);
  const cb0 = selectPlayerForPlay(defTeam,'CB',usedDef,defDbHint,0), cb1 = selectPlayerForPlay(defTeam,'CB',usedDef,defDbHint,1), cb2 = selectPlayerForPlay(defTeam,'CB',usedDef,defDbHint,2);
  const s0  = selectPlayerForPlay(defTeam,'S',usedDef,defDbHint,0),  s1  = selectPlayerForPlay(defTeam,'S',usedDef,defDbHint,1);

  // スター性オーラ・ケミストリー・層の厚さ(後半スタミナ)・リカバリー施設・天候耐性・HTA・疲労度によるスピード補正
  const isLateHalf = (match.quarter >= 3);
  const offRecLv = getFacilityLevel(offTeam, 'recovery');
  const defRecLv = getFacilityLevel(defTeam, 'recovery');
  const offDepthMod = isLateHalf ? ((offRatings.rosterDepth - 72) * 0.0014 + offRecLv * 0.009) : 0;
  const defDepthMod = isLateHalf ? ((defRatings.rosterDepth - 72) * 0.0014 + defRecLv * 0.009) : 0;
  const homeIdNow = (match.seasonContext && !match.seasonContext.userIsHome) ? appState.oppTeamId : appState.userTeamId;
  const offHtaMod = (offTeam.id === homeIdNow) ? matchHTA.homeBonus * 0.45 : -matchHTA.awayPenalty * 0.45;
  const defHtaMod = (defTeam.id === homeIdNow) ? matchHTA.homeBonus * 0.45 : -matchHTA.awayPenalty * 0.45;

  const offEffW = getEffectiveWeatherForTeam(offTeam, weather);
  const defEffW = getEffectiveWeatherForTeam(defTeam, weather);

  const offEconSpd = 1 + ((getCityEconomyProfile(offTeam).physBonus || 0) * 0.009);
  const defEconSpd = 1 + ((getCityEconomyProfile(defTeam).physBonus || 0) * 0.009);
  const offAuraMul = (1 + (offRatings.starAura + (offRatings.chemistry - 72) * 0.15) * 0.005 + offDepthMod + offHtaMod) * offEffW.speedMod * offEconSpd;
  const defAuraMul = (1 + (defRatings.starAura + (defRatings.chemistry - 72) * 0.15) * 0.005 + defDepthMod + defHtaMod) * defEffW.speedMod * defEconSpd;
  const spd = (base, p, mul = 1, teamId = null) => {
    const bVal = teamId ? getPlayerBurstBonus(teamId, p.id) : 0;
    const fm = getFatigueMultipliers(p.id);
    const injM = getPlayerInjuryStatMul(p);
    const effSpd = Math.min(99, ((p.stats.spd || 70) + bVal) * fm.statMul * injM);
    const effAcc = Math.min(99, ((p.stats.acc || 70) + bVal) * fm.statMul * injM);
    return base * (0.82 + ((effSpd * 0.65 + effAcc * 0.35) / 100) * 0.34) * mul;
  };
  const makeEffStats = (p) => {
    const injM = getPlayerInjuryStatMul(p);
    if (injM >= 0.999) return p.stats;
    const out = {};
    Object.keys(p.stats || {}).forEach(k => { out[k] = Math.max(40, Math.round((p.stats[k] || 70) * injM)); });
    return out;
  };
  const mid = FIELD_W / 2, ly = LOS_SCREEN_Y;

  // フォーメーション＆作戦相性の評価（作戦室の理解度補正を反映）
  activeMatchup = evaluateTacticalMatchup(activeOffPlay, activeDefPlayObj);
  const offWarLv = getFacilityLevel(offTeam, 'warroom');
  const defWarLv = getFacilityLevel(defTeam, 'warroom');
  const facTactMod = (offWarLv - defWarLv) * 0.018;
  // クラブハウス作戦会議・トレーニングによる習熟度ブースト適用
  const wt = appState.weeklyTraining || { offIds:[], defIds:[] };
  const offMastered = (match.possession === 'user') && wt.offIds.includes(activeOffPlay.id);
  const defMastered = (match.possession === 'opp') && wt.defIds.includes(activeDefPlayObj.id);
  const trainMod = (offMastered ? 0.08 : 0) - (defMastered ? 0.08 : 0);
  const offFavInfo = getTeamFavoriteFormations(offTeam);
  const defFavInfo = getTeamFavoriteFormations(defTeam);
  const offFavForm = offFavInfo.off.includes(activeOffPlay.formation);
  const defFavForm = defFavInfo.def.includes(activeDefPlayObj.formation);
  const favFormMod = (offFavForm ? offFavInfo.offBonus : 0) - (defFavForm ? defFavInfo.defBonus : 0);

  const mmNow = match.momentum || { user: 0, opp: 0 };
  const offMom = match.possession === 'user' ? mmNow.user : mmNow.opp;
  const defMom = match.possession === 'user' ? mmNow.opp : mmNow.user;
  const momMod = (offMom - defMom) * 0.018;
  activeMatchup.offMastered = offMastered;
  activeMatchup.defMastered = defMastered;
  activeMatchup.offFavForm = offFavForm;
  activeMatchup.defFavForm = defFavForm;
  activeMatchup.mod = Math.max(-0.32, Math.min(0.32, activeMatchup.mod + facTactMod + trainMod + favFormMod + momMod));
  activeMatchup.pct = Math.round(activeMatchup.mod * 100);
  if (offMastered) activeMatchup.badge = `🔥習熟UP (+${activeMatchup.pct}%)`;
  else if (defMastered) activeMatchup.badge = `🔥守備習熟 (${activeMatchup.pct}%)`;
  else if (offFavForm && !defFavForm) activeMatchup.badge = `⭐得意隊形 (+${activeMatchup.pct}%)`;
  else if (defFavForm && !offFavForm) activeMatchup.badge = `⭐守備得意 (${activeMatchup.pct}%)`;

  // 攻撃フォーメーションに応じた動的初期配置（25人ロースター実選手参照付き）
  const oCoords = getOffenseFormationCoords(activeOffPlay.formation);
  const oPos = (id) => oCoords[id] || [mid, ly + 2];

  offense = [
    { id:'C',  num:ol0.num,  role:'OL', x:oPos('C')[0],  y:oPos('C')[1],  speed:spd(3.8,ol0,offAuraMul),  stats:makeEffStats(ol0),  specials:ol0.specials,  rosterRef:ol0,  teamRef:offTeam, waypoints:[] },
    { id:'LT', num:ol3.num,  role:'OL', x:oPos('LT')[0], y:oPos('LT')[1], speed:spd(3.9,ol3,offAuraMul),  stats:makeEffStats(ol3),  specials:ol3.specials,  rosterRef:ol3,  teamRef:offTeam, waypoints:[] },
    { id:'RT', num:ol4.num,  role:'OL', x:oPos('RT')[0], y:oPos('RT')[1], speed:spd(3.9,ol4,offAuraMul),  stats:makeEffStats(ol4),  specials:ol4.specials,  rosterRef:ol4,  teamRef:offTeam, waypoints:[] },
    { id:'TE', num:teP.num,  role:'TE', x:oPos('TE')[0],  y:oPos('TE')[1],  speed:spd(6.4,teP,offAuraMul),  stats:makeEffStats(teP),  specials:teP.specials,  rosterRef:teP,  teamRef:offTeam, waypoints:[] },
    { id:'QB', num:qbP.num,  role:'QB', x:oPos('QB')[0],  y:oPos('QB')[1],  speed:spd(5.4,qbP,offAuraMul,offTeam.id),  stats:makeEffStats(qbP),  specials:qbP.specials,  rosterRef:qbP,  teamRef:offTeam, waypoints:[] },
    { id:'RB', num:rbP.num,  role:'RB', x:oPos('RB')[0],  y:oPos('RB')[1],  speed:spd(7.6,rbP,offAuraMul,offTeam.id),  stats:makeEffStats(rbP),  specials:rbP.specials,  rosterRef:rbP,  teamRef:offTeam, waypoints:[] },
    { id:'WR1',num:wr1P.num, role:'WR', x:oPos('WR1')[0], y:oPos('WR1')[1], speed:spd(8.3,wr1P,offAuraMul,offTeam.id), stats:makeEffStats(wr1P), specials:wr1P.specials, rosterRef:wr1P, teamRef:offTeam, waypoints:[] },
    { id:'WR2',num:wr2P.num, role:'WR', x:oPos('WR2')[0], y:oPos('WR2')[1], speed:spd(8.1,wr2P,offAuraMul,offTeam.id), stats:makeEffStats(wr2P), specials:wr2P.specials, rosterRef:wr2P, teamRef:offTeam, waypoints:[] },
    { id:'WR3',num:wr3P.num, role:'WR', x:oPos('WR3')[0], y:oPos('WR3')[1], speed:spd(7.9,wr3P,offAuraMul,offTeam.id), stats:makeEffStats(wr3P), specials:wr3P.specials, rosterRef:wr3P, teamRef:offTeam, waypoints:[] }
  ];
  offense.forEach(p => { p.startX = p.x; p.startY = p.y; p.vx = 0; p.vy = 0; p.engaged = false; p.throwAnim = 0; p.jumpTimer = 0; p.diveTimer = 0; p.diveCd = 0; p.downed = false; p.fallProg = 0; p.fallDir = 1; p.isMotion = false; p.trail = []; });

  // 守備フォーメーションに応じた動的初期配置（25人ロースター実選手参照付き）
  const defRefMap = {
    DE1:dl0, DT1:dl1, DT2:dl2, DE2:dl3,
    MLB:lb0, OLB:lb1, NB:cb2,
    CB1:cb0, CB2:cb1, SS:s0, FS:s1
  };
  const defLayout = getDefenseFormationCoords(activeDefPlayObj.formation, activeDefPlayObj);
  defense = defLayout.map(d => {
    const pRef = (d.id === 'NB' && d.role === 'LB') ? lb2 : (defRefMap[d.id] || lb0);
    const baseSpd = d.role === 'DL' ? 5.1 : (d.role === 'LB' ? 6.8 : 8.0);
    return {
      ...d,
      startX: d.x,
      startY: d.y,
      num: pRef.num,
      speed: spd(baseSpd, pRef, defAuraMul, defTeam.id),
      stats: makeEffStats(pRef),
      specials: pRef.specials,
      rosterRef: pRef,
      teamRef: defTeam,
      stunTimer: 0, vx: 0, vy: 0, engaged: false, diveTimer: 0, diveCd: 0, diveDx: 0, diveDy: 0, downed: false, fallProg: 0, fallDir: -1, jumpTimer: 0, breakDelay: 0, trail: []
    };
  });

  trailAccum = 0;
  camera.zoom = 1.0; camera.targetZoom = 1.0;
  if (camera.mode === 'top') {
    camera.cx = FIELD_W / 2; camera.cy = VISIBLE_H / 2;
  } else {
    camera.cx = FIELD_W / 2; camera.cy = LOS_SCREEN_Y + 1.5;
  }
  camera.targetCx = camera.cx; camera.targetCy = camera.cy;

  offense.filter(p => p.role === 'OL').forEach(ol => {
    if (activeOffPlay.type === 'run') {
      const pushX = ol.id === 'C' ? -0.4 : (ol.x < mid ? -0.8 : 0.9);
      ol.waypoints = [{ x: ol.startX + pushX, y: ly - 1.8 }];
    } else {
      const dropY = (ol.id === 'LT' || ol.id === 'RT') ? 2.5 : 1.6;
      ol.waypoints = [{ x: ol.startX * 0.97 + mid * 0.03, y: ly + dropY }];
    }
  });
  const parseWaypointsSafe = (rawPts) => {
    if (!Array.isArray(rawPts)) return [];
    const out = [];
    for (let i = 0; i < rawPts.length; i++) {
      const pt = rawPts[i];
      if (!pt) continue;
      const rx = Array.isArray(pt) ? Number(pt[0]) : Number(pt.x);
      const ry = Array.isArray(pt) ? Number(pt[1]) : Number(pt.y);
      if (Number.isFinite(rx) && Number.isFinite(ry)) {
        out.push({
          x: Math.max(1.8, Math.min(FIELD_W - 1.8, rx)),
          y: Math.max(SCENERY_H_YD + 0.8, Math.min(VISIBLE_H - 0.8, ry))
        });
      }
    }
    return out;
  };
  const qb = offense.find(p => p.id === 'QB');
  const qbPts = parseWaypointsSafe(activeOffPlay.routes && activeOffPlay.routes.QB);
  if (qbPts.length > 0) {
    qb.waypoints = qbPts;
  } else {
    qb.waypoints = activeOffPlay.type === 'run'
      ? [{ x: mid - 0.5, y: Math.max(qb.y + 1.2, ly + 4.8) }]
      : [{ x: mid, y: Math.max(qb.y + 1.8, ly + 7.4) }];
  }
  ['RB','WR1','WR2','WR3','TE'].forEach(id => {
    const p = offense.find(o => o.id === id);
    if (!p) return;
    let wps = parseWaypointsSafe(activeOffPlay.routes && activeOffPlay.routes[id]);
    if (wps.length === 0) {
      // 安全フォールバック：ルート欠落時も決して静止させない
      if (activeOffPlay.type === 'run' && activeOffPlay.primary === id) {
        wps = [
          { x: Math.max(3.5, Math.min(FIELD_W - 3.5, mid + (p.x >= mid ? 1.5 : -1.5))), y: ly + 3.5 },
          { x: Math.max(3.5, Math.min(FIELD_W - 3.5, mid + (p.x >= mid ? 2.5 : -2.5))), y: ly - 15.0 }
        ];
      } else if (id === 'RB') {
        const flatX = p.x < mid ? Math.max(4.5, p.x - 8) : Math.min(FIELD_W - 4.5, p.x + 8);
        wps = [{ x: flatX, y: ly + 3.2 }, { x: flatX, y: ly - 4.5 }];
      } else {
        wps = [{ x: Math.max(3.0, Math.min(FIELD_W - 3.0, p.x)), y: Math.max(SCENERY_H_YD + 2.0, ly - 10.0) }];
      }
    }
    p.waypoints = wps;
  });

  const centerP = offense.find(p => p.id === 'C') || qb;
  ball = {
    x: centerP.x, y: centerP.y - 0.35, z: 0, holder: centerP, inAir: false,
    startX:0, startY:0, targetX:0, targetY:0, flightDur:0, flightEl:0, arcH:0, targetRec:null, angle:0, spin:0,
    trail: []
  };
  const audNow = ensurePreSnapAudible();
  const curPid = (match.possession === 'user' ? (activeOffPlay && activeOffPlay.id) : (activeDefPlayObj && activeDefPlayObj.id)) || null;
  if (audNow.playId !== curPid) {
    resetPreSnapAudible();
    match.preSnapAudible.playId = curPid;
  } else {
    applyPreSnapAudibleToFormation();
  }
  const _sbUnlock = document.getElementById('snap-btn');
  const _cfSbUnlock = document.getElementById('cf-snap-btn');
  if (_sbUnlock) _sbUnlock.disabled = !!halftimeAnimState;
  if (_cfSbUnlock) _cfSbUnlock.disabled = !!halftimeAnimState;
  if (typeof updateExpandedTacticsHud === 'function') updateExpandedTacticsHud();
  renderGame();
}

function renderGame() {
  if (camera.mode === 'madden' || camera.mode === 'wide' || camera.mode === 'ground') {
    renderGame3D();
    return;
  }
  const ctx = gCtx, w = gCssW, h = gCssH, s = gScale;
  ctx.clearRect(0, 0, w, h);

  // ダイナミックカメラ変換＋カメラシェイクの適用
  ctx.save();
  if (cameraShake.timer > 0 && cameraShake.dur > 0) {
    const mag = cameraShake.intensity * (cameraShake.timer / cameraShake.dur);
    ctx.translate((Math.random() * 2 - 1) * mag, (Math.random() * 2 - 1) * mag * 0.85);
  }
  ctx.translate(w / 2, h / 2);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.cx * s, -camera.cy * s);

  const homeTeam = (match && match.isNeutralSite && match.neutralHostTeamId && getTeam(match.neutralHostTeamId)) ? getTeam(match.neutralHostTeamId) : getTeam(matchKitState.homeId || appState.userTeamId);
  const offTeam = getRenderTeamForMatch(getActiveOffTeam()), defTeam = getRenderTeamForMatch(getActiveDefTeam());
  const sceneryPx = SCENERY_H_YD * s;

  // 1. スタジアム2層スタンド・LED・風景
  drawStadiumScenery(ctx, w, sceneryPx, homeTeam, weather, ambientTime);

  // 2. 32球団固有フィールド芝（刈り跡パターン＋エンドゾーン）
  const hSpecTop = getStadiumSpec(homeTeam);
  let cEven = hSpecTop.cEven || '#166534', cOdd = hSpecTop.cOdd || '#15803d';
  if (weather.type === 'blizzard' || weather.type === 'light_snow') { cEven = '#38705b'; cOdd = '#43816a'; }

  const topYard = match.losYard + (LOS_SCREEN_Y - SCENERY_H_YD);
  let yard50ScreenY = null;
  let oppEzBottomY = null;

  for (let yYd = SCENERY_H_YD; yYd < VISIBLE_H; yYd += 1) {
    const actualYd = Math.floor(topYard - (yYd - SCENERY_H_YD));
    const py = yYd * s;
    if (actualYd >= 100) {
      ctx.fillStyle = homeTeam.endzoneColor || defTeam.color1;
      oppEzBottomY = py + s;
    } else if (actualYd < 0) {
      ctx.fillStyle = offTeam.color1;
    } else {
      ctx.fillStyle = Math.floor(actualYd / 5) % 2 === 0 ? cEven : cOdd;
    }
    ctx.fillRect(0, py, w, s + 0.9);
    if (actualYd === 50 && yard50ScreenY === null) yard50ScreenY = py;
  }

  // エンドゾーンのチーム名タイポグラフィ
  if (oppEzBottomY !== null && oppEzBottomY > sceneryPx + 14) {
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.font = `900 ${Math.round(s * 3.8)}px sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(homeTeam.name.toUpperCase(), w / 2, (sceneryPx + oppEzBottomY) / 2);
    const hImgR = getHelmetImage(homeTeam, 'right'), hImgL = getHelmetImage(homeTeam, 'left');
    const hs = Math.min(s * 5.8, (oppEzBottomY - sceneryPx) * 0.82);
    const ezMidY = (sceneryPx + oppEzBottomY) / 2;
    ctx.globalAlpha = 0.78;
    if (hImgR.complete && hImgR.naturalWidth > 0) ctx.drawImage(hImgR, s * 3.5, ezMidY - hs / 2, hs, hs);
    if (hImgL.complete && hImgL.naturalWidth > 0) ctx.drawImage(hImgL, w - s * 3.5 - hs, ezMidY - hs / 2, hs, hs);
    ctx.restore();
  }

  // 50ヤード中央：チーム固有エンブレムSVG透かしロゴ
  if (yard50ScreenY !== null && yard50ScreenY > sceneryPx + 10 && yard50ScreenY < h - 10) {
    const logoImg = getMidfieldLogoImage(homeTeam);
    const logoSz = s * 9.6;
    ctx.save();
    ctx.globalAlpha = 0.34;
    if (logoImg && logoImg.complete && logoImg.naturalWidth > 0) {
      ctx.drawImage(logoImg, (w - logoSz) / 2, yard50ScreenY - logoSz / 2, logoSz, logoSz);
    } else {
      ctx.fillStyle = homeTeam.color1;
      ctx.beginPath(); ctx.arc(w / 2, yard50ScreenY, s * 4.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  // 積雪パッチ・水たまり（光沢付き）・荒れた芝
  surfacePatches.forEach(pt => {
    ctx.save();
    if (weather.type === 'blizzard' || weather.type === 'light_snow') {
      ctx.fillStyle = 'rgba(241, 245, 249, 0.34)';
    } else if (weather.type === 'rain') {
      ctx.fillStyle = 'rgba(125, 211, 252, 0.24)';
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 1;
    } else {
      ctx.fillStyle = 'rgba(120, 72, 32, 0.30)';
    }
    ctx.beginPath();
    ctx.ellipse(pt.x * s, pt.y * s, pt.rx * s, pt.ry * s, 0, 0, Math.PI * 2);
    ctx.fill();
    if (weather.type === 'rain') ctx.stroke();
    ctx.restore();
  });

  // サイドライン白枠 & チームベンチエリア
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.fillRect(0, sceneryPx, 3.2, h - sceneryPx);
  ctx.fillRect(w - 3.2, sceneryPx, 3.2, h - sceneryPx);

  // ヤードライン＆数字＆ハッシュマーク
  for (let yYd = SCENERY_H_YD; yYd <= VISIBLE_H; yYd += 1) {
    const actualYd = Math.round(topYard - (yYd - SCENERY_H_YD));
    const sy = yYd * s;
    if (actualYd >= 0 && actualYd <= 100) {
      if (actualYd % 5 === 0) {
        ctx.strokeStyle = (actualYd === 0 || actualYd === 100) ? '#fff' : (actualYd % 10 === 0 ? 'rgba(255,255,255,0.68)' : 'rgba(255,255,255,0.3)');
        ctx.lineWidth = (actualYd === 0 || actualYd === 100) ? 2.8 : (actualYd % 10 === 0 ? 1.5 : 1);
        ctx.beginPath(); ctx.moveTo(3, sy); ctx.lineTo(w - 3, sy); ctx.stroke();
        if (actualYd % 10 === 0 && actualYd > 0 && actualYd < 100) {
          const num = actualYd > 50 ? 100 - actualYd : actualYd;
          ctx.fillStyle = 'rgba(255,255,255,0.38)';
          ctx.font = `900 ${Math.max(10, Math.round(s * 1.9))}px sans-serif`;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(num, 5.2 * s, sy);
          ctx.fillText(num, w - 5.2 * s, sy);
        }
      }
      // ハッシュマーク
      ctx.strokeStyle = 'rgba(255,255,255,0.36)'; ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(w * 0.37, sy); ctx.lineTo(w * 0.395, sy);
      ctx.moveTo(w * 0.605, sy); ctx.lineTo(w * 0.63, sy);
      ctx.stroke();
    }
  }

  // LOS（青）＆ファーストダウン（黄）＆サイドラインチェーンクルー目印
  const losPx = LOS_SCREEN_Y * s;
  const fdPx = (LOS_SCREEN_Y - match.toGo) * s;
  ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(3, losPx); ctx.lineTo(w - 3, losPx); ctx.stroke();

  // v76: SNAP前の選択中作戦うっすら2Dプレビュー描画
  drawPreSnapPlayPreview(ctx, false, null, s);

  // サイドラインのダウンボックス（オレンジ目印）
  ctx.fillStyle = '#f97316';
  ctx.beginPath(); ctx.arc(w - 5, losPx, 4.2, 0, Math.PI * 2); ctx.fill();

  if (fdPx > sceneryPx) {
    ctx.strokeStyle = '#facc15'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(3, fdPx); ctx.lineTo(w - 3, fdPx); ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.beginPath(); ctx.arc(w - 5, fdPx, 4.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#facc15'; ctx.lineWidth = 1.2; ctx.setLineDash([2,2]);
    ctx.beginPath(); ctx.moveTo(w - 5, losPx); ctx.lineTo(w - 5, fdPx); ctx.stroke();
    ctx.setLineDash([]);
  }

  // プリスナップ演出オーバーレイ（2D上空ビュー）
  if (preSnapState && preSnapState.motionWr) {
    const mw = preSnapState.motionWr;
    ctx.save();
    ctx.strokeStyle = '#fb923c'; ctx.lineWidth = 2.4; ctx.setLineDash([4, 3]);
    ctx.beginPath(); ctx.moveTo(mw.x * s, mw.y * s); ctx.lineTo(preSnapState.motionTargetX * s, mw.y * s); ctx.stroke();
    ctx.restore();
  }

  // スナップ前の戦術ルート図
  if (!isSimulating && !preSnapState && !playFinished && match.possession === 'user' && activeOffPlay) {
    offense.forEach(p => {
      if (!p.waypoints || p.waypoints.length === 0 || p.role === 'OL') return;
      const isPri = p.id === activeOffPlay.primary, isSec = p.id === activeOffPlay.secondary;
      ctx.save();
      ctx.strokeStyle = isPri ? '#facc15' : (isSec ? '#38bdf8' : 'rgba(255,255,255,0.44)');
      ctx.lineWidth = isPri ? 2.6 : (isSec ? 2.0 : 1.3);
      if (!isPri) ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(p.startX * s, p.startY * s);
      p.waypoints.forEach(wp => ctx.lineTo(wp.x * s, Math.max(SCENERY_H_YD + 0.6, wp.y) * s));
      ctx.stroke();
      ctx.restore();
    });
  }

  // 芝の飛散パーティクル（タックル時）
  turfBits.forEach(tb => {
    const a = Math.max(0, 1 - tb.el / tb.dur);
    ctx.fillStyle = tb.col.replace('A', a.toFixed(2));
    ctx.fillRect(tb.x * s, tb.y * s, 2.6, 2.6);
  });

  // モーション・トレイル（残像ライン）描画
  if (isSimulating || playFinished) {
    drawMotionTrails(ctx, s, offTeam, defTeam);
  }

  // タックル直前の最も近いディフェンダーを特定
  let threatDef = null;
  if (isSimulating && ball && ball.holder) {
    let minD = 3.4;
    defense.forEach(d => {
      if (d.stunTimer > 0) return;
      const dd = Math.hypot(d.x - ball.holder.x, d.y - ball.holder.y);
      if (dd < minD) { minD = dd; threatDef = d; }
    });
  } else if (isSimulating && ball && ball.inAir) {
    let minD = 3.2;
    defense.forEach(d => {
      const dd = Math.hypot(d.x - ball.targetX, d.y - ball.targetY);
      if (dd < minD) { minD = dd; threatDef = d; }
    });
  }

  // 立体選手イラスト描画（重要選手のみ強調）＋タップ判定座標記録
  canvasPlayerHitboxes = [];
  const toScreenTop = (wx, wy) => ({
    x: w / 2 + (wx * s - camera.cx * s) * camera.zoom,
    y: h / 2 + (Math.max(SCENERY_H_YD * s + 6, wy * s) - camera.cy * s) * camera.zoom
  });
  defense.forEach(d => {
    const emp = (d === threatDef) ? 'tackler' : null;
    drawDetailedPlayer(ctx, d, defTeam, s, false, emp, ambientTime);
    if (d.rosterRef) {
      const pt = toScreenTop(d.x, d.y);
      canvasPlayerHitboxes.push({ x: pt.x, y: pt.y, r: Math.max(13, s * 1.2 * camera.zoom), player: d.rosterRef, team: d.teamRef || defTeam });
    }
  });
  offense.forEach(o => {
    let emp = null;
    if (ball && ball.holder === o && (isSimulating || playFinished)) emp = 'carrier';
    else if (ball && ball.inAir && ball.targetRec === o) emp = 'target';
    else if (!isSimulating && !playFinished && match.possession === 'user' && activeOffPlay && o.id === activeOffPlay.primary) emp = 'target';
    drawDetailedPlayer(ctx, o, offTeam, s, true, emp, ambientTime);
    if (o.rosterRef) {
      const pt = toScreenTop(o.x, o.y);
      canvasPlayerHitboxes.push({ x: pt.x, y: pt.y, r: Math.max(13, s * 1.2 * camera.zoom), player: o.rosterRef, team: o.teamRef || offTeam });
    }
  });

  // ボール（スパイラル回転＆滞空の影）
  if (ball) {
    const bx = ball.x * s, by = Math.max(sceneryPx + 5, ball.y * s), zo = ball.z * s * 0.72;
    if (ball.z > 0.1) {
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.beginPath(); ctx.ellipse(bx + 2, by + 3, 4.5, 2.3, 0, 0, Math.PI * 2); ctx.fill();
    }
    const bs = Math.max(2.3, s * 0.27 + ball.z * 0.26);
    ctx.save();
    ctx.translate(bx, by - zo);
    ctx.rotate(ball.inAir ? ball.angle : -0.4);
    ctx.fillStyle = '#92400e'; ctx.strokeStyle = '#fef3c7'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.ellipse(0, 0, bs * 1.38, bs * 0.78, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // スパイラル縫い目アニメーション
    const laceOff = ball.inAir ? Math.sin(ball.spin) * bs * 0.35 : 0;
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(-bs * 0.45, laceOff); ctx.lineTo(bs * 0.45, laceOff); ctx.stroke();
    ctx.restore();
  }

  // 雨・雪パーティクル＆雪の薄い霞み
  if (weather.type === 'blizzard' || weather.type === 'light_snow') {
    ctx.fillStyle = 'rgba(241, 245, 249, 0.08)';
    ctx.fillRect(0, sceneryPx, w, h - sceneryPx);
  }
  if (weatherParticles.length > 0) {
    ctx.save();
    weatherParticles.forEach(pt => {
      if (weather.type === 'blizzard' || weather.type === 'light_snow') {
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath(); ctx.arc(pt.x * s, pt.y * s, 2.1, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.strokeStyle = 'rgba(186,230,253,0.52)'; ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.moveTo(pt.x * s, pt.y * s); ctx.lineTo((pt.x - 0.35) * s, (pt.y + 1.35) * s); ctx.stroke();
      }
    });
    ctx.restore();
  }

  // 衝撃リング＆結果タグ
  effects.forEach(ef => {
    const a = Math.max(0, 1 - ef.el / ef.dur);
    ctx.strokeStyle = ef.col.replace('A', a.toFixed(2)); ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(ef.x * s, ef.y * s, (0.8 + (ef.el / ef.dur) * 2.2) * s, 0, Math.PI * 2); ctx.stroke();
  });

  if (floatTag) {
    const px = Math.min(Math.max(floatTag.x * s, 60), w - 60);
    const py = Math.max(floatTag.y * s - 16, sceneryPx + 18);
    ctx.save();
    ctx.font = '900 12.5px sans-serif';
    const tw = ctx.measureText(floatTag.text).width;
    ctx.fillStyle = 'rgba(8,13,22,0.92)'; ctx.strokeStyle = floatTag.color; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(px - tw/2 - 8, py - 11, tw + 16, 22, 5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = floatTag.color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(floatTag.text, px, py + 0.5);
    ctx.restore();
  }

  ctx.restore(); // カメラ変換終了
}

function spawnEffect(x, y, col, withTurf = false) {
  effects.push({ x, y, el: 0, dur: 0.5, col });
  if (withTurf) {
    const tc = weather.type === 'snow' ? 'rgba(241,245,249,A)' : 'rgba(74,222,128,A)';
    for (let i = 0; i < 10; i++) {
      const ang = Math.random() * Math.PI * 2, spd = 1.5 + Math.random() * 4;
      turfBits.push({ x, y, vx: Math.cos(ang)*spd, vy: Math.sin(ang)*spd, el: 0, dur: 0.45, col: tc });
    }
  }
}

// =========================================================================
// v64: NFL準拠タイムアウト戦略 ＆ 攻撃側タイムアウト作戦成功率UP (+9%)
// =========================================================================
function callTimeoutForSide(side, reason = '') {
  if (match.gameOver || halftimeAnimState) return false;
  const toKey = side === 'user' ? 'userTimeouts' : 'oppTimeouts';
  if ((match[toKey] || 0) <= 0) return false;

  match[toKey]--;
  match.clockStopped = true;
  const team = side === 'user' ? getTeam(appState.userTeamId) : getTeam(appState.oppTeamId);
  const isOffSide = (match.possession === side);
  updateMatchFatigueAfterPlay(new Set(), getTeam(appState.userTeamId), getTeam(appState.oppTeamId), true);

  if (isOffSide) {
    // ゲーム性強化：攻撃側TO直後の1プレーは作戦成功率・期待ゲインが明確に上昇＋反復警戒リセット
    match.offTimeoutBuff = { side, bonus: 0.09 };
    const h = ensureMatchPlayHistory();
    if (side === 'user') h.userOff = [];
    else h.oppOff = [];
  } else {
    // 守備側TO：時計停止＋FGレンジの4thダウンならキッカーアイシング
    if (match.down === 4 && match.losYard >= 60) {
      match.defIceKicker = true;
    }
  }

  SoundEngine.playWhistle('end');
  SoundEngine.playMelody('timeout');
  floatTag = {
    x: FIELD_W * 0.5,
    y: Math.max(SCENERY_H_YD + 4, LOS_SCREEN_Y - 3),
    text: isOffSide ? `⏱️ TIMEOUT! 作戦成功率UP (+9%)` : `⏱️ DEF TIMEOUT! 時計停止`,
    color: isOffSide ? '#4ade80' : '#38bdf8'
  };
  updateScoreboardUI();
  renderGameFiltersAndPlays();
  setTicker(
    `⏱️ ${team.abbr} タイムアウト取得！ (残${match[toKey]}回)${reason ? ' — ' + reason : ''}`,
    isOffSide
      ? '🔥 攻撃側TOブースト発動！次プレーの作戦成功率UP・反復警戒リセット・疲労回復！'
      : (match.defIceKicker ? '🧊 時計停止＆相手キッカーへプレッシャー（アイシング）！' : '時計停止＆守備陣の疲労が回復！'),
    isOffSide ? '#4ade80' : '#38bdf8'
  );
  return true;
}

function maybeAutoCallPreSnapTimeout() {
  if (match.gameOver || match.clockStopped || halftimeAnimState) return;
  const offSide = match.possession;
  const isCpuOrAuto = (offSide === 'opp') || match.autoMode;
  if (!isCpuOrAuto) return;
  const toKey = offSide === 'user' ? 'userTimeouts' : 'oppTimeouts';
  if ((match[toKey] || 0) <= 0) return;

  const offSc = offSide === 'user' ? match.userScore : match.oppScore;
  const defSc = offSide === 'user' ? match.oppScore : match.userScore;
  const homeIdNow = (match.seasonContext && !match.seasonContext.userIsHome) ? appState.oppTeamId : appState.userTeamId;
  const offTeamId = offSide === 'user' ? appState.userTeamId : appState.oppTeamId;
  const isAwayOff = (offTeamId !== homeIdNow);

  // 1. アウェイチームの早期消費傾向（観客騒音による伝達ミス・プレークロック逼迫）
  if (isAwayOff && (match.quarter === 1 || match.quarter === 3) && match[toKey] >= 3 && match.down === 3 && Math.random() < 0.14) {
    callTimeoutForSide(offSide, 'アウェイ騒音による伝達調整');
    return;
  }
  // 2. 勝負所の3rd/4thダウン（Q2/Q4残り2分前後、接戦ビハインドまたは同点）で作戦ブースト＋時計管理のためTO
  const isClutchWindow = (match.quarter === 2 || match.quarter === 4 || !!match.otState) && match.clockSec <= 135;
  if (isClutchWindow && offSc <= defSc && (defSc - offSc) <= 14 && (match.down === 3 || match.down === 4) && match.losYard >= 55 && Math.random() < 0.42) {
    callTimeoutForSide(offSide, '勝負所の作戦綿密調整');
  }
}

// =========================================================================
// v64: 2025年最新NFLルール準拠 オーバータイム（延長戦）制御エンジン
// =========================================================================
function getOtPeriodSec() {
  return isPlayoffGameNow() ? QUARTER_SEC : 320; // PO=15分相当(480s) / RS=10分相当(320s)
}

function startOvertimeFlow() {
  if (match.gameOver || !match.otPending) return;
  match.otPending = false;
  if (autoTimer) { clearTimeout(autoTimer); autoTimer = null; }

  const isPo = isPlayoffGameNow();
  const uTeam = getTeam(appState.userTeamId), oTeam = getTeam(appState.oppTeamId);
  const userWonToss = Math.random() < 0.5;
  const otSec = getOtPeriodSec();

  const beginOtWithFirstSide = (firstSide) => {
    const secondSide = firstSide === 'user' ? 'opp' : 'user';
    match.quarter = 5;
    match.clockSec = otSec;
    match.userTimeouts = 2; // OTは両軍2回ずつ
    match.oppTimeouts = 2;
    match.clockStopped = false;
    match.offTimeoutBuff = null;
    match.defIceKicker = false;
    match.otState = {
      period: 1,
      phase: 'first_poss', // 'first_poss' -> 'second_poss' -> 'sudden_death'
      firstPossSide: firstSide,
      secondPossSide: secondSide,
      isPlayoff: isPo
    };
    const firstTeam = firstSide === 'user' ? uTeam : oTeam;
    if (AssetManager.getSrc('event_overtime')) {
      triggerPlayFX(false, 'overtime', firstTeam, `🌙 オーバータイム突入！ ${firstTeam.abbr} 先攻（2025年ルール：後攻にも最低1回攻撃権保証）`);
    }
    updateScoreboardUI();
    renderGameFiltersAndPlays();
    setTicker(
      `🌙 オーバータイム突入！(OT1 / ${isPo ? 'プレイオフ無制限' : '1ピリオド制'}) ${firstTeam.abbr} 先攻`,
      '2025年NFLルール：先攻TDでも後攻に必ず1回攻撃権あり → 同点ならサドンデス！両軍TO各2回',
      '#facc15'
    );
    const kickSide = secondSide;
    openKickoffChoiceModal(kickSide, firstSide === 'user' ? '🌙 OT開始キックオフ（自軍先攻リターン）' : '🌙 OT開始キックオフ（自軍キック）');
  };

  if (match.autoMode || !userWonToss) {
    // 2025年ルールでは後攻が相手の点を見て4thダウン判断できるため後攻選択も合理的
    const cpuPickFirst = Math.random() < 0.55 ? 'opp' : 'user';
    const chosenFirst = userWonToss ? 'user' : cpuPickFirst;
    beginOtWithFirstSide(chosenFirst);
    return;
  }

  const ov = document.getElementById('pregame-overlay');
  const body = document.getElementById('pregame-body');
  if (!ov || !body) { beginOtWithFirstSide('user'); return; }
  body.innerHTML = `
    <div class="ot-phase-banner">🌙 OVERTIME COIN TOSS — コイントス勝利！</div>
    <div class="small-hint" style="color:#e2e8f0;margin-bottom:8px;line-height:1.5;">
      <b>2025年最新NFLオーバータイムルール</b><br>
      ・両チームに最低1回ずつの攻撃権を保証（先攻がTDしても後攻に反撃機会あり）<br>
      ・両軍1回ずつ攻撃して同点なら、次の得点で即決着の<b>サドンデス</b>へ移行<br>
      ・タイムアウトは両軍<b>2回ずつ</b>付与（${isPo ? 'プレイオフ：決着まで無制限継続' : 'レギュラー：1ピリオド終了同点で引き分け'}）
    </div>
    <div style="display:flex;flex-direction:column;gap:7px;">
      <button class="btn btn-gold ko-choice-btn" id="ot-pick-recv">
        <span>🏈 先攻（レシーブ）を選ぶ</span>
        <span style="font-size:0.74rem;opacity:0.9;">先に攻撃してTD/FGでプレッシャーをかける（同点なら3番目サドンデス先攻）</span>
      </button>
      <button class="btn btn-blue ko-choice-btn" id="ot-pick-kick">
        <span>🛡️ 後攻（キック）を選ぶ</span>
        <span style="font-size:0.74rem;opacity:0.9;">相手の得点を見てから4thダウン判断ができる2025年ルールの戦略的選択</span>
      </button>
    </div>
  `;
  ov.classList.add('open');
  body.querySelector('#ot-pick-recv').onclick = () => { ov.classList.remove('open'); beginOtWithFirstSide('user'); };
  body.querySelector('#ot-pick-kick').onclick = () => { ov.classList.remove('open'); beginOtWithFirstSide('opp'); };
}

// OT中のドライブ終了・得点時の決着判定（trueを返したらmatch.gameOver=trueで決着）
function checkOvertimeResolution(eventType, scoringSide = null) {
  const ot = match.otState;
  if (!ot || match.gameOver) return false;
  const diff = match.userScore - match.oppScore;

  // 1. サドンデス中は得点が入れば即決着
  if (ot.phase === 'sudden_death') {
    if (diff !== 0) {
      match.gameOver = true;
      return true;
    }
    return false;
  }

  // 2. 先攻ポゼッション中
  if (ot.phase === 'first_poss') {
    // 先攻の攻撃中に守備側（後攻側）がセーフティやリターンTD等で得点 → 即決着
    if (scoringSide && scoringSide === ot.secondPossSide && diff !== 0) {
      match.gameOver = true;
      return true;
    }
    // 先攻の攻撃が終了（TD+PAT後、FG後、パント、ターンオーバー、4th失敗）→ 必ず後攻へ移行
    if (['drive_end', 'score_kickoff', 'turnover', 'punt', 'fg_miss'].includes(eventType)) {
      ot.phase = 'second_poss';
    }
    return false;
  }

  // 3. 後攻ポゼッション中
  if (ot.phase === 'second_poss') {
    const secondWon = (ot.secondPossSide === 'user' && diff > 0) || (ot.secondPossSide === 'opp' && diff < 0);
    // 後攻が先攻を上回った瞬間にサヨナラ勝利！
    if (secondWon) {
      match.gameOver = true;
      return true;
    }
    // 後攻の攻撃が終了した時点で点差がついていれば先攻の勝利、同点ならサドンデスへ移行
    if (['drive_end', 'score_kickoff', 'turnover', 'punt', 'fg_miss'].includes(eventType)) {
      if (diff !== 0) {
        match.gameOver = true;
        return true;
      }
      ot.phase = 'sudden_death';
      setTicker('⚡ OT サドンデス突入！！', '両軍1ポゼッション終了で同点！次の得点が入った瞬間に試合決着！', '#facc15');
    }
    return false;
  }
  return false;
}

function finalizeEndedMatchUI() {
  SoundEngine.playMelody(match.userScore >= match.oppScore ? 'win' : 'lose');
  const wTxt = match.userScore > match.oppScore ? '🏆 勝利！' : (match.userScore < match.oppScore ? '敗戦...' : '🤝 引き分け (TIE)');
  const isRegOrPo = !!(match.seasonContext && (match.seasonContext.type === 'regular' || match.seasonContext.type === 'playoff'));
  if (isRegOrPo) {
    const ctxDone = match.seasonContext;
    match.seasonContext = null;
    completeUserSeasonMatch(ctxDone, match.userScore, match.oppScore);
    const wonSpot = (ctxDone.spotPrize && match.userScore > match.oppScore)
      ? ` 💰特別賞金 +$${ctxDone.spotPrize.prizeAmt.toFixed(1)}M 獲得！` : '';
    const tktNote = creditHomeTicketRevenue(ctxDone.userIsHome !== false);
    updateModeStripUI();
    setTicker(`🏁 試合終了 (${match.otState ? 'FINAL/OT' : 'FINAL'})！ ${match.userScore} - ${match.oppScore} (${wTxt})${wonSpot}`, '次戦の準備へ進めます', '#facc15');
    openPostGameFinaleModal(wTxt, `試合結果がシーズン成績に反映されました${wonSpot}${tktNote}`, true);
  } else {
    match.seasonContext = null;
    const preRes = (typeof completePreseasonExhibitionMatch === 'function')
      ? completePreseasonExhibitionMatch(match.userScore, match.oppScore)
      : { userPrize: (match.userScore > match.oppScore ? 2.5 : 1.2), played: 1, max: 4 };
    const tktNoteEx = creditHomeTicketRevenue(true);
    updateModeStripUI();
    const preMsg = `プレシーズン出場賞金 +$${preRes.userPrize.toFixed(1)}M (全36球団へ計上 / ${preRes.played}/${preRes.max}試合消化)${tktNoteEx}`;
    setTicker(`🏁 プレシーズン終了 (${match.otState ? 'FINAL/OT' : 'FINAL'})！ ${match.userScore} - ${match.oppScore} (${wTxt})`, preMsg, '#facc15');
    openPostGameFinaleModal(wTxt, preMsg, false);
  }
  match.autoMode = false;
  updateAutoBtn();
}


// =========================================================================
// v79: テレビ中継風「ビッグプレー・スローモーションリプレイ」＆ 8パターン額縁はめ込みエンジン
// =========================================================================
const V79_REPLAY_FRAMES_META = [
  { key: 'replay_frame_stadium_vision',  label: '🏟️ スタジアム巨大ビジョン', rect: { left: 23.63, top: 26.74, width: 52.54, height: 46.53 } },
  { key: 'replay_frame_living_tv',       label: '📺 リビング大型テレビ',     rect: { left: 25.59, top: 12.50, width: 48.63, height: 51.39 } },
  { key: 'replay_frame_sports_bar',      label: '🍺 スポーツバー大型画面',   rect: { left: 21.48, top: 16.32, width: 56.84, height: 56.60 } },
  { key: 'replay_frame_broadcast_truck', label: '🎛️ テレビ中継車モニター',   rect: { left: 25.59, top: 20.14, width: 48.63, height: 47.92 } },
  { key: 'replay_frame_sideline_tablet', label: '📱 サイドライン戦術タブレット', rect: { left: 21.48, top: 16.32, width: 55.86, height: 67.36 } },
  { key: 'replay_frame_city_jumbo',      label: '🌃 夜の繁華街巨大ビジョン', rect: { left: 22.27, top: 18.40, width: 55.47, height: 52.43 } },
  { key: 'replay_frame_studio_wall',     label: '🎙️ 報道スタジオ大型画面',   rect: { left: 23.44, top: 15.97, width: 52.93, height: 53.47 } },
  { key: 'replay_frame_dome_halo',       label: '🛸 ドーム天井巨大ビジョン', rect: { left: 22.85, top: 34.03, width: 54.10, height: 36.46 } }
];

let replayRecordFrames = [];
let replayRecordMeta = null;
let replayRecordLastT = -1;
let replayAnimId = null;
let replayActiveState = null;

function resetReplayRecorder() {
  replayRecordFrames = [];
  replayRecordLastT = -1;
}

function captureReplayFrame(isKeyMoment = false) {
  if (!Array.isArray(offense) || !Array.isArray(defense) || !ball) return;
  if (simTime - replayRecordLastT < 0.032 && !isKeyMoment) return;
  if (replayRecordFrames.length >= 260) return;
  replayRecordLastT = simTime;
  const focusP = (ball && ball.holder) ? ball.holder : (ball && ball.targetRec ? ball.targetRec : offense.find(o => o.id === 'QB'));
  const fx = ball.inAir ? ball.x : (focusP ? focusP.x : FIELD_W * 0.5);
  const fy = ball.inAir ? ball.y : (focusP ? focusP.y : LOS_SCREEN_Y);
  replayRecordFrames.push({
    t: simTime,
    losYard: match.losYard,
    toGo: match.toGo,
    isKey: !!isKeyMoment,
    fx, fy,
    ball: { x: ball.x, y: ball.y, z: ball.z || 0, inAir: !!ball.inAir },
    off: offense.map(o => ({ x: o.x, y: o.y, num: o.num, id: o.id, downed: !!o.downed })),
    def: defense.map(d => ({ x: d.x, y: d.y, num: d.num, id: d.id, downed: !!d.downed }))
  });
}

function pickReplayFrameIndex(res) {
  const isPoNow = !!(match.seasonContext && match.seasonContext.type === 'playoff');
  const isSbNow = !!(match.seasonContext && match.seasonContext.roundKey === 'sb');
  if (isSbNow) return Math.random() < 0.5 ? 7 : 6; // ドーム天井 / 報道スタジオ
  if (isPoNow) return [0, 5, 6, 7][Math.floor(Math.random() * 4)];
  if (res && (res.isSack || res.isFourthStop)) return Math.random() < 0.5 ? 3 : 4; // 中継車 / 戦術タブレット
  if (res && (res.type === 'td' || (res.yards || 0) >= 20)) return [0, 2, 5, 1][Math.floor(Math.random() * 4)]; // ビジョン / バー / 繁華街 / リビング
  return Math.floor(Math.random() * V79_REPLAY_FRAMES_META.length);
}

function updateReplayButtonsState() {
  const hasRec = Array.isArray(replayRecordFrames) && replayRecordFrames.length >= 6;
  const b1 = document.getElementById('replay-btn');
  const b2 = document.getElementById('eth-mini-rep-btn');
  if (b1) b1.disabled = !hasRec || isSimulating;
  if (b2) b2.disabled = !hasRec || isSimulating;
}

function stopInstantReplayModal() {
  if (replayAnimId) { cancelAnimationFrame(replayAnimId); replayAnimId = null; }
  const ov = document.getElementById('replay-overlay');
  if (ov) ov.classList.remove('open');
  const cb = replayActiveState && replayActiveState.onDone;
  replayActiveState = null;
  if (typeof cb === 'function') cb();
}

let replayFullWideMode = false;

function applyReplayFrameLayout(frameIdx) {
  const meta = V79_REPLAY_FRAMES_META[frameIdx % V79_REPLAY_FRAMES_META.length];
  const stage = document.getElementById('replay-stage-box');
  const imgEl = document.getElementById('replay-frame-img');
  const slot = document.getElementById('replay-screen-slot');
  const nameEl = document.getElementById('replay-frame-name');
  const viewBtn = document.getElementById('replay-view-mode-btn');
  const autoBtn = document.getElementById('replay-auto-toggle-btn');
  if (!stage || !imgEl || !slot) return;
  const src = (typeof AssetManager !== 'undefined') ? AssetManager.getSrc(meta.key) : null;
  stage.classList.toggle('full-wide', !!replayFullWideMode);
  if (src && !replayFullWideMode) {
    stage.classList.remove('no-frame');
    imgEl.src = src;
    slot.style.left = `${meta.rect.left}%`;
    slot.style.top = `${meta.rect.top}%`;
    slot.style.width = `${meta.rect.width}%`;
    slot.style.height = `${meta.rect.height}%`;
  } else if (!replayFullWideMode) {
    stage.classList.add('no-frame');
  }
  if (nameEl) nameEl.textContent = replayFullWideMode ? '⛶ 全画面ワイド解析ビュー' : `${meta.label} (${(frameIdx % V79_REPLAY_FRAMES_META.length) + 1}/${V79_REPLAY_FRAMES_META.length})`;
  if (viewBtn) viewBtn.textContent = replayFullWideMode ? '📺 額縁表示' : '⛶ 全画面';
  if (autoBtn) {
    const autoOn = appState.autoReplayEnabled !== false;
    autoBtn.textContent = autoOn ? '自動:ON' : '自動:OFF';
    autoBtn.classList.toggle('btn-green', autoOn);
  }
}

function openInstantReplayModal(metaObj = null, onDone = null) {
  if (!Array.isArray(replayRecordFrames) || replayRecordFrames.length < 6) {
    if (typeof onDone === 'function') onDone();
    return false;
  }
  const ov = document.getElementById('replay-overlay');
  const cv = document.getElementById('replayCanvas');
  const badge = document.getElementById('replay-live-badge');
  const lower = document.getElementById('replay-lower-third');
  if (!ov || !cv) { if (typeof onDone === 'function') onDone(); return false; }

  if (replayAnimId) { cancelAnimationFrame(replayAnimId); replayAnimId = null; }
  const meta = metaObj || replayRecordMeta || { caption: 'INSTANT REPLAY', offCol: '#2563eb', defCol: '#dc2626', frameIdx: 0 };
  let curFrameIdx = typeof meta.frameIdx === 'number' ? meta.frameIdx : 0;
  applyReplayFrameLayout(curFrameIdx);
  if (lower) lower.textContent = meta.caption || 'INSTANT REPLAY';

  // 決定的瞬間（キー時刻）を特定（未設定時は終盤75%付近）
  const frames = replayRecordFrames;
  const keyF = frames.find(f => f.isKey) || frames[Math.floor(frames.length * 0.72)] || frames[frames.length - 1];
  const keyT = keyF ? keyF.t : 0;
  const maxT = frames[frames.length - 1].t;
  let playT = frames[0].t;
  let lastNow = performance.now();

  replayActiveState = { frameIdx: curFrameIdx, onDone };
  ov.classList.add('open');

  const renderReplayTick = (now) => {
    if (!replayActiveState) return;
    const rawDt = Math.min(0.05, Math.max(0.004, (now - lastNow) / 1000));
    lastNow = now;
    const inSuperSlow = Math.abs(playT - keyT) <= 0.30;
    const speedMul = inSuperSlow ? 0.18 : 0.40;
    playT += rawDt * speedMul;

    if (badge) {
      badge.textContent = inSuperSlow ? '🟡 SUPER SLOW • 0.18x' : '🔴 INSTANT REPLAY • 0.40x';
      badge.classList.toggle('super-slow', inSuperSlow);
    }

    // 該当フレーム探索
    let fi = 0;
    for (let i = 0; i < frames.length; i++) {
      if (frames[i].t <= playT) fi = i; else break;
    }
    const f = frames[fi] || frames[frames.length - 1];

    // v80: NFL「Next Gen Stats」風 視認性特化ハイライト描画（スマートズーム1.32x・ネオン軌跡・パスアーク・衝撃波リング）
    const rectC = cv.getBoundingClientRect();
    const cw = Math.max(200, Math.round(rectC.width || 360));
    const ch = Math.max(112, Math.round(rectC.height || 202));
    if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
    const rCtx = cv.getContext('2d');
    rCtx.clearRect(0, 0, cw, ch);

    const zoom = replayFullWideMode ? 1.25 : 1.35;
    const s = (cw / FIELD_W) * zoom;
    rCtx.save();
    rCtx.fillStyle = '#0f3d23';
    rCtx.fillRect(0, 0, cw, ch);
    rCtx.translate(cw * 0.5 - f.fx * s, ch * 0.50 - f.fy * s);

    // 芝ストライプ＆ヤード線
    for (let wy = 10; wy <= 90; wy += 5) {
      rCtx.fillStyle = (Math.floor(wy / 5) % 2 === 0) ? '#14532d' : '#166534';
      rCtx.fillRect(0, wy * s, FIELD_W * s, 5 * s + 0.5);
      rCtx.strokeStyle = 'rgba(255,255,255,0.34)';
      rCtx.lineWidth = 1.2;
      rCtx.beginPath(); rCtx.moveTo(0, wy * s); rCtx.lineTo(FIELD_W * s, wy * s); rCtx.stroke();
    }
    rCtx.strokeStyle = 'rgba(255,255,255,0.85)'; rCtx.lineWidth = 2.4;
    rCtx.strokeRect(0, 10 * s, FIELD_W * s, 80 * s);
    // LOS & 1st Down
    rCtx.strokeStyle = '#38bdf8'; rCtx.lineWidth = 2.2;
    rCtx.beginPath(); rCtx.moveTo(0, LOS_SCREEN_Y * s); rCtx.lineTo(FIELD_W * s, LOS_SCREEN_Y * s); rCtx.stroke();
    rCtx.strokeStyle = '#facc15'; rCtx.lineWidth = 2.2;
    rCtx.beginPath(); rCtx.moveTo(0, (LOS_SCREEN_Y - f.toGo) * s); rCtx.lineTo(FIELD_W * s, (LOS_SCREEN_Y - f.toGo) * s); rCtx.stroke();

    // 1. 主役選手の光るネオン走行軌跡（トレイル）＆ ボールの放物線アーク軌道
    if (fi >= 1) {
      rCtx.save();
      rCtx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
      rCtx.lineWidth = Math.max(2.4, s * 0.34);
      rCtx.lineCap = 'round';
      rCtx.beginPath();
      rCtx.moveTo(frames[0].fx * s, frames[0].fy * s);
      for (let k = 1; k <= fi; k++) rCtx.lineTo(frames[k].fx * s, frames[k].fy * s);
      rCtx.stroke();

      // パス空中アーク軌道（シアン発光）
      rCtx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
      rCtx.lineWidth = Math.max(2.0, s * 0.26);
      rCtx.setLineDash([4, 3]);
      let inArc = false;
      rCtx.beginPath();
      for (let k = 0; k <= fi; k++) {
        const fb = frames[k].ball;
        if (fb && fb.inAir) {
          const bx = fb.x * s, by = fb.y * s - (fb.z || 0) * s * 0.52;
          if (!inArc) { rCtx.moveTo(bx, by); inArc = true; } else rCtx.lineTo(bx, by);
        } else { inArc = false; }
      }
      rCtx.stroke();
      rCtx.setLineDash([]);
      rCtx.restore();
    }

    // 2. 決定的瞬間の衝撃波リング＆獲得ヤードコールアウト
    const pulseRad = Math.max(12, s * (1.75 + (inSuperSlow ? 0.55 * Math.abs(Math.sin(now * 0.012)) : 0)));
    rCtx.strokeStyle = inSuperSlow ? 'rgba(250, 204, 21, 0.95)' : 'rgba(56, 189, 248, 0.65)';
    rCtx.lineWidth = inSuperSlow ? 2.8 : 2.0;
    rCtx.beginPath(); rCtx.arc(f.fx * s, f.fy * s, pulseRad, 0, Math.PI * 2); rCtx.stroke();
    if (inSuperSlow && meta.yardsLabel) {
      rCtx.fillStyle = 'rgba(10, 18, 34, 0.88)';
      rCtx.fillRect(f.fx * s - 28, f.fy * s - pulseRad - 18, 56, 15);
      rCtx.strokeStyle = '#facc15'; rCtx.lineWidth = 1.2;
      rCtx.strokeRect(f.fx * s - 28, f.fy * s - pulseRad - 18, 56, 15);
      rCtx.fillStyle = '#fde047';
      rCtx.font = '900 10px sans-serif';
      rCtx.textAlign = 'center'; rCtx.textBaseline = 'middle';
      rCtx.fillText(meta.yardsLabel, f.fx * s, f.fy * s - pulseRad - 10);
    }

    const drawNgsPlayer = (p, fillCol, strokeCol, isHero) => {
      const r = Math.max(isHero ? 7.5 : 5.8, s * (isHero ? 1.02 : 0.78));
      rCtx.fillStyle = fillCol;
      rCtx.strokeStyle = isHero ? '#fde047' : strokeCol;
      rCtx.lineWidth = isHero ? 2.4 : 1.4;
      rCtx.beginPath(); rCtx.arc(p.x * s, p.y * s, r, 0, Math.PI * 2); rCtx.fill(); rCtx.stroke();
      rCtx.fillStyle = '#fff';
      rCtx.font = `900 ${Math.max(7, Math.round(r * 0.98))}px sans-serif`;
      rCtx.textAlign = 'center'; rCtx.textBaseline = 'middle';
      rCtx.fillText(String(p.num || ''), p.x * s, p.y * s + 0.5);
      if (isHero && p.id) {
        rCtx.fillStyle = '#fde047';
        rCtx.font = '900 8px sans-serif';
        rCtx.fillText(p.id, p.x * s, p.y * s + r + 7);
      }
    };
    f.def.forEach(d => drawNgsPlayer(d, meta.defCol || '#dc2626', '#fecaca', Math.hypot(d.x - f.fx, d.y - f.fy) < 1.1));
    f.off.forEach(o => drawNgsPlayer(o, meta.offCol || '#2563eb', '#bae6fd', Math.hypot(o.x - f.fx, o.y - f.fy) < 1.1));

    // ボール（影＋本体）
    const bz = (f.ball.z || 0) * s * 0.52;
    if (bz > 1) {
      rCtx.fillStyle = 'rgba(0,0,0,0.38)';
      rCtx.beginPath(); rCtx.ellipse(f.ball.x * s, f.ball.y * s, Math.max(3, s * 0.42), Math.max(1.8, s * 0.24), 0, 0, Math.PI * 2); rCtx.fill();
    }
    rCtx.fillStyle = '#92400e';
    rCtx.strokeStyle = '#fef3c7';
    rCtx.lineWidth = 1.4;
    rCtx.beginPath();
    rCtx.ellipse(f.ball.x * s, f.ball.y * s - bz, Math.max(4.0, s * 0.52), Math.max(2.6, s * 0.34), 0, 0, Math.PI * 2);
    rCtx.fill(); rCtx.stroke();
    rCtx.restore();

    if (playT >= maxT + 0.25) {
      stopInstantReplayModal();
      return;
    }
    replayAnimId = requestAnimationFrame(renderReplayTick);
  };

  const swBtn = document.getElementById('replay-switch-frame-btn');
  if (swBtn) swBtn.onclick = (e) => {
    e.stopPropagation();
    replayFullWideMode = false;
    curFrameIdx = (curFrameIdx + 1) % V79_REPLAY_FRAMES_META.length;
    if (replayActiveState) replayActiveState.frameIdx = curFrameIdx;
    applyReplayFrameLayout(curFrameIdx);
  };
  const vmBtn = document.getElementById('replay-view-mode-btn');
  if (vmBtn) vmBtn.onclick = (e) => {
    e.stopPropagation();
    replayFullWideMode = !replayFullWideMode;
    applyReplayFrameLayout(curFrameIdx);
  };
  const atBtn = document.getElementById('replay-auto-toggle-btn');
  if (atBtn) atBtn.onclick = (e) => {
    e.stopPropagation();
    appState.autoReplayEnabled = (appState.autoReplayEnabled === false);
    saveState();
    applyReplayFrameLayout(curFrameIdx);
  };
  const skBtn = document.getElementById('replay-skip-btn');
  if (skBtn) skBtn.onclick = (e) => { e.stopPropagation(); stopInstantReplayModal(); };
  const stgBox = document.getElementById('replay-stage-box');
  if (stgBox) stgBox.onclick = () => stopInstantReplayModal();

  replayAnimId = requestAnimationFrame(renderReplayTick);
  return true;
}

function startSnap() {
  if (halftimeAnimState) return;
  if (match.gameOver) { resetMatch(true, null, true); return; }
  if (isSimulating || preSnapState) return;
  resetReplayRecorder(); updateReplayButtonsState();

  if (isGarbageTimeNow() && !match.garbageTimeAnnounced && !isPlayoffGameNow()) {
    match.garbageTimeAnnounced = true;
    setTicker('🛡️ ガベージタイム突入 — 両軍主力温存モード', 'ケガ防止のため控え選手優先起用＆無謀な4thダウン挑戦を抑制', '#94a3b8');
  }

  maybeAutoCallPreSnapTimeout();
  if (match.possession === 'opp' && match.down === 4) {
    const oppGo4 = shouldGoForFourthDown('opp', getTeam(appState.oppTeamId));
    if (!oppGo4) {
      if (match.losYard >= 65) { executeFieldGoal(); return; }
      else { openPuntReturnChoiceModal(); return; }
    }
  }

  // v80: ③フルオート(match.autoMode)時のみ自動コール。②コーチ提案モードでは先出し済み作戦＋ユーザー調整を絶対に上書きしない！
  if (match.autoMode) {
    if (match.possession === 'user') {
      if (match.down === 4) {
        const userGo4 = shouldGoForFourthDown('user', getTeam(appState.userTeamId));
        if (!userGo4) {
          if (match.losYard >= 65) { executeFieldGoal(); return; }
          else { executePunt(); return; }
        }
      }
      const chosen = appState.ocDelegate ? pickOcOffensePlay(getTeam(appState.userTeamId)) : pickPlayFromGamePlan();
      match.selectedOffPlayId = chosen.id;
      renderGameFiltersAndPlays();
    } else {
      const chosenDef = appState.dcDelegate ? pickDcDefensePlay(getTeam(appState.userTeamId)) : pickUserAutoDefenseObj();
      match.selectedDefPlayId = chosenDef.id;
      renderGameFiltersAndPlays();
    }
  }

  setupFormation();
  match.activeFlag = null;
  match.twoPtAttempt = null;
  activePlayPlan = (activeOffPlay && activeOffPlay.type === 'run')
    ? planNflRushOutcome(getActiveOffTeam(), getActiveDefTeam(), activeOffPlay, activeMatchup.mod)
    : planNflPassOutcome(getActiveOffTeam(), getActiveDefTeam(), activeOffPlay, activeMatchup.mod);

  // プリスナップ演出の本格セットアップ（合計約2.4〜2.7秒のNFL中継風4段階シーケンス）
  const mid = FIELD_W / 2;
  const isJetPlay = activeOffPlay.name && activeOffPlay.name.includes('ジェット');
  const shiftChance = (activeOffPlay.formation === 'Jumbo' || activeOffPlay.formation === 'I-Form' || activeOffPlay.playGroup === 'special') ? 0.56 : 0.42;
  const motionChance = isJetPlay ? 0.96 : ((activeOffPlay.formation === 'Shotgun' || activeOffPlay.formation === 'Spread' || activeOffPlay.playGroup === 'special') ? 0.64 : 0.44);

  // 1) ハドル解散〜ラインセット初期位置（ラインマンが1.2YD後ろから一歩前へ詰めて3点スタンスへ）
  offense.forEach(p => {
    if (p.role === 'OL') {
      p.preStartX = p.x;
      p.preStartY = p.y + 1.15;
      p.y = p.preStartY;
    }
  });
  defense.forEach(d => {
    if (d.role === 'DL') {
      d.preStartX = d.x;
      d.preStartY = d.y - 1.15;
      d.y = d.preStartY;
    }
  });

  // 2) フォーメーション・シフト（TE・RB・スロットWRの2〜3名がセット位置から逆サイド等へ同時シフト）
  const shiftList = [];
  if (Math.random() < shiftChance && activeOffPlay.formation !== 'Empty') {
    const teP = offense.find(p => p.id === 'TE');
    const rbP = offense.find(p => p.id === 'RB');
    const wr3P = offense.find(p => p.id === 'WR3');
    if (teP) {
      const targetTeX = teP.x >= mid ? mid - 6.3 : mid + 6.3;
      shiftList.push({ p: teP, sx: teP.x, sy: teP.y, tx: targetTeX, ty: teP.y });
    }
    if (rbP && Math.abs(rbP.x - mid) < 3.5) {
      const shiftDir = (teP && teP.x >= mid) ? -2.6 : 2.6;
      shiftList.push({ p: rbP, sx: rbP.x, sy: rbP.y, tx: mid + shiftDir, ty: rbP.y });
    }
    if (wr3P && Math.random() < 0.7) {
      const targetW3X = wr3P.x < mid ? Math.min(FIELD_W - 12, mid + 11.5) : Math.max(12, mid - 11.5);
      shiftList.push({ p: wr3P, sx: wr3P.x, sy: wr3P.y, tx: targetW3X, ty: LOS_SCREEN_Y + 1.7 });
    }
  }

  // 3) v80: プリスナップ・モーション制御（ユーザー設定OFF時は一切発動しない。ON時も1st指定選手やランキャリアは保護）
  let motionWr = null, motionDef = null, motionStartX = 0, motionTargetX = 0, motionStartY = 0;
  const shiftedIds = new Set(shiftList.map(s => s.p.id));
  const motionAllowed = (match.possession !== 'user') || (getPreSnapMotionMode() === 'on');
  const audMot = ensurePreSnapAudible();
  const protectedId = (match.possession === 'user')
    ? (activeOffPlay && activeOffPlay.type === 'run' ? (activeOffPlay.primary || 'RB') : (audMot.overridePrimaryId || (activeOffPlay && activeOffPlay.primary)))
    : null;
  if (motionAllowed && Math.random() < (match.possession === 'user' ? motionChance * 0.65 : motionChance)) {
    const cands = ['WR1', 'WR2', 'WR3', 'RB']
      .filter(id => id !== protectedId)
      .map(id => offense.find(p => p.id === id && !shiftedIds.has(p.id)))
      .filter(p => p && (p.role === 'WR' ? Math.abs(p.x - mid) > 5.5 : true));
    if (cands.length > 0) {
      motionWr = cands[Math.floor(Math.random() * cands.length)];
      motionStartX = motionWr.x;
      motionStartY = motionWr.y;
      motionTargetX = motionWr.x < mid ? Math.min(FIELD_W - 8.5, mid + 6.5) : Math.max(8.5, mid - 6.5);
      motionWr.isMotion = true;
      motionDef = defense.find(d => d.mark === motionWr.id) || null;
    }
  }

  const zoneDbs = defense.filter(d => d.role === 'DB' || d.role === 'S' || d.role === 'FS').slice(0, 2);
  const hasShift = shiftList.length > 0;
  const hasMotion = !!motionWr;

  // 段階タイムライン（ノーハドル時はハドル短縮でテンポアップ）
  const isNoHudNow = isNoHuddleNow(match.possession);
  const tHuddleEnd = isNoHudNow ? 0.24 : 0.55;
  const tShiftEnd  = (!isNoHudNow && hasShift) ? 1.15 : tHuddleEnd;
  const tHoldEnd   = isNoHudNow ? 0.45 : (hasShift ? 1.85 : 1.10);
  const tMotionEnd = hasMotion ? (tHoldEnd + (isNoHudNow ? 0.42 : 0.72)) : tHoldEnd;
  const tCadenceEnd = tMotionEnd + (isNoHudNow ? 0.14 : 0.22);
  const totalPreDur = tCadenceEnd + 0.24;

  const centerP = offense.find(p => p.id === 'C') || offense[0];
  preSnapState = {
    timer: 0,
    dur: totalPreDur,
    tHuddleEnd, tShiftEnd, tHoldEnd, tMotionEnd, tCadenceEnd,
    phase: 'huddle_set',
    shiftAnnounced: false,
    holdAnnounced: false,
    motionAnnounced: false,
    cadenceAnnounced: false,
    snapAnnounced: false,
    shiftList,
    motionWr,
    motionDef,
    zoneDbs,
    motionStartX,
    motionStartY,
    motionTargetX,
    snapStartX: centerP.x,
    snapStartY: centerP.y - 0.35
  };

  isSimulating = true; playFinished = false;
  updateScoreboardUI();
  document.getElementById('snap-btn').disabled = true;

  const qbStart = offense.find(p => p.id === 'QB') || { num: 12 };
  setTicker(
    `📣 ハドル解散 → ラインセット！ [${activeOffPlay.formation}]`,
    `QB #${qbStart.num} が守備陣形(${activeDefPlayObj.formation})を読みオーディブル確認...`,
    '#38bdf8'
  );
  lastTs = performance.now();
  animId = requestAnimationFrame(simLoop);
}


// ========= 慣性・加減速・ターン減速つき物理移動エンジン =========
function steerPlayerWithInertia(p, targetX, targetY, maxSpd, dt, opts = {}) {
  if (!p || !Number.isFinite(dt) || dt <= 0) return 0;
  if (!Number.isFinite(p.x)) p.x = Number.isFinite(p.startX) ? p.startX : FIELD_W / 2;
  if (!Number.isFinite(p.y)) p.y = Number.isFinite(p.startY) ? p.startY : LOS_SCREEN_Y + 2;
  if (!Number.isFinite(p.vx)) p.vx = 0;
  if (!Number.isFinite(p.vy)) p.vy = 0;
  const safeTx = Number.isFinite(targetX) ? targetX : p.x;
  const safeTy = Number.isFinite(targetY) ? targetY : p.y;
  const safeMaxSpd = Number.isFinite(maxSpd) ? Math.max(0, maxSpd) : 0;
  const dx = safeTx - p.x;
  const dy = safeTy - p.y;
  const dist = Math.hypot(dx, dy);

  const accStat = (p.stats && p.stats.acc) || 72;
  const agiStat = (p.stats && p.stats.agi) || 72;
  const isHeavy = (p.role === 'OL' || p.role === 'DL');

  // ACC依存の加速度（重いラインマンは立ち上がりが緩やか、スキル選手は鋭い）
  const baseAccel = (isHeavy ? 8.5 : 12.5) + (accStat / 100) * (isHeavy ? 9.5 : 15.0);
  const decelRate = (isHeavy ? 14.0 : 18.0) + (agiStat / 100) * 10.0;

  if (dist < (opts.stopDist || 0.14)) {
    // 目標付近では減速摩擦で自然に停止
    const curSpd = Math.hypot(p.vx || 0, p.vy || 0);
    const drop = Math.min(curSpd, decelRate * dt);
    if (curSpd > 0.01) {
      const sRatio = (curSpd - drop) / curSpd;
      p.vx *= sRatio; p.vy *= sRatio;
    } else { p.vx = 0; p.vy = 0; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    return dist;
  }

  const dirX = dx / dist;
  const dirY = dy / dist;
  const curSpd = Math.hypot(p.vx || 0, p.vy || 0);

  // 進行方向と目標方向の内積からターン角度を判定（急角度ほど減速、AGIが高いほど粘る＋カットバック芝しぶき）
  let effMaxSpd = safeMaxSpd;
  if (curSpd > 1.2) {
    const dot = ((p.vx / curSpd) * dirX) + ((p.vy / curSpd) * dirY);
    if (dot < 0.72) {
      const sharpness = (0.72 - dot) / 1.72; // 0..1
      const agiMit = 0.55 + (agiStat / 100) * 0.35; // 0.55..0.90
      effMaxSpd *= Math.max(0.38, 1 - sharpness * (1 - agiMit * 0.65));
      if (!isHeavy && curSpd > 2.8 && dot < 0.48 && turfBits.length < 48 && Math.random() < 0.42) {
        const tc = (weather && (weather.type === 'blizzard' || weather.type === 'light_snow' || weather.type === 'snow'))
          ? 'rgba(241,245,249,A)' : 'rgba(74,222,128,A)';
        for (let k = 0; k < 2; k++) {
          turfBits.push({
            x: p.x, y: p.y,
            vx: -(p.vx || 0) * 0.35 + (Math.random() - 0.5) * 2.4,
            vy: -(p.vy || 0) * 0.35 + (Math.random() - 0.5) * 2.4,
            el: 0, dur: 0.34, col: tc
          });
        }
      }
    }
  }

  // 到着直前のソフト減速（ストップ指定時）
  if (opts.arriveSlow && dist < 1.6) {
    effMaxSpd *= Math.max(0.28, dist / 1.6);
  }

  const desVx = dirX * effMaxSpd;
  const desVy = dirY * effMaxSpd;
  const dvx = desVx - (p.vx || 0);
  const dvy = desVy - (p.vy || 0);
  const dvMag = Math.hypot(dvx, dvy);
  const maxDelta = baseAccel * (opts.accelMul || 1.0) * dt;

  if (dvMag <= maxDelta) {
    p.vx = desVx; p.vy = desVy;
  } else if (dvMag > 0.001) {
    p.vx = (p.vx || 0) + (dvx / dvMag) * maxDelta;
    p.vy = (p.vy || 0) + (dvy / dvMag) * maxDelta;
  }

  const minClampX = opts.allowOob ? 0.45 : 0.75;
  p.x = Math.max(minClampX, Math.min(FIELD_W - minClampX, p.x + p.vx * dt));
  p.y = Math.max(SCENERY_H_YD + 0.6, p.y + p.vy * dt);
  return dist;
}

// ランプレイの指定ギャップ（走路中心X）を算出

function getExactPlayYards(car) {
  if (!car || !Number.isFinite(car.y)) return 0;
  const raw = Math.round((LOS_SCREEN_Y - car.y) + (scrollYdsAccum || 0));
  const startLos = (typeof match.playStartLosYard === 'number') ? match.playStartLosYard : match.losYard;
  return Math.max(-8 - startLos, Math.min(100 - startLos, raw));
}

function getRunHoleCenterX() {
  const mid = FIELD_W / 2;
  if (!activeOffPlay || activeOffPlay.type !== 'run') return mid;
  const pri = activeOffPlay.primary || 'RB';
  const rts = activeOffPlay.routes && activeOffPlay.routes[pri];
  if (rts && rts.length >= 2) return rts[1].x;
  if (rts && rts.length === 1) return rts[0].x;
  return mid;
}

function simLoop(now) {
  const rawDt = Math.min((now - lastTs) / 1000, 0.045);
  lastTs = now;

  // カメラシェイク減衰（ヒットストップ中も画面は揺らす）
  if (cameraShake.timer > 0) {
    cameraShake.timer = Math.max(0, cameraShake.timer - rawDt);
  }

  // ヒットストップ（一瞬のタメ：0.08秒間物理進行を停止して衝撃を強調）
  if (hitStopTimer > 0) {
    hitStopTimer = Math.max(0, hitStopTimer - rawDt);
    renderGame();
    animId = requestAnimationFrame(simLoop);
    return;
  }

  // ハイライト・スローモーション判定（20YD超ロングパス捕球直前 or エンドゾーン直前の攻防 → 自動 0.25x）
  let autoSlow = false;
  if (!preSnapState && !tackleSequence && ball) {
    if (ball.inAir) {
      const fProg = ball.flightEl / Math.max(0.01, ball.flightDur);
      const targetAbsYd = match.losYard + (LOS_SCREEN_Y - ball.targetY);
      if (((ball.throwDist || 0) >= 20 && fProg >= 0.72) || (targetAbsYd >= 92 && fProg >= 0.72)) {
        autoSlow = true;
      }
    } else if (ball.holder) {
      const car = ball.holder;
      const absYd = match.losYard + (LOS_SCREEN_Y - car.y);
      if (absYd >= 94 || car.y <= SCENERY_H_YD + 6.5) {
        const nearDef = defense.some(d => d.stunTimer <= 0 && Math.hypot(d.x - car.x, d.y - car.y) < 4.8);
        if (nearDef) autoSlow = true;
      }
    }
  }
  isHighlightSlowMo = autoSlow;

  const baseSpeedMult = SPEED_STEPS[speedIdx]; // デフォルト 0.4x スローモーション
  const speedMult = autoSlow ? Math.min(baseSpeedMult, 0.25) : baseSpeedMult;
  const dt = rawDt * speedMult;
  simTime += dt;
  ambientTime += rawDt * Math.max(0.4, speedMult);

  const fxDt = rawDt * Math.max(0.4, speedMult);
  effects.forEach(e => e.el += fxDt);
  effects = effects.filter(e => e.el < e.dur);

  turfBits.forEach(tb => { tb.x += tb.vx * dt; tb.y += tb.vy * dt; tb.el += fxDt; });
  turfBits = turfBits.filter(tb => tb.el < tb.dur);

  const rwPart = getRelativeWind(weather, match.attackDir);
  weatherParticles.forEach(pt => {
    pt.y += (pt.v - rwPart.along * 0.25) * dt;
    pt.x += (rwPart.cross * 0.42) * dt;
    if (pt.y > VISIBLE_H) { pt.y = SCENERY_H_YD; pt.x = Math.random() * FIELD_W; }
    if (pt.y < SCENERY_H_YD) { pt.y = VISIBLE_H; pt.x = Math.random() * FIELD_W; }
    if (pt.x < 0) pt.x += FIELD_W;
    if (pt.x > FIELD_W) pt.x -= FIELD_W;
  });

  const qb = offense.find(p => p.id === 'QB');
  const rb = offense.find(p => p.id === 'RB');
  const dPlay = activeDefPlayObj;


  // -1. プリスナップ演出フェーズ（約2.2〜2.7秒: ハドル解散→シフト→Set静止→ジェットモーション→ケイデンス＆スナップ）
  if (preSnapState) {
    // 再生速度（0.4xスロー / 1.0x / 1.5x）に自然に追従
    const psDt = rawDt * Math.max(0.45, speedMult);
    preSnapState.timer += psDt;
    const t = preSnapState.timer;
    const qbP = offense.find(p => p.id === 'QB');
    const cP  = offense.find(p => p.id === 'C');

    // フェーズ1: ハドル解散〜ラインセット（OL/DLがLOSへ一歩詰めて3点スタンスへ腰を落とす）
    if (t < preSnapState.tHuddleEnd) {
      preSnapState.phase = 'huddle_set';
      const hProg = Math.min(1, t / Math.max(0.01, preSnapState.tHuddleEnd));
      const easeH = 1 - Math.pow(1 - hProg, 2.2);
      offense.forEach(p => {
        if (p.role === 'OL' && typeof p.preStartY === 'number') {
          p.y = p.preStartY + (p.startY - p.preStartY) * easeH;
          p.vy = hProg < 0.92 ? -2.2 : 0;
        }
      });
      defense.forEach(d => {
        if (d.role === 'DL' && typeof d.preStartY === 'number') {
          const targetY = typeof d.startY === 'number' ? d.startY : (d.preStartY + 1.15);
          d.y = d.preStartY + (targetY - d.preStartY) * easeH;
          d.vy = hProg < 0.92 ? 2.2 : 0;
        }
      });
      if (ball && cP) { ball.x = cP.x; ball.y = cP.y - 0.35; ball.z = 0; }
    }
    // フェーズ2a: フォーメーション・シフト（TE/RB/スロットWRが同時に反対サイド等へシフト移動）
    else if (t < preSnapState.tShiftEnd) {
      preSnapState.phase = 'shift';
      offense.forEach(p => { if (p.role === 'OL') { p.y = p.startY; p.vy = 0; } });
      defense.forEach(d => { if (d.role === 'DL') { d.y = d.startY; d.vy = 0; } });
      if (!preSnapState.shiftAnnounced && preSnapState.shiftList.length > 0) {
        preSnapState.shiftAnnounced = true;
        const names = preSnapState.shiftList.map(s => `${s.p.role}#${s.p.num}`).join(' & ');
        setTicker(`🔄 フォーメーション・シフト！ (${names})`, '守備フロントがアジャストを再確認...', '#38bdf8');
      }
      const sProg = Math.min(1, (t - preSnapState.tHuddleEnd) / Math.max(0.01, preSnapState.tShiftEnd - preSnapState.tHuddleEnd));
      const easeS = sProg * sProg * (3 - 2 * sProg);
      preSnapState.shiftList.forEach(sh => {
        const prevX = sh.p.x, prevY = sh.p.y;
        sh.p.x = sh.sx + (sh.tx - sh.sx) * easeS;
        sh.p.y = sh.sy + (sh.ty - sh.sy) * easeS;
        sh.p.vx = (sh.p.x - prevX) / Math.max(0.008, psDt);
        sh.p.vy = (sh.p.y - prevY) / Math.max(0.008, psDt);
      });
      if (ball && cP) { ball.x = cP.x; ball.y = cP.y - 0.35; ball.z = 0; }
    }
    // フェーズ2b: シフト完了後の静止「SET」溜め（ルール上の1秒静止＆緊張感の演出）
    else if (t < preSnapState.tHoldEnd) {
      preSnapState.phase = 'set_hold';
      offense.forEach(p => { p.vx = 0; p.vy = 0; });
      defense.forEach(d => { d.vx = 0; d.vy = 0; });
      preSnapState.shiftList.forEach(sh => { sh.p.x = sh.tx; sh.p.y = sh.ty; sh.p.startX = sh.tx; sh.p.startY = sh.ty; });
      if (!preSnapState.holdAnnounced) {
        preSnapState.holdAnnounced = true;
        setTicker(
          `🔒 全員セット完了（SET）— 静寂の溜め`,
          preSnapState.motionWr ? `続いて ${preSnapState.motionWr.role} #${preSnapState.motionWr.num} がモーション開始...` : `QB #${qbP ? qbP.num : 12} が最終スナップカウントに入る`,
          '#93c5fd'
        );
      }
      if (ball && cP) { ball.x = cP.x; ball.y = cP.y - 0.35; ball.z = 0; }
    }
    // フェーズ3: ジェット／オービット・モーション（加減速イージング＆マン追従 vs ゾーン受け渡し）
    else if (t < preSnapState.tMotionEnd) {
      preSnapState.phase = 'motion';
      if (preSnapState.motionWr) {
        const mw = preSnapState.motionWr;
        if (!preSnapState.motionAnnounced) {
          preSnapState.motionAnnounced = true;
          const kindLbl = mw.role === 'RB' ? 'オービット・モーション' : 'ジェット・モーション';
          setTicker(
            `⚡ ${kindLbl}！ ${mw.role} #${mw.num} がLOS後方を横切る！`,
            preSnapState.motionDef ? `マンカバー察知！ 守備 #${preSnapState.motionDef.num} が横ステップで追従` : 'ゾーンカバー濃厚！ 守備DBは定位置でカバー受け渡し',
            '#fb923c'
          );
        }
        const mProg = Math.min(1, (t - preSnapState.tHoldEnd) / Math.max(0.01, preSnapState.tMotionEnd - preSnapState.tHoldEnd));
        // 滑らかな加減速イージング（S字カーブ）
        const easeM = mProg < 0.5 ? 2 * mProg * mProg : 1 - Math.pow(-2 * mProg + 2, 2) / 2;
        const prevX = mw.x, prevY = mw.y;
        mw.x = preSnapState.motionStartX + (preSnapState.motionTargetX - preSnapState.motionStartX) * easeM;
        mw.y = (mw.role === 'RB' ? (LOS_SCREEN_Y + 3.2) : (LOS_SCREEN_Y + 1.45)) + Math.sin(mProg * Math.PI) * 0.45;
        mw.vx = (mw.x - prevX) / Math.max(0.008, psDt);
        mw.vy = (mw.y - prevY) / Math.max(0.008, psDt);

        if (preSnapState.motionDef) {
          const md = preSnapState.motionDef;
          const prevDx = md.x;
          md.x += ((mw.x - md.x) * Math.min(1, psDt * 7.5));
          md.vx = (md.x - prevDx) / Math.max(0.008, psDt);
        }
      }
      if (ball && cP) { ball.x = cP.x; ball.y = cP.y - 0.35; ball.z = 0; }
    }
    // フェーズ4a: QBケイデンス「SET, HUT!」最終溜め
    else if (t < preSnapState.tCadenceEnd) {
      preSnapState.phase = 'cadence';
      if (!preSnapState.cadenceAnnounced) {
        preSnapState.cadenceAnnounced = true;
        setTicker(`📣 「SET... HUT!!」 QB #${qbP ? qbP.num : 12} がケイデンスコール！`, 'ラインが爆発する直前の緊張感！', '#fde047');
      }
      if (ball && cP) { ball.x = cP.x; ball.y = cP.y - 0.35; ball.z = 0; }
    }
    // フェーズ4b: CからQBへのスナップ軌道
    else {
      preSnapState.phase = 'snap';
      if (!preSnapState.snapAnnounced) {
        preSnapState.snapAnnounced = true;
        SoundEngine.playSnapSound();
        SoundEngine.playWhistle('snap');
        setTicker(`🏈 スナップ！ C #${cP ? cP.num : 55} → QB #${qbP ? qbP.num : 12}`, `${activeOffPlay.formation} vs ${activeDefPlayObj.formation}`, '#facc15');
      }
      const sProg = Math.min(1, (t - preSnapState.tCadenceEnd) / Math.max(0.01, preSnapState.dur - preSnapState.tCadenceEnd));
      if (ball && qbP) {
        ball.holder = null;
        ball.x = preSnapState.snapStartX + (qbP.x + 0.25 - preSnapState.snapStartX) * sProg;
        ball.y = preSnapState.snapStartY + (qbP.y - preSnapState.snapStartY) * sProg;
        ball.z = Math.sin(sProg * Math.PI) * 0.85;
        ball.angle = Math.atan2(qbP.y - preSnapState.snapStartY, qbP.x - preSnapState.snapStartX);
      }
    }

    // プリスナップ完了 → スナップ前反則判定＆本プレー開始
    if (t >= preSnapState.dur) {
      const syncMovedPlayerWaypoints = (mp) => {
        if (!mp) return;
        mp.startX = mp.x; mp.startY = mp.y;
        if (!Array.isArray(mp.waypoints)) mp.waypoints = [];
        while (mp.waypoints.length > 0 && Math.hypot(mp.waypoints[0].x - mp.x, mp.waypoints[0].y - mp.y) < 1.1) {
          mp.waypoints.shift();
        }
        if (mp.waypoints.length === 0) {
          const sideDir = mp.x >= FIELD_W / 2 ? 1 : -1;
          mp.waypoints = [
            { x: Math.max(3.0, Math.min(FIELD_W - 3.0, mp.x + sideDir * 3.0)), y: Math.max(SCENERY_H_YD + 2.0, LOS_SCREEN_Y - 9.0) },
            { x: Math.max(3.0, Math.min(FIELD_W - 3.0, mp.x + sideDir * 5.0)), y: Math.max(SCENERY_H_YD + 1.5, LOS_SCREEN_Y - 17.0) }
          ];
        }
      };
      if (preSnapState.shiftList && preSnapState.shiftList.length > 0) {
        preSnapState.shiftList.forEach(sh => syncMovedPlayerWaypoints(sh.p));
      }
      const mw = preSnapState.motionWr;
      if (mw) {
        mw.startX = mw.x; mw.startY = mw.y;
        if (activeOffPlay.type === 'run' && activeOffPlay.primary === mw.id) {
          const sideDir = mw.x >= FIELD_W / 2 ? 1 : -1;
          mw.waypoints = [
            { x: Math.max(3.5, Math.min(FIELD_W - 3.5, mw.x + sideDir * 7.5)), y: LOS_SCREEN_Y - 1.2 },
            { x: Math.max(3.0, Math.min(FIELD_W - 3.0, mw.x + sideDir * 9.5)), y: LOS_SCREEN_Y - 16.0 }
          ];
        } else {
          syncMovedPlayerWaypoints(mw);
        }
      }
      offense.forEach(p => { p.vx = 0; p.vy = 0; });
      defense.forEach(d => { d.vx = 0; d.vy = 0; });
      if (ball && qbP) {
        ball.holder = qbP; ball.x = qbP.x + 0.35; ball.y = qbP.y; ball.z = 0; ball.inAir = false;
        SoundEngine.playSnapSound();
      }
      preSnapState = null;
      simTime = 0;

      // スナップ前反則チェック（フォルススタート・オフサイド・ディレイ）
      const prePen = rollPenaltyEvent('pre', getActiveOffTeam(), getActiveDefTeam(), activeOffPlay.type === 'pass');
      if (prePen) {
        applyPenaltyResult(prePen);
        return;
      }
      setTicker(`プレー開始！ [${activeOffPlay.name}] vs 守備[${activeDefPlayObj.name}]`, `${activeOffPlay.formation} vs ${activeDefPlayObj.formation} • ${activeMatchup.badge}`, '#facc15');
    }

    renderGame();
    animId = requestAnimationFrame(simLoop);
    return;
  }

  // 0. タックル成立後の慣性吹き飛び・倒れ込みアニメーション（1〜2ヤード）
  if (tackleSequence) {
    tackleSequence.timer += dt;
    const prog = Math.min(1, tackleSequence.timer / tackleSequence.dur);
    const decay = Math.pow(1 - prog, 1.35);
    const car = tackleSequence.car;
    const tk = tackleSequence.tackler;

    // キャリアーとタックラーが慣性で1〜2ヤード滑りながら倒れ込む（サイドライン押し出しOOB対応）
    const stepVx = tackleSequence.vx * decay;
    const stepVy = tackleSequence.vy * decay;
    car.vx = stepVx; car.vy = stepVy;
    car.x = Math.max(0.55, Math.min(FIELD_W - 0.55, car.x + stepVx * dt));
    car.y = Math.max(SCENERY_H_YD + 0.8, car.y + stepVy * dt);
    car.fallProg = prog;
    if (car.x <= 1.4 || car.x >= FIELD_W - 1.4) {
      tackleSequence.pushedOob = true;
    }

    if (tk) {
      tk.vx = stepVx * 0.92; tk.vy = stepVy * 0.92;
      tk.x = Math.max(0.55, Math.min(FIELD_W - 0.55, tk.x + tk.vx * dt));
      tk.y = Math.max(SCENERY_H_YD + 0.8, tk.y + tk.vy * dt);
      tk.fallProg = Math.min(1, prog * 1.15);
    }
    if (ball) { ball.x = car.x + 0.28; ball.y = car.y; ball.z = 0; }

    // 倒れ込み中の芝飛散
    if (prog < 0.6 && Math.random() < 0.35) {
      spawnEffect(car.x, car.y, 'rgba(250,204,21,A)', true);
    }

    // 倒れ込みでエンドゾーンを割った場合は執念のタッチダウン！（実際の残りヤード基準）
    const startLosTk = (typeof match.playStartLosYard === 'number') ? match.playStartLosYard : match.losYard;
    const liveGain = getExactPlayYards(car);
    if (tackleSequence.pendingRes.type !== 'fumble' && !tackleSequence.pendingRes.isSack && (startLosTk + liveGain >= 100)) {
      const tdYd = Math.max(1, 100 - startLosTk);
      tackleSequence = null;
      SoundEngine.playCrowdRoar('td');
      spawnEffect(car.x, car.y, 'rgba(250,204,21,A)', true);
      floatTag = { x: car.x, y: car.y, text: `TOUCHDOWN! +${tdYd}YD`, color: '#facc15' };
      finishPlayResult({ type:'td', yards:tdYd, msg:`🎉 執念のダイビングTD！！ (+${tdYd}YD / +7点)`, sub:`${car.role} #${car.num} がタックルを浴びながらゴールラインを割った！`, color:'#facc15' });
      renderGame(); return;
    }

    if (prog >= 1) {
      const res = tackleSequence.pendingRes;
      const finalGain = getExactPlayYards(car);
      const startLosTk = (typeof match.playStartLosYard === 'number') ? match.playStartLosYard : match.losYard;
      const baseToGoTk = (typeof match.playStartToGo === 'number') ? match.playStartToGo : match.toGo;
      const pushedOob = !!(tackleSequence.pushedOob || car.x <= 1.4 || car.x >= FIELD_W - 1.4);
      if (res.type !== 'fumble' && (startLosTk + finalGain) <= 0) {
        res.type = 'safety';
        res.yards = finalGain;
        res.outOfBounds = false;
        res.color = '#facc15';
        res.msg = `🚨 セーフティ！！ 自陣エンドゾーン内でタックル (+2点 & 攻守交代)`;
        res.sub = `${res.isSack ? 'エンドゾーン内でのQBサック！' : '自陣ゴールライン後方でのロスタックル！'} 守備側に2点と攻撃権！`;
        floatTag = { x: car.x, y: car.y, text: 'SAFETY! +2PT', color: '#facc15' };
      } else if (res.type === 'fumble') {
        res.yards = finalGain;
      } else if (res.type === 'normal' && !res.isSack) {
        res.yards = finalGain;
        const sgn = finalGain > 0 ? `+${finalGain}` : `${finalGain}`;
        const col = finalGain >= baseToGoTk ? '#4ade80' : (finalGain > 0 ? '#38bdf8' : '#f87171');
        res.outOfBounds = pushedOob;
        res.color = col;
        res.msg = `${car.role} #${car.num} が ${sgn} ヤード獲得${pushedOob ? ' (押し出しOOB・時計停止)' : ''}`;
        floatTag = { x: car.x, y: car.y, text: pushedOob ? `OOB ${sgn}YD` : `${sgn} YDS`, color: col };
      } else if (res.isSack) {
        res.yards = finalGain;
        res.outOfBounds = pushedOob;
        res.msg = `💥 QBサック！ (${finalGain} YD)${pushedOob ? ' (OOB)' : ''}`;
        floatTag = { x: car.x, y: car.y, text: `SACK ${finalGain}YD`, color: '#f87171' };
      }
      tackleSequence = null;
      finishPlayResult(res);
      renderGame(); return;
    }

    renderGame();
    animId = requestAnimationFrame(simLoop);
    return;
  }

  // 3段階カメラ追従（斜め後ろ上方 / グラウンド視線 / 上空ビュー追従ズーム）
  let focusX = ball ? ball.x : FIELD_W / 2;
  let focusY = ball ? ball.y : LOS_SCREEN_Y;
  if (ball && ball.holder) {
    focusX += (ball.holder.vx || 0) * 0.22;
    focusY += (ball.holder.vy || 0) * 0.22 - 0.8;
  } else if (ball && ball.inAir) {
    focusX = ball.x * 0.65 + ball.targetX * 0.35;
    focusY = ball.y * 0.65 + ball.targetY * 0.35;
  }

  if (camera.mode === 'top') {
    camera.targetZoom = 1.38;
    camera.zoom += (camera.targetZoom - camera.zoom) * Math.min(1, rawDt * 4.2);
    const halfW = (FIELD_W / 2) / camera.zoom;
    const halfH = (VISIBLE_H / 2) / camera.zoom;
    camera.targetCx = Math.max(halfW, Math.min(FIELD_W - halfW, focusX));
    camera.targetCy = Math.max(halfH, Math.min(VISIBLE_H - halfH, focusY));
    camera.cx += (camera.targetCx - camera.cx) * Math.min(1, rawDt * 5.0);
    camera.cy += (camera.targetCy - camera.cy) * Math.min(1, rawDt * 5.0);
  } else {
    camera.zoom = 1.0;
    camera.targetCx = Math.max(8, Math.min(FIELD_W - 8, focusX));
    camera.targetCy = Math.max(SCENERY_H_YD + 4, Math.min(LOS_SCREEN_Y + 9, focusY + 1.2));
    camera.cx += (camera.targetCx - camera.cx) * Math.min(1, rawDt * 4.5);
    camera.cy += (camera.targetCy - camera.cy) * Math.min(1, rawDt * 4.5);
  }

  // 1. オフェンス移動（慣性加減速・馬蹄形ポケット形成・ラン走路こじ開け）
  const runHoleX = getRunHoleCenterX();
  const isPassPocket = (activeOffPlay.type === 'pass' && !passThrown && ball.holder === qb);

  offense.forEach(p => {
    p.engaged = false;
    if (p.throwAnim > 0) p.throwAnim -= dt;
    if (p.jumpTimer > 0) p.jumpTimer -= dt;
    if (p.diveTimer > 0) p.diveTimer = Math.max(0, p.diveTimer - dt);

    // リアルなOLライン戦（トレンチ）
    if (p.role === 'OL') {
      if (isPassPocket) {
        // パス時：QBを中心に馬蹄形（U字アーク）ポケットを形成して後退しつつ最接近DLを塞ぐ
        const arcOffsets = {
          C:  [0,    -2.9],
          LT: [-2.9, -2.2],
          RT: [2.9,  -2.2]
        };
        const [ox, oy] = arcOffsets[p.id] || [0, -2.5];
        let tx = qb.x + ox;
        let ty = Math.max(LOS_SCREEN_Y + 0.8, qb.y + oy);

        // 接近するDL/ブリッツLBがいればQBとの間に体を滑り込ませる
        let threat = null, minTD = 3.2;
        defense.forEach(d => {
          if (d.role !== 'DL' && !d.blitz) return;
          const dd = Math.hypot(d.x - p.x, d.y - p.y);
          if (dd < minTD) { minTD = dd; threat = d; }
        });
        if (threat) {
          tx = threat.x * 0.72 + qb.x * 0.28;
          ty = Math.max(LOS_SCREEN_Y + 0.5, threat.y * 0.72 + qb.y * 0.28);
        }
        steerPlayerWithInertia(p, tx, ty, p.speed * 1.05, dt, { arriveSlow: true, stopDist: 0.18 });
      } else if (activeOffPlay.type === 'run') {
        // ラン時：ハンドオフ直後(1.3秒間)はOLがDL/LBを力強く押し込み、指定ギャップのランレーンを切り開く
        let targetDL = null, minDD = 4.6;
        defense.forEach(d => {
          if (d.role !== 'DL' && d.role !== 'LB') return;
          const dd = Math.hypot(d.x - p.x, d.y - p.y);
          if (dd < minDD) { minDD = dd; targetDL = d; }
        });
        const washDir = (p.startX <= runHoleX) ? -1 : 1;
        const surgeMul = simTime < 1.35 ? 1.28 : 1.08;
        if (targetDL) {
          const tx = targetDL.x + washDir * 1.25;
          const ty = targetDL.y - 1.35;
          steerPlayerWithInertia(p, tx, ty, p.speed * surgeMul, dt, { accelMul: 1.45 });
        } else {
          steerPlayerWithInertia(p, p.startX + washDir * 1.9, LOS_SCREEN_Y - 4.2, p.speed * surgeMul, dt, { accelMul: 1.25 });
        }
      } else {
        // ボールが離れた後やスクランブル時のセカンドレベルブロック
        steerPlayerWithInertia(p, p.x, p.y - 1.5, p.speed * 0.8, dt, { arriveSlow: true });
      }
      return;
    }

    // QB専用のポケットワーク（ドロップバック後のステップアップ＆ラッシュ回避）
    if (p.id === 'QB' && activeOffPlay.type === 'pass' && !passThrown && ball.holder === p && !qbScrambling) {
      if (p.waypoints.length > 0) {
        const t = p.waypoints[0];
        const dist = steerPlayerWithInertia(p, t.x, t.y, p.speed * 0.95, dt, { arriveSlow: true });
        if (dist < 0.42) p.waypoints.shift();
      } else {
        // ポケット内で最接近するパスラッシャー（DL/ブリッツLB）の圧力を検知して回避ステップ
        let dodgeX = 0, dodgeY = 0, closestRush = 99;
        defense.forEach(d => {
          if (d.stunTimer > 0) return;
          const dd = Math.hypot(d.x - p.x, d.y - p.y);
          if (dd < 4.5) {
            if (dd < closestRush) closestRush = dd;
            const weight = (4.5 - dd) / 4.5;
            // ラッシャーと逆方向へ横スライド＋わずかにステップアップ（前方へ詰める）
            dodgeX += (p.x >= d.x ? 1 : -1) * weight * 1.45;
            dodgeY += (d.y < p.y ? -0.55 : 0.45) * weight;
          }
        });
        // ポケット中央（mid付近）へステップアップしながらプレッシャーをかわす
        const pocketBaseX = p.startX + Math.max(-3.2, Math.min(3.2, dodgeX));
        const pocketBaseY = Math.max(LOS_SCREEN_Y + 2.4, Math.min(LOS_SCREEN_Y + 7.6, (LOS_SCREEN_Y + 5.8) + dodgeY));
        steerPlayerWithInertia(p, pocketBaseX, pocketBaseY, p.speed * 0.68, dt, { arriveSlow: true, stopDist: 0.22 });
      }
      return;
    }

    // ボール空中時：ターゲットレシーバーは着弾点へ全力追従
    if (ball.inAir && ball.targetRec === p) {
      steerPlayerWithInertia(p, ball.targetX, ball.targetY, p.speed * 1.04, dt, { accelMul: 1.35, stopDist: 0.22 });
      return;
    }

    if (p.waypoints.length > 0) {
      const t = p.waypoints[0];
      const isRunCarrier = (activeOffPlay.type === 'run' && p.id === activeOffPlay.primary);
      // NFL実測ペース連動：ランは自然な加速・ギャップ通過(平均4〜5秒)、パスルートは2.7〜3.2秒の展開に同期
      const spdMul = isRunCarrier ? 0.94 : (activeOffPlay.type === 'pass' ? 0.80 : 0.90);
      const dist = steerPlayerWithInertia(p, t.x, t.y, p.speed * spdMul, dt, { arriveSlow: p.waypoints.length === 1 && p.id === 'QB', accelMul: isRunCarrier ? 1.18 : 1.0 });
      if (dist < (isRunCarrier ? 0.65 : 0.50)) p.waypoints.shift();
    } else if (ball.holder === p) {
      // ボール保持者の走力（実NFL時速20〜22mph ≒ 8.5〜10 yd/s相当、ボール保持負荷8〜11%反映）
      const pwrV = (p.stats && p.stats.pwr) || 72;
      const agiV = (p.stats && p.stats.agi) || 72;
      const carryRelief = Math.min(0.03, ((pwrV + agiV) / 2 - 65) * 0.0012);
      const baseCarryDrop = 0.11 - carryRelief;
      const carrySpdMul = Math.max(0.86, Math.min(0.92, 1.0 - baseCarryDrop));

      let laneShift = 0;
      let hasCloseDef = false;
      defense.forEach(d => {
        if (d.stunTimer > 0) return;
        const dyAhead = p.y - d.y;
        const distD = Math.hypot(d.x - p.x, d.y - p.y);
        if (distD < 6.5) hasCloseDef = true;
        if (dyAhead > 0.2 && dyAhead < 6.0 && Math.abs(d.x - p.x) < 2.6) {
          laneShift += (p.x >= d.x ? 1.85 : -1.85);
        }
      });

      // 残り時間が少ないビハインド／同点（2ミニッツドリル・ノーハドル）時は意図的にサイドラインへ逃げて時計を止める
      const offScAi = match.possession === 'user' ? match.userScore : match.oppScore;
      const defScAi = match.possession === 'user' ? match.oppScore : match.userScore;
      const wantClockStopOob = !match.gameOver && (
        isNoHuddleNow(match.possession) ||
        ((match.quarter === 2 || match.quarter === 4) && match.clockSec <= 125 && offScAi <= defScAi)
      );
      const nearLeftEdge = p.x <= 11.5;
      const nearRightEdge = p.x >= FIELD_W - 11.5;

      let targetX, targetY, allowOobRun = false;
      if (wantClockStopOob && hasCloseDef && (nearLeftEdge || nearRightEdge)) {
        allowOobRun = true;
        targetX = nearLeftEdge ? 0.65 : (FIELD_W - 0.65);
        targetY = Math.max(SCENERY_H_YD + 0.5, p.y - 4.8);
      } else {
        targetX = Math.max(0.85, Math.min(FIELD_W - 0.85, p.x + laneShift));
        if (p.x < 2.4 && laneShift >= 0) targetX = p.x + 1.6;
        else if (p.x > FIELD_W - 2.4 && laneShift <= 0) targetX = p.x - 1.6;
        if (p.x < 3.6 && laneShift < -0.5) allowOobRun = true;
        if (p.x > FIELD_W - 3.6 && laneShift > 0.5) allowOobRun = true;
        targetY = Math.max(SCENERY_H_YD + 0.5, p.y - 14);
      }
      steerPlayerWithInertia(p, targetX, targetY, p.speed * carrySpdMul, dt, { accelMul: 1.08, allowOob: allowOobRun });
    } else {
      // v52: ウェイポイント消化後の棒立ち静止を廃止し、プレー状況に応じた継続ムーブを実行
      if (activeOffPlay.type === 'pass' && !passThrown && !qbScrambling) {
        if (p.id === 'RB') {
          // RB: ポケット付近に迫るラッシャーがいればチップブロック、いなければチェックダウン／フラットへ継続展開
          let nearRush = null, minR = 4.2;
          defense.forEach(d => {
            if (d.stunTimer > 0) return;
            const dd = Math.hypot(d.x - qb.x, d.y - qb.y);
            if (dd < minR) { minR = dd; nearRush = d; }
          });
          if (nearRush) {
            steerPlayerWithInertia(p, nearRush.x, nearRush.y + 0.4, p.speed * 0.84, dt, { accelMul: 1.15 });
          } else {
            const sideDir = p.x >= FIELD_W / 2 ? 1 : -1;
            const flatX = Math.max(4.5, Math.min(FIELD_W - 4.5, p.x + sideDir * 4.0));
            const flatY = Math.max(SCENERY_H_YD + 3.0, Math.min(LOS_SCREEN_Y + 2.5, p.y - 2.5));
            steerPlayerWithInertia(p, flatX, flatY, p.speed * 0.65, dt, { accelMul: 0.95 });
          }
        } else {
          // WR / TE: スクランブルドリル（最寄り守備から離れる空きスペースへ継続ムーブ）
          let nearD = null, minD = 99;
          defense.forEach(d => {
            if (d.stunTimer > 0) return;
            const dd = Math.hypot(d.x - p.x, d.y - p.y);
            if (dd < minD) { minD = dd; nearD = d; }
          });
          const awayX = nearD ? (p.x >= nearD.x ? 1 : -1) : (p.x < FIELD_W / 2 ? 1 : -1);
          const waveX = Math.sin(simTime * 2.1 + (p.num || 1)) * 3.5;
          let drillX = Math.max(3.2, Math.min(FIELD_W - 3.2, p.x + awayX * 4.5 + waveX));
          if (p.x < 4.5) drillX = p.x + 5.0;
          else if (p.x > FIELD_W - 4.5) drillX = p.x - 5.0;
          const drillY = p.y > SCENERY_H_YD + 6.0
            ? Math.max(SCENERY_H_YD + 2.2, p.y - 3.6)
            : Math.min(LOS_SCREEN_Y - 4.0, p.y + 2.8);
          steerPlayerWithInertia(p, drillX, drillY, p.speed * 0.68, dt, { accelMul: 1.0 });
        }
      } else {
        // ランプレー／パス捕球後／スクランブル中：ボール保持者前方の最寄り守備へリード＆ダウンフィールドブロック
        const carRef = ball.holder || qb;
        let blkTarget = null, bestScore = 999;
        defense.forEach(d => {
          if (d.stunTimer > 0) return;
          const dp = Math.hypot(d.x - p.x, d.y - p.y);
          const dc = carRef ? Math.hypot(d.x - carRef.x, d.y - carRef.y) : dp;
          const sc = dp * 0.65 + dc * 0.35;
          if (sc < bestScore && dp < 16.0) { bestScore = sc; blkTarget = d; }
        });
        if (blkTarget) {
          steerPlayerWithInertia(p, blkTarget.x, blkTarget.y + 0.5, p.speed * 0.84, dt, { accelMul: 1.12 });
        } else if (carRef) {
          const leadX = Math.max(3.2, Math.min(FIELD_W - 3.2, p.x + (carRef.x - p.x) * 0.25));
          const leadY = Math.max(SCENERY_H_YD + 1.5, Math.min(p.y - 3.5, carRef.y - 4.0));
          steerPlayerWithInertia(p, leadX, leadY, p.speed * 0.78, dt, { accelMul: 1.0 });
        } else {
          steerPlayerWithInertia(p, p.x, Math.max(SCENERY_H_YD + 1.5, p.y - 4.0), p.speed * 0.72, dt);
        }
      }
    }
  });

  // 2. ハンドオフ（QBランにも対応）
  if (activeOffPlay.type === 'run' && !handoffDone) {
    const runner = offense.find(p => p.id === activeOffPlay.primary) || rb;
    if (runner.id === 'QB' || Math.hypot(qb.x - runner.x, qb.y - runner.y) < 1.9 || simTime >= 0.55) {
      handoffDone = true; ball.holder = runner;
      spawnEffect(runner.x, runner.y, 'rgba(250,204,21,A)', false);
      const msg = runner.id === 'QB' ? `QB #${qb.num} が自ら駆け上がる！` : `${runner.role} #${runner.num} へハンドオフ！`;
      setTicker(msg, `${activeMatchup.badge} • ${activeMatchup.reason}`, '#38bdf8');
    }
  }

  // 3. QBプログレッション探索（第1→第2→チェックダウンRB）＆ スクランブル判断
  const isSackBias = !!(activePlayPlan && activePlayPlan.mode === 'pass' && (activePlayPlan.outcome === 'sack' || activePlayPlan.outcome === 'fumble'));
  const isTightCovBias = !!(activePlayPlan && activePlayPlan.mode === 'pass' && (activePlayPlan.outcome === 'inc' || activePlayPlan.outcome === 'pbu' || activePlayPlan.outcome === 'int' || isSackBias));
  if (activeOffPlay.type === 'pass' && !passThrown && ball.holder === qb && !qbScrambling) {
    const audPass = ensurePreSnapAudible();
    const effPriId = (match.possession === 'user' && audPass.overridePrimaryId) ? audPass.overridePrimaryId : activeOffPlay.primary;
    const pri = offense.find(p => p.id === effPriId) || offense.find(p => p.id === 'WR1');
    const secCandId = (activeOffPlay.secondary && activeOffPlay.secondary !== pri.id)
      ? activeOffPlay.secondary
      : (activeOffPlay.primary && activeOffPlay.primary !== pri.id ? activeOffPlay.primary : 'WR2');
    const sec = offense.find(p => p.id === secCandId && p.id !== pri.id) || offense.find(p => p.id === 'WR2' && p.id !== pri.id) || offense.find(p => p.id === 'WR1' && p.id !== pri.id) || pri;
    const chk = offense.find(p => p.id === 'RB' && p.id !== pri.id && p.id !== sec.id)
             || offense.find(p => p.id === 'TE' && p.id !== pri.id && p.id !== sec.id)
             || offense.find(p => p.id === 'WR3' && p.id !== pri.id && p.id !== sec.id)
             || sec;

    const getOpenSpace = (rec) => {
      if (!rec) return 0;
      let minD = 99;
      defense.forEach(d => {
        if (d.stunTimer > 0) return;
        // 予測位置（0.25秒先）での守備との距離を評価
        const dd = Math.hypot((d.x + (d.vx||0)*0.22) - (rec.x + (rec.vx||0)*0.22), (d.y + (d.vy||0)*0.22) - (rec.y + (rec.vy||0)*0.22));
        if (dd < minD) minD = dd;
      });
      return minD;
    };

    const activeDefList = defense.filter(d => d.stunTimer <= 0);
    const minRushDist = activeDefList.length > 0 ? Math.min(...activeDefList.map(d => Math.hypot(d.x - qb.x, d.y - qb.y))) : 99;
    // v82: ディープパス時はポケット保護をわずかに強化し、20+ Air Yards 展開時間を確保
    const pCat = activeOffPlay.category || 'mid';
    const isShortPass = (pCat === 'short');
    const isLongPass  = (pCat === 'long');
    const underHeavyPressure = minRushDist < (isLongPass ? 1.95 : 2.25);
    const iqRatio = (qb.stats.iq || 75) / 100;
    const readSpeed = 0.92 + (1 - iqRatio) * 0.24; // IQが高いQBほどリード切替が速い

    // v80/v82: WR第1・第2ターゲット優先＋ディープボム到達待ち（20+ Air Yards 10〜13% / 40+ 2〜3% 準拠）
    const minThrowT   = isShortPass ? 1.70 : (isLongPass ? 2.55 : 1.95);
    const read1Switch = (isShortPass ? 2.15 : (isLongPass ? 3.15 : 2.45)) * readSpeed;
    const read2Switch = (isShortPass ? 2.52 : (isLongPass ? 3.60 : 2.88)) * readSpeed;
    const forceThrowT = isShortPass ? 2.78 : (isLongPass ? 4.05 : 3.22);

    const priOpen = getOpenSpace(pri);
    const secOpen = getOpenSpace(sec);
    const chkOpen = getOpenSpace(chk);
    const qbThaBonus = Math.max(-0.18, Math.min(0.28, (((qb.stats && qb.stats.tha) || 75) - 72) * 0.014));
    const userLockedPri = !!(match.possession === 'user' && audPass && audPass.overridePrimaryId);
    const priOpenThresh = Math.max(1.25, (userLockedPri ? 1.45 : 1.72) - qbThaBonus);
    const secOpenThresh = Math.max(1.35, 1.80 - qbThaBonus * 0.8);

    // v82: ディープボム「1対1勝負投げ（50/50ボム）」判定
    const priDepthYd = pri ? (LOS_SCREEN_Y - pri.y) : 0;
    const priNearDefCnt = pri ? defense.filter(d => d.stunTimer <= 0 && Math.hypot(d.x - pri.x, d.y - pri.y) < 3.0).length : 2;
    const canDeepBomb5050 = !!(pri && (isLongPass || (userLockedPri && priDepthYd >= 14)) && priNearDefCnt <= 1 && priOpen >= 0.82);

    // リード段階の進行（0:第1リード → 1:第2リード → 2:チェックダウン）
    if (simTime >= read1Switch && qbReadIdx === 0) {
      if (priOpen < priOpenThresh && !canDeepBomb5050) qbReadIdx = 1;
    }
    if (simTime >= read2Switch && qbReadIdx === 1) {
      if (secOpen < secOpenThresh) qbReadIdx = 2;
    }

    let chosenRec = null;
    let readLabel = '第1ターゲット';

    const effectiveMinT = underHeavyPressure ? Math.max(1.55, minThrowT - 0.18) : minThrowT;
    if (simTime >= effectiveMinT) {
      if (qbReadIdx === 0 && (priOpen >= priOpenThresh || canDeepBomb5050 || (userLockedPri && simTime >= effectiveMinT + 0.18 && priOpen >= 1.05))) {
        chosenRec = pri;
        readLabel = canDeepBomb5050 && priOpen < priOpenThresh ? '🚀 ディープボム勝負投げ' : (userLockedPri ? '指定1stターゲット' : '第1ターゲット');
      } else if (qbReadIdx === 1 && (secOpen >= secOpenThresh || (underHeavyPressure && secOpen >= 1.35))) {
        chosenRec = sec; readLabel = '第2ターゲット切替';
      } else if (qbReadIdx >= 2) {
        if (priOpen >= priOpenThresh + 0.15) {
          chosenRec = pri; readLabel = '再確認・第1ターゲット';
        } else if (secOpen >= secOpenThresh + 0.15) {
          chosenRec = sec; readLabel = '再確認・第2ターゲット';
        } else if (chkOpen >= 2.15 || (underHeavyPressure && chkOpen >= 1.65)) {
          chosenRec = chk; readLabel = `チェックダウン(${chk.role})`;
        }
      }
    }

    // v77: 実NFL水準のQBスクランブル判断（ドロップバック約6〜9% / 機動型10〜14% / 中央＋左右ポケット外走路＋QBスパイ抑止）
    const qbMob = ((qb.stats.spd || 70) + (qb.stats.agi || 70)) / 2;
    const hasQbSpy = defense.some(d => d.isSpy && d.stunTimer <= 0);
    const scrambleMinT = Math.max(1.85, (isLongPass ? 2.48 : 2.15) - Math.max(0, qbMob - 74) * 0.022);
    if (!chosenRec && simTime >= scrambleMinT) {
      const countLane = (cx) => defense.filter(d =>
        d.stunTimer <= 0 && d.y < qb.y + 0.8 && d.y > qb.y - 7.5 && Math.abs(d.x - cx) < 2.2
      ).length;
      const laneC = countLane(qb.x);
      const laneL = countLane(Math.max(4.5, qb.x - 4.2));
      const laneR = countLane(Math.min(FIELD_W - 4.5, qb.x + 4.2));
      const bestLaneCnt = Math.min(laneC, laneL, laneR);
      const mobTrigger = qbMob >= 82 ? 0.62 : (qbMob >= 76 ? 0.42 : 0.24);
      const spyMul = hasQbSpy ? 0.28 : 1.0;
      const canScramble = !isSackBias && (
        (bestLaneCnt === 0 && (qbReadIdx >= 1 || underHeavyPressure) && Math.random() < mobTrigger * spyMul) ||
        (underHeavyPressure && bestLaneCnt <= 1 && qbMob >= 74 && Math.random() < (mobTrigger + 0.18) * spyMul)
      );

      if (canScramble) {
        qbScrambling = true;
        handoffDone = true;
        qb.waypoints = [];
        const laneDirTxt = (laneC <= laneL && laneC <= laneR) ? '空いた中央' : (laneL < laneR ? '左ポケット外' : '右ポケット外');
        spawnEffect(qb.x, qb.y, 'rgba(250,204,21,A)', true);
        setTicker(`🏃 QBスクランブル！ #${qb.num} が${laneDirTxt}へ駆け上がる！`, hasQbSpy ? 'QBスパイを振り切って突破！' : 'レシーバーのカバーを見て自らラン選択', '#facc15');
      } else if (simTime >= forceThrowT || (underHeavyPressure && simTime >= Math.max(2.30, forceThrowT - 0.42))) {
        const scoreRec = (r, op, bonus) => op + (r && (r.role === 'WR' || r.role === 'TE') ? bonus : -0.65);
        const best = [
          [pri, scoreRec(pri, priOpen, userLockedPri ? 1.15 : 0.72), '第1ターゲット'],
          [sec, scoreRec(sec, secOpen, 0.52), '第2ターゲット'],
          [chk, scoreRec(chk, chkOpen, 0.0), `チェックダウン(${chk.role})`]
        ].sort((a, b) => b[1] - a[1])[0];
        chosenRec = best[0];
        readLabel = underHeavyPressure ? `プレッシャー回避・${best[2]}` : best[2];
      }
    }

    if (chosenRec && !qbScrambling) {
      passThrown = true;
      qb.throwAnim = 0.55;
      const receiver = chosenRec;

      const dist = Math.hypot(receiver.x - qb.x, receiver.y - qb.y);
      const offWthEff = getEffectiveWeatherForTeam(getActiveOffTeam(), weather);
      const rwPass = offWthEff.rw || { along: 0, cross: 0 };
      const ballSpd = Math.max(16, 24 + ((qb.stats.thp || 75) / 100) * 8 + rwPass.along * 0.25);
      const flightDur = Math.max(0.34, dist / ballSpd);
      const qbBurst = getPlayerBurstBonus(getActiveOffTeam().id, qb.rosterRef ? qb.rosterRef.id : '');
      const pressurePen = underHeavyPressure ? 0.35 : 0;
      const spread = (1.65 + pressurePen - (Math.min(99, (qb.stats.tha || 75) + qbBurst) / 100) * 1.1) / offWthEff.passMod;

      // 横風ドリフト & 追い風/向かい風による着弾点ズレ
      const windDriftX = (offWthEff.crossDrift || 0) * Math.min(1.6, dist / 18);
      const windDriftY = -(rwPass.along * 0.08) * Math.min(1.5, dist / 20);

      ball.holder = null; ball.inAir = true;
      ball.startX = qb.x; ball.startY = qb.y;
      // v82: サイドライン際パスは意図的なインバウンズ内側狙い（1.70〜FIELD_W-1.70）＋ブレ/強風のみ外逸れ
      const aimX = Math.min(Math.max(receiver.x + receiver.vx * flightDur * 0.72, 1.75), FIELD_W - 1.75);
      const rawTgtX = aimX + windDriftX + (Math.random() - 0.5) * spread * 0.75;
      ball.targetX = Math.min(Math.max(rawTgtX, 1.15), FIELD_W - 1.15);
      // v82: ディープボム時は30〜45YD超の着弾点まで奥へ拡張
      const deepLeadMul = (isLongPass || dist >= 18) ? 0.95 : 0.80;
      const minTargetY = (isLongPass || dist >= 18) ? (SCENERY_H_YD - 12.0) : (SCENERY_H_YD + 1.2);
      ball.targetY = Math.max(receiver.y + receiver.vy * flightDur * deepLeadMul + windDriftY + (Math.random()-0.5)*spread, minTargetY);
      ball.flightDur = flightDur; ball.flightEl = 0;
      ball.throwDist = dist;
      ball.arcH = Math.min(5.6, 1.8 + dist * 0.13);
      ball.targetRec = receiver;
      ball.angle = Math.atan2(ball.targetY - ball.startY, ball.targetX - ball.startX);

      if (dist >= 20 && !longPassRoarDone) {
        longPassRoarDone = true;
        SoundEngine.playCrowdRoar('longpass');
      }

      // 周囲のDB・セーフティが一斉にボールへ反応（20YD超のディープパス時はFS/SSが広範囲から即座にカバー追従）
      defense.forEach(d => {
        const isSafety = (d.role === 'FS' || d.role === 'S');
        if (d.role === 'DB' || isSafety || d.role === 'LB') {
          const dToTarget = Math.hypot(d.x - ball.targetX, d.y - ball.targetY);
          const detectRange = (dist >= 18 && isSafety) ? 26.0 : (dist >= 18 && d.role === 'DB' ? 18.0 : 13.5);
          if (dToTarget < detectRange) {
            const dIq = (d.stats && d.stats.iq) || 75;
            d.breakDelay = (dist >= 18 && isSafety) ? 0.01 : Math.max(0.02, 0.14 - (dIq / 100) * 0.11);
          }
        }
      });

      spawnEffect(qb.x, qb.y, 'rgba(56,189,248,A)', false);
      setTicker(`QB #${qb.num} が ${receiver.role} #${receiver.num} へパス！`, `${readLabel} (${Math.round(dist)}YD)`, '#facc15');
    }
  }

  // 4. ボール更新＆キャッチ（ダイブ/ジャンプ演出）＋ロングゲイン時の仮想ヤードスクロール
  if (ball.holder) {
    const car = ball.holder;
    // 画面上部（SCENERY_H_YD + 3.0）より先へ進むロングゲイン時は、LOS基準を整数ヤード単位で前方へスクロール
    const startLosSc = (typeof match.playStartLosYard === 'number') ? match.playStartLosYard : match.losYard;
    if (car.y < SCENERY_H_YD + 3.0 && startLosSc + ((LOS_SCREEN_Y - car.y) + scrollYdsAccum) < 100) {
      const shiftYd = Math.max(1, Math.round((SCENERY_H_YD + 3.0) - car.y));
      scrollYdsAccum += shiftYd;
      match.losYard = Math.min(99, Math.round(match.losYard + shiftYd));
      match.toGo = Math.max(1, Math.round(match.toGo - shiftYd));
      offense.forEach(p => { p.y += shiftYd; p.startY += shiftYd; if (p.waypoints) p.waypoints.forEach(wp => { wp.y += shiftYd; }); if (p.trail) p.trail.forEach(pt => pt.y += shiftYd); });
      defense.forEach(d => { d.y += shiftYd; if (d.trail) d.trail.forEach(pt => pt.y += shiftYd); });
      effects.forEach(ef => ef.y += shiftYd);
      turfBits.forEach(tb => tb.y += shiftYd);
    }
    ball.x = ball.holder.x + 0.35; ball.y = ball.holder.y; ball.z = 0;
  } else if (ball.inAir) {
    ball.flightEl += dt;
    ball.spin += dt * 26;
    const t = Math.min(1, ball.flightEl / ball.flightDur);
    ball.x = ball.startX + (ball.targetX - ball.startX) * t;
    ball.y = ball.startY + (ball.targetY - ball.startY) * t;
    ball.z = Math.sin(t * Math.PI) * ball.arcH;

    // 弾着直前(t >= 0.85)に周囲のDB・レシーバーがジャンプ競り合いを開始
    if (t >= 0.85) {
      const rec = ball.targetRec;
      if (rec && !(rec.jumpTimer > 0) && Math.hypot(rec.x - ball.targetX, rec.y - ball.targetY) < 2.8) {
        rec.jumpTimer = 0.36;
      }
      defense.forEach(d => {
        if ((d.role === 'DB' || d.role === 'FS' || d.role === 'S' || d.role === 'LB') && !(d.jumpTimer > 0)) {
          if (Math.hypot(d.x - ball.targetX, d.y - ball.targetY) < 2.6) {
            d.jumpTimer = 0.38;
          }
        }
      });
    }

    if (t >= 1) {
      ball.inAir = false; ball.z = 0;
      const rec = ball.targetRec;
      let closestD = defense[0], minDef = 99;
      defense.forEach(d => { const dd = Math.hypot(d.x - ball.x, d.y - ball.y); if (dd < minDef) { minDef = dd; closestD = d; } });

      // v82: サイドライン外へのパスは即座にOOB不成功（1.10YDラインへ適正化）
      if (ball.x <= 1.10 || ball.x >= FIELD_W - 1.10) {
        spawnEffect(ball.x, ball.y, 'rgba(248,113,113,A)', false);
        floatTag = { x: ball.x, y: ball.y, text: 'OOB INCOMPLETE', color: '#f87171' };
        finishPlayResult({ type:'incomplete', outOfBounds:true, yards:0, msg:'パス不成功 — サイドライン外 (OOB)', sub:'ラインを割って捕球ならず（時計停止）', color:'#f87171' });
        renderGame(); return;
      }

      // 物理状況（守備との距離・レシーバー捕球力・DB能力・天候）＋ activePlayPlan の傾向ガイドで成否を判定
      const plan = (activePlayPlan && activePlayPlan.mode === 'pass') ? activePlayPlan : null;
      const offWthCatch = getEffectiveWeatherForTeam(getActiveOffTeam(), weather);
      const recCth = (rec && rec.stats && rec.stats.cth) || 75;
      const recAgi = (rec && rec.stats && rec.stats.agi) || 75;
      const recIq  = (rec && rec.stats && rec.stats.iq) || 75;
      const defIq  = (closestD && closestD.stats && closestD.stats.iq) || 75;
      const defCth = (closestD && closestD.stats && closestD.stats.cth) || 68;
      const recDistToBall = rec ? Math.hypot(rec.x - ball.x, rec.y - ball.y) : 1.0;

      // エアヤード別のNFL準拠ベース成功率（<10Y: ~77% / 10-19Y: ~57% / 20+Y: ~37%、全体64〜66%）
      const airDist = ball.throwDist || 10;
      const airBase = airDist < 10.0 ? 0.76 : (airDist < 20.0 ? 0.56 : 0.36);
      let catchProb = airBase + (recCth - defIq) * 0.0038 + activeMatchup.mod * 0.24;
      if (minDef >= 3.0) catchProb += 0.12;
      else if (minDef >= 2.0) catchProb += 0.05;
      else if (minDef < 1.35) catchProb -= 0.13;
      if (recDistToBall > 2.3) catchProb -= 0.10;
      catchProb *= (offWthCatch.passMod || 1.0);

      if (plan) {
        if (plan.outcome === 'comp') catchProb += 0.06;
        else if (plan.outcome === 'pbu' || plan.outcome === 'inc') catchProb -= 0.11;
        else if (plan.outcome === 'int') catchProb -= 0.18;
        else if (plan.outcome === 'sack' || plan.outcome === 'fumble') catchProb -= 0.10;
      }
      catchProb = Math.max(0.12, Math.min(0.93, catchProb));

      const catchRoll = Math.random();
      if (catchRoll < catchProb) {
        // v82: サイドライン際（1.10〜1.85YD）のトゥータップ捕球判定（二重ハードルを緩和し実用率へ）
        const nearSidelineCatch = (ball.x <= 1.85 || ball.x >= FIELD_W - 1.85);
        if (nearSidelineCatch) {
          const toeTapProb = Math.max(0.68, Math.min(0.96, 0.78 + ((recAgi * 0.6 + recIq * 0.4) - 70) * 0.009));
          if (Math.random() >= toeTapProb) {
            spawnEffect(ball.x, ball.y, 'rgba(248,113,113,A)', false);
            floatTag = { x: ball.x, y: ball.y, text: 'FOOT OUT! INCOMPLETE', color: '#f87171' };
            finishPlayResult({ type:'incomplete', outOfBounds:true, yards:0, msg:`パス不成功 — #${rec.num} の足がサイドライン外！`, sub:'ギリギリ捕球するもインバウンズならず（時計停止）', color:'#f87171' });
            renderGame(); return;
          }
          // トゥータップ成功！極めて際どい位置（<=1.85YD）ならそのまま外へ出て即OOB捕球成立
          rec.x = ball.x; rec.y = ball.y; rec.jumpTimer = 0.38;
          const airGainTap = getExactPlayYards(rec);
          if (ball.x <= 1.85 || ball.x >= FIELD_W - 1.85) {
            const baseToGoTap = (typeof match.playStartToGo === 'number') ? match.playStartToGo : match.toGo;
            const colTap = airGainTap >= baseToGoTap ? '#4ade80' : (airGainTap > 0 ? '#38bdf8' : '#f87171');
            const sgnTap = airGainTap > 0 ? `+${airGainTap}` : `${airGainTap}`;
            spawnEffect(rec.x, rec.y, 'rgba(34,197,94,A)', false);
            floatTag = { x: rec.x, y: rec.y, text: `TOE-TAP OOB ${sgnTap}YD`, color: colTap };
            finishPlayResult({
              type:'normal', outOfBounds:true, yards:airGainTap,
              msg:`📐 絶妙トゥータップ捕球！ #${rec.num} が ${sgnTap} YD獲得 (OOB時計停止)`,
              sub:'サイドライン際に両足を残して捕球しそのままライン外へ！',
              color: colTap
            });
            renderGame(); return;
          }
        }

        ball.holder = rec; rec.waypoints = [];
        rec.x = ball.x; rec.y = ball.y;
        rec.jumpTimer = 0.38;
        const airGainNow = getExactPlayYards(rec);
        rec.deepCaught = (airGainNow >= 18 || (ball.throwDist || 0) >= 20);
        spawnEffect(rec.x, rec.y, 'rgba(34,197,94,A)', false);
        setTicker(`ナイスキャッチ！ #${rec.num} が空中で捕球！ (${airGainNow >= 0 ? '+' : ''}${airGainNow}YD地点)`, 'ランアフターキャッチ(YAC)を狙う', '#4ade80');
      } else {
        const airDistInt = ball.throwDist || 10;
        const intBase = (plan && plan.outcome === 'int') ? 0.50 : (airDistInt >= 20 ? 0.060 : 0.034);
        const intProb = minDef < 2.3 ? Math.min(0.58, intBase + Math.max(0, (defCth - 70) * 0.004) + (minDef < 1.35 ? 0.05 : 0)) : 0.015;
        const pbuProb = minDef < 2.3 ? ((plan && plan.outcome === 'pbu') ? 0.62 : 0.42) : 0.08;
        const failRoll = Math.random();
        if (failRoll < intProb) {
          spawnEffect(ball.x, ball.y, 'rgba(239,68,68,A)', true);
          floatTag = { x: ball.x, y: ball.y, text: 'INTERCEPTED!', color: '#ef4444' };
          finishPlayResult({ type:'interception', yards:0, msg:`🚨 インターセプト！ #${closestD.num} が奪取！`, sub:'ターンオーバーで攻守交代', color:'#ef4444' });
          renderGame(); return;
        } else if (failRoll < intProb + pbuProb) {
          closestD.jumpTimer = 0.40;
          spawnEffect(ball.x, ball.y, 'rgba(56,189,248,A)', true);
          floatTag = { x: ball.x, y: ball.y, text: 'PASS DEFLECTED!', color: '#38bdf8' };
          finishPlayResult({ type:'incomplete', isPbu:true, yards:0, msg:`🛡️ ナイスパスカット！ #${closestD.num} が空中で弾き落とした！`, sub:`獲得 0 YD (${closestD.role}の鋭いボール反応)`, color:'#38bdf8' });
          renderGame(); return;
        } else {
          spawnEffect(ball.x, ball.y, 'rgba(239,68,68,A)', false);
          floatTag = { x: ball.x, y: ball.y, text: 'INCOMPLETE', color: '#f87171' };
          finishPlayResult({ type:'incomplete', yards:0, msg:'パス不成功 (INCOMPLETE)', sub:`獲得 0 YD (天候補正 ${Math.round((offWthCatch.passMod || 1.0)*100)}%)`, color:'#f87171' });
          renderGame(); return;
        }
      }
    }
  }

  // 5. ディフェンス移動（慣性加減速・トレンチ物理押し合い・DBボール反応ブレイク・ダイブタックル）
  defense.forEach(d => {
    const wasEngaged = !!d.engaged;
    d.engaged = false;
    if (d.jumpTimer > 0) d.jumpTimer = Math.max(0, d.jumpTimer - dt);
    if (d.breakDelay > 0) d.breakDelay = Math.max(0, d.breakDelay - dt);
    if (d.diveCd > 0) d.diveCd = Math.max(0, d.diveCd - dt);
    if (d.stunTimer > 0) {
      d.stunTimer -= dt;
      steerPlayerWithInertia(d, d.x, d.y, 0, dt);
      return;
    }

    // ダイブタックル空中飛翔中
    if (d.diveTimer > 0) {
      d.diveTimer = Math.max(0, d.diveTimer - dt);
      const dSpd = d.speed * 1.36 * (0.55 + 0.45 * (d.diveTimer / 0.36));
      d.vx = d.diveDx * dSpd;
      d.vy = d.diveDy * dSpd;
      d.x = Math.max(1.2, Math.min(FIELD_W - 1.2, d.x + d.vx * dt));
      d.y = Math.max(SCENERY_H_YD + 0.6, d.y + d.vy * dt);
      if (d.diveTimer <= 0) d.stunTimer = 0.28; // 外した場合は起き上がり硬直
      return;
    }

    let tx = d.x, ty = d.y, spd = d.speed, accelMul = 1.0;
    const runnerLive = ball.holder && (handoffDone || passThrown || qbScrambling);

    if (runnerLive) {
      const react = 0.16 + ((d.stats.iq || 75) / 100) * 0.10;
      tx = ball.holder.x + (ball.holder.vx || 0) * react;
      ty = ball.holder.y + (ball.holder.vy || 0) * react;
      const curGainLive = getExactPlayYards(ball.holder);
      const guideYds = (activePlayPlan && typeof activePlayPlan.targetYds === 'number') ? activePlayPlan.targetYds : null;
      if (activeOffPlay.type === 'run') spd *= (dPlay.runBonus || 1.0);
      if (qbScrambling) { spd *= 1.06; accelMul = 1.25; }
      const audRun = ensurePreSnapAudible();
      if (match.possession === 'user' && activeOffPlay && activeOffPlay.type === 'run' && handoffDone) {
        if (audRun.runStyle === 'speed') { spd *= 1.07; accelMul *= 1.14; }
        else if (audRun.runStyle === 'protect') { spd *= 0.96; }
      }
      if (guideYds !== null) {
        if (curGainLive < guideYds - 1.5) {
          spd *= 0.84;
        } else {
          spd *= 1.22;
          accelMul = Math.max(accelMul, 1.42);
        }
      }
    } else if (ball.inAir) {
      const dToTarget = Math.hypot(d.x - ball.targetX, d.y - ball.targetY);
      const isSafety = (d.role === 'FS' || d.role === 'S');
      const isDeepAir = (ball.throwDist || 0) >= 18;
      const isPassDef = (d.role === 'DB' || isSafety || (d.role === 'LB' && dToTarget < 10.5));
      const airRange = (isDeepAir && isSafety) ? 26.0 : (isDeepAir ? 19.0 : 14.5);
      const covTightMul = isTightCovBias ? 1.07 : 0.96;
      if (isPassDef && dToTarget < airRange) {
        if (d.breakDelay > 0) {
          tx = ball.targetX; ty = ball.targetY;
          spd *= (isTightCovBias ? 0.62 : 0.48);
        } else {
          tx = ball.targetX; ty = ball.targetY;
          const breakBoost = (isDeepAir && isSafety ? 1.22 : 1.10) + (((d.stats && d.stats.acc) || 75) / 100) * 0.08;
          spd *= breakBoost * covTightMul;
          accelMul = (isDeepAir && isSafety) ? 1.68 : 1.45;
        }
      } else {
        tx = ball.targetX; ty = ball.targetY;
      }
    } else if (d.role === 'DL' || d.blitz) {
      tx = qb.x; ty = qb.y;
      const rushGuideMul = isSackBias ? (simTime < 1.6 ? 0.88 : 1.32) : ((activePlayPlan && activePlayPlan.mode === 'pass') ? 0.68 : (dPlay.sackBonus || 1.0) * 0.78);
      spd *= rushGuideMul;
      if (isSackBias && simTime >= 1.6) accelMul = 1.35;
    } else if (d.mark) {
      const m = offense.find(o => o.id === d.mark);
      if (m) {
        const cushion = isTightCovBias ? 0.85 : 1.25;
        tx = m.x + (m.vx || 0) * 0.14; ty = m.y - cushion + (m.vy || 0) * 0.14;
        if (isTightCovBias) spd *= 1.05;
      }
    } else if (d.role === 'LB') {
      if (activeOffPlay.type === 'run' && simTime > 0.30) { tx = rb.x; ty = rb.y; spd *= (dPlay.runBonus || 1.0); }
      else { tx = d.zoneX; ty = d.zoneY; }
    } else {
      tx = d.zoneX || FIELD_W / 2; ty = d.zoneY || (LOS_SCREEN_Y - 14);
    }

    // トレンチ（OL vs DL/LB）物理押し合い＆ランホール開拓
    if (d.role === 'DL' || d.role === 'LB') {
      for (const ol of offense) {
        if (ol.role === 'OL' && Math.hypot(ol.x - d.x, ol.y - d.y) < 2.15) {
          ol.engaged = true; d.engaged = true;
          if (!wasEngaged) {
            const relClash = Math.hypot((d.vx || 0) - (ol.vx || 0), (d.vy || 0) - (ol.vy || 0));
            SoundEngine.playLineClash(Math.min(1.4, 0.75 + relClash * 0.08));
          }
          const dRush = (d.stats.pwr || 75) * 0.6 + (d.stats.tak || 75) * 0.4;
          const oBlk  = (ol.stats.blk || 75) * 0.65 + (ol.stats.pwr || 75) * 0.35;
          const ratio = (dRush / Math.max(40, oBlk)) * (activeOffPlay.type === 'run' ? (dPlay.runBonus || 1.0) : (dPlay.sackBonus || 1.0)) * (1 - activeMatchup.mod * 0.85);

          if (activeOffPlay.type === 'run') {
            // ラン時：ハンドオフ直後1.35秒間はOLがブロックを保持し、DLをギャップ外側・後方へ押し込んで走路を開く
            const holdBoost = simTime < 1.35 ? 1.45 : 1.0;
            const washDir = (ol.startX <= runHoleX) ? -1 : 1;
            const pushForce = Math.max(0.95, (2.7 * holdBoost / Math.max(0.55, ratio)));
            d.x = Math.max(1.5, Math.min(FIELD_W - 1.5, d.x + washDir * pushForce * dt));
            d.y = Math.max(SCENERY_H_YD + 1.0, d.y - pushForce * 0.65 * dt);
            spd *= Math.min(0.32, Math.max(0.10, (0.19 * ratio) / holdBoost));
          } else {
            // パス時：OLが馬蹄形ポケットを維持しつつDLを押し返す（DLが勝てばじわじわポケット崩壊）
            const pushBack = (1.0 - ratio) * 2.1;
            d.y = Math.max(SCENERY_H_YD + 1.0, d.y - pushBack * dt);
            // 外側エッジラッシャーは弧を描いて回り込む
            if (d.id === 'DE1' || d.id === 'DE2') {
              const edgeDir = d.x < qb.x ? -1 : 1;
              tx += edgeDir * 1.4;
            }
            spd *= Math.min(0.36, Math.max(0.10, (isSackBias && simTime >= 1.6 ? 0.33 : 0.19) * ratio));
          }
          break;
        }
      }
    }

    // ダイブタックル発動判定（キャリアーへ1.45〜3.15YDに迫った瞬間に飛び込む）
    if (ball.holder && !d.engaged && d.diveCd <= 0) {
      const distC = Math.hypot(ball.holder.x - d.x, ball.holder.y - d.y);
      if (distC > 1.45 && distC < 3.15 && (runnerLive || (ball.holder.id === 'QB' && distC < 2.5))) {
        const aimX = ball.holder.x + (ball.holder.vx || 0) * 0.16 - d.x;
        const aimY = ball.holder.y + (ball.holder.vy || 0) * 0.16 - d.y;
        const aimD = Math.hypot(aimX, aimY) || 1;
        if (Math.random() < 0.18 * (dt * 60)) {
          d.diveTimer = 0.36;
          d.diveCd = 1.6;
          d.diveDx = aimX / aimD;
          d.diveDy = aimY / aimD;
          spawnEffect(d.x, d.y, 'rgba(248,113,113,A)', true);
          return;
        }
      }
    }

    steerPlayerWithInertia(d, tx, ty, spd, dt, { arriveSlow: !runnerLive && !ball.inAir && !d.blitz && d.role !== 'DL', accelMul });
  });

  // 5.5 同チーム同士の団子状態を防ぐソフト反発（視認性向上）
  const applySeparation = (group) => {
    const minSep = 1.25;
    for (let i = 0; i < group.length; i++) {
      for (let j = i + 1; j < group.length; j++) {
        const a = group[i], b = group[j];
        if (!Number.isFinite(a.x) || !Number.isFinite(a.y) || !Number.isFinite(b.x) || !Number.isFinite(b.y)) continue;
        const dx = b.x - a.x, dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        if (Number.isFinite(dist) && dist > 0.01 && dist < minSep) {
          const push = (minSep - dist) * 0.22;
          const nx = (dx / dist) * push, ny = (dy / dist) * push;
          a.x = Math.max(1.5, Math.min(FIELD_W - 1.5, a.x - nx));
          a.y = Math.max(SCENERY_H_YD + 0.8, a.y - ny);
          b.x = Math.max(1.5, Math.min(FIELD_W - 1.5, b.x + nx));
          b.y = Math.max(SCENERY_H_YD + 0.8, b.y + ny);
        }
      }
    }
  };
  applySeparation(offense);
  applySeparation(defense);

  // モーション・トレイル＆ボールアーク軌跡の記録
  trailAccum += dt;
  if (trailAccum >= 0.04) {
    trailAccum = 0;
    offense.forEach(p => {
      if (p.role === 'OL') return;
      if (!p.trail) p.trail = [];
      p.trail.push({ x: p.x, y: p.y });
      if (p.trail.length > 18) p.trail.shift();
    });
    if (ball && ball.inAir) {
      if (!ball.trail) ball.trail = [];
      ball.trail.push({ x: ball.x, y: ball.y, z: 1.4 + ball.z * 1.1 });
      if (ball.trail.length > 22) ball.trail.shift();
    }
  }

  // 6. TD・タックル・ブレイクタックル（AGI/PWR vs TAK）
  if (ball.holder) {
    const car = ball.holder;
    const startLosLive = (typeof match.playStartLosYard === 'number') ? match.playStartLosYard : match.losYard;
    const exactGain = (LOS_SCREEN_Y - car.y) + (scrollYdsAccum || 0);
    const gained = Math.round(exactGain);
    if (startLosLive + exactGain >= 100) {
      const tdYd = Math.max(1, 100 - startLosLive);
      SoundEngine.playCrowdRoar('td');
      spawnEffect(car.x, car.y, 'rgba(250,204,21,A)', true);
      floatTag = { x: car.x, y: car.y, text: `TOUCHDOWN! +${tdYd}YD`, color: '#facc15' };
      finishPlayResult({ type:'td', yards:tdYd, msg:`🎉 タッチダウン！！ (+${tdYd}YD / +7点)`, sub:`${car.role} #${car.num} がエンドゾーンへ！XP成功`, color:'#facc15' });
      renderGame(); return;
    }

    // サイドラインを割った瞬間にタックルを待たず即座にOOBホイッスル＆時計停止
    if ((handoffDone || passThrown || qbScrambling) && (car.x <= 1.4 || car.x >= FIELD_W - 1.4)) {
      const oobGain = getExactPlayYards(car);
      const baseToGoOob = (typeof match.playStartToGo === 'number') ? match.playStartToGo : match.toGo;
      const sgnOob = oobGain > 0 ? `+${oobGain}` : `${oobGain}`;
      const colOob = oobGain >= baseToGoOob ? '#4ade80' : (oobGain > 0 ? '#38bdf8' : '#f87171');
      SoundEngine.playWhistle('end');
      spawnEffect(car.x, car.y, 'rgba(56,189,248,A)', false);
      floatTag = { x: car.x, y: car.y, text: `OOB ${sgnOob}YD`, color: colOob };
      finishPlayResult({
        type: 'normal',
        yards: oobGain,
        outOfBounds: true,
        msg: `${car.role} #${car.num} が ${sgnOob} ヤード獲得 (サイドラインOOB・時計停止)`,
        sub: 'サイドラインを割ってホイッスル（時計停止）',
        color: colOob
      });
      renderGame(); return;
    }

    for (const d of defense) {
      if (d.stunTimer > 0) continue;
      const tackleReach = (d.diveTimer && d.diveTimer > 0) ? 1.72 : 1.38;
      if (Math.hypot(d.x - car.x, d.y - car.y) < tackleReach) {
        const carEvade = ((car.stats.agi || 75) * 0.52 + (car.stats.pwr || 75) * 0.48);
        const defTak = (d.stats.tak || 75);
        const startLosEv = (typeof match.playStartLosYard === 'number') ? match.playStartLosYard : match.losYard;
        const isRedZoneRun = (startLosEv >= 80 && activeOffPlay && activeOffPlay.type === 'run');
        const isRushPlay = (activeOffPlay && activeOffPlay.type === 'run' && car.role === 'RB');
        let baseEvade = isRushPlay ? (isRedZoneRun ? 0.34 : 0.26) : (car.role === 'RB' ? 0.20 : (car.deepCaught ? 0.05 : 0.12));
        const evadeProb = (car.role === 'RB' || car.role === 'WR') ? Math.max(0.03, baseEvade + (carEvade - defTak) * 0.0065 + activeMatchup.mod * 0.45) : 0;

        const planTgt = (activePlayPlan && typeof activePlayPlan.targetYds === 'number') ? activePlayPlan.targetYds : null;
        let guidedEvadeProb = evadeProb;
        const audHit = ensurePreSnapAudible();
        if (match.possession === 'user' && activeOffPlay && activeOffPlay.type === 'run') {
          if (audHit.runStyle === 'power') guidedEvadeProb = Math.min(0.68, guidedEvadeProb + 0.14);
          else if (audHit.runStyle === 'protect') guidedEvadeProb *= 0.85;
        }
        if (match.possession === 'opp' && audHit.defFocus === 'run' && activeOffPlay && activeOffPlay.type === 'run') {
          guidedEvadeProb *= 0.72;
        }
        if (planTgt !== null && !isSackBias) {
          if (gained < planTgt - 1.5) {
            guidedEvadeProb = Math.min(0.65, evadeProb + 0.24);
          } else if (gained >= planTgt + 2.0) {
            guidedEvadeProb = evadeProb * 0.28;
          }
        }
        const canTryBreak = (car.role === 'RB' || car.role === 'WR' || car.role === 'TE' || qbScrambling) && brokenTackles < (isRushPlay ? 2 : 1);
        if (canTryBreak && Math.random() < guidedEvadeProb) {
          brokenTackles++; d.stunTimer = 0.72; d.diveTimer = 0;
          triggerImpactJuice(0.08, 0.22, 5.5);
          SoundEngine.playTackleHit(false);
          SoundEngine.playCrowdRoar('bigplay');
          spawnEffect(car.x, car.y, 'rgba(250,204,21,A)', true);
          setTicker(`🔥 ブレイクタックル！ #${car.num} が #${d.num} を振り切った！`, 'さらに前進！', '#facc15');
          break;
        }

        car.downed = true;
        d.downed = true;
        d.diveTimer = 0;
        car.fallProg = 0.12;
        d.fallProg = 0.18;
        car.fallDir = ((car.vx || 0) + (d.vx || 0)) >= 0 ? 1 : -1;
        d.fallDir = -car.fallDir;

        // 2段階ケガ判定（軽傷Questionable=能力低下＆再発リスク付きで出場可 / 重症Out=離脱・年齢リスク反映）
        let injurySubNote = '';
        if (car.rosterRef) {
          const cTeam = car.teamRef || getActiveOffTeam();
          const medLv = getFacilityLevel(cTeam, 'medical');
          const dur = (car.specials && car.specials.durability) || 75;
          const ageFactor = (car.rosterRef.age || 25) >= 31 ? 1.45 : ((car.rosterRef.age || 25) <= 24 ? 0.75 : 1.0);
          const fmInj = getFatigueMultipliers(car.rosterRef.id);
          const alreadyQuest = isPlayerQuestionable(car.rosterRef);
          const baseProb = Math.max(0.0010, (100 - dur) * 0.00046 * ageFactor * fmInj.injMul * Math.max(0.38, 1 - medLv * 0.085));
          const injProb = alreadyQuest ? baseProb * 2.4 : baseProb;
          if (Math.random() < injProb) {
            const healthySamePos = (cTeam.roster || []).filter(r => r.id !== car.rosterRef.id && r.pos === car.rosterRef.pos && !(r.injuredWeeks > 0 && r.injuryStatus === 'out')).length;
            const rawSevere = alreadyQuest || (Math.random() < 0.34);
            // 25人ロースターで同ポジション全滅による試合不能を防止（控え不在時は軽傷へ緩和）
            const isSevere = rawSevere && healthySamePos >= 1;
            const rawWks = isSevere ? (2 + Math.floor(Math.random() * 3)) : (1 + Math.floor(Math.random() * 2));
            const cutWks = medLv >= 5 ? 2 : (medLv >= 3 ? 1 : 0);
            car.rosterRef.injuredWeeks = Math.max(1, rawWks - cutWks);
            car.rosterRef.injuryStatus = isSevere ? 'out' : 'questionable';
            if (isSevere) {
              const backupSub = getPosPlayer(cTeam, car.rosterRef.pos, 0);
              injurySubNote = ` | 🏥 #${car.rosterRef.num}重症離脱(残${car.rosterRef.injuredWeeks}週) → #${backupSub.num}が交代`;
            } else {
              injurySubNote = ` | 🩹 #${car.rosterRef.num}軽傷(残${car.rosterRef.injuredWeeks}週・能力低下で強行出場可)`;
            }
            saveState();
          }
        }
        spawnEffect(car.x, car.y, 'rgba(239,68,68,A)', true);
        const carWthEff = getEffectiveWeatherForTeam(car.teamRef || getActiveOffTeam(), weather);

        // 衝突後の吹き飛び・慣性倒れ込みベクトル（1.0〜2.0ヤード分）を算出
        const pwrDiff = (((car.stats && car.stats.pwr) || 72) - ((d.stats && d.stats.pwr) || 72)) * 0.04;
        const isSackHit = (car.id === 'QB' && !handoffDone && !passThrown);
        const relHitSpd = Math.hypot((car.vx || 0) - (d.vx || 0), (car.vy || 0) - (d.vy || 0));
        const isBigHit = isSackHit || relHitSpd >= 8.2 || defTak >= 80;

        if (isSackHit) {
          triggerImpactJuice(0.08, 0.28, 7.5);
          SoundEngine.playTackleHit(true);
          SoundEngine.playCrowdRoar('bigplay');
        } else if (isBigHit) {
          triggerImpactJuice(0.08, 0.24, 6.2);
          SoundEngine.playTackleHit(true);
        } else {
          triggerImpactJuice(0, 0.14, 3.0);
          SoundEngine.playTackleHit(false);
        }
        const isRunFallForward = (!isSackHit && activeOffPlay && activeOffPlay.type === 'run' && (car.role === 'RB' || car.role === 'FB'));
        const ffBonus = isRunFallForward ? (2.8 + Math.max(0, pwrDiff * 1.4)) : 0;
        let impVx = ((car.vx || 0) * 0.55 + (d.vx || 0) * 0.45);
        let impVy = isSackHit
          ? Math.max(2.2, (d.vy || 2.8) * 0.85)
          : ((car.vy || -3.8) * 0.65 + (d.vy || 0) * 0.30 - pwrDiff - ffBonus);
        const impMag = Math.hypot(impVx, impVy);
        // タックル後の自然な慣性フォールフォワード（サイドライン際では外側へ押し出すベクトルも反映）
        if (car.x < 4.5 && d.x > car.x) impVx -= 2.4;
        else if (car.x > FIELD_W - 4.5 && d.x < car.x) impVx += 2.4;
        const impMagAdj = Math.hypot(impVx, impVy);
        const maxSlide = isRunFallForward ? 8.2 : 6.4;
        const minSlide = isRunFallForward ? 4.6 : 3.4;
        const targetSlideSpd = Math.min(maxSlide, Math.max(minSlide, impMagAdj || 4.8));
        if (impMagAdj > 0.05) { impVx = (impVx / impMagAdj) * targetSlideSpd; impVy = (impVy / impMagAdj) * targetSlideSpd; }
        else { impVx = 0.6; impVy = isSackHit ? 4.4 : -4.2; }

        const exactStartGained = getExactPlayYards(car);
        const baseToGoHit = (typeof match.playStartToGo === 'number') ? match.playStartToGo : match.toGo;
        const audFum = ensurePreSnapAudible();
        let baseFum = isSackHit ? 0.115 : (activeOffPlay && activeOffPlay.type === 'pass' ? 0.0095 : 0.0145);
        if (match.possession === 'user' && activeOffPlay && activeOffPlay.type === 'run') {
          if (audFum.runStyle === 'protect') baseFum *= 0.25;
          else if (audFum.runStyle === 'speed') baseFum *= 1.25;
        }
        const forcedFumProb = baseFum;
        const isForcedFumble = (activePlayPlan && activePlayPlan.isFumble) || (Math.random() < forcedFumProb * ((carWthEff && carWthEff.fumbleRate) ? (carWthEff.fumbleRate / 0.015) : 1.0));
        const defRecoveredFum = isForcedFumble && (Math.random() < 0.50);
        let pendingRes;
        if (defRecoveredFum) {
          floatTag = { x: car.x, y: car.y, text: 'FUMBLE LOST!', color: '#ef4444' };
          pendingRes = { type:'fumble', yards:exactStartGained, isSack:isSackHit, msg: isSackHit ? `💥 ストリップサック・ファンブル奪取！！` : `💥 フォースドファンブル＆守備リカバー！`, sub: isSackHit ? `#${d.num} がQBからボールを叩き落とし攻守交代！` : `ハードヒットでファンブル誘発し守備側が奪取！`, color:'#ef4444' };
        } else if (isForcedFumble) {
          const sgnF = exactStartGained > 0 ? `+${exactStartGained}` : `${exactStartGained}`;
          const colF = exactStartGained >= baseToGoHit ? '#4ade80' : '#facc15';
          floatTag = { x: car.x, y: car.y, text: 'FUMBLE REC BY OFF!', color: '#facc15' };
          pendingRes = { type:'normal', isSack:isSackHit, yards:exactStartGained, outOfBounds:false, msg:`💥 ファンブル発生！しかし攻撃側が必死にリカバー (${sgnF}YD)`, sub:`#${d.num} のハードヒットでこぼすもターンオーバー回避${injurySubNote}`, color:colF };
        } else if (isSackHit) {
          floatTag = { x: car.x, y: car.y, text: `SACK!`, color: '#f87171' };
          pendingRes = { type:'normal', isSack:true, yards:exactStartGained, msg:`💥 QBサック！ (${exactStartGained} YD)`, sub:`#${d.num} がポケットを突破して豪快にダイブサック！`, color:'#f87171' };
        } else {
          const sgn = exactStartGained > 0 ? `+${exactStartGained}` : `${exactStartGained}`;
          const col = exactStartGained >= baseToGoHit ? '#4ade80' : (exactStartGained > 0 ? '#38bdf8' : '#f87171');
          const outOfBounds = (car.x <= 1.4 || car.x >= FIELD_W - 1.4);
          floatTag = { x: car.x, y: car.y, text: `HIT!`, color: '#facc15' };
          pendingRes = { type:'normal', yards:exactStartGained, outOfBounds, msg:`${car.role} #${car.num} が ${sgn} ヤード獲得${outOfBounds?' (OOB時計停止)':''}`, sub:`#${d.num} がダイブタックルで阻止${injurySubNote}`, color:col };
        }

        tackleSequence = { timer: 0, dur: 0.40, car, tackler: d, vx: impVx, vy: impVy, pendingRes, pushedOob: (car.x <= 1.4 || car.x >= FIELD_W - 1.4) };
        renderGame();
        animId = requestAnimationFrame(simLoop);
        return;
      }
    }
  }

  if (simTime > 15.5) {
    const g = ball.holder ? getExactPlayYards(ball.holder) : 0;
    finishPlayResult({ type:'normal', yards:g, msg:`プレイ終了 (${g>=0?'+':''}${g}YD)`, sub:'ホイッスルで停止', color:'#38bdf8' });
    renderGame(); return;
  }

  captureReplayFrame(!!(tackleSequence || (ball && ball.inAir && ball.flightEl >= ball.flightDur * 0.85)));
  renderGame();
  animId = requestAnimationFrame(simLoop);
}

function recordPlayStats(res) {
  if (!appState.playStats) appState.playStats = { offense: {}, defense: {} };
  const yds = Number(res.yards || 0);
  const isTurnover = (res.type === 'interception' || res.type === 'fumble');

  if (match.possession === 'user' && activeOffPlay) {
    const id = activeOffPlay.id;
    if (!appState.playStats.offense[id]) {
      appState.playStats.offense[id] = { calls: 0, successes: 0, totalYards: 0, maxYards: -99, tds: 0, turnovers: 0 };
    }
    const st = appState.playStats.offense[id];
    st.calls++;
    st.totalYards += yds;
    if (yds > st.maxYards) st.maxYards = yds;
    if (res.type === 'td') st.tds++;
    if (isTurnover) st.turnovers++;
    // 成功判定：TD、ファーストダウン更新、または4YD以上獲得（ターンオーバー除く）
    if (!isTurnover && (res.type === 'td' || yds >= match.toGo || yds >= 4)) {
      st.successes++;
    }
    saveState();
  } else if (match.possession === 'opp' && activeDefPlayObj) {
    const id = activeDefPlayObj.id;
    if (!appState.playStats.defense[id]) {
      appState.playStats.defense[id] = { calls: 0, stops: 0, totalYardsAllowed: 0, sacks: 0, turnovers: 0 };
    }
    const st = appState.playStats.defense[id];
    st.calls++;
    st.totalYardsAllowed += yds;
    if (res.isSack) st.sacks++;
    if (isTurnover) st.turnovers++;
    // 阻止判定：被獲得3YD以下、またはターンオーバー奪取
    if (isTurnover || res.type === 'incomplete' || yds <= 3) {
      st.stops++;
    }
    saveState();
  }

  // シーズン試合中のリアルタイム個人成績記録
  if (match.seasonContext && appState.seasonData && appState.seasonData.phase !== 'setup') {
    recordLivePlayerStatForPlay(res);
  }
}

function finishPlayResult(res) {
  isSimulating = false; playFinished = true;
  resetPreSnapAudible();
  if (res && qbScrambling && !res.isSack) {
    res.isQbScramble = true;
    res.qbScrambleYds = Math.round(Number(res.yards || 0));
    res.qbScrambleTd = (res.type === 'td') ? 1 : 0;
  }

  // プレイ中・プレイ後反則チェック（ホールディング・PI・フェイスマスク・ラフパサー等）
  const livePen = rollPenaltyEvent('live', getActiveOffTeam(), getActiveDefTeam(), activeOffPlay && activeOffPlay.type === 'pass');
  if (livePen) {
    const onIdsPen = new Set([...offense, ...defense].map(p => p.rosterRef && p.rosterRef.id).filter(Boolean));
    updateMatchFatigueAfterPlay(onIdsPen, getActiveOffTeam(), getActiveDefTeam(), false);
    applyPenaltyResult(livePen);
    return;
  }

  // プレイ出場メンバーの疲労蓄積 ＆ ベンチ待機メンバーの回復
  const onFieldIds = new Set([...offense, ...defense].map(p => p.rosterRef && p.rosterRef.id).filter(Boolean));
  updateMatchFatigueAfterPlay(onFieldIds, getActiveOffTeam(), getActiveDefTeam(), false);

  recordPlayStats(res);

  // リアルなクロック進行＆停止ルール（1Q=8分、両軍合計120〜130プレー＝各60〜65プレー設計）
  res.yards = Math.round(Number(res.yards || 0));
  const isFirstDown = (res.type === 'normal' && res.yards >= match.toGo);
  const isClockStopPlay = (
    match.clockStopped ||
    res.type === 'incomplete' ||
    res.type === 'td' ||
    res.type === 'interception' ||
    res.type === 'fumble' ||
    !!res.outOfBounds
  );
  const offSideClk = match.possession;
  const defSideClk = offSideClk === 'user' ? 'opp' : 'user';
  const offScClk = offSideClk === 'user' ? match.userScore : match.oppScore;
  const defScClk = offSideClk === 'user' ? match.oppScore : match.userScore;
  const isNoHudClk = isNoHuddleNow(offSideClk);
  const isLeadKillClk = (match.quarter === 4 && offScClk > defScClk && (match.clockSec <= 300 || (offScClk - defScClk) >= 10));

  // ノーハドル時のサイドライン際パスはOOB時計停止になりやすい
  if (isNoHudClk && !isClockStopPlay && activeOffPlay && activeOffPlay.type === 'pass' && res.type === 'normal' && Math.random() < 0.26) {
    res.outOfBounds = true;
    res.sub = '⚡OOB時計停止 ' + (res.sub || '');
  }
  const effClockStop = isClockStopPlay || !!res.outOfBounds;
  let clkStep = effClockStop
    ? (match.clockStopped ? 0 : (6 + Math.floor(Math.random() * 4)))
    : (isNoHudClk
      ? (7 + Math.floor(Math.random() * 5))
      : (isLeadKillClk
        ? (22 + Math.floor(Math.random() * 5))
        : (isFirstDown ? (15 + Math.floor(Math.random() * 5)) : (18 + Math.floor(Math.random() * 5)))));

  // 攻撃側TOバフは1プレー実行で消費
  if (match.offTimeoutBuff && match.offTimeoutBuff.side === offSideClk) {
    res.sub = '⏱️TO作戦UP発動! ' + (res.sub || '');
    match.offTimeoutBuff = null;
  }

  // NFL準拠タイムアウト運用AI（Q2・Q4残り2分前後に集中消費：守備の3rdダウン直後・逃げ切りラン阻止／攻撃の中央パス後時計停止）
  const isLateHalfTo = (match.quarter === 2 || match.quarter === 4 || !!match.otState) && match.clockSec <= 155;
  const isCloseGameTo = Math.abs(offScClk - defScClk) <= 16;
  if (!effClockStop && isLateHalfTo && isCloseGameTo) {
    const defToKey = defSideClk === 'user' ? 'userTimeouts' : 'oppTimeouts';
    const offToKey = offSideClk === 'user' ? 'userTimeouts' : 'oppTimeouts';
    const isThirdStopped = (match.down === 3 && !isFirstDown);
    // 守備側：ビハインドまたは同点で3rdダウン阻止直後／リード逃げ切りラン直後にTO取得してパント強制
    if ((defSideClk === 'opp' || match.autoMode) && match[defToKey] > 0 && defScClk <= offScClk && (isThirdStopped || match.quarter === 4 || match.clockSec <= 110)) {
      match[defToKey]--;
      clkStep = 5 + Math.floor(Math.random() * 3);
      res.sub = `⏱️CPU守備TO(残${match[defToKey]}) ` + (res.sub || '');
      if (defSideClk === 'opp') {
        floatTag = { x: FIELD_W * 0.5, y: LOS_SCREEN_Y - 4, text: `⏱️ CPU TIMEOUT! (残${match[defToKey]}回)`, color: '#facc15' };
      }
    } else if ((offSideClk === 'opp' || match.autoMode) && match[offToKey] > 0 && offScClk <= defScClk && ((match.clockSec <= 95 && match.losYard >= 45) || (match.clockSec <= 45 && match.losYard >= 65))) {
      // 攻撃側：終盤ビハインドで中央ゲイン後またはFG圏内(敵陣35YD以内)突入直後にTO取得して時計停止
      match[offToKey]--;
      match.offTimeoutBuff = { side: offSideClk, bonus: 0.09 };
      clkStep = 5 + Math.floor(Math.random() * 3);
      res.sub = `⏱️CPU攻撃TO時計停止(残${match[offToKey]}) ` + (res.sub || '');
      if (offSideClk === 'opp') {
        floatTag = { x: FIELD_W * 0.5, y: LOS_SCREEN_Y - 4, text: `⏱️ CPU TIMEOUT! (残${match[offToKey]}回)`, color: '#facc15' };
      }
    }
  }
  // リード逃げ切り攻撃側：2ミニッツウォーニング直前にプレーを終える時間管理
  if (isLeadKillClk && !effClockStop && match.clockSec > 120 && match.clockSec - clkStep < 120) {
    clkStep = Math.max(8, match.clockSec - 120);
  }
  if (isNoHudClk && !effClockStop) {
    res.sub = `⚡ノーハドル(${clkStep}秒) ` + (res.sub || '');
  }

  const offTFin = getActiveOffTeam(), defTFin = getActiveDefTeam();
  const offAdpFin = evaluatePlayAdaptation(offTFin, defTFin, activeOffPlay, true);
  const defAdpFin = evaluatePlayAdaptation(defTFin, offTFin, activeDefPlayObj, false);
  if (offAdpFin.comboHit) {
    res.sub = `${offAdpFin.comboHit.label}発動! ` + (res.sub || '');
  } else if (defAdpFin.comboHit) {
    res.sub = `${defAdpFin.comboHit.label}発動! ` + (res.sub || '');
  }
  recordPlayHistory(offSideClk, defSideClk, activeOffPlay, activeDefPlayObj);
  match.clockStopped = false;
  updateLiveGameStatsFromPlay(res, clkStep);
  const twoMinHit = advanceClock(clkStep);
  if (twoMinHit) {
    res.sub = '⏱️ 2ミニッツウォーニング(時計停止) ' + (res.sub || '');
  }

  const actSide = match.possession;
  const oppSide = actSide === 'user' ? 'opp' : 'user';
  if (match.twoPtAttempt) {
    const twoSide = match.twoPtAttempt.side;
    match.twoPtAttempt = null;
    const twoGood = (res.type === 'td');
    if (twoGood) {
      shiftMatchMomentum(twoSide, 1);
      if (twoSide === 'user') match.userScore += 2; else match.oppScore += 2;
      SoundEngine.playMelody('td');
      setTicker('🔥 2ポイントコンバージョン成功！！ (+2点)', res.sub || 'エンドゾーンへ持ち込んだ！', '#facc15');
    } else {
      SoundEngine.playWhistle('end');
      if (AssetManager.getSrc('cutin_goalline_stand')) {
        triggerPlayFX(false, 'goalline', getActiveDefTeam(), '🛡️ ゴールライン死守！ 2ポイントコンバージョン完全阻止！');
      }
      setTicker('❌ 2ポイントコンバージョン失敗…', res.msg || '守備がゴールライン前で阻止', '#f87171');
    }
    updateScoreboardUI();
    renderGameFiltersAndPlays();
    document.getElementById('snap-btn').disabled = false;
    if (match.otState && checkOvertimeResolution('score_kickoff', twoSide)) {
      finalizeEndedMatchUI();
      return;
    }
    if (match.otPending && !match.gameOver) {
      setTimeout(() => startOvertimeFlow(), match.autoMode ? 350 : 900);
      return;
    }
    if (match.halfSwitchPending && !match.gameOver) {
      setTimeout(() => handleHalftimeTransition(), match.autoMode ? 350 : 1100);
      return;
    }
    setTimeout(() => openKickoffChoiceModal(twoSide, 'TD後のキックオフ'), match.autoMode ? 350 : 1500);
    return;
  }
  let tdExtraPointPending = null;
  let safetyKickPending = null;
  if (res.type === 'safety') {
    applyMomentumSwing(oppSide, 2, 'セーフティ奪取 (+2点)！');
    if (oppSide === 'user') match.userScore += 2; else match.oppScore += 2;
    SoundEngine.playWhistle('turnover');
    SoundEngine.playMelody('bigplay');
    SoundEngine.playCrowdRoar('bigplay');
    if (match.otState) {
      checkOvertimeResolution('score_kickoff', oppSide);
    }
    if (!match.gameOver) {
      // v71: NFL準拠 セーフティを取られたチーム(actSide)が自陣20YDからフリーキック
      safetyKickPending = { kickingSide: actSide, msg: res.msg };
    }
  } else if (res.type === 'td') {
    applyMomentumSwing(actSide, 2, 'タッチダウン炸裂！');
    if (match.possession === 'user') match.userScore += 6; else match.oppScore += 6;
    // OT中：サドンデスまたは後攻サヨナラTDならPAT不要で即試合終了！
    if (match.otState && checkOvertimeResolution('td_score', actSide)) {
      tdExtraPointPending = null;
    } else {
      tdExtraPointPending = { side: actSide, msg: res.msg };
    }
  } else if (res.type === 'interception' || res.type === 'fumble') {
    const baseLos = (typeof match.playStartLosYard === 'number') ? match.playStartLosYard : match.losYard;
    applyMomentumSwing(oppSide, 2, res.type === 'interception' ? 'インターセプト奪取！' : 'ファンブルリカバー！');
    if (match.otState) checkOvertimeResolution('turnover', null);
    if (!match.gameOver) switchPossession(Math.round(Math.min(80, Math.max(20, 100 - (baseLos + Math.max(0, res.yards))))));
  } else {
    const baseLos = (typeof match.playStartLosYard === 'number') ? match.playStartLosYard : match.losYard;
    const baseToGo = (typeof match.playStartToGo === 'number') ? match.playStartToGo : match.toGo;
    if (res.isSack) { applyMomentumSwing(oppSide, 1, 'QBサック！'); }
    else if (res.yards >= 20) { applyMomentumSwing(actSide, 2, `${res.yards}YDビッグプレー！`); }
    else if (res.yards >= 12) { shiftMatchMomentum(actSide, 1); }
    match.losYard = Math.round(Math.min(99, Math.max(1, baseLos + res.yards)));
    if (res.yards >= baseToGo) {
      match.down = 1; match.toGo = Math.min(10, 100 - match.losYard);
      res.sub = '🔥 ファーストダウン更新！ ' + res.sub;
    } else {
      match.down++; match.toGo = Math.max(1, Math.round(baseToGo - res.yards));
      if (match.down > 4) {
        res.isFourthStop = true;
        applyMomentumSwing(oppSide, 2, '4thダウン完全阻止！');
        res.msg = 'ターンオーバー・オン・ダウンズ！(4th失敗)'; res.color = '#f87171';
        if (match.otState) checkOvertimeResolution('turnover', null);
        if (!match.gameOver) switchPossession(Math.round(Math.min(95, Math.max(5, 100 - match.losYard))));
      }
    }
  }

  // ビッグプレイ(26種) ＆ タッチダウン(26種) アニメーション演出の発動
  const fxOffTeam = (res.type === 'td' || res.type === 'normal') ? getActiveDefTeam() : getActiveOffTeam();
  // ※switchPossession前のチームを正しく取るため判定
  const actingTeam = (res.type === 'interception' || res.type === 'fumble' || res.isSack)
    ? (match.possession === 'user' ? getTeam(appState.userTeamId) : getTeam(appState.oppTeamId))
    : (res.type === 'td'
      ? (match.possession === 'user' ? getTeam(appState.oppTeamId) : getTeam(appState.userTeamId))
      : (match.possession === 'user' ? getTeam(appState.userTeamId) : getTeam(appState.oppTeamId)));

  // 審判の笛 ＆ シーン別メロディ再生
  if (res.type === 'td') {
    SoundEngine.playWhistle('end');
    SoundEngine.playMelody('td');
  } else if (res.type === 'interception' || res.type === 'fumble') {
    SoundEngine.playWhistle('turnover');
    SoundEngine.playMelody('bigplay');
    SoundEngine.playCrowdRoar('bigplay');
  } else if (res.isSack || (res.yards || 0) >= 15 || (brokenTackles > 0 && (res.yards || 0) >= 8)) {
    SoundEngine.playWhistle('end');
    SoundEngine.playMelody('bigplay');
    if ((res.yards || 0) >= 15) SoundEngine.playCrowdRoar('bigplay');
  } else {
    SoundEngine.playWhistle('end');
  }

  if (typeof match.playsSinceCutin !== 'number') match.playsSinceCutin = 2;
  const isClutchNow = (match.quarter === 4 && (match.clockSec <= 120 || Math.abs(match.userScore - match.oppScore) <= 7));
  const isRunType = !!(activeOffPlay && activeOffPlay.type === 'run');
  const isSpecialPlay = !!(activeOffPlay && (activeOffPlay.playGroup === 'special' || activeOffPlay.category === 'special'));
  const wasThirdOrFourth = (match.down === 1 && isFirstDown && (match.playStartToGo >= 4));
  let fxTriggered = false;
  let fxWaitMs = 0;

  // 1ドライブあたり1〜2回出現する高頻度＆メリハリ設計（TD・TO・Sackは常時、通常ビッグプレイは最低1プレー間隔）
  // v79: ジャンボトロンへ活躍選手名・背番号・連続1stダウン・節目記録連動の速報メッセージを発光表示
  const setJbFlash = (txt, col = '#facc15', durMs = 4800) => {
    match.jumbotronFlash = { text: txt, color: col, until: Date.now() + durMs };
  };
  if (isFirstDown) match.consecFirstDowns = (match.consecFirstDowns || 0) + 1;
  else if (res.type === 'interception' || res.type === 'fumble' || res.isFourthStop || res.type === 'td') match.consecFirstDowns = 0;

  const offQbJb = offense.find(o => o.id === 'QB');
  const heroCarJb = (ball && ball.holder && ball.holder.num) ? ball.holder : (offense.find(o => o.id === (activeOffPlay && activeOffPlay.primary)) || offQbJb);
  const defHeroJb = defense.find(d => d.downed || d.blitz) || defense[0];
  const offSideStatsJb = match.gameStats ? (match.possession === 'user' ? match.gameStats.user : match.gameStats.opp) : null;

  if (res.type === 'td') {
    const tdTxt = (!isRunType && offQbJb && heroCarJb && heroCarJb.id !== 'QB')
      ? `TD! #${offQbJb.num} → #${heroCarJb.num}!!`
      : `TOUCHDOWN! #${heroCarJb ? heroCarJb.num : ''} +${res.yards || 0}Y!!`;
    setJbFlash(tdTxt, '#4ade80', 5800);
  } else if (res.type === 'interception') {
    setJbFlash(`#${defHeroJb ? defHeroJb.num : ''} PICKED OFF!!`, '#f43f5e', 5000);
  } else if (res.type === 'fumble') {
    setJbFlash('FUMBLE!! TURNOVER!', '#ef4444', 5000);
  } else if (res.isSack) {
    setJbFlash(`#${defHeroJb ? defHeroJb.num : ''} SACK MASTER!`, '#fb923c', 4500);
  } else if (res.isFourthStop) {
    setJbFlash('GOAL LINE STAND!', '#38bdf8', 5000);
  } else if ((res.yards || 0) >= 20) {
    setJbFlash(`#${heroCarJb ? heroCarJb.num : ''} BIG PLAY +${res.yards}Y!`, '#facc15', 4600);
  } else if (offSideStatsJb && offSideStatsJb.passYds >= 300 && !match._jb300PassDone) {
    match._jb300PassDone = true;
    setJbFlash('300+ PASS YDS!!', '#38bdf8', 4600);
  } else if (offSideStatsJb && offSideStatsJb.rushYds >= 100 && !match._jb100RushDone) {
    match._jb100RushDone = true;
    setJbFlash('100+ RUSH YDS!!', '#4ade80', 4600);
  } else if ((match.consecFirstDowns || 0) >= 3 && isFirstDown) {
    setJbFlash(`${match.consecFirstDowns} STRAIGHT 1ST DOWNS!`, '#38bdf8', 3800);
  } else if (isFirstDown) {
    setJbFlash('FIRST DOWN!', '#38bdf8', 3200);
  }

  if (res.type === 'td') {
    const tdCat = isClutchNow ? 'clutch' : (isRunType ? 'run' : 'pass');
    fxWaitMs = triggerPlayFX(true, tdCat, actingTeam, `${res.msg} — ${res.sub}`);
    fxTriggered = true;
  } else if (res.type === 'fumble') {
    fxWaitMs = triggerPlayFX(false, 'fumble', actingTeam, `${res.msg} — ${res.sub}`);
    fxTriggered = true;
  } else if (res.type === 'interception') {
    fxWaitMs = triggerPlayFX(false, 'tov', actingTeam, `${res.msg} — ${res.sub}`);
    fxTriggered = true;
  } else if (res.isSack) {
    fxWaitMs = triggerPlayFX(false, 'sack', actingTeam, `${res.msg} — ${res.sub}`);
    fxTriggered = true;
  } else if (res.isFourthStop) {
    const isGoalLineStop = ((typeof match.playStartLosYard === 'number' ? match.playStartLosYard : match.losYard) >= 94);
    fxWaitMs = triggerPlayFX(false, isGoalLineStop ? 'goalline' : 'clutch', actingTeam, isGoalLineStop ? `🧱 ゴールラインスタンド！！ 4thダウン死守！ — ${res.sub}` : `🛡️ 4thダウン完全阻止！ — ${res.sub}`);
    fxTriggered = true;
  } else if (match.playsSinceCutin >= 1) {
    if (isRunType && ((res.yards || 0) >= 8 || brokenTackles > 0)) {
      fxWaitMs = triggerPlayFX(false, 'break', actingTeam, `${res.msg} — ${res.sub}`);
      fxTriggered = true;
    } else if (!isRunType && (res.yards || 0) >= 12) {
      fxWaitMs = triggerPlayFX(false, 'pass', actingTeam, `${res.msg} — ${res.sub}`);
      fxTriggered = true;
    } else if (isSpecialPlay && ((res.yards || 0) >= 6 || isFirstDown)) {
      fxWaitMs = triggerPlayFX(false, 'trick', actingTeam, `${res.msg} — ${res.sub}`);
      fxTriggered = true;
    } else if (res.isPbu) {
      fxWaitMs = triggerPlayFX(false, 'tov', getActiveDefTeam(), `${res.msg} — ${res.sub}`);
      fxTriggered = true;
    } else if (isRunType && (res.yards || 0) < 0) {
      fxWaitMs = triggerPlayFX(false, 'sack', getActiveDefTeam(), `🧱 ロスタックル (TFL)！ ${res.msg}`);
      fxTriggered = true;
    } else if ((wasThirdOrFourth && (res.yards || 0) >= 5) || twoMinHit) {
      const isUserNow = (match.possession === 'user');
      let crowdCat = 'clutch';
      let crowdMsg = `📣 スタジアム大歓声！ クラッチ1stダウン更新！ ${res.msg}`;
      if (twoMinHit) {
        crowdCat = isClutchNow ? 'crowd_tension' : 'clutch';
        crowdMsg = `⏱️ Q${match.quarter} 残り2:00 — 2ミニッツウォーニング！満員スタンドが息を呑む！`;
      } else if (isUserNow) {
        crowdCat = Math.random() < 0.6 ? 'crowd_hype' : 'crowd_cheer';
        crowdMsg = `📣 タオルが舞う！スタンド総立ちの大チャンス到来！ ${res.msg}`;
      } else {
        crowdCat = (match.losYard >= 75 || Math.random() < 0.55) ? 'crowd_dfense' : 'crowd_boo';
        crowdMsg = `🛡️ 「D-FENCE!!」観客席から激しいブーイングと大声援の壁！`;
      }
      fxWaitMs = triggerPlayFX(false, crowdCat, isUserNow ? actingTeam : getTeam(appState.userTeamId), crowdMsg);
      fxTriggered = true;
    } else if (!match.gameOver && !tdExtraPointPending) {
      // v69: 敵チャンス時（D柵ボード／ブーイング）＆自軍チャンス／緊迫時の観客フォーカス演出
      const isUserHome = !(match.seasonContext && match.seasonContext.userIsHome === false);
      const crowdRateBonus = isUserHome ? 0.18 : 0.0;
      if (match.possession === 'opp' && (match.losYard >= 75 || match.down >= 3) && Math.random() < (0.42 + crowdRateBonus)) {
        const useFence = (match.down >= 3 || Math.random() < 0.55);
        fxWaitMs = triggerPlayFX(
          false,
          useFence ? 'crowd_dfense' : 'crowd_boo',
          getTeam(appState.userTeamId),
          useFence
            ? `🛡️ 敵の好機を阻止せよ！観客席に「D」と「柵」ボードが林立！ (${match.down}th & ${match.toGo})`
            : `📢 敵オフェンスへ地鳴りのブーイング！スタジアム騒音プレッシャーMAX！`
        );
        fxTriggered = true;
      } else if (match.possession === 'user' && match.losYard >= 80 && Math.random() < (0.45 + crowdRateBonus)) {
        const useCheer = Math.random() < 0.42;
        fxWaitMs = triggerPlayFX(
          false,
          useCheer ? 'crowd_cheer' : 'crowd_hype',
          getTeam(appState.userTeamId),
          useCheer
            ? `🎀 チアリーダー隊も全力応援！レッドゾーン突入でモメンタム最高潮！`
            : `🔥 レッドゾーン大チャンス！スタンド総立ちでタオルが舞い上がる！！`
        );
        fxTriggered = true;
      } else if ((isClutchNow || !!match.otState) && match.down === 4 && Math.random() < 0.65) {
        fxWaitMs = triggerPlayFX(
          false,
          'crowd_tension',
          getTeam(appState.userTeamId),
          `🙏 運命の4thダウン！満員のファンが祈るようにフィールドを見つめる…`
        );
        fxTriggered = true;
      }
    }
  }
  match.playsSinceCutin = fxTriggered ? 0 : (match.playsSinceCutin + 1);

  // v79: 直前プレーのリプレイメタ情報保存＆ビッグプレー時自動スローリプレイ（オート時は自動スキップ）
  captureReplayFrame(true);
  const offTRep = getActiveOffTeam(), defTRep = getActiveDefTeam();
  const ydLblRep = res.type === 'td' ? 'TOUCHDOWN!' : (res.isSack ? 'SACK!' : (res.type === 'interception' ? 'INT!' : (res.type === 'fumble' ? 'FUMBLE!' : `${(res.yards||0)>=0?'+':''}${res.yards||0} YD`)));
  replayRecordMeta = {
    caption: `${res.msg || 'INSTANT REPLAY'}`,
    yardsLabel: ydLblRep,
    offCol: (offTRep && offTRep.color1) || '#2563eb',
    defCol: (defTRep && defTRep.color1) || '#dc2626',
    frameIdx: pickReplayFrameIndex(res)
  };
  updateReplayButtonsState();
  const isBigReplay = (res.type === 'td' || res.type === 'interception' || res.type === 'fumble' || !!res.isSack || (res.yards || 0) >= 20);
  if (isBigReplay && appState.autoReplayEnabled !== false && !match.autoMode && !match.gameOver && !tdExtraPointPending && !safetyKickPending && replayRecordFrames.length >= 6) {
    setTimeout(() => {
      if (!isSimulating && !match.gameOver && !document.getElementById('fx-overlay').classList.contains('open')) {
        openInstantReplayModal(replayRecordMeta);
      }
    }, fxTriggered ? Math.min(2600, (fxWaitMs || 1800) + 120) : 350);
  }

  // v80: ②コーチ提案モード時は次ダウン用のおすすめ作戦を事前先出し
  if (!match.gameOver && !tdExtraPointPending && !safetyKickPending) {
    applyCoachPreCallIfNeeded();
  }
  setTicker(res.msg, res.sub, res.color);
  updateScoreboardUI();
  renderGameFiltersAndPlays();
  document.getElementById('snap-btn').disabled = false;

  if (safetyKickPending && !match.gameOver) {
    const skSide = safetyKickPending.kickingSide;
    const launchSafetyKick = () => {
      if (match.gameOver) { finalizeEndedMatchUI(); return; }
      if (match.otPending) { startOvertimeFlow(); return; }
      if (match.halfSwitchPending) { handleHalftimeTransition(); return; }
      openSafetyKickChoiceModal(skSide);
    };
    if (fxTriggered) {
      fxAutoResumeCb = launchSafetyKick;
    } else {
      setTimeout(launchSafetyKick, match.autoMode ? 350 : 650);
    }
    return;
  }
  if (tdExtraPointPending && !match.gameOver) {
    const epSide = tdExtraPointPending.side, epMsg = tdExtraPointPending.msg;
    if (fxTriggered) {
      fxAutoResumeCb = () => {
        if (!match.gameOver) promptExtraPointChoice(epSide, epMsg);
      };
    } else {
      setTimeout(() => { if (!match.gameOver) promptExtraPointChoice(epSide, epMsg); }, 380);
    }
    return;
  }
  if (match.otPending && !match.gameOver) {
    setTimeout(() => startOvertimeFlow(), match.autoMode ? 450 : 900);
    return;
  }
  if (match.gameOver) {
    finalizeEndedMatchUI();
    return;
  }
  if (match.halfSwitchPending && !match.gameOver) {
    handleHalftimeTransition();
    return;
  }
  if (match.autoMode) {
    const nextDelay = fxTriggered ? Math.max(1100, fxWaitMs + 250) : 1150;
    if (fxTriggered) {
      fxAutoResumeCb = () => scheduleAutoNextSnap(280);
    }
    scheduleAutoNextSnap(nextDelay);
  }
}

// ハーフタイム演出完了時に前半ドライブを完全リセットし、後半開始キックオフへ遷移
function handleHalftimeTransition() {
  if (!match.halfSwitchPending || match.gameOver) return false;
  match.halfSwitchPending = false;
  if (autoTimer) { clearTimeout(autoTimer); autoTimer = null; }
  const isSbHt = !!(match.seasonContext && match.seasonContext.roundKey === 'sb');
  const startHtAnim = () => playHalftimeSideChangeAnim(() => {
    const recvSide = (match.secondHalfReceiver === 'user' || match.secondHalfReceiver === 'opp')
      ? match.secondHalfReceiver
      : 'opp';
    const kickSide = recvSide === 'user' ? 'opp' : 'user';
    match.possession = recvSide;
    match.down = 1;
    match.toGo = 10;
    match.losYard = 35;
    match.playStartLosYard = 35;
    match.playStartToGo = 10;
    match.activeFlag = null;
    match.twoPtAttempt = null;
    match.clockStopped = false;
    activePlayPlan = null;

    const htAdjNote = computeHalftimeAdjustments();
    const rw2 = getRelativeWind(weather, match.attackDir);
    const recvTeam = recvSide === 'user' ? getTeam(appState.userTeamId) : getTeam(appState.oppTeamId);
    updateScoreboardUI();
    renderGameFiltersAndPlays();
    setTicker(
      `🔄 後半開始！ ${recvTeam.abbr} リターンで後半キックオフ！`,
      `${htAdjNote ? '🧠 ' + htAdjNote + ' | ' : ''}攻撃方向反転(南攻) / 風: ${rw2.speed > 0 ? rw2.dirLabel + ' ' + rw2.speed + 'm/s (' + rw2.relLabel + ')' : '無風'} / TO回復`,
      '#facc15'
    );
    const koTitle = recvSide === 'user'
      ? '🔄 後半開始キックオフ（自軍リターン）'
      : '🔄 後半開始キックオフ（自軍キック）';
    openKickoffChoiceModal(kickSide, koTitle);
  });
  // v74: スーパーボウル時は豪華ハーフタイムショー演出を挿入（オート時は短縮自動通過）
  if (isSbHt && !match.autoMode && typeof AssetManager !== 'undefined' && AssetManager.getSrc('sb_halftime_show')) {
    const htOv = document.getElementById('pregame-overlay');
    const htBody = document.getElementById('pregame-body');
    if (htOv && htBody) {
      SoundEngine.playMelody('halftime');
      htBody.innerHTML = `
        <div class="art-banner-box" style="height:165px;margin-bottom:8px;">
          <img src="${AssetManager.getSrc('sb_halftime_show')}" alt="Halftime Show">
          <div class="art-banner-cap">🎤 WORLD BOWL HALFTIME SHOW!!</div>
        </div>
        <div style="font-size:1.05rem;font-weight:900;color:#fde047;margin-bottom:4px;">✨ ワールドボウル・ハーフタイムショー ✨</div>
        <div class="small-hint" style="color:#e2e8f0;margin-bottom:10px;">暗転した超満員のスタジアム中央でレーザーと光のライブステージが開幕！後半戦の激闘へ備えよう！</div>
        <button class="btn btn-gold" id="sb-ht-go" style="width:100%;">🏈 後半キックオフへ進む</button>
      `;
      htOv.classList.add('open');
      htBody.querySelector('#sb-ht-go').onclick = () => { htOv.classList.remove('open'); startHtAnim(); };
      return true;
    }
  }
  startHtAnim();
  return true;
}

// ハーフタイム（Q2→Q3）フィールド移動・サイドチェンジアニメーション
function playHalftimeSideChangeAnim(onDone) {
  SoundEngine.playMelody('halftime');
  const startTs = performance.now();
  const dur = 2.4;
  const allP = [
    ...offense.map(p => ({ p, sx: p.x, sy: p.y, tx: FIELD_W - p.x, ty: Math.max(SCENERY_H_YD + 3, VISIBLE_H - (p.y - SCENERY_H_YD) * 0.72), isOff: true })),
    ...defense.map(p => ({ p, sx: p.x, sy: p.y, tx: FIELD_W - p.x, ty: Math.min(VISIBLE_H - 3, SCENERY_H_YD + (VISIBLE_H - p.y) * 0.85), isOff: false }))
  ];
  halftimeAnimState = { onDone, finished: false };

  const finishAnim = () => {
    if (!halftimeAnimState || halftimeAnimState.finished) return;
    halftimeAnimState.finished = true;
    const cb = halftimeAnimState.onDone;
    halftimeAnimState = null;
    if (animId) cancelAnimationFrame(animId);
    if (cb) cb();
  };
  halftimeAnimState.skip = finishAnim;

  const step = (now) => {
    if (!halftimeAnimState || halftimeAnimState.finished) return;
    const el = (now - startTs) / 1000;
    const t = Math.min(1, el / dur);
    const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    ambientTime += 0.03;
    allP.forEach(item => {
      const nx = item.sx + (item.tx - item.sx) * ease;
      const ny = item.sy + (item.ty - item.sy) * ease;
      item.p.vx = (nx - item.p.x) * 18;
      item.p.vy = (ny - item.p.y) * 18;
      item.p.x = nx; item.p.y = ny;
    });
    renderGame();
    // Canvas中央にハーフタイム・サイドチェンジバナーを重ね描き（イラスト対応）
    const ctx = gCtx, w = gCssW, h = gCssH;
    const htImg = AssetManager.getImg('event_halftime');
    ctx.save();
    const bx = w * 0.08, bw = w * 0.84;
    const bh = htImg ? Math.min(148, h * 0.38) : 64;
    const by = htImg ? (h - bh) * 0.44 : h * 0.36;
    ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 11);
    if (htImg) {
      ctx.save(); ctx.clip();
      ctx.drawImage(htImg, bx, by, bw, bh);
      const ovG = ctx.createLinearGradient(0, by, 0, by + bh);
      ovG.addColorStop(0, 'rgba(8, 13, 22, 0.25)');
      ovG.addColorStop(0.55, 'rgba(8, 13, 22, 0.52)');
      ovG.addColorStop(1, 'rgba(8, 13, 22, 0.88)');
      ctx.fillStyle = ovG; ctx.fillRect(bx, by, bw, bh);
      ctx.restore();
    } else {
      ctx.fillStyle = 'rgba(8, 13, 22, 0.84)'; ctx.fill();
    }
    ctx.strokeStyle = '#facc15'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 11); ctx.stroke();
    ctx.fillStyle = '#fde047'; ctx.font = '900 14px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('🔄 HALFTIME — SIDE CHANGE!', w / 2, by + bh - 34);
    ctx.fillStyle = '#e0f2fe'; ctx.font = '700 10.5px sans-serif';
    ctx.fillText('後半開始：攻撃方向＆風向き条件が反転（タップでスキップ）', w / 2, by + bh - 14);
    ctx.restore();

    if (t >= 1) { finishAnim(); return; }
    animId = requestAnimationFrame(step);
  };
  animId = requestAnimationFrame(step);
}

function advanceClock(sec) {
  const prevSec = match.clockSec;
  match.clockSec -= sec;
  // Q2・Q4の残り2分通過時に2ミニッツウォーニングで時計停止
  if ((match.quarter === 2 || match.quarter === 4) && !match.twoMinWarnDone[match.quarter] && prevSec > 120 && match.clockSec <= 120) {
    match.clockSec = 120;
    match.twoMinWarnDone[match.quarter] = true;
    match.clockStopped = true;
    SoundEngine.playWhistle('end');
    return true;
  }
  if (match.clockSec <= 0) {
    if (match.quarter < 4) {
      const prevQ = match.quarter;
      match.quarter++;
      match.clockSec = QUARTER_SEC;
      updateMatchFatigueAfterPlay(new Set(), getTeam(appState.userTeamId), getTeam(appState.oppTeamId), true);
      if (prevQ === 2 && match.quarter === 3) {
        match.attackDir = 180; // 後半は攻撃方向反転
        match.userTimeouts = 3;
        match.oppTimeouts = 3;
        match.halfSwitchPending = true;
      }
    } else if (!match.otState) {
      match.clockSec = 0;
      if (match.userScore === match.oppScore) {
        match.otPending = true;
      } else {
        match.gameOver = true;
      }
    } else {
      // オーバータイムのピリオド終了
      const isPoOt = !!match.otState.isPlayoff;
      if (isPoOt && match.userScore === match.oppScore) {
        match.otState.period++;
        match.clockSec = getOtPeriodSec();
        if (match.otState.period % 2 === 1) {
          match.userTimeouts = 2;
          match.oppTimeouts = 2;
        }
        updateMatchFatigueAfterPlay(new Set(), getTeam(appState.userTeamId), getTeam(appState.oppTeamId), true);
      } else {
        match.clockSec = 0;
        match.gameOver = true;
      }
    }
  }
  return false;
}
function switchPossession(newLos) {
  match.possession = match.possession === 'user' ? 'opp' : 'user';
  match.down = 1; match.losYard = newLos; match.toGo = Math.min(10, 100 - newLos);
  updateMatchFatigueAfterPlay(new Set(), getTeam(appState.userTeamId), getTeam(appState.oppTeamId), true);
}


// =========================================================================
// 6.8 オープニングムービー → コイントス → キックオフ戦術 ＆ 4thフェイクプレイ
// =========================================================================
let pendingKickoffCtx = null;


function openPostGameFinaleModal(wTxt, subNote, isSeasonMatch) {
  const uTeam = getTeam(appState.userTeamId), oTeam = getTeam(appState.oppTeamId);
  const gs = match.gameStats || createEmptyGameStats();
  const u = gs.user, o = gs.opp;
  const isWin = match.userScore > match.oppScore;
  const isLoss = match.userScore < match.oppScore;
  const isChampWin = isWin && isSeasonMatch && appState.seasonData && appState.seasonData.phase === 'finished' && appState.seasonData.playoffs && appState.seasonData.playoffs.champion === appState.userTeamId;
  const poFin = getPlayoffRoundMeta();
  const wkFin = (match.seasonContext && match.seasonContext.type === 'regular') ? Number(match.seasonContext.week || 0) : 0;
  const finaleArtSrc = isChampWin
    ? AssetManager.pickVariantSrc(['sb_trophy_lift', 'event_champ_parade', 'event_trophy'], ['event_trophy', 'event_victory'])
    : (isWin && poFin.isPlayoff && poFin.roundKey === 'conf'
      ? AssetManager.pickVariantSrc(['po_conf_trophy', 'event_trophy', 'event_victory'], ['event_victory'])
      : (isWin && wkFin >= 15
        ? AssetManager.pickVariantSrc(['season_clinch_celebration', 'event_comeback', 'event_victory'], ['event_victory'])
        : (isWin
          ? AssetManager.pickVariantSrc(['event_comeback', 'event_victory'], ['event_victory', 'event_trophy'])
          : (isLoss ? AssetManager.getSrc('event_defeat') : null))));
  let finaleCap = isChampWin ? '🏆 WORLD CHAMPIONSHIP VICTORY!' : (isWin ? '🎉 GAME FINAL — VICTORY!' : '🌧️ GAME FINAL — NEXT BATTLE AWAITS');
  let poFinaleBanner = '';
  if (poFin.isPlayoff) {
    if (isChampWin) {
      finaleCap = '🏆 WORLD BOWL CHAMPIONS!!';
      poFinaleBanner = `<div class="po-opening-banner"><div style="font-size:1.02rem;font-weight:900;color:#fde047;">🏆 WORLD CHAMPIONSHIP BOWL 制覇！！</div><div class="small-hint" style="color:#fff;">激闘のポストシーズンを勝ち抜き、世界の頂点に立ちました！</div></div>`;
    } else if (isWin) {
      const advTxt = poFin.roundKey === 'conf' ? '👑 カンファレンス制覇！WORLD BOWL 進出決定！！' : `🔥 ${poFin.shortTitle} 突破！次ラウンド進出決定！！`;
      finaleCap = `🏆 PLAYOFF VICTORY — ${poFin.shortTitle}`;
      poFinaleBanner = `<div class="po-opening-banner"><div style="font-size:0.96rem;font-weight:900;color:#fde047;">${advTxt}</div><div class="small-hint" style="color:#e2e8f0;">WIN OR GO HOME の死闘を制した！</div></div>`;
    } else {
      finaleCap = `💔 PLAYOFF ELIMINATED — ${poFin.shortTitle}`;
      poFinaleBanner = `<div class="po-opening-banner" style="background:linear-gradient(135deg,#1e1b4b,#450a0a);border-color:#ef4444;"><div style="font-size:0.95rem;font-weight:900;color:#fca5a5;">💔 ${poFin.title} 敗退 — シーズン終了</div><div class="small-hint" style="color:#e2e8f0;">惜しくもポストシーズン敗退。オフの補強で来季の雪辱を期そう。</div></div>`;
    }
  }

  // 試合MVP選出
  const allPlayers = [
    ...Object.values(u.players || {}).map(p => ({ ...p, teamAbbr: uTeam.abbr })),
    ...Object.values(o.players || {}).map(p => ({ ...p, teamAbbr: oTeam.abbr }))
  ].sort((a, b) => (b.passYds + b.rushYds*1.3 + b.recYds*1.3 + b.passTD*30 + b.rushTD*35 + b.recTD*35 + b.sacks*25 + b.ints*35)
                   - (a.passYds + a.rushYds*1.3 + a.recYds*1.3 + a.passTD*30 + a.rushTD*35 + a.recTD*35 + a.sacks*25 + a.ints*35));
  const mvp = allPlayers[0];
  const mvpStatTxt = mvp
    ? [
        mvp.passYds ? `パス ${Math.round(mvp.passYds)}YD (${mvp.passTD}TD)` : '',
        mvp.rushYds ? `ラン ${Math.round(mvp.rushYds)}YD (${mvp.rushTD}TD)` : '',
        mvp.recYds  ? `レシーブ ${Math.round(mvp.recYds)}YD (${mvp.recTD}TD)` : '',
        mvp.sacks   ? `${mvp.sacks}サック` : '',
        mvp.ints    ? `${mvp.ints}インターセプト` : ''
      ].filter(Boolean).join(' / ') || 'チーム勝利に貢献'
    : 'チーム全体の総合力';

  const ov = document.getElementById('pregame-overlay');
  const body = document.getElementById('pregame-body');
  body.innerHTML = `
    ${finaleArtSrc ? `<div class="art-banner-box" style="height:112px;"><img src="${finaleArtSrc}" alt="Game Final"><div class="art-banner-cap">${finaleCap}</div></div>` : ''}
    ${poFinaleBanner}
    ${(typeof renderLatestBreakingNewsBannerHTML === 'function' && isSeasonMatch) ? renderLatestBreakingNewsBannerHTML() : ''}
    <div style="font-size:0.84rem;font-weight:900;color:var(--gold);letter-spacing:1.4px;">${poFin.isPlayoff ? `🏆 ${poFin.title} FINAL` : '🏁 FINAL — 試合終了'}</div>
    <div style="font-size:1.25rem;font-weight:900;color:${isWin ? '#4ade80' : '#f87171'};margin:3px 0;">${wTxt}</div>
    ${match.attendance ? `<div class="small-hint" style="color:#fde047;margin-bottom:4px;">👥 本日の観客動員: <b>${match.attendance.count.toLocaleString()}人</b> / 収容 ${match.attendance.capacity.toLocaleString()}人 (${match.attendance.pct}%${match.attendance.sellout ? ' 🔥満員御礼' : ''})</div>` : ''}
    <div class="pg-vs-row">
      <div class="pg-team-col">
        ${createHelmetSVG(uTeam, 46, 'right')}
        <b>${uTeam.abbr}</b>
        <div style="font-size:1.45rem;font-weight:900;color:#fff;">${match.userScore}</div>
      </div>
      <div style="font-weight:900;color:var(--gold);">FINAL</div>
      <div class="pg-team-col">
        ${createHelmetSVG(oTeam, 46, 'left')}
        <b>${oTeam.abbr}</b>
        <div style="font-size:1.45rem;font-weight:900;color:#fff;">${match.oppScore}</div>
      </div>
    </div>
    <div style="background:#0a1120;border:1px solid #243654;border-radius:8px;padding:7px 9px;margin-bottom:8px;text-align:left;">
      ${(poFin.isPlayoff && poFin.roundKey === 'sb' && AssetManager.getSrc('sb_mvp_spotlight')) ? `<div class="art-banner-box" style="height:88px;margin-bottom:6px;"><img src="${AssetManager.getSrc('sb_mvp_spotlight')}" alt="SB MVP"><div class="art-banner-cap">👑 WORLD BOWL MVP SPOTLIGHT</div></div>` : ''}
      <div style="font-size:0.82rem;font-weight:900;color:var(--gold);margin-bottom:2px;">🏅 ${poFin.isPlayoff && poFin.roundKey === 'sb' ? 'WORLD BOWL MVP' : 'GAME MVP'}</div>
      <div style="font-size:0.92rem;font-weight:900;color:#fff;">${mvp ? `[${mvp.teamAbbr}] #${mvp.num} ${mvp.name} (${mvp.pos})` : `${uTeam.name}`}</div>
      <div class="small-hint" style="color:var(--cyan);">${mvpStatTxt}</div>
    </div>
    <div style="background:#0a1120;border:1px solid #243654;border-radius:8px;padding:7px 9px;margin-bottom:10px;font-size:0.81rem;">
      <div style="display:flex;justify-content:space-between;padding:2px 0;border-bottom:1px dashed #1e293b;"><span><b>${Math.round(u.totalYds || 0)} YD</b></span><span style="color:var(--muted);">総獲得ヤード</span><span><b>${Math.round(o.totalYds || 0)} YD</b></span></div>
      <div style="display:flex;justify-content:space-between;padding:2px 0;border-bottom:1px dashed #1e293b;"><span>${u.plays || 0} 回</span><span style="color:var(--muted);">総攻撃プレー数</span><span>${o.plays || 0} 回</span></div>
      <div style="display:flex;justify-content:space-between;padding:2px 0;border-bottom:1px dashed #1e293b;"><span>${Math.round(u.passYds || 0)} YD (${u.passComp}/${u.passAtt})</span><span style="color:var(--muted);">パス獲得 / 成功</span><span>${Math.round(o.passYds || 0)} YD (${o.passComp}/${o.passAtt})</span></div>
      <div style="display:flex;justify-content:space-between;padding:2px 0;border-bottom:1px dashed #1e293b;color:#38bdf8;"><span><b>${calcQbPasserRating(u.passComp, u.passAtt, u.passYds, u.passTD, u.intsThrown || 0).toFixed(1)}</b> (被INT:${u.intsThrown||0})</span><span style="color:var(--muted);">🎯 QBレイティング</span><span><b>${calcQbPasserRating(o.passComp, o.passAtt, o.passYds, o.passTD, o.intsThrown || 0).toFixed(1)}</b> (被INT:${o.intsThrown||0})</span></div>
      <div style="display:flex;justify-content:space-between;padding:2px 0;border-bottom:1px dashed #1e293b;color:#c084fc;"><span>${u.defInts||0}INT / ${u.fumbleForce||0}FF・${u.fumbleRec||0}FR</span><span style="color:var(--muted);">🛡️ 奪INT / FF・FR</span><span>${o.defInts||0}INT / ${o.fumbleForce||0}FF・${o.fumbleRec||0}FR</span></div>
      ${(() => {
        const uTA = (u.defInts || 0) + (u.fumbleRec || 0), oTA = (o.defInts || 0) + (o.fumbleRec || 0);
        const uGA = (u.intsThrown || 0) + (u.fumblesLost || 0), oGA = (o.intsThrown || 0) + (o.fumblesLost || 0);
        const uDiff = uTA - uGA, oDiff = oTA - oGA;
        const fmtD = (v) => `<b style="color:${v>0?'#4ade80':(v<0?'#f87171':'#e2e8f0')};">${v>0?'+'+v:(v<0?v:'±0')}</b>`;
        return `<div style="display:flex;justify-content:space-between;padding:2px 0;border-bottom:1px dashed #1e293b;"><span>TA${uTA}/GA${uGA} (${fmtD(uDiff)})</span><span style="color:var(--muted);">⚖️ TAKE/GIVE収支</span><span>TA${oTA}/GA${oGA} (${fmtD(oDiff)})</span></div>`;
      })()}
      <div style="display:flex;justify-content:space-between;padding:2px 0;border-bottom:1px dashed #1e293b;"><span>${Math.round(u.rushYds || 0)} YD (${u.rushAtt}回)</span><span style="color:var(--muted);">ラン獲得 / 回数</span><span>${Math.round(o.rushYds || 0)} YD (${o.rushAtt}回)</span></div>
      <div style="display:flex;justify-content:space-between;padding:2px 0;border-bottom:1px dashed #1e293b;"><span>${u.firstDowns || 0} 回</span><span style="color:var(--muted);">1stダウン獲得数</span><span>${o.firstDowns || 0} 回</span></div>
      <div style="display:flex;justify-content:space-between;padding:2px 0;border-bottom:1px dashed #1e293b;"><span>${formatThirdDownStr(u)}</span><span style="color:var(--muted);">3rdダウン成功率</span><span>${formatThirdDownStr(o)}</span></div>
      <div style="display:flex;justify-content:space-between;padding:2px 0;border-bottom:1px dashed #1e293b;color:#fbbf24;"><span>${(match.penalties && match.penalties.user) || 0}回 (${(match.penalties && match.penalties.userYds) || 0}YD)</span><span style="color:var(--muted);">🚩 反則 / ペナルティYD</span><span>${(match.penalties && match.penalties.opp) || 0}回 (${(match.penalties && match.penalties.oppYds) || 0}YD)</span></div>
      <div style="display:flex;justify-content:space-between;padding:2px 0;border-bottom:1px dashed #1e293b;font-size:0.74rem;"><span>${formatPuntSummaryCell(u)}</span><span style="color:var(--muted);">パント</span><span>${formatPuntSummaryCell(o)}</span></div>
      <div style="display:flex;justify-content:space-between;padding:2px 0;border-bottom:1px dashed #1e293b;font-size:0.74rem;"><span>${formatKoSummaryCell(u)}</span><span style="color:var(--muted);">キックオフ</span><span>${formatKoSummaryCell(o)}</span></div>
      <div style="display:flex;justify-content:space-between;padding:2px 0;font-size:0.74rem;"><span>${formatFgPatSummaryCell(u)}</span><span style="color:var(--muted);">FG / PAT</span><span>${formatFgPatSummaryCell(o)}</span></div>
    </div>
    <div class="small-hint" style="color:#fde047;margin-bottom:8px;">${subNote}</div>
    <div class="row-flex">
      ${(isSeasonMatch || (appState.seasonData && appState.seasonData.phase === 'setup' && (appState.seasonData.preseasonGamesPlayed || 0) >= (typeof PRESEASON_MAX_GAMES !== 'undefined' ? PRESEASON_MAX_GAMES : 4)))
        ? `<button class="btn btn-gold" id="pg-end-club" style="flex:1;">🏠 クラブハウスへ戻る</button>`
        : `<button class="btn btn-gold" id="pg-end-rematch" style="flex:1.2;">🔄 次のプレシーズン戦へ</button><button class="btn btn-blue" id="pg-end-club" style="flex:0.9;">🏠 拠点へ</button>`
      }
    </div>
  `;
  ov.classList.add('open');
  const toClub = body.querySelector('#pg-end-club');
  if (toClub) toClub.onclick = () => { ov.classList.remove('open'); appState.seasonScene = 'clubhouse'; updateModeStripUI(); switchMainTab('hub'); };
  const toRematch = body.querySelector('#pg-end-rematch');
  if (toRematch) toRematch.onclick = () => { ov.classList.remove('open'); resetMatch(true, null, true); };
  const toClose = body.querySelector('#pg-end-close');
  if (toClose) toClose.onclick = () => { ov.classList.remove('open'); };
}

function openPreGameBroadcast(seasonCtx = null) {
  const uTeam = getTeam(appState.userTeamId), oTeam = getTeam(appState.oppTeamId);
  const uR = calcTeamRatings(uTeam), oR = calcTeamRatings(oTeam);
  const uOvr = getTeamOverall(uTeam), oOvr = getTeamOverall(oTeam);
  const sd = appState.seasonData || {};
  const uRec = (sd.standings && sd.standings[uTeam.id]) || { w:0, l:0, t:0 };
  const oRec = (sd.standings && sd.standings[oTeam.id]) || { w:0, l:0, t:0 };
  const uStar = [...uTeam.roster].sort((a,b) => b.ovr - a.ovr)[0];
  const oStar = [...oTeam.roster].sort((a,b) => b.ovr - a.ovr)[0];

  const ov = document.getElementById('pregame-overlay');
  const body = document.getElementById('pregame-body');
  const mkBar = (lbl, v1, v2) => {
    const p1 = Math.round((v1 / Math.max(1, v1 + v2)) * 100);
    return `<div class="pg-comp-bar">
      <span style="width:28px;">${renderRankBadge(v1)}</span>
      <div class="pg-bar-track"><div style="width:${p1}%;background:${uTeam.color1};"></div><div style="width:${100-p1}%;background:${oTeam.color1};"></div></div>
      <span style="width:66px;color:var(--muted);font-size:0.78rem;">${lbl}</span>
      <span style="width:28px;">${renderRankBadge(v2)}</span>
    </div>`;
  };

  const spotNote = (seasonCtx && seasonCtx.spotPrize)
    ? `<div class="spot-banner" style="margin:6px 0;padding:5px 7px;font-size:0.84rem;">💰 <b>${seasonCtx.spotPrize.kindLabel}</b>: ${seasonCtx.spotPrize.sponsorIcon}${seasonCtx.spotPrize.sponsorName} 勝利賞金 <b>+$${seasonCtx.spotPrize.prizeAmt.toFixed(1)}M</b></div>`
    : '';

  const isPrimeNight = !!(match.isNightGame || (seasonCtx && seasonCtx.isNightGame));
  const poOpenPre = getPlayoffRoundMeta(seasonCtx);
  const poArtMap = { wc: 'po_night_atmosphere', div: 'po_night_atmosphere', conf: 'po_clutch_drive', sb: 'sb_opening_ceremony' };
  const wkOpen = (seasonCtx && seasonCtx.type === 'regular') ? Number(seasonCtx.week || 0) : 0;
  const pgStSrc = poOpenPre.isPlayoff
    ? AssetManager.pickVariantSrc([poArtMap[poOpenPre.roundKey], 'po_night_atmosphere', 'event_po_worldbowl', 'stadium_playoff_night'], ['event_tunnel_walk', 'event_primetime', AssetManager.getStadiumArtKey(uTeam, weather)])
    : (wkOpen === 17
      ? AssetManager.pickVariantSrc(['season_win_or_go_home', 'season_stretch_race', 'event_tunnel_walk'], [AssetManager.getStadiumArtKey(uTeam, weather)])
      : (wkOpen >= 15
        ? AssetManager.pickVariantSrc(['season_stretch_race', 'season_win_or_go_home', 'event_primetime'], [AssetManager.getStadiumArtKey(uTeam, weather)])
        : (isPrimeNight
          ? AssetManager.pickVariantSrc(['event_primetime', 'event_tunnel_walk', AssetManager.getStadiumArtKey(uTeam, weather)], ['event_tunnel_walk', AssetManager.getStadiumArtKey(uTeam, weather)])
          : AssetManager.pickVariantSrc(['event_tunnel_walk', AssetManager.getStadiumArtKey(uTeam, weather)], [AssetManager.getStadiumArtKey(uTeam, weather)]))));
  const uMomVal = (match.momentum && match.momentum.user) || 0;
  const oMomVal = (match.momentum && match.momentum.opp) || 0;
  const uRecent = `${uRec.w}勝${uRec.l}敗${uRec.t?uRec.t+'分':''} (得点${uRec.pf||0} / 失点${uRec.pa||0})`;
  const oRecent = `${oRec.w}勝${oRec.l}敗${oRec.t?oRec.t+'分':''} (得点${oRec.pf||0} / 失点${oRec.pa||0})`;
  const uQb = getPosPlayer(uTeam, 'QB'), oQb = getPosPlayer(oTeam, 'QB');
  const uDefStar = [...uTeam.roster].filter(p => ['DL','LB','CB','S'].includes(p.pos)).sort((a,b)=>b.ovr-a.ovr)[0] || uStar;
  const oDefStar = [...oTeam.roster].filter(p => ['DL','LB','CB','S'].includes(p.pos)).sort((a,b)=>b.ovr-a.ovr)[0] || oStar;

  setTimeout(() => { SoundEngine.playTackleHit(true); SoundEngine.playCrowdRoar('bigplay'); }, 360);

  const poOpen = getPlayoffRoundMeta(seasonCtx);
  const poOpenBanner = poOpen.isPlayoff
    ? `<div class="po-opening-banner"><div style="font-size:0.95rem;font-weight:900;color:#fde047;letter-spacing:1px;">${poOpen.badge} • ${poOpen.title}</div><div style="font-size:0.74rem;color:#e2e8f0;font-weight:800;">${poOpen.subtitle}</div></div>`
    : '';
  body.innerHTML = `
    ${pgStSrc ? `<div class="art-banner-box" style="height:94px;"><img src="${pgStSrc}" alt="Stadium"><div class="art-banner-cap">${poOpen.isPlayoff ? `🏆 ${poOpen.title} — ` : '🏟️ '}${uTeam.stadium} • ${weather.label}</div></div>` : ''}
    ${poOpenBanner}
    <div style="font-size:0.80rem;font-weight:900;color:${poOpen.isPlayoff ? '#fde047' : 'var(--cyan)'};letter-spacing:1.2px;">${poOpen.isPlayoff ? '🏆 POSTSEASON SHOWDOWN — WIN OR GO HOME' : '🎬 KICKOFF OPENING — HELMET CLASH'}</div>
    <div style="font-size:0.95rem;font-weight:900;color:#fff;margin-top:2px;">${uTeam.flag||''} ${uTeam.city} ${uTeam.name} vs ${oTeam.flag||''} ${oTeam.city} ${oTeam.name}</div>
    ${spotNote}${match.attendance ? `<div class="small-hint" style="color:#fde047;margin:3px 0;">👥 観客動員: <b>${match.attendance.count.toLocaleString()}人</b> (収容率 ${match.attendance.pct}%${match.attendance.sellout ? " 🔥満員御礼" : ""})</div>` : ""}
    <div class="pg-vs-row" style="overflow:hidden;position:relative;">
      <div class="pg-team-col">
        <div class="pg-helm-left">${createHelmetSVG(uTeam, 54, 'right')}</div>
        <b style="font-size:0.94rem;">${uTeam.abbr}</b>
        <span class="small-hint">総合 ${renderRankBadge(uOvr)}</span>
      </div>
      <div style="display:flex;flex-direction:column;align-items:center;gap:2px;">
        <div class="pg-clash-spark" style="font-size:1.35rem;">💥</div>
        <div style="font-size:0.95rem;font-weight:900;color:var(--gold);">VS</div>
      </div>
      <div class="pg-team-col">
        <div class="pg-helm-right">${createHelmetSVG(oTeam, 54, 'left')}</div>
        <b style="font-size:0.94rem;">${oTeam.abbr}</b>
        <span class="small-hint">総合 ${renderRankBadge(oOvr)}</span>
      </div>
    </div>

    <div style="background:#0a1120;border:1px solid #243654;border-radius:8px;padding:6px 8px;margin-bottom:7px;">
      <div style="font-size:0.80rem;font-weight:900;color:var(--gold);margin-bottom:3px;">📈 直近データ ＆ モメンタム</div>
      <div style="display:flex;justify-content:space-between;font-size:0.77rem;color:#e2e8f0;margin-bottom:3px;">
        <span>${uTeam.abbr}: ${uRecent}</span>
        <span>${oTeam.abbr}: ${oRecent}</span>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;font-size:0.78rem;">
        <div>${renderMomentumGaugeHTML(uMomVal, uTeam.abbr)}</div>
        <span style="color:var(--muted);">勢い</span>
        <div>${renderMomentumGaugeHTML(oMomVal, oTeam.abbr)}</div>
      </div>
    </div>

    <div style="background:#0a1120;border:1px solid #243654;border-radius:8px;padding:6px 8px;margin-bottom:7px;">
      <div style="font-size:0.80rem;font-weight:800;color:var(--gold);margin-bottom:3px;">📊 チーム戦力比較グラフ</div>
      ${mkBar('総合 OVR', uOvr, oOvr)}
      ${mkBar('パス攻撃', uR.passOff, oR.passOff)}
      ${mkBar('ラン攻撃', uR.runOff, oR.runOff)}
      ${mkBar('守備総合', Math.round((uR.passCov+uR.runDef)/2), Math.round((oR.passCov+oR.runDef)/2))}
    </div>

    <div style="background:#0a1120;border:1px solid #243654;border-radius:8px;padding:6px 8px;margin-bottom:9px;text-align:left;">
      <div style="font-size:0.80rem;font-weight:800;color:var(--cyan);margin-bottom:3px;text-align:center;">🌟 注目選手マッチアップ</div>
      <div class="small-hint" style="color:#fde047;">• [${uTeam.abbr}] #${uQb.num} ${uQb.name}(QB/${valToRank(uQb.ovr)}) / #${uDefStar.num} ${uDefStar.name}(${uDefStar.pos}/${valToRank(uDefStar.ovr)})</div>
      <div class="small-hint" style="color:#7dd3fc;">• [${oTeam.abbr}] #${oQb.num} ${oQb.name}(QB/${valToRank(oQb.ovr)}) / #${oDefStar.num} ${oDefStar.name}(${oDefStar.pos}/${valToRank(oDefStar.ovr)})</div>
    </div>

    <div class="row-flex">
      <button class="btn btn-gold" id="pg-to-coin" style="flex:1.6;">🪙 コイントスへ進む</button>
      <button class="btn" id="pg-skip-all" style="flex:0.8;">即キックオフ</button>
    </div>
  `;
  ov.classList.add('open');

  body.querySelector('#pg-to-coin').onclick = () => openCoinTossModal();
  body.querySelector('#pg-skip-all').onclick = () => {
    match.secondHalfReceiver = 'opp';
    ov.classList.remove('open');
    executeKickoffPlay('deep', 'user');
  };
}

function openCoinTossModal() {
  const ov = document.getElementById('pregame-overlay');
  const body = document.getElementById('pregame-body');
  const ctArt = AssetManager.getSrc('event_cointoss');
  body.innerHTML = `
    ${ctArt ? `<div class="art-banner-box" style="height:112px;"><img src="${ctArt}" alt="Coin Toss"><div class="art-banner-cap">🪙 50YD コイントス・セレモニー</div></div>` : ''}
    <div style="font-size:0.88rem;font-weight:900;color:var(--gold);">🪙 COIN TOSS — コイントス</div>
    <div class="coin-disc" id="ct-disc">HEADS</div>
    <div class="small-hint" id="ct-msg" style="margin-bottom:10px;">表（HEADS）か 裏（TAILS）を選んでください</div>
    <div class="row-flex" id="ct-btns">
      <button class="btn btn-gold" data-call="HEADS" style="flex:1;">🪙 表 (HEADS)</button>
      <button class="btn btn-blue" data-call="TAILS" style="flex:1;">🪙 裏 (TAILS)</button>
    </div>
  `;
  ov.classList.add('open');

  body.querySelectorAll('[data-call]').forEach(btn => {
    btn.onclick = () => {
      const call = btn.dataset.call;
      const disc = body.querySelector('#ct-disc');
      const msg = body.querySelector('#ct-msg');
      const btns = body.querySelector('#ct-btns');
      btns.innerHTML = '';
      disc.classList.add('flipping');
      SoundEngine.playWhistle('snap');
      setTimeout(() => {
        disc.classList.remove('flipping');
        const res = Math.random() < 0.5 ? 'HEADS' : 'TAILS';
        disc.textContent = res;
        if (call === res) {
          msg.innerHTML = `<b style="color:#4ade80;">🎉 コイントス勝利！ (${res})</b><br>先攻（レシーブ）か 後攻（キック）を選択してください`;
          btns.innerHTML = `
            <button class="btn btn-green" id="ct-recv" style="flex:1;">🏈 レシーブ (先攻)</button>
            <button class="btn btn-gold" id="ct-kick" style="flex:1;">🦵 キック (後攻)</button>
          `;
          btns.querySelector('#ct-recv').onclick = () => {
            match.secondHalfReceiver = 'opp';
            ov.classList.remove('open');
            openKickoffChoiceModal('opp', '試合開始キックオフ（自軍リターン）');
          };
          btns.querySelector('#ct-kick').onclick = () => {
            match.secondHalfReceiver = 'user';
            ov.classList.remove('open');
            openKickoffChoiceModal('user', '試合開始キックオフ（自軍キック）');
          };
        } else {
          msg.innerHTML = `<b style="color:#f87171;">コイントス敗北 (${res})</b><br>相手チームは「レシーブ（先攻）」を選択しました。`;
          match.secondHalfReceiver = 'user';
          btns.innerHTML = `<button class="btn btn-gold" id="ct-go-ko" style="width:100%;">🦵 キックオフ戦術を選ぶ</button>`;
          btns.querySelector('#ct-go-ko').onclick = () => {
            ov.classList.remove('open');
            openKickoffChoiceModal('user', '試合開始キックオフ（自軍キック）');
          };
        }
      }, 850);
    };
  });
}

// キッキング＆本格リターン視覚演出エンジン（弾道アーク・ゴールポスト通過・ウェッジ突破リターン攻防・余韻ホールド）
function playKickingVisualAnim(opts, onComplete) {
  if (animId) { cancelAnimationFrame(animId); animId = null; }
  isSimulating = true;
  playFinished = false;
  effects = []; turfBits = []; floatTag = null;

  const mid = FIELD_W / 2, ly = LOS_SCREEN_Y;
  const origLosYard = typeof match.losYard === 'number' ? match.losYard : 35;
  const origPossession = match.possession;
  // v71: キックオフ／セーフティキック等で蹴る側(offense)と受ける側(defense)のユニフォームを100%一致させる
  if (opts.kickingSide === 'user' || opts.kickingSide === 'opp') {
    match.possession = opts.kickingSide;
  }
  const isKo = opts.kind === 'kickoff';
  const isFg = opts.kind === 'fg';
  const isPunt = opts.kind === 'punt';
  // v62/v71: PAT時は85、通常キックオフ時は35、セーフティキック時はoverrideLosYard(20)を描画基準LOSに設定
  const activeKickLos = (typeof opts.overrideLosYard === 'number')
    ? opts.overrideLosYard
    : (isKo ? 35 : origLosYard);
  match.losYard = activeKickLos;

  const kickOffY = isKo ? (ly + 0.4) : (isPunt ? (ly + 13.5) : (ly + 7.2));
  const kP = opts.kickerRef || { num: 3, stats: { pwr: 78, tha: 78 } };
  const rP = opts.returnerRef || { num: 84, stats: { spd: 82, agi: 82, cth: 78 } };
  const lsP = opts.snapperRef || { num: 48, stats: { tha: 76, blk: 74 } };

  // 実際のキック飛距離（1YD = 1ワールド単位）とフィールド上のヤードラインを完全同期
  const distYd = Math.max(10, Math.min(78, Math.round(opts.distYd || 45)));
  const startKickFieldYd = activeKickLos;
  const targetFieldYd = isFg ? 110 : (startKickFieldYd + distYd);
  const totalFlightYds = isFg ? Math.max(17, 110 - activeKickLos) : distYd;
  const maxFlightScrollYds = isFg
    ? Math.max(0, totalFlightYds - 26)
    : Math.max(0, totalFlightYds - 22);

  const driftX = opts.driftX || 0;
  const missX = opts.missOffsetX || 0;
  const aimOffsetX = opts.aimOffsetX || 0;
  const rawLandX = mid + aimOffsetX + driftX + missX;
  const landX = Math.min(FIELD_W - 2.0, Math.max(2.0, rawLandX));
  const finalLandScreenY = isFg
    ? Math.max(SCENERY_H_YD + 1.5, ly - (totalFlightYds - maxFlightScrollYds))
    : Math.max(SCENERY_H_YD + 4.2, ly - (totalFlightYds - maxFlightScrollYds));

  if (isKo) {
    offense = [
      { id:'K',   num:kP.num, role:'QB', x:mid,          y:kickOffY+2.2, startX:mid,          startY:kickOffY+2.2, vx:0, vy:0, speed:6.5, stats:kP.stats, trail:[] },
      { id:'WR1', num:81,     role:'WR', x:5.5,          y:kickOffY,     startX:5.5,          startY:kickOffY,     vx:0, vy:0, speed:8.4, trail:[] },
      { id:'WR2', num:88,     role:'WR', x:FIELD_W-5.5,  y:kickOffY,     startX:FIELD_W-5.5,  startY:kickOffY,     vx:0, vy:0, speed:8.4, trail:[] },
      { id:'WR3', num:14,     role:'WR', x:12.5,         y:kickOffY,     startX:12.5,         startY:kickOffY,     vx:0, vy:0, speed:8.2, trail:[] },
      { id:'TE',  num:85,     role:'TE', x:FIELD_W-12.5, y:kickOffY,     startX:FIELD_W-12.5, startY:kickOffY,     vx:0, vy:0, speed:7.8, trail:[] },
      { id:'RB',  num:24,     role:'RB', x:19.5,         y:kickOffY,     startX:19.5,         startY:kickOffY,     vx:0, vy:0, speed:8.1, trail:[] },
      { id:'LT',  num:71,     role:'OL', x:mid-3.2,      y:kickOffY,     startX:mid-3.2,      startY:kickOffY,     vx:0, vy:0, speed:7.1, trail:[] },
      { id:'C',   num:55,     role:'OL', x:mid+3.2,      y:kickOffY,     startX:mid+3.2,      startY:kickOffY,     vx:0, vy:0, speed:7.1, trail:[] },
      { id:'RT',  num:74,     role:'OL', x:FIELD_W-19.5, y:kickOffY,     startX:FIELD_W-19.5, startY:kickOffY,     vx:0, vy:0, speed:7.5, trail:[] }
    ];
  } else if (isPunt) {
    // v72: パント専用陣形（ホルダー廃止・パンター単独13.5YD後方・アップバック護衛2名・両翼高速ガンナー）
    offense = [
      { id:'P',   num:kP.num, role:'QB', x:mid,          y:kickOffY,     startX:mid,          startY:kickOffY,     vx:0, vy:0, speed:6.2, stats:kP.stats, trail:[] },
      { id:'C',   num:(lsP ? lsP.num : 48), role:'OL', x:mid, y:ly+0.9,  startX:mid,          startY:ly+0.9,       vx:0, vy:0, speed:4.8, trail:[] },
      { id:'LG',  num:64,     role:'OL', x:mid-2.2,      y:ly+1.0,       startX:mid-2.2,      startY:ly+1.0,       vx:0, vy:0, speed:5.2, trail:[] },
      { id:'RG',  num:67,     role:'OL', x:mid+2.2,      y:ly+1.0,       startX:mid+2.2,      startY:ly+1.0,       vx:0, vy:0, speed:5.2, trail:[] },
      { id:'LT',  num:71,     role:'OL', x:mid-4.4,      y:ly+1.2,       startX:mid-4.4,      startY:ly+1.2,       vx:0, vy:0, speed:5.6, trail:[] },
      { id:'RT',  num:74,     role:'OL', x:mid+4.4,      y:ly+1.2,       startX:mid+4.4,      startY:ly+1.2,       vx:0, vy:0, speed:5.6, trail:[] },
      { id:'UP1', num:44,     role:'RB', x:mid-2.6,      y:ly+5.4,       startX:mid-2.6,      startY:ly+5.4,       vx:0, vy:0, speed:7.5, trail:[] },
      { id:'UP2', num:85,     role:'TE', x:mid+2.6,      y:ly+5.4,       startX:mid+2.6,      startY:ly+5.4,       vx:0, vy:0, speed:7.4, trail:[] },
      { id:'WR1', num:81,     role:'WR', x:4.2,          y:ly+1.0,       startX:4.2,          startY:ly+1.0,       vx:0, vy:0, speed:9.0, trail:[] },
      { id:'WR2', num:88,     role:'WR', x:FIELD_W-4.2,  y:ly+1.0,       startX:FIELD_W-4.2,  startY:ly+1.0,       vx:0, vy:0, speed:9.0, trail:[] }
    ];
  } else {
    // フィールドゴール / PAT 専用陣形（ホルダーHLD付き・LOS後方7.2YD）
    offense = [
      { id:'K',   num:kP.num, role:'QB', x:mid-1.2,      y:kickOffY+1.6, startX:mid-1.2,      startY:kickOffY+1.6, vx:0, vy:0, speed:5.8, stats:kP.stats, trail:[] },
      { id:'HLD', num:12,     role:'QB', x:mid+0.2,      y:kickOffY,     startX:mid+0.2,      startY:kickOffY,     vx:0, vy:0, speed:5.0, trail:[] },
      { id:'C',   num:(lsP ? lsP.num : 48), role:'OL', x:mid, y:ly+0.9,  startX:mid,          startY:ly+0.9,       vx:0, vy:0, speed:4.2, trail:[] },
      { id:'LT',  num:64,     role:'OL', x:mid-2.4,      y:ly+1.0,       startX:mid-2.4,      startY:ly+1.0,       vx:0, vy:0, speed:4.5, trail:[] },
      { id:'RT',  num:67,     role:'OL', x:mid+2.4,      y:ly+1.0,       startX:mid+2.4,      startY:ly+1.0,       vx:0, vy:0, speed:4.5, trail:[] },
      { id:'TE',  num:85,     role:'TE', x:mid-4.8,      y:ly+1.2,       startX:mid-4.8,      startY:ly+1.2,       vx:0, vy:0, speed:5.4, trail:[] },
      { id:'RB',  num:28,     role:'RB', x:mid+4.8,      y:ly+1.2,       startX:mid+4.8,      startY:ly+1.2,       vx:0, vy:0, speed:6.2, trail:[] },
      { id:'WR1', num:81,     role:'WR', x:5.5,          y:ly+1.0,       startX:5.5,          startY:ly+1.0,       vx:0, vy:0, speed:8.4, trail:[] },
      { id:'WR2', num:88,     role:'WR', x:FIELD_W-5.5,  y:ly+1.0,       startX:FIELD_W-5.5,  startY:ly+1.0,       vx:0, vy:0, speed:8.4, trail:[] }
    ];
  }

  const retSpdStat = (rP.stats && rP.stats.spd) || 80;
  const retRealSpd = 7.4 + (retSpdStat / 100) * 2.1;
  const retInitX = mid + (isKo ? 0 : (Math.random() - 0.5) * 3.0);
  const retInitOffsetY = isKo ? -5.0 : (opts.subType === 'onside' ? -14.0 : -4.2);
  const retInitY = Math.max(SCENERY_H_YD + 3.5, Math.min(ly - 8.0, finalLandScreenY + retInitOffsetY));
  const wedgeY1 = Math.min(ly - 4.5, finalLandScreenY + 7.0);
  const wedgeY2 = Math.min(ly - 1.8, finalLandScreenY + 12.0);

  defense = isFg ? [
    { id:'RET', num:rP.num, role:'DB', x:mid,          y:Math.max(SCENERY_H_YD + 4.5, finalLandScreenY - 1.2), vx:0, vy:0, speed:8.3, stats:rP.stats, trail:[] },
    { id:'DL1', num:92,     role:'DL', x:mid-3.4,      y:ly-0.9, vx:0, vy:0, speed:5.6, trail:[] },
    { id:'DT1', num:95,     role:'DL', x:mid-1.1,      y:ly-0.9, vx:0, vy:0, speed:5.4, trail:[] },
    { id:'DT2', num:99,     role:'DL', x:mid+1.1,      y:ly-0.9, vx:0, vy:0, speed:5.4, trail:[] },
    { id:'DE2', num:97,     role:'DL', x:mid+3.4,      y:ly-0.9, vx:0, vy:0, speed:5.6, trail:[] },
    { id:'MLB', num:54,     role:'LB', x:mid-5.2,      y:ly-1.4, vx:0, vy:0, speed:6.8, trail:[] },
    { id:'OLB', num:58,     role:'LB', x:mid+5.2,      y:ly-1.4, vx:0, vy:0, speed:6.8, trail:[] },
    { id:'CB1', num:21,     role:'DB', x:6.5,          y:ly-2.5, vx:0, vy:0, speed:7.8, trail:[] },
    { id:'CB2', num:24,     role:'DB', x:FIELD_W-6.5,  y:ly-2.5, vx:0, vy:0, speed:7.8, trail:[] }
  ] : [
    { id:'RET', num:rP.num, role:'DB', x:retInitX,     y:retInitY, vx:0, vy:0, speed:retRealSpd, stats:rP.stats, trail:[] },
    { id:'BL1', num:54,     role:'LB', x:mid-4.2,      y:wedgeY1, vx:0, vy:0, speed:6.8, trail:[] },
    { id:'BL2', num:58,     role:'LB', x:mid+4.2,      y:wedgeY1, vx:0, vy:0, speed:6.8, trail:[] },
    { id:'BL3', num:21,     role:'DB', x:mid-11.0,     y:wedgeY1+1.5, vx:0, vy:0, speed:7.4, trail:[] },
    { id:'BL4', num:24,     role:'DB', x:mid+11.0,     y:wedgeY1+1.5, vx:0, vy:0, speed:7.4, trail:[] },
    { id:'BL5', num:92,     role:'DL', x:mid-3.0,      y:wedgeY2, vx:0, vy:0, speed:6.2, trail:[] },
    { id:'BL6', num:95,     role:'DL', x:mid+3.0,      y:wedgeY2, vx:0, vy:0, speed:6.2, trail:[] },
    { id:'BL7', num:33,     role:'S',  x:mid-8.5,      y:wedgeY2+1.2, vx:0, vy:0, speed:7.2, trail:[] },
    { id:'BL8', num:29,     role:'S',  x:mid+8.5,      y:wedgeY2+1.2, vx:0, vy:0, speed:7.2, trail:[] }
  ];

  const hasSnap = (isFg || isPunt);
  ball = {
    x: mid,
    y: hasSnap ? (ly + 0.9) : kickOffY,
    z: 0.2, holder: null, inAir: true,
    targetX: landX, targetY: finalLandScreenY,
    angle: 0, spin: 0, trail: []
  };

  const snapFlightDur = isFg ? 0.50 : (isPunt ? 0.75 : 0.0);
  const snapDur = isFg ? 1.25 : (isPunt ? 2.00 : 0.45);
  const kickFlightDur = isFg
    ? Number(Math.max(1.45, Math.min(2.55, 1.45 + ((distYd - 25) / 35) * 1.05)).toFixed(2))
    : (isPunt
      ? Number(Math.max(3.60, Math.min(4.85, 3.80 + ((distYd - 34) / 26) * 0.85)).toFixed(2))
      : (opts.subType === 'onside' ? 1.15 : (opts.subType === 'squib' ? 1.35 : Number(Math.max(2.90, Math.min(3.85, 2.95 + ((distYd - 45) / 25) * 0.80)).toFixed(2)))));
  const holdDur = match.autoMode ? 0.28 : (isFg ? 0.40 : 0.52);
  const catchSpotBase = typeof opts.catchSpot === 'number' ? opts.catchSpot : Math.max(1, 100 - targetFieldYd);
  const guideRetYd = typeof opts.returnYd === 'number' ? opts.returnYd : (isKo ? 24 : 10);
  const retStrat = opts.returnStrategy || 'normal';
  const retBonusSpd = (['sideline','sideline_left','sideline_right','reverse','trick','decoy','lateral','counter'].includes(retStrat)) ? 1.06 : 1.0;

  offense.forEach(o => {
    o.stunTimer = 0; o.diveTimer = 0; o.diveCd = 0; o.diveDx = 0; o.diveDy = 0;
    o.engaged = false; o.downed = false; o.fallProg = 0; o.fallDir = -1;
    if (!o.stats) o.stats = { spd: 76, acc: 76, agi: 74, pwr: 74, tak: 75 };
  });
  defense.forEach(d => {
    d.stunTimer = 0; d.diveTimer = 0; d.diveCd = 0; d.engaged = false;
    d.downed = false; d.fallProg = 0; d.fallDir = 1;
    if (!d.stats) d.stats = { spd: 78, acc: 78, agi: 78, pwr: 74, blk: 74, cth: 76 };
  });

  let el = 0, kickScrollAcc = 0, flightLanded = false, bounceActive = false, bounceEl = 0, bounceDur = 0.72, bounceVx = 0, bounceVy = 0;
  let retEl = 0, retScrollYds = 0, retCatchY = finalLandScreenY, retBroken = 0;
  let activeCarrier = defense[0];
  let reverseDone = false;
  let decoyTriggered = false;
  let lateralCount = 0;
  let lateralAir = null; // { sx, sy, tx, ty, el, dur, targetObj, isFumble }
  let activeHasReturn = !!opts.hasReturn;
  let retResolved = !activeHasReturn;
  let holdEl = 0;
  let physOutcome = {
    returnYd: opts.returnYd || 0,
    startYd: Math.min(99, Math.max(1, catchSpotBase + (opts.returnYd || 0))),
    isTD: !!opts.isReturnTD, isOob: false, isMuffed: !!opts.isMuffed, isFumble: false,
    bounced: false, isTouchback: !!opts.isTouchback, catchGap: 0, brokenTackles: 0,
    trickExecuted: null
  };
  let kickSoundPlayed = false, catchSoundPlayed = false, blockClashPlayed = false, finishSoundPlayed = false;
  let prevTs = performance.now();

  const stepKick = (now) => {
    const rawDt = Math.min(0.05, (now - prevTs) / 1000);
    prevTs = now;
    const playSpd = match.autoMode ? 1.95 : SPEED_STEPS[speedIdx];
    const dt = rawDt * playSpd;
    el += dt;
    ambientTime += dt;

    const kObj = offense[0];
    const retObj = defense[0];
    const tFlightEnd = snapDur + kickFlightDur;

    if (el <= snapDur) {
      const pOp = Math.min(1, el / Math.max(0.01, snapDur));
      if (hasSnap) {
        if (el <= snapFlightDur) {
          const pSnap = el / Math.max(0.01, snapFlightDur);
          ball.x = mid;
          ball.y = (ly + 0.9) + (kickOffY - (ly + 0.9)) * pSnap;
          ball.z = Math.sin(pSnap * Math.PI) * 0.95;
        } else {
          ball.x = mid; ball.y = kickOffY; ball.z = isFg ? 0.05 : 0.75;
        }
        if (isFg) {
          defense.forEach((d, idx) => { if (idx >= 1 && idx <= 6) { d.y += dt * 1.9; d.vy = 1.9; d.engaged = true; } });
        }
        const pApproach = Math.max(0, (el - snapFlightDur * 0.65) / Math.max(0.01, snapDur - snapFlightDur * 0.65));
        if (isPunt) {
          kObj.x = mid;
          kObj.y = kickOffY - Math.min(1, pApproach) * 1.6;
          kObj.vy = pApproach > 0 ? -2.2 : 0;
          offense.forEach(o => { if (o.id === 'WR1' || o.id === 'WR2') { o.y -= dt * 4.2; o.vy = -4.2; } });
        } else {
          kObj.x = (mid - 1.2) + Math.min(1, pApproach) * 1.2;
          kObj.y = (kickOffY + 1.8) - Math.min(1, pApproach) * 1.8;
          kObj.vy = pApproach > 0 ? -2.4 : 0;
        }
      } else {
        offense.forEach((o, idx) => { if (idx >= 1) { o.y -= dt * 3.0; o.vy = -3.0; } });
        kObj.x = mid; kObj.y = (kickOffY + 1.8) - pOp * 1.8; kObj.vy = -3.8;
      }
    } else if (el <= tFlightEnd) {
      if (!kickSoundPlayed) {
        kickSoundPlayed = true;
        SoundEngine.playSnapSound();
        effects.push({ x: mid, y: kickOffY, el: 0, dur: 0.50, col: 'rgba(250,204,21,A)' });
        if (isFg && defense[1]) defense[1].jumpTimer = 0.42;
        if (isFg && defense[4]) defense[4].jumpTimer = 0.42;
      }
      const p = Math.min(1, (el - snapDur) / Math.max(0.01, kickFlightDur));
      kObj.vy = 0;

      const desiredScroll = maxFlightScrollYds * p;
      const dScroll = desiredScroll - kickScrollAcc;
      if (Math.abs(dScroll) > 0.001) {
        kickScrollAcc = desiredScroll;
        match.losYard = Math.min(100, activeKickLos + Math.round(kickScrollAcc));
        offense.forEach(o => { o.y = Math.min(VISIBLE_H + 14, o.y + dScroll); });
        effects.forEach(ef => ef.y += dScroll);
      }

      const curKickOriginY = kickOffY + kickScrollAcc;
      const curTargetY = (ly - totalFlightYds) + kickScrollAcc;
      const arcPeak = opts.subType === 'squib' ? 1.6 : (opts.subType === 'onside' ? 2.4 : (isPunt ? Math.min(13.5, 7.5 + distYd * 0.11) : (isFg ? Math.min(9.5, 4.5 + distYd * 0.08) : Math.min(10.5, 5.2 + distYd * 0.07))));
      const curveMidX = mid + aimOffsetX * 0.5 + driftX * 0.35;
      ball.x = (1 - p) * (1 - p) * mid + 2 * (1 - p) * p * curveMidX + p * p * landX;
      ball.y = curKickOriginY + (curTargetY - curKickOriginY) * p;
      ball.z = isFg ? (Math.sin(p * Math.PI) * arcPeak + p * (opts.shortMiss ? 0.6 : 3.4)) : Math.sin(p * Math.PI) * arcPeak;
      ball.targetX = landX; ball.targetY = curTargetY;
      ball.spin += dt * 24;
      ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
      if (ball.trail.length > 22) ball.trail.shift();

      if (!isFg) {
        const shouldChase = !opts.forceNoCatch && !opts.isTouchback && retStrat !== 'block';
        if (shouldChase) {
          const chaseTx = Math.max(1.6, Math.min(FIELD_W - 1.6, landX));
          const chaseTy = Math.max(SCENERY_H_YD + 2.0, Math.min(VISIBLE_H - 3.0, curTargetY));
          steerPlayerWithInertia(retObj, chaseTx, chaseTy, retObj.speed * 1.05, dt, { accelMul: 1.35, arriveSlow: true });
        } else {
          steerPlayerWithInertia(retObj, retObj.x, Math.max(SCENERY_H_YD + 3.0, retObj.y), 0, dt);
        }
        offense.forEach((o, i) => {
          if ((isKo && i >= 1) || (!isKo && i >= 5)) {
            const covTx = o.x + (landX - o.x) * 0.25;
            const covTy = Math.max(curTargetY + 4.8, o.y - 12);
            steerPlayerWithInertia(o, covTx, covTy, (o.speed || 7.8) * 1.04, dt, { accelMul: 1.15 });
          }
        });
        defense.forEach((d, i) => {
          if (i >= 1) {
            const targetWedgeY = Math.min(VISIBLE_H - 3.5, Math.max(SCENERY_H_YD + 5.0, curTargetY + (i <= 4 ? 5.5 : 10.5)));
            const targetWedgeX = Math.max(2.5, Math.min(FIELD_W - 2.5, landX + (i % 2 === 0 ? 1 : -1) * (2.5 + i * 1.2)));
            steerPlayerWithInertia(d, targetWedgeX, targetWedgeY, (d.speed || 6.8) * 0.88, dt);
          }
        });
      }
      camera.targetCx = FIELD_W * 0.5 + (ball.x - FIELD_W * 0.5) * 0.42;
      camera.targetCy = Math.max(SCENERY_H_YD + 10, ball.y + 6);
    } else if (!flightLanded) {
      flightLanded = true;
      ball.inAir = false;
      ball.z = 0.25;
      const catchGap = isFg ? 0 : Math.hypot(retObj.x - ball.x, retObj.y - ball.y);
      physOutcome.catchGap = Number(catchGap.toFixed(2));

      if (isFg) {
        activeHasReturn = false; retResolved = true;
      } else if (opts.isTouchback || opts.forceNoCatch || retStrat === 'block' || (!opts.hasReturn && catchGap > 2.8)) {
        activeHasReturn = false; retResolved = true;
        bounceActive = true; bounceEl = 0; bounceDur = opts.isTouchback ? 0.55 : 0.78;
        bounceVx = (driftX * 0.15) + (Math.random() - 0.5) * 1.6;
        bounceVy = opts.isTouchback ? -3.2 : (opts.puntMode === 'coffin' ? -0.9 : -2.2);
        physOutcome.bounced = true;
        SoundEngine.playSnapSound();
        spawnEffect(ball.x, ball.y, 'rgba(56,189,248,A)', false);
      } else if (opts.isMuffed || (catchGap > 2.25 && Math.random() < Math.min(0.28, (catchGap - 1.8) * 0.08))) {
        activeHasReturn = false; retResolved = true;
        bounceActive = true; bounceEl = 0; bounceDur = 0.65;
        bounceVx = (Math.random() < 0.5 ? -3.4 : 3.4); bounceVy = 2.4;
        physOutcome.isMuffed = true; physOutcome.bounced = true;
        retObj.jumpTimer = 0.26;
        SoundEngine.playTackleHit(false);
        spawnEffect(ball.x, ball.y, 'rgba(239,68,68,A)', true);
      } else if (!opts.hasReturn) {
        ball.holder = retObj; retObj.x = ball.x; retObj.y = ball.y; retObj.jumpTimer = 0.22;
        retResolved = true;
        SoundEngine.playSnapSound();
        spawnEffect(ball.x, ball.y, 'rgba(56,189,248,A)', false);
      } else if (catchGap > 4.2 && !opts.isReturnTD) {
        activeHasReturn = false; retResolved = true;
        bounceActive = true; bounceEl = 0; bounceDur = 0.75;
        bounceVx = (Math.random() - 0.5) * 1.8; bounceVy = -2.0;
        physOutcome.bounced = true; physOutcome.returnYd = 0;
        physOutcome.startYd = Math.max(1, Math.min(99, catchSpotBase));
        SoundEngine.playSnapSound();
        spawnEffect(ball.x, ball.y, 'rgba(56,189,248,A)', false);
      }
    } else if (bounceActive) {
      bounceEl += dt;
      const bp = Math.min(1, bounceEl / Math.max(0.01, bounceDur));
      ball.x = Math.max(1.2, Math.min(FIELD_W - 1.2, ball.x + bounceVx * (1 - bp * 0.65) * dt));
      ball.y = Math.max(SCENERY_H_YD + 1.5, Math.min(VISIBLE_H - 1.5, ball.y + bounceVy * (1 - bp * 0.65) * dt));
      ball.z = Math.abs(Math.sin(bp * Math.PI * 2.5)) * (1 - bp) * 1.45;
      ball.spin += dt * 16 * (1 - bp);
      camera.targetCx = FIELD_W * 0.5 + (ball.x - FIELD_W * 0.5) * 0.35;
      camera.targetCy = Math.max(SCENERY_H_YD + 10, ball.y + 5);
      if (bounceEl >= bounceDur) { bounceActive = false; ball.z = 0.1; }
    } else if (activeHasReturn && !retResolved) {
      if (!catchSoundPlayed) {
        catchSoundPlayed = true;
        activeCarrier = retObj;
        ball.inAir = false; ball.holder = activeCarrier;
        activeCarrier.x = ball.x; activeCarrier.y = ball.y; retCatchY = ball.y; activeCarrier.jumpTimer = 0.28;
        SoundEngine.playSnapSound();
        spawnEffect(ball.x, ball.y, 'rgba(56,189,248,A)', false);
        // クロスリバース／ラテラル／ダミー用の第2・第3リターナー（defense[1], defense[2]）を連動ポジションへ配置
        if ((retStrat === 'reverse' || retStrat === 'lateral' || retStrat === 'decoy' || retStrat === 'trick') && defense[1]) {
          const revSide = activeCarrier.x >= FIELD_W * 0.5 ? -1 : 1;
          defense[1].x = Math.max(3.5, Math.min(FIELD_W - 3.5, activeCarrier.x + revSide * 8.5));
          defense[1].y = Math.max(SCENERY_H_YD + 2.5, activeCarrier.y + 1.8);
          defense[1].speed = Math.max(defense[1].speed || 8.2, (retObj.speed || 8.6) * 1.03);
        }
        if (retStrat === 'lateral' && defense[2]) {
          const latSide2 = activeCarrier.x >= FIELD_W * 0.5 ? 1 : -1;
          defense[2].x = Math.max(3.5, Math.min(FIELD_W - 3.5, activeCarrier.x + latSide2 * 7.5));
          defense[2].y = Math.max(SCENERY_H_YD + 2.5, activeCarrier.y - 1.2);
          defense[2].speed = Math.max(defense[2].speed || 8.2, (retObj.speed || 8.6) * 1.02);
        }
        setTicker(`🏃 ${opts.returnerRole || 'KR'} #${rP.num} が捕球！リターン開始！！`,
          retStrat === 'reverse' ? '🎭 クロスリバース隊形！逆サイドから2人目が交差してくる！'
          : (retStrat === 'lateral' ? '🔥 ラテラル連鎖隊形！味方リターナーが横・後方に並走！'
          : ((retStrat === 'decoy' || retStrat === 'trick') ? '🎭 ダミーおとり展開！カバー陣を釣り出す！'
          : 'ウェッジの壁を抜け、カバーチームの包囲網を突破できるか！？')), '#4ade80');
      }
      retEl += dt;

      // 仮想スクロール（activeCarrier基準）
      if (activeCarrier.y > VISIBLE_H - 7.5 && (catchSpotBase + Math.round((activeCarrier.y - retCatchY) + retScrollYds)) < 100) {
        const shiftY = Math.max(1, Math.round(activeCarrier.y - (VISIBLE_H - 7.5)));
        retScrollYds += shiftY;
        match.losYard = Math.max(1, match.losYard - shiftY);
        offense.forEach(o => { o.y = Math.max(SCENERY_H_YD + 1.0, o.y - shiftY); if (o.trail) o.trail.forEach(pt => pt.y -= shiftY); });
        defense.forEach(d => { d.y = Math.max(SCENERY_H_YD + 1.0, d.y - shiftY); if (d.trail) d.trail.forEach(pt => pt.y -= shiftY); });
        if (lateralAir) { lateralAir.sy -= shiftY; lateralAir.ty -= shiftY; }
        effects.forEach(ef => ef.y -= shiftY);
        turfBits.forEach(tb => tb.y -= shiftY);
      }

      const curRetYd = Math.round((activeCarrier.y - retCatchY) + retScrollYds);

      // A) ラテラルパス空中飛行中の弾道描画＆捕球／ファンブル判定
      if (lateralAir) {
        lateralAir.el += dt;
        const lp = Math.min(1, lateralAir.el / Math.max(0.01, lateralAir.dur));
        const tgt = lateralAir.targetObj;
        const curTx = tgt ? tgt.x : lateralAir.tx;
        const curTy = tgt ? tgt.y : lateralAir.ty;
        ball.inAir = true;
        ball.holder = null;
        ball.x = lateralAir.sx + (curTx - lateralAir.sx) * lp;
        ball.y = lateralAir.sy + (curTy - lateralAir.sy) * lp;
        ball.z = 0.6 + Math.sin(lp * Math.PI) * 1.85;
        ball.spin += dt * 22;
        ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
        if (ball.trail.length > 18) ball.trail.shift();
        if (tgt) {
          steerPlayerWithInertia(tgt, curTx, Math.min(VISIBLE_H - 2.0, curTy + 4.0), (tgt.speed || 8.5) * 1.02, dt, { accelMul: 1.25 });
        }
        if (lp >= 1) {
          if (lateralAir.isFumble) {
            // ラテラル失敗 → ボールが芝にこぼれてファンブルロスト描画
            ball.inAir = false; ball.holder = null; ball.z = 0.15;
            lateralAir = null;
            retResolved = true;
            bounceActive = true; bounceEl = 0; bounceDur = 0.55;
            bounceVx = (Math.random() < 0.5 ? -3.0 : 3.0); bounceVy = -1.6;
            const fSpot = Math.min(98, Math.max(2, catchSpotBase + Math.max(0, curRetYd)));
            physOutcome = { ...physOutcome, returnYd: fSpot - catchSpotBase, startYd: fSpot, isTD: false, isFumble: true, trickExecuted: 'lateral_fumble' };
            SoundEngine.playTackleHit(false);
            spawnEffect(ball.x, ball.y, 'rgba(239,68,68,A)', true);
            setTicker('💥 ラテラル横パス乱れ！ボールがこぼれた！！', 'カバーチームがルーズボールを奪取！', '#ef4444');
          } else {
            // ラテラル捕球成功！ボール保持者が切り替わってさらに駆け上がる
            activeCarrier = tgt || activeCarrier;
            ball.inAir = false; ball.holder = activeCarrier; ball.z = 0.35;
            activeCarrier.jumpTimer = 0.22;
            lateralAir = null;
            physOutcome.trickExecuted = 'lateral';
            SoundEngine.playSnapSound();
            spawnEffect(activeCarrier.x, activeCarrier.y, 'rgba(250,204,21,A)', true);
            setTicker(`🔥 ラテラル成功 (#${activeCarrier.num})！さらに敵陣へ加速！！`, '見事な横パス連携でカバー網を突破！', '#facc15');
          }
        }
      } else {
        // B) クロスリバース実行：捕球後0.45s頃に逆サイドから交差する defense[1] へ実際にハンドオフ切替
        if (retStrat === 'reverse' && !reverseDone && defense[1] && retEl < 1.2) {
          const partner = defense[1];
          const pDist = Math.hypot(partner.x - activeCarrier.x, partner.y - activeCarrier.y);
          steerPlayerWithInertia(partner, activeCarrier.x, activeCarrier.y + 0.6, (partner.speed || 8.6) * 1.15, dt, { accelMul: 1.45 });
          if (retEl >= 0.38 && pDist < 2.4) {
            reverseDone = true;
            activeCarrier = partner;
            ball.holder = activeCarrier;
            physOutcome.trickExecuted = 'reverse';
            SoundEngine.playSnapSound();
            spawnEffect(activeCarrier.x, activeCarrier.y, 'rgba(250,204,21,A)', true);
            floatTag = { x: activeCarrier.x, y: activeCarrier.y - 1.2, text: '🎭 REVERSE HANDOFF!', color: '#facc15' };
            setTicker(`🎭 クロスリバース成功！ #${activeCarrier.num} が逆サイドへ爆走！！`, 'カバーチームの逆を突く華麗なハンドオフ！', '#facc15');
          }
        }

        // C) ダミー／おとり展開：defense[1] が逆サイドへ高速ダッシュしてカバー2名を釣る
        if ((retStrat === 'decoy' || retStrat === 'trick') && defense[1]) {
          if (!decoyTriggered && retEl >= 0.20) {
            decoyTriggered = true;
            physOutcome.trickExecuted = 'decoy';
            floatTag = { x: defense[1].x, y: defense[1].y - 1.0, text: '🎭 DECOY!', color: '#38bdf8' };
          }
          const decoyTx = activeCarrier.x >= FIELD_W * 0.5 ? 3.5 : (FIELD_W - 3.5);
          steerPlayerWithInertia(defense[1], decoyTx, Math.min(VISIBLE_H - 2.0, defense[1].y + 12.0), (defense[1].speed || 8.4) * 1.08, dt, { accelMul: 1.35 });
        }

        // 1) アクティブキャリアーの物理AI移動（戦略別のレーン・カットバックを正確に反映）
        let laneShift = 0;
        let nearestCovDist = 99;
        offense.forEach((cv, ci) => {
          if (ci === 0 || cv.stunTimer > 0) return;
          const distCv = Math.hypot(cv.x - activeCarrier.x, cv.y - activeCarrier.y);
          if (distCv < nearestCovDist) nearestCovDist = distCv;
          const dyAhead = cv.y - activeCarrier.y;
          if (dyAhead > 0.2 && dyAhead < 7.0 && Math.abs(cv.x - activeCarrier.x) < 3.0) {
            laneShift += (activeCarrier.x >= cv.x ? 2.2 : -2.2);
          }
        });

        let stratBiasX = 0;
        if (retStrat === 'sideline_left' || retStrat === 'wall_left') {
          stratBiasX = retEl < 1.3 ? -6.8 : -2.0;
        } else if (retStrat === 'sideline_right' || retStrat === 'wall_right' || retStrat === 'sideline' || retStrat === 'wall') {
          stratBiasX = retEl < 1.3 ? 6.8 : 2.0;
        } else if (retStrat === 'counter') {
          stratBiasX = retEl < 0.70 ? (opts.retLateral >= 0 ? 5.5 : -5.5) : (retEl < 1.55 ? (opts.retLateral >= 0 ? -7.2 : 7.2) : 0);
        } else if (retStrat === 'reverse') {
          stratBiasX = !reverseDone ? (defense[1] ? Math.sign(defense[1].x - activeCarrier.x) * 4.5 : 0) : (opts.retLateral < 0 ? -7.5 : 7.5);
        } else if (retStrat === 'decoy' || retStrat === 'trick') {
          stratBiasX = retEl < 1.2 ? (activeCarrier.x >= FIELD_W * 0.5 ? 6.5 : -6.5) : 0;
        }

        let retTx = Math.max(1.2, Math.min(FIELD_W - 1.2, activeCarrier.x + laneShift + stratBiasX));
        if (activeCarrier.x < 3.0 && laneShift >= 0 && retStrat !== 'sideline_left' && retStrat !== 'wall_left') retTx = activeCarrier.x + 2.2;
        else if (activeCarrier.x > FIELD_W - 3.0 && laneShift <= 0 && retStrat !== 'sideline_right' && retStrat !== 'wall_right') retTx = activeCarrier.x - 2.2;
        const retTy = Math.min(VISIBLE_H - 2.0, activeCarrier.y + 14.0);
        const retMaxSpd = (activeCarrier.speed || 8.6) * retBonusSpd * (opts.isReturnTD ? 1.13 : 0.99);
        steerPlayerWithInertia(activeCarrier, retTx, retTy, retMaxSpd, dt, { accelMul: 1.20, allowOob: true });
        if (activeCarrier.jumpTimer > 0) activeCarrier.jumpTimer = Math.max(0, activeCarrier.jumpTimer - dt);
        activeCarrier.trail.push({ x: activeCarrier.x, y: activeCarrier.y });
        if (activeCarrier.trail.length > 20) activeCarrier.trail.shift();
        ball.x = activeCarrier.x + 0.3; ball.y = activeCarrier.y; ball.z = 0.35;

        // ラテラルパス発動チェック（タックラー接近時、並走する味方へ実際に空中横パス！）
        if (retStrat === 'lateral' && lateralCount < 2 && retEl >= 0.45 && nearestCovDist < 3.4) {
          const nextIdx = lateralCount === 0 ? 1 : 2;
          const latTarget = defense[nextIdx];
          if (latTarget && latTarget !== activeCarrier) {
            lateralCount++;
            const willFumbleLat = !!(opts.forceLateralFumble && lateralCount === 1);
            lateralAir = {
              sx: activeCarrier.x, sy: activeCarrier.y,
              tx: latTarget.x, ty: Math.max(SCENERY_H_YD + 2.0, activeCarrier.y - 1.2),
              el: 0, dur: 0.38, targetObj: latTarget, isFumble: willFumbleLat
            };
            SoundEngine.playSnapSound();
            floatTag = { x: activeCarrier.x, y: activeCarrier.y - 1.2, text: `🔥 LATERAL #${lateralCount}!`, color: '#fb923c' };
          }
        }
      }

      // 2) ウェッジブロッカー（activeCarrier以外の defense 選手）の押し合いブロック／ラテラル並走
      defense.forEach((bl, idx) => {
        if (bl === activeCarrier) return;
        if (retStrat === 'reverse' && !reverseDone && idx === 1) return;
        if ((retStrat === 'decoy' || retStrat === 'trick') && idx === 1) return;
        if (retStrat === 'lateral' && (idx === 1 || idx === 2)) {
          const sideSignL = idx === 1 ? (activeCarrier.x >= FIELD_W * 0.5 ? -1 : 1) : (activeCarrier.x >= FIELD_W * 0.5 ? 1 : -1);
          const trailX = Math.max(2.5, Math.min(FIELD_W - 2.5, activeCarrier.x + sideSignL * 7.2));
          const trailY = Math.max(SCENERY_H_YD + 2.0, activeCarrier.y - 1.4);
          steerPlayerWithInertia(bl, trailX, trailY, (bl.speed || 8.4) * 1.04, dt, { accelMul: 1.30 });
          return;
        }
        bl.engaged = false;
        let nearCov = null, minD = 99;
        offense.forEach((cv, ci) => {
          if (ci === 0 || cv.stunTimer > 0) return;
          const dd = Math.hypot(cv.x - bl.x, cv.y - bl.y);
          if (dd < minD) { minD = dd; nearCov = cv; }
        });
        if (nearCov && minD < 12.0) {
          steerPlayerWithInertia(bl, nearCov.x, nearCov.y - 0.5, (bl.speed || 7.0) * 0.96, dt, { accelMul: 1.15 });
          if (minD < 1.95) {
            bl.engaged = true; nearCov.engaged = true;
            const wash = bl.x <= activeCarrier.x ? -1.4 : 1.4;
            nearCov.x = Math.max(1.5, Math.min(FIELD_W - 1.5, nearCov.x + wash * dt));
            if (!blockClashPlayed) {
              blockClashPlayed = true;
              SoundEngine.playLineClash(1.1);
              spawnEffect(bl.x, bl.y, 'rgba(250,204,21,A)', true);
            }
          }
        } else {
          steerPlayerWithInertia(bl, bl.x, Math.min(VISIBLE_H - 3.0, activeCarrier.y + 4.5), (bl.speed || 6.8) * 0.85, dt);
        }
      });

      // 3) カバーチーム（offense[1..]）の物理追撃（ダミー展開時は手前2名がおとりに釣られる）
      let tackledBy = null;
      offense.forEach((cv, ci) => {
        if (ci === 0) return;
        if (cv.diveCd > 0) cv.diveCd = Math.max(0, cv.diveCd - dt);
        if (cv.stunTimer > 0) {
          cv.stunTimer = Math.max(0, cv.stunTimer - dt);
          steerPlayerWithInertia(cv, cv.x, cv.y, 0, dt);
          return;
        }
        const chaseTarget = ((retStrat === 'decoy' || retStrat === 'trick') && retEl < 1.25 && (ci === 1 || ci === 2) && defense[1])
          ? defense[1]
          : activeCarrier;
        if (cv.diveTimer > 0) {
          cv.diveTimer = Math.max(0, cv.diveTimer - dt);
          const dSpd = (cv.speed || 8.0) * 1.32 * (0.55 + 0.45 * (cv.diveTimer / 0.34));
          cv.vx = cv.diveDx * dSpd; cv.vy = cv.diveDy * dSpd;
          cv.x = Math.max(0.8, Math.min(FIELD_W - 0.8, cv.x + cv.vx * dt));
          cv.y = Math.max(SCENERY_H_YD + 1.0, Math.min(VISIBLE_H - 1.0, cv.y + cv.vy * dt));
          if (cv.diveTimer <= 0) cv.stunTimer = 0.30;
        } else {
          let chaseSpd = (cv.speed || 7.8) * (cv.engaged ? 0.34 : 1.0);
          if (opts.isReturnTD) chaseSpd *= 0.72;
          else if (curRetYd < guideRetYd - 3) chaseSpd *= 0.86;
          else chaseSpd *= 1.18;
          const txC = chaseTarget.x + (chaseTarget.vx || 0) * 0.16;
          const tyC = chaseTarget.y + (chaseTarget.vy || 0) * 0.16;
          const distR = Math.hypot(chaseTarget.x - cv.x, chaseTarget.y - cv.y);
          if (!cv.engaged && !lateralAir && chaseTarget === activeCarrier && cv.diveCd <= 0 && distR > 1.5 && distR < 3.0 && Math.random() < 0.15 * (dt * 60)) {
            const ad = Math.hypot(txC - cv.x, tyC - cv.y) || 1;
            cv.diveTimer = 0.34; cv.diveCd = 1.5;
            cv.diveDx = (txC - cv.x) / ad; cv.diveDy = (tyC - cv.y) / ad;
            spawnEffect(cv.x, cv.y, 'rgba(248,113,113,A)', true);
          } else {
            steerPlayerWithInertia(cv, txC, tyC, chaseSpd, dt, { accelMul: 1.25 });
          }
        }
        cv.engaged = false;

        if (!tackledBy && !lateralAir && cv.stunTimer <= 0) {
          const reach = cv.diveTimer > 0 ? 1.65 : 1.35;
          if (Math.hypot(cv.x - activeCarrier.x, cv.y - activeCarrier.y) < reach) {
            const retEv = (((activeCarrier.stats && activeCarrier.stats.agi) || 78) * 0.55 + ((activeCarrier.stats && activeCarrier.stats.pwr) || 72) * 0.45);
            const covTk = (cv.stats && cv.stats.tak) || 75;
            let brkP = Math.max(0.06, Math.min(0.48, 0.18 + (retEv - covTk) * 0.006));
            if (curRetYd < guideRetYd - 4) brkP = Math.min(0.55, brkP + 0.18);
            if (curRetYd > guideRetYd + 4 && !opts.isReturnTD) brkP *= 0.35;
            if (opts.isReturnTD || (retBroken < 1 && Math.random() < brkP)) {
              retBroken++;
              cv.stunTimer = opts.isReturnTD ? 1.15 : 0.72; cv.diveTimer = 0;
              SoundEngine.playTackleHit(false);
              SoundEngine.playCrowdRoar('bigplay');
              spawnEffect(activeCarrier.x, activeCarrier.y, 'rgba(250,204,21,A)', true);
              setTicker(`🔥 ブレイクタックル！ #${activeCarrier.num} が振り切った！`, 'エンドゾーンへ一直線！！', '#facc15');
            } else {
              tackledBy = cv;
            }
          }
        }
      });

      if (!retResolved && !lateralAir) {
        // v71: isReturnTD時はリターナーを加速＆サイドラインOOBを回避して確実にエンドゾーン(100YD)まで完走させる
        if (opts.isReturnTD) {
          activeCarrier.y += (activeCarrier.speed || 9.0) * 0.24 * dt;
          if (activeCarrier.x < 3.2) activeCarrier.x = 3.2;
          if (activeCarrier.x > FIELD_W - 3.2) activeCarrier.x = FIELD_W - 3.2;
        }
        const liveRetYd = Math.max(-5, Math.round((activeCarrier.y - retCatchY) + retScrollYds));
        const liveSpot = catchSpotBase + liveRetYd;
        const maxRetDur = opts.isReturnTD ? 24.0 : 10.5;
        if (liveSpot >= 100) {
          retResolved = true;
          physOutcome = { ...physOutcome, returnYd: Math.max(1, 100 - catchSpotBase), startYd: 100, isTD: true, isOob: false, brokenTackles: retBroken };
        } else if (!opts.isReturnTD && (activeCarrier.x <= 1.4 || activeCarrier.x >= FIELD_W - 1.4)) {
          retResolved = true;
          const clampedSpot = Math.min(98, Math.max(1, liveSpot));
          physOutcome = { ...physOutcome, returnYd: clampedSpot - catchSpotBase, startYd: clampedSpot, isTD: false, isOob: true, brokenTackles: retBroken };
        } else if ((!opts.isReturnTD && tackledBy) || retEl >= maxRetDur) {
          retResolved = true;
          if (opts.isReturnTD) {
            physOutcome = { ...physOutcome, returnYd: Math.max(1, 100 - catchSpotBase), startYd: 100, isTD: true, isOob: false, brokenTackles: retBroken };
          } else {
            activeCarrier.downed = true; activeCarrier.fallProg = 0.85;
            if (tackledBy) { tackledBy.downed = true; tackledBy.fallProg = 0.85; }
            const clampedSpot = Math.min(98, Math.max(1, liveSpot));
            physOutcome = { ...physOutcome, returnYd: clampedSpot - catchSpotBase, startYd: clampedSpot, isTD: false, isOob: false, brokenTackles: retBroken };
          }
        }
      }
      camera.targetCx = FIELD_W * 0.5 + (activeCarrier.x - FIELD_W * 0.5) * 0.45;
      camera.targetCy = Math.max(SCENERY_H_YD + 12, activeCarrier.y + 5.5);
    } else {
      holdEl += dt;
      if (!finishSoundPlayed) {
        finishSoundPlayed = true;
        let finalTagTxt = opts.tagText || 'KICK!';
        let finalTagCol = opts.tagColor || '#38bdf8';
        if (isFg) {
          const good = opts.tagColor === '#4ade80';
          match.jumbotronFlash = { text: good ? "IT'S GOOD!!" : 'NO GOOD!', color: good ? '#4ade80' : '#f87171', until: Date.now() + 4200 };
          SoundEngine.playMelody(good ? 'bigplay' : 'lose');
          if (good) SoundEngine.playCrowdRoar('bigplay');
          spawnEffect(ball.x, ball.y, good ? 'rgba(74,222,128,A)' : 'rgba(248,113,113,A)', false);
        } else if (physOutcome.isMuffed) {
          SoundEngine.playWhistle('turnover');
          finalTagTxt = 'MUFFED! TURNOVER!';
          finalTagCol = '#ef4444';
        } else if (activeHasReturn) {
          if (physOutcome.isTD) {
            SoundEngine.playCrowdRoar('td');
            SoundEngine.playMelody('td');
            spawnEffect(retObj.x, retObj.y, 'rgba(250,204,21,A)', true);
            finalTagTxt = `${isKo ? 'KICK' : 'PUNT'} RETURN TD! (${physOutcome.returnYd}YD)`;
            finalTagCol = '#facc15';
          } else if (physOutcome.isOob) {
            SoundEngine.playWhistle('end');
            spawnEffect(retObj.x, retObj.y, 'rgba(56,189,248,A)', false);
            finalTagTxt = `${opts.returnerRole || 'RET'} ${physOutcome.returnYd >= 0 ? '+' : ''}${physOutcome.returnYd}YD OOB → 自陣${physOutcome.startYd}YD`;
            finalTagCol = '#38bdf8';
          } else {
            SoundEngine.playTackleHit(true);
            SoundEngine.playWhistle('end');
            spawnEffect(retObj.x, retObj.y, 'rgba(239,68,68,A)', true);
            finalTagTxt = `${opts.returnerRole || 'RET'} ${physOutcome.returnYd >= 0 ? '+' : ''}${physOutcome.returnYd}YD → 自陣${physOutcome.startYd}YD`;
            finalTagCol = '#4ade80';
          }
        } else {
          SoundEngine.playWhistle('end');
        }
        const tagX = activeHasReturn ? activeCarrier.x : ball.x;
        const tagY = activeHasReturn ? Math.max(SCENERY_H_YD + 5, activeCarrier.y - 1.5) : Math.max(SCENERY_H_YD + 5, ball.y - 1.5);
        floatTag = { x: tagX, y: tagY, text: finalTagTxt, color: finalTagCol };
      }
      if (!activeHasReturn && !bounceActive) ball.z = Math.max(0, ball.z - dt * 5);
    }

    camera.cx += (camera.targetCx - camera.cx) * 0.16;
    camera.cy += (camera.targetCy - camera.cy) * 0.16;
    effects.forEach(ef => ef.el += dt);
    effects = effects.filter(ef => ef.el < ef.dur);
    turfBits.forEach(tb => { tb.x += tb.vx * dt; tb.y += tb.vy * dt; tb.el += dt; });
    turfBits = turfBits.filter(tb => tb.el < tb.dur);
    renderGame();

    if (el < tFlightEnd || !flightLanded || bounceActive || (activeHasReturn && !retResolved) || holdEl < holdDur) {
      animId = requestAnimationFrame(stepKick);
    } else {
      match.losYard = origLosYard;
      match.possession = origPossession;
      isSimulating = false;
      animId = null;
      if (typeof onComplete === 'function') onComplete(physOutcome);
    }
  };

  renderGame();
  animId = requestAnimationFrame(stepKick);
}

// =========================================================================
// v71: NFL準拠 セーフティ後のフリーキック（自陣20ヤードラインから）
//      蹴る側：セーフティを取られた（2点を与えた）チーム
//      蹴り方：フリーキック・パント / プレースキック / ドロップキック
// =========================================================================
function openSafetyKickChoiceModal(kickingSide) {
  const receivingSide = kickingSide === 'user' ? 'opp' : 'user';
  const uTeam = getTeam(appState.userTeamId);
  const uP = getSpecialistPlayer(uTeam, 'P');
  const uK = getSpecialistPlayer(uTeam, 'K');
  const uKR = getSpecialistPlayer(uTeam, 'KR');

  if (match.autoMode) {
    const autoStyle = Math.random() < 0.70 ? 'punt' : 'place';
    executeSafetyKickPlay(autoStyle, receivingSide, 'normal');
    return;
  }

  if (kickingSide === 'user') {
    openSpecialTeamsOverlay({
      title: '⚠️ セーフティ・フリーキック（自陣20YDから）',
      subtitle: `NFLルール：セーフティ失点後は通常より15YD後ろの自陣20YDラインから蹴り出し`,
      statsNote: `P #${uP.num} (PWR ${valToRank(uP.stats.pwr)}) / K #${uK.num} (PWR ${valToRank(uK.stats.pwr)}・THA ${valToRank(uK.stats.tha)})`,
      cancellable: false,
      options: [
        { title: '🦵 フリーキック・パント（NFL最多・標準策）', tag: 'SAFETY PUNT (20YD)', theme: 'pb-theme-st-kick', badge: '推奨', unlocked: true,
          desc: '自陣20YDからパント形式で高く遠くへ蹴り込み、相手リターナーのビッグリターンを抑える王道策。',
          meta: `目安飛距離: ${Math.round(50 + ((uP.stats.pwr || 75) - 70) * 0.42)}YD（相手開始 自陣35〜45YD目安）`,
          onSelect: () => executeSafetyKickPlay('punt', 'opp', 'normal') },
        { title: '🏈 プレースキック（ロングディープ）', tag: 'PLACE KICK (20YD)', theme: 'pb-theme-short', badge: '飛距離重視', unlocked: true,
          desc: 'ホルダーまたはティーから力強く蹴り込む。飛距離は伸びるがリターンされやすい。',
          meta: `目安飛距離: ${Math.round(55 + ((uK.stats.pwr || 75) - 70) * 0.45)}YD`,
          onSelect: () => executeSafetyKickPlay('place', 'opp', 'normal') },
        { title: '⚡ ドロップキック（奇襲・トリッキー）', tag: 'DROP KICK (20YD)', theme: 'pb-theme-st-risk', badge: '奇襲', unlocked: true,
          desc: 'ワンバウンドさせて蹴る希少なドロップキック。不規則バウンドでリターン封じ、稀にオンサイド奪取も！',
          meta: '自軍リカバー率 約10% / 失敗時は相手好位置から攻撃',
          onSelect: () => executeSafetyKickPlay('drop', 'opp', 'normal') }
      ]
    });
  } else {
    const cpuStyle = Math.random() < 0.72 ? 'punt' : (Math.random() < 0.85 ? 'place' : 'drop');
    const styleLbl = cpuStyle === 'punt' ? 'フリーキック・パント' : (cpuStyle === 'place' ? 'プレースキック' : 'ドロップキック');
    openSpecialTeamsOverlay({
      title: '🔥 セーフティ奪取！フリーキック・リターン（相手20YDから）',
      subtitle: `相手は自陣20YDから【${styleLbl}】を選択！絶好のフィールドポジションを狙え！`,
      statsNote: `リターナー #${uKR.num} ${uKR.name} (SPD ${valToRank(uKR.stats.spd)} / AGI ${valToRank(uKR.stats.agi)})`,
      cancellable: false,
      options: [
        { title: '🏃 中央ウェッジ・リターン（標準）', tag: 'CENTER RETURN', theme: 'pb-theme-st-ret', badge: '基本', unlocked: true,
          desc: '相手20YDからの短いキックを中央突破で一気に敵陣へ押し返す！',
          meta: '平均開始位置 40〜50YD付近の好機',
          onSelect: () => executeSafetyKickPlay(cpuStyle, 'user', 'normal') },
        { title: '⬅️ 左サイドライン・リターン', tag: 'LEFT LANE', theme: 'pb-theme-short', badge: 'スピード', unlocked: true,
          desc: '左外レーンへ加速して一気に敵陣奥深くまで駆け上がる！',
          meta: 'ビッグリターン＆TD狙い',
          onSelect: () => executeSafetyKickPlay(cpuStyle, 'user', 'sideline_left') },
        { title: '➡️ 右サイドライン・リターン', tag: 'RIGHT LANE', theme: 'pb-theme-short', badge: 'スピード', unlocked: true,
          desc: '右外レーンのスペースを突いて敵陣へ切り込む！',
          meta: 'ビッグリターン＆TD狙い',
          onSelect: () => executeSafetyKickPlay(cpuStyle, 'user', 'sideline_right') },
        { title: '🛡️ セーフ・フェアキャッチ優先', tag: 'SAFE CATCH', theme: 'pb-theme-zone', badge: '安全', unlocked: true,
          desc: 'ファンブルリスクゼロで確実に捕球し、絶好のフィールド位置から攻撃開始。',
          meta: 'ファンブルリスク 0%',
          onSelect: () => executeSafetyKickPlay(cpuStyle, 'user', 'touchback') }
      ]
    });
  }
}

function executeSafetyKickPlay(kickStyle, receivingSide, returnStrategy = 'normal') {
  SoundEngine.playWhistle('snap');
  const kickingSide = receivingSide === 'user' ? 'opp' : 'user';
  const kickTeam = kickingSide === 'user' ? getTeam(appState.userTeamId) : getTeam(appState.oppTeamId);
  const recTeam = receivingSide === 'user' ? getTeam(appState.userTeamId) : getTeam(appState.oppTeamId);
  const kPlayer = kickStyle === 'punt' ? getSpecialistPlayer(kickTeam, 'P') : getSpecialistPlayer(kickTeam, 'K');
  const retPlayer = getSpecialistPlayer(recTeam, 'KR');
  const kWth = getEffectiveWeatherForTeam(kickTeam, weather);
  const kPwr = (kPlayer.stats && kPlayer.stats.pwr) || 75;
  const kTha = (kPlayer.stats && kPlayer.stats.tha) || 75;

  if (kickStyle === 'drop') {
    const recovProb = Math.min(0.16, Math.max(0.06, 0.08 + (kTha - 75) * 0.002));
    const won = Math.random() < recovProb;
    playKickingVisualAnim({
      kind: 'kickoff', subType: 'onside', kickingSide, overrideLosYard: 20, distYd: 18, hasReturn: false,
      kickerRef: kPlayer, kickerRole: 'K', returnerRef: retPlayer, returnerRole: 'KR',
      driftX: 6, tagText: won ? 'DROP KICK RECOVERED!' : 'DROP KICK! (20YD)', tagColor: won ? '#facc15' : '#38bdf8'
    }, () => {
      if (won) {
        match.possession = kickingSide;
        match.down = 1; match.toGo = 10; match.losYard = 38;
        SoundEngine.playMelody('bigplay');
        setupFormation(); updateScoreboardUI(); renderGameFiltersAndPlays();
        setTicker(`⚡ ドロップキック奇襲成功！！ ${kickTeam.abbr} が自陣38YDで奪取！`, 'セーフティの危機から劇的なボール奪回！', '#facc15');
      } else {
        match.possession = receivingSide;
        match.down = 1; match.toGo = 10; match.losYard = 58;
        setupFormation(); updateScoreboardUI(); renderGameFiltersAndPlays();
        setTicker(`⚡ ドロップキック（20YDから）→ ${recTeam.abbr} が敵陣42YDで確保！`, '絶好のフィールドポジションから1st & 10！', '#4ade80');
      }
      scheduleAutoNextSnap(1200);
    });
    return;
  }

  const baseDist = kickStyle === 'punt'
    ? Math.round((48 + (kPwr - 70) * 0.42 + randIntRange(-5, 6)) * (kWth.puntMod || 1.0))
    : Math.round((54 + (kPwr - 70) * 0.46 + randIntRange(-5, 6)) * (kWth.koMod || 1.0));
  const kickDist = Math.max(36, Math.min(72, baseDist));
  const catchSpot = Math.max(12, Math.min(48, 80 - kickDist));
  const safeCatch = (returnStrategy === 'touchback');
  const guideRet = safeCatch ? 0 : Math.max(4, Math.min(28, randIntRange(7, 18) + (kickStyle === 'place' ? 4 : 0)));
  const isRetTD = (!safeCatch && Math.random() < 0.025);

  playKickingVisualAnim({
    kind: kickStyle === 'punt' ? 'punt' : 'kickoff',
    subType: 'safety_kick',
    kickingSide,
    overrideLosYard: 20,
    distYd: kickDist,
    hasReturn: !safeCatch,
    returnStrategy: safeCatch ? 'normal' : returnStrategy,
    catchSpotYard: catchSpot,
    returnYd: isRetTD ? (100 - catchSpot) : guideRet,
    isReturnTD: isRetTD,
    kickerRef: kPlayer, kickerRole: kickStyle === 'punt' ? 'P' : 'K',
    returnerRef: retPlayer, returnerRole: 'KR',
    driftX: kWth.crossDrift || 0,
    tagText: isRetTD ? 'SAFETY KICK RETURN TD!' : (safeCatch ? `FAIR CATCH (${catchSpot}YD)` : `SAFETY KICK (${kickDist}YD)`),
    tagColor: isRetTD ? '#facc15' : '#4ade80'
  }, (phys) => {
    const actTD = !!(phys && phys.isTD);
    const actStart = (phys && typeof phys.startYd === 'number') ? Math.max(15, Math.min(95, phys.startYd)) : Math.min(95, catchSpot + guideRet);
    const actYds = (phys && typeof phys.returnYd === 'number') ? phys.returnYd : guideRet;
    if (actTD) {
      recordReturnStat(receivingSide, recTeam, retPlayer, Math.max(1, 100 - catchSpot), true);
      handleSpecialTeamsTdWithPat(
        receivingSide, recTeam, 'return_td',
        `🔥 セーフティキック・リターンTD！！ KR #${retPlayer.num} ${retPlayer.name} そのままエンドゾーンへ！`,
        `🎉 セーフティキック・リターンTD！！ ${recTeam.abbr} (+6点)`,
        'セーフティ2点直後の連続得点！PATへ！'
      );
      return;
    }
    if (!safeCatch) recordReturnStat(receivingSide, recTeam, retPlayer, Math.max(0, actYds), false);
    match.possession = receivingSide;
    match.down = 1; match.toGo = 10; match.losYard = actStart;
    setupFormation(); updateScoreboardUI(); renderGameFiltersAndPlays();
    const sLbl = kickStyle === 'punt' ? 'フリーキック・パント' : 'プレースキック';
    setTicker(`🦵 セーフティ・${sLbl}(20YD→${kickDist}YD)！ ${recTeam.abbr} 自陣${actStart}YDから攻撃開始`,
      actStart >= 45 ? 'セーフティ後の20YDキックにより絶好のフィールドポジション獲得！' : `${recTeam.abbr} 1st & 10 開始`, '#4ade80');
    scheduleAutoNextSnap(1200);
  });
}

function openKickoffChoiceModal(kickingSide, titleTxt = '🦵 キックオフ') {
  const uTeam = getTeam(appState.userTeamId), oTeam = getTeam(appState.oppTeamId);
  const uK = getSpecialistPlayer(uTeam, 'K');
  const uKR = getSpecialistPlayer(uTeam, 'KR');
  if (match.autoMode) {
    const kickDeficit = kickingSide === 'user' ? (match.oppScore - match.userScore) : (match.userScore - match.oppScore);
    const allowOnside = (match.quarter === 4 && match.clockSec <= 150 && kickDeficit >= 1 && kickDeficit <= (isPlayoffGameNow() ? 16 : 11) && !isGarbageTimeNow());
    executeKickoffPlay(allowOnside ? 'onside' : 'deep', kickingSide === 'user' ? 'opp' : 'user', 'normal');
    return;
  }
  const unlocks = getKickingUnlocks(uTeam);
  const gs = match.gameStats || createEmptyGameStats();
  if (kickingSide === 'user') {
    openSpecialTeamsOverlay({
      title: `🦵 ${titleTxt}`,
      subtitle: `キッカー(K): #${uK.num} ${uK.name} (PWR ${valToRank(uK.stats.pwr)} / THA ${valToRank(uK.stats.tha)})`,
      statsNote: `ST総合 ${valToRank(calcTeamRatings(uTeam).specialTeams)} • KO実績: ${formatKoSummaryCell(gs.user)}`,
      cancellable: false,
      options: [
        { title:'🦵 ディープキック（通常・ランディングゾーン狙い）', tag:'STANDARD KICKOFF', theme:'pb-theme-st-kick', badge:'標準', unlocked:true,
          desc:'ダイナミック・キックオフのランディングゾーン（0〜20YD）へ蹴り込み、相手を自陣25〜32YD付近で抑える王道キック。',
          meta:`目安飛距離: ${Math.round(58 + (uK.stats.pwr - 70) * 0.45)}YD`,
          onSelect: () => executeKickoffPlay('deep', 'opp', 'normal') },
        { title:'⚡ スクイブキック（ゴロ強打・ビッグリターン封じ）', tag:'ANTI-RETURN', theme:'pb-theme-short', badge:'安全', unlocked:true,
          desc:'低く転がしてリターナーの独走TDリスクを徹底排除。リード終盤の安全策に最適。',
          meta:'相手ビッグリターン率 0% / 平均開始 自陣32YD前後',
          onSelect: () => executeKickoffPlay('squib', 'opp', 'normal') },
        { title:'🔥 オンサイドキック（10YD奪取・ハイリスク奇襲）', tag:'HIGH RISK', theme:'pb-theme-st-risk', badge:'奇襲解放',
          unlocked: unlocks.kickoff.onside.ok, req: unlocks.kickoff.onside.req,
          desc:'10YD先へ絶妙バウンドを放ち自軍ボール奪取を狙う。失敗時は敵陣46YDから相手攻撃。',
          meta:`奪取目安: ${Math.round(Math.min(18, Math.max(5, 7.5 + ((uK.stats.tha || 75) - 75) * 0.22)))}%`,
          onSelect: () => executeKickoffPlay('onside', 'opp', 'normal') }
      ]
    });
  } else {
    const cpuDefKo = match.userScore - match.oppScore;
    const cpuOnsideOk = (match.quarter === 4 && match.clockSec <= 150 && cpuDefKo >= 1 && cpuDefKo <= (isPlayoffGameNow() ? 16 : 11) && !isGarbageTimeNow());
    const cpuKickType = cpuOnsideOk ? 'onside' : (Math.random() < 0.14 ? 'squib' : 'deep');
    const krBadges = (typeof renderReturnTraitBadges === 'function') ? renderReturnTraitBadges(uKR) : '';
    const uRetAvg = gs.user.retAtt > 0 ? `本日のリターン平均 ${(gs.user.retYds / gs.user.retAtt).toFixed(1)}YD (${gs.user.retAtt}回)` : '本日のリターン 0回';
    openSpecialTeamsOverlay({
      title: `🏃 ${titleTxt}`,
      subtitle: `リターナー(KR): #${uKR.num} ${uKR.name} ${krBadges} (SPD ${valToRank(uKR.stats.spd)} / AGI ${valToRank(uKR.stats.agi)})`,
      statsNote: uRetAvg,
      cancellable: false,
      options: [
        { title:'🏃 中央ウェッジ・リターン（標準）', tag:'CENTER WEDGE', theme:'pb-theme-st-ret', badge:'基本', unlocked:true,
          desc:'中央ブロッカーのウェッジの壁を使って確実に前へ進む王道リターン。',
          meta:'ファンブルリスク低 / 安定ゲイン型',
          onSelect: () => executeKickoffPlay(cpuKickType, 'user', 'normal') },
        { title:'⬅️ 左サイドライン・リターン', tag:'LEFT LANE', theme:'pb-theme-short', badge:'基本', unlocked:true,
          desc:'左サイドにブロッカーを集め、外レーンを駆け上がるサイドライン攻略。',
          meta:'左レーン突破狙い / OOB逃げ切りにも有効',
          onSelect: () => executeKickoffPlay(cpuKickType, 'user', 'sideline_left') },
        { title:'➡️ 右サイドライン・リターン', tag:'RIGHT LANE', theme:'pb-theme-short', badge:'基本', unlocked:true,
          desc:'右サイドに壁を作り、外側のスペースへ一気に加速するサイドライン攻略。',
          meta:'右レーン突破狙い / スピード活用型',
          onSelect: () => executeKickoffPlay(cpuKickType, 'user', 'sideline_right') },
        { title:'🔀 カウンター・カットバック', tag:'CUTBACK', theme:'pb-theme-run', badge:'基本', unlocked:true,
          desc:'片側へ寄せてカバー陣を釣り、鋭いカットバックで逆サイドの穴を突く。',
          meta:'AGI連動のレーン突破 / 中〜長距離狙い',
          onSelect: () => executeKickoffPlay(cpuKickType, 'user', 'counter') },
        { title:'🧎 タッチバック／ニーダウン優先', tag:'SAFE 35YD', theme:'pb-theme-zone', badge:'基本', unlocked:true,
          desc:'無理なリターンを避け、ファンブルゼロで安全に自陣35YDからの攻撃開始を狙う。',
          meta:'ファンブルリスク 0% / リード終盤に最適',
          onSelect: () => executeKickoffPlay(cpuKickType, 'user', 'touchback') },
        { title:'🎭 ダミー・おとりリターン', tag:'DECOY TRICK', theme:'pb-theme-special', badge:'能力解放',
          unlocked: unlocks.kickReturn.decoy.ok, req: unlocks.kickReturn.decoy.req,
          desc:'2人目の選手が逆サイドへダッシュしてカバー2名を釣り、本命が空きレーンを突破！',
          meta:'カバー分断実描画 / 平均+3YD・ビッグリターンUP',
          onSelect: () => executeKickoffPlay(cpuKickType, 'user', 'decoy') },
        { title:'🔄 クロスリバース（実ハンドオフ）', tag:'CROSS REVERSE', theme:'pb-theme-special', badge:'上級解放',
          unlocked: unlocks.kickReturn.reverse.ok, req: unlocks.kickReturn.reverse.req,
          desc:'捕球後に逆サイドから交差する2人目へ実際にハンドオフし、ボール保持者を切り替えて爆走！',
          meta:'実ハンドオフ描画 / TD率UP・平均+4YD',
          onSelect: () => executeKickoffPlay(cpuKickType, 'user', 'reverse') },
        { title:'🔥 ラテラルパス連鎖（横パス奇跡狙い）', tag:'LATERAL CHAIN', theme:'pb-theme-st-risk', badge:'奇跡解放',
          unlocked: unlocks.kickReturn.lateral.ok, req: unlocks.kickReturn.lateral.req,
          desc:'タックラー接近時に並走する味方へ実際に空中横パスを繋ぐ超ハイリスク一発TD策！',
          meta:'空中ラテラル実描画 / 奇跡のTD率大幅UP・ファンブル注意',
          onSelect: () => executeKickoffPlay(cpuKickType, 'user', 'lateral') }
      ]
    });
  }
}

function executeKickoffPlay(koType, receivingSide, returnStrategy = 'normal') {
  SoundEngine.playWhistle('snap');
  const kickingSide = receivingSide === 'user' ? 'opp' : 'user';
  const recTeam = receivingSide === 'user' ? getTeam(appState.userTeamId) : getTeam(appState.oppTeamId);
  const kickTeam = kickingSide === 'user' ? getTeam(appState.userTeamId) : getTeam(appState.oppTeamId);
  const kPlayer = getSpecialistPlayer(kickTeam, 'K');
  const retPlayer = getSpecialistPlayer(recTeam, 'KR');
  const kWth = getEffectiveWeatherForTeam(kickTeam, weather);
  const kPwr = (kPlayer.stats.pwr || 75);
  const kTha = (kPlayer.stats.tha || 75);
  const rSpd = (retPlayer.stats.spd || 78);
  const rAgi = (retPlayer.stats.agi || 78);

  if (koType === 'onside') {
    const recovProb = Math.min(0.18, Math.max(0.05, 0.075 + ((kTha - 75) * 0.0022) + ((calcTeamRatings(kickTeam).specialTeams - 75) * 0.0018)));
    const won = Math.random() < recovProb;
    playKickingVisualAnim({
      kind:'kickoff', kickingSide, subType:'onside', distYd:14, hasReturn:false,
      kickerRef:kPlayer, kickerRole:'K', returnerRef:retPlayer, returnerRole:'KR',
      driftX: 8, tagText: won ? 'ONSIDE RECOVERED!' : 'ONSIDE FAILED', tagColor: won ? '#facc15' : '#f87171'
    }, () => {
      let osFxWait = 0;
      recordKickoffStat(kickingSide, kickTeam, kPlayer, 14, false, false, 54);
      if (won) {
        match.possession = kickingSide;
        match.down = 1; match.toGo = 10; match.losYard = 46;
        SoundEngine.playMelody('bigplay');
        osFxWait = triggerPlayFX(false, 'onside', kickTeam, `🔥 オンサイドキック奪取成功！！ ${kickTeam.abbr} がスクラムを制した！`);
        setupFormation(); updateScoreboardUI(); renderGameFiltersAndPlays();
        setTicker(`🔥 オンサイドキック成功！！ ${kickTeam.abbr} #${kPlayer.num} 絶妙バウンド！`, '自陣46YDから攻撃権獲得！', '#facc15');
      } else {
        match.possession = receivingSide;
        match.down = 1; match.toGo = 10; match.losYard = 54;
        if (AssetManager.getSrc('cutin_onside_recover')) {
          osFxWait = triggerPlayFX(false, 'onside', recTeam, `🛡️ オンサイドキック阻止！ ${recTeam.abbr} が確実にリカバー！`);
        }
        setupFormation(); updateScoreboardUI(); renderGameFiltersAndPlays();
        setTicker(`❌ オンサイドキック失敗… ${recTeam.abbr} が確保`, '敵陣46YD（絶好のポジション）から攻撃開始', '#f87171');
      }
      scheduleAutoNextSnap(Math.max(1200, osFxWait + 250));
    });
    return;
  }

  if (koType === 'squib') {
    const startYd = Math.min(42, Math.max(24, 31 + Math.floor(Math.random() * 9) - Math.round((kPwr - 75) * 0.15)));
    const sqCatch = Math.max(15, startYd - 8);
    const sqDist = 65 - sqCatch;
    playKickingVisualAnim({
      kind:'kickoff', kickingSide, subType:'squib', distYd:sqDist, hasReturn:true, catchSpot:sqCatch, returnYd:8, isReturnTD:false,
      kickerRef:kPlayer, kickerRole:'K', returnerRef:retPlayer, returnerRole:'KR',
      driftX: (kWth.crossDrift || 0) * 0.5, tagText: `SQUIB RET +8YD → 自陣${startYd}YD`, tagColor: '#38bdf8'
    }, (phys) => {
      const actY = phys ? Math.max(0, phys.returnYd) : 8;
      const actSt = phys ? phys.startYd : startYd;
      recordKickoffStat(kickingSide, kickTeam, kPlayer, sqDist, sqCatch <= 20, false, actSt);
      recordReturnStat(receivingSide, recTeam, retPlayer, actY, false);
      match.possession = receivingSide;
      match.down = 1; match.toGo = 10; match.losYard = actSt;
      setupFormation(); updateScoreboardUI(); renderGameFiltersAndPlays();
      setTicker(`⚡ スクイブキック！ ${recTeam.abbr} は自陣${startYd}YDでストップ`, `K #${kPlayer.num} が低いゴロ蹴りでビッグリターンを封じた！`, '#38bdf8');
      scheduleAutoNextSnap(1200);
    });
    return;
  }

  // NFL 2025年ルール準拠：タッチバック率 約25.5%（自陣35YD開始）、リターン率 約74.5%、平均リターン 約25.4YD
  const rsTrait = (typeof getReturnSpecialistTraits === 'function') ? getReturnSpecialistTraits(retPlayer) : { krBonusYd: 0, muffResist: 1.0, tdBonus: 0 };

  // 戦術4: タッチバック／ニーダウン優先（35YD確保狙い・ファンブルなし）
  if (returnStrategy === 'touchback') {
    const tbSuccess = Math.random() < 0.78;
    const startYdSafe = tbSuccess ? 35 : randIntRange(26, 32);
    const tbDist = tbSuccess ? 68 : 57;
    playKickingVisualAnim({
      kind:'kickoff', kickingSide, subType:'deep', distYd:tbDist, hasReturn: !tbSuccess, isTouchback: tbSuccess, catchSpot: tbSuccess ? 0 : 8, returnYd: tbSuccess ? 0 : (startYdSafe - 8), isReturnTD:false,
      kickerRef:kPlayer, kickerRole:'K', returnerRef:retPlayer, returnerRole:'KR',
      driftX: kWth.crossDrift || 0, tagText: tbSuccess ? 'TOUCHBACK / KNEEL (35YD)' : `SAFE COVER → 自陣${startYdSafe}YD`, tagColor: '#38bdf8'
    }, () => {
      recordKickoffStat(kickingSide, kickTeam, kPlayer, tbDist, !tbSuccess, tbSuccess, startYdSafe);
      if (!tbSuccess) recordReturnStat(receivingSide, recTeam, retPlayer, Math.max(8, startYdSafe - 8), false);
      match.possession = receivingSide;
      match.down = 1; match.toGo = 10; match.losYard = startYdSafe;
      setupFormation(); updateScoreboardUI(); renderGameFiltersAndPlays();
      setTicker(`🧎 ニーダウン／安全確保！ ${recTeam.abbr} 自陣${startYdSafe}YDから`, tbSuccess ? 'タッチバック確保で安全に自陣35YD開始 (ファンブルリスク0%)' : 'エンドゾーン手前着弾のため安全にカバーダウン', '#38bdf8');
      scheduleAutoNextSnap(1200);
    });
    return;
  }

  // 戦術5: ラテラル・デスパレーション（横パス連鎖の奇跡狙い・超ハイリスク）
  if (returnStrategy === 'lateral') {
    const latTdProb = Math.min(0.11, 0.048 + ((rSpd + rAgi - 154) * 0.0008) + (rsTrait.tdBonus || 0) * 1.5);
    const latFumProb = Math.min(0.36, 0.28 * (rsTrait.muffResist || 1.0));
    const latRoll = Math.random();
    if (latRoll < latTdProb) {
      const retTdYds = 92 + Math.floor(Math.random() * 8);
      playKickingVisualAnim({
        kind:'kickoff', kickingSide, subType:'deep', distYd:62, hasReturn:true, returnStrategy:'lateral', returnYd:retTdYds, isReturnTD:true, retLateral: -15,
        kickerRef:kPlayer, kickerRole:'K', returnerRef:retPlayer, returnerRole:'KR',
        driftX: kWth.crossDrift || 0, tagText: `MIRACLE LATERAL TD! (${retTdYds}YD)`, tagColor: '#facc15'
      }, () => {
        recordKickoffStat(kickingSide, kickTeam, kPlayer, 62, true, false, 99);
        recordReturnStat(receivingSide, recTeam, retPlayer, retTdYds, true);
        handleSpecialTeamsTdWithPat(
          receivingSide, recTeam, 'return_td',
          `🔥 奇跡のラテラル連鎖リターンTD！！ KR #${retPlayer.num} ${retPlayer.name} 歴史的${retTdYds}YD！`,
          `🎉 奇跡のラテラル連鎖TD！！ ${recTeam.abbr} KR #${retPlayer.num} (+6点)`,
          '横パス連鎖でディフェンスを完全翻弄！PAT（エクストラポイント）へ！'
        );
      });
      return;
    } else if (latRoll < latTdProb + latFumProb) {
      const fumSpot = randIntRange(18, 28);
      playKickingVisualAnim({
        kind:'kickoff', kickingSide, subType:'deep', distYd:62, hasReturn:true, returnStrategy:'lateral', forceLateralFumble:true, returnYd:12, isReturnTD:false, retLateral: 11,
        kickerRef:kPlayer, kickerRole:'K', returnerRef:retPlayer, returnerRole:'KR',
        driftX: kWth.crossDrift || 0, tagText: 'LATERAL FUMBLE LOST!', tagColor: '#ef4444'
      }, () => {
        recordKickoffStat(kickingSide, kickTeam, kPlayer, 62, true, false, fumSpot);
        SoundEngine.playWhistle('turnover');
        const fxWait = triggerPlayFX(false, 'fumble', kickTeam, `💥 ラテラル失敗・ファンブルロスト！ ${kickTeam.abbr} が敵陣${fumSpot}YDで奪取！`);
        match.possession = kickingSide;
        match.down = 1; match.toGo = 10; match.losYard = 100 - fumSpot;
        setupFormation(); updateScoreboardUI(); renderGameFiltersAndPlays();
        setTicker(`💥 ラテラル横パス乱れ！ファンブルロスト！`, `${kickTeam.abbr} が敵陣${fumSpot}YDから攻撃権獲得！`, '#ef4444');
        scheduleAutoNextSnap(Math.max(1300, fxWait + 250));
      });
      return;
    } else {
      let latYds = Math.round(Math.max(6, Math.min(58, randGaussianNfl(18 + (rsTrait.krBonusYd || 0), 11))));
      let startYd = Math.min(68, Math.max(11, randIntRange(0, 5) + latYds));
      playKickingVisualAnim({
        kind:'kickoff', kickingSide, subType:'deep', distYd:62, hasReturn:true, returnStrategy:'lateral', returnYd:latYds, isReturnTD:false, retLateral: -12,
        kickerRef:kPlayer, kickerRole:'K', returnerRef:retPlayer, returnerRole:'KR',
        driftX: kWth.crossDrift || 0, tagText: `LATERAL +${latYds}YD → 自陣${startYd}YD`, tagColor: '#fb923c'
      }, (phys) => {
        if (phys && phys.startYd) { startYd = phys.startYd; latYds = phys.returnYd; }
        recordKickoffStat(kickingSide, kickTeam, kPlayer, 62, true, false, startYd);
        recordReturnStat(receivingSide, recTeam, retPlayer, latYds, false);
        match.possession = receivingSide;
        match.down = 1; match.toGo = 10; match.losYard = startYd;
        setupFormation(); updateScoreboardUI(); renderGameFiltersAndPlays();
        setTicker(`🔥 ラテラル連鎖！ KR #${retPlayer.num} が +${latYds}YD (自陣${startYd}YD)`, '奇跡のTDにはあと一歩届かずも果敢な展開', '#fb923c');
        scheduleAutoNextSnap(1200);
      });
      return;
    }
  }

  const stratBonus = (returnStrategy === 'reverse' ? 4 : (returnStrategy === 'decoy' ? 3 : (['sideline','sideline_left','sideline_right','counter'].includes(returnStrategy) ? 2 : 0))) + (rsTrait.krBonusYd || 0);
  const tdProb = Math.min(0.038, Math.max(0.004, 0.008 + ((rSpd + rAgi - 154) * 0.0004) + (returnStrategy === 'reverse' ? 0.008 : 0) + (rsTrait.tdBonus || 0)));
  const tbProb = Math.min(0.36, Math.max(0.16, (0.255 + ((kPwr - 75) * 0.004)) * (kWth.fgMod || 1.0) - (returnStrategy !== 'normal' ? 0.03 : 0)));
  const fumProb = (returnStrategy === 'reverse' ? 0.045 : 0.008) * (rsTrait.muffResist || 1.0);
  const roll = Math.random();

  if (roll < tdProb) {
    const retTdYds = 95 + Math.floor(Math.random() * 6);
    playKickingVisualAnim({
      kind:'kickoff', kickingSide, subType:'deep', distYd:64, hasReturn:true, returnYd:retTdYds, isReturnTD:true,
      retLateral: returnStrategy === 'reverse' ? -14 : (returnStrategy === 'sideline' ? 12 : 3),
      kickerRef:kPlayer, kickerRole:'K', returnerRef:retPlayer, returnerRole:'KR',
      driftX: kWth.crossDrift || 0, tagText: `KICK RETURN TD! (${retTdYds}YD)`, tagColor: '#facc15'
    }, () => {
      recordKickoffStat(kickingSide, kickTeam, kPlayer, 64, true, false, 99);
      recordReturnStat(receivingSide, recTeam, retPlayer, retTdYds, true);
      handleSpecialTeamsTdWithPat(
        receivingSide, recTeam, 'return_td',
        `キックオフリターンTD！！ KR #${retPlayer.num} ${retPlayer.name} ${retTdYds}YD独走！`,
        `🎉 キックオフリターンTD！！ ${recTeam.abbr} KR #${retPlayer.num} 独走！ (+6点)`,
        '衝撃のスペシャルチーム得点！PAT（エクストラポイント）へ！'
      );
    });
  } else if (roll < tdProb + fumProb) {
    const fumSpot = randIntRange(20, 30);
    playKickingVisualAnim({
      kind:'kickoff', kickingSide, subType:'deep', distYd:62, hasReturn:true, returnYd:14, isReturnTD:false, retLateral: -10,
      kickerRef:kPlayer, kickerRole:'K', returnerRef:retPlayer, returnerRole:'KR',
      driftX: kWth.crossDrift || 0, tagText: 'KICK RETURN FUMBLE!', tagColor: '#ef4444'
    }, () => {
      recordKickoffStat(kickingSide, kickTeam, kPlayer, 62, true, false, fumSpot);
      SoundEngine.playWhistle('turnover');
      const fxWait = triggerPlayFX(false, 'fumble', kickTeam, `💥 リターン中にファンブルロスト！ ${kickTeam.abbr} がリカバー！`);
      match.possession = kickingSide;
      match.down = 1; match.toGo = 10; match.losYard = 100 - fumSpot;
      setupFormation(); updateScoreboardUI(); renderGameFiltersAndPlays();
      setTicker(`💥 キックオフリターンでファンブル！`, `${kickTeam.abbr} が敵陣${fumSpot}YDから攻撃権奪取！`, '#ef4444');
      scheduleAutoNextSnap(Math.max(1300, fxWait + 250));
    });
  } else if (roll < tdProb + fumProb + tbProb) {
    const tbKickYd = Math.round(66 + Math.random() * 6);
    playKickingVisualAnim({
      kind:'kickoff', kickingSide, subType:'deep', distYd:tbKickYd, hasReturn:false, isTouchback:true,
      kickerRef:kPlayer, kickerRole:'K', returnerRef:retPlayer, returnerRole:'KR',
      driftX: kWth.crossDrift || 0, tagText: 'TOUCHBACK (35YD)', tagColor: '#38bdf8'
    }, () => {
      recordKickoffStat(kickingSide, kickTeam, kPlayer, tbKickYd, false, true, 35);
      match.possession = receivingSide;
      match.down = 1; match.toGo = 10; match.losYard = 35;
      setupFormation(); updateScoreboardUI(); renderGameFiltersAndPlays();
      setTicker(`🦵 キックオフ → タッチバック！ (K #${kPlayer.num})`, `${recTeam.abbr} 自陣35YDから 1st & 10 (NFL新ルール)`, '#38bdf8');
      scheduleAutoNextSnap(1200);
    });
  } else {
    // ダイナミック・キックオフ物理リターン攻防（ランディングゾーン 0〜20YD 着地）
    const catchSpot = Math.max(1, Math.min(18, Math.round(randGaussianNfl(5.5 - (kPwr - 75) * 0.14, 3.6))));
    const koDistYd = 65 - catchSpot;
    const skillAdj = ((rSpd + rAgi) / 2 - 76) * 0.22 + stratBonus - (kTha - 75) * 0.08;
    const rawRet = randGaussianNfl(22.4 + skillAdj, 6.8);
    const guideKrYds = Math.round(Math.max(8, Math.min(62, rawRet + (Math.random() < 0.05 ? randIntRange(10, 20) : 0))));
    const aimSideKo = (Math.random() - 0.5) * 8.0;
    playKickingVisualAnim({
      kind:'kickoff', kickingSide, subType:'deep', distYd:koDistYd, hasReturn:true, catchSpot, returnYd:guideKrYds, isReturnTD:false,
      returnStrategy, aimOffsetX: aimSideKo,
      retLateral: returnStrategy === 'reverse' ? -11 : (returnStrategy === 'sideline' ? 9 : 2),
      kickerRef:kPlayer, kickerRole:'K', returnerRef:retPlayer, returnerRole:'KR',
      driftX: kWth.crossDrift || 0
    }, (phys) => {
      const actYds = phys ? phys.returnYd : guideKrYds;
      const actStart = phys ? phys.startYd : Math.min(72, Math.max(12, catchSpot + actYds));
      const actTD = !!(phys && phys.isTD);
      recordKickoffStat(kickingSide, kickTeam, kPlayer, koDistYd, catchSpot <= 20, false, actTD ? 99 : actStart);
      if (actTD) {
        recordReturnStat(receivingSide, recTeam, retPlayer, actYds, true);
        handleSpecialTeamsTdWithPat(
          receivingSide, recTeam, 'return_td',
          `キックオフリターンTD！！ KR #${retPlayer.num} ${retPlayer.name} ${actYds}YD独走！`,
          `🎉 キックオフリターンTD！！ ${recTeam.abbr} KR #${retPlayer.num} 独走！ (+6点)`,
          'カバーを完全突破したスペシャルチーム得点！PAT（エクストラポイント）へ！'
        );
        return;
      }
      recordReturnStat(receivingSide, recTeam, retPlayer, Math.max(0, actYds), false);
      match.possession = receivingSide;
      match.down = 1; match.toGo = 10; match.losYard = actStart;
      setupFormation(); updateScoreboardUI(); renderGameFiltersAndPlays();
      const stLblMap = { reverse:'クロスリバース', decoy:'ダミーおとり', sideline_left:'左サイドライン', sideline_right:'右サイドライン', counter:'カウンターカットバック', sideline:'サイドライン', normal:'中央ウェッジ' };
      const stLbl = stLblMap[returnStrategy] || 'リターン';
      setTicker(`🏃 キックオフリターン(${stLbl})！ KR #${retPlayer.num} が ${actYds >= 0 ? '+' : ''}${actYds}YD${phys && phys.isOob ? ' (OOB)' : ''} (自陣${match.losYard}YD)`, `${recTeam.abbr} 1st & 10 開始`, '#4ade80');
      scheduleAutoNextSnap(1200);
    });
  }
}

// タッチダウン後のエクストラポイント選択（PAT 1点キック vs 2PTコンバージョン）
function handleSpecialTeamsTdWithPat(scoringSide, tdTeam, fxCat, fxSub, tickerTitle, tickerSub) {
  if (scoringSide === 'user') match.userScore += 6; else match.oppScore += 6;
  SoundEngine.playMelody('td');
  updateScoreboardUI();
  setTicker(tickerTitle, tickerSub, '#facc15');
  const isOtWalkoff = !!(match.otState && checkOvertimeResolution('td_score', scoringSide));
  triggerPlayFX(true, fxCat, tdTeam, fxSub, () => {
    if (isOtWalkoff || match.gameOver) {
      finalizeEndedMatchUI();
      return;
    }
    promptExtraPointChoice(scoringSide, tickerTitle);
  });
}

function promptExtraPointChoice(scoringSide, tdSummaryMsg) {
  const scTeam = scoringSide === 'user' ? getTeam(appState.userTeamId) : getTeam(appState.oppTeamId);
  const kP = getSpecialistPlayer(scTeam, 'K');
  const lsP = getSpecialistPlayer(scTeam, 'LS');

  if (match.autoMode || scoringSide === 'opp') {
    const scoreDiff = scoringSide === 'opp' ? (match.oppScore - match.userScore) : (match.userScore - match.oppScore);
    const goTwo = (match.quarter === 4 && (scoreDiff === -2 || scoreDiff === -5 || scoreDiff === -9));
    if (goTwo) {
      match.twoPtAttempt = { side: scoringSide };
      match.possession = scoringSide;
      match.down = 1;
      match.losYard = 98;
      match.toGo = 2;
      setupFormation();
      updateScoreboardUI();
      renderGameFiltersAndPlays();
      setTicker(`${tdSummaryMsg} → 🔥 相手2PTコンバージョン攻防（ゴール前2YD）！`, 'フィールド上で2PTプレーを実行中...', '#facc15');
      if (match.autoMode) {
        autoTimer = setTimeout(() => { if (match.autoMode && !match.gameOver) startSnap(); }, 600);
      }
    } else {
      const kWth = getEffectiveWeatherForTeam(scTeam, weather);
      const patProb = Math.min(0.99, (0.86 + ((kP.stats.tha || 75) - 70) * 0.004 + ((lsP.stats.tha || 75) - 70) * 0.0015) * kWth.fgMod);
      const patOk = Math.random() < patProb;
      playKickingVisualAnim({
        kind:'fg', distYd:33, overrideLosYard:85, hasReturn:false,
        kickerRef:kP, kickerRole:'K', snapperRef:lsP,
        driftX: kWth.crossDrift || 0,
        missOffsetX: patOk ? 0 : (Math.random() < 0.5 ? -5.5 : 5.5),
        tagText: patOk ? 'OPP PAT GOOD! (+1 PT)' : 'OPP PAT NO GOOD!',
        tagColor: patOk ? '#4ade80' : '#f87171'
      }, () => {
        recordFgPatStat(scoringSide, scTeam, kP, 'pat', 33, patOk);
        if (patOk) {
          if (scoringSide === 'user') match.userScore += 1; else match.oppScore += 1;
        }
        updateScoreboardUI();
        setTicker(`${tdSummaryMsg} → ${patOk ? `🎯 PAT成功(+1点 / K #${kP.num})` : '❌ PAT外れ'}`, match.halfSwitchPending ? '前半終了！ハーフタイムへ移行します' : 'キックオフへ移行します', patOk ? '#4ade80' : '#f87171');
        if (match.otState && checkOvertimeResolution('score_kickoff', scoringSide)) { finalizeEndedMatchUI(); return; }
        if (match.otPending && !match.gameOver) { startOvertimeFlow(); return; }
        if (match.halfSwitchPending && !match.gameOver) { handleHalftimeTransition(); return; }
        openKickoffChoiceModal(scoringSide, '得点後のキックオフ');
      });
    }
    return;
  }

  const kWth = getEffectiveWeatherForTeam(scTeam, weather);
  const patPct = Math.round(Math.min(99, Math.max(60, (0.86 + ((kP.stats.tha || 75) - 70) * 0.004 + ((lsP.stats.tha || 75) - 70) * 0.0015) * kWth.fgMod * 100)));
  openSpecialTeamsOverlay({
    title: '🎉 TOUCHDOWN! ポイントアフター (PAT / 2PT)',
    subtitle: `${tdSummaryMsg} • K #${kP.num} ${kP.name} (THA ${valToRank(kP.stats.tha)}) / LS #${lsP.num}`,
    statsNote: `現在スコア ${match.userScore} - ${match.oppScore}`,
    cancellable: false,
    options: [
      { title:`🎯 1点キック（PAT・33YD）`, tag:'EXTRA POINT', theme:'pb-theme-st-kick', badge:`成功目安 ${patPct}%`, unlocked:true,
        desc:'堅実に1点を追加してキックオフへ進む王道の選択。',
        meta:`K THA ${valToRank(kP.stats.tha)} / LS THA ${valToRank(lsP.stats.tha)}`,
        onSelect: () => {
          const patOk = (Math.random() * 100) < patPct;
          playKickingVisualAnim({
            kind:'fg', distYd:33, overrideLosYard:85, hasReturn:false,
            kickerRef:kP, kickerRole:'K', snapperRef:lsP,
            driftX: kWth.crossDrift || 0,
            missOffsetX: patOk ? 0 : (Math.random() < 0.5 ? -5.5 : 5.5),
            tagText: patOk ? 'PAT GOOD! (+1 PT)' : 'PAT NO GOOD!',
            tagColor: patOk ? '#4ade80' : '#f87171'
          }, () => {
            recordFgPatStat('user', scTeam, kP, 'pat', 33, patOk);
            if (patOk) match.userScore += 1;
            updateScoreboardUI();
            setTicker(patOk ? `🎯 PAT成功！ (+1点 / K #${kP.num})` : `❌ PAT失敗... (K #${kP.num})`, match.halfSwitchPending ? '前半終了！ハーフタイムへ移行します' : 'キックオフ戦術を選択してください', patOk ? '#4ade80' : '#f87171');
            if (match.otState && checkOvertimeResolution('score_kickoff', 'user')) { finalizeEndedMatchUI(); return; }
            if (match.otPending && !match.gameOver) { startOvertimeFlow(); return; }
            if (match.halfSwitchPending && !match.gameOver) { handleHalftimeTransition(); return; }
            openKickoffChoiceModal('user', 'TD後のキックオフ');
          });
        }
      },
      { title:'🔥 2ポイントコンバージョン（ゴール前2YD勝負）', tag:'2-POINT TRY', theme:'pb-theme-st-risk', badge:'+2 PT', unlocked:true,
        desc:'1プレー勝負でエンドゾーンへ持ち込めば+2点！終盤の点差調整や勢い奪取に。',
        meta:'2YD地点から自軍オフェンスプレイで勝負',
        onSelect: () => {
          match.twoPtAttempt = { side: 'user' };
          match.possession = 'user';
          match.down = 1;
          match.losYard = 98;
          match.toGo = 2;
          setupFormation();
          updateScoreboardUI();
          renderGameFiltersAndPlays();
          setTicker('🔥 2ポイントコンバージョン（ゴール前2YD勝負）！', '作戦を選んで「SNAP!」でエンドゾーンへ持ち込めば+2点！', '#facc15');
        }
      }
    ]
  });
}

// 4thダウン＆キッキング系フェイクプレー実行（PLAYBOOK収録6種対応）
function executeFakeSpecialPlay(forcedKind = null) {
  if (isSimulating || match.gameOver || halftimeAnimState || match.possession !== 'user') return;
  const kind = forcedKind || (match.losYard >= 62 ? 'fake_fg_pass' : 'fake_punt_run');
  const playMeta = {
    fake_fg_pass:    { label:'🎭 フェイクFG・ホルダーパス',       art:'pass',   baseP:0.46, gainBase:11 },
    fake_fg_run:     { label:'🎭 フェイクFG・キッカーオプション', art:'run',    baseP:0.45, gainBase:9  },
    fake_punt_run:   { label:'🎭 フェイクパント・アップバックダイブ', art:'run', baseP:0.48, gainBase:8 },
    fake_punt_pass:  { label:'🎭 フェイクパント・ガンナーディープ', art:'pass', baseP:0.42, gainBase:16 },
    surprise_onside: { label:'🎭 キックオフ・サプライズオンサイド', art:'clutch', baseP:0.36, gainBase:12 },
    return_reverse:  { label:'🎭 キックリターン・クロスリバース', art:'run',    baseP:0.47, gainBase:18 }
  }[kind] || { label:'🎭 スペシャル・フェイクプレー', art:'clutch', baseP:0.45, gainBase:10 };

  SoundEngine.playWhistle('snap');
  const uTeam = getTeam(appState.userTeamId);
  const lsP = getSpecialistPlayer(uTeam, 'LS');
  const lsMod = ((lsP.stats.tha || 72) - 72) * 0.0025;
  const successProb = Math.min(0.76, Math.max(0.22, playMeta.baseP + ((calcTeamRatings(uTeam).specialTeams - 72) * 0.006) + lsMod));
  advanceClock(8);

  if (Math.random() < successProb) {
    const gain = Math.max(match.toGo + 2, playMeta.gainBase + Math.floor(Math.random() * 14));
    match.losYard = Math.min(100, match.losYard + gain);
    SoundEngine.playMelody('bigplay');
    if (match.losYard >= 100) {
      handleSpecialTeamsTdWithPat(
        'user', uTeam, playMeta.art,
        `${playMeta.label} で劇的タッチダウン！！`,
        `🎉 ${playMeta.label} TD！！ (+6点)`,
        '相手守備を完全に欺くスペシャルTD！PATへ！'
      );
      return;
    }
    match.down = 1; match.toGo = Math.min(10, 100 - match.losYard);
    triggerPlayFX(false, playMeta.art, uTeam, `${playMeta.label} 大成功！ +${gain}YDで1stダウン更新！`);
    if (match.halfSwitchPending && !match.gameOver) { handleHalftimeTransition(); return; }
    setupFormation(); updateScoreboardUI(); renderGameFiltersAndPlays();
    setTicker(`🔥 ${playMeta.label} 大成功！！ (+${gain}YD)`, '相手守備を完全に欺きファーストダウン更新！', '#facc15');
  } else {
    SoundEngine.playWhistle('turnover');
    if (match.halfSwitchPending && !match.gameOver) { handleHalftimeTransition(); return; }
    switchPossession(Math.min(95, Math.max(5, 100 - match.losYard)));
    setupFormation(); updateScoreboardUI(); renderGameFiltersAndPlays();
    setTicker(`❌ ${playMeta.label} 失敗… ターンオーバー！`, '読まれてしまい攻守交代', '#ef4444');
  }
}

function openPuntChoiceModal() {
  if (isSimulating || match.gameOver || halftimeAnimState || match.possession !== 'user') return;
  if (match.autoMode) { executePunt('normal'); return; }
  const uTeam = getTeam(appState.userTeamId);
  const pP = getSpecialistPlayer(uTeam, 'P');
  const lsP = getSpecialistPlayer(uTeam, 'LS');
  const unlocks = getKickingUnlocks(uTeam);
  const kWth = getEffectiveWeatherForTeam(uTeam, weather);
  const estDist = Math.round((38 + ((pP.stats.pwr || 75) / 100) * 17) * (kWth.fgMod || 1.0));
  openSpecialTeamsOverlay({
    title: `🦶 パント戦術選択 (${formatYard(match.losYard)})`,
    subtitle: `パンター(P): #${pP.num} ${pP.name} (PWR ${valToRank(pP.stats.pwr)} / THA ${valToRank(pP.stats.tha)}) • LS #${lsP.num}`,
    statsNote: `予想飛距離 ${estDist}YD • パント実績: ${formatPuntSummaryCell((match.gameStats && match.gameStats.user) || {})}`,
    cancellable: true,
    options: [
      { title:'🦶 通常パント（飛距離・滞空時間重視）', tag:'STANDARD PUNT', theme:'pb-theme-st-kick', badge:'標準', unlocked:true,
        desc:'最大飛距離と高い滞空時間で陣地を大きく回復し、相手リターンを抑える標準パント。',
        meta:`飛距離目安: ${Math.max(32, estDist - 6)}〜${estDist}YD`,
        onSelect: () => executePunt('normal') },
      { title:'🎯 コフィンコーナー狙い（IN20ピンポイント）', tag:'PRECISION PUNT', theme:'pb-theme-st-ret', badge:'精度解放',
        unlocked: unlocks.punt.coffin.ok, req: unlocks.punt.coffin.req,
        desc:'タッチバックを避けつつ敵陣20YD以内（Inside 20）へ正確に落とし込む精密パント。',
        meta:`P THA ${valToRank(pP.stats.tha)} 依存 / 敵陣20YD以内率大幅UP`,
        onSelect: () => executePunt('coffin') },
      { title:'🎭 フェイクパント・アップバックダイブ', tag:'FAKE PUNT RUN', theme:'pb-theme-special', badge:'奇襲解放',
        unlocked: unlocks.punt.fake_run.ok, req: unlocks.punt.fake_run.req,
        desc:'直接スナップで中央の隙を突いてファーストダウン更新を狙う奇襲ラン。',
        meta:`残り ${match.toGo}YD 勝負 / 失敗時はその場で攻守交代`,
        onSelect: () => executeFakeSpecialPlay('fake_punt_run') },
      { title:'🎭 フェイクパント・ガンナーディープ', tag:'FAKE PUNT PASS', theme:'pb-theme-st-risk', badge:'上級解放',
        unlocked: unlocks.punt.fake_pass.ok, req: unlocks.punt.fake_pass.req,
        desc:'サイドライン際を疾走するガンナーへ意表を突くロングパスを放つ大逆転トリック。',
        meta:`ST総合 ${valToRank(calcTeamRatings(uTeam).specialTeams)} 連動 / 一撃ビッグゲイン狙い`,
        onSelect: () => executeFakeSpecialPlay('fake_punt_pass') }
    ]
  });
}

function openPuntReturnChoiceModal() {
  if (isSimulating || match.gameOver || halftimeAnimState || match.possession !== 'opp') return;
  const cpuPuntMode = (match.losYard >= 42 && Math.random() < 0.6) ? 'coffin' : 'normal';
  if (match.autoMode) {
    let autoStrat = 'wall';
    if (match.quarter === 4 && match.userScore < match.oppScore && match.clockSec < 180) {
      autoStrat = Math.random() < 0.45 ? 'block' : 'trick';
    } else if (match.quarter === 4 && match.userScore > match.oppScore && match.clockSec < 210) {
      autoStrat = 'safe';
    }
    executePunt(cpuPuntMode, autoStrat);
    return;
  }
  const uTeam = getTeam(appState.userTeamId);
  const prP = getSpecialistPlayer(uTeam, 'PR');
  const prBadges = (typeof renderReturnTraitBadges === 'function') ? renderReturnTraitBadges(prP) : '';
  const unlocks = getKickingUnlocks(uTeam);
  openSpecialTeamsOverlay({
    title: '🦶 相手4thダウン・パント！リターン戦術選択',
    subtitle: `リターナー(PR): #${prP.num} ${prP.name} ${prBadges} (SPD ${valToRank(prP.stats.spd)} / AGI ${valToRank(prP.stats.agi)} / CTH ${valToRank(prP.stats.cth)})`,
    statsNote: `相手ボール位置 ${formatYard(match.losYard)}`,
    cancellable: false,
    options: [
      { title:'🛡️ セーフ・リターン（フェアキャッチ重視）', tag:'SAFE RETURN', theme:'pb-theme-zone', badge:'基本', unlocked:true,
        desc:'マフ（捕球ミス）・ファンブルリスクを極小化し、確実に自軍の攻撃権を確保する。',
        meta:'マフ率極小 / リード時・悪天候時に最適',
        onSelect: () => executePunt(cpuPuntMode, 'safe') },
      { title:'⬅️ 左ウォール・リターン', tag:'LEFT WALL', theme:'pb-theme-st-ret', badge:'基本', unlocked:true,
        desc:'左サイドラインにブロッカーの壁を形成し、安定したリターン＆外抜けを狙う。',
        meta:'左レーン壁形成 / バランス型',
        onSelect: () => executePunt(cpuPuntMode, 'wall_left') },
      { title:'➡️ 右ウォール・リターン', tag:'RIGHT WALL', theme:'pb-theme-st-ret', badge:'基本', unlocked:true,
        desc:'右サイドラインに壁を作り、PRの加速力で右レーン突破を狙う。',
        meta:'右レーン壁形成 / バランス型',
        onSelect: () => executePunt(cpuPuntMode, 'wall_right') },
      { title:'🔀 カウンター・カットバック', tag:'CUTBACK', theme:'pb-theme-run', badge:'基本', unlocked:true,
        desc:'カバー陣の追撃角度を逆手に取り、鋭いカットバックで中央〜逆サイドへ切り込む。',
        meta:'AGI連動 / ビッグリターン狙い',
        onSelect: () => executePunt(cpuPuntMode, 'counter') },
      { title:'🔄 クロスリバース（実ハンドオフ）', tag:'CROSS REVERSE', theme:'pb-theme-special', badge:'能力解放',
        unlocked: unlocks.puntReturn.reverse.ok, req: unlocks.puntReturn.reverse.req,
        desc:'捕球直後に逆サイドから交差する2人目へ実際にハンドオフし、カバー陣を置き去りにする！',
        meta:'実ハンドオフ描画 / ビッグゲイン＆TD率UP',
        onSelect: () => executePunt(cpuPuntMode, 'reverse') },
      { title:'🎭 ダミーおとり・クロス展開', tag:'DECOY TRICK', theme:'pb-theme-special', badge:'上級解放',
        unlocked: unlocks.puntReturn.trick.ok, req: unlocks.puntReturn.trick.req,
        desc:'おとり選手が逆サイドへ走ってガンナーを釣り、本命PRが逆レーンを突破！',
        meta:'おとり実描画 / マフ・ロス注意のハイリターン策',
        onSelect: () => executePunt(cpuPuntMode, 'trick') },
      { title:'🔥 ラテラルパス連鎖（横パス奇襲）', tag:'LATERAL CHAIN', theme:'pb-theme-st-risk', badge:'奇跡解放',
        unlocked: unlocks.puntReturn.lateral.ok, req: unlocks.puntReturn.lateral.req,
        desc:'囲まれた瞬間に並走する味方へ空中横パスを繋ぐ究極の逆転トリックリターン！',
        meta:'空中ラテラル実描画 / 超ハイリスク・一発TD狙い',
        onSelect: () => executePunt(cpuPuntMode, 'lateral') },
      { title:'💥 パントブロック・オールアウト', tag:'ALL-OUT BLOCK', theme:'pb-theme-st-risk', badge:'守備解放',
        unlocked: unlocks.puntReturn.block.ok, req: unlocks.puntReturn.block.req,
        desc:'全力ラッシュでパントブロック＆ブロックTDを狙う。失敗時はリターンなし＆反則リスク。',
        meta:`パスラッシュ ${valToRank(calcTeamRatings(uTeam).passRush)} 依存`,
        onSelect: () => executePunt(cpuPuntMode, 'block') }
    ]
  });
}

function executePunt(puntMode = 'normal', returnStrategy = 'wall') {
  if (isSimulating || match.gameOver || halftimeAnimState) return;
  SoundEngine.playWhistle('snap');
  const offTeam = getActiveOffTeam(), defTeam = getActiveDefTeam();
  const pP = getSpecialistPlayer(offTeam, 'P');
  const lsP = getSpecialistPlayer(offTeam, 'LS');
  const prP = getSpecialistPlayer(defTeam, 'PR');
  const kWth = getEffectiveWeatherForTeam(offTeam, weather);
  const pwr = pP.stats.pwr || 75;
  const tha = pP.stats.tha || 75;
  const lsBonus = ((lsP.stats.tha || 72) - 72) * 0.08;
  const retSidePunt = match.possession === 'user' ? 'opp' : 'user';
  const rsTrait = (typeof getReturnSpecialistTraits === 'function') ? getReturnSpecialistTraits(prP) : { prBonusYd: 0, muffResist: 1.0, tdBonus: 0 };

  // 戦術3: パントブロック・オールアウト（全力ラッシュ）
  if (returnStrategy === 'block') {
    const defRush = calcTeamRatings(defTeam).passRush || 75;
    const blockProb = Math.min(0.24, Math.max(0.08, 0.13 + (defRush - 75) * 0.0025 - ((lsP.stats.blk || 72) - 72) * 0.0015));
    const roughProb = 0.095;
    const bRoll = Math.random();

    if (bRoll < blockProb) {
      const isBlockTD = (match.losYard <= 28 && Math.random() < 0.45) || Math.random() < 0.18;
      const recSpot = Math.min(96, Math.max(15, 100 - Math.max(4, match.losYard - randIntRange(5, 12))));
      playKickingVisualAnim({
        kind:'punt', distYd:14, hasReturn:false, returnYd:0, isReturnTD:false,
        kickerRef:pP, kickerRole:'P', snapperRef:lsP, returnerRef:prP, returnerRole:'PR',
        driftX: 0, tagText: isBlockTD ? 'BLOCKED PUNT TD!!' : 'PUNT BLOCKED!!', tagColor: '#facc15'
      }, () => {
        advanceClock(8);
        SoundEngine.playMelody(isBlockTD ? 'td' : 'bigplay');
        let fxWait = 0;
        if (isBlockTD) {
          handleSpecialTeamsTdWithPat(
            retSidePunt, defTeam, 'punt_block',
            `💥 パントブロック・リターンTD！！ ${defTeam.abbr} がボールを弾いてそのままエンドゾーンへ！`,
            `🎉 パントブロックTD！！ ${defTeam.abbr} (+6点)`,
            '全力ラッシュが見事炸裂！PAT（エクストラポイント）へ！'
          );
          return;
        } else {
          fxWait = triggerPlayFX(false, 'punt_block', defTeam, `💥 パントブロック大成功！！ ${defTeam.abbr} が敵陣${100 - recSpot}YDで攻撃権奪取！`);
          if (match.halfSwitchPending && !match.gameOver) { handleHalftimeTransition(); return; }
          switchPossession(recSpot);
          setupFormation(); updateScoreboardUI(); renderGameFiltersAndPlays();
          setTicker(`🔥 パントブロック成功！！ ${defTeam.abbr} がボールを弾き飛ばした！`, `絶好のフィールドポジション（敵陣${100 - recSpot}YD）から攻撃開始！`, '#facc15');
        }
        if (match.halfSwitchPending && !match.gameOver) { handleHalftimeTransition(); return; }
        scheduleAutoNextSnap(Math.max(1400, fxWait + 300));
      });
      return;
    } else if (bRoll < blockProb + roughProb) {
      // ラフィング・ザ・キッカー反則（15YD前進＋オートマチック1stダウン）
      playKickingVisualAnim({
        kind:'punt', distYd:36, hasReturn:false, returnYd:0, isReturnTD:false,
        kickerRef:pP, kickerRole:'P', snapperRef:lsP, returnerRef:prP, returnerRole:'PR',
        driftX: 0, tagText: 'FLAG! ROUGHING THE KICKER (+15YD)', tagColor: '#facc15'
      }, () => {
        SoundEngine.playWhistle('turnover');
        if (retSidePunt === 'user') { match.penalties.user++; match.penalties.userYds += 15; }
        else { match.penalties.opp++; match.penalties.oppYds += 15; }
        match.losYard = Math.min(99, match.losYard + 15);
        match.down = 1; match.toGo = Math.min(10, 100 - match.losYard);
        match.clockStopped = true;
        let fxWait = 0;
        if (AssetManager.getSrc('cutin_penalty')) {
          fxWait = triggerPlayFX(false, 'penalty', defTeam, '🚩 ラフィング・ザ・キッカー (15YD罰退・オート1stダウン)');
        }
        setupFormation(); updateScoreboardUI(); renderGameFiltersAndPlays();
        setTicker(`🚩 ラフィング・ザ・キッカー反則！ (+15YD / オート1stダウン)`, 'ブロック狙いの突進がパンターに接触し相手に攻撃権継続！', '#facc15');
        scheduleAutoNextSnap(Math.max(1300, fxWait + 250));
      });
      return;
    }
    // ブロック失敗・反則なし → リターナー不在のためそのままバウンドダウン
  }

  // NFL実績準拠：Gross 45〜48YD / TB 約6〜8% / IN20% リーグ平均約40%・優秀パンター45〜55%超
  const puntSide = match.possession;
  let subNote = '';
  let land;
  const maxDist = Math.round((37 + (pwr / 100) * 16.5 + lsBonus) * (kWth.fgMod || 1.0));
  if (puntMode === 'coffin' || match.losYard >= 38) {
    const tbRisk = Math.max(0.04, Math.min(0.15, (puntMode === 'coffin' ? 0.065 : 0.105) - ((tha - 75) * 0.0022)));
    if (Math.random() < tbRisk) {
      land = 100 + randIntRange(1, 5);
    } else {
      const accTight = Math.max(3.4, 6.4 - ((tha - 72) * 0.09));
      const aimLand = (puntMode === 'coffin' ? 91.5 : 88.2) + Math.max(-3.0, Math.min(4.0, (tha - 75) * 0.22));
      land = Math.round(Math.min(99, Math.max(match.losYard + 22, randGaussianNfl(aimLand, accTight))));
    }
    if (puntMode === 'coffin') subNote = '【コフィンコーナー狙い】';
  } else {
    const rawDist = Math.round(randGaussianNfl(Math.min(50.5, maxDist), 4.8));
    land = match.losYard + Math.max(26, rawDist);
  }
  const dist = Math.max(22, land - match.losYard);

  let newLos = 20;
  let hasReturn = false;
  let returnYd = 0;
  let isReturnTD = false;
  let isMuffed = false;
  let outcomeTxt = '';

  if (land >= 100) {
    newLos = 20;
    outcomeTxt = 'タッチバック → 相手自陣20YDから';
  } else {
    const catchSpot = 100 - land;
    const isWetW = weather && ['light_rain','heavy_rain','storm','blizzard','light_snow'].includes(weather.type);
    const muffBase = returnStrategy === 'safe' ? 0.002 : (returnStrategy === 'trick' ? 0.068 : (returnStrategy === 'block' ? 0.0 : 0.016));
    const muffProb = muffBase * (isWetW ? 1.35 : 1.0) * (rsTrait.muffResist || 1.0);

    if (returnStrategy === 'block') {
      newLos = Math.max(2, catchSpot);
      outcomeTxt = `ブロック不発・そのままダウン (自陣${newLos}YDから)`;
    } else if (Math.random() < muffProb) {
      isMuffed = true;
      newLos = Math.min(98, Math.max(5, land));
      outcomeTxt = `💥 パント捕球ミス（マフ）！ 蹴り側 ${offTeam.abbr} が敵陣${100 - newLos}YDでリカバー！`;
    } else {
      const fairCatchProb = returnStrategy === 'safe' ? 0.88 : (returnStrategy === 'trick' ? 0.14 : (puntMode === 'coffin' ? 0.62 : 0.44));
      if (catchSpot <= 10 || Math.random() < fairCatchProb) {
        newLos = Math.max(2, catchSpot);
        const stratLbl = returnStrategy === 'safe' ? '🛡️セーフ・フェアキャッチ' : 'フェアキャッチ／ダウン';
        outcomeTxt = `${stratLbl} (${newLos <= 20 ? '🔥インサイド20！' : ''}自陣${newLos}YDから)`;
      } else {
        hasReturn = true;
        const prSkill = ((prP.stats.agi || 75) + (prP.stats.spd || 75)) / 2;
        const stratAdd = (['wall','wall_left','wall_right','counter'].includes(returnStrategy)) ? 2.4 : ((['trick','reverse','lateral'].includes(returnStrategy)) ? 5.2 : -1.5);
        const tdChance = (['trick','reverse','lateral'].includes(returnStrategy) ? 0.055 : (['wall','wall_left','wall_right','counter'].includes(returnStrategy) ? 0.024 : 0.004)) + (rsTrait.tdBonus || 0) + Math.max(0, (prSkill - 80) * 0.0012);

        if (Math.random() < tdChance) {
          isReturnTD = true;
          returnYd = Math.max(25, 100 - catchSpot);
          newLos = 100;
          outcomeTxt = `🎉 PR #${prP.num} ${prP.name} が${returnYd}YDパントリターンTD！！`;
        } else if (returnStrategy === 'trick' && Math.random() < 0.24) {
          // トリック失敗でロス
          returnYd = -randIntRange(1, 5);
          newLos = Math.max(2, catchSpot + returnYd);
          outcomeTxt = `🎭 逆サイド展開を読まれ ${returnYd}YDロス → 自陣${newLos}YDから`;
        } else {
          const baseRet = 2.5 + (Math.random() + Math.random() + Math.random()) * 5.6 + (prSkill - 75) * 0.15 + stratAdd + (rsTrait.prBonusYd || 0);
          returnYd = Math.max(1, Math.min(58, Math.round(baseRet)));
          newLos = Math.min(82, catchSpot + returnYd);
          const sName = returnStrategy === 'wall' ? '⚡ウォール' : (returnStrategy === 'trick' ? '🎭クロスフィールド' : '🛡️セーフ');
          outcomeTxt = `${sName}リターン！ PR #${prP.num} が +${returnYd}YD → 自陣${newLos}YDから`;
        }
      }
    }
  }

  const puntCatchSpot = land >= 100 ? 20 : Math.max(1, 100 - land);
  const puntAimX = puntMode === 'coffin' ? ((Math.random() < 0.5 ? -1 : 1) * 14.5) : ((Math.random() - 0.5) * 10.0);
  playKickingVisualAnim({
    kind:'punt', distYd:dist, hasReturn, catchSpot: puntCatchSpot, returnYd: Math.max(0, returnYd), isReturnTD,
    isTouchback: (land >= 100), isMuffed, puntMode, returnStrategy, aimOffsetX: puntAimX,
    retLateral: returnStrategy === 'trick' ? -13 : (returnStrategy === 'wall' ? 10 : 2),
    kickerRef:pP, kickerRole:'P', snapperRef:lsP, returnerRef:prP, returnerRole:'PR',
    driftX: (kWth.crossDrift || 0) * 0.8,
    tagText: isMuffed ? 'MUFFED PUNT! TURNOVER!' : (land >= 100 ? 'TOUCHBACK' : `PUNT ${dist}YD → 自陣${newLos}YD`),
    tagColor: isMuffed ? '#ef4444' : (newLos <= 19 ? '#4ade80' : '#38bdf8')
  }, (phys) => {
    advanceClock(10);
    let fxWait = 0;
    const isPhysMuff = !!(isMuffed || (phys && phys.isMuffed));
    const didReturn = !!(hasReturn && !isPhysMuff && !(phys && phys.bounced));
    const actRetYds = (didReturn && phys) ? phys.returnYd : (didReturn ? returnYd : 0);
    const actNewLos = (didReturn && phys) ? phys.startYd : (isPhysMuff ? Math.min(98, Math.max(5, land)) : newLos);
    const actRetTD  = didReturn ? !!(phys && phys.isTD) : false;
    const isTB = (land >= 100);
    const netPuntYd = isTB ? (dist - 20) : (actRetTD ? (dist - actRetYds) : (dist - Math.max(0, actRetYds)));
    recordPuntStat(puntSide, offTeam, pP, dist, netPuntYd, isTB, actRetTD ? 99 : actNewLos, !isPhysMuff && !actRetTD);
    if (isPhysMuff) {
      SoundEngine.playWhistle('turnover');
      fxWait = triggerPlayFX(false, 'fumble', offTeam, `💥 パント捕球ミス（マフ）！ ${offTeam.abbr} が敵陣で攻撃権継続！`);
      if (match.halfSwitchPending && !match.gameOver) { handleHalftimeTransition(); return; }
      match.down = 1; match.toGo = Math.min(10, 100 - actNewLos); match.losYard = actNewLos;
      setupFormation(); updateScoreboardUI(); renderGameFiltersAndPlays();
      setTicker(`💥 マフ・パント！ ${offTeam.abbr} がリカバー！`, `PR #${prP.num} が捕球ミスし ${offTeam.abbr} が攻撃権奪取！`, '#ef4444');
    } else if (actRetTD) {
      recordReturnStat(retSidePunt, defTeam, prP, Math.max(1, actRetYds), true);
      handleSpecialTeamsTdWithPat(
        retSidePunt, defTeam, 'punt_return',
        `🎉 パントリターンTD！！ PR #${prP.num} ${prP.name} が密集を切り裂き${actRetYds}YD独走！`,
        `🎉 パントリターンTD！！ PR #${prP.num} (+6点)`,
        `PR #${prP.num} ${prP.name} が${actRetYds}YDパントリターンTD！！ PATへ！`
      );
      return;
    } else {
      let finalOutTxt = outcomeTxt;
      if (hasReturn) {
        recordReturnStat(retSidePunt, defTeam, prP, Math.max(0, actRetYds), false);
        const sName = returnStrategy === 'wall' ? '⚡ウォール' : (returnStrategy === 'trick' ? '🎭クロスフィールド' : '🛡️セーフ');
        finalOutTxt = `${sName}リターン！ PR #${prP.num} が ${actRetYds >= 0 ? '+' : ''}${actRetYds}YD${phys && phys.isOob ? ' (OOB)' : ''} → 自陣${actNewLos}YDから`;
        if (actRetYds >= 18 && AssetManager.getSrc('cutin_punt_return')) {
          fxWait = triggerPlayFX(false, 'punt_return', defTeam, `⚡ ビッグパントリターン！ PR #${prP.num} ${prP.name} が +${actRetYds}YD独走！`);
        }
      }
      if (match.otState && checkOvertimeResolution('punt', null)) { finalizeEndedMatchUI(); return; }
      if (match.otPending && !match.gameOver) { startOvertimeFlow(); return; }
      if (match.gameOver) { finalizeEndedMatchUI(); return; }
      if (match.halfSwitchPending && !match.gameOver) { handleHalftimeTransition(); return; }
      switchPossession(actNewLos);
      setupFormation(); updateScoreboardUI(); renderGameFiltersAndPlays();
      setTicker(`🦶 パント${subNote} ${dist}YD (P #${pP.num})`, finalOutTxt, '#38bdf8');
    }
    if (match.halfSwitchPending && !match.gameOver) { handleHalftimeTransition(); return; }
    scheduleAutoNextSnap(Math.max(1300, fxWait + 250));
  });
}

function openFieldGoalChoiceModal() {
  if (isSimulating || match.gameOver || halftimeAnimState || match.possession !== 'user') return;
  if (match.autoMode) { executeFieldGoal('normal'); return; }
  const uTeam = getTeam(appState.userTeamId);
  const kP = getSpecialistPlayer(uTeam, 'K');
  const lsP = getSpecialistPlayer(uTeam, 'LS');
  const unlocks = getKickingUnlocks(uTeam);
  const kickDist = (100 - match.losYard) + 17;
  const kWth = getEffectiveWeatherForTeam(uTeam, weather);
  const maxRange = Math.round((39 + ((kP.stats.pwr || 75) / 100) * 25) * kWth.fgMod);
  const estNormPct = Math.round(Math.max(5, Math.min(99, (((0.94 - Math.max(0, (kickDist - 30) * 0.017)) * (0.76 + ((kP.stats.tha || 75) / 100) * 0.30)) * kWth.fgMod * (kickDist > maxRange ? 0.22 : 1.0)) * 100)));
  const estPwrPct = Math.round(Math.max(5, Math.min(95, (((0.94 - Math.max(0, (kickDist - 30) * 0.017)) * (0.76 + ((kP.stats.tha || 75) / 100) * 0.30) - 0.06) * kWth.fgMod * (kickDist > maxRange + 5 ? 0.22 : 1.0)) * 100)));
  openSpecialTeamsOverlay({
    title: `🎯 フィールドゴール戦術選択 (${kickDist}YD)`,
    subtitle: `キッカー(K): #${kP.num} ${kP.name} (PWR ${valToRank(kP.stats.pwr)} / THA ${valToRank(kP.stats.tha)}) • LS #${lsP.num}`,
    statsNote: `最大射程 ${maxRange}YD • 本日: ${formatFgPatSummaryCell((match.gameStats && match.gameStats.user) || {})}`,
    cancellable: true,
    options: [
      { title:`🎯 通常FG（精度重視・標準軌道）`, tag:'STANDARD FG', theme:'pb-theme-st-kick', badge:`成功目安 ${estNormPct}%`, unlocked:true,
        desc:'安定した角度と精度で確実に3点を狙う王道フィールドゴール。',
        meta:`距離 ${kickDist}YD / 標準射程 ${maxRange}YD`,
        onSelect: () => executeFieldGoal('normal') },
      { title:`🚀 ロングFG狙い（低弾道・最大飛距離 +5YD）`, tag:'POWER FG', theme:'pb-theme-long', badge:`目安 ${estPwrPct}%`,
        unlocked: unlocks.fg.power.ok, req: unlocks.fg.power.req,
        desc:'飛距離を+5YD伸ばす強打キック。50YD超の長距離戦向け（精度はわずかに低下）。',
        meta:`拡張射程 ${maxRange + 5}YD / K PWR ${valToRank(kP.stats.pwr)}`,
        onSelect: () => executeFieldGoal('power') },
      { title:'🎭 フェイクFG・ホルダーパス', tag:'FAKE FG PASS', theme:'pb-theme-special', badge:'奇襲解放',
        unlocked: unlocks.fg.fake_pass.ok, req: unlocks.fg.fake_pass.req,
        desc:'ホルダーが立ち上がりブロックから抜けたTE/WRへパスを通し1stダウン／TDを狙う。',
        meta:`残り ${match.toGo}YD / ST総合 ${valToRank(calcTeamRatings(uTeam).specialTeams)}`,
        onSelect: () => executeFakeSpecialPlay('fake_fg_pass') },
      { title:'🎭 フェイクFG・キッカーオプションラン', tag:'FAKE FG RUN', theme:'pb-theme-st-risk', badge:'上級解放',
        unlocked: unlocks.fg.fake_run.ok, req: unlocks.fg.fake_run.req,
        desc:'キッカーとホルダーが外へロールアウトして1stダウン突破を狙う奇襲ラン。',
        meta:`残り ${match.toGo}YD / 失敗時は攻守交代`,
        onSelect: () => executeFakeSpecialPlay('fake_fg_run') }
    ]
  });
}

function executeFieldGoal(fgMode = 'normal') {
  if (isSimulating || match.gameOver || halftimeAnimState) return;
  SoundEngine.playWhistle('snap');
  const offTeam = getActiveOffTeam();
  const kickDist = (100 - match.losYard) + 17;
  const kP = getSpecialistPlayer(offTeam, 'K');
  const lsP = getSpecialistPlayer(offTeam, 'LS');
  const kWth = getEffectiveWeatherForTeam(offTeam, weather);
  const rangeBonus = fgMode === 'power' ? 5 : 0;
  const accPenalty = fgMode === 'power' ? 0.06 : 0;
  const lsBonus = ((lsP.stats.tha || 72) - 72) * 0.002;
  const maxRange = (39 + ((kP.stats.pwr || 75) / 100) * 25 + rangeBonus) * kWth.fgMod;
  const icePen = match.defIceKicker ? 0.04 : 0;
  match.defIceKicker = false;
  let prob = ((0.94 - Math.max(0, (kickDist - 30) * 0.017)) * (0.76 + ((kP.stats.tha || 75) / 100) * 0.30) + lsBonus - accPenalty - icePen) * kWth.fgMod;
  if (kickDist > maxRange) prob *= 0.22;
  const isGood = Math.random() < prob;

  const fgSide = match.possession;
  const isShortMiss = (!isGood && kickDist > maxRange);
  playKickingVisualAnim({
    kind:'fg', distYd:kickDist, hasReturn:false, shortMiss:isShortMiss,
    kickerRef:kP, kickerRole:'K', snapperRef:lsP,
    driftX: kWth.crossDrift || 0,
    missOffsetX: isGood ? 0 : (isShortMiss ? 0 : (Math.random() < 0.5 ? -6.5 : 6.5)),
    tagText: isGood ? `FG GOOD! (${kickDist}YD)` : (isShortMiss ? `FG SHORT! (${kickDist}YD)` : `FG WIDE! (${kickDist}YD)`),
    tagColor: isGood ? '#4ade80' : '#f87171'
  }, () => {
    advanceClock(8);
    recordFgPatStat(fgSide, offTeam, kP, 'fg', kickDist, isGood);
    if (isGood) {
      SoundEngine.playMelody('bigplay');
      if (fgSide === 'user') match.userScore += 3; else match.oppScore += 3;
      updateScoreboardUI();
      setTicker(`🎯 フィールドゴール成功！ (${kickDist}YD / +3点 / K #${kP.num})`, `${weather.label} (${kWth.rw ? kWth.rw.relLabel + kWth.rw.speed + 'm/s' : '無風'})の中、見事成功！キックオフへ！`, '#4ade80');
      const otDoneFg = !!(match.otState && checkOvertimeResolution('score_kickoff', fgSide));
      const nextAfterFg = () => {
        if (otDoneFg || match.gameOver) { finalizeEndedMatchUI(); return; }
        if (match.otPending && !match.gameOver) { startOvertimeFlow(); return; }
        if (match.halfSwitchPending && !match.gameOver) { handleHalftimeTransition(); return; }
        openKickoffChoiceModal(fgSide, 'FG後のキックオフ');
      };
      if ((kickDist >= 40 || (match.quarter === 4 && match.clockSec <= 180)) && AssetManager.getSrc('cutin_fg_clutch')) {
        triggerPlayFX(false, 'fg', offTeam, `🎯 クラッチFG成功！ ${kickDist}YD (K #${kP.num} ${kP.name})`, nextAfterFg);
      } else {
        setTimeout(nextAfterFg, match.autoMode ? 350 : 600);
      }
      return;
    } else {
      SoundEngine.playWhistle('end');
      if (match.otState && checkOvertimeResolution('fg_miss', null)) { finalizeEndedMatchUI(); return; }
      switchPossession(Math.min(80, Math.max(20, 100 - match.losYard)));
      setTicker(`❌ フィールドゴール失敗... (${kickDist}YD / K #${kP.num})`, `${kWth.rw && kWth.rw.speed > 0 ? kWth.rw.relLabel + kWth.rw.speed + 'm/s' : weather.label}の影響か外れ攻守交代`, '#f87171');
    }
    if (match.otPending && !match.gameOver) { startOvertimeFlow(); return; }
    if (match.gameOver) { finalizeEndedMatchUI(); return; }
    if (match.halfSwitchPending && !match.gameOver) { handleHalftimeTransition(); return; }
    setupFormation(); updateScoreboardUI(); renderGameFiltersAndPlays();
    scheduleAutoNextSnap(1300);
  });
}

// =========================================================================
// 6.5 ビッグプレイ(26種) ＆ タッチダウン(26種) イラスト・アニメーション演出エンジン
// =========================================================================
const BIGPLAY_ANIMS = [
  // [id, title, tag, animClass, artType]
  ['bp_lightning',   '⚡ ライトニング・スプリント！',     'run',   'fx-anim-dash',  'bolt'],
  ['bp_ankle',       '👟 アンクルブレイカー！',           'break', 'fx-anim-shake', 'juke'],
  ['bp_truck',       '💥 トラック・パワー突破！',         'break', 'fx-anim-shake', 'impact'],
  ['bp_stiffarm',    '💪 スティフアーム粉砕！',           'break', 'fx-anim-dash',  'fist'],
  ['bp_spinmove',    '🌀 スピンムーブ華麗回避！',         'break', 'fx-anim-pulse', 'spiral'],
  ['bp_hurdle',      '🦘 ハードル・リープ！',             'run',   'fx-anim-float', 'leap'],
  ['bp_jet',         '🚀 ジェット・アクセラレーション！', 'run',   'fx-anim-dash',  'rocket'],
  ['bp_laser',       '🎯 レーザービーム・パス！',         'pass',  'fx-anim-dash',  'laser'],
  ['bp_onehand',     '🙌 ワンハンド・ミラクルキャッチ！', 'pass',  'fx-anim-float', 'catch'],
  ['bp_divecatch',   '🦅 ダイビング・スーパーキャッチ！', 'pass',  'fx-anim-dash',  'dive'],
  ['bp_moss',        '👑 空中戦・ハイポイント制圧！',     'pass',  'fx-anim-float', 'crown'],
  ['bp_sideline',    '📐 サイドライン・トゥータップ！',   'pass',  'fx-anim-pulse', 'target'],
  ['bp_bomb',        '☄️ ディープ・メテオボム！',         'pass',  'fx-anim-dash',  'meteor'],
  ['bp_thread',      '🪡 針の穴を通す精密スロー！',       'pass',  'fx-anim-pulse', 'laser'],
  ['bp_sack_crush',  '🔨 アイアン・サッククラッシュ！',   'sack',  'fx-anim-shake', 'impact'],
  ['bp_blindside',   '🌪️ ブラインドサイド・ブリッツ！',   'sack',  'fx-anim-shake', 'storm'],
  ['bp_strip',       '🔥 ストリップ・ファンブル奪取！',   'tov',   'fx-anim-shake', 'burst'],
  ['bp_pick_hawk',   '🦅 ボールホーク・インターセプト！', 'tov',   'fx-anim-pulse', 'hawk'],
  ['bp_jump_route',  '⚡ ルート先読み・電光ピック！',     'tov',   'fx-anim-dash',  'bolt'],
  ['bp_wall',        '🧱 鉄壁ディフェンス・ハードヒット！', 'sack',  'fx-anim-shake', 'shield'],
  ['bp_clutch_1st',  '⏱️ クラッチ・ファーストダウン！',   'clutch','fx-anim-pulse', 'clock'],
  ['bp_chains',      '⛓️ ムーブ・ザ・チェーンズ！',       'any',   'fx-anim-dash',  'chain'],
  ['bp_fire_drive',  '🔥 モメンタム完全掌握！',           'any',   'fx-anim-pulse', 'flame'],
  ['bp_helm_clash',  '🏈 ヘルメット激突ビッグプレイ！',   'any',   'fx-anim-shake', 'helmets'],
  ['bp_roar',        '🏟️ スタジアム大歓声爆発！',         'any',   'fx-anim-pulse', 'stadium'],
  ['bp_star_aura',   '✨ スーパースター覚醒プレイ！',     'clutch','fx-anim-float', 'star']
];

const TD_ANIMS = [
  ['td_spike',       '💥 グロンコ風・爆裂スパイクTD！',   'run',    'fx-anim-shake', 'spike'],
  ['td_fireworks',   '🎆 スタジアム大花火タッチダウン！', 'any',    'fx-anim-pulse', 'fireworks'],
  ['td_pylon_dive',  '🦅 パイロン・ダイブTD！！',         'run',    'fx-anim-dash',  'dive'],
  ['td_confetti',    '🎉 紙吹雪＆祝福シャワーTD！',       'any',    'fx-anim-float', 'confetti'],
  ['td_helmet_sal',  '🏈 チームヘルメット栄光掲揚TD！',   'any',    'fx-anim-pulse', 'helmets'],
  ['td_crown',       '👑 キング降臨・ロイヤルTD！',       'clutch', 'fx-anim-float', 'crown'],
  ['td_rocket',      '🚀 ロケット打ち上げ・ビッグTD！',   'pass',   'fx-anim-float', 'rocket'],
  ['td_laser_td',    '🎯 完璧レーザー・エンドゾーンTD！', 'pass',   'fx-anim-dash',  'laser'],
  ['td_meteor',      '☄️ 超ロング・メテオボムTD！！',     'pass',   'fx-anim-dash',  'meteor'],
  ['td_lightning',   '⚡ 電光石火・サンダーランTD！',     'run',    'fx-anim-dash',  'bolt'],
  ['td_bulldozer',   '🚜 ブルドーザー・パワー突破TD！',   'run',    'fx-anim-shake', 'impact'],
  ['td_backflip',    '🤸 エンドゾーン・バックフリップTD！','run',   'fx-anim-float', 'leap'],
  ['td_lambeau',     '🏟️ スタンド飛び込み・リープTD！',   'any',    'fx-anim-float', 'stadium'],
  ['td_wave',        '🌊 観客総立ち・ビッグウェーブTD！', 'any',    'fx-anim-pulse', 'wave'],
  ['td_clutch_ice',  '🧊 アイス・イン・マイ・ベインズTD！','clutch','fx-anim-pulse', 'clock'],
  ['td_comeback',    '🔥 劇的逆転・カムバックTD！！',     'clutch', 'fx-anim-shake', 'flame'],
  ['td_star_burst',  '🌟 銀河級スーパースターTD！',       'any',    'fx-anim-pulse', 'star'],
  ['td_trophy',      '🏆 チャンピオン級・決定打TD！',     'clutch', 'fx-anim-float', 'trophy'],
  ['td_cannon',      '💣 タッチダウン・キャノン砲発射！', 'any',    'fx-anim-shake', 'burst'],
  ['td_spotlight',   '🔦 スポットライト独占TD！',         'pass',   'fx-anim-pulse', 'spotlight'],
  ['td_team_huddle', '🤝 チーム一丸セレブレーションTD！', 'any',    'fx-anim-pulse', 'chain'],
  ['td_wings',       '🪽 天空飛翔・ウィングTD！',         'pass',   'fx-anim-float', 'hawk'],
  ['td_tornado',     '🌪️ 竜巻ディフェンス粉砕TD！',       'run',    'fx-anim-shake', 'storm'],
  ['td_golden_ball', '🏈 黄金のフットボール降臨TD！',     'any',    'fx-anim-float', 'goldball'],
  ['td_shield_win',  '🛡️ 絶対王者エンブレムTD！',         'any',    'fx-anim-pulse', 'shield'],
  ['td_encore',      '🎶 ビクトリー・ファンファーレTD！', 'any',    'fx-anim-float', 'confetti']
];

function extractFXActorInfo(team, subText, categoryTag, isTD) {
  let num = null, role = null;
  if (subText) {
    const m1 = String(subText).match(/(QB|RB|WR|TE|DL|LB|CB|DB|FS|SS|S|KR|PR|K|P|LS)\s*#(\d+)/i);
    if (m1) { role = m1[1].toUpperCase(); num = m1[2]; }
    else {
      const m2 = String(subText).match(/#(\d+)/);
      if (m2) num = m2[1];
    }
  }
  if (!num && ball && ball.holder && isTD) {
    num = ball.holder.num; role = ball.holder.role;
  }
  if (!num) {
    const defPos = categoryTag === 'sack' ? 'DL' : (categoryTag === 'tov' ? 'DB' : (categoryTag === 'run' ? 'RB' : 'WR'));
    const p = getPosPlayer(team, defPos, 0);
    num = p ? p.num : (categoryTag === 'sack' ? 99 : 88);
    role = p ? p.pos : defPos;
  }
  if (!role) {
    role = categoryTag === 'sack' ? 'DL' : (categoryTag === 'tov' ? 'DB' : (categoryTag === 'run' ? 'RB' : 'WR'));
  }
  return { num: String(num), role };
}

function buildFXIllustrationSVG(artType, team, isTD, actor = { num:'88', role:'WR' }, categoryTag = 'pass') {
  const uid = (++_logoUidSeq);
  const c1 = team.color1 || '#2563eb';
  const c1Lite = shadeHex(c1, 48);
  const c1Dark = shadeHex(c1, -44);
  const c2 = (team.color2 && team.color2.toLowerCase() !== c1.toLowerCase()) ? team.color2 : '#facc15';
  const cHi = (c2 === '#000000' || c2 === '#111827') ? '#facc15' : c2;
  const helm = createHelmetSVG(team, 76, 'right');
  const helmInner = helm.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
  const logo = createTeamLogoSVG(team, 64);
  const logoInner = logo.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');

  // 1. 背景レイヤー（スピード集中線・スタジアム照明・エンドゾーン芝＆チームロゴ透かし）
  const speedLines = `<g stroke="#ffffff" stroke-linecap="round" opacity="0.22">
    <line x1="6" y1="22" x2="68" y2="38" stroke-width="2.5"/>
    <line x1="2" y1="54" x2="56" y2="58" stroke-width="1.8"/>
    <line x1="8" y1="92" x2="64" y2="82" stroke-width="2.4"/>
    <line x1="262" y1="20" x2="200" y2="36" stroke-width="2.5"/>
    <line x1="266" y1="56" x2="210" y2="60" stroke-width="1.8"/>
    <line x1="260" y1="96" x2="204" y2="84" stroke-width="2.4"/>
  </g>`;

  const endzoneStage = isTD ? `
    <polygon points="18,144 48,108 220,108 250,144" fill="${c1}" stroke="#ffffff" stroke-width="2.2"/>
    <line x1="48" y1="108" x2="220" y2="108" stroke="#facc15" stroke-width="3.5"/>
    <g transform="translate(106, 110) scale(0.88, 0.45)" opacity="0.55">${logoInner}</g>
  ` : `
    <polygon points="22,144 54,114 214,114 246,144" fill="#15803d" stroke="rgba(255,255,255,0.45)" stroke-width="1.6"/>
    <line x1="42" y1="126" x2="226" y2="126" stroke="rgba(255,255,255,0.35)" stroke-width="1.4" stroke-dasharray="6,4"/>
  `;

  // 2. シーン別イラストレイヤー（ラン独走 / ダイビングTD / ディープパス捕球 / サック / インターセプト / クラッチ）
  let actionScene = '';
  const jerseyBody = `
    <!-- 選手ダイナミック・アクションボディ（ユニフォーム＆背番号連動） -->
    <g class="fx-svg-charge">
      <!-- 胴体ショルダーパッド＆ジャージ -->
      <path d="M96 64 C108 54 142 54 154 64 L148 104 L102 104 Z" fill="${c1}" stroke="${cHi}" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M98 68 L112 72 L110 86 L97 82 Z M152 68 L138 72 L140 86 L153 82 Z" fill="${cHi}"/>
      <!-- 背番号ビッグプリント -->
      <text x="125" y="88" text-anchor="middle" font-family="Impact,'Arial Black',sans-serif" font-size="23" font-weight="900" fill="#ffffff" stroke="#090e17" stroke-width="1.6" paint-order="stroke">#${actor.num}</text>
      <!-- ポジションタグ -->
      <rect x="110" y="94" width="30" height="12" rx="3" fill="#090e17" stroke="${cHi}" stroke-width="1"/>
      <text x="125" y="102.5" text-anchor="middle" font-size="7.5" font-weight="900" fill="#fde047" font-family="sans-serif">${actor.role}</text>
      <!-- チームヘルメット -->
      <g transform="translate(88, 12) scale(0.95)">${helmInner}</g>
    </g>
  `;

  if (artType === 'dive' || (isTD && categoryTag === 'run' && artType === 'pylon_dive')) {
    // パイロン・ダイブTDシーン
    actionScene = `
      <rect x="214" y="84" width="8" height="32" rx="2" fill="#f97316" stroke="#ffffff" stroke-width="1.5"/>
      <g transform="rotate(-18 128 76)">${jerseyBody}</g>
      <!-- 伸ばした腕とフットボールがパイロンをかすめる -->
      <path d="M150 66 L198 76" stroke="#d9a47c" stroke-width="7.5" stroke-linecap="round"/>
      <ellipse cx="204" cy="78" rx="15" ry="9" transform="rotate(-14 204 78)" fill="#92400e" stroke="#fef3c7" stroke-width="2"/>
      <line x1="197" y1="79" x2="211" y2="76" stroke="#fff" stroke-width="1.8"/>
    `;
  } else if (categoryTag === 'pass' || artType === 'catch' || artType === 'laser' || artType === 'meteor') {
    // ディープパス捕球・レーザービームシーン
    actionScene = `
      <path d="M16 32 Q112 10 184 42" fill="none" stroke="#38bdf8" stroke-width="6" opacity="0.45" stroke-linecap="round"/>
      <path d="M16 32 Q112 10 184 42" fill="none" stroke="#fef08a" stroke-width="2.6" stroke-dasharray="6,4" stroke-linecap="round"/>
      ${jerseyBody}
      <!-- ハイポイント両手キャッチ -->
      <path d="M148 64 L178 44 M102 64 L168 48" stroke="#d9a47c" stroke-width="6.5" stroke-linecap="round"/>
      <ellipse cx="182" cy="43" rx="15" ry="9" transform="rotate(-24 182 43)" fill="#92400e" stroke="#fef3c7" stroke-width="2.2"/>
      <line x1="175" y1="45" x2="189" y2="40" stroke="#fff" stroke-width="1.8"/>
    `;
  } else if (categoryTag === 'sack' || artType === 'impact' || artType === 'storm' || artType === 'shield') {
    // QBサック・ハードヒット衝撃波シーン
    actionScene = `
      <circle cx="134" cy="76" r="46" fill="none" stroke="#ef4444" stroke-width="4" class="fx-svg-shock"/>
      <polygon points="134,12 150,44 192,32 164,66 204,90 158,92 142,126 122,92 76,102 104,66 68,36 114,46" fill="#dc2626" opacity="0.55" stroke="#fde047" stroke-width="2.4"/>
      ${jerseyBody}
      <g transform="translate(182, 54) rotate(32)">
        <ellipse cx="0" cy="0" rx="14" ry="8.5" fill="#92400e" stroke="#fff" stroke-width="1.8"/>
      </g>
    `;
  } else if (categoryTag === 'tov' || artType === 'hawk' || artType === 'burst') {
    // インターセプト・ファンブル奪取シーン
    actionScene = `
      <path d="M44 76 C68 38 112 28 156 44" fill="none" stroke="#4ade80" stroke-width="4" stroke-dasharray="5,3"/>
      ${jerseyBody}
      <path d="M148 64 L184 52" stroke="#d9a47c" stroke-width="7" stroke-linecap="round"/>
      <ellipse cx="190" cy="50" rx="15" ry="9" transform="rotate(-15 190 50)" fill="#92400e" stroke="#4ade80" stroke-width="2.4"/>
      <circle cx="190" cy="50" r="22" fill="none" stroke="#4ade80" stroke-width="2.5" class="fx-svg-shock"/>
    `;
  } else {
    // ラン独走・ブレイクタックル・クラッチ英雄シーン
    actionScene = `
      <polygon points="134,10 146,42 182,42 153,62 164,96 134,76 104,96 115,62 86,42 122,42" fill="${cHi}" opacity="0.28"/>
      ${jerseyBody}
      <!-- 小脇に抱えたフットボール＆スティフアーム -->
      <path d="M98 68 L72 60" stroke="#d9a47c" stroke-width="7" stroke-linecap="round"/>
      <circle cx="68" cy="59" r="5" fill="${cHi}"/>
      <ellipse cx="152" cy="76" rx="15" ry="9" transform="rotate(24 152 76)" fill="#92400e" stroke="#fef3c7" stroke-width="2"/>
      <line x1="145" y1="73" x2="159" y2="79" stroke="#fff" stroke-width="1.8"/>
    `;
  }

  // 3. 祝福の花火・紙吹雪・フラッシュライトレイヤー
  const celebrationLayer = isTD ? `
    <g class="fx-svg-confetti">
      <rect x="24" y="18" width="11" height="6" rx="1" transform="rotate(25 24 18)" fill="#facc15"/>
      <rect x="56" y="12" width="10" height="6" rx="1" transform="rotate(-20 56 12)" fill="#38bdf8"/>
      <rect x="206" y="16" width="11" height="6" rx="1" transform="rotate(32 206 16)" fill="#f43f5e"/>
      <rect x="234" y="34" width="10" height="6" rx="1" transform="rotate(-28 234 34)" fill="#4ade80"/>
      <rect x="30" y="68" width="10" height="6" rx="1" transform="rotate(-35 30 68)" fill="${cHi}"/>
      <rect x="228" y="74" width="10" height="6" rx="1" transform="rotate(22 228 74)" fill="#fde047"/>
    </g>
    <g stroke-width="2.4" stroke-linecap="round" opacity="0.88">
      <line x1="42" y1="36" x2="42" y2="18" stroke="#fde047"/><line x1="42" y1="36" x2="58" y2="26" stroke="#38bdf8"/><line x1="42" y1="36" x2="26" y2="26" stroke="#f43f5e"/>
      <line x1="226" y1="34" x2="226" y2="16" stroke="#fde047"/><line x1="226" y1="34" x2="242" y2="24" stroke="#4ade80"/><line x1="226" y1="34" x2="210" y2="24" stroke="#38bdf8"/>
    </g>
    <rect x="74" y="122" width="120" height="22" rx="6" fill="#090e17" stroke="#facc15" stroke-width="2.2"/>
    <text x="134" y="137" text-anchor="middle" font-family="Impact,sans-serif" font-size="14.5" font-weight="900" fill="#fde047" letter-spacing="1.5">TOUCHDOWN!</text>
  ` : `
    <g fill="#ffffff" opacity="0.75">
      <circle cx="34" cy="24" r="2.2"/><circle cx="234" cy="22" r="2.5"/><circle cx="244" cy="52" r="1.8"/><circle cx="22" cy="58" r="1.8"/>
    </g>
  `;

  return `<svg viewBox="0 0 268 152" width="268" height="152" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <radialGradient id="fxbg_${uid}" cx="50%" cy="48%" r="62%">
        <stop offset="0%" stop-color="${c1Lite}" stop-opacity="0.58"/>
        <stop offset="55%" stop-color="${c1}" stop-opacity="0.32"/>
        <stop offset="100%" stop-color="#080d16" stop-opacity="0.05"/>
      </radialGradient>
    </defs>
    <rect width="268" height="152" rx="11" fill="url(#fxbg_${uid})"/>
    ${speedLines}
    ${endzoneStage}
    ${actionScene}
    ${celebrationLayer}
  </svg>`;
}

let fxCloseTimer = null;
function closeFXOverlay() {
  if (fxCloseTimer) { clearTimeout(fxCloseTimer); fxCloseTimer = null; }
  document.getElementById('fx-overlay').classList.remove('open');
  if (typeof fxAutoResumeCb === 'function') {
    const cb = fxAutoResumeCb;
    fxAutoResumeCb = null;
    cb();
  }
}
document.getElementById('fx-overlay').onclick = closeFXOverlay;

function triggerPlayFX(isTD, categoryTag, team, subText, onCompleteCb = null) {
  const pool = isTD ? TD_ANIMS : BIGPLAY_ANIMS;
  let cands = pool.filter(x => x[2] === categoryTag || x[2] === 'any');
  if (cands.length === 0) cands = pool;
  const chosen = cands[Math.floor(Math.random() * cands.length)];
  const [, title, , animCls, artType] = chosen;
  const actor = extractFXActorInfo(team, subText, categoryTag, isTD);

  const overlay = document.getElementById('fx-overlay');
  const card = document.getElementById('fx-card');
  card.className = 'fx-card' + (isTD ? ' is-td' : '');
  const subS = String(subText || '');
  let primaryCands = isTD ? ['cutin_td_dive', 'cutin_td'] : ['cutin_trick'];
  let fallbackCands = isTD ? ['cutin_td'] : ['cutin_trick'];

  if (isTD) {
    if (categoryTag === 'return_td') {
      primaryCands = ['cutin_return_td', 'cutin_kick_return', 'cutin_td_dive'];
      fallbackCands = ['cutin_return_td', 'cutin_td'];
    } else if (categoryTag === 'punt_return') {
      primaryCands = ['cutin_punt_return', 'cutin_return_td', 'cutin_kick_return'];
      fallbackCands = ['cutin_punt_return', 'cutin_return_td', 'cutin_td'];
    } else if (categoryTag === 'punt_block') {
      primaryCands = ['cutin_punt_block', 'cutin_td_dive'];
      fallbackCands = ['cutin_punt_block', 'cutin_td'];
    } else if (categoryTag === 'run') {
      primaryCands = ['cutin_td_run', 'cutin_td_dive', 'cutin_td'];
      fallbackCands = ['cutin_td'];
    } else if (categoryTag === 'pass') {
      primaryCands = ['cutin_td_pass', 'cutin_td_dive', 'cutin_td'];
      fallbackCands = ['cutin_td'];
    } else if (categoryTag === 'clutch') {
      primaryCands = ['cutin_td_clutch', 'crowd_td_ecstasy', 'cutin_playoff_td', 'event_comeback', 'cutin_td'];
      fallbackCands = ['cutin_td'];
    }
  } else {
    if (subS.includes('セーフティ')) {
      primaryCands = ['cutin_safety', 'cutin_sack_2', 'cutin_sack'];
      fallbackCands = ['cutin_sack', 'cutin_trick'];
    } else if (subS.includes('偽装') || subS.includes('ブリッツ')) {
      primaryCands = ['cutin_disguise_blitz', 'cutin_sack_2', 'cutin_sack'];
      fallbackCands = ['cutin_sack', 'cutin_trick'];
    } else if (subS.includes('フェイント') || subS.includes('発動!')) {
      primaryCands = ['cutin_setup_combo', 'cutin_trick', 'cutin_deep_catch'];
      fallbackCands = ['cutin_trick', 'cutin_deep_catch'];
    } else if (subS.includes('2ミニッツ')) {
      primaryCands = ['event_2min_warning', 'event_clutch'];
      fallbackCands = ['event_clutch', 'cutin_trick'];
    } else if (categoryTag === 'sack') {
      primaryCands = ['cutin_sack', 'cutin_sack_2', 'cutin_tackle_hit'];
      fallbackCands = ['cutin_sack', 'cutin_trick'];
    } else if (categoryTag === 'fumble') {
      primaryCands = ['cutin_fumble', 'cutin_fumble_2', 'cutin_tackle_hit'];
      fallbackCands = ['cutin_fumble', 'cutin_int', 'cutin_trick'];
    } else if (categoryTag === 'tov' || categoryTag === 'int') {
      primaryCands = subS.includes('パスカット')
        ? ['cutin_pass_deflect', 'cutin_int_2', 'cutin_int']
        : ['cutin_int', 'cutin_int_2'];
      fallbackCands = ['cutin_int', 'cutin_trick'];
    } else if (categoryTag === 'break' || categoryTag === 'run') {
      primaryCands = ['cutin_run_break', 'cutin_juke_move', 'cutin_tackle_hit'];
      fallbackCands = ['cutin_run_break', 'cutin_trick'];
    } else if (categoryTag === 'pass') {
      primaryCands = ['cutin_deep_catch', 'cutin_onehand_catch', 'cutin_setup_combo'];
      fallbackCands = ['cutin_deep_catch', 'cutin_trick'];
    } else if (categoryTag === 'fg') {
      primaryCands = subS.includes('失敗') ? ['cutin_fg_miss', 'cutin_fg_clutch'] : ['cutin_fg_clutch'];
      fallbackCands = ['cutin_fg_clutch', 'cutin_trick'];
    } else if (categoryTag === 'penalty') {
      primaryCands = ['cutin_penalty'];
      fallbackCands = ['cutin_penalty'];
    } else if (categoryTag === 'punt_block') {
      primaryCands = ['cutin_punt_block'];
      fallbackCands = ['cutin_punt_block', 'cutin_trick'];
    } else if (categoryTag === 'onside') {
      primaryCands = ['cutin_onside_recover'];
      fallbackCands = ['cutin_onside_recover', 'cutin_trick'];
    } else if (categoryTag === 'punt_return') {
      primaryCands = ['cutin_punt_return', 'cutin_kick_return', 'cutin_return_td'];
      fallbackCands = ['cutin_punt_return', 'cutin_return_td', 'cutin_trick'];
    } else if (categoryTag === 'goalline') {
      primaryCands = ['cutin_goalline_stand', 'event_redzone', 'event_fourth_down'];
      fallbackCands = ['cutin_goalline_stand', 'event_clutch', 'cutin_trick'];
    } else if (categoryTag === 'crowd_dfense') {
      primaryCands = ['crowd_dfense_board', 'crowd_boo_pressure', 'event_crowd_roar'];
      fallbackCands = ['event_crowd_roar', 'event_clutch', 'cutin_trick'];
    } else if (categoryTag === 'crowd_boo') {
      primaryCands = ['crowd_boo_pressure', 'crowd_dfense_board', 'event_crowd_roar'];
      fallbackCands = ['event_crowd_roar', 'event_clutch', 'cutin_trick'];
    } else if (categoryTag === 'crowd_hype') {
      primaryCands = ['crowd_hype_chance', 'crowd_cheer_squad', 'event_crowd_roar'];
      fallbackCands = ['event_crowd_roar', 'event_redzone', 'cutin_trick'];
    } else if (categoryTag === 'crowd_ecstasy') {
      primaryCands = ['crowd_td_ecstasy', 'crowd_hype_chance', 'event_crowd_roar'];
      fallbackCands = ['event_crowd_roar', 'cutin_td', 'cutin_trick'];
    } else if (categoryTag === 'crowd_tension') {
      primaryCands = ['crowd_clutch_tension', 'event_clutch', 'event_fourth_down'];
      fallbackCands = ['event_clutch', 'cutin_trick'];
    } else if (categoryTag === 'crowd_cheer') {
      primaryCands = ['crowd_cheer_squad', 'crowd_hype_chance', 'event_crowd_roar'];
      fallbackCands = ['event_crowd_roar', 'event_clutch', 'cutin_trick'];
    } else if (categoryTag === 'crowd_roar') {
      primaryCands = ['crowd_hype_chance', 'crowd_cheer_squad', 'event_crowd_roar', 'event_redzone'];
      fallbackCands = ['event_crowd_roar', 'event_clutch', 'cutin_trick'];
    } else if (categoryTag === 'overtime') {
      primaryCands = ['event_overtime', 'event_comeback', 'event_clutch'];
      fallbackCands = ['event_overtime', 'event_clutch'];
    } else if (categoryTag === 'sideline_tablet') {
      primaryCands = ['event_sideline_tablet', 'event_clutch'];
      fallbackCands = ['event_sideline_tablet', 'event_clutch'];
    } else if (categoryTag === 'clutch') {
      primaryCands = subS.includes('4th')
        ? ['event_fourth_down', 'event_clutch']
        : (isPlayoffGameNow() ? ['po_clutch_drive', 'event_clutch', 'event_comeback'] : ['event_clutch', 'event_redzone', 'event_comeback']);
      fallbackCands = ['event_clutch', 'cutin_trick'];
    } else if (categoryTag === 'trick') {
      primaryCands = ['cutin_trick', 'cutin_setup_combo', 'cutin_deep_catch'];
      fallbackCands = ['cutin_trick', 'cutin_deep_catch'];
    }
  }
  const cutinSrc = AssetManager.pickVariantSrc(primaryCands, fallbackCands);
  const stageHtml = cutinSrc
    ? `<div class="fx-art-hero ${animCls}"><img src="${cutinSrc}" alt="Big Play Highlight"><div class="fx-art-hero-badge">${createHelmetSVG(team, 22, 'right')}<span>${team.abbr} #${actor.num} ${actor.role}</span></div></div>`
    : `<div class="fx-stage ${animCls}">${buildFXIllustrationSVG(artType, team, isTD, actor, categoryTag)}</div>`;

  card.innerHTML = `
    <div class="fx-card-inner">
      <div class="fx-kicker">${isTD ? '🏆 TOUCHDOWN CELEBRATION' : '⚡ BIG PLAY HIGHLIGHT'} • ${team.city} ${team.name}</div>
      <div class="fx-title">${title}</div>
      ${stageHtml}
      <div class="fx-sub">${subText}</div>
      <div class="fx-skip">タップで即時スキップ</div>
    </div>
  `;
  if (typeof onCompleteCb === 'function') {
    fxAutoResumeCb = onCompleteCb;
  }
  overlay.classList.add('open');
  if (fxCloseTimer) clearTimeout(fxCloseTimer);
  const durMs = match.autoMode ? (isTD ? 1850 : 1450) : (isTD ? 3400 : 2800);
  fxCloseTimer = setTimeout(closeFXOverlay, durMs);
  return durMs;
}

function setTicker(main, sub, col) {
  const mEl = document.getElementById('ticker-main');
  const sEl = document.getElementById('ticker-sub');
  if (mEl) { mEl.textContent = main; mEl.style.color = col || '#ffffff'; }
  if (sEl) { sEl.textContent = sub || ''; }
  if (match) {
    if (!Array.isArray(match.playByPlayLog)) match.playByPlayLog = [];
    const last = match.playByPlayLog[0];
    if (!last || last.main !== main || last.sub !== (sub || '')) {
      const ord = ['','1st','2nd','3rd','4th'][match.down] || '1st';
      match.playByPlayLog.unshift({
        q: match.quarter || 1,
        clock: formatClock(match.clockSec || 0),
        sit: `${ord}&${match.toGo || 10} ${formatYard(match.losYard || 25)}`,
        score: `${match.userScore}-${match.oppScore}`,
        main: String(main || ''),
        sub: String(sub || ''),
        col: col || '#38bdf8'
      });
      if (match.playByPlayLog.length > 80) match.playByPlayLog.pop();
    }
  }
}

// =========================================================================
// 6.6 コンパクト1行プレイコールバー ＆ 独立フルスクリーンプレイブックUI (v58)
// =========================================================================
let matchPbFormFilter = 'ALL';
let matchPbSubFilter = 'ALL';

function closePlaybookOverlay() {
  const ov = document.getElementById('playbook-overlay');
  if (ov) ov.classList.remove('open');
}

function getPlayCardThemeMeta(play, isOff) {
  if (isOff) {
    if (play.playGroup === 'run' || play.type === 'run') return { cls:'pb-theme-run', ico:'🏃', lbl:'ラン攻撃' };
    if (play.playGroup === 'special' || play.category === 'special') return { cls:'pb-theme-special', ico:'✨', lbl:'PA・トリック' };
    if (play.category === 'short') return { cls:'pb-theme-short', ico:'⚡', lbl:'ショートパス' };
    if (play.category === 'long')  return { cls:'pb-theme-long',  ico:'🚀', lbl:'ロングボム' };
    return { cls:'pb-theme-mid', ico:'🎯', lbl:'ミドルパス' };
  }
  if (play.concept === 'blitz')   return { cls:'pb-theme-blitz',   ico:'🔥', lbl:'ブリッツ' };
  if (play.concept === 'zone' || play.formation === 'Prevent') return { cls:'pb-theme-zone', ico:'🛡️', lbl:'ゾーン守備' };
  if (play.concept === 'runstop') return { cls:'pb-theme-runstop', ico:'🧱', lbl:'ラン警戒' };
  return { cls:'pb-theme-man', ico:'👤', lbl:'マンカバー' };
}

function renderGameFiltersAndPlays() {
  const bar = document.getElementById('playcall-compact-bar');
  if (!bar) return;
  const uTeam = getTeam(appState.userTeamId);
  ensureTeamCoordinators(uTeam);
  const isOff = (match.possession === 'user');
  bar.classList.toggle('is-def', !isOff);

  if (isOff) {
    const allOff = getTeamOffensePlays(uTeam);
    const curP = allOff.find(p => p.id === match.selectedOffPlayId) || allOff[0];
    if (curP && match.selectedOffPlayId !== curP.id) match.selectedOffPlayId = curP.id;
    const ocObj = uTeam.oc;
    const theme = getPlayCardThemeMeta(curP, true);
    const fit = (typeof getPlayRequirementsAndFit === 'function') ? getPlayRequirementsAndFit(curP, true, uTeam) : { rank:'B', fitPct:75 };
    const trSet = new Set((appState.weeklyTraining && appState.weeklyTraining.offIds) || []);
    const isMas = trSet.has(curP.id);
    const adpCurO = evaluatePlayAdaptation(uTeam, getTeam(appState.oppTeamId), curP, true);
    const toBuffBadgeO = (match.offTimeoutBuff && match.offTimeoutBuff.side === 'user') ? '<span class="to-buff-badge">⏱️TO作戦UP+9%</span>' : '';
    const adpBadgeO = toBuffBadgeO + (adpCurO.comboHit
      ? `<span class="adapt-combo-badge">${adpCurO.comboHit.label}</span>`
      : (adpCurO.repeatPen >= 0.04 ? `<span class="adapt-warn-badge">⚠️警戒-${Math.round(adpCurO.repeatPen*100)}%</span>` : ''));
    const st = (appState.playStats && appState.playStats.offense && appState.playStats.offense[curP.id]) || { calls:0, totalYards:0, successes:0 };
    const statBrief = st.calls > 0
      ? `実績: ${st.calls}回 / 平均${(st.totalYards / st.calls).toFixed(1)}YD / 成功${Math.round((st.successes / st.calls) * 100)}%`
      : `OC ${ocObj.name.split(' ').pop()} プレイブック(${allOff.length}種) • ${curP.type === 'run' ? '🏃 ' + curP.primary : '🏈 ' + curP.primary + '→' + curP.secondary}`;

    bar.innerHTML = `
      <div class="pc-compact-info" id="pc-compact-tap" title="タップで独立プレイブック画面を開く">
        <div class="pc-compact-top">
          <span class="step-badge">${theme.ico} ${curP.formation}</span>
          <span style="overflow:hidden;text-overflow:ellipsis;">${curP.name}${isMas ? '<span class="mastery-badge">🔥習熟</span>' : ''}${adpBadgeO}</span>
          <span class="rank-badge rank-${fit.rank}" style="font-size:0.70rem;">${fit.rank}</span>
        </div>
        <div class="pc-compact-sub">${appState.ocDelegate ? `🧠 OC一任中 (${ocObj.name}) — ` : ''}${statBrief}</div>
      </div>
      <button class="pc-delegate-mini ${getControlMode(true) !== 'manual' ? 'on' : ''}" id="pc-del-btn" title="①手動 → ②コーチ提案 → ③フルオート 切替">${getControlMode(true)==='auto'?'🤖③オート':(getControlMode(true)==='coach'?'🧠②コーチ案':'🏈①手動')}</button>
      <button class="pc-open-pb-btn" id="pc-open-pb-btn">${getControlMode(true)==='coach'?'🔄 別のおすすめ':'📖 コール選択'}</button>
    `;
    bar.querySelector('#pc-del-btn').onclick = () => {
      if (isSimulating || match.gameOver) return;
      cycleControlMode(true);
    };
    const openFn = () => { if (!isSimulating && !match.gameOver) openMatchPlaybookModal(); };
    bar.querySelector('#pc-open-pb-btn').onclick = () => {
      if (isSimulating || match.gameOver) return;
      if (getControlMode(true) === 'coach') {
        pickNextCoachRecommendation(true, false);
        setupFormation(); renderGameFiltersAndPlays();
      } else { openFn(); }
    };
    bar.querySelector('#pc-compact-tap').onclick = openFn;
  } else {
    const allDef = getTeamDefensePlays(uTeam);
    const curD = allDef.find(d => d.id === match.selectedDefPlayId) || allDef[0];
    if (curD && match.selectedDefPlayId !== curD.id) match.selectedDefPlayId = curD.id;
    const dcObj = uTeam.dc;
    const theme = getPlayCardThemeMeta(curD, false);
    const fit = (typeof getPlayRequirementsAndFit === 'function') ? getPlayRequirementsAndFit(curD, false, uTeam) : { rank:'B', fitPct:75 };
    const trSet = new Set((appState.weeklyTraining && appState.weeklyTraining.defIds) || []);
    const isMas = trSet.has(curD.id);
    const adpCurD = evaluatePlayAdaptation(uTeam, getTeam(appState.oppTeamId), curD, false);
    const adpBadgeD = adpCurD.comboHit
      ? `<span class="adapt-combo-badge">${adpCurD.comboHit.label}</span>`
      : (adpCurD.repeatPen >= 0.04 ? `<span class="adapt-warn-badge">⚠️読まれ-${Math.round(adpCurD.repeatPen*100)}%</span>` : '');
    const st = (appState.playStats && appState.playStats.defense && appState.playStats.defense[curD.id]) || { calls:0, stops:0, totalYardsAllowed:0 };
    const statBrief = st.calls > 0
      ? `実績: ${st.calls}回 / 被平均${(st.totalYardsAllowed / st.calls).toFixed(1)}YD / 阻止${Math.round((st.stops / st.calls) * 100)}%`
      : `DC ${dcObj.name.split(' ').pop()} 守備ブック(${allDef.length}種) • ${curD.tag}`;

    bar.innerHTML = `
      <div class="pc-compact-info" id="pc-compact-tap" title="タップで独立守備プレイブック画面を開く">
        <div class="pc-compact-top">
          <span class="step-badge def-badge">${theme.ico} ${curD.formation}</span>
          <span style="overflow:hidden;text-overflow:ellipsis;">🛡️ ${curD.name}${isMas ? '<span class="mastery-badge">🔥習熟</span>' : ''}${adpBadgeD}</span>
          <span class="rank-badge rank-${fit.rank}" style="font-size:0.70rem;">${fit.rank}</span>
        </div>
        <div class="pc-compact-sub">${appState.dcDelegate ? `🧠 DC一任中 (${dcObj.name}) — ` : ''}${statBrief}</div>
      </div>
      <button class="pc-delegate-mini ${getControlMode(false) !== 'manual' ? 'on' : ''}" id="pc-del-btn" title="①手動 → ②コーチ提案 → ③フルオート 切替">${getControlMode(false)==='auto'?'🤖③オート':(getControlMode(false)==='coach'?'🧠②コーチ案':'🛡️①手動')}</button>
      <button class="pc-open-pb-btn is-def" id="pc-open-pb-btn">${getControlMode(false)==='coach'?'🔄 別のおすすめ':'🛡️ 守備選択'}</button>
    `;
    bar.querySelector('#pc-del-btn').onclick = () => {
      if (isSimulating || match.gameOver) return;
      cycleControlMode(false);
    };
    const openFn = () => { if (!isSimulating && !match.gameOver) openMatchPlaybookModal(); };
    bar.querySelector('#pc-open-pb-btn').onclick = () => {
      if (isSimulating || match.gameOver) return;
      if (getControlMode(false) === 'coach') {
        pickNextCoachRecommendation(false, false);
        setupFormation(); renderGameFiltersAndPlays();
      } else { openFn(); }
    };
    bar.querySelector('#pc-compact-tap').onclick = openFn;
  }
  if (typeof updateExpandedTacticsHud === 'function') updateExpandedTacticsHud();
}

function openMatchPlaybookModal() {
  window._pmPlaybookCancellable = true;
  if (isSimulating || match.gameOver) return;
  const ov = document.getElementById('playbook-overlay');
  const shell = document.getElementById('playbook-overlay-body');
  if (!ov || !shell) return;

  const uTeam = getTeam(appState.userTeamId);
  ensureTeamCoordinators(uTeam);
  const isOff = (match.possession === 'user');
  const plays = isOff ? getTeamOffensePlays(uTeam) : getTeamDefensePlays(uTeam);
  const coachObj = isOff ? uTeam.oc : uTeam.dc;
  const archObj = isOff ? getOcArchetypeObj(coachObj.archetype) : getDcArchetypeObj(coachObj.archetype);
  const synInfo = getCoachSynergyInfo(uTeam);
  const trIds = new Set((appState.weeklyTraining && (isOff ? appState.weeklyTraining.offIds : appState.weeklyTraining.defIds)) || []);
  const favForms = getTeamFavoriteFormations(uTeam)[isOff ? 'off' : 'def'];
  const uniqueForms = [...new Set(plays.map(p => p.formation).filter(Boolean))];

  if (matchPbFormFilter !== 'ALL' && matchPbFormFilter !== 'CoachSig' && matchPbFormFilter !== 'Trained' && !uniqueForms.includes(matchPbFormFilter)) {
    matchPbFormFilter = 'ALL';
  }

  const formPills = [
    ['ALL', `すべて(${plays.length})`],
    ['CoachSig', `★特注(${plays.filter(p => p.isCoachSig).length})`],
    ['Trained', `🔥練習(${plays.filter(p => trIds.has(p.id)).length})`],
    ...uniqueForms.map(fm => [fm, (favForms.includes(fm) ? '⭐' : '') + fm])
  ];
  const subPills = isOff
    ? [['ALL','全種別'], ['run','🏃 ラン'], ['short','⚡ ショート'], ['mid','🎯 ミドル'], ['long','🚀 ロング'], ['special','✨ PA/トリック']]
    : [['ALL','全方針'], ['man','👤 マン'], ['zone','🛡️ ゾーン'], ['blitz','🔥 ブリッツ'], ['runstop','🧱 ラン警戒']];

  const filtered = plays.filter(p => {
    const okF = matchPbFormFilter === 'ALL'
      || (matchPbFormFilter === 'CoachSig' && p.isCoachSig)
      || (matchPbFormFilter === 'Trained' && trIds.has(p.id))
      || p.formation === matchPbFormFilter;
    if (!okF) return false;
    if (matchPbSubFilter === 'ALL') return true;
    if (isOff) {
      if (matchPbSubFilter === 'run') return p.playGroup === 'run' || p.type === 'run';
      if (matchPbSubFilter === 'special') return p.playGroup === 'special' || p.category === 'special';
      return p.type === 'pass' && p.category === matchPbSubFilter;
    }
    return p.concept === matchPbSubFilter;
  });

  const ord = ['','1st','2nd','3rd','4th'][match.down] || '1st';
  const gTxt = (match.losYard + match.toGo >= 100) ? 'Goal' : match.toGo;

  const cardsHtml = filtered.map(p => {
    const theme = getPlayCardThemeMeta(p, isOff);
    const fit = (typeof getPlayRequirementsAndFit === 'function') ? getPlayRequirementsAndFit(p, isOff, uTeam) : { rank:'B', fitPct:75 };
    const guide = (typeof getPlayTacticalGuide === 'function') ? getPlayTacticalGuide(p, isOff) : { aim:'', situations:'', goodVs:'', badVs:'' };
    const diagramSvg = (typeof createMiniDiagramSVG === 'function') ? createMiniDiagramSVG(p, isOff, uTeam.color1) : '';
    const isSel = isOff ? (p.id === match.selectedOffPlayId) : (p.id === match.selectedDefPlayId);
    const isMas = trIds.has(p.id);
    const adpCard = evaluatePlayAdaptation(uTeam, getTeam(appState.oppTeamId), p, isOff);
    const adpCardHtml = adpCard.comboHit
      ? `<div style="margin-top:2px;"><span class="adapt-combo-badge">${adpCard.comboHit.label} (+${Math.round(adpCard.comboBonus*100)}%)</span></div>`
      : (adpCard.repeatPen >= 0.04 ? `<div style="margin-top:2px;"><span class="adapt-warn-badge">⚠️ 反復警戒 (効果 -${Math.round(adpCard.repeatPen*100)}%)</span></div>` : '');

    let statsCells = '';
    if (isOff) {
      const st = (appState.playStats && appState.playStats.offense && appState.playStats.offense[p.id]) || { calls:0, successes:0, totalYards:0, tds:0, turnovers:0 };
      const rate = st.calls > 0 ? `${Math.round((st.successes / st.calls) * 100)}%` : '—';
      const avg = st.calls > 0 ? `${(st.totalYards / st.calls).toFixed(1)}Y` : '—';
      statsCells = `
        <div class="pb-rich-stat-cell">回数<b>${st.calls}</b></div>
        <div class="pb-rich-stat-cell">成功率<b style="color:#4ade80;">${rate}</b></div>
        <div class="pb-rich-stat-cell">平均YD<b style="color:#38bdf8;">${avg}</b></div>
        <div class="pb-rich-stat-cell">TD/TO<b>${st.tds}/${st.turnovers}</b></div>
      `;
    } else {
      const st = (appState.playStats && appState.playStats.defense && appState.playStats.defense[p.id]) || { calls:0, stops:0, totalYardsAllowed:0, sacks:0, turnovers:0 };
      const stopR = st.calls > 0 ? `${Math.round((st.stops / st.calls) * 100)}%` : '—';
      const avgA = st.calls > 0 ? `${(st.totalYardsAllowed / st.calls).toFixed(1)}Y` : '—';
      statsCells = `
        <div class="pb-rich-stat-cell">回数<b>${st.calls}</b></div>
        <div class="pb-rich-stat-cell">阻止率<b style="color:#4ade80;">${stopR}</b></div>
        <div class="pb-rich-stat-cell">被平均<b style="color:#38bdf8;">${avgA}</b></div>
        <div class="pb-rich-stat-cell">SCK/TO<b>${st.sacks}/${st.turnovers}</b></div>
      `;
    }

    return `
      <div class="pb-rich-card ${theme.cls} ${isSel ? 'is-selected' : ''}" data-pick-pb-id="${p.id}">
        <div class="pb-rich-banner">
          <div style="min-width:0;flex:1;">
            <div style="font-size:0.70rem;font-weight:900;color:rgba(255,255,255,0.88);">${theme.ico} ${theme.lbl} • ${p.formation}${favForms.includes(p.formation) ? ' ⭐得意' : ''}</div>
            <div style="font-size:0.92rem;font-weight:900;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${p.name}${isMas ? ' <span class="mastery-badge">🔥習熟</span>' : ''}</div>
          </div>
          <span class="rank-badge rank-${fit.rank}">適性${fit.rank}</span>
        </div>
        <div class="pb-rich-body">
          ${diagramSvg}
          <div class="pb-rich-meta">
            <div style="font-size:0.75rem;color:#e2e8f0;line-height:1.35;">${guide.aim}</div>
            <div style="font-size:0.71rem;color:#4ade80;"><b>得意:</b> ${guide.goodVs}</div>
            <div style="font-size:0.71rem;color:#f87171;"><b>苦手:</b> ${guide.badVs}</div>
            <div style="font-size:0.70rem;color:#fde047;"><b>推奨:</b> ${guide.situations}</div>
            ${adpCardHtml}
          </div>
        </div>
        <div class="pb-rich-stats-bar">${statsCells}</div>
      </div>
    `;
  }).join('') || '<div class="small-hint" style="padding:18px;text-align:center;">該当する作戦がありません。フィルタを切り替えてください。</div>';

  shell.innerHTML = `
    <div class="pb-modal-head ${isOff ? '' : 'is-def'}">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
        <div>
          <div style="font-size:0.96rem;font-weight:900;color:var(--gold);">
            ${isOff ? `🏈 オフェンス・プレイブック (${plays.length}種)` : `🛡️ ディフェンス・プレイブック (${plays.length}種)`}
          </div>
          <div class="small-hint" style="color:#e2e8f0;font-size:0.76rem;">
            ${isOff ? 'OC' : 'DC'} <b>${coachObj.name}</b> (IQ ${valToRank(coachObj.iq)} • ${archObj.label}) • 状況: <b>${ord}&amp;${gTxt} ${formatYard(match.losYard)}</b>
          </div>
        </div>
        <button class="btn btn-sm" id="pb-ov-close" style="background:#334155;">✕ 閉じる</button>
      </div>
      <div style="margin-top:4px;"><span class="coach-synergy-pill">${synInfo.label}</span></div>
    </div>
    <div class="pb-modal-filters">
      <div class="step-row">
        <span class="step-badge ${isOff ? '' : 'def-badge'}">隊形</span>
        ${formPills.map(([k, lbl]) => `<button class="cat-pill ${isOff ? '' : 'def-pill'} ${matchPbFormFilter === k ? 'active' : ''}" data-mpbf="${k}">${lbl}</button>`).join('')}
      </div>
      <div class="step-row">
        <span class="step-badge ${isOff ? '' : 'def-badge'}">種別</span>
        ${subPills.map(([k, lbl]) => `<button class="cat-pill ${isOff ? 'step2' : 'def-step2'} ${matchPbSubFilter === k ? 'active' : ''}" data-mpbs="${k}">${lbl}</button>`).join('')}
      </div>
    </div>
    <div class="pb-modal-scroll">
      <div class="pb-fs-grid">${cardsHtml}</div>
    </div>
    <div class="pb-modal-foot">
      <button class="btn btn-gold" id="pb-ov-close-btm" style="flex:1;">フィールド画面へ戻る</button>
    </div>
  `;
  ov.classList.add('open');

  shell.querySelector('#pb-ov-close').onclick = closePlaybookOverlay;
  shell.querySelector('#pb-ov-close-btm').onclick = closePlaybookOverlay;
  shell.querySelectorAll('[data-mpbf]').forEach(b => {
    b.onclick = () => { matchPbFormFilter = b.dataset.mpbf; openMatchPlaybookModal(); };
  });
  shell.querySelectorAll('[data-mpbs]').forEach(b => {
    b.onclick = () => { matchPbSubFilter = b.dataset.mpbs; openMatchPlaybookModal(); };
  });
  shell.querySelectorAll('[data-pick-pb-id]').forEach(card => {
    card.onclick = () => {
      const pid = card.dataset.pickPbId;
      const found = plays.find(x => x.id === pid);
      if (!found) return;
      if (isOff) {
        appState.ocDelegate = false;
        match.selectedOffPlayId = found.id;
        match.offFormFilter = found.formation || 'Singleback';
        if (found.playGroup) match.offGroupFilter = found.playGroup;
        setTicker(`攻撃セット: ${found.formation} / ${found.name}`, `第1:${found.primary} 第2:${found.secondary}`, '#38bdf8');
      } else {
        appState.dcDelegate = false;
        match.selectedDefPlayId = found.id;
        match.defFormFilter = found.formation || '4-3';
        if (found.concept) match.defConceptFilter = found.concept;
        setTicker(`守備セット: ${found.formation} / ${found.name}`, found.tag, '#f87171');
      }
      saveState();
      closePlaybookOverlay();
      setupFormation();
      renderGameFiltersAndPlays();
    };
  });
}

// スペシャルチーム統一リッチ独立画面レンダラ（パント・FG・PAT/2PT・キックオフ・リターン共通）
function openSpecialTeamsOverlay(cfg) {
  window._pmPlaybookCancellable = !!(cfg && cfg.cancellable);
  const ov = document.getElementById('playbook-overlay');
  const shell = document.getElementById('playbook-overlay-body');
  if (!ov || !shell) return;
  const rw = getRelativeWind(weather, match.attackDir);
  const windTxt = rw.speed > 0 ? `${rw.dirLabel} ${rw.speed}m/s (${rw.relLabel})` : '無風';

  const cardsHtml = (cfg.options || []).map((opt, idx) => {
    const locked = !opt.unlocked;
    const themeCls = opt.theme || 'pb-theme-st-kick';
    return `
      <div class="pb-rich-card ${themeCls} ${locked ? 'is-locked' : ''}" data-st-opt="${idx}">
        <div class="pb-rich-banner">
          <div style="min-width:0;flex:1;">
            <div style="font-size:0.70rem;font-weight:900;color:rgba(255,255,255,0.9);">${opt.tag || 'SPECIAL TEAMS'}</div>
            <div style="font-size:0.94rem;font-weight:900;color:#fff;">${locked ? '🔒 ' : ''}${opt.title}</div>
          </div>
          ${locked
            ? `<span class="st-lock-pill">未解放</span>`
            : `<span class="st-unlock-pill">${opt.badge || '選択可'}</span>`
          }
        </div>
        <div style="padding:8px 10px;display:flex;flex-direction:column;gap:4px;">
          <div style="font-size:0.80rem;color:#e2e8f0;line-height:1.4;">${opt.desc}</div>
          ${opt.meta ? `<div style="font-size:0.74rem;color:#7dd3fc;font-weight:800;">${opt.meta}</div>` : ''}
          ${locked && opt.req ? `<div style="font-size:0.73rem;color:#fca5a5;font-weight:800;">解放条件: ${opt.req}</div>` : ''}
        </div>
      </div>
    `;
  }).join('');

  shell.innerHTML = `
    <div class="pb-modal-head is-st">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
        <div>
          <div style="font-size:1.00rem;font-weight:900;color:#fde047;">${cfg.title}</div>
          <div class="small-hint" style="color:#e2e8f0;font-size:0.77rem;">${cfg.subtitle || ''}</div>
        </div>
        ${cfg.cancellable ? `<button class="btn btn-sm" id="st-ov-cancel" style="background:#334155;">キャンセル</button>` : ''}
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:5px;font-size:0.74rem;color:#bae6fd;font-weight:800;">
        <span>🌬️ 風況: ${windTxt}</span>
        <span>• ${weather.label}</span>
        ${cfg.statsNote ? `<span>• ${cfg.statsNote}</span>` : ''}
      </div>
    </div>
    <div class="pb-modal-scroll">
      <div class="pb-fs-grid">${cardsHtml}</div>
    </div>
    ${cfg.cancellable ? `<div class="pb-modal-foot"><button class="btn" id="st-ov-cancel-btm" style="flex:1;background:#334155;">フィールド画面へ戻る</button></div>` : ''}
  `;
  ov.classList.add('open');

  const closeFn = () => closePlaybookOverlay();
  const c1 = shell.querySelector('#st-ov-cancel');
  const c2 = shell.querySelector('#st-ov-cancel-btm');
  if (c1) c1.onclick = closeFn;
  if (c2) c2.onclick = closeFn;

  shell.querySelectorAll('[data-st-opt]').forEach(card => {
    card.onclick = () => {
      const opt = cfg.options[Number(card.dataset.stOpt)];
      if (!opt || !opt.unlocked) return;
      closePlaybookOverlay();
      if (typeof opt.onSelect === 'function') opt.onSelect();
    };
  });
}

function updateAutoBtn() {
  const b = document.getElementById('auto-btn');
  if (b) {
    b.textContent = match.autoMode ? '🤖 ON' : '🤖 オート';
    b.classList.toggle('on', match.autoMode);
  }
  if (typeof updateCompactFieldControls === 'function') updateCompactFieldControls();
}

document.getElementById('snap-btn').onclick = () => {
  if (!match.gameOver && !isSimulating && !halftimeAnimState && match.possession === 'user' && activeOffPlay && activeOffPlay.isStFake) {
    executeFakeSpecialPlay(activeOffPlay.stKind);
    return;
  }
  startSnap();
};
document.getElementById('punt-btn').onclick = openPuntChoiceModal;
document.getElementById('fg-btn').onclick = openFieldGoalChoiceModal;
document.getElementById('trick4-btn').onclick = () => executeFakeSpecialPlay();
const _nhBtnEl = document.getElementById('nohuddle-btn');
if (_nhBtnEl) {
  _nhBtnEl.onclick = () => {
    if (match.gameOver) return;
    match.noHuddleUser = !match.noHuddleUser;
    updateScoreboardUI();
    setTicker(
      match.noHuddleUser ? '⚡ ノーハドル（ハリーアップ攻撃）ON！' : '🏈 通常ハドルペースへ戻しました',
      match.noHuddleUser ? '時計消費を7〜11秒へ短縮しテンポアップ！（疲労蓄積やや増）' : '標準クロック消費で攻撃を組み立てます',
      match.noHuddleUser ? '#facc15' : '#38bdf8'
    );
  };
}
document.getElementById('to-btn').onclick = () => {
  if (match.gameOver || isSimulating || halftimeAnimState || match.userTimeouts <= 0 || match.clockStopped) return;
  const ok = callTimeoutForSide('user', 'ベンチ作戦会議');
  if (ok && AssetManager.getSrc('event_sideline_tablet')) {
    const isOffTo = (match.possession === 'user');
    triggerPlayFX(false, 'sideline_tablet', getTeam(appState.userTeamId),
      isOffTo
        ? `⏱️ 攻撃タイムアウト (残${match.userTimeouts}回) — 次プレー作戦成功率UP(+9%)＆反復警戒リセット！`
        : `⏱️ 守備タイムアウト (残${match.userTimeouts}回) — 時計停止＆守備陣の集中力回復！`);
  }
};
document.getElementById('sub-btn').onclick = openFatigueSubModal;

function openFatigueSubModal() {
  const uTeam = getTeam(appState.userTeamId);
  const hcObj = getHcTraitObj(uTeam.coach && uTeam.coach.trait);
  const hcDef = HC_FATIGUE_THRESHOLDS[hcObj.id] || 72;
  const curThresh = getTeamFatigueThreshold(uTeam);
  const overlay = document.getElementById('modal-overlay');
  const body = document.getElementById('modal-body');

  const keyPos = ['QB','RB','WR','TE','DL','LB','CB','S'];
  const rowsHtml = keyPos.map(pos => {
    const list = uTeam.roster.filter(p => p.pos === pos).sort((a,b) => b.ovr - a.ovr).slice(0, 2);
    return list.map((p, i) => {
      const f = Math.round(getPlayerFatigue(p.id));
      const col = f >= curThresh ? '#ef4444' : (f >= 50 ? '#facc15' : '#22c55e');
      const stTag = p.injuredWeeks > 0 ? (isPlayerQuestionable(p) ? `<span class="inj-tag" style="background:#b45309;">🩹軽傷残${p.injuredWeeks}週</span>` : `<span class="inj-tag">🏥離脱残${p.injuredWeeks}週</span>`) : (f >= curThresh ? '<span class="inj-tag">交代優先</span>' : (i===0?'<span class="starter-tag">主力</span>':''));
      return `<div style="background:#0b111c;border:1px solid #223047;border-radius:6px;padding:4px 7px;margin-bottom:4px;">
        <div style="display:flex;justify-content:space-between;font-size:0.84rem;font-weight:800;">
          <span><span class="pos-pill">${p.pos}</span> #${p.num} ${p.name} ${stTag}</span>
          <span style="color:${col};">疲労 ${f}%</span>
        </div>
        <div class="fat-bar-bg"><div class="fat-bar-fill" style="width:${f}%;background:${col};"></div></div>
      </div>`;
    }).join('');
  }).join('');

  body.innerHTML = `
    <div class="section-title">
      <span>👥 交代・疲労管理 (${uTeam.abbr})</span>
      <span class="ovr-pill">反則: 自${match.penalties.user} / 敵${match.penalties.opp}</span>
    </div>
    <div class="small-hint" style="margin-bottom:8px;">
      HC特性 <b>${hcObj.label}</b> の標準交代閾値: <b>${hcDef}%</b>（試合中でもリアルタイム調整可能）
    </div>
    <div style="background:#0b111c;border:1px solid var(--border);border-radius:8px;padding:8px;margin-bottom:8px;">
      <div style="display:flex;justify-content:space-between;font-size:0.90rem;font-weight:800;margin-bottom:4px;">
        <span>自動交代する疲労度閾値</span>
        <span id="fat-th-val" style="color:var(--gold);">${curThresh}%</span>
      </div>
      <input type="range" id="fat-th-slider" min="45" max="95" value="${curThresh}" style="width:100%;margin-bottom:6px;">
      <div class="row-flex">
        <button class="btn btn-sm" data-fpre="60">早め(60%)</button>
        <button class="btn btn-sm" data-fpre="72">標準(72%)</button>
        <button class="btn btn-sm" data-fpre="85">粘る(85%)</button>
        <button class="btn btn-sm btn-blue" data-fpre="${hcDef}">HC標準(${hcDef}%)</button>
      </div>
    </div>
    <div class="row-flex" style="justify-content:space-between;background:#0b111c;border:1px solid var(--border);border-radius:8px;padding:7px 9px;margin-bottom:8px;">
      <span style="font-size:0.88rem;font-weight:800;">🎯 作戦別スペシャリスト自動起用</span>
      <button class="btn btn-sm ${appState.specialistAuto!==false?'btn-green':''}" id="spec-auto-toggle">${appState.specialistAuto!==false?'ON':'OFF'}</button>
    </div>
    <div style="background:#0b111c;border:1px solid var(--border);border-radius:8px;padding:8px;margin-bottom:8px;">
      <div style="font-size:0.88rem;font-weight:900;color:var(--gold);margin-bottom:5px;">🦶 スペシャルチーム専任設定 (K / P / LS / KR / PR)</div>
      <div class="st-role-grid">${renderSpecialTeamsAssignmentHTML(uTeam)}</div>
    </div>
    <div style="max-height:200px;overflow-y:auto;margin-bottom:8px;">${rowsHtml}</div>
    <button class="btn btn-gold" id="fat-modal-close" style="width:100%;">適用して試合に戻る</button>
  `;
  overlay.classList.add('open');
  bindSpecialTeamsAssignmentEvents(body, uTeam, () => {
    if (!isSimulating && !match.gameOver) setupFormation();
  });

  const slider = body.querySelector('#fat-th-slider');
  const lbl = body.querySelector('#fat-th-val');
  slider.oninput = () => {
    appState.userFatigueThreshold = Number(slider.value);
    lbl.textContent = `${slider.value}%`;
    saveState();
  };
  body.querySelectorAll('[data-fpre]').forEach(b => {
    b.onclick = () => {
      const v = Number(b.dataset.fpre);
      appState.userFatigueThreshold = v;
      slider.value = v; lbl.textContent = `${v}%`;
      saveState();
    };
  });
  body.querySelector('#spec-auto-toggle').onclick = () => {
    appState.specialistAuto = !(appState.specialistAuto !== false);
    saveState(); openFatigueSubModal();
  };
  body.querySelector('#fat-modal-close').onclick = () => {
    overlay.classList.remove('open');
    if (!isSimulating && !match.gameOver) setupFormation();
  };
}
function toggleAppSoundMute() {
  appState.soundMuted = !appState.soundMuted;
  saveState();
  updateScoreboardUI();
  SoundEngine.syncHubBgm();
  if (document.getElementById('tab-hub').classList.contains('active')) renderHubView();
  if (!appState.soundMuted) SoundEngine.playWhistle('snap');
}
const _mb1 = document.getElementById('mute-btn');
if (_mb1) _mb1.onclick = toggleAppSoundMute;
const _mb2 = document.getElementById('mode-mute-btn');
if (_mb2) _mb2.onclick = toggleAppSoundMute;
document.getElementById('speed-btn').onclick = () => {
  speedIdx = (speedIdx + 1) % SPEED_STEPS.length;
  const sp = SPEED_STEPS[speedIdx];
  const ico = sp <= 0.45 ? '🐢' : (sp <= 1.05 ? '▶️' : '⚡');
  document.getElementById('speed-btn').textContent = `${ico} ${sp.toFixed(1)}x`;
};
document.getElementById('cam-btn').onclick = () => {
  const order = ['madden', 'wide', 'ground', 'top'];
  const labels = {
    madden: '🎥 斜め後ろ上方',
    wide:   '🏟️ ワイド俯瞰',
    ground: '🏃 グラウンド視線',
    top:    '🛰️ 上空ビュー'
  };
  camera.mode = order[(order.indexOf(camera.mode) + 1) % order.length];
  const cb = document.getElementById('cam-btn');
  cb.textContent = labels[camera.mode];
  cb.classList.toggle('wide-mode', camera.mode === 'wide' || camera.mode === 'top');
  cb.classList.toggle('ground-mode', camera.mode === 'ground');
  if (!isSimulating) {
    camera.zoom = 1.0;
    camera.cx = FIELD_W / 2;
    camera.cy = camera.mode === 'top' ? VISIBLE_H / 2 : (LOS_SCREEN_Y + 1.5);
    camera.targetCx = camera.cx; camera.targetCy = camera.cy;
    renderGame();
  }
};
document.getElementById('auto-btn').onclick = () => {
  match.autoMode = !match.autoMode; updateAutoBtn();
  if (match.autoMode && !isSimulating && !match.gameOver) startSnap();
  if (!match.autoMode && autoTimer) { clearTimeout(autoTimer); autoTimer = null; }
};

// 試合ビューで選手（背番号）をタップするとプロフィールカードモーダルを開く（ハーフタイムアニメ中はスキップ）
gameCanvas.addEventListener('pointerdown', (e) => {
  if (halftimeAnimState && halftimeAnimState.skip) { halftimeAnimState.skip(); return; }
  const rect = gameCanvas.getBoundingClientRect();
  const mx = e.clientX - rect.left;
  const my = e.clientY - rect.top;
  let best = null, bestD = 999;
  // 手前（配列後方）の選手を優先してヒット判定
  for (let i = canvasPlayerHitboxes.length - 1; i >= 0; i--) {
    const hb = canvasPlayerHitboxes[i];
    const d = Math.hypot(mx - hb.x, my - hb.y);
    if (d <= hb.r && d < bestD) { bestD = d; best = hb; }
  }
  // v77: 画面拡大表示中＆SNAP待機中のみ、フィールド直接タップでオーディブル切替
  if (isExpandedAudibleReady()) {
    const audTap = ensurePreSnapAudible();
    if (match.possession === 'user' && activeOffPlay && activeOffPlay.type === 'pass' && best && best.player) {
      const hitOff = offense.find(o => o.rosterRef === best.player && ['WR1','WR2','WR3','TE','RB'].includes(o.id));
      if (hitOff) {
        audTap.overridePrimaryId = hitOff.id;
        floatTag = { x: hitOff.x, y: hitOff.y - 1.5, text: `🎯 1st: ${hitOff.id} #${hitOff.num}`, color: '#facc15' };
        updateExpandedTacticsHud();
        renderGame();
        return;
      }
    } else if (match.possession === 'user' && activeOffPlay && activeOffPlay.type === 'run' && !best) {
      const relX = mx / Math.max(1, rect.width);
      audTap.runDir = relX < 0.36 ? 'left' : (relX > 0.64 ? 'right' : 'mid');
      applyPreSnapAudibleToFormation();
      floatTag = { x: FIELD_W * 0.5, y: LOS_SCREEN_Y - 3, text: `🏃 走路: ${audTap.runDir==='left'?'◀ 左':(audTap.runDir==='right'?'▶ 右':'▲ 中央')}`, color: '#4ade80' };
      updateExpandedTacticsHud();
      renderGame();
      return;
    } else if (match.possession === 'opp' && activeDefPlayObj && best && best.player) {
      const hitOpp = offense.find(o => o.rosterRef === best.player && ['WR1','WR2','WR3','TE','RB'].includes(o.id));
      if (hitOpp) {
        audTap.keyMarkId = (audTap.keyMarkId === hitOpp.id) ? null : hitOpp.id;
        applyPreSnapAudibleToFormation();
        floatTag = { x: hitOpp.x, y: hitOpp.y - 1.5, text: audTap.keyMarkId ? `🎯 密着マーク: ${hitOpp.id}` : '密着マーク解除', color: '#f87171' };
        updateExpandedTacticsHud();
        renderGame();
        return;
      }
    }
  }

  if (best && best.player && best.team) {
    const idx = best.team.roster.findIndex(pl => pl.id === best.player.id);
    if (idx >= 0) {
      if (isSimulating) {
        simPausedForModal = true;
        if (animId) cancelAnimationFrame(animId);
      }
      openPlayerCardModal(best.team, idx, false);
    }
  }
});

// =========================================================================
// 6.9 観客チケット興行収入・残り時間CPU高速スキップ・実況モーダル・フィールド拡大＆スワイプ
// =========================================================================
function creditHomeTicketRevenue(userIsHome = true) {
  if (!match.attendance || !match.attendance.ticketRev) return '';
  const homeTeam = userIsHome ? getTeam(appState.userTeamId) : getTeam(appState.oppTeamId);
  ensureTeamColorsAndFinance(homeTeam);
  const rev = Number(match.attendance.ticketRev || 0);
  if (rev > 0) {
    homeTeam.finance.funds = Number((homeTeam.finance.funds + rev).toFixed(1));
    homeTeam.finance.totalSaved = Number(((homeTeam.finance.totalSaved || 0) + rev).toFixed(1));
    saveState();
  }
  return userIsHome ? ` / 🎟️ホーム入場収入 +$${rev.toFixed(1)}M (${match.attendance.count.toLocaleString()}人)` : '';
}

function skipRemainingMatchTime() {
  if (match.gameOver || isSimulating || halftimeAnimState) return;
  const remSec = Math.max(0, (4 - match.quarter) * QUARTER_SEC + Math.max(0, Math.floor(match.clockSec)));
  const remMin = Math.floor(remSec / 60), remS = remSec % 60;
  if (!confirm(`残り時間（Q${match.quarter} ${formatClock(match.clockSec)} / 計 ${remMin}分${String(remS).padStart(2,'0')}秒）をCPU同士の高速シミュレーションで一気に進行し、試合終了まで進めますか？`)) {
    return;
  }
  if (autoTimer) { clearTimeout(autoTimer); autoTimer = null; }
  match.autoMode = false;
  updateAutoBtn();

  const uTeam = getTeam(appState.userTeamId);
  const oTeam = getTeam(appState.oppTeamId);
  const totalSec = 4 * QUARTER_SEC;
  const frac = Math.max(0.04, Math.min(1.0, remSec / totalSec));

  const uOvr = getTeamOverall(uTeam), oOvr = getTeamOverall(oTeam);
  const uR = calcTeamRatings(uTeam), oR = calcTeamRatings(oTeam);
  const mm = match.momentum || { user: 0, opp: 0 };
  const wMod = (weather && ['blizzard','wind','storm','heavy_rain'].includes(weather.type)) ? 0.88 : 1.0;
  const homeIdSk = (match.seasonContext && !match.seasonContext.userIsHome) ? appState.oppTeamId : appState.userTeamId;
  const uHomeEdge = (uTeam.id === homeIdSk) ? ((uR.homeMastery - 74) * 0.06 + 0.9) : ((uR.roadResilience - 76) * 0.05 - 0.7);
  const oHomeEdge = (oTeam.id === homeIdSk) ? ((oR.homeMastery - 74) * 0.06 + 0.9) : ((oR.roadResilience - 76) * 0.05 - 0.7);
  const clutchDiff = ((uR.clutch - oR.clutch) * 0.08 + (uR.rosterDepth - oR.rosterDepth) * 0.06);

  // 残り時間に応じた追加得点・スタッツをリアルなNFLペースで算出（v53: クラッチ・層・ホーム耐性反映）
  const rawUAdd = (21.5 + (uOvr - oOvr) * 0.38 + clutchDiff + uHomeEdge + (mm.user - mm.opp) * 1.2 + (Math.random() - 0.5) * 14) * frac * wMod;
  const rawOAdd = (21.5 + (oOvr - uOvr) * 0.38 - clutchDiff + oHomeEdge + (mm.opp - mm.user) * 1.2 + (Math.random() - 0.5) * 14) * frac * wMod;

  const quantizePts = (raw) => {
    if (raw < 1.8) return 0;
    const tds = Math.max(0, Math.floor((raw + (Math.random() - 0.35) * 3) / 7.5));
    const rem = Math.max(0, raw - tds * 7);
    const fgs = rem >= 2.3 ? Math.min(3, Math.round(rem / 3.2)) : 0;
    return tds * 7 + fgs * 3;
  };

  let addU = quantizePts(rawUAdd);
  let addO = quantizePts(rawOAdd);

  // 現在の得点に加算
  match.userScore += addU;
  match.oppScore += addO;

  // 同点時は2025年NFLオーバータイムルール（先攻→後攻保証→サドンデス）でシミュレート
  if (match.userScore === match.oppScore) {
    const isPoSkip = !!(match.seasonContext && match.seasonContext.type === 'playoff');
    const otSim = (typeof simulateNfl2025Overtime === 'function')
      ? simulateNfl2025Overtime(uOvr, oOvr, !isPoSkip)
      : { homeAdd: 3, awayAdd: 0, periods: 1 };
    match.userScore += otSim.homeAdd; addU += otSim.homeAdd;
    match.oppScore += otSim.awayAdd; addO += otSim.awayAdd;
    match.otState = { period: otSim.periods || 1, phase: 'sudden_death', firstPossSide: 'user', secondPossSide: 'opp', isPlayoff: isPoSkip };
  }

  if (!match.gameStats) match.gameStats = createEmptyGameStats();
  const sd = appState.seasonData;
  const isSeasonActive = !!(match.seasonContext && sd && sd.phase !== 'setup');

  const applySimSide = (sideKey, oppSideKey, team, oppTeam, addPts) => {
    const sObj = match.gameStats[sideKey];
    const dObj = match.gameStats[oppSideKey];
    const qb = getPosPlayer(team, 'QB'), rb = getPosPlayer(team, 'RB');
    const wr1 = getPosPlayer(team, 'WR', 0), wr2 = getPosPlayer(team, 'WR', 1), te = getPosPlayer(team, 'TE');
    const dl = getPosPlayer(oppTeam, 'DL'), lb = getPosPlayer(oppTeam, 'LB'), db = getPosPlayer(oppTeam, 'DB');

    const playsAdd = Math.max(2, Math.round((56 + Math.random() * 12) * frac));
    const passRatio = (team.coach && team.coach.offStyle === 'pass_heavy') ? 0.64 : ((team.coach && team.coach.offStyle === 'run_heavy') ? 0.44 : 0.55);
    const passAttAdd = Math.max(1, Math.round(playsAdd * passRatio));
    const rushAttAdd = Math.max(1, playsAdd - passAttAdd);
    const compRate = Math.min(0.74, Math.max(0.48, (0.56 + ((qb.stats.tha || 75) - 70) * 0.004) * wMod));
    const passCompAdd = Math.min(passAttAdd, Math.max(0, Math.round(passAttAdd * compRate)));

    const passYdsAdd = Math.max(0, Math.round(passCompAdd * (10.6 + ((qb.stats.thp || 75) - 75) * 0.08) * wMod));
    const rushYdsAdd = Math.max(0, Math.round(rushAttAdd * (4.25 + ((rb.stats.spd || 75) - 75) * 0.04)));
    const tdsAdd = Math.floor(addPts / 7);
    const passTdAdd = Math.round(tdsAdd * passRatio);
    const rushTdAdd = Math.max(0, tdsAdd - passTdAdd);
    const intsAdd = Math.random() < (0.75 * frac) ? (Math.random() < 0.16 * frac ? 2 : 1) : 0;
    const sacksAdd = Math.max(0, Math.round((2.4 + (Math.random() - 0.5) * 1.8) * frac));
    const fdAdd = Math.max(1, Math.round((passYdsAdd + rushYdsAdd) / 17.5));
    const thirdAttAdd = Math.max(1, Math.round(playsAdd * 0.22));
    const thirdConvAdd = Math.min(thirdAttAdd, Math.round(thirdAttAdd * (0.39 + (getTeamOverall(team) - 75) * 0.005)));

    sObj.plays = (sObj.plays || 0) + playsAdd;
    sObj.passAtt += passAttAdd;
    sObj.passComp += passCompAdd;
    sObj.passYds += passYdsAdd;
    sObj.passTD += passTdAdd;
    sObj.rushAtt += rushAttAdd;
    sObj.rushYds += rushYdsAdd;
    sObj.rushTD += rushTdAdd;
    sObj.totalYds += (passYdsAdd + rushYdsAdd);
    sObj.firstDowns += fdAdd;
    sObj.thirdAtt = (sObj.thirdAtt || 0) + thirdAttAdd;
    sObj.thirdConv = (sObj.thirdConv || 0) + thirdConvAdd;
    const fumLostAdd = Math.random() < (0.42 * frac) ? 1 : 0;
    sObj.tov += (intsAdd + fumLostAdd);
    sObj.intsThrown = (sObj.intsThrown || 0) + intsAdd;
    sObj.fumblesLost = (sObj.fumblesLost || 0) + fumLostAdd;
    dObj.defInts = (dObj.defInts || 0) + intsAdd;
    dObj.fumbleForce = (dObj.fumbleForce || 0) + fumLostAdd;
    dObj.fumbleRec = (dObj.fumbleRec || 0) + fumLostAdd;
    sObj.topSec += Math.round(remSec * 0.5);
    dObj.sacks += sacksAdd;

    // v80: 残り時間スキップ分の反則回数・反則ヤードもチーム規律に応じて正確に記録
    if (!match.penalties) match.penalties = { user: 0, opp: 0, userYds: 0, oppYds: 0 };
    const tDiscSk = (calcTeamRatings(team).discipline || 74);
    const penAdd = Math.max(frac >= 0.35 ? 1 : 0, Math.round((6.2 - (tDiscSk - 72) * 0.14 + (Math.random() - 0.5) * 2.4) * frac));
    const penYdsAdd = penAdd > 0 ? Math.round(penAdd * (7.8 + Math.random() * 2.5)) : 0;
    if (sideKey === 'user') {
      match.penalties.user += penAdd;
      match.penalties.userYds += penYdsAdd;
    } else {
      match.penalties.opp += penAdd;
      match.penalties.oppYds += penYdsAdd;
    }

    // 個人ライブスタッツ反映（passAtt / passComp / passInts も漏れなく加算）
    const qbE = ensureLivePlayerEntry(sObj, qb);
    if (qbE) {
      qbE.passAtt = (qbE.passAtt || 0) + passAttAdd;
      qbE.passComp = (qbE.passComp || 0) + passCompAdd;
      qbE.passYds += passYdsAdd; qbE.passTD += passTdAdd;
      qbE.passInts = (qbE.passInts || 0) + intsAdd;
    }
    const rbE = ensureLivePlayerEntry(sObj, rb);
    if (rbE) { rbE.rushYds += rushYdsAdd; rbE.rushTD += rushTdAdd; }
    const w1Y = Math.round(passYdsAdd * 0.38), w2Y = Math.round(passYdsAdd * 0.28), teY = Math.round(passYdsAdd * 0.19), rbRecY = Math.max(0, passYdsAdd - w1Y - w2Y - teY);
    const w1T = Math.round(passTdAdd * 0.40), w2T = Math.round(passTdAdd * 0.28), teT = Math.round(passTdAdd * 0.18), rbRecT = Math.max(0, passTdAdd - w1T - w2T - teT);
    const w1E = ensureLivePlayerEntry(sObj, wr1); if (w1E) { w1E.recYds += w1Y; w1E.recTD += w1T; }
    const w2E = ensureLivePlayerEntry(sObj, wr2); if (w2E) { w2E.recYds += w2Y; w2E.recTD += w2T; }
    const teE = ensureLivePlayerEntry(sObj, te);  if (teE) { teE.recYds += teY; teE.recTD += teT; }
    if (rbE) { rbE.recYds = (rbE.recYds || 0) + rbRecY; rbE.recTD = (rbE.recTD || 0) + rbRecT; }
    const dlE = ensureLivePlayerEntry(dObj, dl);  if (dlE) dlE.sacks += sacksAdd;
    const dbE = ensureLivePlayerEntry(dObj, db);  if (dbE) dbE.ints += intsAdd;

    // キッキング（FG/PAT・パント・キックオフ）の残り時間スキップ集計
    const kP = getSpecialistPlayer(team, 'K');
    const pP = getSpecialistPlayer(team, 'P');
    const fgMadeSk = Math.min(3, Math.max(0, Math.round((addPts - tdsAdd * 7) / 3)));
    const fgMissSk = (frac >= 0.25 && Math.random() < 0.24) ? 1 : 0;
    for (let i = 0; i < fgMadeSk; i++) {
      recordFgPatStat(sideKey, team, kP, 'fg', Math.min(58, Math.max(22, Math.round(32 + Math.random() * 20))), true);
    }
    for (let i = 0; i < fgMissSk; i++) {
      recordFgPatStat(sideKey, team, kP, 'fg', Math.round(45 + Math.random() * 14), false);
    }
    for (let i = 0; i < tdsAdd; i++) {
      recordFgPatStat(sideKey, team, kP, 'pat', 33, Math.random() < 0.94);
    }
    const koCntSk = Math.max(0, tdsAdd + fgMadeSk + (frac > 0.45 ? 1 : 0));
    const kThaSk = (kP && kP.stats && kP.stats.tha) || 75;
    for (let i = 0; i < koCntSk; i++) {
      const inLz = Math.random() < Math.min(0.84, 0.74 + (kThaSk - 75) * 0.004);
      const kDist = inLz ? Math.round(52 + Math.random() * 12) : Math.round(66 + Math.random() * 5);
      const oppStart = inLz ? Math.min(48, Math.max(14, (65 - kDist) + Math.round(18 + Math.random() * 12))) : 35;
      recordKickoffStat(sideKey, team, kP, kDist, inLz, !inLz, oppStart);
    }
    const puntCntSk = Math.max(0, Math.round((4.5 * frac) - tdsAdd * 0.35));
    const pPwrSk = (pP && pP.stats && pP.stats.pwr) || 75;
    const pThaSk = (pP && pP.stats && pP.stats.tha) || 75;
    for (let i = 0; i < puntCntSk; i++) {
      const gross = Math.max(32, Math.min(60, Math.round(44.5 + (pPwrSk - 75) * 0.22 + (Math.random() - 0.5) * 9)));
      const isTb = Math.random() < 0.07;
      const isIn20 = !isTb && Math.random() < Math.min(0.55, Math.max(0.28, 0.40 + (pThaSk - 75) * 0.008));
      const oppStart = isTb ? 20 : (isIn20 ? randIntRange(5, 19) : randIntRange(20, 38));
      const net = isTb ? Math.max(20, gross - 16) : Math.max(24, gross - randIntRange(0, 8));
      recordPuntStat(sideKey, team, pP, gross, net, isTb, oppStart, true);
    }

    // シーズン個人成績・通算成績にも漏れなく反映
    if (isSeasonActive && typeof ensurePlayerStatEntry === 'function') {
      const qbS = ensurePlayerStatEntry(sd, team.id, qb);
      qbS.passAtt = (qbS.passAtt || 0) + passAttAdd;
      qbS.passComp = (qbS.passComp || 0) + passCompAdd;
      qbS.passYds += passYdsAdd; qbS.passTD += passTdAdd; qbS.ints += intsAdd;
      addCareerDelta(qb, 'passAtt', passAttAdd); addCareerDelta(qb, 'passComp', passCompAdd);
      addCareerDelta(qb, 'passYds', passYdsAdd); addCareerDelta(qb, 'passTD', passTdAdd); addCareerDelta(qb, 'ints', intsAdd);

      const rbS = ensurePlayerStatEntry(sd, team.id, rb);
      rbS.rushYds += rushYdsAdd; rbS.rushTD += rushTdAdd;
      addCareerDelta(rb, 'rushYds', rushYdsAdd); addCareerDelta(rb, 'rushTD', rushTdAdd);

      const wr1S = ensurePlayerStatEntry(sd, team.id, wr1);
      const wr2S = ensurePlayerStatEntry(sd, team.id, wr2);
      const teS  = ensurePlayerStatEntry(sd, team.id, te);
      wr1S.recYds += w1Y; wr1S.recTD += w1T; addCareerDelta(wr1, 'recYds', w1Y); addCareerDelta(wr1, 'recTD', w1T);
      wr2S.recYds += w2Y; wr2S.recTD += w2T; addCareerDelta(wr2, 'recYds', w2Y); addCareerDelta(wr2, 'recTD', w2T);
      teS.recYds  += teY; teS.recTD  += teT; addCareerDelta(te, 'recYds', teY); addCareerDelta(te, 'recTD', teT);
      rbS.recYds  += rbRecY; rbS.recTD += rbRecT; addCareerDelta(rb, 'recYds', rbRecY); addCareerDelta(rb, 'recTD', rbRecT);

      const dlS = ensurePlayerStatEntry(sd, oppTeam.id, dl);
      const lbS = ensurePlayerStatEntry(sd, oppTeam.id, lb);
      const dbS = ensurePlayerStatEntry(sd, oppTeam.id, db);
      const tklDl = Math.max(1, Math.round(3 * frac)), tklLb = Math.max(1, Math.round(6 * frac)), tklDb = Math.max(1, Math.round(4 * frac));
      dlS.sacks += sacksAdd; dlS.tackles += tklDl;
      lbS.tackles += tklLb;
      dbS.tackles += tklDb; dbS.defInts += intsAdd;
      if (fumLostAdd > 0) {
        rbS.fumblesLost = (rbS.fumblesLost || 0) + fumLostAdd; addCareerDelta(rb, 'fumblesLost', fumLostAdd);
        dlS.fumbleForce = (dlS.fumbleForce || 0) + fumLostAdd; addCareerDelta(dl, 'fumbleForce', fumLostAdd);
        lbS.fumbleRec = (lbS.fumbleRec || 0) + fumLostAdd; addCareerDelta(lb, 'fumbleRec', fumLostAdd);
      }
      addCareerDelta(dl, 'sacks', sacksAdd); addCareerDelta(dl, 'tackles', tklDl);
      addCareerDelta(lb, 'tackles', tklLb);
      addCareerDelta(db, 'tackles', tklDb); addCareerDelta(db, 'defInts', intsAdd);
    }
  };

  applySimSide('user', 'opp', uTeam, oTeam, addU);
  applySimSide('opp', 'user', oTeam, uTeam, addO);

  match.quarter = 4;
  match.clockSec = 0;
  match.gameOver = true;
  if (match.userScore > match.oppScore) {
    uTeam.seasonMomentum = clampMomentum(getTeamSeasonMomentum(uTeam) + 1);
    oTeam.seasonMomentum = clampMomentum(getTeamSeasonMomentum(oTeam) - 1);
  } else if (match.oppScore > match.userScore) {
    oTeam.seasonMomentum = clampMomentum(getTeamSeasonMomentum(oTeam) + 1);
    uTeam.seasonMomentum = clampMomentum(getTeamSeasonMomentum(uTeam) - 1);
  }

  updateLiveStatsUI();
  updateScoreboardUI();
  SoundEngine.playMelody(match.userScore >= match.oppScore ? 'win' : 'lose');
  const wTxt = match.userScore > match.oppScore ? '🏆 勝利！' : (match.userScore < match.oppScore ? '敗戦...' : '引き分け');

  const isRegOrPoSk = !!(match.seasonContext && (match.seasonContext.type === 'regular' || match.seasonContext.type === 'playoff'));
  if (isRegOrPoSk) {
    const ctxDone = match.seasonContext;
    match.seasonContext = null;
    completeUserSeasonMatch(ctxDone, match.userScore, match.oppScore);
    const wonSpot = (ctxDone.spotPrize && match.userScore > match.oppScore)
      ? ` 💰特別賞金 +$${ctxDone.spotPrize.prizeAmt.toFixed(1)}M 獲得！` : '';
    const tktNote = creditHomeTicketRevenue(ctxDone.userIsHome !== false);
    updateModeStripUI();
    setTicker(`⏭️ 残り時間スキップ完了 (FINAL) ${match.userScore} - ${match.oppScore} (${wTxt})${wonSpot}`, `CPUシミュレートで残り時間とスタッツを算出しました`, '#facc15');
    openPostGameFinaleModal(wTxt, `残り時間をCPU高速シミュレートで完結・シーズン成績に反映${wonSpot}${tktNote}`, true);
  } else {
    match.seasonContext = null;
    const preRes = (typeof completePreseasonExhibitionMatch === 'function')
      ? completePreseasonExhibitionMatch(match.userScore, match.oppScore)
      : { userPrize: (match.userScore > match.oppScore ? 2.5 : 1.2), played: 1, max: 4 };
    const tktNote = creditHomeTicketRevenue(true);
    updateModeStripUI();
    const preMsg = `残り時間をCPU高速シミュレートで完結 / プレシーズン出場賞金 +$${preRes.userPrize.toFixed(1)}M (全36球団へ公平計上 / ${preRes.played}/${preRes.max}試合)${tktNote}`;
    setTicker(`⏭️ プレシーズン終了 (FINAL) ${match.userScore} - ${match.oppScore} (${wTxt})`, preMsg, '#facc15');
    openPostGameFinaleModal(wTxt, preMsg, false);
  }
}

function openPlayByPlayModal() {
  const overlay = document.getElementById('modal-overlay');
  const body = document.getElementById('modal-body');
  const logs = (match && Array.isArray(match.playByPlayLog)) ? match.playByPlayLog : [];
  const latest = logs[0] || { q: match.quarter, clock: formatClock(match.clockSec), sit: '', main: document.getElementById('ticker-main').textContent, sub: document.getElementById('ticker-sub').textContent, col: '#38bdf8' };

  const histHtml = logs.map((lg, i) => `
    <div class="pbp-log-item" style="border-left-color:${lg.col || '#38bdf8'};${i===0?'background:#132038;':''}">
      <div style="display:flex;justify-content:space-between;font-size:0.74rem;color:#94a3b8;font-weight:800;">
        <span>Q${lg.q} ${lg.clock} • ${lg.sit}</span>
        <span>SCORE ${lg.score}</span>
      </div>
      <div style="font-size:0.92rem;font-weight:900;color:${lg.col || '#fff'};margin-top:2px;">${lg.main}</div>
      ${lg.sub ? `<div class="small-hint" style="font-size:0.79rem;color:#cbd5e1;">${lg.sub}</div>` : ''}
    </div>
  `).join('') || '<div class="small-hint">まだ実況履歴がありません</div>';

  body.innerHTML = `
    <div class="section-title">
      <span>🎙️ LIVE 実況・プレー履歴</span>
      <span class="ovr-pill">${logs.length}件</span>
    </div>
    <div class="pbp-hero">
      <div style="font-size:0.76rem;font-weight:900;color:var(--gold);letter-spacing:0.8px;">🔴 最新アナウンス (Q${latest.q} ${latest.clock})</div>
      <div style="font-size:1.12rem;font-weight:900;color:${latest.col || '#fff'};margin:4px 0;line-height:1.35;">${latest.main}</div>
      <div style="font-size:0.88rem;color:#e2e8f0;line-height:1.4;">${latest.sub || ''}</div>
    </div>
    <div class="pbp-log-list">${histHtml}</div>
    <button class="btn btn-gold" id="pbp-close-btn" style="width:100%;margin-top:10px;">閉じる</button>
  `;
  overlay.classList.add('open');
  body.querySelector('#pbp-close-btn').onclick = () => overlay.classList.remove('open');
}

function toggleFieldExpanded(forceState = null) {
  const next = typeof forceState === 'boolean' ? forceState : !document.body.classList.contains('field-expanded');
  document.body.classList.toggle('field-expanded', next);
  const btn = document.getElementById('expand-field-btn');
  if (btn) btn.textContent = next ? '↙ 通常表示' : '⛶ 画面拡大';
  if (!next && !isSimulating) {
    resetPreSnapAudible();
    applyPreSnapAudibleToFormation();
  }
  setTimeout(() => { resizeGameCanvas(); updateScoreboardUI(); if (typeof updateExpandedTacticsHud === 'function') updateExpandedTacticsHud(); }, 30);
}

const _skipRestEl = document.getElementById('skip-rest-btn');
if (_skipRestEl) _skipRestEl.onclick = skipRemainingMatchTime;

const _tickerEl = document.getElementById('ticker-bar');
if (_tickerEl) _tickerEl.onclick = openPlayByPlayModal;

const _expBtn = document.getElementById('expand-field-btn');
if (_expBtn) _expBtn.onclick = () => toggleFieldExpanded();
const _cfRestBtn = document.getElementById('cf-restore-btn');
if (_cfRestBtn) _cfRestBtn.onclick = () => toggleFieldExpanded(false);
const _cfSnapBtn = document.getElementById('cf-snap-btn');
if (_cfSnapBtn) _cfSnapBtn.onclick = () => {
  if (isSimulating || preSnapState || halftimeAnimState) return;
  if (!match.gameOver && match.possession === 'user' && activeOffPlay && activeOffPlay.isStFake) {
    executeFakeSpecialPlay(activeOffPlay.stKind);
    return;
  }
  startSnap();
};
const _cfModeBtn = document.getElementById('cf-mode-btn');
if (_cfModeBtn) _cfModeBtn.onclick = () => {
  if (match.gameOver) return;
  cycleControlMode(match.possession === 'user');
};
const _cfActBtn = document.getElementById('cf-action-btn');
if (_cfActBtn) _cfActBtn.onclick = () => {
  if (isSimulating || match.gameOver) return;
  const isOff = (match.possession === 'user');
  if (getControlMode(isOff) === 'coach') {
    pickNextCoachRecommendation(isOff, false);
    setupFormation(); renderGameFiltersAndPlays();
  } else if (getControlMode(isOff) === 'manual') {
    openMatchPlaybookModal();
  }
};
const _repBtn = document.getElementById('replay-btn');
if (_repBtn) _repBtn.onclick = () => {
  if (!isSimulating && replayRecordFrames.length >= 6) openInstantReplayModal(replayRecordMeta);
};
updateReplayButtonsState();

// フィールド上での上下スワイプで拡大／通常をシームレス切替
(function bindFieldSwipeToggle() {
  let sy = null, sx = null;
  fieldStage.addEventListener('touchstart', (e) => {
    if (e.touches.length === 1) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }
  }, { passive: true });
  fieldStage.addEventListener('touchend', (e) => {
    if (sy === null || e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - sx;
    const dy = e.changedTouches[0].clientY - sy;
    sy = null; sx = null;
    if (Math.abs(dy) >= 68 && Math.abs(dy) > Math.abs(dx) * 1.5) {
      if (dy < 0 && !document.body.classList.contains('field-expanded')) {
        toggleFieldExpanded(true);
      } else if (dy > 0 && document.body.classList.contains('field-expanded')) {
        toggleFieldExpanded(false);
      }
    }
  }, { passive: true });
})();

