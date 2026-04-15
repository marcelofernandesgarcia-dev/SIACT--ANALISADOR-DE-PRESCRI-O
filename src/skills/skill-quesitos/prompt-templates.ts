/**
 * SKILL 3: TEMPLATES DE PROMPTS PARA GEMINI
 * Prompts estruturados e reutilizáveis
 */

import { QuesitoPromptTemplate } from './types';

export const QUESITO_PROMPT_TEMPLATES: QuesitoPromptTemplate[] = [
  {
    id: 'template-admissibility',
    name: 'Template - Quesitos de Admissibilidade',
    phase: 'ADMISSIBILITY',
    template: `Baseado nos dados abaixo, gere quesitos para validar a admissibilidade da análise:

DADOS DO PROCESSO:
{{processNumber}}
Valor: {{debtValue}}
Período: {{period}}

NORMATIVOS APLICÁVEIS:
{{normatives}}

Gere {{count}} quesitos focando em:
1. Materialidade do débito
2. Temporalidade (máximo 10 anos)
3. Documentação obrigatória
4. Conformidade procedimental`,
    variables: ['processNumber', 'debtValue', 'period', 'normatives', 'count'],
    normativeReferences: ['IN TCU 98/2024'],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },

  {
    id: 'template-prescription',
    name: 'Template - Quesitos de Prescrição',
    phase: 'PRESCRIPTION',
    template: `Baseado na cronologia dos eventos, gere quesitos para validar a prescrição:

CRONOLOGIA:
{{timeline}}

EVENTOS INTERRUPTIVOS:
{{events}}

ÚLTIMA DATA RELEVANTE:
{{lastDate}}

NORMATIVOS:
{{normatives}}

Gere {{count}} quesitos focando em:
1. Validade dos eventos interruptivos
2. Cronologia e datas exatas
3. Prazos prescreventes (5 anos principal + 3 intercorrente)
4. Interrupts que reiniciam o prazo`,
    variables: ['timeline', 'events', 'lastDate', 'normatives', 'count'],
    normativeReferences: ['Resolução TCU 344/2022', 'IN TCU 98/2024'],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },

  {
    id: 'template-bap',
    name: 'Template - Quesitos de Elegibilidade BAP',
    phase: 'BAP_ELIGIBILITY',
    template: `Baseado nos critérios BAP, gere quesitos para validar elegibilidade:

DADOS FINANCEIROS:
Valor do débito: {{debtValue}}
Limite BAP: R$ 6.000.000,00
Status: {{bapStatus}}

CRITÉRIOS:
- Paralisia >= 5 anos: {{paralysis}}
- Sem certificação CGU: {{cguStatus}}
- Sem solução consensual: {{consensualStatus}}
- Conformidade normativa: {{complianceStatus}}

NORMATIVOS:
{{normatives}}

Gere {{count}} quesitos validando cada critério BAP`,
    variables: ['debtValue', 'bapStatus', 'paralysis', 'cguStatus', 'consensualStatus', 'complianceStatus', 'normatives', 'count'],
    normativeReferences: ['Portaria 121/2025', 'Resolução TCU 344/2022'],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },

  {
    id: 'template-comprehensive',
    name: 'Template - Análise Completa',
    phase: 'FINAL_VALIDATION',
    template: `Baseado em toda a análise, gere quesitos para validação final:

PROCESSO: {{processNumber}}
FASE: {{phase}}
RESULTADO ATUAL: {{result}}

ACHADOS CRÍTICOS:
{{findings}}

PRÓXIMAS ETAPAS:
{{nextSteps}}

NORMATIVOS APLICÁVEIS:
{{normatives}}

Gere {{count}} quesitos para:
1. Consolidar achados críticos
2. Validar conformidade total
3. Sugerir próximos passos
4. Documentar evidências finais`,
    variables: ['processNumber', 'phase', 'result', 'findings', 'nextSteps', 'normatives', 'count'],
    normativeReferences: ['IN TCU 98/2024', 'Portaria 121/2025', 'Resolução TCU 344/2022'],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }
];

/**
 * Obter template por ID
 */
export function getTemplateById(id: string): QuesitoPromptTemplate | undefined {
  return QUESITO_PROMPT_TEMPLATES.find(t => t.id === id);
}

/**
 * Obter templates por fase
 */
export function getTemplatesByPhase(phase: string): QuesitoPromptTemplate[] {
  return QUESITO_PROMPT_TEMPLATES.filter(t => t.phase === phase);
}

/**
 * Substituir variáveis no template
 */
export function substituteTemplateVariables(
  template: string,
  variables: { [key: string]: string | number | boolean | any[] }
): string {
  let result = template;

  for (const [key, value] of Object.entries(variables)) {
    const placeholder = `{{${key}}}`;
    let replacement: string;

    if (Array.isArray(value)) {
      replacement = value.join('\n');
    } else if (typeof value === 'object') {
      replacement = JSON.stringify(value, null, 2);
    } else {
      replacement = String(value);
    }

    result = result.replaceAll(placeholder, replacement);
  }

  return result;
}

/**
 * Validar se todas as variáveis foram substituídas
 */
export function validateSubstitution(text: string): {
  isValid: boolean;
  missingVariables: string[];
} {
  const placeholderRegex = /\{\{(\w+)\}\}/g;
  const matches = text.match(placeholderRegex);

  if (!matches) {
    return { isValid: true, missingVariables: [] };
  }

  const missingVariables = matches.map(m => m.replace(/\{\{|\}\}/g, ''));

  return {
    isValid: false,
    missingVariables
  };
}
