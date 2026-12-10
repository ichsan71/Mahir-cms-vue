<script setup>
import { ref, computed } from "vue";
import { useOvertimes } from "../composables/useOvertimes";
import { useOvertimeForm } from "../composables/useOvertimeForm";
import { useOvertimeFiltersStore } from "../stores/overtimeFilters.store";
import OvertimeToolbar from "../components/OvertimeToolbar.vue";
import OvertimeTable from "../components/OvertimeTable.vue";
import OvertimeFormModal from "../components/OvertimeFormModal.vue";
import ConfirmDialog from "@/shared/components/ConfirmDialog.vue";
import { formatDate } from "@/shared/utils/format";

const { overtimes, pagination, loading, nextPage, prevPage, refetch } = useOvertimes();
const { createOvertime, submitOvertime, cancelOvertime, loading: saving } = useOvertimeForm();
const filters = useOvertimeFiltersStore();

const modalOpen = ref(false);

async function handleSave({ input, send }) {
  const result = await createOvertime(input);
  if (!result) return;

  if (send && result.id) {
    // "Simpan & Kirim": langsung kirim ke persetujuan. Bila submit gagal,
    // pengajuan tetap DRAFT → arahkan filter ke Draft agar tetap terlihat.
    const ok = await submitOvertime(result.id);
    if (!ok) showDrafts();
  } else {
    // "Simpan Draf": pengajuan berstatus DRAFT → filter default "Menunggu"
    // menyembunyikannya, jadi pindah filter ke Draft supaya langsung terlihat.
    showDrafts();
  }

  modalOpen.value = false;
  refetch();
}

function showDrafts() {
  filters.status = "DRAFT";
  filters.statusTouched = true;
}

// Kirim pengajuan (DRAFT → alur persetujuan): konfirmasi dulu.
const confirmOpen = ref(false);
const submitTarget = ref(null);

const submitMessage = computed(
  () =>
    `Kirim pengajuan lembur tanggal ${submitTarget.value ? formatDate(submitTarget.value.date) : '—'} untuk persetujuan? Setelah dikirim, pengajuan masuk ke alur approval.`,
);

function openSubmit(overtime) {
  submitTarget.value = overtime;
  confirmOpen.value = true;
}

async function handleSubmit() {
  if (!submitTarget.value) return;
  const ok = await submitOvertime(submitTarget.value.id);
  if (ok) {
    confirmOpen.value = false;
    submitTarget.value = null;
    refetch();
  }
}

// Batalkan pengajuan: konfirmasi dulu.
const cancelConfirmOpen = ref(false);
const cancelTarget = ref(null);

const cancelMessage = computed(
  () =>
    `Batalkan pengajuan lembur tanggal ${cancelTarget.value ? formatDate(cancelTarget.value.date) : '—'}? Pengajuan hanya bisa dibatalkan selama belum disetujui.`,
);

function openCancel(overtime) {
  cancelTarget.value = overtime;
  cancelConfirmOpen.value = true;
}

async function handleCancel() {
  if (!cancelTarget.value) return;
  const ok = await cancelOvertime(cancelTarget.value.id);
  if (ok) {
    cancelConfirmOpen.value = false;
    cancelTarget.value = null;
    refetch();
  }
}
</script>

<template>
  <!-- Table card -->
  <div class="overflow-hidden rounded-2xl border border-mahir-border bg-white">
    <div class="flex flex-wrap items-center justify-between gap-3 p-5">
      <h2 class="font-semibold text-slate-900">
        Pengajuan Lembur
        <span class="ml-1 text-[13px] font-normal text-slate-400">{{ pagination.count }}</span>
      </h2>
      <OvertimeToolbar @add="modalOpen = true" />
    </div>

    <OvertimeTable :overtimes="overtimes" :loading="loading" @submit="openSubmit" @cancel="openCancel" />

    <!-- Footer / pagination -->
    <div class="flex items-center justify-between border-t border-mahir-border px-5 py-3">
      <span class="text-[13px] text-mahir-muted"
        >Menampilkan {{ overtimes.length }} dari {{ pagination.count }} pengajuan</span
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

  <!-- Modal ajukan lembur -->
  <OvertimeFormModal v-model:open="modalOpen" :saving="saving" @save="handleSave" />

  <!-- Konfirmasi kirim pengajuan -->
  <ConfirmDialog
    v-model:open="confirmOpen"
    title="Kirim Pengajuan Lembur"
    :message="submitMessage"
    confirm-text="Ya, Kirim"
    :loading="saving"
    @confirm="handleSubmit"
  />

  <!-- Konfirmasi batalkan pengajuan -->
  <ConfirmDialog
    v-model:open="cancelConfirmOpen"
    title="Batalkan Pengajuan Lembur"
    :message="cancelMessage"
    confirm-text="Ya, Batalkan"
    :loading="saving"
    @confirm="handleCancel"
  />
</template>
