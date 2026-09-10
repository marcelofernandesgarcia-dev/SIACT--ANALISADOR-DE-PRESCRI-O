import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { AlertCircle, CheckCircle2, Upload, X, FileText } from "lucide-react";
import { trpc } from "@/lib/trpc";

interface UploadedFile {
  name: string;
  size: number;
  type: string;
  progress: number;
  file: File;
}

export interface BatchAnalysisFileResult {
  filename: string;
  success: boolean;
  error?: string;
  [key: string]: unknown;
}

interface MultiFileUploadProps {
  onAnalysisComplete?: (results: BatchAnalysisFileResult[]) => void;
}

export function MultiFileUpload({ onAnalysisComplete }: MultiFileUploadProps) {
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [batchSummary, setBatchSummary] = useState<{ totalFiles: number; successfulAnalyses: number } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const configQuery = trpc.upload.getConfig.useQuery();

  const config = configQuery.data;

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const droppedFiles = Array.from(e.dataTransfer.files);
    addFiles(droppedFiles);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const selectedFiles = Array.from(e.target.files);
      addFiles(selectedFiles);
    }
  };

  const addFiles = (newFiles: File[]) => {
    const uploadedFiles: UploadedFile[] = newFiles.map((file) => ({
      name: file.name,
      size: file.size,
      type: file.type,
      progress: 0,
      file,
    }));

    setFiles((prev) => [...prev, ...uploadedFiles].slice(0, config?.maxFiles || 15));
  };

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleUpload = async () => {
    if (files.length === 0) return;

    setIsAnalyzing(true);
    setAnalysisError(null);
    setBatchSummary(null);

    try {
      const formData = new FormData();
      // Bug corrigido na Etapa 5 da unificação (mantido aqui): o File
      // real de cada item é guardado no próprio estado (addFiles acima)
      // em vez de ser re-procurado depois em fileInputRef.current.files
      // -- essa busca só cobria a seleção mais recente do <input>,
      // perdendo qualquer arquivo vindo de drag-and-drop ou de uma
      // seleção anterior (o FileList nativo não acumula entre
      // interações).
      files.forEach((uploaded) => formData.append("files", uploaded.file));

      const response = await fetch("/api/analyze-batch", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const errorBody = await response.json().catch(() => ({}));
        throw new Error(errorBody.error || `HTTP ${response.status}`);
      }

      const data: { totalFiles: number; successfulAnalyses: number; results: BatchAnalysisFileResult[] } =
        await response.json();

      setBatchSummary({ totalFiles: data.totalFiles, successfulAnalyses: data.successfulAnalyses });
      onAnalysisComplete?.(data.results);
    } catch (error) {
      setAnalysisError(error instanceof Error ? error.message : String(error));
      console.error("Erro na análise em lote:", error);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const totalSize = files.reduce((sum, f) => sum + f.size, 0);
  const totalSizeMB = (totalSize / 1024 / 1024).toFixed(2);

  return (
    <div className="w-full max-w-2xl mx-auto p-4">
      <Card className="p-6">
        <h2 className="text-2xl font-bold mb-4">Upload de Documentos</h2>

        {/* Área de Drop */}
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
            isDragging
              ? "border-blue-500 bg-blue-50"
              : "border-gray-300 bg-gray-50"
          }`}
        >
          <Upload className="w-12 h-12 mx-auto mb-4 text-gray-400" />
          <p className="text-lg font-semibold mb-2">
            Arraste arquivos aqui ou clique para selecionar
          </p>
          <p className="text-sm text-gray-600 mb-4">
            Formatos suportados: PDF, DOCX, DOC, TXT, HTML
          </p>
          <p className="text-sm text-gray-500 mb-4">
            Máximo {config?.maxFiles} arquivos, {config?.maxTotalSizeMB}MB total
          </p>
          <Button
            onClick={() => fileInputRef.current?.click()}
            variant="outline"
          >
            Selecionar Arquivos
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            onChange={handleFileSelect}
            className="hidden"
            accept=".pdf,.docx,.doc,.txt,.html"
          />
        </div>

        {/* Lista de Arquivos */}
        {files.length > 0 && (
          <div className="mt-6">
            <h3 className="text-lg font-semibold mb-4">
              Arquivos Selecionados ({files.length})
            </h3>

            <div className="space-y-2 mb-4">
              {files.map((file, index) => (
                <div
                  key={index}
                  className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
                >
                  <div className="flex items-center gap-3 flex-1">
                    <FileText className="w-5 h-5 text-blue-500" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{file.name}</p>
                      <p className="text-xs text-gray-500">
                        {(file.size / 1024 / 1024).toFixed(2)}MB
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => removeFile(index)}
                    className="p-1 hover:bg-gray-200 rounded"
                  >
                    <X className="w-4 h-4 text-gray-600" />
                  </button>
                </div>
              ))}
            </div>

            {/* Resumo */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-4">
              <p className="text-sm">
                <strong>Total:</strong> {files.length} arquivo(s) -{" "}
                {totalSizeMB}MB
              </p>
            </div>

            {/* Avisos */}
            {totalSize > (config?.maxTotalSize || 100 * 1024 * 1024) && (
              <div className="flex items-center gap-2 text-red-600 mb-4">
                <AlertCircle className="w-5 h-5" />
                <span className="text-sm">
                  Tamanho total excede o limite de{" "}
                  {config?.maxTotalSizeMB}MB
                </span>
              </div>
            )}

            {/* Botões */}
            <div className="flex gap-2">
              <Button
                onClick={handleUpload}
                disabled={
                  isAnalyzing ||
                  totalSize > (config?.maxTotalSize || 100 * 1024 * 1024)
                }
                className="flex-1"
              >
                {isAnalyzing
                  ? "Analisando..."
                  : `Analisar ${files.length} Arquivo(s)`}
              </Button>
              <Button
                onClick={() => setFiles([])}
                variant="outline"
                disabled={isAnalyzing}
              >
                Limpar
              </Button>
            </div>

            {/* Resultado */}
            {batchSummary && (
              <div className="mt-4 p-4 bg-green-50 border border-green-200 rounded-lg">
                <div className="flex items-center gap-2 mb-2">
                  <CheckCircle2 className="w-5 h-5 text-green-600" />
                  <p className="font-semibold text-green-800">
                    Análise em Lote Concluída!
                  </p>
                </div>
                <p className="text-sm text-green-700">
                  {batchSummary.successfulAnalyses} de{" "}
                  {batchSummary.totalFiles} arquivo(s) analisado(s) com
                  sucesso -- veja os resultados abaixo
                </p>
              </div>
            )}

            {/* Erros */}
            {analysisError && (
              <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg">
                <div className="flex items-center gap-2 mb-2">
                  <AlertCircle className="w-5 h-5 text-red-600" />
                  <p className="font-semibold text-red-800">Erro na Análise</p>
                </div>
                <p className="text-sm text-red-700">
                  {analysisError}
                </p>
              </div>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}
