import { defineStore } from "pinia";
import { ref } from "vue";

// Pilihan jumlah baris per halaman untuk tab Persetujuan.
export const PAGE_SIZES = [10, 30, 50, 100];

// State filter & pagination persetujuan cuti — selaras dengan LeaveApprovalParams.
export const useLeaveApprovalFiltersStore = defineStore("leaveApprovalFilters", () => {
  const search = ref("");
  // Default "PENDING": inbox fokus ke yang perlu ditindak. Cuti yang belum giliran
  // (WAITING) dilihat lewat dropdown "Belum Giliran"; rantai lengkap tetap tampil
  // di timeline tiap kartu. (Ideal: backend param `statuses` → PENDING+WAITING.)
  // Nilai = nama enum LeaveApprovalStatusChoices (dikirim apa adanya ke backend).
  const status = ref("PENDING"); // "" = semua
  const page = ref(1);
  const pageSize = ref(10);

  function reset() {
    search.value = "";
    status.value = "PENDING";
    page.value = 1;
  }

  function setPage(p) {
    page.value = p;
  }

  return { search, status, page, pageSize, reset, setPage };
});
