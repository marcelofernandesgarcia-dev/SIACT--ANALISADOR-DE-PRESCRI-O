import React from 'react';
import { X, Maximize2, Minimize2, Download, FileText } from 'lucide-react';

interface PdfViewerProps {
  file: File | null;
  isOpen: boolean;
  onClose: () => void;
  currentPage?: number;
}

const PdfViewer: React.FC<PdfViewerProps> = ({ file, isOpen, onClose, currentPage }) => {
  const [isExpanded, setIsExpanded] = React.useState(false);
  const [pdfUrl, setPdfUrl] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (file) {
      const url = URL.createObjectURL(file);
      setPdfUrl(url);
      return () => URL.revokeObjectURL(url);
    }
  }, [file]);

  if (!isOpen || !file || !pdfUrl) return null;

  return (
    <div className={`fixed z-[150] transition-all duration-300 ${
      isExpanded 
        ? 'inset-0 bg-slate-900/90 backdrop-blur-md p-4' 
        : 'bottom-4 right-4 w-[400px] h-[600px] bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col'
    }`}>
      {/* Header */}
      <div className="p-4 bg-slate-900 text-white flex justify-between items-center">
        <div className="flex items-center gap-2 truncate">
          <FileText className="w-4 h-4 text-blue-400" />
          <span className="text-xs font-bold truncate">{file.name}</span>
        </div>
        <div className="flex items-center gap-2">
          <button 
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-1.5 hover:bg-slate-800 rounded-lg transition"
          >
            {isExpanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
          <button 
            onClick={onClose}
            className="p-1.5 hover:bg-slate-800 rounded-lg transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* PDF Content */}
      <div className="flex-1 bg-slate-100 relative">
        <iframe 
          src={`${pdfUrl}#page=${currentPage || 1}`} 
          className="w-full h-full border-none"
          title="PDF Viewer"
        />
      </div>

      {/* Footer */}
      <div className="p-3 bg-white border-t border-slate-100 flex justify-between items-center">
        <span className="text-[10px] text-slate-400 font-mono uppercase">Visualização em Tempo Real</span>
        <a 
          href={pdfUrl} 
          download={file.name}
          className="flex items-center gap-1 text-[10px] font-bold text-blue-600 hover:underline"
        >
          <Download className="w-3 h-3" /> BAIXAR ORIGINAL
        </a>
      </div>
    </div>
  );
};

export default PdfViewer;
