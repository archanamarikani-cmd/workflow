import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { getWorkflow, executeWorkflow, getExecution } from '../api/api';

function WorkflowExecute() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [workflow, setWorkflow] = useState(null);
  const [loading, setLoading] = useState(true);
  const [inputData, setInputData] = useState({});
  const [executing, setExecuting] = useState(false);
  const [execution, setExecution] = useState(null);
  const [toast, setToast] = useState(null);
  const pollRef = useRef(null);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => {
    const fetchWorkflow = async () => {
      try {
        const { data } = await getWorkflow(id);
        setWorkflow(data);
        // Initialize input data from schema
        const initial = {};
        if (data.input_schema) {
          Object.entries(data.input_schema).forEach(([key, schema]) => {
            if (schema.type === 'number') initial[key] = '';
            else if (schema.type === 'boolean') initial[key] = false;
            else initial[key] = '';
          });
        }
        setInputData(initial);
      } catch (err) {
        showToast('Failed to load workflow', 'error');
      } finally {
        setLoading(false);
      }
    };
    fetchWorkflow();
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [id]);

  const handleInputChange = (key, value, type) => {
    if (type === 'number') {
      setInputData({ ...inputData, [key]: value === '' ? '' : parseFloat(value) });
    } else if (type === 'boolean') {
      setInputData({ ...inputData, [key]: value === 'true' });
    } else {
      setInputData({ ...inputData, [key]: value });
    }
  };

  const handleExecute = async () => {
    setExecuting(true);
    setExecution(null);
    try {
      // Convert empty strings to appropriate defaults for required fields
      const cleanData = { ...inputData };
      if (workflow.input_schema) {
        Object.entries(workflow.input_schema).forEach(([key, schema]) => {
          if (schema.type === 'number' && typeof cleanData[key] === 'string') {
            cleanData[key] = parseFloat(cleanData[key]) || 0;
          }
        });
      }

      const { data } = await executeWorkflow(id, cleanData);
      setExecution(data);

      // Poll for updates
      pollRef.current = setInterval(async () => {
        try {
          const { data: updated } = await getExecution(data._id);
          setExecution(updated);
          if (updated.status !== 'running') {
            clearInterval(pollRef.current);
            pollRef.current = null;
          }
        } catch (err) {
          clearInterval(pollRef.current);
          pollRef.current = null;
        }
      }, 500);

    } catch (err) {
      showToast(err.response?.data?.error || 'Execution failed', 'error');
    } finally {
      setExecuting(false);
    }
  };

  if (loading) return <div className="loading"><div className="spinner"></div> Loading...</div>;
  if (!workflow) return <div className="empty-state"><h3>Workflow not found</h3></div>;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Execute: {workflow.name}</h1>
          <p className="subtitle">Version {workflow.version} · {workflow.steps?.length || 0} steps</p>
        </div>
        <button className="btn btn-secondary" onClick={() => navigate('/workflows')}>← Back</button>
      </div>

      <div className="grid-2">
        {/* Left: Input Form */}
        <div>
          <div className="card">
            <div className="card-header">
              <h3>Input Data</h3>
            </div>
            {workflow.input_schema && Object.keys(workflow.input_schema).length > 0 ? (
              Object.entries(workflow.input_schema).map(([key, schema]) => (
                <div className="form-group" key={key}>
                  <label>
                    {key}
                    {schema.required && <span style={{ color: 'var(--danger)', marginLeft: 4 }}>*</span>}
                    <span style={{ fontWeight: 400, textTransform: 'none', marginLeft: 6, opacity: 0.6 }}>
                      ({schema.type})
                    </span>
                  </label>
                  {schema.allowed_values ? (
                    <select value={inputData[key] || ''}
                      onChange={e => handleInputChange(key, e.target.value, schema.type)}>
                      <option value="">Select...</option>
                      {schema.allowed_values.map(v => (
                        <option key={v} value={v}>{v}</option>
                      ))}
                    </select>
                  ) : schema.type === 'boolean' ? (
                    <select value={String(inputData[key] || false)}
                      onChange={e => handleInputChange(key, e.target.value, 'boolean')}>
                      <option value="true">True</option>
                      <option value="false">False</option>
                    </select>
                  ) : (
                    <input
                      type={schema.type === 'number' ? 'number' : 'text'}
                      value={inputData[key] || ''}
                      onChange={e => handleInputChange(key, e.target.value, schema.type)}
                      placeholder={`Enter ${key}`}
                    />
                  )}
                </div>
              ))
            ) : (
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                No input schema defined. Workflow will execute with no input.
              </p>
            )}

            <button
              className="btn btn-primary"
              onClick={handleExecute}
              disabled={executing}
              style={{ width: '100%', marginTop: 8, justifyContent: 'center' }}
            >
              {executing ? '⏳ Executing...' : '▶ Execute Workflow'}
            </button>
          </div>
        </div>

        {/* Right: Execution Result */}
        <div>
          {execution ? (
            <div className="card">
              <div className="card-header">
                <h3>Execution Result</h3>
                <span className={`badge badge-${execution.status}`}>{execution.status}</span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 16 }}>
                <div className="stat-card">
                  <div className="stat-label">Execution ID</div>
                  <div style={{ fontSize: '0.78rem', fontFamily: 'monospace', color: 'var(--text-muted)' }}>
                    {execution._id.slice(-12)}
                  </div>
                </div>
                <div className="stat-card">
                  <div className="stat-label">Duration</div>
                  <div style={{ fontSize: '1.2rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                    {execution.duration_ms != null ? `${execution.duration_ms}ms` : '—'}
                  </div>
                </div>
              </div>

              <h4 style={{ fontSize: '0.85rem', fontWeight: 600, marginBottom: 12, color: 'var(--text-secondary)' }}>
                Step Execution Log
              </h4>

              <div className="execution-progress">
                {execution.step_logs.map((log, idx) => (
                  <div key={idx} className="execution-step">
                    <div className={`step-indicator ${log.status}`}>
                      {log.status === 'completed' ? '✓' : log.status === 'failed' ? '✗' : '⏳'}
                    </div>
                    <div className="step-details">
                      <h4>{log.step_name}</h4>
                      <div className="step-meta">
                        {log.step_type && <span className={`badge badge-${log.step_type}`}>{log.step_type}</span>}
                        <span>{log.duration_ms}ms</span>
                        <span className={`badge badge-${log.status}`}>{log.status}</span>
                      </div>

                      {log.error && (
                        <div className="rule-info" style={{ borderLeft: '3px solid var(--danger)', marginTop: 8 }}>
                          <div className="rule-label" style={{ color: 'var(--danger)' }}>Error</div>
                          <div style={{ color: 'var(--danger)', fontSize: '0.8rem' }}>{log.error}</div>
                        </div>
                      )}

                      {log.evaluated_rules?.length > 0 && (
                        <div className="rule-info" style={{ marginTop: 8 }}>
                          <div className="rule-label">Evaluated Rules</div>
                          {log.evaluated_rules.map((er, erIdx) => (
                            <div key={erIdx} style={{
                              display: 'flex', gap: 8, alignItems: 'center',
                              fontSize: '0.78rem', padding: '2px 0'
                            }}>
                              <span style={{
                                color: er.result ? 'var(--success)' : 'var(--danger)',
                                fontWeight: 600, minWidth: 32
                              }}>
                                {er.result ? 'TRUE' : 'FALSE'}
                              </span>
                              <code style={{
                                color: 'var(--text-secondary)',
                                background: 'var(--bg-card)',
                                padding: '1px 6px',
                                borderRadius: 3,
                                fontSize: '0.74rem'
                              }}>
                                {er.condition}
                              </code>
                            </div>
                          ))}
                        </div>
                      )}

                      {log.selected_rule && (
                        <div className="rule-info" style={{ marginTop: 6 }}>
                          <div className="rule-label">Selected Rule</div>
                          <div style={{ fontSize: '0.8rem' }}>
                            <code style={{ color: 'var(--success)' }}>{log.selected_rule.condition}</code>
                            <span style={{ color: 'var(--text-muted)', margin: '0 6px' }}>→</span>
                            <span style={{ color: 'var(--info)' }}>
                              {log.selected_rule.next_step_id
                                ? workflow.steps?.find(s => s._id === log.selected_rule.next_step_id)?.name || 'Next'
                                : '(End Workflow)'}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="card">
              <div className="empty-state" style={{ padding: '3rem 1rem' }}>
                <div className="empty-icon">🚀</div>
                <h3>Ready to Execute</h3>
                <p>Fill in the input data and click Execute to run this workflow</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {toast && <div className={`toast toast-${toast.type}`}>{toast.message}</div>}
    </div>
  );
}

export default WorkflowExecute;
