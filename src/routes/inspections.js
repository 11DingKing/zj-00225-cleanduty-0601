const express = require("express");
const router = express.Router();
const { Inspection, Department, Staff } = require("../models");
const { Op } = require("sequelize");

function generateInspectionNo() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const random = Math.floor(Math.random() * 10000)
    .toString()
    .padStart(4, "0");
  return `JC${year}${month}${random}`;
}

router.get("/", async (req, res) => {
  try {
    const {
      keyword,
      inspectionType,
      status,
      departmentId,
      checkDepartmentId,
      startDate,
      endDate,
      page = 1,
      pageSize = 20,
    } = req.query;

    const where = {};

    if (inspectionType) where.inspectionType = inspectionType;
    if (status) where.status = status;
    if (departmentId) where.departmentId = departmentId;
    if (checkDepartmentId) where.checkDepartmentId = checkDepartmentId;
    if (startDate)
      where.startDate = { ...where.startDate, [Op.gte]: new Date(startDate) };
    if (endDate)
      where.endDate = { ...where.endDate, [Op.lte]: new Date(endDate) };

    if (keyword) {
      where[Op.or] = [
        { title: { [Op.like]: `%${keyword}%` } },
        { inspectionNo: { [Op.like]: `%${keyword}%` } },
        { foundProblems: { [Op.like]: `%${keyword}%` } },
      ];
    }

    const offset = (page - 1) * pageSize;

    const { count, rows } = await Inspection.findAndCountAll({
      where,
      include: [
        { model: Department, as: "department", attributes: ["id", "name"] },
        {
          model: Department,
          as: "checkDepartment",
          attributes: ["id", "name"],
        },
      ],
      order: [["startDate", "DESC"]],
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
    const inspection = await Inspection.findByPk(req.params.id, {
      include: [
        { model: Department, as: "department" },
        { model: Department, as: "checkDepartment" },
      ],
    });

    if (!inspection) {
      return res.status(404).json({
        code: 404,
        message: "检查记录不存在",
      });
    }

    res.json({
      code: 200,
      message: "success",
      data: inspection,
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
    const inspection = await Inspection.create({
      ...req.body,
      inspectionNo: generateInspectionNo(),
    });

    res.json({
      code: 200,
      message: "创建成功",
      data: inspection,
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
    const inspection = await Inspection.findByPk(req.params.id);
    if (!inspection) {
      return res.status(404).json({
        code: 404,
        message: "检查记录不存在",
      });
    }

    await inspection.update(req.body);
    res.json({
      code: 200,
      message: "更新成功",
      data: inspection,
    });
  } catch (error) {
    res.status(500).json({
      code: 500,
      message: "更新失败",
      error: error.message,
    });
  }
});

router.post("/:id/start", async (req, res) => {
  try {
    const inspection = await Inspection.findByPk(req.params.id);
    if (!inspection) {
      return res.status(404).json({
        code: 404,
        message: "检查记录不存在",
      });
    }

    await inspection.update({
      status: "进行中",
      startDate: new Date(),
    });

    res.json({
      code: 200,
      message: "检查已开始",
      data: inspection,
    });
  } catch (error) {
    res.status(500).json({
      code: 500,
      message: "操作失败",
      error: error.message,
    });
  }
});

router.post("/:id/complete", async (req, res) => {
  try {
    const inspection = await Inspection.findByPk(req.params.id);
    if (!inspection) {
      return res.status(404).json({
        code: 404,
        message: "检查记录不存在",
      });
    }

    const { foundProblems, totalScore, reportUrl } = req.body;

    await inspection.update({
      status: "已完成",
      endDate: new Date(),
      foundProblems,
      totalScore,
      reportUrl,
    });

    res.json({
      code: 200,
      message: "检查已完成",
      data: inspection,
    });
  } catch (error) {
    res.status(500).json({
      code: 500,
      message: "操作失败",
      error: error.message,
    });
  }
});

router.post("/:id/rectify", async (req, res) => {
  try {
    const inspection = await Inspection.findByPk(req.params.id);
    if (!inspection) {
      return res.status(404).json({
        code: 404,
        message: "检查记录不存在",
      });
    }

    const { rectificationResult } = req.body;

    await inspection.update({
      status: "已整改",
      remark: rectificationResult
        ? `整改结果：${rectificationResult}`
        : inspection.remark,
    });

    res.json({
      code: 200,
      message: "已标记为整改完成",
      data: inspection,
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
    const inspection = await Inspection.findByPk(req.params.id);
    if (!inspection) {
      return res.status(404).json({
        code: 404,
        message: "检查记录不存在",
      });
    }

    await inspection.destroy();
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

module.exports = router;
