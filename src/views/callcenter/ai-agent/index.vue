<template>
  <div class="app-container">
    <el-card shadow="never"
      ><div class="mb-3"><el-button type="primary" plain icon="Plus" @click="edit()">新增智能体</el-button></div>
      <el-table :data="agents"
        ><el-table-column label="名称" prop="agentName" min-width="150" /><el-table-column
          label="实时决策模型"
          prop="chatModelName"
          min-width="160"
        />
        <el-table-column label="工单分析模型" min-width="160">
          <template #default="{ row }">{{ row.ticketAnalysisModelId ? row.ticketAnalysisModelName || '模型不可用' : '跟随实时决策模型' }}</template>
        </el-table-column>
        <el-table-column label="绑定知识库" min-width="230"
          ><template #default="{ row }"
            ><el-tag v-for="name in row.knowledgeBaseNames" :key="name" class="mr-1">{{ name }}</el-tag
            ><span v-if="!row.knowledgeBaseNames.length">未绑定</span></template
          ></el-table-column
        ><el-table-column label="知识库回答" width="130"
          ><template #default="{ row }">{{ row.retrievalMode === 'DIRECT_RETRIEVAL' ? '极速原文' : '智能混合' }}</template></el-table-column
        ><el-table-column label="未命中策略" width="130"
          ><template #default="{ row }">{{ row.retrievalFailurePolicy === 'STRICT' ? '严格拒答' : '模型兜底' }}</template></el-table-column
        ><el-table-column label="系统助手" width="100"
          ><template #default="{ row }"
            ><el-tag v-if="row.systemAssistant" type="success">顶部助手</el-tag><span v-else>-</span></template
          ></el-table-column
        ><el-table-column label="状态" width="90"
          ><template #default="{ row }"
            ><el-tag :type="row.enabled ? 'success' : 'info'">{{ row.enabled ? '启用' : '停用' }}</el-tag></template
          ></el-table-column
        ><el-table-column label="操作" width="220" fixed="right"
          ><template #default="{ row }"
            ><el-button link type="success" @click="openTest(row)">测试</el-button><el-button link type="primary" @click="edit(row)">修改</el-button
            ><el-button link type="primary" @click="toggle(row)">{{ row.enabled ? '停用' : '启用' }}</el-button
            ><el-button link type="danger" @click="remove(row)">删除</el-button></template
          ></el-table-column
        ></el-table
      >
    </el-card>
    <el-drawer v-model="drawer" :title="form.id ? '修改智能体' : '新增智能体'" size="1080px" class="ai-agent-edit-drawer" destroy-on-close>
      <el-form :model="form" label-width="120px" class="agent-edit-form">
        <el-tabs v-model="activeTab" class="agent-config-tabs">
          <el-tab-pane label="基础信息" name="basic">
            <section class="edit-section">
              <div class="edit-section-title">身份信息</div>
              <el-row :gutter="16">
                <AutoInternalCode v-model="form.agentCode" prefix="agent" />
                <el-col :span="24">
                  <el-form-item label="助手名称"><el-input v-model="form.agentName" /></el-form-item>
                </el-col>
              </el-row>
              <el-form-item label="说明"><el-input v-model="form.description" type="textarea" :rows="4" /></el-form-item>
            </section>
            <section class="edit-section">
              <div class="edit-section-title">状态与用途</div>
              <el-form-item label="系统内部助手">
                <div class="switch-block">
                  <el-switch v-model="form.systemAssistant" active-text="用于系统顶部智能体" />
                  <p class="field-hint">每个租户只能指定一个；IVR 等业务助手不需要开启。</p>
                </div>
              </el-form-item>
              <el-form-item label="启用"><el-switch v-model="form.enabled" /></el-form-item>
            </section>
          </el-tab-pane>

          <el-tab-pane label="对话设置" name="conversation">
            <section class="edit-section">
              <div class="edit-section-title">模型与提示词</div>
              <el-form-item label="实时决策模型">
                <el-select v-model="form.chatModelId" filterable style="width: 100%">
                  <el-option v-for="m in chatModels" :key="m.id" :label="`${m.modelName}（${m.providerName}）`" :value="m.id" />
                </el-select>
                <p class="field-hint">用于实时对话、办事决策和子流程参数提取。</p>
              </el-form-item>
              <el-form-item label="工单分析模型">
                <el-select v-model="form.ticketAnalysisModelId" clearable filterable placeholder="跟随实时决策模型" style="width: 100%">
                  <el-option v-for="m in chatModels" :key="m.id" :label="`${m.modelName}（${m.providerName}）`" :value="m.id" />
                </el-select>
                <p class="field-hint">用于根据通话转写生成工单草稿和坐席客户总结。对话办事直接留单、样本分类及部门推荐不额外调用此模型。</p>
              </el-form-item>
              <el-form-item label="分析输出上限">
                <el-input-number v-model="form.ticketAnalysisMaxTokens" :min="1" :max="32768" :precision="0" placeholder="跟随生成参数" />
                <span class="ml-2">Token</span>
              </el-form-item>
              <el-form-item v-if="form.ticketAnalysisModelId && String(form.ticketAnalysisModelId) !== String(form.chatModelId)" label="分析失败重试">
                <el-switch v-model="form.ticketAnalysisFallback" />
                <span class="ml-2">调用失败时，将同一份通话内容交给实时决策模型重试一次。</span>
              </el-form-item>
              <el-form-item label="系统提示词">
                <el-button @click="openPromptEditor('system')">维护提示词</el-button>
                <p class="app-hint ml-2">基础对话、办事口径、转人工和确认词可分别微调。</p>
              </el-form-item>
              <el-form-item label="开场白">
                <el-input v-model="form.welcomeMessage" type="textarea" :rows="4" placeholder="创建新对话时，作为智能体的第一条消息" />
                <p class="field-hint">留空时不播放开场白，接通后直接等待客户说话。</p>
              </el-form-item>
            </section>
            <section class="edit-section">
              <div class="edit-section-title">生成参数</div>
              <el-row :gutter="16">
                <el-col :span="8">
                  <el-form-item label="温度">
                    <el-input-number v-model="form.temperature" :min="0" :max="2" :step="0.1" style="width: 100%" />
                  </el-form-item>
                </el-col>
                <el-col :span="8">
                  <el-form-item label="输出Token">
                    <el-input-number v-model="form.maxOutputTokens" :min="1" style="width: 100%" />
                  </el-form-item>
                </el-col>
                <el-col :span="8">
                  <el-form-item label="历史消息数">
                    <el-input-number v-model="form.historyMessageLimit" :min="0" style="width: 100%" />
                  </el-form-item>
                </el-col>
              </el-row>
            </section>
          </el-tab-pane>

          <el-tab-pane label="知识库" name="knowledge">
            <section class="edit-section">
              <div class="edit-section-title">绑定与回答策略</div>
              <el-form-item label="绑定知识库">
                <el-select v-model="form.knowledgeBaseIds" multiple style="width: 100%">
                  <el-option v-for="k in bases" :key="k.id" :label="`${k.knowledgeName}（${k.embeddingModelName || ''}）`" :value="k.id" />
                </el-select>
              </el-form-item>
              <el-alert
                class="mb-4"
                type="info"
                :closable="false"
                title="同一助手只能绑定使用相同 Embedding 模型的知识库；选择顺序同时作为冲突时的优先级。"
              />
              <el-form-item label="知识库回答">
                <el-radio-group v-model="form.retrievalMode">
                  <el-radio value="RAG">智能混合：FAQ 直返，文档由模型整理</el-radio>
                  <el-radio value="DIRECT_RETRIEVAL">极速原文：直接返回最高相似度切片</el-radio>
                </el-radio-group>
                <p class="field-hint">普通文档切片包含上下文，建议使用智能混合；极速原文适合内容已经整理成独立答案的知识库。</p>
              </el-form-item>
            </section>
            <section class="edit-section">
              <div class="edit-section-title">检索参数</div>
              <el-row :gutter="16">
                <el-col :span="12">
                  <el-form-item label="未命中处理">
                    <el-select v-model="form.retrievalFailurePolicy" style="width: 100%">
                      <el-option label="STRICT：没有依据时拒答" value="STRICT" />
                      <el-option label="FALLBACK：允许模型通用回答" value="FALLBACK_MODEL" />
                    </el-select>
                  </el-form-item>
                </el-col>
                <el-col :span="12">
                  <el-form-item label="Top K">
                    <el-input-number v-model="form.topK" :min="1" :max="20" style="width: 100%" />
                  </el-form-item>
                </el-col>
              </el-row>
              <el-form-item label="文档阈值">
                <el-slider v-model="form.scoreThreshold" :min="0" :max="1" :step="0.01" show-input />
              </el-form-item>
              <el-form-item label="FAQ阈值">
                <el-slider v-model="form.faqScoreThreshold" :min="0" :max="1" :step="0.01" show-input />
              </el-form-item>
              <el-form-item v-if="form.retrievalFailurePolicy === 'FALLBACK_MODEL'" label="FAQ学习审核">
                <div class="switch-block">
                  <el-switch v-model="form.faqLearningEnabled" active-text="收集模型兜底问答" />
                  <p class="field-hint">仅收集没有命中 FAQ 或文档、最终由模型独立回答的问题，不会自动发布。</p>
                </div>
              </el-form-item>
              <el-form-item v-if="form.faqLearningEnabled" label="目标知识库">
                <el-select v-model="form.faqLearningKnowledgeBaseId" style="width: 100%" placeholder="选择审核通过后发布到的知识库">
                  <el-option
                    v-for="k in bases.filter((item) => form.knowledgeBaseIds.includes(item.id))"
                    :key="k.id"
                    :label="k.knowledgeName"
                    :value="k.id"
                  />
                </el-select>
              </el-form-item>
            </section>
          </el-tab-pane>

          <el-tab-pane label="语音交互" name="voice">
            <section class="edit-section">
              <div class="edit-section-title">传输方式</div>
              <el-form-item label="语音传输">
                <el-radio-group v-model="form.voiceTransport">
                  <el-radio value="HTTP">HTTP：整段合成后一次回传（兼容旧插件）</el-radio>
                  <el-radio value="WS">WS：按句流式回传（首字延迟更低，需 UniMRCP 插件支持）</el-radio>
                </el-radio-group>
                <el-input
                  v-if="form.voiceTransport === 'WS'"
                  v-model="form.voiceTransportWsUrl"
                  class="mt-2"
                  placeholder="ws://<callnexus-host>:8080/api/internal/ai/realtime/tts-stream（留空使用系统默认）"
                  maxlength="256"
                />
                <p class="field-hint">仅对话智能体 通话（callnexussynth 插件）生效；HTTP 兼容所有现网插件，WS 需要插件按新协议改造。</p>
              </el-form-item>
            </section>
            <section class="edit-section">
              <div class="edit-section-title">打断策略</div>
              <el-form-item label="语音打断">
                <div class="barge-in-setting">
                  <el-switch v-model="form.bargeInEnabled" active-text="允许用户在智能体播报时插话" />
                  <p class="field-hint">开启后播放与 ASR 并行；可选择立即停止回答，或先播放控场话术再恢复原回答。</p>
                </div>
              </el-form-item>
              <template v-if="form.bargeInEnabled">
                <el-row :gutter="16">
                  <el-col :span="8">
                    <el-form-item label="开场白打断">
                      <el-switch v-model="form.openingBargeInEnabled" active-text="允许" inactive-text="禁止" />
                    </el-form-item>
                  </el-col>
                  <el-col :span="8">
                    <el-form-item label="处理方式">
                      <el-select v-model="form.bargeInStrategy" style="width: 100%">
                        <el-option label="立即打断并响应用户" value="INTERRUPT" />
                        <el-option label="控场话术替换当前播报" value="CONTROL_RESUME" />
                      </el-select>
                    </el-form-item>
                  </el-col>
                  <el-col :span="8">
                    <el-form-item label="环境模式">
                      <el-select v-model="form.bargeInMode" style="width: 100%">
                        <el-option label="灵敏：检测到声音即打断" value="SENSITIVE" />
                        <el-option label="标准：识别到文字再打断" value="STANDARD" />
                        <el-option label="抗噪：提高音量门槛，识别到文字再打断" value="NOISY" />
                      </el-select>
                    </el-form-item>
                  </el-col>
                </el-row>
                <el-row :gutter="16">
                  <el-col :span="8">
                    <el-form-item label="开播保护">
                      <el-input-number v-model="form.bargeInGraceMs" :min="0" :max="5000" :step="100" style="width: 100%" />
                      <p class="field-hint">毫秒；保护期内的 begin-speaking 不立即截断播放。</p>
                    </el-form-item>
                  </el-col>
                  <template v-if="form.bargeInStrategy === 'CONTROL_RESUME'">
                    <el-col :span="8">
                      <el-form-item label="单通话上限">
                        <el-input-number v-model="form.bargeInControlMaxCount" :min="1" :max="20" style="width: 100%" />
                        <p class="field-hint">达到次数后不再播放控场话术，后续插话按普通打断处理并正常回复客户。</p>
                      </el-form-item>
                    </el-col>
                    <el-col :span="8">
                      <el-form-item label="控场冷却">
                        <el-input-number v-model="form.bargeInControlCooldownMs" :min="0" :max="60000" :step="1000" style="width: 100%" />
                        <p class="field-hint">毫秒；冷却期内的插话降级为普通打断，不重复播放控场话术。</p>
                      </el-form-item>
                    </el-col>
                  </template>
                </el-row>
                <el-form-item v-if="form.bargeInStrategy === 'CONTROL_RESUME'" label="控场话术">
                  <el-input
                    v-model="form.bargeInControlText"
                    type="textarea"
                    :rows="2"
                    maxlength="500"
                    show-word-limit
                    placeholder="例如：您先别急，请让我把这段内容说明完，很快就好。"
                  />
                  <p class="field-hint">控场话术会替换当前剩余播报，说完后继续流程或等待客户回答，不再重播原文；请填写完整的替代话术。</p>
                  <div class="prompt-variable-list">
                    <span class="field-hint">可用变量（点击插入）：</span>
                    <el-tooltip v-for="variable in controlTextVariables" :key="variable.value" :content="variable.description" placement="top">
                      <el-tag class="variable-tag" type="info" @click="insertControlTextVariable(variable.value)">
                        {{ formatPromptVariable(variable.value) }}
                      </el-tag>
                    </el-tooltip>
                  </div>
                  <p class="field-hint">插话时立即停止当前音频，播放该话术，然后从被打断句子的开头继续播报。</p>
                  <p class="field-hint">
                    客户自定义字段可直接写成 <code>&#123;&#123;customer.custom.字段编码&#125;&#125;</code>；变量无值时替换为空。
                  </p>
                </el-form-item>
                <el-alert
                  type="warning"
                  :closable="false"
                  title="打断识别依赖 UniMRCP VAD。嘈杂场景请使用“抗噪”，不要用关键词硬编码代替现有意图识别。"
                />
              </template>
            </section>
          </el-tab-pane>

          <el-tab-pane label="智能体编排" name="workflow">
            <el-alert v-if="!form.id" type="info" :closable="false" title="请先保存智能体，再绑定已发布的智能体编排。" />
            <template v-else>
              <section class="edit-section">
                <div class="edit-section-title">场景编排</div>
                <el-alert
                  class="mb-4"
                  type="info"
                  :closable="false"
                  title="IVR 和自动外呼仍选择智能体；进入智能体后按场景启动这里绑定的编排。未绑定时继续使用普通智能体对话。"
                />
                <div v-for="scene in workflowScenes" :key="scene.value" class="workflow-binding-row">
                  <div class="workflow-scene">
                    <strong>{{ scene.label }}</strong
                    ><span>{{ scene.description }}</span>
                  </div>
                  <el-select
                    v-model="workflowBindingForms[scene.value].workflowVersionId"
                    clearable
                    filterable
                    placeholder="使用普通智能体对话"
                    style="min-width: 280px"
                  >
                    <el-option
                      v-for="item in workflowOptionsForScene(scene.value)"
                      :key="item.publishedVersionId"
                      :label="`${item.workflowName}（v${item.publishedVersionNo}）`"
                      :value="item.publishedVersionId!"
                    />
                  </el-select>
                  <el-select v-model="workflowBindingForms[scene.value].fallbackAction" style="width: 170px">
                    <el-option label="失败后普通对话" value="DEFAULT_CONVERSATION" />
                    <el-option label="失败后转人工" value="TRANSFER_AGENT" />
                    <el-option label="失败后结束" value="END_CONVERSATION" />
                  </el-select>
                  <el-switch v-model="workflowBindingForms[scene.value].enabled" active-text="启用" />
                  <el-button type="primary" plain :loading="workflowBindingSaving === scene.value" @click="saveWorkflowBinding(scene.value)"
                    >保存</el-button
                  >
                </div>
              </section>
            </template>
          </el-tab-pane>

          <el-tab-pane label="对话办事" name="guided">
            <div class="guided-settings">
              <section class="edit-section guided-card guided-toggle">
                <div>
                  <h3 class="guided-title">开启对话办事</h3>
                  <p class="guided-note">开启后，新的 UniMRCP 通话由对话办事助手处理，可调用已启用的业务能力。独立场景流程和意图动作不再执行，关闭后恢复。</p>
                </div>
                <el-switch v-model="form.guidedServiceEnabled" aria-label="开启对话办事"
                  @change="guidedTab = $event ? 'handoff' : 'capabilities'" />
              </section>
              <el-tabs v-model="guidedTab" class="guided-tabs">
                <el-tab-pane label="转人工" name="handoff" :disabled="!form.guidedServiceEnabled">
                  <section class="edit-section guided-card">
                    <h3 class="guided-title">转人工</h3>
                    <el-form-item label="人工队列" label-position="top" required>
                      <el-select v-model="form.guidedHandoffQueueCode" filterable :loading="guidedQueuesLoading" placeholder="选择已启用的接听队列">
                        <el-option v-for="queue in guidedQueues" :key="queue.id" :label="queue.queueName" :value="queue.queueCode" />
                      </el-select>
                    </el-form-item>
                    <el-form-item label="故障转人工超时（秒）" label-position="top">
                      <el-input-number v-model="form.guidedFaultHandoffTimeoutSeconds" :min="1" :max="60" :precision="0" />
                      <p class="guided-note">AI、语音合成、语音识别共用；明确报错立即转人工。用户沉默和坐席排队不计入此时限。</p>
                    </el-form-item>
                    <el-form-item label="转人工前提示音" label-position="top">
                      <el-select v-model="form.guidedHandoffMediaId" clearable filterable placeholder="可选，选择已发布的提示音">
                        <el-option v-for="media in guidedHandoffMediaOptions" :key="media.id" :label="media.assetName" :value="String(media.id)" />
                      </el-select>
                      <p class="guided-note">在媒体管理上传并发布，建议两三秒。未选择、媒体不可用或 8 秒内未播完会直接转人工。</p>
                    </el-form-item>
                    <el-form-item label="补充转人工整句" label-position="top">
                      <el-input v-model="form.guidedHandoffPhrases" type="textarea" :rows="3" maxlength="2000"
                        placeholder="每行一句，例如：请帮我联系值班人员" />
                      <p class="guided-note">「转人工」「我要找人工」已内置。补充话术按整句匹配，单独出现「投诉」不会触发转接。</p>
                    </el-form-item>
                  </section>
                </el-tab-pane>
                <el-tab-pane label="采集保护" name="collection" :disabled="!form.guidedServiceEnabled">
                  <section v-if="form.guidedCallPolicy" class="edit-section guided-card">
                    <h3 class="guided-title">重复追问保护</h3>
                    <el-form-item label="开启采集保护">
                      <el-switch v-model="form.guidedCallPolicy.protect" />
                    </el-form-item>
                    <p class="guided-note">已填写的字段不重复询问。用户主动更正时仍可更新，超限的非必填项自动跳过。</p>
                    <template v-if="form.guidedCallPolicy.protect">
                      <el-form-item label="单字段最多询问（次）" label-position="top">
                        <el-input-number v-model="form.guidedCallPolicy.maxQuestions" :min="1" :max="5" :precision="0" />
                        <p class="guided-note">含首次询问。例如设置 2 次，最多再澄清一次。</p>
                      </el-form-item>
                      <el-form-item label="必填项超限后" label-position="top">
                        <el-radio-group v-model="form.guidedCallPolicy.handoffOnLimit">
                          <el-radio-button :value="false">保留草稿</el-radio-button>
                          <el-radio-button :value="true">转人工</el-radio-button>
                        </el-radio-group>
                      </el-form-item>
                    </template>
                  </section>
                </el-tab-pane>
                <el-tab-pane label="通话结束" name="ending" :disabled="!form.guidedServiceEnabled">
                  <section v-if="form.guidedCallPolicy" class="edit-section guided-card">
                    <h3 class="guided-title">智能挂断</h3>
                    <el-form-item label="开启智能挂断">
                      <el-switch v-model="form.guidedCallPolicy.autoEnd" />
                    </el-form-item>
                    <p class="guided-note">仅在对话办事中生效。等待补参、登记确认或转人工期间不自动结束。客户明确告别时，播完结束语再挂断。</p>
                    <template v-if="form.guidedCallPolicy.autoEnd">
                      <div class="ending-grid">
                        <el-form-item v-for="scene in endingScenes" :key="scene.key" :label="scene.label" label-position="top">
                          <el-select v-model="form.guidedCallPolicy[scene.key]">
                            <el-option label="询问其他需求" value="ASK" />
                            <el-option label="播完结束语挂断" value="DIRECT" />
                            <el-option v-if="scene.key === 'consultation'" label="智能判断" value="SMART" />
                            <el-option label="保持通话" value="OFF" />
                          </el-select>
                        </el-form-item>
                      </div>
                      <p v-if="form.guidedCallPolicy.consultation === 'SMART'" class="guided-note">模型判断咨询已答复且无需继续时直接播放结束语，否则询问其他需求。</p>
                      <el-form-item label="结束询问" label-position="top" required>
                        <el-input v-model="form.guidedCallPolicy.question" maxlength="150" />
                      </el-form-item>
                      <div class="ending-grid">
                        <el-form-item label="等待回答（秒）" label-position="top">
                          <el-input-number v-model="form.guidedCallPolicy.waitSeconds" :min="2" :max="30" :precision="0" />
                        </el-form-item>
                        <el-form-item label="沉默后重复询问（次）" label-position="top">
                          <el-input-number v-model="form.guidedCallPolicy.retries" :min="0" :max="2" :precision="0" />
                        </el-form-item>
                        <el-form-item label="结束语允许打断" label-position="top">
                          <el-switch v-model="form.guidedCallPolicy.interruptible" />
                        </el-form-item>
                      </div>
                      <el-form-item label="结束媒体" label-position="top">
                        <el-select v-model="form.guidedCallPolicy.mediaId" clearable filterable placeholder="不选择时使用文字合成">
                          <el-option v-for="media in guidedHandoffMediaOptions" :key="media.id" :label="media.assetName" :value="String(media.id)" />
                        </el-select>
                      </el-form-item>
                      <el-form-item label="文字结束语（未选媒体或媒体不可用时）" label-position="top" required>
                        <el-input v-model="form.guidedCallPolicy.farewell" maxlength="200" />
                      </el-form-item>
                      <el-form-item label="结束判断提示词" label-position="top">
                        <el-input v-model="form.guidedCallPolicy.guidance" type="textarea" :rows="4"
                          placeholder="可补充本业务的结束条件。确认信息、感谢和提出新需求均不等于结束通话。" />
                      </el-form-item>
                    </template>
                  </section>
                </el-tab-pane>
                <el-tab-pane label="办事提示词" name="prompts" :disabled="!form.guidedServiceEnabled">
                  <section class="edit-section guided-card">
                    <h3 class="guided-title">办事提示词</h3>
                    <p class="guided-note">维护业务判断、信息采集、语义转人工和客户确认规则。</p>
                    <el-button class="guided-prompt-button" @click="openPromptEditor('business')">维护提示词与确认词</el-button>
                  </section>
                </el-tab-pane>
                <el-tab-pane label="工单规则" name="tickets" :disabled="!form.guidedServiceEnabled">
                <section class="edit-section guided-card">
                  <h3 class="guided-title">工单规则</h3>
                  <p class="guided-note">请先在「智能体总结」启用自动工单并选择模板。以下配置只创建本地工单，不开启第三方派单。</p>
                  <div class="guided-grid guided-ticket-grid">
                    <div class="guided-rule">
                      <h4 class="guided-subtitle">采集后建单</h4>
                      <el-form-item label="对话办事建单方式" label-position="top">
                        <el-select v-model="form.guidedTicketCreationMode">
                          <el-option label="全部人工审核" value="DRAFT_REVIEW" />
                          <el-option label="仅简易工单自动创建" value="AUTO_SIMPLE" />
                          <el-option label="正式和简易工单均自动创建" value="AUTO_FORMAL_SIMPLE" />
                        </el-select>
                        <p class="guided-note">开启自动建单后，客户确认或挂断都可触发；缺字段、类型不明或疑似重复时保留草稿。</p>
                      </el-form-item>
                    </div>
                    <div class="guided-rule">
                      <div class="guided-toggle">
                        <h4 class="guided-subtitle">普通咨询自动留简易工单</h4>
                        <el-switch v-model="form.guidedConsultationAutoCreate" aria-label="普通咨询自动留简易工单" />
                      </div>
                      <p class="guided-note">答复完成后在通话结束时留单，不追问、不要求确认。转报修、投诉或人工时不额外留简易单。</p>
                      <el-form-item v-if="form.guidedConsultationAutoCreate" label="简易工单模板" label-position="top">
                        <el-select v-model="form.guidedConsultationTemplateId" filterable>
                          <el-option label="使用自动工单策略模板" :value="0" />
                          <el-option v-for="item in ticketTemplates" :key="item.id" :label="item.templateName" :value="item.id!" />
                        </el-select>
                        <p class="guided-note">建议选不强制填写联系人、联系电话或详细地址的模板。缺必填字段时只留草稿。</p>
                      </el-form-item>
                    </div>
                  </div>
                </section>
                </el-tab-pane>
                <el-tab-pane label="业务能力" name="capabilities" lazy>
              <section class="edit-section guided-card">
                <div class="guided-toggle">
                  <h3 class="guided-title">内置业务能力</h3>
                  <el-tag v-if="!form.guidedServiceEnabled" size="small" type="info" effect="plain">对话办事未开启</el-tag>
                </div>
                <p class="guided-note">这些动作由主助手执行，不需要绑定子流程。开关和模板在「转人工」「工单规则」或「智能体总结」中维护。</p>
                <dl class="guided-capability-list">
                  <div>
                    <dt>知识问答</dt>
                    <dd>按助手配置的问答策略使用已绑定的知识库。</dd>
                  </div>
                  <div>
                    <dt>信息采集与确认</dt>
                    <dd>按工单模板追问缺项、处理更正和确认。</dd>
                  </div>
                  <div>
                    <dt>草稿留存与本地建单</dt>
                    <dd>按建单方式和字段校验结果生成工单或保留草稿，不派单。</dd>
                  </div>
                  <div>
                    <dt>普通咨询留简易工单</dt>
                    <dd>呼入咨询答复完成后，按独立开关在通话结束时留单。</dd>
                  </div>
                  <div>
                    <dt>转人工</dt>
                    <dd>按转接规则将通话送到配置的人工队列。</dd>
                  </div>
                </dl>
              </section>
                  <AiAgentBusinessCapability v-if="form.id && activeTab === 'guided'" :key="String(form.id)" :agent-id="form.id" :workflows="workflowOptions" />
                  <p v-else-if="!form.id" class="guided-note">先保存助手，再配置业务能力和子流程版本绑定。</p>
                </el-tab-pane>
              </el-tabs>
            </div>
          </el-tab-pane>
          <el-tab-pane label="智能体总结" name="assist">
            <el-alert v-if="!form.id" type="info" :closable="false" title="请先保存智能体，再配置客户通话总结、自动工单和业务提示词。" />
            <template v-else>
              <section class="edit-section">
                <div class="edit-section-title">坐席工作台能力</div>
                <el-alert
                  class="mb-4"
                  type="info"
                  :closable="false"
                  title="实时辅助话术由技能组中的“坐席辅助”开关控制；客户总结可以独立启用，不要求开启自动工单。"
                />
                <div class="customer-summary-config">
                  <div class="customer-summary-heading">
                    <div class="customer-summary-description">
                      <span>客户通话总结</span>
                      <small>坐席点击“智能体总结到客户字段”后，将当前人工通话的对话摘要写入指定客户文本字段。</small>
                    </div>
                    <el-switch
                      v-model="ticketPolicy.customerSummaryEnabled"
                      class="customer-summary-switch"
                      inline-prompt
                      active-text="启用"
                      inactive-text="停用"
                      aria-label="启用客户通话总结"
                    />
                  </div>
                  <el-row v-if="ticketPolicy.customerSummaryEnabled" :gutter="16">
                    <el-col :span="12">
                      <el-form-item label="客户资料模板" required>
                        <el-select
                          v-model="ticketPolicy.customerSummaryTemplateId"
                          clearable
                          filterable
                          style="width: 100%"
                          placeholder="请选择客户当前使用的模板"
                          @change="handleCustomerSummaryTemplateChange"
                        >
                          <el-option v-for="item in customerTemplates" :key="item.id" :label="item.templateName" :value="item.id!" />
                        </el-select>
                      </el-form-item>
                    </el-col>
                    <el-col :span="12">
                      <el-form-item label="总结写入字段" required>
                        <el-select
                          v-model="ticketPolicy.customerSummaryFieldCode"
                          clearable
                          filterable
                          style="width: 100%"
                          placeholder="请选择单行文本或多行文本字段"
                        >
                          <el-option
                            v-for="field in customerSummaryFields"
                            :key="field.fieldCode"
                            :label="field.fieldName"
                            :value="field.fieldCode"
                          />
                        </el-select>
                      </el-form-item>
                    </el-col>
                  </el-row>
                </div>
              </section>
              <section class="edit-section">
                <div class="edit-section-title ticket-section-title">
                  <span>自动工单</span><el-switch v-model="ticketPolicy.enabled" active-text="启用自动工单" />
                </div>
                <el-alert
                  class="mb-4"
                  :type="ticketPolicy.creationMode === 'AUTO_CREATE' ? 'warning' : 'info'"
                  :closable="false"
                  :title="
                    ticketPolicy.creationMode === 'AUTO_CREATE'
                      ? '只有置信度、必填字段、客户号码和重复检查全部通过时才自动建单；其他情况进入人工审核。'
                      : '通话结束后生成待人工审核草稿，不会自动创建正式工单。'
                  "
                />
                <el-row :gutter="16">
                  <el-col :span="8"
                    ><el-form-item label="建单模式">
                      <el-select v-model="ticketPolicy.creationMode" style="width: 100%">
                        <el-option label="生成草稿，人工审核" value="DRAFT_REVIEW" />
                        <el-option label="满足条件时自动建单" value="AUTO_CREATE" />
                      </el-select> </el-form-item
                  ></el-col>
                  <el-col :span="8"
                    ><el-form-item label="工单模板" required>
                      <el-select
                        v-model="ticketPolicy.ticketTemplateId"
                        clearable
                        filterable
                        style="width: 100%"
                        placeholder="选择用于字段提取的工单模板"
                      >
                        <el-option v-for="item in ticketTemplates" :key="item.id" :label="item.templateName" :value="item.id!" />
                      </el-select> </el-form-item
                  ></el-col>
                  <el-col :span="8"
                    ><el-form-item label="生成时机">
                      <el-select v-model="ticketPolicy.triggerTypes" multiple style="width: 100%">
                        <el-option label="通话结束后" value="CALL_ENDED" /><el-option label="AI 转人工时" value="TRANSFER_TO_AGENT" />
                      </el-select> </el-form-item
                  ></el-col>
                  <el-col :span="8"
                    ><el-form-item label="置信度阈值"
                      ><el-input-number v-model="ticketPolicy.confidenceThreshold" :min="0" :max="1" :step="0.05" style="width: 100%" /></el-form-item
                  ></el-col>
                  <el-col :span="8"
                    ><el-form-item label="必填项缺失"
                      ><el-select v-model="ticketPolicy.missingRequiredAction" style="width: 100%"
                        ><el-option label="保留草稿并标记缺失" value="KEEP_DRAFT" /><el-option
                          label="不生成草稿"
                          value="REJECT_DRAFT" /></el-select></el-form-item
                  ></el-col>
                  <el-col :span="8"
                    ><el-form-item label="重复工单"
                      ><el-select v-model="ticketPolicy.duplicatePolicy" style="width: 100%"
                        ><el-option label="转人工审核" value="MERGE_PENDING" /><el-option label="允许重复" value="ALLOW" /><el-option
                          label="阻止自动建单"
                          value="SKIP" /></el-select></el-form-item
                  ></el-col>
                  <template v-if="ticketPolicy.creationMode === 'AUTO_CREATE'">
                    <el-col :span="8"
                      ><el-form-item label="重复判断窗口（小时）"
                        ><el-input-number v-model="ticketPolicy.duplicateWindowHours" :min="1" :max="720" style="width: 100%" /></el-form-item
                    ></el-col>
                    <el-col :span="8"
                      ><el-form-item label="建单后动作"
                        ><el-select v-model="ticketPolicy.afterCreateAction" style="width: 100%"
                          ><el-option label="仅创建工单" value="CREATE_ONLY" /><el-option label="提交工作流" value="SUBMIT" /><el-option
                            label="直接办结"
                            value="RESOLVE" /></el-select></el-form-item
                    ></el-col>
                    <el-col :span="8"
                      ><el-form-item label="默认归属技能组"
                        ><el-select
                          v-model="ticketPolicy.defaultSkillGroupId"
                          clearable
                          filterable
                          style="width: 100%"
                          placeholder="不选择则保持未分配"
                          ><el-option
                            v-for="group in ticketSkillGroups"
                            :key="group.id"
                            :label="group.groupName"
                            :value="group.id" /></el-select></el-form-item
                    ></el-col>
                  </template>
                </el-row>
                <div class="section-actions"><el-button type="primary" :loading="ticketSaving" @click="saveTicketPolicy">保存智能体总结配置</el-button></div>
              </section>

              <section class="edit-section">
                <div class="edit-section-title ticket-section-title">
                  <span>自动工单提示词</span
                  ><el-tag :type="ticketPrompt.status === 'PUBLISHED' ? 'success' : ticketPrompt.status === 'DRAFT' ? 'warning' : 'info'">{{
                    promptStatusLabel(ticketPrompt.status)
                  }}</el-tag>
                </div>
                <el-form-item label="版本说明"
                  ><el-input v-model="promptVersionName" maxlength="128" placeholder="例如：售后工单提取规则 v1"
                /></el-form-item>
                <el-form-item label="完整提示词"
                  ><div class="prompt-editor-wrap">
                    <el-input v-model="ticketPrompt.promptContent" type="textarea" :rows="20" maxlength="30000" show-word-limit />
                    <div class="prompt-variable-list">
                      <span class="field-hint">可用变量（点击插入）：</span>
                      <el-tooltip
                        v-for="variable in ticketPrompt.availableVariables"
                        :key="variable"
                        :content="promptVariableDescriptions[variable] || variable"
                        placement="top"
                      >
                        <el-tag
                          class="variable-tag"
                          :type="ticketPrompt.requiredVariables.includes(variable) ? 'danger' : 'info'"
                          @click="insertPromptVariable(variable)"
                        >
                          {{ formatPromptVariable(variable) }}{{ ticketPrompt.requiredVariables.includes(variable) ? ' 必需' : '' }}
                        </el-tag>
                      </el-tooltip>
                    </div>
                    <div class="prompt-variable-help">
                      <div v-for="variable in ticketPrompt.availableVariables" :key="`${variable}-help`" class="prompt-variable-help-item">
                        <code>{{ formatPromptVariable(variable) }}</code>
                        <span>{{ promptVariableDescriptions[variable] || '-' }}</span>
                        <el-tag v-if="ticketPrompt.requiredVariables.includes(variable)" size="small" type="danger">必需</el-tag>
                      </div>
                    </div>
                  </div></el-form-item
                >
                <div class="section-actions">
                  <el-button @click="restoreTicketPrompt">恢复默认</el-button><el-button @click="validateTicketPrompt">校验与预览</el-button
                  ><el-button type="primary" plain :loading="promptSaving" @click="saveTicketPrompt">保存草稿</el-button
                  ><el-button type="success" :loading="promptPublishing" @click="publishTicketPrompt">发布版本</el-button>
                </div>
              </section>

              <section class="edit-section">
                <div class="edit-section-title">系统输出协议（只读）</div>
                <el-alert
                  class="mb-3"
                  type="warning"
                  :closable="false"
                  title="业务提示词可以修改；JSON Schema 与安全约束由系统固定追加，前端仅展示，不能编辑。"
                />
                <el-collapse>
                  <el-collapse-item title="JSON Schema" name="schema">
                    <pre class="readonly-protocol">{{ ticketPrompt.jsonSchema }}</pre>
                  </el-collapse-item>
                  <el-collapse-item title="安全字段约束" name="safety">
                    <pre class="readonly-protocol">{{ ticketPrompt.safetyConstraints }}</pre>
                  </el-collapse-item>
                  <el-collapse-item title="历史版本" name="versions"
                    ><el-table :data="promptVersions" size="small" max-height="260"
                      ><el-table-column label="版本" prop="versionNo" width="80" /><el-table-column
                        label="说明"
                        prop="versionName"
                        min-width="180" /><el-table-column label="状态" width="100"
                        ><template #default="{ row }">{{ promptStatusLabel(row.status) }}</template></el-table-column
                      ><el-table-column label="发布时间" prop="publishedAt" min-width="170" /></el-table
                  ></el-collapse-item>
                </el-collapse>
              </section>
            </template>
          </el-tab-pane>
        </el-tabs>
      </el-form>
      <template #footer>
        <el-button @click="drawer = false">取消</el-button>
        <el-button type="primary" @click="save">保存</el-button>
      </template>
    </el-drawer>
    <el-dialog v-model="promptEditorVisible" title="维护助手提示词" width="min(860px, 94vw)" append-to-body>
      <el-tabs v-model="promptEditorTab">
        <el-tab-pane label="系统提示词" name="system">
          <el-input v-model="promptEditor.systemPrompt" type="textarea" :rows="10" maxlength="8000" show-word-limit />
        </el-tab-pane>
        <el-tab-pane label="办事与采集" name="business">
          <p class="app-hint mb-2">留空沿用系统默认口径，可载入默认内容后微调。</p>
          <el-button v-if="defaultBusinessPrompt" link type="primary" class="mb-2"
            @click="promptEditor.guidedBusinessPrompt = defaultBusinessPrompt">载入系统默认</el-button>
          <el-input v-model="promptEditor.guidedBusinessPrompt" type="textarea" :rows="10" maxlength="4000" show-word-limit
            placeholder="例如：先区分咨询和报修；客户已提供的小区不重复问；仅缺关键事实时追问。" />
        </el-tab-pane>
        <el-tab-pane label="语义转人工" name="handoff">
          <el-input v-model="promptEditor.guidedHandoffGuidance" type="textarea" :rows="10" maxlength="2000" show-word-limit
            placeholder="例如：重大水质问题立即转人工；只催查询不转接。" />
        </el-tab-pane>
        <el-tab-pane label="确认词" name="confirmation">
          <p class="app-hint mb-2">常用确认词每行一句，整句匹配。助手刚复述并等待确认时，未命中的明确同意表达可由模型辅助判断。否定、疑问或更正不能确认；未确认就挂断时，按「对话办事建单方式」处理。</p>
          <el-input v-model="promptEditor.guidedConfirmationPhrases" type="textarea" :rows="8" maxlength="1000" show-word-limit
            placeholder="例如：好的\n可以按这个登记" />
        </el-tab-pane>
        <el-tab-pane label="系统约束（只读）" name="protocol">
          <el-input :model-value="form.guidedSystemInstructions || agents[0]?.guidedSystemInstructions || '保存助手后可查看完整系统约束。'"
            type="textarea" :rows="12" readonly />
        </el-tab-pane>
      </el-tabs>
      <template #footer>
        <el-button @click="promptEditorVisible = false">取消</el-button>
        <el-button type="primary" @click="applyPromptEditor">应用到表单</el-button>
      </template>
    </el-dialog>
    <el-dialog v-model="promptPreviewVisible" title="提示词编译预览" width="860px" append-to-body>
      <el-input v-model="promptPreview" type="textarea" :rows="24" readonly />
      <template #footer><el-button type="primary" @click="promptPreviewVisible = false">关闭</el-button></template>
    </el-dialog>
    <AiAgentTestDialog v-model="testVisible" :agent="testAgent" @saved="testSaved" />
  </div>
</template>
<script setup lang="ts">
import AutoInternalCode from '@/components/AutoInternalCode';

import {
  createAiAgent,
  deleteAiAgent,
  getAiTicketPolicy,
  getAiTicketPrompt,
  listAiAgents,
  listAiTicketPromptVersions,
  listAiModels,
  listKnowledgeBases,
  publishAiTicketPrompt,
  restoreDefaultAiTicketPrompt,
  saveAiTicketPolicy,
  saveAiTicketPromptDraft,
  setAiAgentEnabled,
  updateAiAgent,
  validateAiTicketPrompt
} from '@/api/callcenter/ai-knowledge';
import type {
  AiAgentForm,
  AiAgentVO,
  AiModelVO,
  AiTicketPolicyVO,
  AiTicketPromptVO,
  AiTicketPromptVersionVO,
  Id,
  KnowledgeBaseVO
} from '@/api/callcenter/ai-knowledge/types';
import { listFormTemplates } from '@/api/callcenter/form-template';
import type { FormTemplate } from '@/api/callcenter/form-template/types';
import { listSkillGroups } from '@/api/callcenter/skill-group';
import type { SkillGroupVO } from '@/api/callcenter/skill-group/types';
import { listCallQueues } from '@/api/callcenter/call-queue';
import type { CallQueueVO } from '@/api/callcenter/call-queue/types';
import { deleteAiAgentWorkflowBinding, listAiAgentWorkflowBindings, listAiWorkflowMediaOptions, listAiWorkflows, saveAiAgentWorkflowBinding } from '@/api/callcenter/ai-workflow';
import type { AiAgentWorkflowBindingForm, AiWorkflowMediaOptionVO, AiWorkflowScene, AiWorkflowVO } from '@/api/callcenter/ai-workflow/types';
import AiAgentTestDialog from './AiAgentTestDialog.vue';
import AiAgentBusinessCapability from './AiAgentBusinessCapability.vue';
const { proxy } = getCurrentInstance() as ComponentInternalInstance;
const agents = ref<AiAgentVO[]>([]),
  chatModels = ref<AiModelVO[]>([]),
  bases = ref<KnowledgeBaseVO[]>([]),
  drawer = ref(false);
const activeTab = ref('basic');
const guidedTab = ref('capabilities');
const guidedQueues = ref<CallQueueVO[]>([]);
const guidedQueuesLoading = ref(false);
const guidedHandoffMediaOptions = ref<AiWorkflowMediaOptionVO[]>([]);
watch(activeTab, async (tab) => {
  if (tab !== 'guided') return;
  try {
    guidedHandoffMediaOptions.value = (await listAiWorkflowMediaOptions()).data || [];
  } catch {
    guidedHandoffMediaOptions.value = [];
  }
});
watch(activeTab, async (tab) => {
  if (tab !== 'guided' || guidedQueuesLoading.value) return;
  guidedQueuesLoading.value = true;
  try {
    guidedQueues.value = ((await listCallQueues()).data || []).filter((queue) => queue.enabled);
  } finally {
    guidedQueuesLoading.value = false;
  }
});
const testVisible = ref(false);
const testAgent = ref<AiAgentVO>();
const ticketTemplates = ref<FormTemplate[]>([]);
const customerTemplates = ref<FormTemplate[]>([]);
const ticketSkillGroups = ref<SkillGroupVO[]>([]);
const ticketSaving = ref(false);
const promptSaving = ref(false);
const promptPublishing = ref(false);
const promptVersionName = ref('');
const promptVersions = ref<AiTicketPromptVersionVO[]>([]);
const promptPreviewVisible = ref(false);
const promptPreview = ref('');
type BindingScene = Exclude<AiWorkflowScene, 'COMMON' | 'BUSINESS_SUBFLOW'>;
const workflowOptions = ref<AiWorkflowVO[]>([]);
const workflowBindingSaving = ref<BindingScene>();
const workflowScenes: Array<{ label: string; value: BindingScene; description: string }> = [
  { label: '呼入语音', value: 'VOICE_INBOUND', description: 'DID/IVR 进入智能体时使用' },
  { label: '外呼语音', value: 'VOICE_OUTBOUND', description: '自动外呼客户接听后使用' },
  { label: '在线客服', value: 'ONLINE_CHAT', description: 'AI 在线接待会话使用' }
];
const emptyWorkflowBinding = (sceneType: BindingScene): AiAgentWorkflowBindingForm => ({
  sceneType,
  workflowVersionId: '',
  fallbackAction: 'DEFAULT_CONVERSATION',
  enabled: true
});
const workflowBindingForms = reactive<Record<BindingScene, AiAgentWorkflowBindingForm>>({
  VOICE_INBOUND: emptyWorkflowBinding('VOICE_INBOUND'),
  VOICE_OUTBOUND: emptyWorkflowBinding('VOICE_OUTBOUND'),
  ONLINE_CHAT: emptyWorkflowBinding('ONLINE_CHAT')
});
const ticketPolicyDefaults = (agentId: Id = ''): AiTicketPolicyVO => ({
  aiAgentId: agentId,
  enabled: false,
  creationMode: 'DRAFT_REVIEW',
  ticketTemplateId: undefined,
  triggerTypes: ['CALL_ENDED'],
  includeIntents: [],
  excludeIntents: [],
  confidenceThreshold: 0.8,
  missingRequiredAction: 'KEEP_DRAFT',
  duplicatePolicy: 'MERGE_PENDING',
  duplicateWindowHours: 24,
  afterCreateAction: 'CREATE_ONLY',
  customerSummaryEnabled: false,
  customerSummaryTemplateId: undefined,
  customerSummaryFieldCode: undefined,
  defaultValues: {}
});
const ticketPromptDefaults = (): AiTicketPromptVO => ({
  status: 'DEFAULT',
  promptContent: '',
  protocolVersion: 'AI_TICKET_JSON_V1',
  jsonSchema: '',
  safetyConstraints: '',
  availableVariables: [],
  requiredVariables: [],
  customPrompt: false
});
const ticketPolicy = ref<AiTicketPolicyVO>(ticketPolicyDefaults());
const ticketPrompt = ref<AiTicketPromptVO>(ticketPromptDefaults());
const customerSummaryFields = computed(() => {
  const template = customerTemplates.value.find((item) => String(item.id) === String(ticketPolicy.value.customerSummaryTemplateId));
  return (template?.fields || []).filter(
    (field) => field.enabled !== false && field.aiFillEnabled !== false && ['INPUT', 'TEXTAREA'].includes(field.fieldType)
  );
});
const handleCustomerSummaryTemplateChange = () => {
  if (!customerSummaryFields.value.some((field) => field.fieldCode === ticketPolicy.value.customerSummaryFieldCode)) {
    ticketPolicy.value.customerSummaryFieldCode = undefined;
  }
};
const promptVariableDescriptions: Record<string, string> = {
  agentName: '当前智能体名称，例如“售后服务助手”。',
  conversation: '本次通话的完整转写对话，包含客户与智能体的发言。',
  intent: '本次识别到的业务意图，例如“申请退款”或“产品咨询”。',
  customerProfile: '系统中已有的客户姓名、电话、客户类型及自定义资料。',
  ticketTemplateSchema: '所选工单模板的字段编码、名称、类型、选项及必填规则。',
  policyDefaults: '自动工单策略配置的默认字段值和业务默认项。',
  callContext: '通话 ID、呼入呼出方向、号码、时间、时长、线路及转人工情况。'
};
const controlTextVariables = [
  { value: 'agent.name', description: '当前智能体名称' },
  { value: 'customer.name', description: '客户姓名' },
  { value: 'customer.salutation', description: '根据客户姓名和性别生成的称呼，例如张先生' },
  { value: 'customer.phone', description: '客户电话号码' },
  { value: 'task.name', description: '当前外呼任务名称' },
  { value: 'call.direction', description: '通话方向：INBOUND 或 OUTBOUND' }
];
const endingScenes = [
  { key: 'consultation', label: '普通咨询答复后' },
  { key: 'query', label: '子流程查询成功后' },
  { key: 'ticket', label: '工单创建成功后' }
] as const;
const callPolicyDefaults = (): NonNullable<AiAgentForm['guidedCallPolicy']> => ({
  protect: true, maxQuestions: 2, handoffOnLimit: false, autoEnd: false,
  consultation: 'ASK', query: 'ASK', ticket: 'ASK', waitSeconds: 5, retries: 0, interruptible: true,
  question: '请问还有其他需要帮助的吗？', farewell: '感谢您的来电，再见！', guidance: ''
});
const defaults = (): AiAgentForm => ({
  agentCode: '',
  agentName: '',
  description: '',
  chatModelId: '',
  ticketAnalysisModelId: undefined,
  ticketAnalysisMaxTokens: undefined,
  ticketAnalysisFallback: false,
  systemPrompt: `你是 CallNexus智能体。请依据知识库准确回答，不要编造。
工作规则：
1. 优先根据系统提供的知识库内容回答。
2. 先归纳知识内容再回答用户问题，不要展示归纳或思考过程。
3. 直接回答，不要出现“根据知识库回答”等字眼。
4. 知识库中没有时，友善地回答用户问题，不要体现任何知识库字眼。
5. 纯文本输出，不要使用 Markdown、加粗、列表符号。`,
  welcomeMessage: '您好，我是 CallNexus智能体，请问有什么可以帮您？',
  retrievalMode: 'RAG',
  retrievalFailurePolicy: 'FALLBACK_MODEL',
  faqLearningEnabled: false,
  faqLearningKnowledgeBaseId: undefined,
  topK: 5,
  scoreThreshold: 0.5,
  faqScoreThreshold: 0.8,
  temperature: 0.2,
  maxOutputTokens: 2048,
  historyMessageLimit: 10,
  systemAssistant: false,
  enabled: true,
  voiceTransport: 'HTTP',
  voiceTransportWsUrl: '',
  guidedServiceEnabled: false,
  guidedTicketCreationMode: 'DRAFT_REVIEW',
  guidedConsultationAutoCreate: false,
  guidedConsultationTemplateId: 0,
  guidedHandoffQueueCode: '',
  guidedFaultHandoffTimeoutSeconds: 5,
  guidedCallPolicy: callPolicyDefaults(),
  guidedHandoffPhrases: '',
  guidedHandoffGuidance: '',
  bargeInEnabled: false,
  openingBargeInEnabled: false,
  bargeInMode: 'STANDARD',
  bargeInGraceMs: 500,
  bargeInStrategy: 'INTERRUPT',
  bargeInControlText: '您先别急，请让我把这段内容说明完，很快就好。',
  bargeInControlMaxCount: 2,
  bargeInControlCooldownMs: 5000,
  knowledgeBaseIds: []
});
const form = ref(defaults());
const promptEditorVisible = ref(false);
const promptEditorTab = ref('system');
const defaultBusinessPrompt = computed(() => form.value.guidedDefaultBusinessPrompt || agents.value[0]?.guidedDefaultBusinessPrompt || '');
const promptEditor = reactive({ systemPrompt: '', guidedBusinessPrompt: '', guidedHandoffGuidance: '', guidedConfirmationPhrases: '' });
const openPromptEditor = (tab: string) => {
  promptEditorTab.value = tab;
  promptEditor.systemPrompt = form.value.systemPrompt || '';
  promptEditor.guidedBusinessPrompt = form.value.guidedBusinessPrompt || '';
  promptEditor.guidedHandoffGuidance = form.value.guidedHandoffGuidance || '';
  promptEditor.guidedConfirmationPhrases = form.value.guidedConfirmationPhrases || '';
  promptEditorVisible.value = true;
};
const applyPromptEditor = () => {
  Object.assign(form.value, promptEditor);
  promptEditorVisible.value = false;
};
const numericValue = (value: unknown, fallback: number) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};
const load = async () => {
  const [a, m, k, w] = await Promise.all([listAiAgents(), listAiModels('CHAT'), listKnowledgeBases(), listAiWorkflows()]);
  agents.value = a.data || [];
  chatModels.value = m.data || [];
  bases.value = (k.data || []).filter((item) => item.enabled);
  workflowOptions.value = (w.data || []).filter((item) => item.enabled && item.publishedVersionId);
};
const edit = async (row?: AiAgentVO) => {
  activeTab.value = 'basic';
  guidedTab.value = row?.guidedServiceEnabled ? 'handoff' : 'capabilities';
  form.value = row
    ? {
        ...row,
        scoreThreshold: numericValue(row.scoreThreshold, 0.5),
        faqScoreThreshold: numericValue(row.faqScoreThreshold, 0.8),
        temperature: numericValue(row.temperature, 0.2),
        guidedFaultHandoffTimeoutSeconds: numericValue(row.guidedFaultHandoffTimeoutSeconds, 5),
        guidedHandoffMediaId: row.guidedHandoffMediaId && String(row.guidedHandoffMediaId) !== '0' ? String(row.guidedHandoffMediaId) : undefined,
        guidedCallPolicy: { ...callPolicyDefaults(), ...row.guidedCallPolicy },
        bargeInEnabled: Boolean(row.bargeInEnabled),
        openingBargeInEnabled: Boolean(row.openingBargeInEnabled),
        bargeInMode: row.bargeInMode || 'STANDARD',
        bargeInGraceMs: numericValue(row.bargeInGraceMs, 500),
        bargeInStrategy: row.bargeInStrategy || 'INTERRUPT',
        bargeInControlText: row.bargeInControlText || '您先别急，请让我把这段内容说明完，很快就好。',
        bargeInControlMaxCount: numericValue(row.bargeInControlMaxCount, 2),
        bargeInControlCooldownMs: numericValue(row.bargeInControlCooldownMs, 5000),
        guidedConsultationTemplateId: row.guidedConsultationTemplateId ?? 0,
        knowledgeBaseIds: [...row.knowledgeBaseIds]
      }
    : defaults();
  drawer.value = true;
  ticketPolicy.value = ticketPolicyDefaults(row?.id);
  ticketPrompt.value = ticketPromptDefaults();
  promptVersions.value = [];
  promptVersionName.value = '';
  resetWorkflowBindings();
  if (row?.id) await Promise.all([loadTicketConfiguration(row.id), loadWorkflowBindings(row.id)]);
};
const resetWorkflowBindings = () =>
  workflowScenes.forEach((scene) => Object.assign(workflowBindingForms[scene.value], emptyWorkflowBinding(scene.value)));
const loadWorkflowBindings = async (agentId: Id) => {
  resetWorkflowBindings();
  const bindings = (await listAiAgentWorkflowBindings(agentId)).data || [];
  bindings.forEach((binding) =>
    Object.assign(workflowBindingForms[binding.sceneType], {
      sceneType: binding.sceneType,
      workflowVersionId: binding.workflowVersionId,
      fallbackAction: binding.fallbackAction,
      enabled: binding.enabled
    })
  );
};
const workflowOptionsForScene = (scene: BindingScene) =>
  workflowOptions.value.filter((item) => item.sceneType === 'COMMON' || item.sceneType === scene);
const saveWorkflowBinding = async (scene: BindingScene) => {
  if (!form.value.id) return;
  workflowBindingSaving.value = scene;
  try {
    const binding = workflowBindingForms[scene];
    if (binding.workflowVersionId) await saveAiAgentWorkflowBinding(form.value.id, binding);
    else await deleteAiAgentWorkflowBinding(form.value.id, scene);
    proxy?.$modal.msgSuccess(binding.workflowVersionId ? '智能体编排绑定已保存' : '已恢复普通智能体对话');
    await loadWorkflowBindings(form.value.id);
  } finally {
    workflowBindingSaving.value = undefined;
  }
};
const loadTicketConfiguration = async (agentId: Id) => {
  const [policyResult, promptResult, versionsResult, templatesResult, customerTemplatesResult, skillGroupsResult] = await Promise.all([
    getAiTicketPolicy(agentId),
    getAiTicketPrompt(agentId),
    listAiTicketPromptVersions(agentId),
    listFormTemplates('TICKET'),
    listFormTemplates('CUSTOMER'),
    listSkillGroups()
  ]);
  ticketPolicy.value = { ...ticketPolicyDefaults(agentId), ...(policyResult.data || {}) };
  ticketPrompt.value = { ...ticketPromptDefaults(), ...(promptResult.data || {}) };
  promptVersionName.value = ticketPrompt.value.versionName || '';
  promptVersions.value = versionsResult.data || [];
  ticketTemplates.value = (templatesResult.data || []).filter((item) => item.enabled);
  customerTemplates.value = (customerTemplatesResult.data || []).filter((item) => item.enabled);
  ticketSkillGroups.value = (skillGroupsResult.data || []).filter((item) => item.enabled);
};
const saveTicketPolicy = async () => {
  if (!form.value.id) return;
  ticketSaving.value = true;
  try {
    const { id, aiAgentId, activePromptVersionId, version, ...payload } = ticketPolicy.value;
    await saveAiTicketPolicy(form.value.id, payload);
    proxy?.$modal.msgSuccess('智能体总结配置已保存');
    await loadTicketConfiguration(form.value.id);
  } finally {
    ticketSaving.value = false;
  }
};
const saveTicketPrompt = async () => {
  if (!form.value.id) return;
  promptSaving.value = true;
  try {
    await saveAiTicketPromptDraft(form.value.id, { promptContent: ticketPrompt.value.promptContent, versionName: promptVersionName.value });
    proxy?.$modal.msgSuccess('提示词草稿已保存');
    await loadTicketConfiguration(form.value.id);
  } finally {
    promptSaving.value = false;
  }
};
const validateTicketPrompt = async () => {
  if (!form.value.id) return;
  const result = await validateAiTicketPrompt(form.value.id, {
    promptContent: ticketPrompt.value.promptContent,
    versionName: promptVersionName.value
  });
  if (!result.data.valid) {
    proxy?.$modal.msgError(result.data.errors.join('；'));
    return;
  }
  promptPreview.value = result.data.compiledPreview || '';
  promptPreviewVisible.value = true;
};
const publishTicketPrompt = async () => {
  if (!form.value.id) return;
  await proxy?.$modal.confirm('发布后，新生成的工单草稿将使用该版本。确认发布吗？');
  promptPublishing.value = true;
  try {
    await saveAiTicketPromptDraft(form.value.id, { promptContent: ticketPrompt.value.promptContent, versionName: promptVersionName.value });
    await publishAiTicketPrompt(form.value.id);
    proxy?.$modal.msgSuccess('提示词版本已发布');
    await loadTicketConfiguration(form.value.id);
  } finally {
    promptPublishing.value = false;
  }
};
const restoreTicketPrompt = async () => {
  if (!form.value.id) return;
  await proxy?.$modal.confirm('确认使用系统默认提示词覆盖当前未发布草稿吗？');
  await restoreDefaultAiTicketPrompt(form.value.id);
  await loadTicketConfiguration(form.value.id);
};
const insertPromptVariable = (variable: string) => {
  const token = `{{${variable}}}`;
  ticketPrompt.value.promptContent = `${ticketPrompt.value.promptContent}${ticketPrompt.value.promptContent.endsWith('\n') ? '' : '\n'}${token}`;
};
const formatPromptVariable = (variable: string) => `{{${variable}}}`;
const insertControlTextVariable = (variable: string) => {
  form.value.bargeInControlText = `${form.value.bargeInControlText || ''}{{${variable}}}`;
};
const promptStatusLabel = (status: string) =>
  ({ DEFAULT: '系统默认', DRAFT: '未发布草稿', PUBLISHED: '已发布', ARCHIVED: '历史版本' })[status] || status;
const openTest = (row: AiAgentVO) => {
  testAgent.value = row;
  testVisible.value = true;
};
const testSaved = async (savedAgent: AiAgentVO) => {
  testAgent.value = savedAgent;
  await load();
};
const save = async () => {
  const policy = form.value.guidedCallPolicy;
  if (form.value.guidedServiceEnabled && policy?.autoEnd && (!policy.question.trim() || !policy.farewell.trim())) {
    activeTab.value = 'guided';
    guidedTab.value = 'ending';
    proxy?.$modal.msgWarning('请填写结束询问和文字结束语');
    return;
  }
  const payload: AiAgentForm = {
    ...form.value,
    ticketAnalysisModelId: form.value.ticketAnalysisModelId || undefined,
    ticketAnalysisFallback: Boolean(
      form.value.ticketAnalysisModelId && String(form.value.ticketAnalysisModelId) !== String(form.value.chatModelId) && form.value.ticketAnalysisFallback
    ),
    scoreThreshold: numericValue(form.value.scoreThreshold, 0.5),
    faqScoreThreshold: numericValue(form.value.faqScoreThreshold, 0.8),
    temperature: numericValue(form.value.temperature, 0.2),
    guidedFaultHandoffTimeoutSeconds: numericValue(form.value.guidedFaultHandoffTimeoutSeconds, 5),
    guidedHandoffMediaId: form.value.guidedHandoffMediaId || 0,
    bargeInGraceMs: numericValue(form.value.bargeInGraceMs, 500),
    bargeInControlMaxCount: numericValue(form.value.bargeInControlMaxCount, 2),
    bargeInControlCooldownMs: numericValue(form.value.bargeInControlCooldownMs, 5000)
  };
  delete payload.guidedSystemInstructions;
  delete payload.guidedDefaultBusinessPrompt;
  if (payload.retrievalFailurePolicy !== 'FALLBACK_MODEL') {
    payload.faqLearningEnabled = false;
    payload.faqLearningKnowledgeBaseId = undefined;
  }
  if (payload.guidedServiceEnabled && !payload.guidedHandoffQueueCode) {
    activeTab.value = 'guided';
    guidedTab.value = 'handoff';
    proxy?.$modal.msgWarning('请选择已启用的人工队列');
    return;
  }
  payload.id ? await updateAiAgent(payload.id, payload) : await createAiAgent(payload);
  drawer.value = false;
  proxy?.$modal.msgSuccess('保存成功');
  await load();
};
const toggle = async (row: AiAgentVO) => {
  await setAiAgentEnabled(row.id, !row.enabled);
  await load();
};
const remove = async (row: AiAgentVO) => {
  await proxy?.$modal.confirm(`确认删除助手“${row.agentName}”吗？`);
  await deleteAiAgent(row.id);
  await load();
};
onMounted(load);
</script>
<style scoped lang="scss">
:global(.ai-agent-edit-drawer .el-drawer__header) {
  margin-bottom: 0;
  padding: 14px 20px 10px;
}

:global(.ai-agent-edit-drawer .el-drawer__title) {
  color: #303133;
  font-size: 15px;
  font-weight: 500;
}

:global(.ai-agent-edit-drawer .el-drawer__body) {
  padding: 10px 18px 8px;
  background: #f7f8fa;
  font-size: 12px;
}

:global(.ai-agent-edit-drawer .el-drawer__footer) {
  padding: 10px 18px 14px;
}

.agent-edit-form {
  min-height: 100%;
  font-size: 12px;

  :deep(.el-form-item) {
    margin-bottom: 14px;
  }

  :deep(.el-form-item__label) {
    color: #606266;
    font-size: 12px;
    font-weight: 400;
    line-height: 32px;
  }

  :deep(.el-input__inner),
  :deep(.el-textarea__inner),
  :deep(.el-select__selected-item),
  :deep(.el-select__placeholder) {
    font-size: 12px;
    font-weight: 400;
  }

  :deep(.el-switch__label) {
    font-size: 12px;
    font-weight: 400;
  }

  :deep(.el-radio__label),
  :deep(.el-checkbox__label) {
    font-size: 12px;
    font-weight: 400;
  }
}

.agent-config-tabs {
  :deep(.el-tabs__header) {
    margin: 0 0 12px;
    padding: 0 2px;
  }

  :deep(.el-tabs__nav-wrap::after) {
    height: 1px;
    background: #ebeef5;
  }

  :deep(.el-tabs__item) {
    height: 36px;
    padding: 0 14px;
    color: #909399;
    font-size: 13px;
    font-weight: 400;
  }

  :deep(.el-tabs__item.is-active) {
    color: var(--el-color-primary);
    font-weight: 500;
  }

  :deep(.el-tabs__content) {
    padding: 0 2px 8px;
  }
}

.edit-section {
  margin-bottom: 12px;
  padding: 12px 14px 4px;
  border: 1px solid #ebeef5;
  border-radius: 8px;
  background: #fff;
}

.edit-section-title {
  margin-bottom: 10px;
  color: #606266;
  font-size: 13px;
  font-weight: 500;
}

.guided-settings { container-type: inline-size; }
.ending-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(185px, 1fr)); gap: 0 16px; }
.guided-tabs > :deep(.el-tabs__header) { margin: 0 0 12px; padding: 0 10px; border: 1px solid var(--el-border-color-lighter); border-radius: 8px; background: var(--el-bg-color); }
.guided-tabs > :deep(.el-tabs__header .el-tabs__item) { height: 34px; font-size: 12px; font-weight: 400; }
.guided-tabs > :deep(.el-tabs__header .el-tabs__item.is-disabled) { color: var(--el-text-color-disabled); }
.guided-grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 12px; }
.guided-card.edit-section { margin-bottom: 12px; padding: 12px 14px; background: var(--el-bg-color); }
.guided-card :deep(.el-form-item) { margin-top: 10px; margin-bottom: 0; }
.guided-card :deep(.el-select) { width: 100%; }
.guided-toggle { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.guided-toggle :deep(.el-switch) { flex-shrink: 0; height: 22px; }
.guided-title, .guided-subtitle { margin: 0; color: var(--el-text-color-primary); font-size: 13px; font-weight: 500; line-height: 20px; }
.guided-subtitle { font-size: 12px; }
.guided-note { margin: 4px 0 0; color: var(--el-text-color-secondary); font-size: 12px; line-height: 1.55; }
.guided-prompt-button, .guided-ticket-grid { margin-top: 12px; }
.guided-rule { min-width: 0; padding: 10px 12px; border: 1px solid var(--el-border-color-lighter); border-radius: 8px; background: var(--el-fill-color-lighter); }
.guided-capability-list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px 12px; margin: 10px 0 0; }
.guided-capability-list > div { min-width: 0; padding: 7px 10px; border-radius: 6px; background: var(--el-fill-color-lighter); }
.guided-capability-list dt { color: var(--el-text-color-primary); font-size: 12px; font-weight: 500; }
.guided-capability-list dd { margin: 2px 0 0; color: var(--el-text-color-secondary); font-size: 12px; line-height: 1.55; }
@container (max-width: 620px) {
  .guided-grid, .guided-capability-list { grid-template-columns: minmax(0, 1fr); }
}

.switch-block,
.barge-in-setting {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  width: 100%;
}

.field-hint {
  margin: 6px 0 0;
  color: #909399;
  font-size: 11px;
  font-weight: 400;
  line-height: 1.55;
}

.workflow-binding-row {
  display: grid;
  grid-template-columns: 180px minmax(260px, 1fr) 170px 90px 72px;
  gap: 12px;
  align-items: center;
  padding: 14px 0;
  border-bottom: 1px solid #ebeef5;
}

.workflow-binding-row:last-child {
  border-bottom: 0;
}

.workflow-scene {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.workflow-scene span {
  color: #909399;
  font-size: 12px;
}

.ticket-section-title,
.section-actions,
.prompt-variable-list {
  display: flex;
  align-items: center;
}

.prompt-variable-help {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px 14px;
  margin-top: 12px;
  padding: 12px 14px;
  border: 1px solid #e4eaf2;
  border-radius: 10px;
  background: #f5f7fa;
}

.prompt-variable-help-item {
  display: grid;
  grid-template-columns: max-content 1fr max-content;
  gap: 8px;
  align-items: start;
  color: #68758a;
  font-size: 12px;
  line-height: 1.55;

  code {
    color: var(--el-color-primary);
    font-family: Consolas, monospace;
  }
}

@media (max-width: 900px) {
  .prompt-variable-help {
    grid-template-columns: 1fr;
  }
}

.ticket-section-title {
  justify-content: space-between;
}

.customer-summary-config {
  margin: 2px 0 14px;
  padding: 12px 14px 0;
  border: 1px solid #e4eaf2;
  border-radius: 10px;
  background: #f5f7fa;
}

.customer-summary-heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 12px;

  > .customer-summary-description {
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-width: 0;
  }

  .customer-summary-description > span {
    color: #303133;
    font-size: 13px;
  }

  .customer-summary-description > small {
    color: #909399;
    font-size: 11px;
    line-height: 1.5;
  }

  > .customer-summary-switch {
    flex: 0 0 auto;
  }
}

.section-actions {
  justify-content: flex-end;
  gap: 8px;
  margin: 4px 0 12px;
}

.prompt-editor-wrap {
  width: 100%;
}

.prompt-variable-list {
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 10px;
}

.variable-tag {
  cursor: pointer;
  font-family: Consolas, monospace;
}

.readonly-protocol {
  max-height: 360px;
  margin: 0;
  padding: 14px;
  overflow: auto;
  border: 1px solid #e4eaf2;
  border-radius: 8px;
  background: #f7f9fc;
  color: #44546a;
  font:
    12px/1.65 Consolas,
    monospace;
  white-space: pre-wrap;
}
</style>
