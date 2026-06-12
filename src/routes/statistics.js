const express = require("express");
const router = express.Router();
const {
  Department,
  Staff,
  ViolationRecord,
  TalkRecord,
  RuleItem,
  Inspection,
  PeriodSummary,
  IntegrityPeriod,
} = require("../models");
const { Op, fn, col, literal } = require("sequelize");
const { THRESHOLDS } = require("../services/assessmentChain");

router.get("/overview", async (req, res) => {
  try {
    const totalDepartments = await Department.count({
      where: { isActive: true },
    });
    const totalStaff = await Staff.count({ where: { isActive: true } });
    const totalViolations = await ViolationRecord.count({
      where: { status: { [Op.in]: ["已确认", "已处理"] } },
    });
    const totalTalks = await TalkRecord.count();
    const pendingViolations = await ViolationRecord.count({
      where: { status: { [Op.in]: ["待核实", "核实中"] } },
    });
    const warningStaff = await Staff.count({
      where: { isUnderWarning: true, isActive: true },
    });
    const pendingRectification = await TalkRecord.count({
      where: { status: { [Op.in]: ["待谈话", "整改中"] } },
    });

    const avgScore =
      totalStaff > 0
        ? Math.round(
            (await Staff.sum("totalScore", { where: { isActive: true } })) /
              totalStaff,
          )
        : 0;

    res.json({
      code: 200,
      message: "success",
      data: {
        totalDepartments,
        totalStaff,
        totalViolations,
        totalTalks,
        pendingViolations,
        warningStaff,
        pendingRectification,
        avgScore,
      },
    });
  } catch (error) {
    res.status(500).json({
      code: 500,
      message: "查询失败",
      error: error.message,
    });
  }
});

router.get("/department-ranking", async (req, res) => {
  try {
    const {
      startDate,
      endDate,
      limit = 10,
      periodId,
      rankBy = "score",
    } = req.query;

    if (rankBy === "card" || periodId) {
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
        } else deptMap[deptId].noCardCount++;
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
          totalScore: d.avgScore,
          staffCount: d.staffCount,
          warningCount: d.warningCount,
          redCardCount: d.redCardCount,
          yellowCardCount: d.yellowCardCount,
          cardPenalty: d.cardPenalty,
          rankMode: "按红黄牌数量排名",
        }));

      return res.json({
        code: 200,
        message: "success",
        data: result,
      });
    }

    const departments = await Department.findAll({
      where: { isActive: true },
      include: [
        {
          model: Staff,
          as: "staff",
          where: { isActive: true },
          required: false,
        },
      ],
      order: [["totalScore", "DESC"]],
      limit: parseInt(limit),
    });

    const result = departments.map((dept, index) => ({
      rank: index + 1,
      departmentId: dept.id,
      departmentName: dept.name,
      director: dept.director,
      totalScore: dept.totalScore,
      staffCount: dept.staff ? dept.staff.length : 0,
      warningCount: dept.staff
        ? dept.staff.filter((s) => s.isUnderWarning).length
        : 0,
      rankMode: "按平均分数排名",
    }));

    res.json({
      code: 200,
      message: "success",
      data: result,
    });
  } catch (error) {
    res.status(500).json({
      code: 500,
      message: "查询失败",
      error: error.message,
    });
  }
});

router.get("/violation-by-rule", async (req, res) => {
  try {
    const { startDate, endDate, departmentId } = req.query;

    const where = {
      status: { [Op.in]: ["已确认", "已处理"] },
      isDeducted: true,
    };

    if (startDate)
      where.violationTime = {
        ...where.violationTime,
        [Op.gte]: new Date(startDate),
      };
    if (endDate)
      where.violationTime = {
        ...where.violationTime,
        [Op.lte]: new Date(endDate),
      };
    if (departmentId) where.departmentId = departmentId;

    const violations = await ViolationRecord.findAll({
      where,
      include: [{ model: RuleItem, as: "ruleItem" }],
    });

    const ruleStats = {};

    violations.forEach((v) => {
      const ruleItem = v.ruleItem;
      if (!ruleItem) return;

      const key = ruleItem.ruleNumber;
      if (!ruleStats[key]) {
        ruleStats[key] = {
          ruleNumber: ruleItem.ruleNumber,
          ruleTitle: ruleItem.ruleTitle,
          count: 0,
          totalDeduction: 0,
          items: {},
        };
      }
      ruleStats[key].count++;
      ruleStats[key].totalDeduction += v.deductionScore || 0;

      const itemKey = ruleItem.id;
      if (!ruleStats[key].items[itemKey]) {
        ruleStats[key].items[itemKey] = {
          ruleItemId: ruleItem.id,
          itemTitle: ruleItem.itemTitle,
          count: 0,
          totalDeduction: 0,
        };
      }
      ruleStats[key].items[itemKey].count++;
      ruleStats[key].items[itemKey].totalDeduction += v.deductionScore || 0;
    });

    const result = Object.values(ruleStats)
      .sort((a, b) => b.count - a.count)
      .map((rule) => ({
        ...rule,
        items: Object.values(rule.items).sort((a, b) => b.count - a.count),
      }));

    const topItems = [];
    result.forEach((rule) => {
      rule.items.forEach((item) => {
        topItems.push({
          ...item,
          ruleNumber: rule.ruleNumber,
          ruleTitle: rule.ruleTitle,
        });
      });
    });
    topItems.sort((a, b) => b.count - a.count);

    res.json({
      code: 200,
      message: "success",
      data: {
        byRule: result,
        topItems: topItems.slice(0, 10),
      },
    });
  } catch (error) {
    res.status(500).json({
      code: 500,
      message: "查询失败",
      error: error.message,
    });
  }
});

router.get("/violation-by-type", async (req, res) => {
  try {
    const { startDate, endDate, departmentId } = req.query;
    const where = {
      status: { [Op.in]: ["已确认", "已处理"] },
    };

    if (startDate)
      where.violationTime = {
        ...where.violationTime,
        [Op.gte]: new Date(startDate),
      };
    if (endDate)
      where.violationTime = {
        ...where.violationTime,
        [Op.lte]: new Date(endDate),
      };
    if (departmentId) where.departmentId = departmentId;

    const violations = await ViolationRecord.findAll({ where });

    const typeStats = {};
    violations.forEach((v) => {
      const type = v.violationType;
      if (!typeStats[type]) {
        typeStats[type] = { type, count: 0, totalDeduction: 0, totalAmount: 0 };
      }
      typeStats[type].count++;
      typeStats[type].totalDeduction += v.deductionScore || 0;
      typeStats[type].totalAmount += parseFloat(v.involvedAmount || 0);
    });

    const result = Object.values(typeStats).sort((a, b) => b.count - a.count);

    res.json({
      code: 200,
      message: "success",
      data: result,
    });
  } catch (error) {
    res.status(500).json({
      code: 500,
      message: "查询失败",
      error: error.message,
    });
  }
});

router.get("/violation-by-source", async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const where = {
      status: { [Op.in]: ["已确认", "已处理"] },
    };

    if (startDate)
      where.violationTime = {
        ...where.violationTime,
        [Op.gte]: new Date(startDate),
      };
    if (endDate)
      where.violationTime = {
        ...where.violationTime,
        [Op.lte]: new Date(endDate),
      };

    const violations = await ViolationRecord.findAll({ where });

    const sourceStats = {};
    violations.forEach((v) => {
      const source = v.sourceType || "其他";
      if (!sourceStats[source]) {
        sourceStats[source] = { source, count: 0 };
      }
      sourceStats[source].count++;
    });

    const result = Object.values(sourceStats).sort((a, b) => b.count - a.count);

    res.json({
      code: 200,
      message: "success",
      data: result,
    });
  } catch (error) {
    res.status(500).json({
      code: 500,
      message: "查询失败",
      error: error.message,
    });
  }
});

router.get("/violation-trend", async (req, res) => {
  try {
    const { months = 6 } = req.query;
    const result = [];
    const now = new Date();

    for (let i = months - 1; i >= 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const nextMonth = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);

      const count = await ViolationRecord.count({
        where: {
          status: { [Op.in]: ["已确认", "已处理"] },
          violationTime: {
            [Op.gte]: date,
            [Op.lt]: nextMonth,
          },
        },
      });

      const monthStr = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      result.push({ month: monthStr, count });
    }

    res.json({
      code: 200,
      message: "success",
      data: result,
    });
  } catch (error) {
    res.status(500).json({
      code: 500,
      message: "查询失败",
      error: error.message,
    });
  }
});

router.get("/score-distribution", async (req, res) => {
  try {
    const staff = await Staff.findAll({
      where: { isActive: true },
      attributes: ["totalScore"],
    });

    const distribution = {
      excellent: 0,
      good: 0,
      average: 0,
      warning: 0,
      poor: 0,
    };

    staff.forEach((s) => {
      const score = s.totalScore;
      if (score >= THRESHOLDS.EXCELLENT) distribution.excellent++;
      else if (score >= THRESHOLDS.GOOD) distribution.good++;
      else if (score >= THRESHOLDS.AVERAGE) distribution.average++;
      else if (score >= THRESHOLDS.WARNING) distribution.warning++;
      else distribution.poor++;
    });

    const total = staff.length;
    const result = [
      {
        level: `优秀(${THRESHOLDS.EXCELLENT}-100)`,
        count: distribution.excellent,
        percentage: total
          ? Math.round((distribution.excellent / total) * 100)
          : 0,
        color: "#52c41a",
      },
      {
        level: `良好(${THRESHOLDS.GOOD}-${THRESHOLDS.EXCELLENT - 1})`,
        count: distribution.good,
        percentage: total ? Math.round((distribution.good / total) * 100) : 0,
        color: "#1890ff",
      },
      {
        level: `一般(${THRESHOLDS.AVERAGE}-${THRESHOLDS.GOOD - 1})`,
        count: distribution.average,
        percentage: total
          ? Math.round((distribution.average / total) * 100)
          : 0,
        color: "#faad14",
      },
      {
        level: `预警(${THRESHOLDS.WARNING}-${THRESHOLDS.AVERAGE - 1})`,
        count: distribution.warning,
        percentage: total
          ? Math.round((distribution.warning / total) * 100)
          : 0,
        color: "#fa8c16",
      },
      {
        level: `重点关注(<${THRESHOLDS.WARNING})`,
        count: distribution.poor,
        percentage: total ? Math.round((distribution.poor / total) * 100) : 0,
        color: "#f5222d",
      },
    ];

    res.json({
      code: 200,
      message: "success",
      data: result,
    });
  } catch (error) {
    res.status(500).json({
      code: 500,
      message: "查询失败",
      error: error.message,
    });
  }
});

router.get("/staff-ranking", async (req, res) => {
  try {
    const { departmentId, limit = 10, order = "desc" } = req.query;

    const where = { isActive: true };
    if (departmentId) where.departmentId = departmentId;

    const staff = await Staff.findAll({
      where,
      include: [
        { model: Department, as: "department", attributes: ["id", "name"] },
      ],
      order: [["totalScore", order === "asc" ? "ASC" : "DESC"]],
      limit: parseInt(limit),
    });

    res.json({
      code: 200,
      message: "success",
      data: staff,
    });
  } catch (error) {
    res.status(500).json({
      code: 500,
      message: "查询失败",
      error: error.message,
    });
  }
});

module.exports = router;
