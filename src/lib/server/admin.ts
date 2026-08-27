import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getSql } from "@/lib/db";
import { authMiddleware } from "@/lib/auth/middleware";
import { audit, canManageUsers, loadProfile } from "./access";
import type { Role } from "@/lib/types";

export const listUsers = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const profile = await loadProfile(context.userId);
    if (!canManageUsers(profile)) throw new Error("Tylko administrator.");
    const sql = await getSql();
    const users = await sql.query<{
      user_id: string;
      email: string | null;
      name: string | null;
      role: Role;
      is_active: boolean;
      last_login_at: string | null;
    }>(
      `select user_id, email, name, role, is_active, last_login_at::text as last_login_at
       from profiles order by created_at desc`,
    );
    const access = await sql.query<{ user_id: string; individual_id: string }>(
      `select user_id, individual_id from user_individual_access`,
    );
    const byUser = new Map<string, string[]>();
    for (const row of access) {
      const list = byUser.get(row.user_id) ?? [];
      list.push(row.individual_id);
      byUser.set(row.user_id, list);
    }
    const invites = await sql.query<{
      id: number;
      email: string;
      name: string | null;
      role: Role;
      individual_ids: unknown;
      created_at: string;
      accepted_at: string | null;
    }>(
      `select id, email, name, role, individual_ids, created_at::text as created_at, accepted_at::text as accepted_at
       from invites order by created_at desc limit 50`,
    );
    return {
      users: users.map((u) => ({
        userId: u.user_id,
        email: u.email,
        name: u.name,
        role: u.role,
        isActive: u.is_active,
        lastLoginAt: u.last_login_at,
        individualIds: byUser.get(u.user_id) ?? [],
      })),
      invites: invites.map((i) => ({
        id: i.id,
        email: i.email,
        name: i.name,
        role: i.role,
        individualIds: Array.isArray(i.individual_ids) ? i.individual_ids : [],
        createdAt: i.created_at,
        acceptedAt: i.accepted_at,
      })),
    };
  });

export const createInvite = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) =>
    z
      .object({
        email: z.string().email(),
        name: z.string().min(1),
        role: z.enum(["admin", "coordinator", "annotator", "viewer"]),
        individualIds: z.array(z.string()).default([]),
      })
      .parse(input),
  )
  .handler(async ({ context, data }) => {
    const profile = await loadProfile(context.userId);
    if (!canManageUsers(profile)) throw new Error("Tylko administrator.");
    const sql = await getSql();
    const row = await sql.query<{ id: number }>(
      `insert into invites (email, name, role, individual_ids, created_by)
       values ($1,$2,$3,$4::jsonb,$5) returning id`,
      [data.email.trim().toLowerCase(), data.name.trim(), data.role, JSON.stringify(data.individualIds), context.userId],
    );
    await audit(context.userId, "invite_created", "invite", String(row[0].id), { email: data.email, role: data.role });
    const appHint = "Zaloguj się w portalu Stork Edit tym samym adresem e-mail (Google, X albo konto e-mail).";
    const text = [
      `Witaj ${data.name},`,
      "",
      "Masz zaproszenie do portalu Stork Edit (opisy zdjęć z kamer GPS bocianów białych).",
      `Rola: ${data.role}.`,
      data.individualIds.length ? `Osobniki: ${data.individualIds.join(", ")}` : "Dostęp do osobników nada administrator.",
      "",
      appHint,
      "",
      "Po pierwszym logowaniu administrator może jeszcze zmienić rolę i zakres osobników.",
    ].join("\n");
    const mailto = `mailto:${encodeURIComponent(data.email)}?subject=${encodeURIComponent("Zaproszenie do Stork Edit")}&body=${encodeURIComponent(text)}`;
    return { ok: true, inviteId: row[0].id, mailto, message: text };
  });

export const updateUserAccess = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) =>
    z
      .object({
        userId: z.string(),
        role: z.enum(["admin", "coordinator", "annotator", "viewer"]).optional(),
        isActive: z.boolean().optional(),
        individualIds: z.array(z.string()).optional(),
      })
      .parse(input),
  )
  .handler(async ({ context, data }) => {
    const profile = await loadProfile(context.userId);
    if (!canManageUsers(profile)) throw new Error("Tylko administrator.");
    const sql = await getSql();
    if (data.role) {
      if (data.userId === context.userId && data.role !== "admin") {
        throw new Error("Nie możesz zdjąć sobie roli administratora.");
      }
      await sql.query(`update profiles set role=$2, updated_at=now() where user_id=$1`, [data.userId, data.role]);
    }
    if (data.isActive != null) {
      if (data.userId === context.userId && data.isActive === false) {
        throw new Error("Nie możesz dezaktywować własnego konta.");
      }
      await sql.query(`update profiles set is_active=$2, updated_at=now() where user_id=$1`, [data.userId, data.isActive]);
    }
    if (data.individualIds) {
      await sql.query(`delete from user_individual_access where user_id=$1`, [data.userId]);
      for (const id of data.individualIds) {
        await sql.query(
          `insert into user_individual_access (user_id, individual_id) values ($1,$2) on conflict do nothing`,
          [data.userId, id],
        );
      }
    }
    await audit(context.userId, "user_updated", "profile", data.userId, data);
    return { ok: true };
  });
