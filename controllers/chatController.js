const Mensagem = require('../models/Mensagem');
const { GoogleGenerativeAI } = require("@google/generative-ai");

// Inicializa a IA com a chave do .env
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

exports.sendMessage = async (req, res) => {
    try {
        const { pergunta } = req.body;
        const usuarioId = req.usuarioId; // Identificador vindo do middleware JWT

        if (!pergunta) {
            return res.status(400).json({ erro: "Envie uma 'pergunta' no JSON." });
        }

        console.log(`📩 Pergunta recebida de ${usuarioId || 'anônimo'}: ${pergunta}`);

        // 1. BUSCA O HISTÓRICO ANTERIOR
        const filtro = usuarioId ? { usuarioId } : {};
        
        let historicoBanco = [];
        try {
            historicoBanco = await Mensagem.find(filtro)
                                           .sort({ createdAt: 1, dataHora: 1 })
                                           .limit(20);
        } catch (dbErr) {
            historicoBanco = await Mensagem.find()
                                           .sort({ createdAt: 1, dataHora: 1 })
                                           .limit(20);
        }

        // 2. FORMATA O HISTÓRICO GARANTINDO ALTERNÂNCIA (user -> model)
        const historicoValido = [];
        for (const msg of historicoBanco) {
            if (msg.role && msg.parts && msg.parts.length > 0) {
                const texto = msg.parts[0]?.text;
                if (texto && texto.trim() !== "") {
                    const ultimo = historicoValido[historicoValido.length - 1];
                    if (!ultimo || ultimo.role !== msg.role) {
                        historicoValido.push({
                            role: msg.role === 'assistant' ? 'model' : msg.role,
                            parts: [{ text: texto }]
                        });
                    }
                }
            }
        }

        while (historicoValido.length > 0 && historicoValido[0].role !== 'user') {
            historicoValido.shift();
        }

        if (historicoValido.length > 0 && historicoValido[historicoValido.length - 1].role === 'user') {
            historicoValido.pop();
        }

        // 3. INICIA O MODELO DO GEMINI (gemini-1.5-flash ou gemini-2.0-flash)
       const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
        const chat = model.startChat({
            history: historicoValido
        });

        // 4. ENVIA A PERGUNTA ATUAL PARA A IA
        const result = await chat.sendMessage(pergunta);
        const respostaDaIA = result.response.text();

        // [REQ-004] Captura de metadados de tokens da resposta da SDK Gemini
        const totalTokens = result.response.usageMetadata?.totalTokenCount || 0;

        // 5. SALVA A PERGUNTA E A RESPOSTA NO BANCO DE DADOS
        const dadosPergunta = { 
            role: "user", 
            parts: [{ text: pergunta }],
            tokensGastos: 0 
        };
        const dadosResposta = { 
            role: "model", 
            parts: [{ text: respostaDaIA }],
            tokensGastos: totalTokens // [REQ-004] Atribuição do totalTokenCount
        };

        if (usuarioId) {
            dadosPergunta.usuarioId = usuarioId;
            dadosResposta.usuarioId = usuarioId;
        }

        await Mensagem.create(dadosPergunta);
        await Mensagem.create(dadosResposta);

        // 6. RETORNA PARA O FRONT-END
        return res.status(200).json({ 
            sucesso: true,
            resposta: respostaDaIA,
            tokensGastos: totalTokens
        });

    } catch (erro) {
        console.error("❌ Erro detalhado no chatController:", erro);
        return res.status(500).json({ 
            erro: erro.message || "Erro na IA ou no Banco de Dados." 
        });
    }
};

exports.limparHistorico = async (req, res) => {
    try {
        const usuarioId = req.usuarioId;
        const filtro = usuarioId ? { usuarioId } : {};

        await Mensagem.deleteMany(filtro);
        console.log("🧹 Memória apagada com sucesso!");
        return res.status(200).json({ sucesso: true, mensagem: "Memória formatada! A IA esqueceu tudo." });
    } catch (erro) {
        console.error("❌ Erro ao apagar memória:", erro);
        return res.status(500).json({ erro: "Não foi possível apagar a memória." });
    }
};