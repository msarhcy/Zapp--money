export const featureFlags = {
  USE_NODE_LEDGER: process.env.USE_NODE_LEDGER !== "false",
  USE_SUPABASE_WRITE: process.env.USE_SUPABASE_WRITE !== "false",
  ENABLE_SHADOW_MODE: process.env.ENABLE_SHADOW_MODE !== "false",
};
