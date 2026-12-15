# Arquitetura-alvo do Tesseract — documento v2.0

- **Versão do documento:** 2.0 (2026-12-09). Não é a versão do produto (manifesto 2.1.0-rc.1, inalterado).
- **Supersede:** definição arquitetural v1.1 (referência externa fornecida pelo solicitante, não versionada aqui por conter contexto corporativo). Os requisitos TESS-01..10 da v1.1 foram reconciliados na matriz `docs/specs/README.md`.
- **Nomes:** áreas e plataformas internas aparecem em termos genéricos; este repositório é público.

Legenda usada abaixo e nos diagramas: **Implementado** (código e teste neste repositório) · **Proposto** (desenho documentado, sem implementação corporativa) · **Pendente** (depende de decisão ou acesso externo, ver `docs/specs/pendencias-externas.md`).

## 1. Identidade

TESSERACT — FinOps Engineering & Research Workbench. Ferramenta da equipe FinOps para pesquisar, descobrir, comparar, testar e validar MCPs e outras integrações, e para investigações financeiras do dia a dia. Não é gateway produtivo, não é fonte autoritativa de dados e não atende a base corporativa ampla (ADR-001).

Princípios: *Disposable Workbench, Durable Knowledge*; repositório como centro e agnóstico de agente; independência de runtime; default deny, privilégio mínimo, separação de funções, promoção explícita, revogação emergencial; rota MCP/API sem LLM; IA opcional e autorizada à parte.

## 2. Diagramas (fontes Graphviz editáveis em `diagramas/`)

| Diagrama | Fonte | Render |
|---|---|---|
| Ecossistema e fronteiras | `diagramas/01-ecossistema.dot` | `01-ecossistema.svg` |
| Rotas MCP/API × IA | `diagramas/02-rotas-mcp-ia.dot` | `02-rotas-mcp-ia.svg` |
| Modelo de capacidades | `diagramas/03-modelo-capacidades.dot` | `03-modelo-capacidades.svg` |
| Esteira de promoção | `diagramas/04-promocao.dot` | `04-promocao.svg` |
| Navegação por intenção | `diagramas/05-navegacao.dot` | `05-navegacao.svg` |

Regenerar: `dot -Tsvg <arquivo>.dot -o <arquivo>.svg` (Graphviz).

## 3. Componentes

| Componente | Estado | Onde |
|---|---|---|
| Interface Next/React com 5 áreas, design system único, Ctrl+K | Implementado | `app/`, `src/web/` |
| Servidor local Fastify (sessão, CSRF/origem, loopback, SSRF, proxy/TLS, DPAPI) | Implementado (herdado) | `src/server/` |
| Conectores MCP (STDIO allowlist, HTTP) e gates de tool | Implementado (herdado) | `src/server/mcp/` |
| Adaptadores Azure (ARM, Cost Management, Budgets, Benefits, Forecast) | Implementado (herdado) | `src/server/azure/` e afins |
| Biblioteca de capacidades: schemas, digest, pacote, ZIP, CLI | Implementado | `src/capabilities/`, `capabilities/schemas/` |
| Serviço de governança (descoberta, candidatos, evidência, exportação) | Implementado | `src/server/governance/` |
| Consumidor de referência (somente teste) | Implementado | `capabilities/reference-consumer/` |
| FinOps Explorer (fonte sintética + Azure) | Implementado; fonte real não validada (EXPL-05 BLOCKED) | `src/server/explorer/`, `src/web/pages/Explorer.tsx` |
| Cost Allocation Advisor (biblioteca pura + CLI + UI) | Implementado | `src/allocation/`, `src/server/allocation/` |
| Fronteira de IA (`AiProvider`) | Implementado como fronteira; nenhum provedor | `src/server/ai/` |
| Loader do MCP FinOps | Proposto (SPEC-GOV §8) | — |
| PR/CI corporativo, revisão segregada, revogação corporativa | Pendente (DM-01, DM-06, DM-08) | — |
| Adaptador da plataforma de dados corporativa | Pendente (DM-04) | — |
| Rotas de IA corporativa (agente hospedado / agente customizado) | Pendente (IA-01) | — |

## 4. Fluxos

**Rota MCP/API (sem LLM).** Interface → servidor local → gate de tool (aprovação + `schemaHash` + leitura efetiva) → cliente MCP ou adaptador Azure. Autorização sempre no servidor.

**Rota IA (opcional).** Interface → servidor → `AiProvider`. Sem rota autorizada, o estado é "indisponível"; com rota declarada e sem contrato, "configuração pendente" com os requisitos listados. A IA não aprova, não autoriza e não escreve; saídas são dados não confiáveis (ADR-006).

**Promoção.** Descobrir → selecionar leituras → testar (evidência sanitizada) → decisão local → exportar pacote → validar/verificar sem Tesseract → (proposto/pendente) PR, revisão segregada, loader, revogação corporativa.

## 5. Dados e persistência

Arquivos JSON locais por usuário (ADR-005): configuração existente, `governance.json`, `investigations.json`, `allocation-decisions.json`. Segredos só no cofre DPAPI. Git guarda contratos, schemas, exemplos sintéticos e evidências sanitizadas; nunca segredos nem dados financeiros reais. Nenhum SSOT concorrente: fontes autoritativas continuam nas plataformas de origem.

## 6. Decisões

ADR-001 fronteira workbench/gateway · ADR-002 pacote portável v0.1 · ADR-003 evidência separada de aprovação · ADR-004 identidade visual única · ADR-005 persistência local · ADR-006 fronteira de IA.

## 7. Diferenças em relação à v1.1

1. **Homologação.** A v1.1 resumia o papel como "o Tesseract descobre, testa e homologa". A v2 restringe: o Tesseract registra **avaliação local** e prepara candidatos; homologação é corporativa (PR, CI, revisão segregada), por evidência externa (ADR-001, ADR-003). A fronteira de publicação da v1.1 (sem publicação produtiva automática) é mantida.
2. **Agente FinOps.** A v1.1 propunha o agente como módulo lógico do Tesseract com inferência corporativa. A v2 mantém a proposta, mas atrás da fronteira `AiProvider`, em "indisponível/configuração pendente" até IA-01; nenhuma jornada depende dele (ADR-006).
3. **Manifesto.** A v1.1 trazia um manifesto ilustrativo e deixava schema, validador e pipeline pendentes. A v2 entrega schema v0.1, digest canônico, validador/CLI independente e consumidor de referência; o formato segue provisório até DM-06 (ADR-002).
4. **Visual.** A preferência anterior do usuário (paleta Índigo escura) diverge da identidade única clara pedida pela gestão; prevaleceu o pedido da gestão (ADR-004).

## 8. Próximos incrementos (após as Discovery Missions)

1. Confirmar DM-06 e adaptar o pacote ao formato corporativo; escrever conformidade do loader real.
2. Validar EXPL-05 numa subscription de engenharia autorizada.
3. Migrar `ErrorRecovery` para as páginas de consulta legadas (UX-09 parcial) e revisar UX-07/UX-16.
4. Regras `forced-colors` e verificação com leitor de tela.
5. Adaptador da plataforma de dados corporativa, quando DM-04 for resolvida.
