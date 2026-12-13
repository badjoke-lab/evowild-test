# S型 R4 走行実験　骨長を固定した24姿勢

[前回R4との4方向比較動画](evidence/r4-vs-ik.mp4) · [半速](evidence/r4-vs-ik-slow.mp4) · [R1との4方向比較動画](evidence/r1-vs-ik.mp4) · [同期操作画面](index.html) · [検証資料](evidence/index.html)

![姿勢08の4方向比較。左が前回のR4、右が修正候補](evidence/comparison.png)

前回の [0a25ba5](https://github.com/badjoke-lab/evowild-test/commit/0a25ba548c400b9834ffbd2ee47f1868847f5c0c) を起点に、同じ実験ブランチで走行姿勢だけを再検討した。静止R4と前回の24姿勢は比較用にそのまま残した。新しい成果物は `reference-v4-gait-ik` 内に限定した。製品採用は未判定。レースへの統合は行っていない。

## 見た目で確認できる変化

- [姿勢08の奥側後脚](evidence/pose-08-side.png)と[12の手前側後脚](evidence/pose-12-side.png)では、膝下が長い直線になっていた箇所に曲がりが戻った。08の側面では左右の前脚と後脚がそれぞれ重なるため、斜め45°の映像も併せて確認してほしい。
- [08の肩・胸・骨盤](evidence/pose-08-quarter.png)では、腰の白い上端が背中から跳ね上がる段差が小さくなった。肩甲部の丸みと胸の暗い凹面は残る。白い肩から上腕にかけて急に細くなる部分は原画より硬い。
- [00の前脚](evidence/pose-00-quarter.png)と[18の後脚](evidence/pose-18-quarter.png)では折り返しが緩くなった。膝下の角ばりはまだ目立つ。[17〜19の拡大](evidence/foreleg-17-19.png)では手前側の肘が17→18で28.17°動き、両脚が側面でほぼ重なる。24姿勢の間を補間していないため、角度変化はそのまま見える。
- [06の奥側後足](evidence/pose-06-side.png)は非接地指定で最下層に28セルが残っていた。修正後は最下層から2層離れた。足裏重心の進行補償後の移動は最大2.25原画単位あり、足滑りが完全に消えたとは判定しない。
- 足首の向きと足先の持ち上げ量を変えたため、脚を引き戻す高さと、伸び切ったように見える時間が前回より小さい。全身の勢いと脚の読みやすさには引き続き目視判断が必要。

[側面](evidence/cycle-side.png) · [正面](evidence/cycle-front.png) · [背面](evidence/cycle-rear.png) · [斜め45°](evidence/cycle-quarter.png) の各一覧では、左が前回R4、右が修正候補。

## 原本と変更範囲

最上位基準は [00_s_type_modeling_image_v1.png](../../../art/s-creature/references/00_s_type_modeling_image_v1.png)。
SHA256 は `93befcfdbe8863abd3140ec6b92d9f06ca2dcbf70bb551334eb063831b9831f6`。

- [128層原本](assets/voxels/) はパレット番号の uint8 配列。C順で y、z、x の順に 128 × 60 × 283 セル。 [索引](assets/voxels/index.json) には各原本の展開後SHA256、前回の姿勢SHA256、入力スクリプトと断面定義のSHA256を収録した。
- [実装](../../../scripts/s-pixel/reference-v4-gait-ik/) は `bake.py` の既存関節、姿勢番号、体幹、接地指定、足先の水平位置、周期0.72秒、歩幅558を受け取る。動きの変更はこの独立候補の生成処理だけに適用する。
- R1の各姿勢と前回保存した部位ラベルを読み、元の脚と足を除いてから、姿勢ごとの関節座標で下腿を再構成する。四足の足先はR1の静止原本から足別に抽出し、足首座標で逆変換してサンプリングする。R2、R3、R4の断面を順に再評価する。静止R4は比較用のidleだけに使用し、元ファイルとバイト一致を検査する。
- [128層](assets/stack-128/) と [64層](assets/stack-64/) の断面、[既存ピクセル表面のLOD](assets/runtime/) を生成した。通常3Dモデル、GLB、Blenderは使用していない。

## 走行変形の設計

前回は上腕と大腿の方向を先に決め、残りの2本で足首に届かないときに末端の骨が伸びていた。今回は足首から付け根までの距離に合わせて、3本の骨全体で曲げ方を解く。各骨の静止長を維持し、隣り合う関節の曲げ方向を逆に固定する。2つの曲げ角の比を前脚では遊脚の進みに合わせて変え、後脚では0.98とした。曲げ角を二分探索で求めてから、付け根から足首へ向くように全体を回転させる。

接地時は足裏を水平に保ち、遊脚時は元の水平軌道をたどりながら足首を回転させる。持ち上げ量は足裏の最下点と過度な折り返しを避ける距離から定めた。最大到達距離までの余裕が5原画単位を下回るときだけ、付け根を足首側へわずかに滑らせる。これらは今回の検討値で、原画から走行時の角度や高さを直接読み取った値ではない。

骨盤は外側全体を大腿と一緒に回さず、胴体座標の y=224 までは胴体に、y=296 以降は大腿に追従する座標を使う。間の断面を滑らかに移行させる。胸内側の溝と外側の面には既存R4の断面を用いた。頭・首・背棘・頭冠・尾のR1ラベルに属する全セルは、24姿勢でR1と一致する。

## 検証結果

| 測定項目 | 前回のR4 | 修正候補 |
|---|---:|---:|
| 静止長に対する最大骨長比 | 2.039 | 1.000 |
| 連続する骨の方向差の最大絶対値 | 174.46° | 121.93° |
| 接地指定と実際の最下層の不一致 | 9 / 96 | 0 / 96 |
| 接地セル重心の進行補償後の最大移動 | 6.93 | 2.25 |
| 胴体基準で見た骨盤外側上端の上下幅 | 29.93 | 3.00 |

距離の単位は原画座標。骨盤は胴体座標で x=460〜565 未満、左右の深さの絶対値19.5以上の範囲で最上端の占有セル中心を計測した。角度は隣り合う骨の方向差で、解剖学上の関節角とは定義が異なる。

接地28件と非接地68件を全件検査した。前回不一致だった姿勢は01、06、09、10、11、15、16、19、22。接地指定が連続する区間では、1姿勢当たりの進行量23.25を差し引いた足先基準点の残差は最大約5.7×10⁻¹⁴。接地セル重心は格子上の移動を含む。

26近傍で検査し、全足先が主成分に属すること、前回になかった分離成分がないことを確認した。以前からある最大18セルの小成分は保持している。骨格の接続、足先の占有、128層完全一致、64層の占有和、描画用表面の入力SHAを検証した。

- [姿勢別の関節・接地・連結性](evidence/validation.json) · [操作ごとのセル差分](evidence/cell-diff.json)
- [撮影記録](evidence/capture.json) · [動画の検査記録](evidence/movies.json) · [画面操作の検査記録](evidence/ui.json)
- [PC幅の表示](evidence/demo.png) · [モバイル幅の表示](evidence/mobile.png)

## 再現手順

リポジトリルートで実行する。Python 3、NumPy、SciPy、Pillow、既存のNode依存関係、Playwright、Chromium、FFmpeg、Noto Sans CJKが必要。使用するポートは3000。

```sh
python scripts/s-pixel/reference-v4-gait-ik/build.py
python scripts/s-pixel/v3/volume.py stacks --assets public/s-pixel-lab/reference-v4-gait-ik/assets
python scripts/s-pixel/v4.1/surface.py --source public/s-pixel-lab/reference-v4-gait-ik/assets/voxels --dest public/s-pixel-lab/reference-v4-gait-ik/assets/runtime
python scripts/s-pixel/reference-v4-gait-ik/verify.py
node node_modules/vite/bin/vite.js --host 0.0.0.0 --port 3000 --strictPort
```

別のターミナルで撮影と検査を行う。

```sh
node scripts/s-pixel/reference-v4-gait-ik/capture.mjs
python scripts/s-pixel/reference-v4-gait-ik/evidence.py
node scripts/s-pixel/reference-v4-gait-ik/check.mjs
```

操作画面は `/evowild-test/s-pixel-lab/reference-v4-gait-ik/index.html`。末尾に `?pose=17` などを付けると指定姿勢で開く。比較資料は `/evowild-test/s-pixel-lab/reference-v4-gait-ik/evidence/index.html`。

既存のピクセル表面を各640×400、倍率1で撮影した。yaw / tilt は側面0° / 0°、正面−90° / 0°、背面90° / 0°、斜め−45° / 13°。各版で実際に描画された姿勢番号と原本索引SHAを照合した。R1と前回R4の192枚は既存の撮影画像とSHA256が一致した。動画は余白を切り、同じ縮尺で並べ、24姿勢を補間せず10周収録した。通常版は7.2秒、半速版は14.4秒。PC幅とモバイル幅の確認はChromium上で行った。実機やレース内の走行評価は含まない。
