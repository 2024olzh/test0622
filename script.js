// script.js
// 1. DATA STATE & CONFIGURATION
let correctWords = ["사과", "바나나", "망고", "오렌지", "포도", "메론", "수박"];
let incorrectWords = ["과자", "초콜릿", "사탕", "젤리", "탄산음료", "케이크", "라면"];

let gameTimer = 30; // selected timer state
let gameModeSpeed = "normal"; // difficulty
let settingLivesMax = "infinite"; // infinite or number

// Gameplay tracking variables
let currentScore = 0;
let scoreHistory = [];
let currentLives = 3;
let totalClicksCorrect = 0;
let totalClicksIncorrect = 0;
let totalCorrectMolesSpawned = 0;
let listCorrectHit = [];  // logs of successfully catch the word: { word: string }
let listIncorrectHit = []; // logs of clicked incorrect word: { word: string }
let listMissedWords = []; // logs of missed correct word labels that ran back down: { word: string }

// HTML Elements
let screenSetup, screenGame, screenGameOver;
let badgeWrapperCorrect, badgeWrapperIncorrect, inputCorrectWord, inputIncorrectWord;

// Audio setup (using HTML5 Web Audio API, synthetically rendering cute beeps with pure vanilla)
let audioContext = null;
let soundEnabled = true;

// Active loop tracking
let activeHoleTimer = null;
let countdownTimerInterval = null;
let gameActive = false;
let secondsLeft = 30;
const speedRates = {
  easy: { minPopTime: 1200, maxPopTime: 1800, spawnInterval: 1400 },
  normal: { minPopTime: 850, maxPopTime: 1300, spawnInterval: 950 },
  hard: { minPopTime: 500, maxPopTime: 850, spawnInterval: 600 }
};

// PRESETS OBJECTS FOR TEACHER EASY SETUP
const presets = {
  fruits: {
    correct: ["사과", "바나나", "수박", "시금치", "당근", "블루베리", "우유", "견과류"],
    incorrect: ["라떼", "초콜릿", "과자", "탄산음료", "사탕", "젤리", "햄버거", "피자", "감자튀김"]
  },
  math: {
    correct: ["2", "4", "8", "16", "32", "50", "96", "100", "78", "44", "12"],
    incorrect: ["1", "3", "7", "15", "29", "51", "99", "11", "27", "13", "85"]
  },
  grammar: {
    correct: ["금세", "설레다", "희한하다", "무난하다", "어물쩍", "웬일인지", "안하고", "오랫동안"],
    incorrect: ["금새", "설레이다", "희안하다", "문안하다", "어물적", "우연일지", "않하고", "오래동안"]
  },
  science: {
    correct: ["공룡", "고양이", "돌고래", "독수리", "원숭이", "사자", "토끼", "판다"],
    incorrect: ["장미", "소나무", "민들레", "선인장", "해바라기", "참나무", "이끼", "고사리"]
  },
  english: {
    correct: ["A", "B", "R", "D", "H", "K", "M", "Y", "P", "Q", "L", "Z"],
    incorrect: ["a", "b", "r", "d", "h", "k", "m", "y", "p", "q", "l", "z"]
  }
};

// 2. INITIALIZATION / RENDERING SETUP
window.addEventListener('DOMContentLoaded', () => {
  // Bind standard layout screen elements
  screenSetup = document.getElementById('screen-setup');
  screenGame = document.getElementById('screen-game');
  screenGameOver = document.getElementById('screen-gameover');

  badgeWrapperCorrect = document.getElementById('badge-wrapper-correct');
  badgeWrapperIncorrect = document.getElementById('badge-wrapper-incorrect');
  inputCorrectWord = document.getElementById('input-correct-word');
  inputIncorrectWord = document.getElementById('input-incorrect-word');

  renderBadgeLists();
  
  // Handle custom hammer visual helper
  setupMouseHammer();
});

function playSynthTone(frequency, type, duration, sweepToFreq = 0) {
  if (!soundEnabled) return;
  try {
    if (!audioContext) {
      audioContext = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioContext.state === 'suspended') {
      audioContext.resume();
    }
    
    const osc = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    
    osc.type = type; // 'sine', 'square', 'sawtooth', 'triangle'
    osc.frequency.setValueAtTime(frequency, audioContext.currentTime);
    
    if (sweepToFreq > 0) {
      osc.frequency.exponentialRampToValueAtTime(sweepToFreq, audioContext.currentTime + duration);
    }
    
    gainNode.gain.setValueAtTime(0.15, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + duration);
    
    osc.connect(gainNode);
    gainNode.connect(audioContext.destination);
    
    osc.start();
    osc.stop(audioContext.currentTime + duration);
  } catch (e) {
    console.log("Audio play error", e);
  }
}

function playSound(type) {
  switch (type) {
    case 'click-right':
      playSynthTone(587.33, 'triangle', 0.12, 1174.66);
      break;
    case 'click-wrong':
      playSynthTone(220, 'sawtooth', 0.35, 60); 
      break;
    case 'golden':
      playSynthTone(523.25, 'sine', 0.1);
      setTimeout(() => playSynthTone(659.25, 'sine', 0.1), 80);
      setTimeout(() => playSynthTone(783.99, 'sine', 0.1), 160);
      setTimeout(() => playSynthTone(1046.50, 'sine', 0.2), 240);
      break;
    case 'pop':
      playSynthTone(350, 'sine', 0.04, 150);
      break;
    case 'countdown':
      playSynthTone(880, 'sine', 0.05);
      break;
    case 'game-start':
      playSynthTone(523.25, 'triangle', 0.1);
      setTimeout(() => playSynthTone(659.25, 'triangle', 0.1), 100);
      setTimeout(() => playSynthTone(783.99, 'triangle', 0.1), 200);
      setTimeout(() => playSynthTone(1046.50, 'triangle', 0.3, 1100), 300);
      break;
    case 'game-over-win':
      playSynthTone(523.25, 'sine', 0.15);
      setTimeout(() => playSynthTone(659.25, 'sine', 0.15), 150);
      setTimeout(() => playSynthTone(783.99, 'sine', 0.15), 300);
      setTimeout(() => playSynthTone(1046.50, 'sine', 0.5, 1200), 450);
      break;
    case 'game-over-sad':
      playSynthTone(196, 'sawtooth', 0.25);
      setTimeout(() => playSynthTone(174.61, 'sawtooth', 0.25), 250);
      setTimeout(() => playSynthTone(146.83, 'sawtooth', 0.5, 80), 500);
      break;
  }
}

function toggleSoundSystem() {
  soundEnabled = !soundEnabled;
  const soundIcon = document.getElementById('sound-icon');
  const soundText = document.getElementById('sound-text');
  const btn = document.getElementById('btn-sound-toggle');
  
  if (soundEnabled) {
    if (soundIcon) soundIcon.innerText = "🔊";
    if (soundText) soundText.innerText = "효과음 켜짐 (Web Audio API)";
    if (btn) btn.className = "px-4 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold rounded-xl border border-indigo-200 text-sm flex items-center gap-1.5 transition-all bouncy-hover";
    playSynthTone(800, 'sine', 0.1);
  } else {
    if (soundIcon) soundIcon.innerText = "🔇";
    if (soundText) soundText.innerText = "효과음 꺼짐";
    if (btn) btn.className = "px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-500 font-bold rounded-xl border border-slate-300 text-sm flex items-center gap-1.5 transition-all bouncy-hover";
  }
}

function applyPreset(presetKey) {
  if (!presets[presetKey]) return;
  
  correctWords = [...presets[presetKey].correct];
  incorrectWords = [...presets[presetKey].incorrect];
  
  renderBadgeLists();
  playSound('click-right');
  
  const btns = document.getElementById('preset-buttons').children;
  for (let btn of btns) {
    btn.classList.remove('ring-4', 'ring-amber-400');
  }
  if (event && event.currentTarget) {
    event.currentTarget.classList.add('ring-4', 'ring-amber-400');
  }
}

function renderBadgeLists() {
  if (!badgeWrapperCorrect || !badgeWrapperIncorrect) return;
  
  badgeWrapperCorrect.innerHTML = '';
  correctWords.forEach((word, index) => {
    const badge = document.createElement('div');
    badge.className = "inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-50 text-emerald-800 text-xs md:text-sm font-bold rounded-xl border border-emerald-200 transition-all shadow-sm";
    badge.innerHTML = `
      <span>${escapeHtml(word)}</span>
      <button onclick="removeWord('correct', ${index})" class="text-emerald-500 hover:text-emerald-700 font-black text-xs p-0.5 hover:bg-emerald-100 rounded">×</button>
    `;
    badgeWrapperCorrect.appendChild(badge);
  });

  badgeWrapperIncorrect.innerHTML = '';
  incorrectWords.forEach((word, index) => {
    const badge = document.createElement('div');
    badge.className = "inline-flex items-center gap-1.5 px-3 py-1 bg-rose-50 text-rose-800 text-xs md:text-sm font-bold rounded-xl border border-rose-200 transition-all shadow-sm";
    badge.innerHTML = `
      <span>${escapeHtml(word)}</span>
      <button onclick="removeWord('incorrect', ${index})" class="text-rose-500 hover:text-rose-700 font-black text-xs p-0.5 hover:bg-rose-100 rounded">×</button>
    `;
    badgeWrapperIncorrect.appendChild(badge);
  });

  updateBoardReferenceGuides();
}

function updateBoardReferenceGuides() {
  const guideCorrect = document.getElementById('guide-words-correct');
  const guideIncorrect = document.getElementById('guide-words-incorrect');

  if (!guideCorrect || !guideIncorrect) return;

  guideCorrect.innerHTML = '';
  guideIncorrect.innerHTML = '';

  if (correctWords.length === 0) {
    guideCorrect.innerHTML = `<span class="text-xs text-emerald-300/60 font-medium">비어있음</span>`;
  } else {
    correctWords.slice(0, 10).forEach(word => {
      const span = document.createElement('span');
      span.className = "px-2 py-0.5 bg-emerald-800/40 border border-emerald-500/30 rounded-lg text-emerald-100 text-xs md:text-sm font-semibold";
      span.innerText = word;
      guideCorrect.appendChild(span);
    });
    if (correctWords.length > 10) {
      const span = document.createElement('span');
      span.className = "text-emerald-300 text-xs font-bold px-1";
      span.innerText = `+${correctWords.length - 10}`;
      guideCorrect.appendChild(span);
    }
  }

  if (incorrectWords.length === 0) {
    guideIncorrect.innerHTML = `<span class="text-xs text-rose-300/60 font-medium">비어있음</span>`;
  } else {
    incorrectWords.slice(0, 10).forEach(word => {
      const span = document.createElement('span');
      span.className = "px-2 py-0.5 bg-rose-850/40 border border-rose-500/30 rounded-lg text-rose-100 text-xs md:text-sm font-semibold";
      span.innerText = word;
      guideIncorrect.appendChild(span);
    });
    if (incorrectWords.length > 10) {
      const span = document.createElement('span');
      span.className = "text-rose-300 text-xs font-bold px-1";
      span.innerText = `+${incorrectWords.length - 10}`;
      guideIncorrect.appendChild(span);
    }
  }
}

function handleWordInput(event, type) {
  if (event.key === 'Enter' || event.key === ',') {
    event.preventDefault();
    addWordFromInput(type);
  }
}

function addWordFromInput(type) {
  const input = type === 'correct' ? inputCorrectWord : inputIncorrectWord;
  if (!input) return;
  const rawValue = input.value.trim();
  if (!rawValue) return;

  const cleanValues = rawValue.split(/[\s,]+/).map(v => v.trim()).filter(v => v.length > 0);
  
  cleanValues.forEach(word => {
    if (type === 'correct') {
      if (!correctWords.includes(word)) {
        correctWords.push(word);
      }
    } else {
      if (!incorrectWords.includes(word)) {
        incorrectWords.push(word);
      }
    }
  });

  input.value = '';
  renderBadgeLists();
  playSynthTone(400, 'sine', 0.08, 600);
}

function removeWord(type, index) {
  if (type === 'correct') {
    correctWords.splice(index, 1);
  } else {
    incorrectWords.splice(index, 1);
  }
  renderBadgeLists();
  playSynthTone(300, 'sine', 0.08, 150);
}

function escapeHtml(str) {
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}

function validateAndStartGame() {
  if (correctWords.length === 0) {
    alert("앗! 🔨 '잡아야 할 단어'를 최소 한 개 이상 등록해주세요! 프리셋을 누르면 빠르게 가능합니다.");
    return;
  }
  if (incorrectWords.length === 0) {
    alert("앗! 🛑 '피해야 할 단어'를 최소 한 개 이상 등록해주세요! 프리셋을 누르면 빠르게 가능합니다.");
    return;
  }

  if (!audioContext) {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioContext && audioContext.state === 'suspended') {
    audioContext.resume();
  }

  startGame();
}

function startGame() {
  const timeSelect = document.getElementById('setting-time');
  gameTimer = parseInt(timeSelect.value) || 30;
  
  const speedSelect = document.getElementById('setting-speed');
  gameModeSpeed = speedSelect.value;
  
  const livesSelect = document.getElementById('setting-lives');
  settingLivesMax = livesSelect.value;

  currentScore = 0;
  currentLives = settingLivesMax === 'infinite' ? 9999 : parseInt(settingLivesMax);
  secondsLeft = gameTimer;
  
  totalClicksCorrect = 0;
  totalClicksIncorrect = 0;
  totalCorrectMolesSpawned = 0;
  listCorrectHit = [];
  listIncorrectHit = [];
  listMissedWords = [];

  document.getElementById('score-text').innerText = "0";
  document.getElementById('timer-text').innerText = secondsLeft;
  
  const livesHeader = document.getElementById('lives-header');
  const livesContainer = document.getElementById('lives-container');
  const accContainer = document.getElementById('acc-text-container');

  if (settingLivesMax === 'infinite') {
    if (livesHeader) livesHeader.innerText = "단어 구별";
    if (livesContainer) livesContainer.classList.add('hidden');
    if (accContainer) accContainer.classList.remove('hidden');
    document.getElementById('accuracy-live').innerText = "100%";
  } else {
    if (livesHeader) livesHeader.innerText = "하트 생명";
    if (livesContainer) livesContainer.classList.remove('hidden');
    if (accContainer) accContainer.classList.add('hidden');
    renderLivesDisplay();
  }

  screenSetup.classList.add('hidden');
  screenGameOver.classList.add('hidden');
  screenGame.classList.remove('hidden');
  screenGame.classList.add('flex');

  setTimeout(() => playSound('game-start'), 100);

  gameActive = true;
  
  for (let i = 0; i < 9; i++) {
    resetMoleAtHole(i);
  }

  startCountdownTimer();
  startGameMoleCycle();
}

function renderLivesDisplay() {
  const livesContainer = document.getElementById('lives-container');
  if (!livesContainer) return;

  let html = '';
  if (settingLivesMax !== 'infinite') {
    for (let i = 0; i < parseInt(settingLivesMax); i++) {
      if (i < currentLives) {
        html += '❤️ ';
      } else {
        html += '🖤 ';
      }
    }
  }
  livesContainer.innerHTML = html;
}

function updateAccuracyDisplay() {
  const totalHits = totalClicksCorrect + totalClicksIncorrect;
  const textNode = document.getElementById('accuracy-live');
  if (!textNode) return;

  if (totalHits === 0) {
    textNode.innerText = "100%";
    return;
  }
  const acc = Math.round((totalClicksCorrect / totalHits) * 100);
  textNode.innerText = `${acc}%`;
}

function startCountdownTimer() {
  if (countdownTimerInterval) clearInterval(countdownTimerInterval);
  
  const progressBar = document.getElementById('game-progress-bar');
  progressBar.style.width = "100%";
  progressBar.className = "bg-gradient-to-r from-teal-400 to-indigo-500 h-full transition-all duration-300";

  countdownTimerInterval = setInterval(() => {
    secondsLeft--;
    document.getElementById('timer-text').innerText = secondsLeft;
    
    const percent = (secondsLeft / gameTimer) * 100;
    progressBar.style.width = `${percent}%`;

    if (secondsLeft <= 5) {
      progressBar.className = "bg-red-500 h-full transition-all duration-200 animate-pulse";
      playSound('countdown');
      document.getElementById('timer-text').classList.add('text-red-600', 'animate-bounce');
    } else {
      document.getElementById('timer-text').classList.remove('text-red-600', 'animate-bounce');
    }

    if (secondsLeft <= 0) {
      endGame(true);
    }
  }, 1000);
}

function startGameMoleCycle() {
  if (activeHoleTimer) clearTimeout(activeHoleTimer);

  const currentRates = speedRates[gameModeSpeed] || speedRates.normal;

  function triggerSpawnCycle() {
    if (!gameActive) return;

    let maxMoelCount = 1;
    const roll = Math.random();
    if (gameModeSpeed === 'hard') {
      maxMoelCount = roll > 0.4 ? 3 : 2;
    } else if (gameModeSpeed === 'normal') {
      maxMoelCount = roll > 0.6 ? 2 : 1;
    } else {
      maxMoelCount = 1;
    }

    let availableHoles = [];
    for (let i = 0; i < 9; i++) {
      const holder = document.getElementById(`mole-holder-${i}`);
      if (holder && holder.getAttribute('data-state') === 'down') {
        availableHoles.push(i);
      }
    }

    availableHoles.sort(() => Math.random() - 0.5);

    const spawnCount = Math.min(maxMoelCount, availableHoles.length);
    for (let s = 0; s < spawnCount; s++) {
      spawnMoleAtHole(availableHoles[s]);
    }

    const spawnDelay = currentRates.spawnInterval * (0.8 + Math.random() * 0.4);
    activeHoleTimer = setTimeout(triggerSpawnCycle, spawnDelay);
  }

  triggerSpawnCycle();
}

function spawnMoleAtHole(holeId) {
  const holder = document.getElementById(`mole-holder-${holeId}`);
  const tag = document.getElementById(`mole-tag-${holeId}`);
  const svg = document.getElementById(`mole-svg-${holeId}`);
  const access = document.getElementById(`mole-accessory-${holeId}`);
  
  if (!holder || !tag || !svg) return;

  const isCorrectWord = Math.random() < 0.6;
  let selectedWord = "";

  if (isCorrectWord) {
    selectedWord = correctWords[Math.floor(Math.random() * correctWords.length)];
    totalCorrectMolesSpawned++;
  } else {
    selectedWord = incorrectWords[Math.floor(Math.random() * incorrectWords.length)];
  }

  const isGolden = isCorrectWord && (Math.random() < 0.15);

  holder.setAttribute('data-word', selectedWord);
  holder.setAttribute('data-target-type', isCorrectWord ? 'correct' : 'incorrect');
  holder.setAttribute('data-golden', isGolden ? 'true' : 'false');
  holder.setAttribute('data-state', 'up');
  holder.setAttribute('data-clicked', 'false');

  tag.innerText = selectedWord;
  
  let fontSizeClass = "text-xs sm:text-sm md:text-base";
  if (selectedWord.length >= 6) {
    fontSizeClass = "text-[9px] sm:text-[10px] md:text-xs";
  } else if (selectedWord.length >= 4) {
    fontSizeClass = "text-[10px] sm:text-[11px] md:text-sm";
  }

  if (isGolden) {
    tag.className = `absolute top-2 sm:top-2.5 md:top-3 z-30 bg-yellow-300 border-2 border-yellow-600 shadow-lg rounded-2xl px-2 sm:px-3 py-0.5 text-center select-none animate-bounce ring-2 ring-yellow-400 font-black text-amber-950 whitespace-nowrap ${fontSizeClass}`;
  } else if (isCorrectWord) {
    tag.className = `absolute top-2 sm:top-2.5 md:top-3 z-30 bg-emerald-50 border-2 border-emerald-500 shadow-md rounded-2xl px-2 sm:px-3 py-0.5 text-center select-none font-black text-emerald-990 whitespace-nowrap ${fontSizeClass}`;
  } else {
    tag.className = `absolute top-2 sm:top-2.5 md:top-3 z-30 bg-rose-50 border-2 border-rose-500 shadow-md rounded-2xl px-2 sm:px-3 py-0.5 text-center select-none font-black text-rose-950 whitespace-nowrap ${fontSizeClass}`;
  }

  const headColor = isGolden ? '#f3b01c' : (isCorrectWord ? '#7d5032' : '#a15555');
  svg.querySelector('ellipse[fill="#7d5032"], ellipse[fill="#f3b01c"], ellipse[fill="#a15555"]').setAttribute('fill', headColor);
  
  const eyesGroup = document.getElementById(`mole-eyes-${holeId}`);
  eyesGroup.innerHTML = `
    <circle cx="34" cy="34" r="6" fill="#000" />
    <circle cx="32" cy="32" r="2" fill="#fff" />
    <circle cx="66" cy="34" r="6" fill="#000" />
    <circle cx="64" cy="32" r="2" fill="#fff" />
  `;

  if (isGolden) {
    access.innerHTML = `
      <polygon points="50,4 54,16 66,16 57,23 60,34 50,28 40,34 43,23 34,16 46,16" fill="#ffe224" stroke="#d48a04" stroke-width="1"/>
      <circle cx="50" cy="18" r="4" fill="#fc301e" />
    `;
  } else if (!isCorrectWord) {
    access.innerHTML = `
      <path d="M 28,26 L 40,30 L 40,27 Z" fill="#000" />
      <path d="M 72,26 L 60,30 L 60,27 Z" fill="#000" />
    `;
  } else {
    access.innerHTML = `
      <rect x="23" y="27" width="22" height="15" rx="3" fill="none" stroke="#243447" stroke-width="2.5" />
      <rect x="55" y="27" width="22" height="15" rx="3" fill="none" stroke="#243447" stroke-width="2.5" />
      <line x1="45" y1="34" x2="55" y2="34" stroke="#243447" stroke-width="3" />
    `;
  }

  holder.style.transition = `transform 0.15s cubic-bezier(0.175, 0.885, 0.32, 1.25)`;
  holder.style.transform = 'translateY(0%)';
  playSound('pop');

  const rates = speedRates[gameModeSpeed] || speedRates.normal;
  const popDuration = rates.minPopTime + Math.random() * (rates.maxPopTime - rates.minPopTime);

  holder.slideDownTimeout = setTimeout(() => {
    if (holder.getAttribute('data-state') === 'up' && holder.getAttribute('data-clicked') === 'false') {
      if (isCorrectWord) {
        listMissedWords.push({ word: selectedWord });
      }
      slideMoleDown(holeId);
    }
  }, popDuration);
}

function slideMoleDown(holeId) {
  const holder = document.getElementById(`mole-holder-${holeId}`);
  if (!holder) return;

  holder.style.transition = 'transform 0.25s ease-in';
  holder.style.transform = 'translateY(100%)';
  holder.setAttribute('data-state', 'down');
}

function resetMoleAtHole(holeId) {
  const holder = document.getElementById(`mole-holder-${holeId}`);
  if (!holder) return;

  if (holder.slideDownTimeout) clearTimeout(holder.slideDownTimeout);
  holder.style.transition = 'none';
  holder.style.transform = 'translateY(100%)';
  holder.setAttribute('data-state', 'down');
  holder.setAttribute('data-clicked', 'false');
}

function setupMouseHammer() {
  const arena = document.getElementById('game-arena');
  const mallet = document.getElementById('mallet');
  if (!arena || !mallet) return;

  arena.addEventListener('mousemove', (e) => {
    const rect = arena.getBoundingClientRect();
    const x = e.clientX - rect.left - 24;
    const y = e.clientY - rect.top - 48;
    mallet.style.left = `${x}px`;
    mallet.style.top = `${y}px`;
  });

  arena.addEventListener('mouseenter', () => {
    mallet.classList.remove('hidden');
  });

  arena.addEventListener('mouseleave', () => {
    mallet.classList.add('hidden');
  });

  arena.addEventListener('mousedown', () => {
    mallet.style.transform = 'rotate(-35deg) scale(1.15)';
  });

  arena.addEventListener('mouseup', () => {
    mallet.style.transform = 'rotate(0deg) scale(1)';
  });
}

function clickMole(holeId) {
  if (!gameActive) return;

  const holder = document.getElementById(`mole-holder-${holeId}`);
  if (!holder || holder.getAttribute('data-state') !== 'up' || holder.getAttribute('data-clicked') === 'true') {
    return;
  }

  holder.setAttribute('data-clicked', 'true');
  if (holder.slideDownTimeout) clearTimeout(holder.slideDownTimeout);

  const word = holder.getAttribute('data-word');
  const category = holder.getAttribute('data-target-type');
  const isGolden = holder.getAttribute('data-golden') === 'true';

  const container = document.getElementById(`hole-container-${holeId}`);
  const centerBoundingRect = container.getBoundingClientRect();
  const arenaRect = document.getElementById('game-arena').getBoundingClientRect();
  
  const floatX = (centerBoundingRect.left + centerBoundingRect.width / 2) - arenaRect.left;
  const floatY = (centerBoundingRect.top) - arenaRect.top;

  const eyesGroup = document.getElementById(`mole-eyes-${holeId}`);
  if (eyesGroup) {
    eyesGroup.innerHTML = `
      <path d="M 28,30 L 38,38 M 38,30 L 28,38" stroke="#000" stroke-width="3" stroke-linecap="round" />
      <path d="M 60,30 L 70,38 M 70,30 L 60,38" stroke="#000" stroke-width="3" stroke-linecap="round" />
    `;
  }

  if (category === 'correct') {
    totalClicksCorrect++;
    let pointsGained = isGolden ? 30 : 10;
    currentScore += pointsGained;

    listCorrectHit.push({ word: word, golden: isGolden });

    createFloatingParticle(floatX, floatY, isGolden ? `🌟 +30` : `👍 +10`, 'text-emerald-500');
    playSound(isGolden ? 'golden' : 'click-right');

    animateScorePump();

  } else {
    totalClicksIncorrect++;
    currentScore = Math.max(0, currentScore - 10);
    
    listIncorrectHit.push({ word: word });

    createFloatingParticle(floatX, floatY, `👎 -10`, 'text-rose-600 font-extrabold scale-110');
    playSound('click-wrong');

    animateScorePump();

    const arena = document.getElementById('game-arena');
    arena.classList.add('animate-bounce');
    setTimeout(() => arena.classList.remove('animate-bounce'), 350);

    if (settingLivesMax !== 'infinite') {
      currentLives--;
      renderLivesDisplay();
      
      if (currentLives <= 0) {
        endGame(false);
        return;
      }
    }
  }

  updateAccuracyDisplay();

  setTimeout(() => {
    slideMoleDown(holeId);
  }, 300);
}

function animateScorePump() {
  const block = document.getElementById('score-block');
  document.getElementById('score-text').innerText = currentScore;
  block.classList.add('scale-125', 'bg-yellow-100', 'border-yellow-400', 'rotate-3');
  setTimeout(() => {
    block.classList.remove('scale-125', 'bg-yellow-100', 'border-yellow-400', 'rotate-3');
  }, 150);
}

function createFloatingParticle(x, y, text, colorClass) {
  const arena = document.getElementById('game-arena');
  if (!arena) return;

  const p = document.createElement('div');
  p.className = `absolute z-40 select-none pointer-events-none font-black text-xl sm:text-2xl tracking-tighter ${colorClass} particle-point`;
  p.style.left = `${x}px`;
  p.style.top = `${y}px`;
  p.innerText = text;

  arena.appendChild(p);
  
  setTimeout(() => {
    if (p.parentNode) {
      p.parentNode.removeChild(p);
    }
  }, 800);
}

function emergencyQuit() {
  if (confirm("정말 게임을 중단하고 단어 입력 설정화면으로 돌아가시겠습니까?")) {
    endGame(false, true);
  }
}

function endGame(victory = true, forceQuitToSetup = false) {
  gameActive = false;
  
  if (activeHoleTimer) clearTimeout(activeHoleTimer);
  if (countdownTimerInterval) clearInterval(countdownTimerInterval);

  screenGame.classList.add('hidden');
  screenGame.classList.remove('flex');

  if (forceQuitToSetup) {
    resetToSetup();
    return;
  }

  const endScore = document.getElementById('end-score');
  const endAcc = document.getElementById('end-accuracy');
  const endHitCount = document.getElementById('end-moles-hit');
  const headerEmoji = document.getElementById('gameover-emoji');
  const headerTitle = document.getElementById('gameover-title');
  const headerReason = document.getElementById('gameover-reason');

  const totalHits = totalClicksCorrect + totalClicksIncorrect;
  const accuracy = totalHits === 0 ? 0 : Math.round((totalClicksCorrect / totalHits) * 100);

  endScore.innerText = `${currentScore}점`;
  endAcc.innerText = `${accuracy}%`;
  endHitCount.innerText = `${totalClicksCorrect}마리`;

  if (settingLivesMax !== 'infinite' && currentLives <= 0) {
    headerEmoji.innerText = "😢";
    headerTitle.innerText = "조금 아쉬워요! 다시 도전!";
    headerReason.innerText = "피해야 할 오답을 많이 클릭하여 생명이 모두 소진되었어요!";
    playSound('game-over-sad');
  } else if (currentScore >= 120) {
    headerEmoji.innerText = "👑";
    headerTitle.innerText = "참 잘했어요! 만점 실력!";
    headerReason.innerText = "단어 지형을 완벽하게 분별해낸 단어 마스터입니다!";
    playSound('game-over-win');
    triggerConfettiEffects();
  } else if (currentScore >= 60) {
    headerEmoji.innerText = "👏";
    headerTitle.innerText = "훌륭하게 통과했습니다!";
    headerReason.innerText = "정답 단어 분류를 척척 해냈습니다! 최고예요!";
    playSound('game-over-win');
    triggerConfettiEffects();
  } else {
    headerEmoji.innerText = "⭐";
    headerTitle.innerText = "수고하셨습니다. 한 판 더?";
    headerReason.innerText = "천천히 공부한 단어를 살펴보면서 실력을 늘릴 수 있어서요!";
    playSound('game-over-win');
  }

  populateReportLogs();

  screenGameOver.classList.remove('hidden');
  screenGameOver.classList.add('flex');
}

function populateReportLogs() {
  const rCorrect = document.getElementById('log-correct');
  const rIncorrect = document.getElementById('log-incorrect');
  const rMissed = document.getElementById('log-missed');

  rCorrect.innerHTML = '';
  rIncorrect.innerHTML = '';
  rMissed.innerHTML = '';

  if (listCorrectHit.length === 0) {
    rCorrect.innerHTML = `<span class="text-slate-500">정답을 획득하지 못했습니다.</span>`;
  } else {
    const counts = {};
    listCorrectHit.forEach(x => { counts[x.word] = (counts[x.word] || 0) + 1; });
    
    Object.keys(counts).forEach(word => {
      const row = document.createElement('div');
      row.className = "flex justify-between border-b border-emerald-950/40 pb-1";
      row.innerHTML = `
        <span class="text-emerald-300 font-bold">🎯 ${escapeHtml(word)}</span>
        <span class="text-neutral-400 font-mono">잡은 횟수: ${counts[word]}회</span>
      `;
      rCorrect.appendChild(row);
    });
  }

  if (listIncorrectHit.length === 0) {
    rIncorrect.innerHTML = `<span class="text-slate-500">기록된 오답 실수가 없습니다! 완벽해요! ✨</span>`;
  } else {
    const counts = {};
    listIncorrectHit.forEach(x => { counts[x.word] = (counts[x.word] || 0) + 1; });

    Object.keys(counts).forEach(word => {
      const row = document.createElement('div');
      row.className = "flex justify-between border-b border-rose-950/40 pb-1";
      row.innerHTML = `
        <span class="text-rose-300 font-bold">⚠️ ${escapeHtml(word)}</span>
        <span class="text-rose-400/90 font-bold">실수 횟수: ${counts[word]}회</span>
      `;
      rIncorrect.appendChild(row);
    });
  }

  if (listMissedWords.length === 0) {
    rMissed.innerHTML = `<span class="text-slate-500">놓친 정답이 없습니다. 모든 정답 두더지를 놓치지 않았군요!</span>`;
  } else {
    const uniqueMissed = [...new Set(listMissedWords.map(x => x.word))];
    uniqueMissed.forEach(word => {
      const span = document.createElement('span');
      span.className = "px-2 py-0.5 bg-yellow-950/60 border border-yellow-700/40 rounded-lg text-yellow-100 font-medium";
      span.innerText = word;
      rMissed.appendChild(span);
    });
  }
}

function resetToSetup() {
  screenGameOver.classList.add('hidden');
  screenGame.classList.add('hidden');
  screenSetup.classList.remove('hidden');
  playSynthTone(700, 'sine', 0.1, 400);
}

function triggerConfettiEffects() {
  const canvas = document.getElementById('confetti-canvas');
  if (!canvas) return;

  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;

  const ctx = canvas.getContext('2d');
  const pieces = [];
  const colors = ['#f59e0b', '#10b981', '#3b82f6', '#ec4899', '#8b5cf6', '#ef4444'];

  for (let i = 0; i < 75; i++) {
    pieces.push({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height - canvas.height,
      r: 5 + Math.random() * 8,
      color: colors[Math.floor(Math.random() * colors.length)],
      speedY: 2 + Math.random() * 4,
      speedX: -1.5 + Math.random() * 3,
      rot: Math.random() * 360,
      rotSpeed: -3 + Math.random() * 6
    });
  }

  let confettiAnimation = null;
  let elapsed = 0;

  function animateConfetti() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    let active = false;

    pieces.forEach(p => {
      p.y += p.speedY;
      p.x += p.speedX;
      p.rot += p.rotSpeed;

      if (p.y < canvas.height) {
        active = true;
      }

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot * Math.PI / 180);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.r / 2, -p.r / 2, p.r, p.r);
      ctx.restore();
    });

    elapsed++;
    if (active && elapsed < 220) {
      confettiAnimation = requestAnimationFrame(animateConfetti);
    } else {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      cancelAnimationFrame(confettiAnimation);
    }
  }

  animateConfetti();
}
