---
id: 2026-09-11-005
data: 2026-09-11
titulo: "Etapa 7: comparação /dashboard vs. 'Frota' antigo — achado, sem código"
tipo: planejamento
autor: Marcelo Fernandes Garcia
vinculo: Servidor público — DTPAR/MGI
commits: []
---

## Contexto

Continuação do plano de 9 etapas de restabelecimento do Analisador de
Prescrição conforme o vídeo de referência. As Etapas 5 e 6 (mesmo dia)
já tinham religado todo o fluxo de análise no `/analisador`. A Etapa 7
pedia para comparar o `/dashboard` atual com o "Frota" demonstrado no
vídeo (`ProcessDashboard.tsx`) e decidir se falta algo relevante para
validação humana — sem reviver o antigo por padrão. Diferente das
etapas anteriores, esta é uma etapa de análise e decisão, não de
codificação.

## O que foi feito

- Localizado o uso de `ProcessDashboard` em `_legacy-siact/App.tsx`
  (linhas 25 e 780-787): recebia `processes: DashboardProcess[]`
  (populados em `localStorage`, chave `siact_dashboard_processes`, a
  cada análise concluída) e `onSelectProcess`, que reabria o processo
  na aba de Análise.
- Confirmado, via busca em todo o repositório e histórico de commits,
  que **`ProcessDashboard.tsx` nunca existiu de fato neste
  repositório** — mesmo caso do `AnalysisResultCard` encontrado na
  Etapa 5c. É uma referência a um arquivo perdido do app original
  antes da unificação, não um componente ativo em nenhum momento.
- Lido por completo o `/dashboard` atual
  (`client/src/pages/Dashboard.tsx`, 480 linhas) e seu router
  (`server/routers/dashboard.ts`): KPIs, alertas de prescrição,
  busca/filtro por status e período, tabela paginada, estatísticas por
  órgão — tudo autenticado e consultando `server/db/analyses.ts`
  (banco real).
- Buscado no repositório inteiro por chamadas a `createAnalysis`
  (`server/db/analyses.ts`, função que grava uma análise na tabela
  `analyses`) — **nenhuma chamada encontrada em lugar nenhum do
  código**.

## Decisões tomadas

- **`/dashboard` está estruturalmente mais completo que o "Frota" do
  vídeo, mas desconectado do Analisador**: como `createAnalysis` nunca
  é chamado por `analysis.extractFull`/`generateOpinion`/
  `classifyEvent` nem por nenhum outro ponto do código, nenhuma análise
  feita em `/analisador` é persistida — `/dashboard` sempre mostra
  "Nenhuma análise encontrada" na prática, apesar de toda a
  infraestrutura (KPIs, alertas, stats) estar pronta e funcional. O
  botão de ação (⋮) de cada linha da tabela também não tem `onClick`
  — não reabre o processo em lugar nenhum, diferente do
  `onSelectProcess` do Frota original.
- **Decisão do usuário (perguntado explicitamente via 3 opções — só
  documentar / implementar agora / só ligar o botão de ação)**: apenas
  documentar o achado, sem implementar a persistência agora. Não
  revivo o "Frota" antigo (seria um passo atrás — ele só usava
  `localStorage`, o atual usa banco de dados de verdade) nem tento
  recuperar um arquivo que nunca existiu de fato. Reabrir esse achado
  como prioridade só se a persistência de análises virar necessidade
  real no futuro.

## Arquivos afetados

- `CLAUDE.md` — achado documentado na seção "Lacunas conhecidas".
- Nenhum arquivo de código alterado nesta etapa — é registro de
  análise e decisão, não codificação.

## Pendências / próximos passos

- Etapa 8: verificação visual completa desktop+mobile comparando com
  os frames do vídeo — inclui reconfirmar as Etapas 5d e 6 no mobile
  (pendência já registrada nas entradas
  [2026-09-11-003](2026-09-11-003-etapa-5d-minuta-de-parecer-religada.md)
  e
  [2026-09-11-004](2026-09-11-004-etapa-6-exportacao-religada.md)).
- Etapa 9: atualizar `CLAUDE.md` fechando a lacuna e registrar o marco
  consolidado.
- Persistência de análises no `/dashboard` (achado desta etapa) fica
  em aberto, fora de escopo do plano de 9 etapas, para reabrir só se
  virar prioridade.
