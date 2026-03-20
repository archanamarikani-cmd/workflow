const mongoose = require('mongoose');

const stepLogSchema = new mongoose.Schema({
  step_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Step' },
  step_name: String,
  step_type: String,
  status: {
    type: String,
    enum: ['completed', 'failed', 'skipped', 'pending'],
    default: 'pending'
  },
  evaluated_rules: [{
    rule_id: mongoose.Schema.Types.ObjectId,
    condition: String,
    result: Boolean
  }],
  selected_rule: {
    rule_id: mongoose.Schema.Types.ObjectId,
    condition: String,
    next_step_id: mongoose.Schema.Types.ObjectId
  },
  error: String,
  started_at: Date,
  completed_at: Date,
  duration_ms: Number
}, { _id: false });

const executionSchema = new mongoose.Schema({
  workflow_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Workflow',
    required: [true, 'Workflow ID is required']
  },
  workflow_name: String,
  workflow_version: Number,
  status: {
    type: String,
    enum: ['running', 'completed', 'failed', 'cancelled'],
    default: 'running'
  },
  input_data: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  step_logs: [stepLogSchema],
  started_at: {
    type: Date,
    default: Date.now
  },
  completed_at: Date,
  duration_ms: Number
}, {
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
});

executionSchema.index({ workflow_id: 1 });
executionSchema.index({ status: 1 });

module.exports = mongoose.model('Execution', executionSchema);
