import { defineStore } from "pinia";
import { ref } from "vue";

// State filter & pagination pengajuan lembur (overtime) — selaras dengan OvertimeParams.
export const useOvertimeFiltersStore = defineStore("overtimeFilters", () => {
  const search = ref("");
  // Default "PENDING" (OvertimeStatusChoices: DRAFT/PENDING/APPROVED/REJECTED/CANCELLED),
  // langsung di store agar query pertama sudah terfilter (tanpa kedip "Semua").
  const status = ref("PENDING"); // "" = semua
  // Apakah pengguna sudah pernah memilih status sendiri (dipakai showDrafts()).
  const statusTouched = ref(false);
  const page = ref(1);
  const pageSize = ref(10);

  function reset() {
    search.value = "";
    status.value = "PENDING";
    statusTouched.value = false;
    page.value = 1;
  }

  function setPage(p) {
    page.value = p;
  }

  return { search, status, statusTouched, page, pageSize, reset, setPage };
});
