"use strict";

const SUPABASE_URL = "https://feakwjvyedqhalvzldiy.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_8XvING1KLsUjD49e3oj00A_6sYvoRV4";
const ROUND_SECONDS = 300;
const HINT_COST = 1;
const HINT_INTERVALS = [45, 45, 30, 30, 25, 25, 20, 20, 15, 15, 15];
const DEMO_IMAGE = "campus-demo.webp";
const DEMO_FILTERS = [
  "saturate(1.95) hue-rotate(49deg) contrast(1.2)",
  "saturate(1.7) hue-rotate(28deg) sepia(.2)",
  "sepia(.8) contrast(1.2)",
  "grayscale(1) contrast(1.2)"
];

const get = (id) => document.getElementById(id);
const sections = [...document.querySelectorAll("main > section")];
const clocks = [...document.querySelectorAll("[data-clock]")];
const viewer = get("viewer");
const video = get("video");
let screen = "start";
let round = null;
let timer = null;
let watchId = null;
let lastSetId = null;
let stream = null;
let cameraAttempt = 0;
let gps = null;
let angles = null;
let gpsMessage = "";
let angleMessage = "";

function show(id) {
  screen = id;
  for (const section of sections) section.hidden = section.id !== id;
  window.scrollTo(0, 0);
  get(id).querySelector("[tabindex='-1']").focus({ preventScroll: true });
}

function imageSource(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

async function selectRows(table, query) {
  const url = new URL(`/rest/v1/${table}`, SUPABASE_URL);
  url.search = new URLSearchParams(query);
  const response = await fetch(url, {
    headers: { apikey: SUPABASE_PUBLISHABLE_KEY },
    signal: AbortSignal.timeout(12000)
  });
  if (!response.ok) {
    throw new Error(response.status === 401 || response.status === 403
      ? "Supabaseの読み取り権限を確認してください。"
      : `Supabaseから読み込めませんでした（${response.status}）。完成登録とSQLの反映を確認してください。`);
  }
  return response.json();
}

function warmImage(src, timeout = 6500) {
  return new Promise((resolve) => {
    const img = new Image();
    const deadline = setTimeout(() => resolve(null), timeout);
    function finish(dimensions) {
      clearTimeout(deadline);
      resolve(dimensions);
    }
    img.onload = () => finish({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => finish(null);
    img.src = src;
  });
}

function shuffled(items) {
  const list = [...items];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

async function getQuestion() {
  const sets = [];
  const pageSize = 100;
  let page;
  do {
    page = await selectRows("question_sets", {
      select: "id,problem_id", published_at: "not.is.null",
      order: "id.asc", limit: pageSize, offset: sets.length
    });
    sets.push(...page);
  } while (page.length === pageSize);
  if (!sets.length) {
    throw new Error("公開済みの出題セットがありません。管理画面でセットを完成登録してください。");
  }

  const candidates = shuffled(sets);
  const previous = candidates.findIndex((set) => set.id === lastSetId);
  if (previous !== -1) candidates.push(...candidates.splice(previous, 1));
  for (const set of candidates) {
    const [problems, items] = await Promise.all([
      selectRows("problems", {
        select: "image_url,latitude,longitude,gps_accuracy,alpha,beta,gamma,place_name,description",
        id: `eq.${set.problem_id}`, limit: 1
      }),
      selectRows("set_images", {
        select: "display_order,image_url", set_id: `eq.${set.id}`, order: "display_order.asc"
      })
    ]);
    const problem = problems[0];
    const original = imageSource(problem?.image_url);
    const images = items.map((item) => ({ src: imageSource(item.image_url) }));
    const valid = images.length === 12 && items.every((item, index) =>
      Number(item.display_order) === index + 1 && images[index].src);
    if (!original || !valid) continue;
    const [dimensions, clue] = await Promise.all([warmImage(original), warmImage(images[0].src)]);
    if (dimensions?.width && dimensions.height && clue) {
      lastSetId = set.id;
      return { problem, original: { src: original, ...dimensions }, images, demo: false };
    }
  }
  throw new Error("出題できるセットがありません。元画像と、表示順1〜12の画像URL・公開設定を確認してください。");
}

function demoQuestion(dimensions) {
  return {
    demo: true,
    problem: {
      place_name: "デモキャンパスの中庭",
      description: "操作確認用の架空の場所です。実際のプレイでは、ここに管理画面で入力した場所紹介が表示されます。",
      latitude: 35, longitude: 137, gps_accuracy: 5, alpha: 20, beta: 90, gamma: 0
    },
    original: { src: DEMO_IMAGE, ...dimensions },
    images: DEMO_FILTERS.map((filter) => ({ src: DEMO_IMAGE, filter }))
  };
}

function formatTime(seconds) {
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

function remaining(at = Date.now()) {
  return Math.min(ROUND_SECONDS, Math.max(0, Math.ceil((round.deadline - at) / 1000)));
}

function updateClock(at) {
  const left = remaining(at);
  for (const clock of clocks) {
    const value = formatTime(left);
    if (clock.textContent !== value) clock.textContent = value;
    clock.parentElement.classList.toggle("urgent", left <= 30);
  }
}

function setPhoto(id, picture) {
  const button = get(id);
  const image = button.querySelector("img");
  if (picture) {
    if (image.getAttribute("src") !== picture.src) image.src = picture.src;
    image.style.filter = picture.filter || "";
    button.hidden = false;
  } else {
    image.removeAttribute("src");
    button.hidden = true;
  }
}

function begin(question) {
  const { width, height } = question.original;
  document.documentElement.style.setProperty("--photo-aspect", width / height);
  const now = Date.now();
  round = {
    ...question, deadline: now + ROUND_SECONDS * 1000,
    nextHint: now + HINT_INTERVALS[0] * 1000,
    available: 1, viewed: 0, revealed: 0, capture: null
  };
  gps = null;
  angles = null;
  angleMessage = "";
  gpsMessage = "位置情報を取得中";
  for (const badge of document.querySelectorAll("[data-mode]")) badge.hidden = !round.demo;
  get("hint-notice").textContent = "";
  refreshClue();
  show("game");
  if (!round.demo) startLocation();
  timer = setInterval(tick, 250);
  tick();
  warmNextClue();
}

function warmNextClue() {
  const picture = round.images[round.available];
  if (picture) void warmImage(picture.src);
}

function refreshClue() {
  setPhoto("clue", round.images[round.viewed]);
  get("hint-position").textContent = `画像 ${round.viewed + 1} / ${round.available}`;
  get("hint-prev").disabled = round.viewed === 0;
  get("hint-next").disabled = round.viewed + 1 === round.available;
  const hasNext = round.available < round.images.length;
  get("unlock").disabled = !hasNext;
  get("unlock").innerHTML = hasNext ? `ヒント更新 <span>−${HINT_COST}点</span>` : "すべてのヒントを表示済み";
  get("dots").replaceChildren(...round.images.map((_, index) => {
    const dot = document.createElement("i");
    if (index < round.available) dot.className = "available";
    if (index === round.viewed) dot.classList.add("active");
    return dot;
  }));
}

function unlockHints(now, manually = false) {
  let unlocked = 0;
  while (round.available < round.images.length && (manually || now >= round.nextHint)) {
    round.available++;
    unlocked++;
    const base = manually ? now : round.nextHint;
    round.nextHint = base + (HINT_INTERVALS[round.available - 1] || 0) * 1000;
    if (manually) break;
  }
  if (!unlocked) return;
  if (screen === "game") round.viewed = round.available - 1;
  get("hint-notice").textContent = `ヒントが${unlocked}枚増えました（−${unlocked * HINT_COST}点）。`;
  refreshClue();
  warmNextClue();
}

function moveClue(delta) {
  round.viewed = Math.max(0, Math.min(round.available - 1, round.viewed + delta));
  refreshClue();
}

function tick() {
  const now = Date.now();
  updateClock(now);
  if (screen === "compare") {
    if (!remaining(now)) {
      get("retake").disabled = true;
      get("compare-status").textContent = "制限時間終了。この写真で採点できます。";
    }
    return;
  }
  if (!remaining(now)) {
    unlockHints(round.deadline - 1);
    finish();
    return;
  }
  unlockHints(now);
  if (screen === "camera") updateSensorStatus();
  if (screen === "game") {
    const count = Math.max(0, Math.ceil((round.nextHint - now) / 1000));
    get("hint-countdown").textContent = round.available === round.images.length
      ? "追加ヒントなし" : `次のヒントまで ${count}秒`;
  }
}

function startLocation() {
  if (!navigator.geolocation) {
    gpsMessage = "位置情報を利用できません";
    return;
  }
  watchId = navigator.geolocation.watchPosition(({ coords, timestamp }) => {
    if (!round || !["game", "camera", "compare"].includes(screen)) return;
    gps = {
      latitude: coords.latitude, longitude: coords.longitude,
      accuracy: coords.accuracy, timestamp
    };
  }, (error) => {
    gpsMessage = error.code === 1 ? "位置情報の許可が必要です" : "新しい位置情報を取得中";
  }, { enableHighAccuracy: true, maximumAge: 0, timeout: 12000 });
}

function readAngles(event) {
  const { alpha, beta, gamma } = event;
  if (![alpha, beta, gamma].some(Number.isFinite)) return;
  angles = { alpha, beta, gamma, timestamp: Date.now() };
}

async function startOrientation(attempt) {
  const orientation = window.DeviceOrientationEvent;
  try {
    if (!orientation) {
      angleMessage = "角度センサーなし";
      return;
    }
    if (typeof orientation.requestPermission === "function") {
      const permission = await orientation.requestPermission();
      if (attempt !== cameraAttempt) return;
      if (permission !== "granted") {
        angleMessage = "角度センサーの許可が必要です";
        return;
      }
    }
    angleMessage = "角度を取得中";
    window.addEventListener("deviceorientation", readAngles);
  } catch {
    if (attempt === cameraAttempt) angleMessage = "角度を取得できませんでした";
  }
}

function fresh(sample, maxAge) {
  return sample && Date.now() - sample.timestamp <= maxAge ? sample : null;
}

function updateSensorStatus() {
  if (round.demo) return;
  const currentGps = fresh(gps, 15000);
  const currentAngles = fresh(angles, 2500);
  const positionLabel = currentGps ? `GPS ±${Math.round(currentGps.accuracy)}m` : gpsMessage;
  const orientationLabel = currentAngles ? "角度取得済み" : angleMessage;
  get("sensor-status").textContent = [positionLabel, orientationLabel].filter(Boolean).join(" / ");
}

function stopCamera() {
  cameraAttempt++;
  window.removeEventListener("deviceorientation", readAngles);
  angles = null;
  if (stream) stream.getTracks().forEach((track) => track.stop());
  stream = null;
  video.srcObject = null;
  get("shutter").disabled = true;
}

async function openCamera() {
  const attempt = ++cameraAttempt;
  const shutter = get("shutter");
  get("retry-camera").hidden = true;
  get("demo-camera").hidden = !round.demo;
  get("sensor-status").textContent = "";
  const { width, height } = round.original;
  get("camera-orientation").textContent = round.demo || width === height ? "" : width > height
    ? "元写真に合わせてスマホを横向きにしてください。"
    : "元写真に合わせてスマホを縦向きにしてください。";
  if (round.demo) {
    get("camera-status").textContent = "デモ撮影";
    shutter.disabled = false;
    return;
  }
  get("camera-status").textContent = "カメラを起動中…";
  if (!navigator.mediaDevices?.getUserMedia) {
    get("camera-status").textContent = "スマホのブラウザーでHTTPSのURLを開いてください。";
    return;
  }
  try {
    void startOrientation(attempt);
    const cameraRequest = navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: "environment" } },
      audio: false
    });
    const startedStream = await cameraRequest;
    if (attempt !== cameraAttempt || screen !== "camera") {
      startedStream.getTracks().forEach((track) => track.stop());
      return;
    }
    stream = startedStream;
    video.srcObject = stream;
    await video.play();
    if (attempt !== cameraAttempt) return;
    shutter.disabled = false;
    get("camera-status").textContent = "ヒントと同じ位置・向きで撮影";
  } catch (error) {
    if (attempt !== cameraAttempt) return;
    stopCamera();
    get("camera-status").textContent = error.name === "NotAllowedError"
      ? "ブラウザーでカメラの使用を許可してから再試行してください。"
      : "カメラを起動できませんでした。再試行してください。";
    get("retry-camera").hidden = false;
  }
}

function enterCamera() {
  if (!remaining()) return tick();
  round.capture = null;
  setPhoto("camera-clue", round.images[round.viewed]);
  show("camera");
  tick();
  if (screen === "camera") void openCamera();
}

function snapshotVideo() {
  const { videoWidth, videoHeight } = video;
  if (!videoWidth || !videoHeight) return null;
  const ratio = round.original.width / round.original.height;
  // This is the same centered crop that object-fit: cover uses in the live preview.
  const width = Math.min(videoWidth, videoHeight * ratio);
  const height = Math.min(videoHeight, videoWidth / ratio);
  const scale = Math.min(1, 1280 / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  canvas.getContext("2d").drawImage(video, (videoWidth - width) / 2, (videoHeight - height) / 2,
    width, height, 0, 0, canvas.width, canvas.height);
  return { src: canvas.toDataURL("image/jpeg", .83) };
}

function takePhoto() {
  if (screen !== "camera" || get("shutter").disabled) return;
  const now = Date.now();
  if (!remaining(now)) return tick();
  unlockHints(now);
  const location = round.demo ? { latitude: 35.00003, longitude: 137.00004, accuracy: 5 } : fresh(gps, 15000);
  const orientation = round.demo ? { alpha: 110, beta: 78, gamma: -90 } : fresh(angles, 2500);
  const picture = round.demo ? { src: DEMO_IMAGE, filter: "brightness(.91) saturate(.83)" } : snapshotVideo();
  if (!picture) {
    get("camera-status").textContent = "カメラの映像を取得中です。少し待ってから撮影してください。";
    return;
  }
  round.capture = { location, orientation, picture, at: now, hints: round.available - 1 };
  stopCamera();
  setPhoto("compare-clue", round.images[round.viewed]);
  setPhoto("compare-shot", picture);
  get("retake").disabled = false;
  get("compare-status").textContent = !location || !orientation
    ? "センサー情報に未取得の項目があります。撮影し直すか、この写真で採点できます。" : "";
  show("compare");
  tick();
}

function numberOrNull(value) {
  return value === null || value === undefined || value === "" || !Number.isFinite(Number(value)) ? null : Number(value);
}

function distanceBetween(problem, location) {
  if (!location) return null;
  const lat = numberOrNull(problem.latitude);
  const lon = numberOrNull(problem.longitude);
  if (lat === null || lon === null) return null;
  const radians = Math.PI / 180;
  const a = Math.sin((location.latitude - lat) * radians / 2) ** 2
    + Math.cos(lat * radians) * Math.cos(location.latitude * radians)
    * Math.sin((location.longitude - lon) * radians / 2) ** 2;
  return 6371000 * 2 * Math.asin(Math.sqrt(Math.min(1, a)));
}

function gpsAccuracy(value) {
  const accuracy = numberOrNull(value);
  return accuracy !== null && accuracy >= 0 ? accuracy : null;
}

function angleBetween(reference, sample) {
  const from = numberOrNull(reference);
  const to = numberOrNull(sample);
  if (from === null || to === null) return null;
  const difference = ((to - from + 180) % 360 + 360) % 360 - 180;
  return { signed: difference, degrees: Math.abs(difference) };
}

function multiplyRotations([w1, x1, y1, z1], [w2, x2, y2, z2]) {
  return [
    w1 * w2 - x1 * x2 - y1 * y2 - z1 * z2,
    w1 * x2 + x1 * w2 + y1 * z2 - z1 * y2,
    w1 * y2 - x1 * z2 + y1 * w2 + z1 * x2,
    w1 * z2 + x1 * y2 - y1 * x2 + z1 * w2
  ];
}

function deviceRotation(reading) {
  const values = [reading?.alpha, reading?.beta, reading?.gamma].map(numberOrNull);
  if (values.includes(null)) return null;
  const [a, b, g] = values.map(value => value * Math.PI / 360);
  // DeviceOrientation applies intrinsic Z, X, Y rotations in that order.
  return multiplyRotations(
    multiplyRotations([Math.cos(a), 0, 0, Math.sin(a)], [Math.cos(b), Math.sin(b), 0, 0]),
    [Math.cos(g), 0, Math.sin(g), 0]
  );
}

function orientationDifferences(reference, answer) {
  const originalRotation = deviceRotation(reference);
  const answerRotation = deviceRotation(answer);
  if (!originalRotation || !answerRotation) {
    return {
      yaw: angleBetween(reference.alpha, answer?.alpha),
      pitch: angleBetween(reference.beta, answer?.beta),
      roll: null
    };
  }

  const [w, x, y, z] = originalRotation;
  const [relativeW, relativeX, relativeY, relativeZ] =
    multiplyRotations([w, -x, -y, -z], answerRotation);
  // Resolve the shortest relative rotation along the original camera's axes.
  const length = Math.hypot(relativeX, relativeY, relativeZ);
  const angle = 2 * Math.atan2(length, Math.abs(relativeW)) * 180 / Math.PI;
  const scale = length > 1e-12 ? (relativeW < 0 ? -angle : angle) / length : 0;
  const component = value => ({ signed: value * scale, degrees: Math.abs(value * scale) });
  return { yaw: component(relativeY), pitch: component(relativeX), roll: component(relativeZ) };
}

function angleLabel(angle, positive, negative) {
  if (!angle) return "計測不可";
  const degrees = Math.round(angle.degrees);
  if (degrees === 0) return "0°";
  return `${angle.signed > 0 ? positive : negative}へ ${degrees}°`;
}

function decay(value, tolerance, maximumPoints) {
  return value === null ? 0 : maximumPoints * Math.max(0, 1 - value / tolerance);
}

function addMetric(label, value) {
  const row = document.createElement("div");
  const term = document.createElement("dt");
  const description = document.createElement("dd");
  term.textContent = label;
  description.textContent = value;
  row.append(term, description);
  get("metrics").append(row);
}

function finish() {
  stopCamera();
  clearInterval(timer);
  timer = null;
  if (watchId !== null) navigator.geolocation.clearWatch(watchId);
  watchId = null;
  if (viewer.open) viewer.close();
  const { capture, problem } = round;
  const distance = distanceBetween(problem, capture?.location);
  const accuracy = gpsAccuracy(capture?.location?.accuracy);
  const originalAccuracy = gpsAccuracy(problem.gps_accuracy);
  const allowance = (accuracy ?? 0) + (originalAccuracy ?? 0);
  const scoredDistance = distance === null ? null : Math.max(0, distance - allowance);
  const { yaw, pitch, roll } = orientationDifferences(problem, capture?.orientation);
  const left = capture ? remaining(capture.at) : 0;
  const hints = capture?.hints ?? round.available - 1;
  const points = capture ? Math.max(0, Math.round(
    decay(scoredDistance, 60, 60) + decay(yaw?.degrees ?? null, 90, roll === null ? 15 : 10)
    + decay(pitch?.degrees ?? null, 45, 10) + decay(roll?.degrees ?? null, 45, 5) + left / ROUND_SECONDS * 15 - hints * HINT_COST
  )) : 0;

  get("points").textContent = points;
  get("result-notice").textContent = !capture ? "時間切れ。回答写真がありません。"
    : [distance, yaw, pitch].includes(null) ? "計測できなかった項目は0点です。" : "";
  get("metrics").replaceChildren();
  addMetric("経過時間", formatTime(ROUND_SECONDS - left));
  addMetric("ヒント更新", `${hints}回（−${hints * HINT_COST}点）`);
  addMetric("GPSで測ったずれ", distance === null ? "計測不可" : `${distance.toFixed(1)} m`);
  addMetric("GPS誤差を考慮したずれ（採点用）", scoredDistance === null ? "計測不可" : `${scoredDistance.toFixed(1)} m`);
  addMetric("左右の向きの補正目安", angleLabel(yaw, "右", "左"));
  addMetric("上下角度の補正目安", angleLabel(pitch, "下", "上"));
  addMetric("左右の傾きの補正目安", capture && roll === null
    ? "採点対象外（角度データ不足）"
    : angleLabel(roll, "時計回り", "反時計回り"));
  if (accuracy !== null || originalAccuracy !== null) {
    addMetric("GPS精度", `撮影 ${accuracy === null ? "—" : "±" + Math.round(accuracy) + "m"} / 元写真 ${originalAccuracy === null ? "—" : "±" + Math.round(originalAccuracy) + "m"}`);
  }
  get("place-name").textContent = problem.place_name || "場所名未登録";
  get("place-description").textContent = problem.description || "紹介文は未登録です。";
  setPhoto("result-shot", capture?.picture);
  get("no-photo").hidden = Boolean(capture);
  round.revealed = 0;
  renderReveal();
  show("result");
  for (const image of round.images) void warmImage(image.src);
}

function renderReveal() {
  const gallery = [round.original, ...round.images];
  const index = round.revealed;
  setPhoto("reveal", gallery[index]);
  get("reveal-label").textContent = index ? `変換画像 ${index}` : "元画像";
  get("reveal-position").textContent = `${index + 1} / ${gallery.length}`;
  get("reveal-prev").disabled = index === 0;
  get("reveal-next").disabled = index === gallery.length - 1;
}

function moveReveal(delta) {
  round.revealed = Math.max(0, Math.min(round.images.length, round.revealed + delta));
  renderReveal();
}

function returnHome() {
  round = null;
  for (const id of ["clue", "camera-clue", "compare-clue", "compare-shot", "result-shot", "reveal"]) {
    setPhoto(id, null);
  }
  get("start-status").textContent = "";
  show("start");
}

function bindGallery(id, move, title) {
  const button = get(id);
  let origin;
  let swiped = false;
  button.addEventListener("pointerdown", (event) => {
    origin = { x: event.clientX, y: event.clientY, id: event.pointerId };
    swiped = false;
    button.setPointerCapture(event.pointerId);
  });
  button.addEventListener("pointerup", (event) => {
    if (origin?.id !== event.pointerId) return;
    const dx = event.clientX - origin.x;
    const dy = event.clientY - origin.y;
    origin = null;
    if (Math.abs(dx) > 35 && Math.abs(dx) > Math.abs(dy)) {
      swiped = true;
      move(dx < 0 ? 1 : -1);
    }
  });
  button.addEventListener("pointercancel", () => { origin = null; });
  button.addEventListener("click", (event) => {
    if (swiped && event.detail) return;
    openViewer(button, title());
  });
}

const zoomSurface = get("zoom-surface");
const zoomImage = get("zoom-image");
const pointers = new Map();
let zoom = 1;
let shiftX = 0;
let shiftY = 0;

function drawZoom() {
  const boundX = zoomSurface.clientWidth * (zoom - 1) / 2;
  const boundY = zoomSurface.clientHeight * (zoom - 1) / 2;
  shiftX = Math.max(-boundX, Math.min(boundX, shiftX));
  shiftY = Math.max(-boundY, Math.min(boundY, shiftY));
  zoomImage.style.transform = `translate(${shiftX}px,${shiftY}px) scale(${zoom})`;
  get("zoom-reset").textContent = `${Math.round(zoom * 100)}%`;
  get("zoom-out").disabled = zoom <= 1;
  get("zoom-in").disabled = zoom >= 5;
}

function setZoom(scale) {
  zoom = Math.max(1, Math.min(5, scale));
  drawZoom();
}

function openViewer(button, title) {
  const source = button.querySelector("img");
  if (!source.getAttribute("src")) return;
  zoomImage.src = source.src;
  zoomImage.alt = source.alt;
  zoomImage.style.filter = source.style.filter;
  get("viewer-title").textContent = title;
  pointers.clear();
  shiftX = shiftY = 0;
  viewer.showModal();
  setZoom(1);
}

zoomSurface.addEventListener("pointerdown", (event) => {
  zoomSurface.setPointerCapture(event.pointerId);
  pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
});
zoomSurface.addEventListener("pointermove", (event) => {
  const previous = pointers.get(event.pointerId);
  if (!previous) return;
  const current = { x: event.clientX, y: event.clientY };
  const other = [...pointers].find(([id]) => id !== event.pointerId)?.[1];
  pointers.set(event.pointerId, current);
  if (other) {
    const before = Math.hypot(previous.x - other.x, previous.y - other.y);
    if (before > 0) setZoom(zoom * Math.hypot(current.x - other.x, current.y - other.y) / before);
  }
  shiftX += (current.x - previous.x) / (other ? 2 : 1);
  shiftY += (current.y - previous.y) / (other ? 2 : 1);
  drawZoom();
});
for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
  zoomSurface.addEventListener(type, (event) => pointers.delete(event.pointerId));
}
zoomSurface.addEventListener("wheel", (event) => {
  event.preventDefault();
  setZoom(zoom + (event.deltaY < 0 ? .15 : -.15));
}, { passive: false });
get("zoom-in").onclick = () => setZoom(zoom + .5);
get("zoom-out").onclick = () => setZoom(zoom - .5);
get("zoom-reset").onclick = () => setZoom(1);
get("close-viewer").onclick = () => viewer.close();
viewer.addEventListener("close", () => zoomImage.removeAttribute("src"));
bindGallery("clue", moveClue, () => `クイズ画像 ${round.viewed + 1}`);
bindGallery("reveal", moveReveal, () => get("reveal-label").textContent);
for (const [id, title] of [["compare-clue", "クイズ画像"], ["compare-shot", "撮影画像"], ["result-shot", "撮影画像"]]) {
  get(id).onclick = () => openViewer(get(id), title);
}

get("play").onclick = async () => {
  get("play").disabled = get("demo").disabled = true;
  get("start-status").textContent = "出題セットを読み込み中…";
  try {
    begin(await getQuestion());
  } catch (error) {
    get("start-status").textContent = error instanceof TypeError || ["TimeoutError", "AbortError"].includes(error.name)
      ? "出題セットに接続できませんでした。通信を確認してもう一度お試しください。" : error.message;
  } finally {
    get("play").disabled = get("demo").disabled = false;
  }
};
get("demo").onclick = async () => {
  get("play").disabled = get("demo").disabled = true;
  try {
    const dimensions = await warmImage(DEMO_IMAGE);
    if (dimensions?.width && dimensions.height) begin(demoQuestion(dimensions));
    else get("start-status").textContent = "デモ画像を読み込めませんでした。";
  } finally {
    get("play").disabled = get("demo").disabled = false;
  }
};
get("hint-prev").onclick = () => moveClue(-1);
get("hint-next").onclick = () => moveClue(1);
get("unlock").onclick = () => {
  const now = Date.now();
  if (!remaining(now)) return tick();
  unlockHints(now);
  unlockHints(now, true);
  tick();
};
get("answer").onclick = enterCamera;
get("retake").onclick = enterCamera;
get("back-to-clue").onclick = get("camera-clue").onclick = () => {
  stopCamera();
  show("game");
  tick();
};
get("retry-camera").onclick = openCamera;
get("shutter").onclick = takePhoto;
get("submit").onclick = finish;
get("reveal-prev").onclick = () => moveReveal(-1);
get("reveal-next").onclick = () => moveReveal(1);
get("home").onclick = get("home-icon").onclick = returnHome;

document.addEventListener("visibilitychange", () => {
  if (!document.hidden && timer !== null) tick();
});
