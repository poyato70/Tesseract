# Consumidor de referência — somente teste

> **Não é gateway de produção.** Este diretório prova, em ambiente de teste, que um pacote de capacidade v0.1 é suficiente para um runtime consumidor restringir o que expõe. Ele não é importado pela aplicação Tesseract, não deve ser implantado e não revoga acesso direto ao provedor nem desfaz efeitos de chamadas anteriores.

## O que ele demonstra

| Critério | Comportamento |
|---|---|
| Admissão | Recusa iniciar se o pacote falhar em estrutura, integridade, segurança ou na política de admissão do runtime (`verifyAdmission`). |
| Allowlist | `tools/list` só mostra as tools do manifesto; `tools/call` nega qualquer outro nome, inclusive o nome original da tool no servidor de origem. |
| Argumentos | Valida os argumentos contra o `inputSchema` original do contrato antes de chamar o servidor de origem. |
| Drift | Compara o schema anunciado agora pelo servidor de origem com o contrato. Se divergir, a tool fica bloqueada e um evento `schema-drift` é registrado. |
| Revogação | `revocations.json` no diretório de estado do runtime; lido a cada requisição, sem reiniciar nem recompilar. Reiniciar não reativa. Reativar é um comando explícito. |
| Limites | Taxa por minuto e timeout definidos na política do pacote; falha do servidor de origem não é repetida. |
| Eventos | `events.jsonl` com admissão negada, chamadas, negações, drift, revogação e reativação. |

A confiança vem do runtime: a política de admissão e o comando do servidor de origem são configuração do consumidor. O pacote nunca define para onde as chamadas vão.

## Uso

```bash
# 1. validar o pacote (Tesseract desligado)
npm run capability -- validate ./meu-pacote

# 2. servir por stdio, apontando para o servidor de origem de teste
npm run reference-consumer -- serve --package ./meu-pacote --policy ./admissao.json --state ./estado \
  -- npx tsx tests/fixtures/gov-three-tools-server.ts

# 3. revogar e reativar (efeito na próxima requisição)
npm run reference-consumer -- revoke --state ./estado finops_list_costs --reason "incidente 42"
npm run reference-consumer -- reactivate --state ./estado finops_list_costs --reason "revalidado"
npm run reference-consumer -- status --state ./estado
```

Em produção, a revogação deve usar um controle autorizado independente do Tesseract, com auditoria e reconciliação Git, segregação de funções, prazo de propagação e tratamento de chamadas em andamento (pendência DM-08).

Testes: `tests/capabilities/governance.test.ts` (GOV-01..08).
