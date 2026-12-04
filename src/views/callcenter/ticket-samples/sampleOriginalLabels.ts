import type { FormField } from '@/api/callcenter/form-template/types';
import type { TicketSample } from '@/api/callcenter/ticket/samples';

type SampleOrigin = Pick<TicketSample, 'sourceKey' | 'categoryField' | 'topicField' | 'originalCategory' | 'originalTopic'>;

export function sampleOriginalLabels(sample: SampleOrigin, fields: FormField[]) {
  const { sourceKey, categoryField, topicField, originalCategory, originalTopic } = sample;
  if (!sourceKey.startsWith('TICKET:') && !sourceKey.startsWith('TEST_TICKET:')) {
    return { category: originalCategory, topic: originalTopic };
  }

  const categoryOptions = fields.find((field) => field.fieldCode === categoryField)?.options || [];
  const topicOptions = fields.find((field) => field.fieldCode === topicField)?.options || [];
  const category = categoryOptions.find((option) => option.value === originalCategory)?.label || originalCategory;
  const matches = topicOptions.filter((option) => option.value === originalTopic);
  const topicOption = matches.find((option) => option.parentOptionValues?.includes(originalCategory))
    || matches.find((option) => !option.parentOptionValues?.length);
  return { category, topic: topicOption?.label || originalTopic };
}
