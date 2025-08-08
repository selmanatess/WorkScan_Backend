// utils/authUtils.js
const jwt = require('jsonwebtoken');

async function verifyTokenLogin(token,secret) {
    try {
        const decoded = await jwt.verify(token, secret);
        return decoded || false;
    } catch {
        return false;
    }
}

module.exports = { verifyTokenLogin };