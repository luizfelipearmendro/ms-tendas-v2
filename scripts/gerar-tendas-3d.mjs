// Gera os modelos 3D (GLB) das tendas piramidais em tamanho real, para o "Ver no meu espaço" (AR).
// Uso: node scripts/gerar-tendas-3d.mjs  → public/models/tenda-3x3.glb, tenda-4x4.glb, tenda-5x5.glb
// Unidades em metros, eixo Y para cima, origem no centro do chão. Sem dependências.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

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

// Marcações de medida que aparecem na câmera
const COTA = {
  afastamento: 0.35, // distância da linha de cota até a borda da área
  linha: 0.035, // espessura das linhas no chão
  contorno: 0.05, // espessura do contorno da área
  alturaPlaca: 0.4, // altura das plaquinhas com a medida
};

// glTF guarda cor em espaço linear: converte do hex (sRGB) para não sair tudo mais claro
const linear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const cor = (hex, alfa = 1) => [1, 3, 5].map((i) => linear(parseInt(hex.slice(i, i + 2), 16) / 255)).concat(alfa);

const LONA = cor('#F4F4F0');
const METAL = cor('#3A3D42'); // grafite das fotos
const AZUL = '#1D4ED8'; // azul da marca
const AREA = cor(AZUL, 0.22);
const MARCACAO = cor(AZUL);

// --- malha ---------------------------------------------------------------
const novaMalha = () => ({ pos: [], nor: [], idx: [], uv: [] });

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

// Faixa reta no chão entre dois pontos (x, z)
function faixaChao(m, [x0, z0], [x1, z1], largura, y = 0.008) {
  const [dx, dz] = norm([x1 - x0, 0, z1 - z0]).filter((_, i) => i !== 1);
  const ox = (-dz * largura) / 2;
  const oz = (dx * largura) / 2;
  quad(m, [x0 - ox, y, z0 - oz], [x1 - ox, y, z1 - oz], [x1 + ox, y, z1 + oz], [x0 + ox, y, z0 + oz], true);
}

// Placa vertical com textura, legível dos dois lados (o verso tem a imagem espelhada de volta)
function placa(m, centro, largura, altura, normal) {
  const up = [0, 1, 0];
  const dir = cross(up, normal);
  const p = (sx, sy) => [0, 1, 2].map((i) => centro[i] + (sx * largura * dir[i]) / 2 + (sy * altura * up[i]) / 2);
  const face = (verts, uvs, n) => {
    const base = m.pos.length / 3;
    verts.forEach((v, i) => {
      m.pos.push(...v);
      m.nor.push(...n);
      m.uv.push(...uvs[i]);
    });
    m.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  const uvs = [
    [0, 1],
    [1, 1],
    [1, 0],
    [0, 0],
  ];
  face([p(-1, -1), p(1, -1), p(1, 1), p(-1, 1)], uvs, normal);
  face([p(1, -1), p(-1, -1), p(-1, 1), p(1, 1)], uvs, normal.map((x) => -x));
}

// --- texto: fonte em bitmap 5x7 + PNG ------------------------------------
const FONTE = {
  0: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  1: ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  2: ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
  3: ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  4: ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  5: ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  6: ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
  7: ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  8: ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  9: ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  ',': ['00000', '00000', '00000', '00000', '01100', '00100', '01000'],
  m: ['00000', '00000', '11010', '10101', '10101', '10101', '10101'],
  ' ': ['00', '00', '00', '00', '00', '00', '00'],
};

const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

function png(largura, altura, rgba) {
  const linhas = Buffer.alloc((largura * 4 + 1) * altura);
  for (let y = 0; y < altura; y++) rgba.copy(linhas, y * (largura * 4 + 1) + 1, y * largura * 4, (y + 1) * largura * 4);
  const bloco = (tipo, dados) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(dados.length);
    const td = Buffer.concat([Buffer.from(tipo), dados]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(td));
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(largura, 0);
  ihdr.writeUInt32BE(altura, 4);
  ihdr[8] = 8;
  ihdr[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    bloco('IHDR', ihdr),
    bloco('IDAT', zlib.deflateSync(linhas)),
    bloco('IEND', Buffer.alloc(0)),
  ]);
}

// Etiqueta "pílula" branca com borda e texto no azul da marca
function etiqueta(texto) {
  const s = 10; // pixels por célula da fonte
  const pad = 36;
  const glifos = [...texto].map((ch) => FONTE[ch]);
  const larguraTexto = glifos.reduce((t, g) => t + (g[0].length + 1) * s, -s);
  const altura = 7 * s + pad * 2 - 12;
  const largura = larguraTexto + pad * 2;
  const rgba = Buffer.alloc(largura * altura * 4);
  const [ar, ag, ab] = [1, 3, 5].map((i) => parseInt(AZUL.slice(i, i + 2), 16));
  const r = altura / 2;
  const borda = 5;
  for (let y = 0; y < altura; y++)
    for (let x = 0; x < largura; x++) {
      const cx = Math.min(Math.max(x + 0.5, r), largura - r);
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - r);
      if (d > r) continue;
      const i = (y * largura + x) * 4;
      const naBorda = d > r - borda;
      rgba[i] = naBorda ? ar : 255;
      rgba[i + 1] = naBorda ? ag : 255;
      rgba[i + 2] = naBorda ? ab : 255;
      rgba[i + 3] = 255;
    }
  let x0 = pad;
  const y0 = (altura - 7 * s) / 2;
  for (const g of glifos) {
    g.forEach((linha, gy) =>
      [...linha].forEach((bit, gx) => {
        if (bit !== '1') return;
        for (let y = 0; y < s; y++)
          for (let x = 0; x < s; x++) {
            const i = ((y0 + gy * s + y) * largura + x0 + gx * s + x) * 4;
            rgba[i] = ar;
            rgba[i + 1] = ag;
            rgba[i + 2] = ab;
          }
      })
    );
    x0 += (g[0].length + 1) * s;
  }
  return { png: png(largura, altura, rgba), proporcao: largura / altura };
}

// --- tenda ---------------------------------------------------------------
function tenda(lado) {
  const { alturaPe, alturaTopo, tubo, tuboMoldura, barraLona, beiralLona, maoFrancesa } = MEDIDAS;
  const h = lado / 2;
  const lona = novaMalha();
  const metal = novaMalha();
  const area = novaMalha();
  const marcacao = novaMalha();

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

  // Área ocupada no chão: preenchimento translúcido + contorno forte (mostra o que fica dentro)
  quad(area, [-h, 0.005, h], [h, 0.005, h], [h, 0.005, -h], [-h, 0.005, -h], true);
  const k = h - COTA.contorno / 2;
  const cantosArea = [
    [-k, k],
    [k, k],
    [k, -k],
    [-k, -k],
  ];
  for (let i = 0; i < 4; i++) faixaChao(marcacao, cantosArea[i], cantosArea[(i + 1) % 4], COTA.contorno);

  // Linhas de cota na frente (+z) e na lateral direita (+x), com traços nas pontas
  const d = h + COTA.afastamento;
  const t = 0.12;
  faixaChao(marcacao, [-h, d], [h, d], COTA.linha);
  faixaChao(marcacao, [-h, d - t], [-h, d + t], COTA.linha);
  faixaChao(marcacao, [h, d - t], [h, d + t], COTA.linha);
  faixaChao(marcacao, [d, h], [d, -h], COTA.linha);
  faixaChao(marcacao, [d - t, h], [d + t, h], COTA.linha);
  faixaChao(marcacao, [d - t, -h], [d + t, -h], COTA.linha);

  // Plaquinhas com as medidas
  const textoLado = `${lado} m`;
  const rotLado = etiqueta(textoLado);
  const rotAltura = etiqueta('2,50 m');
  const hp = COTA.alturaPlaca;
  const placaLado = novaMalha();
  const placaAltura = novaMalha();
  const yPlaca = 0.02 + hp / 2;
  placa(placaLado, [0, yPlaca, d + 0.02], hp * rotLado.proporcao, hp, [0, 0, 1]);
  placa(placaLado, [d + 0.02, yPlaca, 0], hp * rotLado.proporcao, hp, [1, 0, 0]);
  // Cota vertical do pé-direito ao lado do pé da frente-direita, com "2,50 m" no meio da altura
  const xv = h + 0.15;
  tuboEntre(marcacao, [xv, 0, h], [xv, alturaPe, h], COTA.linha * 0.8);
  tuboEntre(marcacao, [h + 0.04, alturaPe, h], [xv + 0.1, alturaPe, h], COTA.linha * 0.8);
  tuboEntre(marcacao, [h + 0.04, 0.01, h], [xv + 0.1, 0.01, h], COTA.linha * 0.8);
  const wAlt = hp * rotAltura.proporcao;
  placa(placaAltura, [xv + 0.04 + wAlt / 2, alturaPe / 2, h], wAlt, hp, [0, 0, 1]);

  return [
    { malha: lona, cor: LONA, nome: 'lona', rugosidade: 0.85, metal: 0 },
    { malha: metal, cor: METAL, nome: 'estrutura', rugosidade: 0.55, metal: 0.2 },
    { malha: area, cor: AREA, nome: 'area', transparente: true, unlit: true },
    { malha: marcacao, cor: MARCACAO, nome: 'marcacao', unlit: true },
    { malha: placaLado, nome: `medida-${lado}m`, textura: rotLado.png, unlit: true },
    { malha: placaAltura, nome: 'medida-altura', textura: rotAltura.png, unlit: true },
  ];
}

// --- GLB -----------------------------------------------------------------
function glb(partes, nome) {
  const buffers = [];
  let offset = 0;
  const bufferViews = [];
  const accessors = [];
  const images = [];

  const addView = (buf, target) => {
    const padded = Buffer.concat([buf, Buffer.alloc((4 - (buf.length % 4)) % 4)]);
    bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: buf.length, ...(target ? { target } : {}) });
    buffers.push(padded);
    offset += padded.length;
    return bufferViews.length - 1;
  };
  const addAccessor = (arr, target, extra) => {
    accessors.push({ bufferView: addView(Buffer.from(arr.buffer), target), ...extra });
    return accessors.length - 1;
  };

  const primitives = partes.map((p, material) => {
    const pos = new Float32Array(p.malha.pos);
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < pos.length; i += 3)
      for (let j = 0; j < 3; j++) {
        min[j] = Math.min(min[j], pos[i + j]);
        max[j] = Math.max(max[j], pos[i + j]);
      }
    const attributes = {
      POSITION: addAccessor(pos, 34962, { componentType: 5126, count: pos.length / 3, type: 'VEC3', min, max }),
      NORMAL: addAccessor(new Float32Array(p.malha.nor), 34962, { componentType: 5126, count: pos.length / 3, type: 'VEC3' }),
    };
    if (p.malha.uv.length)
      attributes.TEXCOORD_0 = addAccessor(new Float32Array(p.malha.uv), 34962, { componentType: 5126, count: pos.length / 3, type: 'VEC2' });
    const indices = addAccessor(new Uint32Array(p.malha.idx), 34963, { componentType: 5125, count: p.malha.idx.length, type: 'SCALAR' });
    if (p.textura) images.push({ bufferView: addView(p.textura), mimeType: 'image/png' });
    return { attributes, indices, material };
  });

  let img = 0;
  const materials = partes.map((p) => ({
    name: p.nome,
    ...(p.transparente ? { alphaMode: 'BLEND' } : {}),
    ...(p.textura ? { alphaMode: 'MASK', alphaCutoff: 0.5 } : {}),
    ...(p.unlit ? { extensions: { KHR_materials_unlit: {} } } : {}),
    pbrMetallicRoughness: {
      baseColorFactor: p.cor ?? [1, 1, 1, 1],
      metallicFactor: p.metal ?? 0,
      roughnessFactor: p.rugosidade ?? 1,
      ...(p.textura ? { baseColorTexture: { index: img++ } } : {}),
    },
  }));

  const json = {
    asset: { version: '2.0', generator: 'MS Tendas - gerar-tendas-3d' },
    extensionsUsed: ['KHR_materials_unlit'],
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, name: nome }],
    meshes: [{ name: nome, primitives }],
    materials,
    textures: images.map((_, i) => ({ source: i, sampler: 0 })),
    samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 33071, wrapT: 33071 }],
    images,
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
    const hd = Buffer.alloc(8);
    hd.writeUInt32LE(data.length, 0);
    hd.writeUInt32LE(type, 4);
    return Buffer.concat([hd, data]);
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
