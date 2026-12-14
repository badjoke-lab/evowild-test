# Ridge Oval 実走検証　S型 R4 IK1 / IK2

**判定は保留。** IK2では肘の伸びが穏やかになった。等倍のRaceでは差が小さく、Followで接近する途中にIK2の後脚が切れて見える。特にゲーム時刻6.200秒と6.233秒ではIK1より悪化する。18体試験への移行条件を満たさない。S型1体で終了。製品採用、静止造形の再制作、描画設定の変更はいずれも行っていない。

[同期動画](evidence/race-follow.mp4) ・ [前脚の拡大動画](evidence/foreleg.mp4) ・ [開始直後の接近動画](evidence/lod-approach.mp4) ・ [比較ページ](index.html) ・ [180コマの表](evidence/frames.csv)

![Followで接近するときの後脚。上段がIK1、下段がIK2](evidence/foot-break.png)

## 実画面での判定

| ゲーム秒 | 本編フレーム・姿勢 | 視点 | 観察結果 |
|---|---|---|---|
| 0.200 | F-85・00 | Race | 遠景の仰角バンク1→2の読込待ち。両版で sprite → mid → sprite と変わり、脚と尾が一時的に細くなる。IK2の走者画素数は798→708→900。投影幅の二乗で割っても0.171→0.143→0.172。 |
| 3.267 | F007・16 | Race | 両版の mid で、振り出した後足が浮いて離れて見える。 |
| 3.467 / 5.267 | F013 / F067・18 | Race | 前後の脚が交差する。F067ではIK2の脚先側159画素が胴側から離れる。近景表面の別撮りではつながる。 |
| 6.067 / 6.433 | F091・07 / F102・13 | Follow | 接近に伴い mid → race → fine。肩から上腕の付け根が抜ける様子は見られない。下記の切れは切替の瞬間以外にも発生。 |
| **6.200 / 6.233** | **F095 / F096・09** | **Follow** | **奥側後脚の遊脚中、IK2で足首の上が途切れる。** 独立した171 / 186画素の部分と胴側との最短画素中心間距離はともに11 px。IK1では同じ大きな欠落が出ない。 |
| 6.267 / 6.300 | F097 / F098・10 | Follow | 両版で同じ後脚に細い切れ目がある。F098の分離部分はIK1が217画素、IK2が245画素。最短画素中心間距離はともに2 px。 |
| 7.467 | F133・05 | Follow | 奥側後脚の足裏と表示中の緑地に投影位置の差がある。下の地面検証を参照。 |
| 8.100〜8.367 | F152〜160・16〜20 | Follow | 肩・胸から上腕へ白い面が続く。後方からは肘が後脚や胴に隠れる。8.167→8.233秒の斜め45度の別撮りで前脚が急に伸びる動きの軽減が分かる。 |

**切れ目の切り分け**　[本編と近景表面の左右比較](evidence/detail.png)では、17時刻×2版で実カメラを固定した別実験から4例を抜粋した。各時刻で本編の再描画がPNG単位で一致した。既存の表面で視点による描画インデックスの絞り込みを外しても全34枚が本編と同じ。表面だけ既存の fine に変えるとF095のIK2で後脚がつながる。後脚の関節座標はIK1と同一、24姿勢の骨長比は全て1.000。低い詳細度の表面で細い脛が画面を覆い切れない点が問題。後脚の過伸長は認められなかった。静止形状を変える根拠は得られていない。

画素数はコース描画直後とピクセル走者の描画直後でRGBが変わった領域の8近傍連結成分。最短距離は背景の隙間の幅とは異なる。小片には頭冠や尾も含むため、部位は原画面と突き合わせて判断した。[診断のPNGハッシュ](evidence/detail-test.json) と [計測結果](evidence/summary.json) を参照。

### 前脚と周期

- [Race](evidence/race-steps.png) と [Follow](evidence/front-steps.png) ではカメラ・速度をそのまま使用。前脚の動きは [正面](evidence/angle-0.png)・[斜め45度](evidence/angle-45.png)・[側面](evidence/angle-90.png) でも検証した。補助3方向は同じ走行時刻を再現し、ゲームカメラを複製して別撮り。元の状態は撮影前後で不変、両版の視点行列も一致する。姿勢18の側面の重なりは正面と斜めで分離する。
- 手前の肘角変化17→18は [既存リグの検証記録](../reference-v4-gait-ik2/evidence/validation.json) で28.17°→16.45°。画面では斜め方向で違いが分かりやすい。通常視点だけでは優位を断定できない。
- [周期23→00](evidence/wrap.png) はF029、078、123、166（4.000、5.633、7.133、8.567秒）。一周ごとに胴や尾が跳び戻る現象は見られない。姿勢と歩幅は移動距離から決まり、同じ姿勢の中でも接地補正量は変化する。

### 足滑りと地面

[接地前後の5コマ](evidence/slip.png) ・ [足裏の原画面と投影位置](evidence/contact.png) ・ [各足の記録](evidence/contact.json)

| 本編の連続接地時の最大値 | IK1 | IK2 |
|---|---:|---:|
| 現カメラへ再投影した接地セル重心の移動 | 0.621 px | 0.525 px |
| つま先基準点の移動を差し引いた重心の変動 | 0.580 px | 0.143 px |
| 各接地列端の原画座標の変動 | 2.25 | 2.25 |
| 各接地列端の変動の投影量 | 0.600 px | 0.628 px |

各版203件の足×時刻を検査。最下層セルを足別に取り出し、実描画に用いた表面の足別の最低頂点と接地指定を照合した。シェーダーと同じ歩幅558÷24、姿勢内の進行率、向き、走者位置、実カメラ行列を使用。連続接地の前後を後のカメラに投影し、コーナーによる旋回は残した。接地列ごとの揺れはつま先に対する端の相対変化を同じ向き・同じ時刻で投影したもの。IK2の最大はF137（7.600秒、姿勢08、手前後脚）。拡大すると足先の画素は揺れるが、等倍で持続的に滑る様子は判別できなかった。水色の輪は走者に追従するため地面の固定点には使えない。

[実シーンの路面](evidence/road.json) は上から見ると裏面になる三角形で表側だけ描画する設定。画面に見える緑地はY=−0.030、路面設定はY=0.030、足裏基準はY=0.034。測った接地重心は全て路面範囲内。F133のIK2で足裏と設定路面の投影差は0.31 px、緑地とは4.92 px。これは同じ水平位置の高さの差であり、実画面に4.92 pxの空白を測った値ではない。両版共通のずれがあり、表示された地面との完全な一致は確認できない。重なった足を画像だけで識別できないため、近傍の走者画素は表示範囲の確認に限って使用した。

## 動画と資産の対応

基点 `5d2d2ab297d26ababc84fd6785c188d66376e64c`。既存の試験アダプター `src/race-trial.js` と `public/race-integration/actors.js` にS型1体用の選択肢を追加した。通常起動、レース本体、カメラ制御、原本、静止R4は維持した。

- 左のIK1は [reference-v4-gait-ik](../reference-v4-gait-ik/assets/voxels/index.json)、右のIK2は [reference-v4-gait-ik2](../reference-v4-gait-ik2/assets/voxels/index.json)。各128層原本と断面を復号して全バイトを照合し、既存の表面データの元ハッシュとも照合した。最上位原画 `art/s-creature/references/00_s_type_modeling_image_v1.png` のSHA256は `93befcfdbe8863abd3140ec6b92d9f06ca2dcbf70bb551334eb063831b9831f6`。
- 表面と色は各版の既存 `assets/runtime`。不足していた遠景の色・深度のみ各版の128層から従来の生成処理で別保存した。各48方向×10仰角×25姿勢で12,000枚分。実走で取得した仰角は10°と20°。本編は mid 91、race 11、fine 78コマ。開始区間は mid 60、sprite 22、transition 8コマ。[LOD切替](evidence/lod.png) ・ [開始直後](evidence/lod-start.png)
- [game.json](evidence/game.json) の `versions[].assets` に実際に取得した各10資産のHTTP状態、ディスクと応答のSHA256を保存。gzipは展開済み応答にも対応。WebGLエラー、コンテキスト消失、アトラス読込失敗、ページエラーは0件。既存ゲームは非表示のMorph Lab用に `evowild-s.mtl` と `evowild-s.obj` を自動取得する。両版とも元の走者は全コマで非表示、比較の走者はピクセル描画のみ。GLBとs-formへのリクエストは0件。
- [movies.json](evidence/movies.json) の `mapping` で動画内の先頭コマ `first`、保持数 `hold`、切り出しと補助角度 `crop` からゲームの `frame` に戻れる。正の範囲と0は `game.samples[frame]`、負の範囲は `game.approach[frame+90]`。画面の姿勢00〜23は資産のインデックス1〜24に対応し、0は静止用。両版の `poseSHA256` を [sources.json](evidence/sources.json) と照合できる。補助視点は [observer.json](evidence/observer.json) で版・フレーム・角度を参照。
- 本編はRace 90コマ、Follow 90コマの計6秒。直前の [接近90コマ](evidence/approach.csv) は別動画。ゲーム秒は全て `(frame+91)/30`。拡大動画は本編F007〜020、108〜116、152〜160と補助撮影F152〜159の3方向。56枚の左右比較を各6コマ保持して11.2秒。全動画とも補間なし。書き出し後は全コマを再デコードし、元の比較画面と照合。
- Playwright内だけで乱数をseed 20261214のLCGに固定し、同じ初期状態から既存ループへ30 Hzの時刻を渡した。1100×745、DPR 1、ゲーム描画736×500。F090の直前にFollowボタンを押した。速度は本編で10.617から17.349へ変化。時刻ごとのスナップショット本体を比較し、ゲーム状態・順位・速度・位置・カメラ・移動量の各SHA256も両版で180/180一致。直前の90コマも一致した。開始時に読込待ちを検出した場合は時刻を進める前に非同期処理の完了を待つ。固定時刻の収録であり、実測30 fpsや実時間での点滅の長さを示すものではない。
- 停止中の切替は両方向とも時刻と走者状態の不変性、切替先の実描画版を確認。[IK1操作画面](evidence/ik1-controls.png) ・ [IK2操作画面](evidence/ik2-controls.png)

## 再現手順

リポジトリ直下で実行。Node 24、Playwright、Chromium 156、Python 3.12、NumPy 2.3.5、SciPy 1.17、Pillow 13、FFmpeg / ffprobe（libx264）、Noto Sans CJKを使用。既存のモデル生成フックを呼ばないようViteを直接起動する。

```sh
npm install --ignore-scripts --no-package-lock
node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 4180 --strictPort
```

別端末で実行。Chromiumの場所は `CHROMIUM_PATH`、一時PNGの保存先は `RIDGE_ONE_CACHE` で変更できる。既定は `/usr/bin/chromium` と `/tmp/evowild-ik-ridge-one`。遠景を作り直す場合だけ最初の `prepare.py` に `--build` を付ける。

```sh
export OPENBLAS_NUM_THREADS=1
D=scripts/s-pixel/r4-ik2-ridge-one
python "$D/prepare.py"
node "$D/capture.mjs"
node "$D/angles.mjs"
node "$D/angles.mjs" --lod
python "$D/audit.py"
python "$D/media.py"
python "$D/report.py"
node "$D/check.mjs"
```

比較ページは `http://127.0.0.1:4180/evowild-test/s-pixel-lab/r4-ik2-ridge-one/index.html`。下部から実験用ゲームを起動できる。手動起動では時刻・乱数を固定しない。試験URLは `/evowild-test/?raceTrial=1&pixelStudy=1&pixelRevision=r4-ik2&verify=1&field=s&count=1&look=pixel-ik2`。末尾を `pixel-ik1` にすると旧候補で始まる。
