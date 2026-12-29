export async function api(path, method = "GET", body, signal) {
  const res = await fetch("/api/" + path, {
    method,
    signal,
    credentials: "same-origin",
    headers: body ? { "Content-Type": "application/json" } : {},
    body: JSON.stringify(body),
  });
  if (res.status === 204) return;
  const data = await res.json().catch(() => null);
  if (res.status === 401 && !["auth/login", "auth/register"].includes(path))
    window.dispatchEvent(new Event("expired"));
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
