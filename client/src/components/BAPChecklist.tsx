import React from 'react';
import { CheckCircle2, AlertTriangle, Info, CheckSquare, Square } from 'lucide-react';
import { BAPChecklistItem } from '../_legacy-siact/types';

interface BAPChecklistProps {
  data: BAPChecklistItem[];
  onToggleValidation: (id: string) => void;
}

const BAPChecklist: React.FC<BAPChecklistProps> = ({ data, onToggleValidation }) => {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
      <div className="bg-slate-50 px-6 py-4 border-b border-slate-200 flex items-center justify-between">
        <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
          <Info className="w-4 h-4 text-blue-500" />
          Painel de Elegibilidade BAP - Portaria 121/2025
        </h3>
        <div className="flex items-center gap-4">
          <span className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">
            {data.filter(i => i.isValidated).length} de {data.length} Validados
          </span>
          <span className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">
            Checklist Art. 30
          </span>
        </div>
      </div>

      <div className="divide-y divide-slate-100">
        {data.map((item) => {
          const isLocated = item.status.includes('✅');
          return (
            <div key={item.id} className={`checklist-item p-4 sm:p-6 hover:bg-slate-50/50 transition-colors flex flex-col sm:flex-row sm:items-center gap-4 ${item.isValidated ? 'bg-emerald-50/30' : ''}`}>
              <div className="flex items-center gap-3 sm:w-16 shrink-0">
                <span className="text-xs font-bold text-slate-400">#{item.id}</span>
                <div className="sm:hidden">
                  {isLocated ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-500" />
                  )}
                </div>
              </div>
              
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold text-slate-700 mb-1 break-words uppercase tracking-tight">
                  {item.itemDescription}
                </p>
                <div className="bg-slate-50 p-2 rounded border border-slate-100 checklist-data">
                  <p className="text-xs text-slate-600 italic break-all">
                    {item.location || 'Não localizado'}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-6 sm:w-40 shrink-0">
                <div className="hidden sm:block">
                  {isLocated ? (
                    <div className="flex items-center gap-1.5 text-emerald-600 text-[10px] font-bold">
                      <CheckCircle2 className="w-4 h-4" /> LOCALIZADO
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 text-amber-600 text-[10px] font-bold">
                      <AlertTriangle className="w-4 h-4" /> AUSENTE
                    </div>
                  )}
                </div>

                <button 
                  onClick={() => onToggleValidation(item.id)}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-[10px] font-bold transition-all border ${
                    item.isValidated 
                      ? 'siact-btn-validated' 
                      : 'siact-btn-primary'
                  }`}
                >
                  {item.isValidated ? (
                    <><CheckSquare className="w-3.5 h-3.5" /> VALIDADO</>
                  ) : (
                    <><Square className="w-3.5 h-3.5" /> VALIDAR</>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {data.some(item => !item.status.includes('✅')) && (
        <div className="p-4 bg-amber-50 border-t border-amber-100 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
          <p className="text-xs text-amber-800 font-medium">
            Atenção: Itens ausentes exigem consulta manual no SEI ou Siafi antes do envio ao e-TCE.
          </p>
        </div>
      )}
    </div>
  );
};

export default BAPChecklist;
