import React, { useState, useEffect, useRef } from 'react';
import { useGoogleLogin, googleLogout, GoogleOAuthProvider } from '@react-oauth/google';
import { ShieldCheck, Plus, Brain, Download, RotateCcw, RefreshCw, AlertTriangle, FileUp, Loader2, FileText, MessageCircle, BarChart3, CheckCircle2, Clock, Info, Scale, Save, X, Printer, BookOpen, UserCheck, LayoutDashboard } from 'lucide-react';
import { motion } from 'motion/react';
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import { ProcessData, ProcessEvent, EventType, FinalAnalysis, PDFMetadata } from './types';
import { SYSTEM_VERSION, EVENT_LABELS } from './constants';
import { runFullAnalysis, sortEventsChronologically } from './utils/analisadorPrescricao';
import { analyzeEventNature, generateLegalOpinion, parseProcessFromPDFText, handleMultiFileUpload, prepararDownloadParecer } from './services/geminiService';

// Novas Skills Integradas
import { pdfProcessor } from './src/skills/skill-pdf';
import { auditManager } from './src/skills/skill-audit';
import { geminiGenerator } from './src/skills/skill-quesitos';
import { exportManager, ExportFormat, ReportType } from './src/skills/skill-exportacao';
import Timeline from './components/Timeline';
import AnalysisResultCard from './components/AnalysisResultCard';
import BAPPanel from './components/BAPPanel';
import BAPChecklist from './components/BAPChecklist';
import ChatInterface from './components/ChatInterface';
import InfoModal from './components/InfoModal';
import BAPGuideCard from './components/BAPGuideCard';
import AdminPanel from './components/AdminPanel';
import ProcessDashboard from './components/ProcessDashboard';
import PdfViewer from './components/PdfViewer';
import { DashboardProcess } from './types';

import { Card as AntdCard, Typography, Button } from 'antd';
import { FileTextOutlined, FileWordOutlined, FilePdfOutlined } from '@ant-design/icons';
const { Text } = Typography;
const Card = AntdCard as any;

const OCRLog = ({ errors }: { errors: { page: number; confidence?: number }[] }) => (
  <Card title="Log de Qualidade OCR" size="small" style={{ marginTop: 20, opacity: 0.8 }}>
    {errors.length === 0 ? (
      <Text type="secondary" italic>Nenhuma inconsistência de OCR detectada.</Text>
    ) : (
      errors.map((err, index) => (
        <Text type={err.confidence && err.confidence < 60 ? "danger" : "secondary"} key={index} block className="break-words">
          • Página {err.page}: {err.confidence ? `Confiança ${err.confidence}%` : 'Nitidez baixa'}. 
          {err.confidence && err.confidence < 60 ? " Recomenda-se conferência manual." : " Dados extraídos com sucesso."}
        </Text>
      ))
    )}
  </Card>
);

const INITIAL_DATA: ProcessData = {
  processNumber: '',
  debtValue: 0,
  dateOfFact: '',
  events: [],
  processPhase: '',
  isTCE: false,
  eTceNumber: '',
  pageNumber: '',
  isAnalysable: true,
  prescriptionStartPremise: '',
  prescriptionStartDate: '',
  documentSummary: '',
  bapData: {
    isEligible: false,
    paralysisYears: 0,
    debtBelowLimit: false,
    noCGUCertification: false,
    checklist: []
  }
};

function App() {
  const [activeTab, setActiveTab] = useState<'analysis' | 'chat' | 'dashboard'>('analysis');
  const [isInfoModalOpen, setIsInfoModalOpen] = useState(true);
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const [isPdfViewerOpen, setIsPdfViewerOpen] = useState(false);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [dashboardProcesses, setDashboardProcesses] = useState<DashboardProcess[]>(() => {
    const saved = localStorage.getItem('siact_dashboard_processes');
    return saved ? JSON.parse(saved) : [];
  });
  const [isAdminPanelOpen, setIsAdminPanelOpen] = useState(false);
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState(false);
  const [adminEmail, setAdminEmail] = useState('');
  const [adminLogs, setAdminLogs] = useState<string[]>([]);
  const [adminSnapshots, setAdminSnapshots] = useState<string[]>([]);
  const [adminMetadata, setAdminMetadata] = useState<string>(() => {
    return localStorage.getItem('siact_admin_metadata') || '';
  });
  const [ocrErrors, setOcrErrors] = useState<{ page: number }[]>([]);

  useEffect(() => {
    localStorage.setItem('siact_admin_metadata', adminMetadata);
  }, [adminMetadata]);

  const handleAdminLogout = () => {
    googleLogout();
    setIsAdminAuthenticated(false);
    setAdminEmail('');
    setIsAdminPanelOpen(false);
    setNotification({
      type: 'info',
      message: 'Sessão de Administrador encerrada.'
    });
  };

  const [data, setData] = useState<ProcessData>(INITIAL_DATA);
  const [newEvent, setNewEvent] = useState<Partial<ProcessEvent>>({
    date: '',
    type: EventType.OUTRO_MARCO,
    description: '',
    isInterruptive: true
  });
  const [analysis, setAnalysis] = useState<FinalAnalysis | null>(null);
  const [complianceResult, setComplianceResult] = useState<any>(null);
  const [loadingAI, setLoadingAI] = useState(false);
  const [hasTextForRetry, setHasTextForRetry] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState("Processando...");
  const [notification, setNotification] = useState<{ message: string; type: 'info' | 'error' | 'success' | 'warning' } | null>(null);
  const cancelRef = useRef(false);
  const combinedTextRef = useRef<string>("");
  const combinedMetadataRef = useRef<PDFMetadata[]>([]);
  const notificationTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Auto-dismiss notification
  useEffect(() => {
    if (notification) {
      if (notificationTimeoutRef.current) clearTimeout(notificationTimeoutRef.current);
      
      // Cálculo dinâmico: 4s base + 1s para cada 100 caracteres (mínimo 5s, máximo 20s)
      const messageLength = notification.message.length;
      const displayTime = Math.min(Math.max(4000 + (messageLength / 100) * 1000, 5000), 20000);
      
      notificationTimeoutRef.current = setTimeout(() => {
        setNotification(null);
      }, displayTime);
    }
    return () => {
      if (notificationTimeoutRef.current) clearTimeout(notificationTimeoutRef.current);
    };
  }, [notification]);

  // Auto-analyze when data changes (local deterministic) with debounce
  useEffect(() => {
    const timer = setTimeout(() => {
      // Trigger analysis if we have at least a process number or events
      if (data.processNumber || (data.events && data.events.length > 0)) {
        console.log("[App] Executando análise determinística local (Debounced)...");
        
        let adminSettings = null;
        try {
          if (adminMetadata) adminSettings = JSON.parse(adminMetadata);
        } catch (e) {
          console.warn("Erro ao processar metadados de admin:", e);
        }

        const result = runFullAnalysis(data, adminSettings);
        setAnalysis(prev => ({
          ...result,
          aiParecer: prev?.aiParecer, // Keep AI text if exists
          suggestedQuestions: data.suggestedQuestions || prev?.suggestedQuestions // Keep questions
        }));
      }
    }, 500); // Aguarda 500ms de inatividade para analisar

    return () => clearTimeout(timer);
  }, [data.events, data.debtValue, data.dateOfFact, data.processNumber, adminMetadata]);

  const handleAddEvent = () => {
    if (newEvent.date && newEvent.description) {
      const event: ProcessEvent = {
        id: Date.now().toString(),
        date: newEvent.date!,
        type: newEvent.type || EventType.OUTRO_MARCO,
        description: newEvent.description!,
        isInterruptive: newEvent.isInterruptive ?? true,
        location: newEvent.location,
        seiNumber: newEvent.seiNumber,
        pageNumber: newEvent.pageNumber,
        processNumber: data.processNumber
      };

      setData(prev => ({
        ...prev,
        events: sortEventsChronologically([...prev.events, event])
      }));
      setNewEvent({ date: '', type: EventType.OUTRO_MARCO, description: '', isInterruptive: true, location: '', seiNumber: '', pageNumber: undefined });
    }
  };

  const handleToggleBAPValidation = (id: string) => {
    if (!data.bapData) return;
    
    const updatedChecklist = data.bapData.checklist.map(item => 
      item.id === id ? { ...item, isValidated: !item.isValidated } : item
    );
    
    setData({
      ...data,
      bapData: {
        ...data.bapData,
        checklist: updatedChecklist
      }
    });
  };

  const classifyEventWithAI = async () => {
    if (!newEvent.description) {
      setNotification({ message: "Digite a descrição primeiro.", type: 'warning' });
      return;
    }
    if (!process.env.API_KEY) {
      setNotification({ message: "Erro de Configuração: API Key não detectada.", type: 'error' });
      return;
    }

    setLoadingMessage("Classificando Evento...");
    setLoadingAI(true);
    try {
      const nature = await analyzeEventNature(newEvent.description);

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
    } catch (error: any) {
      console.error("Classification Error:", error);
      setNotification({ message: `Erro na classificação: ${error.message || 'Falha na IA'}`, type: 'error' });
    } finally {
      setLoadingAI(false);
    }
  };

  const generateFullOpinion = async () => {
    if (!analysis) return;
    setLoadingMessage("Gerando Parecer...");
    setLoadingAI(true);
    try {
      const text = await generateLegalOpinion(data, analysis);
      setAnalysis(prev => prev ? ({ ...prev, aiParecer: text }) : null);
    } catch (error: any) {
      console.error("Opinion Generation Error:", error);
      setNotification({ message: `Erro ao gerar parecer: ${error.message || 'Falha na IA'}`, type: 'error' });
    } finally {
      setLoadingAI(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFiles = e.target.files;
    if (!rawFiles || rawFiles.length === 0) return;

    const files = handleMultiFileUpload(Array.from(rawFiles));
    if (files.length === 0) {
      setNotification({ message: "Nenhum arquivo válido selecionado (Limite 90MB).", type: 'warning' });
      return;
    }

    setUploadedFile(files[0]);

    if (!process.env.API_KEY && !process.env.GEMINI_API_KEY) {
      setNotification({ message: "Erro de Configuração: API Key não detectada.", type: 'error' });
      return;
    }

    setLoadingMessage("Processando PDFs...");
    setLoadingAI(true);
    cancelRef.current = false;
    
    try {
      combinedTextRef.current = "";
      combinedMetadataRef.current = [];
      setHasTextForRetry(false);

      for (let i = 0; i < files.length; i++) {
        if (cancelRef.current) break;
        const file = files[i];
        
        const result = await pdfProcessor.processPDF(file, (msg) => {
          setNotification({ message: `Volume ${i + 1}/${files.length}: ${msg}`, type: 'info' });
        });

        if (result.success && result.data) {
          combinedTextRef.current += result.data.rawText;
          combinedMetadataRef.current.push(result.data.metaData as any);
        }
      }

      if (cancelRef.current) {
        setNotification({ message: "Processamento cancelado.", type: 'warning' });
        return;
      }

      // Sort metadata by year extracted from filename
      const extractYear = (filename: string): number => {
        const match = filename.match(/(?:_|\.|-|\/)((?:19|20)\d{2})(?:_|\.|-|\/|$)/);
        if (match) return parseInt(match[1], 10);
        const fallbackMatch = filename.match(/((?:19|20)\d{2})/);
        if (fallbackMatch) return parseInt(fallbackMatch[1], 10);
        return 9999;
      };

      combinedMetadataRef.current.sort((a, b) => {
        const yearA = extractYear(a.fileName || '');
        const yearB = extractYear(b.fileName || '');
        return yearA - yearB;
      });

      setHasTextForRetry(true);
      await performAIAnalysis();
      
    } catch (error: any) {
      console.error("Critical Analysis Error:", error);
      setLoadingAI(false);
      setNotification({ message: `Erro: ${error.message}`, type: 'error' });
    } finally {
      setLoadingAI(false);
      if (e.target) e.target.value = '';
    }
  };

  const performAIAnalysis = async () => {
    if (!combinedTextRef.current) return;
    
    setLoadingMessage("Consolidando análise final...");
    setLoadingAI(true);
    
    try {
      setNotification({ message: "Iniciando análise com IA...", type: 'info' });
      
      const parsedData = await parseProcessFromPDFText(combinedTextRef.current, adminMetadata, (msg) => {
        setNotification({ message: msg, type: 'info' });
      });

      // Skill 1: Análise Determinística de Prescrição
      const fullAnalysis = runFullAnalysis(parsedData as any, adminMetadata);

      // Skill 4: Auditoria & Compliance
      const auditResult = await auditManager.generateComplianceReport(
        parsedData.processNumber || 'N/A',
        parsedData as any,
        fullAnalysis,
        adminMetadata ? JSON.parse(adminMetadata).auditorName || 'Auditor' : 'Auditor',
        'Analista'
      );
      setComplianceResult(auditResult);

      // Skill 3: Gerador de Quesitos IA
      const quesitosResponse = await geminiGenerator.generateByPhase(
        parsedData.processNumber || 'N/A',
        'FINAL_VALIDATION',
        { 
          processData: parsedData, 
          analysisResult: fullAnalysis, 
          findings: auditResult.summary.findings 
        }
      );

      // Mantemos o texto para reprocessamento caso o usuário queira ajustar algo sem re-upload
      setHasTextForRetry(true);
      
      setData(prev => ({
        ...prev,
        ...parsedData,
        pdfMetadata: combinedMetadataRef.current,
        suggestedQuestions: quesitosResponse.quesitos
      }));

      // Salvar no Dashboard
      const newProcess: DashboardProcess = {
        id: Date.now().toString(),
        processNumber: parsedData.processNumber || 'N/A',
        status: fullAnalysis.prescription.status,
        debtValue: parsedData.debtValue || 0,
        lastUpdate: new Date().toISOString(),
        prescriptionRisk: fullAnalysis.prescription.status === 'PRESCRIBED' ? 'high' : 'low'
      };
      setDashboardProcesses(prev => {
        const updated = [newProcess, ...prev].slice(0, 50); // Limite de 50
        localStorage.setItem('siact_dashboard_processes', JSON.stringify(updated));
        return updated;
      });
      
      setNotification({ message: "Análise concluída com sucesso!", type: 'success' });
    } catch (error: any) {
      console.error("AI Analysis Error:", error);
      setNotification({ 
        message: `Falha na IA: ${error.message}. Você pode tentar novamente clicando no botão de reprocessamento.`, 
        type: 'error' 
      });
      throw error;
    } finally {
      setLoadingAI(false);
    }
  };

  const handleRetryAnalysis = async () => {
    if (!combinedTextRef.current) {
      setNotification({ message: "Nenhum texto carregado para reprocessar. Por favor, faça o upload novamente.", type: 'warning' });
      return;
    }
    await performAIAnalysis();
  };


  const generateTimelinePDF = async () => {
    const element = document.getElementById('timeline-container');
    if (!element) {
      setNotification({ message: "Para gerar o PDF, primeiro carregue os dados do processo.", type: 'warning' });
      return;
    }

    setLoadingMessage("Gerando PDF...");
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
          // Fix for oklch colors which html2canvas doesn't support
          const styleTags = clonedDoc.getElementsByTagName('style');
          for (let i = 0; i < styleTags.length; i++) {
            try {
              // Replace oklch(...) with a safe fallback color (gray)
              // This prevents html2canvas from crashing during parsing if any oklch remains
              styleTags[i].innerHTML = styleTags[i].innerHTML.replace(/oklch\([^)]+\)/g, 'rgb(200, 200, 200)');
            } catch (e) {
              console.warn("[PDF] Falha ao limpar oklch de tag de estilo:", e);
            }
          }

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

    setLoadingMessage("Gerando PDF da Minuta...");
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

      const { fileName } = prepararDownloadParecer(data.processNumber || 'Parecer');
      pdf.save(fileName.replace('.docx', '.pdf'));
      setNotification({ message: "PDF da Minuta gerado com sucesso!", type: 'success' });
    } catch (error) {
      console.error("Erro ao gerar PDF da Minuta:", error);
      setNotification({ message: "Erro ao gerar PDF.", type: 'error' });
    } finally {
      setLoadingAI(false);
    }
  };

  const handleExport = async (format: 'pdf' | 'docx' | 'xlsx') => {
    if (!analysis) return;
    setLoadingMessage(`Exportando em ${format.toUpperCase()}...`);
    setLoadingAI(true);
    
    try {
      const request = {
        processNumber: data.processNumber || 'N/A',
        processData: data,
        analysisResult: analysis,
        complianceResult: complianceResult,
        quesitos: data.suggestedQuestions,
        config: {
          format: format === 'pdf' ? ExportFormat.PDF : format === 'docx' ? ExportFormat.DOCX : ExportFormat.XLSX,
          reportType: ReportType.FULL_ANALYSIS,
          includeAppendices: true,
          includeAuditTrail: true,
          includeEvidence: true,
          includeCharts: false,
          signatureRequired: false,
          pageOrientation: 'portrait',
          pageSize: 'A4',
          language: 'pt-BR'
        },
        metadata: {
          auditorName: 'Auditor',
          auditorRole: 'Analista',
          organizationName: 'Ministério do Turismo',
          generatedAt: new Date().toISOString()
        }
      };

      const result = await exportManager.export(request as any);
      if (result.success && result.blob) {
        exportManager.downloadFile(result.blob, result.fileName);
        setNotification({ message: `Exportação ${format.toUpperCase()} concluída!`, type: 'success' });
      } else {
        setNotification({ message: `Erro na exportação: ${result.errors?.join(', ')}`, type: 'error' });
      }
    } catch (error: any) {
      setNotification({ message: `Erro: ${error.message}`, type: 'error' });
    } finally {
      setLoadingAI(false);
    }
  };

  const adminAnalysisResult = analysis ? {
    prescriptionStatus: analysis.prescription.passed ? 'NÃO PRESCRITO' : 'PRESCRITO',
    bapStatus: analysis.bapEligibility.passed ? 'ELEGÍVEL' : 'INELEGÍVEL',
    checklistCount: data.bapData?.checklist.filter(i => i.location !== 'Não localizado').length.toString() || '0',
    checklist: data.bapData?.checklist.map(i => ({
      label: i.itemDescription,
      valor: i.location === 'Não localizado' ? null : i.location
    })) || []
  } : null;

  return (
    <div className="min-h-screen bg-slate-50 pb-20">
      {/* Header */}
      <header className="bg-slate-900 text-white shadow-lg sticky top-0 z-50">
        <div className="container mx-auto px-4 py-4 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <ShieldCheck className="w-8 h-8 text-blue-400" />
            <div>
              <h1 className="text-xl font-bold tracking-tight">SIACT <span className="font-light text-slate-400">| Analisador de Prescrição</span></h1>
              <p className="text-[10px] text-slate-500">{SYSTEM_VERSION} - HIGH SPEED</p>
              <div className="flex flex-col gap-y-0.5 mt-1">
                <p className="text-[9px] text-slate-400 flex items-center gap-1"><span className="w-1 h-1 bg-blue-500 rounded-full"></span> <strong className="text-slate-300">Lei nº 9.873/1999:</strong> Prazos para o exercício de ação punitiva.</p>
                <p className="text-[9px] text-slate-400 flex items-center gap-1"><span className="w-1 h-1 bg-blue-500 rounded-full"></span> <strong className="text-slate-300">Res. TCU nº 344/2022:</strong> Regulamentação da prescrição principal e intercorrente.</p>
                <p className="text-[9px] text-slate-400 flex items-center gap-1"><span className="w-1 h-1 bg-blue-500 rounded-full"></span> <strong className="text-slate-300">IN TCU nº 98/2024:</strong> Critérios de materialidade e admissibilidade.</p>
                <p className="text-[9px] text-slate-400 flex items-center gap-1"><span className="w-1 h-1 bg-blue-500 rounded-full"></span> <strong className="text-slate-300">Portaria TCU nº 121/2025:</strong> Procedimentos para o Banco de Arquivamento (BAP).</p>
              </div>
            </div>
          </div>
          
            <nav className="flex gap-2 bg-slate-800/50 p-1 rounded-xl border border-slate-700">
              <button 
                onClick={() => setActiveTab('dashboard')}
                className={`px-6 py-2.5 rounded-lg text-sm font-bold transition flex items-center gap-2 shadow-sm ${activeTab === 'dashboard' ? 'bg-blue-600 text-white ring-2 ring-blue-400/20' : 'text-slate-300 hover:bg-slate-700 hover:text-white'}`}
              >
                <LayoutDashboard className="w-4 h-4" /> Frota
              </button>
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
            {hasTextForRetry && (
              <button 
                onClick={handleRetryAnalysis}
                className="px-6 py-2.5 rounded-lg text-sm font-bold transition flex items-center gap-2 shadow-sm text-amber-400 hover:bg-amber-900/20 hover:text-amber-300 border border-amber-900/30"
                title="Tentar novamente a análise de IA sem reprocessar os PDFs"
              >
                <RefreshCw className={`w-4 h-4 ${loadingAI ? 'animate-spin' : ''}`} /> REPROCESSAR IA
              </button>
            )}
            <button 
              onClick={() => setIsInfoModalOpen(true)}
              className="px-6 py-2.5 rounded-lg text-sm font-bold transition flex items-center gap-2 shadow-sm text-slate-300 hover:bg-slate-700 hover:text-white border border-slate-700"
            >
              <Info className="w-4 h-4" /> GUIA E INFORMAÇÕES
            </button>
            <a 
              href="https://baplanding-4wdv8y7a.manus.space" 
              target="_blank" 
              rel="noopener noreferrer"
              className="px-6 py-2.5 rounded-lg text-sm font-bold transition flex items-center gap-2 shadow-sm text-blue-400 hover:bg-blue-900/20 hover:text-blue-300 border border-blue-900/30"
            >
              <BookOpen className="w-4 h-4" /> PORTAL BAP
            </a>
            <AdminAuth 
              isAdminAuthenticated={isAdminAuthenticated}
              adminEmail={adminEmail}
              setIsAdminAuthenticated={setIsAdminAuthenticated}
              setAdminEmail={setAdminEmail}
              setNotification={setNotification}
              setIsAdminPanelOpen={setIsAdminPanelOpen}
            />
          </nav>
        </div>
      </header>

      <InfoModal 
        isOpen={isInfoModalOpen} 
        onClose={() => setIsInfoModalOpen(false)} 
        showCloseButton={false}
      />

      <AdminPanel 
        isOpen={isAdminPanelOpen}
        onClose={() => setIsAdminPanelOpen(false)}
        adminEmail={adminEmail}
        logs={adminLogs}
        snapshots={adminSnapshots}
        metadata={adminMetadata}
        analysisResult={adminAnalysisResult}
        onSaveMetadata={(meta) => {
          setAdminMetadata(meta);
          setAdminLogs(prev => [...prev, `Metadados atualizados: ${meta.substring(0, 50)}...`]);
          setNotification({ type: 'success', message: 'Regras de Negócio atualizadas com sucesso.' });
        }}
        onCreateSnapshot={() => {
          const name = `Snapshot_${new Date().toISOString().replace(/[:.]/g, '-')}`;
          setAdminSnapshots(prev => [name, ...prev]);
          setNotification({ type: 'success', message: `Snapshot ${name} criado.` });
        }}
        onLogout={handleAdminLogout}
      />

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

      <main className="w-full">
        <PdfViewer 
          file={uploadedFile} 
          isOpen={isPdfViewerOpen} 
          onClose={() => setIsPdfViewerOpen(false)} 
        />

        {activeTab === 'dashboard' ? (
          <div className="max-w-7xl mx-auto w-full px-4 py-8">
            <ProcessDashboard 
              processes={dashboardProcesses} 
              onSelectProcess={(id) => {
                const p = dashboardProcesses.find(x => x.id === id);
                if (p) setNotification({ message: `Processo ${p.processNumber} selecionado.`, type: 'info' });
                setActiveTab('analysis');
              }} 
            />
          </div>
        ) : activeTab === 'chat' ? (
          <div className="max-w-4xl mx-auto w-full px-4 py-8">
             <ChatInterface data={data} analysis={analysis} />
          </div>
        ) : (
          <div className="main-dashboard-grid">
            {/* Left Column: Data Entry */}
            <div className="col-left-summary space-y-6">

              {/* Process Metadata Card */}
              <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                <div className="flex justify-between items-center border-b pb-2 mb-4">
                  <h2 className="text-lg font-semibold text-slate-800">1. Dados do Processo</h2>
                  <div className="relative">
                    <input 
                      type="file" 
                      accept="application/pdf" 
                      multiple 
                      onChange={handleFileUpload} 
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                      disabled={loadingAI}
                    />
                    <button 
                      disabled={loadingAI}
                      className="siact-btn-primary flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-bold transition disabled:opacity-50"
                    >
                      {loadingAI ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileUp className="w-4 h-4" />}
                      {loadingAI ? 'Analisando...' : 'Extrair de PDF'}
                    </button>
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
                      <p className="text-lg break-words"><strong>Fase:</strong> <span className="font-semibold text-slate-900">{data.processPhase}</span></p>
                      {data.prescriptionStartPremise && (
                        <div className="bg-blue-50 p-4 rounded-lg border border-blue-200 mt-3 space-y-2">
                          <p className="font-bold text-blue-900 text-base break-words">Marco Inicial da Prescrição:</p>
                          <p className="italic text-slate-800 text-base break-words">"{data.prescriptionStartPremise}"</p>
                          <p className="text-base break-words"><strong>Data:</strong> <span className="date-label font-semibold">{data.prescriptionStartDate ? new Date(data.prescriptionStartDate + 'T12:00:00').toLocaleDateString('pt-BR') : 'Não identificada'}</span></p>
                        </div>
                      )}
                      <p className="text-lg break-words"><strong>Situação:</strong> <span className="font-semibold text-slate-900">{data.isTCE ? "TCE Já Instaurada" : "Fase Pré-TCE"}</span></p>
                      
                      {data.isTCE && (
                        <div className="mt-2 pl-4 border-l-2 border-blue-200 flex flex-col gap-1">
                          <p className="text-sm text-slate-600 font-medium">Nº e-TCE: <span className="text-slate-900">{data.eTceNumber || 'Não localizado'}</span></p>
                          <p className="text-sm text-slate-600 font-medium">Processo: <span className="text-slate-900">{data.processNumber || 'Não localizado'}</span></p>
                          <p className="text-sm text-slate-600 font-medium">Página: <span className="text-slate-900">{data.pageNumber || 'Não localizado'}</span></p>
                        </div>
                      )}
                      {!data.isAnalysable && <p className="text-red-600 font-bold mt-2 text-lg break-words">Atenção: Documentos parecem inaptos para análise completa.</p>}
                      {data.humanSuggestions && data.humanSuggestions.length > 0 && (
                        <div className="mt-4 pt-4 border-t border-slate-200">
                          <p className="font-bold text-amber-700 flex items-center gap-2 text-base break-words">
                            <Info className="w-4 h-4" /> Sugestões para Conferência:
                          </p>
                          <ul className="list-disc list-inside text-sm text-amber-800 space-y-1 mt-2">
                            {data.humanSuggestions.map((s, i) => <li key={i} className="leading-relaxed break-words">{s}</li>)}
                          </ul>
                        </div>
                      )}

                      {/* AI Auditor Validation Flags */}
                      {data.validationFlags && (
                        <div className="mt-4 pt-4 border-t border-slate-200">
                          <p className="font-bold text-slate-700 flex items-center gap-2 text-base mb-3">
                            <ShieldCheck className="w-5 h-5 text-blue-600" /> Auditoria de Integridade (IA):
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className={`flex items-center gap-2 p-2 rounded border ${data.validationFlags.pageRepetition ? 'bg-red-50 border-red-200 text-red-700' : 'bg-emerald-50 border-emerald-200 text-emerald-700'}`}>
                              {data.validationFlags.pageRepetition ? <AlertTriangle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
                              <span className="text-xs font-bold">Unicidade de Fólio</span>
                            </div>
                            <div className={`flex items-center gap-2 p-2 rounded border ${data.validationFlags.materialityMismatch ? 'bg-red-50 border-red-200 text-red-700' : 'bg-emerald-50 border-emerald-200 text-emerald-700'}`}>
                              {data.validationFlags.materialityMismatch ? <AlertTriangle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
                              <span className="text-xs font-bold">Consistência de Débito</span>
                            </div>
                            <div className={`flex items-center gap-2 p-2 rounded border ${data.validationFlags.borderlineIntercurrent ? 'bg-amber-50 border-amber-200 text-amber-700' : 'bg-emerald-50 border-emerald-200 text-emerald-700'}`}>
                              {data.validationFlags.borderlineIntercurrent ? <Clock className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
                              <span className="text-xs font-bold">Hiato Crítico (2a 11m)</span>
                            </div>
                            <div className={`flex items-center gap-2 p-2 rounded border ${data.validationFlags.requiresHumanReview ? 'bg-blue-50 border-blue-200 text-blue-700' : 'bg-emerald-50 border-emerald-200 text-emerald-700'}`}>
                              {data.validationFlags.requiresHumanReview ? <UserCheck className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
                              <span className="text-xs font-bold">Revisão Humana</span>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Arquivos Identificados Section */}
                {(data.pdfMetadata && data.pdfMetadata.length > 0) || data.documentSummary ? (
                  <div className="mb-6 bg-slate-50 p-4 rounded-xl border border-slate-200">
                    <h3 className="text-sm font-bold text-slate-700 mb-3 flex items-center gap-2">
                      <FileText className="w-4 h-4 text-slate-500" /> 
                      Análise de Arquivos e Processos
                    </h3>
                    
                    {/* AI Document Summary (Prompt Mestre) */}
                    {data.documentSummary && (
                      <div className="mb-4 bg-white p-3 rounded border border-slate-200">
                        <h4 className="text-xs font-bold text-slate-600 uppercase mb-2">Resumo da Extração (IA):</h4>
                        <div className="text-sm text-slate-700 whitespace-pre-wrap font-mono">
                          {data.documentSummary}
                        </div>
                      </div>
                    )}

                    {/* Raw PDF Metadata */}
                    {data.pdfMetadata && data.pdfMetadata.length > 0 && (
                      <div>
                        <h4 className="text-xs font-bold text-slate-600 uppercase mb-2">Metadados Brutos dos Arquivos:</h4>
                        <div className="space-y-3">
                          {data.pdfMetadata.map((meta, idx) => {
                            // Helper to extract process number from SEI filename
                            const formatProcessNumber = (filename: string) => {
                              const match = filename.match(/(\d{5})\.?(\d{6})_?(\d{4})_?(\d{2})/);
                              if (match) {
                                return `${match[1]}.${match[2]}/${match[3]}-${match[4]}`;
                              }
                              return filename;
                            };
                            
                            return (
                              <div key={idx} className="text-xs border-b border-slate-200 pb-2 last:border-0 last:pb-0">
                                <div className="grid grid-cols-[60px_1fr] gap-1">
                                  <span className="text-slate-500">Processo:</span>
                                  <span className="font-bold text-blue-700">{formatProcessNumber(meta.fileName || '')}</span>
                                  <span className="text-slate-500">Arquivo:</span>
                                  <span className="font-medium text-slate-800 break-all">{meta.fileName}</span>
                                  <span className="text-slate-500">Título:</span>
                                  <span className="text-slate-700">{meta.title || 'Sem Título'}</span>
                                  <span className="text-slate-500">Páginas:</span>
                                  <span className="text-slate-700">{meta.pageCount || 0}</span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                        <div className="mt-3 pt-3 border-t border-slate-200 flex justify-between items-center text-xs font-bold text-slate-700">
                          <span>Total de Páginas (Metadados):</span>
                          <span className="bg-blue-100 text-blue-800 px-2 py-0.5 rounded">{data.pdfMetadata.reduce((acc, curr) => acc + (curr.pageCount || 0), 0)}</span>
                        </div>
                      </div>
                    )}
                  </div>
                ) : null}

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
                      className="siact-btn-primary flex-1 px-3 py-2 rounded text-sm font-medium transition flex items-center justify-center gap-2"
                    >
                      <Brain className="w-4 h-4" />
                      {loadingAI ? 'Analisando...' : 'Classificar com IA'}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-600 mb-1">Doc. SEI</label>
                      <input 
                        type="text" 
                        className="w-full p-2 border border-slate-300 rounded focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                        placeholder="Ex: 1234567"
                        value={newEvent.seiNumber || ''}
                        onChange={e => setNewEvent({...newEvent, seiNumber: e.target.value})}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-600 mb-1">Página (Fólio)</label>
                      <input 
                        type="number" 
                        className="w-full p-2 border border-slate-300 rounded focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                        placeholder="Ex: 45"
                        value={newEvent.pageNumber || ''}
                        onChange={e => setNewEvent({...newEvent, pageNumber: parseInt(e.target.value) || undefined})}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-600 mb-1">Referência Completa (Opcional)</label>
                    <input 
                      type="text" 
                      className="w-full p-2 border border-slate-300 rounded focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                      placeholder="Ex: Doc. SEI 1234567 | Pág. 45 | Parecer"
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
                    className="siact-btn-primary w-full py-2 rounded font-medium transition flex items-center justify-center gap-2"
                  >
                    <Plus className="w-5 h-5" /> Adicionar à Linha do Tempo
                  </button>
                </div>
              </div>
              
              {ocrErrors.length > 0 && <OCRLog errors={ocrErrors} />}
            </div>

            {/* Center: Timeline */}
            <div className="col-center-timeline">
              <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 min-h-[500px]">
                <div className="flex justify-between items-center mb-6 border-b pb-2">
                  <h2 className="text-lg font-semibold text-slate-800">Linha do Tempo</h2>
                  <div className="flex items-center gap-2">
                    {uploadedFile && (
                      <button 
                        onClick={() => setIsPdfViewerOpen(true)}
                        className="text-xs bg-blue-50 text-blue-600 px-2 py-1 rounded hover:bg-blue-100 transition flex items-center gap-1 font-bold border border-blue-200"
                        title="Visualizar PDF Original"
                      >
                        <FilePdfOutlined className="w-3 h-3" /> VER PDF
                      </button>
                    )}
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
                      processNumber={data.processNumber}
                      onCopyRef={(ref) => setNotification({ message: `Referência copiada: ${ref}`, type: 'success' })}
                    />
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center h-80 text-slate-400 border-2 border-dashed border-slate-100 rounded-xl bg-slate-50/50">
                    <div className="bg-white p-4 rounded-full shadow-sm mb-4">
                      <Clock className="w-10 h-10 text-blue-500 opacity-40" />
                    </div>
                    <p className="text-sm font-medium text-slate-500 mb-1">Nenhum dado carregado</p>
                    <p className="text-xs text-slate-400 mb-6 text-center max-w-[250px]">
                      Defina a data do fato gerador e adicione eventos manualmente para iniciar a análise.
                    </p>
                    <div className="flex flex-col sm:flex-row gap-3">
                      <button 
                        onClick={() => setIsInfoModalOpen(true)}
                        className="siact-btn-secondary px-6 py-2.5 rounded-lg font-bold transition shadow-sm flex items-center gap-2"
                      >
                        <BookOpen className="w-4 h-4 text-blue-500" /> Ver Guia Prático
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Right: Analysis Results */}
            <div className="col-right-checklist space-y-6">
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
                        setOcrErrors([]);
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
                     Preencha os dados para visualizar a análise.
                   </div>
                ) : (
                  <div className="space-y-4">
                    {data.bapData && (
                      <div className="mb-6 space-y-4">
                        <BAPPanel data={data.bapData} />
                        <BAPChecklist 
                          data={data.bapData.checklist} 
                          onToggleValidation={handleToggleBAPValidation}
                        />
                      </div>
                    )}
                    <AnalysisResultCard 
                      title="1. Admissibilidade" 
                      result={analysis.admissibility} 
                      tceData={{
                        isTCE: data.isTCE || false,
                        eTCENumber: data.eTCENumber,
                        tceLocation: data.tceLocation,
                        processNumber: data.processNumber
                      }}
                    />
                    {analysis.admissibility.passed && (
                      <>
                        <AnalysisResultCard 
                          title="2. Prescrição" 
                          result={analysis.prescription} 
                          suggestedQuestions={analysis.suggestedQuestions}
                        />
                        {analysis.validation && <AnalysisResultCard title="3. Análise e Validação" result={analysis.validation} />}
                        <AnalysisResultCard title="4. BAP (Baixo Valor)" result={analysis.bapEligibility} />
                        
                        {analysis.bapEligibility.passed && (
                          <motion.div 
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="mt-4"
                          >
                            <button 
                              onClick={() => handleExport('pdf')}
                              className="siact-btn-accent w-full py-4 rounded-xl font-bold shadow-lg flex items-center justify-center gap-3 transition-all hover:scale-[1.02] active:scale-[0.98]"
                            >
                              <CheckCircle2 className="w-6 h-6" /> EXPORTAR PARA ARQUIVAMENTO BAP
                            </button>
                          </motion.div>
                        )}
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
                          className="siact-btn-primary w-full py-3 rounded-lg transition font-medium text-sm flex items-center justify-center gap-2"
                        >
                          {loadingAI ? 'Gerando Minuta com Gemini 3 Pro...' : 'Gerar Minuta de Parecer'}
                        </button>
                      ) : (
                        <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
                          <div className="bg-slate-50 p-4 rounded text-sm text-slate-700 font-mono whitespace-pre-wrap break-words max-h-96 overflow-y-auto border border-slate-200">
                            {analysis.aiParecer}
                          </div>
                          
                          {/* Export Buttons */}
                          <div className="export-buttons-group" style={{ display: 'flex', gap: '8px', marginTop: '16px' }}>
                             <Button 
                               icon={<FileWordOutlined />}
                               onClick={() => handleExport('docx')} 
                               disabled={!data.bapData?.checklist.every(i => i.isValidated)}
                               className="siact-btn-primary"
                               style={{ flex: 1, height: '36px', fontSize: '12px', fontWeight: 'bold' }}
                               title={!data.bapData?.checklist.every(i => i.isValidated) ? "Valide todos os itens do checklist primeiro." : ""}
                             >
                               DOCX
                             </Button>
                             <Button 
                               icon={<FileTextOutlined />}
                               onClick={() => handleExport('xlsx')} 
                               disabled={!data.bapData?.checklist.every(i => i.isValidated)}
                               className="siact-btn-primary"
                               style={{ flex: 1, height: '36px', fontSize: '12px', fontWeight: 'bold' }}
                               title={!data.bapData?.checklist.every(i => i.isValidated) ? "Valide todos os itens do checklist primeiro." : ""}
                             >
                               XLSX
                             </Button>
                             <Button 
                               icon={<FilePdfOutlined />}
                               onClick={() => handleExport('pdf')} 
                               disabled={!data.bapData?.checklist.every(i => i.isValidated)}
                               className="siact-btn-primary"
                               style={{ flex: 1, height: '36px', fontSize: '12px', fontWeight: 'bold' }}
                               title={!data.bapData?.checklist.every(i => i.isValidated) ? "Valide todos os itens do checklist primeiro." : ""}
                             >
                               PDF
                             </Button>
                          </div>
                          
                          {!data.bapData?.checklist.every(i => i.isValidated) && (
                            <div style={{ 
                              marginTop: '12px', 
                              padding: '10px', 
                              border: '1px solid #ffe58f', 
                              backgroundColor: '#fffbe6',
                              width: '100%',
                              textAlign: 'center',
                              borderRadius: '6px'
                            }}>
                              <span style={{ 
                                color: '#d46b08', 
                                fontWeight: 'bold', 
                                fontSize: '14px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '8px'
                              }}>
                                <AlertTriangle className="w-4 h-4" />
                                Valide todos os itens do checklist BAP para liberar a exportação.
                              </span>
                            </div>
                          )}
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
      {loadingAI && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[200] flex items-center justify-center p-4">
          <div className="bg-white p-8 rounded-2xl shadow-2xl max-w-sm w-full text-center">
            <div className="relative w-20 h-20 mx-auto mb-6">
              <div className="absolute inset-0 border-4 border-blue-100 rounded-full"></div>
              <div className="absolute inset-0 border-4 border-blue-600 rounded-full border-t-transparent animate-spin"></div>
              <Brain className="absolute inset-0 m-auto w-8 h-8 text-blue-600 animate-pulse" />
            </div>
            <h3 className="text-xl font-bold text-slate-800 mb-2">
              {loadingMessage}
            </h3>
            <p className="text-sm text-slate-500 leading-relaxed mb-6">
              {notification?.message || "A IA está processando os dados do processo..."}
            </p>
            <button
              onClick={() => {
                cancelRef.current = true;
                setLoadingAI(false);
                setNotification({ message: "Operação cancelada pelo usuário.", type: 'warning' });
              }}
              className="w-full py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-lg text-xs font-bold transition flex items-center justify-center gap-2"
            >
              <X className="w-3 h-3" /> CANCELAR OPERAÇÃO
            </button>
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
                  setData(INITIAL_DATA);
                  setAnalysis(null);
                  setOcrErrors([]);
                  setActiveTab('analysis');
                  setIsResetModalOpen(false);
                }}
                className="siact-btn-accent w-full py-3 rounded-lg font-bold shadow-sm flex items-center justify-center gap-2 transition"
              >
                <RotateCcw className="w-4 h-4" /> Confirmar e Iniciar Nova Análise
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
    </div>
  );
}

export default App;

interface AdminAuthProps {
  isAdminAuthenticated: boolean;
  adminEmail: string;
  setIsAdminAuthenticated: (val: boolean) => void;
  setAdminEmail: (val: string) => void;
  setNotification: (val: { message: string; type: 'info' | 'error' | 'success' | 'warning' } | null) => void;
  setIsAdminPanelOpen: (val: boolean) => void;
}

const AdminAuth: React.FC<AdminAuthProps> = ({
  isAdminAuthenticated,
  adminEmail,
  setIsAdminAuthenticated,
  setAdminEmail,
  setNotification,
  setIsAdminPanelOpen
}) => {
  const clientId = (import.meta as any).env.VITE_GOOGLE_CLIENT_ID;

  if (!clientId) {
    return (
      <button 
        onClick={() => setNotification({ type: 'warning', message: 'Google Client ID não configurado nas variáveis de ambiente.' })}
        className="px-6 py-2.5 rounded-lg text-sm font-bold transition flex items-center gap-2 shadow-sm text-amber-400 hover:bg-amber-900/20 hover:text-amber-300 border border-amber-900/30"
      >
        <ShieldCheck className="w-4 h-4" /> ADMINISTRADOR
      </button>
    );
  }

  return (
    <GoogleOAuthProvider clientId={clientId}>
      <AdminAuthButton 
        isAdminAuthenticated={isAdminAuthenticated}
        adminEmail={adminEmail}
        setIsAdminAuthenticated={setIsAdminAuthenticated}
        setAdminEmail={setAdminEmail}
        setNotification={setNotification}
        setIsAdminPanelOpen={setIsAdminPanelOpen}
      />
    </GoogleOAuthProvider>
  );
};

const AdminAuthButton: React.FC<AdminAuthProps> = ({
  isAdminAuthenticated,
  adminEmail,
  setIsAdminAuthenticated,
  setAdminEmail,
  setNotification,
  setIsAdminPanelOpen
}) => {
  const login = useGoogleLogin({
    onSuccess: async (tokenResponse) => {
      try {
        const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: `Bearer ${tokenResponse.access_token}` },
        });
        const user = await res.json();
        
        if (user.email === 'marcelofernandesgarcia@gmail.com') {
          setIsAdminAuthenticated(true);
          setAdminEmail(user.email);
          setNotification({
            type: 'success',
            message: 'Autenticação concluída. Bem-vindo, Administrador Marcelo.'
          });
          setIsAdminPanelOpen(true);
        } else {
          setIsAdminAuthenticated(false);
          setNotification({
            type: 'error',
            message: 'Acesso Negado: Usuário não autorizado para funções administrativas.'
          });
        }
      } catch (error) {
        setNotification({
          type: 'error',
          message: 'Erro ao validar identidade do Google.'
        });
      }
    },
    onError: () => {
      setNotification({
        type: 'error',
        message: 'Falha na autenticação do Google.'
      });
    }
  });

  const handleAdminLogin = () => {
    if (isAdminAuthenticated && adminEmail === 'marcelofernandesgarcia@gmail.com') {
      setIsAdminPanelOpen(true);
      return;
    }
    login();
  };

  return (
    <button 
      onClick={handleAdminLogin}
      className={`px-6 py-2.5 rounded-lg text-sm font-bold transition flex items-center gap-2 shadow-sm ${isAdminAuthenticated ? 'bg-amber-600 text-white ring-2 ring-amber-400/20' : 'text-amber-400 hover:bg-amber-900/20 hover:text-amber-300 border border-amber-900/30'}`}
    >
      <ShieldCheck className="w-4 h-4" /> {isAdminAuthenticated ? 'PAINEL MASTER' : 'ADMINISTRADOR'}
    </button>
  );
};
