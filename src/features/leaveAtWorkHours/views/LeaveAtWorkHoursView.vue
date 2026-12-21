<script setup>
// Halaman "Izin di Jam Kerja" — 2 tab:
//  • Pengajuan   : izin milik akun login (self); Ajukan + Batalkan.
//  • Persetujuan : tugas persetujuan (listLeaveAtWorkHourApproval by approverId);
//                  Setujui/Tolak memakai id BARIS approval (bukan id izin).
import { ref, computed, watch } from "vue";
import { useLeaveAtWorkHours } from "../composables/useLeaveAtWorkHours";
import { useLeaveAtWorkHourApprovals } from "../composables/useLeaveAtWorkHourApprovals";
import { useLeaveAtWorkHourForm } from "../composables/useLeaveAtWorkHourForm";
import {
  useLeaveAtWorkHourSteps,
  stepsProgress,
  nextStep,
} from "../composables/useLeaveAtWorkHourSteps";
import LeaveAtWorkHourFormModal from "../components/LeaveAtWorkHourFormModal.vue";
import LeaveAtWorkHourStepModal from "../components/LeaveAtWorkHourStepModal.vue";
import ConfirmDialog from "@/shared/components/ConfirmDialog.vue";
import StatusBadge from "@/shared/components/StatusBadge.vue";
import ApprovalTimeline from "@/shared/components/ApprovalTimeline.vue";
import { useAuthStore } from "@/features/auth/stores/auth.store";
import { useEnumChoices } from "@/shared/composables/useEnumChoices";
import { formatDate, formatTime } from "@/shared/utils/format";
import { PERM } from "../permissions";
import {
  PlusIcon,
  ArrowPathIcon,
  CheckIcon,
  XMarkIcon,
  PaperClipIcon,
  PencilSquareIcon,
  PaperAirplaneIcon,
  UserCircleIcon,
  ClockIcon,
  CalendarDaysIcon,
  MapPinIcon,
  PhotoIcon,
} from "@heroicons/vue/24/outline";

const auth = useAuthStore();

// Tab "Pengajuan" (izin sendiri).
const {
  items: myItems,
  pagination: myPagination,
  loading: myLoading,
  refetch: refetchMine,
  status: myStatus,
  nextPage: myNextPage,
  prevPage: myPrevPage,
} = useLeaveAtWorkHours("self");

// Tab "Persetujuan" (tugas approval untuk akun login).
const {
  items: apprItems,
  pagination: apprPagination,
  loading: apprLoading,
  refetch: refetchApprovals,
  status: apprStatus,
  pageSize: apprPageSize,
  nextPage: apprNextPage,
  prevPage: apprPrevPage,
} = useLeaveAtWorkHourApprovals();

const {
  createLeave,
  editLeave,
  submit,
  approve,
  reject,
  approveMany,
  rejectMany,
  remove,
  loading: saving,
} = useLeaveAtWorkHourForm();
const { runStep, loading: steppingSaving } = useLeaveAtWorkHourSteps();

const canCreate = computed(() => auth.can(PERM.CREATE));
const canEdit = computed(() => auth.can(PERM.EDIT));
const canSubmit = computed(() => auth.can(PERM.SUBMIT));
const canDelete = computed(() => auth.can(PERM.DELETE));
const canApprove = computed(() => auth.can(PERM.APPROVE));
const canReject = computed(() => auth.can(PERM.REJECT));
const canApproveMany = computed(() => auth.can(PERM.APPROVE_MANY));
const canRejectMany = computed(() => auth.can(PERM.REJECT_MANY));
const canBulk = computed(() => canApproveMany.value || canRejectMany.value);
const canViewApprovals = computed(() => auth.can(PERM.APPROVAL_LIST));

const tabs = computed(() => [
  { id: "pengajuan", label: "Pengajuan" },
  ...(canViewApprovals.value ? [{ id: "persetujuan", label: "Persetujuan" }] : []),
]);
const tab = ref("pengajuan");

// ── Progres persetujuan (sama seperti list pengajuan cuti) ───────────────────
function isApproved(s) {
  return String(s ?? "").toUpperCase() === "APPROVED";
}
function isRejected(s) {
  return String(s ?? "").toUpperCase() === "REJECTED";
}
function isPending(s) {
  return !isApproved(s) && !isRejected(s);
}
function approvedCount(row) {
  return (row?.approvals ?? []).filter((a) => isApproved(a.status)).length;
}
function pendingApprovers(row) {
  return (row?.approvals ?? []).filter((a) => isPending(a.status));
}
// Nama approver = nama Employee approver itu sendiri (sama seperti list cuti).
// Jangan pakai approver.mandatoryApprovals: itu model LeaveMandatoryApprover yang
// berbeda (daftar orang yang approver ini wajib setujui), bukan identitas approver.
function approverName(a) {
  return a?.approver?.fullName || "—";
}
function pendingNames(row) {
  return pendingApprovers(row)
    .map((a) => approverName(a))
    .join(", ");
}
// Warna nama & ikon approver mengikuti status (pending = kuning).
function approverNameClass(s) {
  if (isApproved(s)) return "text-mahir-success";
  if (isRejected(s)) return "text-mahir-danger";
  return "text-mahir-warning";
}

// Status (string) → key lowercase utk StatusBadge.
function badgeKey(s) {
  return String(s ?? "").toLowerCase();
}
// Aksen warna kiri kartu persetujuan berdasarkan status approval.
function accent(s) {
  if (isApproved(s)) return "bg-mahir-success";
  if (isRejected(s)) return "bg-mahir-danger";
  if (String(s ?? "").toUpperCase() === "PENDING") return "bg-mahir-warning";
  return "bg-slate-300";
}
// Filter status tab Persetujuan = status BARIS approval, bukan status izin.
// Label diambil dari enum backend (grup LEAVE_AT_WORK_HOUR_APPROVAL_STATUS) —
// sama seperti Persetujuan cuti/lembur/penggajian agar teksnya seragam.
const { options: approvalStatusOptions } = useEnumChoices("LEAVE_AT_WORK_HOUR_APPROVAL_STATUS");

// Jam izin "HH:mm:ss" → "HH:mm".
function fmtTime(t) {
  return t ? String(t).slice(0, 5) : null;
}

// Baris persetujuan masih bisa ditindak hanya jika baris approval-nya PENDING
// DAN izinnya sendiri juga masih PENDING. Backend tidak menutup baris approval
// ketika izin dibatalkan (CANCELLED) atau sudah final, sehingga tugas usang tetap
// muncul di inbox — guard ini menyembunyikan tombol Setujui/Tolak untuk kasus itu.
function isApprovalActionable(row) {
  return row?.status === "PENDING" && row?.leaveAtWorkHour?.status === "PENDING";
}

// ── Seleksi massal tab Persetujuan (hanya baris yang masih bisa ditindak) ─────
const selected = ref(new Set());
const selectableRows = computed(() => apprItems.value.filter((r) => isApprovalActionable(r)));
const selectedCount = computed(() => selected.value.size);
const allSelected = computed(
  () => selectableRows.value.length > 0 && selectableRows.value.every((r) => selected.value.has(r.id)),
);

function toggleSelect(id) {
  const s = new Set(selected.value);
  s.has(id) ? s.delete(id) : s.add(id);
  selected.value = s;
}
function toggleSelectAll() {
  selected.value = allSelected.value ? new Set() : new Set(selectableRows.value.map((r) => r.id));
}

// Buang id terpilih yang tak lagi ada / tak lagi layak saat data berubah
// (ganti halaman, refetch, ubah filter status).
watch(apprItems, () => {
  const valid = new Set(selectableRows.value.map((r) => r.id));
  const next = new Set([...selected.value].filter((id) => valid.has(id)));
  if (next.size !== selected.value.size) selected.value = next;
});

// Pilihan jumlah baris per halaman (tab Persetujuan).
const PAGE_SIZES = [10, 30, 50, 100];

// Filter status tab Pengajuan = status izin. Label dari enum backend (grup
// LEAVE_AT_WORK_HOUR_STATUS) — seragam dgn Pengajuan cuti yang pakai LEAVE_STATUS.
// Nilai = nama enum (DRAFT/PENDING/…); default tetap "PENDING" (useLeaveAtWorkHours).
const { options: statusOptions } = useEnumChoices("LEAVE_AT_WORK_HOUR_STATUS");

// ── Ajukan / Ubah ──────────────────────────────────────────────────────────
const modalOpen = ref(false);
const editingRow = ref(null); // baris DRAFT yang sedang diubah; null = mode tambah

function openCreate() {
  editingRow.value = null;
  modalOpen.value = true;
}
function openEdit(row) {
  editingRow.value = row;
  modalOpen.value = true;
}

async function handleSave({ input, id, send }) {
  const res = id ? await editLeave(id, input) : await createLeave(input);
  if (!res) return;

  const savedId = id ?? res.id;
  if (send && savedId) {
    // "Simpan & Kirim": langsung kirim ke persetujuan → status PENDING, sehingga
    // tampil di filter default ("Menunggu"). Bila submit gagal, item tetap DRAFT
    // → arahkan filter ke Draft agar pengguna tetap melihatnya.
    const ok = await submit(savedId);
    if (!ok) myStatus.value = "DRAFT";
  } else {
    // "Simpan Draf": item berstatus DRAFT. Karena filter default "Menunggu"
    // menyembunyikannya, pindahkan filter ke Draft supaya langsung terlihat.
    myStatus.value = "DRAFT";
  }

  modalOpen.value = false;
  editingRow.value = null;
  refetchMine();
}

// ── Setujui / Tolak / Batalkan ───────────────────────────────────────────────
const confirmOpen = ref(false);
const action = ref(null); // 'approve' | 'reject' | 'delete' | 'submit'
const target = ref(null); // baris izin (delete) atau baris approval (approve/reject)
const bulk = ref(false); // true = aksi massal terhadap `selected`

const confirmMeta = computed(() => {
  // Mode massal: hanya approve/reject, pesan berbasis jumlah terpilih.
  if (bulk.value) {
    if (action.value === "approve")
      return { title: "Setujui Terpilih", message: `Setujui ${selectedCount.value} izin terpilih?`, text: "Ya, Setujui" };
    return { title: "Tolak Terpilih", message: `Tolak ${selectedCount.value} izin terpilih?`, text: "Ya, Tolak" };
  }
  // approve/reject: target = baris approval (punya .leaveAtWorkHour).
  // delete/submit: target = baris izin itu sendiri.
  const izin = ["delete", "submit"].includes(action.value) ? target.value : target.value?.leaveAtWorkHour;
  const name = izin?.leaveType?.name ?? "izin";
  const date = formatDate(izin?.date);
  switch (action.value) {
    case "approve":
      return { title: "Setujui Izin", message: `Setujui ${name} tanggal ${date}?`, text: "Ya, Setujui" };
    case "reject":
      return { title: "Tolak Izin", message: `Tolak ${name} tanggal ${date}?`, text: "Ya, Tolak" };
    case "submit":
      return { title: "Kirim Izin", message: `Kirim ${name} tanggal ${date} untuk persetujuan? Setelah dikirim, izin tidak bisa diubah lagi.`, text: "Ya, Kirim" };
    case "delete":
      return { title: "Batalkan Izin", message: `Batalkan pengajuan ${name} tanggal ${date}? Tindakan ini tidak dapat dibatalkan.`, text: "Ya, Batalkan" };
    default:
      return { title: "", message: "", text: "Ya" };
  }
});

function openAction(type, row) {
  action.value = type;
  bulk.value = false;
  target.value = row;
  confirmOpen.value = true;
}
function openBulk(type) {
  if (!selectedCount.value) return;
  action.value = type;
  bulk.value = true;
  target.value = null;
  confirmOpen.value = true;
}

async function handleConfirm() {
  let ok = false;
  if (bulk.value) {
    const ids = [...selected.value];
    const res = action.value === "approve" ? await approveMany(ids) : await rejectMany(ids);
    ok = !!res;
    if (ok) selected.value = new Set();
  } else {
    if (!target.value) return;
    // approve/reject: id = id BARIS approval; delete: id = id izin.
    if (action.value === "approve") ok = await approve(target.value.id);
    else if (action.value === "reject") ok = await reject(target.value.id);
    else if (action.value === "submit") ok = await submit(target.value.id);
    else if (action.value === "delete") ok = await remove(target.value.id);
  }
  if (ok) {
    confirmOpen.value = false;
    target.value = null;
    action.value = null;
    bulk.value = false;
    refetchMine();
    refetchApprovals();
  }
}

// ── Tahapan pelaksanaan (CHECK_OUT → FIELD_CHECK_IN → FIELD_CHECK_OUT → CHECK_IN) ──
const stepModalOpen = ref(false);
const stepLeave = ref(null); // izin yang sedang dijalani tahapannya
const stepStage = ref(null); // tahap aktif saat modal dibuka

// Progres tahap untuk kartu Pengajuan (list badge per tahap).
function progressOf(row) {
  return stepsProgress(row);
}
// Tahap berikutnya yang bisa dijalankan (null = belum APPROVED / sudah tuntas).
function activeStage(row) {
  return nextStep(row);
}
function activeStepLabel(row) {
  return progressOf(row).find((s) => s.active)?.label ?? "";
}

function openStep(row) {
  const stage = nextStep(row);
  if (!stage) return;
  stepLeave.value = row;
  stepStage.value = stage;
  stepModalOpen.value = true;
}

// Pratinjau gambar bukti tahap (lightbox sederhana).
const previewOpen = ref(false);
const previewImages = ref([]);
function openPreview(urls) {
  if (!urls?.length) return;
  previewImages.value = urls;
  previewOpen.value = true;
}

async function handleStepSubmit(payload) {
  if (!stepLeave.value) return;
  const updated = await runStep(payload.stage, stepLeave.value.id, {
    latitude: payload.latitude,
    longitude: payload.longitude,
    image: payload.image,
    attachments: payload.attachments,
    note: payload.note,
  });
  if (updated) {
    stepModalOpen.value = false;
    stepLeave.value = null;
    stepStage.value = null;
    refetchMine();
  }
}
</script>

<template>
  <div class="overflow-hidden rounded-2xl border border-mahir-border bg-white">
    <!-- Header + tab -->
    <div class="flex flex-wrap items-center justify-between gap-3 px-5 pt-3">
      <div class="flex gap-1">
        <button
          v-for="t in tabs"
          :key="t.id"
          class="-mb-px inline-flex items-center gap-1.5 border-b-2 px-4 py-2.5 text-[13.5px] font-semibold transition-colors"
          :class="tab === t.id ? 'border-mahir-primary text-mahir-primary' : 'border-transparent text-slate-500 hover:text-slate-800'"
          @click="tab = t.id"
        >
          {{ t.label }}
        </button>
      </div>
      <button
        v-if="canCreate"
        type="button"
        class="inline-flex items-center gap-1.5 rounded-lg bg-mahir-primary px-4 py-2 text-[13.5px] font-semibold text-white transition hover:bg-mahir-primary/90"
        @click="openCreate"
      >
        <PlusIcon class="h-4 w-4" /> Ajukan
      </button>
    </div>
    <div class="border-b border-mahir-border"></div>

    <!-- ══════════ TAB PENGAJUAN ══════════ -->
    <template v-if="tab === 'pengajuan'">
      <div class="flex items-center justify-between px-5 py-3">
        <span class="text-sm text-slate-500">{{ myPagination.count }} pengajuan</span>
        <select
          v-model="myStatus"
          class="rounded-lg border border-mahir-border px-3 py-1.5 text-sm focus:border-mahir-primary focus:outline-none focus:ring-1 focus:ring-mahir-primary"
        >
          <option value="">Semua status</option>
          <option v-for="f in statusOptions" :key="f.value" :value="f.value">{{ f.label }}</option>
        </select>
      </div>

      <div class="px-5 pb-4">
        <div v-if="myLoading && !myItems.length" class="py-10 text-center text-slate-400">
          <ArrowPathIcon class="mx-auto h-5 w-5 animate-spin" />
        </div>
        <div v-else-if="!myItems.length" class="py-10 text-center text-sm text-slate-400">
          Belum ada pengajuan izin.
        </div>

        <div v-else class="space-y-2.5">
          <div
            v-for="row in myItems"
            :key="row.id"
            class="flex items-stretch gap-3.5 rounded-xl border border-mahir-border bg-white p-3.5 transition hover:border-mahir-primary/40 hover:shadow-sm"
          >
            <!-- Aksen status -->
            <span class="w-1 flex-shrink-0 rounded-full" :class="accent(row.status)"></span>

            <!-- Konten: di mobile menumpuk (info lalu aksi), di sm+ sejajar -->
            <div class="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-start sm:gap-3.5">
              <!-- Ikon + info -->
              <div class="flex min-w-0 flex-1 gap-3.5">
                <!-- Ikon -->
                <span class="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-mahir-primary-soft text-mahir-primary">
                  <CalendarDaysIcon class="h-5 w-5" />
                </span>

                <!-- Info utama -->
                <div class="min-w-0 flex-1">
                  <div class="flex flex-wrap items-center gap-2">
                    <span class="text-[14px] font-semibold text-slate-800">{{ row.leaveType?.name || "—" }}</span>
                  </div>
              <div class="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] text-slate-500">
                <span class="inline-flex items-center gap-1">
                  <CalendarDaysIcon class="h-3.5 w-3.5 text-slate-400" />
                  {{ formatDate(row.date) }}
                </span>
                <template v-if="fmtTime(row.expectedCheckOut) || fmtTime(row.expectedCheckIn)">
                  <span class="text-slate-300">·</span>
                  <span class="inline-flex items-center gap-1.5">
                    <ClockIcon class="h-3.5 w-3.5 text-slate-400" />
                    <span class="inline-flex items-center gap-1">
                      <span class="text-[11px] text-slate-400">Keluar</span>
                      <span class="font-medium text-slate-600">{{ fmtTime(row.expectedCheckOut) || "—" }}</span>
                    </span>
                    <span class="text-slate-300">→</span>
                    <span class="inline-flex items-center gap-1">
                      <span class="text-[11px] text-slate-400">Kembali</span>
                      <span class="font-medium text-slate-600">{{ fmtTime(row.expectedCheckIn) || "—" }}</span>
                    </span>
                  </span>
                </template>
              </div>
              <p v-if="row.reason" class="mt-0.5 line-clamp-1 text-[12.5px] text-slate-400">{{ row.reason }}</p>

              <!-- Progres persetujuan (sama seperti list pengajuan cuti) -->
              <div v-if="row.approvals?.length" class="mt-1.5 space-y-1">
                <div
                  v-if="pendingApprovers(row).length"
                  class="inline-flex items-center gap-1 text-[11.5px] font-semibold text-mahir-warning"
                >
                  <ClockIcon class="h-3.5 w-3.5" />
                  Menunggu: {{ pendingNames(row) }}
                </div>
                <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span class="text-[13px] font-semibold text-mahir-muted">
                    Persetujuan {{ approvedCount(row) }}/{{ row.approvals.length }}
                  </span>
                  <span
                    v-for="a in row.approvals"
                    :key="a.id"
                    class="inline-flex items-center gap-1 rounded-full bg-slate-50 px-1.5 py-0.5 text-[12.5px]"
                    :title="approverName(a)"
                  >
                    <UserCircleIcon class="h-4 w-4 flex-shrink-0" :class="approverNameClass(a.status)" />
                    <span class="font-medium leading-none" :class="approverNameClass(a.status)">{{ approverName(a) }}</span>
                  </span>
                </div>
              </div>

              <!-- Stepper pelaksanaan (resi) — CHECK_OUT → FIELD_CHECK_IN → FIELD_CHECK_OUT → CHECK_IN -->
              <div v-if="progressOf(row).length" class="mt-2.5 rounded-xl border border-mahir-border bg-slate-50/60 p-3">
                <div class="mb-2 flex items-center justify-between">
                  <span class="text-[11.5px] font-semibold uppercase tracking-wide text-mahir-muted">Pelaksanaan Izin</span>
                  <span
                    v-if="row.status === 'APPROVED' && !activeStage(row)"
                    class="inline-flex items-center gap-1 rounded-full bg-mahir-success-soft px-2 py-0.5 text-[11px] font-semibold text-mahir-success"
                  >
                    <CheckIcon class="h-3 w-3" /> Tuntas
                  </span>
                  <span
                    v-else-if="row.status !== 'APPROVED'"
                    class="text-[11px] font-medium text-mahir-muted"
                  >
                    Aktif setelah disetujui
                  </span>
                </div>

                <!-- MOBILE: stepper vertikal (ke bawah) -->
                <ol class="sm:hidden">
                  <li v-for="(s, i) in progressOf(row)" :key="s.stage" class="flex gap-2.5">
                    <!-- Rel + titik -->
                    <div class="flex flex-col items-center">
                      <span
                        class="flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full text-white"
                        :class="
                          s.done
                            ? 'bg-mahir-success'
                            : s.active
                              ? 'bg-mahir-primary ring-4 ring-mahir-primary/15'
                              : 'border border-slate-300 bg-white'
                        "
                      >
                        <CheckIcon v-if="s.done" class="h-3 w-3" />
                        <span v-else class="h-1.5 w-1.5 rounded-full" :class="s.active ? 'bg-white' : 'bg-slate-300'"></span>
                      </span>
                      <span
                        v-if="i < progressOf(row).length - 1"
                        class="my-0.5 w-px flex-1"
                        :class="s.done ? 'bg-mahir-success/40' : 'bg-slate-200'"
                      ></span>
                    </div>

                    <!-- Konten -->
                    <div class="min-w-0 flex-1 pb-3">
                      <div class="flex flex-wrap items-center gap-x-2">
                        <span
                          class="text-[13px] font-semibold"
                          :class="s.done ? 'text-slate-800' : s.active ? 'text-mahir-primary' : 'text-slate-400'"
                        >
                          {{ s.label }}
                        </span>
                        <span class="text-[11.5px] text-slate-400">{{ s.desc }}</span>
                      </div>
                      <p v-if="s.done" class="mt-0.5 inline-flex items-center gap-1 text-[12px] text-slate-500">
                        <ClockIcon class="h-3.5 w-3.5 text-slate-400" />
                        <template v-if="s.at">{{ formatDate(s.at) }} · {{ formatTime(s.at) }}</template>
                        <template v-else>Selesai</template>
                      </p>
                      <p v-else-if="s.active" class="mt-0.5 text-[12px] font-medium text-mahir-primary">Giliran kini</p>
                      <p v-else class="mt-0.5 text-[12px] text-slate-400">Menunggu tahap sebelumnya</p>
                      <button
                        v-if="s.proofs.length"
                        type="button"
                        class="mt-1 inline-flex items-center gap-1 rounded-md bg-mahir-primary-soft px-2 py-0.5 text-[11.5px] font-semibold text-mahir-primary hover:bg-mahir-primary-soft/80"
                        @click="openPreview(s.proofs)"
                      >
                        <PhotoIcon class="h-3.5 w-3.5" /> Bukti<span v-if="s.proofs.length > 1"> ({{ s.proofs.length }})</span>
                      </button>
                    </div>
                  </li>
                </ol>

                <!-- DESKTOP: stepper horizontal (ke samping) -->
                <ol class="hidden items-start sm:flex">
                  <li
                    v-for="(s, i) in progressOf(row)"
                    :key="s.stage"
                    class="relative flex flex-1 flex-col items-center px-1 text-center"
                  >
                    <!-- Garis penghubung ke tahap sebelumnya -->
                    <span
                      v-if="i > 0"
                      class="absolute right-1/2 top-2.5 h-0.5 w-full -translate-y-1/2"
                      :class="progressOf(row)[i - 1]?.done ? 'bg-mahir-success/40' : 'bg-slate-200'"
                    ></span>

                    <!-- Titik -->
                    <span
                      class="relative z-10 flex h-5 w-5 items-center justify-center rounded-full text-white"
                      :class="
                        s.done
                          ? 'bg-mahir-success'
                          : s.active
                            ? 'bg-mahir-primary ring-4 ring-mahir-primary/15'
                            : 'border border-slate-300 bg-white'
                      "
                    >
                      <CheckIcon v-if="s.done" class="h-3 w-3" />
                      <span v-else class="h-1.5 w-1.5 rounded-full" :class="s.active ? 'bg-white' : 'bg-slate-300'"></span>
                    </span>

                    <!-- Label -->
                    <span
                      class="mt-1.5 text-[12px] font-semibold leading-tight"
                      :class="s.done ? 'text-slate-800' : s.active ? 'text-mahir-primary' : 'text-slate-400'"
                    >
                      {{ s.label }}
                    </span>

                    <!-- Selesai → tanggal & jam (resi) -->
                    <span v-if="s.done && s.at" class="mt-0.5 text-[10.5px] leading-tight text-slate-500">
                      {{ formatDate(s.at) }}<br />{{ formatTime(s.at) }}
                    </span>
                    <span v-else-if="s.done" class="mt-0.5 text-[10.5px] text-slate-400">Selesai</span>
                    <span v-else-if="s.active" class="mt-0.5 text-[10.5px] font-medium text-mahir-primary">Giliran kini</span>
                    <span v-else class="mt-0.5 text-[10.5px] text-slate-300">Menunggu</span>
                    <button
                      v-if="s.proofs.length"
                      type="button"
                      class="mt-1 inline-flex items-center gap-1 rounded-md bg-mahir-primary-soft px-2 py-0.5 text-[10.5px] font-semibold text-mahir-primary hover:bg-mahir-primary-soft/80"
                      @click="openPreview(s.proofs)"
                    >
                      <PhotoIcon class="h-3 w-3" /> Bukti<span v-if="s.proofs.length > 1"> ({{ s.proofs.length }})</span>
                    </button>
                  </li>
                </ol>

                <!-- Tombol jalankan tahap aktif -->
                <div v-if="activeStage(row)" class="mt-2.5 flex justify-center">
                  <button
                    type="button"
                    class="inline-flex items-center gap-1 rounded-lg bg-mahir-primary px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-mahir-primary/90"
                    @click="openStep(row)"
                  >
                    <MapPinIcon class="h-3.5 w-3.5" /> Jalankan {{ activeStepLabel(row) }}
                  </button>
                </div>
                </div>
                </div>
              </div>

              <!-- Kanan: status + lampiran + aksi (mobile: baris di bawah info) -->
              <div class="flex flex-wrap items-center gap-2 sm:flex-shrink-0 sm:flex-col sm:items-end">
                <StatusBadge :status="badgeKey(row.status)" />
              <a
                v-if="row.attachment"
                :href="row.attachment"
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex items-center gap-1 text-[12px] text-mahir-primary hover:underline"
              >
                <PaperClipIcon class="h-3.5 w-3.5" /> Lampiran
              </a>
              <!-- DRAFT: bisa Ubah, Batalkan, Kirim. Setelah dikirim (PENDING) hanya Batalkan. -->
              <div
                v-if="(canEdit && row.status === 'DRAFT') || (canDelete && ['DRAFT', 'PENDING'].includes(row.status)) || (canSubmit && row.status === 'DRAFT')"
                class="flex items-center gap-1.5"
              >
                <button
                  v-if="canEdit && row.status === 'DRAFT'"
                  type="button"
                  class="inline-flex items-center gap-1 rounded-lg border border-mahir-border px-2.5 py-1 text-[12px] font-semibold text-slate-600 hover:bg-slate-50"
                  title="Ubah"
                  @click="openEdit(row)"
                >
                  <PencilSquareIcon class="h-3.5 w-3.5" /> Ubah
                </button>
                <button
                  v-if="canDelete && ['DRAFT', 'PENDING'].includes(row.status)"
                  type="button"
                  class="inline-flex items-center gap-1 rounded-lg border border-mahir-border px-2.5 py-1 text-[12px] font-semibold text-slate-600 hover:bg-slate-50"
                  title="Batalkan pengajuan"
                  @click="openAction('delete', row)"
                >
                  <XMarkIcon class="h-3.5 w-3.5" /> Batal
                </button>
                <button
                  v-if="canSubmit && row.status === 'DRAFT'"
                  type="button"
                  class="inline-flex items-center gap-1 rounded-lg bg-mahir-primary px-2.5 py-1 text-[12px] font-semibold text-white hover:bg-mahir-primary/90"
                  title="Kirim untuk persetujuan"
                  @click="openAction('submit', row)"
                >
                  <PaperAirplaneIcon class="h-3.5 w-3.5" /> Kirim
                </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="flex items-center justify-between border-t border-mahir-border px-5 py-3">
        <span class="text-[13px] text-mahir-muted">Menampilkan {{ myItems.length }} dari {{ myPagination.count }} izin</span>
        <nav class="flex items-center gap-1">
          <button class="rounded-lg border border-mahir-border px-2.5 py-1 text-sm disabled:text-slate-300 enabled:text-slate-600 enabled:hover:bg-slate-50" :disabled="!myPagination.hasPrev" @click="myPrevPage">‹</button>
          <span class="rounded-lg bg-mahir-primary px-3 py-1 text-sm font-medium text-white">{{ myPagination.currentPage }}</span>
          <span class="px-1 text-[13px] text-mahir-muted">dari {{ myPagination.totalPages }}</span>
          <button class="rounded-lg border border-mahir-border px-2.5 py-1 text-sm disabled:text-slate-300 enabled:text-slate-600 enabled:hover:bg-slate-50" :disabled="!myPagination.hasNext" @click="myNextPage">›</button>
        </nav>
      </div>
    </template>

    <!-- ══════════ TAB PERSETUJUAN ══════════ -->
    <template v-else-if="tab === 'persetujuan'">
      <div class="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
        <span class="text-sm text-slate-500">{{ apprPagination.count }} tugas persetujuan</span>
        <div class="flex flex-wrap items-center gap-2">
          <select
            v-model="apprStatus"
            class="rounded-lg border border-mahir-border px-3 py-1.5 text-sm focus:border-mahir-primary focus:outline-none focus:ring-1 focus:ring-mahir-primary"
          >
            <option value="">Semua status</option>
            <option v-for="f in approvalStatusOptions" :key="f.value" :value="f.value">{{ f.label }}</option>
          </select>
          <label class="flex items-center gap-1.5 text-[13px] text-mahir-muted">
            Tampilkan
            <select
              v-model.number="apprPageSize"
              class="rounded-lg border border-mahir-border px-2 py-1.5 text-sm text-slate-700 focus:border-mahir-primary focus:outline-none focus:ring-1 focus:ring-mahir-primary"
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
            @change="toggleSelectAll"
          />
          <span v-if="selectedCount">{{ selectedCount }} izin terpilih</span>
          <span v-else>Pilih semua ({{ selectableRows.length }})</span>
        </label>
        <div v-if="selectedCount" class="flex items-center gap-2">
          <button
            v-if="canRejectMany"
            type="button"
            class="inline-flex items-center gap-1.5 rounded-lg border border-mahir-danger/30 px-3 py-1.5 text-sm font-semibold text-mahir-danger hover:bg-mahir-danger-soft"
            @click="openBulk('reject')"
          >
            <XMarkIcon class="h-4 w-4" /> Tolak
          </button>
          <button
            v-if="canApproveMany"
            type="button"
            class="inline-flex items-center gap-1.5 rounded-lg bg-mahir-success px-3 py-1.5 text-sm font-semibold text-white hover:bg-mahir-success/90"
            @click="openBulk('approve')"
          >
            <CheckIcon class="h-4 w-4" /> Setujui
          </button>
        </div>
      </div>

      <div class="px-5 pb-4 pt-4">
        <div v-if="apprLoading && !apprItems.length" class="py-10 text-center text-slate-400">
          <ArrowPathIcon class="mx-auto h-5 w-5 animate-spin" />
        </div>
        <div v-else-if="!apprItems.length" class="py-10 text-center text-sm text-slate-400">
          Tidak ada tugas persetujuan.
        </div>

        <div v-else class="space-y-2.5">
          <div
            v-for="row in apprItems"
            :key="row.id"
            class="group flex flex-wrap items-stretch gap-3.5 overflow-hidden sm:flex-nowrap rounded-xl border border-mahir-border bg-white p-3.5 transition hover:border-mahir-primary/40 hover:shadow-sm"
            :class="canBulk && selected.has(row.id) ? 'border-mahir-primary/50 bg-mahir-primary/5' : ''"
          >
            <!-- Checkbox seleksi massal (hanya baris yang masih bisa ditindak) -->
            <label
              v-if="canBulk && isApprovalActionable(row)"
              class="flex flex-shrink-0 items-center"
            >
              <input
                type="checkbox"
                class="h-4 w-4 rounded border-mahir-border text-mahir-primary focus:ring-mahir-primary"
                :checked="selected.has(row.id)"
                @change="toggleSelect(row.id)"
              />
            </label>
            <!-- Placeholder agar baris tak layak tetap sejajar saat mode seleksi aktif -->
            <span v-else-if="canBulk" class="w-4 flex-shrink-0"></span>

            <!-- Aksen status -->
            <span class="w-1 flex-shrink-0 rounded-full" :class="accent(row.status)"></span>

            <!-- Ikon -->
            <span class="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-mahir-primary-soft text-mahir-primary">
              <CalendarDaysIcon class="h-5 w-5" />
            </span>

            <!-- Info utama -->
            <div class="min-w-0 flex-1">
              <div class="flex flex-wrap items-center gap-2">
                <span class="text-[14px] font-semibold text-slate-800">
                  {{ row.leaveAtWorkHour?.employee?.fullName || "—" }}
                </span>
                <span
                  v-if="row.leaveAtWorkHour?.leaveType?.name"
                  class="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500"
                >
                  {{ row.leaveAtWorkHour.leaveType.name }}
                </span>
                <StatusBadge v-if="row.leaveAtWorkHour?.status" :status="badgeKey(row.leaveAtWorkHour.status)" />
              </div>
              <div class="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] text-slate-500">
                <span class="inline-flex items-center gap-1">
                  <CalendarDaysIcon class="h-3.5 w-3.5 text-slate-400" />
                  {{ formatDate(row.leaveAtWorkHour?.date) }}
                </span>
                <template v-if="fmtTime(row.leaveAtWorkHour?.expectedCheckOut) || fmtTime(row.leaveAtWorkHour?.expectedCheckIn)">
                  <span class="text-slate-300">·</span>
                  <span class="inline-flex items-center gap-1.5">
                    <ClockIcon class="h-3.5 w-3.5 text-slate-400" />
                    <span class="inline-flex items-center gap-1">
                      <span class="text-[11px] text-slate-400">Keluar</span>
                      <span class="font-medium text-slate-600">{{ fmtTime(row.leaveAtWorkHour?.expectedCheckOut) || "—" }}</span>
                    </span>
                    <span class="text-slate-300">→</span>
                    <span class="inline-flex items-center gap-1">
                      <span class="text-[11px] text-slate-400">Kembali</span>
                      <span class="font-medium text-slate-600">{{ fmtTime(row.leaveAtWorkHour?.expectedCheckIn) || "—" }}</span>
                    </span>
                  </span>
                </template>
              </div>
              <p v-if="row.leaveAtWorkHour?.reason" class="mt-0.5 line-clamp-1 text-[12.5px] text-slate-400">
                {{ row.leaveAtWorkHour.reason }}
              </p>
              <a
                v-if="row.leaveAtWorkHour?.attachment"
                :href="row.leaveAtWorkHour.attachment"
                target="_blank"
                rel="noopener noreferrer"
                class="mt-1 inline-flex items-center gap-1 text-[12px] text-mahir-primary hover:underline"
              >
                <PaperClipIcon class="h-3.5 w-3.5" /> Lampiran
              </a>

              <!-- Status baris ini + aksi (hanya PENDING yang bisa ditindak) -->
              <div class="mt-2.5 flex flex-wrap items-center gap-2">
                <StatusBadge :status="badgeKey(row.status)" />
                <template v-if="isApprovalActionable(row) && (canApprove || canReject)">
                <button
                  v-if="canReject"
                  type="button"
                  class="inline-flex items-center gap-1 rounded-lg border border-mahir-danger/30 px-2.5 py-1 text-[12px] font-semibold text-mahir-danger hover:bg-mahir-danger-soft"
                  title="Tolak"
                  @click="openAction('reject', row)"
                >
                  <XMarkIcon class="h-3.5 w-3.5" /> Tolak
                </button>
                <button
                  v-if="canApprove"
                  type="button"
                  class="inline-flex items-center gap-1 rounded-lg bg-mahir-success px-2.5 py-1 text-[12px] font-semibold text-white hover:bg-mahir-success/90"
                  title="Setujui"
                  @click="openAction('approve', row)"
                >
                  <CheckIcon class="h-3.5 w-3.5" /> Setujui
                </button>
                </template>
              </div>
            </div>

            <!-- Panel kanan: timeline alur persetujuan (semua approver, urut order) -->
            <ApprovalTimeline
              v-if="row.leaveAtWorkHour?.approvals?.length"
              :steps="row.leaveAtWorkHour.approvals"
              :current-id="row.id"
              class="w-full flex-shrink-0 border-t border-mahir-border pt-3 sm:w-[300px] sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0"
            />
          </div>
        </div>
      </div>

      <div class="flex items-center justify-between border-t border-mahir-border px-5 py-3">
        <span class="text-[13px] text-mahir-muted">Menampilkan {{ apprItems.length }} dari {{ apprPagination.count }} tugas</span>
        <nav class="flex items-center gap-1">
          <button class="rounded-lg border border-mahir-border px-2.5 py-1 text-sm disabled:text-slate-300 enabled:text-slate-600 enabled:hover:bg-slate-50" :disabled="!apprPagination.hasPrev" @click="apprPrevPage">‹</button>
          <span class="rounded-lg bg-mahir-primary px-3 py-1 text-sm font-medium text-white">{{ apprPagination.currentPage }}</span>
          <span class="px-1 text-[13px] text-mahir-muted">dari {{ apprPagination.totalPages }}</span>
          <button class="rounded-lg border border-mahir-border px-2.5 py-1 text-sm disabled:text-slate-300 enabled:text-slate-600 enabled:hover:bg-slate-50" :disabled="!apprPagination.hasNext" @click="apprNextPage">›</button>
        </nav>
      </div>
    </template>
  </div>

  <!-- Modal ajukan / ubah izin (mode ditentukan oleh :leave) -->
  <LeaveAtWorkHourFormModal v-model:open="modalOpen" :leave="editingRow" :saving="saving" @save="handleSave" />

  <!-- Konfirmasi setujui / tolak / batalkan -->
  <ConfirmDialog
    v-model:open="confirmOpen"
    :title="confirmMeta.title"
    :message="confirmMeta.message"
    :confirm-text="confirmMeta.text"
    :loading="saving"
    @confirm="handleConfirm"
  />

  <!-- Modal tahapan pelaksanaan (GPS + lampiran + catatan) -->
  <LeaveAtWorkHourStepModal
    v-model:open="stepModalOpen"
    :stage="stepStage"
    :leave="stepLeave"
    :saving="steppingSaving"
    @submit="handleStepSubmit"
  />

  <!-- Lightbox pratinjau gambar bukti tahap -->
  <Teleport to="body">
    <Transition name="fade">
      <div
        v-if="previewOpen"
        class="fixed inset-0 z-[1060] flex items-center justify-center bg-slate-900/70 p-4"
        @click.self="previewOpen = false"
      >
        <div class="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl">
          <div class="flex items-center justify-between border-b border-mahir-border px-5 py-3">
            <h5 class="text-sm font-bold text-slate-900">Bukti Tahapan</h5>
            <button
              class="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100"
              @click="previewOpen = false"
            >
              <XMarkIcon class="h-5 w-5" />
            </button>
          </div>
          <div class="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-4">
            <a
              v-for="(url, i) in previewImages"
              :key="i"
              :href="url"
              target="_blank"
              rel="noopener noreferrer"
              class="block overflow-hidden rounded-xl border border-mahir-border bg-white"
            >
              <img :src="url" alt="Bukti tahapan" class="mx-auto max-h-[70vh] w-full object-contain" />
            </a>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.18s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
