# 廉洁考评系统——违规处理全链路数据流说明

## 一、系统总览

本系统围绕"廉洁从业九项准则"构建了一套从违规登记到预警触发的完整考评链路。核心数据流经五个环节：

```
违规登记 → 确认扣分 → 个人分汇聚 → 科室分重算 → 预警/谈话挂起
```

系统存在两条并行的分数计算路径：

| 路径 | 触发时机 | 作用 | 核心入口 |
|------|---------|------|---------|
| **实时扣分路径** | 单条违规确认时即时执行 | 维护 `Staff.totalScore` 和 `Department.totalScore` 的实时值 | `confirmViolationAndDeduct()` |
| **周期考评路径** | 管理员手动触发周期计算 | 生成 `PeriodSummary`，判定等级/黄红牌/谈话 | `POST /period-evaluations/periods/:periodId/calculate` |

---

## 二、环节一：违规记录登记

**负责模块**：[violationRecords.js](file:///Users/ding/Documents/SOLOCODE%203/0610/macmini/zj-00225-cleanduty-4/src/routes/violationRecords.js) — `POST /`

### 登记时做了什么

1. 接收请求体，包含 `staffId`、`deductionScore`、`violationTime`、`ruleItemId`、`violationType` 等字段
2. 若传了 `staffId`，自动从 `Staff` 表查出该人员的 `departmentId` 填入记录
3. 若未显式传 `periodId`，则根据 `violationTime` 的年月推算所属季度，从 `IntegrityPeriod` 表匹配出对应周期 ID
4. 自动生成编号 `recordNo`（格式 `WX{年月}{4位随机数}`）
5. 创建 `ViolationRecord`，初始状态为 `"待核实"`，`isDeducted: false`

### 关键：此时不扣分

登记环节仅录入数据，**不会修改任何人的分数或状态**。扣分必须走后续的"确认"操作。

---

## 三、环节二：确认扣分——对照九项准则扣分

**负责模块**：

- 路由层：[violationRecords.js](file:///Users/ding/Documents/SOLOCODE%203/0610/macmini/zj-00225-cleanduty-4/src/routes/violationRecords.js) — `POST /:id/confirm`
- 核心逻辑：[assessmentChain.js](file:///Users/ding/Documents/SOLOCODE%203/0610/macmini/zj-00225-cleanduty-4/src/services/assessmentChain.js) — `confirmViolationAndDeduct()`

### 九项准则数据结构

九项准则存储在 `RuleItem` 表中（种子数据见 [ruleItems.js](file:///Users/ding/Documents/SOLOCODE%203/0610/macmini/zj-00225-cleanduty-4/src/seeders/ruleItems.js)），每条 `RuleItem` 包含：

| 字段 | 含义 |
|------|------|
| `ruleNumber` | 准则编号（1-9） |
| `ruleTitle` | 准则标题，如"合法按劳取酬，不接受商业提成" |
| `itemTitle` | 细项标题，如"不接受药品、器械等商业提成" |
| `maxScore` | 该细项的满分/最大扣分值 |
| `deductionRule` | 扣分规则文字描述，如"发现一次扣10分，情节严重的扣15分并立案" |

九项准则及其细项分布如下：

| 准则编号 | 准则标题 | 细项数 | 各细项 maxScore |
|---------|---------|-------|----------------|
| 1 | 合法按劳取酬，不接受商业提成 | 2 | 15, 10 |
| 2 | 严守诚信原则，不参与欺诈骗保 | 1 | 15 |
| 3 | 依据规范行医，不实施过度诊疗 | 2 | 10, 10 |
| 4 | 遵守工作规程，不违规接受捐赠 | 1 | 10 |
| 5 | 恪守保密准则，不泄露患者隐私 | 1 | 10 |
| 6 | 服从诊疗需要，不牟利转介患者 | 1 | 10 |
| 7 | 维护诊疗秩序，不破坏就医公平 | 1 | 5 |
| 8 | 共建和谐关系，不收受患方红包 | 2 | 15, 5 |
| 9 | 恪守交往底线，不收受企业回扣 | 3 | 15, 10, 10 |

### 扣分如何与准则条目对应

`ViolationRecord` 通过 `ruleItemId` 外键关联到具体的 `RuleItem`。登记违规时，操作者选择该违规触犯了九项准则中的哪一条细项，`ruleItemId` 即被写入记录。

### 扣分值的确定

扣分值 `deductionScore` 的确定方式有两种：

1. **登记时预设**：在 `POST /violation-records` 时由请求体直接传入 `deductionScore`
2. **确认时覆写**：在 `POST /:id/confirm` 时可通过请求体传入 `deductionScore` 覆盖原值

`RuleItem.deductionRule` 仅为文字描述，供操作者参考，**系统不会自动从 `deductionRule` 中解析出扣分值**。实际扣多少分由人工判定并填入。

### 确认扣分的完整事务（`confirmViolationAndDeduct`）

```
confirmViolationAndDeduct(recordId, { handleResult, deductionScore })
│
├── 1. 查找 ViolationRecord（加行锁）
│   └── 若不存在 → 抛出 VIOLATION_NOT_FOUND
│   └── 若 isDeducted 已为 true → 抛出 ALREADY_DEDUCTED
│
├── 2. 确定最终扣分值
│   └── finalDeduction = deductionScore（参数） || record.deductionScore || 0
│
├── 3. 查找关联 Staff（加行锁）
│   └── 计算新分数：newScore = Math.max(0, staff.totalScore - finalDeduction)
│   └── 违规次数 +1：newViolationCount = staff.violationCount + 1
│   └── 解析新状态：
│       ├── archiveStatus = resolveArchiveStatus(newScore)
│       └── isUnderWarning = resolveIsUnderWarning(newScore)
│   └── 更新 Staff：totalScore, violationCount, archiveStatus, isUnderWarning
│
├── 4. 重算科室平均分
│   └── recalculateDepartmentAvg(staff.departmentId, t)
│
└── 5. 更新违规记录
    └── status = "已确认", deductionScore = finalDeduction,
        isDeducted = true, handleResult, handleTime = now
```

整个操作包裹在一个数据库事务中，保证扣分、状态变更、科室重算的原子性。

---

## 四、环节三：个人廉洁档案总分汇聚

**负责模块**：[assessmentChain.js](file:///Users/ding/Documents/SOLOCODE%203/0610/macmini/zj-00225-cleanduty-4/src/services/assessmentChain.js)

### 两个汇聚通道

#### 通道 A：实时汇聚（confirmViolationAndDeduct）

每确认一条违规，立即从 `Staff.totalScore` 中扣减，公式：

```
newTotalScore = Math.max(0, staff.totalScore - finalDeduction)
```

`Staff.totalScore` 初始值为 100，所有已确认违规的扣分值累加扣减。

#### 通道 B：周期考评汇聚（POST /period-evaluations/periods/:periodId/calculate）

周期考评时，系统重新从违规记录出发计算每个人的得分，写入 `PeriodSummary` 表。流程如下：

```
对于每个在职人员 staff：
│
├── 1. 筛选该人员在本周期内的已确认违规
│   └── 条件：periodId 匹配 OR violationTime 在 [startDate, endDate] 范围内
│   └── 且 status ∈ ["已确认", "已处理"]，isDeducted = true
│
├── 2. 按准则编号分组计算 ruleScores
│   └── 对每个 ruleNumber：
│       ├── 找出该编号下所有 RuleItem
│       ├── 算出 maxScore 之和（该准则满分）
│       ├── 筛出命中该编号的违规记录
│       ├── 算出 deduction 之和（该准则扣分）
│       └── actualScore = Math.max(0, maxScore - deduction)
│
├── 3. 汇总扣分
│   └── totalDeduction = 所有违规 deductionScore 之和
│   └── selfCheckDeduction = 来源为"自查"的扣分之和
│   └── mutualCheckDeduction = 来源为"科室互查"的扣分之和
│
├── 4. 计算终分
│   └── initialScore = 100
│   └── finalScore = Math.max(0, 100 - totalDeduction)
│
├── 5. 判定等级与黄红牌
│   └── integrityLevel = resolveIntegrityLevel(finalScore)
│   └── warningCard = calculateWarningCard(finalScore)
│
├── 6. 判定考评是否通过
│   └── 若未签署承诺书 → evaluationStatus = "不予通过"
│   └── 否则 → evaluationStatus = "已通过"
│
└── 7. 写入 PeriodSummary（create 或 update）
```

### 两条通道的分数关系

- **通道 A 的 `Staff.totalScore`** 是实时累减值，每次确认违规立即扣减
- **通道 B 的 `PeriodSummary.finalScore`** 是周期内独立重算值，公式 `100 - 该周期总扣分`
- 两者可能不一致：因为 `Staff.totalScore` 扣减的是全部历史已确认违规，而 `PeriodSummary.finalScore` 只看当前周期内的违规

---

## 五、环节四：科室平均分与排名重算

**负责模块**：[assessmentChain.js](file:///Users/ding/Documents/SOLOCODE%203/0610/macmini/zj-00225-cleanduty-4/src/services/assessmentChain.js) — `recalculateDepartmentAvg()`

### 实时重算（每次扣分后自动触发）

在 `confirmViolationAndDeduct` 事务内，人员分数更新后立即调用：

```
recalculateDepartmentAvg(departmentId, transaction)
│
├── 查出该科室所有 isActive = true 的 Staff
├── avgScore = Math.round(所有人员 totalScore 之和 / 人数)
│   └── 若无人员，avgScore = 100
├── 查出 Department 记录
└── 若 avgScore !== dept.totalScore → 更新 dept.totalScore = avgScore
```

同样的重算逻辑也在以下场景触发：
- [staff.js](file:///Users/ding/Documents/SOLOCODE%203/0610/macmini/zj-00225-cleanduty-4/src/routes/staff.js) — `PUT /:id` 修改人员信息时
- [assessmentChain.js](file:///Users/ding/Documents/SOLOCODE%203/0610/macmini/zj-00225-cleanduty-4/src/services/assessmentChain.js) — `ensureStaffConsistency()` 一致性校验时

### 排名计算

排名不在数据库中持久化，而是查询时实时计算，有两种模式：

**模式 1：按平均分排名**（`GET /statistics/department-ranking?rankBy=score`）
- 直接按 `Department.totalScore` 降序排列

**模式 2：按红黄牌排名**（`GET /statistics/department-ranking?rankBy=card` 或 `GET /period-evaluations/department-ranking-by-cards`）
- 从 `PeriodSummary` 聚合各科室的红牌数、黄牌数
- 计算 `cardPenalty = redCardCount × 3 + yellowCardCount × 1`
- 排序优先级：
  1. `cardPenalty` 升序（牌罚分越少排名越前）
  2. `redCardCount` 升序
  3. `yellowCardCount` 升序
  4. `avgScore` 降序

---

## 六、环节五：红线预警与谈话提醒自动挂起

**负责模块**：

- 实时预警：[assessmentChain.js](file:///Users/ding/Documents/SOLOCODE%203/0610/macmini/zj-00225-cleanduty-4/src/services/assessmentChain.js) — `resolveArchiveStatus()` / `resolveIsUnderWarning()`
- 周期预警与谈话：[periodEvaluations.js](file:///Users/ding/Documents/SOLOCODE%203/0610/macmini/zj-00225-cleanduty-4/src/routes/periodEvaluations.js) — `POST /periods/:periodId/calculate`

### 红线阈值体系

```javascript
THRESHOLDS = {
  EXCELLENT: 90,   // ≥90 → 优秀
  GOOD: 80,        // ≥80 → 良好
  AVERAGE: 70,     // ≥70 → 一般
  WARNING: 60,     // ≥60 → 预警
                     // <60 → 重点关注
}

YELLOW_CARD_SCORE = 80   // ≤80 → 黄牌
RED_CARD_SCORE    = 60   // ≤60 → 红牌
```

### 实时预警（在确认扣分时同步判定）

| 函数 | 判定逻辑 |
|------|---------|
| `resolveArchiveStatus(score)` | ≥80 → "正常"；≥60 → "预警"；<60 → "重点关注" |
| `resolveIsUnderWarning(score)` | <80 → true；否则 false |

确认违规扣分后，这两个值同步写入 `Staff` 表的 `archiveStatus` 和 `isUnderWarning` 字段。

### 周期考评预警与黄红牌

在周期计算时，对每人的 `finalScore` 判定黄红牌：

```
calculateWarningCard(finalScore)
├── finalScore ≤ 60  →  "红牌"
├── finalScore ≤ 80  →  "黄牌"
└── 其他              →  "无"
```

### 等级/黄红牌变更日志

每次周期计算后，系统比对本次结果与上一次 `PeriodSummary` 的记录，若发生变化则写入 `LevelChangeLog`：

| 变更类型 | 触发条件 |
|---------|---------|
| 等级变更 | integrityLevel 与上次不同 |
| 黄牌挂出 | warningCard 从非黄牌变为"黄牌" |
| 红牌挂出 | warningCard 变为"红牌" |
| 黄牌解除 | warningCard 从"黄牌"变为"无" |
| 红牌解除 | warningCard 从"红牌"变为"无" |

### 谈话提醒自动挂起

当周期考评判定 `warningCard === "红牌"` 时，`needTalk = true`。此时系统自动执行：

```
needTalk === true 且 summary.talkTriggered === false
│
├── 1. 写入 LevelChangeLog
│   └── changeType = "进入谈话名单"
│   └── changeReason = "周期考评挂红牌，自动进入谈话名单"
│
├── 2. 检查是否已有 TalkRecord
│   └── 查找 periodSummaryId 匹配且 status ∈ ["待谈话","谈话完成","整改中"] 的记录
│
├── 3. 若无已有谈话记录 → 创建 TalkRecord
│   └── talkType = "警示谈话"
│   └── talkLevel = "严重"
│   └── talkReason = "【{周期名}】周期廉洁考评得分{X}，挂红牌，需进行警示谈话"
│   └── status = "待谈话"
│
└── 4. 标记 summary.talkTriggered = true（防止重复创建）
```

### 谈话记录的生命周期

```
待谈话 → 谈话完成 → 整改中 → 已完成
   │         │         │
   │    complete-talk  start-rectification
   │                    │
   │               complete-rectification
   │               └── 同时可能更新 Staff 的 archiveStatus/isUnderWarning
```

---

## 七、违规处理数据流向图

```
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│                           违规处理数据流向图                                               │
└─────────────────────────────────────────────────────────────────────────────────────────┘

  ① 登记违规                          ② 确认扣分
 ┌──────────┐  POST /violation-records ┌──────────┐  POST /:id/confirm  ┌──────────────────┐
 │  前端表单  │ ──────────────────────→ │  路由层   │ ──────────────────→│ confirmViolation  │
 │          │  staffId, ruleItemId,     │violation  │  handleResult,     │  AndDeduct()      │
 │          │  deductionScore, ...      │Records.js │  deductionScore    │ assessmentChain.js│
 └──────────┘                          └──────────┘                     └────────┬─────────┘
                                                                                │
                                         ┌──────────────────────────────────────┤
                                         │ 事务内                               │
                                         ▼                                      ▼
                              ┌──────────────────┐                   ┌─────────────────────┐
                              │ ViolationRecord  │                   │      Staff 表        │
                              │ status→"已确认"   │                   │ totalScore -= 扣分    │
                              │ isDeducted→true   │                   │ violationCount += 1  │
                              │ deductionScore确定 │                   │ archiveStatus 重算    │
                              └──────────────────┘                   │ isUnderWarning 重算   │
                                                                    └──────────┬──────────┘
                                                                               │
                                                                               ▼
                                                                    ┌─────────────────────┐
                                                                    │   Department 表      │
                                                                    │ totalScore = 平均分   │
                                                                    │ recalculateDeptAvg() │
                                                                    └─────────────────────┘


  ③ 周期考评（独立通道）
 ┌──────────┐  POST /periods/:periodId/calculate
 │  管理员   │ ──────────────────────────────────────────────────────────────────────────→
 │  触发     │
 └──────────┘
                ┌────────────────────────────────────────────────────────────────────────┐
                │  对每个在职人员：                                                       │
                │                                                                      │
                │  ViolationRecord ──→ 按 ruleItemId 关联 RuleItem                      │
                │        │                    │                                          │
                │        │  按 ruleNumber     │  提供 ruleTitle, maxScore               │
                │        │  分组              │                                          │
                │        ▼                    ▼                                          │
                │  ┌─────────────────────────────────┐                                  │
                │  │ ruleScores (JSON)                │                                  │
                │  │ { ruleNumber → {                 │                                  │
                │  │     ruleTitle, maxScore,         │                                  │
                │  │     deduction, actualScore,       │                                  │
                │  │     violationCount                │                                  │
                │  │   }                               │                                  │
                │  │ }                                 │                                  │
                │  └──────────────┬──────────────────┘                                  │
                │                 │                                                     │
                │                 ▼                                                     │
                │  ┌─────────────────────────────────┐                                  │
                │  │ PeriodSummary                    │                                  │
                │  │ finalScore = 100 - totalDeduction│                                  │
                │  │ integrityLevel = resolveLevel()  │                                  │
                │  │ warningCard = calculateCard()    │                                  │
                │  │ needTalk = (warningCard=="红牌")  │                                  │
                │  └──────────────┬──────────────────┘                                  │
                │                 │                                                     │
                │       ┌─────────┴──────────┐                                         │
                │       │ 等级/牌面有变化？    │                                         │
                │       └────┬──────────┬────┘                                         │
                │            │          │                                               │
                │       有变化      needTalk && !talkTriggered                          │
                │            │          │                                               │
                │            ▼          ▼                                               │
                │   LevelChangeLog   TalkRecord 自动创建                                │
                │   (等级变更/        (talkType="警示谈话"                               │
                │    黄牌挂出/         talkLevel="严重"                                  │
                │    红牌挂出/         status="待谈话")                                   │
                │    解除等)           + LevelChangeLog                                  │
                │                      ("进入谈话名单")                                  │
                └────────────────────────────────────────────────────────────────────────┘
```

---

## 八、人员廉洁状态流转图

```
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│                          人员廉洁状态流转图                                               │
└─────────────────────────────────────────────────────────────────────────────────────────┘

  初始状态
  ┌────────────────────────────────────┐
  │ Staff.totalScore = 100             │
  │ Staff.archiveStatus = "正常"        │
  │ Staff.isUnderWarning = false        │
  │ Staff.violationCount = 0            │
  └───────────────┬────────────────────┘
                  │
                  │ 确认违规扣分 (confirmViolationAndDeduct)
                  │ totalScore -= deductionScore
                  ▼
         ┌───────────────┐
         │  分数落在哪段？  │
         └──┬─────┬──────┬─────┬──────┐
            │     │      │     │      │
        ≥90分  ≥80分  ≥70分  ≥60分  <60分
            │     │      │     │      │
            ▼     ▼      ▼     ▼      ▼
         ┌─────┐┌─────┐┌─────┐┌─────┐┌───────┐
         │优秀  ││良好  ││一般  ││预警  ││重点关注│
         └──┬──┘└──┬──┘└──┬──┘└──┬──┘└───┬───┘
            │      │      │      │       │
            │      │      │      │       │
            ▼      ▼      ▼      ▼       ▼
         ┌─────────────────────────────────────────┐
         │  archiveStatus 判定（实时路径）            │
         │                                         │
         │  ≥80  →  "正常"                          │
         │  ≥60  →  "预警"                          │
         │  <60  →  "重点关注"                      │
         │                                         │
         │  isUnderWarning 判定                     │
         │  <80  →  true                            │
         │  ≥80  →  false                           │
         └─────────────────────────────────────────┘


  ─── 周期考评路径（独立判定） ───

  PeriodSummary.finalScore
            │
            ▼
  ┌─────────────────────────────────────┐
  │  integrityLevel 判定                 │
  │  ≥90 → "优秀"                        │
  │  ≥80 → "良好"                        │
  │  ≥70 → "一般"                        │
  │  ≥60 → "预警"                        │
  │  <60 → "重点关注"                    │
  └──────────────┬──────────────────────┘
                 │
                 ▼
  ┌─────────────────────────────────────┐
  │  warningCard 判定                    │
  │  ≤60 → "红牌"  ←── 触发 needTalk    │
  │  ≤80 → "黄牌"                        │
  │  其他 → "无"                          │
  └──────────────┬──────────────────────┘
                 │
       ┌─────────┴─────────┐
       │                   │
  warningCard变化?    needTalk=true && !talkTriggered?
       │                   │
       ▼                   ▼
  LevelChangeLog      ┌──────────────────────────────┐
  (等级变更/          │ 自动创建 TalkRecord            │
   黄牌挂出/          │ talkType = "警示谈话"          │
   红牌挂出/          │ talkLevel = "严重"             │
   解除等)            │ status = "待谈话"              │
                     │                                │
                     │ + LevelChangeLog               │
                     │   changeType = "进入谈话名单"   │
                     │                                │
                     │ + summary.talkTriggered = true  │
                     └──────────────┬─────────────────┘
                                    │
                                    ▼
                     ┌──────────────────────────────┐
                     │  谈话记录流转                   │
                     │                              │
                     │  "待谈话" ──→ "谈话完成"       │
                     │    complete-talk              │
                     │        │                      │
                     │        ▼                      │
                     │  "整改中" ──→ "已完成"         │
                     │  start-rectification          │
                     │  complete-rectification       │
                     │  └── 可能更新 Staff 状态        │
                     └──────────────────────────────┘
```

---

## 九、各环节职责与传值关系汇总

| 环节 | 负责文件 | 核心函数/接口 | 输入 | 输出 | 传给下一环节的值 |
|------|---------|-------------|------|------|---------------|
| ① 违规登记 | violationRecords.js | `POST /` | staffId, ruleItemId, deductionScore, violationType, violationTime... | ViolationRecord（status="待核实", isDeducted=false） | recordId → 确认扣分 |
| ② 确认扣分 | violationRecords.js → assessmentChain.js | `POST /:id/confirm` → `confirmViolationAndDeduct()` | recordId, handleResult, deductionScore | ViolationRecord（status="已确认", isDeducted=true） | deductionScore → Staff.totalScore 扣减 |
| ③ 个人分汇聚 | assessmentChain.js | `confirmViolationAndDeduct()` 内部 | finalDeduction | Staff.totalScore, violationCount, archiveStatus, isUnderWarning | staff.departmentId → 科室重算 |
| ④ 科室分重算 | assessmentChain.js | `recalculateDepartmentAvg()` | departmentId | Department.totalScore（= 科室全员平均分） | Department.totalScore → 排名查询时使用 |
| ⑤ 预警/谈话 | assessmentChain.js（实时）+ periodEvaluations.js（周期） | `resolveArchiveStatus()` / `calculateWarningCard()` / 周期计算逻辑 | score / finalScore | archiveStatus, isUnderWarning, warningCard, needTalk, TalkRecord | TalkRecord.talkNo → 谈话管理 |

---

## 十、关键设计要点

1. **事务一致性**：`confirmViolationAndDeduct` 将扣分、状态更新、科室重算包裹在单个事务中，确保不会出现"分扣了但科室没更新"的中间态。

2. **幂等保护**：`isDeducted` 标志位防止同一违规被重复扣分；`talkTriggered` 防止同一周期汇总被重复创建谈话记录。

3. **双通道并存**：实时通道维护 `Staff.totalScore`（用于日常查询和预警），周期通道维护 `PeriodSummary.finalScore`（用于周期考评报告和黄红牌判定）。两者的扣分源数据相同（`ViolationRecord`），但计算范围不同——前者是全量历史，后者是单周期。

4. **扣分值人工确定**：`RuleItem.deductionRule` 是参考性文字，系统不会自动从中解析扣分值。实际扣分由操作者在登记或确认时手动填写，`RuleItem.maxScore` 仅作为上限参考。

5. **科室排名按需计算**：`Department.rank` 字段存在于模型中但未被持久化写入，排名在查询时根据 `totalScore` 或 `cardPenalty` 实时排序。
