'use strict';

// =========================================================================
// 0.6 Web Audio API サウンドエンジン（審判の笛＆シーン別メロディ）
// =========================================================================
const SoundEngine = (() => {
  let ctx = null;
  function getCtx() {
    if (appState && appState.soundMuted) return null;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!ctx) ctx = new AC();
    if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
    return ctx;
  }

  function unlock() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!ctx) ctx = new AC();
    if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
  }

  function playTone(freq, startOffset, dur, type = 'triangle', vol = 0.14) {
    const c = getCtx();
    if (!c) return;
    const now = c.currentTime + startOffset;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  // 審判の笛（FM変調でコルク玉の震えを再現）
  function playWhistlePulse(startOffset, dur, baseFreq = 2850, vol = 0.11) {
    const c = getCtx();
    if (!c) return;
    const now = c.currentTime + startOffset;
    const carrier = c.createOscillator();
    const lfo = c.createOscillator();
    const lfoGain = c.createGain();
    const gain = c.createGain();

    carrier.type = 'sine';
    carrier.frequency.setValueAtTime(baseFreq, now);
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(34, now);
    lfoGain.gain.setValueAtTime(110, now);

    lfo.connect(lfoGain);
    lfoGain.connect(carrier.frequency);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.012);
    gain.gain.setValueAtTime(vol * 0.9, now + Math.max(0.02, dur - 0.03));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    carrier.connect(gain);
    gain.connect(c.destination);
    carrier.start(now); lfo.start(now);
    carrier.stop(now + dur + 0.02); lfo.stop(now + dur + 0.02);
  }

  function playWhistle(kind = 'end') {
    if (kind === 'snap') {
      playWhistlePulse(0, 0.12, 2950, 0.09);
    } else if (kind === 'turnover') {
      playWhistlePulse(0, 0.13, 2900, 0.11);
      playWhistlePulse(0.16, 0.13, 2900, 0.11);
      playWhistlePulse(0.32, 0.28, 2820, 0.12);
    } else {
      playWhistlePulse(0, 0.28, 2800, 0.10);
    }
  }

  function playMelody(kind) {
    const seqs = {
      td: [ // 華やかなブラス風ファンファーレ
        [523.25, 0.00, 0.14, 'sawtooth', 0.11], [659.25, 0.14, 0.14, 'sawtooth', 0.11],
        [783.99, 0.28, 0.14, 'sawtooth', 0.12], [1046.5, 0.44, 0.34, 'sawtooth', 0.14],
        [783.99, 0.80, 0.14, 'triangle', 0.11], [1046.5, 0.96, 0.45, 'sawtooth', 0.15]
      ],
      bigplay: [ // 勢いのある上昇ジングル
        [440.0, 0.00, 0.09, 'triangle', 0.12], [554.37, 0.09, 0.09, 'triangle', 0.12],
        [659.25, 0.18, 0.10, 'triangle', 0.13], [880.0, 0.28, 0.24, 'sawtooth', 0.12]
      ],
      timeout: [ // タイムアウトのクールなチャイム
        [659.25, 0.00, 0.15, 'sine', 0.13], [523.25, 0.16, 0.18, 'sine', 0.12],
        [392.00, 0.36, 0.28, 'triangle', 0.11]
      ],
      halftime: [ // ハーフタイムの明るいマーチ風メロディ
        [392.00, 0.00, 0.13, 'square', 0.07], [523.25, 0.15, 0.13, 'square', 0.08],
        [659.25, 0.30, 0.13, 'square', 0.08], [587.33, 0.45, 0.13, 'square', 0.08],
        [659.25, 0.60, 0.15, 'square', 0.09], [783.99, 0.78, 0.32, 'triangle', 0.12]
      ],
      win: [ // 勝利フィナーレ
        [523.25, 0.00, 0.14, 'triangle', 0.13], [659.25, 0.15, 0.14, 'triangle', 0.13],
        [783.99, 0.30, 0.16, 'triangle', 0.13], [1046.5, 0.48, 0.22, 'sawtooth', 0.12],
        [987.77, 0.72, 0.14, 'triangle', 0.11], [1046.5, 0.88, 0.55, 'sawtooth', 0.14]
      ],
      lose: [ // 敗戦クロージング
        [440.00, 0.00, 0.22, 'sine', 0.12], [392.00, 0.24, 0.22, 'sine', 0.11],
        [349.23, 0.48, 0.26, 'sine', 0.11], [293.66, 0.76, 0.50, 'triangle', 0.11]
      ]
    };
    const notes = seqs[kind];
    if (!notes) return;
    notes.forEach(([f, s, d, ty, v]) => playTone(f, s, d, ty, v));
  }


  // ========= 都市・地域別 オフィス＆クラブハウス専用ループBGM =========
  let bgmTimer = null;
  let bgmActive = false;
  let bgmStep = 0;
  let bgmTeamId = null;

  const CITY_BGM_TITLES = {
    TOK:'Tokyo Rising Lo-Fi', SEL:'Han River Chill Beats', SGP:'Marina Bay Night Synth',
    LON:'London Fog Chamber', BER:'Brandenburg Minimal Pulse', PAR:'Lumiere Cafe Waltz', MAD:'Sol Real Acoustic',
    LAG:'Eko Sun Marimba', JNB:'Highveld Gold Groove',
    SAO:'Paulista Bossa Breeze', BUE:'Rio Plata Tango Lounge', BOG:'Andes Sky Charango',
    SFM:'Golden Bay City Jazz', MIA:'Suncoast Tropics Groove', NYT:'Metro Midnight Jazz', NYE:'Empire Skyline Pop',
    NOS:'Bayou Brass Lounge', LVA:'Vegas Velvet Swing', DEN:'Mile High Acoustic', SEA:'Emerald Rain Lo-Fi',
    KCM:'Heartland Warm Brass', CHI:'Windy City Blues', BOS:'Harbor Folk Strings', DAL:'Lone Star Guitar'
  };

  function getHubBgmInfo(team) {
    const t = team || { id:'SFM', city:'San Francisco', region:'NA' };
    const reg = t.region || 'NA';
    const title = CITY_BGM_TITLES[t.id] || `${t.city} ${ { NA:'City Jazz', EU:'Chamber Breeze', AS:'Pentatonic Lo-Fi', SA:'Bossa Lounge', AF:'Sun Marimba' }[reg] || 'Club Lounge' }`;
    // 都市IDごとの微妙な移調（-3〜+4半音）
    let hash = 0;
    for (let i = 0; i < (t.id || 'A').length; i++) hash = (hash * 31 + t.id.charCodeAt(i)) % 997;
    const semitoneShift = (hash % 7) - 3;
    const styleMap = {
      NA: { tempoMs: 420, wave:'triangle', bassWave:'sine',     scale:[0, 2, 4, 7, 9, 11, 14], pat:[0,2,4,5, 4,2,3,1], bass:[0,0,-5,-5, -3,-3,-7,-7], genre:'City Jazz' },
      EU: { tempoMs: 480, wave:'sine',     bassWave:'triangle', scale:[0, 2, 3, 5, 7, 8, 12],  pat:[0,2,4,6, 5,4,2,1], bass:[0,0,-4,-4, -5,-5,-7,-7], genre:'Chamber Ambient' },
      AS: { tempoMs: 450, wave:'triangle', bassWave:'sine',     scale:[0, 2, 4, 7, 9, 12, 14], pat:[0,3,4,5, 4,3,2,1], bass:[0,0,-3,-3, -5,-5,-7,-7], genre:'Pentatonic Lo-Fi' },
      SA: { tempoMs: 360, wave:'triangle', bassWave:'sine',     scale:[0, 2, 4, 5, 7, 9, 11],  pat:[0,4,2,5, 3,4,1,2], bass:[0,-5,0,-5, -3,-7,-3,-7], genre:'Bossa Nova' },
      AF: { tempoMs: 310, wave:'sine',     bassWave:'triangle', scale:[0, 2, 4, 7, 9, 12, 14], pat:[0,2,4,2, 5,4,3,1], bass:[0,0,7,0, -5,-5,2,-5],    genre:'Marimba Groove' }
    };
    const st = styleMap[reg] || styleMap.NA;
    return { title, genre: st.genre, semitoneShift, hash, ...st };
  }

  function stopHubBgm() {
    bgmActive = false;
    if (bgmTimer) { clearInterval(bgmTimer); bgmTimer = null; }
  }

  function startHubBgm(team) {
    if (!team) return;
    if ((appState && (appState.soundMuted || appState.bgmMuted)) || document.hidden) {
      stopHubBgm();
      return;
    }
    if (bgmActive && bgmTeamId === team.id && bgmTimer) return;
    stopHubBgm();
    const info = getHubBgmInfo(team);
    bgmTeamId = team.id;
    bgmActive = true;
    bgmStep = 0;

    const tick = () => {
      if (!bgmActive || document.hidden || (appState && (appState.soundMuted || appState.bgmMuted))) {
        stopHubBgm();
        return;
      }
      const c = getCtx();
      if (!c || c.state !== 'running') return;
      const idx = bgmStep % info.pat.length;
      const phraseOff = ((Math.floor(bgmStep / 8) + info.hash) % 2 === 1 && idx % 2 === 1) ? 1 : 0;
      const deg = info.pat[idx];
      const semi = info.scale[(deg + phraseOff) % info.scale.length] + info.semitoneShift;
      const baseFreq = 261.63 * Math.pow(2, semi / 12); // C4基準
      const durSec = (info.tempoMs / 1000) * (info.genre === 'Marimba Groove' ? 0.55 : 0.88);
      playTone(baseFreq, 0, durSec, info.wave, 0.036);

      // 2拍ごとに柔らかいベース＆コードルート
      if (idx % 2 === 0) {
        const bSemi = info.bass[idx] + info.semitoneShift - 12;
        const bFreq = 261.63 * Math.pow(2, bSemi / 12);
        playTone(bFreq, 0, (info.tempoMs / 1000) * 1.45, info.bassWave, 0.032);
      }
      bgmStep++;
    };
    bgmTimer = setInterval(tick, info.tempoMs);
  }

  function syncHubBgm(currentTabKey) {
    const hubActive = currentTabKey
      ? (currentTabKey === 'hub')
      : (document.getElementById('tab-hub') && document.getElementById('tab-hub').classList.contains('active'));
    if (hubActive && !document.hidden && appState && !appState.soundMuted && !appState.bgmMuted) {
      startHubBgm(getTeam(appState.userTeamId));
    } else {
      stopHubBgm();
    }
  }


  // ========= 試合中の衝撃音＆スタジアム歓声（Web Audio API プロシージャル合成） =========
  let noiseBufferCache = null;
  function getNoiseBuffer(c) {
    if (noiseBufferCache && noiseBufferCache.sampleRate === c.sampleRate) return noiseBufferCache;
    const len = Math.floor(c.sampleRate * 2.5);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + (0.04 * white)) / 1.04;
      data[i] = white * 0.65 + lastOut * 1.4;
    }
    noiseBufferCache = buf;
    return buf;
  }

  // 1. スナップ音（「パシッ！」）
  function playSnapSound() {
    const c = getCtx();
    if (!c) return;
    const now = c.currentTime;
    const noise = c.createBufferSource();
    noise.buffer = getNoiseBuffer(c);
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1450, now);
    bp.Q.setValueAtTime(1.8, now);

    const nGain = c.createGain();
    nGain.gain.setValueAtTime(0.0001, now);
    nGain.gain.linearRampToValueAtTime(0.24, now + 0.005);
    nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);

    noise.connect(bp); bp.connect(nGain); nGain.connect(c.destination);
    noise.start(now); noise.stop(now + 0.065);

    const osc = c.createOscillator();
    const oGain = c.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(230, now);
    osc.frequency.exponentialRampToValueAtTime(88, now + 0.05);
    oGain.gain.setValueAtTime(0.18, now);
    oGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    osc.connect(oGain); oGain.connect(c.destination);
    osc.start(now); osc.stop(now + 0.06);
  }

  // 2. ライン衝突音（「ドスッ！」）
  let lastClashTime = 0;
  function playLineClash(intensity = 1.0) {
    const c = getCtx();
    if (!c) return;
    const now = c.currentTime;
    if (now - lastClashTime < 0.09) return;
    lastClashTime = now;

    const vol = Math.min(0.26, 0.15 * intensity);
    const osc = c.createOscillator();
    const oGain = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(118, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.12);
    oGain.gain.setValueAtTime(vol, now);
    oGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
    osc.connect(oGain); oGain.connect(c.destination);
    osc.start(now); osc.stop(now + 0.14);

    const noise = c.createBufferSource();
    noise.buffer = getNoiseBuffer(c);
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(270, now);
    const nGain = c.createGain();
    nGain.gain.setValueAtTime(vol * 0.85, now);
    nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    noise.connect(lp); lp.connect(nGain); nGain.connect(c.destination);
    noise.start(now); noise.stop(now + 0.12);
  }

  // 3. タックル衝撃音（「ドンッ！」）
  function playTackleHit(heavy = false) {
    const c = getCtx();
    if (!c) return;
    const now = c.currentTime;
    const subVol = heavy ? 0.36 : 0.24;
    const dur = heavy ? 0.24 : 0.16;

    const sub = c.createOscillator();
    const sGain = c.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(heavy ? 165 : 138, now);
    sub.frequency.exponentialRampToValueAtTime(heavy ? 28 : 36, now + dur);
    sGain.gain.setValueAtTime(0.001, now);
    sGain.gain.linearRampToValueAtTime(subVol, now + 0.008);
    sGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    sub.connect(sGain); sGain.connect(c.destination);
    sub.start(now); sub.stop(now + dur + 0.02);

    const clack = c.createOscillator();
    const cGain = c.createGain();
    clack.type = 'triangle';
    clack.frequency.setValueAtTime(heavy ? 640 : 480, now);
    clack.frequency.exponentialRampToValueAtTime(110, now + 0.055);
    cGain.gain.setValueAtTime(heavy ? 0.20 : 0.13, now);
    cGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
    clack.connect(cGain); cGain.connect(c.destination);
    clack.start(now); clack.stop(now + 0.065);

    const noise = c.createBufferSource();
    noise.buffer = getNoiseBuffer(c);
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(heavy ? 460 : 340, now);
    const nGain = c.createGain();
    nGain.gain.setValueAtTime(heavy ? 0.28 : 0.18, now);
    nGain.gain.exponentialRampToValueAtTime(0.0001, now + dur * 0.9);
    noise.connect(lp); lp.connect(nGain); nGain.connect(c.destination);
    noise.start(now); noise.stop(now + dur);
  }

  // 4. スタジアム歓声のうねり（デュアル・バンドパスフィルター＋スイープ変調）
  function playCrowdRoar(kind = 'bigplay') {
    const c = getCtx();
    if (!c) return;
    const now = c.currentTime;
    const isTd = (kind === 'td');
    const isLong = (kind === 'longpass');
    const dur = isTd ? 2.35 : (isLong ? 1.45 : 1.55);
    const peakVol = isTd ? 0.24 : (isLong ? 0.17 : 0.19);
    const attack = isLong ? 0.42 : 0.18;

    const noise = c.createBufferSource();
    noise.buffer = getNoiseBuffer(c);
    noise.loop = true;

    const bp1 = c.createBiquadFilter();
    bp1.type = 'bandpass';
    bp1.Q.setValueAtTime(1.15, now);
    bp1.frequency.setValueAtTime(340, now);
    bp1.frequency.linearRampToValueAtTime(isTd ? 620 : 540, now + attack);
    bp1.frequency.linearRampToValueAtTime(420, now + dur * 0.72);
    bp1.frequency.linearRampToValueAtTime(isTd ? 680 : 480, now + dur);

    const bp2 = c.createBiquadFilter();
    bp2.type = 'bandpass';
    bp2.Q.setValueAtTime(1.6, now);
    bp2.frequency.setValueAtTime(780, now);
    bp2.frequency.linearRampToValueAtTime(isTd ? 1280 : 1120, now + attack);
    bp2.frequency.linearRampToValueAtTime(860, now + dur);

    const masterGain = c.createGain();
    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.gain.linearRampToValueAtTime(peakVol, now + attack);
    masterGain.gain.linearRampToValueAtTime(peakVol * 0.72, now + attack + (dur - attack) * 0.42);
    masterGain.gain.linearRampToValueAtTime(peakVol * (isTd ? 0.96 : 0.82), now + attack + (dur - attack) * 0.68);
    masterGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    noise.connect(bp1);
    noise.connect(bp2);
    bp1.connect(masterGain);
    bp2.connect(masterGain);
    masterGain.connect(c.destination);

    noise.start(now);
    noise.stop(now + dur + 0.03);
  }

  return { unlock, playWhistle, playMelody, playSnapSound, playLineClash, playTackleHit, playCrowdRoar, startHubBgm, stopHubBgm, syncHubBgm, getHubBgmInfo };
})();

window.addEventListener('pointerdown', () => { SoundEngine.unlock(); SoundEngine.syncHubBgm(); }, { once: true });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) SoundEngine.stopHubBgm();
  else SoundEngine.syncHubBgm();
});


// =========================================================================
// 1. SVG自動生成（32チーム個別スポーツエンブレム＆選手バストアップ）
// =========================================================================
const EMBLEM_CATALOG = [
  ['snowflake','❄️ 雪の結晶 (Blizzards)'], ['palm','🌴 ヤシの木＆太陽 (Tropics)'],
  ['tricorn','🎩 独立軍ハット (Minutemen)'], ['spartan','⚔️ スパルタン兜 (Titans)'],
  ['hawk','🦅 ナイトホーク (Nighthawks)'], ['tiger','🐯 猛虎 (Tigers)'],
  ['anvil','🔨 金床＆ハンマー (Forgers)'], ['molten','⚙️ 溶鋼ダイヤ (Foundry)'],
  ['rocket','🚀 ロケット (Rockets)'], ['checkered','🏁 レーシングウィング (Racers)'],
  ['panther','🐆 パンサー (Panthers)'], ['derrick','🛢️ オイルタワー (Oilers)'],
  ['mountain','🏔️ アルプス山岳 (Peaks)'], ['crown','👑 王冠 (Monarchs)'],
  ['spade','♠️ エース・スペード (Aces)'], ['bolt','⚡ 稲妻 (Bolts)'],
  ['outlaw_star','⭐ ローンスター (Outlaws)'], ['skyline','🏙️ エンパイア摩天楼 (Empire)'],
  ['talon','🦅 鷲の鉤爪 (Talons)'], ['capitol','🏛️ 議事堂ドーム (Senators)'],
  ['bear','🐻 グリズリー熊 (Grizzlies)'], ['gear','⚙️ V8歯車＆翼 (Motors)'],
  ['ice_claw','🧊 氷河クロウ (Frost)'], ['viking','🛡️ バイキング角兜 (Norsemen)'],
  ['condor','🦅 コンドル翼 (Condors)'], ['lynx','🐱 リンクス山猫 (Lynx)'],
  ['fleur','⚜️ フルール・ド・リス (Jazzmen)'], ['pirate','🏴‍☠️ 海賊船・双剣 (Corsairs)'],
  ['scorpion','🦂 サソリ (Scorpions)'], ['ram','🐏 ビッグホーン角 (Bighorns)'],
  ['pickaxe','⛏️ 交差ツルハシ (Miners)'], ['osprey','🦅 オスプレイ猛禽 (Ospreys)']
];


// =========================================================================
// 0.98 外部イラスト画像マネージャー (images/ 配下の webp/jpg/jpeg/png 自動読込)
// =========================================================================
const AssetManager = (() => {
  // v62: 実ファイル配置（sec_1.jpg〜sec_8.jpg / card_*.jpeg 等）に合わせて jpg → jpeg → webp → png の順で最速解決
  const EXTS = ['jpg', 'jpeg', 'webp', 'png'];
  const PRIORITY_KEYS = [
    'sec_1', 'sec_2', 'sec_3', 'sec_4', 'sec_5', 'sec_6', 'sec_7', 'sec_8',
    'clubhouse_tokyo', 'clubhouse_eu', 'clubhouse_sa', 'clubhouse_af', 'clubhouse_lv1', 'clubhouse_lv2',
    'office_tokyo', 'office_na', 'office_eu', 'office_sa', 'office_af',
    'stadium_mega', 'stadium_twin', 'stadium_ribbon', 'stadium_retro', 'stadium_tower', 'stadium_arch',
    'field_day', 'field_night', 'weather_rain', 'weather_snow'
  ];
  // v63: 追加没入画像50種（未配置でも既存画像・SVGへ安全フォールバック、遅延プローブでスマホ負荷軽減）
  const V85_IMMERSION_KEYS = [
    'v85_scene_00', 'v85_scene_01', 'v85_scene_02', 'v85_scene_03', 'v85_scene_04', 'v85_scene_05', 'v85_scene_06', 'v85_scene_07', 'v85_scene_08', 'v85_scene_09', 'v85_scene_10', 'v85_scene_11', 'v85_scene_12', 'v85_scene_13', 'v85_scene_14', 'v85_scene_15', 'v85_scene_16', 'v85_scene_17', 'v85_scene_18', 'v85_scene_19', 'v85_scene_20', 'v85_scene_21', 'v85_scene_22', 'v85_scene_23', 'v85_scene_24', 'v85_scene_25', 'v85_scene_26', 'v85_scene_27', 'v85_scene_28', 'v85_scene_29', 'v85_scene_30', 'v85_scene_31', 'v85_scene_32', 'v85_scene_33', 'v85_scene_34', 'v85_scene_35', 'v85_scene_36', 'v85_scene_37', 'v85_scene_38', 'v85_scene_39', 'v85_scene_40', 'v85_scene_41', 'v85_scene_42', 'v85_scene_43', 'v85_scene_44', 'v85_scene_45'
  ];

  const V79_REPLAY_FRAME_KEYS = [
    'replay_frame_stadium_vision', 'replay_frame_living_tv',
    'replay_frame_sports_bar', 'replay_frame_broadcast_truck',
    'replay_frame_sideline_tablet', 'replay_frame_city_jumbo',
    'replay_frame_studio_wall', 'replay_frame_dome_halo'
  ];

  const V74_POSTSEASON_KEYS = [
    'season_stretch_race', 'season_clinch_celebration', 'season_win_or_go_home',
    'po_night_atmosphere', 'po_clutch_drive', 'po_conf_trophy',
    'sb_opening_ceremony', 'sb_halftime_show', 'sb_trophy_lift', 'sb_mvp_spotlight'
  ];

  const V70_ENDZONE_NEWS_KEYS = [
    'endzone_stand_day', 'endzone_stand_night', 'endzone_stand_dome',
    'news_studio_national', 'news_studio_local', 'news_analysts_desk',
    'news_breaking_anchor', 'news_sideline_reporter'
  ];

  const V69_STADIUM_CROWD_KEYS = [
    'sidestand_day', 'sidestand_night', 'sidestand_dome', 'sidestand_weather',
    'crowd_dfense_board', 'crowd_boo_pressure', 'crowd_hype_chance',
    'crowd_td_ecstasy', 'crowd_clutch_tension', 'crowd_cheer_squad'
  ];

  const EXTRA_50_KEYS = [
    // 1. 試合中カットイン追加 (16種)
    'cutin_td_run', 'cutin_td_pass', 'cutin_td_dive', 'cutin_td_clutch',
    'cutin_tackle_hit', 'cutin_juke_move', 'cutin_onehand_catch', 'cutin_pass_deflect',
    'cutin_sack_2', 'cutin_int_2', 'cutin_fumble_2', 'cutin_safety',
    'cutin_setup_combo', 'cutin_disguise_blitz', 'cutin_kick_return', 'cutin_fg_miss',
    // 2. プレイオフ・試合演出イベント (10種)
    'event_po_wildcard', 'event_po_divisional', 'event_po_conf', 'event_po_worldbowl',
    'event_2min_warning', 'event_redzone', 'event_fourth_down', 'event_comeback',
    'event_mvp_ceremony', 'event_champ_parade',
    // 3. 球場・天候・時間帯バリエーション (8種)
    'stadium_dome_night', 'stadium_snow_game', 'stadium_rain_night', 'stadium_sunset',
    'stadium_playoff_night', 'stadium_asia', 'stadium_europe', 'stadium_southamerica',
    // 4. 拠点・施設・運営シーン (10種)
    'facility_gym', 'facility_medical', 'facility_scouting', 'facility_practice',
    'facility_recovery', 'facility_coachlab', 'facility_warroom', 'facility_stadium_vip',
    'event_fa_bidding', 'event_press_conference',
    // 5. 選手・コーチ・スペシャルチームカード追加 (6種)
    'card_te', 'card_fb', 'card_cb', 'card_s', 'card_p', 'card_rookie'
  ];
  const KEYS = [...new Set([
    ...PRIORITY_KEYS,
    'facility_max',
    'cutin_td', 'cutin_sack', 'cutin_int', 'cutin_trick',
    'cutin_run_break', 'cutin_deep_catch', 'cutin_fumble', 'cutin_fg_clutch', 'cutin_return_td', 'cutin_penalty',
    'cutin_playoff_td',
    'event_cointoss', 'event_draft', 'event_contract', 'event_trophy', 'event_playoffs',
    'event_victory', 'event_defeat', 'event_halftime', 'event_clutch', 'event_primetime',
    'event_medical_minor', 'event_medical_severe', 'event_franchise', 'event_awards', 'event_sponsor',
    'card_qb', 'card_wr', 'card_rb', 'card_dl', 'card_lb', 'card_db', 'card_ol', 'card_kp',
    'card_hc', 'card_oc', 'card_dc', 'card_rs',
    'cutin_punt_block', 'cutin_onside_recover', 'cutin_punt_return', 'cutin_goalline_stand',
    'event_tunnel_walk', 'event_crowd_roar', 'event_overtime', 'event_sideline_tablet',
    'event_draft_warroom', 'event_trade_desk',
    'event_trade_blockbuster', 'event_trade_warroom', 'event_trade_unveiling', 'event_trade_breaking',
    ...V85_IMMERSION_KEYS,
    ...V79_REPLAY_FRAME_KEYS,
    ...V74_POSTSEASON_KEYS,
    ...V70_ENDZONE_NEWS_KEYS,
    ...V69_STADIUM_CROWD_KEYS,
    ...EXTRA_50_KEYS
  ])];
  const cache = {}; // key -> { img, src, loaded, failed }

  function escapeAttr(str) {
    return String(str || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function hydrateDomSlots(key, url) {
    if (typeof document === 'undefined' || !key || !url) return;
    try {
      const slots = document.querySelectorAll(`.asset-slot[data-asset-key="${key}"]`);
      slots.forEach(slot => {
        const cls = slot.getAttribute('data-asset-cls') || 'art-img-cover';
        const alt = slot.getAttribute('data-asset-alt') || '';
        slot.innerHTML = `<img src="${url}" class="${cls}" alt="${escapeAttr(alt)}" loading="lazy" decoding="async">`;
      });
    } catch (e) {}
  }

  function probeKey(key) {
    if (!key || cache[key]) return;
    const entry = { img: null, src: null, loaded: false, failed: false };
    cache[key] = entry;

    const candidates = EXTS.map(ext => `images/${key}.${ext}`);
    let idx = 0;
    const tryNext = () => {
      if (idx >= candidates.length) { entry.failed = true; return; }
      const url = candidates[idx++];
      const im = new Image();
      im.decoding = 'async';
      im.onload = () => {
        if (im.naturalWidth > 0) {
          entry.img = im;
          entry.src = url;
          entry.loaded = true;
          hydrateDomSlots(key, url);
          if (typeof isSimulating !== 'undefined' && !isSimulating && typeof renderGame === 'function') {
            try { renderGame(); } catch (e) {}
          }
        } else {
          tryNext();
        }
      };
      im.onerror = tryNext;
      im.src = url;
    };
    tryNext();
  }

  function preloadAll() {
    // 初回描画（秘書・拠点・球場）を最優先でプローブし、残りはアイドル時に段階読み込み（スマホ負荷軽減）
    PRIORITY_KEYS.forEach(probeKey);
    const rest = KEYS.filter(k => !PRIORITY_KEYS.includes(k));
    if (typeof setTimeout === 'function') {
      setTimeout(() => { rest.forEach(probeKey); }, 350);
    } else {
      rest.forEach(probeKey);
    }
  }

  function registerExtraKeys(extraKeys) {
    if (!Array.isArray(extraKeys)) return;
    extraKeys.forEach(k => {
      if (k && !KEYS.includes(k)) {
        KEYS.push(k);
        probeKey(k);
      }
    });
  }

  function getImg(key) {
    if (!key) return null;
    if (!cache[key]) probeKey(key);
    const e = cache[key];
    return (e && e.loaded && e.img) ? e.img : null;
  }

  function getSrc(key) {
    if (!key) return null;
    if (!cache[key]) probeKey(key);
    const e = cache[key];
    return (e && e.loaded && e.src) ? e.src : null;
  }

  // HTML用：ロード済みなら<img>、プローブ途中ならfallbackSvgを出しつつ完了時に自動で<img>へライブ差し替え
  function renderImgOrFallback(key, fallbackHtml, cls = 'art-img-cover', alt = '') {
    const src = getSrc(key);
    if (src) {
      return `<img src="${src}" class="${cls}" alt="${escapeAttr(alt)}" loading="lazy" decoding="async">`;
    }
    return `<span class="asset-slot" data-asset-key="${escapeAttr(key)}" data-asset-cls="${escapeAttr(cls)}" data-asset-alt="${escapeAttr(alt)}" style="display:block;width:100%;height:100%;">${fallbackHtml}</span>`;
  }

  function getHubArtKey(team, mode) {
    const id = (team && team.id) || 'SFM';
    const reg = (team && team.region) || 'NA';
    if (mode === 'offseason') {
      if (id === 'TOK' || reg === 'AS') return 'office_tokyo';
      if (reg === 'EU') return 'office_eu';
      if (reg === 'SA') return 'office_sa';
      if (reg === 'AF') return 'office_af';
      return 'office_na';
    }
    if (id === 'TOK' || reg === 'AS') return 'clubhouse_tokyo';
    if (reg === 'EU') return 'clubhouse_eu';
    if (reg === 'SA') return 'clubhouse_sa';
    if (reg === 'AF') return 'clubhouse_af';
    const lv = getFacilityLevel(team, 'clubhouse');
    return lv <= 1 ? 'clubhouse_lv1' : 'clubhouse_lv2';
  }

  function getFacilityArtKey(facId, lv) {
    const map = {
      gym: 'facility_gym',
      medical: 'facility_medical',
      scouting: 'facility_scouting',
      practice: 'facility_practice',
      recovery: 'facility_recovery',
      coachlab: 'facility_coachlab',
      warroom: 'facility_warroom',
      stadium: 'facility_stadium_vip'
    };
    const specKey = map[facId];
    if (specKey && getSrc(specKey)) return specKey;
    if (lv >= 5) return 'facility_max';
    if (facId === 'clubhouse') return lv <= 1 ? 'clubhouse_lv1' : 'clubhouse_lv2';
    if (lv >= 2) return 'clubhouse_lv2';
    return null;
  }

  function getStadiumArtKey(team, wth) {
    const isPo = (typeof isPlayoffGameNow === 'function' && isPlayoffGameNow());
    const isNight = (typeof match !== 'undefined' && match && match.isNightGame);
    if (isPo && getSrc('stadium_playoff_night')) return 'stadium_playoff_night';
    if (wth && !wth.roofClosed && wth.type !== 'dome') {
      if (wth.type === 'blizzard' || wth.type === 'light_snow') {
        if (getSrc('stadium_snow_game')) return 'stadium_snow_game';
        if (getImg('weather_snow')) return 'weather_snow';
      }
      if (wth.type === 'heavy_rain' || wth.type === 'light_rain' || wth.type === 'storm') {
        if (isNight && getSrc('stadium_rain_night')) return 'stadium_rain_night';
        if (getImg('weather_rain')) return 'weather_rain';
      }
    } else if (isNight && getSrc('stadium_dome_night')) {
      return 'stadium_dome_night';
    }
    if (!isNight && wth && (wth.type === 'clear' || wth.type === 'mild') && getSrc('stadium_sunset') && ((team && team.id && team.id.charCodeAt(0) % 2 === 0))) {
      return 'stadium_sunset';
    }
    const reg = (team && team.region) || 'NA';
    if (reg === 'AS' && getSrc('stadium_asia')) return 'stadium_asia';
    if (reg === 'EU' && getSrc('stadium_europe')) return 'stadium_europe';
    if (reg === 'SA' && getSrc('stadium_southamerica')) return 'stadium_southamerica';

    const spec = getStadiumSpec(team);
    const b = spec.board || 'mega';
    if (b === 'twin') return 'stadium_twin';
    if (b === 'ribbon360') return 'stadium_ribbon';
    if (b === 'retro') return 'stadium_retro';
    if (b === 'tower') return 'stadium_tower';
    if (b === 'arch') return 'stadium_arch';
    return 'stadium_mega';
  }

  function getPlayerCardArtKey(pos, playerObj = null) {
    if (playerObj && typeof getReturnSpecialistTraits === 'function') {
      const rst = getReturnSpecialistTraits(playerObj);
      if (rst && rst.isRS && getSrc('card_rs')) return 'card_rs';
    }
    if (playerObj && (playerObj.age <= 22 || String(playerObj.draft || '').includes('巡')) && !playerObj.isFranchise && getSrc('card_rookie') && (playerObj.ovr || 70) < 82) {
      // 若手ルーキー専用カード（未配置なら自動でポジション別カードへフォールバック）
      if (playerObj.age <= 21) return 'card_rookie';
    }
    const p = String(pos || 'WR').toUpperCase();
    // 新設ポジション専用カードがあれば優先使用し、未配置なら既存の汎用ポジションカードへフォールバック
    const exactMap = { TE: 'card_te', FB: 'card_fb', CB: 'card_cb', S: 'card_s', FS: 'card_s', SS: 'card_s', P: 'card_p' };
    if (exactMap[p] && getSrc(exactMap[p])) return exactMap[p];

    let cand = 'card_wr';
    if (p === 'QB') cand = 'card_qb';
    else if (p === 'RB' || p === 'FB') cand = 'card_rb';
    else if (p === 'WR' || p === 'TE') cand = 'card_wr';
    else if (p === 'OL') cand = 'card_ol';
    else if (p === 'DL') cand = 'card_dl';
    else if (p === 'LB') cand = 'card_lb';
    else if (p === 'CB' || p === 'S' || p === 'FS' || p === 'SS' || p === 'DB') cand = 'card_db';
    else if (p === 'K' || p === 'P' || p === 'LS') cand = 'card_kp';
    if (getSrc(cand)) return cand;
    return p === 'QB' ? 'card_qb' : 'card_wr';
  }

  function getFirstAvailableSrc(keys) {
    if (!Array.isArray(keys)) return null;
    for (const k of keys) {
      const s = getSrc(k);
      if (s) return s;
    }
    return null;
  }

  // 複数バリエーションからロード済み画像をランダム抽選（未配置時はfallbackKeysへ安全フォールバック）
  function pickVariantKey(keys, fallbackKeys = []) {
    const avail = (Array.isArray(keys) ? keys : []).filter(k => !!getSrc(k));
    if (avail.length > 0) {
      return avail[Math.floor(Math.random() * avail.length)];
    }
    for (const fk of (Array.isArray(fallbackKeys) ? fallbackKeys : [])) {
      if (getSrc(fk)) return fk;
    }
    return null;
  }

  function pickVariantSrc(keys, fallbackKeys = []) {
    const k = pickVariantKey(keys, fallbackKeys);
    return k ? getSrc(k) : null;
  }

  function getEndzoneStandKey(stadiumSpec, isNightGame) {
    const isDome = !!(stadiumSpec && (stadiumSpec.isDome || stadiumSpec.roof === 'dome'));
    if (isDome) return 'endzone_stand_dome';
    if (isNightGame) return 'endzone_stand_night';
    return 'endzone_stand_day';
  }

  function getEndzoneStandImage(stadiumSpec, isNightGame) {
    const key = getEndzoneStandKey(stadiumSpec, isNightGame);
    return getImg(key);
  }

  function getSidestandKey(stadiumSpec, weatherObj, isNightGame) {
    const isDome = !!(stadiumSpec && (stadiumSpec.isDome || stadiumSpec.roof === 'dome'));
    const wType = (weatherObj && weatherObj.type) ? String(weatherObj.type) : 'clear';
    const isBadWeather = (wType === 'rain' || wType === 'light_rain' || wType === 'heavy_rain' || wType === 'snow' || wType === 'light_snow' || wType === 'blizzard' || wType === 'storm');
    if (isDome) return 'sidestand_dome';
    if (isBadWeather) return 'sidestand_weather';
    if (isNightGame) return 'sidestand_night';
    return 'sidestand_day';
  }

  function getSidestandImage(stadiumSpec, weatherObj, isNightGame) {
    const key = getSidestandKey(stadiumSpec, weatherObj, isNightGame);
    return getImg(key);
  }

  preloadAll();
  return {
    getImg, getSrc, getFirstAvailableSrc, pickVariantKey, pickVariantSrc,
    renderImgOrFallback, registerExtraKeys,
    getHubArtKey, getFacilityArtKey, getStadiumArtKey, getPlayerCardArtKey,
    getEndzoneStandKey, getEndzoneStandImage,
    getSidestandKey, getSidestandImage,
    V85_IMMERSION_KEYS,
    V79_REPLAY_FRAME_KEYS,
    V74_POSTSEASON_KEYS,
    V70_ENDZONE_NEWS_KEYS,
    V69_STADIUM_CROWD_KEYS,
    EXTRA_50_KEYS
  };
})();

let _logoUidSeq = 0;
function shadeHex(hex, amt) {
  if (!hex || hex[0] !== '#' || hex.length !== 7) return hex || '#1e293b';
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, (n >> 16) + amt));
  const g = Math.min(255, Math.max(0, ((n >> 8) & 255) + amt));
  const b = Math.min(255, Math.max(0, (n & 255) + amt));
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}

function getMascotSymbolPaths(sym, c1, c2, cHi) {
  const dk = '#0a0f1c';
  switch (sym) {
    case 'snowflake': // BUF Blizzards
      return `<g stroke="${cHi}" stroke-width="4.2" stroke-linecap="round">
        <line x1="50" y1="16" x2="50" y2="70"/><line x1="26" y1="29" x2="74" y2="57"/><line x1="74" y1="29" x2="26" y2="57"/>
        <path d="M43 22 L50 28 L57 22 M43 64 L50 58 L57 64 M31 38 L37 35 L34 29 M69 38 L63 35 L66 29 M31 48 L37 51 L34 57 M69 48 L63 51 L66 57" fill="none" stroke-width="3"/>
      </g><polygon points="50,35 58,43 50,51 42,43" fill="${c2}" stroke="#fff" stroke-width="2"/>`;
    case 'palm': // MIA Tropics
      return `<circle cx="50" cy="36" r="19" fill="${c2}" stroke="#fef08a" stroke-width="2.5"/>
        <path d="M22 46 Q50 52 78 46" stroke="#38bdf8" stroke-width="3" fill="none"/>
        <path d="M48 67 Q49 48 53 33" stroke="#78350f" stroke-width="5.5" stroke-linecap="round" fill="none"/>
        <path d="M53 34 C42 24 30 27 24 35 C34 32 43 34 52 36 Z" fill="#16a34a" stroke="${dk}" stroke-width="1.5"/>
        <path d="M53 34 C64 23 76 26 81 35 C71 32 62 34 53 36 Z" fill="#22c55e" stroke="${dk}" stroke-width="1.5"/>
        <path d="M53 34 C46 19 36 16 28 21 C38 22 46 27 52 34 Z" fill="#22c55e" stroke="${dk}" stroke-width="1.5"/>
        <path d="M53 34 C60 18 71 17 77 22 C67 23 60 28 53 34 Z" fill="#15803d" stroke="${dk}" stroke-width="1.5"/>`;
    case 'tricorn': // BOS Minutemen
      return `<path d="M22 52 L78 52 L68 24 Q50 32 32 24 Z" fill="${dk}" stroke="${cHi}" stroke-width="2.5" stroke-linejoin="round"/>
        <path d="M18 52 Q50 61 82 52 Q66 44 50 47 Q34 44 18 52 Z" fill="${c2}" stroke="#fff" stroke-width="2"/>
        <polygon points="50,28 53,36 62,36 55,41 58,49 50,44 42,49 45,41 38,36 47,36" fill="#fde047" stroke="${dk}" stroke-width="1.4"/>`;
    case 'spartan': // NYT Titans
      return `<path d="M32 22 C44 11 66 13 74 28 C64 23 56 23 50 26 Z" fill="${c2}" stroke="#fff" stroke-width="2"/>
        <path d="M31 28 C31 18 69 18 69 30 L67 60 L56 66 L54 49 L46 49 L44 66 L33 60 Z" fill="#e2e8f0" stroke="${dk}" stroke-width="2.5" stroke-linejoin="round"/>
        <path d="M35 42 L47 45 L47 49 L36 48 Z M65 42 L53 45 L53 49 L64 48 Z" fill="${dk}"/>
        <rect x="48" y="25" width="4" height="23" fill="${c1}"/>`;
    case 'hawk': // BAL Nighthawks
      return `<path d="M18 38 C28 20 52 16 76 26 L68 35 L82 40 L63 49 L70 57 C54 63 32 60 20 50 L30 44 Z" fill="${cHi}" stroke="${dk}" stroke-width="2.5" stroke-linejoin="round"/>
        <path d="M62 32 L82 40 L64 45 Z" fill="#facc15" stroke="${dk}" stroke-width="1.8"/>
        <polygon points="52,33 60,36 53,39" fill="#ef4444"/><path d="M26 42 L48 39 L34 49 Z" fill="${c1}"/>`;
    case 'tiger': // CIN Tigers
      return `<polygon points="24,25 36,18 42,27 58,27 64,18 76,25 73,48 62,64 50,68 38,64 27,48" fill="#fb923c" stroke="${dk}" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M32 28 L42 34 L34 38 M68 28 L58 34 L66 38 M29 45 L40 46 M71 45 L60 46 M46 27 L50 37 L54 27" stroke="${dk}" stroke-width="3.2" fill="none" stroke-linecap="round"/>
        <polygon points="36,41 44,44 38,47" fill="#fef08a"/><polygon points="64,41 56,44 62,47" fill="#fef08a"/>
        <path d="M43 56 L50 52 L57 56 L50 61 Z" fill="#fff" stroke="${dk}" stroke-width="1.6"/>`;
    case 'anvil': // CLE Forgers
      return `<path d="M20 42 L42 42 L42 35 L78 35 L72 47 L62 49 L65 62 L33 62 L36 49 L25 48 Z" fill="#94a3b8" stroke="${dk}" stroke-width="2.5" stroke-linejoin="round"/>
        <path d="M40 16 L60 16 L60 27 L40 27 Z" fill="${c2}" stroke="#fff" stroke-width="2"/>
        <line x1="50" y1="27" x2="66" y2="38" stroke="#f59e0b" stroke-width="4" stroke-linecap="round"/>
        <circle cx="48" cy="34" r="3" fill="#fde047"/><circle cx="37" cy="31" r="2.2" fill="#fb923c"/>`;
    case 'molten': // PIT Foundry
      return `<path d="M50 16 Q56 34 74 40 Q56 46 50 64 Q44 46 26 40 Q44 34 50 16 Z" fill="#facc15" stroke="${dk}" stroke-width="2.2"/>
        <path d="M68 18 Q72 28 82 32 Q72 36 68 46 Q64 36 54 32 Q64 28 68 18 Z" fill="#ef4444" stroke="${dk}" stroke-width="1.8"/>
        <path d="M32 38 Q36 48 46 52 Q36 56 32 66 Q28 56 18 52 Q28 48 32 38 Z" fill="#38bdf8" stroke="${dk}" stroke-width="1.8"/>`;
    case 'rocket': // HOU Rockets
      return `<g transform="rotate(28 50 42)">
        <path d="M50 13 C61 24 62 43 58 56 L42 56 C38 43 39 24 50 13 Z" fill="#f8fafc" stroke="${dk}" stroke-width="2.4"/>
        <path d="M42 45 L31 58 L41 55 Z M58 45 L69 58 L59 55 Z" fill="${c2}" stroke="${dk}" stroke-width="1.8"/>
        <circle cx="50" cy="34" r="5.5" fill="#38bdf8" stroke="${dk}" stroke-width="2"/>
        <path d="M44 57 L50 71 L56 57 Z" fill="#f59e0b"/>
      </g>`;
    case 'checkered': // IND Racers
      return `<path d="M16 40 L44 26 L44 54 Z M84 40 L56 26 L56 54 Z" fill="${cHi}" stroke="${dk}" stroke-width="2.2" stroke-linejoin="round"/>
        <circle cx="50" cy="41" r="18" fill="#1e293b" stroke="#fff" stroke-width="3"/>
        <rect x="41" y="32" width="9" height="9" fill="#fff"/><rect x="50" y="41" width="9" height="9" fill="#fff"/>
        <rect x="50" y="32" width="9" height="9" fill="#0f172a"/><rect x="41" y="41" width="9" height="9" fill="#0f172a"/>`;
    case 'panther': // JAX Panthers
      return `<polygon points="24,22 36,24 44,20 56,20 64,24 76,22 73,46 61,65 50,68 39,65 27,46" fill="#0f172a" stroke="${c2}" stroke-width="2.6" stroke-linejoin="round"/>
        <polygon points="34,38 45,42 36,45" fill="#facc15"/><polygon points="66,38 55,42 64,45" fill="#facc15"/>
        <path d="M42 54 L50 50 L58 54 L55 62 L52 57 L48 57 L45 62 Z" fill="#ffffff"/>
        <path d="M45 50 L50 54 L55 50 Z" fill="#06b6d4"/>`;
    case 'derrick': // NSH Oilers
      return `<polygon points="50,15 68,64 32,64" fill="none" stroke="#f8fafc" stroke-width="3.6" stroke-linejoin="round"/>
        <line x1="42" y1="36" x2="58" y2="36" stroke="${c2}" stroke-width="3"/>
        <line x1="37" y1="50" x2="63" y2="50" stroke="${c2}" stroke-width="3"/>
        <line x1="42" y1="36" x2="63" y2="50" stroke="#f8fafc" stroke-width="2"/>
        <line x1="58" y1="36" x2="37" y2="50" stroke="#f8fafc" stroke-width="2"/>
        <circle cx="50" cy="17" r="4.5" fill="#ef4444" stroke="#fff" stroke-width="1.5"/>`;
    case 'mountain': // DEN Peaks
      return `<circle cx="66" cy="28" r="10" fill="${c2}" opacity="0.92"/>
        <polygon points="15,62 38,24 54,48 64,31 85,62" fill="#e2e8f0" stroke="${dk}" stroke-width="2.5" stroke-linejoin="round"/>
        <polygon points="38,24 29,40 37,37 42,42 47,38" fill="#ffffff"/>
        <polygon points="64,31 58,43 64,40 70,43" fill="#ffffff"/>
        <polygon points="15,62 38,40 54,48 64,42 85,62" fill="${c1}" opacity="0.88"/>`;
    case 'crown': // KCM Monarchs
      return `<path d="M21 57 L17 28 L35 42 L50 18 L65 42 L83 28 L79 57 Z" fill="#facc15" stroke="${dk}" stroke-width="2.6" stroke-linejoin="round"/>
        <rect x="21" y="56" width="58" height="8" rx="3" fill="${c2}" stroke="${dk}" stroke-width="2"/>
        <circle cx="50" cy="46" r="4.5" fill="#ef4444" stroke="#fff" stroke-width="1.5"/>
        <circle cx="33" cy="49" r="3" fill="#38bdf8"/><circle cx="67" cy="49" r="3" fill="#38bdf8"/>`;
    case 'spade': // LVA Aces
      return `<path d="M50 16 C35 32 22 40 22 50 C22 58 31 62 40 58 C44 56 47 54 48 52 L44 65 L56 65 L52 52 C53 54 56 56 60 58 C69 62 78 58 78 50 C78 40 65 32 50 16 Z" fill="#0f172a" stroke="#e2e8f0" stroke-width="3" stroke-linejoin="round"/>
        <polygon points="50,31 54,41 64,41 56,47 59,56 50,50 41,56 44,47 36,41 46,41" fill="#facc15"/>`;
    case 'bolt': // LAB Bolts
      return `<polygon points="56,13 24,46 46,46 37,69 76,34 53,34" fill="#facc15" stroke="#ffffff" stroke-width="3" stroke-linejoin="round"/>
        <polygon points="54,19 31,43 48,43 42,61 69,37 51,37" fill="#fef08a" opacity="0.65"/>`;
    case 'outlaw_star': // DAL Outlaws
      return `<polygon points="50,12 60,34 84,36 65,51 71,69 50,58 29,69 35,51 16,36 40,34" fill="#e2e8f0" stroke="${dk}" stroke-width="2.6" stroke-linejoin="round"/>
        <polygon points="50,19 57,36 75,38 61,48 65,62 50,54 35,62 39,48 25,38 43,36" fill="${c1}" stroke="#fff" stroke-width="1.6"/>
        <circle cx="50" cy="43" r="5" fill="#facc15"/>`;
    case 'skyline': // NYE Empire
      return `<path d="M50 12 L52 24 L56 26 L56 34 L62 36 L62 63 L38 63 L38 36 L44 34 L44 26 L48 24 Z" fill="#e2e8f0" stroke="${dk}" stroke-width="2.2"/>
        <rect x="24" y="42" width="12" height="21" fill="#94a3b8" stroke="${dk}" stroke-width="1.8"/>
        <rect x="64" y="42" width="12" height="21" fill="#94a3b8" stroke="${dk}" stroke-width="1.8"/>
        <path d="M18 32 L38 38 L22 44 Z M82 32 L62 38 L78 44 Z" fill="${c2}" stroke="#fff" stroke-width="1.4"/>`;
    case 'talon': // PHI Talons
      return `<path d="M22 26 C40 16 64 18 78 30 L64 34 L76 42 L58 46 L68 56 C52 60 34 55 24 44 L36 39 Z" fill="#f8fafc" stroke="${dk}" stroke-width="2.5" stroke-linejoin="round"/>
        <path d="M24 48 C34 56 44 62 42 68 M36 52 C46 58 55 62 54 68 M48 53 C57 57 65 60 66 66" stroke="#facc15" stroke-width="3.6" stroke-linecap="round" fill="none"/>
        <polygon points="53,31 61,34 54,37" fill="${c1}"/>`;
    case 'capitol': // WAS Senators
      return `<path d="M32 42 C32 25 68 25 68 42 Z" fill="#f8fafc" stroke="${dk}" stroke-width="2.2"/>
        <rect x="48" y="16" width="4" height="10" fill="#facc15"/>
        <rect x="24" y="42" width="52" height="20" fill="#e2e8f0" stroke="${dk}" stroke-width="2.2"/>
        <line x1="33" y1="44" x2="33" y2="60" stroke="${c1}" stroke-width="3"/><line x1="44" y1="44" x2="44" y2="60" stroke="${c1}" stroke-width="3"/>
        <line x1="56" y1="44" x2="56" y2="60" stroke="${c1}" stroke-width="3"/><line x1="67" y1="44" x2="67" y2="60" stroke="${c1}" stroke-width="3"/>
        <rect x="20" y="60" width="60" height="5" fill="#facc15"/>`;
    case 'bear': // CHI Grizzlies
      return `<circle cx="30" cy="27" r="9" fill="#7c2d12" stroke="${dk}" stroke-width="2.2"/><circle cx="70" cy="27" r="9" fill="#7c2d12" stroke="${dk}" stroke-width="2.2"/>
        <path d="M25 43 C25 25 75 25 75 43 C75 58 63 67 50 67 C37 67 25 58 25 43 Z" fill="#9a3412" stroke="${dk}" stroke-width="2.5"/>
        <ellipse cx="50" cy="54" rx="14" ry="10" fill="#fdba74" stroke="${dk}" stroke-width="1.8"/>
        <polygon points="36,39 44,41 38,44" fill="#fef08a"/><polygon points="64,39 56,41 62,44" fill="#fef08a"/>
        <polygon points="44,50 56,50 50,56" fill="${dk}"/><path d="M42 60 Q50 56 58 60" stroke="${dk}" stroke-width="2.4" fill="none"/>`;
    case 'gear': // DET Motors
      return `<g transform="translate(50 42)">
        <circle r="20" fill="#94a3b8" stroke="${dk}" stroke-width="2.5"/>
        <rect x="-5" y="-26" width="10" height="52" rx="2" fill="#cbd5e1" stroke="${dk}" stroke-width="2"/>
        <rect x="-26" y="-5" width="52" height="10" rx="2" fill="#cbd5e1" stroke="${dk}" stroke-width="2"/>
        <rect x="-5" y="-26" width="10" height="52" rx="2" transform="rotate(45)" fill="#cbd5e1" stroke="${dk}" stroke-width="2"/>
        <rect x="-26" y="-5" width="52" height="10" rx="2" transform="rotate(45)" fill="#cbd5e1" stroke="${dk}" stroke-width="2"/>
        <circle r="16" fill="${c1}" stroke="#fff" stroke-width="2.5"/>
        <circle r="7" fill="#f8fafc" stroke="${dk}" stroke-width="2"/>
      </g>`;
    case 'ice_claw': // GBF Frost
      return `<polygon points="50,14 64,38 56,64 44,64 36,38" fill="#bae6fd" stroke="#fff" stroke-width="2.4" stroke-linejoin="round"/>
        <polygon points="24,26 38,40 34,62 22,52" fill="#7dd3fc" stroke="${dk}" stroke-width="2"/>
        <polygon points="76,26 62,40 66,62 78,52" fill="#7dd3fc" stroke="${dk}" stroke-width="2"/>
        <polygon points="50,24 57,40 50,54 43,40" fill="#facc15" stroke="${dk}" stroke-width="1.6"/>`;
    case 'viking': // MIN Norsemen
      return `<path d="M31 38 C16 32 14 19 24 14 C22 24 27 29 34 31 Z" fill="#fef08a" stroke="${dk}" stroke-width="2.2"/>
        <path d="M69 38 C84 32 86 19 76 14 C78 24 73 29 66 31 Z" fill="#fef08a" stroke="${dk}" stroke-width="2.2"/>
        <path d="M30 46 C30 25 70 25 70 46 L68 58 L32 58 Z" fill="#cbd5e1" stroke="${dk}" stroke-width="2.5"/>
        <rect x="47" y="29" width="6" height="29" fill="#facc15" stroke="${dk}" stroke-width="1.5"/>
        <rect x="30" y="45" width="40" height="6" fill="#facc15" stroke="${dk}" stroke-width="1.5"/>`;
    case 'condor': // ATL Condors
      return `<path d="M12 28 C28 24 40 32 50 40 C60 32 72 24 88 28 C78 40 66 46 56 48 L50 66 L44 48 C34 46 22 40 12 28 Z" fill="#111827" stroke="#f8fafc" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M22 34 L45 43 M78 34 L55 43" stroke="${c1}" stroke-width="3.5" stroke-linecap="round"/>
        <circle cx="50" cy="34" r="6" fill="#f8fafc" stroke="${dk}" stroke-width="1.8"/>
        <polygon points="47,36 53,36 50,43" fill="#facc15"/>`;
    case 'lynx': // CAR Lynx
      return `<polygon points="24,18 36,27 64,27 76,18 72,48 59,64 50,67 41,64 28,48" fill="#cbd5e1" stroke="${dk}" stroke-width="2.5" stroke-linejoin="round"/>
        <polygon points="26,20 33,28 27,31" fill="${c1}"/><polygon points="74,20 67,28 73,31" fill="${c1}"/>
        <polygon points="35,40 45,43 37,46" fill="#38bdf8"/><polygon points="65,40 55,43 63,46" fill="#38bdf8"/>
        <path d="M44 55 L50 51 L56 55 L50 60 Z" fill="${dk}"/>`;
    case 'fleur': // NOS Jazzmen
      return `<path d="M50 13 C58 24 58 37 53 45 C61 33 75 30 78 40 C80 48 68 53 56 50 L58 58 L64 58 L64 64 L54 64 L50 69 L46 64 L36 64 L36 58 L42 58 L44 50 C32 53 20 48 22 40 C25 30 39 33 47 45 C42 37 42 24 50 13 Z" fill="#facc15" stroke="${dk}" stroke-width="2.4" stroke-linejoin="round"/>
        <rect x="36" y="48" width="28" height="5" rx="2" fill="#fff" stroke="${dk}" stroke-width="1.5"/>`;
    case 'pirate': // TBC Corsairs
      return `<line x1="22" y1="62" x2="78" y2="20" stroke="#e2e8f0" stroke-width="4.5" stroke-linecap="round"/>
        <line x1="78" y1="62" x2="22" y2="20" stroke="#e2e8f0" stroke-width="4.5" stroke-linecap="round"/>
        <path d="M26 52 L74 52 L66 64 L34 64 Z" fill="#78350f" stroke="${dk}" stroke-width="2.2"/>
        <path d="M50 18 L70 46 L34 46 Z" fill="${c1}" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"/>
        <circle cx="50" cy="36" r="4.5" fill="#facc15"/>`;
    case 'scorpion': // PHX Scorpions
      return `<path d="M50 60 C68 60 74 44 68 30 C64 21 56 17 50 22" fill="none" stroke="#facc15" stroke-width="5.5" stroke-linecap="round"/>
        <polygon points="48,22 40,16 53,15" fill="#ef4444" stroke="${dk}" stroke-width="1.4"/>
        <ellipse cx="47" cy="48" rx="11" ry="15" fill="${c2}" stroke="${dk}" stroke-width="2.2"/>
        <path d="M38 38 C24 34 22 24 30 22 M56 38 C70 34 72 24 64 22" fill="none" stroke="${cHi}" stroke-width="4.2" stroke-linecap="round"/>
        <path d="M36 48 L24 52 M36 55 L26 60 M58 48 L70 52 M58 55 L68 60" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>`;
    case 'ram': // LAR Bighorns
      return `<path d="M46 26 C26 16 14 30 18 46 C21 57 34 61 42 52 C47 46 42 38 35 40 C30 42 31 48 36 48" fill="none" stroke="#facc15" stroke-width="7.5" stroke-linecap="round"/>
        <path d="M54 26 C74 16 86 30 82 46 C79 57 66 61 58 52 C53 46 58 38 65 40 C70 42 69 48 64 48" fill="none" stroke="#facc15" stroke-width="7.5" stroke-linecap="round"/>
        <polygon points="42,28 58,28 55,58 50,64 45,58" fill="#f8fafc" stroke="${dk}" stroke-width="2.2" stroke-linejoin="round"/>`;
    case 'pickaxe': // SFM Miners
      return `<line x1="25" y1="62" x2="72" y2="22" stroke="#b45309" stroke-width="5" stroke-linecap="round"/>
        <line x1="75" y1="62" x2="28" y2="22" stroke="#b45309" stroke-width="5" stroke-linecap="round"/>
        <path d="M56 16 Q72 20 80 34" fill="none" stroke="#e2e8f0" stroke-width="5.5" stroke-linecap="round"/>
        <path d="M44 16 Q28 20 20 34" fill="none" stroke="#e2e8f0" stroke-width="5.5" stroke-linecap="round"/>
        <polygon points="50,36 60,46 50,56 40,46" fill="#facc15" stroke="${dk}" stroke-width="2.2"/>`;
    case 'osprey': // SEA Ospreys
    default:
      return `<path d="M16 40 C26 20 50 16 80 28 L66 36 L82 44 L56 54 L26 52 Z" fill="${cHi}" stroke="${dk}" stroke-width="2.5" stroke-linejoin="round"/>
        <path d="M24 38 C38 28 56 27 72 32 L54 44 L28 45 Z" fill="${c2}"/>
        <polygon points="54,32 63,34 55,38" fill="#22c55e" stroke="${dk}" stroke-width="1.3"/>
        <path d="M64 36 L82 44 L62 46 Z" fill="#facc15" stroke="${dk}" stroke-width="1.6"/>`;
  }
}

function createTeamLogoSVG(team, size = 36) {
  const uid = (++_logoUidSeq);
  const c1 = team.color1 || '#2563eb';
  const c1Dark = shadeHex(c1, -38);
  const c1Lite = shadeHex(c1, 42);
  const c2 = (team.color2 && team.color2.toLowerCase() !== c1.toLowerCase()) ? team.color2 : '#f8fafc';
  const cHi = (c2 === '#000000' || c2 === '#111827' || c2 === '#101820') ? '#f8fafc' : c2;
  const sym = team.emblem || 'hawk';
  const txt = (team.abbr || 'TM').slice(0, 3).toUpperCase();
  const mascot = getMascotSymbolPaths(sym, c1, c2, cHi);

  return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="bg_${uid}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${c1Lite}"/>
        <stop offset="48%" stop-color="${c1}"/>
        <stop offset="100%" stop-color="${c1Dark}"/>
      </linearGradient>
      <linearGradient id="rim_${uid}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#ffffff"/>
        <stop offset="35%" stop-color="${cHi}"/>
        <stop offset="70%" stop-color="#94a3b8"/>
        <stop offset="100%" stop-color="#ffffff"/>
      </linearGradient>
      <linearGradient id="gloss_${uid}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#ffffff" stop-opacity="0.34"/>
        <stop offset="55%" stop-color="#ffffff" stop-opacity="0.04"/>
        <stop offset="100%" stop-color="#000000" stop-opacity="0.22"/>
      </linearGradient>
    </defs>
    <!-- 外側ドロップシャドウ＆太二重アウトライン盾ベース -->
    <path d="M50 5 L91 17 L86 58 C83 78 67 91 50 97 C33 91 17 78 14 58 L9 17 Z" fill="#050811" transform="translate(1.5, 2)" opacity="0.55"/>
    <path d="M50 4 L91 16 L86 57 C83 77 67 90 50 96 C33 90 17 77 14 57 L9 16 Z" fill="#0a0f1c"/>
    <path d="M50 7 L87 18 L82.5 56 C80 74 65 86 50 92 C35 86 20 74 17.5 56 L13 18 Z" fill="url(#bg_${uid})" stroke="url(#rim_${uid})" stroke-width="3.6" stroke-linejoin="round"/>
    <path d="M50 10 L84 20 L80 55 C77.5 71 64 82 50 88 C36 82 22.5 71 20 55 L16 20 Z" fill="url(#gloss_${uid})"/>
    <!-- チーム固有マスコット・シンボル -->
    ${mascot}
    <!-- 下部3Dスポーツタイポグラフィ・リボン -->
    <path d="M16 69 L84 69 L79 84 L50 91 L21 84 Z" fill="#090e17" stroke="url(#rim_${uid})" stroke-width="2.2" stroke-linejoin="round"/>
    <text x="50" y="83.5" text-anchor="middle" font-family="Impact, 'Arial Black', sans-serif" font-weight="900" font-size="16.5" letter-spacing="1.2" fill="#ffffff" stroke="#000000" stroke-width="1.2" paint-order="stroke">${txt}</text>
  </svg>`;
}

// チームカラー＆ロゴ入り 立体アメフトヘルメットSVG生成
function createHelmetSVG(team, size = 38, facing = 'right') {
  const uid = (++_logoUidSeq);
  const c1 = team.color1 || '#2563eb';
  const c1Lite = shadeHex(c1, 52);
  const c1Dark = shadeHex(c1, -44);
  const c2 = (team.color2 && team.color2.toLowerCase() !== c1.toLowerCase()) ? team.color2 : '#f8fafc';
  const cHi = (c2 === '#000000' || c2 === '#111827' || c2 === '#101820') ? '#f8fafc' : c2;
  const maskCol = (c2 === '#ffffff' || c2 === '#f8fafc') ? '#cbd5e1' : cHi;
  const sym = team.emblem || 'hawk';
  const mascot = getMascotSymbolPaths(sym, c1, c2, cHi);
  const flip = facing === 'left' ? 'transform="translate(100,0) scale(-1,1)"' : '';

  return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <radialGradient id="hsh_${uid}" cx="35%" cy="28%" r="68%">
        <stop offset="0%" stop-color="#ffffff" stop-opacity="0.95"/>
        <stop offset="20%" stop-color="${c1Lite}"/>
        <stop offset="68%" stop-color="${c1}"/>
        <stop offset="100%" stop-color="${c1Dark}"/>
      </radialGradient>
      <clipPath id="hcl_${uid}">
        <path d="M16 56 C14 28 34 10 58 12 C79 14 89 31 85 52 C82 54 75 56 71 63 L64 78 C54 83 34 83 22 72 C17 67 16 61 16 56 Z"/>
      </clipPath>
    </defs>
    <g ${flip}>
      <!-- 接地ドロップシャドウ -->
      <ellipse cx="52" cy="89" rx="34" ry="6" fill="#000000" opacity="0.38"/>
      <!-- ヘルメット本体シェル -->
      <path d="M16 56 C14 28 34 10 58 12 C79 14 89 31 85 52 C82 54 75 56 71 63 L64 78 C54 83 34 83 22 72 C17 67 16 61 16 56 Z"
            fill="url(#hsh_${uid})" stroke="#090e17" stroke-width="2.8" stroke-linejoin="round"/>
      <!-- 中央ストライプ（シェル上端沿い） -->
      <g clip-path="url(#hcl_${uid})">
        <path d="M22 18 C40 8 66 9 84 26" fill="none" stroke="${cHi}" stroke-width="6.5" opacity="0.92"/>
        <path d="M24 22 C41 13 65 14 82 29" fill="none" stroke="#ffffff" stroke-width="1.6" opacity="0.65"/>
      </g>
      <!-- シェル側面のチームマスコットロゴ -->
      <g transform="translate(22, 26) scale(0.46)">
        ${mascot}
      </g>
      <!-- イヤーホール＆チンストラップ留め具 -->
      <circle cx="48" cy="64" r="4.5" fill="#0b111c" stroke="#94a3b8" stroke-width="1.4"/>
      <circle cx="58" cy="74" r="2.2" fill="#e2e8f0"/>
      <!-- チンストラップ -->
      <path d="M58 74 Q74 83 84 74" fill="none" stroke="#f8fafc" stroke-width="3.2" stroke-linecap="round"/>
      <!-- フェイスマスク（立体バー構造） -->
      <g stroke="${maskCol}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" fill="none">
        <path d="M77 45 L93 48 C96 49 97 56 94 64 L82 77 L68 75"/>
        <path d="M74 55 L95 57"/>
        <path d="M71 65 L91 66"/>
        <path d="M84 47 L82 74"/>
        <path d="M90 50 L88 68"/>
      </g>
      <!-- 光沢ハイライト -->
      <path d="M28 28 C37 18 52 16 64 20" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" opacity="0.48"/>
    </g>
  </svg>`;
}

const _helmetImgCache = {};
function getHelmetImage(team, facing = 'right') {
  const key = `${team.id}_${team.color1}_${team.color2}_${team.emblem}_${facing}`;
  if (_helmetImgCache[key]) return _helmetImgCache[key];
  const img = new Image();
  img.onload = () => { if (!isSimulating) renderGame(); };
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(createHelmetSVG(team, 140, facing));
  _helmetImgCache[key] = img;
  return img;
}

// Canvas 50ヤード透かしロゴ用 SVG->Image キャッシュ
const _midfieldLogoCache = {};
function getMidfieldLogoImage(team) {
  const key = `${team.id}_${team.color1}_${team.color2}_${team.emblem}_${team.abbr}`;
  if (_midfieldLogoCache[key]) return _midfieldLogoCache[key];
  const svgStr = createTeamLogoSVG(team, 180);
  const img = new Image();
  img.onload = () => { if (!isSimulating) renderGame(); };
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgStr);
  _midfieldLogoCache[key] = img;
  return img;
}



// ========= 都市別「実際の室内」フロントオフィス ＆ クラブハウスSVGイラスト =========
function createCityLandmarkBannerSVG(team, mode = 'clubhouse') {
  const uid = (++_logoUidSeq);
  const id = (team && team.id) || 'SFM';
  const reg = (team && team.region) || 'NA';
  const sc = (team && team.scenery) || 'city';
  const isOff = (mode === 'offseason');
  const c1 = (team && team.color1) || '#2563eb';
  const c2 = (team && team.color2 && team.color2.toLowerCase() !== c1.toLowerCase()) ? team.color2 : '#fbbf24';

  // 都市・地域別インテリアテーマ（壁・床・家具・アクセント）
  let wallA = '#1e293b', wallB = '#334155', floorCol = '#475569', deskCol = '#78350f', accentTrim = c2, decorExtra = '';
  if (id === 'TOK') {
    wallA = '#1e2433'; wallB = '#2d3748'; floorCol = '#7c5332'; deskCol = '#451a03'; accentTrim = '#ef4444';
    decorExtra = `<g stroke="#d6d3d1" stroke-width="1" opacity="0.45"><line x1="12" y1="18" x2="12" y2="112"/><line x1="28" y1="18" x2="28" y2="112"/><line x1="6" y1="42" x2="46" y2="42"/><line x1="6" y1="68" x2="46" y2="68"/></g>`;
  } else if (id === 'LON') {
    wallA = '#451a1a'; wallB = '#5c2626'; floorCol = '#3b2416'; deskCol = '#451a03'; accentTrim = '#facc15';
    decorExtra = `<g fill="#7f1d1d" opacity="0.35"><rect x="6" y="24" width="18" height="7"/><rect x="28" y="24" width="18" height="7"/><rect x="14" y="34" width="18" height="7"/><rect x="6" y="44" width="18" height="7"/></g>`;
  } else if (id === 'PAR') {
    wallA = '#2e2a3b'; wallB = '#443f59'; floorCol = '#5c4d3c'; deskCol = '#3f3f46'; accentTrim = '#fde047';
    decorExtra = `<rect x="10" y="24" width="32" height="24" rx="2" fill="#0f172a" stroke="#fde047" stroke-width="1.6"/><circle cx="26" cy="36" r="6" fill="${c1}" opacity="0.85"/>`;
  } else if (reg === 'SA') {
    wallA = '#164e63'; wallB = '#155e75'; floorCol = '#92400e'; deskCol = '#b45309'; accentTrim = '#4ade80';
    decorExtra = `<path d="M16,118 Q18,92 24,78 M24,78 Q12,72 8,82 M24,78 Q34,70 38,80" stroke="#22c55e" stroke-width="3" fill="none"/>`;
  } else if (reg === 'AF') {
    wallA = '#451a03'; wallB = '#78350f'; floorCol = '#92400e'; deskCol = '#451a03'; accentTrim = '#facc15';
    decorExtra = `<polygon points="12,30 24,18 36,30 24,42" fill="#f59e0b" opacity="0.65"/><polygon points="18,30 24,24 30,30 24,36" fill="#fef08a"/>`;
  } else if (reg === 'AS') {
    wallA = '#0f172a'; wallB = '#1e3a5f'; floorCol = '#334155'; deskCol = '#1e293b'; accentTrim = '#38bdf8';
    decorExtra = `<line x1="6" y1="20" x2="354" y2="20" stroke="#38bdf8" stroke-width="2" class="v13-neon"/>`;
  } else if (reg === 'EU') {
    wallA = '#27272a'; wallB = '#3f3f46'; floorCol = '#52525b'; deskCol = '#451a03'; accentTrim = '#e2e8f0';
  }

  let skyA = '#0284c7', skyB = '#93c5fd';
  if (isOff) { skyA = '#1e1b4b'; skyB = '#6d28d9'; }
  else if (reg === 'AF') { skyA = '#d97706'; skyB = '#fef08a'; }
  else if (reg === 'SA') { skyA = '#0284c7'; skyB = '#6ee7b7'; }
  else if (reg === 'AS') { skyA = '#1d4ed8'; skyB = '#f9a8d4'; }

  let outsideView = '';
  if (id === 'TOK') {
    outsideView = `<polygon points="82,88 150,38 218,88" fill="#334155"/><polygon points="134,50 150,38 166,50" fill="#f8fafc"/>
      <path d="M236,88 L244,28 L252,88" stroke="#ef4444" stroke-width="2.4" fill="none"/><circle cx="244" cy="26" r="2.8" fill="#fde047" class="v13-neon"/>
      <rect x="262" y="48" width="14" height="40" fill="#0f172a"/><rect x="265" y="54" width="8" height="3" fill="#38bdf8" class="v13-neon"/>`;
  } else if (id === 'LON') {
    outsideView = `<rect x="96" y="28" width="16" height="60" fill="#1e293b"/><polygon points="95,28 104,16 113,28" fill="#475569"/>
      <circle cx="104" cy="39" r="4.5" fill="#fef08a"/><rect x="196" y="44" width="12" height="44" fill="#334155"/><rect x="242" y="44" width="12" height="44" fill="#334155"/>
      <line x1="176" y1="68" x2="274" y2="68" stroke="#cbd5e1" stroke-width="2.5"/><ellipse cx="170" cy="78" rx="70" ry="9" fill="#e2e8f0" opacity="0.24" class="v13-cloud"/>`;
  } else if (id === 'PAR') {
    outsideView = `<path d="M214,88 L226,20 L238,88 M219,66 L233,66 M222,48 L230,48" stroke="#e2e8f0" stroke-width="2.3" fill="none"/><circle cx="226" cy="20" r="2.8" fill="#fde047" class="v13-neon"/>
      <rect x="102" y="54" width="30" height="34" fill="#475569"/><path d="M111,88 L111,68 A6,6 0 0,1 123,68 L123,88 Z" fill="${skyB}" opacity="0.5"/>`;
  } else if (id === 'SFM') {
    outsideView = `<rect x="122" y="32" width="5" height="56" fill="#dc2626"/><rect x="228" y="32" width="5" height="56" fill="#dc2626"/>
      <path d="M72,68 Q125,34 176,66 Q230,34 288,68" stroke="#ef4444" stroke-width="2.2" fill="none"/><rect x="68" y="76" width="224" height="12" fill="#0369a1"/>`;
  } else if (reg === 'AF') {
    outsideView = `<circle cx="236" cy="40" r="18" fill="#fde047" class="v13-sun"/><path d="M68,74 Q160,60 292,72 L292,88 L68,88 Z" fill="#78350f"/>
      <rect x="148" y="48" width="16" height="34" fill="#1e293b"/><rect x="170" y="38" width="18" height="44" fill="#0f172a"/>`;
  } else if (reg === 'SA') {
    outsideView = `<polygon points="74,88 134,32 194,88" fill="#15803d"/><polygon points="154,88 214,40 274,88" fill="#166534"/>
      <polygon points="246,88 251,26 256,88" fill="#f8fafc"/><path d="M76,82 Q150,74 282,82" stroke="#38bdf8" stroke-width="2.2" fill="none" class="v13-wave"/>`;
  } else if (sc === 'beach') {
    outsideView = `<circle cx="246" cy="34" r="13" fill="#fde047" class="v13-sun"/><rect x="68" y="68" width="224" height="20" fill="#0284c7"/>
      <path d="M72,78 Q120,73 170,78 T288,78" stroke="#e0f2fe" stroke-width="1.8" fill="none" class="v13-wave"/>`;
  } else if (sc === 'mountain') {
    outsideView = `<polygon points="72,88 138,26 204,88" fill="#334155"/><polygon points="122,42 138,26 154,42" fill="#ffffff"/>
      <polygon points="168,88 234,22 292,88" fill="#475569"/><polygon points="218,38 234,22 250,38" fill="#ffffff"/>`;
  } else {
    outsideView = `<rect x="86" y="46" width="18" height="42" fill="#0f172a"/><rect x="110" y="32" width="22" height="56" fill="#1e293b"/>
      <rect x="140" y="50" width="16" height="38" fill="#0f172a"/><rect x="204" y="28" width="22" height="60" fill="#1e293b"/>
      <rect x="234" y="40" width="20" height="48" fill="#0f172a"/><rect x="210" y="36" width="4" height="4" fill="#fde047" class="v13-neon"/>`;
  }

  let interiorSvg = '';
  if (isOff) {
    interiorSvg = `
      <rect x="8" y="44" width="52" height="38" rx="3" fill="#f8fafc" stroke="#64748b" stroke-width="2"/>
      <path d="M14,68 L28,54 L44,62 L52,50" fill="none" stroke="${c1}" stroke-width="1.8"/>
      <circle cx="14" cy="68" r="2.2" fill="#ef4444"/><circle cx="52" cy="50" r="2.2" fill="#16a34a"/>
      <rect x="300" y="32" width="52" height="64" rx="3" fill="#1e293b" stroke="${accentTrim}" stroke-width="1.4"/>
      <line x1="302" y1="54" x2="350" y2="54" stroke="#64748b" stroke-width="2"/>
      <line x1="302" y1="76" x2="350" y2="76" stroke="#64748b" stroke-width="2"/>
      <polygon points="316,52 322,38 328,52" fill="#facc15"/><circle cx="322" cy="38" r="4" fill="#fde047"/>
      <circle cx="338" cy="46" r="6" fill="${c1}" stroke="#fff" stroke-width="1"/>
      <rect x="310" y="60" width="32" height="12" rx="2" fill="${c1}" opacity="0.85"/>
      <polygon points="86,108 274,108 292,142 68,142" fill="${deskCol}" stroke="#0f172a" stroke-width="2"/>
      <rect x="88" y="108" width="184" height="5" fill="${accentTrim}" opacity="0.75"/>
      <rect x="116" y="84" width="44" height="24" rx="2" fill="#090f1d" stroke="#94a3b8" stroke-width="1.6"/>
      <path d="M122,102 L132,94 L142,98 L154,89" stroke="#4ade80" stroke-width="1.8" fill="none" class="v14-screen"/>
      <rect x="198" y="84" width="44" height="24" rx="2" fill="#090f1d" stroke="#94a3b8" stroke-width="1.6"/>
      <rect x="204" y="90" width="14" height="12" fill="${c1}" class="v14-screen"/><rect x="222" y="90" width="14" height="5" fill="#38bdf8"/><rect x="222" y="97" width="10" height="5" fill="#facc15"/>
      <rect x="135" y="108" width="6" height="5" fill="#64748b"/><rect x="217" y="108" width="6" height="5" fill="#64748b"/>
    `;
  } else {
    interiorSvg = `
      <g>
        <rect x="6" y="34" width="18" height="72" rx="2" fill="${c1}" stroke="#0f172a" stroke-width="1.5"/>
        <rect x="25" y="34" width="18" height="72" rx="2" fill="${c1}" stroke="#0f172a" stroke-width="1.5"/>
        <rect x="44" y="34" width="18" height="72" rx="2" fill="${c1}" stroke="#0f172a" stroke-width="1.5"/>
        <rect x="9" y="39" width="12" height="6" fill="#0f172a"/><rect x="28" y="39" width="12" height="6" fill="#0f172a"/><rect x="47" y="39" width="12" height="6" fill="#0f172a"/>
        <circle cx="15" cy="56" r="5" fill="${c2}"/><circle cx="34" cy="56" r="5" fill="${c2}"/><circle cx="53" cy="56" r="5" fill="${c2}"/>
      </g>
      <rect x="296" y="34" width="58" height="36" rx="3" fill="#090f1d" stroke="#38bdf8" stroke-width="1.8"/>
      <rect x="301" y="39" width="48" height="26" fill="#15803d" class="v14-screen"/>
      <line x1="325" y1="39" x2="325" y2="65" stroke="#fff" stroke-width="1"/>
      <path d="M308,58 L322,48 L340,52" stroke="#facc15" stroke-width="1.8" fill="none"/>
      <rect x="94" y="96" width="172" height="24" rx="6" fill="${c1}" stroke="#0f172a" stroke-width="1.8"/>
      <rect x="98" y="106" width="164" height="16" rx="4" fill="${shadeHex(c1, 24)}"/>
      <rect x="132" y="122" width="96" height="14" rx="3" fill="${deskCol}" stroke="#0f172a" stroke-width="1.5"/>
      <ellipse cx="180" cy="128" rx="8" ry="4.5" fill="#92400e" stroke="#fef3c7" stroke-width="1"/>
    `;
  }

  return `<svg viewBox="0 0 360 142" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="iw_${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${wallA}"/><stop offset="100%" stop-color="${wallB}"/></linearGradient>
      <linearGradient id="os_${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${skyA}"/><stop offset="100%" stop-color="${skyB}"/></linearGradient>
      <clipPath id="win_${uid}"><rect x="68" y="16" width="224" height="72" rx="4"/></clipPath>
    </defs>
    <rect width="360" height="106" fill="url(#iw_${uid})"/>
    <polygon points="0,106 360,106 360,142 0,142" fill="${floorCol}"/>
    <line x1="0" y1="106" x2="360" y2="106" stroke="${accentTrim}" stroke-width="2" opacity="0.65"/>
    ${decorExtra}
    <g clip-path="url(#win_${uid})">
      <rect x="68" y="16" width="224" height="72" fill="url(#os_${uid})"/>
      <g class="v13-cloud" opacity="0.55">
        <ellipse cx="116" cy="30" rx="22" ry="6" fill="#ffffff"/>
        <ellipse cx="222" cy="26" rx="24" ry="6" fill="#ffffff"/>
      </g>
      ${outsideView}
    </g>
    <rect x="68" y="16" width="224" height="72" rx="4" fill="none" stroke="#94a3b8" stroke-width="3"/>
    <line x1="142" y1="16" x2="142" y2="88" stroke="#94a3b8" stroke-width="2" opacity="0.7"/>
    <line x1="218" y1="16" x2="218" y2="88" stroke="#94a3b8" stroke-width="2" opacity="0.7"/>
    <polygon points="74,18 118,18 96,86 74,86" fill="#ffffff" opacity="0.09"/>
    ${interiorSvg}
  </svg>`;
}

// ========= 監督・コーチ専用SVGポートレート（地域外観反映） =========
function createCoachAvatarSVG(coach, team, size = 48) {
  const c1 = (team && team.color1) || '#1e3a8a';
  const c2 = (team && team.color2) || '#fbbf24';
  const reg = (team && team.region) || 'NA';
  const skinMap = { NA:'#e6b48a', EU:'#f5cfa8', AF:'#6b3e26', AS:'#f0c8a0', SA:'#c68b59' };
  const skin = (coach && coach.appearance && SKIN_TONES[coach.appearance.skin]) || skinMap[reg] || '#e6b48a';
  const hCol = (coach && coach.appearance && HAIR_COLORS[coach.appearance.hairColor]) || (reg === 'EU' ? '#4a2c16' : '#18181b');
  return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg">
    <rect width="100" height="100" fill="#1e293b"/>
    <path d="M14 100 C14 74 34 68 50 68 C66 68 86 74 86 100 Z" fill="${c1}"/>
    <path d="M40 70 L50 86 L60 70" fill="none" stroke="${c2}" stroke-width="3"/>
    <rect x="43" y="56" width="14" height="14" rx="4" fill="${skin}"/>
    <ellipse cx="50" cy="44" rx="18" ry="20" fill="${skin}"/>
    <!-- キャップ -->
    <path d="M30 34 C32 16 68 16 70 34 Z" fill="${c1}" stroke="${c2}" stroke-width="2"/>
    <rect x="28" y="31" width="46" height="5" rx="2" fill="${c2}"/>
    <!-- ヘッドセット -->
    <path d="M31 44 L31 54 L45 57" fill="none" stroke="#94a3b8" stroke-width="2.5" stroke-linecap="round"/>
    <circle cx="31" cy="46" r="4.5" fill="#0f172a" stroke="#38bdf8" stroke-width="1.5"/>
    <circle cx="43" cy="44" r="2.2" fill="#111"/><circle cx="57" cy="44" r="2.2" fill="#111"/>
    <path d="M44 54 Q50 57 56 54" stroke="#5a2d1c" stroke-width="1.8" fill="none"/>
    <path d="M38 39 L46 40 M54 40 L62 39" stroke="${hCol}" stroke-width="2" stroke-linecap="round"/>
  </svg>`;
}

// ========= 出身地域・国に応じた自然な外観生成 =========
function generateRegionalAppearance(region, country, pos, seed) {
  const r1 = seededRand(seed + 13.7), r2 = seededRand(seed + 29.3), r3 = seededRand(seed + 47.1), r4 = seededRand(seed + 61.9);
  const pick = (arr, r) => arr[Math.floor(r * arr.length) % arr.length];
  let skinPool = SKIN_KEYS, hairColPool = HAIR_COLOR_KEYS, hairStyPool = HAIR_STYLES, beardPool = BEARD_STYLES;
  if (region === 'AF') {
    skinPool = ['deep','deep','tan','deep','tan'];
    hairColPool = ['black','black','black','brown'];
    hairStyPool = ['buzz','afro','short','mohawk','bald'];
    beardPool = ['none','stubble','goatee','full'];
  } else if (region === 'AS' && country !== 'Australia') {
    skinPool = ['light','fair','light','medium'];
    hairColPool = ['black','black','black','brown'];
    hairStyPool = ['short','buzz','short','long'];
    beardPool = ['none','none','stubble','mustache'];
  } else if (region === 'EU' || country === 'Australia') {
    skinPool = ['fair','fair','light','light','medium'];
    hairColPool = ['brown','blonde','black','red','brown'];
    hairStyPool = ['short','long','buzz','short','bald'];
    beardPool = ['none','stubble','full','goatee','mustache'];
  } else if (region === 'SA') {
    skinPool = ['medium','tan','light','medium','tan'];
    hairColPool = ['black','brown','black','brown'];
    hairStyPool = ['short','long','buzz','mohawk'];
    beardPool = ['stubble','goatee','none','full','mustache'];
  } else {
    skinPool = ['fair','light','medium','tan','deep'];
    hairColPool = ['black','brown','blonde','red','black'];
    hairStyPool = ['short','buzz','afro','long','mohawk','bald'];
    beardPool = ['none','stubble','mustache','goatee','full'];
  }
  const build = (pos === 'OL' || pos === 'DL' || pos === 'FB') ? 'heavy' : ((pos === 'WR' || pos === 'CB' || pos === 'S' || pos === 'K' || pos === 'P') ? 'slim' : 'standard');
  return {
    skin: pick(skinPool, r1),
    hairStyle: pick(hairStyPool, r2),
    hairColor: pick(hairColPool, r3),
    beard: pick(beardPool, r4),
    build
  };
}

function createPlayerAvatarSVG(player, teamColor = '#2563eb', size = 44) {
  const uid = (++_logoUidSeq);
  const app = player.appearance || { skin:'medium', hairStyle:'short', hairColor:'black', beard:'none', build:'standard' };
  const skin = SKIN_TONES[app.skin] || SKIN_TONES.medium;
  const hCol = HAIR_COLORS[app.hairColor] || HAIR_COLORS.black;
  const isLightHair = ['white', 'yellow', 'lime', 'gray', 'blonde'].includes(app.hairColor);
  const hairStroke = isLightHair ? 'rgba(15,23,42,0.52)' : 'rgba(15,23,42,0.28)';
  const browCol = (app.hairColor === 'white' || app.hairColor === 'yellow') ? '#475569' : hCol;

  const shW = app.build === 'heavy' ? 45 : (app.build === 'slim' ? 31 : 38);
  const headRx = app.build === 'heavy' ? 21 : (app.build === 'slim' ? 16.5 : 18.5);
  const neckW = app.build === 'heavy' ? 17 : (app.build === 'slim' ? 11 : 14);

  let hairSvg = '';
  if (app.hairStyle === 'short') {
    hairSvg = `<path d="M${50-headRx} 42 C${50-headRx} 22 ${50+headRx} 22 ${50+headRx} 42 C${50+headRx-3} 32 ${50-headRx+3} 32 ${50-headRx} 42 Z" fill="${hCol}" stroke="${hairStroke}" stroke-width="1.0" stroke-linejoin="round"/>`;
  } else if (app.hairStyle === 'buzz') {
    hairSvg = `<path d="M${50-headRx+1} 39 C${50-headRx+2} 24 ${50+headRx-2} 24 ${50+headRx-1} 39 C${50+headRx-4} 33 ${50-headRx+4} 33 ${50-headRx+1} 39 Z" fill="${hCol}" opacity="0.92" stroke="${hairStroke}" stroke-width="0.9" stroke-linejoin="round"/>`;
  } else if (app.hairStyle === 'afro') {
    hairSvg = `<circle cx="50" cy="31" r="${headRx + 5}" fill="${hCol}" stroke="${hairStroke}" stroke-width="1.1"/>`;
  } else if (app.hairStyle === 'long') {
    hairSvg = `<path d="M${50-headRx-3} 58 L${50-headRx-2} 32 C${50-headRx} 18 ${50+headRx} 18 ${50+headRx+2} 32 L${50+headRx+3} 58 L${50+headRx-2} 54 L${50+headRx-2} 36 C${50+headRx-4} 28 ${50-headRx+4} 28 ${50-headRx+2} 36 L${50-headRx+2} 54 Z" fill="${hCol}" stroke="${hairStroke}" stroke-width="1.0" stroke-linejoin="round"/>`;
  } else if (app.hairStyle === 'mohawk') {
    hairSvg = `<rect x="44" y="14" width="12" height="19" rx="5" fill="${hCol}" stroke="${hairStroke}" stroke-width="1.0"/>`;
  }

  let beardSvg = '';
  if (app.beard === 'stubble') beardSvg = `<path d="M${50-headRx+4} 52 Q50 70 ${50+headRx-4} 52 Q50 64 ${50-headRx+4} 52 Z" fill="${hCol}" opacity="0.38"/>`;
  else if (app.beard === 'mustache') beardSvg = `<path d="M41 53 Q50 49 59 53 Q50 56 41 53 Z" fill="${hCol}" stroke="${hairStroke}" stroke-width="0.6"/>`;
  else if (app.beard === 'goatee') beardSvg = `<path d="M42 54 Q50 51 58 54 L56 64 Q50 67 44 64 Z" fill="${hCol}" stroke="${hairStroke}" stroke-width="0.6"/>`;
  else if (app.beard === 'full') beardSvg = `<path d="M${50-headRx+2} 47 C${50-headRx+2} 66 ${50+headRx-2} 66 ${50+headRx-2} 47 C${50+headRx-6} 55 ${50-headRx+6} 55 ${50-headRx+2} 47 Z" fill="${hCol}" stroke="${hairStroke}" stroke-width="0.7"/>`;

  return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="avbg_${uid}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#e2e8f0"/>
        <stop offset="58%" stop-color="#cbd5e1"/>
        <stop offset="100%" stop-color="#94a3b8"/>
      </linearGradient>
      <radialGradient id="avhl_${uid}" cx="50%" cy="38%" r="48%">
        <stop offset="0%" stop-color="#ffffff" stop-opacity="0.62"/>
        <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="100" height="100" fill="url(#avbg_${uid})"/>
    <rect width="100" height="100" fill="url(#avhl_${uid})"/>
    ${app.hairStyle === 'afro' || app.hairStyle === 'long' ? hairSvg : ''}
    <path d="M${50-shW} 100 C${50-shW} 75 ${50-neckW} 70 50 70 C${50+neckW} 70 ${50+shW} 75 ${50+shW} 100 Z" fill="${teamColor}" stroke="rgba(15,23,42,0.42)" stroke-width="1.2"/>
    <path d="M39 71 L50 83 L61 71" fill="none" stroke="#ffffff" stroke-width="2.6"/>
    <text x="50" y="95" text-anchor="middle" font-family="sans-serif" font-weight="900" font-size="13" fill="#ffffff" stroke="rgba(15,23,42,0.75)" stroke-width="2.2" paint-order="stroke">${player.num}</text>
    <rect x="${50-neckW/2}" y="58" width="${neckW}" height="16" rx="4" fill="${skin}"/>
    <ellipse cx="50" cy="45" rx="${headRx}" ry="21" fill="${skin}" stroke="rgba(15,23,42,0.22)" stroke-width="0.9"/>
    <circle cx="43" cy="43" r="2.1" fill="#111"/>
    <circle cx="57" cy="43" r="2.1" fill="#111"/>
    <path d="M39 38 L46 39 M54 39 L61 38" stroke="${browCol}" stroke-width="2" stroke-linecap="round"/>
    <path d="M45 55 Q50 58 55 55" stroke="#5a2d1c" stroke-width="1.8" fill="none" stroke-linecap="round"/>
    ${beardSvg}
    ${app.hairStyle !== 'afro' && app.hairStyle !== 'long' ? hairSvg : ''}
  </svg>`;
}

// v51: 専属秘書フォールバックSVG（画像未読込時の安全表示）
function createSecretaryFallbackSVG(sec, size = 60) {
  const col = (sec && sec.color) || '#38bdf8';
  const ico = (sec && sec.icon) || '💼';
  const init = (sec && sec.name ? sec.name.slice(0, 1) : '秘');
  return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="sbg_${(sec&&sec.id)||'s1'}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#1e293b"/><stop offset="100%" stop-color="${col}"/></linearGradient></defs>
    <rect width="100" height="100" fill="url(#sbg_${(sec&&sec.id)||'s1'})"/>
    <circle cx="50" cy="40" r="22" fill="rgba(15,23,42,0.55)" stroke="#fde047" stroke-width="2.5"/>
    <text x="50" y="48" text-anchor="middle" font-size="24">${ico}</text>
    <text x="50" y="84" text-anchor="middle" font-family="sans-serif" font-weight="900" font-size="16" fill="#ffffff">${init}</text>
  </svg>`;
}
