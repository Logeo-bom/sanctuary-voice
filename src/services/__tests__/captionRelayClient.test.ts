import { afterEach, describe, expect, it, vi } from 'vitest';
import { CaptionListenerPoller, type RelaySegment } from '../captionRelayClient';

// Drives the poller's single-poll path directly (deterministic, no timers) to verify the
// connection-health signal a congregant relies on when their own phone loses the network.
async function pollOnce(poller: CaptionListenerPoller): Promise<void> {
  // `poll` is private; the listener view only ever triggers it via start()/setInterval.
  await (poller as unknown as { poll: () => Promise<void> }).poll();
}

function okResponse(body: unknown) {
  return { ok: true, json: async () => body } as Response;
}

describe('CaptionListenerPoller connection signal', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('reports disconnected only after several consecutive failures, then recovery once', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const onSegments = vi.fn();
    const onActive = vi.fn();
    const onConnection = vi.fn();
    const poller = new CaptionListenerPoller('svc_test', onSegments, onActive, onConnection);

    // One failure should NOT trip the warning (threshold is 3).
    fetchMock.mockRejectedValueOnce(new Error('offline'));
    await pollOnce(poller);
    expect(onConnection).not.toHaveBeenCalled();

    // Two more failures reach the threshold → disconnected fires exactly once.
    fetchMock.mockRejectedValueOnce(new Error('offline'));
    fetchMock.mockRejectedValueOnce(new Error('offline'));
    await pollOnce(poller);
    await pollOnce(poller);
    expect(onConnection).toHaveBeenCalledTimes(1);
    expect(onConnection).toHaveBeenLastCalledWith(false);

    // Still down: another failure does not re-fire.
    fetchMock.mockRejectedValueOnce(new Error('offline'));
    await pollOnce(poller);
    expect(onConnection).toHaveBeenCalledTimes(1);

    // A successful poll recovers → reconnected fires once.
    fetchMock.mockResolvedValueOnce(okResponse({ active: true, segments: [] }));
    await pollOnce(poller);
    expect(onConnection).toHaveBeenCalledTimes(2);
    expect(onConnection).toHaveBeenLastCalledWith(true);
  });

  it('treats a non-ok HTTP response as a failed poll', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const onConnection = vi.fn();
    const poller = new CaptionListenerPoller('svc_test', vi.fn(), vi.fn(), onConnection);

    fetchMock.mockResolvedValue({ ok: false, json: async () => ({}) } as Response);
    await pollOnce(poller);
    await pollOnce(poller);
    await pollOnce(poller);
    expect(onConnection).toHaveBeenCalledWith(false);
  });

  it('delivers new segments and keeps the connection reported healthy', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const onSegments = vi.fn();
    const onConnection = vi.fn();
    const poller = new CaptionListenerPoller('svc_test', onSegments, vi.fn(), onConnection);

    const segment: RelaySegment = {
      id: 'seg1',
      timestamp: 1000,
      speakerLabel: 'Speaker',
      originalText: 'hola',
      translatedText: 'hello',
      sourceLanguageName: 'Spanish',
    };
    fetchMock.mockResolvedValueOnce(okResponse({ active: true, segments: [segment] }));
    await pollOnce(poller);

    expect(onSegments).toHaveBeenCalledWith([segment]);
    // A healthy first poll never needs to announce "connected" (it was never down).
    expect(onConnection).not.toHaveBeenCalled();
  });
});
