/**
 * SKILL 2: VALIDADOR PDF COM RIGOR
 * Conferência sistemática de qualidade
 * Princípio: Qualidade > Quantidade
 */

import {
  PDFPage,
  ExtractedField,
  PDFValidationRule,
  OCRConfidenceLevel
} from './types';

/**
 * Regras de Validação normativas
 * Baseado em: IN TCU 98/2024, Portaria 121/2025
 */
const VALIDATION_RULES: PDFValidationRule[] = [
  {
    fieldName: 'processNumber',
    required: true,
    dataType: 'processNumber',
    pattern: /^\d{4}\.\d{4}\.\d{4}\.\d{4}$/,
    errorMessage: 'Número de processo inválido (formato: NNNN.NNNN.NNNN.NNNN)',
    normativeReference: 'IN TCU 98/2024 - Seção 3'
  },
  {
    fieldName: 'debtValue',
    required: true,
    dataType: 'currency',
    validator: (value: any) => {
      const num = parseFloat(value);
      return num > 0 && num <= 6000000; // BAP máximo
    },
    errorMessage: 'Valor de débito deve estar entre R$ 0,01 e R$ 6.000.000,00',
    normativeReference: 'Portaria 121/2025 - BAP'
  },
  {
    fieldName: 'dateOfFact',
    required: true,
    dataType: 'date',
    validator: (value: any) => {
      const date = new Date(value);
      return !isNaN(date.getTime());
    },
    errorMessage: 'Data do fato gerador inválida',
    normativeReference: 'IN TCU 98/2024 - Artigo 2º'
  },
  {
    fieldName: 'creditorName',
    required: true,
    dataType: 'string',
    minLength: 5,
    maxLength: 500,
    errorMessage: 'Nome do credor deve ter entre 5 e 500 caracteres',
    normativeReference: 'IN TCU 98/2024'
  },
  {
    fieldName: 'debitorName',
    required: true,
    dataType: 'string',
    minLength: 5,
    maxLength: 500,
    errorMessage: 'Nome do devedor deve ter entre 5 e 500 caracteres',
    normativeReference: 'IN TCU 98/2024'
  }
];

/**
 * Validar qualidade de extração OCR
 */
export function validateOCRQuality(pages: PDFPage[]): {
  averageConfidence: number;
  criticalPages: number[];
  level: OCRConfidenceLevel;
} {
  const confidences = pages.map(p => p.confidence);
  const average = confidences.reduce((a, b) => a + b, 0) / confidences.length;

  const criticalPages = pages
    .filter(p => p.confidence < 60)
    .map(p => p.pageNumber);

  let level: OCRConfidenceLevel;
  if (average >= 95) level = OCRConfidenceLevel.HIGH;
  else if (average >= 80) level = OCRConfidenceLevel.MEDIUM;
  else if (average >= 60) level = OCRConfidenceLevel.LOW;
  else level = OCRConfidenceLevel.CRITICAL;

  return { averageConfidence: average, criticalPages, level };
}

/**
 * Validar campo extraído contra regras
 */
export function validateField(
  fieldName: string,
  value: any,
  rule: PDFValidationRule
): {
  valid: boolean;
  errors: string[];
  suggestedCorrection?: string;
} {
  const errors: string[] = [];

  // Verificar obrigatoriedade
  if (rule.required && (!value || value.toString().trim() === '')) {
    errors.push(`Campo obrigatório faltando: ${fieldName}`);
    return { valid: false, errors };
  }

  if (!value) {
    return { valid: true, errors: [] };
  }

  const stringValue = value.toString().trim();

  // Validar tipo de dado
  switch (rule.dataType) {
    case 'processNumber':
      if (!rule.pattern || !rule.pattern.test(stringValue)) {
        errors.push(rule.errorMessage);
      }
      break;

    case 'currency':
      const currencyNum = parseFloat(stringValue.replace(/[R$.,]/g, ''));
      if (isNaN(currencyNum)) {
        errors.push(`${fieldName} não é número válido`);
      } else if (rule.validator && !rule.validator(currencyNum)) {
        errors.push(rule.errorMessage);
      }
      break;

    case 'date':
      const date = new Date(stringValue);
      if (isNaN(date.getTime())) {
        errors.push(`${fieldName} não é data válida`);
      } else if (rule.validator && !rule.validator(date)) {
        errors.push(rule.errorMessage);
      }
      break;

    case 'string':
      if (rule.minLength && stringValue.length < rule.minLength) {
        errors.push(`${fieldName} muito curto (mínimo: ${rule.minLength})`);
      }
      if (rule.maxLength && stringValue.length > rule.maxLength) {
        errors.push(`${fieldName} muito longo (máximo: ${rule.maxLength})`);
      }
      if (rule.pattern && !rule.pattern.test(stringValue)) {
        errors.push(rule.errorMessage);
      }
      break;
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

/**
 * Validação completa de dados extraídos
 */
export function validateExtractedData(pages: PDFPage[]): {
  manualReviewRequired: boolean;
  criticalFieldsMissing: string[];
  ambiguousFields: string[];
} {
  const ocrQuality = validateOCRQuality(pages);

  return {
    manualReviewRequired: ocrQuality.level === OCRConfidenceLevel.CRITICAL || ocrQuality.criticalPages.length > 0,
    criticalFieldsMissing: [],
    ambiguousFields: ocrQuality.criticalPages.map(p => `Página ${p}`)
  };
}

/**
 * Normalizar valor de acordo com regra
 */
export function normalizeFieldValue(
  fieldName: string,
  value: any,
  rule: PDFValidationRule
): any {
  if (!rule.normalizer) return value;
  return rule.normalizer(value.toString());
}

/**
 * Gerar relatório de validação
 */
export function generateValidationReport(fields: ExtractedField[]): {
  validFields: string[];
  invalidFields: string[];
  warningFields: string[];
  overallQuality: number;
  needsManualReview: boolean;
} {
  const validFields: string[] = [];
  const invalidFields: string[] = [];
  const warningFields: string[] = [];
  let totalScore = 0;

  fields.forEach(field => {
    if (field.validationStatus === 'VALID') {
      validFields.push(field.fieldName);
      totalScore += field.confidence;
    } else if (field.validationStatus === 'INVALID') {
      invalidFields.push(field.fieldName);
    } else if (field.validationStatus === 'AMBIGUOUS') {
      warningFields.push(field.fieldName);
      totalScore += field.confidence * 0.5;
    }
  });

  const overallQuality = Math.round(totalScore / fields.length);
  const needsManualReview = invalidFields.length > 0 || overallQuality < 70;

  return {
    validFields,
    invalidFields,
    warningFields,
    overallQuality,
    needsManualReview
  };
}
