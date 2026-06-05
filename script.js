const screens = {
  auth: document.getElementById("auth-screen"),
  home: document.getElementById("home-screen"),
  briefing: document.getElementById("briefing-screen"),
  game: document.getElementById("game-screen"),
  result: document.getElementById("result-screen")
};

const ui = {
  startBtn: document.getElementById("start-btn"),
  startHint: document.getElementById("start-hint"),
  restartBtn: document.getElementById("restart-btn"),
  briefingBtn: document.getElementById("briefing-btn"),
  briefingStep: document.getElementById("briefing-step"),
  briefingTitle: document.getElementById("briefing-title"),
  briefingDescription: document.getElementById("briefing-description"),
  briefingPoints: document.getElementById("briefing-points"),
  levelTitle: document.getElementById("level-title"),
  levelHelper: document.getElementById("level-helper"),
  score: document.getElementById("score"),
  timer: document.getElementById("timer"),
  gameArea: document.getElementById("game-area"),
  resultTitle: document.getElementById("result-title"),
  resultSummary: document.getElementById("result-summary"),
  finalScore: document.getElementById("final-score"),
  saveStatus: document.getElementById("save-status"),
  authForm: document.getElementById("auth-form"),
  usernameInput: document.getElementById("username-input"),
  passwordInput: document.getElementById("password-input"),
  authSubmitBtn: document.getElementById("auth-submit-btn"),
  authMessage: document.getElementById("auth-message"),
  loginModeBtn: document.getElementById("login-mode-btn"),
  signupModeBtn: document.getElementById("signup-mode-btn"),
  userPanel: document.getElementById("user-panel"),
  playerName: document.getElementById("player-name"),
  homeUsername: document.getElementById("home-username"),
  hudUsername: document.getElementById("hud-username"),
  playerBest: document.getElementById("player-best"),
  playerGames: document.getElementById("player-games"),
  playerBestHome: document.getElementById("player-best-home"),
  playerGamesHome: document.getElementById("player-games-home"),
  logoutBtn: document.getElementById("logout-btn"),
  refreshBoardBtn: document.getElementById("refresh-board-btn"),
  leaderboardList: document.getElementById("leaderboard-list")
};

const levels = [
  {
    name: "Memory Matrix",
    intro: "Watch the pulse order, memorize it, and replay the sequence across multiple rounds.",
    points: [
      "The pattern flashes automatically before your turn begins.",
      "You have three rounds, and each round grows longer.",
      "A wrong tap ends the run, so stay accurate."
    ]
  },
  {
    name: "Focus Sprint",
    intro: "Track and hit every moving target before the clock expires. This level lasts longer for better gameplay.",
    points: [
      "You get 18 seconds instead of a very short burst.",
      "Every hit adds score and instantly spawns a new target.",
      "This stage is your best chance to climb the leaderboard."
    ]
  },
  {
    name: "Logic Grid",
    intro: "Solve a chain of quick-fire reasoning questions to finish the run strong.",
    points: [
      "You must answer five questions correctly in a row.",
      "Questions mix arithmetic and number-pattern logic.",
      "Choose carefully, because one mistake ends the run."
    ]
  }
];

const state = {
  authMode: "login",
  user: null,
  score: 0,
  levelIndex: 0,
  timerId: null,
  scoreSubmitted: false,
  memory: {
    colors: ["cyan", "violet", "lime", "amber"],
    sequence: [],
    inputIndex: 0,
    round: 0
  },
  reflex: {
    timeLeft: 18,
    hits: 0
  },
  logic: {
    questionIndex: 0,
    questions: []
  }
};

const api = {
  async request(url, options = {}) {
    const response = await fetch(url, {
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      ...options
    });

    const data = await response.json();
    if (!response.ok || !data.success) {
      throw new Error(data.message || "Request failed.");
    }

    return data;
  },
  signup(payload) {
    return this.request("/api/signup", {
      method: "POST",
      body: JSON.stringify(payload)
    });
  },
  login(payload) {
    return this.request("/api/login", {
      method: "POST",
      body: JSON.stringify(payload)
    });
  },
  logout() {
    return this.request("/api/logout", { method: "POST" });
  },
  me() {
    return this.request("/api/me");
  },
  leaderboard() {
    return this.request("/api/leaderboard");
  },
  submitScore(payload) {
    return this.request("/api/submit-score", {
      method: "POST",
      body: JSON.stringify(payload)
    });
  },
  playerStats() {
    return this.request("/api/player-stats");
  }
};

document.addEventListener("DOMContentLoaded", initApp);

function initApp() {
  ui.startBtn.addEventListener("click", startGame);
  ui.restartBtn.addEventListener("click", startGame);
  ui.briefingBtn.addEventListener("click", startLevel);
  ui.authForm.addEventListener("submit", handleAuthSubmit);
  ui.loginModeBtn.addEventListener("click", () => setAuthMode("login"));
  ui.signupModeBtn.addEventListener("click", () => setAuthMode("signup"));
  ui.logoutBtn.addEventListener("click", handleLogout);
  ui.refreshBoardBtn.addEventListener("click", refreshLeaderboard);

  setAuthMode("login");
  showScreen("auth");
  hydrateSession();
}

async function hydrateSession() {
  try {
    const data = await api.me();
    state.user = data.user;
    updateUserUi();
    await refreshPlayerStats();
    await refreshLeaderboard();
  } catch (error) {
    state.user = null;
    updateUserUi();
  }
}

function setAuthMode(mode) {
  state.authMode = mode;
  ui.loginModeBtn.classList.toggle("mode-btn-active", mode === "login");
  ui.signupModeBtn.classList.toggle("mode-btn-active", mode === "signup");
  ui.authSubmitBtn.textContent = mode === "login" ? "Login" : "Create Account";
  ui.passwordInput.setAttribute("autocomplete", mode === "login" ? "current-password" : "new-password");
  setMessage(ui.authMessage, mode === "login" ? "Use your player account to save scores." : "Create a new player profile for the leaderboard.");
}

async function handleAuthSubmit(event) {
  event.preventDefault();

  const payload = {
    username: ui.usernameInput.value.trim(),
    password: ui.passwordInput.value
  };

  if (!payload.username || !payload.password) {
    setMessage(ui.authMessage, "Username and password are required.", true);
    return;
  }

  try {
    ui.authSubmitBtn.disabled = true;
    const action = state.authMode === "login" ? api.login(payload) : api.signup(payload);
    const data = await action;
    state.user = data.user;
    ui.authForm.reset();
    setMessage(ui.authMessage, data.message);
    updateUserUi();
    await refreshPlayerStats();
    await refreshLeaderboard();
    showScreen("home");
  } catch (error) {
    setMessage(ui.authMessage, error.message, true);
  } finally {
    ui.authSubmitBtn.disabled = false;
  }
}

async function handleLogout() {
  try {
    await api.logout();
  } catch (error) {
    setMessage(ui.authMessage, error.message, true);
    return;
  }

  state.user = null;
  updateUserUi();
  setAuthMode("login");
  setMessage(ui.authMessage, "Logged out successfully.");
  showScreen("auth");
}

function updateUserUi() {
  const isLoggedIn = Boolean(state.user);
  ui.startBtn.disabled = !isLoggedIn;
  ui.startBtn.textContent = "Launch NeuroDash";
  ui.startHint.textContent = isLoggedIn
    ? "Your score will be saved automatically after the run."
    : "Login to enter the home page.";
  ui.playerName.textContent = isLoggedIn ? state.user.username : "Player";
  ui.homeUsername.textContent = isLoggedIn ? state.user.username : "Player";
  ui.hudUsername.textContent = isLoggedIn ? state.user.username : "Guest";

  if (isLoggedIn) {
    showScreen("home");
  } else {
    showScreen("auth");
  }
}

async function refreshPlayerStats() {
  if (!state.user) {
    ui.playerBest.textContent = "0";
    ui.playerGames.textContent = "0";
    ui.playerBestHome.textContent = "0";
    ui.playerGamesHome.textContent = "0";
    return;
  }

  try {
    const data = await api.playerStats();
    ui.playerBest.textContent = data.stats.best_score;
    ui.playerGames.textContent = data.stats.games_played;
    ui.playerBestHome.textContent = data.stats.best_score;
    ui.playerGamesHome.textContent = data.stats.games_played;
  } catch (error) {
    setMessage(ui.authMessage, error.message, true);
  }
}

async function refreshLeaderboard() {
  ui.leaderboardList.innerHTML = '<div class="leaderboard-item"><span class="leaderboard-rank">...</span><div><div class="leaderboard-name">Loading leaderboard</div><div class="leaderboard-meta">Fetching top players</div></div><strong>--</strong></div>';

  try {
    const data = await api.leaderboard();
    const players = data.leaderboard;

    if (!players.length) {
      ui.leaderboardList.innerHTML = '<div class="leaderboard-item"><span class="leaderboard-rank">-</span><div><div class="leaderboard-name">No scores yet</div><div class="leaderboard-meta">Be the first player to set the pace.</div></div><strong>0</strong></div>';
      return;
    }

    ui.leaderboardList.innerHTML = players.map((player, index) => `
      <div class="leaderboard-item">
        <span class="leaderboard-rank">#${index + 1}</span>
        <div>
          <div class="leaderboard-name">${escapeHtml(player.username)}</div>
          <div class="leaderboard-meta">Best run across ${player.games_played} game${player.games_played === 1 ? "" : "s"}</div>
        </div>
        <strong>${player.best_score}</strong>
      </div>
    `).join("");
  } catch (error) {
    ui.leaderboardList.innerHTML = `<div class="leaderboard-item"><span class="leaderboard-rank">!</span><div><div class="leaderboard-name">Leaderboard unavailable</div><div class="leaderboard-meta">${escapeHtml(error.message)}</div></div><strong>--</strong></div>`;
  }
}

function startGame() {
  if (!state.user) {
    setMessage(ui.authMessage, "Login first so your score can be saved.", true);
    showScreen("auth");
    return;
  }

  resetState();
  showScreen("briefing");
  renderBriefing();
}

function resetState() {
  clearTimer();
  state.score = 0;
  state.levelIndex = 0;
  state.scoreSubmitted = false;
  state.memory.sequence = [];
  state.memory.inputIndex = 0;
  state.memory.round = 0;
  state.reflex.timeLeft = 18;
  state.reflex.hits = 0;
  state.logic.questionIndex = 0;
  state.logic.questions = buildLogicQuestions();
  ui.saveStatus.textContent = "";
  updateHud();
}

function showScreen(name) {
  Object.values(screens).forEach((screen) => {
    screen.classList.add("hidden");
    screen.classList.remove("screen-active");
  });

  screens[name].classList.remove("hidden");
  screens[name].classList.add("screen-active");
}

function renderBriefing(completionMessage = "") {
  const level = levels[state.levelIndex];
  ui.briefingStep.textContent = `Level ${state.levelIndex + 1} of ${levels.length}`;
  ui.briefingTitle.textContent = level.name;
  ui.briefingDescription.textContent = completionMessage
    ? `${completionMessage} ${level.intro}`
    : level.intro;
  ui.briefingPoints.innerHTML = "";

  level.points.forEach((point) => {
    const item = document.createElement("li");
    item.textContent = point;
    ui.briefingPoints.appendChild(item);
  });
}

function startLevel() {
  showScreen("game");
  clearTimer();
  updateHud();

  if (state.levelIndex === 0) {
    startMemoryLevel();
  } else if (state.levelIndex === 1) {
    startReflexLevel();
  } else if (state.levelIndex === 2) {
    startLogicLevel();
  }
}

function updateHud(timerValue = "--") {
  const currentLevel = levels[state.levelIndex];
  ui.levelTitle.textContent = currentLevel ? currentLevel.name : "NeuroDash";
  ui.score.textContent = state.score;
  ui.timer.textContent = timerValue;
  ui.hudUsername.textContent = state.user ? state.user.username : "Guest";
}

function clearTimer() {
  if (state.timerId) {
    clearInterval(state.timerId);
    state.timerId = null;
  }
}

function startMemoryLevel() {
  state.memory.round = 1;
  ui.levelHelper.textContent = "Round 1 of 3. Watch the flash order, then replay it perfectly.";
  renderMemoryBoard();
  playMemoryRound();
}

function renderMemoryBoard() {
  ui.gameArea.innerHTML = "";
  const grid = document.createElement("div");
  grid.className = "memory-grid";

  state.memory.colors.forEach((color) => {
    const tile = document.createElement("button");
    tile.className = "memory-tile";
    tile.dataset.color = color;
    tile.type = "button";
    tile.disabled = true;
    tile.addEventListener("click", () => handleMemoryInput(color));
    grid.appendChild(tile);
  });

  ui.gameArea.appendChild(grid);
}

function playMemoryRound() {
  const sequenceLength = state.memory.round + 2;
  state.memory.sequence = Array.from({ length: sequenceLength }, () => {
    const colors = state.memory.colors;
    return colors[Math.floor(Math.random() * colors.length)];
  });
  state.memory.inputIndex = 0;
  updateHud(`R${state.memory.round}/3`);
  ui.levelHelper.textContent = `Round ${state.memory.round} of 3. Memorize ${sequenceLength} pulses.`;
  setMemoryBoardEnabled(false);
  flashSequence(state.memory.sequence);
}

function setMemoryBoardEnabled(enabled) {
  const tiles = ui.gameArea.querySelectorAll(".memory-tile");
  tiles.forEach((tile) => {
    tile.disabled = !enabled;
  });
}

function flashSequence(sequence) {
  const tiles = [...ui.gameArea.querySelectorAll(".memory-tile")];
  let index = 0;

  const flashNext = () => {
    if (index >= sequence.length) {
      setTimeout(() => {
        setMemoryBoardEnabled(true);
        ui.levelHelper.textContent = "Your turn. Replay the exact order.";
      }, 240);
      return;
    }

    const activeTile = tiles.find((tile) => tile.dataset.color === sequence[index]);
    if (!activeTile) {
      return;
    }

    activeTile.classList.add("active");
    setTimeout(() => {
      activeTile.classList.remove("active");
      index += 1;
      setTimeout(flashNext, 220);
    }, 520);
  };

  setTimeout(flashNext, 500);
}

function handleMemoryInput(color) {
  const expected = state.memory.sequence[state.memory.inputIndex];
  const clickedTile = [...ui.gameArea.querySelectorAll(".memory-tile")].find((tile) => tile.dataset.color === color);

  if (clickedTile) {
    clickedTile.classList.add("active");
    setTimeout(() => clickedTile.classList.remove("active"), 180);
  }

  if (color !== expected) {
    endGame(false, "Memory matrix collapsed. One wrong sequence broke the run.");
    return;
  }

  state.memory.inputIndex += 1;

  if (state.memory.inputIndex === state.memory.sequence.length) {
    state.score += 35 * state.memory.round;
    updateHud(`R${state.memory.round}/3`);

    if (state.memory.round === 3) {
      completeLevel("Memory cleared. Your pattern recall is sharp.");
      return;
    }

    state.memory.round += 1;
    setMemoryBoardEnabled(false);
    ui.levelHelper.textContent = "Perfect. Preparing the next round...";
    setTimeout(playMemoryRound, 900);
  }
}

function startReflexLevel() {
  state.reflex.timeLeft = 18;
  state.reflex.hits = 0;
  ui.levelHelper.textContent = "Hit every target you can before the 18-second timer reaches zero.";
  ui.gameArea.innerHTML = '<div class="focus-stage" id="focus-stage"></div>';
  updateHud(`${state.reflex.timeLeft}s`);
  spawnTarget();

  state.timerId = setInterval(() => {
    state.reflex.timeLeft -= 1;
    updateHud(`${state.reflex.timeLeft}s`);

    if (state.reflex.timeLeft <= 0) {
      clearTimer();
      completeLevel(`Focus sprint complete with ${state.reflex.hits} targets captured.`);
    }
  }, 1000);
}

function spawnTarget() {
  const stage = document.getElementById("focus-stage");
  if (!stage) {
    return;
  }

  stage.innerHTML = "";
  const target = document.createElement("button");
  target.className = "target";
  target.type = "button";

  const maxX = Math.max(stage.clientWidth - 84, 10);
  const maxY = Math.max(stage.clientHeight - 84, 10);
  target.style.left = `${Math.floor(Math.random() * maxX)}px`;
  target.style.top = `${Math.floor(Math.random() * maxY)}px`;

  target.addEventListener("click", () => {
    state.reflex.hits += 1;
    state.score += 12;
    ui.levelHelper.textContent = `Targets hit: ${state.reflex.hits}. Keep the rhythm going.`;
    updateHud(`${state.reflex.timeLeft}s`);
    spawnTarget();
  });

  stage.appendChild(target);
}

function startLogicLevel() {
  state.logic.questionIndex = 0;
  ui.levelHelper.textContent = "Answer five questions correctly to finish the NeuroDash run.";
  renderLogicQuestion();
}

function buildLogicQuestions() {
  return [
    createArithmeticQuestion(),
    createArithmeticQuestion(),
    createPatternQuestion(),
    createArithmeticQuestion(),
    createPatternQuestion()
  ];
}

function createArithmeticQuestion() {
  const a = randomInt(8, 24);
  const b = randomInt(6, 18);
  const correct = a + b;
  return {
    prompt: `${a} + ${b} = ?`,
    correct,
    options: buildUniqueOptions(correct, [correct + 2, correct - 3, correct + 5, correct - 5])
  };
}

function createPatternQuestion() {
  const start = randomInt(2, 7);
  const step = randomInt(2, 5);
  const second = start + step;
  const third = second + step;
  const correct = third + step;
  return {
    prompt: `${start}, ${second}, ${third}, ?`,
    correct,
    options: buildUniqueOptions(correct, [correct + 1, correct + step, correct - 1, correct + step + 1])
  };
}

function renderLogicQuestion() {
  const question = state.logic.questions[state.logic.questionIndex];
  updateHud(`Q${state.logic.questionIndex + 1}/5`);

  const wrap = document.createElement("div");
  wrap.className = "logic-wrap";

  const title = document.createElement("h3");
  title.className = "logic-question";
  title.textContent = question.prompt;

  const optionsWrap = document.createElement("div");
  optionsWrap.className = "logic-options";

  question.options.forEach((option) => {
    const btn = document.createElement("button");
    btn.className = "option-btn";
    btn.type = "button";
    btn.textContent = option;
    btn.addEventListener("click", () => handleLogicAnswer(option, question.correct, btn));
    optionsWrap.appendChild(btn);
  });

  wrap.appendChild(title);
  wrap.appendChild(optionsWrap);
  ui.gameArea.innerHTML = "";
  ui.gameArea.appendChild(wrap);
}

function handleLogicAnswer(selected, correct, button) {
  const buttons = [...ui.gameArea.querySelectorAll(".option-btn")];
  buttons.forEach((btn) => {
    btn.disabled = true;
    if (Number(btn.textContent) === correct) {
      btn.classList.add("correct");
    }
  });

  if (selected !== correct) {
    button.classList.add("wrong");
    setTimeout(() => {
      endGame(false, "Logic grid failed. The final round needs perfect choices.");
    }, 700);
    return;
  }

  state.score += 30;
  state.logic.questionIndex += 1;

  if (state.logic.questionIndex >= state.logic.questions.length) {
    setTimeout(() => {
      completeLevel("Logic grid solved. Full NeuroDash run completed.");
    }, 600);
    return;
  }

  ui.levelHelper.textContent = `Correct. Moving to question ${state.logic.questionIndex + 1} of 5.`;
  setTimeout(renderLogicQuestion, 700);
}

function completeLevel(message) {
  clearTimer();
  state.levelIndex += 1;

  if (state.levelIndex >= levels.length) {
    endGame(true, message);
    return;
  }

  showScreen("briefing");
  renderBriefing(message);
}

async function endGame(won, summary) {
  clearTimer();
  showScreen("result");
  ui.resultTitle.textContent = won ? "NeuroDash Mastered" : "Run Interrupted";
  ui.resultSummary.textContent = summary;
  ui.finalScore.textContent = `Score: ${state.score}`;
  ui.saveStatus.textContent = "";

  const existingBadge = document.querySelector(".summary-badge");
  if (existingBadge) {
    existingBadge.remove();
  }

  const badge = document.createElement("div");
  badge.className = "summary-badge";
  badge.textContent = won
    ? "All 3 levels completed with full contest flow."
    : `Reached level ${Math.min(state.levelIndex + 1, levels.length)} of ${levels.length}.`;
  ui.resultSummary.insertAdjacentElement("afterend", badge);

  if (!state.user || state.scoreSubmitted) {
    return;
  }

  try {
    const data = await api.submitScore({
      score: state.score,
      completed_levels: Math.min(state.levelIndex, levels.length)
    });
    state.scoreSubmitted = true;
    ui.saveStatus.textContent = data.message;
    await refreshLeaderboard();
    await refreshPlayerStats();
  } catch (error) {
    ui.saveStatus.textContent = `Score not saved: ${error.message}`;
  }
}

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function shuffle(values) {
  const arr = [...values];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function buildUniqueOptions(correct, distractors) {
  const unique = [correct];

  distractors.forEach((value) => {
    if (!unique.includes(value)) {
      unique.push(value);
    }
  });

  while (unique.length < 4) {
    const extra = correct + randomInt(-6, 6);
    if (extra !== correct && !unique.includes(extra)) {
      unique.push(extra);
    }
  }

  return shuffle(unique.slice(0, 4));
}

function setMessage(element, message, isError = false) {
  element.textContent = message;
  element.style.color = isError ? "var(--danger)" : "var(--muted)";
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
