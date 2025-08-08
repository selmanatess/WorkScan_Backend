require('dotenv').config();
const express = require('express');
const app = express();
const port = 3000;
const cors = require('cors');
const authRoutes = require('./routes/personelRoutes');
const qrRoutes = require('./routes/qrRoutes');
const mudurRoutes = require('./routes/mudurRoutes');

app.use(cors());
app.use(express.json());

app.use('/personel', authRoutes);
app.use('/qr', qrRoutes);
app.use('/mudur',mudurRoutes);

app.listen(port, () => {
    console.log(`${port} portu dinleniyor...`);
});