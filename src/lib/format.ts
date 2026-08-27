export function fmtTime(value: string | Date | null | undefined) {
  if (!value) return "—";
  const raw = value instanceof Date ? value.toISOString() : String(value);
  const m = raw.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/);
  if (!m) return raw;
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${m[3]} ${months[Number(m[2]) - 1]} ${m[1]} · ${m[4]}:${m[5]}`;
}

export function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

export function lerpLon(a: number, b: number, t: number) {
  let d = b - a;
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return a + d * t;
}

export function statusLabel(status: string) {
  if (status === "done") return "Wykonane";
  if (status === "draft") return "Szkic";
  if (status === "rejected") return "Odrzucone";
  return "Niewykonane";
}
