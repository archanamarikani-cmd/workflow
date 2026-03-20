const mongoose = require('mongoose');

const stepSchema = new mongoose.Schema({
  workflow_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Workflow',
    required: [true, 'Workflow ID is required']
  },
  name: {
    type: String,
    required: [true, 'Step name is required'],
    trim: true
  },
  step_type: {
    type: String,
    enum: ['task', 'approval', 'notification'],
    required: [true, 'Step type is required']
  },
  order: {
    type: Number,
    default: 0
  },
  metadata: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  }
}, {
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
});

stepSchema.index({ workflow_id: 1, order: 1 });

module.exports = mongoose.model('Step', stepSchema);
