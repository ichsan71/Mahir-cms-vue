<script setup>
import StatusBadge from "@/shared/components/StatusBadge.vue";
import { formatDate } from "@/shared/utils/format";
import { useAuthStore } from "@/features/auth/stores/auth.store";
import { PERM } from "../permissions";
import { ClockIcon, CalendarDaysIcon, PaperClipIcon, UserCircleIcon, CheckIcon, XMarkIcon } from "@heroicons/vue/24/outline";
import { isOvertimeApprovalActionable } from "../utils/selectable";

defineProps({
  approvals: { type: Array, default: () => [] },
  loading: { type: Boolean, default: false },
  // Tampilkan kolom checkbox seleksi massal (biasanya = punya izin approve/reject many).
  selectable: { type: Boolean, default: false },
  // Set id baris OvertimeApproval yang sedang terpilih.
  selected: { type: Object, default: () => new Set() },
});

const emit = defineEmits(["approve", "reject", "toggle"]);

const auth = useAuthStore();

function badgeKey(s) {
  return String(s ?? "").toLowerCase();
}

// Masih menunggu keputusan approver (status APPROVAL) → boleh setujui/tolak.
function isPending(s) {
  const k = badgeKey(s);
  return !(k.includes("approve") || k.includes("setuju") || k.includes("reject") || k.includes("tolak"));
}

// Lembur-nya sudah dibatalkan → tak ada yang perlu disetujui/ditolak lagi.
function isOvertimeCancelled(row) {
  const k = badgeKey(row?.overtime?.status);
  return k.includes("cancel") || k.includes("batal");
}

// Aksen warna kiri kartu berdasarkan status persetujuan.
function accent(s) {
  const k = badgeKey(s);
  if (k.includes("approve") || k.includes("setuju")) return "bg-mahir-success";
  if (k.includes("reject") || k.includes("tolak")) return "bg-mahir-danger";
  if (k.includes("pend") || k.includes("wait") || k.includes("tunggu")) return "bg-mahir-warning";
  return "bg-slate-300";
}

// "HH:mm:ss" → "HH:mm" untuk tampilan ringkas.
function hhmm(t) {
  return t ? String(t).slice(0, 5) : "—";
}

// Decimal nominal → format rupiah; null bila kosong.
function rupiah(v) {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  if (!Number.isFinite(n)) return null;
  return "Rp " + n.toLocaleString("id-ID");
}

const RULE_LABEL = {
  WEEKDAY: "Hari Kerja",
  SATURDAY_WORKDAY: "Sabtu Kerja",
  OFFDAY: "Hari Libur",
};
function ruleLabel(v) {
  return RULE_LABEL[v] || v || null;
}
</script>

<template>
  <div class="px-5 pb-4">
    <div v-if="loading && !approvals.length" class="py-10 text-center text-sm text-slate-400">
      Memuat data…
    </div>
    <div v-else-if="!approvals.length" class="py-10 text-center text-sm text-slate-400">
      Tidak ada pengajuan yang cocok.
    </div>

    <div v-else class="space-y-2.5">
      <div
        v-for="row in approvals"
        :key="row.id"
        class="group flex items-stretch gap-3.5 overflow-hidden rounded-xl border border-mahir-border bg-white p-3.5 transition hover:border-mahir-primary/40 hover:shadow-sm"
        :class="selectable && selected.has(row.id) ? 'border-mahir-primary/50 bg-mahir-primary/5' : ''"
      >
        <!-- Checkbox seleksi massal (hanya baris yang masih bisa ditindak) -->
        <label
          v-if="selectable && isOvertimeApprovalActionable(row)"
          class="flex flex-shrink-0 items-center"
        >
          <input
            type="checkbox"
            class="h-4 w-4 rounded border-mahir-border text-mahir-primary focus:ring-mahir-primary"
            :checked="selected.has(row.id)"
            @change="emit('toggle', row.id)"
          />
        </label>
        <!-- Placeholder agar baris tak layak tetap sejajar saat mode seleksi aktif -->
        <span v-else-if="selectable" class="w-4 flex-shrink-0"></span>

        <!-- Aksen status -->
        <span class="w-1 flex-shrink-0 rounded-full" :class="accent(row.status)"></span>

        <!-- Ikon -->
        <span
          class="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-mahir-primary-soft text-mahir-primary"
        >
          <ClockIcon class="h-5 w-5" />
        </span>

        <!-- Info utama -->
        <div class="min-w-0 flex-1">
          <div class="flex flex-wrap items-center gap-2">
            <span class="text-[14px] font-semibold text-slate-800">
              {{ row.overtime?.employee?.fullName || "—" }}
            </span>
            <span
              v-if="ruleLabel(row.overtime?.ruleType)"
              class="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500"
            >
              {{ ruleLabel(row.overtime.ruleType) }}
            </span>
            <StatusBadge v-if="row.overtime?.status" :status="badgeKey(row.overtime.status)" />
          </div>
          <div class="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] text-slate-500">
            <span class="inline-flex items-center gap-1">
              <CalendarDaysIcon class="h-3.5 w-3.5 text-slate-400" />
              {{ formatDate(row.overtime?.date) }}
            </span>
            <span class="text-slate-300">·</span>
            <span class="inline-flex items-center gap-1">
              <ClockIcon class="h-3.5 w-3.5 text-slate-400" />
              {{ hhmm(row.overtime?.startTime) }} – {{ hhmm(row.overtime?.endTime) }}
            </span>
            <template v-if="row.overtime?.paidHours != null">
              <span class="text-slate-300">·</span>
              <span>{{ row.overtime.paidHours }} jam</span>
            </template>
            <template v-if="rupiah(row.overtime?.amount)">
              <span class="text-slate-300">·</span>
              <span class="font-semibold text-slate-700">{{ rupiah(row.overtime.amount) }}</span>
            </template>
          </div>
          <p v-if="row.overtime?.reason" class="mt-0.5 line-clamp-1 text-[12.5px] text-slate-400">
            {{ row.overtime.reason }}
          </p>
          <div class="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-mahir-muted">
            <span class="inline-flex items-center gap-1">
              <UserCircleIcon class="h-3.5 w-3.5" />
              Approver: {{ row.approver?.fullName || "—" }}
              <span v-if="row.approver?.level?.name" class="text-slate-400"
                >· {{ row.approver.level.name }}</span
              >
            </span>
            <a
              v-if="row.overtime?.attachment"
              :href="row.overtime.attachment"
              target="_blank"
              rel="noopener noreferrer"
              class="inline-flex items-center gap-1 text-mahir-primary hover:underline"
            >
              <PaperClipIcon class="h-3.5 w-3.5" /> Lampiran
            </a>
          </div>
        </div>

        <!-- Status + aksi -->
        <div class="flex flex-shrink-0 flex-col items-end gap-2">
          <StatusBadge :status="badgeKey(row.status)" />
          <div
            v-if="isPending(row.status) && !isOvertimeCancelled(row) && (auth.can(PERM.APPROVE) || auth.can(PERM.REJECT))"
            class="flex items-center gap-1.5"
          >
            <button
              v-if="auth.can(PERM.REJECT)"
              class="inline-flex items-center gap-1 rounded-lg border border-mahir-danger/30 px-2.5 py-1 text-[12px] font-semibold text-mahir-danger hover:bg-mahir-danger-soft"
              title="Tolak"
              @click="emit('reject', row)"
            >
              <XMarkIcon class="h-3.5 w-3.5" /> Tolak
            </button>
            <button
              v-if="auth.can(PERM.APPROVE)"
              class="inline-flex items-center gap-1 rounded-lg bg-mahir-success px-2.5 py-1 text-[12px] font-semibold text-white hover:bg-mahir-success/90"
              title="Setujui"
              @click="emit('approve', row)"
            >
              <CheckIcon class="h-3.5 w-3.5" /> Setujui
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
