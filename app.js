// app.js - Main Xiangqi (Chinese Chess) Application Controller
// Handles auth, views, matchmaking, game play loop, sound synth, timers, and lobby simulator.

// --- 1. Sound Synthesis Engine (Web Audio API) ---
function playMoveSound() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(160, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(70, ctx.currentTime + 0.1);
    
    gain.gain.setValueAtTime(0.6, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.12);
    
    osc.start();
    osc.stop(ctx.currentTime + 0.14);
  } catch (e) {}
}

function playCaptureSound() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const now = ctx.currentTime;
    
    const playTap = (time, freq) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(220, time);
      osc.frequency.exponentialRampToValueAtTime(110, time + 0.08);
      gain.gain.setValueAtTime(0.7, time);
      gain.gain.exponentialRampToValueAtTime(0.01, time + 0.08);
      osc.start(time);
      osc.stop(time + 0.1);
    };
    
    playTap(now, 220);
    playTap(now + 0.05, 170);
  } catch (e) {}
}

function playCheckSound() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const now = ctx.currentTime;
    
    const playTone = (time, freq, duration) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, time);
      gain.gain.setValueAtTime(0.12, time);
      gain.gain.exponentialRampToValueAtTime(0.01, time + duration);
      osc.start(time);
      osc.stop(time + duration);
    };
    
    playTone(now, 466, 0.15); // A#4
    playTone(now + 0.12, 466, 0.3);
  } catch (e) {}
}

// --- 2. Database & Auth Management (LocalStorage) ---
const DB_USERS_KEY = 'xiangqi_users';
const DB_STATS_KEY = 'xiangqi_user_stats';
const SESSION_KEY = 'xiangqi_current_user';

function getUsersDB() {
  return JSON.parse(localStorage.getItem(DB_USERS_KEY)) || {};
}

function saveUsersDB(db) {
  localStorage.setItem(DB_USERS_KEY, JSON.stringify(db));
}

function getStatsDB() {
  return JSON.parse(localStorage.getItem(DB_STATS_KEY)) || {};
}

function saveStatsDB(db) {
  localStorage.setItem(DB_STATS_KEY, JSON.stringify(db));
}

// Simulated Wuxia Opponents Pool
const ONLINE_OPPONENTS = [
  { name: "Đoàn Dự", elo: 1420, avatar: "👑", difficulty: "easy", chatRate: 0.6,
    chats: {
      start: "Kính chào huynh đài! Nhờ huynh chỉ giáo giùm Lục Mạch Thần Kiếm.",
      check: "Úi chà! Nước cờ này ác quá, ta chạy Tướng đây!",
      win: "Ha ha, cảm ơn đại huynh đã nhường nhịn!",
      lose: "Kiếm pháp hôm nay thật sự chưa thông suốt, bội phục huynh đài!",
      draw: "Hòa ván cờ này nhé, ta mời huynh uống rượu?"
    }
  },
  { name: "Tiêu Phong", elo: 1680, avatar: "🐉", difficulty: "medium", chatRate: 0.7,
    chats: {
      start: "Hãy uống cạn chén rượu này rồi ta cùng đại chiến 300 hiệp!",
      check: "Hàng Long Thập Bát Chưởng! Đỡ lấy chiếu tướng!",
      win: "Sảng khoái! Trận đấu thật hào hùng!",
      lose: "Cờ nghệ cao siêu, Tiêu mỗ thua tâm phục khẩu phục!",
      draw: "Cả hai bên đều bất phân thắng bại, hòa cờ nhé!"
    }
  },
  { name: "Hoàng Dung", elo: 1750, avatar: "🎋", difficulty: "medium", chatRate: 0.5,
    chats: {
      start: "Ván cờ này xem chừng phải dùng mưu trí rồi đây.",
      check: "Bác xem xem nước cờ này có phá được không nhé!",
      win: "Tĩnh ca ca thấy chưa, muội lại thắng rồi!",
      lose: "Chà, bác quả là thông minh hơn cả Chu Bá Thông.",
      draw: "Hòa cờ đi, cờ này dây dưa mệt lắm."
    }
  },
  { name: "Độc Cô Cầu Bại", elo: 1980, avatar: "🦅", difficulty: "hard", chatRate: 0.3,
    chats: {
      start: "Ta phiêu bạt giang hồ ba mươi năm, chưa từng gặp đối thủ kỳ phùng.",
      check: "Kiếm khí sắc bén! Nhìn kỹ nước đi của ta.",
      win: "Vẫn không tìm được một người có thể phá kiếm thế của ta...",
      lose: "Bất ngờ thật... Cờ thế của ngươi đã vượt ngoài kiếm đạo của ta!",
      draw: "Kỳ phùng địch thủ, ván cờ hòa này thật đáng trân trọng."
    }
  },
  { name: "Hư Trúc", elo: 1480, avatar: "📿", difficulty: "easy", chatRate: 0.4,
    chats: {
      start: "A di đà Phật, bần tăng cờ nghệ thô thiển, xin nhẹ tay.",
      check: "A! Hình như bần tăng vô tình đi trúng nước chiếu tướng.",
      win: "Ôi... bần tăng thật sự thắng sao? May mắn quá.",
      lose: "Phá giải Trân Lung Kỳ Cục thật khó, bần tăng chịu thua.",
      draw: "Hòa cờ là thiện tai thiện tai."
    }
  },
  { name: "Lão Ngoan Đồng", elo: 1550, avatar: "👴", difficulty: "medium", chatRate: 0.8,
    chats: {
      start: "Chơi cờ vui quá! Chơi cờ vui quá! Đấu nhanh nào bác ơi!",
      check: "Song Thủ Hỗ Bác! Chiếu tướng hai đầu luôn nà!",
      win: "Hú hú thắng rồi! Đi chơi thôi!",
      lose: "Oa oa oa! Bác bắt nạt trẻ con (già)! Thua rồi!",
      draw: "Hòa cờ đi, chúng ta chơi trò khác!"
    }
  }
];

const LOBBY_CHAT_CANNEES = [
  "Có ai chiến phòng ELO 1500 không? Đang tìm đối thủ.",
  "AI cấp Khó đánh rát thật đấy, em xin thua ván thứ 3 liên tiếp.",
  "Mã 2 tiến 3 rồi Pháo 2 bình 5 khai cuộc ngon nhất.",
  "Lão Ngoan Đồng đánh cờ ngáo ngáo mà đôi lúc đi nước hiểm ghê.",
  "Cờ tướng online hôm nay đông kỳ thủ phết nhỉ.",
  "Độc Cô Cầu Bại ELO gần 2000 kinh quá, ai hạ được ổng chưa?",
  "Hôm nay đẹp ngày, giao hữu vài ván cờ nhanh đi các bác.",
  "Vừa dùng Song pháo giáp mã chiếu bí sướng hết cả người."
];

// --- 3. App State Variables ---
let currentUser = null;
let currentGame = null;
let gameMode = 'local'; // 'local', 'ai', 'online'
let aiDifficulty = 'medium'; // 'easy', 'medium', 'hard'
let userColor = 'red'; // 'red', 'black'
let selectedPiece = null; // { r, c }
let legalMoves = []; // Array of { r, c }
let lastMove = null; // { from: {r,c}, to: {r,c} }
let gameActive = false;

// Timers
let timers = { red: 600, black: 600 };
let activeTimerColor = 'red';
let timerInterval = null;

// Simulated Matchmaking
let matchmakingTimer = 0;
let matchmakingInterval = null;
let activeOnlineOpponent = null;

// Simulated Lobby
let simulatedLobbyInterval = null;

// --- 4. Main Event Bindings (On DOM Load) ---
document.addEventListener("DOMContentLoaded", () => {
  setupAuthEvents();
  setupLobbyEvents();
  setupGameEvents();
  
  // Check auto login
  const savedUser = localStorage.getItem(SESSION_KEY);
  if (savedUser) {
    loginUser(savedUser);
  } else {
    showView('view-auth');
  }

  // Start background lobby chat simulation
  startLobbySimulation();
});

// Switch UI View helper
function showView(viewId) {
  document.getElementById('view-auth').classList.add('hidden');
  document.getElementById('view-lobby').classList.add('hidden');
  document.getElementById('view-game').classList.add('hidden');
  
  document.getElementById(viewId).classList.remove('hidden');
  
  const header = document.getElementById('app-header');
  if (viewId === 'view-auth') {
    header.classList.add('hidden');
  } else {
    header.classList.remove('hidden');
  }
}

// Set up registration and login triggers
function setupAuthEvents() {
  const loginForm = document.getElementById('form-login');
  const registerForm = document.getElementById('form-register');
  const linkRegister = document.getElementById('link-show-register');
  const linkLogin = document.getElementById('link-show-login');
  const authSubtitle = document.getElementById('auth-subtitle');

  linkRegister.addEventListener('click', (e) => {
    e.preventDefault();
    loginForm.classList.add('hidden');
    registerForm.classList.remove('hidden');
    authSubtitle.textContent = 'Tạo tài khoản kỳ thủ mới';
  });

  linkLogin.addEventListener('click', (e) => {
    e.preventDefault();
    registerForm.classList.add('hidden');
    loginForm.classList.remove('hidden');
    authSubtitle.textContent = 'Đăng nhập tài khoản kỳ thủ của bạn';
  });

  // Login handler
  loginForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const user = document.getElementById('login-username').value.trim();
    const pass = document.getElementById('login-password').value;

    const users = getUsersDB();
    if (users[user] && users[user] === pass) {
      loginUser(user);
      loginForm.reset();
    } else {
      alert("Tên đăng nhập hoặc mật khẩu không chính xác!");
    }
  });

  // Guest login handler
  document.getElementById('btn-login-guest').addEventListener('click', () => {
    const guestUser = `KyThu_${Math.floor(100 + Math.random() * 900)}`;
    
    // Initialize guest stats if not exist
    const stats = getStatsDB();
    if (!stats[guestUser]) {
      stats[guestUser] = {
        elo: 1500,
        played: 0,
        wins: 0,
        joined: new Date().toLocaleDateString('vi-VN'),
        history: []
      };
      saveStatsDB(stats);
    }
    
    // Save password
    const users = getUsersDB();
    users[guestUser] = '123456';
    saveUsersDB(users);
    
    loginUser(guestUser);
  });

  // Register handler
  registerForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const user = document.getElementById('reg-username').value.trim();
    const pass = document.getElementById('reg-password').value;
    const confirmPass = document.getElementById('reg-password-confirm').value;

    if (user.length < 3) {
      alert("Tên tài khoản phải dài hơn 2 ký tự!");
      return;
    }
    if (pass.length < 6) {
      alert("Mật khẩu phải từ 6 ký tự trở lên!");
      return;
    }
    if (pass !== confirmPass) {
      alert("Mật khẩu xác nhận không khớp!");
      return;
    }

    const users = getUsersDB();
    if (users[user]) {
      alert("Tên tài khoản này đã được sử dụng!");
      return;
    }

    // Save to DB
    users[user] = pass;
    saveUsersDB(users);

    // Initialize stats
    const stats = getStatsDB();
    stats[user] = {
      elo: 1500,
      played: 0,
      wins: 0,
      joined: new Date().toLocaleDateString('vi-VN'),
      history: []
    };
    saveStatsDB(stats);

    alert("Đăng ký tài khoản thành công!");
    registerForm.reset();
    registerForm.classList.add('hidden');
    loginForm.classList.remove('hidden');
    authSubtitle.textContent = 'Đăng nhập tài khoản kỳ thủ của bạn';
  });

  // Logout handler
  document.getElementById('btn-logout').addEventListener('click', () => {
    localStorage.removeItem(SESSION_KEY);
    currentUser = null;
    showView('view-auth');
  });
}

// Log in user and update statistics
function loginUser(username) {
  currentUser = username;
  localStorage.setItem(SESSION_KEY, username);
  
  // Load Stats
  updateProfileUI();
  showView('view-lobby');
  
  // Welcome message in global chat
  addLobbyChatMessage("Hệ Thống", `Kỳ thủ ${username} vừa bước vào kỳ đài.`, true);
}

function updateProfileUI() {
  const statsDB = getStatsDB();
  const userStats = statsDB[currentUser] || { elo: 1500, played: 0, wins: 0, joined: '02/06/2026', history: [] };
  
  // Header details
  document.getElementById('nav-username').textContent = currentUser;
  document.getElementById('nav-avatar').textContent = currentUser[0].toUpperCase();
  document.getElementById('nav-elo').textContent = `ELO: ${userStats.elo}`;
  
  // Lobby Profile Card details
  document.getElementById('lobby-username').textContent = currentUser;
  document.getElementById('lobby-avatar').textContent = currentUser[0].toUpperCase();
  document.getElementById('lobby-joined').textContent = `Tham gia kỳ đài: ${userStats.joined || '02/06/2026'}`;
  
  document.getElementById('stat-elo').textContent = userStats.elo;
  document.getElementById('stat-played').textContent = userStats.played;
  document.getElementById('stat-wins').textContent = userStats.wins;
  
  const winRate = userStats.played > 0 ? Math.round((userStats.wins / userStats.played) * 100) : 0;
  document.getElementById('stat-winrate').textContent = `${winRate}%`;

  // Match History List
  const historyContainer = document.getElementById('history-rows-container');
  if (!userStats.history || userStats.history.length === 0) {
    historyContainer.innerHTML = `
      <tr>
        <td colspan="6" style="text-align: center; color: var(--text-secondary); padding: 2rem;">
          Chưa có lịch sử đấu. Hãy bắt đầu trận đầu tiên!
        </td>
      </tr>
    `;
  } else {
    // Show matches reversed (newest first)
    historyContainer.innerHTML = userStats.history.slice().reverse().map(match => {
      const isWin = match.result === 'Thắng';
      const isDraw = match.result === 'Hòa';
      let resClass = 'loss';
      if (isWin) resClass = 'win';
      else if (isDraw) resClass = '';

      return `
        <tr>
          <td>${match.date}</td>
          <td>${match.opponent}</td>
          <td>${match.mode === 'ai' ? 'Vs Máy' : match.mode === 'local' ? 'Song Hùng' : 'Online'}</td>
          <td class="history-result ${resClass}">${match.result}</td>
          <td style="text-align: center;">${match.moves}</td>
          <td style="color: ${match.eloChange > 0 ? '#10b981' : match.eloChange < 0 ? '#ef4444' : '#fff'}; font-weight: bold; text-align: center;">
            ${match.eloChange > 0 ? '+' + match.eloChange : match.eloChange === 0 ? '0' : match.eloChange}
          </td>
        </tr>
      `;
    }).join('');
  }
}

// --- 5. Global Lobby Simulation ---
function startLobbySimulation() {
  if (simulatedLobbyInterval) clearInterval(simulatedLobbyInterval);
  
  // Initial population of active players sidebar
  updateLobbyOnlinePlayers();
  
  simulatedLobbyInterval = setInterval(() => {
    // Random chat message
    if (Math.random() < 0.3) {
      const randomSender = ONLINE_OPPONENTS[Math.floor(Math.random() * ONLINE_OPPONENTS.length)];
      const randomMsg = LOBBY_CHAT_CANNEES[Math.floor(Math.random() * LOBBY_CHAT_CANNEES.length)];
      addLobbyChatMessage(randomSender.name, randomMsg);
    }
    
    // Periodically update statuses
    if (Math.random() < 0.15) {
      updateLobbyOnlinePlayers();
    }
  }, 6000);
}

function updateLobbyOnlinePlayers() {
  const container = document.getElementById('lobby-online-players');
  const countSpan = document.getElementById('online-count');
  
  // Populate random statuses for our bot pool
  const listHTML = ONLINE_OPPONENTS.map(bot => {
    const statuses = ['online', 'ingame', 'idle'];
    const randomStatus = statuses[Math.floor(Math.random() * statuses.length)];
    let statusText = 'Rảnh';
    if (randomStatus === 'ingame') statusText = 'Đang đấu';
    else if (randomStatus === 'idle') statusText = 'Treo';

    return `
      <div class="lobby-player-row">
        <div class="player-row-left">
          <span class="player-status-dot ${randomStatus}"></span>
          <span class="player-row-name">${bot.avatar} ${bot.name}</span>
        </div>
        <div style="display: flex; flex-direction: column; align-items: flex-end;">
          <span class="player-row-elo">${bot.elo} ELO</span>
          <span style="font-size: 0.65rem; color: var(--text-secondary);">${statusText}</span>
        </div>
      </div>
    `;
  }).join('');
  
  container.innerHTML = listHTML;
  countSpan.textContent = ONLINE_OPPONENTS.length + 1; // + User
}

function addLobbyChatMessage(sender, text, isSystem = false) {
  const container = document.getElementById('lobby-chat-messages');
  const msgDiv = document.createElement('div');
  msgDiv.className = 'chat-message';
  
  if (isSystem) {
    msgDiv.innerHTML = `<span class="chat-system">⚙️ ${text}</span>`;
  } else {
    msgDiv.innerHTML = `<span class="chat-sender">${sender}:</span> <span class="chat-text">${text}</span>`;
  }
  
  container.appendChild(msgDiv);
  container.scrollTop = container.scrollHeight;
  
  // Cap messages count to avoid DOM bloat
  while (container.childNodes.length > 50) {
    container.removeChild(container.firstChild);
  }
}

// User lobby chat submission
function setupLobbyEvents() {
  const chatInput = document.getElementById('lobby-chat-input');
  const btnSend = document.getElementById('btn-lobby-chat-send');
  
  const sendMessage = () => {
    const text = chatInput.value.trim();
    if (!text) return;
    
    addLobbyChatMessage(currentUser, text);
    chatInput.value = '';
    
    // Simulate interactive response from bots 40% of the time
    setTimeout(() => {
      const lower = text.toLowerCase();
      const responder = ONLINE_OPPONENTS[Math.floor(Math.random() * ONLINE_OPPONENTS.length)];
      
      let reply = "";
      if (lower.includes("chào") || lower.includes("hello")) {
        reply = `Chào kì hữu ${currentUser}! Có muốn đấu làm một ván không?`;
      } else if (lower.includes("đấu") || lower.includes("chơi")) {
        reply = `Nhấp chọn chế độ 'Đại Hội Kỳ Vương' để ghép trận đấu trực tuyến cùng tụi mình nhé!`;
      } else if (lower.includes("ai") || lower.includes("máy")) {
        reply = "Để cọ xát thì đánh với Máy chế độ Khó là phê nhất đó bác.";
      } else if (Math.random() < 0.35) {
        reply = `Chúc bác ${currentUser} một ngày cờ vui vẻ!`;
      }
      
      if (reply) {
        addLobbyChatMessage(responder.name, reply);
      }
    }, 1500);
  };

  btnSend.addEventListener('click', sendMessage);
  chatInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') sendMessage();
  });

  // Game Mode Selection Cards clicks
  const modeCards = document.querySelectorAll('.mode-card');
  modeCards.forEach(card => {
    card.addEventListener('click', () => {
      const mode = card.dataset.mode;
      initiateGameMode(mode);
    });
  });
}

// --- 6. Matchmaking & Modes Initialization ---
function initiateGameMode(mode) {
  gameMode = mode;
  selectedPiece = null;
  legalMoves = [];
  lastMove = null;
  gameActive = false;
  
  if (mode === 'local') {
    // Song Hung - Local 2 Players
    userColor = 'red';
    activeOnlineOpponent = null;
    startMatch();
  } else if (mode === 'ai') {
    // Select difficulty before starting
    const diff = prompt("Chọn độ khó cờ thế AI:\n1 - Dễ (Easy)\n2 - Trung bình (Medium)\n3 - Khó (Hard)", "2");
    if (diff === "1") aiDifficulty = 'easy';
    else if (diff === "3") aiDifficulty = 'hard';
    else aiDifficulty = 'medium';
    
    userColor = 'red';
    activeOnlineOpponent = {
      name: `Siêu AI (${aiDifficulty === 'easy' ? 'Dễ' : aiDifficulty === 'hard' ? 'Khó' : 'Tr.Bình'})`,
      elo: aiDifficulty === 'easy' ? 1300 : aiDifficulty === 'hard' ? 1800 : 1550,
      avatar: "🤖"
    };
    startMatch();
  } else if (mode === 'online') {
    // Simulated matchmaking
    const modal = document.getElementById('modal-matchmaking');
    const timerSpan = document.getElementById('matchmaking-timer');
    const statusSpan = document.getElementById('matchmaking-status-text');
    
    modal.classList.remove('hidden');
    matchmakingTimer = 0;
    timerSpan.textContent = `Thời gian: 0s`;
    statusSpan.textContent = `Đang tìm kỳ thủ cùng cấp độ ELO...`;
    
    // Choose a random virtual opponent
    const userStats = getStatsDB()[currentUser] || { elo: 1500 };
    const userElo = userStats.elo;
    
    // Sort opponents by ELO difference
    const sortedOpponents = ONLINE_OPPONENTS.slice().sort((a, b) => 
      Math.abs(a.elo - userElo) - Math.abs(b.elo - userElo)
    );
    
    // Pick from closest 3
    const targetOpponent = sortedOpponents[Math.floor(Math.random() * Math.min(3, sortedOpponents.length))];
    
    matchmakingInterval = setInterval(() => {
      matchmakingTimer++;
      timerSpan.textContent = `Thời gian: ${matchmakingTimer}s`;
      
      if (matchmakingTimer === 2) {
        statusSpan.textContent = `Tìm thấy đối thủ thích hợp!`;
      }
      if (matchmakingTimer === 4) {
        statusSpan.textContent = `Đang thiết lập bàn cờ...`;
      }
      if (matchmakingTimer >= 5) {
        clearInterval(matchmakingInterval);
        modal.classList.add('hidden');
        
        // Setup match details
        activeOnlineOpponent = targetOpponent;
        // Randomize player colors
        userColor = Math.random() > 0.5 ? 'red' : 'black';
        
        startMatch();
      }
    }, 1000);
  }
}

// Cancel Matchmaking
document.getElementById('btn-cancel-matchmaking').addEventListener('click', () => {
  if (matchmakingInterval) clearInterval(matchmakingInterval);
  document.getElementById('modal-matchmaking').classList.add('hidden');
});

// --- 7. Gameplay Lifecycle ---
function startMatch() {
  currentGame = new XiangqiGame();
  
  // Set players UI names
  const redName = document.getElementById('game-player-red-name');
  const redElo = document.getElementById('game-player-red-elo');
  const blackName = document.getElementById('game-player-black-name');
  const blackElo = document.getElementById('game-player-black-elo');
  
  const statsDB = getStatsDB();
  const userEloVal = statsDB[currentUser]?.elo || 1500;
  
  if (gameMode === 'local') {
    document.getElementById('match-mode-title').textContent = "ĐẤU SONG HÙNG (LOCAL)";
    redName.textContent = `${currentUser} (Đỏ)`;
    redElo.textContent = `ELO: ${userEloVal}`;
    blackName.textContent = "Khách Hữu (Đen)";
    blackElo.textContent = "Không xếp hạng";
  } else if (gameMode === 'ai') {
    document.getElementById('match-mode-title').textContent = `KHIÊU CHIẾN AI - ${aiDifficulty.toUpperCase()}`;
    redName.textContent = currentUser;
    redElo.textContent = `ELO: ${userEloVal}`;
    blackName.textContent = activeOnlineOpponent.name;
    blackElo.textContent = `ELO: ${activeOnlineOpponent.elo}`;
  } else {
    document.getElementById('match-mode-title').textContent = "ĐẠI HỘI KỲ VƯƠNG (ONLINE)";
    if (userColor === 'red') {
      redName.textContent = currentUser;
      redElo.textContent = `ELO: ${userEloVal}`;
      blackName.textContent = `${activeOnlineOpponent.avatar} ${activeOnlineOpponent.name}`;
      blackElo.textContent = `ELO: ${activeOnlineOpponent.elo}`;
    } else {
      redName.textContent = `${activeOnlineOpponent.avatar} ${activeOnlineOpponent.name}`;
      redElo.textContent = `ELO: ${activeOnlineOpponent.elo}`;
      blackName.textContent = currentUser;
      blackElo.textContent = `ELO: ${userEloVal}`;
    }
  }
  
  // Reset logs
  document.getElementById('game-moves-log').innerHTML = '';
  document.getElementById('game-chat-messages').innerHTML = '';
  
  // Set Timers: 10 mins (600s)
  timers = { red: 600, black: 600 };
  updateTimersUI();
  activeTimerColor = 'red';
  
  if (timerInterval) clearInterval(timerInterval);
  timerInterval = setInterval(handleTimerTick, 1000);
  
  gameActive = true;
  showView('view-game');
  renderBoard();
  
  // Trigger online opponent greeting in room chat
  if (gameMode === 'online' && activeOnlineOpponent.chats?.start) {
    setTimeout(() => {
      addGameChatMessage(activeOnlineOpponent.name, activeOnlineOpponent.chats.start);
    }, 1500);
  }

  // Trigger AI move if User is Black (though by default User is Red vs AI)
  if (gameMode === 'ai' && userColor === 'black') {
    triggerAIMove();
  } else if (gameMode === 'online' && userColor === 'black') {
    // Online opponent plays first
    triggerOnlineOpponentMove();
  }
}

// Timer management
function handleTimerTick() {
  if (!gameActive) return;
  
  if (currentGame.turn === 'red') {
    timers.red--;
    if (timers.red <= 0) {
      endMatch('black', 'Hết thời gian');
    }
  } else {
    timers.black--;
    if (timers.black <= 0) {
      endMatch('red', 'Hết thời gian');
    }
  }
  updateTimersUI();
}

function updateTimersUI() {
  const fmt = (sec) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };
  document.getElementById('timer-player-red').textContent = fmt(timers.red);
  document.getElementById('timer-player-black').textContent = fmt(timers.black);
  
  // Highlight active turn panel
  if (currentGame.turn === 'red') {
    document.getElementById('panel-player-red').classList.add('active');
    document.getElementById('panel-player-black').classList.remove('active');
  } else {
    document.getElementById('panel-player-black').classList.add('active');
    document.getElementById('panel-player-red').classList.remove('active');
  }
}

// Board rendering and interactive click layers
function renderBoard() {
  const container = document.getElementById('board-pieces-layer');
  container.innerHTML = '';
  
  // If check status
  const checkAlert = document.getElementById('check-alert');
  const boardEl = document.getElementById('board-container');
  
  if (currentGame.isInCheck(currentGame.turn)) {
    checkAlert.classList.remove('hidden');
    // Highlight the active general
    playCheckSound();
  } else {
    checkAlert.classList.add('hidden');
  }

  // Render pieces
  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 9; c++) {
      const piece = currentGame.board[r][c];
      if (!piece) continue;
      
      const pieceDiv = document.createElement('div');
      pieceDiv.className = `piece-container ${piece.color}`;
      
      // Flip view option if user is Black?
      // In Xiangqi, Red is traditionally rendered at the bottom.
      // To make it simple, we keep the rendering coordinates fixed: Red at bottom, Black at top.
      pieceDiv.style.left = `calc(${c} * 12.5%)`;
      pieceDiv.style.top = `calc(${r} * 11.1111%)`;
      
      const isSelected = selectedPiece && selectedPiece.r === r && selectedPiece.c === c;
      const isLastSrc = lastMove && lastMove.from.r === r && lastMove.from.c === c;
      const isLastDst = lastMove && lastMove.to.r === r && lastMove.to.c === c;
      
      pieceDiv.innerHTML = getPieceSVG(piece.type, piece.color, isSelected, isLastSrc || isLastDst);
      
      if (isSelected) {
        pieceDiv.classList.add('selected');
      }
      
      // Click event for selection
      pieceDiv.addEventListener('click', (e) => {
        e.stopPropagation();
        handleSquareClick(r, c);
      });
      
      container.appendChild(pieceDiv);
    }
  }

  // Render move helpers (guide dots for legal moves)
  if (selectedPiece && legalMoves.length > 0) {
    for (const move of legalMoves) {
      const dotDiv = document.createElement('div');
      
      const targetPiece = currentGame.getPiece(move.r, move.c);
      if (targetPiece) {
        // Red dashed ring over capture targets
        dotDiv.className = 'guide-capture';
      } else {
        // Simple gold dot
        dotDiv.className = 'guide-dot';
      }
      
      dotDiv.style.left = `calc(${move.c} * 12.5%)`;
      dotDiv.style.top = `calc(${move.r} * 11.1111%)`;
      
      dotDiv.addEventListener('click', (e) => {
        e.stopPropagation();
        executeMove(selectedPiece.r, selectedPiece.c, move.r, move.c);
      });
      
      container.appendChild(dotDiv);
    }
  }
}

// Click on board intersections
document.getElementById('board-container').addEventListener('click', (e) => {
  // If clicking outside pieces, clear selection
  selectedPiece = null;
  legalMoves = [];
  renderBoard();
});

// Interactive inputs selection
function handleSquareClick(r, c) {
  if (!gameActive) return;
  
  // In Online mode and Vs AI, we can only click our own color pieces
  if (gameMode !== 'local') {
    const piece = currentGame.getPiece(r, c);
    if (piece && piece.color !== userColor) {
      // If we clicked on an enemy piece and have a selected piece, we check if it is a capture
      if (selectedPiece) {
        const canCapture = legalMoves.some(m => m.r === r && m.c === c);
        if (canCapture) {
          executeMove(selectedPiece.r, selectedPiece.c, r, c);
          return;
        }
      }
      // If not, clear selection
      selectedPiece = null;
      legalMoves = [];
      renderBoard();
      return;
    }
  }
  
  // If it matches active turn color
  const piece = currentGame.getPiece(r, c);
  if (piece && piece.color === currentGame.turn) {
    selectedPiece = { r, c };
    legalMoves = currentGame.generateLegalMovesForPiece(r, c);
    renderBoard();
  } else if (selectedPiece) {
    // Attempt move
    const canMove = legalMoves.some(m => m.r === r && m.c === c);
    if (canMove) {
      executeMove(selectedPiece.r, selectedPiece.c, r, c);
    } else {
      selectedPiece = null;
      legalMoves = [];
      renderBoard();
    }
  }
}

// Execution of legal moves
function executeMove(r1, c1, r2, c2) {
  const piece = currentGame.getPiece(r1, c1);
  const destPiece = currentGame.getPiece(r2, c2);
  
  const moveRes = currentGame.makeMove(r1, c1, r2, c2);
  if (moveRes) {
    // Play audio sound
    if (destPiece) playCaptureSound();
    else playMoveSound();
    
    lastMove = { from: { r: r1, c: c1 }, to: { r: r2, c: c2 } };
    selectedPiece = null;
    legalMoves = [];
    
    // Append move to log
    appendMoveLog(piece, r1, c1, r2, c2, destPiece !== null);
    
    renderBoard();
    updateTimersUI();
    
    // Check game condition
    const checkEnd = currentGame.checkGameEnd();
    if (checkEnd.status !== 'active') {
      endMatch(checkEnd.winner, checkEnd.status);
      return;
    }
    
    // Hand turn to computer/AI or simulated online player
    if (gameMode === 'ai' && currentGame.turn !== userColor) {
      triggerAIMove();
    } else if (gameMode === 'online' && currentGame.turn !== userColor) {
      triggerOnlineOpponentMove();
    }
  }
}

// Write algebraic move steps
function appendMoveLog(piece, r1, c1, r2, c2, isCapture) {
  const container = document.getElementById('game-moves-log');
  const moveNum = currentGame.history.length;
  
  const colLetter = (c) => (c + 1).toString();
  const rowNum = (r) => (10 - r).toString(); // Standard Xiangqi notation bottom-up (1 to 10)
  
  const typeNames = {
    'g': 'Tướng', 'a': 'Sĩ', 'e': 'Tượng', 'h': 'Mã', 'r': 'Xe', 'c': 'Pháo', 'p': 'Tốt'
  };
  
  const pieceName = typeNames[piece.type];
  const arrow = isCapture ? '✖' : '➔';
  const moveText = `${pieceName} (${colLetter(c1)},${rowNum(r1)}) ${arrow} (${colLetter(c2)},${rowNum(r2)})`;
  
  if (piece.color === 'red') {
    // Red move starts a new row
    const rowDiv = document.createElement('div');
    rowDiv.style.display = 'contents';
    rowDiv.id = `move-log-row-${Math.ceil(moveNum / 2)}`;
    rowDiv.innerHTML = `
      <span class="move-log-num">${Math.ceil(moveNum / 2)}.</span>
      <span class="move-log-red">${moveText}</span>
      <span class="move-log-black" id="move-black-span-${Math.ceil(moveNum / 2)}">-</span>
    `;
    container.appendChild(rowDiv);
  } else {
    // Black move fills the current row
    const blackSpan = document.getElementById(`move-black-span-${Math.ceil(moveNum / 2)}`);
    if (blackSpan) {
      blackSpan.textContent = moveText;
    }
  }
  container.scrollTop = container.scrollHeight;
}

// --- 8. AI Gameplay Simulation ---
function triggerAIMove() {
  if (!gameActive) return;
  
  // Set slight timeout to simulate AI thinking
  setTimeout(() => {
    const aiMove = XiangqiAI.getBestMove(currentGame, aiDifficulty);
    if (aiMove) {
      const piece = currentGame.getPiece(aiMove.from.r, aiMove.from.c);
      const destPiece = currentGame.getPiece(aiMove.to.r, aiMove.to.c);
      
      currentGame.makeMove(aiMove.from.r, aiMove.from.c, aiMove.to.r, aiMove.to.c);
      
      if (destPiece) playCaptureSound();
      else playMoveSound();
      
      lastMove = aiMove;
      
      appendMoveLog(piece, aiMove.from.r, aiMove.from.c, aiMove.to.r, aiMove.to.c, destPiece !== null);
      
      renderBoard();
      updateTimersUI();
      
      const checkEnd = currentGame.checkGameEnd();
      if (checkEnd.status !== 'active') {
        endMatch(checkEnd.winner, checkEnd.status);
      }
    }
  }, 60000 / 60000 + 400 + Math.random() * 500); // 400-900ms delay
}

// --- 9. Simulated Online Player Gameplay Simulation ---
function triggerOnlineOpponentMove() {
  if (!gameActive) return;
  
  // Simulated human-like delay (1.5s to 3.5s)
  const delay = 1500 + Math.random() * 2000;
  
  setTimeout(() => {
    // Simulated opponent moves using Hard or Medium AI depending on their rating
    const diff = activeOnlineOpponent.difficulty || 'medium';
    const oppMove = XiangqiAI.getBestMove(currentGame, diff);
    
    if (oppMove) {
      const piece = currentGame.getPiece(oppMove.from.r, oppMove.from.c);
      const destPiece = currentGame.getPiece(oppMove.to.r, oppMove.to.c);
      
      currentGame.makeMove(oppMove.from.r, oppMove.from.c, oppMove.to.r, oppMove.to.c);
      
      if (destPiece) playCaptureSound();
      else playMoveSound();
      
      lastMove = oppMove;
      
      appendMoveLog(piece, oppMove.from.r, oppMove.from.c, oppMove.to.r, oppMove.to.c, destPiece !== null);
      
      renderBoard();
      updateTimersUI();
      
      // 30% chance they chat after moving, or 90% if checking the user
      const isChecking = currentGame.isInCheck(userColor);
      
      if (isChecking && activeOnlineOpponent.chats?.check && Math.random() < activeOnlineOpponent.chatRate) {
        addGameChatMessage(activeOnlineOpponent.name, activeOnlineOpponent.chats.check);
      } else if (Math.random() < 0.15) {
        const chats = [
          "Bác đi cờ hay quá!",
          "Ván đấu này căng thẳng phết.",
          "Cẩn thận Xe của bác nha.",
          "Nước cờ này hơi phiêu đấy bác.",
          "Căng quá căng quá!"
        ];
        addGameChatMessage(activeOnlineOpponent.name, chats[Math.floor(Math.random() * chats.length)]);
      }
      
      const checkEnd = currentGame.checkGameEnd();
      if (checkEnd.status !== 'active') {
        endMatch(checkEnd.winner, checkEnd.status);
      }
    }
  }, delay);
}

// --- 10. In-game simulated Chat room ---
function addGameChatMessage(sender, text) {
  const container = document.getElementById('game-chat-messages');
  const msgDiv = document.createElement('div');
  msgDiv.className = 'chat-message';
  msgDiv.innerHTML = `<span class="chat-sender">${sender}:</span> <span class="chat-text">${text}</span>`;
  container.appendChild(msgDiv);
  container.scrollTop = container.scrollHeight;
}

function setupGameEvents() {
  const chatInput = document.getElementById('game-chat-input');
  const btnSend = document.getElementById('btn-game-chat-send');
  
  const sendMsg = () => {
    const text = chatInput.value.trim();
    if (!text) return;
    
    addGameChatMessage(currentUser, text);
    chatInput.value = '';
    
    // Opponent response
    if (gameMode === 'online' && activeOnlineOpponent) {
      setTimeout(() => {
        const lower = text.toLowerCase();
        let reply = "";
        
        if (lower.includes("chào") || lower.includes("hello")) {
          reply = `Chào bác! Tập trung đấu nhé.`;
        } else if (lower.includes("hòa")) {
          reply = `Cờ đang sung mãn thế này, chưa hòa được đâu bác ơi!`;
        } else if (lower.includes("hay") || lower.includes("đẹp")) {
          reply = `Cảm ơn bác, học hỏi lẫn nhau thôi.`;
        } else {
          const replies = [
            "Hahaha bác đùa vui thế.",
            "Tập trung cờ thế đã bác.",
            "Đang nghĩ nước cờ, bác đợi xíu nhé.",
            "Nước cờ nãy đi sai lầm ghê."
          ];
          reply = replies[Math.floor(Math.random() * replies.length)];
        }
        
        addGameChatMessage(activeOnlineOpponent.name, reply);
      }, 1500);
    }
  };
  
  btnSend.addEventListener('click', sendMsg);
  chatInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') sendMsg();
  });

  // Undo (Xin đi lại)
  document.getElementById('btn-game-undo').addEventListener('click', () => {
    if (!gameActive) return;
    
    if (gameMode === 'local') {
      currentGame.undoMove();
      // Remove last log entry
      const log = document.getElementById('game-moves-log');
      if (log.lastChild) log.removeChild(log.lastChild);
      
      selectedPiece = null;
      legalMoves = [];
      lastMove = null;
      renderBoard();
      updateTimersUI();
    } else {
      // AI or Online mode: undo needs to undo 2 moves (user + AI/opponent)
      // First ask permission (simulated)
      const agree = gameMode === 'ai' ? (Math.random() > 0.3) : (Math.random() > 0.6);
      if (agree) {
        alert("Đối thủ đồng ý cho bạn đi lại!");
        currentGame.undoMove(); // Undo opponent move
        currentGame.undoMove(); // Undo user move
        
        // Redraw board
        selectedPiece = null;
        legalMoves = [];
        lastMove = null;
        renderBoard();
        updateTimersUI();
        
        // Remove logs
        const log = document.getElementById('game-moves-log');
        if (log.lastChild) log.removeChild(log.lastChild);
        if (log.lastChild) log.removeChild(log.lastChild);
        
        addGameChatMessage("Hệ Thống", `${currentUser} xin đi lại thành công.`, true);
      } else {
        alert("Đối thủ từ chối cho bạn đi lại!");
      }
    }
  });

  // Offer Draw (Cầu hòa)
  document.getElementById('btn-game-draw').addEventListener('click', () => {
    if (!gameActive) return;
    if (gameMode === 'local') {
      endMatch(null, 'Hòa cờ (Thỏa thuận)');
    } else {
      const agree = Math.random() > 0.7; // Opponent chance to accept draw
      if (agree) {
        if (activeOnlineOpponent.chats?.draw) {
          addGameChatMessage(activeOnlineOpponent.name, activeOnlineOpponent.chats.draw);
        }
        setTimeout(() => {
          endMatch(null, 'Hòa cờ (Đồng thuận)');
        }, 1000);
      } else {
        alert(`${activeOnlineOpponent.name} từ chối đề nghị hòa! Ván đấu tiếp tục.`);
      }
    }
  });

  // Resign (Nhận thua)
  document.getElementById('btn-game-resign').addEventListener('click', () => {
    if (!gameActive) return;
    const confirmResign = confirm("Bạn có chắc chắn muốn nhận thua trận đấu này?");
    if (confirmResign) {
      const winnerColor = userColor === 'red' ? 'black' : 'red';
      endMatch(winnerColor, 'Nhận thua (Resigned)');
    }
  });

  // Leave Room (Rời bàn cờ)
  document.getElementById('btn-game-leave').addEventListener('click', () => {
    if (gameActive) {
      const confirmLeave = confirm("Trận đấu đang diễn ra. Nếu rời đi bạn sẽ bị xử THUA. Đồng ý?");
      if (!confirmLeave) return;
      
      const winnerColor = userColor === 'red' ? 'black' : 'red';
      endMatch(winnerColor, 'Bỏ cuộc (Rời phòng)');
    }
    
    // Stop clocks
    if (timerInterval) clearInterval(timerInterval);
    showView('view-lobby');
  });

  // Modal End return button
  document.getElementById('btn-match-end-lobby').addEventListener('click', () => {
    document.getElementById('modal-match-end').classList.add('hidden');
    showView('view-lobby');
  });
}

// --- 11. Match End Calculations & ELO Adjustments ---
function endMatch(winnerColor, reason) {
  gameActive = false;
  if (timerInterval) clearInterval(timerInterval);
  
  const isDraw = winnerColor === null;
  const isUserWinner = !isDraw && (
    (userColor === 'red' && winnerColor === 'red') || 
    (userColor === 'black' && winnerColor === 'black')
  );
  
  let eloChange = 0;
  
  // Calculate ELO adjustments
  if (gameMode === 'online' && activeOnlineOpponent) {
    if (isDraw) {
      eloChange = 0;
    } else if (isUserWinner) {
      // ELO formula bonus: more points for defeating higher ELO
      const diff = activeOnlineOpponent.elo - getStatsDB()[currentUser].elo;
      eloChange = Math.max(10, Math.min(32, Math.round(16 + diff * 0.1)));
    } else {
      // Loss ELO penalty
      const diff = getStatsDB()[currentUser].elo - activeOnlineOpponent.elo;
      eloChange = -Math.max(8, Math.min(25, Math.round(12 + diff * 0.1)));
    }
  } else if (gameMode === 'ai') {
    // Smaller ELO stakes for training vs AI
    if (isDraw) eloChange = 0;
    else if (isUserWinner) {
      eloChange = aiDifficulty === 'easy' ? 4 : aiDifficulty === 'medium' ? 8 : 16;
    } else {
      eloChange = aiDifficulty === 'easy' ? -3 : aiDifficulty === 'medium' ? -6 : -12;
    }
  }

  // Update DB stats
  const statsDB = getStatsDB();
  const userStats = statsDB[currentUser];
  
  if (userStats) {
    userStats.played += 1;
    if (isUserWinner) userStats.wins += 1;
    userStats.elo = Math.max(1000, userStats.elo + eloChange); // Floor at 1000 ELO
    
    // Save to history log
    userStats.history.push({
      date: new Date().toLocaleDateString('vi-VN'),
      opponent: gameMode === 'local' ? 'Đối thủ Local' : activeOnlineOpponent.name,
      mode: gameMode,
      result: isDraw ? 'Hòa' : isUserWinner ? 'Thắng' : 'Thua',
      moves: Math.ceil(currentGame.history.length / 2),
      eloChange: eloChange
    });
    
    saveStatsDB(statsDB);
    updateProfileUI();
  }

  // Display ending popup
  const endModal = document.getElementById('modal-match-end');
  const endTitle = document.getElementById('match-end-title');
  const endIcon = document.getElementById('match-end-icon');
  const endDesc = document.getElementById('match-end-desc');
  const endElo = document.getElementById('match-end-elo-change');

  if (isDraw) {
    endTitle.textContent = "TRẬN ĐẤU HÒA";
    endIcon.textContent = "🤝";
    endDesc.textContent = `Kết quả hòa do: ${reason}`;
    endElo.textContent = `Biến động ELO: 0`;
  } else if (isUserWinner) {
    endTitle.textContent = "CHIẾN THẮNG KHẢ QUAN!";
    endIcon.textContent = "🏆";
    endDesc.textContent = `Bạn đã đánh bại ${gameMode === 'local' ? 'đối thủ' : activeOnlineOpponent.name} bằng ${reason}`;
    endElo.textContent = `Biến động ELO: +${eloChange}`;
    
    // Opponent chat
    if (gameMode === 'online' && activeOnlineOpponent.chats?.lose) {
      addGameChatMessage(activeOnlineOpponent.name, activeOnlineOpponent.chats.lose);
    }
  } else {
    endTitle.textContent = "THẤT BẠI TIẾC NUỐI";
    endIcon.textContent = "⚔️";
    endDesc.textContent = `${gameMode === 'local' ? 'Đối thủ' : activeOnlineOpponent.name} đã đánh bại bạn bằng ${reason}`;
    endElo.textContent = `Biến động ELO: ${eloChange}`;
    
    // Opponent chat
    if (gameMode === 'online' && activeOnlineOpponent.chats?.win) {
      addGameChatMessage(activeOnlineOpponent.name, activeOnlineOpponent.chats.win);
    }
  }

  endModal.classList.remove('hidden');
}
