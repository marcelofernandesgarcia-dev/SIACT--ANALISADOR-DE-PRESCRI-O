import React, { useState, useEffect, useRef } from 'react';
import { ShieldCheck, Plus, Brain, Download, RotateCcw, AlertTriangle, FileUp, Loader2, FileText, MessageCircle, BarChart3, CheckCircle2, Clock, Info, Scale, Save, X, Printer, BookOpen, Lock } from 'lucide-react';
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import { ProcessData, ProcessEvent, EventType, FinalAnalysis } from './types';
import { EVENT_LABELS } from './constants';
import { runFullAnalysis } from './utils/analisadorPrescricao';
import { analyzeEventNature, generateLegalOpinion, parseProcessFromPDFText } from './services/geminiService';
import { extractPDFContent } from './utils/pdfHelpers';
import { downloadFile, generateTXT, generateHTMLDoc } from './utils/exportHelpers';
import Timeline from './components/Timeline';
import AnalysisResultCard from './components/AnalysisResultCard';
import ChatInterface from './components/ChatInterface';
import InfoModal from './components/InfoModal';
import BAPGuideCard from './components/BAPGuideCard';

const INITIAL_DATA: ProcessData = {
  processNumber: '',
  debtValue: 0,
  dateOfFact: '',
  events: [],
  processPhase: '',
  isTCE: false,
  isAnalysable: true,
  prescriptionStartPremise: '',
  prescriptionStartDate: '',
  documentSummary: ''
};

function App() {
  const [activeTab, setActiveTab] = useState<'analysis' | 'chat'>('analysis');
  const [isInfoModalOpen, setIsInfoModalOpen] = useState(false);
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const [data, setData] = useState<ProcessData>(INITIAL_DATA);
  const [newEvent, setNewEvent] = useState<Partial<ProcessEvent>>({
    date: '',
    type: EventType.OUTRO_MARCO,
    description: '',
    isInterruptive: true
  });
  const [analysis, setAnalysis] = useState<FinalAnalysis | null>(null);
  const [loadingAI, setLoadingAI] = useState(false);
  const [extractingPDF, setExtractingPDF] = useState(false);
  const [extractionProgress, setExtractionProgress] = useState<{current: number, total: number, fileName: string} | null>(null);
  const [notification, setNotification] = useState<{ message: string; type: 'info' | 'error' | 'success' | 'warning' } | null>(null);
  const [isAuthorized, setIsAuthorized] = useState(true);
  const [accessCodeInput, setAccessCodeInput] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Check for Access Code requirement
  useEffect(() => {
    const checkConfig = async () => {
      try {
        const res = await fetch('/api/config');
        const config = await res.json();
        if (config.requiresAccessCode) {
          const savedCode = localStorage.getItem('siact_access_code');
          if (!savedCode) {
            setIsAuthorized(false);
          }
        }
      } catch (e) {
        console.error("Failed to fetch config", e);
      }
    };
    checkConfig();
  }, []);

  const handleAccessSubmit = () => {
    localStorage.setItem('siact_access_code', accessCodeInput);
    setIsAuthorized(true);
    window.location.reload(); // Reload to apply headers
  };

  const cancelRef = useRef(false);
  const notificationTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Auto-dismiss notification
  useEffect(() => {
    if (notification) {
      if (notificationTimeoutRef.current) clearTimeout(notificationTimeoutRef.current);
      notificationTimeoutRef.current = setTimeout(() => {
        setNotification(null);
      }, 8000); // 8 seconds
    }
    return () => {
      if (notificationTimeoutRef.current) clearTimeout(notificationTimeoutRef.current);
    };
  }, [notification]);

  // Auto-analyze when data changes (local deterministic)
  useEffect(() => {
    // Trigger analysis if we have at least a process number or events
    // We want to show results even if some fields like debtValue are still 0
    if (data.processNumber || (data.events && data.events.length > 0)) {
      console.log("[App] Executando análise determinística local...");
      const result = runFullAnalysis(data);
      setAnalysis(prev => ({
        ...result,
        aiParecer: prev?.aiParecer // Keep AI text if exists
      }));
    }
  }, [data.events, data.debtValue, data.dateOfFact, data.processNumber]);

  const handleAddEvent = () => {
    if (newEvent.date && newEvent.description) {
      setData(prev => ({
        ...prev,
        events: [
          ...prev.events,
          {
            id: Date.now().toString(),
            date: newEvent.date!,
            type: newEvent.type || EventType.OUTRO_MARCO,
            description: newEvent.description!,
            isInterruptive: newEvent.isInterruptive ?? true
          }
        ]
      }));
      setNewEvent({ date: '', type: EventType.OUTRO_MARCO, description: '', isInterruptive: true });
    }
  };

  const classifyEventWithAI = async () => {
    if (!newEvent.description) {
      setNotification({ message: "Digite a descrição primeiro.", type: 'warning' });
      return;
    }

    setLoadingAI(true);
    const nature = await analyzeEventNature(newEvent.description);
    setLoadingAI(false);

    if (nature.type !== 'ERROR') {
      setNewEvent(prev => ({
        ...prev,
        type: nature.type as EventType || EventType.OUTRO_MARCO,
        isInterruptive: nature.type !== EventType.MERO_EXPEDIENTE
      }));
      setNotification({ 
        message: `Sugestão IA: ${nature.type}\nJustificativa: ${nature.justification}`, 
        type: 'info' 
      });
    }
  };

  const generateFullOpinion = async () => {
    if (!analysis) return;
    setLoadingAI(true);
    const text = await generateLegalOpinion(data, analysis);
    setAnalysis(prev => prev ? ({ ...prev, aiParecer: text }) : null);
    setLoadingAI(false);
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
    if (!apiKey) {
      setNotification({ 
        message: "Erro de Configuração: API Key do Google não encontrada no ambiente. Por favor, selecione uma chave no menu superior.", 
        type: 'error' 
      });
      return;
    }

    console.log(`[App] Iniciando processamento de ${files.length} arquivos.`);
    cancelRef.current = false;
    try {
      setExtractingPDF(true);
      setExtractionProgress(null);
      
      let combinedText = '';
      let allMetadata: any[] = [];

      const sortedFiles = Array.from(files as FileList).sort((a, b) => {
        // Regra de ordenação SIACT: Ano (4 dígitos) e Sequencial (6 dígitos anteriores ao ano)
        // Exemplo: SEI_72031.001254_2017_45.pdf -> Seq: 001254, Ano: 2017
        const regex = /\.?(\d{6})_(\d{4})_/;
        const matchA = a.name.match(regex);
        const matchB = b.name.match(regex);

        const yearA = matchA ? parseInt(matchA[2]) : (a.name.match(/\d{4}/)?.[0] ? parseInt(a.name.match(/\d{4}/)![0]) : 0);
        const seqA = matchA ? parseInt(matchA[1]) : 0;
        
        const yearB = matchB ? parseInt(matchB[2]) : (b.name.match(/\d{4}/)?.[0] ? parseInt(b.name.match(/\d{4}/)![0]) : 0);
        const seqB = matchB ? parseInt(matchB[1]) : 0;

        if (yearA !== yearB) return yearA - yearB;
        return seqA - seqB;
      });

      // Processar arquivos sequencialmente para evitar estouro de memória em dispositivos com menos recursos
      for (const file of sortedFiles) {
        if (cancelRef.current) throw new Error("Operação cancelada.");
        
        console.log(`[App] Extraindo: ${file.name}`);
        setExtractionProgress({ current: 0, total: 1, fileName: file.name });
        
        const result = await extractPDFContent(file, (page, total) => {
          setExtractionProgress({ current: page, total, fileName: file.name });
        });
        
        combinedText += `\n\n--- ARQUIVO: ${file.name} ---\n${result.text}`;
        allMetadata.push({ ...result.metadata, fileName: file.name });
      }

      if (cancelRef.current) throw new Error("Operação cancelada pelo usuário.");

      console.log(`[App] Texto total extraído: ${combinedText.length} caracteres. Iniciando IA...`);
      if (combinedText.length < 100) {
        throw new Error("O texto extraído dos PDFs é insuficiente para análise. Verifique se os arquivos possuem camada de texto (OCR).");
      }
      
      setExtractionProgress({ current: 0, total: 0, fileName: "Analisando com IA..." });
      
      const structuredData = await parseProcessFromPDFText(combinedText);
      
      if (cancelRef.current) return;
      
      if (!structuredData || (!structuredData.events && !structuredData.processNumber)) {
        console.error("[App] IA retornou dados vazios:", structuredData);
        throw new Error("A IA não conseguiu extrair informações úteis dos documentos. O Gemini não identificou marcos processuais claros.");
      }
      
      console.log("[App] Dados estruturados recebidos da IA:", structuredData);
      
      const hasEvents = structuredData.events && structuredData.events.length > 0;

      setData(prev => {
        try {
          // Fallback para dateOfFact se a IA não encontrar mas houver eventos
          const finalDateOfFact = structuredData.dateOfFact || (hasEvents ? structuredData.events![0].date : prev.dateOfFact);
          
          const newData = {
            ...prev,
            ...structuredData,
            dateOfFact: finalDateOfFact,
            events: hasEvents ? structuredData.events as ProcessEvent[] : prev.events,
            pdfMetadata: allMetadata
          };
          console.log("[App] Estado 'data' atualizado com sucesso.");
          return newData;
        } catch (err) {
          console.error("[App] Erro ao atualizar estado 'data':", err);
          return prev;
        }
      });

      if (!structuredData.processNumber || structuredData.processNumber === "Não Identificado") {
        setNotification({ message: "Aviso: A IA não conseguiu identificar o número do processo ou dados básicos. Verifique se o PDF contém texto legível.", type: 'warning' });
      } else if (structuredData.isAnalysable === false) {
        setNotification({ message: "Atenção: A IA identificou que os documentos podem não conter dados suficientes para uma análise completa de prescrição.", type: 'warning' });
      } else if (!hasEvents) {
        setNotification({ message: "Aviso: O processo foi identificado, mas nenhum marco interruptivo (evento) foi extraído automaticamente. Verifique o documento ou adicione eventos manualmente.", type: 'warning' });
      } else {
        setNotification({ message: `${files.length} PDF(s) processado(s)! Dados preenchidos no layout.`, type: 'success' });
      }

    } catch (error: any) {
      console.error(error);
      const msg = error.message.includes("digitalizada") 
        ? error.message 
        : "Falha na interpretação dos documentos. Certifique-se de que os PDFs são pesquisáveis e contêm o histórico processual.";
      setNotification({ message: "Erro ao processar PDF: " + msg, type: 'error' });
    } finally {
      setExtractingPDF(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const generateTimelinePDF = async () => {
    const element = document.getElementById('timeline-container');
    if (!element) {
      setNotification({ message: "Para gerar o PDF, primeiro carregue os dados do processo.", type: 'warning' });
      return;
    }

    setLoadingAI(true);
    console.log("[PDF] Iniciando geração do PDF da Linha do Tempo...");
    
    try {
      // Pequeno delay para garantir que o DOM está estável
      await new Promise(resolve => setTimeout(resolve, 500));

      const canvas = await html2canvas(element, {
        scale: 2,
        useCORS: true,
        logging: true,
        backgroundColor: '#ffffff',
        windowWidth: element.scrollWidth,
        windowHeight: element.scrollHeight,
        onclone: (clonedDoc) => {
          const clonedElement = clonedDoc.getElementById('timeline-container');
          if (clonedElement) {
            clonedElement.style.height = 'auto';
            clonedElement.style.overflow = 'visible';
          }
        }
      });
      
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      
      // Margens Padrão Ofício (Manual PR)
      const marginL = 30;
      const marginR = 15;
      const marginT = 20;
      const marginB = 20;
      const contentWidth = pdfWidth - marginL - marginR;
      
      const imgProps = pdf.getImageProperties(imgData);
      const imgHeight = (imgProps.height * contentWidth) / imgProps.width;
      
      // Cabeçalho (Simplificado conforme Manual)
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(12);
      pdf.text("MINISTÉRIO DO TURISMO", pdfWidth / 2, marginT + 5, { align: 'center' });
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(10);
      pdf.text("Secretaria Executiva", pdfWidth / 2, marginT + 10, { align: 'center' });
      pdf.text("Coordenação de Tomada de Contas Especial", pdfWidth / 2, marginT + 15, { align: 'center' });
      
      pdf.setFontSize(14);
      pdf.setFont("helvetica", "bold");
      pdf.text("LINHA DO TEMPO PROCESSUAL", pdfWidth / 2, marginT + 30, { align: 'center' });
      
      pdf.setFontSize(10);
      pdf.setFont("helvetica", "normal");
      pdf.text(`Processo: ${data.processNumber || 'Não Identificado'}`, marginL, marginT + 40);
      pdf.text(`Data de Emissão: ${new Date().toLocaleDateString('pt-BR')}`, pdfWidth - marginR, marginT + 40, { align: 'right' });

      let heightLeft = imgHeight;
      let position = marginT + 50; 

      // Add first page content
      pdf.addImage(imgData, 'PNG', marginL, position, contentWidth, imgHeight);
      heightLeft -= (pdfHeight - position - marginB);

      // Add subsequent pages if content is too long
      while (heightLeft > 0) {
        pdf.addPage();
        const shift = imgHeight - heightLeft;
        pdf.addImage(imgData, 'PNG', marginL, marginT - shift, contentWidth, imgHeight);
        heightLeft -= (pdfHeight - marginT - marginB);
        
        // Page number (Manual PR Rule 5.1.9)
        pdf.setFontSize(10);
        pdf.text(`${pdf.getNumberOfPages()}`, pdfWidth / 2, pdfHeight - 10, { align: 'center' });
      }
      
      pdf.save(`SIACT_Linha_do_Tempo_${data.processNumber || 'Processo'}.pdf`);
      console.log("[PDF] PDF gerado com sucesso.");
      setNotification({ message: "PDF da Linha do Tempo gerado com sucesso!", type: 'success' });
    } catch (error) {
      console.error("Erro ao gerar PDF:", error);
      setNotification({ message: "Erro técnico ao gerar o PDF. Tente novamente ou use a função de impressão do navegador (Ctrl+P).", type: 'error' });
    } finally {
      setLoadingAI(false);
    }
  };

  const generateOpinionPDF = async () => {
    if (!analysis?.aiParecer) {
      setNotification({ message: "Gere a minuta primeiro.", type: 'warning' });
      return;
    }

    setLoadingAI(true);
    console.log("[PDF] Gerando PDF da Minuta (Padrão Ofício)...");

    try {
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      
      const marginL = 30;
      const marginR = 15;
      const marginT = 20;
      const marginB = 20;
      const contentWidth = pdfWidth - marginL - marginR;

      // Cabeçalho
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(12);
      pdf.text("MINISTÉRIO DO TURISMO", pdfWidth / 2, marginT + 5, { align: 'center' });
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(10);
      pdf.text("Secretaria Executiva", pdfWidth / 2, marginT + 10, { align: 'center' });
      pdf.text("Coordenação de Tomada de Contas Especial", pdfWidth / 2, marginT + 15, { align: 'center' });

      // Local e Data (Alinhado à Direita)
      const today = new Date();
      const months = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
      const dateStr = `Brasília, ${today.getDate()} de ${months[today.getMonth()]} de ${today.getFullYear()}.`;
      pdf.text(dateStr, pdfWidth - marginR, marginT + 30, { align: 'right' });

      // Texto da Minuta
      pdf.setFontSize(12);
      const splitText = pdf.splitTextToSize(analysis.aiParecer, contentWidth);
      
      let y = marginT + 45;
      for (let i = 0; i < splitText.length; i++) {
        if (y > pdfHeight - marginB) {
          pdf.addPage();
          y = marginT + 10;
          // Page number
          pdf.setFontSize(10);
          pdf.text(`${pdf.getNumberOfPages()}`, pdfWidth / 2, pdfHeight - 10, { align: 'center' });
          pdf.setFontSize(12);
        }
        
        pdf.text(splitText[i], marginL, y);
        y += 6; // Spacing
      }

      pdf.save(`SIACT_Minuta_${data.processNumber || 'Processo'}.pdf`);
      setNotification({ message: "PDF da Minuta gerado com sucesso!", type: 'success' });
    } catch (error) {
      console.error("Erro ao gerar PDF da Minuta:", error);
      setNotification({ message: "Erro ao gerar PDF.", type: 'error' });
    } finally {
      setLoadingAI(false);
    }
  };

  const handleExport = (format: 'json' | 'txt' | 'docx') => {
    if (!analysis) return;
    const filename = `SIACT_${data.processNumber || 'Parecer'}`;
    
    if (format === 'json') {
      downloadFile(JSON.stringify({ data, analysis }, null, 2), `${filename}.json`, 'application/json');
    } else if (format === 'txt') {
      downloadFile(generateTXT(data, analysis), `${filename}.txt`, 'text/plain');
    } else if (format === 'docx') {
      downloadFile(generateHTMLDoc(data, analysis), `${filename}.doc`, 'application/msword');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-20">
      {/* Header */}
      <header className="bg-slate-900 text-white shadow-lg sticky top-0 z-50">
        <div className="container mx-auto px-4 py-4 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <ShieldCheck className="w-8 h-8 text-blue-400" />
            <div>
              <h1 className="text-xl font-bold tracking-tight">
                {data.processNumber ? `Processo: ${data.processNumber}` : 'SIACT - Analisador de Prescrição'}
              </h1>
              <p className="text-[10px] text-slate-500">v3.14 - Atualizado</p>
              <p className="text-xs text-slate-400">IN TCU nº 98/2024 & Portaria TCU nº 121/2025</p>
            </div>
          </div>
          
            <nav className="flex gap-2 bg-slate-800/50 p-1 rounded-xl border border-slate-700">
              <button 
                onClick={() => fileInputRef.current?.click()}
                className="px-4 py-2.5 rounded-lg text-sm font-bold transition flex items-center gap-2 shadow-sm text-blue-400 hover:bg-slate-700 hover:text-white border border-slate-700"
              >
                <FileUp className="w-4 h-4" /> IMPORTAR PDF
              </button>
              <div className="w-px h-8 bg-slate-700 mx-1 self-center"></div>
              <button 
                onClick={() => setActiveTab('analysis')}
              className={`px-6 py-2.5 rounded-lg text-sm font-bold transition flex items-center gap-2 shadow-sm ${activeTab === 'analysis' ? 'bg-blue-600 text-white ring-2 ring-blue-400/20' : 'text-slate-300 hover:bg-slate-700 hover:text-white'}`}
            >
              <BarChart3 className="w-4 h-4" /> Análise Técnica
            </button>
            <button 
              onClick={() => setActiveTab('chat')}
              className={`px-6 py-2.5 rounded-lg text-sm font-bold transition flex items-center gap-2 shadow-sm ${activeTab === 'chat' ? 'bg-blue-600 text-white ring-2 ring-blue-400/20' : 'text-slate-300 hover:bg-slate-700 hover:text-white'}`}
            >
              <MessageCircle className="w-4 h-4" /> Chat Assistente
              {data.processNumber && <span className="flex h-2 w-2 rounded-full bg-emerald-400 animate-pulse"></span>}
            </button>
            <button 
              onClick={() => setIsResetModalOpen(true)}
              className="px-6 py-2.5 rounded-lg text-sm font-bold transition flex items-center gap-2 shadow-sm text-red-400 hover:bg-red-900/20 hover:text-red-300 border border-red-900/30 ml-4"
            >
              <RotateCcw className="w-4 h-4" /> NOVA ANÁLISE
            </button>
            <button 
              onClick={() => setIsInfoModalOpen(true)}
              className="px-6 py-2.5 rounded-lg text-sm font-bold transition flex items-center gap-2 shadow-sm text-slate-300 hover:bg-slate-700 hover:text-white border border-slate-700"
            >
              <Info className="w-4 h-4" /> GUIA E INFORMAÇÕES
            </button>
          </nav>
        </div>
      </header>

      <InfoModal isOpen={isInfoModalOpen} onClose={() => setIsInfoModalOpen(false)} />

      {/* Notification Toast */}
      {notification && (
        <div className={`fixed top-20 right-4 z-[100] max-w-md p-4 rounded-xl shadow-2xl border flex items-start gap-3 animate-in slide-in-from-right duration-300 ${
          notification.type === 'error' ? 'bg-red-50 border-red-200 text-red-800' :
          notification.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' :
          notification.type === 'warning' ? 'bg-amber-50 border-amber-200 text-amber-800' :
          'bg-blue-50 border-blue-200 text-blue-800'
        }`}>
          <div className="mt-0.5">
            {notification.type === 'error' ? <AlertTriangle className="w-5 h-5 text-red-600" /> :
             notification.type === 'success' ? <CheckCircle2 className="w-5 h-5 text-emerald-600" /> :
             notification.type === 'warning' ? <AlertTriangle className="w-5 h-5 text-amber-600" /> :
             <Info className="w-5 h-5 text-blue-600" />}
          </div>
          <div className="flex-1">
            <p className="text-sm font-medium whitespace-pre-wrap">{notification.message}</p>
          </div>
          <button onClick={() => setNotification(null)} className="text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <main className="container mx-auto px-4 py-8">
        
        {activeTab === 'chat' ? (
          <div className="max-w-4xl mx-auto">
             <ChatInterface data={data} analysis={analysis} />
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Left Column: Data Entry */}
            <div className="lg:col-span-4 space-y-6">

              {/* Upload Card */}
              <div className="bg-blue-50 p-6 rounded-xl shadow-sm border border-blue-200">
                <h2 className="text-lg font-semibold mb-2 text-blue-900 flex items-center gap-2">
                  <FileUp className="w-5 h-5" /> Importação Automática
                </h2>
                <p className="text-xs text-blue-700 mb-4">
                  Carregue um ou mais PDFs do processo para extração via IA (Gemini). A identificação de fase (Execução/Prestação de Contas/TCE) será automática.
                </p>
                
                <input 
                  type="file" 
                  accept="application/pdf"
                  multiple
                  ref={fileInputRef}
                  onChange={handleFileUpload}
                  className="hidden"
                />
                
                <button 
                  onClick={() => fileInputRef.current?.click()}
                  disabled={extractingPDF}
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-lg font-medium transition flex items-center justify-center gap-2 shadow-sm"
                >
                  {extractingPDF ? (
                    <div className="flex flex-col items-center gap-2">
                      <div className="flex items-center gap-2">
                        <Loader2 className="w-5 h-5 animate-spin" /> 
                        <span>{extractionProgress?.fileName === "Analisando com IA..." ? "Minerando com IA..." : "Extraindo PDFs..."}</span>
                      </div>
                      {extractionProgress && extractionProgress.total > 0 && (
                        <div className="w-full bg-blue-200 h-1.5 rounded-full mt-1 overflow-hidden">
                          <div 
                            className="bg-white h-full transition-all duration-300" 
                            style={{ width: `${(extractionProgress.current / extractionProgress.total) * 100}%` }}
                          ></div>
                        </div>
                      )}
                      {extractionProgress && extractionProgress.fileName !== "Analisando com IA..." && (
                        <span className="text-[10px] opacity-80 truncate max-w-[200px]">
                          {extractionProgress.fileName} (Pág {extractionProgress.current}/{extractionProgress.total})
                        </span>
                      )}
                    </div>
                  ) : (
                    <>
                      <FileUp className="w-5 h-5" /> Selecionar PDF(s)
                    </>
                  )}
                </button>
              </div>
              
              {/* Process Metadata Card */}
              <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                <h2 className="text-lg font-semibold mb-4 text-slate-800 border-b pb-2">1. Dados do Processo</h2>
                
                {data.pdfMetadata && data.pdfMetadata.length > 0 && (
                    <div className="mb-4 bg-slate-50 p-3 rounded text-xs text-slate-600 border border-slate-100 flex flex-col gap-2">
                        <h3 className="font-semibold text-slate-700 flex items-center gap-1 mb-1">
                          <FileText className="w-3 h-3" /> Arquivos Identificados ({data.pdfMetadata.length})
                        </h3>
                        <div className="max-h-32 overflow-y-auto space-y-2">
                          {data.pdfMetadata.map((meta: any, idx) => (
                            <div key={idx} className="grid grid-cols-[60px_1fr] gap-x-2 border-b border-slate-200 pb-1 last:border-0">
                              <span className="font-medium text-slate-500">Arquivo:</span> 
                              <span className="truncate font-bold text-slate-700" title={meta.fileName}>{meta.fileName}</span>
                              <span className="font-medium text-slate-500">Título:</span> 
                              <span className="truncate" title={meta.title}>{meta.title || "—"}</span>
                            </div>
                          ))}
                        </div>
                    </div>
                )}

                {data.documentSummary && (
                  <div className="mb-4 bg-blue-50 p-3 rounded text-xs text-blue-800 border border-blue-100">
                    <h3 className="font-bold mb-2 flex items-center gap-1">
                      <FileText className="w-3 h-3" /> Resumo de Unidades Analisadas
                    </h3>
                    <div className="whitespace-pre-wrap font-mono text-[10px] leading-relaxed">
                      {data.documentSummary}
                    </div>
                  </div>
                )}

                {/* Base Normativa Card */}
                <div className="mb-4 p-3 rounded border bg-slate-50 border-slate-200">
                  <h3 className="text-sm font-bold text-slate-700 mb-2 flex items-center gap-2">
                    <Scale className="w-4 h-4 text-slate-600" />
                    Base Normativa Para Análise
                  </h3>
                  <div className="text-[10px] text-slate-600 space-y-2">
                    <div className="bg-white p-1.5 rounded border border-slate-100">
                      <p className="font-bold text-slate-800">Prescrição (Res. 344/22)</p>
                      <p>Principal: 5 anos | Intercorrente: 3 anos (paralisação).</p>
                      <p className="mt-1 text-[9px] italic">Interrupção: Citação, Ato Inequívoco de Apuração, Decisão, Conciliação.</p>
                    </div>
                    <div className="bg-white p-1.5 rounded border border-slate-100">
                      <p className="font-bold text-slate-800">Admissibilidade (IN 98/24)</p>
                      <p>Alçada: &gt; R$ 120k | Temporalidade: &lt; 10 anos.</p>
                    </div>
                    <div className="bg-white p-1.5 rounded border border-slate-100">
                      <p className="font-bold text-slate-800">Banco de Arquivamento (BAP)</p>
                      <p>Obrigatório: Hiato &gt; 5 anos | Teto: R$ 6 Milhões.</p>
                      <p className="mt-1 text-[9px] italic">Impedidos: CGU, Prazo &gt; 2024, Fiscalização ativa.</p>
                    </div>
                  </div>
                </div>

                {/* Status Processual Card inside Form */}
                {data.processPhase && (
                  <div className={`mb-6 p-6 rounded-xl border-2 ${data.isAnalysable ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'} shadow-md`}>
                    <h3 className="text-xl font-bold text-slate-800 mb-4 flex items-center gap-3">
                      {data.isAnalysable ? <CheckCircle2 className="w-6 h-6 text-green-600" /> : <AlertTriangle className="w-6 h-6 text-red-600" />}
                      Status Processual
                    </h3>
                    <div className="text-base text-slate-700 space-y-3">
                      <p className="text-lg"><strong>Fase:</strong> <span className="font-semibold text-slate-900">{data.processPhase}</span></p>
                      {data.prescriptionStartPremise && (
                        <div className="bg-blue-50 p-4 rounded-lg border border-blue-200 mt-3 space-y-2">
                          <p className="font-bold text-blue-900 text-base">Marco Inicial da Prescrição:</p>
                          <p className="italic text-slate-800 text-base">"{data.prescriptionStartPremise}"</p>
                          <p className="text-base"><strong>Data:</strong> <span className="font-semibold">{data.prescriptionStartDate ? new Date(data.prescriptionStartDate + 'T12:00:00').toLocaleDateString('pt-BR') : 'Não identificada'}</span></p>
                        </div>
                      )}
                      <p className="text-lg"><strong>Situação:</strong> <span className="font-semibold text-slate-900">{data.isTCE ? "TCE Já Instaurada" : "Fase Pré-TCE"}</span></p>
                      {!data.isAnalysable && <p className="text-red-600 font-bold mt-2 text-lg">Atenção: Documentos parecem inaptos para análise completa.</p>}
                      {data.humanSuggestions && data.humanSuggestions.length > 0 && (
                        <div className="mt-4 pt-4 border-t border-slate-200">
                          <p className="font-bold text-amber-700 flex items-center gap-2 text-base">
                            <Info className="w-4 h-4" /> Sugestões para Conferência:
                          </p>
                          <ul className="list-disc list-inside text-sm text-amber-800 space-y-1 mt-2">
                            {data.humanSuggestions.map((s, i) => <li key={i} className="leading-relaxed">{s}</li>)}
                          </ul>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-600 mb-1">Número do Processo</label>
                    <input 
                      type="text" 
                      className="w-full p-2 border border-slate-300 rounded focus:ring-2 focus:ring-blue-500 outline-none transition bg-slate-50 focus:bg-white"
                      placeholder="Ex: 000.123/2023-0"
                      value={data.processNumber}
                      onChange={e => setData({...data, processNumber: e.target.value})}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-600 mb-1">Valor Atualizado (R$)</label>
                    <input 
                      type="number" 
                      className="w-full p-2 border border-slate-300 rounded focus:ring-2 focus:ring-blue-500 outline-none transition bg-slate-50 focus:bg-white"
                      placeholder="0,00"
                      value={data.debtValue || ''}
                      onChange={e => setData({...data, debtValue: parseFloat(e.target.value)})}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-600 mb-1">Data do Fato Gerador</label>
                    <input 
                      type="date" 
                      className="w-full p-2 border border-slate-300 rounded focus:ring-2 focus:ring-blue-500 outline-none transition bg-slate-50 focus:bg-white"
                      value={data.dateOfFact}
                      onChange={e => setData({...data, dateOfFact: e.target.value})}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-600 mb-1 text-blue-700">Data Início Prescrição (Marco Inicial)</label>
                    <input 
                      type="date" 
                      className="w-full p-2 border border-blue-200 rounded focus:ring-2 focus:ring-blue-500 outline-none transition bg-blue-50 focus:bg-white"
                      value={data.prescriptionStartDate}
                      onChange={e => setData({...data, prescriptionStartDate: e.target.value})}
                    />
                    <p className="text-[10px] text-slate-500 mt-1 italic">Se vazio, o sistema usará a data do fato gerador.</p>
                  </div>
                </div>
              </div>

              {/* BAP Practical Guide Summary Card */}
              <BAPGuideCard onOpenFullGuide={() => setIsInfoModalOpen(true)} />

              {/* Add Event Card */}
              <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                <div className="flex items-center justify-between mb-4 border-b pb-2">
                  <h2 className="text-lg font-semibold text-slate-800">2. Adicionar Evento Manual</h2>
                  <div className="group relative">
                    <Info className="w-4 h-4 text-slate-400 cursor-help" />
                    <div className="absolute right-0 bottom-full mb-2 w-64 p-2 bg-slate-800 text-white text-[10px] rounded shadow-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50">
                      Use esta seção para adicionar marcos que a IA não identificou automaticamente ou para ajustar datas e descrições conforme sua conferência manual.
                    </div>
                  </div>
                </div>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-600 mb-1">Data do Evento</label>
                    <input 
                      type="date" 
                      className="w-full p-2 border border-slate-300 rounded focus:ring-2 focus:ring-blue-500 outline-none"
                      value={newEvent.date}
                      onChange={e => setNewEvent({...newEvent, date: e.target.value})}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-600 mb-1">Descrição</label>
                    <textarea 
                      className="w-full p-2 border border-slate-300 rounded focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                      rows={3}
                      placeholder="Ex: Nota Técnica nº 45/2024 analisando as contas..."
                      value={newEvent.description}
                      onChange={e => setNewEvent({...newEvent, description: e.target.value})}
                    />
                  </div>
                  
                  <div className="flex gap-2">
                     <button 
                      onClick={classifyEventWithAI}
                      disabled={loadingAI}
                      className="flex-1 bg-purple-50 text-purple-700 border border-purple-200 px-3 py-2 rounded text-sm font-medium hover:bg-purple-100 transition flex items-center justify-center gap-2"
                    >
                      <Brain className="w-4 h-4" />
                      {loadingAI ? 'Analisando...' : 'Classificar com IA'}
                    </button>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-600 mb-1">Localização (Pág/SEI)</label>
                    <input 
                      type="text" 
                      className="w-full p-2 border border-slate-300 rounded focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                      placeholder="Ex: Pág. 15 (SEI 1234567)"
                      value={newEvent.location || ''}
                      onChange={e => setNewEvent({...newEvent, location: e.target.value})}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-600 mb-1">Tipo de Evento</label>
                    <select 
                      className="w-full p-2 border border-slate-300 rounded focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                      value={newEvent.type}
                      onChange={e => setNewEvent({...newEvent, type: e.target.value as EventType})}
                    >
                      {Object.entries(EVENT_LABELS).map(([key, label]) => (
                        <option key={key} value={key}>{label}</option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-2">
                    <input 
                      type="checkbox" 
                      id="interruptive"
                      checked={newEvent.isInterruptive}
                      onChange={e => setNewEvent({...newEvent, isInterruptive: e.target.checked})}
                      className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
                    />
                    <label htmlFor="interruptive" className="text-sm text-slate-700">Marco Interruptivo?</label>
                  </div>

                  <button 
                    onClick={handleAddEvent}
                    className="w-full bg-blue-600 text-white py-2 rounded font-medium hover:bg-blue-700 transition flex items-center justify-center gap-2"
                  >
                    <Plus className="w-5 h-5" /> Adicionar à Linha do Tempo
                  </button>
                </div>
              </div>
            </div>

            {/* Center: Timeline */}
            <div className="lg:col-span-4">
              <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 min-h-[500px]">
                <div className="flex justify-between items-center mb-6 border-b pb-2">
                  <h2 className="text-lg font-semibold text-slate-800">Linha do Tempo</h2>
                  <div className="flex items-center gap-2">
                    {data.events.length > 0 && (
                      <button 
                        onClick={generateTimelinePDF}
                        className="text-xs bg-blue-50 text-blue-600 px-2 py-1 rounded hover:bg-blue-100 transition flex items-center gap-1 font-bold"
                        title="Exportar Linha do Tempo para PDF"
                      >
                        <Printer className="w-3 h-3" /> GERAR PDF
                      </button>
                    )}
                    <span className="text-xs bg-slate-100 text-slate-600 px-2 py-1 rounded">
                      {data.events.length} eventos
                    </span>
                  </div>
                </div>
                
                {data.dateOfFact || (data.events && data.events.length > 0) ? (
                  <div id="timeline-container">
                    <Timeline 
                      events={data.events} 
                      factDate={data.dateOfFact || (data.events.length > 0 ? data.events[0].date : '')} 
                      prescriptionStartDate={data.prescriptionStartDate}
                    />
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center h-80 text-slate-400 border-2 border-dashed border-slate-100 rounded-xl bg-slate-50/50">
                    <div className="bg-white p-4 rounded-full shadow-sm mb-4">
                      <FileUp className="w-10 h-10 text-blue-500 opacity-40" />
                    </div>
                    <p className="text-sm font-medium text-slate-500 mb-1">Nenhum dado carregado</p>
                    <p className="text-xs text-slate-400 mb-6 text-center max-w-[250px]">
                      Defina a data do fato gerador manualmente ou importe os arquivos do processo para iniciar a análise.
                    </p>
                    <div className="flex flex-col sm:flex-row gap-3">
                      <button 
                        onClick={() => fileInputRef.current?.click()}
                        className="px-6 py-2.5 bg-blue-600 text-white rounded-lg font-bold hover:bg-blue-700 transition shadow-md flex items-center gap-2"
                      >
                        <FileUp className="w-4 h-4" /> Importar Documento (PDF)
                      </button>
                      <button 
                        onClick={() => setIsInfoModalOpen(true)}
                        className="px-6 py-2.5 bg-white text-slate-700 border border-slate-200 rounded-lg font-bold hover:bg-slate-50 transition shadow-sm flex items-center gap-2"
                      >
                        <BookOpen className="w-4 h-4 text-blue-500" /> Ver Guia Prático
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Right: Analysis Results */}
            <div className="lg:col-span-4 space-y-6">
              {/* Conferência e Suporte Card */}
              <div className="bg-emerald-50 p-4 rounded-xl border border-emerald-200 shadow-sm">
                <h3 className="text-sm font-bold text-emerald-900 flex items-center gap-2 mb-2">
                  <CheckCircle2 className="w-4 h-4" /> Suporte à Conferência Humana
                </h3>
                <p className="text-[11px] text-emerald-800 leading-relaxed">
                  Utilize a <strong>Análise Técnica</strong> para verificar hiatos e a <strong>Minuta de Parecer</strong> para fundamentação. O <strong>Chat Assistente</strong> está ativo para tirar dúvidas sobre documentos específicos, páginas e números SEI identificados.
                </p>
              </div>

              <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 sticky top-24">
                 <div className="flex justify-between items-center mb-6 border-b pb-2">
                  <h2 className="text-lg font-semibold text-slate-800">Resultado da Análise</h2>
                  {analysis && (
                     <button 
                      onClick={() => {
                        setData(INITIAL_DATA);
                        setAnalysis(null);
                      }} 
                      className="text-slate-400 hover:text-red-500"
                      title="Resetar"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {!analysis ? (
                   <div className="text-center py-10 text-slate-500">
                     {extractingPDF ? (
                       <div className="flex flex-col items-center gap-4">
                         <Loader2 className="w-12 h-12 animate-spin text-blue-500 opacity-20" />
                         <p className="animate-pulse">Processando documentos e minerando dados...</p>
                         <p className="text-xs opacity-60">Isso pode levar alguns segundos dependendo do volume de páginas.</p>
                       </div>
                     ) : (
                       "Preencha os dados ou carregue um PDF para visualizar a análise."
                     )}
                   </div>
                ) : (
                  <div className="space-y-4">
                    <AnalysisResultCard title="1. Admissibilidade" result={analysis.admissibility} />
                    {analysis.admissibility.passed && (
                      <>
                        <AnalysisResultCard title="2. Prescrição" result={analysis.prescription} />
                        {analysis.validation && <AnalysisResultCard title="3. Análise e Validação" result={analysis.validation} />}
                        <AnalysisResultCard title="4. BAP (Baixo Valor)" result={analysis.bapEligibility} />
                      </>
                    )}

                    <div className="mt-8 pt-6 border-t border-slate-200">
                      <h3 className="font-semibold text-slate-800 mb-2 flex items-center gap-2">
                        <Brain className="w-5 h-5 text-purple-600" />
                        Minuta de Parecer
                      </h3>
                      
                      {!analysis.aiParecer ? (
                        <button 
                          onClick={generateFullOpinion}
                          disabled={loadingAI}
                          className="w-full py-3 border-2 border-purple-100 text-purple-700 bg-purple-50 rounded-lg hover:bg-purple-100 transition font-medium text-sm flex items-center justify-center gap-2"
                        >
                          {loadingAI ? 'Gerando Minuta com Gemini 3 Pro...' : 'Gerar Minuta de Parecer'}
                        </button>
                      ) : (
                        <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
                          <div className="bg-slate-50 p-4 rounded text-sm text-slate-700 font-mono whitespace-pre-wrap max-h-96 overflow-y-auto border border-slate-200">
                            {analysis.aiParecer}
                          </div>
                          
                          {/* Export Buttons */}
                          <div className="mt-4 grid grid-cols-4 gap-2">
                             <button onClick={() => handleExport('txt')} className="flex items-center justify-center gap-1 text-xs font-medium py-2 border rounded hover:bg-slate-50">
                               <FileText className="w-3 h-3" /> TXT
                             </button>
                             <button onClick={() => handleExport('json')} className="flex items-center justify-center gap-1 text-xs font-medium py-2 border rounded hover:bg-slate-50">
                               <FileText className="w-3 h-3" /> JSON
                             </button>
                             <button onClick={() => handleExport('docx')} className="flex items-center justify-center gap-1 text-xs font-medium py-2 border rounded hover:bg-slate-50 text-blue-700 border-blue-200 bg-blue-50">
                               <FileText className="w-3 h-3" /> DOCX
                             </button>
                             <button onClick={generateOpinionPDF} className="flex items-center justify-center gap-1 text-xs font-medium py-2 border rounded hover:bg-slate-50 text-red-700 border-red-200 bg-red-50">
                               <FileText className="w-3 h-3" /> PDF
                             </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

      </main>

      {/* Loading Overlay */}
      {(extractingPDF || loadingAI) && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[200] flex items-center justify-center p-4">
          <div className="bg-white p-8 rounded-2xl shadow-2xl max-w-sm w-full text-center">
            <div className="relative w-20 h-20 mx-auto mb-6">
              <div className="absolute inset-0 border-4 border-blue-100 rounded-full"></div>
              <div className="absolute inset-0 border-4 border-blue-600 rounded-full border-t-transparent animate-spin"></div>
              <Brain className="absolute inset-0 m-auto w-8 h-8 text-blue-600 animate-pulse" />
            </div>
            <h3 className="text-xl font-bold text-slate-800 mb-2">
              {extractingPDF ? 'Analisando Documentos...' : 'Gerando Parecer...'}
            </h3>
            <p className="text-sm text-slate-500 leading-relaxed">
              {extractingPDF 
                ? 'O Gemini 3.1 Pro está minerando os arquivos em busca de marcos interruptivos e dados processuais. Isso pode levar alguns segundos.' 
                : 'A IA está redigindo a fundamentação jurídica baseada nas normas do TCU.'}
            </p>
            
            {extractingPDF && (
              <button 
                onClick={() => {
                  cancelRef.current = true;
                  setExtractingPDF(false);
                }}
                className="mt-6 text-xs text-slate-400 hover:text-red-500 transition underline underline-offset-4"
              >
                Cancelar Operação
              </button>
            )}
          </div>
        </div>
      )}
      {/* Reset Confirmation Modal */}
      {isResetModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[200] flex items-center justify-center p-4">
          <div className="bg-white p-6 rounded-2xl shadow-2xl max-w-md w-full animate-in fade-in zoom-in-95 duration-200">
            <div className="flex justify-between items-start mb-4">
              <h3 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                <AlertTriangle className="w-6 h-6 text-amber-500" />
                Iniciar Nova Análise
              </h3>
              <button onClick={() => setIsResetModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <p className="text-slate-600 mb-6 leading-relaxed">
              Você está prestes a limpar todos os dados da análise atual. Deseja salvar um backup dos dados antes de continuar?
            </p>
            
            <div className="flex flex-col gap-3">
              <button 
                onClick={() => {
                  handleExport('json');
                  setTimeout(() => {
                    setData(INITIAL_DATA);
                    setAnalysis(null);
                    setActiveTab('analysis');
                    setIsResetModalOpen(false);
                  }, 500);
                }}
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold shadow-sm flex items-center justify-center gap-2 transition"
              >
                <Save className="w-4 h-4" /> Salvar Backup (JSON) e Iniciar
              </button>
              
              <button 
                onClick={() => {
                  setData(INITIAL_DATA);
                  setAnalysis(null);
                  setActiveTab('analysis');
                  setIsResetModalOpen(false);
                }}
                className="w-full py-3 bg-red-50 text-red-700 border border-red-200 hover:bg-red-100 rounded-lg font-bold transition"
              >
                Iniciar Sem Salvar
              </button>
              
              <button 
                onClick={() => setIsResetModalOpen(false)}
                className="w-full py-2 text-slate-500 hover:text-slate-700 text-sm font-medium transition"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Access Code Overlay */}
      {!isAuthorized && (
        <div className="fixed inset-0 bg-slate-900 z-[300] flex items-center justify-center p-4">
          <div className="bg-white p-8 rounded-2xl shadow-2xl max-w-md w-full text-center">
            <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-6">
              <Lock className="w-8 h-8 text-blue-600" />
            </div>
            <h2 className="text-2xl font-bold text-slate-800 mb-2">Acesso Restrito</h2>
            <p className="text-slate-500 mb-8">
              Este sistema está em fase de testes para um grupo selecionado. Por favor, insira o código de acesso fornecido.
            </p>
            <div className="space-y-4">
              <input 
                type="password"
                placeholder="Código de Acesso"
                className="w-full p-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-center text-lg tracking-widest"
                value={accessCodeInput}
                onChange={e => setAccessCodeInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleAccessSubmit()}
              />
              <button 
                onClick={handleAccessSubmit}
                className="w-full bg-blue-600 text-white py-3 rounded-lg font-bold hover:bg-blue-700 transition shadow-lg"
              >
                Entrar no Sistema
              </button>
            </div>
            <p className="mt-8 text-xs text-slate-400">
              SIACT-MROSC © 2026 - Sistema Inteligente de Apoio à Análise
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;