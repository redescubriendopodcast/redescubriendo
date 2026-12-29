// Capa de correcciones y fichas nuevas (corrections.json) sobre data.js.
// Último paso de `npm run build`; se puede ejecutar las veces que haga falta.
// Uso: node apply-corrections.js
const fs = require('fs');
const path = require('path');
const filePath = path.join(__dirname, 'data.js');
const content = fs.readFileSync(filePath, 'utf8');
const data = JSON.parse(content.slice(content.indexOf('{'), content.lastIndexOf('}') + 1));
const C = JSON.parse(fs.readFileSync(path.join(__dirname, 'corrections.json'), 'utf8'));
const byId = Object.fromEntries(data.nodes.map(n => [n.id, n]));

let fixed = 0;
for (const [id, patch] of Object.entries(C.nodes)) {
  if (!byId[id]) { console.warn('⚠ ficha no encontrada:', id); continue; }
  Object.assign(byId[id], patch);
  fixed++;
}
for (const n of C.newNodes) {
  if (byId[n.id]) {
    // Si la ficha ya viene del Excel, conserva los vídeos detectados en el corpus
    const { videos, videoCount, blocs, canal, degree, ...texts } = n;
    Object.assign(byId[n.id], texts);
    if (!(byId[n.id].videos || []).length && (videos || []).length) Object.assign(byId[n.id], { videos, videoCount, blocs, canal });
  }
  else { const c = { ...n }; data.nodes.push(c); byId[n.id] = c; }
}
// Las fichas nuevas solo llevan las conexiones elegidas a mano (no los enlaces de relleno del build)
const newIds = new Set(C.newNodes.map(n => n.id));
data.edges = data.edges.filter(e => !newIds.has(e[0]) && !newIds.has(e[1]));
const key = (a, b) => [a, b].sort().join('|');
const have = new Set(data.edges.map(e => key(e[0], e[1])));
for (const e of C.newEdges) {
  if (have.has(key(e[0], e[1]))) continue;
  have.add(key(e[0], e[1]));
  data.edges.push(e);
}
for (const [id, vids] of Object.entries(C.videos)) {
  const n = byId[id];
  n.videos = n.videos || [];
  for (const v of vids) {
    if (n.videos.some(x => x.u === v.u)) continue;
    n.videos.unshift(v);
    n.videoCount = (n.videoCount || 0) + 1;
  }
}
for (const t of data.threads) {
  const p = C.threads[t.id];
  if (!p) continue;
  if (p.desc) { t.desc = p.desc; t.desc_en = p.desc_en; }
  for (const id of p.add || []) if (!t.nodes.includes(id)) t.nodes.push(id);
}
// Fotos de las fichas nuevas: assets/faces/<id>.(jpg|jpeg|png|webp)
const facesDir = path.join(__dirname, 'assets', 'faces');
for (const file of fs.readdirSync(facesDir)) {
  const m = file.match(/^(.+)\.(jpg|jpeg|png|webp)$/i);
  if (m && byId[m[1]]) byId[m[1]].photo = 'assets/faces/' + file + '?v=' + fs.statSync(path.join(facesDir, file)).size;
}
// Versión inglesa: categorías, pies y créditos de vídeo
const sp = v => String(v || '').replace(/\s+/g, ' ').trim();
for (const n of data.nodes) {
  if (C.en.groups[n.group]) n.group_en = C.en.groups[n.group];
  const cr = C.en.credits[sp(n.mediaCredit)], cp = C.en.captions[sp(n.mediaCaption)];
  if (cr) n.mediaCredit_en = cr;
  if (cp) n.mediaCaption_en = cp;
}
const deg = {};
for (const e of data.edges) { deg[e[0]] = (deg[e[0]] || 0) + 1; deg[e[1]] = (deg[e[1]] || 0) + 1; }
for (const n of C.newNodes) byId[n.id].degree = deg[n.id] || 0;

fs.writeFileSync(filePath, `// REDESCUBRIENDO — Dataset
// Nodes: ${data.nodes.length} — Edges: ${data.edges.length} — Threads: ${data.threads.length}
// Generado automáticamente por scripts/build-data.js. NO EDITAR A MANO.
// Para regenerar: npm run build

window.RDC_DATA = ${JSON.stringify(data, null, 2)};
`, 'utf8');
console.log(`✅ correcciones: ${fixed} fichas corregidas, ${C.newNodes.length} nuevas, ${data.edges.length} conexiones.`);
