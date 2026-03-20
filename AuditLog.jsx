import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getExecutions, getExecution } from '../api/api';

function AuditLog() {
  const [executions, setExecutions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedExecution, setSelectedExecution] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [toast, setToast] = useState(null);
  const navigate = useNavigate();

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => {
    const fetchExecutions = async () => {
      try {
        const { data } = await getExecutions();
        setExecutions(data);
      } catch (err) {
        showToast('Failed to load executions', 'error');
      } finally {
        setLoading(false);
      }
    };
    fetchExecutions();
  }, []);

  const viewDetails = async (execId) => {
    setDetailLoading(true);
    try {
      const { data } = await getExecution(execId);
      setSelectedExecution(data);
    } catch (err) {
      showToast('Failed to load execution details', 'error');
    } finally {
      setDetailLoading(false);
    }
  };

  // Stats
  const totalExec = executions.length;
  const completed = executions.filter(e => e.status === 'completed').length;
  const failed = executions.filter(e => e.status === 'failed').length;
  const running = executions.filter(e => e.status === 'running').length;

  if (loading) return <div className="loading"><div className="spinner"></div> Loading...</div>;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Audit Log</h1>
          <p className="subtitle">Execution history and compliance tracking</p>
        </div>
      </div>

      {/* Stats */}
      <div className="stat-cards">
        <div className="stat-card">
          <div className="stat-value">{totalExec}</div>
          <div className="stat-label">Total Executions</div>
        </div>
        <div className="stat-card">
          <div className="stat-value" style={{ background: 'linear-gradient(135deg, var(--success), #4ade80)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
            {completed}
          </div>
          <div className="stat-label">Completed</div>
        </div>
        <div className="stat-card">
          <div className="stat-value" style={{ background: 'linear-gradient(135deg, var(--danger), #f87171)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
            {failed}
          </div>
          <div className="stat-label">Failed</div>
        </div>
        <div className="stat-card">
          <div className="stat-value" style={{ background: 'linear-gradient(135deg, var(--info), #60a5fa)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
            {running}
          </div>
          <div className="stat-label">Running</div>
        </div>
      </div>

      <div className="grid-2" style={{ gridTemplateColumns: '1fr 1fr' }}>
        {/* Left: Execution List */}
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Workflow</th>
                <th>Status</th>
                <th>Duration</th>
                <th>Started</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {executions.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
                    No executions yet
                  </td>
                </tr>
              ) : (
                executions.map(exec => (
                  <tr key={exec._id}
                    style={{
                      cursor: 'pointer',
                      background: selectedExecution?._id === exec._id ? 'var(--bg-card-hover)' : undefined
                    }}
                    onClick={() => viewDetails(exec._id)}>
                    <td className="id-cell" title={exec._id}>{exec._id.slice(-8)}</td>
                    <td style={{ fontWeight: 500, color: 'var(--text-primary)' }}>
                      {exec.workflow_name || '—'}
                    </td>
                    <td>
                      <span className={`badge badge-${exec.status}`}>{exec.status}</span>
                    </td>
                    <td>{exec.duration_ms != null ? `${exec.duration_ms}ms` : '—'}</td>
                    <td style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {new Date(exec.started_at).toLocaleString()}
                    </td>
                    <td>
                      <button className="btn btn-secondary btn-sm"
                        onClick={e => { e.stopPropagation(); viewDetails(exec._id); }}>
                        View
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Right: Execution Detail */}
        <div>
          {detailLoading ? (
            <div className="card"><div className="loading"><div className="spinner"></div></div></div>
          ) : selectedExecution ? (
            <div className="card">
              <div className="card-header">
                <h3>Execution Detail</h3>
                <span className={`badge badge-${selectedExecution.status}`}>{selectedExecution.status}</span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 16, fontSize: '0.82rem' }}>
                <div><strong style={{ color: 'var(--text-muted)' }}>Workflow:</strong> {selectedExecution.workflow_name}</div>
                <div><strong style={{ color: 'var(--text-muted)' }}>Version:</strong> v{selectedExecution.workflow_version}</div>
                <div><strong style={{ color: 'var(--text-muted)' }}>Duration:</strong> {selectedExecution.duration_ms}ms</div>
                <div><strong style={{ color: 'var(--text-muted)' }}>Steps:</strong> {selectedExecution.step_logs?.length || 0}</div>
              </div>

              {selectedExecution.input_data && Object.keys(selectedExecution.input_data).length > 0 && (
                <div style={{ marginBottom: 16 }}>
                  <h4 style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.3px' }}>
                    Input Data
                  </h4>
                  <div style={{
                    background: 'var(--bg-primary)',
                    borderRadius: 8,
                    padding: '10px 14px',
                    fontFamily: 'monospace',
                    fontSize: '0.78rem',
                    color: 'var(--text-secondary)',
                    overflowX: 'auto'
                  }}>
                    {JSON.stringify(selectedExecution.input_data, null, 2)}
                  </div>
                </div>
              )}

              <h4 style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: 12, textTransform: 'uppercase', letterSpacing: '0.3px' }}>
                Step Logs
              </h4>

              <div className="execution-progress">
                {selectedExecution.step_logs?.map((log, idx) => (
                  <div key={idx} className="execution-step">
                    <div className={`step-indicator ${log.status}`}>
                      {log.status === 'completed' ? '✓' : log.status === 'failed' ? '✗' : '⏳'}
                    </div>
                    <div className="step-details">
                      <h4>{log.step_name}</h4>
                      <div className="step-meta">
                        {log.step_type && <span className={`badge badge-${log.step_type}`}>{log.step_type}</span>}
                        <span>{log.duration_ms}ms</span>
                      </div>
                      {log.error && (
                        <div className="rule-info" style={{ borderLeft: '3px solid var(--danger)', marginTop: 6 }}>
                          <div style={{ color: 'var(--danger)', fontSize: '0.78rem' }}>{log.error}</div>
                        </div>
                      )}
                      {log.selected_rule && (
                        <div className="rule-info" style={{ marginTop: 6 }}>
                          <div className="rule-label">Matched Rule</div>
                          <code style={{ fontSize: '0.74rem', color: 'var(--success)' }}>
                            {log.selected_rule.condition}
                          </code>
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
                <div className="empty-icon">📋</div>
                <h3>Select an execution</h3>
                <p>Click on any execution to view detailed step logs</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {toast && <div className={`toast toast-${toast.type}`}>{toast.message}</div>}
    </div>
  );
}

export default AuditLog;
