const express = require("express");
const router = express.Router();
const { Department, Staff } = require("../models");
const { Op } = require("sequelize");

router.get("/", async (req, res) => {
  try {
    const { keyword, isActive } = req.query;
    const where = {};

    if (isActive !== undefined) where.isActive = isActive;
    if (keyword) {
      where[Op.or] = [
        { name: { [Op.like]: `%${keyword}%` } },
        { deptCode: { [Op.like]: `%${keyword}%` } },
      ];
    }

    const departments = await Department.findAll({
      where,
      order: [["totalScore", "DESC"]],
      include: [{ model: Staff, as: "staff", attributes: ["id", "name"] }],
    });

    res.json({
      code: 200,
      message: "success",
      data: departments,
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
    const department = await Department.findByPk(req.params.id, {
      include: [{ model: Staff, as: "staff" }],
    });
    if (!department) {
      return res.status(404).json({
        code: 404,
        message: "科室不存在",
      });
    }
    res.json({
      code: 200,
      message: "success",
      data: department,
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
    const department = await Department.create(req.body);
    res.json({
      code: 200,
      message: "创建成功",
      data: department,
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
    const department = await Department.findByPk(req.params.id);
    if (!department) {
      return res.status(404).json({
        code: 404,
        message: "科室不存在",
      });
    }
    await department.update(req.body);
    res.json({
      code: 200,
      message: "更新成功",
      data: department,
    });
  } catch (error) {
    res.status(500).json({
      code: 500,
      message: "更新失败",
      error: error.message,
    });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const department = await Department.findByPk(req.params.id);
    if (!department) {
      return res.status(404).json({
        code: 404,
        message: "科室不存在",
      });
    }
    await department.destroy();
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

router.get("/:id/summary", async (req, res) => {
  try {
    const department = await Department.findByPk(req.params.id, {
      include: [{ model: Staff, as: "staff" }],
    });

    if (!department) {
      return res.status(404).json({
        code: 404,
        message: "科室不存在",
      });
    }

    const staffList = department.staff || [];
    const totalStaff = staffList.length;
    const warningCount = staffList.filter((s) => s.isUnderWarning).length;
    const avgScore =
      totalStaff > 0
        ? Math.round(
            staffList.reduce((sum, s) => sum + s.totalScore, 0) / totalStaff,
          )
        : 0;
    const totalViolations = staffList.reduce(
      (sum, s) => sum + (s.violationCount || 0),
      0,
    );
    const totalTalks = staffList.reduce(
      (sum, s) => sum + (s.talkCount || 0),
      0,
    );

    res.json({
      code: 200,
      message: "success",
      data: {
        department,
        summary: {
          totalStaff,
          warningCount,
          avgScore,
          totalViolations,
          totalTalks,
        },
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

module.exports = router;
