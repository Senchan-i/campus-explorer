import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { join } from "node:path";

const port = 8766;
const host = `127.0.0.1:${port}`;
const origin = `http://${host}`;
const root = fileURLToPath(new URL(".", import.meta.url));
const textModel = "gpt-5.4-mini";
const imageModel = "gpt-image-2";
const maxRequest = 8 * 1024 * 1024;
const files = new Set([
  "admin.html", "admin-capture.html", "prompt-admin.html", "problem-list.html",
  "prompt-list.html", "set-create.html", "set-list.html", "admin-ui.css",
  "admin-ui.js", "prompt-browser.css", "prompt-browser.js", "copy-original.js",
  "campus-prompt-templates.js"
]);

class RequestError extends Error {
  constructor(status, message, details = {}) {
    super(message);
    this.status = status;
    this.details = details;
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

// Keep the group's template intact. Independently reinforce the requested transformation
// at both API stages so a generated plan cannot silently replace the assigned theme.
const difficultyRules = {
  1: "複数の広い面にテーマを適用し、主要な構造・細部を明瞭に残す。目安は空以外の3〜4割。",
  2: "複数の主要な面の色・材質・質感を目に見えて変え、入口・窓・柱などの組み合わせを残す。",
  3: "主要な面にテーマを十分に適用し、特徴の一部を抽象化または遮蔽する。",
  4: "主要被写体と地面など広い範囲をテーマに沿って変換し、強い目印の多くを抽象化・遮蔽する。",
  5: "主要被写体と背景・地面の見える広い範囲をテーマの世界観に大胆に変換する。元の素材・配色・細部を大幅に変え、強い目印を抽象化・部分遮蔽し、元写真との大まかな空間対応だけを残す。小さな装飾や文字変更だけでは不可。"
};

function readTarget(data) {
  const { theme, imageType, difficulty } = data;
  if (typeof theme !== "string" || !theme.trim() || theme.length > 2000 ||
      !["change", "no_change"].includes(imageType) ||
      (imageType === "change" ? !Number.isInteger(difficulty) || difficulty < 1 || difficulty > 5 : difficulty !== null)) {
    throw new RequestError(400, "変換テーマ・種別・難易度を確認してください。");
  }
  return { theme: theme.trim(), imageType, difficulty };
}

export function targetInstructions(target) {
  const { theme, imageType, difficulty } = readTarget(target);
  const common = "答えを直接示す文字・看板・ロゴは無地などにして読めなくする。別の地名・施設名・文字・数字で置き換えない。元写真の撮影方向・画角・左右前後の大まかな位置関係を維持し、別の場所や新たな経路を作らない。";
  if (imageType === "no_change") return [
    "変換種別：内容非変化",
    "変換テーマ：" + theme,
    "指定された色調・明暗などの変換を画像で明確に判別できる程度に行う。建物、物体、画角、構造、模様、素材、配置は維持する。文字・ロゴの除去以外の内容変更は行わない。",
    common
  ].join("\n");
  return [
    "変換種別：内容変化",
    "変換テーマ：" + theme,
    "難易度：" + difficulty,
    difficultyRules[difficulty],
    "テーマに即した視覚的変更を実際に画像へ反映し、元写真をほぼそのまま出力しない。難易度に合わせて残す手掛かりを調整する。画角と大まかな位置関係の維持は、元の材質・色・細部の維持を意味しない。全面を覆ったり無関係な場面にしたりしない。",
    common
  ].join("\n");
}

// Detect both structured refusals and familiar plain-text refusal responses.
export function isRefusalText(text) {
  if (typeof text !== "string") return false;
  const value = text.trim().replace(/[’‘]/g, "'").replace(/^["“「]+/, "");
  return /^(?:i(?:'m| am) sorry[,.!]?\s*|sorry[,.!]?\s*)?(?:but\s+)?i(?:\s+|'m\s+)(?:can(?:not|'t)|(?:am )?unable to|won't|will not)\s+(?:assist|help|comply|provide|fulfill|complete)/i.test(value)
    || /^(?:申し訳(?:ございません|ありません|ないです)|すみません|恐れ入ります).{0,100}(?:できません|いたしかねます|応じられません|お断り)/s.test(value);
}

export function buildImagePrompt(target, editPrompt) {
  if (typeof editPrompt !== "string" || !editPrompt.trim() || editPrompt.length > 32000) {
    throw new RequestError(400, "編集指示が空、または長すぎます。");
  }
  if (isRefusalText(editPrompt)) {
    throw new RequestError(422, "編集指示が拒否の文章です。画像APIを呼び出さずに停止しました。元写真と変換条件を確認してください。");
  }
  return [
    "添付の元写真を、次の指定と具体的な編集指示に従って実際に加工し、画像1枚だけを出力してください。説明文や比較画像は不要です。",
    "【必須の変換条件（下の具体的な編集指示より優先）】",
    targetInstructions(target),
    "【元写真に即した具体的な編集指示】",
    editPrompt.trim(),
    "【最終確認】必須の変換条件が見た目に反映されていること。文字の置換だけで済ませないこと。別の構図にしないこと。"
  ].join("\n\n");
}

function readOriginal(data) {
  const { image, width, height } = data;
  if (typeof image !== "string" || !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(image)) {
    throw new RequestError(400, "元写真を確認してください。");
  }
  const original = Buffer.from(image.split(",", 2)[1], "base64");
  if (original[0] !== 0xff || original[1] !== 0xd8 || original[2] !== 0xff) {
    throw new RequestError(400, "元写真をJPEGとして読み込めませんでした。");
  }
  return { original, image, size: chooseImageSize(width, height) };
}

async function createPlan(data, fetchApi, key) {
  const target = readTarget(data);
  const { image } = readOriginal(data);
  const { prompt } = data;
  if (typeof prompt !== "string" || !prompt.trim() || prompt.length > 32000) {
    throw new RequestError(400, "共通プロンプトを確認してください。");
  }
  const purpose = [
    "【作業の範囲】大学の授業で制作するキャンパス探索ゲーム用の、建物や景観の美術的な加工を計画する文章作成タスクです。",
    "元写真に写っている建築物・地面・景観の見た目を、指定されたテーマに合わせて変更するための編集指示を日本語で作成してください。",
    "実在の施設名・住所・正確な撮影場所の推測や調査は求めていません。画像から見える形・材質・配色・位置関係だけを扱ってください。",
    "この段階では画像を加工せず、次の画像加工AIに渡す文章だけを作成してください。"
  ].join("\n");
  const planningPrompt = purpose + "\n\n" + prompt + "\n\n【画像加工AIへ伝える必須条件】\n" + targetInstructions(target) +
    "\n上の条件を、画像加工AI用の編集プロンプトとして記述してください。テーマと種別、内容変化の場合は難易度を明記する。内容非変化に難易度は設定しない。写真内の複数の具体的な部分をどう変えるか命令形で書く。元写真の維持条件と変換条件を混同しない。この段階では画像を生成せず、完成した編集指示だけを出力する。";
  console.log("[編集指示を作成]", textModel, target);
  console.log("[GPT-4oへの送信指示]\n" + planningPrompt);
  const plan = await openAi(fetchApi, key, "responses", {
    model: textModel, store: false, max_output_tokens: 4600,
    input: [{ role: "user", content: [
      { type: "input_text", text: planningPrompt },
      { type: "input_image", image_url: image, detail: "high" }
    ] }]
  }, "編集指示の作成");
  const parts = (Array.isArray(plan.output) ? plan.output : [])
    .flatMap(item => Array.isArray(item.content) ? item.content : []);
  const textParts = parts.filter(part => part.type === "output_text" && typeof part.text === "string");
  const editPrompt = textParts.map(part => part.text).join("\n").trim();
  const refusalParts = parts.filter(part => part.type === "refusal");
  const plainRefusal = textParts.find(part => isRefusalText(part.text));
  if (refusalParts.length || plainRefusal || isRefusalText(editPrompt)) {
    const refusal = (refusalParts.map(part => typeof part.refusal === "string" ? part.refusal : "").join("\n")
      || plainRefusal?.text || editPrompt || "モデルが拒否応答を返しました。").slice(0, 500);
    console.warn("[編集指示の拒否] 画像APIは呼び出しません。", { responseId: plan.id, model: plan.model || textModel, refusal });
    throw new RequestError(422, "GPT-4oが編集指示の作成を拒否しました。画像APIは呼び出していません。元写真・テーマ・用途を確認してください。", {
      planningPrompt, refusal
    });
  }
  if (plan.status !== "completed" || !editPrompt || editPrompt.length > 32000 || editPrompt.length < 30) {
    throw new RequestError(502, "編集指示が未完成、空欄、または短すぎます。画像APIは呼び出していません。", { planningPrompt });
  }
  console.log("[GPT-4oの編集指示]\n" + editPrompt);
  return { planningPrompt, editPrompt, imagePrompt: buildImagePrompt(target, editPrompt) };
}

async function renderImage(data, fetchApi, key) {
  const target = readTarget(data);
  const { original, size } = readOriginal(data);
  const imagePrompt = buildImagePrompt(target, data.editPrompt);
  console.log("[画像加工]", imageModel, target, size);
  console.log("[画像APIへの送信指示]\n" + imagePrompt);
  const form = new FormData();
  form.set("model", imageModel);
  form.set("image", new Blob([original], { type: "image/jpeg" }), "original.jpg");
  form.set("prompt", imagePrompt);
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
  if (output.equals(original)) throw new RequestError(502, "APIから元写真と同一の画像データが返りました。指示を確認してください。");
  console.log("[画像加工完了]", output.length, "bytes");
  return { imageBase64: output.toString("base64"), imagePrompt };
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
        return json(response, 200, { ready: Boolean(key), version: 4 });
      }
      if (request.method === "POST" && ["/api/campus-image-plan", "/api/campus-image-edit"].includes(path)) {
        if (request.headers.origin !== origin) throw new RequestError(403, "同じ画面から操作してください。");
        if (!key) throw new RequestError(503, "OPENAI_API_KEYを設定してサーバーを起動してください。");
        if (active) throw new RequestError(409, "別の画像を加工中です。完了してからお試しください。");
        active = true;
        try {
          const data = await readJson(request);
          const result = path === "/api/campus-image-plan"
            ? await createPlan(data, fetchApi, key)
            : await renderImage(data, fetchApi, key);
          if (!response.destroyed) return json(response, 200, result);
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
      if (error instanceof RequestError) return json(response, error.status, { error: error.message, ...error.details });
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
