const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/executionController');

router.post('/execute/:workflowId', ctrl.executeWorkflow);
router.get('/', ctrl.getExecutions);
router.get('/:id', ctrl.getExecutionById);
router.post('/:id/cancel', ctrl.cancelExecution);
router.post('/:id/retry', ctrl.retryExecution);

module.exports = router;
