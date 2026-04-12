// src/models/SensorReading.js
const mongoose = require('mongoose');

// One document per data point received from Ubidots.
// ubidotsId is a device-scoped dedup key: "${device}:${variable}:${timestamp}"
// — prevents duplicate inserts across restarts and across devices.
const sensorReadingSchema = new mongoose.Schema({
  device:    { type: String, required: true },   // Ubidots device label, e.g. 'seriallink'
  variable:  { type: String, required: true },   // e.g. 'discharge_z1'
  value:     { type: Number, required: true },   // degrees Celsius
  timestamp: { type: Date,   required: true },   // original Ubidots timestamp (ms → Date)
  ubidotsId: { type: String, required: true, unique: true }, // dedup key
}, { timestamps: false });

// Primary query index: "give me all readings for device X, variable Y, newest first"
sensorReadingSchema.index({ device: 1, variable: 1, timestamp: -1 });

module.exports = mongoose.model('SensorReading', sensorReadingSchema);
