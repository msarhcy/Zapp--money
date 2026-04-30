// src/lib/supabaseAdmin.js

import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";

dotenv.config();

/* =========================================================
   ENV VARIABLES
========================================================= */
const supabaseUrl = process.env.SUPABASE_URL;

const supabaseServiceKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_SERVICE_KEY;

/* =========================================================
   DEBUG (safe)
========================================================= */
console.log("🧪 Supabase ENV CHECK:", {
  url: supabaseUrl ? "OK ✅" : "MISSING ❌",
  key: supabaseServiceKey ? "OK ✅" : "MISSING ❌",
});

/* =========================================================
   VALIDATION
========================================================= */
if (!supabaseUrl || !supabaseServiceKey) {
  throw new Error(
    "❌ Missing Supabase environment variables. Required: SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY"
  );
}

/* =========================================================
   SUPABASE ADMIN CLIENT
========================================================= */
export const supabaseAdmin = createClient(
  supabaseUrl,
  supabaseServiceKey,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  }
);