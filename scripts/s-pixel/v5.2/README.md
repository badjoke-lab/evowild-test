# S型 v5.2 局所修正試作 — 未評価

開始コミット: `dafa646538c76dc3deae9f034fbd74d07af2aabf`  
作業ブランチ: `exp/s-pixel-v52-local-cleanup-20261129`

## 作業内容

S型は従来の**128層インデックス付きボクセル原本とピクセル描画**を継続。
`scripts/s-pixel/v5.2/cleanup.py` は v5.1 25姿勢の保存済みセル配列を入力する。
GLB、Blender、通常の3Dモデルを入力しない。既存の v3、v4.1、v5、v5.1 とレースロジックは編集しない。

現在の試作では、**肩・胸郭と骨盤上部に限って**孤立した突出セル・埋まるべき1セルの穴を修正する。
薄い頭冠、尾、脚先、足元は編集領域から除外し、外面の白系色だけで強い近傍合意がある場合に孤立色を置き換える。
広域平滑化はしない。肩と骨盤の形状変化が元占有の1.5%を超える場合は例外で停止する。

**現時点では候補スクリプトだけが存在する。再生成・実機での目視・走行動画・採用試験は未実行。**
したがって造形改善を主張しない。

## 実行と採否のゲート

リポジトリルートで:

```sh
python3 scripts/s-pixel/v5.2/smoke_test.py
python3 scripts/s-pixel/v5.2/cleanup.py --stage idle
python3 scripts/s-pixel/v3/volume.py stacks --assets public/s-pixel-lab/v5.2/assets
python3 scripts/s-pixel/v4.1/surface.py --source public/s-pixel-lab/v5.2/assets/voxels --dest public/s-pixel-lab/v5.2/assets/runtime
```

最上位原画 `art/s-creature/references/00_s_type_modeling_image_v1.png` と
v4.1、v5、v5.1、今回の候補を**同じカメラ・画素寸法・倍率で撮影**し、側面・正面・背面・斜め45°を確認する。

**静止造形が原画に近づいていなければ、24姿勢へ展開せず停止。**
改善が認められた場合に限り:

```sh
python3 scripts/s-pixel/v5.2/cleanup.py --stage all
python3 scripts/s-pixel/v3/volume.py stacks --assets public/s-pixel-lab/v5.2/assets
python3 scripts/s-pixel/v4.1/surface.py --source public/s-pixel-lab/v5.2/assets/voxels --dest public/s-pixel-lab/v5.2/assets/runtime
python3 scripts/s-pixel/v3/directions.py --assets public/s-pixel-lab/v5.2/assets
```

その後、既存の画面切替に**試験用候補としてだけ**追加し、1体、18体混走、50体のRace/Followで比較する。
24姿勢の足裏接地、全身連結、旧資産バイト不変、レース状態一致を検査する。
デフォルト表示を変更しない。実機fpsは画質の採用理由にしない。

なお、この処理はセルの局所外れ値修正であり、原画との立体構造の差を全面的に解消するものではない。試作を無条件に次の製品候補へ昇格させない。
