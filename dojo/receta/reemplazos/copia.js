/* lo que el motor usa de «v8»: guardar una copia de la mesa y volver a ella */
const copiar = globalThis.structuredClone;
module.exports = { serialize: x => ({ copia: copiar(x) }), deserialize: x => copiar(x.copia) };
module.exports.default = module.exports;
