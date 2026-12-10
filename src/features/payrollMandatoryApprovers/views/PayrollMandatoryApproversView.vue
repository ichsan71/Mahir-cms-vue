<script setup>
import { ref, computed } from "vue";
import { usePayrollMandatoryApprovers } from "../composables/usePayrollMandatoryApprovers";
import { usePayrollMandatoryApproverForm } from "../composables/usePayrollMandatoryApproverForm";
import PayrollMandatoryApproverToolbar from "../components/PayrollMandatoryApproverToolbar.vue";
import PayrollMandatoryApproverTable from "../components/PayrollMandatoryApproverTable.vue";
import PayrollMandatoryApproverFormModal from "../components/PayrollMandatoryApproverFormModal.vue";
import PayrollMandatoryApproverBulkModal from "../components/PayrollMandatoryApproverBulkModal.vue";
import PayrollMandatoryApproverBulkEditModal from "../components/PayrollMandatoryApproverBulkEditModal.vue";
import ConfirmDialog from "@/shared/components/ConfirmDialog.vue";

const { approvers, pagination, loading, nextPage, prevPage, refetch } = usePayrollMandatoryApprovers();
const { createApprover, editApprover, deleteApprover, createApproverBulk, updateApproverBulk, loading: saving } =
  usePayrollMandatoryApproverForm();

const modalOpen = ref(false);
// Baris yang sedang diubah (prefill dari list). null = mode tambah.
const editing = ref(null);

// Modal tambah massal (rantai approver) & ubah massal (field toggle).
const bulkModalOpen = ref(false);
const bulkEditModalOpen = ref(false);

function openAdd() {
  editing.value = null;
  modalOpen.value = true;
}

function openEdit(row) {
  editing.value = row;
  modalOpen.value = true;
}

async function handleSave({ id, input }) {
  const result = id ? await editApprover(id, input) : await createApprover(input);
  if (result) {
    modalOpen.value = false;
    refetch();
  }
}

async function handleBulkSave({ items }) {
  const result = await createApproverBulk(items);
  if (result) {
    bulkModalOpen.value = false;
    refetch();
  }
}

async function handleBulkEditSave({ items }) {
  const result = await updateApproverBulk(items);
  if (result) {
    bulkEditModalOpen.value = false;
    refetch();
  }
}

// Hapus: tampung target lalu konfirmasi dulu sebelum eksekusi.
const confirmOpen = ref(false);
const deleteTarget = ref(null);

const deleteMessage = computed(() => {
  const c = deleteTarget.value?.company?.name ?? "";
  return `Hapus approver wajib${c ? ` untuk "${c}"` : ""}? Alur persetujuan slip gaji perusahaan ini bisa terpengaruh.`;
});

function openDelete(row) {
  deleteTarget.value = row;
  confirmOpen.value = true;
}

async function handleDelete() {
  if (!deleteTarget.value) return;
  const ok = await deleteApprover(deleteTarget.value.id);
  if (ok) {
    confirmOpen.value = false;
    deleteTarget.value = null;
    refetch();
  }
}
</script>

<template>
  <!-- Header -->
  <div class="mb-6 flex flex-wrap items-start justify-between gap-3">
    <div>
      <h1 class="text-2xl font-bold text-slate-900">Approver Penggajian</h1>
      <p class="text-sm text-mahir-muted">
        Kelola approver wajib & urutan persetujuan slip gaji per perusahaan/unit
      </p>
    </div>
  </div>

  <!-- Table card -->
  <div class="overflow-hidden rounded-2xl border border-mahir-border bg-white">
    <div class="flex flex-wrap items-center justify-between gap-3 p-5">
      <h2 class="font-semibold text-slate-900">
        Approver Wajib
        <span class="ml-1 text-[13px] font-normal text-slate-400">{{ pagination.count }}</span>
      </h2>
      <PayrollMandatoryApproverToolbar
        @add="openAdd"
        @add-bulk="bulkModalOpen = true"
        @edit-bulk="bulkEditModalOpen = true"
      />
    </div>

    <PayrollMandatoryApproverTable
      :approvers="approvers"
      :loading="loading"
      @edit="openEdit"
      @delete="openDelete"
    />

    <!-- Footer / pagination -->
    <div class="flex items-center justify-between border-t border-mahir-border px-5 py-3">
      <span class="text-[13px] text-mahir-muted"
        >Menampilkan {{ approvers.length }} dari {{ pagination.count }} approver</span
      >
      <nav class="flex items-center gap-1">
        <button
          class="rounded-lg border border-mahir-border px-2.5 py-1 text-sm disabled:text-slate-300 enabled:text-slate-600 enabled:hover:bg-slate-50"
          :disabled="!pagination.hasPrev"
          @click="prevPage"
        >
          ‹
        </button>
        <span class="rounded-lg bg-mahir-primary px-3 py-1 text-sm font-medium text-white">
          {{ pagination.currentPage }}
        </span>
        <span class="px-1 text-[13px] text-mahir-muted">dari {{ pagination.totalPages }}</span>
        <button
          class="rounded-lg border border-mahir-border px-2.5 py-1 text-sm disabled:text-slate-300 enabled:text-slate-600 enabled:hover:bg-slate-50"
          :disabled="!pagination.hasNext"
          @click="nextPage"
        >
          ›
        </button>
      </nav>
    </div>
  </div>

  <!-- Modal tambah/ubah approver wajib penggajian -->
  <PayrollMandatoryApproverFormModal
    v-model:open="modalOpen"
    :saving="saving"
    :approver="editing"
    @save="handleSave"
  />

  <!-- Modal tambah massal (rantai approver utk 1 perusahaan/unit) -->
  <PayrollMandatoryApproverBulkModal v-model:open="bulkModalOpen" :saving="saving" @save="handleBulkSave" />

  <!-- Modal ubah massal (pilih approver → ubah field tertentu) -->
  <PayrollMandatoryApproverBulkEditModal v-model:open="bulkEditModalOpen" :saving="saving" @save="handleBulkEditSave" />

  <!-- Konfirmasi hapus -->
  <ConfirmDialog
    v-model:open="confirmOpen"
    title="Hapus Approver Penggajian"
    :message="deleteMessage"
    confirm-text="Ya, Hapus"
    :loading="saving"
    @confirm="handleDelete"
  />
</template>
