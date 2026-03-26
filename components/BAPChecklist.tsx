import React from 'react';
import { CheckCircle2, AlertTriangle, Info, CheckSquare, Square } from 'lucide-react';
import { BAPChecklistItem } from '../types';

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

      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50/30">
              <th className="text-left py-3 px-6 text-[10px] font-bold text-slate-400 uppercase tracking-wider w-16">Item</th>
              <th className="text-left py-3 px-6 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Requisito Art. 30</th>
              <th className="text-left py-3 px-6 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Informação Extraída</th>
              <th className="text-center py-3 px-6 text-[10px] font-bold text-slate-400 uppercase tracking-wider w-20">Status</th>
              <th className="text-center py-3 px-6 text-[10px] font-bold text-slate-400 uppercase tracking-wider w-20">Validar</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {data.map((item) => {
              const isLocated = item.status.includes('✅');
              return (
                <tr key={item.id} className={`hover:bg-slate-50/50 transition-colors ${item.isValidated ? 'bg-emerald-50/30' : ''}`}>
                  <td className="py-3 px-6 text-xs font-bold text-slate-500">{item.id}</td>
                  <td className="py-3 px-6 text-xs font-medium text-slate-700">{item.itemDescription}</td>
                  <td className="py-3 px-6 text-xs text-slate-600 italic">
                    {item.location || 'Não localizado'}
                  </td>
                  <td className="py-3 px-6 flex justify-center">
                    {isLocated ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                    ) : (
                      <AlertTriangle className="w-5 h-5 text-amber-500" />
                    )}
                  </td>
                  <td className="py-3 px-6">
                    <button 
                      onClick={() => onToggleValidation(item.id)}
                      className="flex items-center justify-center w-full"
                    >
                      {item.isValidated ? (
                        <CheckSquare className="w-5 h-5 text-emerald-600" />
                      ) : (
                        <Square className="w-5 h-5 text-slate-300 hover:text-blue-400 transition-colors" />
                      )}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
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
