// Local editing only. Keep names, numbers and claims from the supplied text.
export function editDraft(input: string, task: "profile" | "company" | "post") {
  const text = input.trim()
    .replace(/^(?:hi everyone|hello everyone|hey folks)[!,.:\s]+/i, "")
    .replace(/\bI am responsible for managing\b/gi, "I manage")
    .replace(/\bI am responsible for leading\b/gi, "I lead")
    .replace(/\bI am responsible for designing\b/gi, "I design")
    .replace(/\b(in order to|utilize|utilizes|utilized|utilizing)\b/gi, word => {
      const plain: Record<string, string> = { "in order to": "to", utilize: "use", utilizes: "uses", utilized: "used", utilizing: "using" };
      const value = plain[word.toLowerCase()];
      return /^[A-Z]/.test(word) ? value[0].toUpperCase() + value.slice(1) : value;
    }) || input.trim();
  const lines = text.split(/\n+|(?<=[.!?]) +(?=[A-Z])/).map(line => line.trim()).filter(Boolean);
  if (task === "post") return lines.join("\n\n");
  const [lead, ...body] = lines;
  const intro = task === "profile" ? lead.replace(/^([A-Z][\w -]{1,55}) helping (.+)$/, (_, role, value) =>
    role.trim() + " | Helping " + value) : lead;
  return [intro, body.join(" ")].filter(Boolean).join("\n\n");
}
