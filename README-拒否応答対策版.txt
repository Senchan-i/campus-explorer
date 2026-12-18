CampusExplorer API 拒否応答対策版

【修正内容】
・GPT-4oへの依頼の冒頭で、大学の授業のパズル用画像に対する美術的な編集指示の文章作成であることを明確化。
・施設名、住所、撮影場所を画像から推測・調査する依頼ではないことを明記。
・班の共通プロンプト（campus-prompt-templates.js）は変更していない。
・文字列として返された今回のような拒否応答と、Responses APIのtype: refusalを検出し、画像APIの呼び出しを停止。
・拒否・未完成の指示は編集欄に有効な指示として入れず、拒否メッセージを別に表示する。前回の有効な指示も今回の失敗後には使用しない。
・極端に短い応答も編集指示の作成失敗として停止。
・GPT-4o / GPT Image 2、既存の画像やSupabase、採点機能は変更しない。
・拒否の理由は特定できていない。今回の説明追加で必ず正常回答が得られるとは限らない。

【置き換え方法】
1. 画像生成・保存が終了していることを確認。VS CodeのPowerShellターミナルでCtrl+C。
2. ZIPを展開。CampusExplorerフォルダーの現行2ファイルをバックアップして、同名の次の2ファイルを上書きする。
   campus-image-api.mjs
   set-create.html
   (campus-prompt-templates.jsはそのまま)
3. VS CodeのPowerShellターミナルに次のコマンドを貼り付ける。まだEnterは押さない。
   $env:OPENAI_API_KEY = (Get-Clipboard -Raw).Trim()
4. 先生から受け取ったキーをコピーしてターミナルに戻り、Enterを押す。
5. 同じPowerShellで次のコマンドを実行する。
   try { node .\campus-image-api.mjs } finally { Remove-Item Env:OPENAI_API_KEY -ErrorAction SilentlyContinue; Remove-Variable campusApiSecret,key -ErrorAction SilentlyContinue }
6. http://127.0.0.1:8766/set-list.html を開き、Ctrl+F5で再読み込み。以前の下書きから対象のセットを選択する。
7. 対象枠の「編集指示だけ作る」を押す。正常な具体的な編集指示が出たら確認してから「この指示で生成」。
   拒否されたら画像加工は停止する。無理に繰り返さず、別の適切な写真・テーマと比較するか、エラー内容を確認して相談する。

追加SQLは不要。まずローカルで検証し、正常動作確認前はGitHubに反映しない。
APIキーはGitHubやチャットに貼り付けないこと。

【検証】
模擬APIで、今回の英語の拒否文、構造化拒否、短い出力を画像加工に進めないこと、正常な文章は画像加工へ進めることを確認。
コード構文チェック済み。本番API、Supabase、ブラウザ実機での動作は未確認。
