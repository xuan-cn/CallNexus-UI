export function testOperationState(status: string | undefined, hasText: boolean, busy: boolean) {
  const active = Boolean(status) && !['COMPLETED', 'TRANSFERRED', 'FAILED', 'TERMINATED'].includes(status!);
  return {
    send: !busy && ['WAITING_INPUT', 'WAITING_DTMF', 'WAITING_SUBFLOW_INPUT', 'WAITING_SPOKEN_DIGITS'].includes(status || '') && hasText,
    interrupt: !busy && status === 'WAITING_TTS' && hasText,
    playbackCompleted: !busy && status === 'WAITING_TTS',
    silence: !busy && (status === 'WAITING_INPUT' || status === 'WAITING_DTMF'),
    stop: !busy && active
  };
}
