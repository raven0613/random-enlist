# 被動能力效果系統實作規格

> 上層入口：[完整遊戲企劃書](./spec.md)
>
> 逐級效果與平衡規則：[被動能力升級規格](./passive_level.md)
>
> 相關規格：[戰鬥系統規格](./combat.md)、[戰鬥系統實作規劃](./combat_implementation.md)、[主動技能效果系統實作規格](./skill_effect_implementation.md)、[角色合成規格](./character_fusion.md)

---

# 1. 目的與範圍

本規格定義被動能力 Lv1～5 的設定、解析、戰鬥修正、事件反應、顯示與整合邊界。

目標是讓既有與未來被動透過具型別設定組合共用修正、觸發、條件與效果。只有出現新的戰鬥語意時，才增加一個以行為命名的共用處理器；不得為每個被動建立 class、獨立 resolver 或依被動 ID 分支。

本次包含：

- 八個被動能力的 Lv1～5 設定、解析與驗證。
- 角色與怪物的被動 ID、等級及戰鬥資料接線。
- 常駐屬性、冷卻與傷害修正。
- 普攻、主動技能、受傷、移動、擊殺及隊友瀕危觸發。
- 額外傷害、治療、護盾、狀態及主動技能進度。
- 被動執行所需的戰鬥內計數、武裝與每場一次狀態。
- 角色資訊、合成預覽與 Tooltip 使用同一份解析結果。
- 新增乘勝追擊、救援本能並在完整接線後加入公開被動池。

本次不包含：

- 角色同時裝備多個可替換被動的產品規則。
- 任意公式字串、設定內函式、`eval` 或可執行腳本。
- 為每個等級製作獨立美術演出。
- 自動平衡或由測試回寫正式數值。
- 與現有狀態、傷害或主動技能效果重複的平行系統。

戰鬥層仍支援零到多個已解析被動，供沒有被動或未來具有多個被動的怪物使用；目前玩家角色資料仍只保存一種被動能力。

---

# 2. 現有架構與整合原則

目前角色資料已保存 `passiveAbilityId` 與 `passiveAbilityProgress`，但戰鬥 setup 只傳入被動 ID，沒有傳入被動等級。既有 `passiveAbilities.ts` 每個被動只有一個 Lv1 效果，戰鬥中也只有主動技能傷害與冷卻兩種被動修正真正接線。

現有可重用能力：

- 主動技能已具備設定、等級解析與啟動驗證模式。
- `applyCombatDamage` 提供護盾吸收、實際生命傷害與死亡結果。
- `applyCombatHealing` 提供實際治療量。
- 狀態系統已處理 Buff、Debuff、控制、護盾、持續效果、疊加與來源快照。
- 戰鬥使用固定步長、穩定識別碼及每步最大技能效果數。

實作必須遵守：

- 擴充既有角色、戰鬥、傷害、治療與狀態資料流，不另建第二套戰鬥效果引擎。
- 被動等級只在建立戰鬥或顯示說明時解析，不在固定步長反覆合併升級。
- Config 只保存資料，不保存 TypeScript 回呼或演算法。
- Service 只依效果、觸發與條件型別執行，不解讀被動顯示名稱或識別碼。
- 被動產生的減傷、護盾與未來負面效果沿用 `StatusDefinition` 與 `StatusInstance`。
- `advanceBattleStep.ts` 與 `executeSkillEffects.ts` 已接近 500 行，不得把被動 switch 或事件流程繼續塞入；需要接線時只抽出具有獨立責任的既有邏輯。
- 不新增相依套件。

---

# 3. 核心架構

被動系統分成六層：

1. **被動定義**：名稱、圖示、Lv1 效果及 Lv2～5 升級。
2. **等級解析**：依被動 ID 與等級產生不可變的完整設定。
3. **戰鬥 Profile**：彙整角色全部已解析被動，供高頻路徑直接查詢。
4. **常駐修正**：在屬性、冷卻或傷害結算時提供倍率。
5. **事件反應**：在明確戰鬥事件後判斷觸發並執行共用效果。
6. **顯示解析**：由解析後效果產生目前等級的簡潔說明。

```text
被動設定
→ resolvePassiveAbilityConfig()
→ ResolvedPassiveAbility
→ PassiveCombatProfile
├─ modifiers
└─ reactions
   → 傷害／治療／狀態／護盾／技能進度
```

新增現有語意可表達的被動時，只增加設定。新增真正不同的觸發、條件或效果時，只擴充對應的具辨識聯合型別及一個共用 handler。

---

# 4. 靜態被動定義

## 4.1 PassiveAbilityDefinition

每個被動定義至少包含：

```text
PassiveAbilityDefinition
├─ id
├─ displayName
├─ iconId
├─ baseEffects[]
└─ upgrades
   ├─ level2
   ├─ level3
   ├─ level4
   └─ level5
```

每個效果具有該被動內唯一且穩定的 `effectId`。升級只能依 `effectId` 取代既有效果、加入新效果或移除效果，不使用任意字串路徑修改深層欄位。

被動依文件分類放在輸出、生存、節奏與支援三份設定檔；八個簡短被動不拆成八個只有少量資料的檔案。分類檔只保存設定，不保存執行邏輯。

## 4.2 Modifier

常駐修正使用具辨識聯合型別，第一批包含：

- 基礎屬性倍率：最大生命、防禦、普通攻擊速度、移動速度。
- 主動技能冷卻倍率。
- 依傷害來源分類的傷害倍率。
- 具目標生命門檻的條件傷害倍率。
- 戰鬥開始與消耗技能條後的最低主動技能進度。

傷害來源至少區分：

- `basic_attack`
- `active_skill`
- `periodic`
- `area`
- `passive`

精密校準只修改歸屬主動技能的傷害，不修改治療力、防禦力、護盾量、回血比例或回血上限。乘勝追擊修改明確歸屬於該角色的傷害，並依每次傷害生效前的目標生命比例判定。

## 4.3 Reaction

事件反應由觸發、目標及一個以上動作組成：

```text
PassiveReaction
├─ effectId
├─ trigger
├─ target
└─ actions[]
```

第一批觸發語意：

- `next_basic_attack_after_active_skill`
- `every_nth_basic_attack`
- `self_health_below_after_damage`
- `basic_attack_damage_received`
- `autonomous_movement_distance_reached`
- `target_defeated`
- `other_ally_health_below_after_damage`

第一批目標：

- 被動持有者。
- 本次普通攻擊或傷害的目標。
- 本次攻擊者。
- 本次瀕危的其他友軍。

第一批共用動作：

- 造成以攻擊力為基準的額外傷害。
- 依最大生命比例治療。
- 套用既有 `StatusDefinition`。
- 增加主動技能進度。

護盾是 `shield` 狀態，持續減傷是 `attribute_modifier` 狀態。未來中毒、緩速、降防或其他負面效果也由 `apply_status` 動作套用，不為被動另建 Debuff 型別。

## 4.4 Config 驗證

啟動驗證至少檢查：

- 被動 ID、效果 ID 與公開池 ID 唯一。
- Lv2～5 升級節點完整且沒有超出等級。
- 修改或移除的 `effectId` 存在。
- 倍率、比例、時間、距離、層數與次數都是有限合法值。
- 生命與技能進度比例位於 `0` 到 `1`。
- 每第 N 次觸發的 `N` 是大於 1 的整數。
- Reaction 至少具有一個合法動作。
- `apply_status` 使用合法狀態 payload、疊加策略與持續時間。
- 解析後每個被動最多保留一個核心效果與一個特色機制。

錯誤必須包含被動 ID、等級、`effectId` 與不合法欄位，不得以無效果被動降級處理。

---

# 5. 等級解析與顯示

`resolvePassiveAbilityConfig(passiveId, level)` 依序套用：

```text
Lv1 baseEffects
→ Lv2
→ Lv3
→ Lv4
→ Lv5
```

只套用不高於角色目前等級的節點。等級必須是 1～5 的整數；被動沒有分支。解析結果必須完整、不可變且不再包含升級差異資料。

角色資訊、合成畫面與 Tooltip 使用同一份解析結果；顯示層級與文案規則見[資訊揭露與技能文案規格](./information_disclosure.md)：

- 一般說明只呈現目前等級已生效的完整結果。
- 能用一句說清楚就只寫一句；最多兩句，先核心效果、再特色機制。
- 升級預覽比較目前等級與下一級解析結果，只顯示本次變更。
- 升級結果可比較任意兩個實際等級，供一次跨多級時合併顯示所有差異。
- 完整成長由同一定義提供 Lv1～5 的按需查閱資料。
- 格式化函式從解析後數值產生文字，不在 React 複製倍率或持續時間。
- 正式效果缺少格式化支援時明確回報被動 ID 與 `effectId`，不得省略或顯示內部名稱。

新被動可以先存在完整定義中，但在戰鬥接線完成前不得加入招募與新技能發現使用的公開池。

---

# 6. 角色、怪物與戰鬥資料

角色存檔格式維持：

```text
CharacterData
├─ passiveAbilityId
└─ passiveAbilityProgress
   ├─ level
   └─ experience
```

不改動既有存檔欄位，也不把解析後效果複製進角色資料。

戰鬥輸入改為：

```text
PassiveAbilityLoadout
├─ id
└─ level

BattleCombatantSetup
└─ passiveAbilities[]
```

玩家角色由既有 ID 與等級建立一筆 loadout。怪物設定也保存 ID 與等級，不再只傳 ID 並隱含假設 Lv1；沒有被動的怪物使用空陣列。

建立 `CombatantState` 時：

1. 驗證所有 loadout。
2. 解析全部被動。
3. 建立 `PassiveCombatProfile`。
4. 一次套用最大生命、防禦、攻速與移速等基礎屬性修正。
5. 使用修正後最大生命建立 `currentHealth`。
6. 依被動設定建立初始技能進度及 runtime state。

`CombatantState` 不保存原始升級節點，也不在戰鬥中查詢完整被動設定陣列。

---

# 7. 被動戰鬥狀態

只有真正需要跨事件記憶的機制保存 runtime state：

```text
PassiveRuntimeState
├─ countersByEffectId
├─ armedEffectIds
├─ consumedEffectIds
└─ lastTriggeredGroupIdByEffectId
```

- `countersByEffectId`：熟練雙手的普攻計數、輕盈步伐的自主移動距離。
- `armedEffectIds`：精密校準等待下一次普通攻擊。
- `consumedEffectIds`：強健體魄與救援本能的每場一次效果。
- `lastTriggeredGroupIdByEffectId`：乘勝追擊記錄上一次已取得進度的行動或週期結算群組，避免同群組多次擊殺重複觸發。

所有 runtime state 在新戰鬥開始時建立，戰鬥結束後丟棄，不進入角色存檔。

不得為隱藏計數建立假 Buff；只有會參與持續時間、疊加、護盾或屬性查詢的效果才使用狀態系統。未來若出現目前三種記憶無法表達的新語意，再增加具型別 tracker，不先加入任意鍵值腳本。

---

# 8. 傷害上下文與結算

## 8.1 CombatDamageRequest

所有會受被動傷害條件影響的路徑必須取得明確上下文：

```text
CombatDamageRequest
├─ actionId
├─ sourceId
├─ targetId
├─ kind
└─ rawDamage
```

普通攻擊、主動技能、投射物、區域、週期狀態與被動追加傷害都必須提供 `kind`。不要求所有效果共用一個巨大 executor，但必須共用同一個傷害修正與最終傷害入口。

## 8.2 傷害順序

單次傷害依序處理：

1. 讀取來源與傷害種類。
2. 依傷害生效前的目標狀態判斷條件被動。
3. 套用來源的被動與狀態傷害修正。
4. 套用目標受到傷害修正與防禦。
5. 結算護盾、實際生命傷害與死亡。
6. 產生完整 `CombatDamageResult`。
7. 將結果交給被動 Reaction 與既有後續效果。

精密校準的主動技能倍率在生成投射物、區域或持續狀態所需的傷害快照時保存。乘勝追擊的低血條件在每次實際命中或週期結算前判定，因此不在投射物射出時鎖定目標生命。

## 8.3 同步傷害與擊殺歸屬

同一固定步長的近戰普通攻擊維持批次語意：

- 各攻擊先依同一份受擊前目標快照計算最終傷害。
- 再依穩定 action ID 套用護盾與生命結果。
- Reaction 在整批主要傷害完成後執行，鐵壁姿態不會回頭降低同批已成立的攻擊。
- 第一個使目標由存活變為死亡的傷害取得擊殺歸屬。
- 同一 action 即使擊殺多名敵人，乘勝追擊只觸發一次。

被動追加傷害標記為 `passive`，不算另一發普通攻擊、不增加熟練雙手計數，也不再次觸發同一個追加傷害。它仍可正常造成死亡與觸發其他合法的傷害後效果。

---

# 9. Reaction 執行順序與循環保護

被動 Reaction 不是全域發布訂閱系統。戰鬥只在明確接線點呼叫純函式 `executePassiveEffects`，並傳入具型別 context。

同一事件依下列順序處理：

1. 主要普通攻擊、主動技能、移動或傷害完成。
2. 建立傷害、移動、施放或擊殺 context。
3. 依 combatant instance ID、被動定義順序及 `effectId` 穩定排序。
4. 判斷 tracker、門檻與每場限制。
5. 執行傷害、治療、狀態或技能進度動作。
6. 更新 runtime state。
7. 產生顯示事件與死亡事件。

每個後續效果沿用 `BattleConfig.maximumSkillEffectExecutionsPerStep` 的共同預算。超出時拋出包含戰鬥、來源、被動 ID、`effectId` 與效果鏈的錯誤，不得無聲停止。

為避免循環：

- Reaction context 保存 `actionId` 與效果鏈。
- 同一行動內的同步傷害共用一個 reaction group ID；區域與持續效果的每次週期結算使用各自穩定的 group ID。
- 同一 `effectId` 不得在自己的效果鏈中再次觸發。
- 普攻追加傷害不產生新的普攻命中。
- 進度增加最高為完整技能條，不保存溢出。
- 低血自救與隊友救援不在致命傷害後復活單位。

---

# 10. 八個被動的設定映射

| 被動 | Modifier | Reaction 與共用動作 |
|---|---|---|
| 精密校準 | 主動技能傷害倍率 | 主動後武裝下一次普攻，命中時造成額外傷害 |
| 強健體魄 | 最大生命倍率 | 自身傷害後低血且存活時，治療一次 |
| 熟練雙手 | 普攻速度倍率 | 每第 4 次普攻命中造成額外傷害 |
| 鐵壁姿態 | 防禦倍率 | 受到普通攻擊傷害後套用減傷狀態 |
| 輕盈步伐 | 移動速度倍率 | 自主移動達指定距離後套用減傷狀態 |
| 沉著專注 | 冷卻倍率、技能進度最低值 | 戰鬥開始與消耗技能條時套用最低進度 |
| 乘勝追擊 | 目標低血條件傷害倍率 | 擊殺時增加技能進度，每個 action 最多一次 |
| 救援本能 | 無常駐修正 | 其他友軍傷害後低血且存活時，給予護盾並增加自身技能進度 |

所有列都只能依效果型別、觸發與動作執行。正式 service 不得出現上述八個被動 ID。

---

# 11. Config 與程式邊界

預計責任分層：

```text
src/configs/combat/passiveAbilities/
├─ passiveAbilityTypes.ts
├─ offensivePassiveDefinitions.ts
├─ defensivePassiveDefinitions.ts
├─ supportPassiveDefinitions.ts
└─ passiveAbilityDefinitions.ts

src/service/combat/passives/
├─ resolvePassiveAbilityConfig.ts
├─ validatePassiveAbilityDefinitions.ts
├─ passiveModifiers.ts
├─ passiveRuntimeState.ts
└─ executePassiveEffects.ts
```

`src/configs/combat/passiveAbilities.ts` 改為穩定公開入口，避免其他模組直接依賴分類檔。若實作後某檔案沒有獨立責任，應合併；不得為符合樹狀圖建立只轉傳資料的檔案。

Config 負責：

- 八個被動的所有正式數值。
- Lv1～5 升級、修正、觸發、目標、動作與狀態設定。
- 公開招募與新技能發現池。

Service 負責：

- 定義驗證、等級解析與 Profile 建立。
- 修正查詢、事件 context、runtime state 及效果執行。
- 不依被動 ID 或顯示名稱解讀規則。

React 與 PixiJS 只讀取解析後說明、戰鬥快照與事件，不參與被動效果計算。

---

# 12. 測試原則

- 新增功能先以行為測試重現，再完成最小實作。
- 測試從 config 讀取倍率、門檻、時間、距離與次數，不複製正式數值。
- Resolver 測試涵蓋八個被動的 Lv1～5、未知 ID、非法等級與錯誤 `effectId`。
- Modifier 測試分開驗證最大生命、防禦、攻速、移速、冷卻、主動傷害與低血傷害。
- 傷害路徑測試涵蓋近戰、遠程投射物、主動、區域、持續與被動追加傷害。
- Reaction 測試涵蓋計數重設、武裝刷新、每場一次、強制位移排除、同 action 多擊殺與多人同時瀕危。
- 狀態測試驗證被動減傷與護盾沿用既有刷新、持續時間及來源規則。
- 固定步長測試不得依賴真實時間、隨機結果、動畫或測試順序。
- 平衡情境依[被動能力升級規格](./passive_level.md)的八種情境建立。

不得為測試方便在正式 executor 加入測試專用被動 ID。測試可以注入局部、具型別的被動定義，證明新增「普攻觸發負面狀態」只需設定而不需被動 ID 程式分支。

---

# 13. 四次驗收

## 13.1 第一次：設定、等級解析與顯示

- 建立八個被動的 Lv1～5 定義、升級型別、解析器與驗證。
- 將被動 ID 與等級帶入玩家及怪物戰鬥 setup。
- Tooltip 與角色資訊改為解析目前等級結果。
- 乘勝追擊與救援本能先存在完整定義，不先加入公開池。

驗收：八個被動的所有合法等級都能解析；非法資料明確失敗；說明最多兩句且數值來自解析結果；戰鬥行為尚不要求完整生效。

## 13.2 第二次：常駐修正與共用傷害上下文

- 建立 `PassiveCombatProfile` 與 Modifier 查詢。
- 套用生命、防禦、攻速、移速、冷卻與傷害修正。
- 為普通攻擊、主動技能、投射物、區域、持續及被動傷害補齊共用上下文。
- 保留既有同時攻擊、護盾、控制解除與死亡順序。

驗收：六個既有 Lv1 被動都真的影響對應戰鬥數值；精密校準不提高治療與回血上限；各傷害路徑使用相同條件修正；既有主動技能與狀態回歸通過。

## 13.3 第三次：共用事件反應與原六種被動

- 建立 Reaction executor、計數、武裝與每場一次 runtime state。
- 共用額外傷害、治療、套用狀態與技能進度動作。
- 完成精密校準、強健體魄、熟練雙手、鐵壁姿態、輕盈步伐與沉著專注 Lv1～5。
- 以相同五維重測旋身斬 Lv1／Lv8 與不同被動組合。

驗收：第四擊、下一次普攻、低血自救、受普攻減傷、自主移動距離及開場／施放後技能進度都依文件生效，且沒有被動 ID 分支或隱藏 Buff 計數。

## 13.4 第四次：新增兩種與完整整合

- 完成乘勝追擊與救援本能 Lv1～5。
- 將兩者加入招募及新技能發現公開池。
- 完成同 action 多擊殺、多人同時瀕危、穩定排序及循環保護。
- 執行 Tooltip、合成、怪物、存檔相容、平衡情境與完整回歸。
- 刪除舊 `combatPassives.ts` 與所有廢棄接線。

驗收：八個被動都可取得並正確改變戰鬥；同一次行動多擊殺只取得一次進度；救援目標穩定；被動追加傷害不遞迴；新增測試用負面效果被動只需設定；測試、型別、Lint 與建置通過。

---

# 14. 完成條件

1. 八個被動的 Lv1～5 全部由設定解析，正式 service 沒有被動 ID 分支。
2. 戰鬥 setup 明確帶入被動 ID 與等級，角色存檔格式維持相容。
3. 被動等級只在建立戰鬥或顯示時解析，不在固定步長合併升級。
4. 最大生命、防禦、攻速、移速、冷卻與各類傷害都有單一明確修正入口。
5. 被動的減傷、護盾及未來負面效果共用既有狀態生命週期。
6. 計數、武裝與每場一次狀態可重現且不偽裝成顯示 Buff。
7. 被動追加效果具有共同執行預算、穩定順序及循環保護。
8. 角色資訊、合成預覽與戰鬥使用同一份被動定義與等級解析。
9. 正式數值只存在 `src/configs`，測試不複製設定數字。
10. 每個檔案只有唯一責任且低於 500 行，沒有新增套件、平行系統、未使用程式或過時文件。
