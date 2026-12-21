import { defineStore } from "pinia";
import { ref } from "vue";

// State filter & pagination inbox persetujuan slip — selaras PayslipApprovalParams.
export const usePayslipApprovalFiltersStore = defineStore("payslipApprovalFilters", () => {
  // Default "PENDING" (LeaveApprovalStatusChoices): inbox fokus ke slip yang perlu
  // ditindak; yang belum giliran (WAITING) dilihat lewat dropdown status.
  const status = ref("PENDING"); // "" = semua | WAITING | PENDING | APPROVED | REJECTED
  const employeeIds = ref([]);
  const page = ref(1);
  const pageSize = ref(10);

  function reset() {
    status.value = "PENDING";
    employeeIds.value = [];
    page.value = 1;
  }

  return { status, employeeIds, page, pageSize, reset };
});
