const Execution = require('../models/Execution');
const Workflow = require('../models/Workflow');
const Step = require('../models/Step');
const Rule = require('../models/Rule');
const { evaluateCondition } = require('../engine/ruleEngine');

const MAX_ITERATIONS = 100;

// Execute a workflow
exports.executeWorkflow = async (req, res) => {
  try {
    const workflow = await Workflow.findById(req.params.workflowId);
    if (!workflow) return res.status(404).json({ error: 'Workflow not found' });
    if (!workflow.is_active) return res.status(400).json({ error: 'Workflow is not active' });

    const inputData = req.body.input_data || {};

    // Validate input against schema
    if (workflow.input_schema) {
      for (const [key, schema] of Object.entries(workflow.input_schema)) {
        if (schema.required && (inputData[key] === undefined || inputData[key] === '')) {
          return res.status(400).json({ error: `Missing required field: ${key}` });
        }
        if (schema.allowed_values && inputData[key] !== undefined) {
          if (!schema.allowed_values.includes(inputData[key])) {
            return res.status(400).json({
              error: `Invalid value for ${key}. Allowed: ${schema.allowed_values.join(', ')}`
            });
          }
        }
      }
    }

    // Create execution record
    const execution = new Execution({
      workflow_id: workflow._id,
      workflow_name: workflow.name,
      workflow_version: workflow.version,
      status: 'running',
      input_data: inputData,
      step_logs: [],
      started_at: new Date()
    });
    await execution.save();

    // Run execution asynchronously
    runExecution(execution._id, workflow, inputData).catch(err => {
      console.error('Execution error:', err);
    });

    res.status(201).json(execution);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

async function runExecution(executionId, workflow, inputData) {
  const execution = await Execution.findById(executionId);
  let currentStepId = workflow.start_step_id;
  let iterations = 0;

  try {
    while (currentStepId && iterations < MAX_ITERATIONS) {
      iterations++;

      // Check if cancelled
      const freshExecution = await Execution.findById(executionId);
      if (freshExecution.status === 'cancelled') return;

      const step = await Step.findById(currentStepId);
      if (!step) {
        execution.status = 'failed';
        execution.step_logs.push({
          step_id: currentStepId,
          step_name: 'Unknown',
          status: 'failed',
          error: `Step not found: ${currentStepId}`,
          started_at: new Date(),
          completed_at: new Date(),
          duration_ms: 0
        });
        break;
      }

      const stepStartTime = Date.now();
      const rules = await Rule.find({ step_id: step._id }).sort({ priority: 1 });

      // Evaluate rules
      let selectedRule = null;
      const evaluatedRules = [];

      for (const rule of rules) {
        let result = false;
        try {
          if (rule.condition === 'DEFAULT') {
            result = true;
          } else {
            result = evaluateCondition(rule.condition, inputData);
          }
        } catch (err) {
          // Invalid rule → mark step failed
          const stepEndTime = Date.now();
          execution.step_logs.push({
            step_id: step._id,
            step_name: step.name,
            step_type: step.step_type,
            status: 'failed',
            evaluated_rules: [{ rule_id: rule._id, condition: rule.condition, result: false }],
            error: `Invalid rule: ${err.message}`,
            started_at: new Date(stepStartTime),
            completed_at: new Date(stepEndTime),
            duration_ms: stepEndTime - stepStartTime
          });
          execution.status = 'failed';
          execution.completed_at = new Date();
          execution.duration_ms = Date.now() - execution.started_at.getTime();
          await execution.save();
          return;
        }

        evaluatedRules.push({
          rule_id: rule._id,
          condition: rule.condition,
          result
        });

        if (result && !selectedRule) {
          selectedRule = rule;
        }
      }

      const stepEndTime = Date.now();
      const stepLog = {
        step_id: step._id,
        step_name: step.name,
        step_type: step.step_type,
        status: 'completed',
        evaluated_rules: evaluatedRules,
        selected_rule: selectedRule ? {
          rule_id: selectedRule._id,
          condition: selectedRule.condition,
          next_step_id: selectedRule.next_step_id
        } : null,
        started_at: new Date(stepStartTime),
        completed_at: new Date(stepEndTime),
        duration_ms: stepEndTime - stepStartTime
      };

      execution.step_logs.push(stepLog);
      await execution.save();

      // Move to next step
      currentStepId = selectedRule ? selectedRule.next_step_id : null;
    }

    if (iterations >= MAX_ITERATIONS) {
      execution.status = 'failed';
      execution.step_logs.push({
        step_name: 'System',
        status: 'failed',
        error: `Max iterations (${MAX_ITERATIONS}) exceeded – possible infinite loop`,
        started_at: new Date(),
        completed_at: new Date(),
        duration_ms: 0
      });
    } else if (execution.status !== 'failed') {
      execution.status = 'completed';
    }

    execution.completed_at = new Date();
    execution.duration_ms = Date.now() - execution.started_at.getTime();
    await execution.save();
  } catch (error) {
    execution.status = 'failed';
    execution.completed_at = new Date();
    execution.duration_ms = Date.now() - execution.started_at.getTime();
    execution.step_logs.push({
      step_name: 'System',
      status: 'failed',
      error: error.message,
      started_at: new Date(),
      completed_at: new Date(),
      duration_ms: 0
    });
    await execution.save();
  }
}

// Get execution by ID
exports.getExecutionById = async (req, res) => {
  try {
    const execution = await Execution.findById(req.params.id);
    if (!execution) return res.status(404).json({ error: 'Execution not found' });
    res.json(execution);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// List all executions (audit log)
exports.getExecutions = async (req, res) => {
  try {
    const executions = await Execution.find()
      .sort({ started_at: -1 })
      .select('-step_logs');
    res.json(executions);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Cancel execution
exports.cancelExecution = async (req, res) => {
  try {
    const execution = await Execution.findById(req.params.id);
    if (!execution) return res.status(404).json({ error: 'Execution not found' });
    if (execution.status !== 'running') {
      return res.status(400).json({ error: 'Only running executions can be cancelled' });
    }
    execution.status = 'cancelled';
    execution.completed_at = new Date();
    execution.duration_ms = Date.now() - execution.started_at.getTime();
    await execution.save();
    res.json(execution);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Retry failed execution
exports.retryExecution = async (req, res) => {
  try {
    const original = await Execution.findById(req.params.id);
    if (!original) return res.status(404).json({ error: 'Execution not found' });
    if (original.status !== 'failed') {
      return res.status(400).json({ error: 'Only failed executions can be retried' });
    }

    const workflow = await Workflow.findById(original.workflow_id);
    if (!workflow) return res.status(404).json({ error: 'Workflow not found' });

    const execution = new Execution({
      workflow_id: workflow._id,
      workflow_name: workflow.name,
      workflow_version: workflow.version,
      status: 'running',
      input_data: original.input_data,
      step_logs: [],
      started_at: new Date()
    });
    await execution.save();

    runExecution(execution._id, workflow, original.input_data).catch(err => {
      console.error('Retry execution error:', err);
    });

    res.status(201).json(execution);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
