import test from "node:test";
import assert from "node:assert/strict";
import worker, { htmlToText, safeFilename, MAX_MESSAGE_BYTES } from "../src/worker.js";

class FakeD1 {
  threads = [];
  messages = [];
  attachments = [];

  prepare(sql) {
    const db = this;
    return {
      bind(...values) {
        return {
          first: async () => db.first(sql, values),
          run: async () => db.run(sql, values)
        };
      }
    };
  }

  async first(sql, values) {
    if (sql.includes("SELECT id,thread_id,forward_status FROM inbox_messages")) {
      return this.messages.find(row => row.to_email === values[0] && row.message_id === values[1]) || null;
    }
    if (sql.includes("SELECT thread_id FROM inbox_messages")) {
      return this.messages.find(row => row.to_email === values[0] && row.message_id === values[1]) || null;
    }
    if (sql.includes("SELECT id FROM inbox_threads")) {
      return this.threads.find(row => row.mailbox === values[0] && row.original_message_id === values[1]) || null;
    }
    throw new Error("Unexpected FakeD1 SELECT: " + sql);
  }

  async batch(statements) {
    const results = [];
    for (const statement of statements) results.push(await statement.run());
    return results;
  }

  async run(sql, values) {
    if (sql.startsWith("INSERT OR IGNORE INTO inbox_threads")) {
      const [id, mailbox, original_message_id, sender_email, sender_name, subject, created_at, updated_at, last_message_at] = values;
      if (this.threads.some(row => row.id === id)) return { meta: { changes: 0 } };
      this.threads.push({ id, mailbox, original_message_id, sender_email, sender_name, subject, status: "unread", created_at, updated_at, last_message_at, message_count: 1 });
      return { meta: { changes: 1 } };
    }

    if (sql.startsWith("INSERT OR IGNORE INTO inbox_messages")) {
      const [id, thread_id, from_email, to_email, subject, text_body, message_id, in_reply_to, references_header, created_at] = values;
      const duplicate = this.messages.some(row => row.id === id || (message_id && row.thread_id === thread_id && row.message_id === message_id));
      if (duplicate) return { meta: { changes: 0 } };
      this.messages.push({ id, thread_id, direction: "inbound", from_email, to_email, subject, text_body, message_id, in_reply_to, references_header, delivery_status: "received", forward_status: "pending", created_at });
      return { meta: { changes: 1 } };
    }

    if (sql.startsWith("INSERT OR IGNORE INTO inbox_attachments")) {
      const [id, message_id, filename, content_type, size_bytes, object_key, content_id, disposition] = values;
      if (this.attachments.some(row => row.id === id || row.object_key === object_key)) return { meta: { changes: 0 } };
      this.attachments.push({ id, message_id, filename, content_type, size_bytes, object_key, content_id, disposition });
      return { meta: { changes: 1 } };
    }

    if (sql.startsWith("UPDATE inbox_threads")) {
      const [updated_at, last_message_at, id] = values;
      const thread = this.threads.find(row => row.id === id);
      if (!thread) return { meta: { changes: 0 } };
      thread.updated_at = updated_at;
      thread.last_message_at = last_message_at;
      thread.message_count += 1;
      return { meta: { changes: 1 } };
    }

    if (sql.includes("SET forward_status='failed'")) {
      const [forward_error, id] = values;
      const row = this.messages.find(item => item.id === id);
      if (!row) return { meta: { changes: 0 } };
      row.forward_status = "failed";
      row.forward_error = forward_error;
      return { meta: { changes: 1 } };
    }

    if (sql.includes("SET forward_status='forwarded'")) {
      const [id] = values;
      const row = this.messages.find(item => item.id === id);
      if (!row) return { meta: { changes: 0 } };
      row.forward_status = "forwarded";
      row.forward_error = null;
      return { meta: { changes: 1 } };
    }

    throw new Error("Unexpected FakeD1 statement: " + sql);
  }
}

class FakeR2 {
  objects = new Map();

  async put(key, value) {
    this.objects.set(key, new Uint8Array(value));
  }
}

function makeEmail({
  to = "support@dolma.cc",
  id = "<mail-1@example.com>",
  inReplyTo = "",
  references = "",
  subject = "Test message",
  body = "Hello from the customer",
  withAttachment = false,
  forward = async () => ({})
} = {}) {
  const boundary = "dolma-boundary";
  const headersText = [
    "From: Sender <sender@example.com>",
    "To: " + to,
    "Subject: " + subject,
    "Message-ID: " + id,
    inReplyTo ? "In-Reply-To: " + inReplyTo : "",
    references ? "References: " + references : "",
    "MIME-Version: 1.0"
  ].filter(Boolean);

  const mime = withAttachment
    ? [
        ...headersText,
        'Content-Type: multipart/mixed; boundary="' + boundary + '"',
        "",
        "--" + boundary,
        "Content-Type: text/plain; charset=utf-8",
        "",
        body,
        "--" + boundary,
        'Content-Type: text/plain; name="../../note.txt"',
        'Content-Disposition: attachment; filename="../../note.txt"',
        "Content-Transfer-Encoding: base64",
        "",
        "YXR0YWNobWVudCBjb250ZW50",
        "--" + boundary + "--",
        ""
      ].join("\r\n")
    : [...headersText, "Content-Type: text/plain; charset=utf-8", "", body, ""].join("\r\n");

  const bytes = new TextEncoder().encode(mime);
  return {
    to,
    from: "sender@example.com",
    headers: new Headers({
      "message-id": id,
      subject,
      ...(inReplyTo ? { "in-reply-to": inReplyTo } : {}),
      ...(references ? { references } : {})
    }),
    rawSize: bytes.byteLength,
    raw: new ReadableStream({
      start(controller) {
        controller.enqueue(bytes);
        controller.close();
      }
    }),
    rejected: "",
    forwardedTo: [],
    setReject(reason) { this.rejected = reason; },
    async forward(destination) {
      this.forwardedTo.push(destination);
      return forward();
    }
  };
}

const makeEnv = (db = new FakeD1(), r2 = new FakeR2()) => ({
  MAIL_DB: db,
  MAIL_ATTACHMENTS: r2,
  FORWARD_TO_EMAIL: "bblaock@gmail.com"
});

test("HTML fallback produces plain text without script/style/head content", () => {
  assert.equal(htmlToText("<p>Hello &amp; welcome</p><script>alert(1)</script><p>Second</p>"), "Hello & welcome\nSecond");
});

test("attachment filenames cannot escape the private object prefix", () => {
  assert.equal(safeFilename("../../secret.txt", 0), "____secret.txt");
  assert.equal(safeFilename("\\0bad", 0), "_0bad");
});

test("accepts the isolated preview mailbox address", async () => {
  const email = makeEmail({ to: "mail-test@dolma.cc" });
  const db = new FakeD1();
  await worker.email(email, makeEnv(db));
  assert.equal(email.rejected, "");
  assert.equal(db.messages.length, 1);
  assert.deepEqual(email.forwardedTo, ["bblaock@gmail.com"]);
});

test("rejects an unconfigured recipient before reading or forwarding", async () => {
  const email = makeEmail({ to: "other@dolma.cc" });
  await worker.email(email, makeEnv());
  assert.match(email.rejected, /not configured/);
  assert.deepEqual(email.forwardedTo, []);
});

test("rejects oversized messages before parsing", async () => {
  const email = makeEmail();
  email.rawSize = MAX_MESSAGE_BYTES + 1;
  await worker.email(email, makeEnv());
  assert.match(email.rejected, /size/);
  assert.deepEqual(email.forwardedTo, []);
});

test("parses a real MIME message, stores its body and attachment, then forwards", async () => {
  const db = new FakeD1();
  const r2 = new FakeR2();
  const email = makeEmail({ withAttachment: true });
  await worker.email(email, makeEnv(db, r2));

  assert.equal(db.threads.length, 1);
  assert.equal(db.messages.length, 1);
  assert.equal(db.messages[0].text_body, "Hello from the customer");
  assert.equal(db.messages[0].forward_status, "forwarded");
  assert.equal(db.attachments.length, 1);
  assert.equal(db.attachments[0].filename, "____note.txt");
  assert.equal(r2.objects.size, 1);
  assert.equal(new TextDecoder().decode([...r2.objects.values()][0]), "attachment content");
  assert.deepEqual(email.forwardedTo, ["bblaock@gmail.com"]);
});

test("threads replies by In-Reply-To instead of creating unrelated conversations", async () => {
  const db = new FakeD1();
  const env = makeEnv(db);

  await worker.email(makeEmail({ id: "<root@example.com>", body: "First" }), env);
  await worker.email(makeEmail({
    id: "<reply@example.com>",
    inReplyTo: "<root@example.com>",
    references: "<root@example.com>",
    subject: "Re: Test message",
    body: "Second"
  }), env);

  assert.equal(db.threads.length, 1);
  assert.equal(db.messages.length, 2);
  assert.equal(db.threads[0].message_count, 2);
  assert.equal(db.messages[0].thread_id, db.messages[1].thread_id);
  assert.equal(db.messages[1].text_body.trim(), "Second");
});

test("a successful delivery retry does not insert or forward the same Message-ID twice", async () => {
  const db = new FakeD1();
  const env = makeEnv(db);
  const first = makeEmail({ id: "<retry@example.com>" });
  const second = makeEmail({ id: "<retry@example.com>" });

  await worker.email(first, env);
  await worker.email(second, env);

  assert.equal(db.threads.length, 1);
  assert.equal(db.messages.length, 1);
  assert.deepEqual(first.forwardedTo, ["bblaock@gmail.com"]);
  assert.deepEqual(second.forwardedTo, []);
});

test("a forwarding failure is recorded and a retry resumes the existing message", async () => {
  const db = new FakeD1();
  const env = makeEnv(db);
  const failed = makeEmail({
    id: "<failed-forward@example.com>",
    forward: async () => { throw new Error("temporary Gmail delivery failure"); }
  });

  await assert.rejects(worker.email(failed, env), /temporary Gmail delivery failure/);
  assert.equal(db.messages.length, 1);
  assert.equal(db.messages[0].forward_status, "failed");
  assert.match(db.messages[0].forward_error, /temporary Gmail delivery failure/);

  const retried = makeEmail({ id: "<failed-forward@example.com>" });
  await worker.email(retried, env);

  assert.equal(db.messages.length, 1);
  assert.equal(db.messages[0].forward_status, "forwarded");
  assert.deepEqual(retried.forwardedTo, ["bblaock@gmail.com"]);
});

// Rebuild trigger after the isolated preview alias change.
