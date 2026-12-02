// models/Mensagem.js
const mongoose = require('mongoose');

const MensagemSchema = new mongoose.Schema({
    usuarioId: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario' },
    nomeUsuario: { type: String, default: 'Usuário' }, // Nome exibido na sala pública
    tipo: { type: String, default: 'user' },           // 'user' ou 'bot'
    role: String,                                      // 'user' ou 'model'
    parts: [{ text: String }],
    tokensGastos: { 
        type: Number, 
        default: 0 
    },
    dataHora: { type: Date, default: Date.now }
}, { timestamps: true });

module.exports = mongoose.model('Mensagem', MensagemSchema);