/**
 * Sobre o Tesseract (SPEC-UX §9). Nível 0: identidade e versão; detalhes técnicos
 * e licenças sob demanda. Valores vêm de /api/about (runtime); ausência é explícita.
 */
import { useEffect, useState } from "react";

type About = {
  product: { name: string; definition: string; version: string; build: string; commit: string };
  runtime: { node: string; npm: string; os: string; arch: string; environment: string };
  packages: { group: string; name: string; version: string; license: string }[];
  persistence: string;
};

export function environmentText(a: About) {
  return [
    `${a.product.name} ${a.product.version} (build ${a.product.build}, commit ${a.product.commit})`,
    `Ambiente: ${a.runtime.environment} · ${a.runtime.os} ${a.runtime.arch}`,
    `Node.js ${a.runtime.node} · npm ${a.runtime.npm}`,
    ...a.packages.map((p) => `${p.name} ${p.version}`),
  ].join("\n");
}

export function About({ onEasterEgg }: { onEasterEgg: () => void }) {
  const [data, setData] = useState<About>();
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");
  useEffect(() => {
    fetch("/api/about", { credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then(setData)
      .catch(() => setError("Não foi possível ler as informações do ambiente."));
  }, []);
  return (
    <div className="about-page">
      <div className="about-id">
        <img className="tess-raster" src="/tess/tess-idle.png" alt="Tess, mascote do Tesseract" width={96} height={96} />
        <div>
          <h2>Tesseract</h2>
          <p>{data?.product.definition || "FinOps Engineering & Research Workbench."}</p>
        </div>
      </div>
      {error && <p role="alert">{error}</p>}
      {data && (
        <>
          <table className="about-table">
            <tbody>
              <tr><th scope="row">Versão</th><td className="mono">{data.product.version}</td></tr>
              <tr><th scope="row">Build</th><td className="mono">{data.product.build}</td></tr>
              <tr><th scope="row">Commit</th><td className="mono">{data.product.commit}</td></tr>
              <tr><th scope="row">Ambiente</th><td>{data.runtime.environment} · {data.runtime.os} · {data.runtime.arch}</td></tr>
            </tbody>
          </table>
          <details>
            <summary>Informações técnicas</summary>
            <table className="about-table">
              <tbody>
                <tr><th scope="row">Node.js em execução</th><td className="mono">{data.runtime.node}</td></tr>
                <tr><th scope="row">npm</th><td className="mono">{data.runtime.npm}</td></tr>
                <tr><th scope="row">Persistência</th><td>{data.persistence}</td></tr>
                {data.packages.map((p) => (
                  <tr key={p.name}><th scope="row">{p.group}</th><td className="mono">{p.name} {p.version}</td></tr>
                ))}
              </tbody>
            </table>
            <small>Versões lidas dos pacotes instalados.</small>
          </details>
          <details>
            <summary>Licenças e atribuições</summary>
            <table className="about-table">
              <tbody>
                {data.packages.map((p) => (
                  <tr key={p.name}><th scope="row" className="mono">{p.name}</th><td>{p.license}</td></tr>
                ))}
              </tbody>
            </table>
            <small>Inventário parcial (bibliotecas principais). O inventário completo será gerado no build.</small>
          </details>
          <p className="about-actions">
            <button
              type="button"
              className="ds-btn"
              onClick={() =>
                navigator.clipboard
                  ?.writeText(environmentText(data))
                  .then(() => setCopied("Copiado. O texto não contém segredos, tokens nem identificadores de tenant."))
                  .catch(() => setCopied("A área de transferência não está disponível."))
              }
            >
              Copiar informações do ambiente
            </button>
            <button type="button" className="if-link" onClick={onEasterEgg}>
              Viemos em paz
            </button>
          </p>
          <p role="status">{copied}</p>
        </>
      )}
    </div>
  );
}
