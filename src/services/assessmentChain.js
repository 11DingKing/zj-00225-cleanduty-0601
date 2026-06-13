const integrityScoreService = require("./integrityScoreService");

module.exports = {
  THRESHOLDS: integrityScoreService.THRESHOLDS,
  resolveIntegrityLevel: integrityScoreService.resolveIntegrityLevel,
  resolveArchiveStatus: integrityScoreService.resolveArchiveStatus,
  resolveIsUnderWarning: integrityScoreService.resolveIsUnderWarning,
  syncStaffArchiveStatus: integrityScoreService.syncStaffArchiveStatus,
  recalculateDepartmentAvg: integrityScoreService.recalculateDepartmentAvg,
  confirmViolationAndDeduct: integrityScoreService.confirmViolationAndDeduct,
  ensureStaffConsistency: integrityScoreService.ensureStaffConsistency,
};
