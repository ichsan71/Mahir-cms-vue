/**
 * Kunci permission fitur Persetujuan Lembur (Overtime Approval) — tiap nilai
 * adalah nama operasi GraphQL yang di-gate backend (cocok dengan `user.userPermissions`).
 */
export const PERM = {
  LIST: "listOvertimeApproval",
  APPROVE: "approveOvertime",
  REJECT: "rejectOvertime",
  APPROVE_MANY: "approveOvertimeMany",
  REJECT_MANY: "rejectOvertimeMany",
};
