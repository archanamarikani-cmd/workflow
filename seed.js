/**
 * Seed script – Creates a sample "Expense Approval" workflow
 * Run: node seed.js
 */
require('dotenv').config();
const mongoose = require('mongoose');
const Workflow = require('./models/Workflow');
const Step = require('./models/Step');
const Rule = require('./models/Rule');

async function seed() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Connected to MongoDB');

  // Clear existing data
  await Rule.deleteMany({});
  await Step.deleteMany({});
  await Workflow.deleteMany({});
  const Execution = require('./models/Execution');
  await Execution.deleteMany({});

  console.log('Cleared existing data');

  // Create workflow
  const workflow = await Workflow.create({
    name: 'Expense Approval',
    input_schema: {
      amount: { type: 'number', required: true },
      country: { type: 'string', required: true },
      department: { type: 'string', required: false },
      priority: { type: 'string', required: true, allowed_values: ['High', 'Medium', 'Low'] }
    }
  });

  // Create steps
  const step1 = await Step.create({
    workflow_id: workflow._id,
    name: 'Manager Approval',
    step_type: 'approval',
    order: 1,
    metadata: { assignee: 'manager@company.com' }
  });

  const step2 = await Step.create({
    workflow_id: workflow._id,
    name: 'Finance Notification',
    step_type: 'notification',
    order: 2,
    metadata: { channel: 'email', template: 'expense_approved' }
  });

  const step3 = await Step.create({
    workflow_id: workflow._id,
    name: 'CEO Approval',
    step_type: 'approval',
    order: 3,
    metadata: { assignee: 'ceo@company.com' }
  });

  const step4 = await Step.create({
    workflow_id: workflow._id,
    name: 'Task Completion',
    step_type: 'task',
    order: 4,
    metadata: { action: 'mark_complete' }
  });

  // Set start step
  workflow.start_step_id = step1._id;
  await workflow.save();

  // Create rules for Step 1 (Manager Approval)
  await Rule.create({
    step_id: step1._id,
    condition: "amount > 10000 && priority == 'High'",
    next_step_id: step3._id, // Go to CEO Approval for high-value, high-priority
    priority: 1
  });

  await Rule.create({
    step_id: step1._id,
    condition: "amount > 5000",
    next_step_id: step2._id, // Go to Finance Notification for medium-value
    priority: 2
  });

  await Rule.create({
    step_id: step1._id,
    condition: 'DEFAULT',
    next_step_id: step4._id, // Go to Task Completion for everything else
    priority: 3
  });

  // Rules for Step 2 (Finance Notification)
  await Rule.create({
    step_id: step2._id,
    condition: "amount > 10000",
    next_step_id: step3._id, // Go to CEO Approval
    priority: 1
  });

  await Rule.create({
    step_id: step2._id,
    condition: 'DEFAULT',
    next_step_id: step4._id, // Go to Task Completion
    priority: 2
  });

  // Rules for Step 3 (CEO Approval)
  await Rule.create({
    step_id: step3._id,
    condition: 'DEFAULT',
    next_step_id: step4._id, // Always go to Task Completion
    priority: 1
  });

  // Step 4 (Task Completion) – no rules, ends workflow
  await Rule.create({
    step_id: step4._id,
    condition: 'DEFAULT',
    next_step_id: null, // Ends workflow
    priority: 1
  });

  console.log('\nSeed complete!');
  console.log(`Workflow: ${workflow.name} (ID: ${workflow._id})`);
  console.log(`Steps: ${step1.name}, ${step2.name}, ${step3.name}, ${step4.name}`);
  console.log('\nSample execution inputs:');
  console.log('  Low amount:    { amount: 500, country: "US", priority: "Low" }');
  console.log('  Medium amount: { amount: 7000, country: "US", priority: "Medium" }');
  console.log('  High amount:   { amount: 15000, country: "US", priority: "High" }');

  await mongoose.disconnect();
}

seed().catch(err => {
  console.error(err);
  process.exit(1);
});
