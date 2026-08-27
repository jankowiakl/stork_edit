import { createServerFn } from "@tanstack/react-start";
import { getSql } from "@/lib/db";
import { authMiddleware } from "@/lib/auth/middleware";
import type { Profile, Role } from "@/lib/types";

export async function audit(
  userId: string | null,
  action: string,
  entityType: string,
  entityId: string | null,
  payload: Record<string, unknown> = {},
) {
  const sql = await getSql();
  await sql.query(
    `insert into audit_log (user_id, action, entity_type, entity_id, payload)
     values ($1,$2,$3,$4,$5::jsonb)`,
    [userId, action, entityType, entityId, JSON.stringify(payload)],
  );
}

type ProfileRow = {
  user_id: string;
  email: string | null;
  name: string | null;
  role: Role;
  is_active: boolean;
  must_change_password: boolean;
};

export async function loadProfile(userId: string, email?: string | null, name?: string | null): Promise<Profile> {
  const sql = await getSql();
  const { ensureSeed } = await import("./seed");
  await ensureSeed(sql);

  const existing = await sql.query<ProfileRow>(
    `select user_id, email, name, role, is_active, must_change_password from profiles where user_id=$1`,
    [userId],
  );

  if (!existing[0]) {
    const count = await sql.query<{ n: number }>("select count(*)::int as n from profiles");
    const invite = email
      ? await sql.query<{ id: number; role: Role; individual_ids: unknown; name: string | null }>(
          `select id, role, individual_ids, name from invites
           where lower(email)=lower($1) and accepted_at is null
           order by created_at desc limit 1`,
          [email],
        )
      : [];
    const role: Role = count[0]?.n === 0 ? "admin" : (invite[0]?.role ?? "annotator");
    const displayName = name || invite[0]?.name || email || "Użytkownik";
    await sql.query(
      `insert into profiles (user_id, email, name, role, last_login_at)
       values ($1,$2,$3,$4,now())`,
      [userId, email ?? null, displayName, role],
    );
    if (invite[0]) {
      const ids = Array.isArray(invite[0].individual_ids)
        ? (invite[0].individual_ids as string[])
        : typeof invite[0].individual_ids === "string"
          ? (JSON.parse(invite[0].individual_ids) as string[])
          : [];
      for (const id of ids) {
        await sql.query(
          `insert into user_individual_access (user_id, individual_id) values ($1,$2)
           on conflict do nothing`,
          [userId, id],
        );
      }
      await sql.query(`update invites set accepted_at=now(), accepted_user_id=$2 where id=$1`, [invite[0].id, userId]);
    }
    await audit(userId, "profile_created", "profile", userId, { role, email });
  } else {
    await sql.query(`update profiles set last_login_at=now(), email=coalesce($2,email), name=coalesce($3,name) where user_id=$1`, [
      userId,
      email ?? null,
      name ?? null,
    ]);
  }

  const row = (
    await sql.query<ProfileRow>(
      `select user_id, email, name, role, is_active, must_change_password from profiles where user_id=$1`,
      [userId],
    )
  )[0];
  const access = await sql.query<{ individual_id: string }>(
    `select individual_id from user_individual_access where user_id=$1`,
    [userId],
  );
  return {
    userId: row.user_id,
    email: row.email,
    name: row.name,
    role: row.role,
    isActive: row.is_active,
    mustChangePassword: row.must_change_password,
    individualIds: access.map((a) => a.individual_id),
  };
}

export function canEditAll(profile: Profile) {
  return profile.isActive && (profile.role === "admin" || profile.role === "coordinator");
}

export function canEditBird(profile: Profile, birdId: string) {
  if (!profile.isActive) return false;
  if (profile.role === "admin" || profile.role === "coordinator") return true;
  if (profile.role === "annotator") return profile.individualIds.includes(birdId);
  return false;
}

export function canManageUsers(profile: Profile) {
  return profile.isActive && profile.role === "admin";
}

export function canExport(profile: Profile) {
  return profile.isActive && (profile.role === "admin" || profile.role === "coordinator" || profile.role === "annotator");
}

export const getMyProfile = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const { getSessionUser } = await import("@/lib/auth/verify.server");
    const session = await getSessionUser();
    return loadProfile(context.userId, session?.email ?? null, session?.email ?? null);
  });
