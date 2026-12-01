# S型 R4 — 静止1体の造形修正

開始コミット `f6bd24d2b62604cc220437026203209c7344378a`。作業ブランチ `exp/s-reference-voxel-sculpt-r4-20261201`。
入力は **R3の保存済み128層 `idle.u8.gz`**。旧資産・R1/R2/R3・main・レースロジックは変更しない。通常3Dモデル、GLB、Blender、v5.2/v5.3実験は使用していない。

- [原画・R1・R2・R3・R4の4方向比較](evidence/comparison.png)
- [側面の部位拡大](evidence/detail-side.png) / [斜め45°の部位拡大](evidence/detail-quarter.png)
- [静止比較の操作画面](index.html) / [画像一覧](evidence/review.html)
- [128層ボクセル原本](assets/voxels/idle.u8.gz) / [原本の仕様・SHA256・系譜](assets/voxels/index.json)
- [具体的な断面設計と残る差](evidence/section-design.md)

肩上端は、前・中央・後方の面が胸郭へつながる断面に再構成した。胸内側は、斜めに落ち込んで下側へ戻る面と、その横の張りを別の深さで作った。骨盤外側と大腿付け根には頂点の異なる面を設けた。R3の前脚上腕〜肘と、膝へ向かう絞りはセル単位で保持している。

同条件画像では、R3の肩上端の急な切れ目が減り、胸内側の斜めの凹凸と骨盤・大腿付け根の切り替わりを確認できる。原画の薄い面の縁、胸の細かい筋面、骨盤の小面はまだ単純である。原画への完全一致や本番採用を主張する成果物ではない。

## 原本・描画方式

唯一の最上位基準は `art/s-creature/references/00_s_type_modeling_image_v1.png`。
SHA256 `93befcfdbe8863abd3140ec6b92d9f06ca2dcbf70bb551334eb063831b9831f6`。

原本は `[128,60,283]`、uint8パレット番号、C順 `[y,z,x]`。手で指定した各断面の左右境界・頂点・深さを `scripts/s-pixel/reference-v4/anatomy.json` で編集できる。R3の配列を複製して指定した領域の占有セルを直接変更する。胴体全体の再生成・平滑化・再着色はしていない。

128/64層断面と従来の表面LODは、変更していない `v3/volume.py` と `v4.1/surface.py` から生成する。既存ピクセル表面抽出・描画を維持し、新たな通常3Dモデルは導入しない。走行原本・遠景スプライトは生成していない。

## 検証と記録

占有64,836 → 65,058。最終差分は追加1,422、除去1,200、再着色1,748セル。変更4,370セルを全件記録した。この数値は追跡用であり、造形品質の合格理由ではない。

頭部・頭冠・首・背棘・尾・足先とR3の保護空間は、色と占有が完全一致。さらにR3の前脚編集領域と原画y315以降を保護し、肘・膝以下の形状を保持した。4足の実占有が最下層に接地する。主成分65,054セルは連結し、尾の既存小成分2・1・1セルは同じ位置で保持。新たな分離はない。

比較は既存シェーダー、640×400固定、倍率1。側面0°/0°、正面−90°/0°、背面90°/0°、斜め−45°/13°（yaw/tilt）。原画は全方向一律400/586倍で併記し、手描きの斜め図との投影差は明記する。上面は構造確認だけに使い、原画の尾の部分図を全身上面の正解にしない。

40枚の固定画像の再撮影一致を検証する。R1/R2/R3の30枚はR3提出時の画像ハッシュとも一致する。ファイル名と実際にロードした資産URL・原本SHAを記録して照合する。原本の保護部位が一致していても、R4の表面LODの全体簡略化に伴う描画ピクセルの微差はありうる。

- [検証結果](evidence/verification.json) / [操作画面の確認](evidence/review-check.json)
- [セル変更集計](evidence/cell-diff.json) / [全変更セル形式](evidence/cell-change-format.json) / [全変更セル](evidence/cell-changes.u32.gz)
- [全128層の変更記録](evidence/layer-changes.json) / [比較断面のセル位置](evidence/section-changes.json)
- [色に依存しない深さ比較](evidence/surface-sections.png) / [実測値](evidence/surface-sections.json)
- [撮影条件と画像ハッシュ](evidence/capture-settings.json)

## 再現手順

リポジトリルートから実行する。PythonはNumPy/SciPy/Pillow、Nodeは既存依存関係、撮影はPlaywrightとChromium。

```sh
python scripts/s-pixel/reference-v4/sculpt.py
python scripts/s-pixel/v3/volume.py stacks --assets public/s-pixel-lab/reference-v4/assets
python scripts/s-pixel/v4.1/surface.py --source public/s-pixel-lab/reference-v4/assets/voxels --dest public/s-pixel-lab/reference-v4/assets/runtime
node node_modules/vite/bin/vite.js --host 0.0.0.0 --port 3000
```

別のターミナルで:

```sh
node scripts/s-pixel/reference-v4/capture.mjs
python scripts/s-pixel/reference-v4/report.py
python scripts/s-pixel/reference-v4/records.py
R4_CAPTURE_OUT=/tmp/s-r4-repeat node scripts/s-pixel/reference-v4/capture.mjs
python scripts/s-pixel/reference-v4/verify.py /tmp/s-r4-repeat
node scripts/s-pixel/reference-v4/review-check.mjs
```

操作画面は `/evowild-test/s-pixel-lab/reference-v4/index.html`。今回の成果物は静止1体のみ。24姿勢生成・Ridge Oval統合・FPS測定には進まず、静止R4の提出で停止する。
