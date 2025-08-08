// utils/authUtils.js
const jwt = require('jsonwebtoken');
const userSecret = process.env.USER_SECRET;

async function verifyTokenLogin(token) {
    try {
        const decoded = await jwt.verify(token, userSecret);
        return decoded || false;
    } catch {
        return false;
    }
}

module.exports = { verifyTokenLogin };