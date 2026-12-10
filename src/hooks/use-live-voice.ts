import { useCallback, useEffect, useRef, useState } from "react";

export type LiveEvent = {
  type: string;
  reason?: string;
  recoverable?: boolean;
  attempt?: number;
  error?: { message?: string };
  usage?: { seconds?: number };
  finalized?: boolean;
  transport?: { type?: string; sdp?: string };
  [key: string]: unknown;
};

type LiveState = {
  status: "idle" | "connecting" | "connected" | "reconnecting" | "stopping" | "closed";
  error: string | null;
  hasConnected: boolean;
  finalized: boolean | null;
  muted: boolean;
  playbackBlocked: boolean;
};

const initialState: LiveState = {
  status: "idle",
  error: null,
  hasConnected: false,
  finalized: null,
  muted: false,
  playbackBlocked: false,
};

const RECOVERABLE_CLOSE_REASONS = new Set([
  "gateway_disconnected",
  "gateway_shutdown",
  "heartbeat_timeout",
  "initial_heartbeat_timeout",
]);

const RECONNECT_DELAYS_MS = [800, 2_000, 4_000] as const;
const STABLE_CONNECTION_RESET_MS = 10_000;
const HEARTBEAT_INTERVAL_MS = 1_500;
const HEARTBEAT_ACK_TIMEOUT_MS = 25_000;
const MEDIA_DISCONNECT_TIMEOUT_MS = 15_000;
const ICE_RESTART_AFTER_MS = 4_000;
const ICE_CANDIDATE_SETTLE_MS = 350;

export function useLiveVoice(
  options: {
    url?: string;
    autoReconnect?: boolean;
    maxReconnectAttempts?: number;
    onEvent?: (event: LiveEvent) => void | Promise<void>;
    startPayload?: (meta?: { resume?: boolean }) => Promise<Record<string, unknown>>;
  } = {},
) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const controller = useRef<ReturnType<typeof createLiveVoice> | null>(null);
  const mounted = useRef(false);
  const latest = useRef(options);
  const manualStopRef = useRef(false);
  const hasEverConnectedRef = useRef(false);
  const mutedRef = useRef(false);
  const reconnectAttemptsRef = useRef(0);
  const recoverableDropRef = useRef(false);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const stableTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [call, setCall] = useState(initialState);

  useEffect(() => {
    latest.current = options;
  });

  const clearTimers = useCallback(() => {
    if (reconnectTimerRef.current !== undefined) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = undefined;
    }
    if (stableTimerRef.current !== undefined) {
      clearTimeout(stableTimerRef.current);
      stableTimerRef.current = undefined;
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      manualStopRef.current = true;
      clearTimers();
      const voice = controller.current;
      controller.current = null;
      voice?.stop();
    };
  }, [clearTimers]);

  const dispatchUserEvent = useCallback((event: LiveEvent) => {
    try {
      void Promise.resolve(latest.current.onEvent?.(event)).catch((error) => {
        console.error("Live UI event handler failed", error);
      });
    } catch (error) {
      console.error("Live UI event handler failed", error);
    }
  }, []);

  const launchConnection = useCallback(
    (resume: boolean) => {
      if (!mounted.current || controller.current || manualStopRef.current) return;
      const audio = audioRef.current;
      if (!audio) {
        setCall((previous) => ({ ...previous, error: "Voice playback is not mounted." }));
        return;
      }
      let endpoint: URL;
      try {
        endpoint = new URL(latest.current.url ?? "/api/live", window.location.href);
        if (endpoint.protocol === "https:") endpoint.protocol = "wss:";
        if (endpoint.protocol === "http:") endpoint.protocol = "ws:";
      } catch {
        setCall((previous) => ({ ...previous, error: "Invalid voice connection URL." }));
        return;
      }

      recoverableDropRef.current = false;
      const voice = createLiveVoice({
        url: endpoint.href,
        audio,
        initialMuted: mutedRef.current,
        startPayload: async () => (await latest.current.startPayload?.({ resume })) ?? {},
        onEvent(event) {
          if (!mounted.current || controller.current !== voice) return;
          const autoReconnect = latest.current.autoReconnect === true;
          const maxAttempts = latest.current.maxReconnectAttempts ?? RECONNECT_DELAYS_MS.length;

          if (event.type === "app.connected") {
            hasEverConnectedRef.current = true;
            recoverableDropRef.current = false;
            if (stableTimerRef.current !== undefined) clearTimeout(stableTimerRef.current);
            stableTimerRef.current = setTimeout(() => {
              reconnectAttemptsRef.current = 0;
            }, STABLE_CONNECTION_RESET_MS);
            setCall((previous) => ({
              ...previous,
              status: "connected",
              hasConnected: true,
              error: null,
            }));
          } else if (event.type === "app.stopping") {
            if (!recoverableDropRef.current) {
              setCall((previous) => ({
                ...previous,
                status: "stopping",
                playbackBlocked: false,
              }));
            }
          } else if (event.type === "app.closed") {
            controller.current = null;
            if (stableTimerRef.current !== undefined) {
              clearTimeout(stableTimerRef.current);
              stableTimerRef.current = undefined;
            }
            const canRetry =
              autoReconnect &&
              !manualStopRef.current &&
              hasEverConnectedRef.current &&
              (recoverableDropRef.current || event.recoverable === true) &&
              reconnectAttemptsRef.current < maxAttempts;

            if (canRetry) {
              reconnectAttemptsRef.current += 1;
              const attempt = reconnectAttemptsRef.current;
              const delayMs =
                RECONNECT_DELAYS_MS[attempt - 1] ??
                RECONNECT_DELAYS_MS[RECONNECT_DELAYS_MS.length - 1]!;
              setCall((previous) => ({
                ...previous,
                status: "reconnecting",
                error: null,
                playbackBlocked: false,
              }));
              dispatchUserEvent({ type: "app.reconnecting", attempt });
              reconnectTimerRef.current = setTimeout(() => {
                reconnectTimerRef.current = undefined;
                launchConnection(true);
              }, delayMs);
              return;
            }

            const exhaustedReconnects =
              autoReconnect &&
              !manualStopRef.current &&
              hasEverConnectedRef.current &&
              (recoverableDropRef.current || event.recoverable === true);

            setCall((previous) => ({
              ...previous,
              status: "closed",
              muted: false,
              playbackBlocked: false,
              finalized: event.finalized === true,
              error: exhaustedReconnects
                ? "Voice connection dropped. Click Talk to Mirai to continue."
                : previous.error,
            }));
            mutedRef.current = false;
            dispatchUserEvent(event);
            return;
          } else if (
            event.type === "app.playback.blocked" ||
            event.type === "app.playback.resumed"
          ) {
            setCall((previous) => ({
              ...previous,
              playbackBlocked: event.type === "app.playback.blocked",
            }));
          } else if (["app.error", "gateway.error", "error"].includes(event.type)) {
            const isRecoverable =
              autoReconnect &&
              !manualStopRef.current &&
              hasEverConnectedRef.current &&
              event.recoverable === true;
            if (isRecoverable) {
              recoverableDropRef.current = true;
              if (reconnectAttemptsRef.current < maxAttempts) {
                return;
              }
            }
            setCall((previous) => ({
              ...previous,
              error: event.error?.message ?? "Voice request failed.",
            }));
          }
          dispatchUserEvent(event);
        },
      });
      controller.current = voice;
      if (!resume) {
        setCall({ ...initialState, status: "connecting" });
      }
      void voice.start();
    },
    [dispatchUserEvent],
  );

  const start = useCallback(() => {
    if (!mounted.current || controller.current || reconnectTimerRef.current !== undefined) return;
    manualStopRef.current = false;
    hasEverConnectedRef.current = false;
    mutedRef.current = false;
    reconnectAttemptsRef.current = 0;
    recoverableDropRef.current = false;
    clearTimers();
    launchConnection(false);
  }, [clearTimers, launchConnection]);

  const stop = useCallback(() => {
    manualStopRef.current = true;
    recoverableDropRef.current = false;
    const hadPendingReconnect = reconnectTimerRef.current !== undefined;
    clearTimers();
    if (controller.current) {
      controller.current.stop();
    } else if (hadPendingReconnect) {
      mutedRef.current = false;
      setCall((previous) => ({
        ...previous,
        status: "closed",
        muted: false,
        playbackBlocked: false,
        finalized: false,
      }));
      dispatchUserEvent({ type: "app.closed", finalized: false });
    }
  }, [clearTimers, dispatchUserEvent]);

  const setMuted = useCallback((muted: boolean) => {
    mutedRef.current = muted;
    if (controller.current?.setMuted(muted)) setCall((previous) => ({ ...previous, muted }));
  }, []);

  const resumePlayback = useCallback(() => {
    void controller.current?.resumePlayback();
  }, []);

  return { ...call, audioRef, start, stop, setMuted, resumePlayback };
}

type LiveOptions = {
  url: string;
  audio: HTMLAudioElement;
  initialMuted?: boolean;
  onEvent: (event: LiveEvent) => void;
  startPayload: () => Promise<Record<string, unknown>>;
};

function createLiveVoice(options: LiveOptions) {
  let state: "idle" | "starting" | "active" | "stopping" | "closed" = "idle";
  let socket: WebSocket | undefined;
  let peer: RTCPeerConnection | undefined;
  let channel: RTCDataChannel | undefined;
  let microphone: MediaStream | undefined;
  let playback: MediaStream | undefined;
  let heartbeat: ReturnType<typeof setInterval> | undefined;
  let deadline: ReturnType<typeof setTimeout> | undefined;
  let cancelGathering: (() => void) | undefined;
  let lastAck = 0;
  let mediaDisconnectedAt = 0;
  let iceRestarted = false;
  let answerReceived = false;
  let finalized = false;
  let recoverableClose = false;
  let muted = Boolean(options.initialMuted);

  function starting() {
    return state === "starting";
  }

  function send(event: object) {
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(event));
  }

  function stopAudio() {
    microphone?.getTracks().forEach((track) => track.stop());
    if (playback && options.audio.srcObject === playback) {
      options.audio.pause();
      options.audio.srcObject = null;
    }
  }

  function release() {
    if (state === "closed") return;
    state = "closed";
    clearInterval(heartbeat);
    clearTimeout(deadline);
    cancelGathering?.();
    window.removeEventListener("pagehide", stop);
    stopAudio();
    channel?.close();
    peer?.close();
    socket?.close();
    options.onEvent({ type: "app.closed", finalized, recoverable: recoverableClose });
  }

  function stop() {
    if (state === "stopping" || state === "closed") return;
    state = "stopping";
    try {
      send({ type: "session.close" });
    } catch {
      return release();
    }
    stopAudio();
    cancelGathering?.();
    clearInterval(heartbeat);
    clearTimeout(deadline);
    deadline = setTimeout(release, 15_000);
    options.onEvent({ type: "app.stopping" });
    if (!socket || socket.readyState !== WebSocket.OPEN) release();
  }

  function setMuted(value: boolean) {
    if (state !== "starting" && state !== "active") return false;
    muted = value;
    microphone?.getAudioTracks().forEach((track) => {
      track.enabled = !muted;
    });
    return true;
  }

  async function resumePlayback() {
    if ((state !== "starting" && state !== "active") || !options.audio.srcObject) return;
    try {
      await options.audio.play();
      if (state === "starting" || state === "active")
        options.onEvent({ type: "app.playback.resumed" });
    } catch {
      if (state === "starting" || state === "active")
        options.onEvent({ type: "app.playback.blocked" });
    }
  }

  function fail(message: string, recoverable = false) {
    if (state === "stopping" || state === "closed") return;
    if (recoverable) recoverableClose = true;
    options.onEvent({ type: "app.error", recoverable, error: { message } });
    stop();
  }

  function reportUnexpectedClosure(reason?: string) {
    if (state === "stopping" || state === "closed") return;
    const isRecoverable = !reason || RECOVERABLE_CLOSE_REASONS.has(reason);
    if (isRecoverable) recoverableClose = true;
    const messages: Record<string, string> = {
      startup_timeout: "Voice startup timed out. Start a new call to retry.",
      initial_heartbeat_timeout: "Voice media did not connect. Start a new call to retry.",
      heartbeat_timeout: "Voice connection was lost. Start a new call to retry.",
      gateway_disconnected: "Voice connection was interrupted. Reconnecting…",
      gateway_shutdown: "The voice service restarted. Start a new call to reconnect.",
      inactivity_timeout: "The voice call ended after inactivity.",
      duration_limit: "The voice call reached its duration limit. Start a new call to continue.",
    };
    options.onEvent({
      type: "app.error",
      recoverable: isRecoverable,
      error: {
        message:
          messages[reason ?? ""] ?? "The voice call ended unexpectedly. Start a new call to retry.",
      },
    });
  }

  function mediaReady() {
    return peer?.connectionState === "connected" && channel?.readyState === "open";
  }

  function pulse() {
    if (state !== "active") return;
    const now = Date.now();
    if (now - lastAck >= HEARTBEAT_ACK_TIMEOUT_MS) {
      return fail("Voice control connection lost", true);
    }

    if (mediaReady()) {
      mediaDisconnectedAt = 0;
      iceRestarted = false;
    } else {
      if (!mediaDisconnectedAt) mediaDisconnectedAt = now;
      if (
        !iceRestarted &&
        peer?.connectionState === "disconnected" &&
        now - mediaDisconnectedAt >= ICE_RESTART_AFTER_MS
      ) {
        iceRestarted = true;
        try {
          peer.restartIce?.();
        } catch {
          // Ignore unsupported restartIce
        }
      }
      if (now - mediaDisconnectedAt >= MEDIA_DISCONNECT_TIMEOUT_MS) {
        return fail("Voice media connection lost", true);
      }
    }

    // Keep heartbeats flowing even during brief WebRTC ICE blips so the relay does not drop the call.
    if (
      socket?.readyState === WebSocket.OPEN &&
      peer?.connectionState !== "failed" &&
      peer?.connectionState !== "closed"
    ) {
      try {
        send({ type: "gateway.heartbeat" });
      } catch {
        fail("Voice control connection failed", true);
      }
    }
  }

  function activate() {
    if (!answerReceived || !mediaReady()) return;
    if (starting()) {
      state = "active";
      clearTimeout(deadline);
      lastAck = Date.now();
      mediaDisconnectedAt = 0;
      iceRestarted = false;
      heartbeat = setInterval(pulse, HEARTBEAT_INTERVAL_MS);
      pulse();
      if (state !== "active") return;
      send({ type: "app.ready" });
      options.onEvent({ type: "app.connected" });
    } else pulse();
  }

  async function applyAnswer(event: LiveEvent) {
    if (!starting() || !peer) return;
    if (answerReceived || event.transport?.type !== "webrtc" || !event.transport.sdp) {
      throw new Error("Invalid voice session answer");
    }
    answerReceived = true;
    clearTimeout(deadline);
    deadline = setTimeout(
      () => fail("Voice media did not connect within 12 seconds. Start a new call to retry.", true),
      12_000,
    );
    await peer.setRemoteDescription({ type: "answer", sdp: event.transport.sdp });
    activate();
  }

  async function gatherCandidates(connection: RTCPeerConnection) {
    if (connection.iceGatheringState === "complete") return;
    await new Promise<void>((resolve, reject) => {
      let hasCandidate = false;
      let settleTimer: ReturnType<typeof setTimeout> | undefined;
      const hardTimeout = setTimeout(() => {
        if (hasCandidate || connection.localDescription?.sdp?.includes("a=candidate:")) {
          finish();
        } else {
          finish(new Error("Voice network setup timed out"));
        }
      }, 10_000);

      function finish(error?: Error) {
        clearTimeout(hardTimeout);
        clearTimeout(settleTimer);
        connection.removeEventListener("icegatheringstatechange", changed);
        connection.removeEventListener("icecandidate", onCandidate);
        cancelGathering = undefined;
        if (error) reject(error);
        else resolve();
      }
      function onCandidate(event: RTCPeerConnectionIceEvent) {
        if (event.candidate) {
          hasCandidate = true;
          if (!settleTimer) {
            // Avoid stalling for 10s on virtual VPN/Docker network interfaces once real candidates exist.
            settleTimer = setTimeout(() => finish(), ICE_CANDIDATE_SETTLE_MS);
          }
        } else if (hasCandidate) {
          finish();
        }
      }
      function changed() {
        if (connection.iceGatheringState === "complete") finish();
      }
      cancelGathering = () => finish(new Error("Call ended"));
      connection.addEventListener("icegatheringstatechange", changed);
      connection.addEventListener("icecandidate", onCandidate);
      changed();
    });
  }

  async function start() {
    if (state !== "idle") return;
    state = "starting";
    window.addEventListener("pagehide", stop);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      microphone = stream;
      if (!starting()) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      const connection = new RTCPeerConnection();
      peer = connection;
      for (const track of stream.getAudioTracks()) {
        track.enabled = !muted;
        track.addEventListener("ended", stop);
        connection.addTrack(track, stream);
      }
      connection.addEventListener("track", ({ track }) => {
        if (state === "stopping" || state === "closed") return;
        playback = new MediaStream([track]);
        options.audio.srcObject = playback;
        void resumePlayback();
      });
      connection.addEventListener("connectionstatechange", () => {
        if (connection.connectionState === "failed")
          fail("Voice media connection failed. Start a new call to retry.", true);
        else if (connection.connectionState === "closed")
          fail("Voice media connection closed", true);
        else activate();
      });
      channel = connection.createDataChannel("oai-events");
      channel.addEventListener("open", activate);
      channel.addEventListener("message", ({ data }) => {
        try {
          const event: LiveEvent = JSON.parse(data);
          if (event.type === "session.started") {
            activate();
          }
        } catch {
          fail("Invalid voice session event");
        }
      });
      channel.addEventListener("error", () => fail("Voice media connection failed", true));
      channel.addEventListener("close", () => {
        if (state === "active") fail("Voice media channel closed", true);
        else stop();
      });
      // Open WebSocket and fetch startPayload in parallel with WebRTC offer & ICE gathering
      // so the call connects seconds faster on desktop & mobile networks.
      const pendingStart: { sdp?: string; extra?: Record<string, unknown> } = {};
      let startSent = false;
      function maybeSendStart() {
        if (startSent || !starting() || !pendingStart.sdp || !pendingStart.extra) return;
        if (socket?.readyState !== WebSocket.OPEN) return;
        startSent = true;
        send({ ...pendingStart.extra, type: "app.start", sdp: pendingStart.sdp });
      }

      socket = new WebSocket(options.url);
      deadline = setTimeout(() => fail("Voice session did not start", true), 50_000);
      socket.onopen = () => {
        if (!starting()) return release();
        maybeSendStart();
      };
      socket.onmessage = ({ data }) => {
        try {
          const event: LiveEvent = JSON.parse(data);
          if (event.type === "gateway.session.created") {
            void applyAnswer(event).catch(() => fail("Voice media negotiation failed", true));
          } else if (event.type === "session.started") {
            activate();
          } else if (event.type === "gateway.heartbeat.ack") {
            lastAck = Date.now();
          } else if (event.type === "session.closed") {
            finalized =
              typeof event.usage?.seconds === "number" &&
              Number.isFinite(event.usage.seconds) &&
              event.usage.seconds >= 0;
            reportUnexpectedClosure(event.reason);
            options.onEvent(event);
            return release();
          } else if (
            event.type === "gateway.session.closing" ||
            event.type === "gateway.error" ||
            event.type === "app.error"
          ) {
            if (event.type === "gateway.session.closing") reportUnexpectedClosure(event.reason);
            // Errors after a deliberate hang-up are teardown noise, not failures.
            if (
              event.type !== "gateway.session.closing" &&
              (state === "stopping" || state === "closed")
            )
              return;
            if (event.type === "gateway.error") recoverableClose = true;
            options.onEvent(
              event.type === "gateway.error" ? { ...event, recoverable: true } : event,
            );
            return stop();
          }
          options.onEvent(event);
        } catch {
          fail("Invalid voice event");
        }
      };
      socket.onerror = () => fail("Voice connection failed", true);
      socket.onclose = () => {
        if (state !== "stopping" && state !== "closed") {
          recoverableClose = true;
          options.onEvent({
            type: "app.error",
            recoverable: true,
            error: { message: "Voice control connection closed" },
          });
        }
        release();
      };

      const [extra] = await Promise.all([
        options.startPayload(),
        (async () => {
          await connection.setLocalDescription(await connection.createOffer());
          if (!starting()) return;
          await gatherCandidates(connection);
        })(),
      ]);
      if (!starting()) return;
      const sdp = connection.localDescription?.sdp;
      if (!sdp) throw new Error("Missing voice session offer");
      pendingStart.sdp = sdp;
      pendingStart.extra = extra;
      maybeSendStart();
    } catch (error) {
      fail(error instanceof Error ? error.message : "Microphone startup failed");
    }
  }

  return { start, stop, setMuted, resumePlayback };
}
