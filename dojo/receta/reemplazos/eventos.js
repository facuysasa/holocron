/* lo que el motor usa de «events»: avisar y escuchar */
class EventEmitter {
  constructor() { this._l = new Map(); }
  on(n, f) { (this._l.get(n) || this._l.set(n, []).get(n)).push({ f, una: false }); return this; }
  addListener(n, f) { return this.on(n, f); }
  prependListener(n, f) { (this._l.get(n) || this._l.set(n, []).get(n)).unshift({ f, una: false }); return this; }
  once(n, f) { (this._l.get(n) || this._l.set(n, []).get(n)).push({ f, una: true }); return this; }
  removeListener(n, f) { const l = this._l.get(n); if (l) { const i = l.findLastIndex(x => x.f === f); if (i >= 0) { const c = l.slice(); c.splice(i, 1); this._l.set(n, c); } } return this; }
  off(n, f) { return this.removeListener(n, f); }
  removeAllListeners(n) { if (n === undefined) this._l.clear(); else this._l.delete(n); return this; }
  listenerCount(n) { return (this._l.get(n) || []).length; }
  listeners(n) { return (this._l.get(n) || []).map(x => x.f); }
  eventNames() { return [...this._l].filter(([, l]) => l.length).map(([n]) => n); }
  setMaxListeners() { return this; }
  emit(n, ...a) { const l = this._l.get(n); if (!l || !l.length) return false; for (const x of l.slice()) { if (x.una) this.removeListener(n, x.f); x.f.apply(this, a); } return true; }
}
module.exports = { EventEmitter, default: EventEmitter };
