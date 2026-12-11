import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { join } from "node:path";

const port = 8766;
const host = `127.0.0.1:${port}`;
const origin = `http://${host}`;
const root = fileURLToPath(new URL(".", import.meta.url));
const textModel = "gpt-5-mini";
const imageModel = "gpt-image-2";
const maxRequest = 8 * 1024 * 1024;
const files = new Set([
  "admin.html", "admin-capture.html", "prompt-admin.html", "problem-list.html",
  "prompt-list.html", "set-create.html", "set-list.html", "admin-ui.css",
  "admin-ui.js", "prompt-browser.css", "prompt-browser.js", "copy-original.js",
  "campus-prompt-templates.js"
]);

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function json(response, status, body) {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  response.end(JSON.stringify(body));
}

async function readJson(request) {
  if (request.headers["content-type"]?.split(";")[0] !== "application/json") {
    throw new RequestError(415, "画像生成のリクエスト形式が違います。");
  }
  let size = 0;
  const buffers = [];
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > maxRequest) {
      request.resume();
      throw new RequestError(413, "元写真が大きすぎます。");
    }
    buffers.push(chunk);
  }
  try {
    const data = JSON.parse(Buffer.concat(buffers).toString("utf8"));
    if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error();
    return data;
  } catch {
    throw new RequestError(400, "画像生成の入力を読み取れませんでした。");
  }
}

export function chooseImageSize(width, height) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 ||
      Math.max(width, height) / Math.min(width, height) > 3) {
    throw new RequestError(400, "元写真は縦横比1:3〜3:1の範囲で選んでください。");
  }
  const ratio = width / height;
  let best;
  for (let w = 512; w <= 1536; w += 16) {
    for (let h = 512; h <= 1536; h += 16) {
      if (w * h < 655360 || Math.max(w, h) / Math.min(w, h) > 3) continue;
      const mismatch = Math.abs(Math.log(w / h / ratio));
      const areaDifference = Math.abs(w * h - 1024 ** 2) / 1024 ** 2;
      const score = mismatch * 50 + areaDifference * .015;
      if (!best || score < best.score) best = { score, width: w, height: h };
    }
  }
  return `${best.width}x${best.height}`;
}

async function openAi(fetchApi, key, path, body, stage) {
  const isJson = !(body instanceof FormData);
  try {
    const response = await fetchApi(`https://api.openai.com/v1/${path}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, ...(isJson ? { "Content-Type": "application/json" } : {}) },
      body: isJson ? JSON.stringify(body) : body,
      signal: AbortSignal.timeout(path === "responses" ? 120000 : 300000)
    });
    if (!response.ok) {
      const details = await response.json().catch(() => ({}));
      const code = details?.error?.code;
      const messages = {
        401: "APIキーを確認してください。",
        403: "APIプロジェクトにモデルの利用権限があるか確認してください。",
        404: "APIプロジェクトから指定モデルを利用できるか確認してください。",
        429: code === "insufficient_quota" ? "APIの残高や利用上限を確認してください。" : "利用上限に達しました。少し待ってから再開してください。"
      };
      const id = response.headers.get("x-request-id");
      throw new RequestError(502, `${stage}に失敗しました（OpenAI ${response.status}）。${messages[response.status] || "APIの応答を確認し、必要に応じて再試行してください。"}${id ? ` 受付ID ${id}` : ""}`);
    }
    return await response.json();
    } catch (error) {
    if (error instanceof RequestError) throw error;

    console.error("[OpenAI通信エラー]", {
      stage,
      name: error.name,
      code: error.code,
      causeName: error.cause?.name,
      causeCode: error.cause?.code
    });

    throw new RequestError(502, `${stage}の応答を受け取れませんでした。通信を確認してください。`);
  }
}

async function generateImage(request, response, fetchApi, key) {
  const { prompt, image, width, height } = await readJson(request);
  if (typeof prompt !== "string" || !prompt.trim() || prompt.length > 32000 ||
      typeof image !== "string" || !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(image)) {
    throw new RequestError(400, "元写真または共通プロンプトを確認してください。");
  }
  const original = Buffer.from(image.split(",", 2)[1], "base64");
  if (original[0] !== 0xff || original[1] !== 0xd8 || original[2] !== 0xff) {
    throw new RequestError(400, "元写真をJPEGとして読み込めませんでした。");
  }
  const size = chooseImageSize(width, height);
  const plan = await openAi(fetchApi, key, "responses", {
    model: textModel, store: false, max_output_tokens: 4600,
    reasoning: { effort: "low" },
    input: [{ role: "user", content: [
      { type: "input_text", text: prompt },
      { type: "input_image", image_url: image, detail: "high" }
    ] }]
  }, "編集指示の作成");
  const editPrompt = (plan.output || []).flatMap(item => (item.content || []))
    .filter(part => part.type === "output_text").map(part => part.text).join("\n").trim();
  if (plan.status !== "completed" || !editPrompt || editPrompt.length > 32000) {
    throw new RequestError(502, "編集指示を最後まで作成できませんでした。");
  }
  if (response.destroyed) return;
  const form = new FormData();
  form.set("model", imageModel);
  form.set("image", new Blob([original], { type: "image/jpeg" }), "original.jpg");
  form.set("prompt", editPrompt);
  form.set("size", size);
  form.set("quality", "medium");
  form.set("output_format", "jpeg");
  form.set("output_compression", "88");
  form.set("n", "1");
  const result = await openAi(fetchApi, key, "images/edits", form, "画像加工");
  const output = Buffer.from(result.data?.[0]?.b64_json || "", "base64");
  if (output[0] !== 0xff || output[1] !== 0xd8 || output[2] !== 0xff) {
    throw new RequestError(502, "加工済みのJPEG画像を取得できませんでした。");
  }
  response.writeHead(200, { "Content-Type": "image/jpeg" });
  response.end(output);
}

export function createCampusServer({ key, fetchApi = fetch }) {
  let active = false;
  return createServer(async (request, response) => {
    response.setHeader("Cache-Control", "no-store");
    response.setHeader("X-Content-Type-Options", "nosniff");
    try {
      if (request.headers.host !== host) throw new RequestError(403, "127.0.0.1から開いてください。");
      const path = new URL(request.url, origin).pathname;
      if (request.method === "GET" && path === "/api/campus-image-status") {
        return json(response, 200, { ready: Boolean(key) });
      }
      if (request.method === "POST" && path === "/api/campus-image-edit") {
        if (request.headers.origin !== origin) throw new RequestError(403, "同じ画面から操作してください。");
        if (!key) throw new RequestError(503, "OPENAI_API_KEYを設定してサーバーを起動してください。");
        if (active) throw new RequestError(409, "別の画像を加工中です。完了してからお試しください。");
        active = true;
        try {
          return await generateImage(request, response, fetchApi, key);
        } finally {
          active = false;
        }
      }
      const name = path === "/" ? "set-create.html" : path.slice(1);
      if (request.method !== "GET" || !files.has(name)) throw new RequestError(404, "ページがありません。");
      const file = await readFile(join(root, name));
      const type = name.endsWith(".html") ? "text/html" : name.endsWith(".css") ? "text/css" : "text/javascript";
      response.writeHead(200, { "Content-Type": `${type}; charset=utf-8` });
      response.end(file);
    } catch (error) {
      if (response.destroyed) return;
      if (error instanceof RequestError) return json(response, error.status, { error: error.message });
      if (error.code === "ENOENT") return json(response, 404, { error: "ファイルがありません。CampusExplorerと同じ場所に展開してください。" });
      console.error("Unexpected local server error:", error.code || error.name);
      json(response, 500, { error: "ローカルサーバーで処理できませんでした。" });
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key) {
    console.error("OPENAI_API_KEY を設定してから起動してください。");
    process.exitCode = 1;
  } else {
    const server = createCampusServer({ key });
    server.on("error", error => { console.error(`起動できませんでした: ${error.code || error.name}`); process.exitCode = 1; });
    server.listen(port, "127.0.0.1", () => console.log(`${origin}/set-create.html を開いてください。停止は Ctrl+C です。`));
  }
}
