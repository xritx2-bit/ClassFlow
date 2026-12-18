export function stats(rows, target = 75, late = true, attend = 0, skip = 0) {
  const total = rows.filter(
    (x) => !["Cancelled", "Excused"].includes(x),
  ).length;
  const count = rows.filter(
    (x) => x === "Present" || (late && x === "Late"),
  ).length;
  return fromCounts(count, total, target, attend, skip);
}
export function fromCounts(count, total, target, attend = 0, skip = 0) {
  const delta = target * total - count * 100;
  return {
    total,
    count,
    pct: total ? (100 * count) / total : null,
    need: delta > 0 ? Math.ceil(delta / (100 - target)) : 0,
    miss: Math.max(0, Math.floor(-delta / target)),
    forecast:
      total + attend + skip
        ? ((count + attend) * 100) / (total + attend + skip)
        : null,
  };
}
