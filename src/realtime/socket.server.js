import { Server } from "socket.io";

/* =========================================================
   SOCKET INSTANCE
========================================================= */
let io;

/* =========================================================
   INIT SOCKET SERVER
========================================================= */
export function initSocket(server) {
  io = new Server(server, {
    cors: {
      origin: "*", // 🔒 change in production
    },
  });

  console.log("⚡ Real-time socket server initialized");

  /* =========================================================
     CONNECTION HANDLER
  ========================================================= */
  io.on("connection", (socket) => {
    console.log("🟢 Client connected:", socket.id);

    /* -------------------------
       JOIN CHANNELS
    -------------------------- */
    socket.on("join", (channel) => {
      socket.join(channel);
      console.log(`📡 ${socket.id} joined ${channel}`);
    });

    /* -------------------------
       LEAVE CHANNELS
    -------------------------- */
    socket.on("leave", (channel) => {
      socket.leave(channel);
      console.log(`📡 ${socket.id} left ${channel}`);
    });

    /* -------------------------
       DISCONNECT
    -------------------------- */
    socket.on("disconnect", () => {
      console.log("🔴 Client disconnected:", socket.id);
    });
  });
}

/* =========================================================
   BROADCAST FUNCTION (USED EVERYWHERE)
========================================================= */
export function broadcast(event, data) {
  if (!io) {
    console.warn("⚠️ Socket not initialized");
    return;
  }

  io.emit(event, {
    ...data,
    timestamp: new Date(),
  });
}

/* =========================================================
   CHANNEL BROADCAST (ADVANCED)
========================================================= */
export function broadcastTo(channel, event, data) {
  if (!io) return;

  io.to(channel).emit(event, {
    ...data,
    timestamp: new Date(),
  });
}