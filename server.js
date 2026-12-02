// server.js
require('dotenv').config();
const http = require('http');
const dns = require('node:dns');
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const { Server } = require('socket.io');

const authRoutes = require('./routes/authRoutes');
const chatRoutes = require('./routes/chatRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');
const autenticarToken = require('./routes/authMiddleware');
const configurarSocket = require('./controllers/socketController');

const app = express();
const server = http.createServer(app); // Servidor HTTP compartilhado com Express e Socket.io

// Configuração do Socket.io com CORS liberado
const io = new Server(server, {
    cors: {
        origin: '*',
        methods: ['GET', 'POST']
    }
});

// Middlewares Express
app.use(express.json());
app.use(cors());
app.use(express.static('public')); // Coloque index.html e dashboard.html na pasta /public

// DNS Google para evitar falhas SRV no MongoDB Atlas
dns.setServers(['8.8.8.8', '8.8.4.4']);

// Conexão com o MongoDB Atlas
mongoose.connect(process.env.MONGO_URI)
    .then(() => console.log('📦 Conectado ao MongoDB Atlas com sucesso!'))
    .catch((err) => console.error('❌ Erro ao conectar no banco:', err));

// Rotas Públicas
app.get('/api/status', (req, res) => {
    res.json({ status: 'Servidor Online com REST + WebSockets! 🔐⚡' });
});
app.use('/api/auth', authRoutes);

// Rotas Protegidas (REST)
app.use('/api/chat', autenticarToken, chatRoutes);
app.use('/api/analytics', analyticsRoutes);

// Inicializa toda a lógica Real-Time (WebSockets)
configurarSocket(io);

// IMPORTANTE: usar server.listen (e não app.listen) para o Socket.io funcionar
const PORTA = process.env.PORT || 3000;
server.listen(PORTA, () => {
    console.log(`✅ Servidor HTTP + WebSocket rodando na porta ${PORTA}`);
    console.log(`🔒 Segurança JWT (REST + Socket) ativada.`);
});