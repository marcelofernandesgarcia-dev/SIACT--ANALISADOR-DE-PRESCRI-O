import React from 'react';
import { X, Info, ShieldCheck, FileText, BarChart3, MessageCircle, Gavel, BookOpen, Clock, CheckCircle2, AlertTriangle, FileUp, RotateCcw, Scale, CloudUpload, Users, Lock, FileCheck, Calendar, DollarSign, Search, Hourglass, Handshake, Mail, CheckSquare, Eye, Stamp, XCircle, Activity, Zap, GitBranch, Cpu } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface InfoModalProps {
  isOpen: boolean;
  onClose: () => void;
  showCloseButton?: boolean;
}

const InfoModal: React.FC<InfoModalProps> = ({ isOpen, onClose, showCloseButton = true }) => {
  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
        <motion.div 
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col border border-slate-200"
        >
          {/* Header */}
          <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50">
            <div className="flex items-center gap-3">
              <div className="bg-blue-600 p-2 rounded-lg">
                <Info className="w-6 h-6 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-xl font-bold text-slate-800">Informações do Sistema</h2>
                  <span className="bg-blue-100 text-blue-700 text-[10px] font-bold px-2 py-0.5 rounded-full border border-blue-200">v7.9.4</span>
                </div>
                <p className="text-xs text-slate-500 uppercase tracking-wider font-semibold">Guia de Utilização | IN 98/24 & Portaria 121/25</p>
              </div>
            </div>
            {showCloseButton && (
              <button 
                onClick={onClose}
                className="p-2 hover:bg-slate-200 rounded-full transition-colors text-slate-400 hover:text-slate-600"
              >
                <X className="w-6 h-6" />
              </button>
            )}
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto p-8 space-y-10">
            
            {/* Context/Background Section */}
            <section>
              <div className="flex items-center gap-2 mb-4">
                <BookOpen className="w-6 h-6 text-blue-600" />
                <h3 className="text-lg font-bold text-slate-800">Contexto / Background do Sistema</h3>
              </div>
              <div className="bg-slate-50 p-6 rounded-xl border border-slate-200 text-slate-700 text-sm space-y-4">
                <p>
                  O <strong>SIACT - Analisador de Prescrição</strong> foi desenvolvido para atuar como um assistente jurídico especializado e auditor sênior, com foco exclusivo na análise da ocorrência de <strong>PRESCRIÇÃO (Principal e Intercorrente)</strong> e na <strong>ADMISSIBILIDADE</strong> em processos de Tomada de Contas Especial (TCE) ou processos administrativos de apuração de dano ao erário.
                </p>
                <div>
                  <h4 className="font-bold text-slate-800 mb-2">Base Normativa Estrita:</h4>
                  <ul className="list-disc pl-5 space-y-1">
                    <li><strong>Lei nº 9.873/1999:</strong> Prazos para o exercício de ação punitiva.</li>
                    <li><strong>Resolução TCU nº 344/2022:</strong> Regulamentação da prescrição principal e intercorrente.</li>
                    <li><strong>IN TCU nº 98/2024:</strong> Critérios de materialidade e admissibilidade.</li>
                    <li><strong>Portaria TCU nº 121/2025:</strong> Procedimentos para o Banco de Arquivamento (BAP).</li>
                  </ul>
                </div>
              </div>
            </section>

            {/* Auto-Análise Técnica (SIACT-QA) */}
            <section className="bg-slate-50 p-6 rounded-2xl border border-slate-200">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-2">
                  <Activity className="w-6 h-6 text-blue-600" />
                  <h3 className="text-lg font-bold text-slate-800">Autoanálise Técnica (SIACT-QA)</h3>
                </div>
                <div className="flex items-center gap-2 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                  <span className="flex h-2 w-2 rounded-full bg-emerald-500"></span>
                  Status: Operacional
                </div>
              </div>
              
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3 font-bold text-slate-700">Critério</th>
                      <th className="px-4 py-3 font-bold text-slate-700">Status</th>
                      <th className="px-4 py-3 font-bold text-slate-700">Observação Técnica</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    <tr>
                      <td className="px-4 py-3 font-medium text-slate-800">Diferenciação de Atos</td>
                      <td className="px-4 py-3"><span className="bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded text-[10px] font-bold">EXCELENTE</span></td>
                      <td className="px-4 py-3 text-slate-500 text-xs">Distingue atos caranguejo de atos instrutórios com alta precisão.</td>
                    </tr>
                    <tr>
                      <td className="px-4 py-3 font-medium text-slate-800">Precisão Cronológica</td>
                      <td className="px-4 py-3"><span className="bg-blue-100 text-blue-700 px-2 py-0.5 rounded text-[10px] font-bold">ESTÁVEL</span></td>
                      <td className="px-4 py-3 text-slate-500 text-xs">Ordenação multi-nível (Processo {'>'} Data {'>'} Fólio) evita saltos.</td>
                    </tr>
                    <tr>
                      <td className="px-4 py-3 font-medium text-slate-800">Compliance Normativo</td>
                      <td className="px-4 py-3"><span className="bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded text-[10px] font-bold">TOTAL</span></td>
                      <td className="px-4 py-3 text-slate-500 text-xs">Totalmente alinhado com IN 98/2024 e Portaria 121/2025.</td>
                    </tr>
                    <tr>
                      <td className="px-4 py-3 font-medium text-slate-800">Rastreabilidade</td>
                      <td className="px-4 py-3"><span className="bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded text-[10px] font-bold">TOTAL</span></td>
                      <td className="px-4 py-3 text-slate-500 text-xs">Eventos citam obrigatoriamente Doc. SEI, Página e Tipo.</td>
                    </tr>
                    <tr>
                      <td className="px-4 py-3 font-medium text-slate-800">Resiliência de Cota</td>
                      <td className="px-4 py-3"><span className="bg-amber-100 text-amber-700 px-2 py-0.5 rounded text-[10px] font-bold">OTIMIZADO</span></td>
                      <td className="px-4 py-3 text-slate-500 text-xs">Backoff exponencial e botão de reprocessamento implementados.</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>

            {/* Objective Section */}
            <section>
              <div className="flex items-center gap-2 mb-4">
                <ShieldCheck className="w-6 h-6 text-blue-600" />
                <h3 className="text-lg font-bold text-slate-800">Objetivo do SIACT</h3>
              </div>
              <p className="text-slate-600 leading-relaxed">
                O <strong>SIACT (Sistema Inteligente de Análise de Contas e Transferências)</strong> foi desenvolvido para automatizar e qualificar a análise de admissibilidade e prescrição em processos de controle externo. O objetivo central é reduzir o tempo de instrução processual, garantindo segurança jurídica e rastreabilidade total dos dados extraídos de documentos digitais e escaneados.
              </p>
            </section>

            {/* Functionalities Section */}
            <section>
              <div className="flex items-center gap-2 mb-6">
                <BarChart3 className="w-6 h-6 text-blue-600" />
                <h3 className="text-lg font-bold text-slate-800">Funcionalidades Principais</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                  <h4 className="font-bold text-slate-800 mb-2 flex items-center gap-2">
                    <Zap className="w-4 h-4 text-blue-500" /> Extração via IA (OCR)
                  </h4>
                  <p className="text-sm text-slate-600">Processamento de múltiplos PDFs (digitais ou escaneados) com identificação automática de números de processo, valores, datas e marcos interruptivos.</p>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                  <h4 className="font-bold text-slate-800 mb-2 flex items-center gap-2">
                    <Clock className="w-4 h-4 text-blue-500" /> Linha do Tempo Inteligente
                  </h4>
                  <p className="text-sm text-slate-600">Visualização gráfica de todos os eventos do processo com destaque visual de hiatos temporais que representam riscos de prescrição principal (5 anos) ou intercorrente (3 anos).</p>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                  <h4 className="font-bold text-slate-800 mb-2 flex items-center gap-2">
                    <Cpu className="w-4 h-4 text-blue-500" /> Motor Determinístico
                  </h4>
                  <p className="text-sm text-slate-600">Cálculos de prazos realizados via código (TypeScript) com base nos dados extraídos pela IA, garantindo precisão matemática absoluta.</p>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                  <h4 className="font-bold text-slate-800 mb-2 flex items-center gap-2">
                    <MessageCircle className="w-4 h-4 text-blue-500" /> Chat Assistente Rastreável
                  </h4>
                  <p className="text-sm text-slate-600">Interação direta com os documentos carregados. A IA informa a página, o número do documento e o número SEI de cada informação citada.</p>
                </div>
              </div>
            </section>

            {/* Roadmap Section */}
            <section>
              <div className="flex items-center gap-2 mb-6">
                <GitBranch className="w-6 h-6 text-blue-600" />
                <h3 className="text-lg font-bold text-slate-800">Funcionalidades em Implementação (Roadmap)</h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex items-start gap-3 p-4 bg-slate-50 rounded-xl border border-slate-100">
                  <div className="bg-blue-100 p-2 rounded-lg text-blue-600"><Scale className="w-4 h-4" /></div>
                  <div>
                    <h5 className="text-xs font-bold text-slate-800 uppercase">Integração SEI API</h5>
                    <p className="text-[10px] text-slate-500">Captura direta de processos sem necessidade de upload manual de PDFs.</p>
                  </div>
                </div>
                <div className="flex items-start gap-3 p-4 bg-slate-50 rounded-xl border border-slate-100">
                  <div className="bg-blue-100 p-2 rounded-lg text-blue-600"><Users className="w-4 h-4" /></div>
                  <div>
                    <h5 className="text-xs font-bold text-slate-800 uppercase">Análise de Grupo</h5>
                    <p className="text-[10px] text-slate-500">Detecção aprimorada de interrupção de prazo para grupos de responsáveis.</p>
                  </div>
                </div>
                <div className="flex items-start gap-3 p-4 bg-slate-50 rounded-xl border border-slate-100">
                  <div className="bg-blue-100 p-2 rounded-lg text-blue-600"><DollarSign className="w-4 h-4" /></div>
                  <div>
                    <h5 className="text-xs font-bold text-slate-800 uppercase">Cálculo de Débito</h5>
                    <p className="text-[10px] text-slate-500">Atualização automática de valores via IPCA-E/Selic integrados.</p>
                  </div>
                </div>
                <div className="flex items-start gap-3 p-4 bg-slate-50 rounded-xl border border-slate-100">
                  <div className="bg-blue-100 p-2 rounded-lg text-blue-600"><FileCheck className="w-4 h-4" /></div>
                  <div>
                    <h5 className="text-xs font-bold text-slate-800 uppercase">Minuta de Acórdão</h5>
                    <p className="text-[10px] text-slate-500">Geração automática de proposta de decisão para o Relator.</p>
                  </div>
                </div>
              </div>
            </section>

            {/* Actions & Results Section */}
            <section className="grid grid-cols-1 md:grid-cols-2 gap-10">
              <div>
                <h3 className="text-lg font-bold text-slate-800 mb-4">Ações do Usuário</h3>
                <ul className="space-y-3 text-sm text-slate-600">
                  <li className="flex gap-2">
                    <span className="bg-blue-100 text-blue-700 w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 font-bold text-[10px]">1</span>
                    Carregar os arquivos do processo (PDFs).
                  </li>
                  <li className="flex gap-2">
                    <span className="bg-blue-100 text-blue-700 w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 font-bold text-[10px]">2</span>
                    Validar ou ajustar o "Marco Inicial" e os eventos extraídos.
                  </li>
                  <li className="flex gap-2">
                    <span className="bg-blue-100 text-blue-700 w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 font-bold text-[10px]">3</span>
                    Gerar a Minuta de Parecer Técnico para conferência.
                  </li>
                </ul>
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-800 mb-4">Resultados Esperados</h3>
                <ul className="space-y-3 text-sm text-slate-600">
                  <li className="flex gap-2">
                    <CheckCircle2 className="w-5 h-5 text-emerald-500 flex-shrink-0" />
                    Parecer técnico fundamentado e pronto para revisão.
                  </li>
                  <li className="flex gap-2">
                    <CheckCircle2 className="w-5 h-5 text-emerald-500 flex-shrink-0" />
                    Identificação precisa de processos prescritos para arquivamento.
                  </li>
                  <li className="flex gap-2">
                    <CheckCircle2 className="w-5 h-5 text-emerald-500 flex-shrink-0" />
                    Rastreabilidade total para auditorias e controle de qualidade.
                  </li>
                </ul>
              </div>
            </section>

            {/* Normatives Section */}
            <section className="bg-slate-900 text-slate-300 p-6 rounded-2xl">
              <div className="flex items-center gap-2 mb-4">
                <BookOpen className="w-6 h-6 text-blue-400" />
                <h3 className="text-lg font-bold text-white">Base Normativa Utilizada</h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div className="border-l-2 border-blue-500 pl-4 py-1">
                  <p className="font-bold text-white">Lei nº 9.873/1999</p>
                  <p className="text-xs opacity-70">Prazos para o exercício de ação punitiva.</p>
                </div>
                <div className="border-l-2 border-blue-500 pl-4 py-1">
                  <p className="font-bold text-white">Resolução TCU nº 344/2022</p>
                  <p className="text-xs opacity-70">Regulamentação da prescrição principal e intercorrente.</p>
                </div>
                <div className="border-l-2 border-blue-500 pl-4 py-1">
                  <p className="font-bold text-white">IN TCU nº 98/2024</p>
                  <p className="text-xs opacity-70">Critérios de materialidade e admissibilidade.</p>
                </div>
                <div className="border-l-2 border-blue-500 pl-4 py-1">
                  <p className="font-bold text-white">Portaria TCU nº 121/2025</p>
                  <p className="text-xs opacity-70">Procedimentos para o Banco de Arquivamento (BAP).</p>
                </div>
              </div>
            </section>

            {/* BAP Practical Guide Section - Full Infographic Style */}
            <section className="border-t border-slate-100 pt-10">
              <div className="bg-blue-50 p-6 rounded-2xl border border-blue-200 mb-8 flex flex-col md:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="bg-blue-600 p-3 rounded-xl shadow-lg">
                    <BookOpen className="w-8 h-8 text-white" />
                  </div>
                  <div>
                    <h4 className="text-lg font-bold text-slate-800">Portal de Capacitação BAP</h4>
                    <p className="text-xs text-slate-500">Acesse o site oficial de treinamento, normativos e auxílio ao usuário.</p>
                  </div>
                </div>
                <a 
                  href="https://baplanding-4wdv8y7a.manus.space" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-xl font-bold transition-all shadow-md flex items-center gap-2 whitespace-nowrap"
                >
                  <Search className="w-4 h-4" /> ACESSAR PORTAL
                </a>
              </div>

              <div className="bg-white rounded-3xl overflow-hidden border border-slate-200 shadow-2xl">
                {/* Header Section */}
                <div className="bg-slate-50 p-8 border-b border-slate-200 text-center">
                  <h3 className="text-3xl font-black text-slate-900 mb-4 tracking-tight">
                    Guia Operacional do BAP
                  </h3>
                  <p className="max-w-4xl mx-auto text-slate-600 text-sm leading-relaxed">
                    Triagem e Arquivamento por Prescrição no <strong className="text-blue-600">e-TCE</strong>. Baseado na Resolução TCU 344/2022, IN 98/2024 e Portaria 121/2025.
                  </p>
                </div>

                <div className="p-8 space-y-16">
                  
                  {/* Régua Gráfica de Valores (Page 3) */}
                  <div>
                    <h4 className="text-blue-700 font-bold uppercase tracking-widest text-sm mb-8 flex items-center gap-2 justify-center">
                      <span className="w-8 h-px bg-blue-200"></span>
                      Régua Gráfica de Valores
                      <span className="w-8 h-px bg-blue-200"></span>
                    </h4>
                    <div className="relative pt-4 pb-12">
                      <div className="flex h-4 rounded-full overflow-hidden mb-8">
                        <div className="w-[10%] bg-slate-200"></div>
                        <div className="w-[20%] bg-blue-300"></div>
                        <div className="w-[40%] bg-emerald-500"></div>
                        <div className="w-[30%] bg-red-500"></div>
                      </div>
                      <div className="grid grid-cols-4 gap-4">
                        <div className="text-center">
                          <div className="bg-white p-3 rounded-xl border border-slate-100 shadow-sm h-full">
                            <p className="text-[10px] font-bold text-slate-400 mb-1">R$ 0 a 20 mil</p>
                            <p className="text-[9px] text-slate-600 leading-tight">Arquivamento Automático pelo sistema.</p>
                          </div>
                        </div>
                        <div className="text-center">
                          <div className="bg-white p-3 rounded-xl border border-blue-100 shadow-sm h-full">
                            <p className="text-[10px] font-bold text-blue-600 mb-1">R$ 20 mil a 120 mil</p>
                            <p className="text-[9px] text-slate-600 leading-tight">Débitos Inferiores. Consolidação por CPF/CNPJ.</p>
                          </div>
                        </div>
                        <div className="text-center">
                          <div className="bg-white p-3 rounded-xl border border-emerald-100 shadow-sm h-full">
                            <p className="text-[10px] font-bold text-emerald-600 mb-1">R$ 120 mil a 6 Milhões</p>
                            <p className="text-[9px] text-slate-600 leading-tight">Limite de Alçada (Vira TCE) ou Elegível para BAP.</p>
                          </div>
                        </div>
                        <div className="text-center">
                          <div className="bg-white p-3 rounded-xl border border-red-100 shadow-sm h-full">
                            <p className="text-[10px] font-bold text-red-600 mb-1">Acima de R$ 6 Milhões</p>
                            <p className="text-[9px] text-slate-600 leading-tight">Proibido no BAP. Envio obrigatório como TCE.</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Quando o relógio começa? (Page 4) */}
                  <div>
                    <h4 className="text-blue-700 font-bold uppercase tracking-widest text-sm mb-8 flex items-center gap-2 justify-center">
                      <span className="w-8 h-px bg-blue-200"></span>
                      Quando o relógio começa? (O Termo Inicial)
                      <span className="w-8 h-px bg-blue-200"></span>
                    </h4>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                        <div className="flex items-center gap-2 mb-2">
                          <AlertTriangle className="w-4 h-4 text-amber-500" />
                          <h5 className="text-xs font-bold text-slate-800">Omissão na Prestação</h5>
                        </div>
                        <p className="text-[10px] text-slate-600"><strong>Início:</strong> Dia seguinte ao vencimento do prazo original.</p>
                      </div>
                      <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                        <div className="flex items-center gap-2 mb-2">
                          <Clock className="w-4 h-4 text-blue-500" />
                          <h5 className="text-xs font-bold text-slate-800">Entrega Atrasada</h5>
                        </div>
                        <p className="text-[10px] text-slate-600"><strong>Início:</strong> Mantém-se a data original de vencimento.</p>
                      </div>
                      <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                        <div className="flex items-center gap-2 mb-2">
                          <Search className="w-4 h-4 text-slate-500" />
                          <h5 className="text-xs font-bold text-slate-800">Denúncia ou Auditoria</h5>
                        </div>
                        <p className="text-[10px] text-slate-600"><strong>Início:</strong> Data em que a Administração tomou conhecimento.</p>
                      </div>
                      <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                        <div className="flex items-center gap-2 mb-2">
                          <RotateCcw className="w-4 h-4 text-emerald-500" />
                          <h5 className="text-xs font-bold text-slate-800">Irregularidade Continuada</h5>
                        </div>
                        <p className="text-[10px] text-slate-600"><strong>Início:</strong> Data da cessação da irregularidade.</p>
                      </div>
                    </div>
                  </div>

                  {/* O Filtro Normativo (Page 8) */}
                  <div className="bg-blue-900 rounded-3xl p-8 text-white">
                    <h4 className="text-blue-300 font-bold uppercase tracking-widest text-sm mb-8 flex items-center gap-2 justify-center">
                      <span className="w-8 h-px bg-blue-700"></span>
                      O Filtro Normativo: Seu processo pode entrar no BAP?
                      <span className="w-8 h-px bg-blue-700"></span>
                    </h4>
                    <div className="flex flex-col md:flex-row gap-8 items-center">
                      <div className="w-full md:w-1/3 flex justify-center">
                        <div className="w-32 h-32 border-t-[60px] border-t-blue-700 border-l-[40px] border-l-transparent border-r-[40px] border-r-transparent relative">
                          <div className="absolute -top-12 left-1/2 -translate-x-1/2 text-white font-black text-2xl">BAP</div>
                        </div>
                      </div>
                      <div className="w-full md:w-2/3 space-y-3">
                        <div className="flex items-center gap-3 bg-blue-800/50 p-3 rounded-xl border border-blue-700">
                          <Clock className="w-5 h-5 text-blue-300" />
                          <p className="text-xs">Paralisado sem movimentação relevante por <strong>mais de 5 anos</strong>?</p>
                        </div>
                        <div className="flex items-center gap-3 bg-blue-800/50 p-3 rounded-xl border border-blue-700">
                          <Calendar className="w-5 h-5 text-blue-300" />
                          <p className="text-xs">Prazo original de prestação de contas é <strong>anterior a 31/12/2024</strong>?</p>
                        </div>
                        <div className="flex items-center gap-3 bg-blue-800/50 p-3 rounded-xl border border-blue-700">
                          <DollarSign className="w-5 h-5 text-blue-300" />
                          <p className="text-xs">A materialidade (dano ou repasse) é <strong>inferior a R$ 6 Milhões</strong>?</p>
                        </div>
                        <div className="flex items-center gap-3 bg-blue-800/50 p-3 rounded-xl border border-blue-700">
                          <XCircle className="w-5 h-5 text-red-400" />
                          <p className="text-xs">O processo <strong>NÃO</strong> foi submetido à CGU para certificação?</p>
                        </div>
                        <div className="mt-4 p-3 bg-emerald-500 rounded-xl text-center font-bold text-sm">
                          Se SIM para todos → Elegível para a Planilha BAP.
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Responsabilidade do Servidor (Page 12) */}
                  <div>
                    <h4 className="text-blue-700 font-bold uppercase tracking-widest text-sm mb-8 flex items-center gap-2 justify-center">
                      <span className="w-8 h-px bg-blue-200"></span>
                      A Responsabilidade do Servidor (IN 98/2024)
                      <span className="w-8 h-px bg-blue-200"></span>
                    </h4>
                    <div className="relative pt-8 pb-4">
                      <div className="absolute top-0 left-0 w-full h-1 bg-slate-200"></div>
                      <div className="grid grid-cols-3 gap-8">
                        <div className="relative pt-4">
                          <div className="absolute -top-1.5 left-0 w-3 h-3 rounded-full bg-slate-400"></div>
                          <p className="text-[10px] font-bold text-slate-400 mb-1">Até 11/10/2022</p>
                          <h5 className="text-xs font-bold text-slate-800 mb-1">Isenção</h5>
                          <p className="text-[9px] text-slate-500">Prescrições consumadas antes da Res. 344/22. Sem responsabilização.</p>
                        </div>
                        <div className="relative pt-4">
                          <div className="absolute -top-1.5 left-0 w-3 h-3 rounded-full bg-amber-500"></div>
                          <p className="text-[10px] font-bold text-amber-600 mb-1">Até 28/11/2025</p>
                          <h5 className="text-xs font-bold text-slate-800 mb-1">Transição</h5>
                          <p className="text-[9px] text-slate-500">Servidor só é punido se comprovado Dolo ou Culpa Grave.</p>
                        </div>
                        <div className="relative pt-4">
                          <div className="absolute -top-1.5 left-0 w-3 h-3 rounded-full bg-blue-600"></div>
                          <p className="text-[10px] font-bold text-blue-600 mb-1">Após 28/11/2025</p>
                          <h5 className="text-xs font-bold text-slate-800 mb-1">Vigência Plena</h5>
                          <p className="text-[9px] text-slate-500">Aplica-se a regra completa de responsabilização.</p>
                        </div>
                      </div>
                      <div className="mt-8 p-4 bg-red-50 rounded-2xl border border-red-100">
                        <p className="text-[10px] text-red-800 leading-relaxed">
                          <strong>Atenção ao Débito:</strong> Para que o servidor seja obrigado a pagar do próprio bolso o valor que prescreveu, o TCU exige comprovação estrita de <strong>Dolo (má-fé)</strong>, em qualquer período.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
                    
                    {/* Left Column: Eligibility & Vedações */}
                    <div className="space-y-12">
                      <div>
                        <h4 className="text-blue-700 font-bold uppercase tracking-widest text-sm mb-6 flex items-center gap-2">
                          <span className="w-8 h-px bg-blue-200"></span>
                          Regras e Critérios de Elegibilidade
                          <span className="w-8 h-px bg-blue-200"></span>
                        </h4>
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          {/* 5 Years */}
                          <div className="bg-blue-50/50 p-6 rounded-2xl border border-blue-100 text-center flex flex-col items-center">
                            <div className="relative mb-4">
                              <div className="w-24 h-24 rounded-full border-4 border-blue-200 flex items-center justify-center bg-white shadow-inner">
                                <Clock className="w-12 h-12 text-blue-600" />
                              </div>
                              <div className="absolute -bottom-2 -right-2 bg-blue-600 text-white text-xs font-bold px-2 py-1 rounded-lg shadow-lg">
                                5 ANOS
                              </div>
                            </div>
                            <h5 className="font-bold text-slate-900 mb-2">Paralisação Superior a 5 Anos</h5>
                            <p className="text-xs text-slate-600">O critério central é a inatividade processual por mais de 5 anos sem movimentação relevante.</p>
                          </div>

                          {/* 6 Million Limit */}
                          <div className="bg-blue-50/50 p-6 rounded-2xl border border-blue-100 text-center flex flex-col items-center">
                            <div className="relative mb-4">
                              <div className="w-24 h-24 rounded-full border-4 border-blue-200 flex items-center justify-center bg-white shadow-inner">
                                <Scale className="w-12 h-12 text-blue-600" />
                              </div>
                              <div className="absolute -bottom-2 -right-2 bg-blue-600 text-white text-xs font-bold px-2 py-1 rounded-lg shadow-lg">
                                R$ 6M
                              </div>
                            </div>
                            <h5 className="font-bold text-slate-900 mb-2">Teto de R$ 6 Milhões por Processo</h5>
                            <p className="text-xs text-slate-600">Apenas débitos abaixo de 50 vezes o valor de alçada (R$ 120 mil) podem ingressar.</p>
                          </div>
                        </div>
                      </div>

                      {/* Vedações Section */}
                      <div>
                        <h4 className="text-slate-900 font-bold text-center mb-8">Vedações ao Ingresso</h4>
                        <div className="grid grid-cols-3 gap-4">
                          <div className="flex flex-col items-center text-center gap-3">
                            <div className="w-16 h-16 rounded-2xl bg-red-50 border-2 border-red-200 flex items-center justify-center shadow-sm">
                              <Search className="w-8 h-8 text-red-600" />
                            </div>
                            <span className="text-[10px] font-bold uppercase text-slate-700">Fiscalização Ativa</span>
                          </div>
                          <div className="flex flex-col items-center text-center gap-3">
                            <div className="w-16 h-16 rounded-2xl bg-red-50 border-2 border-red-200 flex items-center justify-center shadow-sm">
                              <Handshake className="w-8 h-8 text-red-600" />
                            </div>
                            <span className="text-[10px] font-bold uppercase text-slate-700">Acordo de Solução Consensual</span>
                          </div>
                          <div className="flex flex-col items-center text-center gap-3">
                            <div className="w-16 h-16 rounded-2xl bg-red-50 border-2 border-red-200 flex items-center justify-center shadow-sm">
                              <ShieldCheck className="w-8 h-8 text-red-600" />
                            </div>
                            <span className="text-[10px] font-bold uppercase text-slate-700">Já Certificados</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Right Column: Flow & Differentiation */}
                    <div className="space-y-12">
                      <div>
                        <h4 className="text-blue-700 font-bold uppercase tracking-widest text-sm mb-6 flex items-center gap-2">
                          <span className="w-8 h-px bg-blue-200"></span>
                          Fluxo de Operação e Segurança
                          <span className="w-8 h-px bg-blue-200"></span>
                        </h4>
                        
                        <div className="grid grid-cols-3 gap-4 mb-8">
                          <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 text-center">
                            <CloudUpload className="w-6 h-6 mx-auto text-blue-600 mb-2" />
                            <p className="text-[10px] font-bold text-slate-900 leading-tight">Cadastro via Planilha CSV</p>
                          </div>
                          <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 text-center">
                            <Lock className="w-6 h-6 mx-auto text-blue-600 mb-2" />
                            <p className="text-[10px] font-bold text-slate-900 leading-tight">Validação por Dupla Senha</p>
                          </div>
                          <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 text-center">
                            <CheckCircle2 className="w-6 h-6 mx-auto text-emerald-600 mb-2" />
                            <p className="text-[10px] font-bold text-slate-900 leading-tight">Do Provisório ao Definitivo</p>
                          </div>
                        </div>

                        <div className="space-y-4">
                          <div className="flex gap-4 p-4 bg-slate-50 rounded-xl border border-slate-100">
                            <div className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold flex-shrink-0">1</div>
                            <p className="text-xs text-slate-600"><strong>Cadastro via Planilha CSV:</strong> A alimentação dos dados é feita por upload de arquivo padrão no sistema e-TCE.</p>
                          </div>
                          <div className="flex gap-4 p-4 bg-slate-50 rounded-xl border border-slate-100">
                            <div className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold flex-shrink-0">2</div>
                            <p className="text-xs text-slate-600"><strong>Validação por Dupla Senha:</strong> O sistema exige o uso de duas senhas distintas para garantir a integridade do cadastro.</p>
                          </div>
                          <div className="flex gap-4 p-4 bg-slate-50 rounded-xl border border-slate-100">
                            <div className="w-8 h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold flex-shrink-0">3</div>
                            <p className="text-xs text-slate-600"><strong>Do Provisório ao Definitivo:</strong> Após o cadastro, o arquivamento é provisório por 3 anos, tornando-se definitivo automaticamente.</p>
                          </div>
                        </div>
                      </div>

                      {/* Differentiation Table */}
                      <div>
                        <h4 className="text-slate-900 font-bold text-center mb-6">Diferenciação de Movimentações Processuais</h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {/* Interruption */}
                          <div className="rounded-2xl overflow-hidden border border-emerald-100">
                            <div className="bg-emerald-600 p-3 text-white text-center text-[10px] font-bold uppercase tracking-wider">
                              O que Interrompe a Prescrição (Relevante)
                            </div>
                            <div className="bg-emerald-50 p-4 space-y-3">
                              <div className="flex gap-3 items-start">
                                <div className="bg-white p-1.5 rounded-lg shadow-sm"><Mail className="w-4 h-4 text-emerald-600" /></div>
                                <p className="text-[10px] text-emerald-900">Notificações, citações e audiências</p>
                              </div>
                              <div className="flex gap-3 items-start">
                                <div className="bg-white p-1.5 rounded-lg shadow-sm"><FileText className="w-4 h-4 text-emerald-600" /></div>
                                <p className="text-[10px] text-emerald-900">Relatórios de fiscalização e pareceres técnicos</p>
                              </div>
                              <div className="flex gap-3 items-start">
                                <div className="bg-white p-1.5 rounded-lg shadow-sm"><CheckSquare className="w-4 h-4 text-emerald-600" /></div>
                                <p className="text-[10px] text-emerald-900">Atos inequívocos de apuração do fato</p>
                              </div>
                            </div>
                          </div>

                          {/* No Interruption */}
                          <div className="rounded-2xl overflow-hidden border border-red-100">
                            <div className="bg-red-600 p-3 text-white text-center text-[10px] font-bold uppercase tracking-wider">
                              O que NÃO Interrompe (Irrelevante)
                            </div>
                            <div className="bg-red-50 p-4 space-y-3">
                              <div className="flex gap-3 items-start">
                                <div className="bg-white p-1.5 rounded-lg shadow-sm"><Eye className="w-4 h-4 text-red-600" /></div>
                                <p className="text-[10px] text-red-900">Pedidos de vista e juntada de procuração</p>
                              </div>
                              <div className="flex gap-3 items-start">
                                <div className="bg-white p-1.5 rounded-lg shadow-sm"><Stamp className="w-4 h-4 text-red-600" /></div>
                                <p className="text-[10px] text-red-900">Emissão de certidões e prestação de informações</p>
                              </div>
                              <div className="flex gap-3 items-start">
                                <div className="bg-white p-1.5 rounded-lg shadow-sm"><XCircle className="w-4 h-4 text-red-600" /></div>
                                <p className="text-[10px] text-red-900">Atos que não interferem no curso de apuração</p>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Footer Info */}
                <div className="bg-slate-900 p-4 text-center">
                  <p className="text-[10px] text-slate-400 italic flex items-center justify-center gap-2">
                    <Info className="w-3 h-3" />
                    Fonte: Resolução TCU 344/2022 | Sistema e-TCE | Tribunal de Contas da União
                  </p>
                </div>
              </div>
            </section>

          </div>

          {/* Footer */}
          <div className="p-6 border-t border-slate-100 bg-slate-50 flex justify-end">
            <button 
              onClick={onClose}
              className="siact-btn-primary px-6 py-2 rounded-lg font-bold transition-colors"
            >
              Entendido
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

export default InfoModal;
