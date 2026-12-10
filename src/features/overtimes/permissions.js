/**
 * Kunci permission fitur Pengajuan Lembur (Overtime) — tiap nilai adalah nama
 * operasi GraphQL yang di-gate backend (cocok dengan `user.userPermissions`).
 */
export const PERM = {
  LIST: "listOvertime",
  CREATE: "createOvertime",
  SUBMIT: "submitOvertime",
  CANCEL: "cancelOvertime",
};
