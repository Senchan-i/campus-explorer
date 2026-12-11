"use strict";

{
  const header = document.querySelector(".admin-header");
  const pages = [
    ["admin.html", "管理者メイン"],
    ["admin-capture.html", "① 画像を撮る"],
    ["prompt-admin.html", "② プロンプト入力"],
    ["set-create.html", "③ セットを生成"],
    ["problem-list.html", "④ 画像一覧"],
    ["prompt-list.html", "⑤ プロンプト一覧"],
    ["set-list.html", "⑥ セット一覧"]
  ];
  const disclosure = document.createElement("details");
  disclosure.className = "admin-menu";
  const toggle = document.createElement("summary");
  toggle.innerHTML = '<span aria-hidden="true">☰</span> <span>メニュー</span>';
  const links = document.createElement("nav");
  links.className = "admin-menu-links";
  links.setAttribute("aria-label", "管理者メニュー");
  const currentPage = location.pathname.split("/").pop();

  for (const [path, label] of pages) {
    const link = document.createElement("a");
    link.href = path;
    link.textContent = label;
    if (currentPage === path) link.setAttribute("aria-current", "page");
    links.append(link);
  }
  disclosure.append(toggle, links);
  header.append(disclosure);

  document.addEventListener("click", event => {
    if (disclosure.open && !disclosure.contains(event.target)) disclosure.open = false;
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !event.defaultPrevented &&
        disclosure.open && !document.querySelector("dialog[open]")) {
      disclosure.open = false;
      toggle.focus();
    }
  });
  window.addEventListener("pageshow", () => { disclosure.open = false; });
}
