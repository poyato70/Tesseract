/**
 * Ambiente SINTÉTICO do FinOps Explorer (modo demonstração explícito).
 * Nomes, ids, valores, orçamentos e eventos são fictícios e determinísticos.
 * Nunca é usado como fallback quando uma fonte real falha.
 */
export const SYNTHETIC_TENANT = "00000000-0000-4000-8000-0000000000aa";
const SUB_A = "11111111-1111-4111-8111-111111111111";
const SUB_B = "22222222-2222-4222-8222-222222222222";

type Res = { name: string; type: string; location: string; tags: Record<string, string>; actual?: string; events?: { at: string; kind: any; title: string; detail?: string }[] };
type Rg = { name: string; tags: Record<string, string>; actual?: string; forecast?: string; budget?: { name: string; amount: string; spent?: string }; resources: Res[]; events?: Res["events"] };
type Sub = { id: string; name: string; budget?: { name: string; amount: string; spent?: string }; actual: string; forecast?: string; groups: Rg[] };

export const SYNTHETIC_PERIOD = { from: "2026-11-01", toExclusive: "2026-12-01" };
export const SYNTHETIC_REQUIRED_TAGS = ["application", "environment", "owner"];

export const syntheticEstate: Sub[] = [
  {
    id: SUB_A,
    name: "sub-demo-aplicacoes (sintética)",
    budget: { name: "orcamento-sub-aplicacoes", amount: "50000.00", spent: "41250.30" },
    actual: "41250.30",
    forecast: "47900.00",
    groups: [
      {
        name: "rg-portal-demo",
        tags: { application: "portal-demo", environment: "prod", owner: "time-portal" },
        actual: "18320.10",
        forecast: "21800.00",
        budget: { name: "orcamento-portal", amount: "20000.00", spent: "18320.10" },
        events: [
          { at: "2026-11-18T14:02:00Z", kind: "deployment", title: "Implantação do pacote 4.2 (sintético)" },
          { at: "2026-11-19T03:15:00Z", kind: "cost-anomaly", title: "Custo diário 38% acima da média de 30 dias (sintético)", detail: "Detectado na fixture; não indica causa." },
        ],
        resources: [
          { name: "vm-portal-01", type: "Microsoft.Compute/virtualMachines", location: "brazilsouth", tags: { application: "portal-demo", environment: "prod", owner: "time-portal" }, actual: "6120.40" },
          { name: "vm-portal-02", type: "Microsoft.Compute/virtualMachines", location: "brazilsouth", tags: { application: "portal-demo", environment: "prod" }, actual: "6118.90", events: [{ at: "2026-11-18T14:20:00Z", kind: "change", title: "SKU alterado de D4s_v5 para D8s_v5 (sintético)" }] },
          { name: "sqldb-portal", type: "Microsoft.Sql/servers/databases", location: "brazilsouth", tags: { application: "portal-demo", environment: "prod", owner: "time-portal" }, actual: "4981.80" },
          { name: "st-portal-logs", type: "Microsoft.Storage/storageAccounts", location: "brazilsouth", tags: {} },
        ],
      },
      {
        name: "rg-dados-demo",
        tags: { application: "analytics-demo", environment: "prod" },
        actual: "22930.20",
        resources: [
          { name: "adx-analytics", type: "Microsoft.Kusto/clusters", location: "eastus2", tags: { application: "analytics-demo", environment: "prod" }, actual: "20110.00", events: [{ at: "2026-11-20T09:00:00Z", kind: "health", title: "Degradação de serviço na região (sintético)" }] },
          { name: "st-datalake", type: "Microsoft.Storage/storageAccounts", location: "eastus2", tags: { application: "analytics-demo" }, actual: "2820.20" },
        ],
      },
    ],
  },
  {
    id: SUB_B,
    name: "sub-demo-compartilhada (sintética)",
    actual: "8410.75",
    groups: [
      {
        name: "rg-rede-demo",
        tags: { application: "rede-compartilhada", environment: "prod", owner: "time-rede" },
        actual: "8410.75",
        resources: [
          { name: "fw-hub", type: "Microsoft.Network/azureFirewalls", location: "brazilsouth", tags: { application: "rede-compartilhada", environment: "prod", owner: "time-rede" }, actual: "7300.00" },
          { name: "vnet-hub", type: "Microsoft.Network/virtualNetworks", location: "brazilsouth", tags: { application: "rede-compartilhada" } },
        ],
      },
      { name: "rg-vazio-demo", tags: {}, resources: [] },
    ],
  },
];
