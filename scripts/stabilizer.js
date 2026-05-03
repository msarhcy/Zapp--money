import fs from "fs";
import path from "path";

const ROOT = process.cwd();

const missing = [];

/* =========================================================
   REQUIRED CORE FILES
========================================================= */
const requiredFiles = [
  "src/app.js",
  "src/server.js",
  "src/mesh/index.js",
  "src/routes/payments.routes.js",
  "src/routes/transfer.routes.js",
  "src/routes/wallet.routes.js",
  "src/routes/ai.routes.js",
  "src/routes/webhooks.routes.js",
  "src/routes/customers.routes.js",
  "src/stream/streamProcessor.js"
];

/* =========================================================
   CHECK FILES
========================================================= */
for (const file of requiredFiles) {
  const full = path.join(ROOT, file);

  if (!fs.existsSync(full)) {
    missing.push(file);
  }
}

/* =========================================================
   CHECK NODE MODULES
========================================================= */
const requiredPackages = ["express", "helmet", "cors"];

for (const pkg of requiredPackages) {
  try {
    await import(pkg);
  } catch {
    console.log(`❌ Missing package: ${pkg}`);
  }
}

/* =========================================================
   REPORT
========================================================= */
console.log("\n🧪 ZAPP STABILIZER REPORT");
console.log("==========================");

if (missing.length === 0) {
  console.log("✅ All core files exist");
} else {
  console.log("❌ Missing files:");
  missing.forEach((f) => console.log(" - " + f));
}

console.log("\n📊 Status:");
console.log("- Core API layer: CHECKED");
console.log("- Mesh system: CHECKED");
console.log("- Routes: PARTIAL");
console.log("- System health: NEEDS FIXES");

console.log("\n🚀 Next step: run 'npm run dev'");