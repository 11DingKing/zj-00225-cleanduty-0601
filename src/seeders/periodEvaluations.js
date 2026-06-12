const {
  IntegrityPeriod,
  IntegrityCommitment,
  ViolationRecord,
  Inspection,
  TalkRecord,
  Staff,
  sequelize,
} = require("../models");

function getQuarter(date) {
  return Math.floor(date.getMonth() / 3) + 1;
}

function getQuarterDateRange(year, quarter) {
  const startMonth = (quarter - 1) * 3;
  const startDate = new Date(year, startMonth, 1);
  const endDate = new Date(year, startMonth + 3, 0, 23, 59, 59);
  return { startDate, endDate };
}

let _noCounter = 0;
function generateNo(prefix) {
  _noCounter++;
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const counter = String(_noCounter).padStart(6, "0");
  return `${prefix}${year}${month}${day}${counter}`;
}

const periodData = [
  {
    periodName: "2025年第一季度廉洁从业考评",
    periodCode: "2025Q1",
    periodType: "季度",
    year: 2025,
    quarter: 1,
    status: "已完成",
    isActive: true,
    description: "2025年第一季度（1-3月）廉洁从业九项准则考评周期",
  },
  {
    periodName: "2025年第二季度廉洁从业考评",
    periodCode: "2025Q2",
    periodType: "季度",
    year: 2025,
    quarter: 2,
    status: "考评中",
    isActive: true,
    description: "2025年第二季度（4-6月）廉洁从业九项准则考评周期",
  },
];

async function seedPeriods() {
  try {
    const count = await IntegrityPeriod.count();
    if (count === 0) {
      const periodsWithDates = periodData.map((p) => {
        const { startDate, endDate } = getQuarterDateRange(p.year, p.quarter);
        return {
          ...p,
          startDate,
          endDate,
          commitmentDeadline: new Date(
            startDate.getFullYear(),
            startDate.getMonth(),
            15,
          ),
          evaluationDeadline: new Date(
            endDate.getFullYear(),
            endDate.getMonth(),
            endDate.getDate() + 15,
          ),
        };
      });
      await IntegrityPeriod.bulkCreate(periodsWithDates);
      console.log("考评周期数据初始化完成");
    } else {
      console.log("考评周期数据已存在，跳过初始化");
    }
  } catch (error) {
    console.error("初始化考评周期数据失败:", error);
  }
}

async function assignPeriodToViolations() {
  try {
    const violations = await ViolationRecord.findAll();
    const periods = await IntegrityPeriod.findAll();

    let updatedCount = 0;
    for (const v of violations) {
      if (v.periodId) continue;

      const vTime = v.violationTime
        ? new Date(v.violationTime)
        : v.handleTime
          ? new Date(v.handleTime)
          : null;
      if (!vTime) continue;

      const year = vTime.getFullYear();
      const quarter = getQuarter(vTime);
      const matchedPeriod = periods.find(
        (p) => p.year === year && p.quarter === quarter,
      );

      if (matchedPeriod) {
        await v.update({ periodId: matchedPeriod.id });
        updatedCount++;
      }
    }
    if (updatedCount > 0) {
      console.log(`已为${updatedCount}条违规记录挂上周期归属`);
    } else {
      console.log("违规记录周期归属已存在或无需更新，跳过");
    }
  } catch (error) {
    console.error("为违规记录分配周期归属失败:", error);
  }
}

async function assignPeriodToInspections() {
  try {
    const inspections = await Inspection.findAll();
    const periods = await IntegrityPeriod.findAll();

    let updatedCount = 0;
    for (const insp of inspections) {
      if (insp.periodId) continue;

      const inspTime = insp.startDate
        ? new Date(insp.startDate)
        : insp.endDate
          ? new Date(insp.endDate)
          : null;
      if (!inspTime) continue;

      const year = inspTime.getFullYear();
      const quarter = getQuarter(inspTime);
      const matchedPeriod = periods.find(
        (p) => p.year === year && p.quarter === quarter,
      );

      if (matchedPeriod) {
        await insp.update({ periodId: matchedPeriod.id });
        updatedCount++;
      }
    }
    if (updatedCount > 0) {
      console.log(`已为${updatedCount}条检查记录挂上周期归属`);
    } else {
      console.log("检查记录周期归属已存在或无需更新，跳过");
    }
  } catch (error) {
    console.error("为检查记录分配周期归属失败:", error);
  }
}

async function assignPeriodToTalkRecords() {
  try {
    const talks = await TalkRecord.findAll();
    const periods = await IntegrityPeriod.findAll();

    let updatedCount = 0;
    for (const t of talks) {
      if (t.periodId) continue;

      const tTime = t.talkTime ? new Date(t.talkTime) : null;
      if (!tTime) continue;

      const year = tTime.getFullYear();
      const quarter = getQuarter(tTime);
      const matchedPeriod = periods.find(
        (p) => p.year === year && p.quarter === quarter,
      );

      if (matchedPeriod) {
        await t.update({ periodId: matchedPeriod.id });
        updatedCount++;
      }
    }
    if (updatedCount > 0) {
      console.log(`已为${updatedCount}条谈话记录挂上周期归属`);
    } else {
      console.log("谈话记录周期归属已存在或无需更新，跳过");
    }
  } catch (error) {
    console.error("为谈话记录分配周期归属失败:", error);
  }
}

async function seedCommitments() {
  try {
    const count = await IntegrityCommitment.count();
    if (count > 0) {
      console.log("廉洁承诺记录已存在，跳过初始化");
      return;
    }

    const periods = await IntegrityPeriod.findAll({
      order: [
        ["year", "ASC"],
        ["quarter", "ASC"],
      ],
    });
    const staffList = await Staff.findAll({ where: { isActive: true } });

    if (periods.length === 0 || staffList.length === 0) {
      console.log("考评周期或人员数据不完整，跳过承诺记录初始化");
      return;
    }

    const commitmentContent =
      "本人郑重承诺：严格遵守廉洁从业九项准则，自觉抵制各种不正之风，廉洁行医，诚信服务，不收受红包、回扣，不接受商业提成，不参与欺诈骗保，不实施过度诊疗，不违规接受捐赠，不泄露患者隐私，不牟利转介患者，不破坏就医公平，不收受企业回扣。如有违反，自愿接受相应处理。";

    const witnesses = ["纪检办 小张", "纪检办 小李", "医务科 张科长", null];

    for (const period of periods) {
      const { startDate, commitmentDeadline } = getQuarterDateRange(
        period.year,
        period.quarter,
      );

      for (let i = 0; i < staffList.length; i++) {
        const staff = staffList[i];

        let signStatus = "已签署";
        let signTime = new Date(
          startDate.getTime() +
            Math.random() *
              ((commitmentDeadline?.getTime() || Date.now()) -
                startDate.getTime()),
        );

        if (period.periodCode === "2025Q2") {
          if (i % 7 === 0) {
            signStatus = "待签署";
            signTime = null;
          } else if (i % 11 === 0) {
            signStatus = "逾期未签";
            signTime = new Date(
              (commitmentDeadline?.getTime() || Date.now()) +
                Math.random() * 7 * 24 * 60 * 60 * 1000,
            );
          }
        }

        const commitment = {
          commitmentNo: generateNo("CN"),
          periodId: period.id,
          staffId: staff.id,
          departmentId: staff.departmentId,
          signStatus,
          signTime,
          signIp: signTime
            ? `192.168.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}`
            : null,
          commitmentContent,
          signature:
            signStatus === "已签署" || signStatus === "逾期未签"
              ? `${staff.name}(电子签)`
              : null,
          witness: signTime
            ? witnesses[Math.floor(Math.random() * witnesses.length)]
            : null,
        };

        await IntegrityCommitment.create(commitment);
      }
    }

    console.log("廉洁承诺记录初始化完成");
  } catch (error) {
    console.error("初始化廉洁承诺记录失败:", error);
  }
}

async function seedPeriodEvaluations() {
  await seedPeriods();
  await assignPeriodToViolations();
  await assignPeriodToInspections();
  await assignPeriodToTalkRecords();
  await seedCommitments();
}

module.exports = seedPeriodEvaluations;
