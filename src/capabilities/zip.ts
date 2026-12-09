/**
 * ZIP mínimo (método STORE, sem compressão) para exportar e importar pacotes sem
 * dependência nova. Leitura recusa ZIP traversal, entradas comprimidas, arquivos
 * acima dos limites e nomes duplicados.
 */
import { LIMITS, safeRelativePath } from "./limits.js";
import type { PackageFiles } from "./package.js";

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

export function crc32(bytes: Uint8Array) {
  let c = 0xffffffff;
  for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

// data fixa (1980-01-01) para ZIP determinístico
const DOS_TIME = 0;
const DOS_DATE = (0 << 9) | (1 << 5) | 1;

export function writeZip(files: PackageFiles, root = ""): Buffer {
  const local: Buffer[] = [];
  const central: Buffer[] = [];
  let offset = 0;
  for (const [path, content] of [...files.entries()].sort(([a], [b]) => (a < b ? -1 : 1))) {
    const name = Buffer.from(root ? `${root}/${path}` : path, "utf8");
    const data = Buffer.from(content, "utf8");
    const crc = crc32(data);
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0);
    lh.writeUInt16LE(20, 4);
    lh.writeUInt16LE(0x0800, 6); // UTF-8
    lh.writeUInt16LE(0, 8); // store
    lh.writeUInt16LE(DOS_TIME, 10);
    lh.writeUInt16LE(DOS_DATE, 12);
    lh.writeUInt32LE(crc, 14);
    lh.writeUInt32LE(data.length, 18);
    lh.writeUInt32LE(data.length, 22);
    lh.writeUInt16LE(name.length, 26);
    lh.writeUInt16LE(0, 28);
    local.push(lh, name, data);
    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0);
    ch.writeUInt16LE(20, 4);
    ch.writeUInt16LE(20, 6);
    ch.writeUInt16LE(0x0800, 8);
    ch.writeUInt16LE(0, 10);
    ch.writeUInt16LE(DOS_TIME, 12);
    ch.writeUInt16LE(DOS_DATE, 14);
    ch.writeUInt32LE(crc, 16);
    ch.writeUInt32LE(data.length, 20);
    ch.writeUInt32LE(data.length, 24);
    ch.writeUInt16LE(name.length, 28);
    ch.writeUInt32LE(offset, 42);
    central.push(ch, name);
    offset += 30 + name.length + data.length;
  }
  const cd = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.size, 8);
  end.writeUInt16LE(files.size, 10);
  end.writeUInt32LE(cd.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...local, cd, end]);
}

/** Lê um ZIP STORE produzido por `writeZip` (ou equivalente). Remove a pasta raiz comum. */
export function readZip(buf: Buffer): PackageFiles {
  if (buf.length > LIMITS.maxPackageBytes + 64 * 1024) throw new Error("ZIP acima do limite de tamanho.");
  const eocd = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (eocd < 0) throw new Error("ZIP inválido (fim do diretório central não encontrado).");
  const count = buf.readUInt16LE(eocd + 10);
  if (count > LIMITS.maxFiles) throw new Error(`ZIP com mais de ${LIMITS.maxFiles} entradas.`);
  let p = buf.readUInt32LE(eocd + 16);
  const entries: [string, string][] = [];
  for (let i = 0; i < count; i++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error("Diretório central corrompido.");
    const method = buf.readUInt16LE(p + 10);
    const size = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const localOff = buf.readUInt32LE(p + 42);
    const name = buf.toString("utf8", p + 46, p + 46 + nameLen);
    p += 46 + nameLen + extraLen + commentLen;
    if (name.endsWith("/")) continue;
    if (method !== 0) throw new Error(`Entrada comprimida não suportada: ${name}. Exporte sem compressão ou use a pasta.`);
    if (size > LIMITS.maxFileBytes) throw new Error(`Entrada acima de 1 MiB: ${name}.`);
    const lNameLen = buf.readUInt16LE(localOff + 26);
    const lExtra = buf.readUInt16LE(localOff + 28);
    const start = localOff + 30 + lNameLen + lExtra;
    const data = buf.subarray(start, start + size);
    if (crc32(data) !== buf.readUInt32LE(localOff + 14)) throw new Error(`CRC divergente em ${name}.`);
    entries.push([name, data.toString("utf8")]);
  }
  // ZIP exportado com pasta raiz (ex.: finops.azure-advisor/manifest.json): remove a raiz.
  const first = new Set(entries.map(([n]) => n.split("/")[0]));
  const prefix = !entries.some(([n]) => n === "manifest.json") && first.size === 1 && entries.every(([n]) => n.includes("/")) ? [...first][0] + "/" : "";
  const files: PackageFiles = new Map();
  for (const [name, content] of entries) {
    const rel = prefix && name.startsWith(prefix) ? name.slice(prefix.length) : name;
    if (!safeRelativePath(rel)) throw new Error(`Caminho não permitido no ZIP: ${name}`);
    if (files.has(rel)) throw new Error(`Entrada duplicada no ZIP: ${name}`);
    files.set(rel, content);
  }
  return files;
}
