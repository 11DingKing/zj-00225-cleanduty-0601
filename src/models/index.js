const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const RuleItem = sequelize.define(
  "RuleItem",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    ruleNumber: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    ruleTitle: {
      type: DataTypes.STRING(200),
      allowNull: false,
    },
    itemTitle: {
      type: DataTypes.STRING(200),
      allowNull: false,
    },
    itemDescription: {
      type: DataTypes.TEXT,
    },
    maxScore: {
      type: DataTypes.INTEGER,
      defaultValue: 10,
    },
    deductionRule: {
      type: DataTypes.TEXT,
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
    },
  },
  {
    tableName: "rule_items",
  },
);

const Department = sequelize.define(
  "Department",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    name: {
      type: DataTypes.STRING(100),
      allowNull: false,
      unique: true,
    },
    deptCode: {
      type: DataTypes.STRING(50),
      unique: true,
    },
    director: {
      type: DataTypes.STRING(50),
    },
    phone: {
      type: DataTypes.STRING(20),
    },
    description: {
      type: DataTypes.TEXT,
    },
    totalScore: {
      type: DataTypes.INTEGER,
      defaultValue: 100,
    },
    rank: {
      type: DataTypes.INTEGER,
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
    },
  },
  {
    tableName: "departments",
  },
);

const Staff = sequelize.define(
  "Staff",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    staffNo: {
      type: DataTypes.STRING(50),
      unique: true,
      allowNull: false,
    },
    name: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    gender: {
      type: DataTypes.ENUM("男", "女"),
      defaultValue: "男",
    },
    title: {
      type: DataTypes.STRING(50),
    },
    position: {
      type: DataTypes.STRING(50),
    },
    phone: {
      type: DataTypes.STRING(20),
    },
    departmentId: {
      type: DataTypes.INTEGER,
    },
    totalScore: {
      type: DataTypes.INTEGER,
      defaultValue: 100,
    },
    violationCount: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
    },
    talkCount: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
    },
    isUnderWarning: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
    archiveStatus: {
      type: DataTypes.ENUM("正常", "预警", "重点关注"),
      defaultValue: "正常",
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
    },
  },
  {
    tableName: "staff",
  },
);

const IntegrityPeriod = sequelize.define(
  "IntegrityPeriod",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    periodName: {
      type: DataTypes.STRING(100),
      allowNull: false,
    },
    periodCode: {
      type: DataTypes.STRING(50),
      allowNull: true,
    },
    periodType: {
      type: DataTypes.ENUM("季度", "半年", "年度"),
      defaultValue: "季度",
    },
    year: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    quarter: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    startDate: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    endDate: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    commitmentDeadline: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    evaluationDeadline: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    status: {
      type: DataTypes.ENUM("未开始", "承诺期", "考评中", "已完成"),
      defaultValue: "未开始",
    },
    description: {
      type: DataTypes.TEXT,
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
    },
  },
  {
    tableName: "integrity_periods",
  },
);

const IntegrityCommitment = sequelize.define(
  "IntegrityCommitment",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    commitmentNo: {
      type: DataTypes.STRING(50),
      unique: true,
    },
    periodId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    staffId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    departmentId: {
      type: DataTypes.INTEGER,
    },
    signStatus: {
      type: DataTypes.ENUM("待签署", "已签署", "逾期未签"),
      defaultValue: "待签署",
    },
    signTime: {
      type: DataTypes.DATE,
    },
    signIp: {
      type: DataTypes.STRING(50),
    },
    commitmentContent: {
      type: DataTypes.TEXT,
    },
    signature: {
      type: DataTypes.STRING(200),
    },
    witness: {
      type: DataTypes.STRING(50),
    },
    remark: {
      type: DataTypes.TEXT,
    },
  },
  {
    tableName: "integrity_commitments",
  },
);

const PeriodSummary = sequelize.define(
  "PeriodSummary",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    summaryNo: {
      type: DataTypes.STRING(50),
      unique: true,
    },
    periodId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    staffId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    departmentId: {
      type: DataTypes.INTEGER,
    },
    ruleScores: {
      type: DataTypes.TEXT,
    },
    selfCheckDeduction: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
    },
    mutualCheckDeduction: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
    },
    totalDeduction: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
    },
    initialScore: {
      type: DataTypes.INTEGER,
      defaultValue: 100,
    },
    finalScore: {
      type: DataTypes.INTEGER,
      defaultValue: 100,
    },
    integrityLevel: {
      type: DataTypes.ENUM("优秀", "良好", "一般", "预警", "重点关注"),
      defaultValue: "优秀",
    },
    warningCard: {
      type: DataTypes.ENUM("无", "黄牌", "红牌"),
      defaultValue: "无",
    },
    hasCommitment: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
    commitmentPassed: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
    },
    evaluationStatus: {
      type: DataTypes.ENUM("待考评", "考评中", "已通过", "不予通过"),
      defaultValue: "待考评",
    },
    needTalk: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
    talkTriggered: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
    violationCount: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
    },
    remark: {
      type: DataTypes.TEXT,
    },
    evaluatedAt: {
      type: DataTypes.DATE,
    },
  },
  {
    tableName: "period_summaries",
  },
);

const LevelChangeLog = sequelize.define(
  "LevelChangeLog",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    periodId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    staffId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    departmentId: {
      type: DataTypes.INTEGER,
    },
    changeType: {
      type: DataTypes.ENUM(
        "等级变更",
        "黄牌挂出",
        "黄牌解除",
        "红牌挂出",
        "红牌解除",
        "进入谈话名单",
      ),
      allowNull: false,
    },
    previousLevel: {
      type: DataTypes.STRING(50),
    },
    newLevel: {
      type: DataTypes.STRING(50),
    },
    previousCard: {
      type: DataTypes.STRING(20),
    },
    newCard: {
      type: DataTypes.STRING(20),
    },
    changeReason: {
      type: DataTypes.TEXT,
    },
    changeTime: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
    operatorId: {
      type: DataTypes.INTEGER,
    },
    operatorName: {
      type: DataTypes.STRING(50),
    },
    remark: {
      type: DataTypes.TEXT,
    },
  },
  {
    tableName: "level_change_logs",
  },
);

const ViolationRecord = sequelize.define(
  "ViolationRecord",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    recordNo: {
      type: DataTypes.STRING(50),
      unique: true,
    },
    staffId: {
      type: DataTypes.INTEGER,
    },
    departmentId: {
      type: DataTypes.INTEGER,
    },
    periodId: {
      type: DataTypes.INTEGER,
    },
    violationType: {
      type: DataTypes.ENUM(
        "收受红包",
        "接受企业利益输送",
        "违规外出会诊",
        "违规多点执业",
        "借学术活动收好处",
        "其他",
      ),
      allowNull: false,
    },
    ruleItemId: {
      type: DataTypes.INTEGER,
    },
    violationTime: {
      type: DataTypes.DATE,
    },
    violationLocation: {
      type: DataTypes.STRING(200),
    },
    description: {
      type: DataTypes.TEXT,
    },
    involvedAmount: {
      type: DataTypes.DECIMAL(10, 2),
      defaultValue: 0,
    },
    sourceType: {
      type: DataTypes.ENUM(
        "自查",
        "科室互查",
        "群众举报",
        "上级检查",
        "媒体曝光",
        "其他",
      ),
    },
    reporter: {
      type: DataTypes.STRING(50),
    },
    deductionScore: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
    },
    status: {
      type: DataTypes.ENUM("待核实", "核实中", "已确认", "已处理", "不属实"),
      defaultValue: "待核实",
    },
    handleResult: {
      type: DataTypes.TEXT,
    },
    handleTime: {
      type: DataTypes.DATE,
    },
    isDeducted: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
    remark: {
      type: DataTypes.TEXT,
    },
  },
  {
    tableName: "violation_records",
  },
);

const Inspection = sequelize.define(
  "Inspection",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    inspectionNo: {
      type: DataTypes.STRING(50),
      unique: true,
    },
    inspectionType: {
      type: DataTypes.ENUM("自查", "科室互查", "专项检查"),
      allowNull: false,
    },
    title: {
      type: DataTypes.STRING(200),
      allowNull: false,
    },
    periodId: {
      type: DataTypes.INTEGER,
    },
    departmentId: {
      type: DataTypes.INTEGER,
    },
    checkDepartmentId: {
      type: DataTypes.INTEGER,
    },
    inspectorIds: {
      type: DataTypes.STRING(500),
    },
    startDate: {
      type: DataTypes.DATE,
    },
    endDate: {
      type: DataTypes.DATE,
    },
    checkScope: {
      type: DataTypes.TEXT,
    },
    foundProblems: {
      type: DataTypes.TEXT,
    },
    totalScore: {
      type: DataTypes.INTEGER,
    },
    status: {
      type: DataTypes.ENUM("待开始", "进行中", "已完成", "已整改"),
      defaultValue: "待开始",
    },
    reportUrl: {
      type: DataTypes.STRING(500),
    },
    remark: {
      type: DataTypes.TEXT,
    },
  },
  {
    tableName: "inspections",
  },
);

const TalkRecord = sequelize.define(
  "TalkRecord",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    talkNo: {
      type: DataTypes.STRING(50),
      unique: true,
    },
    periodId: {
      type: DataTypes.INTEGER,
    },
    periodSummaryId: {
      type: DataTypes.INTEGER,
    },
    staffId: {
      type: DataTypes.INTEGER,
    },
    departmentId: {
      type: DataTypes.INTEGER,
    },
    violationRecordId: {
      type: DataTypes.INTEGER,
    },
    talkType: {
      type: DataTypes.ENUM("提醒谈话", "诫勉谈话", "警示谈话", "回访谈话"),
      defaultValue: "提醒谈话",
    },
    talkLevel: {
      type: DataTypes.ENUM("一般", "较重", "严重"),
      defaultValue: "一般",
    },
    talkReason: {
      type: DataTypes.TEXT,
    },
    talkTime: {
      type: DataTypes.DATE,
    },
    talkLocation: {
      type: DataTypes.STRING(200),
    },
    talker: {
      type: DataTypes.STRING(100),
    },
    talkerPosition: {
      type: DataTypes.STRING(50),
    },
    recorder: {
      type: DataTypes.STRING(50),
    },
    content: {
      type: DataTypes.TEXT,
    },
    staffOpinion: {
      type: DataTypes.TEXT,
    },
    rectificationMeasures: {
      type: DataTypes.TEXT,
    },
    rectificationDeadline: {
      type: DataTypes.DATE,
    },
    rectificationResult: {
      type: DataTypes.TEXT,
    },
    isRectified: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
    rectificationCheckTime: {
      type: DataTypes.DATE,
    },
    status: {
      type: DataTypes.ENUM("待谈话", "谈话完成", "整改中", "已完成"),
      defaultValue: "待谈话",
    },
    remark: {
      type: DataTypes.TEXT,
    },
  },
  {
    tableName: "talk_records",
  },
);

Staff.belongsTo(Department, { foreignKey: "departmentId", as: "department" });
Department.hasMany(Staff, { foreignKey: "departmentId", as: "staff" });

ViolationRecord.belongsTo(IntegrityPeriod, {
  foreignKey: "periodId",
  as: "period",
});
IntegrityPeriod.hasMany(ViolationRecord, {
  foreignKey: "periodId",
  as: "violations",
});
ViolationRecord.belongsTo(Staff, { foreignKey: "staffId", as: "staff" });
ViolationRecord.belongsTo(Department, {
  foreignKey: "departmentId",
  as: "department",
});
ViolationRecord.belongsTo(RuleItem, {
  foreignKey: "ruleItemId",
  as: "ruleItem",
});
Staff.hasMany(ViolationRecord, { foreignKey: "staffId", as: "violations" });
Department.hasMany(ViolationRecord, {
  foreignKey: "departmentId",
  as: "violations",
});

Inspection.belongsTo(IntegrityPeriod, {
  foreignKey: "periodId",
  as: "period",
});
IntegrityPeriod.hasMany(Inspection, {
  foreignKey: "periodId",
  as: "inspections",
});
Inspection.belongsTo(Department, {
  foreignKey: "departmentId",
  as: "department",
});
Inspection.belongsTo(Department, {
  foreignKey: "checkDepartmentId",
  as: "checkDepartment",
});
Department.hasMany(Inspection, {
  foreignKey: "departmentId",
  as: "inspections",
});

IntegrityCommitment.belongsTo(IntegrityPeriod, {
  foreignKey: "periodId",
  as: "period",
});
IntegrityPeriod.hasMany(IntegrityCommitment, {
  foreignKey: "periodId",
  as: "commitments",
});
IntegrityCommitment.belongsTo(Staff, {
  foreignKey: "staffId",
  as: "staff",
});
Staff.hasMany(IntegrityCommitment, {
  foreignKey: "staffId",
  as: "commitments",
});
IntegrityCommitment.belongsTo(Department, {
  foreignKey: "departmentId",
  as: "department",
});
Department.hasMany(IntegrityCommitment, {
  foreignKey: "departmentId",
  as: "commitments",
});

PeriodSummary.belongsTo(IntegrityPeriod, {
  foreignKey: "periodId",
  as: "period",
});
IntegrityPeriod.hasMany(PeriodSummary, {
  foreignKey: "periodId",
  as: "summaries",
});
PeriodSummary.belongsTo(Staff, {
  foreignKey: "staffId",
  as: "staff",
});
Staff.hasMany(PeriodSummary, {
  foreignKey: "staffId",
  as: "periodSummaries",
});
PeriodSummary.belongsTo(Department, {
  foreignKey: "departmentId",
  as: "department",
});
Department.hasMany(PeriodSummary, {
  foreignKey: "departmentId",
  as: "periodSummaries",
});

LevelChangeLog.belongsTo(IntegrityPeriod, {
  foreignKey: "periodId",
  as: "period",
});
IntegrityPeriod.hasMany(LevelChangeLog, {
  foreignKey: "periodId",
  as: "changeLogs",
});
LevelChangeLog.belongsTo(Staff, {
  foreignKey: "staffId",
  as: "staff",
});
Staff.hasMany(LevelChangeLog, {
  foreignKey: "staffId",
  as: "levelChangeLogs",
});
LevelChangeLog.belongsTo(Department, {
  foreignKey: "departmentId",
  as: "department",
});
Department.hasMany(LevelChangeLog, {
  foreignKey: "departmentId",
  as: "levelChangeLogs",
});

TalkRecord.belongsTo(IntegrityPeriod, {
  foreignKey: "periodId",
  as: "period",
});
IntegrityPeriod.hasMany(TalkRecord, {
  foreignKey: "periodId",
  as: "talkRecords",
});
TalkRecord.belongsTo(PeriodSummary, {
  foreignKey: "periodSummaryId",
  as: "periodSummary",
});
PeriodSummary.hasMany(TalkRecord, {
  foreignKey: "periodSummaryId",
  as: "talkRecords",
});
TalkRecord.belongsTo(Staff, { foreignKey: "staffId", as: "staff" });
TalkRecord.belongsTo(Department, {
  foreignKey: "departmentId",
  as: "department",
});
TalkRecord.belongsTo(ViolationRecord, {
  foreignKey: "violationRecordId",
  as: "violation",
});
Staff.hasMany(TalkRecord, { foreignKey: "staffId", as: "talkRecords" });
Department.hasMany(TalkRecord, {
  foreignKey: "departmentId",
  as: "talkRecords",
});

module.exports = {
  sequelize,
  RuleItem,
  Department,
  Staff,
  ViolationRecord,
  Inspection,
  TalkRecord,
  IntegrityPeriod,
  IntegrityCommitment,
  PeriodSummary,
  LevelChangeLog,
};
