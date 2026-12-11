"use strict";

{
  const browser = document.getElementById("prompt-browser");
  const allowDelete = browser.hasAttribute("data-allow-delete");
  browser.innerHTML = `
    <div role="tablist" aria-label="プロンプトの種類">
      <button type="button" id="tab-change" role="tab" aria-controls="panel-change" aria-selected="true">内容変化</button>
      <button type="button" id="tab-no_change" role="tab" aria-controls="panel-no_change" aria-selected="false" tabindex="-1">内容非変化</button>
    </div>
    <p id="status" class="feedback" role="status">読み込み中…</p>
    <button type="button" id="retry" hidden>再読み込み</button>
    <section id="panel-change" role="tabpanel" aria-labelledby="tab-change" tabindex="0"></section>
    <section id="panel-no_change" role="tabpanel" aria-labelledby="tab-no_change" tabindex="0" hidden></section>
  <dialog id="editor" aria-labelledby="edit-title">
    <form id="edit-form">
      <h2 id="edit-title">プロンプトを編集</h2>
      <p id="edit-category"></p>
      <label for="edit-text">今回の変換</label>
      <textarea id="edit-text" rows="7" required></textarea>
      <p id="edit-status" class="feedback" role="status"></p>
      <div class="actions">
        <button type="button" id="cancel">キャンセル</button>
        <button type="submit" id="save" class="primary">保存</button>
      </div>
    </form>
  </dialog>`;

  const SUPABASE_URL = "https://feakwjvyedqhalvzldiy.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_8XvING1KLsUjD49e3oj00A_6sYvoRV4";
  const supabaseClient = window.supabase?.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
  const get = id => document.getElementById(id);
  const labels = { change: "内容変化", no_change: "内容非変化" };
  const types = Object.keys(labels);
  const columns = "id,prompt_text,prompt_type";
  const editor = get("editor");
  const field = get("edit-text");
  const editStatus = get("edit-status");
  const status = get("status");
  const retry = get("retry");
  let editing = null;
  let saving = false;
  let loadVersion = 0;
  let loading = false;

  function selectTab(type, focus = false) {
    for (const name of types) {
      const active = name === type;
      const tab = get(`tab-${name}`);
      tab.setAttribute("aria-selected", String(active));
      tab.tabIndex = active ? 0 : -1;
      get(`panel-${name}`).hidden = !active;
      if (active && focus) tab.focus();
    }
  }

  for (const [index, type] of types.entries()) {
    const tab = get(`tab-${type}`);
    tab.addEventListener("click", () => selectTab(type));
    tab.addEventListener("keydown", event => {
      const destination = {
        ArrowLeft: (index + types.length - 1) % types.length,
        ArrowRight: (index + 1) % types.length,
        Home: 0,
        End: types.length - 1
      }[event.key];
      if (typeof destination !== "number") return;
      event.preventDefault();
      selectTab(types[destination], true);
    });
  }

  async function loadPrompts() {
    const version = ++loadVersion;
    loading = true;
    status.textContent = "読み込み中…";
    retry.hidden = true;
    try {
      if (!supabaseClient) throw new Error("Supabase client unavailable");
      const prompts = [];
      const pageSize = 100;
      for (let start = 0; ; start += pageSize) {
        const { data, error } = await supabaseClient.from("prompts")
          .select(columns)
          .order("created_at", { ascending: false })
          .order("id", { ascending: false })
          .range(start, start + pageSize - 1);
        if (error) throw error;
        prompts.push(...data);
        if (data.length < pageSize) break;
      }
      if (version !== loadVersion) return;
      for (const type of types) renderPrompts(type, prompts.filter(prompt => prompt.prompt_type === type));
      status.textContent = "";
    } catch {
      if (version !== loadVersion) return;
      status.textContent = "プロンプトを読み込めませんでした。通信とSupabaseの読み取り権限を確認してください。";
      retry.hidden = false;
    } finally {
      if (version === loadVersion) loading = false;
    }
  }

  function renderPrompts(type, prompts) {
    const panel = get(`panel-${type}`);
    get(`tab-${type}`).textContent = `${labels[type]}（${prompts.length}）`;
    if (!prompts.length) {
      const empty = document.createElement("p");
      empty.textContent = `${labels[type]}のプロンプトはまだ登録されていません。`;
      panel.replaceChildren(empty);
      return;
    }
    const list = document.createElement("ul");
    list.className = "cards";
    for (const prompt of prompts) {
      const card = document.createElement("li");
      card.className = "prompt";
      const text = document.createElement("p");
      text.className = "text";
      text.textContent = prompt.prompt_text;
      const edit = document.createElement("button");
      edit.type = "button";
      edit.textContent = "編集";
      edit.addEventListener("click", () => {
        editing = { prompt, text };
        get("edit-category").textContent = labels[type];
        field.value = prompt.prompt_text;
        field.setCustomValidity("");
        editStatus.textContent = "";
        status.textContent = "";
        editor.showModal();
        field.focus();
      });
      const actions = document.createElement("div");
      actions.className = "prompt-buttons";
      actions.append(edit);
      if (allowDelete) {
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "prompt-delete";
        remove.textContent = "削除";
        remove.addEventListener("click", () => deletePrompt(prompt, edit, remove));
        actions.append(remove);
      }
      card.append(text, actions);
      list.append(card);
    }
    panel.replaceChildren(list);
  }

  get("edit-form").addEventListener("submit", async event => {
    event.preventDefault();
    if (!editing || saving) return;
    const { prompt, text } = editing;
    const value = field.value.trim();
    if (!value) {
      field.setCustomValidity("「今回の変換」を入力してください。");
      field.reportValidity();
      return;
    }
    if (value === prompt.prompt_text) {
      editor.close();
      return;
    }
    saving = true;
    const version = loadVersion;
    field.readOnly = true;
    get("save").disabled = get("cancel").disabled = true;
    editStatus.textContent = "保存中…";
    try {
      const { data, error } = await supabaseClient.from("prompts")
        .update({ prompt_text: value })
        .eq("id", prompt.id)
        .eq("prompt_text", prompt.prompt_text)
        .select(columns)
        .maybeSingle();
      if (error) throw error;
      if (!data) {
        editStatus.textContent = "保存できませんでした。別の画面で変更されていないか、Supabaseの更新権限があるか確認してください。入力内容はこのままコピーできます。";
        return;
      }
      prompt.prompt_text = data.prompt_text;
      text.textContent = data.prompt_text;
      editor.close();
      if (loading || version !== loadVersion || !text.isConnected) await loadPrompts();
      if (retry.hidden) status.textContent = "プロンプトを保存しました。";
    } catch (error) {
      editStatus.textContent = error.code === "42501"
        ? "Supabaseでプロンプトの更新が許可されていません。入力内容はこのままコピーできます。"
        : "保存できませんでした。通信を確認して、もう一度お試しください。";
    } finally {
      saving = false;
      field.readOnly = false;
      get("save").disabled = get("cancel").disabled = false;
    }
  });

  field.addEventListener("input", () => field.setCustomValidity(""));
  get("cancel").addEventListener("click", () => editor.close());
  editor.addEventListener("cancel", event => { if (saving) event.preventDefault(); });
  editor.addEventListener("close", () => { editing = null; });
  retry.addEventListener("click", loadPrompts);
  const registration = get("prompt-registration");
  if (registration) registration.addEventListener("submit", registerPrompt);
  loadPrompts();

  async function registerPrompt(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const input = get("promptText");
    const register = get("register-prompt");
    const message = get("message");
    const value = input.value.trim();
    if (!value) {
      message.textContent = "「今回の変換」を入力してください。";
      input.focus();
      return;
    }

    const type = form.querySelector('input[name="promptType"]:checked').value;
    if (register.disabled) return;
    register.disabled = true;
    input.readOnly = true;
    try {
      const { error } = await supabaseClient.from("prompts").insert({
        prompt_text: value, prompt_type: type
      });
      if (error) throw error;
      input.value = "";
      message.textContent = "プロンプトを登録しました。";
      selectTab(type);
      await loadPrompts();
    } catch {
      message.textContent = "登録できませんでした。通信とSupabaseの登録権限を確認してください。";
    } finally {
      register.disabled = false;
      input.readOnly = false;
    }
  }

  async function deletePrompt(prompt, edit, remove) {
    if (!window.confirm("このプロンプトを削除しますか？")) return;
    edit.disabled = remove.disabled = true;
    try {
      const { data, error } = await supabaseClient.from("prompts")
        .delete().eq("id", prompt.id).select("id").maybeSingle();
      if (error) throw error;
      if (!data) {
        status.textContent = "削除できませんでした。最新の一覧とSupabaseの削除権限を確認してください。";
        return;
      }
      await loadPrompts();
      if (!status.textContent) status.textContent = "プロンプトを削除しました。";
      get(`tab-${prompt.prompt_type}`).focus();
    } catch (error) {
      status.textContent = error.code === "23503"
        ? "セットで使用中のため、このプロンプトを削除できません。"
        : "削除できませんでした。通信とSupabaseの削除権限を確認してください。";
    } finally {
      edit.disabled = remove.disabled = false;
    }
  }
}
