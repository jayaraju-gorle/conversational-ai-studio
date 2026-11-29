import { useEffect, useRef, useState } from "react";
import { Loader2, Mic, Square } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";

type SpeechRecognitionEventLike = {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [altIndex: number]: { transcript: string };
    };
  };
};

type SpeechRecognitionLike = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function encodeWavFromFloat32(samples: Float32Array, sampleRate: number): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i += 1) view.setUint8(offset + i, s.charCodeAt(i));
  };
  writeStr(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, samples.length * 2, true);
  let offset = 44;
  for (let i = 0; i < samples.length; i += 1) {
    const s = Math.max(-1, Math.min(1, samples[i] ?? 0));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }
  return new Blob([buffer], { type: "audio/wav" });
}

export function VoiceNoteInput({
  value,
  onChange,
  onVoiceUsed,
  placeholder = "Add a note about this call, demo, or follow-up — or tap Dictate to record by voice…",
  rows = 3,
  disabled = false,
}: {
  value: string;
  onChange: (next: string) => void;
  onVoiceUsed?: () => void;
  placeholder?: string;
  rows?: number;
  disabled?: boolean;
}) {
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [interimText, setInterimText] = useState("");

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const valueRef = useRef(value);
  valueRef.current = value;

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const appendTranscript = (snippet: string) => {
    const clean = snippet.trim();
    if (!clean) return;
    const current = valueRef.current.trim();
    const next = current ? `${current} ${clean}` : clean;
    onChange(next);
    onVoiceUsed?.();
  };

  const stopRecording = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
      setRecording(false);
      setInterimText("");
      return;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
  };

  const startFallbackRecording = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      toast.error("Voice recording is not supported in this browser.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        setRecording(false);
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        mediaRecorderRef.current = null;

        const rawBlob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        if (rawBlob.size === 0) return;

        setTranscribing(true);
        try {
          const ac = new AudioContext();
          const decoded = await ac.decodeAudioData(await rawBlob.arrayBuffer());
          const wav = encodeWavFromFloat32(decoded.getChannelData(0), decoded.sampleRate);
          await ac.close();

          const { data } = await supabase.auth.getSession();
          const token = data.session?.access_token;
          const fd = new FormData();
          fd.append("file", wav, "note.wav");
          fd.append("sttId", "lv-4o-mini-transcribe");
          fd.append("language", "auto");

          const res = await fetch("/api/stt", {
            method: "POST",
            body: fd,
            headers: token ? { Authorization: `Bearer ${token}` } : {},
          });
          if (!res.ok) {
            const err = (await res.json().catch(() => null)) as { error?: string } | null;
            throw new Error(err?.error || "Voice transcription failed");
          }
          const json = (await res.json()) as { text?: string };
          if (json.text?.trim()) {
            appendTranscript(json.text);
            toast.success("Voice note transcribed");
          } else {
            toast.info("No speech detected in recording.");
          }
        } catch (err) {
          toast.error(
            err instanceof Error
              ? err.message
              : "Couldn't transcribe voice note. Please try again.",
          );
        } finally {
          setTranscribing(false);
        }
      };

      recorder.start();
      setRecording(true);
    } catch {
      toast.error("Microphone access was denied. Please allow mic access to dictate notes.");
    }
  };

  const startRecording = () => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      void startFallbackRecording();
      return;
    }
    try {
      const recognition = new Ctor();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = "en-IN";

      recognition.onresult = (event) => {
        let finalChunk = "";
        let interim = "";
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i];
          const text = result?.[0]?.transcript ?? "";
          if (result?.isFinal) finalChunk += text;
          else interim += text;
        }
        setInterimText(interim.trim());
        if (finalChunk.trim()) {
          appendTranscript(finalChunk);
        }
      };

      recognition.onerror = (event) => {
        if (event.error === "not-allowed") {
          toast.error("Microphone access was denied. Please allow mic access to dictate notes.");
        } else if (event.error !== "no-speech" && event.error !== "aborted") {
          toast.error("Voice dictation stopped unexpectedly. You can keep typing or try again.");
        }
        setRecording(false);
        setInterimText("");
        recognitionRef.current = null;
      };

      recognition.onend = () => {
        setRecording(false);
        setInterimText("");
        recognitionRef.current = null;
      };

      recognitionRef.current = recognition;
      recognition.start();
      setRecording(true);
    } catch {
      void startFallbackRecording();
    }
  };

  return (
    <div className="space-y-2">
      <Textarea
        rows={rows}
        disabled={disabled || transcribing}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant={recording ? "destructive" : "outline"}
            disabled={disabled || transcribing}
            onClick={recording ? stopRecording : startRecording}
          >
            {transcribing ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Transcribing…
              </>
            ) : recording ? (
              <>
                <Square className="h-3.5 w-3.5 fill-current" />
                Stop dictation
              </>
            ) : (
              <>
                <Mic className="h-3.5 w-3.5" />
                Dictate note
              </>
            )}
          </Button>
          {recording && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-destructive">
              <span className="h-2 w-2 animate-pulse rounded-full bg-destructive" />
              Listening…
            </span>
          )}
        </div>
        {interimText && (
          <p className="max-w-full truncate text-xs italic text-muted-foreground">
            “{interimText}”
          </p>
        )}
      </div>
    </div>
  );
}
