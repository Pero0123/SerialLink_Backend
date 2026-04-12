// src/routes/readingsRoutes.js
const express = require('express');
const router  = express.Router();
const { getReadings, getLatest, getVariables } = require('../controllers/readingsController');

// Order matters — /latest and /variables must come before /:variable
// or Express would try to match them as a variable name param.
router.get('/latest',    getLatest);
router.get('/variables', getVariables);
router.get('/',          getReadings);

module.exports = router;
