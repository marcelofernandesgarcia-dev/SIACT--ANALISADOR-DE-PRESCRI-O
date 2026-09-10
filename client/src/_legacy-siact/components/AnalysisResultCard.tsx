import React from 'react';
import { AnalysisStepResult, AnalysisStatus } from '../types';
import { CheckCircle, XCircle, AlertTriangle, FolderOpen, HelpCircle } from 'lucide-react';

interface Props {
  result: AnalysisStepResult;
  title: string;
  tceData?: {
    isTCE: boolean;
    eTCENumber?: string;
    tceLocation?: string;
    processNumber?: string;
  };
  suggestedQuestions?: string[];
}

const AnalysisResultCard: React.FC<Props> = ({ result, title, tceData, suggestedQuestions }) => {
  const isBAP = title.toUpperCase().includes("BAP");
  const isAdmissibility = title.toUpperCase().includes("ADMISSIBILIDADE");
  const needsManual = result.details.some(d => 
    d.toLowerCase().includes("manual") || 
    d.toLowerCase().includes("julgado recente") ||
    d.toLowerCase().includes("conferir")
  );

  const getStatusColor = (status: AnalysisStatus) => {
    if (isBAP) {
      if (needsManual) return 'bg-orange-50 border-orange-300 text-orange-900 shadow-sm';
      if (status === AnalysisStatus.BAP_ELIGIBLE) return 'bg-red-50 border-red-600 text-red-900 border-2 shadow-md';
    }

    switch (status) {
      case AnalysisStatus.APPROVED:
      case AnalysisStatus.NOT_PRESCRIBED:
      case AnalysisStatus.BAP_ELIGIBLE:
        return 'bg-green-50 border-green-200 text-green-800';
      case AnalysisStatus.REJECTED:
      case AnalysisStatus.PRESCRIBED:
        return 'bg-red-50 border-red-200 text-red-800';
      case AnalysisStatus.PENDING:
        return 'bg-gray-50 border-gray-200 text-gray-800';
      default:
        return 'bg-slate-50 border-slate-200';
    }
  };

  const getIcon = (status: AnalysisStatus) => {
    if (isBAP && needsManual) return <AlertTriangle className="w-6 h-6 text-orange-600" />;
    
    if ([AnalysisStatus.APPROVED, AnalysisStatus.NOT_PRESCRIBED, AnalysisStatus.BAP_ELIGIBLE].includes(status)) {
      return <CheckCircle className="w-6 h-6 text-green-600" />;
    }
    if ([AnalysisStatus.REJECTED, AnalysisStatus.PRESCRIBED].includes(status)) {
      return <XCircle className="w-6 h-6 text-red-600" />;
    }
    return <AlertTriangle className="w-6 h-6 text-gray-400" />;
  };

  return (
    <div className={`p-5 rounded-lg border ${getStatusColor(result.status)} mb-4 transition-all`}>
      <div className="flex items-start justify-between mb-3">
        <h3 className="font-bold text-lg flex items-center gap-2">
          {title}
          {isBAP && result.status === AnalysisStatus.BAP_ELIGIBLE && !needsManual && (
            <span className="bg-red-600 text-white text-[10px] px-2 py-0.5 rounded-full animate-pulse">APTO AO BAP</span>
          )}
        </h3>
        {getIcon(result.status)}
      </div>
      <div className="space-y-2">
        {result.details.map((detail, idx) => (
          <p key={idx} className={`text-sm break-words ${isBAP && result.status === AnalysisStatus.BAP_ELIGIBLE ? 'font-medium' : 'opacity-90'}`}>
            • {detail}
          </p>
        ))}
      </div>
      {isBAP && needsManual && (
        <div className="mt-3 p-2 bg-orange-100 rounded border border-orange-200 text-xs font-bold text-orange-800">
          SOLICITAÇÃO DE ANÁLISE MANUAL DO ENQUADRAMENTO
        </div>
      )}
      <div className="mt-3 pt-3 border-t border-black/10">
        <span className="text-xs font-bold uppercase tracking-wider opacity-70">
          Situação: {
            result.status === AnalysisStatus.APPROVED ? 'ADMISSÍVEL' :
            result.status === AnalysisStatus.REJECTED ? 'INADMISSÍVEL' :
            result.status === AnalysisStatus.PRESCRIBED ? 'PRESCRITO' :
            result.status === AnalysisStatus.NOT_PRESCRIBED ? 'NÃO PRESCRITO' :
            result.status === AnalysisStatus.BAP_ELIGIBLE ? 'APTO AO BAP' :
            result.status === AnalysisStatus.PENDING ? 'PENDENTE' : result.status
          }
        </span>
        
        {isAdmissibility && tceData?.isTCE && (
          <div className="mt-4 pt-3 border-t border-black/5 animate-in fade-in slide-in-from-top-1 duration-300 instauration-data-container">
            <div className="flex items-center gap-2 text-sm font-bold mb-3">
              <FolderOpen className="w-4 h-4" />
              <span>Dados de Instauração:</span>
            </div>
            <div className="space-y-3 pl-4 text-xs font-medium">
              <div className="flex flex-col gap-1">
                <span className="opacity-70">• Nº e-TCE:</span>
                <span className="break-all pl-3 text-slate-900 font-bold">
                  {tceData.eTCENumber || "[⚠️ NÃO LOCALIZADO - VERIFICAR MANUALMENTE]"}
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="opacity-70">• Processo:</span>
                <span className="break-all pl-3 text-slate-900">
                  {tceData.processNumber || "Não identificado"}
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="opacity-70">• Referência:</span>
                <span className="break-all pl-3 text-slate-900 italic">
                  {tceData.tceLocation || "Não localizada"}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {suggestedQuestions && suggestedQuestions.length > 0 && (
        <div className="mt-4 pt-4 border-t border-black/10">
          <div className="flex items-center gap-2 text-sm font-bold mb-3 text-blue-800">
            <HelpCircle className="w-4 h-4" />
            <span>IA Generativa: Quesitos Sugeridos</span>
          </div>
          <div className="space-y-2">
            {suggestedQuestions.map((q, i) => (
              <div key={i} className="p-2 bg-blue-100/50 rounded border border-blue-200 text-[11px] text-blue-900 italic">
                {i + 1}. {q}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default AnalysisResultCard;
