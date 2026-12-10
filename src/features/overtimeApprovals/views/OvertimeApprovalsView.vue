<script setup>
import { ref, computed, watch } from "vue";
import { useOvertimeApprovals } from "../composables/useOvertimeApprovals";
import { useOvertimeApprovalActions } from "../composables/useOvertimeApprovalActions";
import { isOvertimeApprovalActionable } from "../utils/selectable";
import { PERM } from "../permissions";
import { useOvertimeApprovalFiltersStore, PAGE_SIZES } from "../stores/overtimeApprovalFilters.store";
import { useAuthStore } from "@/features/auth/stores/auth.store";
import OvertimeApprovalToolbar from "../components/OvertimeApprovalToolbar.vue";
import OvertimeApprovalTable from "../components/OvertimeApprovalTable.vue";
import ConfirmDialog from "@/shared/components/ConfirmDialog.vue";
import { CheckIcon, XMarkIcon } from "@heroicons/vue/24/outline";

const auth = useAuthStore();
const filters = useOvertimeApprovalFiltersStore();
const { approvals, pagination, loading, nextPage, prevPage, refetch } = useOvertimeApprovals();
const { approveOvertime, rejectOvertime, approveOvertimeMany, rejectOvertimeMany, loading: acting } =
  useOvertimeApprovalActions();

// action = 'approve' | 'reject'; bulk = aksi massal; target = baris terpilih (satuan).
const confirmOpen = ref(false);
const action = ref("approve");
const bulk = ref(false);
const target = ref(null);

const isApprove = computed(() => action.value === "approve");

// ── Seleksi massal (hanya baris yang masih bisa ditindak) ────────────────────
const canBulk = computed(() => auth.can(PERM.APPROVE_MANY) || auth.can(PERM.REJECT_MANY));
const selected = ref(new Set());
const selectableRows = computed(() => approvals.value.filter((r) => isOvertimeApprovalActionable(r)));
const selectedCount = computed(() => selected.value.size);
const allSelected = computed(
  () => selectableRows.value.length > 0 && selectableRows.value.every((r) => selected.value.has(r.id)),
);

function toggle(id) {
  const s = new Set(selected.value);
  s.has(id) ? s.delete(id) : s.add(id);
  selected.value = s;
}
function toggleAll() {
  selected.value = allSelected.value ? new Set() : new Set(selectableRows.value.map((r) => r.id));
}

// Buang id terpilih yang tak lagi ada / tak lagi layak saat data berubah.
watch(approvals, () => {
  const valid = new Set(selectableRows.value.map((r) => r.id));
  const next = new Set([...selected.value].filter((id) => valid.has(id)));
  if (next.size !== selected.value.size) selected.value = next;
});

const dialogTitle = computed(() => {
  if (bulk.value) return isApprove.value ? "Setujui Terpilih" : "Tolak Terpilih";
  return isApprove.value ? "Setujui Lembur" : "Tolak Lembur";
});
const dialogConfirm = computed(() => (isApprove.value ? "Ya, Setujui" : "Ya, Tolak"));
const dialogMessage = computed(() => {
  const verb = isApprove.value ? "menyetujui" : "menolak";
  if (bulk.value) return `Yakin ${verb} ${selectedCount.value} pengajuan lembur terpilih?`;
  const name = target.value?.overtime?.employee?.fullName ?? "";
  return `Yakin ${verb} pengajuan lembur ${name ? `dari "${name}"` : "ini"}?`;
});

function openApprove(row) {
  action.value = "approve";
  bulk.value = false;
  target.value = row;
  confirmOpen.value = true;
}
function openReject(row) {
  action.value = "reject";
  bulk.value = false;
  target.value = row;
  confirmOpen.value = true;
}
function openBulk(act) {
  if (!selectedCount.value) return;
  action.value = act;
  bulk.value = true;
  target.value = null;
  confirmOpen.value = true;
}

async function handleConfirm() {
  let ok = false;
  if (bulk.value) {
    const ids = [...selected.value];
    const res = isApprove.value ? await approveOvertimeMany(ids) : await rejectOvertimeMany(ids);
    ok = !!res;
    if (ok) selected.value = new Set();
  } else {
    // Backend menerima id baris OvertimeApproval (bukan id Overtime).
    const approvalId = target.value?.id;
    if (!approvalId) return;
    ok = isApprove.value ? await approveOvertime(approvalId) : await rejectOvertime(approvalId);
  }
  if (ok) {
    confirmOpen.value = false;
    target.value = null;
    refetch();
  }
}
</script>

<template>
  <!-- Table card -->
  <div class="overflow-hidden rounded-2xl border border-mahir-border bg-white">
    <div class="flex flex-wrap items-center justify-between gap-3 p-5">
      <h2 class="font-semibold text-slate-900">
        Daftar Pengajuan
        <span class="ml-1 text-[13px] font-normal text-slate-400">{{ pagination.count }}</span>
      </h2>
      <div class="flex flex-wrap items-center gap-2">
        <OvertimeApprovalToolbar />
        <label class="flex items-center gap-1.5 text-[13px] text-mahir-muted">
          Tampilkan
          <select
            v-model.number="filters.pageSize"
            class="rounded-lg border border-mahir-border py-2 px-2 text-sm text-slate-700 focus:border-mahir-primary focus:outline-none focus:ring-1 focus:ring-mahir-primary"
          >
            <option v-for="n in PAGE_SIZES" :key="n" :value="n">{{ n }}</option>
          </select>
        </label>
      </div>
    </div>

    <!-- Bar aksi massal -->
    <div
      v-if="canBulk && selectableRows.length"
      class="flex flex-wrap items-center justify-between gap-3 border-y border-mahir-border bg-mahir-primary/5 px-5 py-2.5"
    >
      <label class="flex cursor-pointer items-center gap-2 text-[13px] font-medium text-slate-700">
        <input
          type="checkbox"
          class="h-4 w-4 rounded border-mahir-border text-mahir-primary focus:ring-mahir-primary"
          :checked="allSelected"
          @change="toggleAll"
        />
        <span v-if="selectedCount">{{ selectedCount }} pengajuan terpilih</span>
        <span v-else>Pilih semua ({{ selectableRows.length }})</span>
      </label>
      <div v-if="selectedCount" class="flex items-center gap-2">
        <button
          v-if="auth.can(PERM.REJECT_MANY)"
          class="inline-flex items-center gap-1.5 rounded-lg border border-mahir-danger/30 px-3 py-1.5 text-sm font-semibold text-mahir-danger hover:bg-mahir-danger-soft"
          @click="openBulk('reject')"
        >
          <XMarkIcon class="h-4 w-4" /> Tolak
        </button>
        <button
          v-if="auth.can(PERM.APPROVE_MANY)"
          class="inline-flex items-center gap-1.5 rounded-lg bg-mahir-success px-3 py-1.5 text-sm font-semibold text-white hover:bg-mahir-success/90"
          @click="openBulk('approve')"
        >
          <CheckIcon class="h-4 w-4" /> Setujui
        </button>
      </div>
    </div>

    <OvertimeApprovalTable
      :approvals="approvals"
      :loading="loading"
      :selectable="canBulk"
      :selected="selected"
      @approve="openApprove"
      @reject="openReject"
      @toggle="toggle"
    />

    <!-- Footer / pagination -->
    <div class="flex items-center justify-between border-t border-mahir-border px-5 py-3">
      <span class="text-[13px] text-mahir-muted"
        >Menampilkan {{ approvals.length }} dari {{ pagination.count }} pengajuan</span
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

  <ConfirmDialog
    :open="confirmOpen"
    :title="dialogTitle"
    :message="dialogMessage"
    :confirm-text="dialogConfirm"
    :variant="isApprove ? 'primary' : 'danger'"
    :loading="acting"
    @update:open="confirmOpen = $event"
    @confirm="handleConfirm"
  />
</template>
