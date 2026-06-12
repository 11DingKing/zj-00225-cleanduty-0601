const express = require("express");
const router = express.Router();
const {
  IntegrityPeriod,
  IntegrityCommitment,
  PeriodSummary,
  LevelChangeLog,
  Staff,
  Department,
  ViolationRecord,
  TalkRecord,
  RuleItem,
} = require("../models");
const { Op, fn, col, literal } = require("sequelize");

const EXCELLENT_THRESHOLD = 90;
const GOOD_THRESHOLD = 80;
const AVERAGE_THRESHOLD = 70;
const WARNING_THRESHOLD = 60;

const YELLOW_CARD_SCORE = WARNING_THRESHOLD + 20;
const RED_CARD_SCORE = WARNING_THRESHOLD;

function getQuarter(date) {
  return Math.floor(date.getMonth() / 3) + 1;
}

function getQuarterDateRange(year, quarter) {
  const startMonth = (quarter - 1) * 3;
  const startDate = new Date(year, startMonth, 1);
  const endDate = new Date(year, startMonth + 3, 0, 23, 59, 59);
  return { startDate, endDate };
}

function calculateIntegrityLevel(score) {
  if (score >= EXCELLENT_THRESHOLD) return "优秀";
  if (score >= GOOD_THRESHOLD) return "良好";
  if (score >= AVERAGE_THRESHOLD) return "一般";
  if (score >= WARNING_THRESHOLD) return "预警";
  return "重点关注";
}

function calculateWarningCard(score) {
  if (score <= RED_CARD_SCORE) return "红牌";
  if (score <= YELLOW_CARD_SCORE) return "黄牌";
  return "无";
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

router.get("/periods", async (req, res) => {
  try {
    const { status, year, periodType, isActive } = req.query;
    const where = {};
    if (status) where.status = status;
    if (year) where.year = year;
    if (periodType) where.periodType = periodType;
    if (isActive !== undefined) where.isActive = isActive;

    const periods = await IntegrityPeriod.findAll({
      where,
      order: [
        ["year", "DESC"],
        ["quarter", "DESC"],
      ],
    });

    res.json({
      code: 200,
      message: "success",
      data: periods,
    });
  } catch (error) {
    res.status(500).json({
      code: 500,
      message: "查询考评周期失败",
      error: error.message,
    });
  }
});

router.get("/periods/:id", async (req, res) => {
  try {
    const period = await IntegrityPeriod.findByPk(req.params.id);
    if (!period) {
      return res.status(404).json({
        code: 404,
        message: "考评周期不存在",
      });
    }
    res.json({
      code: 200,
      message: "success",
      data: period,
    });
  } catch (error) {
    res.status(500).json({
      code: 500,
      message: "查询考评周期失败",
      error: error.message,
    });
  }
});

router.post("/periods", async (req, res) => {
  try {
    const {
      periodName,
      periodType = "季度",
      year,
      quarter,
      startDate,
      endDate,
      commitmentDeadline,
      evaluationDeadline,
      description,
    } = req.body;

    let actualStartDate = startDate;
    let actualEndDate = endDate;
    let periodCode = req.body.periodCode;

    if (periodType === "季度" && year && quarter) {
      const range = getQuarterDateRange(year, quarter);
      actualStartDate = startDate || range.startDate;
      actualEndDate = endDate || range.endDate;
      periodCode = periodCode || `${year}Q${quarter}`;
    }

    const period = await IntegrityPeriod.create({
      periodName,
      periodCode,
      periodType,
      year,
      quarter,
      startDate: actualStartDate,
      endDate: actualEndDate,
      commitmentDeadline,
      evaluationDeadline,
      description,
      status: "未开始",
    });

    res.json({
      code: 200,
      message: "创建考评周期成功",
      data: period,
    });
  } catch (error) {
    res.status(500).json({
      code: 500,
      message: "创建考评周期失败",
      error: error.message,
    });
  }
});

router.put("/periods/:id", async (req, res) => {
  try {
    const period = await IntegrityPeriod.findByPk(req.params.id);
    if (!period) {
      return res.status(404).json({
        code: 404,
        message: "考评周期不存在",
      });
    }
    await period.update(req.body);
    res.json({
      code: 200,
      message: "更新考评周期成功",
      data: period,
    });
  } catch (error) {
    res.status(500).json({
      code: 500,
      message: "更新考评周期失败",
      error: error.message,
    });
  }
});

router.post("/periods/:id/start-commitment", async (req, res) => {
  try {
    const period = await IntegrityPeriod.findByPk(req.params.id);
    if (!period) {
      return res.status(404).json({
        code: 404,
        message: "考评周期不存在",
      });
    }

    const activeStaff = await Staff.findAll({
      where: { isActive: true },
    });

    for (const staff of activeStaff) {
      const existing = await IntegrityCommitment.findOne({
        where: { periodId: period.id, staffId: staff.id },
      });
      if (!existing) {
        await IntegrityCommitment.create({
          commitmentNo: generateNo("CN"),
          periodId: period.id,
          staffId: staff.id,
          departmentId: staff.departmentId,
          signStatus: "待签署",
          commitmentContent:
            "本人郑重承诺：严格遵守廉洁从业九项准则，自觉抵制各种不正之风，廉洁行医，诚信服务，不收受红包、回扣，不接受商业提成，不参与欺诈骗保，不实施过度诊疗，不违规接受捐赠，不泄露患者隐私，不牟利转介患者，不破坏就医公平，不收受企业回扣。如有违反，自愿接受相应处理。",
        });
      }
    }

    await period.update({ status: "承诺期" });

    res.json({
      code: 200,
      message: `承诺期已开启，已为${activeStaff.length}名人员生成承诺书`,
      data: period,
    });
  } catch (error) {
    res.status(500).json({
      code: 500,
      message: "开启承诺期失败",
      error: error.message,
    });
  }
});

router.post("/periods/:id/start-evaluation", async (req, res) => {
  try {
    const period = await IntegrityPeriod.findByPk(req.params.id);
    if (!period) {
      return res.status(404).json({
        code: 404,
        message: "考评周期不存在",
      });
    }

    await period.update({ status: "考评中" });
    res.json({
      code: 200,
      message: "已进入考评阶段",
      data: period,
    });
  } catch (error) {
    res.status(500).json({
      code: 500,
      message: "操作失败",
      error: error.message,
    });
  }
});

router.get("/commitments", async (req, res) => {
  try {
    const {
      periodId,
      staffId,
      departmentId,
      signStatus,
      page = 1,
      pageSize = 20,
    } = req.query;

    const where = {};
    if (periodId) where.periodId = periodId;
    if (staffId) where.staffId = staffId;
    if (departmentId) where.departmentId = departmentId;
    if (signStatus) where.signStatus = signStatus;

    const offset = (page - 1) * pageSize;

    const { count, rows } = await IntegrityCommitment.findAndCountAll({
      where,
      include: [
        {
          model: Staff,
          as: "staff",
          attributes: ["id", "name", "staffNo", "title"],
        },
        {
          model: Department,
          as: "department",
          attributes: ["id", "name"],
        },
        {
          model: IntegrityPeriod,
          as: "period",
          attributes: ["id", "periodName", "periodCode", "year", "quarter"],
        },
      ],
      order: [["signTime", "DESC"]],
      offset: parseInt(offset),
      limit: parseInt(pageSize),
    });

    res.json({
      code: 200,
      message: "success",
      data: {
        list: rows,
        total: count,
        page: parseInt(page),
        pageSize: parseInt(pageSize),
      },
    });
  } catch (error) {
    res.status(500).json({
      code: 500,
      message: "查询廉洁承诺失败",
      error: error.message,
    });
  }
});

router.get("/commitments/:id", async (req, res) => {
  try {
    const commitment = await IntegrityCommitment.findByPk(req.params.id, {
      include: [
        { model: Staff, as: "staff" },
        { model: Department, as: "department" },
        { model: IntegrityPeriod, as: "period" },
      ],
    });
    if (!commitment) {
      return res.status(404).json({
        code: 404,
        message: "承诺记录不存在",
      });
    }
    res.json({
      code: 200,
      message: "success",
      data: commitment,
    });
  } catch (error) {
    res.status(500).json({
      code: 500,
      message: "查询廉洁承诺失败",
      error: error.message,
    });
  }
});

router.post("/commitments/:id/sign", async (req, res) => {
  try {
    const commitment = await IntegrityCommitment.findByPk(req.params.id);
    if (!commitment) {
      return res.status(404).json({
        code: 404,
        message: "承诺记录不存在",
      });
    }

    if (commitment.signStatus === "已签署") {
      return res.status(400).json({
        code: 400,
        message: "该承诺书已签署，不可重复操作",
      });
    }

    const { signature, signIp, witness } = req.body;
    const now = new Date();

    const period = await IntegrityPeriod.findByPk(commitment.periodId);
    let finalStatus = "已签署";
    if (
      period &&
      period.commitmentDeadline &&
      now > new Date(period.commitmentDeadline)
    ) {
      finalStatus = "逾期未签";
    }

    await commitment.update({
      signStatus: finalStatus,
      signTime: now,
      signIp,
      signature,
      witness,
    });

    res.json({
      code: 200,
      message: finalStatus === "已签署" ? "承诺书签署成功" : "承诺书已逾期签署",
      data: commitment,
    });
  } catch (error) {
    res.status(500).json({
      code: 500,
      message: "签署承诺书失败",
      error: error.message,
    });
  }
});

router.get("/periods/:periodId/uncommitted-staff", async (req, res) => {
  try {
    const { periodId } = req.params;
    const { departmentId } = req.query;

    const period = await IntegrityPeriod.findByPk(periodId);
    if (!period) {
      return res.status(404).json({
        code: 404,
        message: "考评周期不存在",
      });
    }

    const signedStaffIds = await IntegrityCommitment.findAll({
      where: {
        periodId,
        signStatus: "已签署",
      },
      attributes: ["staffId"],
    }).then((rows) => rows.map((r) => r.staffId));

    const where = {
      isActive: true,
      id: { [Op.notIn]: signedStaffIds },
    };
    if (departmentId) where.departmentId = departmentId;

    const uncommitted = await Staff.findAll({
      where,
      include: [
        {
          model: Department,
          as: "department",
          attributes: ["id", "name"],
        },
      ],
      order: [["departmentId", "ASC"]],
    });

    res.json({
      code: 200,
      message: "success",
      data: {
        count: uncommitted.length,
        list: uncommitted,
      },
    });
  } catch (error) {
    res.status(500).json({
      code: 500,
      message: "查询未签署承诺人员失败",
      error: error.message,
    });
  }
});

router.post("/periods/:periodId/calculate", async (req, res) => {
  try {
    const { periodId } = req.params;
    const period = await IntegrityPeriod.findByPk(periodId);
    if (!period) {
      return res.status(404).json({
        code: 404,
        message: "考评周期不存在",
      });
    }

    const { operatorId, operatorName } = req.body;
    const staffList = await Staff.findAll({ where: { isActive: true } });

    const results = [];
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
    const ruleNumbers = [...new Set(ruleItems.map((r) => r.ruleNumber))];

    for (const staff of staffList) {
      const staffViolations = violations.filter((v) => v.staffId === staff.id);
      const staffCommitment = commitments.find((c) => c.staffId === staff.id);

      const ruleScores = {};
      let selfCheckDeduction = 0;
      let mutualCheckDeduction = 0;
      let totalDeduction = 0;

      for (const rn of ruleNumbers) {
        const ruleItemsOfRN = ruleItems.filter((r) => r.ruleNumber === rn);
        const maxPossible = ruleItemsOfRN.reduce(
          (s, r) => s + (r.maxScore || 0),
          0,
        );
        const violationsOfRN = staffViolations.filter((v) => {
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

        for (const v of violationsOfRN) {
          totalDeduction += v.deductionScore || 0;
          if (v.sourceType === "自查") {
            selfCheckDeduction += v.deductionScore || 0;
          } else if (v.sourceType === "科室互查") {
            mutualCheckDeduction += v.deductionScore || 0;
          }
        }
      }

      const initialScore = 100;
      const finalScore = Math.max(0, initialScore - totalDeduction);
      const integrityLevel = calculateIntegrityLevel(finalScore);
      const warningCard = calculateWarningCard(finalScore);

      const hasCommitment = !!staffCommitment;
      const commitmentPassed =
        hasCommitment && staffCommitment.signStatus === "已签署";

      let evaluationStatus = "已通过";
      if (!commitmentPassed) {
        evaluationStatus = "不予通过";
      }

      const needTalk = warningCard === "红牌";

      let summary = await PeriodSummary.findOne({
        where: { periodId, staffId: staff.id },
      });

      const summaryData = {
        summaryNo: summary?.summaryNo || generateNo("PS"),
        periodId,
        staffId: staff.id,
        departmentId: staff.departmentId,
        ruleScores: JSON.stringify(ruleScores),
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
        evaluatedAt: new Date(),
      };

      const previousLevel = summary?.integrityLevel;
      const previousCard = summary?.warningCard;

      if (summary) {
        await summary.update(summaryData);
      } else {
        summary = await PeriodSummary.create(summaryData);
      }

      if (previousLevel && previousLevel !== integrityLevel) {
        await LevelChangeLog.create({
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
          await LevelChangeLog.create({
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
          await LevelChangeLog.create({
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
          await LevelChangeLog.create({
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

      if (needTalk && !summary.talkTriggered) {
        await LevelChangeLog.create({
          periodId,
          staffId: staff.id,
          departmentId: staff.departmentId,
          changeType: "进入谈话名单",
          previousLevel,
          newLevel: integrityLevel,
          previousCard,
          newCard: warningCard,
          changeReason: `周期考评挂红牌，自动进入谈话名单`,
          operatorId,
          operatorName,
        });

        const existingTalk = await TalkRecord.findOne({
          where: {
            periodSummaryId: summary.id,
            status: { [Op.in]: ["待谈话", "谈话完成", "整改中"] },
          },
        });

        if (!existingTalk) {
          await TalkRecord.create({
            talkNo: generateNo("TJ"),
            periodId,
            periodSummaryId: summary.id,
            staffId: staff.id,
            departmentId: staff.departmentId,
            talkType: "警示谈话",
            talkLevel: "严重",
            talkReason: `【${period.periodName}】周期廉洁考评得分${finalScore}，挂红牌，需进行警示谈话`,
            status: "待谈话",
          });
          await summary.update({ talkTriggered: true });
        }
      }

      results.push({
        staffId: staff.id,
        staffName: staff.name,
        finalScore,
        integrityLevel,
        warningCard,
        needTalk,
        commitmentPassed,
        evaluationStatus,
      });
    }

    await period.update({ status: "已完成" });

    res.json({
      code: 200,
      message: `周期考评计算完成，共处理${staffList.length}名人员`,
      data: results,
    });
  } catch (error) {
    res.status(500).json({
      code: 500,
      message: "周期考评计算失败",
      error: error.message,
    });
  }
});

router.get("/summaries", async (req, res) => {
  try {
    const {
      periodId,
      staffId,
      departmentId,
      integrityLevel,
      warningCard,
      evaluationStatus,
      needTalk,
      page = 1,
      pageSize = 20,
    } = req.query;

    const where = {};
    if (periodId) where.periodId = periodId;
    if (staffId) where.staffId = staffId;
    if (departmentId) where.departmentId = departmentId;
    if (integrityLevel) where.integrityLevel = integrityLevel;
    if (warningCard) where.warningCard = warningCard;
    if (evaluationStatus) where.evaluationStatus = evaluationStatus;
    if (needTalk !== undefined) where.needTalk = needTalk;

    const offset = (page - 1) * pageSize;

    const { count, rows } = await PeriodSummary.findAndCountAll({
      where,
      include: [
        {
          model: Staff,
          as: "staff",
          attributes: ["id", "name", "staffNo", "title"],
        },
        {
          model: Department,
          as: "department",
          attributes: ["id", "name"],
        },
        {
          model: IntegrityPeriod,
          as: "period",
          attributes: ["id", "periodName", "periodCode", "year", "quarter"],
        },
      ],
      order: [["finalScore", "DESC"]],
      offset: parseInt(offset),
      limit: parseInt(pageSize),
    });

    const data = rows.map((row) => ({
      ...row.toJSON(),
      ruleScores: row.ruleScores ? JSON.parse(row.ruleScores) : {},
    }));

    res.json({
      code: 200,
      message: "success",
      data: {
        list: data,
        total: count,
        page: parseInt(page),
        pageSize: parseInt(pageSize),
      },
    });
  } catch (error) {
    res.status(500).json({
      code: 500,
      message: "查询周期汇总失败",
      error: error.message,
    });
  }
});

router.get("/summaries/:id", async (req, res) => {
  try {
    const summary = await PeriodSummary.findByPk(req.params.id, {
      include: [
        { model: Staff, as: "staff" },
        { model: Department, as: "department" },
        { model: IntegrityPeriod, as: "period" },
        { model: TalkRecord, as: "talkRecords" },
      ],
    });
    if (!summary) {
      return res.status(404).json({
        code: 404,
        message: "周期汇总不存在",
      });
    }

    const result = {
      ...summary.toJSON(),
      ruleScores: summary.ruleScores ? JSON.parse(summary.ruleScores) : {},
    };

    res.json({
      code: 200,
      message: "success",
      data: result,
    });
  } catch (error) {
    res.status(500).json({
      code: 500,
      message: "查询周期汇总失败",
      error: error.message,
    });
  }
});

router.get("/level-change-logs", async (req, res) => {
  try {
    const {
      periodId,
      staffId,
      departmentId,
      changeType,
      startDate,
      endDate,
      page = 1,
      pageSize = 20,
    } = req.query;

    const where = {};
    if (periodId) where.periodId = periodId;
    if (staffId) where.staffId = staffId;
    if (departmentId) where.departmentId = departmentId;
    if (changeType) where.changeType = changeType;
    if (startDate)
      where.changeTime = {
        ...where.changeTime,
        [Op.gte]: new Date(startDate),
      };
    if (endDate)
      where.changeTime = {
        ...where.changeTime,
        [Op.lte]: new Date(endDate),
      };

    const offset = (page - 1) * pageSize;

    const { count, rows } = await LevelChangeLog.findAndCountAll({
      where,
      include: [
        {
          model: Staff,
          as: "staff",
          attributes: ["id", "name", "staffNo"],
        },
        {
          model: Department,
          as: "department",
          attributes: ["id", "name"],
        },
        {
          model: IntegrityPeriod,
          as: "period",
          attributes: ["id", "periodName", "periodCode"],
        },
      ],
      order: [["changeTime", "DESC"]],
      offset: parseInt(offset),
      limit: parseInt(pageSize),
    });

    res.json({
      code: 200,
      message: "success",
      data: {
        list: rows,
        total: count,
        page: parseInt(page),
        pageSize: parseInt(pageSize),
      },
    });
  } catch (error) {
    res.status(500).json({
      code: 500,
      message: "查询等级变化记录失败",
      error: error.message,
    });
  }
});

router.get("/department-ranking-by-cards", async (req, res) => {
  try {
    const { periodId, limit = 10 } = req.query;

    const where = {};
    if (periodId) where.periodId = periodId;

    const summaries = await PeriodSummary.findAll({
      where,
      include: [
        {
          model: Department,
          as: "department",
          where: { isActive: true },
          attributes: ["id", "name", "director"],
        },
      ],
    });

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
        };
      }
      deptMap[deptId].staffCount++;
      deptMap[deptId].totalScore += s.finalScore;
      if (s.warningCard === "红牌") deptMap[deptId].redCardCount++;
      else if (s.warningCard === "黄牌") deptMap[deptId].yellowCardCount++;
      else deptMap[deptId].noCardCount++;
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
      })
      .slice(0, parseInt(limit))
      .map((d, i) => ({
        rank: i + 1,
        departmentId: d.departmentId,
        departmentName: d.departmentName,
        director: d.director,
        staffCount: d.staffCount,
        redCardCount: d.redCardCount,
        yellowCardCount: d.yellowCardCount,
        noCardCount: d.noCardCount,
        avgScore: d.avgScore,
        uncommittedCount: d.uncommittedCount,
        cardPenalty: d.cardPenalty,
      }));

    res.json({
      code: 200,
      message: "success",
      data: result,
    });
  } catch (error) {
    res.status(500).json({
      code: 500,
      message: "查询科室排名失败",
      error: error.message,
    });
  }
});

router.get("/periods/:periodId/overview", async (req, res) => {
  try {
    const { periodId } = req.params;
    const period = await IntegrityPeriod.findByPk(periodId);
    if (!period) {
      return res.status(404).json({
        code: 404,
        message: "考评周期不存在",
      });
    }

    const totalStaff = await Staff.count({ where: { isActive: true } });

    const commitments = await IntegrityCommitment.findAll({
      where: { periodId },
    });
    const signedCount = commitments.filter(
      (c) => c.signStatus === "已签署",
    ).length;
    const unsignedCount = totalStaff - signedCount;

    const summaries = await PeriodSummary.findAll({ where: { periodId } });
    const levelDist = {
      优秀: 0,
      良好: 0,
      一般: 0,
      预警: 0,
      重点关注: 0,
    };
    let redCardCount = 0;
    let yellowCardCount = 0;
    let needTalkCount = 0;
    let failedCount = 0;
    let avgScore = 0;

    for (const s of summaries) {
      if (levelDist[s.integrityLevel] !== undefined)
        levelDist[s.integrityLevel]++;
      if (s.warningCard === "红牌") redCardCount++;
      else if (s.warningCard === "黄牌") yellowCardCount++;
      if (s.needTalk) needTalkCount++;
      if (s.evaluationStatus === "不予通过") failedCount++;
      avgScore += s.finalScore;
    }
    avgScore =
      summaries.length > 0 ? Math.round(avgScore / summaries.length) : 0;

    res.json({
      code: 200,
      message: "success",
      data: {
        period,
        commitment: {
          totalStaff,
          signedCount,
          unsignedCount,
          signRate:
            totalStaff > 0 ? Math.round((signedCount / totalStaff) * 100) : 0,
        },
        evaluation: {
          evaluatedCount: summaries.length,
          avgScore,
          levelDist,
          redCardCount,
          yellowCardCount,
          noCardCount: summaries.length - redCardCount - yellowCardCount,
          needTalkCount,
          failedCount,
        },
      },
    });
  } catch (error) {
    res.status(500).json({
      code: 500,
      message: "查询周期概览失败",
      error: error.message,
    });
  }
});

router.get("/staff/:staffId/history", async (req, res) => {
  try {
    const { staffId } = req.params;
    const summaries = await PeriodSummary.findAll({
      where: { staffId },
      include: [
        {
          model: IntegrityPeriod,
          as: "period",
          attributes: ["id", "periodName", "periodCode", "year", "quarter"],
        },
      ],
      order: [
        [col("period.year"), "DESC"],
        [col("period.quarter"), "DESC"],
      ],
    });

    const changeLogs = await LevelChangeLog.findAll({
      where: { staffId },
      include: [
        {
          model: IntegrityPeriod,
          as: "period",
          attributes: ["id", "periodName", "periodCode"],
        },
      ],
      order: [["changeTime", "DESC"]],
    });

    const result = summaries.map((s) => ({
      ...s.toJSON(),
      ruleScores: s.ruleScores ? JSON.parse(s.ruleScores) : {},
    }));

    res.json({
      code: 200,
      message: "success",
      data: {
        summaries: result,
        changeLogs,
      },
    });
  } catch (error) {
    res.status(500).json({
      code: 500,
      message: "查询人员历史记录失败",
      error: error.message,
    });
  }
});

module.exports = router;
