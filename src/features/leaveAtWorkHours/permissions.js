/**
 * Kunci permission fitur Izin di Jam Kerja (LeaveAtWorkHour) — tiap nilai adalah
 * nama operasi GraphQL yang di-gate backend (cocok dengan `user.userPermissions`).
 */
export const PERM = {
  LIST: "listLeaveAtWorkHour",
  GET: "getLeaveAtWorkHour",
  CREATE: "createLeaveAtWorkHour",
  EDIT: "editLeaveAtWorkHour",
  SUBMIT: "submitLeaveAtWorkHour",
  DELETE: "deleteLeaveAtWorkHour",
  APPROVE: "approveLeaveAtWorkHour",
  REJECT: "rejectLeaveAtWorkHour",
  APPROVE_MANY: "approveLeaveAtWorkHourMany",
  REJECT_MANY: "rejectLeaveAtWorkHourMany",
  // Daftar tugas persetujuan (tab Persetujuan).
  APPROVAL_LIST: "listLeaveAtWorkHourApproval",
};
