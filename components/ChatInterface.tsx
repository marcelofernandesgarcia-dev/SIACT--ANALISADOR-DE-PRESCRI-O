import React, { useState, useRef, useEffect } from 'react';
import { Send, User, Bot, Loader2, MessageSquare, Lock } from 'lucide-react';
import { ChatMessage, ProcessData, FinalAnalysis } from '../types';
import { createChatSession } from '../services/geminiService';
import { Chat } from "@google/genai";

interface ChatProps {
  data: ProcessData;
  analysis: FinalAnalysis | null;
}

const ChatInterface: React.FC<ChatProps> = ({ data, analysis }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'model',
      text: `Olá! Sou o Assistente SIACT. Estou analisando o processo ${data.processNumber || 'sem número'}. Posso ajudar com dúvidas sobre prazos, marcos interruptivos ou normativos.`,
      timestamp: new Date()
    }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [chatSession, setChatSession] = useState<Chat | null>(null);
  const [hasKey, setHasKey] = useState<boolean | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Check if API key is selected
  useEffect(() => {
    const checkKey = async () => {
      const win = window as any;
      if (win.aistudio?.hasSelectedApiKey) {
        const selected = await win.aistudio.hasSelectedApiKey();
        setHasKey(selected);
      } else {
        // Fallback for dev or if aistudio is not defined
        setHasKey(true);
      }
    };
    checkKey();
  }, []);

  const handleOpenKeyDialog = async () => {
    const win = window as any;
    if (win.aistudio?.openSelectKey) {
      await win.aistudio.openSelectKey();
      setHasKey(true); // Assume success as per guidelines
    }
  };

  // Initialize chat session when data loads and key is available
  useEffect(() => {
    if (data.processNumber && analysis && hasKey) {
      try {
        const session = createChatSession(data, analysis);
        setChatSession(session);
      } catch (e) {
        console.error("Failed to init chat", e);
      }
    }
  }, [data, analysis, hasKey]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || !chatSession) return;

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      text: input,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const result = await chatSession.sendMessage({ message: userMsg.text });
      const modelMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'model',
        text: result.text || "Não entendi.",
        timestamp: new Date()
      };
      setMessages(prev => [...prev, modelMsg]);
    } catch (error: any) {
      console.error(error);
      const isKeyError = error.message?.includes("Requested entity was not found") || 
                         error.message?.includes("API_KEY_INVALID");
      
      if (isKeyError) {
        setHasKey(false);
        setChatSession(null);
        setMessages(prev => [...prev, {
          id: Date.now().toString(),
          role: 'model',
          text: "A chave de API parece ser inválida ou expirou. Por favor, selecione uma nova chave.",
          timestamp: new Date()
        }]);
      } else {
        setMessages(prev => [...prev, {
          id: Date.now().toString(),
          role: 'model',
          text: "Desculpe, ocorreu um erro ao comunicar com o Gemini. Verifique sua conexão ou tente novamente.",
          timestamp: new Date()
        }]);
      }
    } finally {
      setLoading(false);
    }
  };

  if (!data.processNumber) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-slate-400 p-8">
        <MessageSquare className="w-12 h-12 mb-2 opacity-20" />
        <p>Carregue um processo ou preencha os dados para iniciar o chat.</p>
      </div>
    );
  }

  if (hasKey === false) {
    return (
      <div className="flex flex-col items-center justify-center h-[600px] bg-white rounded-xl shadow-sm border border-slate-200 p-8 text-center">
        <Lock className="w-12 h-12 mb-4 text-amber-500" />
        <h3 className="text-lg font-bold text-slate-800 mb-2">Chave de API Necessária</h3>
        <p className="text-sm text-slate-600 mb-6 max-w-md">
          Para utilizar o Chat Assistente com o modelo Gemini Pro, é necessário selecionar uma chave de API válida.
        </p>
        <button
          onClick={handleOpenKeyDialog}
          className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg font-bold transition flex items-center gap-2"
        >
          Selecionar Chave de API
        </button>
        <p className="mt-4 text-[10px] text-slate-400">
          Consulte a <a href="https://ai.google.dev/gemini-api/docs/billing" target="_blank" rel="noreferrer" className="underline">documentação de faturamento</a> para mais detalhes.
        </p>
      </div>
    );
  }

  if (!chatSession) {
    return (
      <div className="flex flex-col items-center justify-center h-[600px] bg-white rounded-xl shadow-sm border border-slate-200 p-8 text-center">
        <Loader2 className="w-12 h-12 mb-4 text-blue-600 animate-spin" />
        <h3 className="text-lg font-bold text-slate-800 mb-2">Inicializando Assistente...</h3>
        <p className="text-sm text-slate-600">
          Preparando o contexto do processo para o chat interativo.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-[600px] bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
      <div className="bg-slate-50 p-4 border-b border-slate-200 flex items-center gap-2">
        <Bot className="w-5 h-5 text-blue-600" />
        <h3 className="font-semibold text-slate-800">Chat Interativo SIACT</h3>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/50">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[80%] rounded-lg p-3 text-sm ${
                msg.role === 'user'
                  ? 'bg-blue-600 text-white rounded-br-none'
                  : 'bg-white border border-slate-200 text-slate-800 rounded-bl-none shadow-sm'
              }`}
            >
              <p className="whitespace-pre-wrap">{msg.text}</p>
              <span className={`text-[10px] block mt-1 ${msg.role === 'user' ? 'text-blue-200' : 'text-slate-400'}`}>
                {msg.timestamp.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
              </span>
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start">
            <div className="bg-white border border-slate-200 rounded-lg p-3 rounded-bl-none shadow-sm">
              <Loader2 className="w-5 h-5 animate-spin text-slate-400" />
            </div>
          </div>
        )}
      </div>

      <div className="p-4 bg-white border-t border-slate-200">
        <div className="flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder="Pergunte sobre a prescrição..."
            className="flex-1 p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm"
            disabled={loading}
          />
          <button
            onClick={handleSend}
            disabled={loading || !input.trim()}
            className="bg-blue-600 text-white p-2 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition"
          >
            <Send className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default ChatInterface;