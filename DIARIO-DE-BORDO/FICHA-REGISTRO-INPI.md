---
titulo_programa: "SIACT — Sistema Inteligente de Análise e Controle de Transferências (Analisador de Prescrição + Portal BAP)"
autor: Marcelo Fernandes Garcia
vinculo: Servidor público — Diretoria de Transferências e Parcerias da União (DTPAR), Ministério da Gestão e da Inovação em Serviços Públicos (MGI)
data_criacao: 2026-03-22
repositorio: marcelofernandesgarcia-dev/SIACT--ANALISADOR-DE-PRESCRI-O
base_legal: Lei nº 9.609/1998 (Lei do Software)
---

# Ficha de Registro — Programa de Computador (INPI)

Esta ficha reúne, ao longo do desenvolvimento, as informações exigidas para
um futuro Registro de Programa de Computador junto ao INPI: autoria,
vínculo de quem desenvolveu, e datas de criação. É a única exceção editável
neste diretório — as demais entradas do Diário de Bordo nunca são
reescritas.

## Titularidade

- **Autor:** Marcelo Fernandes Garcia
- **Vínculo institucional:** servidor público da DTPAR/MGI — desenvolvimento
  realizado no âmbito da atribuição institucional de disseminar o uso de IA
  no MGI, sob a governança da Secretaria de Governo Digital (SGD) e do
  framework AIE/NIA.
- **Natureza do programa:** aplicação web (React + Vite + Express/tRPC) de
  análise de documentos de Tomada de Contas Especial (TCE), com OCR
  (Tesseract.js no navegador, PaddleOCR como fallback de backend),
  mascaramento de dado sensível (LGPD), geração de quesitos técnicos via
  IA, chat assistente, exportação de relatórios (DOCX/Excel/PDF), e
  cálculo de prescrição (principal e intercorrente) conforme IN TCU nº
  98/2024, Resolução TCU nº 344/2022 e Portaria-TCU nº 121/2025. Inclui
  ainda uma landing page institucional sobre o tema.
- **Data de criação:** 2026-03-22 (primeiro commit do projeto mais antigo
  entre os dois unificados neste repositório — ver "Histórico" abaixo).

## Histórico — unificação de dois repositórios (09/2026)

Este repositório é o resultado da unificação de dois projetos até então
separados, desenvolvidos independentemente sobre o mesmo tema:

1. **`SIACT--ANALISADOR-DE-PRESCRI-O`** (código-fonte final deste
   repositório) — app de análise de prescrição gerado via Google AI
   Studio, 24 commits de 2026-03-22 a 2026-04-15.
2. **`tcu-bap-landing`** — landing page institucional sobre BAP e
   prescrição, com um analisador embutido (Express/tRPC/Drizzle/MySQL)
   desenvolvido em paralelo e depois desligado do roteamento em
   2026-04-13, 89 commits de 2026-03-27 a 2026-05-22.

Os dois históricos de Git foram preservados integralmente via `git
subtree` (sem squash, sem reescrita) na unificação de 09/2026 — todos os
113 commits originais permanecem no histórico deste repositório,
rastreáveis via `git log`. Ver `DIARIO-DE-BORDO/README.md` para o
detalhamento de como as duas linhas de commits foram intercaladas no
Diário de Bordo.

## Observação sobre o estado do projeto (atualizada em 09/2026)

Nenhum dos dois projetos originais teve atividade registrada entre o fim
de seu respectivo histórico (2026-04-15 e 2026-05-22) e o início da
unificação em 09/2026. A unificação juntou as duas frentes num sistema
único, com backend consolidado, chamadas de IA migradas para o servidor,
e componentes duplicados reconciliados — ver as entradas de Diário de
Bordo de 09/2026 em diante para o detalhamento completo.
