import React from 'react';
import { BookOpen, Clock, Scale, AlertTriangle, CheckCircle2, RotateCcw, Info, ArrowRight, Calendar } from 'lucide-react';
import { motion } from 'framer-motion';

interface BAPGuideCardProps {
  onOpenFullGuide: () => void;
}

const BAPGuideCard: React.FC<BAPGuideCardProps> = ({ onOpenFullGuide }) => {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden"
    >
      <div className="bg-slate-900 p-4 text-white flex items-center justify-between">
        <div className="flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-blue-400" />
          <h2 className="text-sm font-bold uppercase tracking-tight">Guia Prático BAP</h2>
        </div>
        <button 
          onClick={onOpenFullGuide}
          className="text-[10px] bg-blue-600 hover:bg-blue-700 text-white px-2 py-1 rounded font-bold transition flex items-center gap-1"
        >
          VER COMPLETO <ArrowRight className="w-3 h-3" />
        </button>
      </div>

      <div className="p-4 space-y-4">
        {/* Quick Stats */}
        <div className="grid grid-cols-2 gap-3">
          <div className="bg-blue-50 p-3 rounded-lg border border-blue-100 text-center">
            <Clock className="w-5 h-5 mx-auto text-blue-600 mb-1" />
            <p className="text-[10px] font-bold text-blue-900 uppercase">Inatividade</p>
            <p className="text-lg font-black text-blue-900">&gt; 5 ANOS</p>
          </div>
          <div className="bg-blue-50 p-3 rounded-lg border border-blue-100 text-center">
            <Calendar className="w-5 h-5 mx-auto text-blue-600 mb-1" />
            <p className="text-[10px] font-bold text-blue-900 uppercase">Prazo Original</p>
            <p className="text-lg font-black text-blue-900">&lt; 2024</p>
          </div>
        </div>

        {/* Régua de Valores Summary */}
        <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
          <h3 className="text-[10px] font-bold text-slate-700 uppercase mb-2 flex items-center gap-1">
            <Scale className="w-3 h-3" /> Régua de Valores
          </h3>
          <div className="grid grid-cols-3 gap-1">
            <div className="bg-white p-1 rounded border border-slate-100 text-center">
              <p className="text-[8px] font-bold text-slate-400">&lt; 20k</p>
              <p className="text-[7px] text-slate-500">Auto</p>
            </div>
            <div className="bg-white p-1 rounded border border-blue-100 text-center">
              <p className="text-[8px] font-bold text-blue-600">20k-120k</p>
              <p className="text-[7px] text-slate-500">Consolida</p>
            </div>
            <div className="bg-white p-1 rounded border border-emerald-100 text-center">
              <p className="text-[8px] font-bold text-emerald-600">120k-6M</p>
              <p className="text-[7px] text-slate-500">BAP/TCE</p>
            </div>
          </div>
        </div>

        {/* Vedações Quick List */}
        <div className="bg-red-50 p-3 rounded-lg border border-red-100">
          <h3 className="text-[10px] font-bold text-red-900 uppercase mb-2 flex items-center gap-1">
            <AlertTriangle className="w-3 h-3" /> Vedações ao Ingresso
          </h3>
          <div className="flex justify-between text-[9px] text-red-800 font-medium">
            <span className="flex items-center gap-1"><div className="w-1 h-1 bg-red-400 rounded-full" /> Fiscalização Ativa</span>
            <span className="flex items-center gap-1"><div className="w-1 h-1 bg-red-400 rounded-full" /> Solução Consensual</span>
            <span className="flex items-center gap-1"><div className="w-1 h-1 bg-red-400 rounded-full" /> Já Certificados</span>
          </div>
        </div>

        {/* Operational Flow Summary */}
        <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
          <h3 className="text-[10px] font-bold text-slate-700 uppercase mb-2 flex items-center gap-1">
            <RotateCcw className="w-3 h-3" /> Fluxo e-TCE
          </h3>
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-[10px] text-slate-600">
              <div className="w-4 h-4 rounded bg-slate-200 flex items-center justify-center text-[8px] font-bold">1</div>
              <span>Upload Planilha CSV</span>
            </div>
            <div className="flex items-center gap-2 text-[10px] text-slate-600">
              <div className="w-4 h-4 rounded bg-slate-200 flex items-center justify-center text-[8px] font-bold">2</div>
              <span>Validação Dupla Senha</span>
            </div>
            <div className="flex items-center gap-2 text-[10px] text-slate-600">
              <div className="w-4 h-4 rounded bg-emerald-100 text-emerald-700 flex items-center justify-center text-[8px] font-bold">3</div>
              <span>Arquivamento Definitivo (3 anos)</span>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-slate-100 p-2 text-center border-t border-slate-200">
        <p className="text-[9px] text-slate-500 italic flex items-center justify-center gap-1">
          <Info className="w-3 h-3" /> Baseado na Resolução TCU 344/2022, IN 98/2024 e Portaria 121/2025
        </p>
      </div>
    </motion.div>
  );
};

export default BAPGuideCard;
