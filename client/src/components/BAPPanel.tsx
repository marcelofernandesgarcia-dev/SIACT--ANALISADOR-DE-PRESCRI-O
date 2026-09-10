import React from 'react';
import { BAPData } from '../_legacy-siact/types';
import { CheckCircle2, AlertTriangle, Clock, DollarSign, FileCheck, Info } from 'lucide-react';

interface BAPPanelProps {
  data: BAPData;
}

export const BAPPanel: React.FC<BAPPanelProps> = ({ data }) => {
  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden mb-6">
      <div className="bg-slate-900 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-blue-500/20 rounded-lg">
            <FileCheck className="w-5 h-5 text-blue-400" />
          </div>
          <div>
            <h3 className="text-white font-semibold">Painel de Elegibilidade BAP</h3>
            <p className="text-slate-400 text-xs">Portaria TCU 121/2025 - Banco de Arquivamento por Prescrição</p>
          </div>
        </div>
        <div className={`px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1.5 ${
          data.isEligible 
            ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' 
            : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
        }`}>
          {data.isEligible ? (
            <><CheckCircle2 className="w-3.5 h-3.5" /> ELEGÍVEL BAP</>
          ) : (
            <><AlertTriangle className="w-3.5 h-3.5" /> NÃO ELEGÍVEL</>
          )}
        </div>
      </div>

      <div className="p-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          <div className={`p-4 rounded-xl border ${data.paralysisYears >= 5 ? 'bg-emerald-50 border-emerald-100' : 'bg-slate-50 border-slate-100'}`}>
            <div className="flex items-center gap-3 mb-2">
              <Clock className={`w-5 h-5 ${data.paralysisYears >= 5 ? 'text-emerald-600' : 'text-slate-400'}`} />
              <span className="text-sm font-medium text-slate-700">Paralisação</span>
            </div>
            <p className={`text-2xl font-bold ${data.paralysisYears >= 5 ? 'text-emerald-700' : 'text-slate-900'}`}>
              {data.paralysisYears} Anos
            </p>
            <p className="text-[10px] text-slate-500 mt-1">Mínimo: 5 anos (Art. 9º)</p>
          </div>

          <div className={`p-4 rounded-xl border ${data.debtBelowLimit ? 'bg-emerald-50 border-emerald-100' : 'bg-slate-50 border-slate-100'}`}>
            <div className="flex items-center gap-3 mb-2">
              <DollarSign className={`w-5 h-5 ${data.debtBelowLimit ? 'text-emerald-600' : 'text-slate-400'}`} />
              <span className="text-sm font-medium text-slate-700">Valor do Débito</span>
            </div>
            <p className={`text-xl font-bold ${data.debtBelowLimit ? 'text-emerald-700' : 'text-slate-900'}`}>
              {data.debtBelowLimit ? 'Abaixo do Teto' : 'Acima do Teto'}
            </p>
            <p className="text-[10px] text-slate-500 mt-1 text-wrap">Teto: R$ 6 Milhões (50x Alçada)</p>
          </div>

          <div className={`p-4 rounded-xl border ${data.noCGUCertification ? 'bg-emerald-50 border-emerald-100' : 'bg-slate-50 border-slate-100'}`}>
            <div className="flex items-center gap-3 mb-2">
              <ShieldCheck className={`w-5 h-5 ${data.noCGUCertification ? 'text-emerald-600' : 'text-slate-400'}`} />
              <span className="text-sm font-medium text-slate-700">Certificação CGU</span>
            </div>
            <p className={`text-xl font-bold ${data.noCGUCertification ? 'text-emerald-700' : 'text-slate-900'}`}>
              {data.noCGUCertification ? 'Sem Certificação' : 'Já Certificado'}
            </p>
            <p className="text-[10px] text-slate-500 mt-1">Vedação Art. 12</p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <Info className="w-4 h-4 text-blue-500" />
              Checklist Art. 30 (Extração de Dados e-TCE)
            </h4>
            <span className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">
              {data.checklist.filter(i => i.status.includes('✅')).length} de {data.checklist.length} itens localizados
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

const ShieldCheck = ({ className }: { className?: string }) => (
  <svg 
    xmlns="http://www.w3.org/2000/svg" 
    width="24" 
    height="24" 
    viewBox="0 0 24 24" 
    fill="none" 
    stroke="currentColor" 
    strokeWidth="2" 
    strokeLinecap="round" 
    strokeLinejoin="round" 
    className={className}
  >
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" />
    <path d="m9 12 2 2 4-4" />
  </svg>
);

export default BAPPanel;
