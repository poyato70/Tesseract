# Fixture de governança (sintética)

Pacote de capacidade `example.gov-fixture` — formato 0.1.0 (provisório).

**Este pacote é um candidato.** Não equivale a aprovação corporativa, não ativa produção e não contém credenciais.
Valide antes de qualquer uso:

```
npm run capability -- validate <pasta-ou-zip>
npm run capability -- verify <pasta-ou-zip> --policy <politica-de-admissao.json>
```

## Tools expostas (allowlist)

| Nome exposto | Tool de origem | Operação | Contrato |
|---|---|---|---|
| `finops_get_budget` | `fixture_get_budget` | read | `sha256:45e1542cc836…` |
| `finops_list_costs` | `fixture_list_costs` | read | `sha256:0cd799bcbf2f…` |

Toda tool não listada acima está fora da allowlist e deve ser negada pelo consumidor, inclusive em chamada direta.

Referências lógicas (sem valores sensíveis): endpoint `gov-fixture`, identidade `none`.

Decisão: accepted-locally (escopo local).

## Limitações

- Evidência sintética: valida engenharia, não aprova produção.
