# ADR-003 — Evidência separada de aprovação

- **Estado:** Aceita.
- **Data:** 2026-12-09.

## Decisão

- Evidência é um registro **imutável** com: id, contrato (digest) a que se refere, ambiente (`synthetic`, `engineering`, `real-authorized`), origem (`fixture`, `live`), resultado, horário, expiração conforme política e resumo **sanitizado** (sem resposta bruta, header, token, caminho privado ou valor financeiro real).
- Disponibilidade, autenticação, teste, avaliação humana local, aprovação corporativa e ativação runtime são **estados distintos**. O sucesso de `tools/list` não é saúde integral; uma aprovação de chamada numa sessão não é homologação.
- Mudança do digest do contrato (schema drift ou nova versão) **invalida** a evidência aplicável. Comportamento pode mudar sem drift: isso é limitação documentada e exige revalidação periódica (expiração).
- Evidência sintética valida engenharia e **nunca** atende política que exija evidência real.
- Falha antiga nunca vira sucesso; a idade de cada evidência é exibida.
