
const mongoose = require('mongoose');

const MensagemSchema = new mongoose.Schema({
    usuarioId: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario' },
    role: String, // 'user' ou 'model'
    parts: [{ text: String }], // Conteúdo da mensagem
    // [REQ-003] Telemetria de Tokens obrigatória
    tokensGastos: { 
        type: Number, 
        default: 0 
    },
    dataHora: { type: Date, default: Date.now }
}, { timestamps: true });

module.exports = mongoose.model('Mensagem', MensagemSchema);