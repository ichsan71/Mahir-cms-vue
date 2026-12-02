/**
 * Kunci permission fitur Karyawan — tiap nilai adalah nama operasi GraphQL yang
 * di-gate backend (cocok dengan `user.userPermissions`). Pakai dengan
 * `auth.can(PERM.CREATE)` untuk menyembunyikan aksi yang tak boleh dipakai.
 */
export const PERM = {
  LIST: "listEmployee",
  GET: "getEmployee",
  // Struktur organisasi (pohon atasan–bawahan) di dashboard.
  ROOT: "getRootEmployee",
  CREATE: "createEmployee",
  REGISTER: "registerEmployee",
  EDIT: "editEmployee",
  DELETE: "deleteEmployee",
  // Ekspor data karyawan ke email (proses async di backend).
  EXPORT: "exportEmployee",
  // Impor karyawan massal dari berkas CSV/XLSX (proses async di backend).
  IMPORT: "bulkImportEmployee",
  // Ubah data banyak karyawan sekaligus (bulk, proses bisa async di backend).
  BULK_UPDATE: "updateEmployeeBulk",
  // Kirim ulang email verifikasi untuk user yang belum aktif.
  RESEND_VERIFICATION: "resendVerificationEmail",
  // Ubah email akun karyawan oleh admin (tanpa perlu password karyawan tsb).
  ADMIN_CHANGE_EMAIL: "adminChangeEmail",
  // Ubah email banyak akun karyawan sekaligus (bulk, proses async di backend).
  ADMIN_CHANGE_EMAIL_BULK: "adminChangeEmailBulk",
  // Alamat karyawan (dikelola di halaman detail karyawan).
  ADDRESS_CREATE: "createEmployeeAddress",
  ADDRESS_EDIT: "editEmployeeAddress",
  ADDRESS_DELETE: "deleteEmployeeAddress",
  // Hak akses (tab Hak Akses di detail karyawan): melihat katalog group & menyetel group user.
  GROUP_LIST: "listGroup",
  GROUP_SET: "setUserGroups",
  // Setel group BANYAK user sekaligus (halaman Ubah Massal → section Hak Akses).
  GROUP_SET_BULK: "setUserGroupsBulk",
  // Saldo cuti (tab Saldo Cuti di detail karyawan): melihat, menambah & mengubah saldo cuti karyawan.
  BALANCE_LIST: "listLeaveBalance",
  BALANCE_CREATE: "createLeaveBalance",
  BALANCE_EDIT: "editLeaveBalance",
  BALANCE_RECALCULATE: "recalculateLeaveBalance",
  // Struktur gaji (tab Struktur Gaji di detail karyawan): melihat, menambah, mengubah & menghapus.
  SALARY_LIST: "listEmployeeSalary",
  SALARY_CREATE: "createEmployeeSalary",
  SALARY_EDIT: "editEmployeeSalary",
  SALARY_DELETE: "deleteEmployeeSalary",
  // Buat struktur gaji BANYAK karyawan sekaligus (halaman Ubah Massal → section Struktur Gaji).
  SALARY_CREATE_BULK: "createEmployeeSalaryBulk",
  // Rekening bank (tab Rekening Bank di detail karyawan).
  BANK_LIST: "listEmployeeBankAccount",
  BANK_CREATE: "createEmployeeBankAccount",
  BANK_EDIT: "editEmployeeBankAccount",
  BANK_DELETE: "deleteEmployeeBankAccount",
  // Rekening bank BANYAK karyawan sekaligus (halaman Ubah Massal → section Rekening Bank).
  BANK_CREATE_BULK: "createEmployeeBankAccountBulk",
  BANK_UPDATE_BULK: "updateEmployeeBankAccountBulk",
  // BPJS (tab BPJS di detail karyawan) — data 1:1 per karyawan.
  BPJS_LIST: "listEmployeeBpjs",
  BPJS_CREATE: "createEmployeeBpjs",
  BPJS_EDIT: "editEmployeeBpjs",
  // BPJS BANYAK karyawan sekaligus (halaman Ubah Massal → section BPJS).
  BPJS_CREATE_BULK: "createEmployeeBpjsBulk",
  BPJS_UPDATE_BULK: "updateEmployeeBpjsBulk",
  // Info pajak (tab Pajak di detail karyawan) — data 1:1 per karyawan.
  TAX_LIST: "listEmployeeTaxInfo",
  TAX_CREATE: "createEmployeeTaxInfo",
  TAX_EDIT: "editEmployeeTaxInfo",
  TAX_DELETE: "deleteEmployeeTaxInfo",
  // Info pajak BANYAK karyawan sekaligus (halaman Ubah Massal → section Pajak).
  TAX_CREATE_BULK: "createEmployeeTaxInfoBulk",
  TAX_UPDATE_BULK: "updateEmployeeTaxInfoBulk",
  // Kontak darurat (tab Kontak Darurat di detail karyawan).
  EMERGENCY_LIST: "listEmployeeEmergencyContact",
  EMERGENCY_CREATE: "createEmployeeEmergencyContact",
  EMERGENCY_EDIT: "editEmployeeEmergencyContact",
  EMERGENCY_DELETE: "deleteEmployeeEmergencyContact",
  // Kontak darurat BANYAK karyawan sekaligus (halaman Ubah Massal → section Kontak Darurat).
  EMERGENCY_CREATE_BULK: "createEmployeeEmergencyContactBulk",
  EMERGENCY_UPDATE_BULK: "updateEmployeeEmergencyContactBulk",
  // Anggota keluarga (tab Keluarga di detail karyawan).
  FAMILY_LIST: "listEmployeeFamilyMember",
  FAMILY_CREATE: "createEmployeeFamilyMember",
  FAMILY_EDIT: "editEmployeeFamilyMember",
  FAMILY_DELETE: "deleteEmployeeFamilyMember",
  // Anggota keluarga BANYAK karyawan sekaligus (halaman Ubah Massal → section Keluarga).
  FAMILY_CREATE_BULK: "createEmployeeFamilyMemberBulk",
  FAMILY_UPDATE_BULK: "updateEmployeeFamilyMemberBulk",
  // Kehadiran (tab Kehadiran di detail karyawan): melihat riwayat & set/edit manual.
  ATTENDANCE_LIST: "listAttendance",
  ATTENDANCE_SET_MANUAL: "setManualAttendance",
};
