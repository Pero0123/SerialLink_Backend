// src/controllers/deviceController.js
//
// GET    /devices          — list all registered devices (label + name, no token)
// POST   /devices          — register a new device { label, name, ubidotsToken }
// DELETE /devices/:label   — remove a device and all its stored readings

const Device        = require('../models/Device');
const SensorReading = require('../models/SensorReading');

// GET /devices
const getDevices = async (req, res) => {
  try {
    const devices = await Device.find()
      .select('label name createdAt -_id')
      .sort({ createdAt: 1 })
      .lean();
    res.json(devices);
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch devices', error: err.message });
  }
};

// POST /devices
const createDevice = async (req, res) => {
  try {
    const { label, name, ubidotsToken } = req.body;

    if (!label || !name || !ubidotsToken) {
      return res.status(400).json({ message: 'label, name, and ubidotsToken are required' });
    }

    const device = await Device.create({ label, name, ubidotsToken });
    res.status(201).json({ label: device.label, name: device.name });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ message: `Device label "${req.body.label}" already exists` });
    }
    res.status(500).json({ message: 'Failed to create device', error: err.message });
  }
};

// DELETE /devices/:label
const deleteDevice = async (req, res) => {
  try {
    const { label } = req.params;

    const device = await Device.findOneAndDelete({ label });
    if (!device) {
      return res.status(404).json({ message: `Device "${label}" not found` });
    }

    // Remove all readings belonging to this device
    const { deletedCount } = await SensorReading.deleteMany({ device: label });

    res.json({ message: `Device "${label}" deleted`, readingsRemoved: deletedCount });
  } catch (err) {
    res.status(500).json({ message: 'Failed to delete device', error: err.message });
  }
};

module.exports = { getDevices, createDevice, deleteDevice };
