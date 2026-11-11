// routes/analyticsRoutes.js
const express = require('express');
const router = express.Router();

const Mensagem = require('../models/Mensagem');
const Usuario = require('../models/Usuario');
const autenticarToken = require('./authMiddleware');
const apenasAdmin = require('../middlewares/apenasAdmin');

// [REQ-006] Camada dupla: autenticarToken seguido de apenasAdmin
router.get('/tokens', autenticarToken, apenasAdmin, async (req, res) => {
    try {
        // [REQ-005] Pipeline de Agregação Nativa: Proibido .find() + .reduce()
        const pipelineTokens = await Mensagem.aggregate([
            {
                $group: {
                    _id: null,
                    totalTokens: { $sum: "$tokensGastos" }
                }
            }
        ]);

        const totalTokens = pipelineTokens.length > 0 ? pipelineTokens[0].totalTokens : 0;
        const totalMensagens = await Mensagem.countDocuments();
        const totalUsuarios = await Usuario.countDocuments();

        return res.status(200).json({
            totalTokens,
            totalMensagens,
            totalUsuarios
        });

    } catch (error) {
        console.error("❌ Erro no MongoDB Aggregation Pipeline:", error);
        return res.status(500).json({ erro: "Falha ao calcular métricas de tokens." });
    }
});

module.exports = router;