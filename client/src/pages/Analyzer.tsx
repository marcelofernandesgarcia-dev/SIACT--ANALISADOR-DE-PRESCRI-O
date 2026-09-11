/**
 * SIACT Analisador de Prescrição - Página Principal
 *
 * Reconstruído em 10/09/2026 (Etapa 5 do plano de restabelecimento do
 * Analisador conforme vídeo de referência) no layout de 3 colunas
 * demonstrado no vídeo -- "1. Dados do Processo" (esquerda), "Linha do
 * Tempo" (centro) e "Resultado da Análise" (direita), em vez do
 * upload-e-mostra-resultado simples que existia antes.
 *
 * Etapa 5a: estado unificado do processo + coluna "1. Dados do
 * Processo" (formulário manual + upload de PDF religado a
 * analysis.extractFull via POST /api/extract-process).
 *
 * Etapa 5b (11/09/2026): "2. Adicionar Evento Manual" (coluna
 * esquerda, abaixo de "1.") religado a analysis.classifyEvent via
 * POST /api/classify-event (REST, não trpc.analysis.classifyEvent
 * direto -- ver `server/routes/classifyEvent.ts` para o motivo: todo o
 * `analysisRouter` quebra a inferência de tipo do lado do cliente) e
 * Timeline.tsx de verdade na coluna central, substituindo o
 * placeholder. Tipos trocados de `@shared/analyzer-types` para
 * `@/_legacy-siact/types` nesta página -- mesmo módulo de tipos que
 * Timeline.tsx e `@/skills/analisadorPrescricao` (canônico) já usam;
 * shapes são idênticos, mas enums TS não são estruturalmente
 * compatíveis entre módulos diferentes.
 *
 * Etapa 5c (11/09/2026): coluna "Resultado da Análise" religada --
 * `runFullAnalysis` (cálculo 100% local e determinístico, sem IA) roda
 * debounced sempre que processNumber/debtValue/dateOfFact/events
 * mudam, e os cards de Admissibilidade/Prescrição/Validação/BAP são
 * renderizados via `AnalysisResultCard` (novo -- ver o arquivo do
 * componente para o porquê). `BAPPanel`/`BAPChecklist` religados para
 * quando `data.bapData` vier preenchido por `analysis.extractFull`
 * (extração via Gemini) -- não verificável neste ambiente sem
 * `GEMINI_API_KEY`, só o cálculo local foi testado de ponta a ponta.
 *
 * Etapa 5d (11/09/2026): botão "Gerar Minuta de Parecer" religado a
 * `analysis.generateOpinion` via POST /api/generate-opinion (REST,
 * mesmo motivo do `/api/classify-event` na Etapa 5b -- ver
 * `server/routes/generateOpinion.ts`). Texto gerado exibido abaixo dos
 * cards de resultado; preservado entre recálculos da análise
 * determinística (mesmo padrão do app original: `aiParecer` não é
 * apagado quando o usuário edita um campo depois de já ter gerado a
 * minuta).
 *
 * Etapa 6 (11/09/2026): exportação DOCX/XLSX/PDF religada via
 * `@/skills/skill-exportacao` (100% client-side, gera o Blob e baixa
 * no navegador -- não depende de rota nenhuma no servidor, diferente
 * das etapas anteriores). Botões travados até todo item do checklist
 * BAP estar validado (`data.bapData.checklist.every(i => i.isValidated)`),
 * regra exata do vídeo de referência -- sem `data.bapData` (extração
 * via Gemini indisponível neste ambiente), os botões ficam sempre
 * desabilitados por padrão seguro. Geração de DOCX/XLSX/PDF de verdade
 * **não verificada neste ambiente** pelo mesmo motivo do `BAPPanel` na
 * Etapa 5c -- só a renderização e o estado desabilitado dos botões
 * foram confirmados no navegador.
 *
 * Etapa 8b (esta, 11/09/2026): comparação tela a tela com o vídeo de
 * referência (baixado localmente e mapeado frame a frame via OpenCV,
 * já que o player do SharePoint não carregava no navegador
 * automatizado) achou peças do app original nunca portadas ao plano de
 * 9 etapas -- religadas nesta etapa:
 * - Barra de navegação (Análise Técnica | Chat Assistente | Nova
 *   Análise | Guia e Informações). Fora do escopo: aba "Frota"
 *   (decisão da Etapa 7), link "Portal BAP" (domínio Manus morto),
 *   aba/fluxo "Administrador" (decisão já registrada abaixo), botão
 *   "Reprocessar IA" (dependeria de manter o texto bruto do PDF em
 *   cache, estado que a Etapa 2 decidiu conscientemente não manter).
 * - Chat Assistente: `AIChatBox.tsx` + `chatRouter` (ambos já existiam
 *   prontos e órfãos) religados via novo `POST /api/chat` (REST pelo
 *   mesmo motivo da Etapa 5b -- `chatRouter` já era exportado com `as
 *   any` no próprio arquivo, sinal do mesmo problema de inferência).
 * - `BAPGuideCard.tsx` (já existia pronto) religado na coluna
 *   esquerda.
 * - `InfoModal.tsx` (já existia pronto, 653 linhas com todo o conteúdo
 *   normativo do vídeo) religado ao botão "Guia e Informações" e ao
 *   `BAPGuideCard`.
 * - "Auditoria de Integridade (IA)" (badges de `data.validationFlags`)
 *   e "Análise de Arquivos e Processos" (`data.documentSummary`) --
 *   campos que a extração via IA já retornava mas a tela nunca
 *   mostrava. Simplificação assumida: `pdfMetadata` completo (tabela
 *   de título/páginas por arquivo do app original, extraída no
 *   cliente) não foi portado -- nossa extração é server-side e não
 *   gera esse metadado; mostra só o nome do arquivo enviado.
 * Nota sobre versão: o vídeo mostra "v7.9.3" no rodapé; o código
 * congelado em `_legacy-siact/App.tsx` é v7.9.6 (mais recente) -- onde
 * os dois divergem (ex: vídeo mostra exportação "TXT/DOCX/PDF", código
 * final usa "DOCX/XLSX/PDF"), o código prevalece.
 */

import { useEffect, useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  AlertCircle,
  AlertTriangle,
  FileUp,
  Loader2,
  CheckCircle2,
  Clock,
  Plus,
  Brain,
  RotateCcw,
  FileText,
  FileSpreadsheet,
  FileDown,
  BarChart3,
  MessageCircle,
  Info,
} from 'lucide-react';
import { nanoid } from 'nanoid';
import { EventType, type FinalAnalysis, type ProcessData, type ProcessEvent } from '@/_legacy-siact/types';
import { EVENT_LABELS } from '@/_legacy-siact/constants';
import { runFullAnalysis, sortEventsChronologically } from '@/skills/analisadorPrescricao';
import Timeline from '@/components/Timeline';
import { AnalysisResultCard } from '@/components/AnalysisResultCard';
import { BAPPanel } from '@/components/BAPPanel';
import BAPChecklist from '@/components/BAPChecklist';
import { exportManager, ExportFormat, ReportType } from '@/skills/skill-exportacao';
import BAPGuideCard from '@/components/BAPGuideCard';
import InfoModal from '@/components/InfoModal';
import { AIChatBox, type Message } from '@/components/AIChatBox';

const INITIAL_DATA: Partial<ProcessData> = {
  processNumber: '',
  debtValue: 0,
  dateOfFact: '',
  prescriptionStartDate: '',
  events: [],
};

const INITIAL_NEW_EVENT: Partial<ProcessEvent> = {
  date: '',
  type: EventType.OUTRO_MARCO,
  description: '',
  isInterruptive: true,
};

export function Analyzer() {
  const [data, setData] = useState<Partial<ProcessData>>(INITIAL_DATA);
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [newEvent, setNewEvent] = useState<Partial<ProcessEvent>>(INITIAL_NEW_EVENT);
  const [classifyMessage, setClassifyMessage] = useState<string | null>(null);
  const [isClassifying, setIsClassifying] = useState(false);
  const [analysis, setAnalysis] = useState<FinalAnalysis | null>(null);
  const [isGeneratingOpinion, setIsGeneratingOpinion] = useState(false);
  const [opinionError, setOpinionError] = useState<string | null>(null);
  const [exportingFormat, setExportingFormat] = useState<'docx' | 'xlsx' | 'pdf' | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'analysis' | 'chat'>('analysis');
  const [isInfoModalOpen, setIsInfoModalOpen] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<Message[]>([]);
  const [isChatLoading, setIsChatLoading] = useState(false);

  const handleReset = () => {
    setData(INITIAL_DATA);
    setAnalysis(null);
    setClassifyMessage(null);
    setUploadedFileName(null);
    setChatMessages([]);
    setActiveTab('analysis');
  };

  const handleSendChatMessage = async (content: string) => {
    const newMessages: Message[] = [...chatMessages, { role: 'user', content }];
    setChatMessages(newMessages);
    setIsChatLoading(true);
    try {
      const processContext = {
        processNumber: data.processNumber,
        processPhase: data.processPhase,
        isTCE: data.isTCE,
        eTceNumber: data.eTceNumber,
        pageNumber: data.pageNumber,
        debtValue: data.debtValue,
        prescriptionStartPremise: data.prescriptionStartPremise,
        prescriptionStartDate: data.prescriptionStartDate,
        prescriptionStatus: analysis?.prescription.status,
        admissibilityStatus: analysis?.admissibility.status,
        bapStatus: analysis?.bapEligibility.status,
      };
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: newMessages, processContext }),
      });
      const result = await response.json();
      setChatMessages((prev) => [
        ...prev,
        { role: 'assistant', content: result.content || 'Sem resposta do assistente.' },
      ]);
    } catch (err) {
      setChatMessages((prev) => [
        ...prev,
        { role: 'assistant', content: err instanceof Error ? err.message : 'Erro ao enviar mensagem.' },
      ]);
    } finally {
      setIsChatLoading(false);
    }
  };

  // Análise determinística local (sem IA) -- debounced, mesmo padrão do
  // app original (`_legacy-siact/App.tsx`). Preserva `aiParecer` já
  // gerado entre recálculos, como o original fazia.
  useEffect(() => {
    const timer = setTimeout(() => {
      if (data.processNumber || (data.events && data.events.length > 0)) {
        setAnalysis((prev) => ({ ...runFullAnalysis(data as ProcessData), aiParecer: prev?.aiParecer }));
      } else {
        setAnalysis(null);
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [data.processNumber, data.debtValue, data.dateOfFact, data.prescriptionStartDate, data.events]);

  const handleGenerateOpinion = async () => {
    if (!analysis) return;
    setOpinionError(null);
    setIsGeneratingOpinion(true);
    try {
      const response = await fetch('/api/generate-opinion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          processData: {
            processNumber: data.processNumber || '',
            debtValue: data.debtValue || 0,
            dateOfFact: data.dateOfFact || '',
            events: data.events || [],
            bapData: data.bapData,
          },
          analysis: {
            admissibility: analysis.admissibility,
            prescription: analysis.prescription,
            bapEligibility: analysis.bapEligibility,
            validation: analysis.validation,
          },
        }),
      });
      const result = await response.json();
      if (!result.success) {
        setOpinionError(result.error || 'Falha ao gerar a Minuta de Parecer.');
        return;
      }
      setAnalysis((prev) => (prev ? { ...prev, aiParecer: result.aiParecer } : prev));
    } catch (err) {
      setOpinionError(err instanceof Error ? err.message : 'Erro ao gerar a Minuta de Parecer.');
    } finally {
      setIsGeneratingOpinion(false);
    }
  };

  const bapValidated = !!data.bapData && data.bapData.checklist.every((item) => item.isValidated);

  const handleExport = async (format: 'docx' | 'xlsx' | 'pdf') => {
    if (!analysis || !bapValidated) return;
    setExportError(null);
    setExportingFormat(format);
    try {
      const request = {
        processNumber: data.processNumber || 'N/A',
        processData: data,
        analysisResult: analysis,
        complianceResult: null,
        config: {
          format: format === 'pdf' ? ExportFormat.PDF : format === 'docx' ? ExportFormat.DOCX : ExportFormat.XLSX,
          reportType: ReportType.FULL_ANALYSIS,
          includeAppendices: true,
          includeAuditTrail: true,
          includeEvidence: true,
          includeCharts: false,
          signatureRequired: false,
          pageOrientation: 'portrait' as const,
          pageSize: 'A4' as const,
          language: 'pt-BR' as const,
        },
        metadata: {
          auditorName: 'Auditor',
          auditorRole: 'Analista',
          organizationName: 'MGI/DTPAR',
          generatedAt: new Date().toISOString(),
        },
      };
      const result = await exportManager.export(request as any);
      if (result.success && result.blob) {
        exportManager.downloadFile(result.blob, result.fileName);
      } else {
        setExportError(result.errors?.join(', ') || 'Falha na exportação.');
      }
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Erro ao exportar.');
    } finally {
      setExportingFormat(null);
    }
  };

  const handleToggleBAPValidation = (id: string) => {
    if (!data.bapData) return;
    setData((prev) => ({
      ...prev,
      bapData: prev.bapData
        ? {
            ...prev.bapData,
            checklist: prev.bapData.checklist.map((item) =>
              item.id === id ? { ...item, isValidated: !item.isValidated } : item
            ),
          }
        : prev.bapData,
    }));
  };

  const handleClassifyEvent = async () => {
    if (!newEvent.description) {
      setClassifyMessage('Digite a descrição do evento antes de classificar.');
      return;
    }
    setClassifyMessage(null);
    setIsClassifying(true);
    try {
      const response = await fetch('/api/classify-event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: newEvent.description }),
      });
      const result = await response.json();
      if (!result.success) {
        setClassifyMessage(result.error || 'Falha na classificação do evento.');
        return;
      }
      const suggestedType = (result.type as EventType) || EventType.OUTRO_MARCO;
      setNewEvent((prev) => ({
        ...prev,
        type: suggestedType,
        isInterruptive: result.isInterruptive,
      }));
      setClassifyMessage(
        `Sugestão IA: ${EVENT_LABELS[suggestedType] || suggestedType}${result.justification ? ` — ${result.justification}` : ''}`
      );
    } catch (err) {
      setClassifyMessage(err instanceof Error ? err.message : 'Erro ao classificar evento.');
    } finally {
      setIsClassifying(false);
    }
  };

  const handleAddEvent = () => {
    if (!newEvent.date || !newEvent.description) {
      setClassifyMessage('Preencha ao menos a data e a descrição do evento.');
      return;
    }
    const event: ProcessEvent = {
      id: nanoid(),
      date: newEvent.date,
      type: newEvent.type || EventType.OUTRO_MARCO,
      description: newEvent.description,
      isInterruptive: newEvent.isInterruptive ?? true,
      location: newEvent.location,
      seiNumber: newEvent.seiNumber,
      pageNumber: newEvent.pageNumber,
      processNumber: data.processNumber,
    };
    setData((prev) => ({
      ...prev,
      events: sortEventsChronologically([...(prev.events || []), event]),
    }));
    setNewEvent(INITIAL_NEW_EVENT);
    setClassifyMessage(null);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsExtracting(true);
    setExtractError(null);
    setUploadedFileName(file.name);

    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch('/api/extract-process', {
        method: 'POST',
        body: formData,
      });

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.error || 'Falha ao extrair dados do processo');
      }

      setData((prev) => ({
        ...prev,
        ...result,
        // Eventos extraídos se somam aos já adicionados manualmente,
        // não substituem -- religado de verdade na Etapa 5b.
        events: [...(prev.events || []), ...(result.events || [])],
      }));
    } catch (err) {
      setExtractError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsExtracting(false);
      if (e.target) e.target.value = '';
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-50 to-white">
      <InfoModal isOpen={isInfoModalOpen} onClose={() => setIsInfoModalOpen(false)} />

      {/* Header */}
      <div className="bg-gradient-to-r from-blue-600 to-blue-800 text-white py-8">
        <div className="container mx-auto px-4">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h1 className="text-3xl md:text-4xl font-bold mb-1">🔍 Analisador de Prescrição</h1>
              <p className="text-blue-100 text-sm md:text-lg">
                Análise automática de prescrição em processos de Tomada de Contas Especial
              </p>
            </div>
            <nav className="flex flex-wrap gap-2 bg-black/20 p-1.5 rounded-xl flex-shrink-0">
              <button
                onClick={() => setActiveTab('analysis')}
                className={`px-4 py-2 rounded-lg text-sm font-bold transition flex items-center gap-2 ${
                  activeTab === 'analysis' ? 'bg-white text-blue-700' : 'text-blue-100 hover:bg-white/10'
                }`}
              >
                <BarChart3 className="w-4 h-4" /> Análise Técnica
              </button>
              <button
                onClick={() => setActiveTab('chat')}
                className={`px-4 py-2 rounded-lg text-sm font-bold transition flex items-center gap-2 ${
                  activeTab === 'chat' ? 'bg-white text-blue-700' : 'text-blue-100 hover:bg-white/10'
                }`}
              >
                <MessageCircle className="w-4 h-4" /> Chat Assistente
              </button>
              <button
                onClick={handleReset}
                className="px-4 py-2 rounded-lg text-sm font-bold transition flex items-center gap-2 text-red-100 border border-red-200/30 hover:bg-red-900/20"
              >
                <RotateCcw className="w-4 h-4" /> Nova Análise
              </button>
              <button
                onClick={() => setIsInfoModalOpen(true)}
                className="px-4 py-2 rounded-lg text-sm font-bold transition flex items-center gap-2 text-blue-100 border border-white/20 hover:bg-white/10"
              >
                <Info className="w-4 h-4" /> Guia e Informações
              </button>
            </nav>
          </div>
        </div>
      </div>

      {activeTab === 'chat' ? (
        <div className="container mx-auto px-4 py-12">
          <div className="max-w-4xl mx-auto">
            <AIChatBox
              messages={chatMessages}
              onSendMessage={handleSendChatMessage}
              isLoading={isChatLoading}
              placeholder="Pergunte sobre o processo, prazos ou documentos..."
              height="600px"
              emptyStateMessage="Converse com o Assistente sobre o processo carregado"
              suggestedPrompts={[
                'Resuma o processo carregado',
                'Quais são os principais riscos de prescrição?',
                'Explique o marco inicial da prescrição identificado',
              ]}
            />
          </div>
        </div>
      ) : (
      <div className="container mx-auto px-4 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Coluna Esquerda: Dados do Processo (~35%) */}
          <div className="lg:col-span-4 space-y-6">
            <Card className="p-6">
              <div className="flex justify-between items-center border-b pb-2 mb-4 gap-2">
                <h2 className="text-lg font-semibold text-gray-900">1. Dados do Processo</h2>
                <div className="relative flex-shrink-0">
                  <input
                    type="file"
                    accept=".pdf,.docx,.doc,.txt,.html"
                    onChange={handleFileUpload}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                    disabled={isExtracting}
                  />
                  <Button disabled={isExtracting} size="sm" className="flex items-center gap-2">
                    {isExtracting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <FileUp className="w-4 h-4" />
                    )}
                    {isExtracting ? 'Extraindo...' : 'Extrair de PDF'}
                  </Button>
                </div>
              </div>

              {extractError && (
                <div className="flex items-start gap-2 text-red-700 text-sm mb-4 bg-red-50 border border-red-200 rounded p-3">
                  <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                  <span>{extractError}</span>
                </div>
              )}

              {data.processPhase && (
                <div
                  className={`mb-6 p-4 rounded-lg border-2 ${
                    data.isAnalysable ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'
                  }`}
                >
                  <h3 className="text-base font-bold text-gray-900 mb-2 flex items-center gap-2">
                    {data.isAnalysable ? (
                      <CheckCircle2 className="w-5 h-5 text-green-600" />
                    ) : (
                      <AlertCircle className="w-5 h-5 text-red-600" />
                    )}
                    Status Processual
                  </h3>
                  <div className="text-sm text-gray-700 space-y-2">
                    <p>
                      <strong>Fase:</strong> {data.processPhase}
                    </p>
                    {data.prescriptionStartPremise && (
                      <div className="bg-blue-50 p-3 rounded border border-blue-200">
                        <p className="font-semibold text-blue-900">Marco Inicial da Prescrição:</p>
                        <p className="italic text-gray-800">"{data.prescriptionStartPremise}"</p>
                      </div>
                    )}
                    <p>
                      <strong>Situação:</strong> {data.isTCE ? 'TCE Já Instaurada' : 'Fase Pré-TCE'}
                    </p>
                    {data.isTCE && (
                      <div className="pl-3 border-l-2 border-blue-200 text-xs space-y-1">
                        <p>Nº e-TCE: <span className="font-medium text-gray-900">{data.eTceNumber || 'Não localizado'}</span></p>
                        <p>Página: <span className="font-medium text-gray-900">{data.pageNumber || 'Não localizada'}</span></p>
                      </div>
                    )}
                    {!data.isAnalysable && (
                      <p className="text-red-700 font-semibold">
                        Atenção: documentos parecem inaptos para análise completa.
                      </p>
                    )}
                    {data.humanSuggestions && data.humanSuggestions.length > 0 && (
                      <div className="pt-2 border-t border-gray-200">
                        <p className="font-semibold text-amber-700 flex items-center gap-1">
                          <AlertCircle className="w-3.5 h-3.5" /> Sugestões para Conferência:
                        </p>
                        <ul className="list-disc list-inside text-xs text-amber-800 mt-1 space-y-1">
                          {data.humanSuggestions.map((s, i) => (
                            <li key={i}>{s}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {data.validationFlags && (
                      <div className="pt-2 border-t border-gray-200">
                        <p className="font-semibold text-gray-800 mb-2">Auditoria de Integridade (IA):</p>
                        <div className="grid grid-cols-2 gap-2">
                          {[
                            { flag: data.validationFlags.pageRepetition, label: 'Unicidade de Fólio' },
                            { flag: data.validationFlags.materialityMismatch, label: 'Consistência de Débito' },
                            { flag: data.validationFlags.borderlineIntercurrent, label: 'Hiato Crítico' },
                            { flag: data.validationFlags.requiresHumanReview, label: 'Revisão Humana' },
                          ].map(({ flag, label }) => (
                            <div
                              key={label}
                              className={`flex items-center gap-1.5 text-xs px-2 py-1.5 rounded border ${
                                flag
                                  ? 'bg-amber-50 border-amber-200 text-amber-800'
                                  : 'bg-green-50 border-green-200 text-green-800'
                              }`}
                            >
                              {flag ? (
                                <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
                              ) : (
                                <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
                              )}
                              {label}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {data.documentSummary && (
                      <div className="pt-2 border-t border-gray-200">
                        <p className="font-semibold text-gray-800 flex items-center gap-1 mb-1">
                          <FileText className="w-3.5 h-3.5" /> Análise de Arquivos e Processos
                        </p>
                        <p className="text-xs text-gray-700 whitespace-pre-wrap">{data.documentSummary}</p>
                        {uploadedFileName && (
                          <p className="text-[11px] text-gray-500 mt-1 italic">Arquivo: {uploadedFileName}</p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-600 mb-1">Número do Processo</label>
                  <input
                    type="text"
                    className="w-full p-2 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 outline-none transition"
                    placeholder="Ex: 000.123/2023-0"
                    value={data.processNumber || ''}
                    onChange={(e) => setData({ ...data, processNumber: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-600 mb-1">Valor Atualizado (R$)</label>
                  <input
                    type="number"
                    className="w-full p-2 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 outline-none transition"
                    placeholder="0,00"
                    value={data.debtValue || ''}
                    onChange={(e) => setData({ ...data, debtValue: parseFloat(e.target.value) || 0 })}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-600 mb-1">Data do Fato Gerador</label>
                  <input
                    type="date"
                    className="w-full p-2 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 outline-none transition"
                    value={data.dateOfFact || ''}
                    onChange={(e) => setData({ ...data, dateOfFact: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-blue-700 mb-1">
                    Data Início Prescrição (Marco Inicial)
                  </label>
                  <input
                    type="date"
                    className="w-full p-2 border border-blue-200 rounded bg-blue-50 focus:ring-2 focus:ring-blue-500 outline-none transition"
                    value={data.prescriptionStartDate || ''}
                    onChange={(e) => setData({ ...data, prescriptionStartDate: e.target.value })}
                  />
                  <p className="text-[11px] text-gray-500 mt-1 italic">
                    Se vazio, o sistema usará a data do fato gerador.
                  </p>
                </div>
              </div>
            </Card>

            <BAPGuideCard onOpenFullGuide={() => setIsInfoModalOpen(true)} />

            {/* 2. Adicionar Evento Manual -- religado nesta etapa (5b) a analysis.classifyEvent */}
            <Card className="p-6">
              <h2 className="text-lg font-semibold text-gray-900 border-b pb-2 mb-4">2. Adicionar Evento Manual</h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-600 mb-1">Data do Evento</label>
                  <input
                    type="date"
                    className="w-full p-2 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 outline-none transition"
                    value={newEvent.date || ''}
                    onChange={(e) => setNewEvent({ ...newEvent, date: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-600 mb-1">Descrição</label>
                  <textarea
                    className="w-full p-2 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 outline-none transition text-sm"
                    rows={3}
                    placeholder="Ex: Nota Técnica nº 45/2024 analisando as contas..."
                    value={newEvent.description || ''}
                    onChange={(e) => setNewEvent({ ...newEvent, description: e.target.value })}
                  />
                </div>

                <Button
                  variant="outline"
                  disabled={isClassifying}
                  onClick={handleClassifyEvent}
                  className="w-full flex items-center justify-center gap-2"
                >
                  {isClassifying ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Brain className="w-4 h-4" />
                  )}
                  {isClassifying ? 'Classificando...' : 'Classificar com IA'}
                </Button>

                {classifyMessage && (
                  <p className="text-xs text-blue-800 bg-blue-50 border border-blue-200 rounded p-2">
                    {classifyMessage}
                  </p>
                )}

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-600 mb-1">Doc. SEI</label>
                    <input
                      type="text"
                      className="w-full p-2 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 outline-none transition text-sm"
                      placeholder="Ex: 1234567"
                      value={newEvent.seiNumber || ''}
                      onChange={(e) => setNewEvent({ ...newEvent, seiNumber: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-600 mb-1">Página (Fólio)</label>
                    <input
                      type="number"
                      className="w-full p-2 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 outline-none transition text-sm"
                      placeholder="Ex: 45"
                      value={newEvent.pageNumber ?? ''}
                      onChange={(e) =>
                        setNewEvent({ ...newEvent, pageNumber: parseInt(e.target.value, 10) || undefined })
                      }
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-600 mb-1">Tipo de Evento</label>
                  <select
                    className="w-full p-2 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 outline-none transition text-sm bg-white"
                    value={newEvent.type || EventType.OUTRO_MARCO}
                    onChange={(e) => setNewEvent({ ...newEvent, type: e.target.value as EventType })}
                  >
                    {Object.entries(EVENT_LABELS).map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="isInterruptive"
                    checked={newEvent.isInterruptive ?? true}
                    onChange={(e) => setNewEvent({ ...newEvent, isInterruptive: e.target.checked })}
                    className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
                  />
                  <label htmlFor="isInterruptive" className="text-sm text-gray-700">
                    Marco Interruptivo?
                  </label>
                </div>

                <Button onClick={handleAddEvent} className="w-full flex items-center justify-center gap-2">
                  <Plus className="w-4 h-4" /> Adicionar à Linha do Tempo
                </Button>
              </div>
            </Card>
          </div>

          {/* Coluna Central: Linha do Tempo (~25%) -- religada nesta etapa (5b) */}
          <div className="lg:col-span-3">
            <Card className="p-6 min-h-[420px]">
              <div className="flex justify-between items-center border-b pb-2 mb-4">
                <h2 className="text-lg font-semibold text-gray-900">Linha do Tempo</h2>
                <span className="text-xs bg-gray-100 text-gray-600 px-2 py-1 rounded flex-shrink-0">
                  {data.events?.length || 0} evento(s)
                </span>
              </div>
              {data.dateOfFact || (data.events && data.events.length > 0) ? (
                <Timeline
                  events={data.events || []}
                  factDate={data.dateOfFact || data.events?.[0]?.date || ''}
                  prescriptionStartDate={data.prescriptionStartDate}
                  processNumber={data.processNumber}
                  onCopyRef={(ref) => setClassifyMessage(`Referência copiada: ${ref}`)}
                />
              ) : (
                <div className="flex flex-col items-center justify-center h-72 text-gray-400 text-center px-2">
                  <Clock className="w-10 h-10 text-blue-500 opacity-40 mb-3" />
                  <p className="text-sm font-medium text-gray-500 mb-1">Nenhum dado carregado</p>
                  <p className="text-xs text-gray-400">
                    Defina a data do fato gerador ou adicione um evento manual para iniciar a linha do tempo.
                  </p>
                </div>
              )}
            </Card>
          </div>

          {/* Coluna Direita: Resultado da Análise (~40%) -- religada nesta etapa (5c) */}
          <div className="lg:col-span-5">
            <Card className="p-6 min-h-[420px]">
              <div className="flex justify-between items-center border-b pb-2 mb-4">
                <h2 className="text-lg font-semibold text-gray-900">Resultado da Análise</h2>
                {analysis && (
                  <button
                    onClick={handleReset}
                    className="text-gray-400 hover:text-red-500 flex-shrink-0"
                    title="Resetar"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                )}
              </div>

              {!analysis ? (
                <div className="text-center py-10 text-gray-500 text-sm">
                  Preencha os dados para visualizar a análise.
                </div>
              ) : (
                <div className="space-y-4">
                  {data.bapData && (
                    <div className="space-y-4">
                      <BAPPanel data={data.bapData} />
                      <BAPChecklist data={data.bapData.checklist} onToggleValidation={handleToggleBAPValidation} />
                    </div>
                  )}

                  <AnalysisResultCard title="1. Admissibilidade" result={analysis.admissibility} />

                  {analysis.admissibility.passed && (
                    <>
                      <AnalysisResultCard title="2. Prescrição" result={analysis.prescription} />
                      {analysis.validation && (
                        <AnalysisResultCard title="3. Análise e Validação" result={analysis.validation} />
                      )}
                      <AnalysisResultCard title="4. BAP (Baixo Valor)" result={analysis.bapEligibility} />
                    </>
                  )}

                  <div className="mt-6 pt-4 border-t border-gray-200">
                    <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                      <Brain className="w-5 h-5 text-purple-600" /> Minuta de Parecer
                    </h3>

                    {opinionError && (
                      <div className="flex items-start gap-2 text-red-700 text-sm mb-3 bg-red-50 border border-red-200 rounded p-3">
                        <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                        <span>{opinionError}</span>
                      </div>
                    )}

                    {!analysis.aiParecer ? (
                      <Button
                        onClick={handleGenerateOpinion}
                        disabled={isGeneratingOpinion}
                        className="w-full flex items-center justify-center gap-2"
                      >
                        {isGeneratingOpinion ? <Loader2 className="w-4 h-4 animate-spin" /> : <Brain className="w-4 h-4" />}
                        {isGeneratingOpinion ? 'Gerando Minuta...' : 'Gerar Minuta de Parecer'}
                      </Button>
                    ) : (
                      <>
                        <div className="bg-gray-50 p-4 rounded text-sm text-gray-700 font-mono whitespace-pre-wrap break-words max-h-96 overflow-y-auto border border-gray-200">
                          {analysis.aiParecer}
                        </div>

                        <div className="flex gap-2 mt-4">
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={!bapValidated || exportingFormat === 'docx'}
                            onClick={() => handleExport('docx')}
                            title={!bapValidated ? 'Valide todos os itens do checklist BAP primeiro.' : ''}
                            className="flex-1 flex items-center justify-center gap-1.5"
                          >
                            {exportingFormat === 'docx' ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <FileText className="w-4 h-4" />
                            )}
                            DOCX
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={!bapValidated || exportingFormat === 'xlsx'}
                            onClick={() => handleExport('xlsx')}
                            title={!bapValidated ? 'Valide todos os itens do checklist BAP primeiro.' : ''}
                            className="flex-1 flex items-center justify-center gap-1.5"
                          >
                            {exportingFormat === 'xlsx' ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <FileSpreadsheet className="w-4 h-4" />
                            )}
                            XLSX
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={!bapValidated || exportingFormat === 'pdf'}
                            onClick={() => handleExport('pdf')}
                            title={!bapValidated ? 'Valide todos os itens do checklist BAP primeiro.' : ''}
                            className="flex-1 flex items-center justify-center gap-1.5"
                          >
                            {exportingFormat === 'pdf' ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <FileDown className="w-4 h-4" />
                            )}
                            PDF
                          </Button>
                        </div>

                        {exportError && (
                          <div className="flex items-start gap-2 text-red-700 text-sm mt-3 bg-red-50 border border-red-200 rounded p-3">
                            <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                            <span>{exportError}</span>
                          </div>
                        )}

                        {!bapValidated && (
                          <div className="flex items-start gap-2 text-amber-800 text-xs mt-3 bg-amber-50 border border-amber-200 rounded p-2.5">
                            <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                            <span>Valide todos os itens do checklist BAP para liberar a exportação.</span>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              )}
            </Card>
          </div>
        </div>
      </div>
      )}
    </div>
  );
}
