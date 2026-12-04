// Detects a silently half-open Deepgram live socket: the WebSocket is still OPEN (so no `onclose`
// fires and the normal reconnect path never triggers), audio is actively being sent, yet Deepgram
// has returned nothing for too long. On a real sermon that means captions have silently frozen.
// Pure decision logic so the watchdog in deepgramLiveWebSocket.ts stays trivial and this stays tested.

export interface SocketStallInput {
  socketOpen: boolean;
  isReconnecting: boolean;
  // Time since the last inbound message of any kind from the socket, in ms.
  msSinceLastInbound: number;
  // Time since we last actually sent audio frames, in ms.
  msSinceLastAudioSent: number;
}

// Audio must have been sent this recently for silence to count as a stall (vs. the mic simply being
// idle). A little longer than the audio chunk cadence so a brief gap isn't mistaken for a stall.
export const STALL_AUDIO_ACTIVE_WINDOW_MS = 4000;
// How long the socket may stay open with audio flowing but zero inbound data before we treat it as
// half-open and force a reconnect. Generous enough to tolerate a long spoken pause.
export const STALL_INBOUND_TIMEOUT_MS = 12000;

export function shouldForceStallReconnect(input: SocketStallInput): boolean {
  if (!input.socketOpen || input.isReconnecting) return false;
  const audioFlowing = input.msSinceLastAudioSent < STALL_AUDIO_ACTIVE_WINDOW_MS;
  const inboundSilent = input.msSinceLastInbound >= STALL_INBOUND_TIMEOUT_MS;
  return audioFlowing && inboundSilent;
}
