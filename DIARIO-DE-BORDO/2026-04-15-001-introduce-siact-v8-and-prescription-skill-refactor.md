---
id: 2026-04-15-001
data: 2026-04-15
titulo: "feat: Introduce SIACT v8 and prescription skill refactor"
tipo: codificacao
autor: Marcelo Fernandes Garcia
vinculo: Servidor público — DTPAR/MGI
commits: ["08b5f03"]
---

## Contexto

Entrada de backfill retroativo (mesma unificação e mesmas ressalvas da
entrada [2026-03-22-001](2026-03-22-001-initial-commit-siact.md)) — não
escrita no momento original da entrega. Contexto além da mensagem de
commit abaixo não está disponível.

## O que foi feito

Checkpoint: feat: Introduce SIACT v8 and prescription skill refactor.
Marca a transição para SIACT v8, com refatoração significativa da skill
de análise de prescrição para uma abordagem modularizada
(`src/skills/skill-prescricao/`).

## Decisões tomadas

Não registrado além da mensagem de commit (entrada de backfill). Nota
retrospectiva (Etapa 5 da unificação, 09/2026): este módulo
`skill-prescricao` foi confirmado como a lógica canônica de cálculo de
prazo de prescrição do sistema unificado, promovido para
`client/src/skills/skill-prescricao/`.

## Arquivos afetados

Ver commit `08b5f03`.

## Pendências / próximos passos

Não se aplica (entrada de backfill retroativo).
