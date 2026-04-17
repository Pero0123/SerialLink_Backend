// src/models/Device.js
//
// Represents one Ubidots device (i.e. one physical SerialLink unit).
// Each device has its own Ubidots device label and API token so the
// poller can poll multiple units independently.
const mongoose = require('mongoose');

const deviceSchema = new mongoose.Schema({
  label:        { type: String, required: true },                                   // Ubidots device label
  name:         { type: String, required: true },                                   // human-readable display name
  ubidotsToken: { type: String, required: true },                                   // Ubidots API token for this device
  owner:        { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }, // owning user
}, { timestamps: true });

// Unique per owner — two different users can register the same label independently
deviceSchema.index({ label: 1, owner: 1 }, { unique: true });

module.exports = mongoose.model('Device', deviceSchema);
