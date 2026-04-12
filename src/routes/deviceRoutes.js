// src/routes/deviceRoutes.js
const express = require('express');
const router  = express.Router();
const { getDevices, createDevice, deleteDevice } = require('../controllers/deviceController');

router.get('/',            getDevices);
router.post('/',           createDevice);
router.delete('/:label',   deleteDevice);

module.exports = router;
