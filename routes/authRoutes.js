const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// IMPORTA O MODELO OFICIAL Usuario.js (que possui o campo role [REQ-001])
const Usuario = require('../models/Usuario');

// ROTA DE REGISTRO: POST /api/auth/register
router.post('/register', async (req, res) => {
    try {
        const nome = req.body.nome || req.body.name;
        const email = req.body.email;
        const senha = req.body.senha || req.body.password;

        if (!nome || !email || !senha) {
            return res.status(400).json({ erro: 'Preencha todos os campos (nome, email e senha)!' });
        }

        const usuarioExiste = await Usuario.findOne({ email });
        if (usuarioExiste) {
            return res.status(400).json({ erro: 'Este e-mail já está em uso.' });
        }

        const salt = await bcrypt.genSalt(10);
        const senhaCriptografada = await bcrypt.hash(senha, salt);

        const novoUsuario = new Usuario({
            nome,
            email,
            senha: senhaCriptografada,
            role: "user" // Valor padrão [REQ-001]
        });

        await novoUsuario.save();

        return res.status(201).json({ mensagem: 'Usuário cadastrado com sucesso!' });

    } catch (error) {
        console.error('❌ Erro no cadastro:', error);
        return res.status(500).json({ erro: 'Erro interno no servidor ao cadastrar usuário.' });
    }
});

// ROTA DE LOGIN: POST /api/auth/login
router.post('/login', async (req, res) => {
    try {
        const email = req.body.email;
        const senha = req.body.senha || req.body.password;

        if (!email || !senha) {
            return res.status(400).json({ erro: 'Informe e-mail e senha!' });
        }

        const usuario = await Usuario.findOne({ email });
        if (!usuario) {
            return res.status(400).json({ erro: 'E-mail ou senha incorretos.' });
        }

        const senhaValida = await bcrypt.compare(senha, usuario.senha);
        if (!senhaValida) {
            return res.status(400).json({ erro: 'E-mail ou senha incorretos.' });
        }

        const segredoJWT = process.env.JWT_SECRET || 'chave_secreta_padrao_trocar_depois';
        
        // Incluindo role dentro do payload do JWT para o RBAC funcionar
        const token = jwt.sign(
            { 
                id: usuario._id, 
                nome: usuario.nome, 
                email: usuario.email,
                role: usuario.role || "user"
            },
            segredoJWT,
            { expiresIn: '7d' }
        );

        return res.json({
            token,
            nome: usuario.nome,
            role: usuario.role || "user",
            mensagem: 'Login realizado com sucesso!'
        });

    } catch (error) {
        console.error('❌ Erro no login:', error);
        return res.status(500).json({ erro: 'Erro interno ao tentar fazer login.' });
    }
});

module.exports = router;