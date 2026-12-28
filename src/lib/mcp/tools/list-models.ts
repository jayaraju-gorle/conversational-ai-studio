import { defineTool } from "@lovable.dev/mcp-js";
import { modelCatalog } from "../catalog";
export default defineTool({
  name: "list_voice_models", title: "List voice model catalog",
  description: "List configured speech, language and live model choices with estimated USD prices, without running a paid model.",
  inputSchema: {}, annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: () => {
    const catalog = modelCatalog();
    return { content: [{ type: "text", text: JSON.stringify(catalog) }], structuredContent: catalog };
  },
});
