import React from 'react';
import { LayoutDashboard, FileText, AlertTriangle, TrendingUp, Search, Filter, ArrowRight } from 'lucide-react';
import { DashboardProcess } from '../types';

interface ProcessDashboardProps {
  processes: DashboardProcess[];
  onSelectProcess: (id: string) => void;
}

const ProcessDashboard: React.FC<ProcessDashboardProps> = ({ processes, onSelectProcess }) => {
  const totalDebt = processes.reduce((acc, p) => acc + p.debtValue, 0);
  const highRiskCount = processes.filter(p => p.prescriptionRisk === 'high').length;

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Stats Overview */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-blue-50 rounded-lg">
              <LayoutDashboard className="w-5 h-5 text-blue-600" />
            </div>
            <span className="text-sm font-medium text-slate-500">Total de Processos</span>
          </div>
          <p className="text-2xl font-bold text-slate-900">{processes.length}</p>
        </div>

        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-emerald-50 rounded-lg">
              <TrendingUp className="w-5 h-5 text-emerald-600" />
            </div>
            <span className="text-sm font-medium text-slate-500">Valor em Auditoria</span>
          </div>
          <p className="text-2xl font-bold text-slate-900">R$ {totalDebt.toLocaleString('pt-BR')}</p>
        </div>

        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-red-50 rounded-lg">
              <AlertTriangle className="w-5 h-5 text-red-600" />
            </div>
            <span className="text-sm font-medium text-slate-500">Risco Crítico</span>
          </div>
          <p className="text-2xl font-bold text-red-600">{highRiskCount}</p>
        </div>

        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-amber-50 rounded-lg">
              <FileText className="w-5 h-5 text-amber-600" />
            </div>
            <span className="text-sm font-medium text-slate-500">Aguardando BAP</span>
          </div>
          <p className="text-2xl font-bold text-slate-900">{processes.filter(p => p.status === 'BAP_ELIGIBLE').length}</p>
        </div>
      </div>

      {/* Process List */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex justify-between items-center">
          <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <Search className="w-5 h-5 text-slate-400" /> Frota de Processos (Monitoramento)
          </h3>
          <div className="flex gap-2">
            <button className="p-2 hover:bg-slate-50 rounded-lg border border-slate-200 text-slate-500 transition">
              <Filter className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-50 text-slate-500 text-[10px] font-bold uppercase tracking-widest">
              <tr>
                <th className="px-6 py-4">Nº Processo</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4">Valor do Débito</th>
                <th className="px-6 py-4">Risco Prescrição</th>
                <th className="px-6 py-4">Última Atualização</th>
                <th className="px-6 py-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {processes.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/50 transition group">
                  <td className="px-6 py-4">
                    <span className="text-sm font-bold text-slate-700">{p.processNumber}</span>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`px-2 py-1 rounded-full text-[10px] font-bold ${
                      p.status === 'PRESCRIBED' ? 'bg-red-100 text-red-700' :
                      p.status === 'BAP_ELIGIBLE' ? 'bg-blue-100 text-blue-700' :
                      'bg-emerald-100 text-emerald-700'
                    }`}>
                      {p.status}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <span className="text-sm text-slate-600">R$ {p.debtValue.toLocaleString('pt-BR')}</span>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <div className={`w-2 h-2 rounded-full ${
                        p.prescriptionRisk === 'high' ? 'bg-red-500' :
                        p.prescriptionRisk === 'medium' ? 'bg-amber-500' :
                        'bg-emerald-500'
                      }`} />
                      <span className="text-xs text-slate-500 capitalize">{p.prescriptionRisk}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className="text-xs text-slate-400">{new Date(p.lastUpdate).toLocaleDateString('pt-BR')}</span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button 
                      onClick={() => onSelectProcess(p.id)}
                      className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition opacity-0 group-hover:opacity-100"
                    >
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
              {processes.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-slate-400 italic">
                    Nenhum processo monitorado. Inicie uma nova análise para adicionar à frota.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default ProcessDashboard;
