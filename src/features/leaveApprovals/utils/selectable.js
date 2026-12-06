// Baris persetujuan cuti yang masih bisa ditindak (boleh disetujui/ditolak &
// boleh diseleksi massal): approval masih menunggu DAN cuti belum dibatalkan.
// Disatukan di sini agar tabel & view memakai logika kelayakan yang sama.
function key(s) {
  return String(s ?? "").toLowerCase();
}

export function isLeaveApprovalActionable(row) {
  const status = key(row?.status);
  const stillPending = !(
    status.includes("approve") ||
    status.includes("setuju") ||
    status.includes("reject") ||
    status.includes("tolak")
  );
  const leaveStatus = key(row?.leave?.status);
  const cancelled = leaveStatus.includes("cancel") || leaveStatus.includes("batal");
  return stillPending && !cancelled;
}
