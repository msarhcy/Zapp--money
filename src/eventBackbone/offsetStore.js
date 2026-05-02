export class OffsetStore {
  constructor() { this.offsets = new Map(); }
  key(group, partition) { return `${group}:${partition}`; }
  get(group, partition) { return this.offsets.get(this.key(group, partition)) ?? -1; }
  commit(group, partition, offset) { this.offsets.set(this.key(group, partition), offset); }
}
