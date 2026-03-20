import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  getWorkflow, updateWorkflow,
  createStep, updateStep, deleteStep,
  createRule, updateRule, deleteRule
} from '../api/api';

function WorkflowEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [workflow, setWorkflow] = useState(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  // Step modal
  const [showStepModal, setShowStepModal] = useState(false);
  const [editingStep, setEditingStep] = useState(null);
  const [stepForm, setStepForm] = useState({ name: '', step_type: 'task', metadata: '{}' });

  // Rule modal
  const [showRuleModal, setShowRuleModal] = useState(false);
  const [editingRule, setEditingRule] = useState(null);
  const [ruleStep, setRuleStep] = useState(null);
  const [ruleForm, setRuleForm] = useState({ condition: '', next_step_id: '', priority: 0 });

  // Schema editor
  const [schemaFields, setSchemaFields] = useState([]);
  const [workflowName, setWorkflowName] = useState('');

  // Drag and drop
  const dragItem = useRef(null);
  const dragOver = useRef(null);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  const fetchWorkflow = async () => {
    try {
      const { data } = await getWorkflow(id);
      setWorkflow(data);
      setWorkflowName(data.name);

      // Parse schema to fields array
      if (data.input_schema && typeof data.input_schema === 'object') {
        const fields = Object.entries(data.input_schema).map(([key, val]) => ({
          name: key,
          type: val.type || 'string',
          required: val.required || false,
          allowed_values: val.allowed_values ? val.allowed_values.join(', ') : ''
        }));
        setSchemaFields(fields);
      }
    } catch (err) {
      showToast('Failed to load workflow', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (id) fetchWorkflow();
    else setLoading(false);
  }, [id]);

  // ── Workflow save ──
  const handleSaveWorkflow = async () => {
    try {
      const input_schema = {};
      schemaFields.forEach(f => {
        if (f.name.trim()) {
          input_schema[f.name.trim()] = {
            type: f.type,
            required: f.required
          };
          if (f.allowed_values.trim()) {
            input_schema[f.name.trim()].allowed_values = f.allowed_values.split(',').map(v => v.trim());
          }
        }
      });

      const startStepId = workflow?.steps?.length > 0 ? workflow.steps[0]._id : null;

      await updateWorkflow(id, {
        name: workflowName,
        input_schema,
        start_step_id: startStepId
      });
      showToast('Workflow saved!');
      fetchWorkflow();
    } catch (err) {
      showToast('Failed to save', 'error');
    }
  };

  // ── Schema fields ──
  const addSchemaField = () => {
    setSchemaFields([...schemaFields, { name: '', type: 'string', required: false, allowed_values: '' }]);
  };

  const updateSchemaField = (idx, field, value) => {
    const updated = [...schemaFields];
    updated[idx][field] = value;
    setSchemaFields(updated);
  };

  const removeSchemaField = (idx) => {
    setSchemaFields(schemaFields.filter((_, i) => i !== idx));
  };

  // ── Steps ──
  const openAddStep = () => {
    setEditingStep(null);
    setStepForm({ name: '', step_type: 'task', metadata: '{}' });
    setShowStepModal(true);
  };

  const openEditStep = (step) => {
    setEditingStep(step);
    setStepForm({
      name: step.name,
      step_type: step.step_type,
      metadata: JSON.stringify(step.metadata || {}, null, 2)
    });
    setShowStepModal(true);
  };

  const handleSaveStep = async () => {
    try {
      let meta = {};
      try { meta = JSON.parse(stepForm.metadata); } catch (e) { /* ignore */ }

      if (editingStep) {
        await updateStep(editingStep._id, { ...stepForm, metadata: meta });
        showToast('Step updated');
      } else {
        const order = (workflow?.steps?.length || 0) + 1;
        await createStep({
          workflow_id: id,
          name: stepForm.name,
          step_type: stepForm.step_type,
          order,
          metadata: meta
        });
        showToast('Step created');
      }
      setShowStepModal(false);
      fetchWorkflow();
    } catch (err) {
      showToast('Failed to save step', 'error');
    }
  };

  const handleDeleteStep = async (stepId) => {
    if (!confirm('Delete this step and all its rules?')) return;
    try {
      await deleteStep(stepId);
      showToast('Step deleted');
      fetchWorkflow();
    } catch (err) {
      showToast('Failed to delete step', 'error');
    }
  };

  // ── Rules ──
  const openAddRule = (step) => {
    setRuleStep(step);
    setEditingRule(null);
    setRuleForm({ condition: '', next_step_id: '', priority: (step.rules?.length || 0) + 1 });
    setShowRuleModal(true);
  };

  const openEditRule = (step, rule) => {
    setRuleStep(step);
    setEditingRule(rule);
    setRuleForm({
      condition: rule.condition,
      next_step_id: rule.next_step_id || '',
      priority: rule.priority
    });
    setShowRuleModal(true);
  };

  const handleSaveRule = async () => {
    try {
      const payload = {
        condition: ruleForm.condition,
        next_step_id: ruleForm.next_step_id || null,
        priority: parseInt(ruleForm.priority) || 0
      };

      if (editingRule) {
        await updateRule(editingRule._id, payload);
        showToast('Rule updated');
      } else {
        await createRule({ step_id: ruleStep._id, ...payload });
        showToast('Rule created');
      }
      setShowRuleModal(false);
      fetchWorkflow();
    } catch (err) {
      showToast('Failed to save rule', 'error');
    }
  };

  const handleDeleteRule = async (ruleId) => {
    if (!confirm('Delete this rule?')) return;
    try {
      await deleteRule(ruleId);
      showToast('Rule deleted');
      fetchWorkflow();
    } catch (err) {
      showToast('Failed to delete rule', 'error');
    }
  };

  // ── Drag & Drop for rules ──
  const handleDragStart = (idx) => { dragItem.current = idx; };
  const handleDragEnter = (idx) => { dragOver.current = idx; };

  const handleDragEnd = async (step) => {
    const rules = [...(step.rules || [])];
    const draggedItem = rules[dragItem.current];
    rules.splice(dragItem.current, 1);
    rules.splice(dragOver.current, 0, draggedItem);
    dragItem.current = null;
    dragOver.current = null;

    // Update priorities
    try {
      for (let i = 0; i < rules.length; i++) {
        await updateRule(rules[i]._id, { priority: i + 1 });
      }
      fetchWorkflow();
    } catch (err) {
      showToast('Failed to reorder', 'error');
    }
  };

  const getStepName = (stepId) => {
    const step = workflow?.steps?.find(s => s._id === stepId);
    return step ? step.name : '(End Workflow)';
  };

  if (loading) return <div className="loading"><div className="spinner"></div> Loading...</div>;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>{id ? 'Edit Workflow' : 'New Workflow'}</h1>
          <p className="subtitle">Configure steps, rules, and input schema</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-secondary" onClick={() => navigate('/workflows')}>← Back</button>
          <button className="btn btn-primary" onClick={handleSaveWorkflow}>💾 Save Workflow</button>
        </div>
      </div>

      <div className="grid-2">
        {/* Left: Workflow Settings */}
        <div>
          <div className="card" style={{ marginBottom: 16 }}>
            <div className="card-header">
              <h3>Workflow Settings</h3>
              {workflow && <span className="badge badge-active">v{workflow.version}</span>}
            </div>
            <div className="form-group">
              <label>Name</label>
              <input
                type="text"
                value={workflowName}
                onChange={e => setWorkflowName(e.target.value)}
                placeholder="Workflow name"
              />
            </div>
          </div>

          {/* Input Schema */}
          <div className="card">
            <div className="card-header">
              <h3>Input Schema</h3>
              <button className="btn btn-secondary btn-sm" onClick={addSchemaField}>+ Add Field</button>
            </div>
            <div className="schema-fields">
              {schemaFields.map((f, idx) => (
                <div key={idx} className="schema-field">
                  <input
                    type="text"
                    placeholder="Field name"
                    value={f.name}
                    onChange={e => updateSchemaField(idx, 'name', e.target.value)}
                  />
                  <select value={f.type} onChange={e => updateSchemaField(idx, 'type', e.target.value)}>
                    <option value="string">String</option>
                    <option value="number">Number</option>
                    <option value="boolean">Boolean</option>
                  </select>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.78rem', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={f.required}
                      onChange={e => updateSchemaField(idx, 'required', e.target.checked)}
                    />
                    Req
                  </label>
                  <button className="btn btn-danger btn-sm" onClick={() => removeSchemaField(idx)}>×</button>
                </div>
              ))}
              {schemaFields.length === 0 && (
                <p style={{ color: 'var(--text-muted)', fontSize: '0.82rem', padding: '8px' }}>
                  No fields defined. Add fields to define the input schema.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Right: Steps & Rules */}
        <div>
          <div className="card">
            <div className="card-header">
              <h3>Steps & Rules</h3>
              <button className="btn btn-primary btn-sm" onClick={openAddStep}>+ Add Step</button>
            </div>

            <div className="step-list">
              {(!workflow?.steps || workflow.steps.length === 0) ? (
                <div className="empty-state" style={{ padding: '2rem' }}>
                  <p style={{ fontSize: '0.85rem' }}>No steps yet. Add your first step.</p>
                </div>
              ) : (
                workflow.steps.map((step, idx) => (
                  <div key={step._id} className="step-card">
                    <div className="step-card-header">
                      <div className="step-name">
                        <span className="step-order">{idx + 1}</span>
                        {step.name}
                        <span className={`badge badge-${step.step_type}`}>{step.step_type}</span>
                      </div>
                      <div className="step-actions">
                        <button className="btn btn-secondary btn-sm" onClick={() => openEditStep(step)}>✏️</button>
                        <button className="btn btn-danger btn-sm" onClick={() => handleDeleteStep(step._id)}>🗑</button>
                      </div>
                    </div>

                    {/* Rules */}
                    <div className="rule-list">
                      {(step.rules || []).map((rule, rIdx) => (
                        <div
                          key={rule._id}
                          className="rule-row"
                          draggable
                          onDragStart={() => handleDragStart(rIdx)}
                          onDragEnter={() => handleDragEnter(rIdx)}
                          onDragEnd={() => handleDragEnd(step)}
                          onDragOver={e => e.preventDefault()}
                        >
                          <span className="drag-handle">⠿</span>
                          <span className="rule-priority">P{rule.priority}</span>
                          <span className={`rule-condition ${rule.condition === 'DEFAULT' ? 'default' : ''}`}>
                            {rule.condition}
                          </span>
                          <span className="rule-arrow">→</span>
                          <span className="rule-next">{getStepName(rule.next_step_id)}</span>
                          <div style={{ marginLeft: 'auto', display: 'flex', gap: 4 }}>
                            <button className="btn btn-secondary btn-sm"
                              onClick={() => openEditRule(step, rule)}>✏️</button>
                            <button className="btn btn-danger btn-sm"
                              onClick={() => handleDeleteRule(rule._id)}>×</button>
                          </div>
                        </div>
                      ))}
                      <button className="btn btn-secondary btn-sm" style={{ alignSelf: 'flex-start' }}
                        onClick={() => openAddRule(step)}>
                        + Add Rule
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Step Modal */}
      {showStepModal && (
        <div className="modal-overlay" onClick={() => setShowStepModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h2>{editingStep ? 'Edit Step' : 'Add Step'}</h2>
            <div className="form-group">
              <label>Name</label>
              <input type="text" value={stepForm.name}
                onChange={e => setStepForm({ ...stepForm, name: e.target.value })}
                placeholder="Step name" autoFocus />
            </div>
            <div className="form-group">
              <label>Type</label>
              <select value={stepForm.step_type}
                onChange={e => setStepForm({ ...stepForm, step_type: e.target.value })}>
                <option value="task">Task</option>
                <option value="approval">Approval</option>
                <option value="notification">Notification</option>
              </select>
            </div>
            <div className="form-group">
              <label>Metadata (JSON)</label>
              <textarea value={stepForm.metadata}
                onChange={e => setStepForm({ ...stepForm, metadata: e.target.value })}
                placeholder='{"assignee": "user@example.com"}' />
            </div>
            <div className="modal-actions">
              <button className="btn btn-secondary" onClick={() => setShowStepModal(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleSaveStep}>
                {editingStep ? 'Update' : 'Create'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rule Modal */}
      {showRuleModal && (
        <div className="modal-overlay" onClick={() => setShowRuleModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h2>{editingRule ? 'Edit Rule' : 'Add Rule'}</h2>
            <div className="form-group">
              <label>Condition</label>
              <input type="text" value={ruleForm.condition}
                onChange={e => setRuleForm({ ...ruleForm, condition: e.target.value })}
                placeholder="amount > 100 && country == 'US'  or  DEFAULT" autoFocus />
              <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 4 }}>
                Operators: ==, !=, &lt;, &gt;, &lt;=, &gt;=, &amp;&amp;, || · Functions: contains(), startsWith(), endsWith() · Use DEFAULT for fallback
              </p>
            </div>
            <div className="form-group">
              <label>Next Step</label>
              <select value={ruleForm.next_step_id}
                onChange={e => setRuleForm({ ...ruleForm, next_step_id: e.target.value })}>
                <option value="">(End Workflow)</option>
                {workflow?.steps?.map(s => (
                  <option key={s._id} value={s._id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>Priority</label>
              <input type="number" value={ruleForm.priority}
                onChange={e => setRuleForm({ ...ruleForm, priority: e.target.value })}
                min="1" />
              <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 4 }}>
                Lower number = higher priority. First match wins.
              </p>
            </div>
            <div className="modal-actions">
              <button className="btn btn-secondary" onClick={() => setShowRuleModal(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleSaveRule}>
                {editingRule ? 'Update' : 'Create'}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && <div className={`toast toast-${toast.type}`}>{toast.message}</div>}
    </div>
  );
}

export default WorkflowEditor;
