import type { AiCallTranscriptSegmentVO } from '@/api/callcenter/ai-speech/types';

const toTime = (segment: AiCallTranscriptSegmentVO) => {
  if (segment.messageTime) {
    const ms = Date.parse(String(segment.messageTime));
    if (!Number.isNaN(ms)) return ms;
  }
  if (segment.startMs != null && Number.isFinite(Number(segment.startMs))) {
    return Number(segment.startMs);
  }
  return Number.MAX_SAFE_INTEGER;
};

/** AI 腿与人工腿统一时间序；无时间戳时退回句序/id */
export const sortTranscriptSegments = (segments: AiCallTranscriptSegmentVO[]) =>
  [...segments].sort((left, right) => {
    const leftTime = toTime(left);
    const rightTime = toTime(right);
    if (leftTime !== rightTime) return leftTime - rightTime;
    const leftIndex = left.sentenceIndex ?? 0;
    const rightIndex = right.sentenceIndex ?? 0;
    if (leftIndex !== rightIndex) return leftIndex - rightIndex;
    return String(left.id || '').localeCompare(String(right.id || ''));
  });
