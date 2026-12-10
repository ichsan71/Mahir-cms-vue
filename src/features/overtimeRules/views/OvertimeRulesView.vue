<script setup>
import { ref, computed } from "vue";
import { useOvertimeRules } from "../composables/useOvertimeRules";
import { useOvertimeRuleForm } from "../composables/useOvertimeRuleForm";
import OvertimeRuleToolbar from "../components/OvertimeRuleToolbar.vue";
import OvertimeRuleTable from "../components/OvertimeRuleTable.vue";
import OvertimeRuleFormModal from "../components/OvertimeRuleFormModal.vue";
import OvertimeRuleBulkModal from "../components/OvertimeRuleBulkModal.vue";
import OvertimeRuleBulkEditModal from "../components/OvertimeRuleBulkEditModal.vue";
import ConfirmDialog from "@/shared/components/ConfirmDialog.vue";

const { overtimeRules, pagination, loading, nextPage, prevPage, refetch } = useOvertimeRules();
const {
  createOvertimeRule,
  editOvertimeRule,
  deleteOvertimeRule,
  createOvertimeRuleBulk,
  updateOvertimeRuleBulk,
  loading: saving,
} = useOvertimeRuleForm();

const modalOpen = ref(false);
// Aturan lembur yang sedang diubah (diprefill via getOvertimeRule di dalam modal).
const editing = ref(null);

// Modal tambah massal (satu konfigurasi → banyak perusahaan).
const bulkModalOpen = ref(false);
// Modal ubah massal (pilih aturan → ubah field tertentu untuk semuanya).
const bulkEditModalOpen = ref(false);

function openAdd() {
  editing.value = null;
  modalOpen.value = true;
}

function openEdit(rule) {
  editing.value = rule;
  modalOpen.value = true;
}

async function handleSave({ id, input }) {
  const result = id ? await editOvertimeRule(id, input) : await createOvertimeRule(input);
  if (result) {
    modalOpen.value = false;
    refetch();
  }
}

async function handleBulkSave({ items }) {
  const result = await createOvertimeRuleBulk(items);
  if (result) {
    bulkModalOpen.value = false;
    refetch();
  }
}

async function handleBulkEditSave({ items }) {
  const result = await updateOvertimeRuleBulk(items);
  if (result) {
    bulkEditModalOpen.value = false;
    refetch();
  }
}

// Hapus: tampung target lalu konfirmasi dulu sebelum eksekusi.
const confirmOpen = ref(false);
const deleteTarget = ref(null);

const deleteMessage = computed(() => {
  const company = deleteTarget.value?.company?.name ?? "—";
  return `Hapus aturan lembur untuk "${company}"? Tindakan ini dapat memengaruhi data terkait.`;
});

function openDelete(rule) {
  deleteTarget.value = rule;
  confirmOpen.value = true;
}

async function handleDelete() {
  if (!deleteTarget.value) return;
  const ok = await deleteOvertimeRule(deleteTarget.value.id);
  if (ok) {
    confirmOpen.value = false;
    deleteTarget.value = null;
    refetch();
  }
}
</script>

<template>
  <!-- Table card -->
  <div class="overflow-hidden rounded-2xl border border-mahir-border bg-white">
    <div class="flex flex-wrap items-center justify-between gap-3 p-5">
      <h2 class="font-semibold text-slate-900">
        Daftar Aturan Lembur
        <span class="ml-1 text-[13px] font-normal text-slate-400">{{ pagination.count }}</span>
      </h2>
      <OvertimeRuleToolbar
        @add="openAdd"
        @add-bulk="bulkModalOpen = true"
        @edit-bulk="bulkEditModalOpen = true"
      />
    </div>

    <OvertimeRuleTable
      :overtime-rules="overtimeRules"
      :loading="loading"
      @edit="openEdit"
      @delete="openDelete"
    />

    <!-- Footer / pagination -->
    <div class="flex items-center justify-between border-t border-mahir-border px-5 py-3">
      <span class="text-[13px] text-mahir-muted"
        >Menampilkan {{ overtimeRules.length }} dari {{ pagination.count }} aturan lembur</span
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

  <!-- Modal tambah/ubah aturan lembur -->
  <OvertimeRuleFormModal
    v-model:open="modalOpen"
    :saving="saving"
    :overtime-rule="editing"
    @save="handleSave"
  />

  <!-- Modal tambah massal (satu konfigurasi → banyak perusahaan) -->
  <OvertimeRuleBulkModal v-model:open="bulkModalOpen" :saving="saving" @save="handleBulkSave" />

  <!-- Modal ubah massal (pilih aturan → ubah field tertentu) -->
  <OvertimeRuleBulkEditModal v-model:open="bulkEditModalOpen" :saving="saving" @save="handleBulkEditSave" />

  <!-- Konfirmasi hapus -->
  <ConfirmDialog
    v-model:open="confirmOpen"
    title="Hapus Aturan Lembur"
    :message="deleteMessage"
    confirm-text="Ya, Hapus"
    :loading="saving"
    @confirm="handleDelete"
  />
</template>
