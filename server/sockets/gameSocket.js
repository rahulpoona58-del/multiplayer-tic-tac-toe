let rooms = {};

function checkWinner(board) {
  const wins = [
    [0,1,2],[3,4,5],[6,7,8],
    [0,3,6],[1,4,7],[2,5,8],
    [0,4,8],[2,4,6]
  ];

  for (let [a,b,c] of wins) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return board[a];
    }
  }

  if (board.every(cell => cell)) return "draw";
  return null;
}

function getBotMove(board) {
  const empty = board.map((v,i)=>v===null?i:null).filter(v=>v!==null);
  return empty[Math.floor(Math.random()*empty.length)];
}

module.exports = (io) => {
  io.on("connection", (socket) => {

    // JOIN ROOM
    socket.on("joinRoom", ({ roomId, name }) => {
      socket.join(roomId);

      if (!rooms[roomId]) {
        rooms[roomId] = {
          players: [],
          board: Array(9).fill(null),
          turn: "X",
          gameOver: false,
          score: { X: 0, O: 0 }
        };
      }

      const room = rooms[roomId];

      if (room.players.length >= 2) {
        socket.emit("roomFull");
        return;
      }

      const symbol = room.players.length === 0 ? "X" : "O";

      room.players.push({
        id: socket.id,
        symbol,
        name
      });

      socket.emit("playerAssigned", symbol);

      // START GAME
      if (room.players.length === 1) {
        socket.emit("startGame", room);
      } else {
        io.to(roomId).emit("startGame", room);
      }
    });

    // CHAT
    socket.on("sendMessage", ({ roomId, message }) => {
      io.to(roomId).emit("receiveMessage", {
        message,
        id: socket.id
      });
    });

    // MOVE
    socket.on("makeMove", ({ roomId, index }) => {
      const room = rooms[roomId];
      if (!room || room.gameOver) return;

      const player = room.players.find(p => p.id === socket.id);
      if (!player || player.symbol !== room.turn || room.board[index]) return;

      room.board[index] = player.symbol;

      let result = checkWinner(room.board);

      // PLAYER WIN
      if (result) {
        room.gameOver = true;

        let winnerName = "Draw";

        if (result !== "draw") {
          room.score[result]++;

          const winnerPlayer = room.players.find(p => p.symbol === result);

          if (room.players.length === 1 && result === "O") {
            winnerName = "Bot";
          } else {
            winnerName = winnerPlayer ? winnerPlayer.name : result;
          }
        }

        io.to(roomId).emit("gameOver", {
          result,
          winnerName,
          board: room.board,
          score: room.score
        });

        return;
      }

      // SWITCH TURN
      room.turn = room.turn === "X" ? "O" : "X";

      io.to(roomId).emit("updateGame", {
        board: room.board,
        turn: room.turn
      });

      // BOT MOVE
      if (room.players.length === 1) {
        setTimeout(() => {
          const move = getBotMove(room.board);
          room.board[move] = room.turn;

          const botResult = checkWinner(room.board);

          if (botResult) {
            room.gameOver = true;

            let winnerName = "Draw";

            if (botResult !== "draw") {
              room.score[botResult]++;
              winnerName = "Bot";
            }

            io.to(roomId).emit("gameOver", {
              result: botResult,
              winnerName,
              board: room.board,
              score: room.score
            });

          } else {
            room.turn = room.turn === "X" ? "O" : "X";

            io.to(roomId).emit("updateGame", {
              board: room.board,
              turn: room.turn
            });
          }

        }, 700);
      }
    });

    // RESTART
    socket.on("restartGame", (roomId) => {
      const room = rooms[roomId];
      if (!room) return;

      room.board = Array(9).fill(null);
      room.turn = "X";
      room.gameOver = false;

      io.to(roomId).emit("restartGame", {
        board: room.board,
        turn: room.turn,
        score: room.score
      });
    });

    // DISCONNECT
    socket.on("disconnect", () => {
      for (let roomId in rooms) {
        rooms[roomId].players = rooms[roomId].players.filter(
          p => p.id !== socket.id
        );

        if (rooms[roomId].players.length === 0) {
          delete rooms[roomId];
        }
      }
    });

  });
};