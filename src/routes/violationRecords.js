const express = require("express");
const router = express.Router();
const {
  ViolationRecord,
  Staff,
  Department,
  RuleItem,
  IntegrityPeriod,
} = require("../models");
const { Op } = require("sequelize");

const WARNING_THRESHOLD = 80;
const FOCUS_THRESHOLD = 70;

function getQuarter(date) {
  return Math.floor(date.getMonth() / 3) + 1;
}

async function findPeriodByDate(date) {
  if (!date) return null;
  const d = new Date(date);
  const year = d.getFullYear();
  const quarter = getQuarter(d);
  const period = await IntegrityPeriod.findOne({
    where: { year, quarter },
  });
  return period;
}

function generateRecordNo() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const random = Math.floor(Math.random() * 10000)
    .toString()
    .padStart(4, "0");
  return `WX${year}${month}${random}`;
}

router.get("/", async (req, res) => {
  try {
    const {
      keyword,
      violationType,
      status,
      sourceType,
      departmentId,
      staffId,
      ruleItemId,
      startDate,
      endDate,
      page = 1,
      pageSize = 20,
    } = req.query;

    const where = {};

    if (violationType) where.violationType = violationType;
    if (status) where.status = status;
    if (sourceType) where.sourceType = sourceType;
    if (departmentId) where.departmentId = departmentId;
    if (staffId) where.staffId = staffId;
    if (ruleItemId) where.ruleItemId = ruleItemId;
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

    if (keyword) {
      where[Op.or] = [
        { description: { [Op.like]: `%${keyword}%` } },
        { recordNo: { [Op.like]: `%${keyword}%` } },
        { reporter: { [Op.like]: `%${keyword}%` } },
      ];
    }

    const offset = (page - 1) * pageSize;

    const { count, rows } = await ViolationRecord.findAndCountAll({
      where,
      include: [
        { model: Staff, as: "staff", attributes: ["id", "name", "staffNo"] },
        { model: Department, as: "department", attributes: ["id", "name"] },
        {
          model: RuleItem,
          as: "ruleItem",
          attributes: ["id", "itemTitle", "ruleNumber", "ruleTitle"],
        },
      ],
      order: [["violationTime", "DESC"]],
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
      message: "查询失败",
      error: error.message,
    });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const record = await ViolationRecord.findByPk(req.params.id, {
      include: [
        { model: Staff, as: "staff" },
        { model: Department, as: "department" },
        { model: RuleItem, as: "ruleItem" },
      ],
    });

    if (!record) {
      return res.status(404).json({
        code: 404,
        message: "违规记录不存在",
      });
    }

    res.json({
      code: 200,
      message: "success",
      data: record,
    });
  } catch (error) {
    res.status(500).json({
      code: 500,
      message: "查询失败",
      error: error.message,
    });
  }
});

router.post("/", async (req, res) => {
  try {
    const { staffId, deductionScore, violationTime, periodId, ...rest } =
      req.body;

    const staff = staffId ? await Staff.findByPk(staffId) : null;

    let actualPeriodId = periodId;
    if (!actualPeriodId && violationTime) {
      const period = await findPeriodByDate(violationTime);
      if (period) actualPeriodId = period.id;
    }

    const record = await ViolationRecord.create({
      ...rest,
      staffId,
      deductionScore,
      violationTime,
      periodId: actualPeriodId,
      departmentId: staff ? staff.departmentId : rest.departmentId,
      recordNo: generateRecordNo(),
    });

    res.json({
      code: 200,
      message: "登记成功",
      data: record,
    });
  } catch (error) {
    res.status(500).json({
      code: 500,
      message: "登记失败",
      error: error.message,
    });
  }
});

router.put("/:id", async (req, res) => {
  try {
    const record = await ViolationRecord.findByPk(req.params.id);
    if (!record) {
      return res.status(404).json({
        code: 404,
        message: "违规记录不存在",
      });
    }

    const { violationTime, periodId, ...rest } = req.body;

    let actualPeriodId = periodId;
    if (actualPeriodId === undefined && violationTime) {
      const period = await findPeriodByDate(violationTime);
      if (period) actualPeriodId = period.id;
    }

    const updateData = { ...rest };
    if (violationTime !== undefined) updateData.violationTime = violationTime;
    if (actualPeriodId !== undefined) updateData.periodId = actualPeriodId;

    await record.update(updateData);
    res.json({
      code: 200,
      message: "更新成功",
      data: record,
    });
  } catch (error) {
    res.status(500).json({
      code: 500,
      message: "更新失败",
      error: error.message,
    });
  }
});

router.post("/:id/confirm", async (req, res) => {
  try {
    const record = await ViolationRecord.findByPk(req.params.id);
    if (!record) {
      return res.status(404).json({
        code: 404,
        message: "违规记录不存在",
      });
    }

    if (record.isDeducted) {
      return res.status(400).json({
        code: 400,
        message: "该违规记录已完成扣分，不可重复操作",
      });
    }

    const { handleResult, deductionScore } = req.body;
    const finalDeduction = deductionScore || record.deductionScore || 0;

    if (record.staffId) {
      const staff = await Staff.findByPk(record.staffId);
      if (staff) {
        const newScore = Math.max(0, staff.totalScore - finalDeduction);
        const newViolationCount = staff.violationCount + 1;

        let archiveStatus = "正常";
        let isUnderWarning = false;

        if (newScore <= FOCUS_THRESHOLD) {
          archiveStatus = "重点关注";
          isUnderWarning = true;
        } else if (newScore <= WARNING_THRESHOLD) {
          archiveStatus = "预警";
          isUnderWarning = true;
        }

        await staff.update({
          totalScore: newScore,
          violationCount: newViolationCount,
          archiveStatus,
          isUnderWarning,
        });

        if (staff.departmentId) {
          const dept = await Department.findByPk(staff.departmentId);
          if (dept) {
            const deptStaff = await Staff.findAll({
              where: { departmentId: staff.departmentId, isActive: true },
            });
            const avgScore =
              deptStaff.length > 0
                ? Math.round(
                    deptStaff.reduce((sum, s) => sum + s.totalScore, 0) /
                      deptStaff.length,
                  )
                : 100;
            await dept.update({ totalScore: avgScore });
          }
        }
      }
    }

    await record.update({
      status: "已确认",
      deductionScore: finalDeduction,
      isDeducted: true,
      handleResult: handleResult || record.handleResult,
      handleTime: new Date(),
    });

    res.json({
      code: 200,
      message: "违规已确认并完成扣分",
      data: record,
    });
  } catch (error) {
    res.status(500).json({
      code: 500,
      message: "确认失败",
      error: error.message,
    });
  }
});

router.post("/:id/dismiss", async (req, res) => {
  try {
    const record = await ViolationRecord.findByPk(req.params.id);
    if (!record) {
      return res.status(404).json({
        code: 404,
        message: "违规记录不存在",
      });
    }

    const { dismissReason } = req.body;

    await record.update({
      status: "不属实",
      handleResult: dismissReason || "经查证不属实",
      handleTime: new Date(),
    });

    res.json({
      code: 200,
      message: "已标记为不属实",
      data: record,
    });
  } catch (error) {
    res.status(500).json({
      code: 500,
      message: "操作失败",
      error: error.message,
    });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const record = await ViolationRecord.findByPk(req.params.id);
    if (!record) {
      return res.status(404).json({
        code: 404,
        message: "违规记录不存在",
      });
    }

    await record.destroy();
    res.json({
      code: 200,
      message: "删除成功",
    });
  } catch (error) {
    res.status(500).json({
      code: 500,
      message: "删除失败",
      error: error.message,
    });
  }
});

router.get("/stats/by-type", async (req, res) => {
  try {
    const { startDate, endDate, departmentId } = req.query;
    const where = { status: { [Op.in]: ["已确认", "已处理"] } };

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

    const records = await ViolationRecord.findAll({ where });

    const typeStats = {};
    records.forEach((r) => {
      const type = r.violationType;
      if (!typeStats[type]) {
        typeStats[type] = { type, count: 0, totalDeduction: 0 };
      }
      typeStats[type].count++;
      typeStats[type].totalDeduction += r.deductionScore || 0;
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

module.exports = router;
