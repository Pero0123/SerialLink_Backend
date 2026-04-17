// src/controllers/readingsController.js
//
// Endpoints for the frontend to consume sensor readings stored in MongoDB.
// All endpoints require a `device` query param (the Ubidots device label).
//
// GET /readings?device=seriallink
//   Query params:
//     device    : (required) Ubidots device label
//     variable  : filter to one sensor (e.g. discharge_z1) — omit for all
//     from      : ISO 8601 start time (inclusive)
//     to        : ISO 8601 end time   (inclusive)
//     limit     : max documents returned (default 500, max 5000)
//   Returns an array of { variable, value, timestamp } sorted oldest → newest.
//
// GET /readings/latest?device=seriallink
//   Returns the most recent reading for each variable as a flat object:
//   { discharge_z1: { value, timestamp }, return_z1: { ... }, ... }
//
// GET /readings/variables?device=seriallink
//   Returns the list of variable labels that have data for this device.

const SensorReading = require('../models/SensorReading');
const Device        = require('../models/Device');

const DEFAULT_LIMIT = 500;
const MAX_LIMIT     = 5000;

// Returns true if the device exists and is owned by userId.
async function userOwnsDevice(deviceLabel, userId) {
  const device = await Device.findOne({ label: deviceLabel, owner: userId }).lean();
  return device !== null;
}

// GET /readings
const getReadings = async (req, res) => {
  try {
    const { device, variable, from, to } = req.query;

    if (!device) {
      return res.status(400).json({ message: '"device" query param is required' });
    }

    if (!await userOwnsDevice(device, req.user.id)) {
      return res.status(403).json({ message: 'Device not found or access denied' });
    }

    const limit = Math.min(parseInt(req.query.limit, 10) || DEFAULT_LIMIT, MAX_LIMIT);
    const filter = { device };

    if (variable) filter.variable = variable;

    if (from || to) {
      filter.timestamp = {};
      if (from) filter.timestamp.$gte = new Date(from);
      if (to)   filter.timestamp.$lte = new Date(to);

      if (from && isNaN(filter.timestamp.$gte.getTime())) {
        return res.status(400).json({ message: 'Invalid "from" date' });
      }
      if (to && isNaN(filter.timestamp.$lte.getTime())) {
        return res.status(400).json({ message: 'Invalid "to" date' });
      }
    }

    const readings = await SensorReading.find(filter)
      .select('variable value timestamp -_id')
      .sort({ timestamp: 1 })   // oldest first — frontend charts expect this
      .limit(limit)
      .lean();

    res.json(readings);

  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch readings', error: err.message });
  }
};

// GET /readings/latest
const getLatest = async (req, res) => {
  try {
    const { device } = req.query;

    if (!device) {
      return res.status(400).json({ message: '"device" query param is required' });
    }

    if (!await userOwnsDevice(device, req.user.id)) {
      return res.status(403).json({ message: 'Device not found or access denied' });
    }

    // Discover which variables actually have data for this device
    const presentVariables = await SensorReading.distinct('variable', { device });

    // One query per variable in parallel
    const promises = presentVariables.map(variable =>
      SensorReading.findOne({ device, variable })
        .select('value timestamp -_id')
        .sort({ timestamp: -1 })
        .lean()
        .then(doc => ({ variable, doc }))
    );

    const results = await Promise.all(promises);

    const payload = {};
    for (const { variable, doc } of results) {
      if (doc) {
        payload[variable] = { value: doc.value, timestamp: doc.timestamp };
      }
    }

    res.json(payload);

  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch latest readings', error: err.message });
  }
};

// GET /readings/variables
const getVariables = async (req, res) => {
  try {
    const { device } = req.query;

    if (!device) {
      return res.status(400).json({ message: '"device" query param is required' });
    }

    if (!await userOwnsDevice(device, req.user.id)) {
      return res.status(403).json({ message: 'Device not found or access denied' });
    }

    const present = await SensorReading.distinct('variable', { device });
    res.json(present);
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch variables', error: err.message });
  }
};

module.exports = { getReadings, getLatest, getVariables };
