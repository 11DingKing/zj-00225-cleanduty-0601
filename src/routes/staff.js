const express = require("express");
const router = express.Router();
const {
  Staff,
  Department,
  ViolationRecord,
  TalkRecord,
  RuleItem,
} = require("../models");
const { Op } = require("sequelize");
const {
  resolveArchiveStatus,
  resolveIsUnderWarning,
  recalculateDepartmentAvg,
} = require("../services/assessmentChain");
const sequelize = require("../config/database");

router.get("/", async (req, res) => {
  try {
    const {
      keyword,
      departmentId,
      archiveStatus,
      isUnderWarning,
      page = 1,
      pageSize = 20,
    } = req.query;
    const where = { isActive: true };

    if (departmentId) where.departmentId = departmentId;
    if (archiveStatus) where.archiveStatus = archiveStatus;
    if (isUnderWarning !== undefined) where.isUnderWarning = isUnderWarning;
    if (keyword) {
      where[Op.or] = [
        { name: { [Op.like]: `%${keyword}%` } },
        { staffNo: { [Op.like]: `%${keyword}%` } },
      ];
    }

    const offset = (page - 1) * pageSize;

    const { count, rows } = await Staff.findAndCountAll({
      where,
      include: [
        { model: Department, as: "department", attributes: ["id", "name"] },
      ],
      order: [["totalScore", "DESC"]],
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
    const staff = await Staff.findByPk(req.params.id, {
      include: [{ model: Department, as: "department" }],
    });
    if (!staff) {
      return res.status(404).json({
        code: 404,
        message: "人员不存在",
      });
    }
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

router.get("/:id/archive", async (req, res) => {
  try {
    const staff = await Staff.findByPk(req.params.id, {
      include: [
        { model: Department, as: "department" },
        {
          model: ViolationRecord,
          as: "violations",
          include: [{ model: RuleItem, as: "ruleItem" }],
          order: [["violationTime", "DESC"]],
        },
        {
          model: TalkRecord,
          as: "talkRecords",
          order: [["talkTime", "DESC"]],
        },
      ],
    });

    if (!staff) {
      return res.status(404).json({
        code: 404,
        message: "人员不存在",
      });
    }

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

router.post("/", async (req, res) => {
  try {
    const staff = await Staff.create(req.body);
    res.json({
      code: 200,
      message: "创建成功",
      data: staff,
    });
  } catch (error) {
    res.status(500).json({
      code: 500,
      message: "创建失败",
      error: error.message,
    });
  }
});

router.put("/:id", async (req, res) => {
  try {
    const result = await sequelize.transaction(async (t) => {
      const staff = await Staff.findByPk(req.params.id, {
        transaction: t,
        lock: true,
      });
      if (!staff) {
        throw new Error("STAFF_NOT_FOUND");
      }

      const updateData = { ...req.body };
      const oldDeptId = staff.departmentId;

      if (updateData.totalScore !== undefined) {
        updateData.archiveStatus = resolveArchiveStatus(updateData.totalScore);
        updateData.isUnderWarning = resolveIsUnderWarning(
          updateData.totalScore,
        );
      }

      await staff.update(updateData, { transaction: t });

      const newDeptId =
        updateData.departmentId !== undefined
          ? updateData.departmentId
          : oldDeptId;
      if (newDeptId) {
        await recalculateDepartmentAvg(newDeptId, t);
      }
      if (oldDeptId && oldDeptId !== newDeptId) {
        await recalculateDepartmentAvg(oldDeptId, t);
      }

      return staff;
    });

    res.json({
      code: 200,
      message: "更新成功",
      data: result,
    });
  } catch (error) {
    if (error.message === "STAFF_NOT_FOUND") {
      return res.status(404).json({
        code: 404,
        message: "人员不存在",
      });
    }
    res.status(500).json({
      code: 500,
      message: "更新失败",
      error: error.message,
    });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const staff = await Staff.findByPk(req.params.id);
    if (!staff) {
      return res.status(404).json({
        code: 404,
        message: "人员不存在",
      });
    }
    await staff.update({ isActive: false });
    res.json({
      code: 200,
      message: "删除成功（已停用）",
    });
  } catch (error) {
    res.status(500).json({
      code: 500,
      message: "删除失败",
      error: error.message,
    });
  }
});

router.get("/:id/violations", async (req, res) => {
  try {
    const violations = await ViolationRecord.findAll({
      where: { staffId: req.params.id },
      include: [
        { model: RuleItem, as: "ruleItem" },
        { model: Department, as: "department", attributes: ["id", "name"] },
      ],
      order: [["violationTime", "DESC"]],
    });

    res.json({
      code: 200,
      message: "success",
      data: violations,
    });
  } catch (error) {
    res.status(500).json({
      code: 500,
      message: "查询失败",
      error: error.message,
    });
  }
});

router.get("/:id/talks", async (req, res) => {
  try {
    const talks = await TalkRecord.findAll({
      where: { staffId: req.params.id },
      include: [
        { model: Department, as: "department", attributes: ["id", "name"] },
        { model: ViolationRecord, as: "violation" },
      ],
      order: [["talkTime", "DESC"]],
    });

    res.json({
      code: 200,
      message: "success",
      data: talks,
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
