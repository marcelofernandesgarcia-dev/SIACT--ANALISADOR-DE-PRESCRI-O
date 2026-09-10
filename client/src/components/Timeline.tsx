import React from 'react';
import { ProcessEvent, EventType } from '../_legacy-siact/types';
import { EVENT_LABELS, TCU_CONFIG } from '../_legacy-siact/constants';
import { formatTimeGap, sortEventsForTimeline } from '../_legacy-siact/utils/analisadorPrescricao';
import { AlertCircle, FileText, Gavel, Mail, Archive, Clock, AlertTriangle, Copy, ExternalLink } from 'lucide-react';

interface TimelineProps {
  events: ProcessEvent[];
  factDate: string;
  prescriptionStartDate?: string;
  processNumber?: string;
  onCopyRef?: (ref: string) => void;
}

const getIcon = (type: EventType) => {
  switch (type) {
    case EventType.FATO_GERADOR: return <AlertCircle className="w-5 h-5 text-red-500" />;
    case EventType.CITACAO: return <Mail className="w-5 h-5 text-blue-500" />;
    case EventType.DECISAO_CONDENATORIA: return <Gavel className="w-5 h-5 text-purple-600" />;
    case EventType.ARQUIVAMENTO: return <Archive className="w-5 h-5 text-gray-500" />;
    case EventType.MERO_EXPEDIENTE: return <Clock className="w-5 h-5 text-gray-400" />;
    default: return <FileText className="w-5 h-5 text-slate-500" />;
  }
};

const yearsBetween = (d1: Date, d2: Date): number => {
  const diffTime = Math.abs(d2.getTime() - d1.getTime());
  const days = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return days / 365.25;
};

const TimelineGap: React.FC<{ startDate: string; endDate: string }> = ({ startDate, endDate }) => {
  if (!startDate || !endDate) return null;
  
  const d1 = new Date(startDate + 'T00:00:00');
  const d2 = new Date(endDate + 'T00:00:00');
  
  if (isNaN(d1.getTime()) || isNaN(d2.getTime())) return null;
  
  const years = yearsBetween(d1, d2);
  
  const isIntercurrentRisk = years > TCU_CONFIG.PRESCRIPTION_INTERCURRENT_YEARS;
  const isMainRisk = years > TCU_CONFIG.PRESCRIPTION_MAIN_YEARS;

  if (years < 0.1) return null; // Skip very small gaps

  return (
    <div className={`ml-[-1px] border-l-2 border-dashed my-2 py-2 pl-8 relative transition-colors ${
      isMainRisk ? 'border-red-400' : isIntercurrentRisk ? 'border-orange-400' : 'border-slate-300'
    }`}>
      <div className={`flex items-center flex-wrap gap-2 text-[11px] font-bold px-3 py-1.5 rounded-lg border-2 shadow-sm transition-all ${
        isMainRisk 
          ? 'bg-red-50 border-red-300 text-red-700 ring-4 ring-red-500/10' 
          : isIntercurrentRisk 
            ? 'bg-orange-50 border-orange-300 text-orange-700 ring-4 ring-orange-500/10' 
            : 'bg-slate-50 border-slate-200 text-slate-500'
      }`}>
        {isMainRisk || isIntercurrentRisk ? (
          <AlertTriangle className={`w-4 h-4 ${isMainRisk ? 'animate-pulse' : ''}`} />
        ) : (
          <Clock className="w-3 h-3" />
        )}
        
        <span className="flex items-center gap-1">
          Hiato: <span className="text-sm">{formatTimeGap(d1, d2)}</span>
        </span>

        {isMainRisk && (
          <span className="ml-auto bg-red-600 text-white px-2 py-0.5 rounded text-[9px] uppercase tracking-tighter animate-bounce">
            CRÍTICO: Prescrição Principal (&gt;5a)
          </span>
        )}
        {!isMainRisk && isIntercurrentRisk && (
          <span className="ml-auto bg-orange-500 text-white px-2 py-0.5 rounded text-[9px] uppercase tracking-tighter">
            ALERTA: Intercorrente (&gt;3a)
          </span>
        )}
      </div>
    </div>
  );
};

const Timeline: React.FC<TimelineProps> = ({ events, factDate, prescriptionStartDate, processNumber, onCopyRef }) => {
  // Combine fact and events, sort by date
  const startPoint = prescriptionStartDate || factDate;
  const allItems = sortEventsForTimeline([
    { 
      id: 'start', 
      date: startPoint, 
      type: prescriptionStartDate ? EventType.OUTRO_MARCO : EventType.FATO_GERADOR, 
      description: prescriptionStartDate ? 'Marco Inicial da Prescrição' : 'Data de Ocorrência dos Fatos', 
      isInterruptive: true,
      processNumber: processNumber || ""
    } as ProcessEvent, 
    ...events
  ]);

  const handleCopy = (ref: string) => {
    navigator.clipboard.writeText(ref);
    if (onCopyRef) onCopyRef(ref);
  };

  return (
    <div className="relative border-l-2 border-slate-200 ml-4 space-y-2 py-4">
      {allItems.map((event, idx) => {
        const refText = event.location || (event.seiNumber || event.pageNumber !== undefined ? 
          `${event.seiNumber ? `Doc. SEI ${event.seiNumber} | ` : ''}${event.pageNumber !== undefined ? `Pág. ${event.pageNumber}` : ''}` : 
          "Localização não identificada");

        return (
          <React.Fragment key={idx}>
            <div className="relative pl-8 group">
              {/* Dot on line */}
              <div className={`absolute -left-[9px] top-1 w-4 h-4 rounded-full border-2 border-white ${event.isInterruptive ? 'bg-blue-600' : 'bg-gray-300'}`} />
              
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between bg-white p-4 rounded-lg shadow-sm border border-slate-100 hover:shadow-md transition-all group/card">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    {getIcon(event.type)}
                    <span className={`text-xs font-bold uppercase tracking-wider ${event.isInterruptive ? 'text-blue-700' : 'text-gray-500'}`}>
                      {EVENT_LABELS[event.type] || event.type}
                    </span>
                    {!event.isInterruptive && (
                      <span className="text-[10px] bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full">Não Interrompe</span>
                    )}
                  </div>
                  <p className="text-sm text-slate-800 font-medium break-words">{event.description}</p>
                  
                  <div className="mt-2 p-1.5 bg-blue-50 border-l-2 border-blue-400 rounded text-[10px] font-mono flex justify-between items-center">
                    <div className="flex-1">
                      <span className="text-blue-800 font-bold uppercase block mb-0.5">Ref. Auditoria:</span>
                      <span className="text-blue-700 leading-tight">{refText}</span>
                    </div>
                    <div className="flex gap-1 opacity-0 group-hover/card:opacity-100 transition-opacity">
                      <button 
                        onClick={() => handleCopy(refText)}
                        className="p-1 hover:bg-blue-100 rounded text-blue-600 transition"
                        title="Copiar Referência"
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                      <button 
                        className="p-1 hover:bg-blue-100 rounded text-blue-600 transition"
                        title="Ver no PDF (Simulado)"
                      >
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
                <div className="mt-2 sm:mt-0 text-right">
                  <span className="date-label text-sm font-mono text-slate-500">{new Date(event.date + 'T00:00:00').toLocaleDateString('pt-BR')}</span>
                </div>
              </div>
            </div>

            {/* Gap Indicator */}
            {idx < allItems.length - 1 && (
              <TimelineGap startDate={event.date} endDate={allItems[idx+1].date} />
            )}
            
            {/* Last Gap to Now */}
            {idx === allItems.length - 1 && (
               <TimelineGap startDate={event.date} endDate={new Date().toISOString().split('T')[0]} />
            )}
          </React.Fragment>
        );
      })}
      
      {allItems.length === 0 && (
        <div className="pl-8 text-gray-400 italic">Nenhum evento registrado.</div>
      )}
    </div>
  );
};

export default Timeline;
