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
};
