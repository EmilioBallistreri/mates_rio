const { verifyAdminCredentials } = require('../../../frontend-mates-rio/api/_admin-auth-helper');
const fs = require('fs');
const path = require('path');

const usersFilePath = path.join(__dirname, '../data/initialUsers.json');

let users = [];
try {
  if (fs.existsSync(usersFilePath)) {
    users = JSON.parse(fs.readFileSync(usersFilePath, 'utf8'));
  }
} catch (e) {
  users = [];
}

const User = {
  findByEmail: (email) => {
    if (typeof email !== 'string') return null;
    const norm = email.trim().toLowerCase();
    if (!norm) return null;
    return users.find((u) => typeof u.email === 'string' && u.email.toLowerCase() === norm) || null;
  },

  authenticate: (email, password) => {
    if (typeof email !== 'string' || typeof password !== 'string') return null;
    return verifyAdminCredentials(email, password);
  },

  getAll: () => {
    return users.map(({ password: _, ...rest }) => rest);
  }
};

module.exports = User;
