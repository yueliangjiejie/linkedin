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
  if (task === "post") return text.replace(/([!?]|[a-z]{3,}\.) +(?=[A-Z])/g, "$1\n\n");
  const [, lead, rest] = text.match(/^(.+?)(?:\r?\n+|(?<=[a-z]{3}[.!?]) +(?=[A-Z]))([\s\S]+)$/) ?? [];
  const first = lead || text;
  const intro = task === "profile" ? first.replace(/^([A-Z][\w -]{1,55}) helping (.+)$/, (_, role, value) =>
    role.trim() + " | Helping " + value) : first;
  return rest ? intro + "\n\n" + rest : intro;
}
