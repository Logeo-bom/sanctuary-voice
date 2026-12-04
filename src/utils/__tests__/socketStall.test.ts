import { describe, expect, it } from 'vitest';
import {
  shouldForceStallReconnect,
  STALL_INBOUND_TIMEOUT_MS,
  STALL_AUDIO_ACTIVE_WINDOW_MS,
} from '../socketStall';

const healthy = {
  socketOpen: true,
  isReconnecting: false,
  msSinceLastInbound: 500,
  msSinceLastAudioSent: 200,
};

describe('shouldForceStallReconnect', () => {
  it('does not reconnect a healthy, actively-streaming socket', () => {
    expect(shouldForceStallReconnect(healthy)).toBe(false);
  });

  it('forces a reconnect when audio is flowing but nothing has come back past the timeout', () => {
    expect(
      shouldForceStallReconnect({
        ...healthy,
        msSinceLastInbound: STALL_INBOUND_TIMEOUT_MS + 1,
        msSinceLastAudioSent: 300,
      })
    ).toBe(true);
  });

  it('does not reconnect when the mic is idle (no audio sent recently), even if inbound is silent', () => {
    // A long silent prayer: we are not pushing audio, so silence from Deepgram is expected.
    expect(
      shouldForceStallReconnect({
        ...healthy,
        msSinceLastInbound: STALL_INBOUND_TIMEOUT_MS + 5000,
        msSinceLastAudioSent: STALL_AUDIO_ACTIVE_WINDOW_MS + 1000,
      })
    ).toBe(false);
  });

  it('does not reconnect a socket that is already closed', () => {
    expect(
      shouldForceStallReconnect({
        ...healthy,
        socketOpen: false,
        msSinceLastInbound: STALL_INBOUND_TIMEOUT_MS + 1,
      })
    ).toBe(false);
  });

  it('does not reconnect while a reconnect is already in progress', () => {
    expect(
      shouldForceStallReconnect({
        ...healthy,
        isReconnecting: true,
        msSinceLastInbound: STALL_INBOUND_TIMEOUT_MS + 1,
      })
    ).toBe(false);
  });

  it('does not fire a moment before the inbound timeout elapses', () => {
    expect(
      shouldForceStallReconnect({ ...healthy, msSinceLastInbound: STALL_INBOUND_TIMEOUT_MS - 1 })
    ).toBe(false);
  });
});
