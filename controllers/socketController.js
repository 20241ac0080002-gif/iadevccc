// controllers/socketController.js
const jwt = require('jsonwebtoken');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const Mensagem = require('../models/Mensagem');

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

module.exports = (io) => {
    // [FASE 5] Middleware de Segurança: valida o Token JWT antes de aceitar a conexão
    io.use((socket, next) => {
        const tokenBruto = socket.handshake.auth?.token;

        if (!tokenBruto) {
            return next(new Error('Acesso negado: Token JWT não fornecido.'));
        }

        const token = tokenBruto.replace(/^Bearer\s+/i, '');
        const segredoJWT = process.env.JWT_SECRET || 'chave_secreta_padrao_trocar_depois';

        jwt.verify(token, segredoJWT, (err, decoded) => {
            if (err) {
                return next(new Error('Acesso negado: Token JWT inválido ou expirado.'));
            }
            socket.usuario = decoded; // { id, nome, email, role }
            return next();
        });
    });

    io.on('connection', async (socket) => {
        const nomeUsuario = socket.usuario?.nome || 'Usuário';
        const usuarioId = socket.usuario?.id;

        console.log(`🟢 Conectado: ${nomeUsuario} (Socket ID: ${socket.id})`);

        // [DESAFIO HACKER 2] Atualiza contador de usuários online para todos
        io.emit('usuariosOnline', io.sockets.sockets.size);

        // Envia as últimas 20 mensagens da sala pública para quem acabou de entrar
        try {
            const ultimasMensagens = (await Mensagem.find()
                .sort({ createdAt: -1 })
                .limit(20)).reverse();

            const historicoFormatado = ultimasMensagens.map((msg) => ({
                usuarioId: msg.usuarioId,
                nome: msg.nomeUsuario || (msg.role === 'model' ? '🤖 Moderador Gemini' : 'Usuário'),
                texto: msg.parts?.[0]?.text || '',
                tipo: msg.tipo || (msg.role === 'model' ? 'bot' : 'user'),
                dataHora: msg.createdAt || msg.dataHora
            }));

            socket.emit('historicoInicial', historicoFormatado);
        } catch (err) {
            console.error('Erro ao carregar histórico inicial da sala:', err);
        }

        // [DESAFIO HACKER 1] Typing Indicator ("Fulano está digitando...")
        socket.on('digitando', () => {
            socket.broadcast.emit('usuarioDigitando', { nome: nomeUsuario });
        });

        socket.on('parouDeDigitar', () => {
            socket.broadcast.emit('usuarioParouDeDigitar', { nome: nomeUsuario });
        });

        // [FASE 3] Recebe nova mensagem e faz broadcast para toda a sala
        socket.on('novaMensagem', async (payload) => {
            const texto = (payload?.texto || '').trim();
            if (!texto) return;

            // Remove o aviso de "digitando" ao enviar
            socket.broadcast.emit('usuarioParouDeDigitar', { nome: nomeUsuario });

            const dadosMensagem = {
                usuarioId,
                nome: nomeUsuario, // Nome garantido pelo JWT (não confiável do front-end)
                texto,
                tipo: 'user',
                dataHora: new Date()
            };

            // 1. Espalha imediatamente a mensagem do usuário para TODOS na sala
            io.emit('mensagemRecebida', dadosMensagem);

            // Salva mensagem do usuário no MongoDB
            try {
                await Mensagem.create({
                    usuarioId,
                    nomeUsuario,
                    tipo: 'user',
                    role: 'user',
                    parts: [{ text: texto }],
                    tokensGastos: 0
                });
            } catch (dbErr) {
                console.error('Erro ao salvar mensagem do usuário:', dbErr);
            }

            // 2. Gatilho da IA: só responde se for invocada (@gemini ou @bot)
            const chamouIA = /(@gemini|@bot)/i.test(texto);
            if (!chamouIA) return;

            try {
                // Avisa a sala que o robô está processando a resposta
                io.emit('usuarioDigitando', { nome: '🤖 Moderador Gemini' });

                // Busca últimas mensagens para dar contexto da conversa ao robô
                const contextoBanco = (await Mensagem.find()
                    .sort({ createdAt: -1 })
                    .limit(10)).reverse();

                const transcricao = contextoBanco
                    .map((m) => `${m.nomeUsuario || 'Usuário'}: ${m.parts?.[0]?.text || ''}`)
                    .join('\n');

                const model = genAI.getGenerativeModel({
                    model: 'gemini-2.5-flash',
                    systemInstruction:
                        'Você é o "Moderador Gemini", um assistente de IA participando de uma sala de chat pública com vários usuários. ' +
                        'Responda apenas quando chamado, de forma educada, objetiva e em português, mencionando o nome de quem fez a pergunta.'
                });

                const prompt =
                    `Contexto recente da sala:\n${transcricao}\n\n` +
                    `Mensagem atual de ${nomeUsuario}: "${texto}"\n\n` +
                    `Responda diretamente para a sala:`;

                const result = await model.generateContent(prompt);
                const respostaDaIA = result.response.text();
                const totalTokens = result.response.usageMetadata?.totalTokenCount || 0;

                io.emit('usuarioParouDeDigitar', { nome: '🤖 Moderador Gemini' });

                const dadosBot = {
                    usuarioId: null,
                    nome: '🤖 Moderador Gemini',
                    texto: respostaDaIA,
                    tipo: 'bot',
                    dataHora: new Date()
                };

                // Envia a resposta da IA para todos os conectados em tempo real
                io.emit('mensagemRecebida', dadosBot);

                // Salva a resposta e os tokens gastos para o Dashboard (Sprint 6)
                await Mensagem.create({
                    usuarioId, // associa a quem invocou para rastreio
                    nomeUsuario: '🤖 Moderador Gemini',
                    tipo: 'bot',
                    role: 'model',
                    parts: [{ text: respostaDaIA }],
                    tokensGastos: totalTokens
                });

            } catch (iaErr) {
                console.error('❌ Erro no Bot Gemini via Socket:', iaErr);
                io.emit('usuarioParouDeDigitar', { nome: '🤖 Moderador Gemini' });
                io.emit('mensagemRecebida', {
                    nome: '🤖 Moderador Gemini',
                    texto: 'Desculpe, ocorreu um erro ao processar sua solicitação agora.',
                    tipo: 'bot',
                    dataHora: new Date()
                });
            }
        });

        // Desconexão
        socket.on('disconnect', () => {
            console.log(`🔴 Desconectado: ${nomeUsuario} (Socket ID: ${socket.id})`);
            io.emit('usuariosOnline', io.sockets.sockets.size);
            socket.broadcast.emit('usuarioParouDeDigitar', { nome: nomeUsuario });
        });
    });
};