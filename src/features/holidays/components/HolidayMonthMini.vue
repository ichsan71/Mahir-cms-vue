<script setup>
// Kalender mini satu bulan untuk tampilan tahunan. Hari libur ditandai merah
// (klik → ubah); hari biasa bisa diklik untuk menambah libur.
import { computed } from "vue";

const props = defineProps({
  year: { type: Number, required: true },
  month: { type: Number, required: true }, // 0-11
  holidayByDate: { type: Object, default: () => new Map() }, // Map<"YYYY-MM-DD", holiday>
  todayKey: { type: String, default: "" },
});

const emit = defineEmits(["pick"]);

const WEEKDAYS = ["S", "S", "R", "K", "J", "S", "M"]; // Sen..Min

function ymd(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const monthLabel = computed(() =>
  new Intl.DateTimeFormat("id-ID", { month: "long" }).format(new Date(props.year, props.month, 1)),
);

// Grid 6 minggu × 7 hari, mulai Senin.
const weeks = computed(() => {
  const first = new Date(props.year, props.month, 1);
  const startOffset = (first.getDay() + 6) % 7;
  const gridStart = new Date(props.year, props.month, 1 - startOffset);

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
        inMonth: cur.getMonth() === props.month,
        isToday: key === props.todayKey,
        isSunday: cur.getDay() === 0,
        holiday: props.holidayByDate.get(key) || null,
      });
    }
    out.push(days);
  }
  return out;
});

function pick(cell) {
  if (!cell.inMonth) return;
  emit("pick", { key: cell.key, holiday: cell.holiday });
}
</script>

<template>
  <div class="rounded-xl border border-mahir-border bg-white p-3">
    <div class="mb-1.5 text-center text-[13px] font-semibold capitalize text-slate-800">
      {{ monthLabel }}
    </div>

    <!-- Header hari -->
    <div class="grid grid-cols-7 gap-0.5">
      <div
        v-for="(d, i) in WEEKDAYS"
        :key="i"
        class="py-0.5 text-center text-[10px] font-bold uppercase"
        :class="i === 6 ? 'text-mahir-danger/70' : 'text-slate-400'"
      >
        {{ d }}
      </div>
    </div>

    <!-- Minggu -->
    <div v-for="(week, wi) in weeks" :key="wi" class="grid grid-cols-7 gap-0.5">
      <button
        v-for="cell in week"
        :key="cell.key"
        type="button"
        :disabled="!cell.inMonth"
        class="flex aspect-square items-center justify-center rounded text-[11px] font-medium transition"
        :class="[
          !cell.inMonth
            ? 'cursor-default text-transparent'
            : cell.holiday
              ? 'bg-mahir-danger text-white hover:brightness-110'
              : cell.isSunday
                ? 'text-mahir-danger hover:bg-slate-100'
                : 'text-slate-700 hover:bg-slate-100',
          cell.isToday && cell.inMonth && !cell.holiday ? 'ring-1 ring-mahir-primary' : '',
        ]"
        :title="cell.holiday ? cell.holiday.name : ''"
        @click="pick(cell)"
      >
        {{ cell.inMonth ? cell.day : "" }}
      </button>
    </div>
  </div>
</template>
