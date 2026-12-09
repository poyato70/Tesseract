# Runbook — validação do FinOps Explorer com fonte Azure real (EXPL-05)

Estado: **BLOQUEADO** no ambiente desta evolução (sem credencial autorizada). Este procedimento é para quem tem acesso autorizado a uma subscription de engenharia. Somente leitura; nenhuma escrita é feita.

## Pré-requisitos

- Tesseract iniciado no Windows, `preflight.ps1` verde.
- Identidade com leitura (Reader + Cost Management Reader) numa subscription **de engenharia**, autorizada para teste.
- Não usar subscription produtiva sem autorização específica.

## Passos

1. Configurações → Credenciais → Entrar com Microsoft.
2. Investigação → FinOps Explorer → aba **Azure (sua sessão)**.
3. Expandir a subscription e um resource group. Esperado: nós vêm do inventário ARM, sem rótulo "sintético".
4. Selecionar o resource group. Conferir no painel:
   - **Realizado** com moeda e período; ou "sem dado" com motivo, nunca 0.
   - **Orçamentos** listados por escopo, sem soma entre escopos.
   - **Tags obrigatórias**: faltantes listadas.
5. Simular falha parcial: revogar temporariamente só a role de Cost Management (ou usar escopo sem custo). Esperado: orçamento/inventário continuam; o overlay de custo mostra erro próprio.
6. Abrir uma investigação, registrar uma evidência e exportar em Markdown. Conferir que o arquivo não contém token, header ou caminho local.

## Registro

Anotar no relatório: data, subscription (apelido, não o id), roles, resultado de cada passo (PASS/FAIL) e capturas sanitizadas em `test-results/`. Só então EXPL-05 pode passar de BLOCKED para PASS.
