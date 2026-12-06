# 側身穿洞｜像素遊戲素材包

共 28 個獨立 PNG。所有圖片均為 RGBA，透明區域已保留，低透明度雜邊已清理。

## 操作
- Space（空白鍵）：跳躍
- ArrowDown（↓）：蹲下／彎腰
- 角色自動前進，20～30 秒通關；三顆愛心，碰撞扣一顆，歸零重新挑戰。

## 01_character（11 張）
固定畫布 400 × 416 px，腳底基準線 y=400（跑步騰空幀保留離地距離）。角色比例保留原圖，水平方向以圖形中心對齊。
- idle：待機
- run_01～04：跑步，依序循環
- jump_01：起跳準備；jump_02：騰空（高度由程式控制）
- crouch_01～02：彎腰、低姿勢
- hit：受撞
- defeat：失敗倒下
建議以 CSS image-rendering: pixelated 或 Canvas imageSmoothingEnabled=false 呈現；碰撞框應另行設定，不直接以整張透明畫布判定。

## 02_scene（4 張）
- cave_background：洞穴背景
- cave_ground：地面
- cave_ceiling：上方岩壁
- cave_exit：洞口白光（選用）
背景、地面及岩壁為原圖裁切，未保證左右邊緣無縫；若循環出現接縫，可採交替水平鏡像拼接。

## 03_obstacles（6 張）
- stalactite_01～03：上方鐘乳石，需彎腰
- ground_rock_01～03：地面岩石，需跳躍
未加入額外障礙物類型。請在程式中調整障礙大小及間距，使玩家可合理閃避。

## 04_ui（7 張）
- heart_full / heart_empty：生命值
- button_start / button_restart：開始、重試
- hint_jump_space / hint_crouch_down：操作提示
- clear_banner：通關卷軸「復行數十步，豁然開朗」

通關後接續既有桃花源 CG（未包含於本包）。檔案為原生成素材拆分，尚未在實際遊戲內測試動畫與碰撞。
