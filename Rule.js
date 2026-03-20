const mongoose = require('mongoose');

const ruleSchema = new mongoose.Schema({
  step_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Step',
    required: [true, 'Step ID is required']
  },
  condition: {
    type: String,
    required: [true, 'Condition is required'],
    trim: true
  },
  next_step_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Step',
    default: null
  },
  priority: {
    type: Number,
    default: 0
  }
}, {
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
});

ruleSchema.index({ step_id: 1, priority: 1 });

module.exports = mongoose.model('Rule', ruleSchema);
