const mongoose = require('mongoose');

const usuarioSchema = new mongoose.Schema({
  nome: { 
    type: String, 
    required: true 
  },
  email: { 
    type: String, 
    required: true, 
    unique: true 
  },
  senha: { 
    type: String, 
    required: true 
  },
  // [REQ-001] Atributo RBAC no Modelo de Usuário
  role: { 
    type: String, 
    default: "user" 
  }
}, { timestamps: true });

module.exports = mongoose.model('Usuario', usuarioSchema);