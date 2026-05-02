import { globalFailureController } from "../resilience/failureController.js";
import { eventBus } from "../events/eventBus.js";

export const SYSTEM_MODES = Object.freeze({ NORMAL: "NORMAL", DEGRADED: "DEGRADED", FAILSAFE: "FAILSAFE", SHUTDOWN: "SHUTDOWN" });

class SafetyController {
  constructor() { this.mode = SYSTEM_MODES.NORMAL; this.killSwitch = false; this.autoTuningPaused = false; }
  setMode(mode, reason = "autonomy") { this.mode = mode; eventBus.emit("SYSTEM_MODE_SET", { mode, reason, timestamp: new Date().toISOString() }); }
  activateKillSwitch(reason) {
    this.killSwitch = true;
    this.autoTuningPaused = true;
    this.mode = SYSTEM_MODES.SHUTDOWN;
    globalFailureController.killSwitch.activate(reason);
    eventBus.emit("KILL_SWITCH_ACTIVATED", { subsystem: "system", severity: "CRITICAL", reason, timestamp: new Date().toISOString() });
  }
  isWriteAllowed() { return !this.killSwitch && this.mode !== SYSTEM_MODES.FAILSAFE && this.mode !== SYSTEM_MODES.SHUTDOWN; }
}

export const safetyController = new SafetyController();
