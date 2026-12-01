# S型 R3 — 静止1体のボクセル造形

開始コミット `1f614666cc4d1bf3cd79d4422c3de1e7e8eaeae7`、ブランチ `exp/s-reference-voxel-sculpt-r3-20261201`。
入力は保存済みの **R2 `idle.u8.gz`**。通常3Dモデル・GLB・Blender・v5.2・v5.3は使用していない。

- [原画・R1・R2・R3の4方向比較](evidence/comparison.png)
- [側面の部位拡大](evidence/detail-side.png) / [斜め45°の部位拡大](evidence/detail-quarter.png)
- [操作できる静止比較](index.html) / [画像と記録の一覧](evidence/review.html)
- [128層原本](assets/voxels/idle.u8.gz) / [原本の仕様と系譜](assets/voxels/index.json)
- [具体的な断面設計と残る差](evidence/section-design.md)

肩甲部の3面を丸みのある断面に改修し、面間の浅い段差を実セルで作成した。胸郭は外側面の深さと斜めの溝、上腕は根元の張り・肘の絞り、骨盤から大腿は外側稜線と膝への移行を修正した。

画像では、R2の肩下側に続く白い帯が分かれ、胸郭の斜めの段差、大腿の外側面が読み取りやすくなった。一方、肩上端の接続、胸の暗い内側面、骨盤の細かな面分割は原画より単純で、肘・膝の稜線も原画と一致していない。原画への完全一致や本番採用を主張する成果物ではない。

## 原本と生成

唯一の最上位基準は `art/s-creature/references/00_s_type_modeling_image_v1.png`。
SHA256 `93befcfdbe8863abd3140ec6b92d9f06ca2dcbf70bb551334eb063831b9831f6`。

原本は `[128,60,283]`、`uint8` パレット番号、C順 `[y,z,x]`。R2のセル配列を複製し、手で設計した断面の間を補間して占有を直接変更する。色変更は新しい外側面と、セルを除去して露出した溝に限定し、部位全体を再着色しない。

断面行は `scripts/s-pixel/reference-v3/anatomy.json` の `[原画y, 左x, 頂点x, 右x, 左深さ, 頂点深さ, 右深さ]`。原本から従来の `v3/volume.py` と `v4.1/surface.py` で128/64層、近景・中景・遠距離用の従来表面LODを生成した。これは既存ピクセル表面の抽出処理であり、新しい通常3Dモデルではない。遠景スプライト・走行原本は生成していない。

## 検証

占有は62,852 → 64,836。R2から追加3,008、除去1,024、再着色2,014セル。これらは変更内容の追跡値であり、品質評価の根拠ではない。

頭部・頭冠・尾・首・背棘と保護領域の周辺空セル、足先を含む下20層は、色も占有もR2と完全一致。実セルから4足の接地を確認した。主連結成分64,832セル。尾に元から存在する2・1・1セルの小成分は同位置で保持し、新たな分離を生じていない。

R1・R2・旧資産・既存描画・リグ・レースコードは変更していない。比較撮影には同じシェーダー、640×400の固定描画サイズ、倍率1、同じ視点を使い、再撮影の画像ハッシュ一致を検証する。原画は各方向とも一律400/586倍で併記した。斜めの手描き図と投影の差は残る。全身上面は構造確認のみで、原画の尾の部分図を全身上面の正解には使わない。

詳細は [verification.json](evidence/verification.json)、[cell-diff.json](evidence/cell-diff.json)、[全変更セルの形式](evidence/cell-change-format.json)、[全128層の記録](evidence/layer-changes.json)、[撮影条件](evidence/capture-settings.json)。保護部位の原本が一致していても、従来表面LODの全体簡略化に伴う描画ピクセルの微差はありうる。

## 再現手順

リポジトリルートで実行する。PythonはNumPy/SciPy/Pillow、Nodeは既存依存関係、撮影はPlaywrightとChromiumを使用。

```sh
python scripts/s-pixel/reference-v3/sculpt.py
python scripts/s-pixel/v3/volume.py stacks --assets public/s-pixel-lab/reference-v3/assets
python scripts/s-pixel/v4.1/surface.py --source public/s-pixel-lab/reference-v3/assets/voxels --dest public/s-pixel-lab/reference-v3/assets/runtime
node node_modules/vite/bin/vite.js --host 0.0.0.0 --port 3000
```

別のターミナルで:

```sh
node scripts/s-pixel/reference-v3/capture.mjs
python scripts/s-pixel/reference-v3/report.py
python scripts/s-pixel/reference-v3/records.py
R3_CAPTURE_OUT=/tmp/s-r3-repeat node scripts/s-pixel/reference-v3/capture.mjs
python scripts/s-pixel/reference-v3/verify.py /tmp/s-r3-repeat
node scripts/s-pixel/reference-v3/review-check.mjs
```

比較ページのパスは `/evowild-test/s-pixel-lab/reference-v3/index.html`。
24姿勢生成・Ridge Oval統合・FPS測定には進まず、静止R3の提出で停止する。
