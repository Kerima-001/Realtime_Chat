const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);
app.use(express.static("public"));

const history = {}; // room -> last 50 messages
const online = {};  // room -> Map(socketId -> name)

io.on("connection", (socket) => {
  socket.on("join", ({ name, room }) => {
    name = String(name || "Guest").slice(0, 20);
    room = String(room || "general").slice(0, 20);
    socket.data = { name, room };
    socket.join(room);
    (online[room] ||= new Map()).set(socket.id, name);
    socket.emit("history", history[room] || []);
    io.to(room).emit("users", [...online[room].values()]);
    io.to(room).emit("system", `${name} joined`);
  });

  socket.on("message", (text) => {
    const { name, room } = socket.data || {};
    if (!room || !String(text).trim()) return;
    const msg = { name, text: String(text).slice(0, 500), time: Date.now() };
    (history[room] ||= []).push(msg);
    if (history[room].length > 50) history[room].shift();
    io.to(room).emit("message", msg);
  });

  socket.on("disconnect", () => {
    const { name, room } = socket.data || {};
    if (!room) return;
    online[room].delete(socket.id);
    io.to(room).emit("users", [...online[room].values()]);
    io.to(room).emit("system", `${name} left`);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Chat running on http://localhost:${PORT}`));
