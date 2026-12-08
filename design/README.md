# 設計素材

- `style-refs/`：網站上實際的題目圖形截圖，用來在 Recraft 建立「線條幾何」風格（細黑線、藍黃平塗）。
- `recraft/icon-sheet.webp`：分測驗與功能的圖示組，一次產出 12 個再切開，確保風格一致。切好的檔案在 `src/assets/icons/`。
- `recraft/scene-sheet-preview.webp`：人物場景組（預覽圖）。高解析度版本由原始 SVG 放大截圖取得，切好的檔案在 `src/assets/scenes/`。
- `recraft/scene-sheet-2-preview.webp`：第二組人物場景（考試、成績、適性問卷、空白狀態），切好的檔案同樣在 `src/assets/scenes/`。
- `recraft/paper-sheet.webp`：各產業考卷的插圖（綜合、科技廠、傳統製造、金融、零售服務、資訊軟體），切好的檔案在 `src/assets/papers/`。

圖示與場景都是用 Recraft 自行產生的，不是第三方素材。之後新增素材也照這個做法：同一類素材一次產一整張再切開。
- `recraft/icon-sheet-2.webp`：第二組圖示（人格類型、機械推理、中文詞語、試算表），切好的檔案在 `src/assets/icons/`。
- `recraft/personality-scene.webp`：人格類型問卷的場景圖，處理後在 `src/assets/scenes/personality.webp`。
- `recraft/personality/<類型>-raw.webp`：十六種人格類型的人物原圖（每張單獨產生，風格用同一個 Recraft 自訂風格「line-geometry」）。Recraft 常在人物外面加上卡片外框，處理時會去掉外框、裁切留白，並只把外圍白底轉成透明（衣服的白色保留），結果在 `src/assets/personality/`。
