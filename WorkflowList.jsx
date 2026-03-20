import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getWorkflows, deleteWorkflow, createWorkflow } from '../api/api';

function WorkflowList() {
  const [workflows, setWorkflows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [toast, setToast] = useState(null);
  const navigate = useNavigate();

  const fetchWorkflows = async () => {
    try {
      const { data } = await getWorkflows();
      setWorkflows(data);
    } catch (err) {
      showToast('Failed to load workflows', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchWorkflows(); }, []);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  const handleCreate = async () => {
    if (!newName.trim()) return;
    try {
      const { data } = await createWorkflow({ name: newName.trim() });
      setShowCreate(false);
      setNewName('');
      showToast('Workflow created!');
      navigate(`/workflows/${data._id}/edit`);
    } catch (err) {
      showToast('Failed to create workflow', 'error');
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this workflow and all its steps/rules?')) return;
    try {
      await deleteWorkflow(id);
      showToast('Workflow deleted');
      fetchWorkflows();
    } catch (err) {
      showToast('Failed to delete', 'error');
    }
  };

  if (loading) return <div className="loading"><div className="spinner"></div> Loading...</div>;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Workflows</h1>
          <p className="subtitle">{workflows.length} workflow{workflows.length !== 1 ? 's' : ''} configured</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
          + New Workflow
        </button>
      </div>

      {workflows.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">🔧</div>
          <h3>No workflows yet</h3>
          <p>Create your first workflow to get started</p>
          <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
            + Create Workflow
          </button>
        </div>
      ) : (
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Name</th>
                <th>Steps</th>
                <th>Version</th>
                <th>Status</th>
                <th>Created</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {workflows.map(wf => (
                <tr key={wf._id}>
                  <td className="id-cell" title={wf._id}>{wf._id.slice(-8)}</td>
                  <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{wf.name}</td>
                  <td>{wf.step_count || 0}</td>
                  <td>v{wf.version}</td>
                  <td>
                    <span className={`badge ${wf.is_active ? 'badge-active' : 'badge-inactive'}`}>
                      {wf.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    {new Date(wf.created_at).toLocaleDateString()}
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button className="btn btn-secondary btn-sm"
                        onClick={() => navigate(`/workflows/${wf._id}/edit`)}>
                        ✏️ Edit
                      </button>
                      <button className="btn btn-success btn-sm"
                        onClick={() => navigate(`/workflows/${wf._id}/execute`)}>
                        ▶ Execute
                      </button>
                      <button className="btn btn-danger btn-sm"
                        onClick={() => handleDelete(wf._id)}>
                        🗑
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create modal */}
      {showCreate && (
        <div className="modal-overlay" onClick={() => setShowCreate(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h2>Create Workflow</h2>
            <div className="form-group">
              <label>Workflow Name</label>
              <input
                type="text"
                placeholder="e.g., Expense Approval"
                value={newName}
                onChange={e => setNewName(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleCreate()}
                autoFocus
              />
            </div>
            <div className="modal-actions">
              <button className="btn btn-secondary" onClick={() => setShowCreate(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleCreate}>Create</button>
            </div>
          </div>
        </div>
      )}

      {toast && <div className={`toast toast-${toast.type}`}>{toast.message}</div>}
    </div>
  );
}

export default WorkflowList;
