// src/server.js
require('dotenv').config();

const express      = require('express');
const helmet       = require('helmet');
const cors         = require('cors');
const connectDB    = require('./config/db');
const { startPoller } = require('./services/ubidotsPoller');

const authRoutes     = require('./routes/authRoutes');
const readingsRoutes = require('./routes/readingsRoutes');
const deviceRoutes   = require('./routes/deviceRoutes');
const protect        = require('./middleware/authMiddleware');

const app  = express();
const PORT = process.env.PORT || 3000;

app.use(helmet());
app.use(cors());
app.use(express.json());

// Health check — no auth required
app.get('/api/status', (req, res) => res.json({ status: 'ok' }));

// Auth routes — no JWT required (login/register)
app.use('/auth', authRoutes);

// Sensor readings — JWT protected
// Frontend sends: Authorization: Bearer <token>
app.use('/readings', protect, readingsRoutes);

// Device management — JWT protected
app.use('/devices', protect, deviceRoutes);

// Connect to MongoDB, then start the Ubidots poller
connectDB().then(() => {
  startPoller();
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on port ${PORT}`);
});
