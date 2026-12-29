# ぱんの仲介ガイド

[ガイドを開く](https://pankun4646.github.io/chukai/)

取引条件の認識をそろえるための個人用ガイドです。依頼先や各サービスの最新のルールをご確認ください。

- [条件の書き方](https://pankun4646.github.io/chukai/#terms)で「複数体」「結構いる」などの例と相手に送る確認文を選べます。
- [仲介費](https://pankun4646.github.io/chukai/#fees)で合意した取引総額を入力すると、通常の仲介費を計算できます。代金は別に入力し、負担方法ごとの支払額と受取額を比較できます。
- [ゲーム別](https://pankun4646.github.io/chukai/#games)では作品名や略称を検索できます。
- [依頼の流れ](https://pankun4646.github.io/chukai/#steps)にはグループでの確認文と、食い違いが起きた場合の連絡例があります。

画面上部の「リンクをコピー」で選択中の項目を共有できます。ゲームの検索語はURLの末尾に含まれます。計算に使った金額は含まれません。ページには決済、メッセージの送信、入力内容を保存する機能はありません。

## 更新

GitHub Pages の公開元は `main` の `/docs` です。ビルドや外部ライブラリは不要です。

| 変更する内容 | ファイル |
| --- | --- |
| 表現、例、確認文 | [terms.js](docs/terms.js) |
| ゲーム名、検索語、公式案内 | [games.js](docs/games.js) |
| 計算、料金区分 | [fees.js](docs/fees.js) |
| 手順、料金の補足、注意点 | [index.html](docs/index.html) |
| 表示、計算結果の文章、共有 | [guide.js](docs/guide.js) |
| 画面の配色と配置 | [style.css](docs/style.css) |

公開済みのリンクを保つには、項目の `id` はそのままにしてください。料金変更時は説明文、例、テストの期待値、確認日も更新します。

CSSやJavaScriptを更新するときは、`index.html` と `guide.js` の `?v=` に続く値を同じ新しい版番号に変えてください。以前の訪問時のファイルが残っていても、再読み込みで更新が届きます。

## ローカルでの確認

リポジトリの直下で実行し、[プレビュー](http://127.0.0.1:8000/)を開きます。

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory docs
```

計算とデータのテストには Node.js 22 以降を使用します。

```sh
node --test tests/guide.test.js
```
