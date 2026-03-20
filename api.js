import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' }
});

// ── Workflows ──
export const getWorkflows = () => api.get('/workflows');
export const getWorkflow = (id) => api.get(`/workflows/${id}`);
export const createWorkflow = (data) => api.post('/workflows', data);
export const updateWorkflow = (id, data) => api.put(`/workflows/${id}`, data);
export const deleteWorkflow = (id) => api.delete(`/workflows/${id}`);

// ── Steps ──
export const getStepsByWorkflow = (workflowId) => api.get(`/steps/workflow/${workflowId}`);
export const createStep = (data) => api.post('/steps', data);
export const updateStep = (id, data) => api.put(`/steps/${id}`, data);
export const deleteStep = (id) => api.delete(`/steps/${id}`);

// ── Rules ──
export const getRulesByStep = (stepId) => api.get(`/rules/step/${stepId}`);
export const createRule = (data) => api.post('/rules', data);
export const updateRule = (id, data) => api.put(`/rules/${id}`, data);
export const deleteRule = (id) => api.delete(`/rules/${id}`);
export const reorderRules = (data) => api.put('/rules/reorder/bulk', data);

// ── Executions ──
export const executeWorkflow = (workflowId, inputData) =>
  api.post(`/executions/execute/${workflowId}`, { input_data: inputData });
export const getExecution = (id) => api.get(`/executions/${id}`);
export const getExecutions = () => api.get('/executions');
export const cancelExecution = (id) => api.post(`/executions/${id}/cancel`);
export const retryExecution = (id) => api.post(`/executions/${id}/retry`);

export default api;
