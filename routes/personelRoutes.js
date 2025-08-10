const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const { PrismaClient } = require('../generated/prisma');
const {personelTokenVerify } = require('../utils/authUtils');
const Joi = require('joi');
const prisma = new PrismaClient();
const userSecret = process.env.USER_SECRET;
const bcrypt = require('bcrypt');

//veri kontrolü sağlayan şema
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

//veri tabanından gelen BigInt Formatını String'e çevirir.
const convertBigInt = (obj) => {
    return JSON.parse(JSON.stringify(obj, (key, value) =>
        typeof value === 'bigint' ? value.toString() : value
    ));
};

//personel giriş endpointi
router.post('/login', async (req, res) => {
    //gelen verinin login schema ya uygunluğu kontrol edilir
    const { error } = loginSchema.validate(req.body);
    //uygun değilse işlem sonlandırılır
    if (error) return res.status(400).end();

    const { usr, passw } = req.body;

    try {
        //personeller tablosunda, 
        //dışarıdan gelen mail ve şifre ile eşleşen kayıt aranır
        const user = await prisma.personel.findFirst({
            where: {
                email: usr,
                password_hash: passw,
            },
        });
        //bulunamazsa işlem sonlandırılır
        if (!user) return res.status(404).end();

        /*
        sabit token mantığı güvenli olmadığından dolayı devre dışı
        if (user.token) {
            const decoded = await verifyTokenLogin(user.token,userSecret);
            if (decoded) {
                return res.json({token: user.token });
            }
        }
        */


        //30 günlük jwt token oluşturulur
        const token = jwt.sign({ usrId: user.id.toString() }, userSecret, { expiresIn: '30d' });

        //veri tabanına kaydedilir
        //aslında şuanlık gerekli değil
        //en yakın zamanda burayı yenileyeceğim
        await prisma.personel.update({
            where: { id: user.id },
            data: { token: token },
        });
        //token sonuç olarak döndürülür
        res.json({token });
    } catch (error) {
        //sunucu hatası
        console.error(error);
        res.status(500).end();
    }
});


//kullanıcının işe giriş çıkış logunu döndürür
router.get('/logs', async (req, res) => {

    // /utils/authUtils.js içinde tanımlı
    const tknDec = await personelTokenVerify(req,res,userSecret);
    if(!tknDec)
        return res.status(401).end();
    

    //count : istenen log sayısı
    //example = count:5 ise son 5 kayıt getirilir
    //start : başlangıç indexi
    //example = start:5 ise normalde gelecek olan ilk 5 kayıt atlanır count kadar getirilir
    const { count, start } = req.body;

    //count var mı
    if (count == null) 
        return res.status(400).end();

    //start var mı
    if (start == null) 
        return res.status(400).end();

    try {
        //giriş çıkış tablosunda personel id si token içinde gelen id ye eşit olan
        //count kadar
        //start değişkenindeki index ten itibaren
        //tarihe göre yeniden eskiye
        //olacak şekilde logları veritabanından çeker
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
        //logları dönüştürüp cevap olarak gönderir.
        return res.status(200).send(convertBigInt(records));
    } catch (error) {
        //sunucu hatası
        return res.status(500).end();
    }
});


router.get('/',async (req,res)=>{
    // /utils/authUtils.js içinde tanımlı
    const tknDec = await personelTokenVerify(req,res,userSecret);
    if(!tknDec)
        return res.status(401).end();

    //personel tablosu içinde
    //id si token ile gelen id olan personelin
    //Adını,Soyadını,Email'ini
    //İşe Alım Tarihini
    //Varsa Çalıştığı Pozisyonun Adını
    //Çalıştığı Yerin Adını getirir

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
            organisation:{
                select:{
                    name: true,
                }
            }
        },
    });

    //personel bulunamazsa işlemi sonlandırır
    if(!personel)
        return res.status(404).end();
    
    //sonucu dönüştürüp gönderir
    res.status(200).send(convertBigInt(personel));


});

module.exports = router;