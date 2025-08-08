const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const { PrismaClient } = require('../generated/prisma');
const { verifyTokenLogin } = require('../utils/authUtils');
const prisma = new PrismaClient();
const mudurSecret = process.env.QR_SECRET;


//copy of personelRoutes for edit
router.post('/login', async (req, res) => {
    const { usr, passw } = req.body;

    if (!usr || !passw)
        return res.status(400).json({ error: "Req Params" });

    try {
        const user = await prisma.personel.findFirst({
            where: {
                email: usr,
                password_hash: passw,
            },
        });

        if (!user) return res.status(404).json({ error: "Hatalı Bilgiler" });

        if (user.token) {
            const decoded = await verifyTokenLogin(user.token,mudurSecret);
            if (decoded) {
                return res.json({ message: 'Giriş başarılı!', token: user.token });
            }
        }

        const token = jwt.sign({ usrId: user.id.toString() }, mudurSecret, { expiresIn: '30d' });

        await prisma.personel.update({
            where: { id: user.id },
            data: { token: token },
        });
        
        res.json({ message: 'Giriş başarılı!', token });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Sunucu hatası" });
    }
});

module.exports = router;