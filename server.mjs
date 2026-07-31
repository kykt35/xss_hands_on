#!/usr/bin/env node

import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { randomBytes, timingSafeEqual } from "node:crypto";

const COOKIE_NAME = "tenjin_session_id";
const SESSION_COOKIE_HTTPONLY_ENV = "SESSION_COOKIE_HTTPONLY";
const ROOT = resolve(fileURLToPath(new URL(".", import.meta.url)));
const PORT = Number.parseInt(process.argv[2] ?? "8080", 10);
const cookieHttpOnly = process.env[SESSION_COOKIE_HTTPONLY_ENV] === "1";

const users = {
  "alice@example.test": {
    id: "user-alice",
    email: "alice@example.test",
    password: "password",
    name: "Alice",
    role: "ランチ会員",
    account: {
      memberId: "TENJIN-001",
      favoriteShop: "てんじんラーメン横丁",
      savedMemo: "辛子高菜のある店を優先して探す",
      points: 1280,
    },
  },
  "bob@example.test": {
    id: "user-bob",
    email: "bob@example.test",
    password: "password",
    name: "Bob",
    role: "レビュー投稿者",
    account: {
      memberId: "TENJIN-002",
      favoriteShop: "カフェ・ヒルネ",
      savedMemo: "午後に作業しやすい席を探している",
      points: 640,
    },
  },
};

const sessions = new Map();

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
};

function publicUser(user) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  };
}

function trainingInfo() {
  return {
    cookieName: COOKIE_NAME,
    httpOnly: cookieHttpOnly,
  };
}

function buildSessionCookie(sessionId, { maxAge } = {}) {
  const parts = [`${COOKIE_NAME}=${sessionId}`, "Path=/", "SameSite=Lax"];
  if (maxAge !== undefined) {
    parts.push(`Max-Age=${maxAge}`);
    if (maxAge <= 0) {
      parts.push("Expires=Thu, 01 Jan 1970 00:00:00 GMT");
    }
  }
  if (cookieHttpOnly) {
    parts.push("HttpOnly");
  }
  return parts.join("; ");
}

function sendJson(response, statusCode, payload, headers = {}) {
  const body = Buffer.from(JSON.stringify(payload), "utf8");
  response.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": body.length,
    "Cache-Control": "no-store",
    ...headers,
  });
  response.end(body);
}

function parseCookies(cookieHeader = "") {
  const cookies = new Map();
  for (const part of cookieHeader.split(";")) {
    const [rawName, ...rawValueParts] = part.trim().split("=");
    if (!rawName || rawValueParts.length === 0) {
      continue;
    }
    cookies.set(rawName, rawValueParts.join("="));
  }
  return cookies;
}

function currentUser(request) {
  const cookies = parseCookies(request.headers.cookie);
  const sessionId = cookies.get(COOKIE_NAME);
  if (!sessionId) {
    return { sessionId: null, user: null };
  }

  const session = sessions.get(sessionId);
  if (!session) {
    return { sessionId, user: null };
  }

  const user = users[session.email];
  if (!user) {
    sessions.delete(sessionId);
    return { sessionId, user: null };
  }

  return { sessionId, user };
}

function constantTimeEquals(input, expected) {
  const inputBuffer = Buffer.from(input);
  const expectedBuffer = Buffer.from(expected);
  return (
    inputBuffer.length === expectedBuffer.length &&
    timingSafeEqual(inputBuffer, expectedBuffer)
  );
}

async function readJson(request) {
  const length = Number.parseInt(request.headers["content-length"] ?? "0", 10);
  if (length > 4096) {
    throw new Error("リクエストが大きすぎます。");
  }
  if (length === 0) {
    return {};
  }

  const chunks = [];
  let received = 0;
  for await (const chunk of request) {
    received += chunk.length;
    if (received > 4096) {
      throw new Error("リクエストが大きすぎます。");
    }
    chunks.push(chunk);
  }

  let payload;
  try {
    payload = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new Error("JSONとして解釈できません。");
  }

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error("JSONオブジェクトを送信してください。");
  }
  return payload;
}

async function handleApi(request, response, pathname) {
  if (request.method === "GET" && pathname === "/api/me") {
    const { user } = currentUser(request);
    sendJson(response, 200, {
      authenticated: Boolean(user),
      user: user ? publicUser(user) : null,
      training: trainingInfo(),
    });
    return true;
  }

  if (request.method === "GET" && pathname === "/api/account") {
    const { user } = currentUser(request);
    if (!user) {
      sendJson(response, 401, {
        authenticated: false,
        error: "ログインが必要です。",
        training: trainingInfo(),
      });
      return true;
    }

    sendJson(response, 200, {
      authenticated: true,
      user: publicUser(user),
      account: user.account,
      training: trainingInfo(),
    });
    return true;
  }

  if (request.method === "POST" && pathname === "/api/login") {
    let payload;
    try {
      payload = await readJson(request);
    } catch (error) {
      sendJson(response, 400, { error: error.message });
      return true;
    }

    const email = String(payload.email ?? "").trim().toLowerCase();
    const password = String(payload.password ?? "");
    const user = users[email];

    if (!user || !constantTimeEquals(password, user.password)) {
      sendJson(response, 401, {
        authenticated: false,
        error: "メールアドレスまたはパスワードが違います。",
        training: trainingInfo(),
      });
      return true;
    }

    const sessionId = randomBytes(32).toString("base64url");
    sessions.set(sessionId, {
      email: user.email,
      createdAt: Math.floor(Date.now() / 1000),
    });

    sendJson(
      response,
      200,
      {
        authenticated: true,
        user: publicUser(user),
        training: trainingInfo(),
      },
      { "Set-Cookie": buildSessionCookie(sessionId) },
    );
    return true;
  }

  if (request.method === "POST" && pathname === "/api/logout") {
    const { sessionId } = currentUser(request);
    if (sessionId) {
      sessions.delete(sessionId);
    }

    sendJson(
      response,
      200,
      {
        authenticated: false,
        user: null,
        training: trainingInfo(),
      },
      { "Set-Cookie": buildSessionCookie("", { maxAge: 0 }) },
    );
    return true;
  }

  if (pathname.startsWith("/api/")) {
    sendJson(response, 404, { error: "APIが見つかりません。" });
    return true;
  }

  return false;
}

function resolveStaticPath(pathname) {
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(pathname);
  } catch {
    return null;
  }

  const requestPath = decodedPath === "/" ? "/index.html" : decodedPath;
  const filePath = resolve(join(ROOT, requestPath));
  const rootRelative = relative(ROOT, filePath);
  if (rootRelative.startsWith("..") || rootRelative === ".." || rootRelative.startsWith(`..${sep}`)) {
    return null;
  }
  return filePath;
}

async function serveStatic(request, response, pathname) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Method Not Allowed");
    return;
  }

  const filePath = resolveStaticPath(pathname);
  if (!filePath) {
    response.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Bad Request");
    return;
  }

  let fileStat;
  try {
    fileStat = await stat(filePath);
  } catch {
    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Not Found");
    return;
  }

  if (!fileStat.isFile()) {
    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Not Found");
    return;
  }

  response.writeHead(200, {
    "Content-Type": mimeTypes[extname(filePath)] ?? "application/octet-stream",
    "Content-Length": fileStat.size,
  });

  if (request.method === "HEAD") {
    response.end();
    return;
  }

  createReadStream(filePath).pipe(response);
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url ?? "/", `http://${request.headers.host ?? "localhost"}`);
  const handled = await handleApi(request, response, url.pathname);
  if (handled) {
    return;
  }

  await serveStatic(request, response, url.pathname);
});

server.listen(PORT, "127.0.0.1", () => {
  console.log("XSS ハンズオンを起動します");
  console.log(`ブラウザで次を開いてください: http://localhost:${PORT}`);
  console.log(`Session Cookie: ${COOKIE_NAME}`);
  console.log(`HttpOnly: ${cookieHttpOnly ? "ON" : "OFF"}`);
  console.log("停止するには Ctrl+C を押してください");
  console.log();
});

process.on("SIGINT", () => {
  server.close(() => {
    console.log("\n停止しました。");
    process.exit(0);
  });
});
