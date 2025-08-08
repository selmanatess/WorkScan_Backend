const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const QRCode = require('qrcode');
const { PrismaClient } = require('../generated/prisma');
const prisma = new PrismaClient();
const qrSecret = process.env.QR_SECRET;
const crypto = require('crypto');
const { verifyTokenLogin } = require('../utils/authUtils');

function createQRData() {
    const code = crypto.randomUUID();
    const exp = Date.now() + 30 * 1000;
    return { code, exp };
}

async function generateQRCode(timeOut = '30s') {
    const qrData = createQRData();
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
        return { action: 'none', message: 'Bugün için çıkış yapılmış.' };
    }
}

router.post("/qrLogin", async (req, res) => {
    const tokenR = req.headers['authorization'];
    const { qrToken } = req.body;
    const tokenL = tokenR.split(" ");
    const token = tokenL[1];

    if (!token) {
        return res.status(401).json({ message: 'No token provided' });
    }

    const tknDec = await verifyTokenLogin(token,qrSecret);
    if (!tknDec) {
        return res.status(404).json({ message: 'Provided token not founded.' });
    }

    if (!qrToken) {
        return res.status(400).json({ success: false, message: 'Token eksik' });
    }

    try {
        const decoded = jwt.verify(qrToken, qrSecret);
        const userId = tknDec.usrId;
        return res.json(await entranceOrExit(BigInt(userId)));
    } catch (err) {
        return res.status(401).json({ success: false, message: 'Geçersiz veya süresi dolmuş token' });
    }
});

router.get("/getQrWithTimeout", async (req, res) => {
    const { timeOut } = req.body;
    const qrCode = await generateQRCode(timeOut);
    res.json(qrCode);
});

router.get("/getQr", async (req, res) => {
    const qrCode = await generateQRCode();
    res.json(qrCode);
});

module.exports = router;