import type { Component } from 'vue';
import type { IvrPropertyEditorType } from '../nodeRegistry';
import ExtensionInputEditor from './ExtensionInputEditor.vue';
import MediaSelectEditor from './MediaSelectEditor.vue';
import QueueSelectEditor from './QueueSelectEditor.vue';
import BusinessHoursSelectEditor from './BusinessHoursSelectEditor.vue';
import CallerNumberListSelectEditor from './CallerNumberListSelectEditor.vue';
import VoiceMailSelectEditor from './VoiceMailSelectEditor.vue';
import AiAgentSelectEditor from './AiAgentSelectEditor.vue';
import ExternalNumberGroupEditor from './ExternalNumberGroupEditor.vue';
import TextAreaEditor from './TextAreaEditor.vue';
import NumberInputEditor from './NumberInputEditor.vue';

const propertyEditorRegistry: Record<IvrPropertyEditorType, Component> = {
  MEDIA_SELECT: MediaSelectEditor,
  NUMBER_INPUT: NumberInputEditor,
  TEXTAREA: TextAreaEditor,
  EXTENSION_INPUT: ExtensionInputEditor,
  QUEUE_SELECT: QueueSelectEditor,
  BUSINESS_HOURS_SELECT: BusinessHoursSelectEditor,
  CALLER_NUMBER_LIST_SELECT: CallerNumberListSelectEditor,
  VOICEMAIL_SELECT: VoiceMailSelectEditor,
  AI_AGENT_SELECT: AiAgentSelectEditor,
  EXTERNAL_NUMBER_GROUP: ExternalNumberGroupEditor
};

export const getIvrPropertyEditor = (type: IvrPropertyEditorType): Component | undefined => propertyEditorRegistry[type];
