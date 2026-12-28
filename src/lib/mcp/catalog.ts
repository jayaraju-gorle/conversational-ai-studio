import { STT_MODELS, LLM_MODELS, TTS_MODELS, S2S_MODELS } from "@/lib/catalog";
// Deliberately omit connection internals and provider secret names.
export function modelCatalog() {
  return {
    pricing: "Estimated USD catalog prices; provider access is checked in the Playground, not by this tool.",
    stt: STT_MODELS.map(({ id, provider, label, usdPerMinute }) => ({ id, provider, label, usdPerMinute })),
    llm: LLM_MODELS.map(({ id, provider, label, usdPerMInput, usdPerMOutput }) => ({ id, provider, label, usdPerMInput, usdPerMOutput })),
    tts: TTS_MODELS.map(({ id, provider, label, usdPer1kChars, voices }) => ({ id, provider, label, usdPer1kChars, voices: voices.map(({ id, label }) => ({ id, label })) })),
    live: S2S_MODELS.map(({ id, provider, label, usdPerMinute }) => ({ id, provider, label, usdPerMinute })),
  };
}
