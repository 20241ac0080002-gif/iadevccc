// middlewares/apenasAdmin.js

const apenasAdmin = (req, res, next) => {
  // Verifica se o usuário autenticado possui role de 'admin'
  if (req.usuario && req.usuario.role === 'admin') {
    return next();
  }

  // [REQ-002] Retorno obrigatório do HTTP Status 403 (Forbidden)
  return res.status(403).json({ 
    erro: 'Acesso proibido: este recurso é exclusivo para administradores.' 
  });
};

module.exports = apenasAdmin;