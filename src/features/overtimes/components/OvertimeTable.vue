<script setup>
import StatusBadge from "@/shared/components/StatusBadge.vue";
import { formatDate } from "@/shared/utils/format";
import { useAuthStore } from "@/features/auth/stores/auth.store";
import { PERM } from "../permissions";
import { ClockIcon, PaperClipIcon, UserCircleIcon, PaperAirplaneIcon, XMarkIcon, CalendarDaysIcon } from "@heroicons/vue/24/outline";

defineProps({
  overtimes: { type: Array, default: () => [] },
  loading: { type: Boolean, default: false },
});

const emit = defineEmits(["submit", "cancel"]);

const auth = useAuthStore();

function badgeKey(s) {
  return String(s ?? "").toLowerCase();
}

function isDraft(s) {
  return badgeKey(s).includes("draft");
}
function isCancelled(s) {
  const k = badgeKey(s);
  return k.includes("cancel") || k.includes("batal");
}
function isApproved(s) {
  const k = badgeKey(s);
  return k.includes("approve") || k.includes("setuju");
}
function isRejected(s) {
  const k = badgeKey(s);
  return k.includes("reject") || k.includes("tolak");
}
function isPending(s) {
  return !isApproved(s) && !isRejected(s);
}
// Masih bisa dibatalkan selama belum disetujui & belum dibatalkan.
function canCancel(s) {
  return !isApproved(s) && !isCancelled(s);
}

// Aksen warna kiri kartu berdasarkan status pengajuan.
function accent(s) {
  const k = badgeKey(s);
  if (k.includes("approve") || k.includes("setuju")) return "bg-mahir-success";
  if (k.includes("reject") || k.includes("tolak")) return "bg-mahir-danger";
  if (k.includes("draft")) return "bg-slate-300";
  if (k.includes("pend") || k.includes("wait") || k.includes("tunggu")) return "bg-mahir-warning";
  return "bg-slate-300";
}

// Warna nama & ikon approver mengikuti warna status (pending = kuning).
function nameClass(s) {
  if (isApproved(s)) return "text-mahir-success";
  if (isRejected(s)) return "text-mahir-danger";
  return "text-mahir-warning";
}

function approvedCount(row) {
  return (row?.approvals ?? []).filter((a) => isApproved(a.status)).length;
}
function pendingApprovers(row) {
  return (row?.approvals ?? []).filter((a) => isPending(a.status));
}
function pendingNames(row) {
  return pendingApprovers(row)
    .map((a) => a.approver?.fullName || "—")
    .join(", ");
}

// "HH:mm:ss" → "HH:mm" untuk tampilan ringkas.
function hhmm(t) {
  return t ? String(t).slice(0, 5) : "—";
}

// Decimal nominal → format rupiah; "—" bila kosong.
function rupiah(v) {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  if (!Number.isFinite(n)) return null;
  return "Rp " + n.toLocaleString("id-ID");
}

// Label tipe aturan lembur → teks Indonesia ramah.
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
    <div v-if="loading && !overtimes.length" class="py-10 text-center text-sm text-slate-400">
      Memuat data…
    </div>
    <div v-else-if="!overtimes.length" class="py-10 text-center text-sm text-slate-400">
      Belum ada pengajuan lembur.
    </div>

    <div v-else class="space-y-2.5">
      <div
        v-for="row in overtimes"
        :key="row.id"
        class="flex items-stretch gap-3.5 rounded-xl border border-mahir-border bg-white p-3.5 transition hover:border-mahir-primary/40 hover:shadow-sm"
      >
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
            <span class="text-[14px] font-semibold text-slate-800">{{ row.employee?.fullName || "—" }}</span>
            <span
              v-if="ruleLabel(row.ruleType)"
              class="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500"
            >
              {{ ruleLabel(row.ruleType) }}
            </span>
          </div>
          <div class="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] text-slate-500">
            <span class="inline-flex items-center gap-1">
              <CalendarDaysIcon class="h-3.5 w-3.5 text-slate-400" />
              {{ formatDate(row.date) }}
            </span>
            <span class="text-slate-300">·</span>
            <span class="inline-flex items-center gap-1">
              <ClockIcon class="h-3.5 w-3.5 text-slate-400" />
              {{ hhmm(row.startTime) }} – {{ hhmm(row.endTime) }}
            </span>
            <template v-if="row.paidHours != null">
              <span class="text-slate-300">·</span>
              <span>{{ row.paidHours }} jam dibayar</span>
            </template>
            <template v-if="rupiah(row.amount)">
              <span class="text-slate-300">·</span>
              <span class="font-semibold text-slate-700">{{ rupiah(row.amount) }}</span>
            </template>
          </div>
          <p v-if="row.reason" class="mt-0.5 line-clamp-1 text-[12.5px] text-slate-400">{{ row.reason }}</p>

          <!-- Progres persetujuan -->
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
                class="inline-flex items-center gap-1 rounded-full bg-slate-50 px-1.5 py-0.5 text-[12.5px] text-slate-500"
                :title="a.approver?.fullName"
              >
                <UserCircleIcon class="h-4 w-4 flex-shrink-0" :class="nameClass(a.status)" />
                <span class="font-medium leading-none" :class="nameClass(a.status)">{{ a.approver?.fullName || "—" }}</span>
              </span>
            </div>
          </div>
        </div>

        <!-- Kanan: status + lampiran + aksi -->
        <div class="flex flex-shrink-0 flex-col items-end gap-2">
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
          <div
            v-if="(canCancel(row.status) && auth.can(PERM.CANCEL)) || (isDraft(row.status) && auth.can(PERM.SUBMIT))"
            class="flex items-center gap-1.5"
          >
            <button
              v-if="canCancel(row.status) && auth.can(PERM.CANCEL)"
              class="inline-flex items-center gap-1 rounded-lg border border-mahir-border px-2.5 py-1 text-[12px] font-semibold text-slate-600 hover:bg-slate-50"
              title="Batalkan pengajuan"
              @click="emit('cancel', row)"
            >
              <XMarkIcon class="h-3.5 w-3.5" /> Batal
            </button>
            <button
              v-if="isDraft(row.status) && auth.can(PERM.SUBMIT)"
              class="inline-flex items-center gap-1 rounded-lg bg-mahir-primary px-2.5 py-1 text-[12px] font-semibold text-white hover:bg-mahir-primary/90"
              title="Kirim untuk persetujuan"
              @click="emit('submit', row)"
            >
              <PaperAirplaneIcon class="h-3.5 w-3.5" /> Kirim
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
