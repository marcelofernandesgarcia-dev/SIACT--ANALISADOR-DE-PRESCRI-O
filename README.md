# SIACT — Analisador de Prescrição

Sistema de apoio à análise de prescrição em processos de Tomada de
Contas Especial (TCE) do TCU, incluindo elegibilidade ao Banco de
Arquivamentos por Prescrição (BAP). Combina extração de dados via OCR
e IA generativa, cálculo de prazos prescricionais (principal e
intercorrente), geração de quesitos técnicos, chat assistente e
exportação de relatórios — sobre uma landing page institucional com
conteúdo de referência normativa (IN TCU 98/2024, Resolução TCU
344/2022, Portaria TCU 121/2025).

> Este repositório nasceu da unificação, em 09/2026, de dois projetos
> até então separados sobre o mesmo tema — ver
> [CLAUDE.md](CLAUDE.md) e [DIARIO-DE-BORDO/README.md](DIARIO-DE-BORDO/README.md)
> para o histórico completo dessa unificação.

## Stack

React 19 + Vite 7 (frontend) · Express + tRPC (backend) · Drizzle ORM
+ MySQL2 (banco) · Tesseract.js (OCR no navegador) · Google Gemini
(`@google/generative-ai`, chamado só a partir do servidor) · pnpm.

## Funcionalidades

- **Upload e análise de documentos** (`/analisador`) — extração de
  campos estruturados (número do processo, fase, datas, TCE, e-TCE)
  via OCR + Gemini, com mascaramento LGPD (CPF, CNPJ, e-mail, telefone,
  nomes) aplicado antes de qualquer envio à IA.
- **Cálculo de prescrição** — prazo principal e intercorrente, conforme
  IN TCU 98/2024 e Resolução TCU 344/2022 (ver limitação conhecida no
  [CLAUDE.md](CLAUDE.md)).
- **Dashboard** (`/dashboard`) — indicadores agregados dos processos
  analisados.
- **Análise em lote** (`/lote`) — upload de múltiplos arquivos (até
  100MB por arquivo, sem limite total).
- **Geração de quesitos técnicos** — quesitos estruturados por fase
  (admissibilidade, prescrição, elegibilidade BAP, validação final),
  via Gemini.
- **Chat assistente** — assistente virtual contextualizado ao processo
  em análise.
- **Exportação de relatórios** — DOCX, Excel e PDF.
- **Landing institucional** (`/`) — conteúdo de referência sobre BAP e
  prescrição, FAQ de 210 perguntas, fluxos interativos.

## Rodando localmente

**Pré-requisitos:** Node.js, pnpm (`corepack enable` ou
`corepack pnpm <comando>`).

```bash
pnpm install
cp .env.example .env.local   # preencher pelo menos GEMINI_API_KEY
pnpm run dev
```

O servidor sobe em `http://localhost:3000` (Express + Vite em modo
middleware, um único processo — ver `server/_core/index.ts`).

### Variáveis de ambiente

Ver [.env.example](.env.example) para a lista completa e comentada.
Mínimo para rodar localmente: `GEMINI_API_KEY`. `DATABASE_URL` é
opcional — sem ela o app roda em modo degradado (sem persistência).
**Nunca** prefixar a chave do Gemini com `VITE_` — isso a exporia no
bundle do cliente.

## Scripts

- `pnpm run dev` — servidor de desenvolvimento (Express + Vite).
- `pnpm run build` / `pnpm start` — build e execução de produção.
- `pnpm run check` — type-check (`tsc --noEmit`).
- `pnpm test` — suíte de testes (Vitest).
- `pnpm run db:push` — migração de schema Drizzle. **Nunca rodar sem
  confirmação explícita** — `DATABASE_URL` aponta para dado real (ver
  [CLAUDE.md](CLAUDE.md)).

## Documentação adicional

- [CLAUDE.md](CLAUDE.md) — diretrizes operacionais para quem trabalha
  neste repositório (convenções, lacunas conhecidas, ações que exigem
  confirmação explícita).
- [DIARIO-DE-BORDO/](DIARIO-DE-BORDO/) — registro histórico de cada
  marco do projeto, incluindo a ficha de registro para o INPI
  ([FICHA-REGISTRO-INPI.md](DIARIO-DE-BORDO/FICHA-REGISTRO-INPI.md)).
- [README-OCR-INTEGRATION.md](README-OCR-INTEGRATION.md) — arquitetura
  da integração de OCR/extração.
