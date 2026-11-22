// Never attribute historical records to a business just because today's public default changed.
export function businessConversationStart(input: {
  directMatch: boolean;
  activeCode: string | null;
  commandIndex: number;
  clinicCode: string;
}): number | null {
  if (input.activeCode)
    return input.activeCode === input.clinicCode ? input.commandIndex + 1 : null;
  return input.directMatch && input.commandIndex < 0 ? 0 : null;
}
