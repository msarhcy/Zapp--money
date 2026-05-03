import fs from "fs";
import path from "path";

const ROOT = process.cwd();

/* =========================================================
   SAFE FILE CREATION
========================================================= */
function ensureFile(filePath, content) {
  const full = path.join(ROOT, filePath);

  if (!fs.existsSync(full)) {
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content);
    console.log("🟢 created:", filePath);
  } else {
    console.log("🟡 exists:", filePath);
  }
}

/* =========================================================
   REQUIRED CORE STRUCTURE
========================================================= */
const REQUIRED_FILES = [
  // mesh layer fix (your crash)
  [
    "src/mesh/index.js",
    `export const mesh = {
  route: () => ({ ok: true, path: ["local"] })
};
`
  ],

  // routes safety stubs
  [
    "src/routes/payments.routes.js",
    `import express from "express";
const router = express.Router();
router.post("/", (req,res)=>res.json({ok:true}));
export default router;
`
  ],

  [
    "src/routes/transfer.routes.js",
    `import express from "express";
const router = express.Router();
router.post("/", (req,res)=>res.json({ok:true}));
export default router;
`
  ],

  [
    "src/routes/wallet.routes.js",
    `import express from "express";
const router = express.Router();
router.get("/", (req,res)=>res.json({balance:0}));
export default router;
`
  ],

  // api layer safety (your Codex merge layer)
  [
    "src/api/routes/transactions.routes.js",
    `import express from "express";
const router = express.Router();
router.get("/", (req,res)=>res.json({ok:true, layer:"transactions"}));
export default router;
`
  ],

  [
    "src/api/routes/system.routes.js",
    `import express from "express";
const router = express.Router();
router.get("/", (req,res)=>res.json({status:"ok"}));
export default router;
`
  ],

  [
    "src/api/routes/replay.routes.js",
    `import express from "express";
const router = express.Router();
router.get("/", (req,res)=>res.json({replay:true}));
export default router;
`
  ]
];

/* =========================================================
   RUN STABILIZATION
========================================================= */
console.log("\n🧠 ZAPP STABILIZER STARTING...\n");

for (const [file, content] of REQUIRED_FILES) {
  ensureFile(file, content);
}

console.log("\n✅ STABILIZATION COMPLETE");
console.log("🚀 System should now boot safely\n");