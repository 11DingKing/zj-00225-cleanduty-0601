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
const {
  calculatePeriodSummaries,
  calculateDepartmentRankingByCard,
  resolveIntegrityLevel,
  calculateWarningCard,
} = require("../services/integrityScoreService");

function getQuarter(date) {
  return Math.floor(date.getMonth() / 3) + 1;
}

function getQuarterDateRange(year, quarter) {
  const startMonth = (quarter - 1) * 3;
  const startDate = new Date(year, startMonth, 1);
  const endDate = new Date(year, startMonth + 3, 0, 23, 59, 59);
  return { startDate, endDate };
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
    const { operatorId, operatorName } = req.body;

    const { period, results } = await calculatePeriodSummaries(periodId, {
      operatorId,
      operatorName,
    });

    res.json({
      code: 200,
      message: `周期考评计算完成，共处理${results.length}名人员`,
      data: results,
    });
  } catch (error) {
    if (error.message === "PERIOD_NOT_FOUND") {
      return res.status(404).json({
        code: 404,
        message: "考评周期不存在",
      });
    }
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

    const ranking = calculateDepartmentRankingByCard(summaries, limit);

    const result = ranking.map((d, i) => ({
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
