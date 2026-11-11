require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');

// 1. IMPORTAÇÃO DAS ROTAS E MIDDLEWARE
const authRoutes = require('./routes/authRoutes');
const chatRoutes = require('./routes/chatRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes'); // <-- NOVO
const autenticarToken = require('./routes/authMiddleware');

const app = express();

// 2. CONFIGURAÇÕES INICIAIS
app.use(express.json());
app.use(cors());
app.use(express.static('.')); // Permite servir o dashboard.html e index.html diretamente


const dns = require('node:dns');

// Força o Node a usar os servidores DNS do Google
dns.setServers(['8.8.8.8', '8.8.4.4']);

// 3. CONEXÃO COM O MONGODB ATLAS
mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('📦 Conectado ao MongoDB Atlas com sucesso!'))
  .catch((err) => console.error('❌ Erro ao conectar no banco:', err));

// 4. ROTAS PÚBLICAS
app.get('/api/status', (req, res) => {
    res.json({ status: "Servidor Online e Seguro! 🔐🚀" });
});

app.use('/api/auth', authRoutes);

// 5. ROTAS PROTEGIDAS
app.use('/api/chat', autenticarToken, chatRoutes);

// [REQ-006] Rota de Analytics
app.use('/api/analytics', analyticsRoutes);

// 6. LIGAR O SERVIDOR
const PORTA = process.env.PORT || 3000;
app.listen(PORTA, () => {
    console.log(`✅ Servidor rodando na porta ${PORTA}`);
    console.log(`🔒 Segurança JWT e RBAC ativados.`);
});