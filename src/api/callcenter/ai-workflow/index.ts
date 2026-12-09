import request from '@/utils/request';
import type { AxiosPromise } from 'axios';
import type {
  AiAgentWorkflowBindingForm,
  AiAgentWorkflowBindingVO,
  AiWorkflowBusinessServiceOptionVO,
  AiWorkflowForm,
  AiWorkflowMediaOptionVO,
  AiWorkflowTestExecutionVO,
  AiWorkflowTestStartForm,
  AiWorkflowValidationVO,
  AiWorkflowVersionVO,
  AiWorkflowVO,
  Id
} from './types';

const root = '/api/v1/ai-workflows';

export const listAiWorkflows = (): AxiosPromise<AiWorkflowVO[]> => request({ url: root, method: 'get' });
export const listAiWorkflowBusinessServiceOptions = (): AxiosPromise<AiWorkflowBusinessServiceOptionVO[]> =>
  request({ url: `${root}/business-service-options`, method: 'get' });
export const listAiWorkflowMediaOptions = (): AxiosPromise<AiWorkflowMediaOptionVO[]> => request({ url: `${root}/media-options`, method: 'get' });
export const getAiWorkflow = (id: Id): AxiosPromise<AiWorkflowVO> => request({ url: `${root}/${id}`, method: 'get' });
export const createAiWorkflow = (data: AiWorkflowForm): AxiosPromise<Id> => request({ url: root, method: 'post', data });
export const updateAiWorkflow = (id: Id, data: AiWorkflowForm) => request({ url: `${root}/${id}`, method: 'put', data });
export const deleteAiWorkflow = (id: Id) => request({ url: `${root}/${id}`, method: 'delete' });
export const setAiWorkflowEnabled = (id: Id, enabled: boolean) => request({ url: `${root}/${id}/${enabled ? 'enable' : 'disable'}`, method: 'put' });
export const listAiWorkflowVersions = (id: Id): AxiosPromise<AiWorkflowVersionVO[]> => request({ url: `${root}/${id}/versions`, method: 'get' });
export const restoreAiWorkflowDraft = (id: Id, versionNo: number, data: { expectedDraftId?: Id; expectedDraftHash?: string }): AxiosPromise<Id> =>
  request({ url: `${root}/${id}/versions/${versionNo}/restore-draft`, method: 'post', data });
export const listAiWorkflowBindings = (id: Id): AxiosPromise<AiAgentWorkflowBindingVO[]> =>
  request({ url: `${root}/${id}/bindings`, method: 'get' });
export const rollbackAiWorkflow = (
  id: Id,
  versionNo: number,
  bindings: Pick<AiAgentWorkflowBindingVO, 'id' | 'workflowVersionId'>[]
): AxiosPromise<AiWorkflowVersionVO> => request({ url: `${root}/${id}/versions/${versionNo}/rollback`, method: 'post', data: { bindings } });
export const getAiWorkflowDraft = (id: Id): AxiosPromise<AiWorkflowVersionVO> => request({ url: `${root}/${id}/draft`, method: 'get' });
export const saveAiWorkflowDraft = (id: Id, data: { versionName?: string; definitionJson: string }): AxiosPromise<Id> =>
  request({ url: `${root}/${id}/draft`, method: 'put', data });
export const validateAiWorkflowDraft = (id: Id): AxiosPromise<AiWorkflowValidationVO> => request({ url: `${root}/${id}/validate`, method: 'post' });
export const publishAiWorkflow = (id: Id): AxiosPromise<AiWorkflowVersionVO> => request({ url: `${root}/${id}/publish`, method: 'post' });
export const listAiAgentWorkflowBindings = (agentId: Id): AxiosPromise<AiAgentWorkflowBindingVO[]> =>
  request({ url: `${root}/agents/${agentId}/bindings`, method: 'get' });
export const saveAiAgentWorkflowBinding = (agentId: Id, data: AiAgentWorkflowBindingForm) =>
  request({ url: `${root}/agents/${agentId}/bindings`, method: 'put', data });
export const deleteAiAgentWorkflowBinding = (agentId: Id, sceneType: string) =>
  request({ url: `${root}/agents/${agentId}/bindings/${sceneType}`, method: 'delete' });
export const startAiWorkflowTest = (id: Id, data: AiWorkflowTestStartForm): AxiosPromise<AiWorkflowTestExecutionVO> =>
  request({ url: `${root}/${id}/test-executions`, method: 'post', data });
export const sendAiWorkflowTestInput = (
  executionId: string,
  data: { inputId: string; text?: string; signal?: string; waitingToken?: string }
): AxiosPromise<AiWorkflowTestExecutionVO> => request({ url: `${root}/test-executions/${executionId}/inputs`, method: 'post', data });
export const getAiWorkflowTestExecution = (executionId: string): AxiosPromise<AiWorkflowTestExecutionVO> =>
  request({ url: `${root}/test-executions/${executionId}`, method: 'get' });
export type AiBusinessCapabilityForm = {
  workflowVersionId: Id;
  capabilityName: string;
  triggerGuidance: string;
  inputGuidance?: string;
  fallbackAction: 'RETURN_TO_DIALOGUE' | 'HANDOFF_REQUIRED';
  enabled: boolean;
};
export type AiBusinessCapabilityVO = AiBusinessCapabilityForm & { id: Id; workflowId: Id; workflowVersionNo?: number; workflowName?: string };
const capabilitiesUrl = (agentId: Id) => `/api/v1/ai/agents/${agentId}/business-capabilities`;
export const listAiBusinessCapabilities = (agentId: Id): AxiosPromise<AiBusinessCapabilityVO[]> =>
  request({ url: capabilitiesUrl(agentId), method: 'get' });
export const saveAiBusinessCapability = (agentId: Id, data: AiBusinessCapabilityForm, id?: Id): AxiosPromise<AiBusinessCapabilityVO> =>
  request({ url: id == null ? capabilitiesUrl(agentId) : `${capabilitiesUrl(agentId)}/${id}`, method: id == null ? 'post' : 'put', data });
export const deleteAiBusinessCapability = (agentId: Id, id: Id) =>
  request({ url: `${capabilitiesUrl(agentId)}/${id}`, method: 'delete' });

type BusinessPreviewInput = {
  message: string;
  inputId: string;
  executionId?: string;
  waitingToken?: string;
  history?: Array<{ input: string; reply: string }>;
};
type BusinessPreviewResult = {
  action: string;
  reply: string;
  replySource?: string;
  capabilityName?: string;
  passedFields?: Record<string, string> | null;
  execution?: AiWorkflowTestExecutionVO;
};
export const previewAiAgentSubflow = (
  agentId: Id,
  data: BusinessPreviewInput & { workflowId: Id; capabilityName: string; triggerGuidance: string }
): AxiosPromise<BusinessPreviewResult> =>
  request({ url: `/api/v1/ai/agents/${agentId}/business-subflow-preview`, method: 'post', data, timeout: 60000 });
export const previewBoundAiAgentSubflow = (agentId: Id, data: BusinessPreviewInput): AxiosPromise<BusinessPreviewResult> =>
  request({ url: `/api/v1/ai/agents/${agentId}/business-capability/preview`, method: 'post', data, timeout: 60000 });
export const terminateAiWorkflowTest = (executionId: string) => request({ url: `${root}/test-executions/${executionId}`, method: 'delete' });
