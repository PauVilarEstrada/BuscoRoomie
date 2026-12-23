import { tx } from "../../lib/tx";
import { useCallback, useEffect, useRef, useState } from "react";
import { Mic, MicOff, PhoneOff, Video, VideoOff } from "lucide-react";
import Avatar from "../ui/Avatar";
import { api } from "../../lib/api";
import { isRealtimeConnected, joinConversationTopic } from "../../lib/realtime";
import { ringCall, type MiniProfile } from "../../services/chatService";

type Role = "caller" | "callee";
type Phase = "connecting" | "ringing" | "in-call" | "ended" | "unavailable";

const INVITE_EVERY_MS = 2000;
const RING_TIMEOUT_MS = 45_000;
const EVENT = { invite: "call-invite", accept: "call-accept", offer: "call-offer", answer: "call-answer", ice: "call-ice", end: "call-end" } as const;

let cachedIce: RTCIceServer[] | null = null;
async function iceServers(): Promise<RTCIceServer[]> {
  cachedIce ??= (await api.get<{ iceServers: RTCIceServer[] }>("/config").catch(() => ({ iceServers: [] }))).iceServers;
  return cachedIce;
}

/**
 * Videollamada 1 a 1 para visitas virtuales. El audio y el vídeo viajan
 * directamente entre los dos navegadores (WebRTC, cifrado de extremo a extremo
 * por diseño); por el canal de tiempo real solo pasan los mensajes de conexión.
 */
export default function VideoCall({ matchId, signalKey, myId, other, role, onClose }: {
  matchId: string;
  signalKey: string;
  myId: string;
  other: MiniProfile;
  role: Role;
  onClose: () => void;
}) {
  const [phase, setPhase] = useState<Phase>("connecting");
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const localVideo = useRef<HTMLVideoElement>(null);
  const remoteVideo = useRef<HTMLVideoElement>(null);
  const pc = useRef<RTCPeerConnection | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const topic = useRef<ReturnType<typeof joinConversationTopic> | null>(null);
  const inviteTimer = useRef<number | null>(null);

  const send = (event: string, payload: Record<string, unknown> = {}) => topic.current?.send(event, { ...payload, from: myId });

  const cleanup = useCallback(() => {
    if (inviteTimer.current) window.clearInterval(inviteTimer.current);
    stream.current?.getTracks().forEach((t) => t.stop());
    pc.current?.close();
    topic.current?.leave();
    pc.current = null;
    stream.current = null;
    topic.current = null;
  }, []);

  const hangUp = useCallback(() => {
    send(EVENT.end);
    if (role === "caller") {
      void (async () => {
        try {
          await ringCall(matchId, "cancel");
        } catch {
          /* el otro lado también cuelga por el canal de la llamada */
        }
      })();
    }
    cleanup();
    setPhase("ended");
    onClose();
  }, [cleanup, matchId, onClose, role]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!isRealtimeConnected()) {
      setPhase("unavailable");
      return undefined;
    }
    let disposed = false;

    async function makePeer() {
      const peer = new RTCPeerConnection({ iceServers: await iceServers() });
      stream.current?.getTracks().forEach((t) => stream.current && peer.addTrack(t, stream.current));
      peer.onicecandidate = (e) => e.candidate && send(EVENT.ice, { candidate: e.candidate.toJSON() });
      peer.ontrack = (e) => {
        if (remoteVideo.current) remoteVideo.current.srcObject = e.streams[0] ?? null;
        setPhase("in-call");
      };
      peer.onconnectionstatechange = () => {
        if (peer.connectionState === "failed") setError(tx("No se ha podido conectar. Puede que vuestra red bloquee las videollamadas."));
      };
      pc.current = peer;
      return peer;
    }

    async function onEvent(event: string, payload: Record<string, unknown>) {
      if (payload.from === myId || disposed) return;
      if (event === EVENT.end) {
        cleanup();
        setPhase("ended");
        onClose();
        return;
      }
      if (role === "caller" && event === EVENT.accept && !pc.current) {
        if (inviteTimer.current) window.clearInterval(inviteTimer.current);
        const peer = await makePeer();
        const offer = await peer.createOffer();
        await peer.setLocalDescription(offer);
        send(EVENT.offer, { sdp: offer });
      }
      if (role === "callee" && event === EVENT.offer) {
        const peer = pc.current ?? (await makePeer());
        await peer.setRemoteDescription(payload.sdp as RTCSessionDescriptionInit);
        const answer = await peer.createAnswer();
        await peer.setLocalDescription(answer);
        send(EVENT.answer, { sdp: answer });
      }
      if (role === "caller" && event === EVENT.answer && pc.current) {
        await pc.current.setRemoteDescription(payload.sdp as RTCSessionDescriptionInit);
      }
      if (event === EVENT.ice && pc.current && payload.candidate) {
        await pc.current.addIceCandidate(payload.candidate as RTCIceCandidateInit).catch(() => undefined);
      }
    }

    void (async () => {
      try {
        stream.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: true });
      } catch {
        setError(tx("Necesitamos permiso para la cámara y el micrófono."));
        setPhase("ended");
        return;
      }
      if (disposed) return;
      if (localVideo.current) localVideo.current.srcObject = stream.current;
      topic.current = joinConversationTopic(signalKey, (e, p) => void onEvent(e, p));
      if (role === "caller") {
        setPhase("ringing");
        await ringCall(matchId, "ring").catch(() => undefined);
        send(EVENT.invite);
        inviteTimer.current = window.setInterval(() => send(EVENT.invite), INVITE_EVERY_MS);
        window.setTimeout(() => {
          if (!pc.current && !disposed) {
            setError(tx("{{v0}} no ha contestado.", { v0: other.name }));
            hangUp();
          }
        }, RING_TIMEOUT_MS);
      } else {
        send(EVENT.accept);
      }
    })();

    return () => {
      disposed = true;
      cleanup();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // La API de WebRTC activa/desactiva pistas mutando `enabled`: no hay alternativa inmutable.
  const setEnabled = (tracks: MediaStreamTrack[] | undefined, enabled: boolean) =>
    // eslint-disable-next-line ts-patterns/no-param-reassign -- MediaStreamTrack.enabled es la API estándar
    tracks?.forEach((t) => { t.enabled = enabled; });
  const toggleMute = () => {
    setEnabled(stream.current?.getAudioTracks(), muted);
    setMuted((m) => !m);
  };
  const toggleCamera = () => {
    setEnabled(stream.current?.getVideoTracks(), cameraOff);
    setCameraOff((c) => !c);
  };

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-zinc-950 text-white" role="dialog" aria-label={tx("Videollamada con {{v0}}", { v0: other.name })}>
      <video ref={remoteVideo} autoPlay playsInline className="absolute inset-0 h-full w-full object-cover" />
      {phase !== "in-call" && (
        <div className="relative z-10 m-auto flex flex-col items-center text-center">
          <Avatar name={other.name} photos={other.photos} size="xl" />
          <p className="mt-4 text-xl font-semibold">{other.name}</p>
          <p className="mt-1 text-sm text-white/70">
            {phase === "unavailable" && tx("Las videollamadas necesitan conexión en tiempo real, que no está disponible ahora mismo.")}
            {phase === "ringing" && tx("Llamando…")}
            {phase === "connecting" && tx("Conectando…")}
          </p>
          {error && <p className="mt-3 max-w-xs text-sm text-amber-300">{error}</p>}
        </div>
      )}
      <video ref={localVideo} autoPlay playsInline muted className="absolute right-4 top-[calc(1rem+env(safe-area-inset-top))] z-10 h-40 w-28 rounded-2xl bg-zinc-800 object-cover shadow-xl sm:h-48 sm:w-36" />
      <div className="relative z-10 mt-auto flex justify-center gap-4 pb-[calc(2rem+env(safe-area-inset-bottom))]">
        <button onClick={toggleMute} aria-label={muted ? tx("Activar micrófono") : tx("Silenciar")} className="grid h-14 w-14 place-items-center rounded-full bg-white/15 backdrop-blur hover:bg-white/25">
          {muted ? <MicOff /> : <Mic />}
        </button>
        <button onClick={hangUp} aria-label={tx("Colgar")} className="grid h-14 w-14 place-items-center rounded-full bg-red-600 hover:bg-red-700">
          <PhoneOff />
        </button>
        <button onClick={toggleCamera} aria-label={cameraOff ? tx("Activar cámara") : tx("Apagar cámara")} className="grid h-14 w-14 place-items-center rounded-full bg-white/15 backdrop-blur hover:bg-white/25">
          {cameraOff ? <VideoOff /> : <Video />}
        </button>
      </div>
    </div>
  );
}
