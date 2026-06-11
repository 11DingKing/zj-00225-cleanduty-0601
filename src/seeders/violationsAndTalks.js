const { ViolationRecord, TalkRecord, Staff, Department } = require("../models");

const violationRecordsData = [
  {
    recordNo: "WX202501001",
    staffId: 6,
    departmentId: 2,
    violationType: "收受红包",
    ruleItemId: 10,
    violationTime: "2025-01-15T09:30:00",
    violationLocation: "外科医生办公室",
    description:
      "患者家属为感谢手术成功，在办公室塞给李明华主任2000元红包，当场退还未果，后上交纪检部门。",
    involvedAmount: 2000,
    sourceType: "群众举报",
    reporter: "匿名举报",
    deductionScore: 10,
    status: "已处理",
    handleResult: "已批评教育，红包已上交，给予全院通报批评",
    handleTime: "2025-01-20T14:00:00",
    isDeducted: true,
  },
  {
    recordNo: "WX202502001",
    staffId: 18,
    departmentId: 5,
    violationType: "接受企业利益输送",
    ruleItemId: 12,
    violationTime: "2025-02-10T11:00:00",
    violationLocation: "某酒店",
    description:
      "刘德伟在药品采购考察期间，接受某药企安排的宴请和礼品，价值约5000元。",
    involvedAmount: 5000,
    sourceType: "上级检查",
    reporter: "卫健委检查组",
    deductionScore: 12,
    status: "已处理",
    handleResult: "给予诫勉谈话，退还相关费用，扣发当月绩效",
    handleTime: "2025-02-25T10:00:00",
    isDeducted: true,
  },
  {
    recordNo: "WX202503001",
    staffId: 18,
    departmentId: 5,
    violationType: "借学术活动收好处",
    ruleItemId: 13,
    violationTime: "2025-03-20T08:00:00",
    violationLocation: "学术会议现场",
    description:
      "刘德伟作为会议讲者，参加某器械公司赞助的学术会议，收受企业支付的讲课费超标准3000元。",
    involvedAmount: 3000,
    sourceType: "科室互查",
    reporter: "内科检查组",
    deductionScore: 8,
    status: "已处理",
    handleResult: "退还超额部分，给予提醒谈话",
    handleTime: "2025-04-05T15:00:00",
    isDeducted: true,
  },
  {
    recordNo: "WX202504001",
    staffId: 2,
    departmentId: 1,
    violationType: "违规外出会诊",
    ruleItemId: 14,
    violationTime: "2025-04-12T14:00:00",
    violationLocation: "某民营医院",
    description:
      "李雪梅未按规定报备，私自到外地某民营医院会诊并收取会诊费2000元。",
    involvedAmount: 2000,
    sourceType: "群众举报",
    reporter: "匿名",
    deductionScore: 8,
    status: "已确认",
    handleResult: "待处理",
    handleTime: null,
    isDeducted: false,
  },
  {
    recordNo: "WX202505001",
    staffId: 11,
    departmentId: 3,
    violationType: "其他",
    ruleItemId: 7,
    violationTime: "2025-05-08T16:00:00",
    violationLocation: "妇产科门诊",
    description:
      "王秀兰因工作疏忽，将两名患者的检查结果告知错误对象，造成轻度隐私泄露。",
    involvedAmount: 0,
    sourceType: "自查",
    reporter: "自查发现",
    deductionScore: 5,
    status: "已处理",
    handleResult: "批评教育，向患者道歉",
    handleTime: "2025-05-10T10:00:00",
    isDeducted: true,
  },
  {
    recordNo: "WX202506001",
    staffId: 9,
    departmentId: 2,
    violationType: "接受企业利益输送",
    ruleItemId: 1,
    violationTime: "2025-06-01T12:00:00",
    violationLocation: "医院食堂",
    description: "孙志勇接受医药代表赠送的购物卡一张，金额1000元，被监控拍到。",
    involvedAmount: 1000,
    sourceType: "上级检查",
    reporter: "纪检监察室",
    deductionScore: 10,
    status: "核实中",
    handleResult: "",
    handleTime: null,
    isDeducted: false,
  },
];

const talkRecordsData = [
  {
    talkNo: "TJ202501001",
    staffId: 6,
    departmentId: 2,
    violationRecordId: 1,
    talkType: "诫勉谈话",
    talkLevel: "较重",
    talkReason: "收受患者红包，违反廉洁从业九项准则第八条",
    talkTime: "2025-01-22T09:00:00",
    talkLocation: "医院行政楼302会议室",
    talker: "王院长",
    talkerPosition: "副院长",
    recorder: "纪检办 小张",
    content:
      "指出收受红包问题的严重性，重申廉洁从业九项准则要求，要求深刻反思，杜绝此类问题再次发生。",
    staffOpinion:
      "深刻认识到错误，今后一定严格要求自己，绝不收受任何形式的红包礼品。",
    rectificationMeasures:
      "1. 深入学习廉洁从业九项准则；2. 作出书面检讨；3. 科室会议上作检讨发言。",
    rectificationDeadline: "2025-02-15T00:00:00",
    rectificationResult:
      "已完成全部整改措施，书面检讨已提交，科室会议上已作检讨。",
    isRectified: true,
    rectificationCheckTime: "2025-02-18T10:00:00",
    status: "已完成",
  },
  {
    talkNo: "TJ202502001",
    staffId: 18,
    departmentId: 5,
    violationRecordId: 2,
    talkType: "诫勉谈话",
    talkLevel: "严重",
    talkReason: "接受药企宴请和礼品，涉及金额较大，违反廉洁从业九项准则第九条",
    talkTime: "2025-02-28T14:00:00",
    talkLocation: "医院纪委会议室",
    talker: "李书记",
    talkerPosition: "纪委书记",
    recorder: "纪检办 小李",
    content:
      "严肃指出接受企业利益输送问题的性质和危害，要求立即纠正，退还相关费用，作出深刻检查。",
    staffOpinion: "接受批评，深刻检讨，愿意承担相应责任，今后绝不再犯。",
    rectificationMeasures:
      "1. 退还全部费用；2. 作出深刻书面检查；3. 在药剂科全员会议上作检讨；4. 参加廉洁从业专题培训。",
    rectificationDeadline: "2025-03-20T00:00:00",
    rectificationResult:
      "已退还费用，提交检讨，已在科室会议上作检讨，正在参加专题培训。",
    isRectified: true,
    rectificationCheckTime: "2025-03-25T15:00:00",
    status: "已完成",
  },
  {
    talkNo: "TJ202503001",
    staffId: 18,
    departmentId: 5,
    violationRecordId: 3,
    talkType: "提醒谈话",
    talkLevel: "一般",
    talkReason: "借学术活动收受企业好处，违反廉洁从业九项准则第九条",
    talkTime: "2025-04-08T10:00:00",
    talkLocation: "药剂科办公室",
    talker: "王院长",
    talkerPosition: "副院长",
    recorder: "纪检办 小张",
    content:
      "提醒注意学术活动中的廉洁风险，要求严格执行讲课费标准，不得接受超标报酬。",
    staffOpinion: "认识到问题，已退还超额部分，今后将严格按规定执行。",
    rectificationMeasures: "1. 退还超标讲课费；2. 学习学术活动廉洁规定。",
    rectificationDeadline: "2025-04-20T00:00:00",
    rectificationResult: "已完成整改，退还超标费用。",
    isRectified: true,
    rectificationCheckTime: "2025-04-22T09:00:00",
    status: "已完成",
  },
  {
    talkNo: "TJ202504001",
    staffId: 11,
    departmentId: 3,
    violationRecordId: 5,
    talkType: "提醒谈话",
    talkLevel: "一般",
    talkReason: "工作疏忽导致患者隐私轻度泄露，违反廉洁从业九项准则第五条",
    talkTime: "2025-05-12T14:30:00",
    talkLocation: "妇产科会议室",
    talker: "医务科 张科长",
    talkerPosition: "医务科科长",
    recorder: "妇产科护士 小王",
    content:
      "指出患者隐私保护的重要性，要求加强工作责任心，严格执行隐私保护制度。",
    staffOpinion:
      "接受批评，深刻认识到隐私保护的重要性，今后工作中会更加细心。",
    rectificationMeasures:
      "1. 向患者当面道歉；2. 学习患者隐私保护规定；3. 工作中加强核对。",
    rectificationDeadline: "2025-05-25T00:00:00",
    rectificationResult: "已向患者道歉并取得谅解，已参加隐私保护培训。",
    isRectified: true,
    rectificationCheckTime: "2025-05-28T10:00:00",
    status: "已完成",
  },
  {
    talkNo: "TJ202506001",
    staffId: 2,
    departmentId: 1,
    violationRecordId: 4,
    talkType: "提醒谈话",
    talkLevel: "一般",
    talkReason: "未按规定报备私自外出会诊，违反廉洁从业九项准则第九条",
    talkTime: "2025-06-05T09:00:00",
    talkLocation: "内科会议室",
    talker: "医务科 张科长",
    talkerPosition: "医务科科长",
    recorder: "纪检办 小李",
    content:
      "指出外出会诊报备制度的重要性，要求严格遵守多点执业和外出会诊管理规定。",
    staffOpinion: "认识到错误，愿意按规定补缴费用，今后一定严格执行报备制度。",
    rectificationMeasures:
      "1. 补交会诊收入；2. 学习外出会诊和多点执业管理办法；3. 作出书面检讨。",
    rectificationDeadline: "2025-06-20T00:00:00",
    rectificationResult: "",
    isRectified: false,
    rectificationCheckTime: null,
    status: "整改中",
  },
];

async function seedViolationsAndTalks() {
  try {
    const violationCount = await ViolationRecord.count();
    if (violationCount === 0) {
      await ViolationRecord.bulkCreate(violationRecordsData);
      console.log("违规线索记录初始化完成");
    } else {
      console.log("违规线索记录已存在，跳过初始化");
    }

    const talkCount = await TalkRecord.count();
    if (talkCount === 0) {
      await TalkRecord.bulkCreate(talkRecordsData);
      console.log("廉洁谈话记录初始化完成");
    } else {
      console.log("廉洁谈话记录已存在，跳过初始化");
    }
  } catch (error) {
    console.error("初始化违规和谈话记录失败:", error);
  }
}

module.exports = seedViolationsAndTalks;
