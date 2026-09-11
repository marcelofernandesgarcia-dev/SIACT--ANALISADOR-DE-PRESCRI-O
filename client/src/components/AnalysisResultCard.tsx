/**
 * Card de resultado de uma etapa da análise determinística (Admissibilidade,
 * Prescrição, Análise e Validação, BAP) -- criado na Etapa 5c do plano de
 * restabelecimento do Analisador conforme vídeo de referência (11/09/2026).
 *
 * `_legacy-siact/App.tsx` importa um componente de mesmo nome
 * (`./components/AnalysisResultCard`) que nunca existiu neste repositório
 * (nem no histórico de commits originais) -- provavelmente um arquivo
 * perdido do app original antes da unificação. Este componente é uma
 * reconstrução nova, não uma migração, usando os primitivos visuais já
 * estabelecidos em `Analyzer.tsx` (Tailwind + `AnalysisStatus`), não o CSS
 * customizado (`siact-btn-*`) do app legado.
 */

import { AlertCircle, CheckCircle2, HelpCircle } from 'lucide-react';
import { AnalysisStatus, type AnalysisStepResult } from '@/_legacy-siact/types';

interface AnalysisResultCardProps {
  title: string;
  result: AnalysisStepResult;
}

const STATUS_LABELS: Record<AnalysisStatus, string> = {
  [AnalysisStatus.PENDING]: 'Pendente',
  [AnalysisStatus.APPROVED]: 'Aprovado',
  [AnalysisStatus.REJECTED]: 'Rejeitado',
  [AnalysisStatus.PRESCRIBED]: 'Prescrito',
  [AnalysisStatus.NOT_PRESCRIBED]: 'Não Prescrito',
  [AnalysisStatus.BAP_ELIGIBLE]: 'Elegível BAP',
};

export function AnalysisResultCard({ title, result }: AnalysisResultCardProps) {
  const isNeutral = result.status === AnalysisStatus.PENDING;
  const tone = isNeutral ? 'amber' : result.passed ? 'green' : 'red';

  const toneClasses = {
    green: { border: 'border-green-200', bg: 'bg-green-50', badge: 'bg-green-600' },
    red: { border: 'border-red-200', bg: 'bg-red-50', badge: 'bg-red-600' },
    amber: { border: 'border-amber-200', bg: 'bg-amber-50', badge: 'bg-amber-600' },
  }[tone];

  const Icon = isNeutral ? HelpCircle : result.passed ? CheckCircle2 : AlertCircle;

  return (
    <div className={`p-4 rounded-lg border-2 ${toneClasses.border} ${toneClasses.bg}`}>
      <div className="flex items-center justify-between gap-2 mb-2">
        <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
          <Icon className="w-4 h-4 flex-shrink-0" />
          {title}
        </h3>
        <span className={`text-[10px] font-bold uppercase tracking-wider text-white px-2 py-0.5 rounded-full flex-shrink-0 ${toneClasses.badge}`}>
          {STATUS_LABELS[result.status] || result.status}
        </span>
      </div>
      <ul className="text-xs text-gray-700 space-y-1 list-disc list-inside">
        {result.details.map((detail, i) => (
          <li key={i}>{detail}</li>
        ))}
      </ul>
    </div>
  );
}

export default AnalysisResultCard;
