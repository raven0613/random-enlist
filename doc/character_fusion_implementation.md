# 角色合成實作規劃

> 上層入口：[完整遊戲企劃書](./spec.md)
>
> 產品規格：[角色合成規格](./character_fusion.md)
>
> 相關規劃：[角色與招募實作規劃](./character_recruitment_implementation.md)、[戰鬥編隊實作規劃](./combat_formation_implementation.md)

---

# 1. 目的與範圍

本規劃定義角色合成第一版的資料、純邏輯、Zustand 交易、React 介面及測試邊界。

本階段完成：

- 一名主體與多名材料的合成模式。
- 正式角色材料與至多一名候選人材料的混合選擇。
- 通用技能經驗、主動 8 級、被動 5 級及跨級結算。
- 只抽取一次、由材料數量提高機率的新技能發現。
- 保留原技能或接受同類型新技能的不可取消結果選擇。
- 正式材料回收一半終身受灌技能經驗，並與基本材料經驗合併。
- 主體與材料的角色圖片、三種能力圖示、技能等級及能力說明。
- 技能等級、經驗及下一級需求顯示。

本階段不讓技能等級改變戰鬥效果，不實作技能進化、合成費用、由材料目前技能等級額外加成或每名材料各自抽取。

---

# 2. 現有架構與整合原則

現有角色資料只保存普通攻擊、主動技能及被動能力識別碼。角色生成、招募批次、正式 roster、會費、編隊與戰鬥輸入都已沿用這些穩定識別碼。

本次必須擴充既有角色資料與 `useRoundStore`，不可建立第二份角色清單、候選批次、角色圖片或技能資料來源。

- 技能內容仍由既有 `activeSkills.ts` 與 `passiveAbilities.ts` 提供。
- 普通攻擊、主動技能與被動能力的圖示引用加入各自既有 config，說明仍使用既有效果文字。
- 角色圖片使用角色資料內的穩定圖片識別碼及既有角色設定解析，不在合成元件以姓名文字模擬圖片。
- 角色實例只增加技能成長狀態，不複製 config 的技能效果。
- 合成規則集中在 `src/service/fusion/`，React 與 Zustand 不重算經驗或機率。
- 戰鬥建立仍只轉交技能識別碼；第一版不把技能等級傳入戰鬥效果解析。
- 不新增相依套件。

---

# 3. 預計檔案責任

```text
src/
├── configs/
│   └── fusion/
│       └── fusionConfig.ts
├── service/
│   ├── character/
│   │   └── characterTypes.ts
│   └── fusion/
│       ├── fusionTypes.ts
│       ├── calculateSkillExperience.ts
│       ├── calculateNewSkillDiscoveryChance.ts
│       ├── createFusionPreview.ts
│       └── resolveFusion.ts
├── store/
│   └── useRoundStore.ts
└── components/
    ├── character/
    │   ├── CharacterAbilityIcons.tsx
    │   └── getCharacterAbilityDetails.ts
    └── fusion/
        ├── FusionOverlay.tsx
        ├── FusionSelection.tsx
        ├── FusionPreview.tsx
        └── NewSkillChoice.tsx
```

若實作時某個預計檔案沒有獨立責任，應合併至同一功能資料夾；不可為了符合樹狀圖建立只轉傳資料的檔案。每個 React 元件及 service 必須維持單一職責並壓在 500 行內。

---

# 4. 領域資料

## 4.1 技能成長狀態

角色的主動與被動各自增加一份成長資料：

```text
SkillProgress
├─ level
└─ experience

CharacterData
├─ portraitId
├─ activeSkillId
├─ activeSkillProgress
├─ passiveAbilityId
├─ passiveAbilityProgress
└─ lifetimeFusionExperienceReceived
```

`experience` 表示目前等級內已累積的經驗，不保存可由等級與逐級需求推導的累積總經驗。

`lifetimeFusionExperienceReceived` 是主動與被動共用的單一非負整數，只能在角色作為合成主體時增加本次投入的完整總經驗。它不能由技能等級與目前經驗反推，也不因滿級捨棄溢出或接受新技能後經驗歸零而減少。

新生成候選人的兩種技能都從 1 級、零經驗開始，`lifetimeFusionExperienceReceived` 也從零開始。錄用、替換與加入戰鬥時沿用同一份角色資料，不建立轉換用的第二份技能成長狀態。

`portraitId` 由既有角色生成流程寫入並解析至 `src/assets/` 的角色圖片。角色圖片清單與分配資料屬角色設定，不得放在合成 service；候選人錄用後沿用同一個 `portraitId`。

## 4.2 合成 Config

合成設定至少提供：

```text
FusionConfig
├─ activeSkillProgression
│  ├─ maximumLevel
│  └─ experienceRequiredByLevel
├─ passiveAbilityProgression
│  ├─ maximumLevel
│  └─ experienceRequiredByLevel
├─ rosterMaterialBaseSkillExperience
├─ candidateMaterialBaseSkillExperience
├─ rosterMaterialLifetimeFusionExperienceRecoveryRatio
├─ baseNewSkillDiscoveryChance
├─ additionalNewSkillDiscoveryChancePerExtraMaterial
└─ maximumNewSkillDiscoveryChance
```

`rosterMaterialLifetimeFusionExperienceRecoveryRatio` 第一版設定為 `0.5`。正式材料貢獻由基本經驗加上 `Math.ceil(lifetimeFusionExperienceReceived × recoveryRatio)` 組成；候選材料沒有終身紀錄，只使用候選基本經驗。

機率欄位不得縮寫成 `baseChance`、`extraChance` 或 `maxChance`。完整名稱必須直接表達是新技能發現機率，尤其機率上限必須使用 `maximumNewSkillDiscoveryChance`。

`experienceRequiredByLevel` 只保存目前等級升至下一級的需求，最高等級沒有下一筆需求，因此資料長度必須是 `maximumLevel - 1`。逐級需求只存在 config；service 依類型讀取設定，介面及測試不得另建經驗表。

## 4.3 合成選擇

合成 working data 至少保存：

- 主體角色識別碼。
- 不重複的正式角色材料識別碼。
- 零或一個候選人材料識別碼。
- 目標技能種類。

正式角色材料與候選人材料保留不同來源型別，不用臨時加入 roster 的方式統一資料。

## 4.4 固定的新技能結果

玩家最終確認後若發現新技能，pending result 至少保存：

- 已確認的主體、材料與目標技能。
- 確認時的總技能經驗。
- 確認時的新技能發現機率。
- 固定且與目標同類型的新技能識別碼。
- 已套用本次經驗的主體結算結果。
- 目標技能套用本次經驗後的等級與剩餘經驗。
- 已增加本次總經驗的終身受灌技能經驗。

pending result 保存完整結算依據，後續選擇不得再次呼叫隨機來源。

---

# 5. Config 驗證

合成 config 必須符合：

- 主動最高等級為 8，被動最高等級為 5。
- 每份逐級需求的長度等於其最高等級減一。
- 每級需求都是有限正數，且不得隨等級下降。
- 主動升至滿級的需求總和高於被動。
- 被動最後兩次升級需求高於前兩次。
- 正式角色與候選人提供的技能經驗都是有限正數。
- `rosterMaterialLifetimeFusionExperienceRecoveryRatio` 是有限數值且位於 `0` 到 `1`，第一版值為 `0.5`。
- 三個新技能機率都是有限數值且位於 `0` 到 `1`。
- `baseNewSkillDiscoveryChance` 不得高於 `maximumNewSkillDiscoveryChance`。
- 增加材料後的結果必須由共用計算函式限制於 `maximumNewSkillDiscoveryChance`。

測試必須引用 config 驗證這些條件，不在測試中複製平衡數值。

---

# 6. 純 Service

## 6.1 經驗與升級

技能經驗 service 接收目前成長狀態、技能類型、增加經驗及 config，回傳新的成長狀態與升級摘要。

必須處理：

- 未升級。
- 升一級。
- 同一次增加跨越多級。
- 剛好到達滿級。
- 超過滿級時捨棄剩餘經驗。
- 已滿級或輸入無效時回傳可定位錯誤。

不可修改輸入角色或 config。

## 6.2 材料經驗

材料經驗 service 依材料來源回傳可供預覽與結算共同使用的明細：

- 正式材料：`rosterMaterialBaseSkillExperience + Math.ceil(lifetimeFusionExperienceReceived × rosterMaterialLifetimeFusionExperienceRecoveryRatio)`。
- 候選材料：`candidateMaterialBaseSkillExperience`。
- 明細同時包含基本經驗、終身經驗回收值及單體總貢獻。

`lifetimeFusionExperienceReceived` 或 config 不合法時必須回傳包含角色識別碼及欄位名稱的錯誤。React、Store 與測試不得自行重算回收值或改用無條件捨去。

## 6.3 新技能發現機率

機率 service 只依材料數量與 config 計算：

```text
min(
  baseNewSkillDiscoveryChance
  + additionalNewSkillDiscoveryChancePerExtraMaterial
    × (materialCount - 1),
  maximumNewSkillDiscoveryChance
)
```

材料數量少於一、設定不是有限合法值或上限關係錯誤時，必須回傳包含欄位名稱的錯誤。

## 6.4 預覽

預覽 service 依最新 roster、候選批次與 config 驗證選擇，並回傳：

- 主體及材料摘要。
- 正式材料失去的個別與合計會費。
- 正式材料釋放的席位數量。
- 每名材料的基本經驗、終身經驗回收值及單體總貢獻。
- 本次總技能經驗。
- 目標技能目前與預計成長狀態。
- 本次新技能發現機率。
- 不可提交的明確原因。

React 只呈現預覽結果，不自行計算。

## 6.5 隨機結果

最終確認時只呼叫一次可注入的隨機來源判定是否發現新技能。

成功發現後，只從目標技能同類型的既有設定建立候選池，排除主體目前裝備的同類型技能，並以同一個可重現隨機來源選出固定候選。目標是主動時不得讀取被動候選池，目標是被動時不得讀取主動候選池。測試不得依賴 `Math.random`。

## 6.6 提交

純 service 先將本次總技能經驗套用至原目標技能，並將相同總量加入主體的 `lifetimeFusionExperienceReceived`，再判定是否發現新技能。

沒有新技能時，一次回傳上述更新後的主體與 roster。

有新技能時，第一次確認只建立 pending result，不移除材料。玩家選擇後才回傳完整結果：

- 保留原技能：提交已套用本次經驗的主體結算結果。
- 接受新技能：以固定候選取代目標技能，繼承原技能套用本次經驗後的等級，將該技能目前經驗歸零。
- 兩條路徑都保留已增加的 `lifetimeFusionExperienceReceived`，並移除全部正式材料。

純 service 不直接修改 Zustand store。

---

# 7. Store 階段與交易

合成階段規劃為：

```text
closed
configuring(selection)
awaiting_new_skill_choice(pendingResult)
```

## 7.1 開啟與取消

- 從成員欄開啟時，初始選擇可以為空。
- 從候選人開啟時，預先選入該候選人材料。
- `configuring` 階段可以自由增減合法材料、變更主體、變更目標技能或取消。
- `awaiting_new_skill_choice` 階段不可取消、修改選擇或再次確認。

## 7.2 確認時重新驗證

預覽不是提交授權。最終確認必須重新讀取最新 store 並驗證：

- 主體仍存在且可用。
- 所有正式材料仍存在、互不重複且可用。
- 主體不在材料中。
- 候選人仍屬於目前招募批次。
- 一批沒有選入超過一名候選人。
- 目標技能尚未滿級。

驗證失敗時不抽取隨機結果、不移除角色，也不清除候選批次。

## 7.3 最終提交

最終提交必須在單次 `set` 中同步更新：

- 主體技能成長或技能識別碼。
- 主體的終身受灌技能經驗。
- 正式 roster 與釋放席位。
- 招募批次狀態。
- 合成階段。

正式材料離開 roster 後自然停止計入會費。候選人材料不先加入 roster。

合成不建立第二份編隊資料。編隊及範本既有的缺席角色行為繼續依正式 roster 判定；進入戰鬥時既有流程會忽略已不在 roster 的角色。

---

# 8. React 介面

## 8.1 入口

- 成員欄提供明確的合成模式入口。
- 候選卡提供「作為材料合成」操作。
- 候選人拖曳至主體可以預先選定候選材料與主體，但不得直接提交。
- 觸控、鍵盤與控制器可以透過按鈕完成完全相同的流程。

## 8.2 合成選擇

合成覆蓋層同時顯示：

- 單選主體，以及可多選的材料清單及已選數量。
- 主體與每名材料的姓名、角色圖片及本職。
- 主體與每名材料的普通攻擊、主動技能與被動能力圖示。
- 主動與被動技能圖示旁的目前等級。
- 三種能力圖示可由 Hover、鍵盤焦點與觸控開啟名稱及說明。
- 主動與被動目標選擇。
- 材料來源、基本經驗、終身經驗回收值、單體總貢獻、失去會費及不可用原因。
- 總技能經驗、預計跨級結果及新技能發現機率。

角色圖片及能力圖示必須使用真實圖片資產與可辨識的替代文字，不得用角色姓名或「普／主／被」文字當作最終圖示。能力說明內容由共用能力解析器提供，不在主體卡與材料卡各寫一份。Tooltip 不得成為取得技能等級或選擇目標的唯一方式。

沒有合法主體、沒有材料、目標已滿級或選擇失效時，確認操作必須停用並顯示原因。

## 8.3 新技能選擇

新技能選擇必須阻止關閉與返回，並依候選類型顯示：

- 原主動與新主動；或
- 原被動與新被動。

兩個操作需要清楚寫出：

- 保留已套用本次經驗的原技能，並顯示結算後等級與剩餘經驗。
- 接受同類型新技能，繼承結算後等級並將目前經驗歸零。

不得只靠技能圖示、顏色或 Hover 表達差異。

## 8.4 技能顯示

共用角色能力摘要應提供：

- 技能名稱。
- 目前等級與最高等級。
- 目前經驗與下一級需求。
- 滿級時的明確 `MAX` 狀態。

候選摘要、正式成員資料及編隊能力資訊共用同一份解析來源。戰鬥中的即時技能條仍只表示施放蓄積，不與永久技能經驗混合。

---

# 9. 測試規劃

## 9.1 技能經驗

- 新角色兩種技能都是 1 級零經驗。
- 經驗不足、剛好升級、超額跨級及一次跨多級。
- 主動停在 config 的 8 級，被動停在 config 的 5 級。
- 滿級捨棄剩餘經驗且不可再選為目標。
- 測試從 config 讀取需求，不寫死逐級數值。

## 9.2 多材料與機率

- 正式與候選材料經驗依 config 正確加總。
- 正式材料加上終身受灌技能經驗的 config 比例並無條件進位；奇數經驗能驗證進位行為。
- 候選材料沒有終身回收值，只提供候選基本經驗。
- 回收而來的經驗在主體上再次計入終身受灌技能經驗。
- 候選材料可以和多名正式材料共同存在。
- 一批不能使用兩名候選人。
- 每增加一名材料只增加一次設定幅度。
- 大量材料仍不超過 `maximumNewSkillDiscoveryChance`。
- 一次合成只進行一次發現判定。

## 9.3 新技能結果

- 固定隨機來源能重現沒有發現及同目標類型的固定候選。
- 候選池排除主體目前技能。
- 主動目標只建立主動候選池，被動目標只建立被動候選池。
- 保留原技能時提交套用經驗後的等級與剩餘經驗。
- 接受新技能時繼承原技能套用經驗後的等級，並將目前經驗歸零。
- 接受新技能時仍將本次完整總經驗計入終身受灌技能經驗。
- pending result 不會重新抽取。

## 9.4 Store 原子性

- 確認前取消不修改主體、材料、會費或招募批次。
- 無新技能時一次提交完整結果。
- 有新技能時確認後保留材料，完成二選一後一次提交。
- pending 階段不能取消、修改材料或再次確認。
- 任一識別碼失效時不產生部分修改。
- 正式材料移除後停止會費並釋放席位。
- 候選合成完成後清除整批，其餘候選人不加入 roster。

## 9.5 顯示

- 主動與被動顯示正確等級、經驗及下一級需求。
- 主體與每名材料顯示姓名、角色圖片、本職及三種能力圖示。
- 普通攻擊、主動技能與被動能力圖示可由 Hover、鍵盤焦點及觸控取得同一份說明。
- 滿級顯示 `MAX`，不顯示不存在的下一級需求。
- 預覽顯示 config 計算出的材料基本經驗、終身回收值、總經驗與機率。
- 新技能選擇同時提供兩條可由鍵盤操作的明確路徑。

---

# 10. 實作順序

1. 建立合成 config、技能成長型別、終身受灌技能經驗與 config 驗證測試。
2. 擴充角色生成，讓角色取得圖片識別碼、主動與被動初始成長狀態及零終身受灌經驗。
3. 先完成材料回收、經驗、機率、預覽及新技能結果的純 service 測試。
4. 實作純 service。
5. 擴充 `useRoundStore` 合成階段與原子提交。
6. 加入正式角色與候選人入口。
7. 建立合成選擇、預覽及新技能二選一介面。
8. 更新共用角色圖片、能力圖示、技能等級與 Tooltip 顯示。
9. 執行完整測試、TypeScript build 與 ESLint。

每一階段只修改該階段需要的檔案，不先實作技能等級戰鬥效果、技能進化或其他合成路線。

---

# 11. 完成條件

1. 規格中的多材料、候選混合、終身經驗回收、單次機率及同類型新技能選擇都有可重現的核心純邏輯測試。
2. React 與 Zustand 不複製 config 數值或升級公式。
3. 機率上限只由 `maximumNewSkillDiscoveryChance` 提供。
4. 所有提交路徑都不會留下材料已移除但主體結果未完成的狀態。
5. 主體與材料的角色圖片、三種能力圖示、技能等級與說明都能依規格取得，但相同技能不同等級的初版戰鬥結果仍一致。
6. 沒有新增套件、平行角色資料、平行候選批次或平行技能設定。
7. 相關測試、`npm run build` 與 `npm run lint` 全部通過。
