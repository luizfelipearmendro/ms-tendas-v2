// Gera os modelos 3D (GLB) das tendas piramidais em tamanho real, para o "Ver no meu espaço" (AR).
// Uso: node scripts/gerar-tendas-3d.mjs  → public/models/tenda-3x3.glb, tenda-4x4.glb, tenda-5x5.glb
// Unidades em metros, eixo Y para cima, origem no centro do chão.
import fs from 'node:fs';
import path from 'node:path';

// Reproduz as tendas das fotos: pés e moldura em tubo grafite, mãos-francesas nos cantos,
// caibros sob a lona até o topo e lona branca com barra reta (sem ondas).
const MEDIDAS = {
  alturaPe: 2.5, // do chão até a moldura / borda da lona (vão livre)
  alturaTopo: 3.8, // do chão até o topo da pirâmide
  tubo: 0.06, // pés (tubo quadrado)
  tuboMoldura: 0.05, // moldura, caibros e mãos-francesas
  barraLona: 0.08, // barra reta da lona que cobre a moldura
  beiralLona: 0.03, // quanto a lona passa da moldura
  maoFrancesa: 0.5, // comprimento de cada perna da mão-francesa (na vertical e na horizontal)
};

const LONA = [0.96, 0.96, 0.94, 1];
const METAL = [0.24, 0.25, 0.27, 1];
const PISO = [0.11, 0.31, 0.85, 0.28]; // azul da marca, translúcido

// --- malha ---------------------------------------------------------------
const novaMalha = () => ({ pos: [], nor: [], idx: [] });

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (v) => {
  const l = Math.hypot(...v) || 1;
  return v.map((c) => c / l);
};

// Triângulo com normal própria; `duasFaces` duplica com a orientação invertida (lona vista por baixo)
function tri(m, a, b, c, duasFaces = false) {
  const n = norm(cross(sub(b, a), sub(c, a)));
  const base = m.pos.length / 3;
  m.pos.push(...a, ...b, ...c);
  m.nor.push(...n, ...n, ...n);
  m.idx.push(base, base + 1, base + 2);
  if (duasFaces) {
    const inv = n.map((x) => -x);
    const b2 = m.pos.length / 3;
    m.pos.push(...a, ...c, ...b);
    m.nor.push(...inv, ...inv, ...inv);
    m.idx.push(b2, b2 + 1, b2 + 2);
  }
}

const quad = (m, a, b, c, d, duasFaces) => {
  tri(m, a, b, c, duasFaces);
  tri(m, a, c, d, duasFaces);
};

function caixa(m, [x0, y0, z0], [x1, y1, z1]) {
  const v = (x, y, z) => [x ? x1 : x0, y ? y1 : y0, z ? z1 : z0];
  quad(m, v(0, 0, 1), v(1, 0, 1), v(1, 1, 1), v(0, 1, 1)); // frente
  quad(m, v(1, 0, 0), v(0, 0, 0), v(0, 1, 0), v(1, 1, 0)); // trás
  quad(m, v(0, 0, 0), v(0, 0, 1), v(0, 1, 1), v(0, 1, 0)); // esquerda
  quad(m, v(1, 0, 1), v(1, 0, 0), v(1, 1, 0), v(1, 1, 1)); // direita
  quad(m, v(0, 1, 1), v(1, 1, 1), v(1, 1, 0), v(0, 1, 0)); // topo
}

// Tubo de seção quadrada entre dois pontos quaisquer
function tuboEntre(m, p0, p1, largura) {
  const d = norm(sub(p1, p0));
  const ref = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const u = norm(cross(d, ref)).map((c) => (c * largura) / 2);
  const v = norm(cross(d, u)).map((c) => (c * largura) / 2);
  const canto = (p, su, sv) => [0, 1, 2].map((j) => p[j] + su * u[j] + sv * v[j]);
  const sinais = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  const a = sinais.map(([su, sv]) => canto(p0, su, sv));
  const b = sinais.map(([su, sv]) => canto(p1, su, sv));
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    quad(m, a[i], a[j], b[j], b[i], true);
  }
  quad(m, a[0], a[1], a[2], a[3], true);
  quad(m, b[0], b[1], b[2], b[3], true);
}

function tenda(lado) {
  const { alturaPe, alturaTopo, tubo, tuboMoldura, barraLona, beiralLona, maoFrancesa } = MEDIDAS;
  const h = lado / 2;
  const lona = novaMalha();
  const metal = novaMalha();
  const piso = novaMalha();

  // Centro dos pés, recuados meio tubo para dentro da área
  const c = h - tubo / 2;
  const pes = [
    [-c, c],
    [c, c],
    [c, -c],
    [-c, -c],
  ];
  const yMoldura = alturaPe + tuboMoldura / 2;

  // Pés
  const r = tubo / 2;
  for (const [x, z] of pes) caixa(metal, [x - r, 0, z - r], [x + r, alturaPe + tuboMoldura, z + r]);

  // Moldura no alto, ligando os pés
  for (let i = 0; i < 4; i++) {
    const [x0, z0] = pes[i];
    const [x1, z1] = pes[(i + 1) % 4];
    tuboEntre(metal, [x0, yMoldura, z0], [x1, yMoldura, z1], tuboMoldura);
  }

  // Mãos-francesas: de cada pé até a moldura, nos dois lados
  for (const [x, z] of pes) {
    const de = [x, alturaPe - maoFrancesa, z];
    tuboEntre(metal, de, [x - Math.sign(x) * maoFrancesa, yMoldura, z], tuboMoldura * 0.8);
    tuboEntre(metal, de, [x, yMoldura, z - Math.sign(z) * maoFrancesa], tuboMoldura * 0.8);
  }

  // Caibros sob a lona: dos cantos até o topo; nas tendas maiores, também do meio de cada lado
  const topoCaibro = [0, alturaTopo - 0.06, 0];
  const yCaibro = alturaPe + tuboMoldura;
  const bases = pes.map(([x, z]) => [x, yCaibro, z]);
  if (lado >= 4) bases.push([0, yCaibro, c], [c, yCaibro, 0], [0, yCaibro, -c], [-c, yCaibro, 0]);
  for (const b of bases) tuboEntre(metal, b, topoCaibro, tuboMoldura);

  // Lona: pirâmide apoiada sobre a moldura + barra reta em volta
  const e = h + beiralLona;
  const yBeiral = alturaPe + barraLona;
  const topo = [0, alturaTopo, 0];
  const beiral = [
    [-e, yBeiral, e],
    [e, yBeiral, e],
    [e, yBeiral, -e],
    [-e, yBeiral, -e],
  ];
  for (let i = 0; i < 4; i++) {
    const a = beiral[i];
    const b = beiral[(i + 1) % 4];
    tri(lona, a, b, topo, true);
    quad(lona, [a[0], alturaPe, a[2]], [b[0], alturaPe, b[2]], b, a, true);
  }

  // Área ocupada no chão (levemente acima para não "piscar" com o piso real)
  const y = 0.005;
  quad(piso, [-h, y, h], [h, y, h], [h, y, -h], [-h, y, -h]);

  return [
    { malha: lona, cor: LONA, nome: 'lona', rugosidade: 0.85, metal: 0, duplo: false },
    // Pouco metálico: com reflexo alto, o AR deixava a estrutura prateada em vez de grafite
    { malha: metal, cor: METAL, nome: 'estrutura', rugosidade: 0.6, metal: 0.15, duplo: false },
    { malha: piso, cor: PISO, nome: 'area', rugosidade: 1, metal: 0, duplo: true, transparente: true },
  ];
}

// --- GLB -----------------------------------------------------------------
function glb(partes, nome) {
  const buffers = [];
  let offset = 0;
  const bufferViews = [];
  const accessors = [];

  const addView = (arr, target) => {
    const buf = Buffer.from(arr.buffer);
    const padded = Buffer.concat([buf, Buffer.alloc((4 - (buf.length % 4)) % 4)]);
    bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: buf.length, target });
    buffers.push(padded);
    offset += padded.length;
    return bufferViews.length - 1;
  };

  const primitives = partes.map((p, material) => {
    const pos = new Float32Array(p.malha.pos);
    const nor = new Float32Array(p.malha.nor);
    const idx = new Uint32Array(p.malha.idx);
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < pos.length; i += 3)
      for (let j = 0; j < 3; j++) {
        min[j] = Math.min(min[j], pos[i + j]);
        max[j] = Math.max(max[j], pos[i + j]);
      }
    accessors.push({ bufferView: addView(pos, 34962), componentType: 5126, count: pos.length / 3, type: 'VEC3', min, max });
    const aPos = accessors.length - 1;
    accessors.push({ bufferView: addView(nor, 34962), componentType: 5126, count: nor.length / 3, type: 'VEC3' });
    const aNor = accessors.length - 1;
    accessors.push({ bufferView: addView(idx, 34963), componentType: 5125, count: idx.length, type: 'SCALAR' });
    const aIdx = accessors.length - 1;
    return { attributes: { POSITION: aPos, NORMAL: aNor }, indices: aIdx, material };
  });

  const json = {
    asset: { version: '2.0', generator: 'MS Tendas - gerar-tendas-3d' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, name: nome }],
    meshes: [{ name: nome, primitives }],
    materials: partes.map((p) => ({
      name: p.nome,
      doubleSided: p.duplo,
      ...(p.transparente ? { alphaMode: 'BLEND' } : {}),
      pbrMetallicRoughness: { baseColorFactor: p.cor, metallicFactor: p.metal, roughnessFactor: p.rugosidade },
    })),
    accessors,
    bufferViews,
    buffers: [{ byteLength: offset }],
  };

  let jsonBuf = Buffer.from(JSON.stringify(json));
  jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc((4 - (jsonBuf.length % 4)) % 4, 0x20)]);
  const bin = Buffer.concat(buffers);
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(12 + 8 + jsonBuf.length + 8 + bin.length, 8);
  const chunk = (type, data) => {
    const h = Buffer.alloc(8);
    h.writeUInt32LE(data.length, 0);
    h.writeUInt32LE(type, 4);
    return Buffer.concat([h, data]);
  };
  return Buffer.concat([header, chunk(0x4e4f534a, jsonBuf), chunk(0x004e4942, bin)]);
}

const outDir = path.resolve('public/models');
fs.mkdirSync(outDir, { recursive: true });
for (const lado of [3, 4, 5]) {
  const nome = `tenda-${lado}x${lado}`;
  const arquivo = path.join(outDir, `${nome}.glb`);
  fs.writeFileSync(arquivo, glb(tenda(lado), nome));
  console.log(`${arquivo} (${(fs.statSync(arquivo).size / 1024).toFixed(1)} KB)`);
}
