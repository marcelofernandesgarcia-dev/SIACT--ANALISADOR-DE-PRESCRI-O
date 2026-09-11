---
id: 2026-09-11-006
data: 2026-09-11
titulo: "Etapa 8 (verificação visual) e 8b (gaps religados) — fecha o plano de 9 etapas"
tipo: codificacao
autor: Marcelo Fernandes Garcia
vinculo: Servidor público — DTPAR/MGI
commits: []
---

## Contexto

Última etapa de codificação do plano de 9 etapas de restabelecimento
do Analisador de Prescrição conforme o vídeo de referência. As Etapas
5-7 (mesmo dia) já tinham religado todo o fluxo principal do
Analisador (dados do processo, timeline, resultado, minuta de parecer,
exportação) e documentado o achado do `/dashboard` desconectado. A
Etapa 8 pedia uma verificação visual completa comparando com o vídeo
de referência.

O player de vídeo do SharePoint (`stream.aspx`) não carregava no
navegador automatizado (elemento `<video>` travado em `readyState: 0`
indefinidamente, sem erro de autenticação, mesmo após múltiplas
tentativas de reload). O usuário baixou o arquivo `.webm` (142MB, ~9
minutos) manualmente para `Downloads` e apontou o caminho local.
Chrome também não conseguiu tocar o arquivo local (tanto no navegador
sandboxed quanto no Chrome real via extensão — URLs `file://` são
bloqueadas ou mal-formadas pelas ferramentas de automação
disponíveis). Solução: `py -m pip install opencv-python-headless`
(sem `ffmpeg` disponível no ambiente) e extração de frames via
`cv2.VideoCapture` + `cv2.imwrite`, lidos depois como imagens.

## O que foi feito

### Etapa 8 — verificação visual
- Vídeo mapeado frame a frame (amostragem a cada 10-20s ao longo dos
  ~544s de duração) via script Python com OpenCV.
- Reconfirmadas as Etapas 5d (Minuta de Parecer) e 6 (exportação) no
  mobile — pendência deixada em aberto nas entradas anteriores do
  mesmo dia — via screenshot real em 375px, sem overflow.
- **Nota de versão registrada**: o vídeo mostra "v7.9.3" no rodapé;
  `_legacy-siact/App.tsx` (o código congelado no repositório) é
  v7.9.6, mais recente. Onde os dois divergem — o vídeo mostra
  exportação "TXT/DOCX/PDF", o código final usa "DOCX/XLSX/PDF" — o
  código prevalece, não o vídeo.
- Achados (nenhum estava no plano original de 9 etapas): barra de
  navegação com abas, aba "Chat Assistente", card "Guia Prático BAP",
  modal completo "Guia e Informações", seção "Auditoria de Integridade
  (IA)" e card "Análise de Arquivos e Processos".

### Etapa 8b — gaps religados
Usuário pediu para implementar todos os achados. Plano formal
apresentado e aprovado via `EnterPlanMode`/`ExitPlanMode` antes de
qualquer alteração, dado o tamanho do trabalho.

- **Achado que reduziu bastante o esforço**: `BAPGuideCard.tsx`,
  `AIChatBox.tsx` e `InfoModal.tsx` (653 linhas, com todo o conteúdo
  normativo visto no vídeo) já existiam prontos e completos em
  `client/src/components/`, órfãos desde a unificação. O `chatRouter`
  (`server/routers/chat.ts`) também já existia, mascarado (LGPD) e
  montado em `routers.ts`, só nunca ligado a nenhuma tela. Nada disso
  foi recriado — só religado a `Analyzer.tsx`.
- Barra de navegação: "Análise Técnica" (padrão) | "Chat Assistente" |
  "Nova Análise" (ação de reset) | "Guia e Informações" (abre
  `InfoModal`).
- Chat Assistente religado via novo `POST /api/chat`
  (`server/routes/chat.ts`), montado em `/api`.
- `BAPGuideCard` religado na coluna esquerda, abaixo de "1. Dados do
  Processo".
- Bloco "Auditoria de Integridade (IA)" (badges de
  `data.validationFlags`) e card "Análise de Arquivos e Processos"
  (`data.documentSummary`) adicionados dentro do card de status já
  existente.

## Decisões tomadas

- **`POST /api/chat` (REST) em vez de `trpc.chat.sendMessage` direto,
  aplicado proativamente**: `chatRouter` já era exportado com `as any`
  no próprio arquivo — sinal de que quem escreveu já tinha batido no
  mesmo problema de inferência de tipo do cliente encontrado na Etapa
  5b (`trpc.analysis.*`). Em vez de arriscar reproduzir o bug ao vivo,
  já criei a rota REST desde o início, mesmo padrão das etapas
  anteriores.
- **Escopo explicitamente limitado**, mesmo com o pedido de
  "implementar tudo": ficaram de fora a aba "Frota" (decisão já
  tomada na Etapa 7), o link externo "Portal BAP" (aponta pra um
  domínio Manus morto), a aba/fluxo "Administrador" (decisão já
  registrada no `CLAUDE.md` antes desta sessão) e o botão "Reprocessar
  IA" (dependeria de manter o texto bruto do PDF em cache entre
  chamadas, estado que a Etapa 2 decidiu conscientemente não manter).
  Essas exclusões foram explicitadas no plano apresentado e aprovado
  antes da codificação.
- **`pdfMetadata` completo não portado**: o app original extraía
  título/nº de páginas por arquivo no cliente (`pdfProcessor`); nossa
  extração é server-side, single-file, e não gera esse metadado. O
  card "Análise de Arquivos e Processos" mostra `documentSummary`
  (esse sim, real) mais o nome do arquivo enviado, não a tabela
  completa do vídeo — simplificação assumida e documentada.

## Arquivos afetados

- `client/src/pages/Analyzer.tsx` — nav, estado
  `activeTab`/`isInfoModalOpen`/`uploadedFileName`/`chatMessages`,
  `handleReset`, `handleSendChatMessage`, painel de chat, `BAPGuideCard`,
  blocos de auditoria de integridade e análise de arquivos.
- `server/routes/chat.ts` (novo) — rota REST para `chatRouter.sendMessage`.
- `server/_core/index.ts` — rota `chatRestRouter` montada em `/api`.
- `CLAUDE.md` — Etapas 8 e 8b documentadas por completo.

## Pendências / próximos passos

- Verificado de ponta a ponta no navegador: `pnpm run check` limpo;
  `InfoModal` abre com o conteúdo real completo (idêntico ao vídeo);
  Chat Assistente troca de tela, envia mensagem e `POST /api/chat`
  retorna `200 OK` com degradação graciosa ("GEMINI_API_KEY não
  configurada no servidor", mesmo padrão das outras 4 features de
  IA); "Nova Análise" reseta tudo e volta pra aba de análise;
  `BAPGuideCard` renderiza corretamente. `validationFlags` e
  `documentSummary` testados com valor temporário direto no estado
  inicial (badges verde/âmbar conferidos via inspeção de classes CSS
  reais, batendo exatamente com o valor de cada flag) — revertido
  antes deste commit. Mobile reconferido: nav em grade 2x2, chat e
  `InfoModal` sem overflow em 375px.
- Isso fecha o plano de 9 etapas por completo. Falta só a **Etapa 9**:
  atualizar o `CLAUDE.md` fechando a lacuna e registrar o marco
  consolidado (entrada de "fechamento" separada desta).
