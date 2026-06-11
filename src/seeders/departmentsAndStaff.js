const { Department, Staff } = require("../models");

const departmentsData = [
  {
    name: "内科",
    deptCode: "NK001",
    director: "张建国",
    phone: "13800138001",
    description: "综合内科，含心血管、呼吸、消化等亚专业",
    totalScore: 100,
  },
  {
    name: "外科",
    deptCode: "WK001",
    director: "李明华",
    phone: "13800138002",
    description: "普外科、骨科、神经外科等综合外科",
    totalScore: 95,
  },
  {
    name: "妇产科",
    deptCode: "FCK001",
    director: "王秀兰",
    phone: "13800138003",
    description: "妇科、产科、生殖医学",
    totalScore: 92,
  },
  {
    name: "儿科",
    deptCode: "EK001",
    director: "陈志强",
    phone: "13800138004",
    description: "小儿内科、新生儿科",
    totalScore: 98,
  },
  {
    name: "药剂科",
    deptCode: "YJK001",
    director: "刘德伟",
    phone: "13800138005",
    description: "药品采购、调剂、临床药学",
    totalScore: 88,
  },
];

const staffData = [
  {
    staffNo: "Y2020001",
    name: "张建国",
    gender: "男",
    title: "主任医师",
    position: "科主任",
    phone: "13800138001",
    departmentId: 1,
    totalScore: 100,
  },
  {
    staffNo: "Y2020002",
    name: "李雪梅",
    gender: "女",
    title: "副主任医师",
    position: "医疗组长",
    phone: "13800138011",
    departmentId: 1,
    totalScore: 95,
  },
  {
    staffNo: "Y2020003",
    name: "王大伟",
    gender: "男",
    title: "主治医师",
    position: "",
    phone: "13800138012",
    departmentId: 1,
    totalScore: 100,
  },
  {
    staffNo: "Y2020004",
    name: "赵晓燕",
    gender: "女",
    title: "主治医师",
    position: "",
    phone: "13800138013",
    departmentId: 1,
    totalScore: 92,
  },
  {
    staffNo: "Y2020005",
    name: "陈思远",
    gender: "男",
    title: "住院医师",
    position: "",
    phone: "13800138014",
    departmentId: 1,
    totalScore: 100,
  },

  {
    staffNo: "Y2020006",
    name: "李明华",
    gender: "男",
    title: "主任医师",
    position: "科主任",
    phone: "13800138002",
    departmentId: 2,
    totalScore: 85,
    violationCount: 1,
    isUnderWarning: true,
    archiveStatus: "预警",
  },
  {
    staffNo: "Y2020007",
    name: "周晓峰",
    gender: "男",
    title: "副主任医师",
    position: "医疗组长",
    phone: "13800138021",
    departmentId: 2,
    totalScore: 90,
  },
  {
    staffNo: "Y2020008",
    name: "吴佳怡",
    gender: "女",
    title: "主治医师",
    position: "",
    phone: "13800138022",
    departmentId: 2,
    totalScore: 95,
  },
  {
    staffNo: "Y2020009",
    name: "孙志勇",
    gender: "男",
    title: "主治医师",
    position: "",
    phone: "13800138023",
    departmentId: 2,
    totalScore: 88,
  },
  {
    staffNo: "Y2020010",
    name: "郑海涛",
    gender: "男",
    title: "住院医师",
    position: "",
    phone: "13800138024",
    departmentId: 2,
    totalScore: 100,
  },

  {
    staffNo: "Y2020011",
    name: "王秀兰",
    gender: "女",
    title: "主任医师",
    position: "科主任",
    phone: "13800138003",
    departmentId: 3,
    totalScore: 92,
  },
  {
    staffNo: "Y2020012",
    name: "林美玲",
    gender: "女",
    title: "副主任医师",
    position: "医疗组长",
    phone: "13800138031",
    departmentId: 3,
    totalScore: 95,
  },
  {
    staffNo: "Y2020013",
    name: "黄丽娟",
    gender: "女",
    title: "主治医师",
    position: "",
    phone: "13800138032",
    departmentId: 3,
    totalScore: 90,
  },
  {
    staffNo: "Y2020014",
    name: "许文清",
    gender: "女",
    title: "住院医师",
    position: "",
    phone: "13800138033",
    departmentId: 3,
    totalScore: 100,
  },

  {
    staffNo: "Y2020015",
    name: "陈志强",
    gender: "男",
    title: "主任医师",
    position: "科主任",
    phone: "13800138004",
    departmentId: 4,
    totalScore: 98,
  },
  {
    staffNo: "Y2020016",
    name: "罗慧敏",
    gender: "女",
    title: "副主任医师",
    position: "医疗组长",
    phone: "13800138041",
    departmentId: 4,
    totalScore: 100,
  },
  {
    staffNo: "Y2020017",
    name: "韩雪峰",
    gender: "男",
    title: "主治医师",
    position: "",
    phone: "13800138042",
    departmentId: 4,
    totalScore: 95,
  },

  {
    staffNo: "Y2020018",
    name: "刘德伟",
    gender: "男",
    title: "主任药师",
    position: "科主任",
    phone: "13800138005",
    departmentId: 5,
    totalScore: 75,
    violationCount: 2,
    talkCount: 1,
    isUnderWarning: true,
    archiveStatus: "重点关注",
  },
  {
    staffNo: "Y2020019",
    name: "马文静",
    gender: "女",
    title: "副主任药师",
    position: "",
    phone: "13800138051",
    departmentId: 5,
    totalScore: 92,
  },
  {
    staffNo: "Y2020020",
    name: "杨振华",
    gender: "男",
    title: "主管药师",
    position: "",
    phone: "13800138052",
    departmentId: 5,
    totalScore: 88,
  },
];

async function seedDepartmentsAndStaff() {
  try {
    const deptCount = await Department.count();
    if (deptCount === 0) {
      await Department.bulkCreate(departmentsData);
      console.log("科室数据初始化完成");
    } else {
      console.log("科室数据已存在，跳过初始化");
    }

    const staffCount = await Staff.count();
    if (staffCount === 0) {
      await Staff.bulkCreate(staffData);
      console.log("人员廉洁档案初始化完成");
    } else {
      console.log("人员廉洁档案已存在，跳过初始化");
    }
  } catch (error) {
    console.error("初始化科室和人员数据失败:", error);
  }
}

module.exports = seedDepartmentsAndStaff;
