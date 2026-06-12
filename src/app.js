const express = require("express");
const bodyParser = require("body-parser");
const path = require("path");
const fs = require("fs");

const sequelize = require("./config/database");
const seedAll = require("./seeders");

const ruleItemsRouter = require("./routes/ruleItems");
const departmentsRouter = require("./routes/departments");
const staffRouter = require("./routes/staff");
const violationRecordsRouter = require("./routes/violationRecords");
const inspectionsRouter = require("./routes/inspections");
const talkRecordsRouter = require("./routes/talkRecords");
const statisticsRouter = require("./routes/statistics");
const periodEvaluationsRouter = require("./routes/periodEvaluations");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader(
    "Access-Control-Allow-Methods",
    "GET, POST, PUT, DELETE, OPTIONS",
  );
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  if (req.method === "OPTIONS") {
    return res.sendStatus(200);
  }
  next();
});

app.get("/", (req, res) => {
  res.json({
    code: 200,
    message: "医疗机构廉洁从业考评管理系统 API",
    version: "1.1.0",
    endpoints: {
      九项准则: "/api/rule-items",
      科室管理: "/api/departments",
      人员档案: "/api/staff",
      违规线索: "/api/violation-records",
      检查管理: "/api/inspections",
      谈话记录: "/api/talk-records",
      统计分析: "/api/statistics",
      周期考评: "/api/period-evaluations",
    },
  });
});

app.use("/api/rule-items", ruleItemsRouter);
app.use("/api/departments", departmentsRouter);
app.use("/api/staff", staffRouter);
app.use("/api/violation-records", violationRecordsRouter);
app.use("/api/inspections", inspectionsRouter);
app.use("/api/talk-records", talkRecordsRouter);
app.use("/api/statistics", statisticsRouter);
app.use("/api/period-evaluations", periodEvaluationsRouter);

app.use((req, res) => {
  res.status(404).json({
    code: 404,
    message: "接口不存在",
  });
});

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({
    code: 500,
    message: "服务器内部错误",
    error: err.message,
  });
});

async function startServer() {
  try {
    const dataDir = path.join(__dirname, "../data");
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }

    await sequelize.authenticate();
    console.log("数据库连接成功");

    await sequelize.sync({ force: false });
    console.log("数据库模型同步完成");

    await seedAll();

    app.listen(PORT, () => {
      console.log(`\n========================================`);
      console.log(`  廉洁从业考评管理系统已启动`);
      console.log(`  服务地址: http://localhost:${PORT}`);
      console.log(`========================================\n`);
      console.log("API 接口列表:");
      console.log("  - GET  /api/rule-items          九项准则条目");
      console.log("  - GET  /api/rule-items/grouped/by-rule  按准则分组");
      console.log("  - GET  /api/departments         科室列表");
      console.log("  - GET  /api/departments/:id     科室详情");
      console.log("  - GET  /api/staff               人员列表");
      console.log("  - GET  /api/staff/:id/archive   人员廉洁档案");
      console.log("  - POST /api/violation-records   登记违规线索");
      console.log(
        "  - POST /api/violation-records/:id/confirm  确认违规并扣分",
      );
      console.log("  - GET  /api/inspections         检查记录");
      console.log("  - POST /api/talk-records        创建谈话记录");
      console.log("  - GET  /api/statistics/overview 统计概览");
      console.log("  - GET  /api/statistics/department-ranking  科室排名");
      console.log(
        "  - GET  /api/statistics/violation-by-rule   按准则违规统计",
      );
      console.log("  - GET  /api/statistics/violation-trend     违规趋势");
      console.log("  ========== 周期考评模块 ==========");
      console.log(
        "  - GET  /api/period-evaluations/periods                考评周期列表",
      );
      console.log(
        "  - POST /api/period-evaluations/periods                创建考评周期",
      );
      console.log(
        "  - POST /api/period-evaluations/periods/:id/start-commitment  开启承诺期",
      );
      console.log(
        "  - POST /api/period-evaluations/periods/:id/start-evaluation  进入考评阶段",
      );
      console.log(
        "  - POST /api/period-evaluations/periods/:periodId/calculate  计算周期考评",
      );
      console.log(
        "  - GET  /api/period-evaluations/periods/:periodId/overview   周期概览",
      );
      console.log(
        "  - GET  /api/period-evaluations/commitments              承诺记录列表",
      );
      console.log(
        "  - POST /api/period-evaluations/commitments/:id/sign     签署承诺书",
      );
      console.log(
        "  - GET  /api/period-evaluations/periods/:periodId/uncommitted-staff  未签署人员",
      );
      console.log(
        "  - GET  /api/period-evaluations/summaries                周期汇总列表",
      );
      console.log(
        "  - GET  /api/period-evaluations/level-change-logs        等级变化留痕",
      );
      console.log(
        "  - GET  /api/period-evaluations/department-ranking-by-cards  按红黄牌科室排名",
      );
      console.log(
        "  - GET  /api/period-evaluations/staff/:staffId/history   人员考评历史",
      );
      console.log("");
    });
  } catch (error) {
    console.error("启动失败:", error);
    process.exit(1);
  }
}

startServer();

module.exports = app;
