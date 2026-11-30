# S型 R2 — 静止1体の局所造形改修

開始コミット：`8cbab01a19a1b9d43649ef1935c905851bd23560`。ブランチ：`exp/s-reference-voxel-sculpt-r2-20261201`。

- [原画・R1・R2の同条件比較](evidence/comparison.png)
- 部位拡大：[側面](evidence/detail-side.png) / [斜め45°](evidence/detail-quarter.png)
- 実セル：[128層の直接描画](evidence/voxel-comparison.png) / [横断面](evidence/sections-transverse.png) / [水平断面](evidence/sections-horizontal.png)
- [どの断面をどう変更したか](evidence/section-design.md) / [セル差分](evidence/cell-diff.json) / [検証記録](evidence/verification.json)
- [静止比較画面](index.html) / [画像一覧](evidence/review.html)
- [修正版128層原本](assets/voxels/idle.u8.gz) / [原本メタデータ](assets/voxels/index.json)

## R1で確認した問題と今回の変更

R1は輪郭を整理した一方、肩の白面が細い帯状に集まり、胸郭の白面とその下の構造が浅く見えた。R1の面生成は既存の外面から最大 `rise × 0.42` だけ持ち上げるため、幅の狭い輪郭では頂部と外縁の奥行き差がさらに小さくなる。上腕・大腿も側面幅に比べ奥行きが薄く、正面・背面で根元と関節の厚みの違いを読み取りにくかった。

R2は保存済みR1の `idle.u8.gz` と部位ラベルを入力にする。全身を再構築せず、胸郭・肩甲部・骨盤と四肢の上部だけを編集する。各白面には外縁と内部の稜線の奥行きを個別に指定し、その間の勾配を128層セルへ直接書き込んだ。白面の根元は中実の胸郭へ埋め込み、面の外縁が芯の内側に隠れて帯状にならないようにした。

上腕から肘、大腿から膝は、既存リグの関節座標をそのまま使い、長さ方向の5つの位置で前後幅と奥行きを変える。関節の突起には根元へ戻る断面を設けた。頭冠・尾・顔・首・背の突起・足先と周囲1セルはR1から保持し、再生成していない。

原本は従来と同じ `[128,60,283]` のインデックス色配列。描画は既存v4.1の表面抽出とピクセルシェーダーをそのまま使う。通常3Dモデル、GLB、Blender、v5.2・v5.3は入力にも表示にも使用しない。

## 見た目の確認と残る差

比較画像では、肩の前面と中央面が胸郭へ続く広がり、独立して張り出す肋骨面、大腿の張りと膝での絞りをR1より読み取りやすくした。横断面には、表面の色だけでなく占有セルの外形が変わった箇所を表示している。

原画との完全一致ではない。肩の前面・中央面の境目は原画の細い青灰色の溝ほど明瞭ではなく、肩の下端もやや角張る。胸郭下部の暗い筋面はまだ大きな面にまとめられている。骨盤・大腿の細い斜めの面分割、肘・膝の微細な稜線も省略が残る。原画の斜め図と固定45度の投影・奥行きの差、今回保持した頭冠・尾のR1由来の差も残っている。

これらは実物画像による確認であり、セル数や検証成功を造形品質の合格理由としていない。今回は静止R2の提出で停止し、採用判断や次工程への移行は行わない。

## 保持・検証

- 唯一の最上位原画：`art/s-creature/references/00_s_type_modeling_image_v1.png`。
- SHA256：`93befcfdbe8863abd3140ec6b92d9f06ca2dcbf70bb551334eb063831b9831f6`。
- R1の55,028占有セルからR2は62,852セル。追加8,745、除去921、共通占有位置の色変更18,253。最終差分は `cell-diff.json` の直下、`operations` は順番に実施した構築処理の差分。
- 頭冠・尾・足先などの保護領域は空セルも含めて一致。接地側の下20層（高さ72.5まで）は色も含めて一致。
- 本体・四肢は1つの連結体。R1に既に存在する尾の微小な独立セル4個（2セル・1セル・1セル）は、保持条件に従い同じ位置に残す。新しい独立セルはない。
- 原本の再生成結果、128層復元、64層占有和、表面の原本ハッシュ、独立に2回撮影した20画像の一致を照合する。
- 旧資産、R1スクリプト、既存描画コード、`src`、レースロジック、mainは変更しない。

## 再現

リポジトリ直下で実行する。`npm run dev` の既存predevは別方式のモデル生成を含むため、この確認はViteを直接起動する。

```sh
python3 scripts/s-pixel/reference-v2/sculpt.py
python3 scripts/s-pixel/v3/volume.py stacks --assets public/s-pixel-lab/reference-v2/assets
python3 scripts/s-pixel/v4.1/surface.py --source public/s-pixel-lab/reference-v2/assets/voxels --dest public/s-pixel-lab/reference-v2/assets/runtime
node node_modules/vite/bin/vite.js --host 0.0.0.0 --port 3000
```

`http://localhost:3000/evowild-test/s-pixel-lab/reference-v2/index.html` で静止R1/R2を表示する。
別端末で画像を生成・照合する。

```sh
node scripts/s-pixel/reference-v2/capture.mjs
python3 scripts/s-pixel/reference-v2/report.py
R2_CAPTURE_OUT=/tmp/evowild-r2-repro node scripts/s-pixel/reference-v2/capture.mjs
python3 scripts/s-pixel/reference-v2/verify.py /tmp/evowild-r2-repro
node scripts/s-pixel/reference-v2/review-check.mjs
```

原画の各図は一律 `400/586` 倍。レンダーは640×400、倍率1、同じカメラ・同じシェーダー。側面拡大の領域は原画座標から投影して指定し、R1/R2とも撮影済み画像を3倍にする。斜め拡大もR1/R2で同じ画像領域・倍率を使用する。比較用画像を描き直したり、部位ごとに伸縮したりしていない。

R2の原本と表面にはidleの1姿勢だけを収録。走行姿勢、遠景スプライト、Ridge Oval統合、FPS測定は今回作成していない。
