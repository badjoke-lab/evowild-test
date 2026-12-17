# EvoWild Run 第003バッチ｜関節駆動のギャロップ

S型1体の実験。開始点は第002バッチの `a2968110`、比較した旧IK2は `134a7307`。main・本番レース・静止造形は変更していません。PFERD、GLB、Blender、新規有料サービスは使用していません。

## まず見る

| 内容 | 動画・画像 |
|---|---|
| 実写／旧IK2／第002／第003の側面同期比較 | [設計速度](four-normal.mp4) · [スロー](four-slow.mp4) |
| 第003の側面・正面・斜め45° | [設計速度](demo-three-design.mp4) · [スロー](demo-three-slow.mp4) |
| 1体が固定カメラの前を実際に前進 | [設計速度](demo-forward.mp4) · [スロー](demo-forward-slow.mp4) · [WebGL2デモ](index.html) |
| 代表姿勢 | [第3](keyframe-626-03.jpg) · [第8](keyframe-626-08.jpg) · [第10](keyframe-626-10.jpg) · [第11](keyframe-626-11.jpg) |

設計速度は従来Sの1周期0.72秒、スローは1.50秒。写真は実写の順序を保った静止標本で、動画としての馬の実速度を再現したものではありません。支持脚・先行肢の左右同定、奥行き、荷重、正確な滞空時間は写真から確定できません。

## 検証と再現

- [関節フィットと再現手順](solver-method.md) · [生成モデルの検証](validation.json) · [独立した3世代比較](independent-qa.json)
- [実描画した128層PNGとボクセルの照合](voxel-audit.json) · [地面で切り取る前の蹄テンプレート検証](sole-clearance-audit.json)
- [ブラウザデモの起動・収録手順](demo-reproduction.md) · [実写4画面の編集手順](montage-method.md)

地面への貫通と接地滑りはモデル単位で測ります。荷重、人の目で見える全角度の微小な滑り、実機GPUの性能とは別です。数値合格と製品採用判断を分けています。無断統合しないでください。
