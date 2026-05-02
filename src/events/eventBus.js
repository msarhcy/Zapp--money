import { eventBusBridge } from "../eventBackbone/eventBusBridge.js";

export const eventBus = {
  setRedisPublisher() {},
  on(type, handler) { eventBusBridge.on(type, handler); },
  emit(type, payload = {}, options = {}) { return eventBusBridge.emit(type, payload, options); },
};
