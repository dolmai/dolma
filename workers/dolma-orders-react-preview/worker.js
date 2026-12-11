const PREVIEW_ORIGIN = "https://dolma-react-preview.pages.dev";

const allowed = (origin) => { try { const url = new URL(origin); return url.protocol === "https:" && (origin === PREVIEW_ORIGIN || url.hostname.endsWith(".dolma-react-preview.pages.dev") || url.hostname.endsWith(".dollma.pages.dev")); } catch { return false; } };
const headersFor = (origin) => ({
  "Access-Control-Allow-Origin": allowed(origin) ? origin : "null",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, Authorization",
  "Access-Control-Max-Age": "86400",
  "Vary": "Origin"
});
const json = (data, status, origin) => Response.json(data, {
  status: status || 200,
  headers: { ...headersFor(origin), "Cache-Control": "no-store" }
});
const normalizePhone = (value) => {
  let digits = String(value || "").replace(/[^0-9]/g, "");
  if (digits.startsWith("00964")) digits = "0" + digits.slice(5);
  else if (digits.startsWith("964")) digits = "0" + digits.slice(3);
  if (/^7[0-9]{9}$/.test(digits)) digits = "0" + digits;
  return digits;
};
const sha256 = async (value) => {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
};
const money = (value) => Number(value || 0).toLocaleString("en-US");

async function applyRateLimit(db, key, limit) {
  const row = await db.prepare(
    "INSERT INTO customer_rate(chat_id, window_start, count) VALUES(?, ?, 1) " +
    "ON CONFLICT(chat_id) DO UPDATE SET count = customer_rate.count + 1, window_start = excluded.window_start " +
    "WHERE customer_rate.count < ? RETURNING count"
  ).bind(key, new Date().toISOString(), limit).first();
  return Boolean(row);
}

async function listPreviewCatalog(request, env, origin) {
  if (request.method !== "GET") return json({ ok: false, error: "Method not allowed" }, 405, origin);
  const [categoryResult, productResult] = await Promise.all([
    env.DB.prepare(
      "SELECT id,label,title,description,image_url,image_alt,ingredients_json,sort_order " +
      "FROM categories WHERE active=1 ORDER BY sort_order,id"
    ).all(),
    env.DB.prepare(
      "SELECT p.product_id,p.name,p.detail,p.category,p.price,p.image_url,p.sort_order " +
      "FROM products p INNER JOIN categories c ON c.id=p.category " +
      "WHERE p.active=1 AND c.active=1 " +
      "ORDER BY c.sort_order,c.id,p.sort_order,p.name"
    ).all()
  ]);
  const categories = (categoryResult.results || []).map((row) => {
    let ingredients = [];
    try {
      const parsed = JSON.parse(row.ingredients_json || "[]");
      if (Array.isArray(parsed)) ingredients = parsed.filter((item) => typeof item === "string").slice(0, 40);
    } catch { ingredients = []; }
    return {
      id: String(row.id || ""),
      label: String(row.label || ""),
      title: String(row.title || ""),
      description: String(row.description || ""),
      image_url: String(row.image_url || ""),
      image_alt: String(row.image_alt || row.label || ""),
      ingredients,
      sort_order: Number(row.sort_order || 0)
    };
  });
  const products = (productResult.results || []).map((row) => ({
    product_id: String(row.product_id || ""),
    name: String(row.name || ""),
    detail: String(row.detail || ""),
    category: String(row.category || ""),
    price: Number(row.price || 0),
    image_url: String(row.image_url || ""),
    sort_order: Number(row.sort_order || 0)
  }));
  return json({ ok: true, categories, products, preview: true }, 200, origin);
}
async function allocatePreviewOrderCode(db) {
  const value = new Uint32Array(1);
  const limit = 0x100000000 - (0x100000000 % 1000000);
  for (let attempt = 0; attempt < 12; attempt += 1) {
    do { crypto.getRandomValues(value); } while (value[0] >= limit);
    const code = String(value[0] % 1000000).padStart(6, "0");
    const existing = await db.prepare("SELECT id FROM orders WHERE id = ?").bind(code).first();
    if (!existing) return code;
  }
  throw new Error("Unable to allocate a unique six-digit preview order code");
}

async function authenticatePreviewCustomer(request, env) {
  const token = (request.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!/^[a-f0-9]{64}$/i.test(token) || !env.AUTH_API) return null;
  let authUrl;
  try {
    authUrl = new URL(env.AUTH_API);
    if (authUrl.protocol !== "https:" || authUrl.hostname !== "dolma-customer-auth-preview.bblaock.workers.dev") return null;
  } catch { return null; }
  try {
    const response = await fetch(authUrl.origin + "/api/auth/me", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": "Bearer " + token, "Origin": PREVIEW_ORIGIN },
      body: "{}"
    });
    if (!response.ok) return null;
    const data = await response.json();
    const id = String(data?.customer?.id || "");
    return /^[a-f0-9-]{16,64}$/i.test(id) ? id : null;
  } catch { return null; }
}

async function createPreviewOrder(request, env, origin) {
  if (request.method !== "POST") return json({ ok: false, error: "Method not allowed" }, 405, origin);
  const raw = await request.text();
  if (raw.length > 16384) return json({ ok: false, error: "Payload too large" }, 413, origin);

  let body;
  try { body = JSON.parse(raw); }
  catch { return json({ ok: false, error: "Invalid JSON" }, 400, origin); }

  const hasSession = Boolean(request.headers.get("Authorization"));
  const customerId = hasSession ? await authenticatePreviewCustomer(request, env) : null;
  if (hasSession && !customerId) return json({ ok: false, error: "جلسة الحساب غير صالحة. سجّل دخولك من جديد." }, 401, origin);

  const customer = body && body.customer;
  const items = body && body.items;
  const deliveryFee = body && body.deliveryFee;
  const area = body && typeof body.area === "string" ? body.area.trim() : "";
  const note = body && typeof body.note === "string" ? body.note.trim() : "";

  if (
    !customer ||
    typeof customer.name !== "string" ||
    typeof customer.phone !== "string" ||
    typeof customer.address !== "string" ||
    customer.name.trim().length < 2 ||
    customer.name.length > 120 ||
    !/^07[0-9]{9}$/.test(normalizePhone(customer.phone)) ||
    customer.address.trim().length < 8 ||
    customer.address.length > 500 ||
    (body.note !== undefined && (typeof body.note !== "string" || body.note.length > 500)) ||
    !Array.isArray(items) ||
    items.length < 1 ||
    items.length > 25 ||
    !Number.isInteger(deliveryFee) ||
    ![3000, 5000].includes(deliveryFee)
  ) return json({ ok: false, error: "Invalid order" }, 400, origin);

  const quantities = new Map();
  for (const item of items) {
    if (!item || typeof item.id !== "string" || !Number.isInteger(item.qty) || item.qty < 1 || item.qty > 99) {
      return json({ ok: false, error: "Invalid item" }, 400, origin);
    }
    const totalQty = (quantities.get(item.id) || 0) + item.qty;
    if (totalQty > 99) return json({ ok: false, error: "Quantity limit exceeded" }, 400, origin);
    quantities.set(item.id, totalQty);
  }

  let subtotal = 0;
  const orderLines = [];
  for (const [id, qty] of quantities.entries()) {
    const product = await env.DB.prepare(
      "SELECT p.product_id,p.name,p.detail,p.price FROM products p " +
      "INNER JOIN categories c ON c.id=p.category " +
      "WHERE p.product_id=? AND p.active=1 AND c.active=1"
    ).bind(id).first();
    if (!product) return json({ ok: false, error: "Unknown product" }, 400, origin);
    const unitPrice = Number(product.price);
    if (!Number.isSafeInteger(unitPrice) || unitPrice < 100 || unitPrice > 10000000) {
      return json({ ok: false, error: "Invalid product price" }, 409, origin);
    }
    const amount = unitPrice * qty;
    subtotal += amount;
    const detail = product.detail ? " (" + product.detail + ")" : "";
    orderLines.push(product.name + detail + " × " + qty + " = " + money(amount) + " د.ع");
  }

  const date = new Date().toISOString().slice(0, 10);
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const ipKey = "react-preview-ip:" + date + ":" + await sha256(ip);
  if (!(await applyRateLimit(env.DB, ipKey, 10))) {
    return json({ ok: false, error: "وصلت للحد اليومي لطلبات المعاينة." }, 429, origin);
  }

  const canonicalItems = Array.from(quantities.entries()).sort(([a], [b]) => a.localeCompare(b));
  const fingerprint = await sha256(JSON.stringify([
    customer.name.trim(), normalizePhone(customer.phone), customer.address.trim(), area, note, deliveryFee, canonicalItems
  ]));
  const duplicateKey = "react-preview-duplicate:" + date + ":" + fingerprint;
  const claimed = await env.DB.prepare(
    "INSERT OR IGNORE INTO customer_rate(chat_id, window_start, count) VALUES(?, ?, 1)"
  ).bind(duplicateKey, new Date().toISOString()).run();
  if (Number(claimed.meta?.changes || 0) !== 1) {
    return json({ ok: false, error: "Duplicate order" }, 409, origin);
  }

  let orderId;
  try { orderId = await allocatePreviewOrderCode(env.DB); }
  catch { return json({ ok: false, error: "تعذر إنشاء كود تتبع فريد. حاول مرة ثانية." }, 503, origin); }
  try {
    await env.DB.prepare(
      "INSERT INTO orders(id,status,customer_id,customer_name,customer_phone,customer_address,area,lines_json,subtotal,delivery_fee,total,admin_chat_id,admin_message_id) " +
      "VALUES(?, 'new', ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL)"
    ).bind(
      orderId,
      customerId,
      customer.name.trim(),
      normalizePhone(customer.phone),
      customer.address.trim(),
      area,
      JSON.stringify(orderLines),
      subtotal,
      deliveryFee,
      subtotal + deliveryFee
    ).run();
  } catch (error) {
    await env.DB.prepare("DELETE FROM customer_rate WHERE chat_id = ?").bind(duplicateKey).run();
    throw error;
  }

  return json({ ok: true, orderId, preview: true }, 200, origin);
}

async function claimPreviewOrder(request, env, origin) {
  if (request.method !== "POST") return json({ ok: false, error: "Method not allowed" }, 405, origin);
  const customerId = await authenticatePreviewCustomer(request, env);
  if (!customerId) return json({ ok: false, error: "سجّل دخولك أولاً حتى تربط الطلب بحسابك." }, 401, origin);
  let body;
  try { body = await request.json(); } catch { return json({ ok: false, error: "بيانات غير صالحة." }, 400, origin); }
  const code = String(body?.code || "").replace(/\D/g, "");
  if (!/^\d{6}$/.test(code)) return json({ ok: false, error: "كود التتبع لازم يتكوّن من 6 أرقام." }, 400, origin);
  const date = new Date().toISOString().slice(0, 10);
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const ipKey = "preview-claim-ip:" + date + ":" + await sha256(ip);
  const customerKey = "preview-claim-customer:" + date + ":" + customerId;
  const globalKey = "preview-claim-global:" + date;
  if (
    !(await applyRateLimit(env.DB, ipKey, 5)) ||
    !(await applyRateLimit(env.DB, customerKey, 10)) ||
    !(await applyRateLimit(env.DB, globalKey, 100))
  ) {
    return json({ ok: false, error: "محاولات كثيرة. حاول مرة ثانية باچر." }, 429, origin);
  }
  const order = await env.DB.prepare("SELECT id, customer_id FROM orders WHERE id = ?").bind(code).first();
  if (!order) return json({ ok: false, error: "كود التتبع غير صحيح أو الطلب غير موجود." }, 404, origin);
  if (order.customer_id && String(order.customer_id) !== customerId) {
    return json({ ok: false, error: "هذا الرقم مربوط بحساب ثاني ولا يمكن تتبعه من حسابك." }, 409, origin);
  }
  if (String(order.customer_id || "") === customerId) {
    return json({ ok: true, linked: true, message: "هذا الطلب مربوط بحسابك من قبل." }, 200, origin);
  }
  const updated = await env.DB.prepare(
    "UPDATE orders SET customer_id = ? WHERE id = ? AND customer_id IS NULL"
  ).bind(customerId, code).run();
  if (Number(updated.meta?.changes || 0) !== 1) {
    const latest = await env.DB.prepare("SELECT customer_id FROM orders WHERE id = ?").bind(code).first();
    if (String(latest?.customer_id || "") !== customerId) {
      return json({ ok: false, error: "هذا الرقم مربوط بحساب ثاني ولا يمكن تتبعه من حسابك." }, 409, origin);
    }
  }
  return json({ ok: true, linked: true, message: "تم ربط الطلب بحسابك بنجاح." }, 200, origin);
}

async function listPreviewOrders(request, env, origin) {
  if (request.method !== "GET") return json({ ok: false, error: "Method not allowed" }, 405, origin);
  const customerId = await authenticatePreviewCustomer(request, env);
  if (!customerId) return json({ ok: false, error: "سجّل دخولك حتى تشوف طلباتك." }, 401, origin);
  const result = await env.DB.prepare(
    "SELECT id, status, lines_json, subtotal, delivery_fee, total, created_at " +
    "FROM orders WHERE customer_id = ? ORDER BY created_at DESC LIMIT 50"
  ).bind(customerId).all();
  const orders = (result.results || []).map((order) => {
    let items = [];
    try {
      const parsed = JSON.parse(order.lines_json || "[]");
      if (Array.isArray(parsed)) items = parsed.filter((line) => typeof line === "string").slice(0, 25);
    } catch { items = []; }
    return {
      id: String(order.id || ""), status: String(order.status || "new"), items,
      subtotal: Number(order.subtotal || 0), deliveryFee: Number(order.delivery_fee || 0),
      total: Number(order.total || 0), createdAt: String(order.created_at || "")
    };
  });
  return json({ ok: true, orders, preview: true }, 200, origin);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") || "";

    if (env.PREVIEW_ONLY !== "true") {
      return new Response("Preview worker is not configured", { status: 503 });
    }
    if (!allowed(origin)) return new Response("Origin not allowed", { status: 403 });

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: headersFor(origin)
      });
    }

    if (url.pathname === "/health" && request.method === "GET") {
      return json({ ok: true, service: "dolma-orders-react-preview", isolated: true }, 200, origin);
    }
    if (!env.DB) return json({ ok: false, error: "Preview database unavailable" }, 503, origin);
    if (url.pathname === "/catalog") return listPreviewCatalog(request, env, origin);
    if (url.pathname === "/order") return createPreviewOrder(request, env, origin);
    if (url.pathname === "/customer/orders/claim") return claimPreviewOrder(request, env, origin);
    if (url.pathname === "/customer/orders") return listPreviewOrders(request, env, origin);
    return json({ ok: false, error: "Not found" }, 404, origin);
  }
};
