# Runbook — esteira manual de capacidades (exportação → revisão → promoção → rollback)

Estado: **a integração com o repositório corporativo do MCP FinOps está pendente** (DM-01, DM-06). Este runbook descreve o caminho manual que funciona hoje, sem tokens, sem push automático e sem pipeline corporativo.

## 1. Gerar o candidato no Tesseract

1. Engenharia → Homologação → escolha a integração e as tools (somente leitura).
2. Registre ao menos um teste por tool. Evidências de fixture ficam marcadas como **sintéticas**.
3. Registre a decisão local (aceitar ou rejeitar, com justificativa).
4. Clique em **Exportar pacote (.zip)**. O ZIP não contém credenciais, headers, tokens, caminhos privados nem respostas brutas. O servidor recusa a exportação se encontrar algo assim.

## 2. Validar fora do Tesseract

Em qualquer máquina com Node.js e o checkout deste repositório, ou com o pacote `src/capabilities` copiado:

```bash
npm run capability -- validate pacote.zip
npm run capability -- verify pacote.zip --policy admissao.json
```

- `validate` verifica estrutura (JSON Schema), integridade (digests) e segurança.
- `verify` acrescenta a política de admissão do consumidor (idade e tipo de evidência, integrações permitidas).
- O digest prova integridade. Ele **não** é assinatura nem aprovação corporativa.

## 3. Montagem manual por outro analista

1. Crie a pasta com `manifest.json`, `contracts/<nome>.json`, `policies/read-only.json` e, se houver, `evidence/*.json` e `tests/*.json`. Use `capabilities/examples/pacote-fixture/` como modelo (regerável com `npx tsx capabilities/examples/build-example.ts`) e as políticas de exemplo `capabilities/examples/politica-admissao-*.json`.
2. Rode `npm run capability -- assemble <pasta>` para calcular os `contractDigest`.
3. Rode `validate` e `verify`.
4. `npm run capability -- zip <pasta> <saida.zip>` gera um ZIP determinístico.

## 4. Revisão e promoção (corporativo — pendente)

Proposta, a confirmar em DM-01/DM-06:

1. Copiar a pasta do pacote para o repositório do MCP FinOps em `capabilities/<integrationId>/`.
2. Abrir PR. A CI roda `capability verify` com a política oficial, que exige evidência real (`requireRealEvidence: true`).
3. Revisão humana por pessoa diferente de quem gerou o candidato (segregação de funções).
4. Após o merge, o loader do MCP FinOps lê o manifesto e ativa a allowlist (interface proposta em `docs/specs/SPEC-GOV-capability-governance.md` §8).

## 5. Rollback

- **Candidato local:** reexporte a versão anterior (os pacotes são determinísticos) ou remova a pasta do pacote.
- **Corporativo (pendente):** revert do PR; o loader volta à versão anterior. Chamadas em andamento e efeitos já produzidos não são desfeitos.

## 6. Revogação emergencial

Demonstração completa (consumo, revogação, reinício, reativação) com o Tesseract desligado: `docs/runbooks/continuidade-sem-tesseract.md`.


- **Teste:** `npm run reference-consumer -- revoke --state <estado> <tool|integração> --reason "<motivo>"`. O efeito vale na próxima requisição; reinício não reativa; reativação é explícita.
- **Produção (pendente, DM-08):** controle autorizado independente do Tesseract, com auditoria, prazo de propagação e reconciliação com o Git. O Tesseract não revoga acesso direto ao provedor.
