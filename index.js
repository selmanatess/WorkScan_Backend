const express = require('express');
const app = express();
const port = 3000;
const jwt = require('jsonwebtoken');
const QRCode = require('qrcode');
const { PrismaClient } = require('./generated/prisma');
const prisma = new PrismaClient();


const cors = require('cors');
app.use(cors());

app.use(express.json());


const qrSecret="qrSecret";

const userSecret="userSecret";




function createQRData() {
    const code = crypto.randomUUID();
    const exp = Date.now() + 30 * 1000;

    return { code, exp };
}


async function generateQRCode() {
    const qrData = createQRData();
    const qrString = JSON.stringify(qrData);
    const token = jwt.sign({ qrString:qrString }, qrSecret, {
                    expiresIn: '30s' 
                });
    const qrBase64 = await QRCode.toDataURL(qrString);
    
    return {
        image: qrBase64,
        token,
        rawData: qrData
    };
}

async function verifyTokenLogin(token){
    try{
        var decoded = await jwt.verify(token, userSecret);
        if (decoded) return decoded;
        else return false;
    }
    catch{
        return false;
    }
    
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
    } 
    else if (existingLog && !existingLog.exit_time) {

        const updatedLog = await prisma.entrance_exit_log.update({
        where: { id: existingLog.id },
        data: { exit_time: new Date() }
        });

        return { action: 'exit'};
    } 
    else {
        return { action: 'none', message: 'Bugün için çıkış yapılmış.' };
    }
}




app.post("/qrLogin",async (req,res)=>
{
    const tokenR = req.headers['authorization'];
    const {qrToken}=req.body;
    const tokenL=TokenArray = tokenR.split(" ");
    const token=tokenL[1];

    if (!token) {
        return res.status(401).json({ message: 'No token provided' });
    }

    const tknDec=await verifyTokenLogin(token);
    if(!tknDec){
        return res.status(404).json({ message: 'Provided token not founded.' });
    }



    if (!qrToken) {
        return res.status(400).json({ success: false, message: 'Token eksik' });
    }

    try {
        const decoded = jwt.verify(qrToken, qrSecret);

        try {
            const userId=tknDec.usrId;
            
            return res.json(await entranceOrExit(BigInt(userId)));
        } 
        catch (error) {
            console.error(error);
            res.status(500).json({ error: "Sunucu hatası" });
        }

        return res.json({ success: true, message: 'Giriş Yapıldı : '+tknDec.usr});
    } catch (err) {
        return res.status(401).json({ success: false, message: 'Geçersiz veya süresi dolmuş token' });
    }

});

app.get("/getQr",async(req,res)=>{
    const qrCode=await generateQRCode();
    res.json(qrCode);
});





app.post('/login',async (req,res)=>{
    const {usr,passw}=req.body;

    if (!usr || !passw)
        return res.status(400).json({ error: "Req Params" });

    try {
        const user = await prisma.personel.findFirst({
        where: {
            email:usr,
            password_hash:passw,   
        },
        });

        if (!user) return res.status(404).json({ error: "Hatalı Bilgiler" });

        if (user.token){
            const decoded=await verifyTokenLogin(user.token);
            if(decoded){
                return res.json({ message: 'Giriş başarılı!', token : user.token });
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

app.listen(port,()=>{
    console.log(port+" portu dinleniyor...");
});
