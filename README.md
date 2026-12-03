# Sanpo Refresh Quests（さんぽリフレッシュ記録）

散歩やちょっとした外出の中で感じた「小さなリフレッシュ」「ささやかな幸せ」を、ワンタップ＆スライドでゆるく記録し、タイムラインや地図で振り返るためのオフライン対応 PWA アプリです。

## 主な特徴

- **ワンタップ＆スライド幸せ度入力（StampPad）**: スタンプを押すだけで即記録。そのまま左右スライド（またはレベル選択）で幸せ度（1〜5）を調整し、カテゴリごとのパステルカラー＆グラデーションが変化します。
- **縦型タイムライン（TimelineView）**: 上から下へ1日の散歩の彩りを眺められ、イベントのメモ追記・編集・削除・スペシャルタグ付与ができます。
- **地図ビュー（MapTabView）**: MapLibre GL JS + OpenFreeMap を使い、現在地へのスタンプや地図タップによるピン配置ができます。
- **振り返り＆カスタマイズ（ReflectionView）**: 1日のハッピー数・彩りバランス・スペシャル集計、日別日記、定番パック ON/OFF、マイテンプレート追加、JSON エクスポートに対応。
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
│   ├── data/templates.json        # 基本汎用テンプレート＋定番4パック
│   ├── domain/                    # 型定義・パステルパレット算出・日次集計
│   ├── storage/localStore.ts      # localStorage 永続化・マイグレーション・JSON 出力
│   ├── map/mapView.ts             # MapLibre GL JS + OpenFreeMap コントローラ
│   ├── ui/                        # StampPad / TimelineView / MapTabView / ReflectionView / App
│   ├── main.tsx
│   └── style.css
└── tests/                         # Vitest 単体テスト
```
