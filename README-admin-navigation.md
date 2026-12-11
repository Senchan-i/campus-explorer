# 管理者サイトの更新

添付の CampusExplorer.zip をもとにした管理者サイトの差し替え用ファイルです。

## 反映手順

1. このZIPをすべて展開します。
2. VS CodeでCampusExplorerを開き、以下の11ファイルを既存の `admin.html` と同じフォルダーにコピーします。HTMLは上書き、CSSとJavaScriptは追加です。

   - HTML（7本） `admin.html`、`admin-capture.html`、`prompt-admin.html`、`set-create.html`、`problem-list.html`、`prompt-list.html`、`set-list.html`
   - CSS（2本） `admin-ui.css`、`prompt-browser.css`
   - JavaScript（2本） `admin-ui.js`、`prompt-browser.js`

3. VS CodeでコミットしてGitHubへ同期します。反映後に `admin.html` を開き直します。

## 使い方

- 各管理者ページ右上の「☰ メニュー」から、管理者メインと①〜⑥の各ページを開けます。
- 「② プロンプト入力」下部の「登録済みプロンプト」で、「内容変化」「内容非変化」のタブを切り替えます。「編集」で本文を変更でき、「削除」も引き続き使えます。
- 「① 画像を撮る」の背景、見出し、カード、ボタンを管理者ページに合わせました。

今回の更新にSQLの追加はありません。プロンプトの編集には既存のSupabaseの更新権限を使います。
