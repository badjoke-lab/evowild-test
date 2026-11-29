# S型・保存ボクセル原本の造形候補 v5

開始HEAD: `422f2c8d60be7aba7ad84716092661f097769a63`
ブランチ: `exp/s-pixel-stacking-zero-20261121`

唯一の造形基準は `art/s-creature/references/00_s_type_modeling_image_v1.png`。SHA256は `93befcfdbe8863abd3140ec6b92d9f06ca2dcbf70bb551334eb063831b9831f6`。上面の部分図は尾の確認に限り、全身上面の教師画像として扱わない。

## 最初に見る成果物

- [原画／旧v4.1／候補v5・同倍率比較](../../../public/s-pixel-lab/v5/evidence/comparison.png)
- [128層の直接比較](../../../public/s-pixel-lab/v5/evidence/voxel-comparison.png)
- [全24走行姿勢・新旧比較映像](../../../public/s-pixel-lab/v5/evidence/gait-comparison.mp4)
- [Ridge Oval 1体](../../../public/s-pixel-lab/v5/evidence/ridge-1-comparison.mp4)、[18体混走](../../../public/s-pixel-lab/v5/evidence/ridge-18-comparison.mp4)、[50体](../../../public/s-pixel-lab/v5/evidence/ridge-50-comparison.mp4)
- [断面・占有セル差分](../../../public/s-pixel-lab/v5/evidence/sections.png)、[セル数と操作別差分](../../../public/s-pixel-lab/v5/evidence/cell-diff.json)
- 操作デモ: `/s-pixel-lab/v5/index.html`（下記サーバーで開く）

## 保存先と入力の境界

`public/s-pixel-lab/v3/assets/voxels/` の保存配列を読み、候補の `public/s-pixel-lab/v5/assets/voxels/` に別保存。形式、128×60×283セル、パレット、ワールド原点、周期0.72秒、24姿勢、接地フラグを継承する。

`sculpt.py` は既存セルへの断面マスク、追加、除去、変位、配色を実行する。既存 `bake.rig` は運動変換だけに使用し、作画の再構成処理 `load_drawings/reconstruct/posed` は呼ばない。旧原本の各展開SHA256と基準PNGを検証してから処理する。GLB、Blender、新しい通常メッシュを形状入力にしない。`public/s-form/` は読み込まず、変更しない。

ピクセル用表面は従来v4.1のセル外皮抽出・簡略化・量子化処理による派生資産。色は改修原本から最近傍の露出セルを参照する。新しいキャラクターメッシュ方式への変更はない。旧v3原本、旧v3描画資産、v4.1資産はすべて保持。

| 修正部位 | セル配置の変更 | 確認 |
|---|---|---|
| 胸郭・肩甲部 | 胸の断面と斜めの肩甲部を拡張し上腕付け根へ接続 | 正面・斜めで白い肩面と胸郭の連続が明確 |
| 白い胴体・肋骨 | 3本の浅い立体的な張りを胴体へ接続 | 側面と斜めで面積・厚みが増加 |
| 骨盤・大腿 | 左右の骨盤面と近位大腿を厚くし暗い大腿基部へ接続 | 24姿勢とも主要占有成分は一体 |
| 首下面・胸 | 胸骨へつながる暗い断面を追加 | 小さい顎とCue Bandは維持 |
| 頭冠・尾 | 既存セルの曲線変位、尾羽の左右方向の広がり | 元の二股と細い先端を維持。変更量は胴体より小さい |
| 四脚の分離 | 後脚下部を外側へ1セル相当移動 | 前後位置・高さ・接地タイミングは維持 |

## 判定

**KEEP：造形比較用の改修候補。製品版への採用は行っていない。**

静止の最初の案は肩が丸くなり過ぎたため、走行へ進む前に修正した。最終候補は旧版より白い肩面、胸郭との接続、骨盤・大腿の厚みが読み取りやすい。基準原画の細かな面分割を完全に再現したという判定ではない。特に頭冠・尾の改善は小さく、128層ピクセル方式に由来する細部の段差は残る。採用評価は比較画像と走行映像に基づき、FPSを品質判定に使用していない。

`stage-1-review.json` は走行へ展開する前の静止確認を記録する。各新旧レンダーは同じ640×400ラスタ、視点、投影範囲、単一サンプルで比較する。原画の切り抜きは方位ごとの照合用で、数値的な3D正解や一致率として扱わない。

Ridge映像は実際のゲームループを30Hz固定時刻で動かした比較記録。左が旧v4.1、右が候補v5。各6秒で前半Race、後半Follow。動画の30fpsはエンコード再生速度で、実機性能の計測値ではない。1体と50体はS編成、18体は既存のS/P/E/A混走。Follow対象はゲーム既定の個体（18体混走では#06 A）を維持する。カメラ、個体位置、走行姿勢を撮影用に上書きしていない。

## 操作

```sh
npm install --ignore-scripts --no-package-lock
node node_modules/vite/bin/vite.js --host 0.0.0.0 --port 3000
```

ブラウザで `http://localhost:3000/evowild-test/s-pixel-lab/v5/index.html`。表示、倍率、四方位、24姿勢、128/64層を選択できる。「距離LOD」で倍率を下げると候補から再生成した遠景スプライトを表示する。

Ridge Ovalはデモ下部の1体／18体混走／50体リンクから開く。`pixelStudy=1` のとき表示選択肢は新旧ピクセルのみ。走行中でも切替できる。通常の実験入口の既定表示は変更していない。

## 再生成

Python: NumPy、SciPy、Pillow、VTK。Node: 既存package.jsonのPlaywrightとVite、v3のmeshoptimizer。Chromiumとffmpegも必要。

```sh
npm ci --prefix scripts/s-pixel/v3 --ignore-scripts
# 静止確認の工程。実行すると候補は一時的に静止1姿勢だけになる。
python3 scripts/s-pixel/v5/sculpt.py idle
python3 scripts/s-pixel/v3/volume.py stacks --assets public/s-pixel-lab/v5/assets
python3 scripts/s-pixel/v4.1/surface.py --source public/s-pixel-lab/v5/assets/voxels --dest public/s-pixel-lab/v5/assets/runtime
# 静止形状を確認した後、全姿勢へ展開。
python3 scripts/s-pixel/v5/sculpt.py all
python3 scripts/s-pixel/v3/volume.py stacks --assets public/s-pixel-lab/v5/assets
python3 scripts/s-pixel/v4.1/surface.py --source public/s-pixel-lab/v5/assets/voxels --dest public/s-pixel-lab/v5/assets/runtime
python3 scripts/s-pixel/v3/directions.py --assets public/s-pixel-lab/v5/assets
python3 scripts/s-pixel/v5/verify.py
```

`surface.py` は `--source/--dest` を追加。候補入力と旧v4.1出力の組合せは拒否する。`directions.py --assets` の既存選択機能を使い、12,000方向・姿勢画像を候補専用の内容アドレス付きフォルダーへ保存する。

撮影はサーバー起動後、他のブラウザ計測と並行しない。

```sh
GAIT=1 node scripts/s-pixel/v5/capture.mjs
python3 scripts/s-pixel/v5/report.py
node scripts/s-pixel/v5/ridge.mjs
node scripts/s-pixel/v5/ui-check.mjs
```

`verify.py` は各姿勢のSHA、128層復元、64層占有保持、足先領域のXY投影、色参照、遠景ページのSHA、元資産と `src/main.js` の不変を検証する。共有Cloud ChromeではWebGL 2が利用できなかったため、共有タブは比較資料とMP4再生用。WebGLの操作・描画検証はSwiftShaderを有効にしたChromiumで実施し、モバイルは画面幅のエミュレーション。実モバイルGPUの評価ではない。

`ridge-validation.json` は新旧各180フレームのレース状態とカメラのハッシュ一致、走行中のLOD、停止中の表示切替、GLB読込ゼロを記録する。テスト用固定時刻はPlaywrightにだけ存在する。
