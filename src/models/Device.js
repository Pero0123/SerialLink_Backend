// src/models/Device.js
//
// Represents one Ubidots device (i.e. one physical SerialLink unit).
// Each device has its own Ubidots device label and API token so the
// poller can poll multiple units independently.
const mongoose = require('mongoose');

const deviceSchema = new mongoose.Schema({
  label:        { type: String, required: true, unique: true }, // Ubidots device label
  name:         { type: String, required: true },               // human-readable display name
  ubidotsToken: { type: String, required: true },               // Ubidots API token for this device
}, { timestamps: true });

module.exports = mongoose.model('Device', deviceSchema);
