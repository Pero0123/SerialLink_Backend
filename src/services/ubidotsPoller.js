// src/services/ubidotsPoller.js
//
// Polls the Ubidots REST API for all registered devices and stores new
// readings in MongoDB.  Runs on a configurable interval using node-cron.
//
// Devices are read from the Device collection at each poll, so newly
// registered devices are picked up automatically without a restart.
//
// Ubidots endpoint used:
//   GET https://industrial.api.ubidots.com/api/v1.6/devices/{device}/{variable}/values/
//   Query params:
//     page_size : max results to return per call
//     start     : only return values with timestamp >= this value (epoch ms)
//   Header: X-Auth-Token: {token}
//
// Response shape (per variable):
//   {
//     count: N,
//     results: [
//       { value: 21.5, timestamp: 1744000000000, created_at: ... },
//       ...
//     ]
//   }

const cron          = require('node-cron');
const axios         = require('axios');
const SensorReading = require('../models/SensorReading');
const Device        = require('../models/Device');

// The 7 variable labels that SerialLink publishes to Ubidots.
// These must match the labels used in UploadTask's JSON payload (userApp.c).
const VARIABLES = [
  'discharge_z1',
  'return_z1',
  'return_z2',
  'return_z3',
  'coolant_water',
  'evap_coil',
  'ambient',
];

const UBIDOTS_BASE = 'https://industrial.api.ubidots.com/api/v1.6/devices';
const PAGE_SIZE    = 1000;

// ── Fetch all new values for one variable since `sinceMs` ────────────────────
async function fetchVariable(token, deviceLabel, variable, sinceMs) {
  const results = [];
  let   page    = 1;

  while (true) {
    const url    = `${UBIDOTS_BASE}/${deviceLabel}/${variable}/values/`;
    const params = { page_size: PAGE_SIZE, page };

    if (sinceMs !== null) {
      params.start = sinceMs;
    }

    const response = await axios.get(url, {
      params,
      headers: { 'X-Auth-Token': token },
      timeout: 10000,
    });

    const { results: batch, count } = response.data;
    results.push(...batch);

    if (results.length >= count || batch.length < PAGE_SIZE) break;
    page++;
  }

  return results;
}

// ── Find the most recent timestamp stored in MongoDB for a device+variable ───
// Returns epoch milliseconds, or null if no data exists yet.
async function getLastTimestamp(deviceLabel, variable) {
  const doc = await SensorReading.findOne({ device: deviceLabel, variable })
    .sort({ timestamp: -1 })
    .select('timestamp')
    .lean();

  return doc ? doc.timestamp.getTime() : null;
}

// ── Poll all registered devices and store any new readings ───────────────────
async function pollUbidots() {
  console.log(`[${new Date().toISOString()}] ubidotsPoller: starting poll`);
  let totalInserted = 0;

  const devices = await Device.find().lean();

  if (devices.length === 0) {
    console.log('ubidotsPoller: no devices registered — skipping');
    return;
  }

  for (const device of devices) {
    for (const variable of VARIABLES) {
      try {
        const lastMs  = await getLastTimestamp(device.label, variable);
        const sinceMs = lastMs !== null ? lastMs + 1 : null;

        const values = await fetchVariable(device.ubidotsToken, device.label, variable, sinceMs);

        if (values.length === 0) continue;

        const docs = values.map(v => ({
          device:    device.label,
          variable,
          value:     v.value,
          timestamp: new Date(v.timestamp),
          ubidotsId: `${device.label}:${variable}:${v.timestamp}`,
        }));

        const result = await SensorReading.insertMany(docs, {
          ordered:   false,
          rawResult: true,
        }).catch(err => {
          if (err.code === 11000 || err.name === 'BulkWriteError') {
            return err.result;
          }
          throw err;
        });

        const inserted = result?.nInserted ?? result?.insertedCount ?? docs.length;
        totalInserted += inserted;

        if (inserted > 0) {
          console.log(`  [${device.label}] ${variable}: fetched ${values.length}, inserted ${inserted}`);
        }

      } catch (err) {
        if (err.response?.status === 404) continue;  // variable not yet in Ubidots
        console.error(`  [${device.label}] ${variable}: poll failed — ${err.message}`);
      }
    }
  }

  console.log(`ubidotsPoller: done — ${totalInserted} new readings stored`);
}

// ── Start the poller ──────────────────────────────────────────────────────────
function startPoller() {
  const intervalMs  = parseInt(process.env.POLL_INTERVAL_MS, 10) || 15 * 60 * 1000;
  const intervalMin = Math.round(intervalMs / 60000);

  // Run once immediately on startup
  pollUbidots().catch(err => console.error('ubidotsPoller: initial poll error:', err.message));

  if (intervalMin >= 1 && (60 % intervalMin === 0 || intervalMin % 60 === 0)) {
    const cronExpr = intervalMin < 60
      ? `*/${intervalMin} * * * *`
      : `0 */${Math.round(intervalMin / 60)} * * *`;

    console.log(`ubidotsPoller: scheduling with cron "${cronExpr}" (every ${intervalMin} min)`);
    cron.schedule(cronExpr, () => {
      pollUbidots().catch(err => console.error('ubidotsPoller: poll error:', err.message));
    });
  } else {
    console.log(`ubidotsPoller: scheduling with setInterval (every ${intervalMs} ms)`);
    setInterval(() => {
      pollUbidots().catch(err => console.error('ubidotsPoller: poll error:', err.message));
    }, intervalMs);
  }
}

module.exports = { startPoller };
