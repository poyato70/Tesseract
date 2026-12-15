# Registro de pendências externas e decisões dependentes

Versão do registro: 1 (2026-12-09). Nomes de áreas e plataformas internas estão em termos genéricos: este repositório é público, e nenhuma informação corporativa interna foi copiada para ele.

Nenhuma pendência abaixo bloqueia o design system, o catálogo, as fixtures, a lógica pura de alocação, a exportação, a CLI, os testes locais ou a preparação de contratos. Integrações reais só são habilitadas com informação e autorização confirmadas; nenhuma lacuna foi preenchida com endpoint, nome de tool, política, credencial ou regra financeira fictícia apresentada como real.

| ID | Pergunta | Impacto se não resolvido | Estado | Evidência necessária | Owner (a confirmar) | Critério de desbloqueio |
|---|---|---|---|---|---|---|
| DM-01 | Como funcionam o GitHub corporativo, rulesets, PR, CI/runners, permissões, publicação e rollback do repositório do MCP FinOps? | Pacote fica em exportação local; transferência é manual | Aberta | Documento de rulesets e pipeline; permissão de escrita concedida | Plataforma de engenharia | Pipeline de validação do pacote executando `capability-verify` em runner corporativo |
| DM-02 | Quais proxy, mTLS, rotas de rede, runtimes e ambientes são permitidos para o workbench e para os MCPs? | Conexões reais ficam limitadas ao que o preflight já valida | Aberta | Política de rede e lista de runtimes aprovados | Infraestrutura e Segurança | Preflight verde no host corporativo com a rota documentada |
| DM-03 | Identidade delegada ou de serviço, escopos, isolamento e auditoria para cada rota | Autorização só local (sessão, CSRF, loopback); sem RBAC corporativo | Aberta | Modelo de identidade aprovado; registro de aplicação | Identidade e Segurança | Escopos por tool e por usuário verificáveis no servidor |
| DM-04 | Plataforma de dados corporativa: APIs/MCPs, fontes autoritativas, periodicidade, orçamento, centros de custo e regras | Explorer e Alocação operam com fixture sintética ou importação local; adaptador da plataforma desabilitado | Aberta | Contrato de API/MCP, catálogo de dados e regras oficiais de alocação | Plataforma de dados | Teste de integração autorizado em ambiente de engenharia |
| DM-05 | Agente analítico corporativo: interfaces, papéis, registro e consumo de MCPs e limites | Nenhuma integração; sem presumir que seja servidor MCP | Aberta | Documentação de interface e papel | Time do agente analítico | Contrato confirmado e caso de uso aprovado |
| DM-06 | MCP FinOps: stack, registro e execução de tools, compatibilidade com o contrato v0.1, controle de revogação e sustentação | Formato do pacote permanece provisório | Aberta | Especificação do loader do MCP FinOps | Responsáveis pelo MCP FinOps | Loader lê o pacote (proposta em `docs/specs/SPEC-GOV-capability-governance.md` §8) |
| DM-07 | Consumidores: canal, identidade, grupos, cache de descoberta e limites | Consumidor de referência só existe em teste | Aberta | Lista de consumidores e requisitos de canal | FinOps | Consumidor real definido |
| DM-08 | Continuidade: responsáveis, deploy, rollback, incidentes, autoridade de aprovação e revogação | Revogação só demonstrada no consumidor de teste | Aberta | Modelo operacional aprovado | FinOps e Operações | Runbook corporativo de revogação com prazo de propagação |
| IA-01 | Rota de IA: agente hospedado na plataforma corporativa de IA, agente customizado com inferência corporativa, ou serviço de modelos em nuvem; contrato, autorização, quota, cobrança, residência e classificação de dados, auditoria | Fronteira `AiProvider` fica em "configuração pendente"; chat pessoal existente continua opcional | Aberta | Contrato de API, catálogo de IA/aplicação, identidade técnica e do solicitante, autorização downstream | Plataforma de IA e Segurança | Provedor configurado e testado contra o contrato |

## Requisitos pendentes para habilitar IA corporativa

Contratos; registro no catálogo de IA, API e aplicação; identidade técnica; identidade do solicitante; autorização downstream; quota; cobrança; residência e classificação de dados; auditoria.
