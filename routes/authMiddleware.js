const jwt = require('jsonwebtoken');

module.exports = (req, res, next) => {
    const authHeader = req.headers.authorization;

    if (!authHeader) return res.status(401).json({ erro: "Token não fornecido" });

    const parts = authHeader.split(' ');
    if (parts.length !== 2) return res.status(401).json({ erro: "Erro no token" });

    const [scheme, token] = parts;

    if (!/^Bearer$/i.test(scheme)) return res.status(401).json({ erro: "Token malformatado" });

    jwt.verify(token, process.env.JWT_SECRET || 'chave_secreta_padrao_trocar_depois', (err, decoded) => {
        if (err) return res.status(401).json({ erro: "Token inválido" });
        
        // Alimenta req.usuario com id, nome, email e role para o middleware apenasAdmin
        req.usuario = decoded;
        req.usuarioId = decoded.id;
        req.usuarioNome = decoded.nome;
        return next();
    });
};