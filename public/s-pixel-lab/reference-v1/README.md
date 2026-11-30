# S型 原画断面設計 R1

開始コミット：`dafa646538c76dc3deae9f034fbd74d07af2aabf`。
作業ブランチ：`exp/s-reference-voxel-sculpt-20261130`。

- [原画・v4.1・v5・v5.1・R1の比較](evidence/comparison.png)
- [操作デモ](index.html) / [操作動画](evidence/operation-demo.mp4)
- [24姿勢・4方向の比較動画](evidence/gait-comparison.mp4)
- Ridge Oval：[1体](evidence/ridge-1-comparison.mp4) / [18体混走](evidence/ridge-18-comparison.mp4) / [50体](evidence/ridge-50-comparison.mp4)
- [実走動画から抽出したRace／Follow比較](evidence/ridge-overview.png)
- [画像・動画一覧](evidence/review.html)

デモの起動はリポジトリ直下で `node node_modules/vite/bin/vite.js --host 0.0.0.0 --port 3000`。
`http://localhost:3000/evowild-test/s-pixel-lab/reference-v1/index.html` を開く。既存の `predev` は別方式のモデル生成を含むため、この確認では直接Viteを起動する。

## 原本と形状設計

入力はCodex版v5.1の保存済み128層原本だけ。v5.2・v5.3、通常3D、GLB、Blenderモデルは使用していない。
唯一の形状基準は `art/s-creature/references/00_s_type_modeling_image_v1.png`。
SHA256：`93befcfdbe8863abd3140ec6b92d9f06ca2dcbf70bb551334eb063831b9831f6`。

今回は色の再投影や一括平滑化ではなく、身体の断面を設計し直した。v5.1原本を読み込み、顔・Cue Band・四脚の接地する足先の実セルを保持した上で、胸郭、肩甲部、腰、骨盤、大腿、四肢、頭冠、尾の編集領域へ新しい断面を直接書き込む。生成される原本は従来と同じ `[128,60,283]` のインデックス色配列である。

[anatomy.json](../../../scripts/s-pixel/reference-v1/anatomy.json) に、原画の輪郭上で定めた上下端、奥行き、白面の輪郭、頭冠・尾の曲線を保存。[原画上の設計線](evidence/reference-design-annotations.png) で対応位置を確認できる。これは比較用注釈であり、新しい基準原画ではない。

- 肩甲部：前側の扇状面、中央の斜めの面、胸郭側の面を別の断面として設計。白面の端を胸郭へ埋め込み、外側へ張り出す斜面を実セルで形成。
- 胸郭・腰：胸の深さと腹側の肋骨面を作り、腰で絞って骨盤へつなぐ。白い面を同じ大きさの楕円体として並べない。
- 骨盤・大腿：腸骨側の張りと大腿外側の扇状面を分離し、膝へ向かって断面を絞る。
- 四脚：上部、関節、細い軸、手首／足首の半径を別々に定義。既存リグの関節位置・足先の接地位置を保ち、単純な円柱状の軸にしない。接地帯の下6層は色も含めて不変。より上の足首輪郭には変更がある。
- 頭冠：側面の曲線と正面の左右の開きを別に設計し、先端を内側へ戻す。青い下側の分岐を主輪郭から分ける。
- 尾：曲がった軸へ6組の細る枝を重ねる。急な先端部分は軸に直交する断面として扱い、水平サンプルの欠落で輪郭が切れないようにした。

色は原画に沿った面の役割に割り当てた既存パレット。面の境界は実際の張り出し・絞り・段差と対応させている。セル数、FPS、テスト結果を造形の合格理由にはしていない。

静止原本ではv5.1に対し3,726セル追加、31,724セル除去、共通の占有位置で36,256セルの色が変わった。色変更は少量の巻き戻しではなく、断面の置換に伴う面境界の再構成を含む。[セル変更記録](evidence/cell-diff.json) の各姿勢の直下の値が最終差分で、`operations` は保持領域以外を空にした後の部位ごとの構築過程である。後者の追加数を最終差分として合計しない。

## 比較と確認

[静止確認記録](evidence/static-gate.json) を保存してから24姿勢へ展開。静止原本のハッシュと最終のidle原本を照合する。

比較は全版640×400、倍率1、同じyaw/tilt、同じピクセルシェーダー・表面LOD条件。基準PNGは全方向を一律2/3倍とし、個別の拡縮・変形で合わせていない。原画の斜め図は固定45度の投影より奥行きが短く描かれており、その差は残る。原画の上面は尾の部分図として扱い、全身の上面の正解にはしていない。

静止比較ではv5.1の丸い塊に対し、肩の面の重なり、胸から腰への絞り、大腿と関節の違い、頭冠・尾の連続した輪郭を確認した。128層で表せない原画の細線や微細な面の境界は残る。製品版への採用や完全一致を宣言するものではない。

Ridge動画は出発点v5.1とR1の同時刻比較。1体、18体混走、50体を各6秒記録し、前半Race・後半Follow。レース状態・順位・速度・位置・カメラのハッシュを各フレームで比較する。固定30Hzは動画の再生条件で、性能測定ではない。18体のFollow対象は既存の#06 Aを保持。

`?raceTrial=1&pixelStudy=1&pixelRevision=reference-v1&look=pixel-reference-v1` でv4.1・v5・v5.1・R1を切替可能。`src/main.js`、レースロジック、カメラ、旧資産、mainブランチは変更していない。描画版の切替は既存の試験用アダプターだけに追加。

## 再生成

```sh
python3 scripts/s-pixel/reference-v1/sculpt.py idle
python3 scripts/s-pixel/v3/volume.py stacks --assets public/s-pixel-lab/reference-v1/assets
python3 scripts/s-pixel/v4.1/surface.py --source public/s-pixel-lab/reference-v1/assets/voxels --dest public/s-pixel-lab/reference-v1/assets/runtime
# 3000番でViteを起動して静止確認
node scripts/s-pixel/reference-v1/capture.mjs
python3 scripts/s-pixel/reference-v1/report.py
# 静止造形の確認後
python3 scripts/s-pixel/reference-v1/sculpt.py all
python3 scripts/s-pixel/v3/volume.py stacks --assets public/s-pixel-lab/reference-v1/assets
python3 scripts/s-pixel/v4.1/surface.py --source public/s-pixel-lab/reference-v1/assets/voxels --dest public/s-pixel-lab/reference-v1/assets/runtime
python3 scripts/s-pixel/v3/directions.py --assets public/s-pixel-lab/reference-v1/assets
GAIT=1 node scripts/s-pixel/reference-v1/capture.mjs
python3 scripts/s-pixel/reference-v1/report.py
python3 scripts/s-pixel/reference-v1/verify.py
node scripts/s-pixel/reference-v1/ridge.mjs
python3 scripts/s-pixel/reference-v1/ridge-plate.py
node scripts/s-pixel/reference-v1/ui-check.mjs
node scripts/s-pixel/reference-v1/operation.mjs
python3 scripts/s-pixel/reference-v1/lod-plate.py
node scripts/s-pixel/reference-v1/media-check.mjs
```

128層の完全復元、64層の占有和、全25原本の連結・接地、原本から派生資産へのハッシュ、12,000方向サンプル、旧版の不変性を検証する。これらは破損や取り違えを防ぐ検証であり、見た目の合否とは別に扱う。
