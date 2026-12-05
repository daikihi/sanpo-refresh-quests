# Sanpo Refresh Quests（さんぽリフレッシュ記録）

散歩やちょっとした外出・プチ家出（5分の外気浴や自販機・公園・カフェへの小さな気分転換）から、おうちの中のほっとするひととき（ぷちリッチなトースト、晩ごはん・晩酌、空気の入れ替えやくつろぎ）まで、日常の「小さなリフレッシュ」「ささやかな幸せ」をワンタップでゆるく記録し、タイムラインや地図で振り返るためのオフライン対応 PWA アプリです。

## 主な特徴

- **2D気分マップ＆ワンタップスタンプ（StampPad）**: 2Dマップでいまの気分を選び、スタンプを押すだけで即記録（おうちの出来事は場所なしでそのまま記録可能）。「プチ家出・おうち」を切り替えられるヒントカードや、自由スタンプからそのままマイリフレッシュとしてローカル保存する機能も備えています。
- **縦型タイムライン（TimelineView）**: 上から下へ1日の彩りを眺められ、外を歩く日も、おうちにいる日（場所なし）も同じタイムラインでメモ追記・編集・削除・スペシャルタグ付与ができます。
- **地図ビュー（MapTabView）**: MapLibre GL JS + OpenFreeMap を使い、現在地へのスタンプや地図タップによるピン配置ができます。
- **振り返り＆カスタマイズ（ReflectionView）**: 1日の気分の軌跡・カテゴリバランス・スペシャル集計、日別日記、定番6パック（プチ家出・外気浴パック／おうち・まったりパック含む）の ON/OFF、マイテンプレート追加、JSON エクスポートに対応。
- **完全ローカル保存 & PWA**: `localStorage` に永続化され、Service Worker によりオフラインでも動作します。

## 開発コマンド

```bash
npm install
npm run dev       # 開発サーバー起動
npm test          # Vitest 単体テスト実行
npm run build     # TypeScript 型チェック & プロダクションビルド
npm run preview   # ビルド結果のプレビュー
```

## ディレクトリ構成

```text
sanpo-refresh-quests/
├── .github/workflows/deploy.yml   # GitHub Pages 自動デプロイ
├── public/                        # PWA マニフェスト・アイコン・Service Worker
├── src/
│   ├── data/templates.json        # 基本汎用テンプレート＋定番6パック＋プチ家出・おうちヒント
│   ├── domain/                    # 型定義・パステルパレット算出・日次集計
│   ├── storage/localStore.ts      # localStorage 永続化・マイグレーション・JSON 出力
│   ├── map/mapView.ts             # MapLibre GL JS + OpenFreeMap コントローラ
│   ├── ui/                        # StampPad / TimelineView / MapTabView / ReflectionView / App
│   ├── main.tsx
│   └── style.css
└── tests/                         # Vitest 単体テスト
```
