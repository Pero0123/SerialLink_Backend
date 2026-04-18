// src/server.js
require('dotenv').config();

const app              = require('./app');
const connectDB        = require('./config/db');
const { startPoller }  = require('./services/ubidotsPoller');

const PORT = process.env.PORT || 3000;

connectDB().then(() => {
  startPoller();
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on port ${PORT}`);
});
