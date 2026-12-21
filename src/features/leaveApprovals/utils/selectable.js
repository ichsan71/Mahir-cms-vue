// Baris persetujuan cuti yang masih bisa ditindak (boleh disetujui/ditolak &
// boleh diseleksi massal): approval berstatus PENDING (sudah giliran approver
// ini) DAN cuti belum dibatalkan. WAITING = belum giliran (approver sebelumnya
// belum memutuskan) → tampil di list, tapi tak boleh ditindak.
// Disatukan di sini agar tabel & view memakai logika kelayakan yang sama.
function key(s) {
  return String(s ?? "").toLowerCase();
}

export function isLeaveApprovalActionable(row) {
  const isTurn = key(row?.status).includes("pend");
  const leaveStatus = key(row?.leave?.status);
  const cancelled = leaveStatus.includes("cancel") || leaveStatus.includes("batal");
  return isTurn && !cancelled;
}
