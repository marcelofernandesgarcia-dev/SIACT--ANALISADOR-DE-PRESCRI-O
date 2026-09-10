// Arquivo: src/skills/skill-prescricao/validation.ts
import { ProcessData } from '../../_legacy-siact/types';
import { TCU_CONFIG } from '../../_legacy-siact/constants';

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
}

export function validateProcessData(data: Partial<ProcessData>): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  const requiredValidation = validateRequiredFields(data);
  errors.push(...requiredValidation.errors);
  warnings.push(...requiredValidation.warnings);

  if (data.dateOfFact) {
    const dateValidation = validateDateFormat(data.dateOfFact);
    errors.push(...dateValidation.errors);
    warnings.push(...dateValidation.warnings);
  }

  if (data.debtValue !== undefined) {
    const monetaryValidation = validateMonetaryValue(data.debtValue);
    errors.push(...monetaryValidation.errors);
    warnings.push(...monetaryValidation.warnings);
  }

  const completeness = calculateDataCompleteness(data);
  if (completeness < 100) {
    warnings.push(`Dados ${completeness}% completos.`);
  }

  const flags = generateValidationFlags(data);
  warnings.push(...flags);

  return { isValid: errors.length === 0, errors, warnings };
}

export function validateDateFormat(date: string): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  
  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
  if (!dateRegex.test(date)) {
    errors.push('Formato de data inválido. Use YYYY-MM-DD.');
    return { isValid: false, errors, warnings };
  }

  const [year, month, day] = date.split('-').map(Number);
  const dateObj = new Date(year, month - 1, day);
  if (dateObj.getFullYear() !== year || dateObj.getMonth() !== month - 1 || dateObj.getDate() !== day) {
    errors.push('Data inválida.');
  }

  return { isValid: errors.length === 0, errors, warnings };
}

export function validateMonetaryValue(value: number): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (typeof value !== 'number' || isNaN(value) || value < 0) {
    errors.push('Valor monetário inválido. Deve ser um número positivo.');
  }

  return { isValid: errors.length === 0, errors, warnings };
}

export function validateRequiredFields(data: Partial<ProcessData>): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const requiredFields: (keyof ProcessData)[] = ['processNumber', 'dateOfFact', 'debtValue'];

  for (const field of requiredFields) {
    if (data[field] === undefined || data[field] === null || data[field] === '') {
      errors.push(`Campo obrigatório '${field}' está ausente.`);
    }
  }

  return { isValid: errors.length === 0, errors, warnings };
}

export function calculateDataCompleteness(data: Partial<ProcessData>): number {
  const fieldsToCheck = ['processNumber', 'debtValue', 'dateOfFact', 'events', 'bapData'];
  let filled = 0;
  fieldsToCheck.forEach(field => {
    if (data[field as keyof ProcessData]) filled++;
  });
  return Math.round((filled / fieldsToCheck.length) * 100);
}

export function generateValidationFlags(data: Partial<ProcessData>): string[] {
  const flags: string[] = [];
  if (data.debtValue && data.debtValue > TCU_CONFIG.MATERIALITY_THRESHOLD) {
    flags.push(`Valor acima da alçada (R$ ${TCU_CONFIG.MATERIALITY_THRESHOLD}). TCE obrigatória se não houver prescrição.`);
  }
  return flags;
}
