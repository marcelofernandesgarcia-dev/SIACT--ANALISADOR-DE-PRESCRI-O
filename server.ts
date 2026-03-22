import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { GoogleGenAI } from "@google/genai";

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '50mb' }));

  // Middleware de Autenticação Simples (Opcional, se ACCESS_CODE estiver definido)
  app.use((req, res, next) => {
    const accessCode = process.env.ACCESS_CODE;
    if (!accessCode) return next();

    const providedCode = req.headers['x-access-code'];
    if (providedCode === accessCode) return next();

    // Se for uma rota de API, retorna 401
    if (req.path.startsWith('/api/')) {
      return res.status(401).json({ error: 'Acesso negado. Código inválido.' });
    }
    
    // Para outras rotas, o frontend lidará com a exibição do formulário de acesso
    next();
  });

  // API: Configurações do Cliente
  app.get("/api/config", (req, res) => {
    res.json({ 
      requiresAccessCode: !!process.env.ACCESS_CODE 
    });
  });

  // API: Análise de Natureza do Evento
  app.post("/api/ai/analyze-event", async (req, res) => {
    try {
      const { description } = req.body;
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) throw new Error("GEMINI_API_KEY não configurada no servidor.");

      const ai = new GoogleGenAI({ apiKey });
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Analise a descrição deste evento processual e retorne APENAS o JSON no formato: {"type": "MARCO_INTERRUPTIVO_TIPO", "isInterruptive": true/false, "explanation": "..."}. Descrição: ${description}`,
      });

      res.json({ text: response.text });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // API: Geração de Parecer Jurídico
  app.post("/api/ai/opinion", async (req, res) => {
    try {
      const { prompt } = req.body;
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) throw new Error("GEMINI_API_KEY não configurada no servidor.");

      const ai = new GoogleGenAI({ apiKey });
      const response = await ai.models.generateContent({
        model: "gemini-3.1-pro-preview",
        contents: prompt,
      });

      res.json({ text: response.text });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // API: Chat Assistente
  app.post("/api/ai/chat", async (req, res) => {
    try {
      const { message, history, systemInstruction } = req.body;
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) throw new Error("GEMINI_API_KEY não configurada no servidor.");

      const ai = new GoogleGenAI({ apiKey });
      const chat = ai.chats.create({
        model: "gemini-3.1-pro-preview",
        config: { systemInstruction },
        history: history || []
      });

      const response = await chat.sendMessage({ message });
      res.json({ text: response.text });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // API: Extração de PDF
  app.post("/api/ai/parse-pdf", async (req, res) => {
    try {
      const { text } = req.body;
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) throw new Error("GEMINI_API_KEY não configurada no servidor.");

      const ai = new GoogleGenAI({ apiKey });
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Extraia os dados estruturados deste texto de processo: ${text}`,
        config: { responseMimeType: "application/json" }
      });

      res.json({ text: response.text });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
