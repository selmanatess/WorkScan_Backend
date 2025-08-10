const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const QRCode = require('qrcode');
const { PrismaClient } = require('../generated/prisma');
const prisma = new PrismaClient();
const qrSecret = process.env.QR_SECRET;
const crypto = require('crypto');
const { verifyTokenLogin,personelTokenVerify} = require('../utils/authUtils');
const userSecret = process.env.USER_SECRET;


//JWT'ye uygun gelen zaman formatını milisaniye formatına çevirir
function parseTimeoutToMs(timeOut) {
    // Regex ile sayıyı ve birimi ayır
    const match = timeOut.match(/^(\d+)(s|m|h|d|y)$/);
    if (!match) return null; // geçersiz format
    
    const value = parseInt(match[1], 10);
    const unit = match[2];

    switch (unit) {
        case 's': return value * 1000;                  // saniye
        case 'm': return value * 60 * 1000;             // dakika
        case 'h': return value * 60 * 60 * 1000;        // saat
        case 'd': return value * 24 * 60 * 60 * 1000;   // gün
        case 'y': return value * 365 * 24 * 60 * 60 * 1000; // yıl (365 gün)
        default: return null;
    }
}

//qr için veri oluşturur
function createQRData(timeOut) {
    const code = crypto.randomUUID();
    const ms = parseTimeoutToMs(timeOut);
    const exp = Date.now() + ms;
    return { code, exp };
}

//qr kod oluşturma fonksiyonu
async function generateQRCode(timeOut = '30s') {
    //qr içeriği hazırlanır
    const qrData = createQRData(timeOut);
    const qrString = JSON.stringify(qrData);
    //bu içerik ile token oluşturulur
    const token = jwt.sign({ qrString: qrString }, qrSecret, {
        expiresIn: timeOut
    });
    //base 64 formatında qr verisi oluşturulur
    const qrBase64 = await QRCode.toDataURL(qrString);
    //sonuç döndürülür
    return {
        image: qrBase64,
        token,
        rawData: qrData
    };
}

//personelin giriş çıkış kaydı yapılır
async function entranceOrExit(personelId) {
    //günün başlangıç saati 00:00:00 olarak ayarlanır
    //aslında değiştirilebilir saat 6 yada 7 gibi vb
    const startOfDay = new Date();
    startOfDay.setHours(0,0,0,0);

    //günün bitiş saati 23:59:59 olarak ayarlanır
    //TODO: BU değerler vardiya'ya göre belirlenebilir
    //örn gece vardiyası sıkıntı çıkarabilir
    const endOfDay = new Date();
    endOfDay.setHours(23,59,59,999);

    //bugün içinde giriş var mı kontrol edilir
    //startOfDay ile EndOfDay arası bugün olarak sayılır
    const existingLog = await prisma.entrance_exit_log.findFirst({
        where: {
            personel_id: personelId,
            entrance_time: {
                gte: startOfDay,
                lte: endOfDay,
            },
        },
    });

    //bugün içinde giriş yok ise
    if (!existingLog) {
        //log tablosuna giriş olarak kayıt yapılır
        await prisma.entrance_exit_log.create({
            data: {
                personel_id: personelId,
            }
        });
        return { action: 'entrance'};
    } 
    //bugün içinde giriş varsa ama o girişe bir çıkış tanımlı değilse
    else if (existingLog && !existingLog.exit_time) {
        //var olan giriş kaydı güncellenerek çıkış eklenir
        await prisma.entrance_exit_log.update({
            where: { id: existingLog.id },
            data: { exit_time: new Date() }
        });
        return { action: 'exit'};
    } 
    //bugün içinde giriş varsa ve o girişe bir çıkış tanımlıysa
    else {
        return { action: 'none'};
    }
}

//QR kod okutulunca bu endpointe istek atılır
router.post("/login", async (req, res) => {
    const { qrToken } = req.body;

    // /utils/authUtils.js içinde tanımlı
    const tknDec = await personelTokenVerify(req,res,userSecret);
    if(!tknDec)
        return res.status(401).end();
    
    //qr token varlığı kontrol edilir
    if (!qrToken) 
        return res.status(400).end();
    
    //yardımcı method ile qr geçerliliği doğrulanır
    const decoded = verifyTokenLogin(qrToken,qrSecret);

    if(!decoded)
        return res.status(401).json({"exp":true});//qr kodun süresi dolmuş

    //Auth'dan gelen token içerisinden
    //usrId çekilir
    const userId = tknDec.usrId;
    //fonksiyon tarafından gerekli veri tabanı kaydı yapılır
    return res.json(await entranceOrExit(BigInt(userId)));
});


//qr kod döndürür
router.get("/", async (req, res) => {
    //Opsiyonel : Oluşturulan QR kodun
    //Geçerlilik süresini belirler
    let { timeOut } = req.body;
    //Default olarak 30 saniye atanır
    if (!timeOut) timeOut = '30s';

    //Gelen Zaman Formatının JWT'nin beklediği formatta
    //olduğu doğrulanır
    const timeFormatRegex = /^\d+(s|m|h|d|y)$/;
    if (!timeFormatRegex.test(timeOut)) 
        return res.status(400).end();
    
    //qr oluşturulur sonuç döndürülür
    const qrCode = await generateQRCode(timeOut);
    res.json(qrCode);
});


module.exports = router;