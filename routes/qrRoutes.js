const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const QRCode = require('qrcode');
const { PrismaClient } = require('../generated/prisma');
const prisma = new PrismaClient();
const qrSecret = process.env.QR_SECRET;
const crypto = require('crypto');
const { verifyTokenLogin } = require('../utils/authUtils');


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

function createQRData(timeOut) {
    const code = crypto.randomUUID();
    const ms = parseTimeoutToMs(timeOut);
    const exp = Date.now() + ms;
    return { code, exp };
}

async function generateQRCode(timeOut = '30s') {
    const qrData = createQRData(timeOut);
    const qrString = JSON.stringify(qrData);
    const token = jwt.sign({ qrString: qrString }, qrSecret, {
        expiresIn: timeOut
    });
    const qrBase64 = await QRCode.toDataURL(qrString);
    
    return {
        image: qrBase64,
        token,
        rawData: qrData
    };
}

async function entranceOrExit(personelId) {
    const startOfDay = new Date();
    startOfDay.setHours(0,0,0,0);

    const endOfDay = new Date();
    endOfDay.setHours(23,59,59,999);

    const existingLog = await prisma.entrance_exit_log.findFirst({
        where: {
            personel_id: personelId,
            entrance_time: {
                gte: startOfDay,
                lte: endOfDay,
            },
        },
    });

    if (!existingLog) {
        const newLog = await prisma.entrance_exit_log.create({
            data: {
                personel_id: personelId,
            }
        });
        return { action: 'entrance'};
    } else if (existingLog && !existingLog.exit_time) {
        const updatedLog = await prisma.entrance_exit_log.update({
            where: { id: existingLog.id },
            data: { exit_time: new Date() }
        });
        return { action: 'exit'};
    } else {
        return { action: 'none'};
    }
}

router.post("/login", async (req, res) => {
    const tokenR = req.headers['authorization'];
    const { qrToken } = req.body;
    const tokenL = tokenR.split(" ");
    const token = tokenL[1];

    if (!token) 
        return res.status(401).end();
    

    const tknDec = await verifyTokenLogin(token,qrSecret);
    if (!tknDec) 
        return res.status(404).end();
    

    if (!qrToken) 
        return res.status(400).end();
    

    try {
        const decoded = jwt.verify(qrToken, qrSecret);
        const userId = tknDec.usrId;
        return res.json(await entranceOrExit(BigInt(userId)));
    } catch (err) {
        return res.status(401).json({"exp":true});//qr kodun süresi dolmuş
    }
});


router.get("/", async (req, res) => {
    let { timeOut } = req.body;
    if (!timeOut) timeOut = '30s';

    const timeFormatRegex = /^\d+(s|m|h|d|y)$/;

    if (!timeFormatRegex.test(timeOut)) {
        return res.status(400).end();
    }

    const qrCode = await generateQRCode(timeOut);
    res.json(qrCode);
});


module.exports = router;