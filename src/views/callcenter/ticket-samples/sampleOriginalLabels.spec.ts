import { describe, expect, it } from 'vitest';
import type { FormField } from '@/api/callcenter/form-template/types';
import { sampleOriginalLabels } from './sampleOriginalLabels';

describe('sample original labels', () => {
  const fields: FormField[] = [
    { fieldCode: 'category', fieldName: '类别', fieldType: 'SELECT', required: true, options: [{ value: 'repair', label: '业务报修' }] },
    {
      fieldCode: 'topic', fieldName: '主题', fieldType: 'SELECT', required: true, parentFieldCode: 'category',
      options: [
        { value: 'assistance', label: '其他协助', parentOptionValues: ['other'] },
        { value: 'assistance', label: '协助停水', parentOptionValues: ['repair'] }
      ]
    }
  ];
  const sample = { sourceKey: 'TEST_TICKET:1', categoryField: 'category', topicField: 'topic', originalCategory: 'repair', originalTopic: 'assistance' };
  const labels = { category: '业务报修', topic: '协助停水' };

  it('uses template labels and parent category for test and production feedback samples', () => {
    expect(sampleOriginalLabels(sample, fields)).toEqual(labels);
    expect(sampleOriginalLabels({ ...sample, sourceKey: 'TICKET:1' }, fields)).toEqual(labels);
  });

  it('preserves imported labels and falls back to raw values when the mapping is missing', () => {
    const original = { category: 'repair', topic: 'assistance' };
    expect(sampleOriginalLabels({ ...sample, sourceKey: 'XLSX:1' }, fields)).toEqual(original);
    expect(sampleOriginalLabels(sample, [])).toEqual(original);
    expect(sampleOriginalLabels({ ...sample, originalCategory: 'unknown' }, fields)).toEqual({ category: 'unknown', topic: 'assistance' });
  });
});
