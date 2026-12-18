/**
 * Kunci permission fitur Hari Libur (Holiday / Kalender Tahunan) — tiap nilai
 * adalah nama operasi GraphQL yang di-gate backend (cocok dengan
 * `user.userPermissions`).
 */
export const PERM = {
  LIST: "listHoliday",
  GET: "getHoliday",
  CREATE: "createHoliday",
  EDIT: "editHoliday",
  DELETE: "deleteHoliday",
  CREATE_BULK: "createHolidayBulk",
  UPDATE_BULK: "updateHolidayBulk",
};
