/**
 * Kunci permission fitur Aturan Lembur (Overtime Rule) — tiap nilai adalah nama
 * operasi GraphQL yang di-gate backend (cocok dengan `user.userPermissions`).
 */
export const PERM = {
  LIST: "listOvertimeRule",
  GET: "getOvertimeRule",
  CREATE: "createOvertimeRule",
  EDIT: "editOvertimeRule",
  DELETE: "deleteOvertimeRule",
  CREATE_BULK: "createOvertimeRuleBulk",
  UPDATE_BULK: "updateOvertimeRuleBulk",
};
