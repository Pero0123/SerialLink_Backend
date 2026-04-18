const express      = require('express');
const helmet       = require('helmet');
const cors         = require('cors');

const authRoutes     = require('./routes/authRoutes');
const readingsRoutes = require('./routes/readingsRoutes');
const deviceRoutes   = require('./routes/deviceRoutes');
const protect        = require('./middleware/authMiddleware');

const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json());

app.get('/api/status', (req, res) => res.json({ status: 'ok' }));

app.use('/auth', authRoutes);
app.use('/readings', protect, readingsRoutes);
app.use('/devices', protect, deviceRoutes);

module.exports = app;
