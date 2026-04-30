require("dotenv").config();

const app = require("./src/app");
const pool = require("./src/config/db");
const { startWorker } = require("./src/workers/settlement.worker");

const PORT = process.env.PORT || 5000;

/**
 * ==========================================
 * ENV VALIDATION (CRITICAL FOR FINTECH)
 * ==========================================
 */
if (!process.env.DATABASE_URL) {
  console.error("❌ DATABASE_URL missing in environment");
  process.exit(1);
}

/**
 * ==========================================
 * DB CONNECTION CHECK (STARTUP SAFETY)
 * ==========================================
 */
async function testDB() {
  try {
    await pool.query("SELECT NOW()");
    console.log("🟢 Database connected successfully");
  } catch (err) {
    console.error("🔴 Database connection failed:", err.message);
    process.exit(1);
  }
}

/**
 * ==========================================
 * START SERVER
 * ==========================================
 */
async function startServer() {
  await testDB();

  app.listen(PORT, () => {
    console.log(`🚀 Banking OS running on port ${PORT}`);

    // START SETTLEMENT WORKER (ASYNC PAYMENT ENGINE)
    startWorker();

    console.log("⚡ Settlement worker online");
  });
}

/**
 * ==========================================
 * GLOBAL ERROR SAFETY (PRODUCTION GRADE)
 * ==========================================
 */
process.on("uncaughtException", (err) => {
  console.error("💥 Uncaught Exception:", err);
});

process.on("unhandledRejection", (err) => {
  console.error("💥 Unhandled Rejection:", err);
});

/**
 * START SYSTEM
 */
startServer();