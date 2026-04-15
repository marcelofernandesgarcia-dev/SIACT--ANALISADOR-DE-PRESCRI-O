/**
 * SKILL 3: GERENCIADOR DE QUESITOS
 * Armazenamento, validação e aprovação de quesitos
 */

import { Quesito, QuesitoApprovalWorkflow, QuesitoLibrary } from './types';

const QUESITOS_STORAGE_KEY = 'siact_quesitos';
const APPROVAL_WORKFLOWS_KEY = 'siact_approval_workflows';
const QUESITO_LIBRARIES_KEY = 'siact_quesito_libraries';

/**
 * Salvar quesitos em localStorage + IndexedDB
 */
export async function saveQuesitos(
  processNumber: string,
  quesitos: Quesito[]
): Promise<{ success: boolean; id: string }> {
  try {
    const id = `quesitos-${processNumber}-${Date.now()}`;

    // localStorage
    const existing = localStorage.getItem(QUESITOS_STORAGE_KEY);
    const data = existing ? JSON.parse(existing) : {};

    data[processNumber] = {
      quesitos,
      savedAt: new Date().toISOString(),
      version: 1
    };

    localStorage.setItem(QUESITOS_STORAGE_KEY, JSON.stringify(data));

    console.log(`✅ ${quesitos.length} quesitos salvos para ${processNumber}`);

    return { success: true, id };
  } catch (error) {
    console.error('❌ Erro ao salvar quesitos:', error);
    return { success: false, id: '' };
  }
}

/**
 * Recuperar quesitos
 */
export function getQuesitos(processNumber: string): Quesito[] {
  try {
    const data = localStorage.getItem(QUESITOS_STORAGE_KEY);
    if (!data) return [];

    const parsed = JSON.parse(data);
    return parsed[processNumber]?.quesitos || [];
  } catch (error) {
    console.error('❌ Erro ao recuperar quesitos:', error);
    return [];
  }
}

/**
 * Atualizar status de aprovação
 */
export async function updateQuesitoApprovalStatus(
  processNumber: string,
  quesitoId: string,
  status: 'APPROVED' | 'REJECTED',
  reviewedBy: string,
  comments?: string
): Promise<QuesitoApprovalWorkflow> {
  const quesitos = getQuesitos(processNumber);
  const quesito = quesitos.find(q => q.id === quesitoId);

  if (!quesito) {
    throw new Error(`Quesito ${quesitoId} não encontrado`);
  }

  const workflow: QuesitoApprovalWorkflow = {
    quesitoId,
    status: status === 'APPROVED' ? 'APPROVED' : 'REJECTED',
    submittedAt: quesito.generatedAt,
    reviewedAt: new Date().toISOString(),
    reviewedBy,
    approvalComments: comments,
    revisions: []
  };

  // Atualizar quesito
  quesito.approved = status === 'APPROVED';
  quesito.notes = comments;

  // Salvar
  await saveQuesitos(processNumber, quesitos);

  // Registrar workflow
  const workflows = localStorage.getItem(APPROVAL_WORKFLOWS_KEY);
  const allWorkflows = workflows ? JSON.parse(workflows) : [];
  allWorkflows.push(workflow);
  localStorage.setItem(APPROVAL_WORKFLOWS_KEY, JSON.stringify(allWorkflows));

  return workflow;
}

/**
 * Revisar quesito (com correções)
 */
export async function reviseQuesito(
  processNumber: string,
  quesitoId: string,
  revisedText: string,
  reason: string,
  revisedBy: string
): Promise<Quesito> {
  const quesitos = getQuesitos(processNumber);
  const quesito = quesitos.find(q => q.id === quesitoId);

  if (!quesito) {
    throw new Error(`Quesito ${quesitoId} não encontrado`);
  }

  // Registrar revisão
  const workflows = localStorage.getItem(APPROVAL_WORKFLOWS_KEY);
  const allWorkflows = workflows ? JSON.parse(workflows) : [];
  const workflow = allWorkflows.find((w: any) => w.quesitoId === quesitoId);

  if (workflow) {
    if (!workflow.revisions) workflow.revisions = [];
    workflow.revisions.push({
      originalText: quesito.description,
      revisedText,
      reason,
      revisedAt: new Date().toISOString(),
      revisedBy
    });
    workflow.status = 'REVISED';
  }

  // Atualizar quesito
  quesito.description = revisedText;
  quesito.notes = (quesito.notes || '') + `\n[REVISÃO ${new Date().toLocaleDateString()}]: ${reason}`;

  await saveQuesitos(processNumber, quesitos);
  localStorage.setItem(APPROVAL_WORKFLOWS_KEY, JSON.stringify(allWorkflows));

  return quesito;
}

/**
 * Criar biblioteca de quesitos reutilizáveis
 */
export async function createQuesitoLibrary(
  name: string,
  description: string,
  quesitos: Quesito[],
  category: string,
  tags?: string[]
): Promise<QuesitoLibrary> {
  const library: QuesitoLibrary = {
    id: `lib-${Date.now()}`,
    name,
    description,
    quesitos,
    category,
    normativeReferences: [...new Set(quesitos.flatMap(q => q.normativeReference ? [q.normativeReference] : []))],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    isPublished: false,
    tags: tags || []
  };

  const libraries = localStorage.getItem(QUESITO_LIBRARIES_KEY);
  const allLibraries = libraries ? JSON.parse(libraries) : [];
  allLibraries.push(library);

  localStorage.setItem(QUESITO_LIBRARIES_KEY, JSON.stringify(allLibraries));

  console.log(`📚 Biblioteca "${name}" criada com ${quesitos.length} quesitos`);

  return library;
}

/**
 * Obter bibliotecas disponíveis
 */
export function getQuesitoLibraries(): QuesitoLibrary[] {
  try {
    const libraries = localStorage.getItem(QUESITO_LIBRARIES_KEY);
    return libraries ? JSON.parse(libraries) : [];
  } catch (error) {
    console.error('❌ Erro ao recuperar bibliotecas:', error);
    return [];
  }
}

/**
 * Reutilizar quesitos de biblioteca
 */
export async function reuseQuesitoFromLibrary(
  processNumber: string,
  libraryId: string,
  quesitoId: string
): Promise<Quesito> {
  const libraries = getQuesitoLibraries();
  const library = libraries.find(l => l.id === libraryId);

  if (!library) {
    throw new Error(`Biblioteca ${libraryId} não encontrada`);
  }

  const sourceQuesito = library.quesitos.find(q => q.id === quesitoId);

  if (!sourceQuesito) {
    throw new Error(`Quesito ${quesitoId} não encontrado na biblioteca`);
  }

  // Clonar quesito
  const newQuesito: Quesito = {
    ...sourceQuesito,
    id: `quesito-${Date.now()}`,
    generatedAt: new Date().toISOString(),
    approved: false,
    notes: `Reutilizado da biblioteca "${library.name}"`
  };

  const quesitos = getQuesitos(processNumber);
  quesitos.push(newQuesito);

  await saveQuesitos(processNumber, quesitos);

  return newQuesito;
}

/**
 * Exportar quesitos para PDF/Word
 */
export function generateQuesitoDocument(
  quesitos: Quesito[],
  processNumber: string,
  format: 'text' | 'html' = 'html'
): string {
  if (format === 'text') {
    return generateQuesitoText(quesitos, processNumber);
  }
  return generateQuesitoHTML(quesitos, processNumber);
}

function generateQuesitoText(quesitos: Quesito[], processNumber: string): string {
  let text = `QUESITOS TÉCNICOS - PROCESSO ${processNumber}\n`;
  text += `Data: ${new Date().toLocaleDateString('pt-BR')}\n`;
  text += `Total de Quesitos: ${quesitos.length}\n\n`;

  for (const q of quesitos) {
    text += `\n${q.number}. ${q.title}\n`;
    text += `Tipo: ${q.type} | Severidade: ${q.severity}\n`;
    text += `${q.description}\n`;

    if (q.normativeReference) {
      text += `Normativo: ${q.normativeReference}\n`;
    }

    if (q.suggestedApproach) {
      text += `Abordagem: ${q.suggestedApproach}\n`;
    }

    if (q.expectedEvidences && q.expectedEvidences.length > 0) {
      text += `Evidências esperadas:\n`;
      q.expectedEvidences.forEach(e => {
        text += `  - ${e}\n`;
      });
    }

    text += '\n' + '='.repeat(80) + '\n';
  }

  return text;
}

function generateQuesitoHTML(quesitos: Quesito[], processNumber: string): string {
  let html = `<div><h2>Quesitos - ${processNumber}</h2>`;
  html += `<h3>QUESITOS TÉCNICOS</h3>`;
  html += `<p>Processo: ${processNumber}</p>`;
  html += `<p>Total: ${quesitos.length}</p>`;

  for (const q of quesitos) {
    html += `<div>`;
    html += `<h4>${q.number}. ${q.title}</h4>`;
    html += `<p>Tipo: ${q.type} | Severidade: ${q.severity}</p>`;
    html += `<p>${q.description}</p>`;

    if (q.normativeReference) {
      html += `<p>Normativo: ${q.normativeReference}</p>`;
    }

    if (q.expectedEvidences && q.expectedEvidences.length > 0) {
      html += `<p>Evidências esperadas:</p><ul>`;
      q.expectedEvidences.forEach(e => {
        html += `<li>${e}</li>`;
      });
      html += `</ul>`;
    }

    html += `</div><hr/>`;
  }

  html += `</div>`;
  return html;
}

/**
 * Obter estatísticas de quesitos
 */
export function getQuesitoStatistics(quesitos: Quesito[]): {
  total: number;
  approved: number;
  pending: number;
  byType: { [key: string]: number };
  bySeverity: { [key: string]: number };
  avgConfidence: number;
} {
  const approved = quesitos.filter(q => q.approved).length;
  const pending = quesitos.length - approved;

  const byType: { [key: string]: number } = {};
  const bySeverity: { [key: string]: number } = {};

  quesitos.forEach(q => {
    byType[q.type] = (byType[q.type] || 0) + 1;
    bySeverity[q.severity] = (bySeverity[q.severity] || 0) + 1;
  });

  const avgConfidence = quesitos.length > 0
    ? quesitos.reduce((sum, q) => sum + (q.confidence || 0), 0) / quesitos.length
    : 0;

  return {
    total: quesitos.length,
    approved,
    pending,
    byType,
    bySeverity,
    avgConfidence: Math.round(avgConfidence)
  };
}
