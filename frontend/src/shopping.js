const units = {
  kg: ["g", 1000],
  g: ["g", 1],
  grams: ["g", 1],
  l: ["ml", 1000],
  ml: ["ml", 1],
  cups: ["cup", 1],
  cup: ["cup", 1],
  tbsp: ["tsp", 3],
  tsp: ["tsp", 1],
};
function parse(line) {
  const value = line.trim().toLowerCase();
  const m = value.match(
    /^(?:(\d+) )?(\d+\/\d+|\d+(?:\.\d+)?)\s*(?:(grams|kg|g|ml|l|cups?|tbsp|tsp)\s+)?(.+)$/,
  );
  if (!m) return { name: value, unit: null };
  const [a, b = 1] = m[2].split("/");
  const [unit, factor] = units[m[3]] || ["", 1];
  const amount = (Number(m[1] || 0) + a / b) * factor;
  if (!Number.isFinite(amount) || amount <= 0)
    return { name: value, unit: null };
  return { name: m[4], unit, amount };
}
function group(lines) {
  const groups = new Map();
  for (const line of lines) {
    const part = parse(line),
      key = JSON.stringify([part.unit, part.name]);
    const prev = groups.get(key);
    groups.set(key, {
      ...part,
      amount: (prev?.amount ?? 0) + (part.amount ?? 0),
    });
  }
  return groups;
}
export function combine(existing, added, pantry) {
  const available = group(pantry);
  const needed = [...group(added)]
    .filter(
      ([key, x]) =>
        x.unit === null || !(available.get(key)?.amount >= x.amount),
    )
    .map(([, x]) => format(x));
  return [...group([...existing, ...needed]).values()].map(format);
}
function format(x) {
  return x.unit === null
    ? x.name
    : Number(x.amount.toFixed(3)) +
        (x.unit.length <= 2 ? x.unit : " " + x.unit) +
        " " +
        x.name;
}
export function category(line) {
  if (
    /\b(tomato(es)?|onions?|potatoes|garlic|fruit|apples?|carrots?|spinach|lettuce|lemons?|herbs?|basil)\b/i.test(
      line,
    )
  )
    return "Produce";
  if (/\b(milk|yogurt|cheese|paneer|butter|eggs?)\b/i.test(line))
    return "Chilled";
  if (/\b(chicken|fish|mutton|beef|salmon|pork)\b/i.test(line))
    return "Meat & fish";
  return "Pantry & other";
}
