export type Id = string | number;
export interface PageQuery {
  pageNum: number;
  pageSize: number;
}

export interface AiModelProviderVO {
  id: Id;
  providerCode: string;
  providerName: string;
  providerType: string;
  baseUrl: string;
  apiKeyConfigured: boolean;
  organizationId?: string;
  connectTimeoutSeconds: number;
  readTimeoutSeconds: number;
  extraConfigJson?: string;
  enabled: boolean;
  version?: number;
}
export interface AiModelProviderForm extends Omit<AiModelProviderVO, 'id' | 'apiKeyConfigured'> {
  id?: Id;
  apiKey?: string;
}
export interface AiModelVO {
  id: Id;
  providerId: Id;
  providerName?: string;
  modelCode: string;
  modelName: string;
  capability: 'CHAT' | 'EMBEDDING';
  vectorDimension?: number;
  maxBatchSize?: number;
  maxInputTokens?: number;
  defaultModel: boolean;
  requestOptionsJson?: string;
  enabled: boolean;
  version?: number;
}
export interface AiModelForm extends Omit<AiModelVO, 'id' | 'providerName' | 'vectorDimension'> {
  id?: Id;
  vectorDimension?: number;
}

export interface KnowledgeBaseVO {
  id: Id;
  knowledgeCode: string;
  knowledgeName: string;
  description?: string;
  embeddingModelId: Id;
  embeddingModelName?: string;
  collectionName?: string;
  chunkSize: number;
  chunkOverlap: number;
  defaultTopK: number;
  scoreThreshold: number;
  status: string;
  documentCount: number;
  faqCount: number;
  chunkCount: number;
  failureReason?: string;
  enabled: boolean;
  version?: number;
}
export interface KnowledgeBaseForm {
  id?: Id;
  knowledgeCode: string;
  knowledgeName: string;
  description?: string;
  embeddingModelId?: Id;
  chunkSize: number;
  chunkOverlap: number;
  defaultTopK: number;
  scoreThreshold: number;
  enabled: boolean;
}
export interface KnowledgeDocumentVO {
  id: Id;
  knowledgeBaseId: Id;
  documentName: string;
  documentType: string;
  currentVersionId?: Id;
  versionNo?: number;
  status: string;
  parseStatus?: string;
  indexStatus?: string;
  chunkCount?: number;
  failureReason?: string;
  enabled: boolean;
  createTime?: string;
}
export interface KnowledgeChunkVO {
  id: Id;
  chunkIndex: number;
  titlePath?: string;
  pageNumber?: number;
  sheetName?: string;
  rowStart?: number;
  rowEnd?: number;
  textContent: string;
  indexState: string;
}
export interface KnowledgeFaqVO {
  id: Id;
  knowledgeBaseId: Id;
  faqCode: string;
  faqName: string;
  currentVersionId?: Id;
  versionNo?: number;
  standardQuestion?: string;
  standardAnswer?: string;
  aliases?: string[];
  status: string;
  indexStatus?: string;
  answerMode: string;
  failureReason?: string;
  enabled: boolean;
  version?: number;
}
export interface KnowledgeFaqForm {
  id?: Id;
  faqCode: string;
  faqName: string;
  standardQuestion: string;
  standardAnswer: string;
  aliases: string[];
  answerMode: 'DIRECT' | 'CONTEXT';
  enabled: boolean;
}
export interface KnowledgeTaskVO {
  id: Id;
  taskType: string;
  knowledgeBaseId: Id;
  documentId?: Id;
  faqId?: Id;
  status: string;
  retryCount: number;
  progressTotal: number;
  progressCompleted: number;
  failureReason?: string;
  nextRetryAt?: string;
  startedAt?: string;
  finishedAt?: string;
}
export interface KnowledgeSearchHitVO {
  sourceType: string;
  score: number;
  title: string;
  content: string;
  location?: string;
  metadata?: Record<string, unknown>;
}
export interface FaqCandidateBatchVO {
  id: Id;
  knowledgeBaseId: Id;
  sourceType: 'EXCEL' | 'AI_DOCUMENT';
  documentId?: Id;
  chatModelId?: Id;
  sourceFileName?: string;
  status: string;
  totalCount: number;
  validCount: number;
  invalidCount: number;
  confirmedCount: number;
  failureReason?: string;
  createTime?: string;
  finishedAt?: string;
}
export interface FaqCandidateVO {
  id: Id;
  batchId: Id;
  rowNumber: number;
  faqCode: string;
  faqName: string;
  standardQuestion: string;
  standardAnswer: string;
  aliases: string[];
  answerMode: 'DIRECT' | 'CONTEXT';
  sourceLocation?: string;
  sourceText?: string;
  confidence?: number;
  status: string;
  errorMessage?: string;
  faqId?: Id;
  version?: number;
}
export interface FaqCandidateForm {
  faqCode: string;
  faqName: string;
  standardQuestion: string;
  standardAnswer: string;
  aliases: string[];
  answerMode: 'DIRECT' | 'CONTEXT';
  version?: number;
}

export interface GuidedCallPolicy {
  protect: boolean;
  maxQuestions: number;
  handoffOnLimit: boolean;
  autoEnd: boolean;
  consultation: 'ASK' | 'DIRECT' | 'SMART' | 'OFF';
  query: GuidedCallPolicy['consultation'];
  ticket: GuidedCallPolicy['consultation'];
  waitSeconds: number;
  retries: number;
  interruptible: boolean;
  question: string;
  farewell: string;
  mediaId?: string;
  guidance?: string;
}

export interface AiAgentVO {
  id: Id;
  agentCode: string;
  agentName: string;
  description?: string;
  chatModelId: Id;
  chatModelName?: string;
  ticketAnalysisModelId?: Id;
  ticketAnalysisModelName?: string;
  ticketAnalysisMaxTokens?: number;
  ticketAnalysisFallback?: boolean;
  systemPrompt?: string;
  welcomeMessage?: string;
  retrievalMode: string;
  retrievalFailurePolicy: 'STRICT' | 'FALLBACK_MODEL';
  faqLearningEnabled: boolean;
  faqLearningKnowledgeBaseId?: Id;
  topK: number;
  scoreThreshold: number;
  faqScoreThreshold: number;
  temperature: number;
  maxOutputTokens: number;
  historyMessageLimit: number;
  systemAssistant: boolean;
  enabled: boolean;
  version?: number;
  voiceTransport?: 'HTTP' | 'WS';
  voiceTransportWsUrl?: string;
  guidedServiceEnabled?: boolean;
  guidedHandoffQueueCode?: string;
  guidedFaultHandoffTimeoutSeconds?: number;
  guidedCallPolicy?: GuidedCallPolicy;
  guidedHandoffMediaId?: Id;
  guidedHandoffPhrases?: string;
  guidedHandoffGuidance?: string;
  guidedBusinessPrompt?: string;
  guidedConfirmationPhrases?: string;
  guidedTicketCreationMode?: 'DRAFT_REVIEW' | 'AUTO_SIMPLE' | 'AUTO_FORMAL_SIMPLE';
  guidedConsultationAutoCreate?: boolean;
  guidedConsultationTemplateId?: Id;
  guidedSystemInstructions?: string;
  guidedDefaultBusinessPrompt?: string;
  bargeInEnabled: boolean;
  openingBargeInEnabled: boolean;
  bargeInMode: 'SENSITIVE' | 'STANDARD' | 'NOISY';
  bargeInGraceMs: number;
  bargeInStrategy: 'INTERRUPT' | 'CONTROL_RESUME';
  bargeInControlText?: string;
  bargeInControlMaxCount: number;
  bargeInControlCooldownMs: number;
  knowledgeBaseIds: Id[];
  knowledgeBaseNames: string[];
}
export interface AiAgentForm extends Omit<AiAgentVO, 'id' | 'chatModelName' | 'ticketAnalysisModelName' | 'knowledgeBaseNames'> {
  id?: Id;
}
export interface AiTicketPolicyVO {
  id?: Id;
  aiAgentId: Id;
  enabled: boolean;
  creationMode: 'DRAFT_REVIEW' | 'AUTO_CREATE';
  ticketTemplateId?: Id;
  triggerTypes: string[];
  includeIntents: string[];
  excludeIntents: string[];
  confidenceThreshold: number;
  missingRequiredAction: 'KEEP_DRAFT' | 'REJECT_DRAFT';
  duplicatePolicy: 'MERGE_PENDING' | 'ALLOW' | 'SKIP';
  duplicateWindowHours: number;
  afterCreateAction: 'CREATE_ONLY' | 'SUBMIT' | 'RESOLVE';
  customerTemplateId?: Id;
  defaultSkillGroupId?: Id;
  customerSummaryEnabled: boolean;
  customerSummaryTemplateId?: Id;
  customerSummaryFieldCode?: string;
  defaultValues: Record<string, unknown>;
  activePromptVersionId?: Id;
  version?: number;
}
export interface AiTicketPromptVO {
  policyId?: Id;
  promptVersionId?: Id;
  versionNo?: number;
  versionName?: string;
  status: 'DEFAULT' | 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  promptContent: string;
  protocolVersion: string;
  jsonSchema: string;
  safetyConstraints: string;
  availableVariables: string[];
  requiredVariables: string[];
  customPrompt: boolean;
}
export interface AiTicketPromptVersionVO {
  id: Id;
  versionNo: number;
  versionName?: string;
  status: string;
  protocolVersion: string;
  promptHash: string;
  publishedBy?: Id;
  publishedAt?: string;
  createTime?: string;
}
export interface AiTicketPromptValidationVO {
  valid: boolean;
  errors: string[];
  compiledPreview?: string;
}
export interface AiConversationVO {
  id: Id;
  agentId: Id;
  agentName?: string;
  title: string;
  status: string;
  lastMessageAt?: string;
}
export interface AiCitationVO {
  id?: Id;
  sourceType: string;
  knowledgeBaseId?: Id;
  documentId?: Id;
  faqId?: Id;
  sourceName: string;
  sourceLocation?: string;
  quotedContent: string;
  score: number;
}
export interface AiMessageVO {
  id: Id;
  conversationId: Id;
  role: string;
  content: string;
  sourceType: string;
  status: string;
  failureReason?: string;
  createTime?: string;
  citations: AiCitationVO[];
  retrievalInfo?: { hitCount?: number; fallback?: boolean; bestFaqScore?: number; bestDocumentScore?: number };
}
export interface AiConversationStartVO {
  conversation: AiConversationVO;
  message?: AiMessageVO | null;
}
export interface AiStreamEvent {
  event: 'conversation' | 'retrieval' | 'delta' | 'citation' | 'completed' | 'error';
  data: any;
}

export type AiIntentType = 'CONVERSATION' | 'CONTROL' | 'ROUTING' | 'BUSINESS';
export type AiIntentActionType =
  | 'NONE'
  | 'CHAT_REPLY'
  | 'REPEAT_LAST_REPLY'
  | 'STOP_PLAYBACK'
  | 'TRANSFER_QUEUE'
  | 'TRANSFER_EXTENSION'
  | 'TRANSFER_IVR'
  | 'TRANSFER_ONLINE_SERVICE'
  | 'CREATE_TICKET'
  | 'END_CALL'
  | 'KNOWLEDGE_QUERY';
export interface AiIntentUtterance {
  id?: Id;
  utteranceType: 'POSITIVE' | 'NEGATIVE';
  utteranceText: string;
}
export interface IntentMatchRule {
  polarity: 'POSITIVE' | 'NEGATIVE';
  mode: 'EXACT' | 'ANY' | 'ALL' | 'PREFIX' | 'SUFFIX';
  ignorePunctuation: boolean;
  groups: string[][];
}
export interface AiIntentVO {
  matchRules?: IntentMatchRule[];
  id: Id;
  groupId?: Id;
  groupName?: string;
  intentCode: string;
  intentName: string;
  intentType: AiIntentType;
  description?: string;
  actionType: AiIntentActionType;
  actionConfigJson?: string;
  responseTemplate?: string;
  confidenceThreshold: number;
  priority: number;
  confirmationRequired: boolean;
  enabled: boolean;
  version?: number;
  utterances: AiIntentUtterance[];
  agentIds: Id[];
  agentNames: string[];
}
export interface AiIntentForm extends Omit<AiIntentVO, 'id' | 'agentNames'> {
  id?: Id;
}
export interface AiIntentGroupVO {
  id: Id;
  groupCode: string;
  groupName: string;
  description?: string;
  sortOrder: number;
  enabled: boolean;
  intentCount: number;
  version?: number;
}
export interface AiIntentGroupForm extends Omit<AiIntentGroupVO, 'id' | 'intentCount'> {
  id?: Id;
}
export interface AiIntentPageQuery extends PageQuery {
  keyword?: string;
  groupId?: Id;
  ungrouped?: boolean;
  intentType?: AiIntentType;
  enabled?: boolean;
  agentId?: Id;
}
export interface AiIntentRecognitionVO {
  matched: boolean;
  intentId?: Id;
  intentCode?: string;
  intentName?: string;
  intentType?: AiIntentType;
  actionType?: AiIntentActionType;
  responseTemplate?: string;
  confidence: number;
  matchMethod: 'EXACT' | 'MODEL' | 'NONE';
  reason: string;
  latencyMs: number;
  rawResponse?: string;
}

export type FaqLearningStatus = 'PENDING' | 'APPROVED' | 'MERGED' | 'REJECTED';
export interface FaqLearningCandidateVO {
  id: Id;
  knowledgeBaseId: Id;
  knowledgeBaseName?: string;
  agentId: Id;
  agentName?: string;
  conversationId: Id;
  sourceChannel: string;
  standardQuestion: string;
  standardAnswer: string;
  faqCode: string;
  faqName: string;
  aliases: string[];
  answerMode: 'DIRECT' | 'CONTEXT';
  bestFaqScore?: number;
  bestDocumentScore?: number;
  occurrenceCount: number;
  firstOccurredAt: string;
  lastOccurredAt: string;
  status: FaqLearningStatus;
  targetFaqId?: Id;
  reviewReason?: string;
  reviewedBy?: Id;
  reviewedAt?: string;
  version?: number;
}
export interface FaqLearningStatisticsVO {
  pending: number;
  approved: number;
  merged: number;
  rejected: number;
}
export interface FaqLearningBatchResultVO {
  total: number;
  success: number;
  failed: number;
  items: Array<{ candidateId: Id; success: boolean; message: string }>;
}
