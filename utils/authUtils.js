// utils/authUtils.js
const jwt = require('jsonwebtoken');

//jwt token doğrulayıcı helper fonksiyon
async function verifyTokenLogin(token,secret) {
    try {
        const decoded = await jwt.verify(token, secret);
        return decoded || false;
    } catch {
        return false;
    }
}

async function personelTokenVerify(req,res,userSecret) {
    //auth içinde gelen token şu formatta gelir
    // "Bareer eafh..."
    const tokenR = req.headers['authorization'];
    //Gelen veri boşluk ile ayrılır
    const tokenL = tokenR?.split(" ");
    //sadece token kısmı alınır
    const token = tokenL?.[1];

    

    //token varmı
    if (!token) 
        return false;

    //token geçerli mi
    const tknDec = await verifyTokenLogin(token, userSecret);
    if (!tknDec) 
        return false;
    return tknDec;
    
}

module.exports = { verifyTokenLogin,personelTokenVerify };