// Baris persetujuan lembur yang masih bisa ditindak (boleh disetujui/ditolak &
// boleh diseleksi massal): approval masih menunggu DAN lembur belum dibatalkan.
// Disatukan di sini agar tabel & view memakai logika kelayakan yang sama.
function key(s) {
  return String(s ?? "").toLowerCase();
}

export function isOvertimeApprovalActionable(row) {
  const status = key(row?.status);
  const stillPending = !(
    status.includes("approve") ||
    status.includes("setuju") ||
    status.includes("reject") ||
    status.includes("tolak")
  );
  const overtimeStatus = key(row?.overtime?.status);
  const cancelled = overtimeStatus.includes("cancel") || overtimeStatus.includes("batal");
  return stillPending && !cancelled;
}
