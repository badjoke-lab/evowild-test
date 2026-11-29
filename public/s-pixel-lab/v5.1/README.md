# S型 v5.1 — 128層原本の面構成・四肢改修

開始HEAD: `fa317d27ee02779bbc8d69b31cf581ddc131322f`。実験ブランチ内の独立候補。製品版のデフォルト表示は変更しない。

- [比較資料・動画](evidence/review.html)
- [操作デモ](index.html)
- [原画＋3版の同条件比較](evidence/comparison.png)
- [24姿勢・4方向の走行動画](evidence/gait-comparison.mp4)
- Ridge Oval: [1体](evidence/ridge-1-comparison.mp4) / [18体混走](evidence/ridge-18-comparison.mp4) / [50体](evidence/ridge-50-comparison.mp4)

## 入力と保存

唯一の造形基準は `art/s-creature/references/00_s_type_modeling_image_v1.png`、SHA256 `93befcfdbe8863abd3140ec6b92d9f06ca2dcbf70bb551334eb063831b9831f6`。

`v5/assets/voxels` の128層占有を出発点に直接セル編集。v3の既存色は、v5で不要に塗られた内部セルの復元にのみ使用し、外面は指定PNGの面境界から再構築した。既存リグから借りるのは座標変換と接地情報だけ。通常3D・GLB・Blender・`s-form` は入力にも新表示にも使用していない。原画の上面は尾の部分図として扱う。

`v3/assets`、`v4.1/assets`、`v5/assets` は開始HEADからバイト不変。v5.1の全原本・断面・派生表示資産はこのディレクトリの `assets` に保存する。`v4.1/surface.py --source ... --dest ...` の既存入力選択機能を使用し、同じ表面抽出・削減・着色シェーダーを維持。

## v5の調査と改修

v5はマスク全域へ `out[mask]=ink[mask]` を適用していた。静止の再着色21,916セルのうち、6近傍の露出面は2,052セル、内部は19,864セル。すべての再着色が直接画面に見えるわけではない。外面の広い白面と内部への不要な上書きを分けて調査した。[監査](evidence/v5-audit.json)

v5.1では次を原本に編集する。

- 肩甲部と胸郭に斜めの隆起・溝、肩甲部と上腕の折れ目。
- 上部の骨盤幅を残し、臀部から大腿を絞って膝へ接続。
- 上腕・前腕・大腿・脛の半径を変え、肘・膝・手首の節を形成。
- 首下面の湾曲、左右に分離した頭冠の曲線と下側の分岐。
- 尾の軸と6組の後方へ流れる分岐。断面を細らせ、先端を分離。
- 露出面だけに指定PNGの色を登録。正面・背面の胸と脚は各方向の原画を使う。細い暗色部の境界では背景を拾わないよう、同じ部位の暗色・青色画素へ対応させる。尾の背側と後向きの面には尾の部分上面図を登録し、左右の青い面を保持する。Cue Bandと足先は維持。

静止は8,836セル追加、6,280セル除去、占有80,470→83,026。再着色31,932の内訳も記録し、数字が少ないことを品質と見なしていない。露出面12,149セル、内部の元色復元17,856セル。残りは新しい形状編集に伴う色の移動など。[全25姿勢の記録](evidence/cell-diff.json)

静止の同条件4方向を目視確認して[確認記録](evidence/static-gate.json)を保存した後、同じ編集を24走行姿勢に展開した。胸郭・上腕の面境界、脚の関節、頭冠と尾の分岐をv5より読みやすくした。原画の手描きの斜め図と固定45度の投影差、正背面に残るセル段差は未解消。原画への完全一致や製品版採用は宣言しない。

## 比較と再生条件

新旧レンダーは640×400、倍率1、同じyaw/tilt、同じAA設定。原画も全方向で一律2/3倍とし、図ごとのフィットによる拡縮をしない。単位を揃えるため側面の足元と高さを基準にした。手描き原画の投影差を画像変形で隠していない。

Ridgeは `?raceTrial=1&pixelStudy=1&pixelRevision=5.1&look=pixel-v5.1` で3版を選択可能。`src/main.js`、順位、速度、接地タイミング、カメラは変更しない。録画では同じ固定30Hzの時刻でゲームを実行し、各フレームの全レース状態・カメラのハッシュ一致を検証する。各動画6秒、前半Race・後半Follow。動画のfpsは性能値ではない。18体の既存Follow対象は#06 A。

v5の操作画面PNGは、別の版へ切り替えた後に元の版名で保存していた。6枚を内容無改変で正しい名前へ入れ替え、新しい撮影は保存直前に選択値・実描画版を検証する。以前の走行動画のラベルは正しく、変更していない。[修正履歴](evidence/capture-label-correction.json)

## 再生成と検証

リポジトリ直下で実行。静止段階を確認してから `all` へ進む。

```sh
python3 scripts/s-pixel/v5.1/sculpt.py idle
python3 scripts/s-pixel/v3/volume.py stacks --assets public/s-pixel-lab/v5.1/assets
python3 scripts/s-pixel/v4.1/surface.py --source public/s-pixel-lab/v5.1/assets/voxels --dest public/s-pixel-lab/v5.1/assets/runtime
# Viteを3000番で起動し静止比較
node scripts/s-pixel/v5.1/capture.mjs
# 静止確認後
python3 scripts/s-pixel/v5.1/sculpt.py all
python3 scripts/s-pixel/v3/volume.py stacks --assets public/s-pixel-lab/v5.1/assets
python3 scripts/s-pixel/v4.1/surface.py --source public/s-pixel-lab/v5.1/assets/voxels --dest public/s-pixel-lab/v5.1/assets/runtime
python3 scripts/s-pixel/v3/directions.py --assets public/s-pixel-lab/v5.1/assets
python3 scripts/s-pixel/v5.1/verify.py
GAIT=1 node scripts/s-pixel/v5.1/capture.mjs
python3 scripts/s-pixel/v5.1/report.py
node scripts/s-pixel/v5.1/ui-check.mjs
node scripts/s-pixel/v5.1/ridge.mjs
node scripts/s-pixel/v5.1/operation.mjs
python3 scripts/s-pixel/v5.1/lod-plate.py
node scripts/s-pixel/v5.1/media-check.mjs
# 変更のない旧版録画を再利用して候補だけ更新する場合
V51_RECAPTURE=v5.1 node scripts/s-pixel/v5.1/ridge.mjs
```

検証は25原本のハッシュ、128層の完全復元、64層の占有和、全姿勢の接地帯不変・主要部位の連結、表面着色の出自、12,000方向サンプル、既存資産不変、PC/モバイル幅での操作、3版のレース状態一致を含む。ブラウザーはChromium SwiftShader。モバイルは画面幅のエミュレーションであり、実端末性能を測ったものではない。
