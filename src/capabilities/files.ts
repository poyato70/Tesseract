/** Leitura e escrita de pacotes em pasta ou ZIP (CLI e consumidor de referência). */
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync, lstatSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { LIMITS } from "./limits.js";
import type { PackageFiles } from "./package.js";
import { readZip, writeZip } from "./zip.js";

export function readPackage(path: string): PackageFiles {
  if (statSync(path).isFile()) return readZip(readFileSync(path));
  const files: PackageFiles = new Map();
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      const st = lstatSync(full);
      if (st.isSymbolicLink()) throw new Error(`Link simbólico não é aceito no pacote: ${name}`);
      if (st.isDirectory()) walk(full);
      else {
        if (files.size >= LIMITS.maxFiles) throw new Error(`Mais de ${LIMITS.maxFiles} arquivos.`);
        if (st.size > LIMITS.maxFileBytes) throw new Error(`Arquivo acima de 1 MiB: ${name}`);
        files.set(relative(path, full).split(sep).join("/"), readFileSync(full, "utf8"));
      }
    }
  };
  walk(path);
  return files;
}

export function writePackageDir(dir: string, files: PackageFiles) {
  for (const [rel, content] of files) {
    const full = join(dir, ...rel.split("/"));
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, content, "utf8");
  }
}

export function writePackageZip(file: string, files: PackageFiles, root?: string) {
  writeFileSync(file, writeZip(files, root));
}
