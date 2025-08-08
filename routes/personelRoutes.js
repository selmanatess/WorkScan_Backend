const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const { PrismaClient } = require('../generated/prisma');
const { verifyTokenLogin } = require('../utils/authUtils');
const Joi = require('joi');
const prisma = new PrismaClient();
const userSecret = process.env.USER_SECRET;
const bcrypt = require('bcrypt');

const loginSchema = Joi.object({
    usr: Joi.string().email().required().messages({
        'string.email': 'Geçerli bir e-posta adresi girin.',
        'any.required': 'E-posta alanı zorunlu.'
    }),
    passw: Joi.string().min(8).required().messages({
        'string.min': 'Şifre en az 8 karakter olmalı.',
        'any.required': 'Şifre alanı zorunlu.'
    }),
});

router.post('/login', async (req, res) => {
    const { error } = loginSchema.validate(req.body);
    if (error) return res.status(400).json({ error: error.details[0].message });

    const { usr, passw } = req.body;

    try {
        const user = await prisma.personel.findFirst({
            where: {
                email: usr,
                password_hash: passw,
            },
        });

        if (!user) return res.status(404).json({ error: "Hatalı Bilgiler" });

        if (user.token) {
            const decoded = await verifyTokenLogin(user.token,userSecret);
            if (decoded) {
                return res.json({ message: 'Giriş başarılı!', token: user.token });
            }
        }

        const token = jwt.sign({ usrId: user.id.toString() }, userSecret, { expiresIn: '30d' });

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