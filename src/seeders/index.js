const seedRuleItems = require("./ruleItems");
const seedDepartmentsAndStaff = require("./departmentsAndStaff");
const seedViolationsAndTalks = require("./violationsAndTalks");
const seedPeriodEvaluations = require("./periodEvaluations");

async function seedAll() {
  console.log("开始初始化数据库...");

  await seedRuleItems();
  await seedDepartmentsAndStaff();
  await seedViolationsAndTalks();
  await seedPeriodEvaluations();

  console.log("数据库初始化完成！");
}

module.exports = seedAll;
