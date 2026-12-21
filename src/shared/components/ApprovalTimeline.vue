<script setup>
// Timeline vertikal alur persetujuan berantai (cuti, izin di jam kerja, lembur).
// `steps` = daftar baris approval milik pengajuan yang sama
// ({ id, order, status, actedAt, remark, approver { id, fullName, level { name } } }).
// `currentId` = id baris approval yang sedang ditampilkan di kartu (di-highlight).
// Status mengikuti enum *ApprovalStatusChoices: WAITING (belum giliran),
// PENDING (giliran), APPROVED, REJECTED.
import { computed } from "vue";
import { formatDate, formatTime } from "@/shared/utils/format";
import { useAuthStore } from "@/features/auth/stores/auth.store";

const props = defineProps({
  steps: { type: Array, default: () => [] },
  currentId: { type: [Number, String], default: null },
});

const auth = useAuthStore();

const sorted = computed(() =>
  [...(props.steps ?? [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
);
const approvedCount = computed(() => sorted.value.filter((a) => isApproved(a.status)).length);

function key(s) {
  return String(s ?? "").toLowerCase();
}
function isApproved(s) {
  const k = key(s);
  return k.includes("approve") || k.includes("setuju");
}
function isRejected(s) {
  const k = key(s);
  return k.includes("reject") || k.includes("tolak");
}
function isTurn(s) {
  return key(s).includes("pend");
}
function isWaiting(s) {
  return !isApproved(s) && !isRejected(s) && !isTurn(s);
}
function isMe(a) {
  const me = auth.employee?.id;
  return me != null && String(a?.approver?.id) === String(me);
}
function isCurrent(a) {
  return props.currentId != null && String(a.id) === String(props.currentId);
}

// "20 Des 2026, 09:14" dari actedAt (kosong → "").
function actedLabel(v) {
  if (!v) return "";
  const t = formatTime(v);
  return `${formatDate(v)}${t !== "—" ? `, ${t}` : ""}`;
}
function stepText(a) {
  const when = actedLabel(a.actedAt);
  if (isApproved(a.status)) return when ? `Disetujui · ${when}` : "Disetujui";
  if (isRejected(a.status)) return when ? `Ditolak · ${when}` : "Ditolak";
  if (isTurn(a.status)) return isMe(a) ? "Menunggu keputusan Anda" : "Menunggu keputusan";
  return "Belum giliran";
}
// Kuning digelapkan (amber-700) agar teks kecil tetap kontras di latar putih.
function textClass(s) {
  if (isApproved(s)) return "text-mahir-success";
  if (isRejected(s)) return "text-mahir-danger";
  if (isTurn(s)) return "text-amber-700";
  return "text-slate-500";
}
// Titik: hijau/merah penuh, kuning berongga (giliran), abu (belum giliran).
function dotClass(s) {
  if (isApproved(s)) return "bg-mahir-success";
  if (isRejected(s)) return "bg-mahir-danger";
  if (isTurn(s)) return "border-2 border-mahir-warning bg-white";
  return "bg-slate-300";
}
function nameClass(a) {
  if (isCurrent(a)) return "font-semibold text-mahir-primary";
  if (isWaiting(a.status)) return "font-medium text-slate-600";
  return "font-semibold text-slate-800";
}
</script>

<template>
  <div v-if="sorted.length">
    <div class="mb-2 text-[11px] font-semibold uppercase tracking-wider text-mahir-muted">
      Alur persetujuan · {{ approvedCount }}/{{ sorted.length }}
    </div>
    <div v-for="(a, i) in sorted" :key="a.id" class="flex gap-2.5">
      <!-- Titik + garis penghubung -->
      <div class="flex flex-col items-center">
        <span class="mt-1 h-2.5 w-2.5 flex-shrink-0 rounded-full" :class="dotClass(a.status)"></span>
        <span
          v-if="i < sorted.length - 1"
          class="w-0.5 flex-1"
          :class="isApproved(a.status) ? 'bg-mahir-success' : 'bg-mahir-border'"
        ></span>
      </div>
      <div class="min-w-0 flex-1" :class="i < sorted.length - 1 ? 'pb-2.5' : ''">
        <div class="flex flex-wrap items-center gap-x-1.5 text-[13px] leading-snug">
          <span :class="nameClass(a)">{{ a.approver?.fullName || "—" }}</span>
          <span
            v-if="isMe(a)"
            class="rounded bg-mahir-primary-soft px-1.5 text-[11px] font-semibold text-mahir-primary"
            >Anda</span
          >
          <span v-if="a.approver?.level?.name" class="text-[11.5px] text-slate-400">
            · {{ a.approver.level.name }}
          </span>
        </div>
        <div class="text-[12px]" :class="textClass(a.status)">{{ stepText(a) }}</div>
        <p v-if="a.remark" class="mt-0.5 line-clamp-2 text-[12px] italic text-slate-500">“{{ a.remark }}”</p>
      </div>
    </div>
  </div>
</template>
