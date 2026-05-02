const socket = io("http://localhost:3000");

let roomId;
let playerSymbol;
let currentTurn;
let board = Array(9).fill(null);
let gameOver = false;
let score = { X: 0, O: 0 };

let playerName;
let opponentName = "Bot";

// ================= JOIN =================
function joinRoom() {
  roomId = document.getElementById("roomInput").value.trim();
  playerName = prompt("Enter your name");

  if (!roomId || !playerName) {
    alert("Enter Room ID & Name");
    return;
  }

  document.getElementById("chatBox").innerHTML = ""; // clear chat

  socket.emit("joinRoom", { roomId, name: playerName });
}

// ================= PLAYER ASSIGN =================
socket.on("playerAssigned", (symbol) => {
  playerSymbol = symbol;
});

// ================= START GAME =================
socket.on("startGame", (room) => {
  currentTurn = room.turn;

  if (room.players.length === 2) {
    const other = room.players.find(p => p.name !== playerName);
    opponentName = other ? other.name : "Opponent";
  } else {
    opponentName = "Bot";
  }

  createBoard();
  updateStatus();
  updateScore();
});

// ================= BOARD =================
function createBoard() {
  const boardDiv = document.getElementById("board");
  boardDiv.innerHTML = "";
  board = Array(9).fill(null);

  board.forEach((_, i) => {
    const cell = document.createElement("div");
    cell.className = "cell";
    cell.onclick = () => makeMove(i);
    boardDiv.appendChild(cell);
  });
}

// ================= MOVE =================
function makeMove(i) {
  if (gameOver) return;
  socket.emit("makeMove", { roomId, index: i });
}

// ================= UPDATE =================
socket.on("updateGame", ({ board: newBoard, turn }) => {
  board = newBoard;
  currentTurn = turn;
  renderBoard();
  updateStatus();
});

// ================= GAME OVER =================
socket.on("gameOver", ({ result, winnerName, board: finalBoard, score: newScore }) => {
  board = finalBoard;
  gameOver = true;
  score = newScore;

  renderBoard();
  updateScore();

  document.getElementById("status").innerText =
    result === "draw"
      ? "🤝 Draw!"
      : "🏆 Winner: " + winnerName;

  // ✅ SAFE AUTO RESTART (NO LOOP)
  setTimeout(() => {
    if (gameOver) {
      socket.emit("restartGame", roomId);
    }
  }, 2000);
});

// ================= RESTART =================
socket.on("restartGame", ({ board: newBoard, turn, score: newScore }) => {
  board = newBoard;
  currentTurn = turn;
  gameOver = false;
  score = newScore;

  createBoard();
  renderBoard();
  updateStatus();
  updateScore();
});

// ================= MANUAL RESTART =================
function restartGame() {
  socket.emit("restartGame", roomId);
}

// ================= RENDER =================
function renderBoard() {
  const cells = document.querySelectorAll(".cell");

  board.forEach((val, i) => {
    cells[i].innerText = val || "";

    cells[i].classList.remove("x", "o");
    if (val === "X") cells[i].classList.add("x");
    if (val === "O") cells[i].classList.add("o");
  });
}

// ================= STATUS =================
function updateStatus() {
  document.getElementById("status").innerText =
    currentTurn === playerSymbol ? "Your Turn" : "Opponent Turn";
}

// ================= SCORE =================
function updateScore() {
  const myScore = score[playerSymbol];
  const oppSymbol = playerSymbol === "X" ? "O" : "X";
  const oppScore = score[oppSymbol];

  document.getElementById("scoreBoard").innerText =
    `${playerName}: ${myScore} | ${opponentName}: ${oppScore}`;
}

// ================= CHAT =================
function sendMsg() {
  const input = document.getElementById("msg");
  const message = input.value.trim();

  if (!message) return;

  socket.emit("sendMessage", { roomId, message });
  input.value = "";
}

// ================= RECEIVE CHAT =================
socket.on("receiveMessage", ({ message, id }) => {
  const div = document.createElement("div");

  div.classList.add("message");

  if (id === socket.id) {
    div.classList.add("my-msg");
  } else {
    div.classList.add("other-msg");
  }

  div.innerText = message;

  const chatBox = document.getElementById("chatBox");
  chatBox.appendChild(div);

  chatBox.scrollTop = chatBox.scrollHeight;
});