'use strict';

/* ═══════════════════════════════════════════════
   POMODORO RPG — app.js
   ═══════════════════════════════════════════════ */

// ─── CONSTANTS ───────────────────────────────────
const LEVELS = [
  { level:1,  minXP:0,    name:'Aprendiz',       rank:'F', icon:'🧙',  color:'#aaa' },
  { level:2,  minXP:100,  name:'Estudante',      rank:'F', icon:'📚',  color:'#aaa' },
  { level:3,  minXP:250,  name:'Praticante',     rank:'E', icon:'✏️',  color:'#7ec8e3' },
  { level:4,  minXP:450,  name:'Focado',         rank:'E', icon:'🔍',  color:'#7ec8e3' },
  { level:5,  minXP:700,  name:'Disciplinado',   rank:'D', icon:'⚔️',  color:'#55cc77' },
  { level:6,  minXP:1000, name:'Persistente',    rank:'D', icon:'🛡️',  color:'#55cc77' },
  { level:7,  minXP:1400, name:'Mestre do Foco', rank:'C', icon:'🔮',  color:'#f5a623' },
  { level:8,  minXP:1900, name:'Especialista',   rank:'C', icon:'🌟',  color:'#f5a623' },
  { level:9,  minXP:2500, name:'Elite',          rank:'B', icon:'💎',  color:'#00d4ff' },
  { level:10, minXP:3200, name:'Sensei',         rank:'B', icon:'🏯',  color:'#00d4ff' },
  { level:11, minXP:4000, name:'Lendário',       rank:'A', icon:'🦅',  color:'#9b59e8' },
  { level:12, minXP:5000, name:'Imortal',        rank:'S', icon:'👑',  color:'#ff6b35' },
  { level:13, minXP:6500, name:'Transcendente',  rank:'SS',icon:'⚡',  color:'#ff4060' },
  { level:14, minXP:8500, name:'Além do Tempo',  rank:'SSS',icon:'🌌', color:'#ffffff' },
];

const ACHIEVEMENTS = [
  { id:'first',     icon:'🍅', name:'Primeira',   desc:'Complete seu 1º pomodoro',   check: s => s.totalPomodoros >= 1 },
  { id:'five',      icon:'🔥', name:'Pegando fogo',desc:'5 pomodoros',               check: s => s.totalPomodoros >= 5 },
  { id:'ten',       icon:'💪', name:'Dez!',        desc:'10 pomodoros',              check: s => s.totalPomodoros >= 10 },
  { id:'fifty',     icon:'🏆', name:'Cinquenta',   desc:'50 pomodoros',              check: s => s.totalPomodoros >= 50 },
  { id:'hundred',   icon:'💯', name:'Centurião',   desc:'100 pomodoros',             check: s => s.totalPomodoros >= 100 },
  { id:'streak3',   icon:'📅', name:'3 dias',      desc:'3 dias seguidos',           check: s => s.streak >= 3 },
  { id:'streak7',   icon:'🗓️', name:'Semana',      desc:'7 dias seguidos',           check: s => s.streak >= 7 },
  { id:'streak30',  icon:'🏅', name:'Mês inteiro', desc:'30 dias seguidos',          check: s => s.streak >= 30 },
  { id:'lvl5',      icon:'⚔️', name:'Nível 5',     desc:'Chegue ao nível 5',         check: s => s.level >= 5 },
  { id:'lvl10',     icon:'💎', name:'Nível 10',    desc:'Chegue ao nível 10',        check: s => s.level >= 10 },
  { id:'combo3',    icon:'⚡', name:'Combo x3',    desc:'Combo de 3 pomodoros',      check: s => s.maxCombo >= 3 },
  { id:'early',     icon:'🌅', name:'Madrugador',  desc:'Pomodoro antes das 8h',     check: s => s.hasEarlyPomodoro },
  { id:'night',     icon:'🦉', name:'Coruja',      desc:'Pomodoro após as 22h',      check: s => s.hasNightPomodoro },
  { id:'punch5',    icon:'📍', name:'Pontual',     desc:'Bata o ponto 5 dias',       check: s => s.totalPunchDays >= 5 },
];

const XP_PER_POMODORO = 50;
const COMBO_THRESHOLD_MINUTES = 35; // max minutes between pomodoros to keep combo

// ─── STATE ───────────────────────────────────────
let state = {
  // Settings
  pomodoroTime: 25,
  shortBreakTime: 5,
  longBreakTime: 15,
  longBreakInterval: 4,
  notifEnabled: true,
  vibrateEnabled: true,
  soundEnabled: true,

  // Player
  xp: 0,
  level: 1,
  totalPomodoros: 0,
  todayPomodoros: 0,
  lastPomodoroDate: null,
  streak: 0,
  lastStreakDate: null,
  maxCombo: 0,
  hasEarlyPomodoro: false,
  hasNightPomodoro: false,
  totalPunchDays: 0,
  earnedAchievements: [],

  // Timer
  currentMode: 'pomodoro', // pomodoro | short | long
  sessionCount: 0,         // pomodoros done this cycle
  isRunning: false,
  timeLeft: 25 * 60,
  totalTime: 25 * 60,

  // Combo
  comboCount: 0,
  lastPomodoroEnd: null,

  // Attendance
  schedules: [],
  punchHistory: {}, // { 'YYYY-MM-DD': [{time, label, manual}] }
  todayDate: todayStr(),

  // Session log
  sessionLog: [],
};

let timerInterval = null;
let attendanceCheckInterval = null;
let audioCtx = null;

// ─── STORAGE ─────────────────────────────────────
function save() {
  try {
    localStorage.setItem('pomodoroRPG_v2', JSON.stringify(state));
  } catch(e) { console.warn('Save failed', e); }
}

function load() {
  try {
    const raw = localStorage.getItem('pomodoroRPG_v2');
    if (raw) {
      const saved = JSON.parse(raw);
      Object.assign(state, saved);
    }
  } catch(e) { console.warn('Load failed', e); }
}

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

// ─── INIT ─────────────────────────────────────────
function init() {
  load();
  checkDayRollover();
  registerSW();
  requestNotifPermission();
  setupTimer();
  setupModals();
  setupSettings();
  setupAttendance();
  setupInstallBanner();
  renderAll();
  startAttendanceCheck();
  handleSWMessages();
}

// ─── DAY ROLLOVER ────────────────────────────────
function checkDayRollover() {
  const today = todayStr();
  if (state.todayDate !== today) {
    // New day
    if (state.todayPomodoros > 0) {
      updateStreak(state.todayDate);
    } else if (state.streak > 0) {
      // No pomodoros yesterday, check if it was yesterday
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      if (state.lastStreakDate !== yesterday.toISOString().slice(0, 10)) {
        state.streak = 0;
      }
    }
    state.todayPomodoros = 0;
    state.todayDate = today;
    save();
  }
}

function updateStreak(dateStr) {
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yStr = yesterday.toISOString().slice(0, 10);

  if (!state.lastStreakDate || state.lastStreakDate === yStr) {
    state.streak = (state.streak || 0) + 1;
  } else if (state.lastStreakDate !== dateStr) {
    state.streak = 1;
  }
  state.lastStreakDate = dateStr;
}

// ─── SERVICE WORKER ──────────────────────────────
function registerSW() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').then(reg => {
      console.log('SW registered', reg.scope);
    }).catch(e => console.warn('SW failed', e));
  }
}

function handleSWMessages() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', e => {
      if (e.data && e.data.type === 'NOTIFICATION_CLICK') {
        if (e.data.data && e.data.data.action === 'punch') {
          punchNow('Alerta automático');
          openModal('modalAttendance');
        }
      }
    });
  }
}

// ─── NOTIFICATIONS ───────────────────────────────
function requestNotifPermission() {
  if ('Notification' in window && Notification.permission === 'default') {
    Notification.requestPermission();
  }
}

function sendNotification(title, body, data = {}, actions = []) {
  if (!state.notifEnabled) return;
  if (!('Notification' in window)) return;

  if (Notification.permission !== 'granted') {
    Notification.requestPermission().then(p => {
      if (p === 'granted') doSendNotif(title, body, data, actions);
    });
    return;
  }
  doSendNotif(title, body, data, actions);
}

function doSendNotif(title, body, data, actions) {
  if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
    navigator.serviceWorker.controller.postMessage({
      type: 'SHOW_NOTIFICATION',
      title, body, data, actions
    });
  } else {
    new Notification(title, { body, icon: './icon-192.png' });
  }
}

// ─── AUDIO ───────────────────────────────────────
function getAudioCtx() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  return audioCtx;
}

function playSound(type = 'done') {
  if (!state.soundEnabled) return;
  try {
    const ctx = getAudioCtx();
    const sequences = {
      done:  [[880,0.1,0.15],[1100,0.25,0.15],[1320,0.4,0.3]],
      tick:  [[880,0,0.05]],
      level: [[523,0,0.1],[659,0.1,0.1],[784,0.2,0.1],[1047,0.3,0.4]],
      punch: [[660,0,0.1],[880,0.12,0.2]],
    };
    const notes = sequences[type] || sequences.done;
    notes.forEach(([freq, delay, dur]) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain); gain.connect(ctx.destination);
      osc.frequency.value = freq;
      osc.type = 'sine';
      gain.gain.setValueAtTime(0, ctx.currentTime + delay);
      gain.gain.linearRampToValueAtTime(0.15, ctx.currentTime + delay + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + dur);
      osc.start(ctx.currentTime + delay);
      osc.stop(ctx.currentTime + delay + dur);
    });
  } catch(e) {}
}

function vibrate(pattern = [150, 50, 150]) {
  if (!state.vibrateEnabled) return;
  if ('vibrate' in navigator) navigator.vibrate(pattern);
}

// ─── TIMER ───────────────────────────────────────
function setupTimer() {
  document.getElementById('btnStart').addEventListener('click', toggleTimer);
  document.getElementById('btnReset').addEventListener('click', resetTimer);
  document.getElementById('btnSkip').addEventListener('click', skipSession);

  document.querySelectorAll('.mode-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      if (state.isRunning) return;
      switchMode(btn.dataset.mode);
    });
  });

  updateTimerDisplay();
}

function toggleTimer() {
  if (state.isRunning) {
    pauseTimer();
  } else {
    startTimer();
  }
}

function startTimer() {
  state.isRunning = true;
  document.getElementById('btnStart').textContent = '⏸';
  document.body.classList.add('running');
  timerInterval = setInterval(tick, 1000);
  save();
}

function pauseTimer() {
  state.isRunning = false;
  document.getElementById('btnStart').textContent = '▶';
  document.body.classList.remove('running');
  clearInterval(timerInterval);
  save();
}

function resetTimer() {
  pauseTimer();
  state.timeLeft = getModeTime(state.currentMode) * 60;
  state.totalTime = state.timeLeft;
  updateTimerDisplay();
  save();
}

function skipSession() {
  pauseTimer();
  completeSession(false);
}

function tick() {
  if (state.timeLeft <= 0) {
    completeSession(true);
    return;
  }

  // Last 10 seconds: tick
  if (state.timeLeft <= 10) playSound('tick');

  state.timeLeft--;
  updateTimerDisplay();
}

function completeSession(natural = true) {
  clearInterval(timerInterval);
  state.isRunning = false;
  document.getElementById('btnStart').textContent = '▶';
  document.body.classList.remove('running');

  const wasPomodoro = state.currentMode === 'pomodoro';

  if (wasPomodoro && natural) {
    handlePomodoroComplete();
  }

  // Determine next mode
  if (wasPomodoro) {
    state.sessionCount++;
    const isLongBreak = state.sessionCount % state.longBreakInterval === 0;
    const nextMode = isLongBreak ? 'long' : 'short';
    switchMode(nextMode);
    sendNotification('🍅 Pomodoro Completo!', `Hora de descansar. ${isLongBreak ? 'Pausa longa merecida! 🌙' : 'Pausa rápida ☕'}`, {});
  } else {
    switchMode('pomodoro');
    sendNotification('☕ Pausa Encerrada!', 'Hora de focar! Vamos lá 💪', {});
  }

  vibrate([200, 100, 200]);
  playSound('done');
  save();
}

function handlePomodoroComplete() {
  const now = Date.now();
  const hour = new Date().getHours();

  // Streak / day tracking
  checkDayRollover();
  state.totalPomodoros++;
  state.todayPomodoros++;
  updateStreak(todayStr());

  // Time-based achievements
  if (hour < 8) state.hasEarlyPomodoro = true;
  if (hour >= 22) state.hasNightPomodoro = true;

  // Combo
  let comboBonus = 0;
  if (state.lastPomodoroEnd) {
    const minutesSince = (now - state.lastPomodoroEnd) / 60000;
    if (minutesSince <= COMBO_THRESHOLD_MINUTES) {
      state.comboCount = (state.comboCount || 0) + 1;
    } else {
      state.comboCount = 1;
    }
  } else {
    state.comboCount = 1;
  }

  if (state.comboCount > (state.maxCombo || 0)) state.maxCombo = state.comboCount;
  state.lastPomodoroEnd = now;

  // XP calculation
  const baseXP = XP_PER_POMODORO;
  comboBonus = state.comboCount >= 2 ? Math.floor(baseXP * 0.2 * (state.comboCount - 1)) : 0;
  const totalXP = baseXP + comboBonus;

  // Add XP and check level
  const prevLevel = state.level;
  addXP(totalXP);

  // Log
  addLog('🍅', `Pomodoro #${state.totalPomodoros}`, `+${totalXP} XP${comboBonus > 0 ? ` (combo ×${state.comboCount})` : ''}`);

  // Show combo
  if (state.comboCount >= 2) {
    showCombo(state.comboCount);
  }

  // Level up notification
  if (state.level > prevLevel) {
    const lvl = getLevelData(state.level);
    playSound('level');
    showAchievementPopup('⬆️', `LEVEL UP! Nível ${state.level}`, `Você virou ${lvl.name}! Rank ${lvl.rank}`);
    document.querySelector('.avatar-ring').classList.add('level-up-flash');
    setTimeout(() => document.querySelector('.avatar-ring').classList.remove('level-up-flash'), 1000);
  }

  // Check achievements
  checkAchievements();
  renderPlayerStatus();
}

function getModeTime(mode) {
  if (mode === 'short') return state.shortBreakTime;
  if (mode === 'long') return state.longBreakTime;
  return state.pomodoroTime;
}

function switchMode(mode) {
  state.currentMode = mode;
  state.timeLeft = getModeTime(mode) * 60;
  state.totalTime = state.timeLeft;

  // Update tabs
  document.querySelectorAll('.mode-tab').forEach(b => {
    b.classList.toggle('active', b.dataset.mode === mode);
  });

  // Body class for color
  document.body.className = document.body.className
    .replace(/\bmode-\w+/g, '').trim();
  if (mode !== 'pomodoro') document.body.classList.add(`mode-${mode}`);
  if (state.isRunning) document.body.classList.add('running');

  updateTimerDisplay();
  renderSessionDots();
  save();
}

function updateTimerDisplay() {
  const mins = Math.floor(state.timeLeft / 60).toString().padStart(2, '0');
  const secs = (state.timeLeft % 60).toString().padStart(2, '0');
  document.getElementById('timerDisplay').textContent = `${mins}:${secs}`;

  // Progress ring
  const CIRCUMFERENCE = 603.19;
  const progress = state.totalTime > 0 ? state.timeLeft / state.totalTime : 1;
  const offset = CIRCUMFERENCE * (1 - progress);
  document.getElementById('timerProgress').style.strokeDashoffset = offset;

  // Label
  const labels = { pomodoro:'FOCO', short:'PAUSA', long:'PAUSA LONGA' };
  document.getElementById('sessionLabel').textContent = labels[state.currentMode] || 'FOCO';

  // Page title
  document.title = `${mins}:${secs} — PomodoroRPG`;
}

// ─── XP & LEVELS ────────────────────────────────
function addXP(amount) {
  state.xp = (state.xp || 0) + amount;

  // Calculate level from XP
  let newLevel = 1;
  for (let i = LEVELS.length - 1; i >= 0; i--) {
    if (state.xp >= LEVELS[i].minXP) {
      newLevel = LEVELS[i].level;
      break;
    }
  }
  state.level = newLevel;
  renderPlayerStatus();
}

function getLevelData(level) {
  return LEVELS.find(l => l.level === level) || LEVELS[0];
}

function getNextLevelData(level) {
  return LEVELS.find(l => l.level === level + 1) || null;
}

// ─── COMBO ───────────────────────────────────────
function showCombo(count) {
  const el = document.getElementById('comboDisplay');
  document.getElementById('comboCount').textContent = `×${count}`;
  el.style.display = 'flex';
  clearTimeout(el._timeout);
  el._timeout = setTimeout(() => { el.style.display = 'none'; }, 3500);
}

// ─── ACHIEVEMENTS ────────────────────────────────
function checkAchievements() {
  const earned = state.earnedAchievements || [];
  let newlyEarned = [];

  ACHIEVEMENTS.forEach(ach => {
    if (!earned.includes(ach.id) && ach.check(state)) {
      earned.push(ach.id);
      newlyEarned.push(ach);
    }
  });

  state.earnedAchievements = earned;

  if (newlyEarned.length > 0) {
    const ach = newlyEarned[0];
    setTimeout(() => {
      showAchievementPopup(ach.icon, 'CONQUISTA!', ach.desc);
    }, 800);
  }
}

function showAchievementPopup(icon, title, desc) {
  const popup = document.getElementById('achievementPopup');
  document.getElementById('achIcon').textContent = icon;
  document.getElementById('achTitle').textContent = title;
  document.getElementById('achDesc').textContent = desc;
  popup.classList.add('show');
  clearTimeout(popup._timeout);
  popup._timeout = setTimeout(() => popup.classList.remove('show'), 3500);
}

// ─── SESSION LOG ─────────────────────────────────
function addLog(icon, desc, xp = '') {
  const now = new Date();
  const time = now.toLocaleTimeString('pt-BR', { hour:'2-digit', minute:'2-digit' });
  state.sessionLog = [{ icon, desc, xp, time }, ...(state.sessionLog || [])].slice(0, 50);
}

// ─── RENDER ──────────────────────────────────────
function renderAll() {
  renderPlayerStatus();
  renderSessionDots();
  updateTimerDisplay();
}

function renderPlayerStatus() {
  const lvl = getLevelData(state.level);
  const next = getNextLevelData(state.level);

  document.getElementById('playerClass').textContent = lvl.name;
  document.getElementById('rankTag').textContent = `RANK ${lvl.rank}`;
  document.getElementById('levelBadge').textContent = state.level;
  document.getElementById('avatarIcon').textContent = lvl.icon;
  document.getElementById('totalPomodoros').textContent = state.totalPomodoros || 0;
  document.getElementById('streak').textContent = state.streak || 0;
  document.getElementById('todayPomodoros').textContent = state.todayPomodoros || 0;

  // XP bar
  const currentLevelXP = lvl.minXP;
  const nextLevelXP = next ? next.minXP : lvl.minXP + 1000;
  const progress = next
    ? Math.min(100, ((state.xp - currentLevelXP) / (nextLevelXP - currentLevelXP)) * 100)
    : 100;
  document.getElementById('xpFill').style.width = `${progress}%`;
  document.getElementById('xpText').textContent = next
    ? `${state.xp - currentLevelXP} / ${nextLevelXP - currentLevelXP} XP`
    : `${state.xp} XP — MAX`;

  // Avatar glow color
  document.querySelector('.avatar-ring').style.borderColor = lvl.color;
  document.querySelector('.avatar-ring').style.boxShadow =
    `0 0 20px ${lvl.color}55, inset 0 0 20px ${lvl.color}0a`;
}

function renderSessionDots() {
  const container = document.getElementById('sessionDots');
  container.innerHTML = '';
  const total = state.longBreakInterval;
  const done = state.sessionCount % state.longBreakInterval;

  for (let i = 0; i < total; i++) {
    const dot = document.createElement('div');
    dot.className = 'dot';
    if (i < done) dot.classList.add('done');
    else if (i === done && state.currentMode === 'pomodoro') dot.classList.add('current');
    container.appendChild(dot);
  }
}

// ─── MODALS ──────────────────────────────────────
function setupModals() {
  // Open buttons
  document.getElementById('btnSettings').addEventListener('click', () => openModal('modalSettings'));
  document.getElementById('btnAttendance').addEventListener('click', () => { renderAttendance(); openModal('modalAttendance'); });
  document.getElementById('btnHistory').addEventListener('click', () => { renderHistory(); openModal('modalHistory'); });

  // Close buttons
  document.querySelectorAll('.modal-close').forEach(btn => {
    btn.addEventListener('click', () => closeModal(btn.dataset.modal));
  });

  // Click outside
  document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', e => {
      if (e.target === overlay) closeModal(overlay.id);
    });
  });
}

function openModal(id) {
  document.getElementById(id).classList.add('open');
}

function closeModal(id) {
  document.getElementById(id).classList.remove('open');
}

// ─── SETTINGS ────────────────────────────────────
function setupSettings() {
  // Load saved values
  document.getElementById('settingPomodoro').value = state.pomodoroTime;
  document.getElementById('settingShort').value = state.shortBreakTime;
  document.getElementById('settingLong').value = state.longBreakTime;
  document.getElementById('settingInterval').value = state.longBreakInterval;
  document.getElementById('settingNotif').checked = state.notifEnabled;
  document.getElementById('settingVibrate').checked = state.vibrateEnabled;
  document.getElementById('settingSound').checked = state.soundEnabled;

  // Number buttons
  document.querySelectorAll('.num-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const input = document.getElementById(btn.dataset.target);
      const min = parseInt(input.min) || 1;
      const max = parseInt(input.max) || 99;
      let val = parseInt(input.value) || 0;
      if (btn.dataset.op === '+') val = Math.min(max, val + 1);
      else val = Math.max(min, val - 1);
      input.value = val;
    });
  });

  // Save
  document.getElementById('btnSaveSettings').addEventListener('click', saveSettings);

  // Reset data
  document.getElementById('btnResetData').addEventListener('click', () => {
    if (confirm('Apagar TODOS os dados? Isso não pode ser desfeito.')) {
      localStorage.removeItem('pomodoroRPG_v2');
      location.reload();
    }
  });
}

function saveSettings() {
  const wasPomodoro = state.currentMode === 'pomodoro';
  const oldTime = state.pomodoroTime;

  state.pomodoroTime = parseInt(document.getElementById('settingPomodoro').value) || 25;
  state.shortBreakTime = parseInt(document.getElementById('settingShort').value) || 5;
  state.longBreakTime = parseInt(document.getElementById('settingLong').value) || 15;
  state.longBreakInterval = parseInt(document.getElementById('settingInterval').value) || 4;
  state.notifEnabled = document.getElementById('settingNotif').checked;
  state.vibrateEnabled = document.getElementById('settingVibrate').checked;
  state.soundEnabled = document.getElementById('settingSound').checked;

  // If timer isn't running and mode hasn't changed, update time
  if (!state.isRunning) {
    state.timeLeft = getModeTime(state.currentMode) * 60;
    state.totalTime = state.timeLeft;
    updateTimerDisplay();
  }

  renderSessionDots();
  closeModal('modalSettings');
  save();
  showAchievementPopup('✅', 'SALVO', 'Configurações atualizadas');
}

// ─── ATTENDANCE ──────────────────────────────────
function setupAttendance() {
  document.getElementById('btnPunch').addEventListener('click', () => punchNow());
  document.getElementById('btnAddSchedule').addEventListener('click', addSchedule);
}

function punchNow(label = '') {
  const today = todayStr();
  const now = new Date();
  const timeStr = now.toLocaleTimeString('pt-BR', { hour:'2-digit', minute:'2-digit', second:'2-digit' });

  if (!state.punchHistory) state.punchHistory = {};
  if (!state.punchHistory[today]) state.punchHistory[today] = [];

  state.punchHistory[today].push({ time: timeStr, label: label || 'Manual', manual: !label });

  // Count unique punch days
  state.totalPunchDays = Object.keys(state.punchHistory).length;

  playSound('punch');
  vibrate([100, 50, 100]);
  addLog('📍', `Ponto batido${label ? `: ${label}` : ''}`, '');
  checkAchievements();
  renderAttendance();
  save();
}

function addSchedule() {
  const time = document.getElementById('newScheduleTime').value;
  const label = document.getElementById('newScheduleLabel').value.trim() || 'Ponto';

  if (!time) { alert('Por favor, informe o horário'); return; }

  if (!state.schedules) state.schedules = [];
  state.schedules.push({ time, label, id: Date.now() });
  state.schedules.sort((a, b) => a.time.localeCompare(b.time));

  document.getElementById('newScheduleTime').value = '';
  document.getElementById('newScheduleLabel').value = '';

  renderAttendance();
  save();
}

function deleteSchedule(id) {
  state.schedules = state.schedules.filter(s => s.id !== id);
  renderAttendance();
  save();
}

function startAttendanceCheck() {
  // Check every minute
  attendanceCheckInterval = setInterval(checkAttendanceAlerts, 60000);
  // Also check right now
  checkAttendanceAlerts();
}

function checkAttendanceAlerts() {
  if (!state.schedules || !state.notifEnabled) return;

  const now = new Date();
  const currentTime = now.toTimeString().slice(0, 5); // HH:MM

  state.schedules.forEach(schedule => {
    if (schedule.time === currentTime && !schedule._firedToday) {
      schedule._firedToday = todayStr();
      sendNotification(
        `📍 Hora de bater o ponto!`,
        `${schedule.label} — ${schedule.time}`,
        { action: 'punch', label: schedule.label },
        [{ action: 'punch', title: '📍 Bater agora' }]
      );
      vibrate([300, 100, 300, 100, 300]);
    }

    // Reset daily fired flag
    if (schedule._firedToday && schedule._firedToday !== todayStr()) {
      delete schedule._firedToday;
    }
  });
}

function renderAttendance() {
  const today = todayStr();
  const dateEl = document.getElementById('attendanceDate');
  dateEl.textContent = new Date().toLocaleDateString('pt-BR', { weekday:'long', day:'numeric', month:'long' });

  // Today's punches
  const punches = (state.punchHistory && state.punchHistory[today]) || [];
  const punchList = document.getElementById('punchList');
  if (punches.length === 0) {
    punchList.innerHTML = '<div style="color:var(--text-muted);font-family:var(--font-mono);font-size:12px;padding:8px">Nenhum ponto batido hoje</div>';
  } else {
    punchList.innerHTML = punches.map(p => `
      <div class="punch-item">
        <span class="punch-time">🕐 ${p.time}</span>
        <span class="punch-label">${p.label}</span>
        ${p.manual ? '<span class="punch-manual">manual</span>' : ''}
      </div>
    `).join('');
  }

  // Schedules
  const scheduleList = document.getElementById('scheduleList');
  if (!state.schedules || state.schedules.length === 0) {
    scheduleList.innerHTML = '<div style="color:var(--text-muted);font-family:var(--font-mono);font-size:12px;padding:8px">Nenhum alerta configurado</div>';
  } else {
    scheduleList.innerHTML = state.schedules.map(s => `
      <div class="schedule-item">
        <span class="schedule-time">⏰ ${s.time}</span>
        <span class="schedule-label-text">${s.label}</span>
        <button class="schedule-delete" onclick="deleteSchedule(${s.id})">🗑</button>
      </div>
    `).join('');
  }

  // History
  const historyEl = document.getElementById('attendanceHistory');
  const history = state.punchHistory || {};
  const days = Object.keys(history).sort().reverse().slice(0, 14);

  if (days.length === 0) {
    historyEl.innerHTML = '<div style="color:var(--text-muted);font-family:var(--font-mono);font-size:12px;padding:8px">Nenhum histórico ainda</div>';
  } else {
    historyEl.innerHTML = days.map(day => {
      const dayPunches = history[day] || [];
      const dateFormatted = new Date(day + 'T12:00:00').toLocaleDateString('pt-BR', { weekday:'short', day:'numeric', month:'short' });
      return `
        <div class="history-day">
          <div class="history-day-date">${dateFormatted.toUpperCase()}</div>
          <div class="history-day-punches">
            ${dayPunches.map(p => `<span class="history-punch-chip">${p.time.slice(0,5)}</span>`).join('')}
          </div>
        </div>
      `;
    }).join('');
  }
}

// ─── HISTORY & STATS ─────────────────────────────
function renderHistory() {
  // Update stat cards
  document.getElementById('statTotal').textContent = state.totalPomodoros || 0;
  const hours = Math.floor(((state.totalPomodoros || 0) * state.pomodoroTime) / 60);
  const mins  = ((state.totalPomodoros || 0) * state.pomodoroTime) % 60;
  document.getElementById('statHours').textContent = hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
  document.getElementById('statStreak').textContent = state.streak || 0;
  document.getElementById('statXP').textContent = state.xp || 0;

  // Week chart
  renderWeekChart();

  // Achievements
  renderAchievementsGrid();

  // Session log
  renderSessionLog();
}

function renderWeekChart() {
  const chart = document.getElementById('weekChart');
  const days = [];
  const today = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    days.push(d);
  }

  // For now use a simple heuristic — we track today's count directly
  // For past days we'd need a proper daily log. We'll store it.
  if (!state.dailyLog) state.dailyLog = {};
  const todayKey = todayStr();
  state.dailyLog[todayKey] = state.todayPomodoros || 0;

  const maxCount = Math.max(1, ...days.map(d => state.dailyLog[d.toISOString().slice(0,10)] || 0));
  const dayNames = ['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];

  chart.innerHTML = days.map((d, i) => {
    const key = d.toISOString().slice(0, 10);
    const count = state.dailyLog[key] || 0;
    const height = Math.max(3, (count / maxCount) * 60);
    const isToday = key === todayKey;
    return `
      <div class="week-bar-wrap">
        <div class="week-count">${count || ''}</div>
        <div class="week-bar${isToday ? ' today' : ''}" style="height:${height}px"></div>
        <div class="week-day" style="${isToday ? 'color:var(--accent)' : ''}">${dayNames[d.getDay()]}</div>
      </div>
    `;
  }).join('');
}

function renderAchievementsGrid() {
  const grid = document.getElementById('achievementsGrid');
  const earned = state.earnedAchievements || [];

  grid.innerHTML = ACHIEVEMENTS.map(ach => {
    const isEarned = earned.includes(ach.id);
    return `
      <div class="achievement-card ${isEarned ? 'earned' : 'locked'}" title="${ach.desc}">
        <div class="ach-card-icon">${ach.icon}</div>
        <div class="ach-card-name">${ach.name}</div>
      </div>
    `;
  }).join('');
}

function renderSessionLog() {
  const log = document.getElementById('sessionLog');
  const entries = state.sessionLog || [];

  if (entries.length === 0) {
    log.innerHTML = '<div style="color:var(--text-muted);font-family:var(--font-mono);font-size:12px;padding:8px">Nenhuma sessão ainda</div>';
    return;
  }

  log.innerHTML = entries.slice(0, 30).map(e => `
    <div class="log-item">
      <span class="log-icon">${e.icon}</span>
      <span class="log-time">${e.time}</span>
      <span class="log-desc">${e.desc}</span>
      <span class="log-xp">${e.xp}</span>
    </div>
  `).join('');
}

// ─── PWA INSTALL ─────────────────────────────────
function setupInstallBanner() {
  let deferredPrompt = null;

  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    deferredPrompt = e;
    document.getElementById('installBanner').style.display = 'flex';
  });

  document.getElementById('btnInstall').addEventListener('click', async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const result = await deferredPrompt.userChoice;
    deferredPrompt = null;
    document.getElementById('installBanner').style.display = 'none';
  });

  document.getElementById('btnDismissInstall').addEventListener('click', () => {
    document.getElementById('installBanner').style.display = 'none';
  });

  window.addEventListener('appinstalled', () => {
    document.getElementById('installBanner').style.display = 'none';
    showAchievementPopup('📲', 'APP INSTALADO!', 'Use offline à vontade 🎉');
  });
}

// ─── KEEP DAILY LOG UPDATED ──────────────────────
function updateDailyLog() {
  if (!state.dailyLog) state.dailyLog = {};
  state.dailyLog[todayStr()] = state.todayPomodoros || 0;
  // Keep only 60 days
  const keys = Object.keys(state.dailyLog).sort();
  if (keys.length > 60) {
    keys.slice(0, keys.length - 60).forEach(k => delete state.dailyLog[k]);
  }
}

// Patch handlePomodoroComplete to update daily log
const _origHandlePom = handlePomodoroComplete;
// Already integrated above

// ─── VISIBILITY CHANGE (pause on hide) ───────────
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    // Optionally pause when hidden on mobile
    // We leave running to allow background countdown
  } else {
    checkDayRollover();
  }
});

// ─── MAKE deleteSchedule GLOBAL ──────────────────
window.deleteSchedule = deleteSchedule;

// ─── SAVE INTERVAL ───────────────────────────────
setInterval(() => {
  updateDailyLog();
  save();
}, 30000);

// ─── BOOT ────────────────────────────────────────
init();
