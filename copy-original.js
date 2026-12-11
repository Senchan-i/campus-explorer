"use strict";

function createOriginalCopy(imageUrl) {
  const group = document.createElement("div");
  group.style.cssText = "display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:8px 0";
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = "元写真をコピー";
  button.style.cssText = "font:inherit;padding:9px 13px;border:1px solid #888;border-radius:7px;background:#fff;color:#222;cursor:pointer";
  const feedback = document.createElement("span");
  feedback.setAttribute("role", "status");
  const open = document.createElement("a");
  open.href = imageUrl;
  open.target = "_blank";
  open.rel = "noopener";
  open.textContent = "元写真を開く";
  open.hidden = true;
  group.append(button, feedback, open);

  button.addEventListener("click", async () => {
    button.disabled = true;
    open.hidden = true;
    feedback.textContent = "コピー中…";
    try {
      if (!navigator.clipboard?.write || typeof ClipboardItem !== "function") {
        throw new Error("Clipboard image writing unavailable");
      }
      // Call write within the click gesture, including while PNG conversion is pending.
      const png = readOriginalPng(imageUrl);
      void png.catch(() => {});
      await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]);
      feedback.textContent = "元写真をコピーしました。";
    } catch {
      feedback.textContent = "コピーできませんでした。元写真を開き、長押しや右クリックでコピーまたは保存してください。";
      open.hidden = false;
    } finally {
      button.disabled = false;
    }
  });
  return group;
}

async function readOriginalPng(imageUrl) {
  const response = await fetch(imageUrl);
  if (!response.ok) throw new Error("Original image unavailable");
  const blob = await response.blob();
  if (blob.type === "image/png") return blob;

  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    canvas.getContext("2d").drawImage(image, 0, 0);
    return await new Promise((resolve, reject) => {
      canvas.toBlob(png => png ? resolve(png) : reject(new Error("PNG conversion failed")), "image/png");
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}
