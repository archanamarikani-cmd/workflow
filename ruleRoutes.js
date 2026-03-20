const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/ruleController');

router.post('/', ctrl.createRule);
router.get('/step/:stepId', ctrl.getRulesByStep);
router.put('/:id', ctrl.updateRule);
router.delete('/:id', ctrl.deleteRule);
router.put('/reorder/bulk', ctrl.reorderRules);

module.exports = router;
