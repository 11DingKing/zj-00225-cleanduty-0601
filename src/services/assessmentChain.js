const { sequelize, Staff, Department, ViolationRecord } = require("../models");

const THRESHOLDS = {
  EXCELLENT: 90,
  GOOD: 80,
  AVERAGE: 70,
  WARNING: 60,
};

function resolveIntegrityLevel(score) {
  if (score >= THRESHOLDS.EXCELLENT) return "优秀";
  if (score >= THRESHOLDS.GOOD) return "良好";
  if (score >= THRESHOLDS.AVERAGE) return "一般";
  if (score >= THRESHOLDS.WARNING) return "预警";
  return "重点关注";
}

function resolveArchiveStatus(score) {
  if (score >= THRESHOLDS.GOOD) return "正常";
  if (score >= THRESHOLDS.WARNING) return "预警";
  return "重点关注";
}

function resolveIsUnderWarning(score) {
  return score < THRESHOLDS.GOOD;
}

async function syncStaffArchiveStatus(staff, transaction) {
  const newArchiveStatus = resolveArchiveStatus(staff.totalScore);
  const newIsUnderWarning = resolveIsUnderWarning(staff.totalScore);

  if (
    staff.archiveStatus !== newArchiveStatus ||
    staff.isUnderWarning !== newIsUnderWarning
  ) {
    await staff.update(
      { archiveStatus: newArchiveStatus, isUnderWarning: newIsUnderWarning },
      { transaction },
    );
  }
}

async function recalculateDepartmentAvg(departmentId, transaction) {
  const deptStaff = await Staff.findAll({
    where: { departmentId, isActive: true },
    transaction,
  });
  const avgScore =
    deptStaff.length > 0
      ? Math.round(
          deptStaff.reduce((sum, s) => sum + s.totalScore, 0) /
            deptStaff.length,
        )
      : 100;

  const dept = await Department.findByPk(departmentId, { transaction });
  if (dept && dept.totalScore !== avgScore) {
    await dept.update({ totalScore: avgScore }, { transaction });
  }
  return avgScore;
}

async function confirmViolationAndDeduct(recordId, options = {}) {
  const { handleResult, deductionScore } = options;

  const result = await sequelize.transaction(async (t) => {
    const record = await ViolationRecord.findByPk(recordId, {
      transaction: t,
      lock: true,
    });

    if (!record) {
      throw new Error("VIOLATION_NOT_FOUND");
    }

    if (record.isDeducted) {
      throw new Error("ALREADY_DEDUCTED");
    }

    const finalDeduction = deductionScore || record.deductionScore || 0;

    if (record.staffId) {
      const staff = await Staff.findByPk(record.staffId, {
        transaction: t,
        lock: true,
      });

      if (staff) {
        const newScore = Math.max(0, staff.totalScore - finalDeduction);
        const newViolationCount = staff.violationCount + 1;
        const newArchiveStatus = resolveArchiveStatus(newScore);
        const newIsUnderWarning = resolveIsUnderWarning(newScore);

        await staff.update(
          {
            totalScore: newScore,
            violationCount: newViolationCount,
            archiveStatus: newArchiveStatus,
            isUnderWarning: newIsUnderWarning,
          },
          { transaction: t },
        );

        if (staff.departmentId) {
          await recalculateDepartmentAvg(staff.departmentId, t);
        }
      }
    }

    await record.update(
      {
        status: "已确认",
        deductionScore: finalDeduction,
        isDeducted: true,
        handleResult: handleResult || record.handleResult,
        handleTime: new Date(),
      },
      { transaction: t },
    );

    return record;
  });

  return result;
}

async function ensureStaffConsistency(staffId, transaction) {
  const t = transaction || (await sequelize.transaction());
  const shouldCommit = !transaction;

  try {
    const staff = await Staff.findByPk(staffId, {
      transaction: t,
      lock: true,
    });

    if (!staff) {
      if (shouldCommit) await t.commit();
      return null;
    }

    await syncStaffArchiveStatus(staff, t);

    if (staff.departmentId) {
      await recalculateDepartmentAvg(staff.departmentId, t);
    }

    if (shouldCommit) await t.commit();
    return staff;
  } catch (error) {
    if (shouldCommit) await t.rollback();
    throw error;
  }
}

module.exports = {
  THRESHOLDS,
  resolveIntegrityLevel,
  resolveArchiveStatus,
  resolveIsUnderWarning,
  syncStaffArchiveStatus,
  recalculateDepartmentAvg,
  confirmViolationAndDeduct,
  ensureStaffConsistency,
};
