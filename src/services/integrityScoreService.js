const {
  sequelize,
  Staff,
  Department,
  ViolationRecord,
  PeriodSummary,
  LevelChangeLog,
  TalkRecord,
  RuleItem,
  IntegrityCommitment,
  IntegrityPeriod,
} = require("../models");
const { Op } = require("sequelize");

const THRESHOLDS = {
  EXCELLENT: 90,
  GOOD: 80,
  AVERAGE: 70,
  WARNING: 60,
};

const YELLOW_CARD_SCORE = THRESHOLDS.WARNING + 20;
const RED_CARD_SCORE = THRESHOLDS.WARNING;

// ========== 纯计算函数（无副作用） ==========

function resolveIntegrityLevel(score) {
  if (score >= THRESHOLDS.EXCELLENT) return "优秀";
  if (score >= THRESHOLDS.GOOD) return "良好";
  if (score >= THRESHOLDS.AVERAGE) return "一般";
  if (score >= THRESHOLDS.WARNING) return "预警";
  return "重点关注";
}

function resolveArchiveStatus(score) {
  if (score >= THRESHOLDS.GOOD) return "正常";
  if (score >= THRESHOLDS.WARNING) return "预警";
  return "重点关注";
}

function resolveIsUnderWarning(score) {
  return score < THRESHOLDS.GOOD;
}

function calculateWarningCard(score) {
  if (score <= RED_CARD_SCORE) return "红牌";
  if (score <= YELLOW_CARD_SCORE) return "黄牌";
  return "无";
}

function calculateFinalScore(initialScore, totalDeduction) {
  return Math.max(0, initialScore - totalDeduction);
}

function calculateRuleScores(violations, ruleItems) {
  const ruleNumbers = [...new Set(ruleItems.map((r) => r.ruleNumber))];
  const ruleScores = {};

  for (const rn of ruleNumbers) {
    const ruleItemsOfRN = ruleItems.filter((r) => r.ruleNumber === rn);
    const maxPossible = ruleItemsOfRN.reduce(
      (s, r) => s + (r.maxScore || 0),
      0,
    );
    const violationsOfRN = violations.filter((v) => {
      const ri = ruleItems.find((r) => r.id === v.ruleItemId);
      return ri && ri.ruleNumber === rn;
    });
    const deductOfRN = violationsOfRN.reduce(
      (s, v) => s + (v.deductionScore || 0),
      0,
    );
    ruleScores[rn] = {
      ruleNumber: rn,
      ruleTitle: ruleItemsOfRN[0]?.ruleTitle || "",
      maxScore: maxPossible,
      deduction: deductOfRN,
      actualScore: Math.max(0, maxPossible - deductOfRN),
      violationCount: violationsOfRN.length,
    };
  }

  return ruleScores;
}

function calculateDeductionBreakdown(violations) {
  let selfCheckDeduction = 0;
  let mutualCheckDeduction = 0;
  let totalDeduction = 0;

  for (const v of violations) {
    const deduct = v.deductionScore || 0;
    totalDeduction += deduct;
    if (v.sourceType === "自查") {
      selfCheckDeduction += deduct;
    } else if (v.sourceType === "科室互查") {
      mutualCheckDeduction += deduct;
    }
  }

  return { totalDeduction, selfCheckDeduction, mutualCheckDeduction };
}

function calculateDepartmentAvgScore(staffList) {
  if (staffList.length === 0) return 100;
  const total = staffList.reduce((sum, s) => sum + s.totalScore, 0);
  return Math.round(total / staffList.length);
}

function calculateScoreDistribution(staffList) {
  const distribution = {
    excellent: 0,
    good: 0,
    average: 0,
    warning: 0,
    poor: 0,
  };

  staffList.forEach((s) => {
    const score = s.totalScore;
    if (score >= THRESHOLDS.EXCELLENT) distribution.excellent++;
    else if (score >= THRESHOLDS.GOOD) distribution.good++;
    else if (score >= THRESHOLDS.AVERAGE) distribution.average++;
    else if (score >= THRESHOLDS.WARNING) distribution.warning++;
    else distribution.poor++;
  });

  return distribution;
}

function calculateDepartmentRankingByCard(summaries, limit) {
  const deptMap = {};

  for (const s of summaries) {
    if (!s.department) continue;
    const deptId = s.department.id;
    if (!deptMap[deptId]) {
      deptMap[deptId] = {
        departmentId: deptId,
        departmentName: s.department.name,
        director: s.department.director,
        staffCount: 0,
        redCardCount: 0,
        yellowCardCount: 0,
        noCardCount: 0,
        avgScore: 0,
        totalScore: 0,
        uncommittedCount: 0,
        warningCount: 0,
      };
    }
    deptMap[deptId].staffCount++;
    deptMap[deptId].totalScore += s.finalScore;
    if (s.warningCard === "红牌") {
      deptMap[deptId].redCardCount++;
      deptMap[deptId].warningCount++;
    } else if (s.warningCard === "黄牌") {
      deptMap[deptId].yellowCardCount++;
      deptMap[deptId].warningCount++;
    } else {
      deptMap[deptId].noCardCount++;
    }
    if (!s.commitmentPassed) deptMap[deptId].uncommittedCount++;
  }

  const result = Object.values(deptMap)
    .map((d) => ({
      ...d,
      avgScore:
        d.staffCount > 0 ? Math.round(d.totalScore / d.staffCount) : 0,
      cardPenalty: d.redCardCount * 3 + d.yellowCardCount * 1,
    }))
    .sort((a, b) => {
      if (a.cardPenalty !== b.cardPenalty)
        return a.cardPenalty - b.cardPenalty;
      if (b.redCardCount !== a.redCardCount)
        return a.redCardCount - b.redCardCount;
      if (b.yellowCardCount !== a.yellowCardCount)
        return a.yellowCardCount - b.yellowCardCount;
      return b.avgScore - a.avgScore;
    });

  if (limit) {
    return result.slice(0, parseInt(limit));
  }
  return result;
}

function generateNo(prefix) {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const random = Math.floor(Math.random() * 10000)
    .toString()
    .padStart(4, "0");
  return `${prefix}${year}${month}${random}`;
}

// ========== 领域操作（有副作用，操作数据库） ==========

async function syncStaffArchiveStatus(staff, transaction) {
  const newArchiveStatus = resolveArchiveStatus(staff.totalScore);
  const newIsUnderWarning = resolveIsUnderWarning(staff.totalScore);

  if (
    staff.archiveStatus !== newArchiveStatus ||
    staff.isUnderWarning !== newIsUnderWarning
  ) {
    await staff.update(
      { archiveStatus: newArchiveStatus, isUnderWarning: newIsUnderWarning },
      { transaction },
    );
  }
}

async function recalculateDepartmentAvg(departmentId, transaction) {
  const deptStaff = await Staff.findAll({
    where: { departmentId, isActive: true },
    transaction,
  });
  const avgScore =
    deptStaff.length > 0
      ? Math.round(
          deptStaff.reduce((sum, s) => sum + s.totalScore, 0) /
            deptStaff.length,
        )
      : 100;

  const dept = await Department.findByPk(departmentId, { transaction });
  if (dept && dept.totalScore !== avgScore) {
    await dept.update({ totalScore: avgScore }, { transaction });
  }
  return avgScore;
}

async function confirmViolationAndDeduct(recordId, options = {}) {
  const { handleResult, deductionScore } = options;

  const result = await sequelize.transaction(async (t) => {
    const record = await ViolationRecord.findByPk(recordId, {
      transaction: t,
      lock: true,
    });

    if (!record) {
      throw new Error("VIOLATION_NOT_FOUND");
    }

    if (record.isDeducted) {
      throw new Error("ALREADY_DEDUCTED");
    }

    const finalDeduction = deductionScore || record.deductionScore || 0;

    if (record.staffId) {
      const staff = await Staff.findByPk(record.staffId, {
        transaction: t,
        lock: true,
      });

      if (staff) {
        const newScore = Math.max(0, staff.totalScore - finalDeduction);
        const newViolationCount = staff.violationCount + 1;
        const newArchiveStatus = resolveArchiveStatus(newScore);
        const newIsUnderWarning = resolveIsUnderWarning(newScore);

        await staff.update(
          {
            totalScore: newScore,
            violationCount: newViolationCount,
            archiveStatus: newArchiveStatus,
            isUnderWarning: newIsUnderWarning,
          },
          { transaction: t },
        );

        if (staff.departmentId) {
          await recalculateDepartmentAvg(staff.departmentId, t);
        }
      }
    }

    await record.update(
      {
        status: "已确认",
        deductionScore: finalDeduction,
        isDeducted: true,
        handleResult: handleResult || record.handleResult,
        handleTime: new Date(),
      },
      { transaction: t },
    );

    return record;
  });

  return result;
}

async function ensureStaffConsistency(staffId, transaction) {
  const t = transaction || (await sequelize.transaction());
  const shouldCommit = !transaction;

  try {
    const staff = await Staff.findByPk(staffId, {
      transaction: t,
      lock: true,
    });

    if (!staff) {
      if (shouldCommit) await t.commit();
      return null;
    }

    await syncStaffArchiveStatus(staff, t);

    if (staff.departmentId) {
      await recalculateDepartmentAvg(staff.departmentId, t);
    }

    if (shouldCommit) await t.commit();
    return staff;
  } catch (error) {
    if (shouldCommit) await t.rollback();
    throw error;
  }
}

async function updateStaffAfterRectification(staffId) {
  const staff = await Staff.findByPk(staffId);
  if (!staff) return null;

  if (staff.totalScore > 70) {
    let archiveStatus = "正常";
    let isUnderWarning = false;
    if (staff.totalScore <= 70) {
      archiveStatus = "重点关注";
      isUnderWarning = true;
    } else if (staff.totalScore <= 80) {
      archiveStatus = "预警";
      isUnderWarning = true;
    }
    await staff.update({ archiveStatus, isUnderWarning });
  }

  return staff;
}

async function calculateStaffPeriodSummary(
  staff,
  period,
  violations,
  commitments,
  ruleItems,
) {
  const staffViolations = violations.filter((v) => v.staffId === staff.id);
  const staffCommitment = commitments.find((c) => c.staffId === staff.id);

  const ruleScores = calculateRuleScores(staffViolations, ruleItems);
  const { totalDeduction, selfCheckDeduction, mutualCheckDeduction } =
    calculateDeductionBreakdown(staffViolations);

  const initialScore = 100;
  const finalScore = calculateFinalScore(initialScore, totalDeduction);
  const integrityLevel = resolveIntegrityLevel(finalScore);
  const warningCard = calculateWarningCard(finalScore);

  const hasCommitment = !!staffCommitment;
  const commitmentPassed =
    hasCommitment && staffCommitment.signStatus === "已签署";

  let evaluationStatus = "已通过";
  if (!commitmentPassed) {
    evaluationStatus = "不予通过";
  }

  const needTalk = warningCard === "红牌";

  return {
    ruleScores,
    selfCheckDeduction,
    mutualCheckDeduction,
    totalDeduction,
    initialScore,
    finalScore,
    integrityLevel,
    warningCard,
    hasCommitment,
    commitmentPassed,
    evaluationStatus,
    needTalk,
    violationCount: staffViolations.length,
  };
}

async function handleLevelChangeLogs(
  periodId,
  staff,
  previousSummary,
  newData,
  operatorInfo = {},
) {
  const { operatorId, operatorName } = operatorInfo;
  const { integrityLevel, warningCard, finalScore } = newData;
  const previousLevel = previousSummary?.integrityLevel;
  const previousCard = previousSummary?.warningCard;

  const logs = [];

  if (previousLevel && previousLevel !== integrityLevel) {
    logs.push({
      periodId,
      staffId: staff.id,
      departmentId: staff.departmentId,
      changeType: "等级变更",
      previousLevel,
      newLevel: integrityLevel,
      previousCard,
      newCard: warningCard,
      changeReason: `周期考评计算，得分${finalScore}，等级由${previousLevel}变更为${integrityLevel}`,
      operatorId,
      operatorName,
    });
  }

  if (previousCard !== warningCard) {
    if (warningCard === "黄牌" && previousCard !== "黄牌") {
      logs.push({
        periodId,
        staffId: staff.id,
        departmentId: staff.departmentId,
        changeType: "黄牌挂出",
        previousLevel,
        newLevel: integrityLevel,
        previousCard,
        newCard: "黄牌",
        changeReason: `周期考评得分${finalScore}，达到黄牌标准（≤${YELLOW_CARD_SCORE}分）`,
        operatorId,
        operatorName,
      });
    } else if (warningCard === "红牌") {
      logs.push({
        periodId,
        staffId: staff.id,
        departmentId: staff.departmentId,
        changeType: "红牌挂出",
        previousLevel,
        newLevel: integrityLevel,
        previousCard,
        newCard: "红牌",
        changeReason: `周期考评得分${finalScore}，达到红牌标准（≤${RED_CARD_SCORE}分），直接进入谈话名单`,
        operatorId,
        operatorName,
      });
    } else if (
      warningCard === "无" &&
      previousCard &&
      previousCard !== "无"
    ) {
      const logType = previousCard === "红牌" ? "红牌解除" : "黄牌解除";
      logs.push({
        periodId,
        staffId: staff.id,
        departmentId: staff.departmentId,
        changeType: logType,
        previousLevel,
        newLevel: integrityLevel,
        previousCard,
        newCard: "无",
        changeReason: `周期考评得分${finalScore}，解除${previousCard}`,
        operatorId,
        operatorName,
      });
    }
  }

  for (const logData of logs) {
    await LevelChangeLog.create(logData);
  }

  return logs;
}

async function autoCreateTalkRecordIfNeeded(summary, period) {
  if (!summary.needTalk || summary.talkTriggered) {
    return null;
  }

  await LevelChangeLog.create({
    periodId: period.id,
    staffId: summary.staffId,
    departmentId: summary.departmentId,
    changeType: "进入谈话名单",
    previousLevel: summary.integrityLevel,
    newLevel: summary.integrityLevel,
    previousCard: summary.warningCard,
    newCard: summary.warningCard,
    changeReason: "周期考评挂红牌，自动进入谈话名单",
  });

  const existingTalk = await TalkRecord.findOne({
    where: {
      periodSummaryId: summary.id,
      status: { [Op.in]: ["待谈话", "谈话完成", "整改中"] },
    },
  });

  if (!existingTalk) {
    const talk = await TalkRecord.create({
      talkNo: generateNo("TJ"),
      periodId: period.id,
      periodSummaryId: summary.id,
      staffId: summary.staffId,
      departmentId: summary.departmentId,
      talkType: "警示谈话",
      talkLevel: "严重",
      talkReason: `【${period.periodName}】周期廉洁考评得分${summary.finalScore}，挂红牌，需进行警示谈话`,
      status: "待谈话",
    });
    await summary.update({ talkTriggered: true });
    return talk;
  }

  return null;
}

async function calculatePeriodSummaries(periodId, options = {}) {
  const { operatorId, operatorName } = options;
  const period = await IntegrityPeriod.findByPk(periodId);
  if (!period) {
    throw new Error("PERIOD_NOT_FOUND");
  }

  const staffList = await Staff.findAll({ where: { isActive: true } });
  const violations = await ViolationRecord.findAll({
    where: {
      [Op.or]: [
        { periodId: periodId },
        {
          violationTime: {
            [Op.between]: [period.startDate, period.endDate],
          },
        },
      ],
      status: { [Op.in]: ["已确认", "已处理"] },
      isDeducted: true,
    },
  });

  const commitments = await IntegrityCommitment.findAll({
    where: { periodId },
  });

  const ruleItems = await RuleItem.findAll({ where: { isActive: true } });
  const results = [];

  for (const staff of staffList) {
    const summaryData = await calculateStaffPeriodSummary(
      staff,
      period,
      violations,
      commitments,
      ruleItems,
    );

    let summary = await PeriodSummary.findOne({
      where: { periodId, staffId: staff.id },
    });

    const previousSummary = summary
      ? {
          integrityLevel: summary.integrityLevel,
          warningCard: summary.warningCard,
        }
      : null;

    const saveData = {
      summaryNo: summary?.summaryNo || generateNo("PS"),
      periodId,
      staffId: staff.id,
      departmentId: staff.departmentId,
      ruleScores: JSON.stringify(summaryData.ruleScores),
      selfCheckDeduction: summaryData.selfCheckDeduction,
      mutualCheckDeduction: summaryData.mutualCheckDeduction,
      totalDeduction: summaryData.totalDeduction,
      initialScore: summaryData.initialScore,
      finalScore: summaryData.finalScore,
      integrityLevel: summaryData.integrityLevel,
      warningCard: summaryData.warningCard,
      hasCommitment: summaryData.hasCommitment,
      commitmentPassed: summaryData.commitmentPassed,
      evaluationStatus: summaryData.evaluationStatus,
      needTalk: summaryData.needTalk,
      violationCount: summaryData.violationCount,
      evaluatedAt: new Date(),
    };

    if (summary) {
      await summary.update(saveData);
    } else {
      summary = await PeriodSummary.create(saveData);
    }

    await handleLevelChangeLogs(
      periodId,
      staff,
      previousSummary,
      summaryData,
      { operatorId, operatorName },
    );

    await autoCreateTalkRecordIfNeeded(summary, period);

    results.push({
      staffId: staff.id,
      staffName: staff.name,
      finalScore: summaryData.finalScore,
      integrityLevel: summaryData.integrityLevel,
      warningCard: summaryData.warningCard,
      needTalk: summaryData.needTalk,
      commitmentPassed: summaryData.commitmentPassed,
      evaluationStatus: summaryData.evaluationStatus,
    });
  }

  await period.update({ status: "已完成" });

  return { period, results };
}

module.exports = {
  THRESHOLDS,
  YELLOW_CARD_SCORE,
  RED_CARD_SCORE,
  resolveIntegrityLevel,
  resolveArchiveStatus,
  resolveIsUnderWarning,
  calculateWarningCard,
  calculateFinalScore,
  calculateRuleScores,
  calculateDeductionBreakdown,
  calculateDepartmentAvgScore,
  calculateScoreDistribution,
  calculateDepartmentRankingByCard,
  syncStaffArchiveStatus,
  recalculateDepartmentAvg,
  confirmViolationAndDeduct,
  ensureStaffConsistency,
  updateStaffAfterRectification,
  calculateStaffPeriodSummary,
  handleLevelChangeLogs,
  autoCreateTalkRecordIfNeeded,
  calculatePeriodSummaries,
};
