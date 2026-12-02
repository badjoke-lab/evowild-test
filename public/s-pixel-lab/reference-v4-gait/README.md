# S型 R4 — 24姿勢の走行造形検証

開始コミット `559ba88dabaf7626f1581bf988c08da1d37caec1`。新規ブランチ `exp/s-reference-voxel-r4-gait-20261203`。

**24姿勢の展開を実装した独立実験。走行造形の合格・製品採用とは判定していない。** 後脚の過伸長と強い折り返し、骨盤上端の突出、接地指定と実セルの不一致が残る。静止R5は作らず、部位と姿勢を特定した。

- [4方向比較動画・通常速度](evidence/r1-r4-four-directions.mp4) / [1/2速度](evidence/r1-r4-four-directions-half-speed.mp4)
- [側面](evidence/r1-r4-side.mp4) / [正面](evidence/r1-r4-front.mp4) / [背面](evidence/r1-r4-rear.mp4) / [斜め45°](evidence/r1-r4-quarter.mp4)
- [動画・問題姿勢一覧](evidence/review.html) / [同期操作デモ](index.html)
- [全24姿勢のボクセル索引](assets/voxels/index.json) / [例：姿勢08の128層原本](assets/voxels/run-08.u8.gz)
- [目視所見・未解決事項](evidence/motion-review.md) / [関節・接地・連結性の検証](evidence/validation.json)

## 入力と方式

唯一の最上位基準は `art/s-creature/references/00_s_type_modeling_image_v1.png`。
SHA256 `93befcfdbe8863abd3140ec6b92d9f06ca2dcbf70bb551334eb063831b9831f6`。

保存済みR1の各走行姿勢を入力にし、静止R2・R3・R4を作った断面設計を、既存 `scripts/s-pixel/bake.py` の関節ローカル座標で再評価する。静止R4の配列を全フレームに貼る処理ではない。静止を同じ経路で処理したとき、R2・R3・R4それぞれの保存済み原本とセル単位で完全一致することを生成時に検査する。

原本はuint8パレット番号、`[128,60,283]`、C順 `[y,z,x]`。旧資産と同じ座標・パレット・24姿勢・0.72秒周期・558原画単位の歩幅を保持。原本25個は静止互換確認用idleとrun-00〜23。静止R1〜R4の原本は上書きしない。

新しい通常3Dモデル・GLB・Blender・v5.2/v5.3は使わない。既存 `v3/volume.py` で128/64層断面、既存 `v4.1/surface.py` でピクセル用表面LODを生成する。近景の比較に必要な資産を保存し、遠景スプライト・Ridge Oval・50体への統合は実施しない。

## 局所座標への展開

実装は `scripts/s-pixel/reference-v4-gait/` に隔離した。旧スクリプトは変更していない。

| 対象 | 展開方法 |
|---|---|
| R2胸郭・骨盤内部 | 固定画面座標を使わず、各姿勢のbarrel逆変換から断面を評価 |
| 肩甲面・骨盤面 | near/far Shoulder・Hipで各境界、深さ、稜線を評価し128層の占有を直接変更 |
| 上腕・大腿・肘・膝 | F0〜F2 / H0〜H2の既存関節変形で断面の幅と厚みを配置 |
| R3/R4の丸み・胸内側の溝 | 元anatomy.jsonの断面列・溝線を局所座標で評価。外側セルの除去・追加で段差を形成 |
| R4の編集下限・保護面 | 姿勢を静止フレームへ戻したy座標で保護判定。前脚R3領域の保護も姿勢ごとに生成 |
| 表面色の境界 | 勾配を静止方向へ戻して評価。関節が回転しただけで白/暗面の役割が入れ替わるのを防ぐ |
| 頭・首・頭冠・尾・足先 | 各姿勢のR1セルと周囲1セルを保持。脚下部は自身の関節座標で追加保護 |

R1のラベル再構成は、保存済み姿勢をもう一度処理してセルが一切変わらないことを毎姿勢確認してから使う。形状の再解釈でラベルを置き換えてはいない。試作の姿勢00/18で発生した前脚の分離は、別部位のクリア範囲と折れた下腿の重なりを除外することで修正した。

## 結果と残る問題

肩の丸み・胸の凹面・骨盤から大腿の厚みは走行姿勢へ追従する。全24姿勢で新しい分離成分はない。一方、接続が自然に見えることとは別で、次の問題は残る。

| 姿勢 | 所見 | 拡大画像 |
|---|---|---|
| 08 | 奥側後脚下腿が2.039倍に伸びる。元R1リグと共通 | [後脚](evidence/issue-08-far-hind.png) |
| 12 | 手前側後脚下腿が2.009倍に伸びる | [後脚](evidence/issue-12-near-hind.png) |
| 00 | 奥側前脚が胸下で強く折り返し、関節が読みにくい | [前脚](evidence/issue-00-folded-foreleg.png) |
| 18 | 手前側後脚の膝下が約153°折り返す | [後脚](evidence/issue-18-folded-hindleg.png) |
| 04〜16 | 骨盤上端が背中から強く立ち、付け根が硬い | [08の骨盤](evidence/issue-08-pelvis-root.png) |
| 06ほか | 非接地指定でも足先に最下層の占有が残る。計9件 | [06の足](evidence/issue-06-foot-contact.png) |

[肩・胸の周期内拡大](evidence/continuity-shoulder-chest.png)と[骨盤・大腿の周期内拡大](evidence/continuity-pelvis-thigh.png)も併記した。肩の厚みから上腕への移行や細い面のちらつきはなお粗い。原画の自然な面構成へ十分近づいたとする評価は出していない。

接地指定28件はすべて最下層にセルがある。基準足先の進行補償後の移動は丸め誤差相当だが、足裏の接地セル重心には最大6.926原画単位の変化があるため「足滑りなし」とは断定しない。尾は各姿勢のR1原本と一致し、共通ヒンジと根元の接続を保持。小さな既存分離セルを含め全成分を記録している。

## 撮影条件と検証

左右とも640×400、倍率1、同じ既存v4.1シェーダー。側面0°/0°、正面−90°/0°、背面90°/0°、斜め−45°/13°（yaw/tilt）。各姿勢の画像をそのまま順に符号化し、補間・光学フローは使わない。動画は0.72秒×12周。半速版は同じ画像列を2倍の時間で提示する。動画の符号化レートはゲームFPSの計測ではない。

- [撮影設定](evidence/capture-settings.json)：実資産URL、原本索引SHA、実際の描画pose index、画像SHAを記録。ファイル名との一致を検査。
- [再撮影照合](evidence/capture-repeat.json)：静止・走行・選択128層表示の232枚が一致。
- [原本検証](evidence/validation.json)：原画SHA、全原本SHA、128層完全一致、64層占有和、表面の入力SHA、保護セル、関節、接地、尾、全成分、旧ファイル不変。
- [セル操作記録](evidence/cell-diff.json)：R1からの追加・除去・再着色、およびR2/R3/R4各断面操作の変更数。
- [操作確認](evidence/review-check.json)：PC/モバイルで視点、再生/停止、姿勢選択、128/64層・表面、静止切替と動画再生を確認。

これらは再現性と破損検出の検証であり、造形品質の合格基準ではない。

## 再現手順

リポジトリルートから実行。PythonはNumPy/SciPy/Pillow、Nodeは既存依存関係、撮影はPlaywrightとChromium、動画はffmpegが必要。

```sh
python scripts/s-pixel/reference-v4-gait/generate.py
python scripts/s-pixel/v3/volume.py stacks --assets public/s-pixel-lab/reference-v4-gait/assets
python scripts/s-pixel/v4.1/surface.py --source public/s-pixel-lab/reference-v4-gait/assets/voxels --dest public/s-pixel-lab/reference-v4-gait/assets/runtime
python scripts/s-pixel/reference-v4-gait/validate.py
node node_modules/vite/bin/vite.js --host 0.0.0.0 --port 3000
```

別ターミナル:

```sh
node scripts/s-pixel/reference-v4-gait/capture.mjs
python scripts/s-pixel/reference-v4-gait/media.py
python scripts/s-pixel/reference-v4-gait/report.py
GAIT_CAPTURE_OUT=/tmp/s-r4-gait-repeat node scripts/s-pixel/reference-v4-gait/capture.mjs
python scripts/s-pixel/reference-v4-gait/verify-media.py /tmp/s-r4-gait-repeat
node scripts/s-pixel/reference-v4-gait/review-check.mjs
```

操作デモ: `/evowild-test/s-pixel-lab/reference-v4-gait/index.html`。
比較資料: `/evowild-test/s-pixel-lab/reference-v4-gait/evidence/review.html`。
今回の停止点は24姿勢の成果物提出。main・旧資産・レースロジックは変更していない。
