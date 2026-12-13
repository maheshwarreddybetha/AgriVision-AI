// Minimal QR generator (byte mode, ECC M, versions 1-10) -> module matrix for
// an inline SVG. Self-contained (no qrcode dependency), offline-friendly.
const GF_EXP = new Array(512).fill(0);
const GF_LOG = new Array(256).fill(0);
for (let i = 0, x = 1; i < 255; i++) {
  GF_EXP[i] = x; GF_LOG[x] = i;
  x <<= 1; if (x & 0x100) x ^= 0x11d;
}
for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
const gfMul = (a: number, b: number) => (a && b ? GF_EXP[GF_LOG[a] + GF_LOG[b]] : 0);

function rsGenerator(degree: number): number[] {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const a = GF_EXP[i];
    const next = new Array(poly.length + 1).fill(0);
    next[0] = poly[0];
    for (let j = 1; j < poly.length; j++) next[j] = poly[j] ^ gfMul(a, poly[j - 1]);
    next[poly.length] = gfMul(a, poly[poly.length - 1]);
    poly = next;
  }
  return poly;
}
function rsRemainder(data: number[], gen: number[]): number[] {
  const degree = gen.length - 1;
  const work = [...data, ...new Array(degree).fill(0)];
  for (let i = 0; i < data.length; i++) {
    const coef = work[i];
    if (coef) for (let j = 0; j < gen.length; j++) work[i + j] ^= gfMul(gen[j], coef);
  }
  return work.slice(data.length);
}
// ECC-M per version: [eccPerBlock, group1Blocks, group1Data, group2Blocks, group2Data]
const ECC_M: Record<number, number[]> = {
  1: [10, 1, 16, 0, 0], 2: [16, 1, 28, 0, 0], 3: [26, 1, 44, 0, 0],
  4: [18, 2, 32, 0, 0], 5: [24, 2, 43, 0, 0], 6: [16, 4, 27, 0, 0],
  7: [18, 4, 31, 0, 0], 8: [22, 2, 38, 2, 39], 9: [22, 3, 36, 2, 37], 10: [26, 2, 43, 2, 44],
};
const ALIGN: Record<number, number[]> = {
  1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30],
  6: [6, 34], 7: [6, 22, 38], 8: [6, 24, 42], 9: [6, 26, 46], 10: [6, 28, 50],
};

export interface QrMatrix { size: number; modules: boolean[][] }
const pushBits = (arr: number[], value: number, len: number) => {
  for (let i = len - 1; i >= 0; i--) arr.push((value >>> i) & 1);
};

export function buildQrMatrix(text: string): QrMatrix {
  const bytes = Array.from(new TextEncoder().encode(text));
  let version = 0;
  for (let v = 1; v <= 10; v++) {
    const [, b1, d1, b2, d2] = ECC_M[v];
    if (4 + (v <= 9 ? 8 : 16) + bytes.length * 8 <= (b1 * d1 + b2 * d2) * 8) { version = v; break; }
  }
  if (!version) throw new Error("QR payload too long");
  const [eccPerBlock, block1Count, block1Data, block2Count, block2Data] = ECC_M[version];
  const totalData = block1Count * block1Data + block2Count * block2Data;
  const bits: number[] = [];
  pushBits(bits, 0b0100, 4);
  pushBits(bits, bytes.length, version <= 9 ? 8 : 16);
  bytes.forEach((b) => pushBits(bits, b, 8));
  const capacity = totalData * 8;
  pushBits(bits, 0, Math.min(4, capacity - bits.length));
  while (bits.length % 8) bits.push(0);
  for (let pad = 0xec; bits.length < capacity; pad ^= 0xec ^ 0x11) pushBits(bits, pad, 8);
  const dataBytes: number[] = [];
  for (let i = 0; i < bits.length; i += 8)
    dataBytes.push(bits.slice(i, i + 8).reduce((acc, b) => (acc << 1) | b, 0));
  const gen = rsGenerator(eccPerBlock);
  const blocks: { data: number[]; ecc: number[] }[] = [];
  let offset = 0;
  const takeBlock = (n: number) => {
    const d = dataBytes.slice(offset, offset + n); offset += n;
    blocks.push({ data: d, ecc: rsRemainder(d, gen) });
  };
  for (let i = 0; i < block1Count; i++) takeBlock(block1Data);
  for (let i = 0; i < block2Count; i++) takeBlock(block2Data);
  const finalBits: number[] = [];
  const maxData = Math.max(block1Data, block2Data);
  for (let i = 0; i < maxData; i++) blocks.forEach((b) => { if (i < b.data.length) pushBits(finalBits, b.data[i], 8); });
  for (let i = 0; i < eccPerBlock; i++) blocks.forEach((b) => pushBits(finalBits, b.ecc[i], 8));
  const size = version * 4 + 17;
  const modules: boolean[][] = Array.from({ length: size }, () => new Array(size).fill(false));
  const reserved: boolean[][] = Array.from({ length: size }, () => new Array(size).fill(false));
  const set = (x: number, y: number, dark: boolean) => {
    if (x >= 0 && y >= 0 && x < size && y < size) { modules[y][x] = dark; reserved[y][x] = true; }
  };
  const finder = (cx: number, cy: number) => {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const dist = Math.max(Math.abs(dx), Math.abs(dy));
      set(cx + dx, cy + dy, dist !== 2 && dist !== 4);
    }
  };
  finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
  for (let i = 0; i < size; i++) {
    if (!reserved[6][i]) set(i, 6, i % 2 === 0);
    if (!reserved[i][6]) set(6, i, i % 2 === 0);
  }
  const align = ALIGN[version];
  for (const ay of align) for (const ax of align) {
    const corner = (ax === align[0] && ay === align[0])
      || (ax === align[0] && ay === align[align.length - 1])
      || (ax === align[align.length - 1] && ay === align[0]);
    if (corner) continue;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++)
      set(ax + dx, ay + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }
  // Format info: ECC level M (00) + mask 0, BCH(15,5) masked with 0x5412.
  let fmt = 0b00 << 3;
  let rem = fmt;
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  fmt = ((0b00 << 3) << 10 | rem) ^ 0x5412;
  const fb = (i: number) => ((fmt >>> i) & 1) !== 0;
  for (let i = 0; i <= 5; i++) set(8, i, fb(i));
  set(8, 7, fb(6)); set(8, 8, fb(7)); set(7, 8, fb(8));
  for (let i = 9; i < 15; i++) set(14 - i, 8, fb(i));
  for (let i = 0; i < 8; i++) set(size - 1 - i, 8, fb(i));
  for (let i = 8; i < 15; i++) set(8, size - 15 + i, fb(i));
  set(8, size - 8, true);
  // Place data bits (mask 0: flip when (x+y) even).
  let bitIndex = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) {
      for (let j = 0; j < 2; j++) {
        const x = right - j;
        const upward = ((right + 1) & 2) === 0;
        const y = upward ? size - 1 - vert : vert;
        if (!reserved[y][x]) {
          let dark = bitIndex < finalBits.length ? finalBits[bitIndex++] === 1 : false;
          if ((x + y) % 2 === 0) dark = !dark;
          modules[y][x] = dark; reserved[y][x] = true;
        }
      }
    }
  }
  return { size, modules };
}

export function qrMatrixToSvgPath(matrix: QrMatrix, border = 4): string {
  const parts: string[] = [];
  for (let y = 0; y < matrix.size; y++)
    for (let x = 0; x < matrix.size; x++)
      if (matrix.modules[y][x]) parts.push(`M${x + border} ${y + border}h1v1h-1z`);
  return parts.join("");
}
export function qrSvgViewSize(matrix: QrMatrix, border = 4): number {
  return matrix.size + border * 2;
}
