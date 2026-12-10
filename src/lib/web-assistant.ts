/** Website text and voice share the same opening, independent of sample facts. */
export function webAssistantGreeting(businessName: string | null) {
  return businessName
    ? `Hi, I'm Mirai, the 24/7 assistant for ${businessName}. How can I help you today?`
    : "Hi, I'm Mirai, your 24/7 clinic assistant. I can help you find an onboarded clinic, book an appointment, or set up Mirai for your own business. How can I help today?";
}

export const WEB_GREETING_RULES = `WEBSITE WELCOME: Use a business-neutral introduction when no specific business is selected. Do not introduce yourself as Aura's assistant in the welcome. When assisting on the common platform, help visitors discover and book appointments at any onboarded clinic using your clinic tools; when discussing Aura's facts, fees, directions or simulated appointments, still explain that Aura is fictional. For a selected business, use only that business's name and never reference Aura. Do not repeat an introduction during an ongoing conversation.`;