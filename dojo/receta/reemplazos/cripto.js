/* de «crypto» el motor solo pide identificadores. Las cartas se mezclan con la semilla de la partida, no con esto */
const c = globalThis.crypto;
module.exports = { randomUUID: () => c.randomUUID(), randomBytes: n => c.getRandomValues(new Uint8Array(n)), createHash() { throw new Error('sin uso'); } };
module.exports.default = module.exports;
