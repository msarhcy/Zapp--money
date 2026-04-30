import { Server } from "socket.io";

/* =========================================================
   SOCKET INSTANCE
========================================================= */
let io;

/* =========================================================
   INIT SOCKET SERVER
========================================================= */
export function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"],
    },
  });

  io.on("connection", (socket) => {
    console.log("⚡ Client connected:", socket.id);

    socket.on("disconnect", () => {
      console.log("❌ Client disconnected:", socket.id);
    });
  });

  return io;
}

/* =========================================================
   BROADCAST FUNCTION (USED ACROSS APP)
========================================================= */
export function broadcast(event, data) {
  if (!io) {
    console.warn("Socket not initialized yet");
    return;
  }

  io.emit(event, data);
}