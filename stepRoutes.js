const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/stepController');

router.post('/', ctrl.createStep);
router.get('/workflow/:workflowId', ctrl.getStepsByWorkflow);
router.put('/:id', ctrl.updateStep);
router.delete('/:id', ctrl.deleteStep);

module.exports = router;
