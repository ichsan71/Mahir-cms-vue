<script setup>
// Kalender pemilih rentang tanggal cuti. Menandai akhir pekan / hari non-kerja
// (menurut pola kerja) & hari libur (tanggal merah) dengan warna merah — gaya
// sama seperti kalender di menu Kehadiran. Klik hari: set tanggal mulai, lalu
// klik lagi untuk tanggal selesai.
import { ref, computed, watch, onMounted } from "vue";
import { ChevronLeftIcon, ChevronRightIcon, CalendarDaysIcon } from "@heroicons/vue/24/outline";

const props = defineProps({
  start: { type: String, default: "" }, // "YYYY-MM-DD"
  end: { type: String, default: "" },
  // Fungsi bantu dari useWorkCalendar (hari kerja / libur / nama libur).
  isWorkingDay: { type: Function, default: () => true },
  isHoliday: { type: Function, default: () => false },
  holidayOn: { type: Function, default: () => null },
  loading: { type: Boolean, default: false },
});

const emit = defineEmits(["update:start", "update:end", "view-change"]);

const WEEKDAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

function ymd(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

// Kursor bulan aktif. Diawali dari tanggal mulai terpilih bila ada, kalau tidak
// bulan berjalan.
function initialCursor() {
  const base = props.start ? new Date(`${props.start}T00:00:00`) : new Date();
  return new Date(base.getFullYear(), base.getMonth(), 1);
}
const cursor = ref(initialCursor());

const monthStart = computed(() => ymd(new Date(cursor.value.getFullYear(), cursor.value.getMonth(), 1)));
const monthEnd = computed(() => ymd(new Date(cursor.value.getFullYear(), cursor.value.getMonth() + 1, 0)));

const monthLabel = computed(() =>
  new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric" }).format(cursor.value),
);

const todayKey = ymd(new Date());

// Grid 6 minggu × 7 hari mulai Senin.
const weeks = computed(() => {
  const year = cursor.value.getFullYear();
  const month = cursor.value.getMonth();
  const first = new Date(year, month, 1);
  const startOffset = (first.getDay() + 6) % 7;
  const gridStart = new Date(year, month, 1 - startOffset);

  const out = [];
  for (let w = 0; w < 6; w += 1) {
    const days = [];
    for (let d = 0; d < 7; d += 1) {
      const cur = new Date(gridStart);
      cur.setDate(gridStart.getDate() + w * 7 + d);
      const key = ymd(cur);
      days.push({
        key,
        day: cur.getDate(),
        inMonth: cur.getMonth() === month,
        isToday: key === todayKey,
      });
    }
    out.push(days);
  }
  return out;
});

function isStart(key) {
  return props.start && key === props.start;
}
function isEnd(key) {
  return props.end && key === props.end;
}
function inRange(key) {
  if (!props.start || !props.end) return false;
  return key > props.start && key < props.end;
}

// Kelas latar sel: endpoint = primary solid; dalam rentang = primary soft
// (non-kerja tetap merah agar jelas tak dihitung); selainnya ikut jenis hari.
function cellClass(cell) {
  if (!cell.inMonth) return "cursor-default border-transparent bg-transparent text-slate-300";
  const nonWorking = !props.isWorkingDay(cell.key);
  if (isStart(cell.key) || isEnd(cell.key)) {
    return "border-mahir-primary bg-mahir-primary text-white";
  }
  if (inRange(cell.key)) {
    return nonWorking
      ? "border-mahir-danger/30 bg-mahir-danger-soft text-mahir-danger ring-1 ring-mahir-primary/40"
      : "border-mahir-primary/30 bg-mahir-primary-soft text-mahir-primary";
  }
  if (nonWorking) {
    return "border-mahir-danger/20 bg-mahir-danger-soft text-mahir-danger hover:brightness-[0.98]";
  }
  return "border-mahir-border bg-white text-slate-700 hover:border-mahir-primary/40";
}

function pick(cell) {
  if (!cell.inMonth) return;
  // Belum ada mulai, atau rentang sudah lengkap → mulai ulang.
  if (!props.start || (props.start && props.end)) {
    emit("update:start", cell.key);
    emit("update:end", "");
    return;
  }
  // Mulai sudah ada, selesai kosong.
  if (cell.key < props.start) {
    emit("update:start", cell.key);
    return;
  }
  emit("update:end", cell.key);
}

function prevMonth() {
  cursor.value = new Date(cursor.value.getFullYear(), cursor.value.getMonth() - 1, 1);
}
function nextMonth() {
  cursor.value = new Date(cursor.value.getFullYear(), cursor.value.getMonth() + 1, 1);
}

// Beri tahu induk rentang bulan yang tampil agar data libur ikut dimuat.
watch(
  [monthStart, monthEnd],
  () => emit("view-change", { start: monthStart.value, end: monthEnd.value }),
  { immediate: false },
);
onMounted(() => emit("view-change", { start: monthStart.value, end: monthEnd.value }));

// Bila tanggal mulai diubah dari luar ke bulan lain, ikut pindah bulan.
watch(
  () => props.start,
  (s) => {
    if (!s) return;
    const d = new Date(`${s}T00:00:00`);
    if (d.getMonth() !== cursor.value.getMonth() || d.getFullYear() !== cursor.value.getFullYear()) {
      cursor.value = new Date(d.getFullYear(), d.getMonth(), 1);
    }
  },
);
</script>

<template>
  <div class="overflow-hidden rounded-xl border border-mahir-border bg-white">
    <!-- Navigasi bulan -->
    <div class="flex items-center justify-between gap-3 border-b border-mahir-border px-4 py-3">
      <div class="flex items-center gap-2">
        <CalendarDaysIcon class="h-5 w-5 text-mahir-primary" />
        <span class="font-semibold capitalize text-slate-900">{{ monthLabel }}</span>
        <span v-if="loading" class="text-[12px] text-slate-400">memuat…</span>
      </div>
      <div class="flex items-center gap-1.5">
        <button
          type="button"
          class="rounded-lg border border-mahir-border px-2 py-1.5 text-slate-600 hover:bg-slate-50"
          @click="prevMonth"
        >
          <ChevronLeftIcon class="h-4 w-4" />
        </button>
        <button
          type="button"
          class="rounded-lg border border-mahir-border px-2 py-1.5 text-slate-600 hover:bg-slate-50"
          @click="nextMonth"
        >
          <ChevronRightIcon class="h-4 w-4" />
        </button>
      </div>
    </div>

    <div class="px-3 pb-3 pt-2">
      <!-- Header hari -->
      <div class="grid grid-cols-7 gap-1 pb-1">
        <div
          v-for="d in WEEKDAYS"
          :key="d"
          class="py-1 text-center text-[11px] font-bold uppercase tracking-wide text-slate-400"
        >
          {{ d }}
        </div>
      </div>

      <!-- Minggu -->
      <div v-for="(week, wi) in weeks" :key="wi" class="grid grid-cols-7 gap-1 pb-1">
        <button
          v-for="cell in week"
          :key="cell.key"
          type="button"
          :disabled="!cell.inMonth"
          class="flex min-h-[40px] flex-col items-center justify-start rounded-lg border px-0.5 py-1 text-center transition"
          :class="cellClass(cell)"
          :title="isHoliday(cell.key) ? (holidayOn(cell.key)?.name || 'Hari libur') : ''"
          @click="pick(cell)"
        >
          <span
            class="flex h-5 w-5 items-center justify-center rounded-full text-[12px] font-semibold"
            :class="cell.isToday && !isStart(cell.key) && !isEnd(cell.key) ? 'ring-1 ring-mahir-primary' : ''"
          >
            {{ cell.day }}
          </span>
          <span
            v-if="cell.inMonth && isHoliday(cell.key)"
            class="mt-0.5 line-clamp-1 w-full px-0.5 text-[8.5px] font-semibold leading-tight"
          >
            {{ holidayOn(cell.key)?.name || "Libur" }}
          </span>
        </button>
      </div>

      <!-- Keterangan warna -->
      <div class="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 px-1 text-[11.5px] text-slate-500">
        <span class="inline-flex items-center gap-1.5">
          <span class="h-3 w-3 rounded border border-mahir-border bg-white"></span> Hari kerja
        </span>
        <span class="inline-flex items-center gap-1.5">
          <span class="h-3 w-3 rounded border border-mahir-danger/20 bg-mahir-danger-soft"></span> Libur / akhir pekan
        </span>
        <span class="inline-flex items-center gap-1.5">
          <span class="h-3 w-3 rounded bg-mahir-primary"></span> Dipilih
        </span>
      </div>
    </div>
  </div>
</template>
