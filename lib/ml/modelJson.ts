// Shared by the routes that show a photo to the vision model.

/** Strip a reasoning model's <think>…</think> trace, then extract the JSON object. */
export function extractJson(content: string): Record<string, unknown> | null {
  const cleaned = content.replace(/<think>[\s\S]*?<\/think>/g, "").trim();

  // Direct parse
  try {
    return JSON.parse(cleaned);
  } catch {
    // ignore
  }
  // Fenced code block
  const fenced = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenced) {
    try {
      return JSON.parse(fenced[1].trim());
    } catch {
      // ignore
    }
  }
  // First balanced-looking object
  const obj = cleaned.match(/\{[\s\S]*\}/);
  if (obj) {
    try {
      return JSON.parse(obj[0]);
    } catch {
      // ignore
    }
  }
  return null;
}

/** A photo's base64 and type, with or without a "data:image/jpeg;base64," prefix. */
export function splitDataUrl(image: string): { data: string; mimeType: string } {
  const [prefix, data] = image.includes(",") ? image.split(",") : ["", image];
  return { data, mimeType: prefix.match(/data:([^;]+)/)?.[1] ?? "image/jpeg" };
}
