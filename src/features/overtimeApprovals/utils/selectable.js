// Baris persetujuan lembur yang masih bisa ditindak (boleh disetujui/ditolak &
// boleh diseleksi massal): approval berstatus PENDING (sudah giliran approver
// ini) DAN lembur belum dibatalkan. WAITING = belum giliran → tampil, tak bisa ditindak.
// Disatukan di sini agar tabel & view memakai logika kelayakan yang sama.
function key(s) {
  return String(s ?? "").toLowerCase();
}

export function isOvertimeApprovalActionable(row) {
  const isTurn = key(row?.status).includes("pend");
  const overtimeStatus = key(row?.overtime?.status);
  const cancelled = overtimeStatus.includes("cancel") || overtimeStatus.includes("batal");
  return isTurn && !cancelled;
}
