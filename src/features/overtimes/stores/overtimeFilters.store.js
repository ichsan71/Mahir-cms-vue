import { defineStore } from "pinia";
import { ref } from "vue";

// State filter & pagination pengajuan lembur (overtime) — selaras dengan OvertimeParams.
export const useOvertimeFiltersStore = defineStore("overtimeFilters", () => {
  const search = ref("");
  const status = ref(""); // OvertimeStatusChoices, "" = semua
  // Apakah pengguna sudah pernah memilih status sendiri. Selama false, toolbar
  // boleh men-default ke "menunggu persetujuan" saat opsi enum pertama termuat.
  const statusTouched = ref(false);
  const page = ref(1);
  const pageSize = ref(10);

  function reset() {
    search.value = "";
    status.value = "";
    statusTouched.value = false;
    page.value = 1;
  }

  function setPage(p) {
    page.value = p;
  }

  return { search, status, statusTouched, page, pageSize, reset, setPage };
});
