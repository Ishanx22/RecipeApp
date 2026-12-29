export async function api(path, method = "GET", body, signal) {
  const res = await fetch("/api/" + path, {
    method,
    signal,
    credentials: "same-origin",
    headers: body ? { "Content-Type": "application/json" } : {},
    body: JSON.stringify(body),
  }).catch((e) => {
    if (e.name === "AbortError") throw e;
    throw new Error(
      "Connection lost. Check your internet connection and try again.",
    );
  });
  if (res.status === 204) return;
  const data = await res.json().catch(() => null);
  if (res.status === 401 && !["auth/login", "auth/register"].includes(path))
    window.dispatchEvent(new Event("expired"));
  if (!res.ok && (path.startsWith("generate") || path === "assistant")) {
    if (res.status === 422 && data?.error) throw new Error(data.error);
    if (res.status === 504)
      throw new Error(
        "This took too long. Your choices are still here. Please try again.",
      );
    if (res.status === 413)
      throw new Error(
        "This recipe is too long to adapt. Shorten the ingredients or instructions and try again.",
      );
    if (data?.code === "invalid_output")
      throw new Error(
        "I couldn’t verify the answer. Please try again with the same choices.",
      );
    if ([502, 503].includes(res.status))
      throw new Error(
        "Genie is temporarily unavailable. Please try again in a few minutes.",
      );
    if (res.status === 429)
      throw new Error("Please wait a little before trying again.");
    if (res.status === 400)
      throw new Error(
        "Check your ingredients and preferences, then try again.",
      );
    throw new Error(
      path === "assistant"
        ? "Genie couldn’t answer that. Please try again."
        : "Your recipe couldn’t be prepared. Your choices are saved here. Please try again.",
    );
  }
  if (!res.ok || !data)
    throw Object.assign(
      new Error(
        (data?.error || "Service unavailable. Please retry.") +
          (data?.field ? " · Check " + data.field : ""),
      ),
      { status: res.status },
    );
  return data;
}
export const split = (s) => [
  ...new Set(
    s
      .split(",")
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean),
  ),
];
export function scale(line, factor) {
  if (factor === 1) return line;
  return line.replace(
    /^(?:(\d+) )?(\d+\/\d+|\d+(?:\.\d+)?)(?=\s|g\b|ml\b|kg\b)/,
    (_, whole, n) => {
      const [a, b = 1] = n.split("/");
      const value = (Number(whole || 0) + a / b) * factor;
      return Number.isFinite(value) ? String(+value.toFixed(2)) : _;
    },
  );
}
