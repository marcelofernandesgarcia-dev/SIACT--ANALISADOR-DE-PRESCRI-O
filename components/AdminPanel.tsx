import React, { useState } from 'react';
import { X, ShieldCheck, Activity, History, Database, Save, RefreshCw, AlertTriangle, CheckCircle2, Plus, LogOut } from 'lucide-react';
import { SYSTEM_VERSION } from '../constants';
import { motion, AnimatePresence } from 'framer-motion';
import { Card as AntdCard, Row, Col, Statistic, Tag, List, Typography } from 'antd';
import { CheckCircleOutlined, WarningOutlined } from '@ant-design/icons';

const { Text } = Typography;
const Card = AntdCard as any;

interface AdminPanelProps {
  isOpen: boolean;
  onClose: () => void;
  adminEmail: string;
  logs: string[];
  snapshots: string[];
  metadata: string;
  onSaveMetadata: (metadata: string) => void;
  onCreateSnapshot: () => void;
  onLogout: () => void;
  analysisResult: {
    prescriptionStatus: string;
    bapStatus: string;
    checklistCount: string;
    checklist: { label: string; valor: string | null }[];
  } | null;
}

const AdminPanel: React.FC<AdminPanelProps> = ({
  isOpen,
  onClose,
  adminEmail,
  logs,
  snapshots,
  metadata,
  onSaveMetadata,
  onCreateSnapshot,
  onLogout,
  analysisResult
}) => {
  const [activeTab, setActiveTab] = useState<'audit' | 'snapshots' | 'logs' | 'metadata'>('audit');
  const [localMetadata, setLocalMetadata] = useState(metadata);
  const [jsonError, setJsonError] = useState<string | null>(null);

  const handleSaveMetadata = () => {
    try {
      if (localMetadata.trim()) {
        JSON.parse(localMetadata);
      }
      setJsonError(null);
      onSaveMetadata(localMetadata);
    } catch (e: any) {
      setJsonError(`JSON Inválido: ${e.message}`);
    }
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[100] bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4"
      >
        <motion.div 
          initial={{ scale: 0.95, y: 20 }}
          animate={{ scale: 1, y: 0 }}
          exit={{ scale: 0.95, y: 20 }}
          className="bg-slate-900 border border-slate-800 w-full max-w-5xl h-[80vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="p-6 border-b border-slate-800 flex justify-between items-center bg-slate-900/50">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-amber-500/20 rounded-lg">
                <ShieldCheck className="w-6 h-6 text-amber-500" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-white tracking-tight">PAINEL MASTER <span className="text-amber-500 font-mono text-sm ml-2">v1.1</span></h2>
                <p className="text-xs text-slate-400">Autenticado como: <span className="text-amber-400 font-medium">{adminEmail}</span></p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button 
                onClick={onLogout}
                className="siact-btn-secondary flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition"
              >
                <LogOut className="w-4 h-4" /> LOGOUT
              </button>
              <button 
                onClick={onClose}
                className="p-2 hover:bg-slate-800 rounded-full transition text-slate-400 hover:text-white"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
          </div>

          <div className="flex flex-1 overflow-hidden">
            {/* Sidebar Tabs */}
            <div className="w-64 border-r border-slate-800 p-4 flex flex-col gap-2 bg-slate-900/30">
              <button 
                onClick={() => setActiveTab('audit')}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition ${activeTab === 'audit' ? 'bg-amber-500 text-slate-900' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'}`}
              >
                <Activity className="w-4 h-4" /> Dashboard de Skills
              </button>
              <button 
                onClick={() => setActiveTab('snapshots')}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition ${activeTab === 'snapshots' ? 'bg-amber-500 text-slate-900' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'}`}
              >
                <RefreshCw className="w-4 h-4" /> Dashboard de Versões
              </button>
              <button 
                onClick={() => setActiveTab('logs')}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition ${activeTab === 'logs' ? 'bg-amber-500 text-slate-900' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'}`}
              >
                <History className="w-4 h-4" /> Log de Erros
              </button>
              <button 
                onClick={() => setActiveTab('metadata')}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition ${activeTab === 'metadata' ? 'bg-amber-500 text-slate-900' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'}`}
              >
                <Database className="w-4 h-4" /> Injeção de Metadados
              </button>
            </div>

            {/* Content Area */}
            <div className="flex-1 overflow-y-auto p-8 bg-slate-950/50">
              {activeTab === 'audit' && (
                <div className="space-y-6">
                  <h3 className="text-lg font-bold text-white flex items-center gap-2">
                    <Activity className="w-5 h-5 text-amber-500" /> Dashboard de Auditoria BAP ({SYSTEM_VERSION})
                  </h3>
                  
                  {analysisResult ? (
                    <div className="bg-slate-900/50 p-6 rounded-2xl border border-slate-800">
                      {/* 1. Scorecards de Resumo Rápido (UX de Impacto) */}
                      <Row gutter={16} style={{ marginBottom: '24px' }}>
                        <Col span={8}>
                          <Card bordered={false} style={{ borderLeft: '4px solid #52c41a', background: '#0f172a' }}>
                            <Statistic 
                              title={<span className="text-slate-400">Status de Prescrição</span>} 
                              value={analysisResult.prescriptionStatus} 
                              valueStyle={{ color: analysisResult.prescriptionStatus === 'NÃO PRESCRITO' ? '#52c41a' : '#ff4d4f', fontSize: '18px', fontWeight: 'bold' }} 
                            />
                          </Card>
                        </Col>
                        <Col span={8}>
                          <Card bordered={false} style={{ borderLeft: '4px solid #1890ff', background: '#0f172a' }}>
                            <Statistic 
                              title={<span className="text-slate-400">Elegibilidade BAP</span>} 
                              value={analysisResult.bapStatus} 
                              valueStyle={{ color: '#1890ff', fontSize: '18px', fontWeight: 'bold' }}
                              prefix={<CheckCircleOutlined style={{ color: '#1890ff' }} />} 
                            />
                          </Card>
                        </Col>
                        <Col span={8}>
                          <Card bordered={false} style={{ borderLeft: '4px solid #faad14', background: '#0f172a' }}>
                            <Statistic 
                              title={<span className="text-slate-400">Itens Art. 30</span>} 
                              value={analysisResult.checklistCount} 
                              valueStyle={{ color: '#faad14', fontSize: '18px', fontWeight: 'bold' }}
                              suffix={<span className="text-slate-500 text-sm">/ 12</span>} 
                            />
                          </Card>
                        </Col>
                      </Row>

                      {/* 2. Checklist Detalhado da Portaria 121/2025 */}
                      <Card 
                        title={<span className="text-slate-200">Checklist de Cadastramento BAP (Art. 30)</span>}
                        style={{ background: '#0f172a', borderColor: '#1e293b' }}
                        headStyle={{ borderBottom: '1px solid #1e293b' }}
                      >
                        <List
                          grid={{ gutter: 16, xs: 1, sm: 1, md: 2, lg: 2, xl: 2, xxl: 2 }}
                          dataSource={analysisResult.checklist}
                          renderItem={(item: { label: string; valor: string | null }) => (
                            <List.Item>
                              <Card size="small" style={{ background: '#1e293b', borderColor: '#334155' }}>
                                <Text strong style={{ color: '#cbd5e1' }}>{item.label}</Text>
                                <div style={{ marginTop: '8px' }}>
                                  {item.valor ? (
                                    <Tag color="green" style={{ whiteSpace: 'normal', height: 'auto', padding: '4px 8px' }}>{item.valor}</Tag>
                                  ) : (
                                    <Tag color="volcano" icon={<WarningOutlined />}>CONSULTA MANUAL</Tag>
                                  )}
                                </div>
                              </Card>
                            </List.Item>
                          )}
                        />
                      </Card>
                      
                      <div className="mt-6 p-4 bg-amber-500/10 border border-amber-500/20 rounded-xl">
                        <p className="text-xs text-amber-200/70 italic">
                          🤖 Nota: Informações extraídas via IA. A validação técnica pelo Administrador Marcelo é obrigatória antes da exportação.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-20 bg-slate-900/50 rounded-2xl border border-slate-800">
                      <AlertTriangle className="w-12 h-12 text-slate-700 mx-auto mb-4 opacity-20" />
                      <p className="text-slate-500">Nenhum processo analisado para exibição no dashboard.</p>
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'snapshots' && (
                <div className="space-y-6">
                  <div className="flex justify-between items-center">
                    <h3 className="text-lg font-bold text-white flex items-center gap-2">
                      <RefreshCw className="w-5 h-5 text-amber-500" /> Pontos de Restauração da Inteligência
                    </h3>
                    <button 
                      onClick={onCreateSnapshot}
                      className="siact-btn-primary flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition"
                    >
                      <Plus className="w-4 h-4" /> CRIAR SNAPSHOT
                    </button>
                  </div>
                  <div className="space-y-3">
                    {snapshots.length === 0 ? (
                      <div className="text-center py-12 border-2 border-dashed border-slate-800 rounded-2xl">
                        <RefreshCw className="w-12 h-12 text-slate-700 mx-auto mb-3 opacity-20" />
                        <p className="text-slate-500 text-sm">Nenhum snapshot criado nesta sessão.</p>
                      </div>
                    ) : (
                      snapshots.map((s, i) => (
                        <div key={i} className="bg-slate-900 p-4 rounded-xl border border-slate-800 flex justify-between items-center">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 bg-amber-500/10 rounded flex items-center justify-center">
                              <span className="text-amber-500 font-bold text-xs">{snapshots.length - i}</span>
                            </div>
                            <div>
                              <p className="text-sm font-bold text-white">{s}</p>
                              <p className="text-[10px] text-slate-500 uppercase">Estado da Skill: Estável</p>
                            </div>
                          </div>
                          <button className="text-[10px] font-bold text-amber-500 hover:underline">RESTAURAR</button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'logs' && (
                <div className="space-y-6">
                  <h3 className="text-lg font-bold text-white flex items-center gap-2">
                    <History className="w-5 h-5 text-amber-500" /> Histórico de Erros e Correções Normativas
                  </h3>
                  <div className="bg-slate-900 rounded-2xl border border-slate-800 overflow-hidden">
                    <div className="p-3 bg-slate-800/50 border-b border-slate-800 grid grid-cols-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                      <span>Timestamp</span>
                      <span>Tipo de Erro</span>
                      <span className="col-span-2">Correção Aplicada</span>
                    </div>
                    <div className="divide-y divide-slate-800">
                      {logs.length === 0 ? (
                        <div className="p-12 text-center text-slate-600 italic text-sm">Aguardando telemetria de auditoria...</div>
                      ) : (
                        logs.map((log, i) => (
                          <div key={i} className="p-4 grid grid-cols-4 text-xs items-center hover:bg-slate-800/30 transition">
                            <span className="text-slate-500 font-mono">{new Date().toLocaleTimeString()}</span>
                            <span className="text-amber-400 font-bold">Divergência de Fólio</span>
                            <span className="col-span-2 text-slate-300">{log}</span>
                          </div>
                        ))
                      )}
                      <div className="p-4 grid grid-cols-4 text-xs items-center bg-slate-900/50">
                        <span className="text-slate-500 font-mono">10:22:45</span>
                        <span className="text-emerald-400 font-bold">Auto-Correção</span>
                        <span className="col-span-2 text-slate-300">Ajuste de hiato intercorrente conforme Res. 344/22.</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'metadata' && (
                <div className="space-y-6">
                  <div className="flex justify-between items-center">
                    <h3 className="text-lg font-bold text-white flex items-center gap-2">
                      <Database className="w-5 h-5 text-amber-500" /> Injeção de Regras de Negócio e Alçadas
                    </h3>
                    <button 
                      onClick={handleSaveMetadata}
                      className="siact-btn-accent flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition"
                    >
                      <Save className="w-4 h-4" /> SALVAR REGRAS
                    </button>
                  </div>
                  <p className="text-sm text-slate-400">Insira novas tabelas de alçada ou regras de rigidez que terão precedência absoluta sobre o motor padrão.</p>
                  <div className="relative">
                    <textarea 
                      value={localMetadata}
                      onChange={(e) => {
                        setLocalMetadata(e.target.value);
                        setJsonError(null);
                      }}
                      placeholder="Ex: { 'IN_98_2024_ALCADA': 120000, 'HIATO_CRITICO_DIAS': 1065 }"
                      className={`w-full h-64 bg-slate-900 border ${jsonError ? 'border-red-500' : 'border-slate-800'} rounded-2xl p-6 text-amber-400 font-mono text-sm focus:ring-2 focus:ring-amber-500 outline-none resize-none`}
                    />
                    {jsonError && (
                      <div className="absolute bottom-4 left-6 right-6 p-2 bg-red-500/20 border border-red-500/30 rounded-lg text-red-400 text-[10px] font-bold">
                        {jsonError}
                      </div>
                    )}
                  </div>
                  <div className="p-4 bg-amber-500/10 border border-amber-500/20 rounded-xl flex items-start gap-3">
                    <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-bold text-amber-500 uppercase mb-1">Aviso de Precedência</p>
                      <p className="text-[11px] text-amber-200/70 leading-relaxed">As regras injetadas aqui são consideradas "Hard Constraints". O sistema ignorará qualquer instrução de usuário que tente contornar estas definições de rigidez.</p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};

export default AdminPanel;
