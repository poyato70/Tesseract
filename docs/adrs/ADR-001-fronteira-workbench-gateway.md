# ADR-001 — Tesseract é workbench; publicação e execução corporativa ficam fora dele

- **Estado:** Aceita para o escopo local. A integração com o serviço corporativo segue pendente (DM-01, DM-06, DM-08).
- **Data:** 2026-12-09.

## Contexto

O Tesseract conecta-se a MCPs e APIs de nuvem para descobrir, inspecionar e testar capacidades. Existe pressão para que ele também sirva capacidades a outros consumidores. Isso o tornaria um gateway produtivo sem sustentação, auditoria e escala adequadas, e criaria dependência operacional de uma ferramenta de engenharia.

## Decisão

1. O Tesseract é um **workbench restrito à equipe FinOps**: descobre, inspeciona, testa, compara, compõe e prepara **candidatos**.
2. A saída é um **pacote declarativo portável** (ADR-002). O pacote não ativa nada e não contém segredos.
3. Publicação, ativação, revogação produtiva e execução para consumidores pertencem ao **serviço MCP FinOps corporativo**, separado, via PR/CI/revisão humana.
4. O Tesseract **não** é proxy produtivo, gateway universal nem fallback operacional da plataforma de dados corporativa.
5. A rota MCP/API **não depende de LLM**. A rota de IA é opcional e autorizada separadamente (ADR-006).

## Consequências

- O repositório inclui um **consumidor de referência somente para testes** (`capabilities/reference-consumer/`), que prova que um pacote restringe `tools/list` e `tools/call` e que a revogação persiste. Ele não é implantável como produção e não é importado pela aplicação.
- Estados corporativos (aprovado, publicado, ativo) só existem no Tesseract como **referências a evidência externa verificável**. Nenhum campo editável na UI produz aprovação corporativa.
- O pacote precisa sobreviver ao Tesseract: validação e montagem funcionam por CLI, sem servidor, sem sessão e sem LLM.
