const express = require("express");
const router = express.Router();
const { RuleItem } = require("../models");
const { Op } = require("sequelize");

router.get("/", async (req, res) => {
  try {
    const { ruleNumber, keyword, isActive } = req.query;
    const where = {};

    if (ruleNumber) where.ruleNumber = ruleNumber;
    if (isActive !== undefined) where.isActive = isActive;
    if (keyword) {
      where[Op.or] = [
        { itemTitle: { [Op.like]: `%${keyword}%` } },
        { ruleTitle: { [Op.like]: `%${keyword}%` } },
        { itemDescription: { [Op.like]: `%${keyword}%` } },
      ];
    }

    const items = await RuleItem.findAll({
      where,
      order: [
        ["ruleNumber", "ASC"],
        ["id", "ASC"],
      ],
    });

    res.json({
      code: 200,
      message: "success",
      data: items,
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
    const item = await RuleItem.findByPk(req.params.id);
    if (!item) {
      return res.status(404).json({
        code: 404,
        message: "准则条目不存在",
      });
    }
    res.json({
      code: 200,
      message: "success",
      data: item,
    });
  } catch (error) {
    res.status(500).json({
      code: 500,
      message: "查询失败",
      error: error.message,
    });
  }
});

router.get("/grouped/by-rule", async (req, res) => {
  try {
    const allItems = await RuleItem.findAll({
      where: { isActive: true },
      order: [
        ["ruleNumber", "ASC"],
        ["id", "ASC"],
      ],
    });

    const grouped = {};
    allItems.forEach((item) => {
      const key = `第${item.ruleNumber}项：${item.ruleTitle}`;
      if (!grouped[key]) {
        grouped[key] = {
          ruleNumber: item.ruleNumber,
          ruleTitle: item.ruleTitle,
          items: [],
        };
      }
      grouped[key].items.push(item);
    });

    const result = Object.values(grouped);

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

router.post("/", async (req, res) => {
  try {
    const item = await RuleItem.create(req.body);
    res.json({
      code: 200,
      message: "创建成功",
      data: item,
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
    const item = await RuleItem.findByPk(req.params.id);
    if (!item) {
      return res.status(404).json({
        code: 404,
        message: "准则条目不存在",
      });
    }
    await item.update(req.body);
    res.json({
      code: 200,
      message: "更新成功",
      data: item,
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
    const item = await RuleItem.findByPk(req.params.id);
    if (!item) {
      return res.status(404).json({
        code: 404,
        message: "准则条目不存在",
      });
    }
    await item.destroy();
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
