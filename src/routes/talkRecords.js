const express = require("express");
const router = express.Router();
const { TalkRecord, Staff, Department, ViolationRecord } = require("../models");
const { Op } = require("sequelize");

function generateTalkNo() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const random = Math.floor(Math.random() * 10000)
    .toString()
    .padStart(4, "0");
  return `TJ${year}${month}${random}`;
}

router.get("/", async (req, res) => {
  try {
    const {
      keyword,
      talkType,
      talkLevel,
      status,
      departmentId,
      staffId,
      isRectified,
      startDate,
      endDate,
      page = 1,
      pageSize = 20,
    } = req.query;

    const where = {};

    if (talkType) where.talkType = talkType;
    if (talkLevel) where.talkLevel = talkLevel;
    if (status) where.status = status;
    if (departmentId) where.departmentId = departmentId;
    if (staffId) where.staffId = staffId;
    if (isRectified !== undefined) where.isRectified = isRectified;
    if (startDate)
      where.talkTime = { ...where.talkTime, [Op.gte]: new Date(startDate) };
    if (endDate)
      where.talkTime = { ...where.talkTime, [Op.lte]: new Date(endDate) };

    if (keyword) {
      where[Op.or] = [
        { talkReason: { [Op.like]: `%${keyword}%` } },
        { talkNo: { [Op.like]: `%${keyword}%` } },
        { talker: { [Op.like]: `%${keyword}%` } },
      ];
    }

    const offset = (page - 1) * pageSize;

    const { count, rows } = await TalkRecord.findAndCountAll({
      where,
      include: [
        { model: Staff, as: "staff", attributes: ["id", "name", "staffNo"] },
        { model: Department, as: "department", attributes: ["id", "name"] },
        {
          model: ViolationRecord,
          as: "violation",
          attributes: ["id", "recordNo", "violationType"],
        },
      ],
      order: [["talkTime", "DESC"]],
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
    const talk = await TalkRecord.findByPk(req.params.id, {
      include: [
        { model: Staff, as: "staff" },
        { model: Department, as: "department" },
        { model: ViolationRecord, as: "violation" },
      ],
    });

    if (!talk) {
      return res.status(404).json({
        code: 404,
        message: "谈话记录不存在",
      });
    }

    res.json({
      code: 200,
      message: "success",
      data: talk,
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
    const { staffId, ...rest } = req.body;

    const staff = staffId ? await Staff.findByPk(staffId) : null;

    const talk = await TalkRecord.create({
      ...rest,
      staffId,
      departmentId: staff ? staff.departmentId : rest.departmentId,
      talkNo: generateTalkNo(),
    });

    if (staff) {
      await staff.update({
        talkCount: staff.talkCount + 1,
      });
    }

    res.json({
      code: 200,
      message: "创建成功",
      data: talk,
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
    const talk = await TalkRecord.findByPk(req.params.id);
    if (!talk) {
      return res.status(404).json({
        code: 404,
        message: "谈话记录不存在",
      });
    }

    await talk.update(req.body);
    res.json({
      code: 200,
      message: "更新成功",
      data: talk,
    });
  } catch (error) {
    res.status(500).json({
      code: 500,
      message: "更新失败",
      error: error.message,
    });
  }
});

router.post("/:id/complete-talk", async (req, res) => {
  try {
    const talk = await TalkRecord.findByPk(req.params.id);
    if (!talk) {
      return res.status(404).json({
        code: 404,
        message: "谈话记录不存在",
      });
    }

    const {
      content,
      staffOpinion,
      rectificationMeasures,
      rectificationDeadline,
    } = req.body;

    await talk.update({
      content,
      staffOpinion,
      rectificationMeasures,
      rectificationDeadline,
      status: "谈话完成",
    });

    res.json({
      code: 200,
      message: "谈话已完成",
      data: talk,
    });
  } catch (error) {
    res.status(500).json({
      code: 500,
      message: "操作失败",
      error: error.message,
    });
  }
});

router.post("/:id/start-rectification", async (req, res) => {
  try {
    const talk = await TalkRecord.findByPk(req.params.id);
    if (!talk) {
      return res.status(404).json({
        code: 404,
        message: "谈话记录不存在",
      });
    }

    await talk.update({
      status: "整改中",
    });

    res.json({
      code: 200,
      message: "已进入整改阶段",
      data: talk,
    });
  } catch (error) {
    res.status(500).json({
      code: 500,
      message: "操作失败",
      error: error.message,
    });
  }
});

router.post("/:id/complete-rectification", async (req, res) => {
  try {
    const talk = await TalkRecord.findByPk(req.params.id);
    if (!talk) {
      return res.status(404).json({
        code: 404,
        message: "谈话记录不存在",
      });
    }

    const { rectificationResult, remark } = req.body;

    await talk.update({
      rectificationResult,
      isRectified: true,
      rectificationCheckTime: new Date(),
      status: "已完成",
      remark,
    });

    if (talk.staffId) {
      const staff = await Staff.findByPk(talk.staffId);
      if (staff && staff.totalScore > 70) {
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
    }

    res.json({
      code: 200,
      message: "整改已完成",
      data: talk,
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
    const talk = await TalkRecord.findByPk(req.params.id);
    if (!talk) {
      return res.status(404).json({
        code: 404,
        message: "谈话记录不存在",
      });
    }

    if (talk.staffId) {
      const staff = await Staff.findByPk(talk.staffId);
      if (staff && staff.talkCount > 0) {
        await staff.update({ talkCount: staff.talkCount - 1 });
      }
    }

    await talk.destroy();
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
    const where = {};

    if (startDate)
      where.talkTime = { ...where.talkTime, [Op.gte]: new Date(startDate) };
    if (endDate)
      where.talkTime = { ...where.talkTime, [Op.lte]: new Date(endDate) };
    if (departmentId) where.departmentId = departmentId;

    const records = await TalkRecord.findAll({ where });

    const typeStats = {};
    records.forEach((r) => {
      const type = r.talkType;
      if (!typeStats[type]) {
        typeStats[type] = { type, count: 0 };
      }
      typeStats[type].count++;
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
