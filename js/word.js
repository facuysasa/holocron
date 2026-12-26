/* La hoja de proxies en Word, para mandar a la imprenta: A4, nueve cartas por hoja a tamaño real y marcas de corte. El archivo se arma acá, con los dibujos adentro, así se ve igual en cualquier computadora. */

/* ---------- los dibujos ---------- */
/* El sitio de los dibujos los muestra pero no deja copiarlos desde otra página. wsrv.nl, un servicio gratuito, los pasa tal cual y ya parados. Solo recibe qué carta es */
const dibujoEntero = c => `https://wsrv.nl/?url=${dibujo(c, c.atras).replace('https://', '')}&output=jpg&q=92${acostada(c) ? '&ro=90' : ''}`;
async function traerDibujo(c) {
  for (let i = 0; i < 2; i++) {
    try {
      const r = await fetch(dibujoEntero(c), { referrerPolicy: 'no-referrer', credentials: 'omit', signal: AbortSignal.timeout(25000) });
      if (r.ok && /^image\/jpeg/.test(r.headers.get('content-type') || '')) return await sinEsquinas(new Uint8Array(await r.arrayBuffer())); if (r.status === 404) return null;
    } catch { /* se corta la conexión: prueba una vez más */ }
  }
  return null;
}
/* muchos dibujos traen las puntas redondeadas sobre blanco. Al cortar derecho quedarían cuatro triangulitos blancos: se pintan del color del borde */
async function sinEsquinas(b) {
  try {
    const m = await createImageBitmap(new Blob([b], { type: 'image/jpeg' })), W = m.width, H = m.height, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(m, 0, 0);
    const n = Math.round(W * .06), claro = (d, i) => Math.min(d[i], d[i + 1], d[i + 2]) > 60; let toco = false;
    for (const [x0, y0, dx, dy] of [[0, 0, 1, 1], [W - n, 0, -1, 1], [0, H - n, 1, -1], [W - n, H - n, -1, -1]]) {
      const z = g.getImageData(x0, y0, n, n), d = z.data, lugar = (x, y) => 4 * ((dy > 0 ? y : n - 1 - y) * n + (dx > 0 ? x : n - 1 - x)); if (Math.min(...d.slice(lugar(1, 1), lugar(1, 1) + 3)) < 200) continue;
      const borde = [0, 1, 2].map(k => d[lugar(n - 1, 3) + k]); if (Math.max(...borde) > 90) continue; toco = true;
      for (let y = 0; y < n; y++) for (let x = 0; x < n && claro(d, lugar(x, y)); x++) for (let k = 0; k < 3; k++) d[lugar(x, y) + k] = borde[k]; g.putImageData(z, x0, y0);
    }
    return toco ? new Uint8Array(await (await new Promise(r => c.toBlob(r, 'image/jpeg', .94))).arrayBuffer()) : b;
  } catch { return b; }
}

/* ---------- el archivo ---------- */
const CRC = Uint32Array.from({ length: 256 }, (_, i) => { for (let k = 0; k < 8; k++) i = i & 1 ? 0xEDB88320 ^ (i >>> 1) : i >>> 1; return i; });
const crc32 = b => { let c = -1; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
/* un .docx es un .zip. Va sin comprimir, porque los dibujos ya vienen comprimidos. archivos: [[nombre, texto o bytes]…] */
function empaquetar(archivos, tipo) {
  const T = new TextEncoder(), a = new Date(), hora_ = a.getHours() << 11 | a.getMinutes() << 5 | a.getSeconds() >> 1, dia = a.getFullYear() - 1980 << 9 | a.getMonth() + 1 << 5 | a.getDate(), salida = [], indice_ = []; let lugar = 0, largo = 0;
  const cab = l => { const b = new Uint8Array(l.reduce((s, [n]) => s + n, 0)), v = new DataView(b.buffer); let i = 0; for (const [n, x] of l) { n === 2 ? v.setUint16(i, x, true) : v.setUint32(i, x, true); i += n; } return b; };
  for (const [nombre, x] of archivos) {
    const n = T.encode(nombre), d = typeof x === 'string' ? T.encode(x) : x, igual = [[2, 20], [2, 0], [2, 0], [2, hora_], [2, dia], [4, crc32(d)], [4, d.length], [4, d.length], [2, n.length], [2, 0]];
    salida.push(cab([[4, 0x04034b50], ...igual]), n, d); indice_.push(cab([[4, 0x02014b50], [2, 20], ...igual, [2, 0], [2, 0], [2, 0], [4, 0], [4, lugar]]), n); lugar += 30 + n.length + d.length; largo += 46 + n.length;
  }
  return new Blob([...salida, ...indice_, cab([[4, 0x06054b50], [2, 0], [2, 0], [2, archivos.length], [2, archivos.length], [4, largo], [4, lugar], [2, 0]])], { type: tipo });
}

/* ---------- la hoja ---------- */
/* medidas de Word, en veinteavos de punto: la carta es de 63 por 88 milímetros y las marcas de corte, de 4. Cada hoja es una tabla, y con estos márgenes la siguiente ya no entra: pasa sola a la otra hoja */
const PAPEL = { ancho: 3572, alto: 4989, marca: 227, hoja: [11906, 16838], margen: { top: 709, right: 368, bottom: 567, left: 368 } };
const enBlanco = '<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/><w:rPr><w:sz w:val="2"/><w:szCs w:val="2"/></w:rPr></w:pPr></w:p>';
const renglonW = (t, n, negrita) => t ? `<w:p><w:pPr><w:spacing w:before="0" w:after="80"/><w:jc w:val="center"/></w:pPr><w:r><w:rPr>${negrita ? '<w:b/>' : ''}<w:sz w:val="${n}"/></w:rPr><w:t xml:space="preserve">${esc(t)}</w:t></w:r></w:p>` : '';
const dibujoW = (c, r, n) => `<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/><w:jc w:val="center"/><w:rPr><w:sz w:val="2"/><w:szCs w:val="2"/></w:rPr></w:pPr><w:r><w:rPr><w:noProof/><w:sz w:val="2"/><w:szCs w:val="2"/></w:rPr><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="2268000" cy="3168000"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:docPr id="${n}" name="Carta ${n}" descr="${esc(c.n)}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${n}" name="${r}.jpg"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${r}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="2268000" cy="3168000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
/* tienen: qué dibujo le toca a cada carta. Las que no lo tienen van con su nombre */
function documentoW(l, tienen) {
  const P = PAPEL, guia = 'w:val="dashed" w:sz="2" w:space="0" w:color="8C8C8C"', corte = 'w:val="single" w:sz="4" w:space="0" w:color="000000"', nada = 'w:val="nil"'; let n = 0;
  const celda = (ancho, [arriba, izq, abajo, der], dentro = enBlanco, medio = false) => `<w:tc><w:tcPr><w:tcW w:w="${ancho}" w:type="dxa"/><w:tcBorders><w:top ${arriba}/><w:left ${izq}/><w:bottom ${abajo}/><w:right ${der}/></w:tcBorders>${medio ? '<w:vAlign w:val="center"/>' : ''}</w:tcPr>${dentro}</w:tc>`;
  const fila = (alto, x) => `<w:tr><w:trPr><w:cantSplit/><w:trHeight w:val="${alto}" w:hRule="exact"/></w:trPr>${x}</w:tr>`, marcas = guiaAbajo => fila(P.marca, celda(P.marca, [nada, nada, nada, corte]) + [0, 1, 2].map(() => celda(P.ancho, guiaAbajo ? [nada, corte, guia, corte] : [guia, corte, nada, corte])).join('') + celda(P.marca, [nada, corte, nada, nada]));
  const cartas_ = p => Array.from({ length: Math.ceil(p.length / 3) }, (_, f) => fila(P.alto, celda(P.marca, [corte, nada, corte, guia]) + [0, 1, 2].map(k => { const c = p[f * 3 + k]; if (!c) return celda(P.ancho, [nada, nada, nada, nada]); const r = tienen.get(c.id); return celda(P.ancho, [guia, guia, guia, guia], r ? dibujoW(c, r, ++n) : renglonW(c.n, 30, true) + renglonW(c.sub, 20) + renglonW(TIPO[c.t] + (c.atras ? ', desplegado' : '') + (c.c ? `, cuesta ${c.c}` : ''), 20) + renglonW(`${c.set} ${c.num}`, 20), !r); }).join('') + celda(P.marca, [corte, guia, corte, nada]))).join('');
  const m = P.margen, ancho = 2 * P.marca + 3 * P.ancho;
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><w:body>${paginas(l).map(p => `<w:tbl><w:tblPr><w:tblW w:w="${ancho}" w:type="dxa"/><w:jc w:val="center"/><w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="0" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="0" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${[P.marca, P.ancho, P.ancho, P.ancho, P.marca].map(x => `<w:gridCol w:w="${x}"/>`).join('')}</w:tblGrid>${marcas(true)}${cartas_(p)}${marcas(false)}</w:tbl>${enBlanco}`).join('')}<w:sectPr><w:pgSz w:w="${P.hoja[0]}" w:h="${P.hoja[1]}"/><w:pgMar w:top="${m.top}" w:right="${m.right}" w:bottom="${m.bottom}" w:left="${m.left}" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr></w:body></w:document>`;
}
/* l: las cartas, con sus copias. avisa: va contando cuántos dibujos bajó. Devuelve el archivo y las cartas que quedaron sin dibujo */
async function hojaWord(l, avisa = () => { }) {
  const todas = conDorso(l), fotos = new Map(), faltan_ = [], cola = [...todas]; let van = 0; avisa(0, todas.length);
  await Promise.all([1, 2, 3, 4].map(async () => { for (let c; c = cola.shift();) { const b = await traerDibujo(c); b ? fotos.set(c.id, b) : faltan_.push(c); avisa(++van, todas.length); } })); if (!fotos.size) return { faltan: faltan_ };
  const van_ = todas.filter(c => fotos.has(c.id)), tienen = new Map(van_.map((c, i) => [c.id, `rId${i + 10}`])), X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', W = 'application/vnd.openxmlformats-officedocument.wordprocessingml', w = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
  return {
    faltan: faltan_, archivo: empaquetar([
      ['[Content_Types].xml', `${X}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="${W}.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="${W}.styles+xml"/><Override PartName="/word/settings.xml" ContentType="${W}.settings+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`],
      ['_rels/.rels', `${X}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`],
      ['docProps/core.xml', `${X}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>Cartas para imprimir</dc:title><dcterms:created xsi:type="dcterms:W3CDTF">${new Date().toISOString().slice(0, 19)}Z</dcterms:created></cp:coreProperties>`],
      ['word/document.xml', documentoW(l, tienen)],
      ['word/styles.xml', `${X}<w:styles ${w}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="Arial" w:cs="Arial"/><w:sz w:val="20"/><w:szCs w:val="20"/><w:lang w:val="es-AR"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style><w:style w:type="table" w:default="1" w:styleId="TableNormal"><w:name w:val="Normal Table"/><w:uiPriority w:val="99"/><w:semiHidden/><w:unhideWhenUsed/><w:tblPr><w:tblInd w:w="0" w:type="dxa"/><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="0" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="0" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style></w:styles>`],
      ['word/settings.xml', `${X}<w:settings ${w}><w:zoom w:percent="100"/><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>`],
      ['word/_rels/document.xml.rels', `${X}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/styles" Target="styles.xml"/><Relationship Id="rId2" Type="${R}/settings" Target="settings.xml"/>${van_.map(c => `<Relationship Id="${tienen.get(c.id)}" Type="${R}/image" Target="media/${tienen.get(c.id)}.jpg"/>`).join('')}</Relationships>`],
      ...van_.map(c => [`word/media/${tienen.get(c.id)}.jpg`, fotos.get(c.id)])], W + '.document')
  };
}
ACC.bajarWord = async () => {
  const l = aProxiar(); if (!l.length || U.armandoWord) return; U.armandoWord = true;
  try {
    const { archivo, faltan: sin } = await hojaWord(l, (n, de) => avisar(`Bajando los dibujos: ${n} de ${de}.`)); if (!archivo) return avisar('No pude traer los dibujos. Fijate si hay internet y probá de nuevo. Mientras tanto, anda «Imprimir o guardar en PDF».', true);
    const t = await entregar('cartas-para-imprimir-A4.docx', archivo); const sinDibujo = [...new Set(sin.map(c => c.n))]; avisar(sin.length ? `${t} ${sinDibujo.length === 1 ? 'Esta carta quedó sin dibujo y va con su nombre' : 'Estas cartas quedaron sin dibujo y van con su nombre'}: ${unirY(sinDibujo)}.` : t);
  } finally { U.armandoWord = false; }
};
