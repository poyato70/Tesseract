# Decisões de arquitetura (ADRs)

Formato curto: contexto, decisão, consequências e estado. Uma ADR só muda de estado com evidência; decisões que dependem de áreas externas ficam como **Proposta** e apontam para o registro de pendências (`docs/specs/pendencias-externas.md`).

| ADR | Título | Estado |
|---|---|---|
| [ADR-001](ADR-001-fronteira-workbench-gateway.md) | Tesseract é workbench; publicação e execução corporativa ficam fora dele | Aceita (escopo local) |
| [ADR-002](ADR-002-contratos-portaveis.md) | Pacote de capacidade portável v0.1 (JSON Schema + digest determinístico) | Aceita (formato provisório) |
| [ADR-003](ADR-003-modelo-de-evidencias.md) | Evidência separada de aprovação; sintética nunca aprova produção | Aceita |
| [ADR-004](ADR-004-design-system-unico.md) | Identidade visual única neumórfica clara; fim do seletor de paleta | Aceita |
| [ADR-005](ADR-005-persistencia-local.md) | Persistência local em arquivos JSON no diretório de dados; sem banco novo | Aceita |
| [ADR-006](ADR-006-fronteira-ia.md) | IA opcional atrás de uma fronteira de provedor; rota MCP/API não depende de LLM | Aceita (provedor corporativo pendente) |
| [ADR-007](ADR-007-visual-first.md) | Visual First: paleta marfim/menta, vermelho só semântico, navegação por jornada, Mapa como entrada | Proposta (validação do PO) |

A definição arquitetural anterior (v1.1, externa ao repositório) é **referência supersedida** pela arquitetura-alvo v2.0 em `docs/arquitetura/arquitetura-alvo-v2.md`. A versão do documento não é a versão do produto.
