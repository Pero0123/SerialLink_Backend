// src/controllers/deviceController.js
//
// GET    /devices          — list devices owned by the authenticated user
// POST   /devices          — register a new device, owned by the authenticated user
// DELETE /devices/:label   — remove a device (only if owned by the authenticated user)

const Device        = require('../models/Device');
const SensorReading = require('../models/SensorReading');

// GET /devices
const getDevices = async (req, res) => {
  try {
    const devices = await Device.find({ owner: req.user.id })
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

    const device = await Device.create({ label, name, ubidotsToken, owner: req.user.id });
    res.status(201).json({ label: device.label, name: device.name });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ message: `You already have a device with label "${req.body.label}"` });
    }
    res.status(500).json({ message: 'Failed to create device', error: err.message });
  }
};

// DELETE /devices/:label
const deleteDevice = async (req, res) => {
  try {
    const { label } = req.params;

    // owner check is part of the query — a user cannot delete another user's device
    const device = await Device.findOneAndDelete({ label, owner: req.user.id });
    if (!device) {
      return res.status(404).json({ message: `Device "${label}" not found` });
    }

    const { deletedCount } = await SensorReading.deleteMany({ device: label });

    res.json({ message: `Device "${label}" deleted`, readingsRemoved: deletedCount });
  } catch (err) {
    res.status(500).json({ message: 'Failed to delete device', error: err.message });
  }
};

// PUT /devices/:label
const updateDevice = async (req, res) => {
  try {
    const { label } = req.params;
    const { name, ubidotsToken } = req.body;

    if (!name && !ubidotsToken) {
      return res.status(400).json({ message: 'Provide at least one field to update: name, ubidotsToken' });
    }

    const update = {};
    if (name)         update.name         = name;
    if (ubidotsToken) update.ubidotsToken = ubidotsToken;

    const device = await Device.findOneAndUpdate(
      { label, owner: req.user.id },
      update,
      { new: true }
    );

    if (!device) {
      return res.status(404).json({ message: `Device "${label}" not found` });
    }

    res.json({ label: device.label, name: device.name });
  } catch (err) {
    res.status(500).json({ message: 'Failed to update device', error: err.message });
  }
};

module.exports = { getDevices, createDevice, updateDevice, deleteDevice };
