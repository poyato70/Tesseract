# Runbook — migração da 2.1 para a evolução 2.2 e rollback

A evolução 2.2 não muda a versão oficial do produto (manifesto continua 2.1.0-rc.1) nem o fluxo `install/start/status/stop/update/preflight`.

## O que muda nos dados locais

| Item | Antes | Depois | Migração |
|---|---|---|---|
| Preferência de paleta (`localStorage["tesseract-palette"]`, atributo `data-palette`) | Grafite ou Índigo | Removida; identidade única | Automática na primeira carga (`migrateLegacyPalette`). Só essa chave é apagada; outras preferências ficam |
| Rotas | `/integracoes/...`, `/finops/...`, `/ia/...`, `/operacao/...` | Áreas `/workspace`, `/engenharia`, `/investigacao`, `/conhecimento`, `/configuracoes` | Nenhuma: endereços antigos continuam válidos (`mapa-de-rotas.md`) |
| `governance.json` | — | Descobertas e candidatos | Novo arquivo; criado sob demanda |
| `investigations.json` | — | Investigações do Explorer | Novo arquivo |
| `allocation-decisions.json` | — | Decisões locais de alocação | Novo arquivo |
| Configuração, conexões, credenciais (DPAPI) | inalterados | inalterados | Nenhuma. Segredos nunca passam pelo Git |

Os arquivos novos ficam em `%LOCALAPPDATA%\Tesseract\` no Windows. A configuração existente continua em `%LOCALAPPDATA%\AzureCostLocal\config` (nome histórico, inalterado). ADR-005.

## Antes de atualizar

1. `.\stop.ps1`
2. Copie as pastas `%LOCALAPPDATA%\AzureCostLocal` e, se existir, `%LOCALAPPDATA%\Tesseract` para um backup datado (ex.: `...-backup-AAAAMMDD`). O cofre DPAPI só abre no mesmo usuário e máquina: o backup não deve sair da máquina.
3. Anote o commit atual: `git rev-parse HEAD`.

## Atualizar

```powershell
git fetch origin
git switch evolucao/workbench-2.2
.\update.ps1
.\preflight.ps1
.\start.ps1
```

Verificação: abrir `/`, conferir "Próximas ações"; abrir um endereço antigo salvo (ex.: `/finops/custos`) e confirmar que cai em `/investigacao/custos`.

## Rollback

1. `.\stop.ps1`
2. `git switch main` (ou o commit anotado) e `.\update.ps1`.
3. Os arquivos `governance.json`, `investigations.json` e `allocation-decisions.json` são ignorados pela versão anterior; podem ficar ou ser movidos para o backup.
4. A preferência de paleta apagada não volta sozinha: na 2.1 o padrão é Índigo; escolha de novo no seletor se preferir Grafite.
5. Se algo da configuração parecer diferente, restaure as pastas de backup (com o serviço parado).

## Teste da migração

Com dados sintéticos: `tests/web/evolucao-ux.test.ts` (paleta) e E2E `evolucao-22 #7` (carga com preferência Índigo salva → chave removida, fundo `#ECECEC`). A migração em máquina Windows com dados reais: NOT RUN neste ambiente.
