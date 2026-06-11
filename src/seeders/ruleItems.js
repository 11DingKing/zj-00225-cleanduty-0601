const { RuleItem } = require("../models");

const ruleItemsData = [
  {
    ruleNumber: 1,
    ruleTitle: "合法按劳取酬，不接受商业提成",
    itemTitle: "不接受药品、器械等商业提成",
    itemDescription:
      "严禁接受药品、医疗器械、医用卫生材料等医药产品生产、经营企业或经销人员以各种名义、形式给予的提成、回扣",
    maxScore: 15,
    deductionRule: "发现一次扣10分，情节严重的扣15分并立案",
  },
  {
    ruleNumber: 1,
    ruleTitle: "合法按劳取酬，不接受商业提成",
    itemTitle: "不参与统方、开单提成",
    itemDescription:
      "严禁参与医药产品推销或开单提成，严禁为药品、器械企业推销产品",
    maxScore: 10,
    deductionRule: "发现一次扣8分，造成不良影响的扣10分",
  },
  {
    ruleNumber: 2,
    ruleTitle: "严守诚信原则，不参与欺诈骗保",
    itemTitle: "不参与医保基金欺诈骗取",
    itemDescription:
      "严禁伪造医疗文书、虚构医疗服务、串换项目等骗取医保基金行为",
    maxScore: 15,
    deductionRule: "发现一次扣15分，涉嫌犯罪的移送司法机关",
  },
  {
    ruleNumber: 3,
    ruleTitle: "依据规范行医，不实施过度诊疗",
    itemTitle: "不实施过度检查、过度治疗",
    itemDescription:
      "严禁违反诊疗规范实施不必要的检查、治疗，严禁重复检查、重复开药",
    maxScore: 10,
    deductionRule: "发现一次扣5分，造成严重后果的扣10分",
  },
  {
    ruleNumber: 3,
    ruleTitle: "依据规范行医，不实施过度诊疗",
    itemTitle: "合理用药，不违规开药",
    itemDescription: "严格遵守处方管理规定，不违规开具大处方、人情方",
    maxScore: 10,
    deductionRule: "发现一次扣5分，情节严重的扣10分",
  },
  {
    ruleNumber: 4,
    ruleTitle: "遵守工作规程，不违规接受捐赠",
    itemTitle: "不违规接受捐赠资助",
    itemDescription: "严禁违规接受社会捐赠资助，严禁将捐赠资助与采购行为挂钩",
    maxScore: 10,
    deductionRule: "发现一次扣8分，情节严重的扣10分",
  },
  {
    ruleNumber: 5,
    ruleTitle: "恪守保密准则，不泄露患者隐私",
    itemTitle: "保护患者隐私和信息安全",
    itemDescription:
      "严禁泄露、出售患者个人信息和医疗信息，严格遵守医疗保密制度",
    maxScore: 10,
    deductionRule: "发现一次扣8分，造成严重影响的扣10分",
  },
  {
    ruleNumber: 6,
    ruleTitle: "服从诊疗需要，不牟利转介患者",
    itemTitle: "不牟利转介患者、转介检查",
    itemDescription: "严禁以谋取私利为目的转介患者，严禁在转诊、转检中收受好处",
    maxScore: 10,
    deductionRule: "发现一次扣8分，情节严重的扣10分",
  },
  {
    ruleNumber: 7,
    ruleTitle: "维护诊疗秩序，不破坏就医公平",
    itemTitle: "不插队、不人情诊疗",
    itemDescription:
      "严禁为亲友或利益关系人优先安排诊疗、插队检查等破坏公平就医秩序行为",
    maxScore: 5,
    deductionRule: "发现一次扣3分，造成不良影响的扣5分",
  },
  {
    ruleNumber: 8,
    ruleTitle: "共建和谐关系，不收受患方红包",
    itemTitle: "不收受患者红包、礼品",
    itemDescription: "严禁收受患者及其家属的红包、礼金、礼品和有价证券",
    maxScore: 15,
    deductionRule: "发现一次扣10分，情节严重的扣15分并通报批评",
  },
  {
    ruleNumber: 8,
    ruleTitle: "共建和谐关系，不收受患方红包",
    itemTitle: "不接受患者宴请、旅游",
    itemDescription: "严禁接受患者及其家属安排的宴请、旅游、娱乐等活动",
    maxScore: 5,
    deductionRule: "发现一次扣3分，情节较重的扣5分",
  },
  {
    ruleNumber: 9,
    ruleTitle: "恪守交往底线，不收受企业回扣",
    itemTitle: "不收受企业回扣、好处费",
    itemDescription:
      "严禁收受医疗器械、药品、耗材等生产经营企业或人员的回扣、好处费",
    maxScore: 15,
    deductionRule: "发现一次扣12分，情节严重的扣15分并立案调查",
  },
  {
    ruleNumber: 9,
    ruleTitle: "恪守交往底线，不收受企业回扣",
    itemTitle: "不借学术活动收受好处",
    itemDescription:
      "严禁借学术研讨、学术会议、科研合作等名义收受企业财物或变相利益输送",
    maxScore: 10,
    deductionRule: "发现一次扣8分，情节严重的扣10分",
  },
  {
    ruleNumber: 9,
    ruleTitle: "恪守交往底线，不收受企业回扣",
    itemTitle: "不违规外出会诊、多点执业",
    itemDescription:
      "严格遵守外出会诊和多点执业规定，不违规私下外出执业谋取私利",
    maxScore: 10,
    deductionRule: "发现一次扣8分，情节严重的扣10分",
  },
];

async function seedRuleItems() {
  try {
    const count = await RuleItem.count();
    if (count === 0) {
      await RuleItem.bulkCreate(ruleItemsData);
      console.log("九项准则考评条目初始化完成");
    } else {
      console.log("九项准则考评条目已存在，跳过初始化");
    }
  } catch (error) {
    console.error("初始化九项准则考评条目失败:", error);
  }
}

module.exports = seedRuleItems;
