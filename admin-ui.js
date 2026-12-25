"use strict";

{
  const header = document.querySelector(".admin-header");
  if (header) {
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
}

// CampusExplorer bilingual interface. Only presentation text is translated.
// Add exact Japanese → English pairs here for your registered locations/themes/descriptions.
// Data in Supabase, form values and actual API prompts are not changed.
(() => {
  "use strict";
  const dictionary = new Map(Object.entries({
  "管理者メイン画面": "Admin dashboard",
  "管理者メイン": "Admin dashboard",
  "管理者メニュー": "Admin menu",
  "メニュー": "Menu",
  "画像を撮る": "Capture photo",
  "プロンプト入力": "Register prompt",
  "セットを生成": "Create question set",
  "画像一覧": "Photo gallery",
  "プロンプト一覧": "Prompt list",
  "セット一覧": "Question sets",
  "元写真を登録": "Register original photo",
  "ページ移動": "Page navigation",
  "← 管理者メインへ戻る": "← Back to admin dashboard",
  "端末の向き・傾き": "Device orientation and tilt",
  "センサーを開始": "Start sensors",
  "撮影": "Camera",
  "📷 撮影開始": "📷 Start camera",
  "カメラ": "Camera",
  "その場で止まってください。": "Please stand still.",
  "📸 撮影": "📸 Take photo",
  "撮影した写真": "Captured photo",
  "撮影情報": "Capture details",
  "緯度：": "Latitude:",
  "経度：": "Longitude:",
  "GPS精度：": "GPS accuracy:",
  "方位（alpha）：": "Heading (alpha):",
  "上下角度（beta）：": "Pitch (beta):",
  "左右の傾き（gamma）：": "Roll (gamma):",
  "撮影日時：": "Captured at:",
  "問題情報": "Question details",
  "場所名": "Location name",
  "紹介文": "Location description",
  "例：NITech 正門": "e.g. NITech main gate",
  "例：名古屋工業大学の正門です。": "e.g. This is the main gate of Nagoya Institute of Technology.",
  "💾 問題として登録": "💾 Register question",
  "センサーの使用が許可されませんでした。": "Sensor access was denied.",
  "センサーの許可取得に失敗しました。": "Could not obtain sensor permission.",
  "センサーを取得しています！": "Sensor data is being collected!",
  "📍 位置情報を取得しています...": "📍 Getting your location...",
  "このブラウザは位置情報に対応していません。": "This browser does not support geolocation.",
  "📍 位置情報を取得しました！": "📍 Location acquired!",
  "位置情報を取得できませんでした。": "Could not get your location.",
  "📷 カメラを起動しました！": "📷 Camera started!",
  "カメラを起動できませんでした。": "Could not start the camera.",
  "カメラの映像を取得してから撮影してください。": "Wait for the camera preview before taking a photo.",
  "📸 撮影完了！場所名と紹介文を入力してください。": "📸 Photo captured! Enter the location name and description.",
  "写真がありません。": "No photo available.",
  "場所名を入力してください。": "Enter a location name.",
  "紹介文を入力してください。": "Enter a description.",
  "位置情報がありません。": "Location data is unavailable.",
  "登録しています...": "Registering...",
  "画像とデータをSupabaseに保存しています。": "Saving the photo and data to Supabase.",
  "🎉 問題を登録しました！": "🎉 Question registered!",
  "問題の登録が完了しました！": "Question registered successfully!",
  "登録完了": "Registered",
  "❌ 登録に失敗しました。エラーを確認してください。": "❌ Registration failed. Check the error.",
  "新しく画像を撮る": "Capture a new photo",
  "表示": "Show",
  "すべて": "All",
  "お気に入り（星またはハート）": "Favorites (star or heart)",
  "星付き": "Starred",
  "ハート付き": "Hearted",
  "マークなし": "Unmarked",
  "まとめて選択": "Select multiple",
  "表示中をすべて選択": "Select all visible",
  "選択を解除": "Clear selection",
  "選択した画像を削除": "Delete selected photos",
  "選択モードを終了": "Exit selection mode",
  "読み込み中…": "Loading…",
  "登録済みの元写真": "Registered original photos",
  "閉じる": "Close",
  "元写真を別タブで開く": "Open original photo in a new tab",
  "元写真": "Original photo",
  "データ": "Details",
  "お気に入り": "Favorites",
  "☆ 星": "☆ Star",
  "★ 星": "★ Star",
  "♡ ハート": "♡ Heart",
  "♥ ハート": "♥ Heart",
  "保存": "Save",
  "画像を削除": "Delete photo",
  "場所名未設定": "Location not set",
  "画像一覧を読み込めませんでした。通信とSupabaseの設定を確認してください。": "Could not load photos. Check the connection and Supabase settings.",
  "この条件に一致する画像はありません。": "No photos match this filter.",
  "まだ画像が登録されていません。": "No photos have been registered yet.",
  "画像を表示できません": "Cannot display photo",
  "画像なし": "No photo",
  "写真ID": "Photo ID",
  "緯度": "Latitude",
  "経度": "Longitude",
  "GPS精度": "GPS accuracy",
  "方位（α）": "Heading (α)",
  "上下角度（β）": "Pitch (β)",
  "左右の傾き（γ）": "Roll (γ)",
  "お気に入りを保存できませんでした。ブラウザーの保存設定を確認してください。": "Could not save favorites. Check the browser storage settings.",
  "お気に入りに登録しました。": "Added to favorites.",
  "お気に入りを解除しました。": "Removed from favorites.",
  "保存中…": "Saving…",
  "保存しました。": "Saved.",
  "保存できませんでした。通信とSupabaseの更新権限を確認してください。": "Could not save. Check the connection and Supabase update permissions.",
  "削除を確認できませんでした。": "Could not verify deletion.",
  "画像ファイルの削除を再試行": "Retry deleting image file",
  "画像ファイルも削除しました。": "Image file deleted too.",
  "セットで使用中の元写真です。セット一覧で確認してください。": "This original photo is used in a question set. Check Question sets.",
  "削除を確認できませんでした。通信とSupabaseの削除権限を確認してください。": "Could not verify deletion. Check the connection and Supabase delete permissions.",
  "セットでの使用状況を確認して削除しています…": "Checking question set usage and deleting…",
  "画像を削除しました。": "Photo deleted.",
  "画像の登録を削除しました。": "Photo record deleted.",
  "画像削除のログイン": "Sign in to delete photos",
  "削除を許可された担当者のメールアドレスとパスワードを入力してください。": "Enter the email address and password of an authorized user.",
  "メールアドレス": "Email address",
  "パスワード": "Password",
  "ログイン": "Sign in",
  "削除を確認できませんでした。通信を確認して再試行してください。": "Could not verify deletion. Check the connection and try again.",
  "このアカウントに画像の削除権限がありません。担当者の登録を確認してください。": "This account is not authorized to delete photos. Check the authorized user registration.",
  "画像削除の設定が見つかりません。SupabaseのSQL Editorで setup-photo-delete.sql を実行してください。": "Photo deletion setup was not found. Run setup-photo-delete.sql in the Supabase SQL Editor.",
  "削除用のログイン状態を確認できませんでした。": "Could not check the deletion sign-in status.",
  "ログイン中…": "Signing in…",
  "ログインしました。削除ボタンをもう一度押してください。": "Signed in. Press Delete again.",
  "ログインできませんでした。メールアドレス、パスワード、利用者登録を確認してください。": "Could not sign in. Check your email address, password and user registration.",
  "新しいプロンプトを登録": "Register a new prompt",
  "今回の変換": "Transformation",
  "例：お菓子の家風に変更する": "e.g. Transform into a candy house",
  "種類": "Type",
  "内容変化": "Content-changing",
  "内容非変化": "Content-preserving",
  "登録済みプロンプト": "Registered prompts",
  "新しく登録する": "Register new",
  "セット一覧へ": "Go to question sets",
  "元写真を選択": "Select an original photo",
  "選択中の元写真": "Selected original photo",
  "12枚の予定を作る": "Plan 12 images",
  "出題画像": "Question images",
  "APIで画像を作る": "Generate images with API",
  "自動生成は、このPCでローカルサーバーを起動して使います。": "To use automatic generation, start the local server on this PC.",
  "空き枠を1枚生成": "Generate one empty slot",
  "空き枠をすべて生成": "Generate all empty slots",
  "この画像の保存後に停止": "Stop after saving this image",
  "画像を確認し、必要なら手動で差し替えたり「上へ」「下へ」で並べ直したりできます。確認が済んだら完成登録してください。": "Review the images. Replace them manually or reorder with Up and Down if needed. Publish the set when ready.",
  "共通プロンプトを変更": "Edit shared prompts",
  "班の共通プロンプトを初期設定にしています。本文を変える場合も": "Your team's shared prompts are the defaults. If you edit them, keep",
  "を1か所残してください。ここにテーマと、内容変化の場合だけ難易度が入ります。設定はこのページを開いたブラウザに保存されます。": "in exactly one place. The theme and, for content-changing images only, the difficulty are inserted here. Settings are saved in this browser.",
  "内容変化用": "Content-changing template",
  "内容非変化用": "Content-preserving template",
  "共通プロンプトを班の初期設定に戻す": "Reset shared prompts to team defaults",
  "下書きを保存": "Save draft",
  "完成セットとして登録": "Publish completed set",
  "SupabaseのSQL Editorで setup-question-sets.sql を実行してください。": "Run setup-question-sets.sql in the Supabase SQL Editor.",
  "処理に失敗しました。もう一度お試しください。": "Operation failed. Please try again.",
  "登録済みの元写真がありません。": "No original photos have been registered.",
  "読み込みに失敗しました。": "Could not load data.",
  "セットIDが不正です。": "Invalid set ID.",
  "完成セットはセット一覧から確認できます。": "Completed sets can be viewed in Question sets.",
  "元写真が見つかりません。": "Original photo not found.",
  "表示順1～12の出題枠が必要です。": "Question slots numbered 1–12 are required.",
  "サムネイルから元写真を選んでください。": "Select an original photo from the thumbnails.",
  "現在の出題予定と未保存の画像を破棄しますか？": "Discard the current question plan and unsaved images?",
  "テーマを内容変化10件以上、内容非変化2件以上登録してください。": "Register at least 10 content-changing and 2 content-preserving themes.",
  "生成画像": "Generated image",
  "生成画像を選択": "Select generated image",
  "↑ 上へ": "↑ Up",
  "↓ 下へ": "↓ Down",
  "プロンプト全文": "Full prompt",
  "全文をコピー": "Copy full prompt",
  "編集指示だけ作る": "Create edit instructions only",
  "この枠を生成": "Generate this slot",
  "APIに渡した指示を確認・編集": "Review and edit API instructions",
  "編集指示だけの作成にも文章APIの使用料が発生します。編集後に「この指示で生成」を押すと、編集済みの指示を画像APIに渡します。確認用の指示はこのタブを開いている間のみ保持されます。": "Creating edit instructions alone also incurs text API charges. After editing, press Generate with these instructions to send them to the image API. Instructions are kept only while this tab remains open.",
  "GPT-4oに実際に送った指示": "Instructions sent to GPT-4o",
  "GPT-4oが返した編集指示（変更できます）": "Edit instructions returned by GPT-4o (editable)",
  "この指示で生成": "Generate with these instructions",
  "画像APIへの送信指示": "Instructions sent to image API",
  "直近の成功した画像APIリクエストの全文です。上の編集欄を変更しても、次の生成が成功するまでは変わりません。": "This is the full text of the latest successful image API request. It does not change until another generation succeeds.",
  "画像生成が成功すると、実際に送った全文がここに表示されます。失敗時はターミナルで確認できます。": "The full instructions sent will appear here after successful generation. If it fails, check the terminal.",
  "コピーしました": "Copied",
  "選択した全文をコピーしてください。": "Copy the selected text.",
  "拡大": "Zoom in",
  "保存済み": "Saved",
  "画像未登録": "No image registered",
  "JPEG・PNG・WebPのいずれかを選んでください。": "Choose a JPEG, PNG or WebP file.",
  "選んだ画像を開けませんでした。別のファイルを選んでください。": "Could not open the selected image. Choose another file.",
  "新しい指示で再生成": "Regenerate with new instructions",
  "セットを保存中…": "Saving question set…",
  "保存結果を取得できませんでした。": "Could not retrieve the save result.",
  "下書きを保存しました。セット一覧から作業を再開できます。": "Draft saved. Resume from Question sets.",
  "ローカルサーバーが旧版です。同じ修正版（拒否応答対策版）の campus-image-api.mjs と set-create.html に置き換えて再起動してください。": "The local server is outdated. Replace campus-image-api.mjs and set-create.html with the matching updated versions (refusal-response fix), then restart.",
  "元写真と共通プロンプトをOpenAI APIで処理し、1枚ずつ下書きへ保存します。API使用料がかかります。各枠で編集指示だけ作成・確認したり、個別の画像を再生成したりできます。まずは1枚でお試しください。": "The OpenAI API processes the original photo and shared prompts and saves images to the draft one at a time. API charges apply. You can create and review edit instructions or regenerate individual images. Try one image first.",
  "ローカルサーバーの起動を確認してください。": "Make sure the local server is running.",
  "Supabaseから元写真を読み込めませんでした。": "Could not load the original photo from Supabase.",
  "登録テーマを取得できません。プロンプト一覧を確認してください。": "Could not retrieve registered themes. Check the prompt list.",
  "ローカルAPIとの通信に失敗しました。": "Could not connect to the local API.",
  "編集指示を取得できませんでした。": "Could not retrieve edit instructions.",
  "モデルの応答：": "Model response:",
  "共通プロンプトに {今回の変換} を1か所入れてください。": "Include {今回の変換} exactly once in the shared prompt.",
  "現在の編集指示を新しく作り直しますか？ 文章APIの使用料がかかります。": "Recreate the current edit instructions? Text API charges apply.",
  "この枠を再生成しますか？ API使用料がかかります。成功した画像を保存すると現在の画像が差し替わります。": "Regenerate this slot? API charges apply. Saving a successfully generated image will replace the current one.",
  "元写真を読み込んでいます…": "Loading original photo…",
  "GPT-4oで編集指示を作成中…": "Creating edit instructions with GPT-4o…",
  "画像APIで加工中…": "Editing with the image API…",
  "加工済み画像を取得できませんでした。": "Could not retrieve the edited image.",
  "加工済み画像を開けませんでした。": "Could not open the edited image.",
  "空いている枠から再開できます。": "You can resume from the remaining empty slots.",
  "生成画像を確認してください。": "Review the generated images.",
  "画面に残っている画像は「下書きを保存」で再保存できます。": "Use Save draft to retry saving images still shown on this page.",
  "処理中の画像を保存したところで停止します。": "Generation will stop after the current image is saved.",
  "このブラウザで編集した共通プロンプトを班の初期設定に戻しますか？": "Reset the shared prompts edited in this browser to your team's defaults?",
  "新しいセットを作る": "Create a new set",
  "下書きを開く": "Open draft",
  "まだセットがありません。": "No question sets yet.",
  "元写真またはテーマの一部を読み込めませんでした。": "Some original photos or themes could not be loaded.",
  "完成登録済み": "Published",
  "下書き": "Draft",
  "元写真を取得できませんでした。": "Could not retrieve the original photo.",
  "出題画像を読み込めませんでした。": "Could not load question images.",
  "出題枠がありません。": "No question slots.",
  "種類未設定": "Type not set",
  "未設定": "Not set",
  "元写真をコピー": "Copy original photo",
  "元写真を開く": "Open original photo",
  "コピー中…": "Copying…",
  "元写真をコピーしました。": "Original photo copied.",
  "コピーできませんでした。元写真を開き、長押しや右クリックでコピーまたは保存してください。": "Could not copy. Open the original photo, then long-press or right-click to copy or save it.",
  "プロンプトの種類": "Prompt type",
  "再読み込み": "Reload",
  "プロンプトを編集": "Edit prompt",
  "キャンセル": "Cancel",
  "プロンプトを読み込めませんでした。通信とSupabaseの読み取り権限を確認してください。": "Could not load prompts. Check the connection and Supabase read permissions.",
  "編集": "Edit",
  "削除": "Delete",
  "「今回の変換」を入力してください。": "Enter the transformation.",
  "保存できませんでした。別の画面で変更されていないか、Supabaseの更新権限があるか確認してください。入力内容はこのままコピーできます。": "Could not save. Check for changes on another page and Supabase update permissions. You can still copy your input.",
  "プロンプトを保存しました。": "Prompt saved.",
  "Supabaseでプロンプトの更新が許可されていません。入力内容はこのままコピーできます。": "Supabase does not allow prompt updates. You can still copy your input.",
  "保存できませんでした。通信を確認して、もう一度お試しください。": "Could not save. Check your connection and try again.",
  "プロンプトを登録しました。": "Prompt registered.",
  "登録できませんでした。通信とSupabaseの登録権限を確認してください。": "Could not register. Check the connection and Supabase insert permissions.",
  "このプロンプトを削除しますか？": "Delete this prompt?",
  "削除できませんでした。最新の一覧とSupabaseの削除権限を確認してください。": "Could not delete. Check the latest list and Supabase delete permissions.",
  "プロンプトを削除しました。": "Prompt deleted.",
  "セットで使用中のため、このプロンプトを削除できません。": "This prompt is used by a question set and cannot be deleted.",
  "削除できませんでした。通信とSupabaseの削除権限を確認してください。": "Could not delete. Check the connection and Supabase delete permissions.",
  "公開中のセットを編集": "Edit published set",
  "変更を保存": "Save changes",
  "公開中のセットを編集中です。「変更を保存」を押すと、差し替えた画像と表示順がゲームに反映されます。": "You are editing a published set. Save changes to update the images and their order in the game.",
  "このブラウザーのお気に入りを共有": "Share favorites from this browser",
  "このブラウザーのお気に入りを共有しました。": "Favorites from this browser are now shared.",
  "共有のお気に入りに登録しました。": "Added to shared favorites.",
  "共有のお気に入りを解除しました。": "Removed from shared favorites.",
  "共有のお気に入りを使うには、Supabaseで setup-shared-photo-and-set-editing.sql を実行してください。": "Run setup-shared-photo-and-set-editing.sql in Supabase to enable shared favorites.",
  "SupabaseのSQL Editorで setup-shared-photo-and-set-editing.sql を実行してください。": "Run setup-shared-photo-and-set-editing.sql in the Supabase SQL Editor.",
  "お気に入りを共有できませんでした。通信とSupabaseの更新権限を確認してください。": "Could not share this favorite. Check the connection and Supabase update permissions.",
  "一部のお気に入りを共有できませんでした。通信とSupabaseの更新権限を確認してください。": "Some favorites could not be shared. Check the connection and Supabase update permissions.",
  "写真を手がかりに、キャンパスを探せ。": "Explore the campus, one photo at a time.",
  "遊び方": "How to play",
  "AIで変換された写真を見て、撮影場所を探します。": "Find the location shown in an AI-transformed photo.",
  "ヒントが増えると、別の変換画像を左右に切り替えられます。手動でも更新できます。": "As new hints appear, swipe or use the arrows to view them. You can also unlock hints manually.",
  "場所が分かったら、元の写真と同じ位置・向きを狙って撮影します。": "Once you find the location, take a photo from the same position and angle as the original.",
  "制限時間は5分です。撮影位置・角度・残り時間で採点し、ヒントが増えるたびに1点引かれます。": "You have 5 minutes. Your score depends on position, angle and time remaining. Each additional hint costs 1 point.",
  "デモで遊ぶ": "Play demo",
  "場所を探す": "Find the location",
  "残り": "Time left",
  "デモプレイ": "Demo mode",
  "前のヒント": "Previous hint",
  "クイズ画像を拡大": "Enlarge clue image",
  "クイズ画像": "Clue image",
  "次のヒント": "Next hint",
  "ヒント更新": "Unlock hint",
  "−1点": "−1 pt",
  "撮影して回答": "Take a photo to answer",
  "クイズ画面に戻る": "Return to clue",
  "‹ クイズに戻る": "‹ Back to clue",
  "カメラを再試行": "Retry camera",
  "撮影する": "Take photo",
  "写真を比較": "Compare photos",
  "画像をタップすると拡大できます。": "Tap an image to enlarge it.",
  "撮影画像": "Your photo",
  "撮影画像を拡大": "Enlarge your photo",
  "撮影し直す": "Retake photo",
  "これでOK": "Use this photo",
  "採点結果": "Results",
  "スタートに戻る": "Back to start",
  "採点の内訳": "Score breakdown",
  "スコア": "Score",
  "/ 100 点": "/ 100 pts",
  "写真を見比べる": "Compare photos",
  "元画像": "Original image",
  "答え合わせの画像を拡大": "Enlarge answer image",
  "答え合わせの画像": "Answer image",
  "前の画像": "Previous image",
  "次の画像": "Next image",
  "撮影なし": "No photo taken",
  "場所情報": "Location information",
  "スタートへ戻る": "Back to start",
  "画像プレビュー": "Image preview",
  "縮小": "Zoom out",
  "倍率を戻す": "Reset zoom",
  "Supabaseの読み取り権限を確認してください。": "Check Supabase read permissions.",
  "公開済みの出題セットがありません。管理画面でセットを完成登録してください。": "No published question sets. Publish a completed set in the admin dashboard.",
  "出題できるセットがありません。元画像と、表示順1〜12の画像URL・公開設定を確認してください。": "No playable set is available. Check the original image, image URLs 1–12 and publishing settings.",
  "デモキャンパスの中庭": "Demo campus courtyard",
  "操作確認用の架空の場所です。実際のプレイでは、ここに管理画面で入力した場所紹介が表示されます。": "A fictional location for testing. In a real game, the location description entered in the admin dashboard appears here.",
  "位置情報を取得中": "Getting location",
  "すべてのヒントを表示済み": "All hints unlocked",
  "制限時間終了。この写真で採点できます。": "Time is up. You can still submit this photo.",
  "追加ヒントなし": "No more hints",
  "位置情報を利用できません": "Location unavailable",
  "位置情報の許可が必要です": "Location permission required",
  "新しい位置情報を取得中": "Refreshing location",
  "角度センサーなし": "No orientation sensor",
  "角度センサーの許可が必要です": "Orientation sensor permission required",
  "角度を取得中": "Getting orientation",
  "角度を取得できませんでした": "Could not get orientation",
  "角度取得済み": "Orientation acquired",
  "デモ撮影": "Demo capture",
  "カメラを起動中…": "Starting camera…",
  "元写真に合わせてスマホを横向きにしてください。": "Hold your phone in landscape to match the original photo.",
  "元写真に合わせてスマホを縦向きにしてください。": "Hold your phone in portrait to match the original photo.",
  "スマホのブラウザーでHTTPSのURLを開いてください。": "Open the HTTPS URL in your phone's browser.",
  "ヒントと同じ位置・向きで撮影": "Take a photo from the same position and angle as the clue.",
  "ブラウザーでカメラの使用を許可してから再試行してください。": "Allow camera access in your browser and try again.",
  "カメラを起動できませんでした。再試行してください。": "Could not start the camera. Please try again.",
  "カメラの映像を取得中です。少し待ってから撮影してください。": "Getting the camera preview. Wait a moment before taking a photo.",
  "センサー情報に未取得の項目があります。撮影し直すか、この写真で採点できます。": "Some sensor readings are missing. Retake the photo or submit this one.",
  "計測不可": "Not measured",
  "時間切れ。回答写真がありません。": "Time is up. No answer photo was taken.",
  "計測できなかった項目は0点です。": "Unmeasured items receive 0 points.",
  "経過時間": "Elapsed time",
  "GPSで測ったずれ": "Measured GPS distance",
  "GPS誤差を考慮したずれ（採点用）": "GPS-adjusted distance (scored)",
  "デモ画像を読み込めませんでした。": "Could not load the demo image.",
  "左右の向きの補正目安": "Horizontal angle correction",
  "上下角度の補正目安": "Vertical angle correction",
  "左右の傾きの補正目安": "Camera roll correction",
  "採点対象外（角度データ不足）": "Not scored (incomplete orientation data)",
  "場所名未登録": "Location not registered",
  "紹介文は未登録です。": "No description registered.",
  "出題セットを読み込み中…": "Loading question set…",
  "出題セットに接続できませんでした。通信を確認してもう一度お試しください。": "Could not connect to the question sets. Check your connection and try again.",
  "画像生成のリクエスト形式が違います。": "Invalid image-generation request format.",
  "元写真が大きすぎます。": "The original photo is too large.",
  "画像生成の入力を読み取れませんでした。": "Could not read the image generation input.",
  "元写真は縦横比1:3〜3:1の範囲で選んでください。": "Choose an original photo with an aspect ratio between 1:3 and 3:1.",
  "APIキーを確認してください。": "Check the API key.",
  "APIプロジェクトにモデルの利用権限があるか確認してください。": "Check whether the API project has access to the model.",
  "APIプロジェクトから指定モデルを利用できるか確認してください。": "Check whether the API project can access the specified model.",
  "APIの残高や利用上限を確認してください。": "Check the API balance and usage limit.",
  "利用上限に達しました。少し待ってから再開してください。": "Usage limit reached. Wait a moment before resuming.",
  "APIの応答を確認し、必要に応じて再試行してください。": "Check the API response and retry if needed.",
  "変換テーマ・種別・難易度を確認してください。": "Check the transformation theme, type and difficulty.",
  "編集指示が空、または長すぎます。": "Edit instructions are empty or too long.",
  "編集指示が拒否の文章です。画像APIを呼び出さずに停止しました。元写真と変換条件を確認してください。": "The edit instructions contain a refusal. Stopped without calling the image API. Check the original photo and transformation conditions.",
  "元写真を確認してください。": "Check the original photo.",
  "元写真をJPEGとして読み込めませんでした。": "Could not read original photo as JPEG.",
  "共通プロンプトを確認してください。": "Check the shared prompt.",
  "編集指示の作成": "Creating edit instructions",
  "画像加工": "Image editing",
  "モデルが拒否応答を返しました。": "The model returned a refusal.",
  "GPT-4oが編集指示の作成を拒否しました。画像APIは呼び出していません。元写真・テーマ・用途を確認してください。": "GPT-4o declined to create edit instructions. The image API was not called. Check the original photo, theme and intended use.",
  "編集指示が未完成、空欄、または短すぎます。画像APIは呼び出していません。": "The edit instructions are incomplete, empty or too short. The image API was not called.",
  "加工済みのJPEG画像を取得できませんでした。": "Could not retrieve the edited JPEG image.",
  "APIから元写真と同一の画像データが返りました。指示を確認してください。": "The API returned the original photo unchanged. Check the instructions.",
  "127.0.0.1から開いてください。": "Open from 127.0.0.1.",
  "同じ画面から操作してください。": "Use the same page.",
  "OPENAI_API_KEYを設定してサーバーを起動してください。": "Set OPENAI_API_KEY and start the server.",
  "別の画像を加工中です。完了してからお試しください。": "Another image is being edited. Wait for it to finish and try again.",
  "ページがありません。": "Page not found.",
  "ファイルがありません。CampusExplorerと同じ場所に展開してください。": "File not found. Extract it into the CampusExplorer folder.",
  "ローカルサーバーで処理できませんでした。": "The local server could not complete the operation."
}));
  const contentTranslations = new Map(Object.entries({
    "中世の城塞風": "Medieval fortress",
    "巨木の根に取り込まれた森の集落風": "Forest village engulfed by giant tree roots",
    "お菓子の家風に変更する": "Transform into a candy house",
    // "登録した場所名": "English location name",
    // "登録した紹介文": "English location description",
  }));
  const hasJapanese = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;
  const key = "campus-explorer-language-v1";
  let language = "ja";
  try { if (localStorage.getItem(key) === "en") language = "en"; } catch {}
  const textHistory = new WeakMap();
  const attributeHistory = new WeakMap();
  const attributes = ["aria-label", "title", "alt", "placeholder", "value"];
  const typeLabel = type => type === "内容変化" ? "Content-changing" : "Content-preserving";
  const content = value => contentTranslations.get(value) || dictionary.get(value) || value;
  function core(value) {
    if (!hasJapanese.test(value)) return value;
    if (dictionary.has(value)) return dictionary.get(value);
    if (contentTranslations.has(value)) return contentTranslations.get(value);
    const compact = value.replace(/\s+/g, " ");
    if (dictionary.has(compact)) return dictionary.get(compact);
    const rules = [
      [/^([①②③④⑤⑥])\s+(.+)$/, (_, n, label) => n + " " + core(label)],
      [/^元写真ID：(.+)$/, (_, id) => "Original photo ID: " + id],
      [/^(\d+)件の元写真$/, (_, n) => n + " original photo" + (n === "1" ? "" : "s")],
      [/^(\d+)件選択中$/, (_, n) => n + " selected"],
      [/^(.+)を選択$/, (_, label) => "Select " + content(label)],
      [/^「(.+)」の画像を削除しますか？$/, (_, name) => "Delete the photo for “" + content(name) + "”?"],
      [/^選択した(\d+)件の画像を削除しますか？$/, (_, n) => "Delete " + n + " selected photo(s)?"],
      [/^削除処理中（(\d+)\/(\d+)件）…$/, (_, a,b) => "Deleting ("+a+"/"+b+")…"],
      [/^(\d+)件を削除しました。$/, (_, n) => n + " photo(s) deleted."],
      [/^(\d+)件は画像の登録を削除しました。ファイルは下のボタンから再試行できます。$/, (_, n) => n + " photo record(s) deleted. Use the button below to retry deleting the files."],
      [/^セットで使用中の(\d+)件は残しました。$/, (_, n) => n + " photo(s) kept because they are used in question sets."],
      [/^(\d+)件は削除を確認できませんでした。$/, (_, n) => "Could not verify deletion for " + n + " photo(s)."],
      [/^画像ファイル (.+) の削除を確認できませんでした。Storageの削除権限を確認してください。$/, (_, path) => "Could not verify deletion of image file " + path + ". Check Storage delete permissions."],
      [/^画像ファイル (.+) の削除を確認できませんでした。SupabaseのStorageで確認してください。$/, (_, path) => "Could not verify deletion of image file " + path + ". Check Supabase Storage."],
      [/^(内容変化|内容非変化)（(\d+)）$/, (_, type, n) => typeLabel(type) + " (" + n + ")"],
      [/^(内容変化|内容非変化)のプロンプトはまだ登録されていません。$/, (_, type) => "No " + typeLabel(type).toLowerCase() + " prompts have been registered."],
      [/^テーマID (.+)（未取得）$/, (_, id) => "Theme ID " + id + " (unavailable)"],
      [/^選択中：(.+)$/, (_, name) => "Selected: " + content(name)],
      [/^(\d+)枚目\s+(.+)$/, (_, n, theme) => "Image " + n + " — " + core(theme)],
      [/^内容変化・難易度 (.+)$/, (_, n) => "Content-changing · Difficulty " + core(n)],
      [/^(.+)の生成画像を拡大$/, (_, theme) => "Enlarge generated image: " + content(theme)],
      [/^(.+)の生成画像$/, (_, theme) => "Generated image: " + content(theme)],
      [/^未保存：(.+)$/, (_, name) => "Unsaved: " + name],
      [/^画像あり (\d+)\/12枚（保存済み (\d+)枚）$/, (_, a,b) => "Images: "+a+"/12 ("+b+" saved)"],
      [/^(\d+)枚目の画像をアップロード中…$/, (_, n) => "Uploading image " + n + "…"],
      [/^(\d+)枚目のアップロードに失敗しました。(.*)$/s, (_, n, rest) => "Could not upload image " + n + ". " + core(rest)],
      [/^空き枠の画像を(\d+)枚生成します。1枚ごとに編集指示と画像のAPI使用料がかかります。実行しますか？$/, (_, n) => "Generate " + n + " images for empty slots? Text and image API charges apply to each image. Continue?"],
      [/^(\d+)枠目（今回 (\d+)\/(\d+)枚）\s*(.+)$/s, (_, n,a,b,tail) => "Slot "+n+" (this run "+a+"/"+b+")\n"+core(tail)],
      [/^(\d+)枠目の編集指示を作成しました。画像はまだ生成していません。指示を確認・編集し、「この指示で生成」を押してください。$/, (_, n) => "Edit instructions created for slot " + n + ". No image generated yet. Review or edit the instructions, then press Generate with these instructions."],
      [/^(\d+)枠目を下書きに保存中…$/, (_, n) => "Saving slot " + n + " to draft…"],
      [/^(\d+)枚を下書きに保存しました。(.*)$/s, (_, n, tail) => n + " image(s) saved to draft. " + core(tail)],
      [/^今回保存した画像は(\d+)枚です。処理を停止しました。(.*)$/s, (_, n, tail) => "Saved " + n + " image(s) in this run. Generation stopped." + (tail ? "\n" + core(tail.trim()) : "")],
      [/^セット (.+?) の変更を保存しました。$/, (_, id) => "Changes saved for question set " + id + "."],
      [/^(\d+)枚をプレビューに追加しました。確認して「変更を保存」を押してください。$/, (_, n) => n + " image(s) added to the preview. Review them and press Save changes."],
      [/^画像の生成を停止しました。(\d+)枚はプレビューにあります。(.*)$/s, (_, n, tail) => "Generation stopped. " + n + " image(s) are in the preview." + (tail.trim() ? "\n" + core(tail.trim()) : "")],
      [/^セット (.+?) を完成登録しました。(.*)$/s, (_, id, tail) => "Question set " + id + " published." + (tail.trim() ? " " + core(tail.trim()) : "")],
      [/^セット (\d+)$/, (_, id) => "Question set " + id],
      [/^元写真：(.+)$/, (_, name) => "Original photo: " + content(name)],
      [/^登録画像 (\d+)\/12枚$/, (_, n) => "Registered images: " + n + "/12"],
      [/^Supabaseから読み込めませんでした（(\d+)）。完成登録とSQLの反映を確認してください。$/, (_, n) => "Could not load from Supabase (" + n + "). Check set publishing and SQL setup."],
      [/^画像 (\d+)\s*\/\s*(\d+)$/, (_, a,b) => "Image " + a + " / " + b],
      [/^ヒントが(\d+)枚増えました（−(\d+)点）。$/, (_, n,p) => n + " hint(s) unlocked (−" + p + (p === "1" ? " pt)." : " pts).")],
      [/^次のヒントまで (\d+)秒$/, (_, n) => "Next hint in " + n + "s"],
      [/^(時計回り|反時計回り)へ (.+)°$/, (_, direction, degrees) =>
        (direction === "時計回り" ? "Clockwise " : "Counterclockwise ") + degrees + "°"],
      [/^([右左上下])へ (.+)°$/, (_, dir, degrees) => ({右:"Right",左:"Left",上:"Up",下:"Down"}[dir]) + " " + degrees + "°"],
      [/^(\d+)回（−(\d+)点）$/, (_, n,p) => n + " time(s) (−" + p + (p === "1" ? " pt)" : " pts)")],
      [/^撮影 (.+) \/ 元写真 (.+)$/, (_, a,b) => "Your photo " + a + " / Original " + b],
      [/^変換画像 (\d+)$/, (_, n) => "Transformed image " + n],
      [/^クイズ画像 (\d+)$/, (_, n) => "Clue image " + n],
      [/^(編集指示の作成|画像加工)に失敗しました（OpenAI (\d+)）。(.*)$/s, (_, stage, status, tail) => (stage === "画像加工" ? "Image editing failed" : "Creating edit instructions failed") + " (OpenAI "+status+"). " + core(tail)],
      [/^(編集指示の作成|画像加工)の応答を受け取れませんでした。通信を確認してください。$/, (_, stage) => "Could not receive the " + (stage === "画像加工" ? "image editing" : "edit instruction") + " response. Check your connection."],
      [/^受付ID\s+(.+)$/, (_, id) => "Request ID " + id],
      [/^モデルの応答：\s*(.*)$/s, (_, response) => "Model response: " + response],
      [/^読み込みに失敗しました。(.+)$/s, (_, tail) => "Could not load data. " + core(tail)],
      [/^保存できませんでした。(.+)$/s, (_, tail) => "Could not save. " + core(tail)],
    ];
    for (const [pattern, replace] of rules) {
      if (pattern.test(value)) return value.replace(pattern, replace);
    }
    if (value.includes("\n")) return value.split("\n").map(translate).join("\n");
    if (value.includes(" / ")) return value.split(" / ").map(translate).join(" / ");
    // Composite messages (e.g. multi-photo deletion or API errors) are built by appending complete sentences.
    const sentenceParts = value.match(/[^。]+。?\s*/g);
    if (sentenceParts && sentenceParts.length > 1) {
      let changed = false;
      const result = sentenceParts.map(part => {
        const translated = translate(part);
        if (translated !== part) changed = true;
        return translated;
      });
      if (changed) return result.join(" ").replace(/ {2,}/g, " ");
    }
    if (value.includes(" 受付ID ")) {
      const position = value.lastIndexOf(" 受付ID ");
      return core(value.slice(0, position)) + " Request ID " + value.slice(position + 6);
    }
    return value;
  }
  function translate(value) {
    if (typeof value !== "string") return value;
    const trim = value.trim();
    if (!trim) return value;
    const output = core(trim);
    if (output === trim) return value;
    return value.replace(trim, () => output);
  }

  const game = Boolean(document.getElementById("app") && document.getElementById("play"));
  const toolbar = document.createElement("div");
  toolbar.className = "campus-language-bar" + (game ? " campus-language-game" : "");
  const group = document.createElement("div");
  group.className = "campus-language-options";
  group.setAttribute("role", "group");
  group.setAttribute("aria-label", "Language / 言語");
  const buttons = {};
  for (const [lang, label] of [["ja", "日本語"], ["en", "English"]]) {
    const button = document.createElement("button");
    button.type = "button";
    button.lang = lang;
    button.textContent = label;
    button.addEventListener("click", () => selectLanguage(lang));
    buttons[lang] = button;
    group.append(button);
  }
  toolbar.append(group);
  document.body.prepend(toolbar);
  document.body.classList.add(game ? "campus-i18n-game" : "campus-i18n-admin");

  const styling = document.createElement("style");
  styling.textContent = `
    :root { --campus-language-height: calc(44px + env(safe-area-inset-top, 0px)); }
    .campus-language-bar { position: sticky; top: 0; z-index: 20; display: flex; justify-content: flex-end; align-items: center; box-sizing: border-box; height: var(--campus-language-height); padding: env(safe-area-inset-top, 0px) max(12px, env(safe-area-inset-right, 0px)) 0 max(12px, env(safe-area-inset-left, 0px)); background: #222; color: #fff; border-bottom: 1px solid #ffffff24; }
    .campus-language-options { display: inline-flex; align-items: center; flex: 0 0 auto; padding: 2px; border: 1px solid #737373; border-radius: 9px; gap: 2px; }
    .campus-language-options button { display: block; box-sizing: border-box; width: auto; min-width: 67px; min-height: 34px; margin: 0; padding: 4px 9px; border: 0; border-radius: 6px; background: transparent; color: #fff; font: 650 12px/1.3 system-ui, sans-serif; cursor: pointer; box-shadow: none; white-space: nowrap; }
    .campus-language-options button:hover { background: #ffffff24; }
    .campus-language-options button[aria-pressed="true"] { color: #222; background: #fff; }
    .campus-language-options button:focus-visible { outline: 2px solid #83abff; outline-offset: 2px; }
    body.campus-i18n-admin .admin-header { top: var(--campus-language-height); }
    body.campus-i18n-admin .admin-header h1 { overflow-wrap: anywhere; }
    html:has(body.campus-i18n-admin) { scroll-padding-top: calc(76px + var(--campus-language-height)); }
    .campus-language-game { background: #101c1a; border-color: #3b5049; padding-right: max(16px, env(safe-area-inset-right, 0px), calc((100% - 558px)/2)); }
    .campus-language-game .campus-language-options { border-color: #597064; }
    .campus-language-game .campus-language-options button[aria-pressed="true"] { color: #192211; background: #defa81; }
    .campus-i18n-game .app { min-height: calc(100svh - var(--campus-language-height)); padding-top: 12px; }
    .campus-i18n-game .bar h2 { overflow-wrap: anywhere; }
    .campus-i18n-game .rules { max-height: 190px; }
    @media (max-width: 430px) {
      .campus-i18n-admin .admin-header h1 { font-size: clamp(1rem, 4.1vw, 1.2rem); }
    }
  `;
  document.head.append(styling);

  // Ignore raw prompts, editor values, the template marker and the language control itself.
  // Place names/descriptions and theme names are only mapped when explicitly listed.
  const excludedText = "script, style, textarea, code, template, [contenteditable], .campus-language-bar";
  const excludedAttributes = "script, style, code, template, .campus-language-bar";
  function updateText(node) {
    if (!node.parentElement || node.parentElement.closest(excludedText)) return;
    const current = node.nodeValue;
    const prior = textHistory.get(node);
    const source = prior && current === prior.rendered ? prior.source : current;
    const rendered = language === "en" ? translate(source) : source;
    if (source !== rendered || prior) textHistory.set(node, { source, rendered });
    if (current !== rendered) node.nodeValue = rendered;
  }
  function updateAttribute(el, name) {
    if (el.closest(excludedAttributes) || !el.hasAttribute(name)) return;
    if (name === "value" && !el.matches('input[type="button"],input[type="submit"],input[type="reset"]')) return;
    let history = attributeHistory.get(el);
    const current = el.getAttribute(name);
    const prior = history?.get(name);
    const source = prior && current === prior.rendered ? prior.source : current;
    const rendered = language === "en" ? translate(source) : source;
    if (source !== rendered || prior) {
      if (!history) { history = new Map(); attributeHistory.set(el, history); }
      history.set(name, { source, rendered });
    }
    if (current !== rendered) el.setAttribute(name, rendered);
  }
  function visit(root) {
    if (root.nodeType === Node.TEXT_NODE) return updateText(root);
    if (root.nodeType !== Node.ELEMENT_NODE) return;
    if (root.closest(excludedAttributes)) return;
    for (const name of attributes) updateAttribute(root, name);
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (node.nodeType === Node.ELEMENT_NODE && node.matches(excludedAttributes)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (node.nodeType === Node.TEXT_NODE) updateText(node);
      else for (const name of attributes) updateAttribute(node, name);
    }
  }
  // Existing alerts / confirmation prompts are translated without changing their behavior.
  for (const method of ["alert", "confirm"]) {
    const native = window[method].bind(window);
    window[method] = message => native(language === "en" ? translate(message) : message);
  }
  const validityHistory = new WeakMap();
  for (const ctor of [window.HTMLInputElement, window.HTMLTextAreaElement, window.HTMLSelectElement]) {
    if (!ctor) continue;
    const original = ctor.prototype.setCustomValidity;
    if (!original) continue;
    ctor.prototype.setCustomValidity = function(message) {
      validityHistory.set(this, { source: String(message), original });
      return original.call(this, language === "en" ? translate(String(message)) : message);
    };
  }
  function applyLanguage() {
    document.documentElement.lang = language;
    for (const lang of Object.keys(buttons)) buttons[lang].setAttribute("aria-pressed", String(lang === language));
    visit(document.documentElement);
    for (const el of document.querySelectorAll("input,textarea,select")) {
      const state = validityHistory.get(el);
      if (state) state.original.call(el, language === "en" ? translate(state.source) : state.source);
    }
  }
  function selectLanguage(lang) {
    language = lang;
    try { localStorage.setItem(key, lang); } catch {}
    applyLanguage();
  }
  const observer = new MutationObserver(records => {
    for (const record of records) {
      if (record.type === "characterData") updateText(record.target);
      else if (record.type === "attributes") updateAttribute(record.target, record.attributeName);
      else for (const node of record.addedNodes) visit(node);
    }
  });
  applyLanguage();
  observer.observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: attributes });
  window.addEventListener("storage", event => {
    if (event.key === key) {
      language = event.newValue === "en" ? "en" : "ja";
      applyLanguage();
    }
  });
  window.addEventListener("pageshow", () => {
    try {
      const saved = localStorage.getItem(key) === "en" ? "en" : "ja";
      if (saved !== language) { language = saved; applyLanguage(); }
    } catch {}
  });
  // Debugging / future content integration: translate a UI string without modifying source values.
  window.CampusLanguage = Object.freeze({ get language() { return language; }, translate: value => language === "en" ? translate(value) : value });
})();
