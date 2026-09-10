---
id: 2026-09-10-001
data: 2026-09-10
titulo: "Unificação de SIACT--ANALISADOR-DE-PRESCRI-O e tcu-bap-landing num só repositório"
tipo: marco
autor: Marcelo Fernandes Garcia
vinculo: Servidor público — DTPAR/MGI
commits:
  - c31f9ea3667d22f02bf0cab5804f82aa04b5214e
  - 5f7627ab820cfa7f9c3af5a83c70494466be50de
  - 953775d955e6f1f337b6386208092c8915ceb3db
  - c7e98d69e4dcaf37e103b557e2b7c30ec1ae7061
  - 043b75667f8282b3aef0314b8aa23497b68d8b48
  - eb6db16c7b89285b6ece1fd433cc9a98345b172a
  - 8087b8f6de0f10fd1b3669058394283f9743b913
  - a3198fd89b6f7c4a07fb49b4ffe0c8fdd838afd4
  - 11271073754912850e42e98a64087ad14cef207c
  - 5612d163b5021601252f804f2bd052832904c724
  - 0dcfe8c444f519e1f052d9e7456acee75425c568
  - 852d193c0ebdf759cfd81da40922c09f8fde4124
  - 0d4f6bce47cf3cef304d5391500be24193f79293
  - e4ec2436386e6683e8c816aad2b3e4769c177eb1
  - 609c8d6a435bdb950c7e2df938463fcc817ffa88
  - 0bd0c60e8e8096fc517bd818afac64ac4e102b56
  - 43594475dd3765fa48a16a3eeb0b9cff38239b9b
  - cf53e563b91aac9c7a13a0c76044f186b4b67d42
  - bd60225e78b178461d61580e496c9002ea8a819d
  - eccf17cd156974e11bf6834a18a45fb8b83ce189
  - dc6ded4b9fe59798624ebf003b5788f80d61841a
  - 072a6cc9b438042e9d518952b3a0b08f12565a51
  - bf34740085472e5a8896b0a068f9f9c56bb01ec0
  - c29dacd8607605def67eaf1ef2cd0ac4222e0a40
  - cf13cc158208f5928ee99eec401147e4cf629cf2
  - 2dfd0b83852ba8f8b3eb783e9c21b949899c66ce
  - 1fcab794aff9259e482d1644084a76b83d6ab009
  - 0a00ad8ac991715648c5517f5dfb2268f247c20b
  - 999d5d0804a2207712d2820c6969a487aa10fdaf
  - 031cad7beb585467a82722c5e472f7b4b9f4276d
  - 3ddee07703e4b58774f554cf4f5c94ff9110fa95
  - fc7ed629e260d5d1b83284ff3ad6d92e6f2557fe
  - e45b39552f6a3be843323143c7d47c98e416d3c8
  - b4a674a6d991554d737dc391f887e8bb16e85db6
  - 8605dfcefe63b7ee882a3233746be604d450bb1e
---

## Contexto

O pedido original era analisar o repositório `SIACT--ANALISADOR-DE-PRESCRI-O`
e planejar melhorias. A investigação revelou que esse repositório era
**distinto** de `tcu-bap-landing`, que uma memória anterior confundia com
ele sob o nome "SIACT Analisador" — na verdade, dois projetos paralelos e
independentes sobre o mesmo tema (prescrição em processos de Tomada de
Contas Especial do TCU, elegibilidade ao Banco de Arquivamentos por
Prescrição — BAP). O usuário pediu para unificar os dois num só
repositório, "para termos todas as informações referentes ao tema e à
ferramenta de análise". Esta entrada consolida as 17 etapas do plano de
unificação, executadas com aprovação explícita do usuário a cada etapa.

## O que foi feito

1. **Merge de histórico + reorganização** — `git subtree add` trouxe os 89
   commits do `tcu-bap-landing` sem squash; `client/`, `server/`, `drizzle/`,
   `shared/`, `.claude/`, `DIARIO-DE-BORDO/`, `scripts/` e `patches/`
   movidos para a raiz via `git mv`; código nativo do SIACT movido para
   `client/src/_legacy-siact/` como área temporária de extração.
2. **Schema Drizzle duplicado resolvido** — removido `drizzle/analysis-schema.ts`
   (órfão), mantido `drizzle/schema.ts`.
3. **3 entrypoints de servidor consolidados** em `server/_core/index.ts`
   (Express + Vite em modo middleware, um só processo).
4. **Chamadas Gemini migradas para o servidor** — `analysisRouter`,
   `chatRouter` e geração de quesitos técnicos chamam
   `@google/generative-ai` direto do backend; abandonado o proxy Manus
   Forge; `GEMINI_API_KEY` removida do bundle do cliente.
5. **Componentes duplicados reconciliados** — lógica de domínio do
   `src/skills/` do SIACT (incluindo `skill-prescricao` com cálculo de
   prescrição intercorrente) promovida como fonte única, sobre a UI do
   tcu-bap-landing; upload de arquivos, exibição de resultado, OCR
   (`skill-pdf`), auditoria (`skill-audit`) e exportação
   (`skill-exportacao`) consolidados; `AdminPanel.tsx` e
   `ProcessDashboard.tsx` (SIACT legado) aposentados.
6. **Rotas religadas** em `client/src/App.tsx`: `/analisador`,
   `/dashboard` e `/lote`.
7. **Login admin** — a sessão server-side já existente no tcu-bap-landing
   passou a ser a única (efeito colateral da etapa 5, que removeu o
   `AdminPanel` client-side do SIACT).
8. **Dependências reconciliadas** — pnpm como gerenciador único,
   `package.json`/lockfile/configs de build unificados, documentação e
   scripts soltos do tcu-bap-landing movidos para a raiz.
9. **Verificação técnica** — `pnpm install`, `tsc --noEmit` e `pnpm test`
   rodando limpos.
10. **Checagem visual completa** — servidor real (não simulado) verificado
    no navegador; 3 bugs reais achados e corrigidos nesse processo (texto
    hardcoded "90MB" dessincronizado do limite real, `useAuth()` quebrando
    páginas por chamada incondicional a `getLoginUrl()`, entre outros).
11. **Governança aplicada ao repo final** — `CLAUDE.md`, skills
    `diario-de-bordo`/`verificacao-pre-commit` adaptadas, backfill retroativo
    dos 24 commits originais do SIACT (que nunca teve Diário de Bordo).
12. **`security-review` executado pela primeira vez** em qualquer um dos
    dois projetos originais — achou e corrigiu 2 vulnerabilidades reais de
    mascaramento LGPD ausente antes do envio ao Gemini (`server/routers/chat.ts`
    e `server/skills/skill-quesitos/gemini-service.ts`).
13. **README.md reescrito** — saiu o boilerplate do Google AI Studio, entrou
    a descrição real do sistema unificado.
14. **Push + PR + merge para `main`** — [PR #1](https://github.com/marcelofernandesgarcia-dev/SIACT--ANALISADOR-DE-PRESCRI-O/pull/1),
    merge commit (não squash) para preservar os 148 commits individuais dos
    dois históricos.
15. **`tcu-bap-landing` arquivado no GitHub** (read-only, não apagado).
16. **Memória persistente corrigida** — a confusão de nomenclatura
    ("SIACT Analisador" = `tcu-bap-landing`) foi corrigida nas memórias que
    a carregavam, e criada uma memória canônica sobre a unificação.
17. **Esta entrada** — backfill do próprio marco da unificação.

## Decisões tomadas

- **Combinar os dois analisadores**, não escolher um: lógica de domínio do
  SIACT sobre a infraestrutura de backend do tcu-bap-landing.
- **Preservar histórico via `git subtree`** (sem squash), para sustentar um
  futuro Registro de Programa de Computador no INPI — ver
  `FICHA-REGISTRO-INPI.md`.
- **`SIACT--ANALISADOR-DE-PRESCRI-O`** como nome/URL final (não o
  inicialmente recomendado `tcu-bap-landing`).
- **Arquivar, não apagar** `tcu-bap-landing` — reversível.
- **Gemini só no servidor**, abandonando o proxy Manus Forge — portabilidade
  e eliminação da exposição de chave no bundle do cliente.
- **`DATABASE_URL` tratado como dado real** — nenhuma migração de schema
  (`db:push`) rodada sem confirmação explícita a cada vez (nenhuma foi
  necessária nesta unificação).
- **Ritmo por etapas**, aprovação explícita do usuário a cada uma — nunca
  encadeadas sem pedido.

## Arquivos afetados

Reorganização de repositório inteiro — ver os commits listados no
frontmatter para o detalhamento arquivo a arquivo de cada etapa. Arquivos
de governança/documentação centrais: `CLAUDE.md`, `README.md`,
`DIARIO-DE-BORDO/README.md`, `DIARIO-DE-BORDO/FICHA-REGISTRO-INPI.md`,
`.claude/skills/diario-de-bordo/SKILL.md`,
`.claude/skills/verificacao-pre-commit/SKILL.md`.

## Pendências / próximos passos

Lacunas conhecidas que sobreviveram à unificação, já documentadas em
`CLAUDE.md` — não presumir que foram resolvidas por este marco:

- Prescrição intercorrente considera só o hiato até o último evento da
  timeline, não todos os hiatos entre eventos sucessivos.
- `server/services/mycomputerSyncService.ts` e `geminiDesktopService.ts`
  nunca auditados durante a unificação.
- `xlsx@0.18.5` com vulnerabilidade alta conhecida, sem correção
  disponível — risco avaliado como baixo (uso só de escrita).
- Upload em lote (`/lote`) ainda não conectado ao pipeline de análise de
  prescrição.
- Trilha de auditoria institucional (`skill-audit`) guarda log só em
  memória da instância, sem tabela no banco.
