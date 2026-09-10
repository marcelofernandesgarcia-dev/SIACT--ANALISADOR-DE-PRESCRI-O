---
name: verificacao-pre-commit
version: 2.0.0
description: Checklist de verificação a rodar antes de commitar qualquer mudança de código neste projeto (React/Vite + Express/tRPC, pnpm) — type-check, testes automatizados quando aplicável, e checagem visual em aba nova do navegador. Use sempre que uma mudança de código estiver pronta para revisão final.
---

# SKILL: Verificação Pré-Commit (SIACT — Analisador de Prescrição)

## 1. OBJETIVO
Confirmar, de forma padronizada e imutável, que uma mudança de código
está tecnicamente correta e visualmente verificada antes de ser
commitada — sem depender de julgamento caso a caso sobre o que checar.

## 2. ENTRADAS OBRIGATÓRIAS (INPUTS)
- A mudança é visual/de UI? sim/não (define se a Fase 3 é obrigatória).
  **Viés positivo obrigatório**: qualquer mudança em componente `.tsx`
  que renderiza algo — mesmo mudança de lógica/estado por trás que altera
  o que aparece na tela — conta como "sim". Nunca decidir "é só lógica,
  não precisa checar mobile" por conta própria (mesma regra já aplicada
  no projeto irmão SIACT-MROSC, depois de um caso em que isso não foi
  verificado de saída).
- A mudança toca lógica de OCR, extração de campo estruturado, cálculo de
  prescrição ou mascaramento LGPD? sim/não (define se a Fase 4 é
  obrigatória).
- Servidor de dev já está rodando (`pnpm run dev`, `server/_core/index.ts`
  via `tsx watch`, porta 3000)? sim/não.

## 3. PROCESSO DE EXECUÇÃO (PASSO A PASSO OBRIGATÓRIO)

### Fase 1: Type-check e testes
- `pnpm run check` (`tsc --noEmit`). Critério de aprovação: zero erros.
  `client/src/_legacy-siact/` é excluído de propósito (ver `tsconfig.json`)
  — código de referência da unificação, não é alvo de build.
- `pnpm test` (Vitest) se a mudança tocar código com cobertura de teste
  existente. Não prosseguir com teste quebrado.

### Fase 2: Checagem visual em aba nova
- Garantir servidor rodando (`preview_start` apontando para a config
  `siact-unificado` de `.claude/launch.json`, ou `pnpm run dev-vite` se
  só o frontend for necessário — nesse caso as chamadas a `/api/*` usam o
  proxy já configurado em `vite.config.ts` para `localhost:3000`).
- Abrir **aba nova** do navegador — nunca reaproveitar aba com histórico
  de hot-reload. **Achado operacional**: `read_console_messages` numa aba
  reaproveitada pode retornar erros já corrigidos (histórico acumulado da
  aba, não o estado atual da página) — sempre fechar a aba e abrir uma
  nova antes de checar console, não confiar em reload sozinho.
- `read_console_messages` (`onlyErrors: true`), na aba nova. Deve voltar
  vazio.
- `get_page_text`/`read_page` para confirmar o conteúdo renderizado.
- **Achado operacional (10/09/2026)**: rota que recebe upload de arquivo
  via seletor nativo (`<input type="file">`) não é testável de ponta a
  ponta pelas ferramentas de browser disponíveis (`form_input` não pode
  setar `.value` de `input[type=file]` por segurança do navegador, e não
  há tool de upload de arquivo nesse conjunto). Verificar a rota
  server-side direto: `curl -F "arquivo=@caminho"` falha silenciosamente
  neste ambiente Windows/sandbox (HTTP 000, mesmo em rota já existente e
  funcionando) — usar um script Node (`fetch` + `FormData` + `Blob`,
  caminho absoluto Windows, não `/tmp`) para testar multipart de verdade.

### Fase 3: Checagem mobile (obrigatória — ver viés positivo acima)
- `resize_window` preset `mobile`, recarregar.
- Confirmar que não há rolagem horizontal real — não confiar só em
  `document.body.scrollWidth` vs `clientWidth` isoladamente (podem ficar
  inconsistentes logo após um resize/navigate na mesma chamada); conferir
  também com `window.scrollBy(500, 0)` seguido de checar `window.scrollX`
  permanece 0, ou aguardar o layout assentar antes de medir.
- Se a mudança tem comportamento específico do mobile, testar a
  interação de verdade, não só olhar o layout estático.

### Fase 4: Conferência de dado real (só se INPUT "toca OCR/extração/
prescrição/mascaramento" = sim)
- Rodar a mudança contra um documento de exemplo (real ou de teste já
  usado no projeto — ver `scripts/dev-tests/test-ocr-*.mjs`) e conferir
  manualmente o campo extraído/mascarado/calculado contra a norma (IN TCU
  98/2024, Resolução TCU 344/2022, Portaria 121/2025) — nunca assumir que
  a extração está certa sem essa conferência.
- Se a mudança tocar prescrição intercorrente especificamente: hoje o
  cálculo usa só o hiato até o último evento da timeline, não todos os
  hiatos entre eventos sucessivos (limitação documentada em
  `client/src/skills/skill-prescricao/validator.ts`) — não afirmar que
  está "completo" sem checar contra esse limite conhecido.

## 4. FORMATO DE SAÍDA EXIGIDO (OUTPUT)

**Verificação pré-commit**
- Type-check: OK / FALHOU (detalhe)
- Testes: OK / FALHOU (detalhe) / não se aplica
- Console (aba nova): limpo / X erro(s) (detalhe)
- Mobile: OK / não se aplica
- Dado real conferido (OCR/prescrição/mascaramento): OK / não se aplica
- Pronto para commit: sim / não (motivo)

## 5. REFERÊNCIAS DO PROJETO
- `CLAUDE.md` — regra de não fabricar dado, cuidado redobrado com LGPD,
  ações que exigem confirmação explícita.
- `README-OCR-INTEGRATION.md` — arquitetura OCR/extração (do
  tcu-bap-landing original).
- `.claude/launch.json` (na raiz de PRODUÇÃO, fora deste repositório) —
  onde a config de preview `siact-unificado` está definida.
