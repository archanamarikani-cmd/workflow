const Rule = require('../models/Rule');

// Create rule
exports.createRule = async (req, res) => {
  try {
    const { step_id, condition, next_step_id, priority } = req.body;
    const rule = new Rule({ step_id, condition, next_step_id, priority });
    await rule.save();
    res.status(201).json(rule);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// Get rules by step
exports.getRulesByStep = async (req, res) => {
  try {
    const rules = await Rule.find({ step_id: req.params.stepId }).sort({ priority: 1 });
    res.json(rules);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Update rule
exports.updateRule = async (req, res) => {
  try {
    const rule = await Rule.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    });
    if (!rule) return res.status(404).json({ error: 'Rule not found' });
    res.json(rule);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// Delete rule
exports.deleteRule = async (req, res) => {
  try {
    const rule = await Rule.findByIdAndDelete(req.params.id);
    if (!rule) return res.status(404).json({ error: 'Rule not found' });
    res.json({ message: 'Rule deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Bulk update rule priorities
exports.reorderRules = async (req, res) => {
  try {
    const { rules } = req.body; // [{id, priority}]
    await Promise.all(rules.map(r =>
      Rule.findByIdAndUpdate(r.id, { priority: r.priority })
    ));
    res.json({ message: 'Rules reordered successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
