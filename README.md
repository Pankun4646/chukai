# ゲーム取引の仲介ガイド

[ガイドを開く](https://pankun4646.github.io/chukai/)

取引を始める前に、金額や欲しいものを相手と確かめるためのガイドです。依頼先や各サービスの最新のルールをご確認ください。

- [ホーム](https://pankun4646.github.io/chukai/)では、取引総額を入力するか、目盛りを左右に動かすと基本の仲介費が出ます。キーボードでは矢印キーで移動し、Shiftキーを押しながら矢印キーを押すと1円ずつ変わります。
- [取引の言葉](https://pankun4646.github.io/chukai/#terms)で「複数体」「結構いる」などの例と相手に送る確認文を選べます。
- [仲介費](https://pankun4646.github.io/chukai/#fees)で合意した取引総額を入力すると、通常の仲介費を計算できます。代金は別に入力し、負担方法ごとの支払額と受取額を比較できます。
- [ゲーム別の注意点](https://pankun4646.github.io/chukai/#games)では27作品の確認点と公式の案内をまとめています。略称やひらがなでも検索できます。
- [仲介の頼み方](https://pankun4646.github.io/chukai/#steps)にはグループでの確認文と、食い違いが起きた場合の連絡例があります。[依頼文を作る](https://pankun4646.github.io/chukai/#steps/invite)では、取引するものと2人の予定を入れるとチケットに貼り付ける文ができます。

[ガイドを検索](https://pankun4646.github.io/chukai/#search)から料金、手順、言葉、ゲームをまとめて探せます。パソコンでは入力欄の外で「/」を押しても開けます。

検索した言葉はアドレスバーの「#」より後ろに入り、ブラウザの履歴に残ることがあります。画面上の「リンクをコピー」で共有すると、選んだ項目へのリンクに金額や依頼文、検索語は入りません。金額の内訳を渡す場合は「内訳をコピー」を使います。

このページには決済やメッセージの送信機能はありません。サイトに金額や依頼文は保存しません。

## 更新

GitHub Pages の公開元は `main` の `/docs` です。ビルドや外部ライブラリは不要です。

| 変更する内容 | ファイル |
| --- | --- |
| 表現、例、確認文 | [terms.js](docs/terms.js) |
| ゲーム名、検索語、公式案内 | [games.js](docs/games.js) |
| 計算、料金区分 | [fees.js](docs/fees.js) |
| 取引総額の目盛りとキー操作 | [dial.js](docs/dial.js) |
| 手順、料金の補足、注意点 | [index.html](docs/index.html) |
| 表示、計算結果の文章、共有 | [guide.js](docs/guide.js) |
| 画面の配色と配置 | [style.css](docs/style.css) |
| トップ画像 | [ライト](docs/trade.webp)、[ダーク](docs/trade-dark.webp) |

公開済みのリンクを保つには、項目の `id` はそのままにしてください。料金変更時は説明文、例、テストの期待値、確認日も更新します。

画像やフォント、CSS、JavaScriptを更新するときは、`index.html`、`style.css`、`guide.js` の `?v=` に続く値を同じ新しい版番号に変えてください。以前の訪問時のファイルが残っていても、再読み込みで更新が届きます。

### 画像と書体

トップの画像はこのガイド用に生成したものです。端末の設定に合わせてライト用かダーク用のどちらかを読み込みます。

見出しと本文には [M PLUS 1](https://github.com/google/fonts/tree/main/ofl/mplus1) から使用する文字を抜き出した「Chukai Text」を使っています。収録していない文字は端末の書体で表示されます。フォントの配布条件は [SIL Open Font License 1.1](docs/OFL.txt) をご覧ください。

## ローカルでの確認

リポジトリの直下で実行し、[プレビュー](http://127.0.0.1:8000/)を開きます。

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory docs
```

計算とデータのテストには Node.js 22 以降を使用します。

```sh
node --test tests/guide.test.js
```
