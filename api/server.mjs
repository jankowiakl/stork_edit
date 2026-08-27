import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import pg from "pg";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const CORS = process.env.CORS_ORIGIN || "https://jankowiakl.github.io";
const PHOTO_DIR = process.env.PHOTO_DIR || "";
const JWT_SECRET = process.env.JWT_SECRET || "zmien-to";
const DATA_DIR = process.env.DATA_DIR || path.resolve(__dirname, "../data");

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

function json(res, code, body) {
  res.writeHead(code, {
    "content-type": "application/json; charset=utf-8",
    "access-control-allow-origin": CORS,
    "access-control-allow-credentials": "true",
    "access-control-allow-headers": "content-type, authorization",
    "access-control-allow-methods": "GET,POST,OPTIONS",
  });
  res.end(JSON.stringify(body));
}

function text(res, code, body, type = "text/plain; charset=utf-8") {
  res.writeHead(code, {
    "content-type": type,
    "access-control-allow-origin": CORS,
    "access-control-allow-credentials": "true",
  });
  res.end(body);
}

function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
  const digest = crypto.scryptSync(password, salt, 32).toString("hex");
  return `${salt}:${digest}`;
}

function verifyPassword(password, stored) {
  if (!stored || !stored.includes(":")) return false;
  const [salt, digest] = stored.split(":");
  return crypto.scryptSync(password, salt, 32).toString("hex") === digest;
}

function signToken(payload) {
  const data = Buffer.from(JSON.stringify({ ...payload, exp: Date.now() + 7 * 86400000 })).toString("base64url");
  const sig = crypto.createHmac("sha256", JWT_SECRET).update(data).digest("base64url");
  return `${data}.${sig}`;
}

function readToken(req) {
  const cookie = String(req.headers.cookie || "");
  const m = cookie.match(/(?:^|; )stork_token=([^;]+)/);
  const header = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  const raw = header || (m ? decodeURIComponent(m[1]) : "");
  if (!raw || !raw.includes(".")) return null;
  const [data, sig] = raw.split(".");
  const expect = crypto.createHmac("sha256", JWT_SECRET).update(data).digest("base64url");
  if (expect !== sig) return null;
  try {
    const payload = JSON.parse(Buffer.from(data, "base64url").toString());
    if (payload.exp && payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

async function readBody(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  if (!chunks.length) return {};
  return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
}

async function initDb() {
  const schema = fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8");
  await pool.query(schema);
  const n = await pool.query("select count(*)::int as n from photos");
  if (n.rows[0].n > 0) return;
  const individuals = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "seed-individuals.json"), "utf8"));
  const photos = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "seed-photos.json"), "utf8"));
  const gps = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "seed-gps.json"), "utf8"));
  for (const i of individuals) {
    await pool.query(
      `insert into individuals(id, ring, sex, site, display_name) values ($1,$2,$3,$4,$5) on conflict do nothing`,
      [i.id, i.ring, i.sex, i.site, i.name || i.display_name || null],
    );
  }
  for (const p of photos) {
    const url =
      p.photo_url ||
      `https://raw.githubusercontent.com/jankowiakl/stork-log-photos/main/${p.filename}`;
    const ins = await pool.query(
      `insert into photos (bird_id, filename, date_time, latitude, longitude, altitude_m, elevation_m, gps_time, address, country, close_city, geo_desc, photo_url, is_duplicate, needs_review)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
       on conflict (filename) do nothing returning id`,
      [
        p.bird_id,
        p.filename,
        p.date_time,
        p.latitude,
        p.longitude,
        p.altitude_m,
        p.elevation_m,
        p.gps_time,
        p.address || null,
        p.country || null,
        p.close_city || null,
        p.geo_desc || null,
        url,
        !!p.is_duplicate,
        !!p.needs_review,
      ],
    );
    const photoId = ins.rows[0]?.id;
    if (!photoId || !p.work_status || p.work_status === "unstarted") continue;
    await pool.query(
      `insert into photo_annotations (photo_id, work_status, analysed, quality_selected, pheno_period, residence, feather_perc, feather_occ, ciconia_num, env_desc_en, remarks, altitude, fly_ground, above_ground, height_class_100m, thermal_updraft, activity_class, agriculture_type, foraging_habitat_group, roost_site_group, period_day, artificial_lights, water_presence_class, spec1_abund, spec1_name, spec2_abund, spec2_name, is_interesting)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28)
       on conflict (photo_id) do nothing`,
      [
        photoId,
        p.work_status,
        p.work_status === "done" || p.work_status === "rejected" ? "yes" : "no",
        p.quality_selected || null,
        p.pheno_period || null,
        p.residence || null,
        p.feather_perc ?? null,
        p.feather_occ || null,
        p.ciconia_num ?? null,
        p.env_desc_en || null,
        p.remarks || null,
        p.altitude || null,
        p.fly_ground || null,
        p.above_ground ?? null,
        p.height_class_100m ?? null,
        p.thermal_updraft || null,
        p.activity_class || null,
        p.agriculture_type || null,
        p.foraging_habitat_group || null,
        p.roost_site_group || null,
        p.period_day || null,
        p.artificial_lights || null,
        p.water_presence_class || null,
        p.spec1_abund ?? null,
        p.spec1_name || null,
        p.spec2_abund ?? null,
        p.spec2_name || null,
        !!p.is_interesting,
      ],
    );
  }
  for (const [birdId, points] of Object.entries(gps)) {
    await pool.query(
      `insert into gps_tracks(bird_id, point_count, points) values ($1,$2,$3::jsonb) on conflict (bird_id) do nothing`,
      [birdId, Array.isArray(points) ? points.length : 0, JSON.stringify(points)],
    );
  }
  console.log(`Imported ${photos.length} photos`);
}

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === "OPTIONS") return json(res, 204, {});
    const url = new URL(req.url || "/", `http://${req.headers.host}`);
    const p = url.pathname;

    if (req.method === "GET" && p === "/api/health") return json(res, 200, { ok: true });

    if (req.method === "GET" && p === "/api/individuals") {
      const rows = await pool.query(`
        select i.id, i.ring, i.sex, i.site, i.display_name as "displayName",
          count(ph.id)::int as "photoCount",
          count(ph.id) filter (where a.work_status='done')::int as "doneCount",
          count(ph.id) filter (where a.work_status='draft')::int as "draftCount",
          count(ph.id) filter (where coalesce(a.work_status,'unstarted')='unstarted')::int as "unstartedCount",
          count(ph.id) filter (where a.work_status='rejected')::int as "rejectedCount",
          count(ph.id) filter (where a.is_interesting)::int as "interestingCount"
        from individuals i
        left join photos ph on ph.bird_id=i.id
        left join photo_annotations a on a.photo_id=ph.id
        group by i.id having count(ph.id)>0 order by i.id`);
      return json(res, 200, rows.rows);
    }

    const bird = p.match(/^\/api\/birds\/([^/]+)$/);
    if (req.method === "GET" && bird) {
      const birdId = decodeURIComponent(bird[1]);
      const photos = await pool.query(
        `select p.id, p.bird_id as "birdId", p.filename, p.date_time::text as "dateTime", p.latitude, p.longitude,
                p.altitude_m as "altitudeM", p.elevation_m as "elevationM", p.gps_time::text as "gpsTime", p.photo_url as "photoUrl",
                coalesce(a.work_status,'unstarted') as "workStatus", a.analysed, a.quality_selected as "qualitySelected",
                coalesce(a.is_interesting,false) as "isInteresting", p.is_duplicate as "isDuplicate", p.needs_review as "needsReview"
           from photos p left join photo_annotations a on a.photo_id=p.id
          where p.bird_id=$1 order by p.date_time, p.filename`,
        [birdId],
      );
      const gps = await pool.query(`select points, point_count from gps_tracks where bird_id=$1`, [birdId]);
      return json(res, 200, { track: photos.rows, gps: gps.rows[0]?.points || [], gpsCount: gps.rows[0]?.point_count || 0 });
    }

    if (req.method === "GET" && p.startsWith("/api/photos/") && !p.endsWith("/annotation")) {
      const id = Number(p.split("/")[3]);
      const rows = await pool.query(`select * from photos where id=$1`, [id]);
      if (!rows.rows[0]) return json(res, 404, { error: "not found" });
      return json(res, 200, rows.rows[0]);
    }

    if (req.method === "POST" && /\/api\/photos\/\d+\/annotation$/.test(p)) {
      const session = readToken(req);
      if (!session) return json(res, 401, { error: "login required" });
      return json(res, 501, { ok: false, errors: [{ message: "Zapis adnotacji: użyj pełnego backendu (save na NAS jest w kolejnej wersji schematu importu)." }] });
    }

    if (req.method === "POST" && p === "/api/auth/register") {
      const body = await readBody(req);
      const count = await pool.query("select count(*)::int as n from profiles");
      const role = count.rows[0].n === 0 ? "admin" : "annotator";
      const userId = crypto.randomUUID();
      await pool.query(
        `insert into profiles(user_id, email, name, role, password_hash, last_login_at) values ($1,$2,$3,$4,$5,now())`,
        [userId, body.email, body.name || body.email, role, hashPassword(body.password)],
      );
      const token = signToken({ userId, email: body.email, role });
      res.setHeader("set-cookie", `stork_token=${token}; Path=/; HttpOnly; SameSite=None; Secure; Max-Age=604800`);
      return json(res, 200, { userId, role, token });
    }

    if (req.method === "POST" && p === "/api/auth/login") {
      const body = await readBody(req);
      const rows = await pool.query(`select * from profiles where lower(email)=lower($1)`, [body.email]);
      const u = rows.rows[0];
      if (!u || !verifyPassword(body.password, u.password_hash)) return json(res, 401, { error: "Błędny e-mail lub hasło" });
      const token = signToken({ userId: u.user_id, email: u.email, role: u.role });
      res.setHeader("set-cookie", `stork_token=${token}; Path=/; HttpOnly; SameSite=None; Secure; Max-Age=604800`);
      return json(res, 200, { userId: u.user_id, role: u.role, token });
    }

    if (req.method === "GET" && p === "/api/me") {
      const session = readToken(req);
      if (!session) return json(res, 401, { error: "login required" });
      const rows = await pool.query(`select user_id as "userId", email, name, role, is_active as "isActive", must_change_password as "mustChangePassword" from profiles where user_id=$1`, [session.userId]);
      if (!rows.rows[0]) return json(res, 401, { error: "login required" });
      const access = await pool.query(`select individual_id from user_individual_access where user_id=$1`, [session.userId]);
      return json(res, 200, { ...rows.rows[0], individualIds: access.rows.map((r) => r.individual_id) });
    }

    if (req.method === "GET" && p.startsWith("/photos/") && PHOTO_DIR) {
      const file = path.basename(p);
      const full = path.join(PHOTO_DIR, file);
      if (!fs.existsSync(full)) return text(res, 404, "missing");
      res.writeHead(200, { "content-type": "image/jpeg", "access-control-allow-origin": CORS });
      fs.createReadStream(full).pipe(res);
      return;
    }

    return json(res, 404, { error: "not found", path: p });
  } catch (e) {
    console.error(e);
    return json(res, 500, { error: String(e.message || e) });
  }
});

initDb()
  .then(() => {
    server.listen(PORT, "0.0.0.0", () => console.log(`stork-edit api :${PORT}`));
  })
  .catch((e) => {
    console.error("DB init failed", e);
    process.exit(1);
  });
