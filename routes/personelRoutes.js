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

const convertBigInt = (obj) => {
    return JSON.parse(JSON.stringify(obj, (key, value) =>
        typeof value === 'bigint' ? value.toString() : value
    ));
};

router.post('/login', async (req, res) => {
    const { error } = loginSchema.validate(req.body);
    if (error) return res.status(400).end();

    const { usr, passw } = req.body;

    try {
        const user = await prisma.personel.findFirst({
            where: {
                email: usr,
                password_hash: passw,
            },
        });

        if (!user) return res.status(404).end();

        if (user.token) {
            const decoded = await verifyTokenLogin(user.token,userSecret);
            if (decoded) {
                return res.json({token: user.token });
            }
        }

        const token = jwt.sign({ usrId: user.id.toString() }, userSecret, { expiresIn: '30d' });

        await prisma.personel.update({
            where: { id: user.id },
            data: { token: token },
        });
        
        res.json({token });
    } catch (error) {
        console.error(error);
        res.status(500).end();
    }
});


router.get('/logs', async (req, res) => {
    const tokenR = req.headers['authorization'];
    const { count, start } = req.body;
    const tokenL = tokenR?.split(" ");
    const token = tokenL?.[1];

    if (!token) 
        return res.status(401).end();

    const tknDec = await verifyTokenLogin(token, userSecret);
    if (!tknDec) 
        return res.status(404).end();

    if (count == null) 
        return res.status(400).end();

    if (start == null) 
        return res.status(400).end();

    try {
        const records = await prisma.entrance_exit_log.findMany({
            where: {
                personel_id: tknDec.usrId,
            },
            skip: parseInt(start), // start index
            take: parseInt(count), // kaç kayıt çekileceği
            orderBy: {
                created_at: 'desc'
            }
        });

        

        return res.status(200).send(convertBigInt(records));
    } catch (error) {
        return res.status(500).end();
    }
});


router.get('/',async (req,res)=>{
    const tokenR = req.headers['authorization'];
    const tokenL = tokenR?.split(" ");
    const token = tokenL?.[1];

    if (!token) 
        return res.status(401).end();

    const tknDec = await verifyTokenLogin(token, userSecret);
    if (!tknDec) 
        return res.status(404).end();

    const personel = await prisma.personel.findFirst({
        where: { id: tknDec.usrId },
        select: {
            name: true,
            surname: true,
            email: true,
            hire_date: true,
            position: {
            select: {
                title: true,
            },
            },
        },
    });

    if(!personel){
        return res.status(404).end();
    }

    res.status(200).send(convertBigInt(personel));


});

module.exports = router;