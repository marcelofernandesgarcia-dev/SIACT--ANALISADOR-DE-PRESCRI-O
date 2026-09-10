/**
 * SKILL 2: ORQUESTRADOR PRINCIPAL PDF/OCR
 * Coordena fluxo completo de processamento
 * Princípios: Qualidade > Quantidade | Rigor Sistemático
 */

import * as pdfjsLib from 'pdfjs-dist';
import Tesseract from 'tesseract.js';
import { 
  PDFProcessingResult, 
  ProcessDataExtracted, 
  PDFMetadata,
  PDFPage,
  PDFValidationStatus,
  PDFProcessingError,
  OCRConfidenceLevel
} from './types';
import { logAuditEvent } from './audit-logger';
import { validateExtractedData } from './pdf-validator';
import { cachePDFResult, getCachedPDFResult } from './pdf-cache';
import { calculateChecksum, normalizeText } from './utils';

// Set worker path para pdfjs-dist
pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;

export class PDFProcessor {
  private maxFileSize: number = 50 * 1024 * 1024; // 50MB
  private supportedFormats: string[] = ['application/pdf'];
  private ocrLanguages: string = 'por+eng'; // Português + Inglês

  /**
   * FASE 1: Validação de Entrada (Pré-processamento)
   */
  async validateInput(file: File): Promise<{ valid: boolean; errors: string[] }> {
    const errors: string[] = [];

    if (!file) {
      errors.push('Nenhum arquivo fornecido');
      return { valid: false, errors };
    }

    if (!this.supportedFormats.includes(file.type)) {
      errors.push(`Formato não suportado: ${file.type}. Use PDF.`);
    }

    if (file.size > this.maxFileSize) {
      errors.push(`Arquivo muito grande: ${(file.size / 1024 / 1024).toFixed(2)}MB. Máximo: 50MB.`);
    }

    if (file.size === 0) {
      errors.push('Arquivo vazio');
    }

    return { valid: errors.length === 0, errors };
  }

  /**
   * FASE 2: Cálculo de Hash (Integridade)
   */
  async calculateFileHash(file: File): Promise<string> {
    const buffer = await file.arrayBuffer();
    return calculateChecksum(buffer);
  }

  /**
   * FASE 3: Verificar Cache
   */
  async checkCache(fileHash: string): Promise<PDFProcessingResult | null> {
    return getCachedPDFResult(fileHash);
  }

  /**
   * FASE 4: Carregamento e Extração Inicial
   */
  async loadAndExtractPDF(file: File): Promise<{
    pdf: pdfjsLib.PDFDocumentProxy;
    metadata: PDFMetadata;
  }> {
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument(arrayBuffer).promise;

    // Detectar se PDF é scanned (imagens) ou texto nativo
    const firstPage = await pdf.getPage(1);
    const textContent = await firstPage.getTextContent();
    const isScanned = textContent.items.length < 10; // Heurística simples

    const metadata: PDFMetadata = {
      fileName: file.name,
      fileSize: file.size,
      uploadedAt: new Date().toISOString(),
      pageCount: pdf.numPages,
      isScanned,
      extractionMethod: isScanned ? 'OCR' : 'TEXT',
      validationStatus: PDFValidationStatus.PENDING,
      qualityScore: 0,
      checksum: await this.calculateFileHash(file)
    };

    return { pdf, metadata };
  }

  /**
   * FASE 5: Extração de Texto (Nativo + OCR Fallback)
   */
  async extractPages(
    pdf: pdfjsLib.PDFDocumentProxy,
    metadata: PDFMetadata,
    onProgress?: (msg: string) => void
  ): Promise<PDFPage[]> {
    const pages: PDFPage[] = [];
    const startTime = Date.now();

    for (let i = 1; i <= pdf.numPages; i++) {
      onProgress?.(` Extraindo página ${i}/${pdf.numPages}...`);

      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      const viewport = page.getViewport({ scale: 1.5 });

      // Extração nativa
      let nativeText = textContent.items
        .map((item: any) => item.str)
        .join(' ');

      nativeText = normalizeText(nativeText);
      const nativeConfidence = nativeText.length > 50 ? 95 : 0; // Heurística

      let finalText = nativeText;
      let finalConfidence = nativeConfidence;
      let extractionMethod: 'TEXT' | 'OCR' | 'HYBRID' = 'TEXT';

      // Se confiança baixa, usar OCR
      if (nativeConfidence < 70 || metadata.isScanned) {
        onProgress?.(`  ⚠️ OCR necessário na página ${i}...`);
        const ocrResult = await this.performOCR(page, i);
        
        if (ocrResult.confidence > nativeConfidence) {
          finalText = ocrResult.text;
          finalConfidence = ocrResult.confidence;
          extractionMethod = nativeConfidence > 0 ? 'HYBRID' : 'OCR';
        }
      }

      pages.push({
        pageNumber: i,
        text: finalText,
        confidence: finalConfidence,
        images: {
          // Contagem real de imagens por página não implementada -- a
          // checagem anterior (`page.getOperatorList ? 1 : 0`) testava a
          // existência do método, que a API do pdfjs sempre garante, e
          // por isso sempre avaliava 1 independente do conteúdo real da
          // página. Corrigido na Etapa 9 (upgrade pdfjs-dist v4->v5,
          // TypeScript passou a apontar a checagem como sempre-verdadeira).
          // Campo não é lido em nenhum lugar do código hoje.
          count: 0,
          hasText: finalText.length > 0
        },
        coordinates: {
          width: viewport.width,
          height: viewport.height,
          dpi: 96 // Padrão web
        },
        hasMarkers: this.detectMarkers(finalText)
      });
    }

    const extractionTime = Date.now() - startTime;
    metadata.extractionMethod = pages.some(p => p.text.length > 50) ? 'TEXT' : 'OCR';

    return pages;
  }

  /**
   * FASE 6: OCR com Tesseract.js
   */
  private async performOCR(
    page: pdfjsLib.PDFPageProxy,
    pageNumber: number
  ): Promise<{ text: string; confidence: number }> {
    try {
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d');
      const viewport = page.getViewport({ scale: 2 }); // Scale 2x para melhor OCR

      canvas.width = viewport.width;
      canvas.height = viewport.height;

      // pdfjs-dist v5 passou a exigir 'canvas' em RenderParameters (não
      // era obrigatório na v4) -- corrigido na Etapa 9.
      const renderContext = {
        canvas,
        canvasContext: context!,
        viewport
      };

      await page.render(renderContext).promise;

      // OCR com Tesseract
      const result = await Tesseract.recognize(
        canvas,
        this.ocrLanguages,
        { logger: (m) => console.log(`OCR Página ${pageNumber}:`, m.status) }
      );

      const text = normalizeText(result.data.text);
      const confidence = (result.data.confidence || 0);

      return {
        text,
        confidence: Math.min(confidence, 100)
      };
    } catch (error) {
      console.error(`OCR falhou na página ${pageNumber}:`, error);
      return { text: '', confidence: 0 };
    }
  }

  /**
   * FASE 7: Detecção de Marcadores
   */
  private detectMarkers(text: string): boolean {
    const markers = [
      /marca.*água/i,
      /selo/i,
      /autenticad/i,
      /assinado/i,
      /carimbo/i
    ];

    return markers.some(pattern => pattern.test(text));
  }

  /**
   * FASE 8: Extração de Campos Estruturados
   */
  async extractStructuredFields(
    pages: PDFPage[]
  ): Promise<{ fields: any; timeline: any[] }> {
    const combinedText = pages.map(p => p.text).join('\n\n');
    const timeline: any[] = [];

    // Padrões regex para campos críticos
    const patterns = {
      processNumber: /(?:processo|nº|n\.º|number)\s*:?\s*(\d{4}\.\d{4}\.\d{4}\.\d{4})/i,
      eTceNumber: /(?:e-tce|etce|código)\s*:?\s*(\d+)/i,
      debtValue: /(?:valor|débito|valores)\s*(?:da|do|do débito)\s*:?\s*(?:R\$|r\$)?\s*([\d.,]+)/i,
      dateOfFact: /(?:data|fato|fato gerador)\s*:?\s*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4})/i,
      creditorName: /(?:credor|favorecido)\s*:?\s*([^\n]+)/i,
      debitorName: /(?:devedor|ordenador|ordenante)\s*:?\s*([^\n]+)/i
    };

    const fields: any = {};

    for (const [key, pattern] of Object.entries(patterns)) {
      const match = combinedText.match(pattern);
      if (match) {
        fields[key] = {
          value: match[1],
          confidence: 85,
          pageNumber: this.findPageWithText(pages, match[0])
        };
        timeline.push({
          type: 'FIELD_EXTRACTED',
          field: key,
          value: match[1],
          timestamp: new Date().toISOString()
        });
      }
    }

    return { fields, timeline };
  }

  /**
   * Utilitário: Encontrar página com texto
   */
  private findPageWithText(pages: PDFPage[], text: string): number {
    const page = pages.find(p => p.text.includes(text));
    return page?.pageNumber || 1;
  }

  /**
   * ORQUESTRAÇÃO PRINCIPAL
   */
  async processPDF(
    file: File,
    onProgress?: (msg: string) => void
  ): Promise<PDFProcessingResult> {
    const startTime = Date.now();
    const result: PDFProcessingResult = {
      success: false,
      errors: [],
      warnings: [],
      timeline: { uploadTime: 0, extractionTime: 0, ocrTime: 0, validationTime: 0, totalTime: 0 },
      auditLog: {
        timestamp: new Date().toISOString(),
        operation: 'PDF_PROCESSING',
        status: 'FAILURE',
        details: {}
      }
    };

    try {
      // Passo 1: Validação
      onProgress?.('🔍 Validando arquivo...');
      const validation = await this.validateInput(file);
      if (!validation.valid) {
        result.errors = validation.errors.map(e => ({
          code: 'INVALID_FORMAT',
          message: e,
          severity: 'ERROR',
          recoverable: false
        }));
        return result;
      }

      // Passo 2: Hash e Cache
      onProgress?.('⚡ Verificando cache...');
      const fileHash = await this.calculateFileHash(file);
      const cached = await this.checkCache(fileHash);
      if (cached) {
        onProgress?.('✅ Resultado em cache encontrado!');
        return cached;
      }

      // Passo 3: Carregamento
      onProgress?.('📄 Carregando PDF...');
      const { pdf, metadata } = await this.loadAndExtractPDF(file);

      // Passo 4: Extração
      onProgress?.('📖 Extraindo texto (pode incluir OCR)...');
      const pages = await this.extractPages(pdf, metadata, onProgress);

      // Passo 5: Validação
      onProgress?.('✔️ Validando qualidade...');
      const validationResult = await validateExtractedData(pages);

      // Passo 6: Campos Estruturados
      onProgress?.('🎯 Extraindo campos estruturados...');
      const { fields: extractedFields, timeline } = await this.extractStructuredFields(pages);

      // Construir resultado
      const processedData: ProcessDataExtracted = {
        processNumber: extractedFields.processNumber?.value,
        debtValue: parseFloat(extractedFields.debtValue?.value?.replace(/[.,]/g, '') || '0'),
        dateOfFact: extractedFields.dateOfFact?.value,
        creditorName: extractedFields.creditorName?.value,
        debitorName: extractedFields.debitorName?.value,
        extractedFields: Object.entries(extractedFields).map(([key, val]: any) => ({
          fieldName: key,
          value: val.value,
          confidence: val.confidence,
          location: { pageNumber: val.pageNumber, x: 0, y: 0, width: 0, height: 0 },
          validationStatus: 'VALID'
        })),
        rawText: pages.map(p => p.text).join('\n\n'),
        metaData: metadata,
        extractionTimestamp: new Date().toISOString(),
        qualityAssurance: validationResult
      };

      result.success = validationResult.manualReviewRequired === false;
      result.data = processedData;
      result.auditLog.status = result.success ? 'SUCCESS' : 'PARTIAL_SUCCESS';
      result.timeline.totalTime = Date.now() - startTime;

      // Cachear resultado
      onProgress?.('💾 Salvando em cache local...');
      await cachePDFResult(fileHash, result);

      // Log auditoria
      await logAuditEvent({
        timestamp: new Date().toISOString(),
        operation: 'PDF_PROCESSED',
        fileName: file.name,
        fileHash,
        success: result.success,
        pageCount: pdf.numPages,
        extractionMethod: metadata.extractionMethod,
        qualityScore: validationResult.manualReviewRequired ? 'LOW' : 'HIGH'
      });

      onProgress?.('✅ Processamento concluído!');
    } catch (error: any) {
      result.errors.push({
        code: 'UNKNOWN',
        message: error.message,
        severity: 'ERROR',
        recoverable: false
      });
      result.auditLog.status = 'FAILURE';
      result.auditLog.details = { error: error.message };
    }

    return result;
  }
}

export const pdfProcessor = new PDFProcessor();
