# Exemplos SINTÉTICOS do Advisor de alocação

Todos os valores, aplicações, centros de custo e regras deste diretório são **fictícios**. Eles servem para testar e demonstrar o motor; **não** são regras oficiais de nenhuma organização.

```bash
npm run allocation -- run --data examples/allocation/custos-sinteticos.csv --rules examples/allocation/regras-atuais.json
npm run allocation -- compare --data examples/allocation/custos-sinteticos.csv \
  --current examples/allocation/regras-atuais.json --proposed examples/allocation/regras-propostas.json
```
