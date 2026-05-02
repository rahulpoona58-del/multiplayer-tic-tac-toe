const express = require("express");
const http = require("http");
const path = require("path");
const { Server } = require("socket.io");

const gameSocket = require("./sockets/gameSocket");

const app = express();
const server = http.createServer(app);

// ✅ better config (prevents some connection issues)
const io = new Server(server, {
  cors: {
    origin: "*",
  }
});

// serve frontend
app.use(express.static(path.join(__dirname, "../client")));

// socket logic
gameSocket(io);

// start server
const PORT = 3000;
server.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});