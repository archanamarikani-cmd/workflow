const Step = require('../models/Step');
const Rule = require('../models/Rule');

// Create step
exports.createStep = async (req, res) => {
  try {
    const { workflow_id, name, step_type, order, metadata } = req.body;
    const step = new Step({ workflow_id, name, step_type, order, metadata });
    await step.save();
    res.status(201).json(step);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// Get steps by workflow
exports.getStepsByWorkflow = async (req, res) => {
  try {
    const steps = await Step.find({ workflow_id: req.params.workflowId }).sort({ order: 1 });
    const stepsWithRules = await Promise.all(steps.map(async (step) => {
      const rules = await Rule.find({ step_id: step._id }).sort({ priority: 1 });
      return { ...step.toObject(), rules };
    }));
    res.json(stepsWithRules);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Update step
exports.updateStep = async (req, res) => {
  try {
    const step = await Step.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    });
    if (!step) return res.status(404).json({ error: 'Step not found' });
    res.json(step);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// Delete step (cascade rules)
exports.deleteStep = async (req, res) => {
  try {
    const step = await Step.findById(req.params.id);
    if (!step) return res.status(404).json({ error: 'Step not found' });

    await Rule.deleteMany({ step_id: step._id });
    await Step.findByIdAndDelete(req.params.id);
    res.json({ message: 'Step deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
