const Workflow = require('../models/Workflow');
const Step = require('../models/Step');
const Rule = require('../models/Rule');

// Create workflow
exports.createWorkflow = async (req, res) => {
  try {
    const { name, input_schema } = req.body;
    const workflow = new Workflow({ name, input_schema });
    await workflow.save();
    res.status(201).json(workflow);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// List all workflows
exports.getWorkflows = async (req, res) => {
  try {
    const workflows = await Workflow.find().sort({ created_at: -1 });
    // Attach step count for each workflow
    const result = await Promise.all(workflows.map(async (wf) => {
      const stepCount = await Step.countDocuments({ workflow_id: wf._id });
      return { ...wf.toObject(), step_count: stepCount };
    }));
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Get workflow by ID
exports.getWorkflowById = async (req, res) => {
  try {
    const workflow = await Workflow.findById(req.params.id);
    if (!workflow) return res.status(404).json({ error: 'Workflow not found' });

    const steps = await Step.find({ workflow_id: workflow._id }).sort({ order: 1 });
    const stepsWithRules = await Promise.all(steps.map(async (step) => {
      const rules = await Rule.find({ step_id: step._id }).sort({ priority: 1 });
      return { ...step.toObject(), rules };
    }));

    res.json({ ...workflow.toObject(), steps: stepsWithRules });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Update workflow (increments version)
exports.updateWorkflow = async (req, res) => {
  try {
    const workflow = await Workflow.findById(req.params.id);
    if (!workflow) return res.status(404).json({ error: 'Workflow not found' });

    const { name, input_schema, is_active, start_step_id } = req.body;
    if (name !== undefined) workflow.name = name;
    if (input_schema !== undefined) workflow.input_schema = input_schema;
    if (is_active !== undefined) workflow.is_active = is_active;
    if (start_step_id !== undefined) workflow.start_step_id = start_step_id;

    workflow.version += 1;
    await workflow.save();
    res.json(workflow);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// Delete workflow (cascades to steps and rules)
exports.deleteWorkflow = async (req, res) => {
  try {
    const workflow = await Workflow.findById(req.params.id);
    if (!workflow) return res.status(404).json({ error: 'Workflow not found' });

    const steps = await Step.find({ workflow_id: workflow._id });
    const stepIds = steps.map(s => s._id);

    await Rule.deleteMany({ step_id: { $in: stepIds } });
    await Step.deleteMany({ workflow_id: workflow._id });
    await Workflow.findByIdAndDelete(req.params.id);

    res.json({ message: 'Workflow deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
