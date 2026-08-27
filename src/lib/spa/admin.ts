import { apiBase } from "@/lib/spa-config";

function needApi() {
  if (!apiBase()) throw new Error("Panel użytkowników wymaga backendu na NAS. Ustaw apiBase w config.js.");
}

export async function listUsers() {
  needApi();
  const r = await fetch(`${apiBase()}/api/users`, { credentials: "include" });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}

export async function createInvite({ data }: { data: unknown }) {
  needApi();
  const r = await fetch(`${apiBase()}/api/invites`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}

export async function updateUserAccess({ data }: { data: unknown }) {
  needApi();
  const r = await fetch(`${apiBase()}/api/users/access`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}
