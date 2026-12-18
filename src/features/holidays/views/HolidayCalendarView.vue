<script setup>
// Kalender Tahunan (master hari libur). Menampilkan 12 bulan dalam satu tahun;
// klik tanggal untuk menambah libur, klik libur yang ada untuk mengubah/menghapus.
import { ref, computed } from "vue";
import { useHolidays } from "../composables/useHolidays";
import { useHolidayForm } from "../composables/useHolidayForm";
import { useAuthStore } from "@/features/auth/stores/auth.store";
import { PERM } from "../permissions";
import HolidayMonthMini from "../components/HolidayMonthMini.vue";
import HolidayFormModal from "../components/HolidayFormModal.vue";
import HolidayBulkModal from "../components/HolidayBulkModal.vue";
import HolidayBulkEditModal from "../components/HolidayBulkEditModal.vue";
import { formatDate } from "@/shared/utils/format";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  PlusIcon,
  CalendarDaysIcon,
  PencilSquareIcon,
  MagnifyingGlassIcon,
  Square2StackIcon,
} from "@heroicons/vue/24/outline";

const auth = useAuthStore();
const canCreate = computed(() => auth.can(PERM.CREATE));
const canEdit = computed(() => auth.can(PERM.EDIT));
const canDelete = computed(() => auth.can(PERM.DELETE));
const canCreateBulk = computed(() => auth.can(PERM.CREATE_BULK));
const canUpdateBulk = computed(() => auth.can(PERM.UPDATE_BULK));

const year = ref(new Date().getFullYear());
const { holidayByDate, sortedHolidays, loading, refetch, dateKey } = useHolidays(year);
const {
  createHoliday,
  editHoliday,
  deleteHoliday,
  createHolidayBulk,
  updateHolidayBulk,
  loading: saving,
} = useHolidayForm();

const months = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const todayKey = (() => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
})();

// --- Filter daftar (klien, atas data tahun yang sudah dimuat; grid tetap penuh) ---
const MONTHS = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];
const filterSearch = ref("");
const filterMonth = ref(""); // "" = semua, selain itu "0".."11"
const filterCompany = ref(""); // "" = semua, "national" = tanpa perusahaan, selain itu id

// Pilihan perusahaan diambil dari libur yang ada tahun ini (distinct).
const companyFilterOptions = computed(() => {
  const map = new Map();
  for (const h of sortedHolidays.value) {
    if (h.company?.id != null) map.set(String(h.company.id), h.company.name);
  }
  return [...map.entries()].map(([id, name]) => ({ id, name }));
});

const filteredHolidays = computed(() => {
  const q = filterSearch.value.trim().toLowerCase();
  return sortedHolidays.value.filter((h) => {
    if (q && !(h.name || "").toLowerCase().includes(q)) return false;
    if (filterMonth.value !== "") {
      const m = Number(dateKey(h.date).slice(5, 7)) - 1;
      if (m !== Number(filterMonth.value)) return false;
    }
    if (filterCompany.value === "national") {
      if (h.company?.id != null) return false;
    } else if (filterCompany.value && String(h.company?.id) !== filterCompany.value) {
      return false;
    }
    return true;
  });
});

const hasActiveFilter = computed(
  () => !!filterSearch.value || filterMonth.value !== "" || !!filterCompany.value,
);
function resetFilters() {
  filterSearch.value = "";
  filterMonth.value = "";
  filterCompany.value = "";
}

// --- Modal ---
const modalOpen = ref(false);
const editing = ref(null); // holiday yang diedit (null = tambah)
const presetDate = ref("");

function openCreate(key = "") {
  if (!canCreate.value) return;
  editing.value = null;
  presetDate.value = key;
  modalOpen.value = true;
}

function openEdit(holiday) {
  editing.value = holiday;
  presetDate.value = "";
  modalOpen.value = true;
}

// Klik sel kalender: libur ada → ubah (bila berizin); kosong → tambah.
function onPick({ key, holiday }) {
  if (holiday) {
    if (canEdit.value || canDelete.value) openEdit(holiday);
  } else {
    openCreate(key);
  }
}

async function handleSave({ input, id }) {
  const ok = id ? await editHoliday(id, input) : await createHoliday(input);
  if (ok) {
    modalOpen.value = false;
    // Bila tahun pada tanggal berubah, ikut pindah agar hasilnya terlihat.
    const y = Number(String(input.date).slice(0, 4));
    if (y && y !== year.value) year.value = y;
    await refetch();
  }
}

async function handleDelete(id) {
  const ok = await deleteHoliday(id);
  if (ok) {
    modalOpen.value = false;
    await refetch();
  }
}

// --- Bulk ---
const bulkModalOpen = ref(false);
const bulkEditModalOpen = ref(false);

async function handleBulkSave({ items }) {
  const result = await createHolidayBulk(items);
  if (result) {
    bulkModalOpen.value = false;
    await refetch();
  }
}

async function handleBulkEditSave({ items }) {
  const result = await updateHolidayBulk(items);
  if (result) {
    bulkEditModalOpen.value = false;
    await refetch();
  }
}

function prevYear() {
  year.value -= 1;
}
function nextYear() {
  year.value += 1;
}
function thisYear() {
  year.value = new Date().getFullYear();
}
</script>

<template>
  <!-- Header -->
  <div class="mb-6 flex flex-wrap items-start justify-between gap-3">
    <div>
      <h1 class="text-2xl font-bold text-slate-900">Kalender Tahunan</h1>
      <p class="text-sm text-mahir-muted">Kelola hari libur / tanggal merah yang dipakai di seluruh sistem</p>
    </div>
    <div class="flex flex-wrap items-center gap-2">
      <button
        v-if="canUpdateBulk"
        type="button"
        class="inline-flex items-center gap-1.5 rounded-lg border border-mahir-border bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        @click="bulkEditModalOpen = true"
      >
        <PencilSquareIcon class="h-4 w-4" /> Ubah Massal
      </button>
      <button
        v-if="canCreateBulk"
        type="button"
        class="inline-flex items-center gap-1.5 rounded-lg border border-mahir-border bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        @click="bulkModalOpen = true"
      >
        <Square2StackIcon class="h-4 w-4" /> Tambah Massal
      </button>
      <button
        v-if="canCreate"
        type="button"
        class="inline-flex items-center gap-1.5 rounded-lg bg-mahir-primary px-4 py-2 text-sm font-semibold text-white hover:brightness-110"
        @click="openCreate()"
      >
        <PlusIcon class="h-4 w-4" /> Tambah Hari Libur
      </button>
    </div>
  </div>

  <!-- Navigasi tahun -->
  <div class="mb-5 flex items-center justify-between gap-3 rounded-xl border border-mahir-border bg-white px-4 py-3">
    <div class="flex items-center gap-2">
      <CalendarDaysIcon class="h-5 w-5 text-mahir-primary" />
      <span class="text-lg font-bold text-slate-900">{{ year }}</span>
      <span v-if="loading" class="text-[12px] text-slate-400">memuat…</span>
      <span v-else class="text-[12px] text-slate-400">{{ sortedHolidays.length }} hari libur</span>
    </div>
    <div class="flex items-center gap-1.5">
      <button
        type="button"
        class="rounded-lg border border-mahir-border px-2.5 py-1.5 text-slate-600 hover:bg-slate-50"
        @click="prevYear"
      >
        <ChevronLeftIcon class="h-4 w-4" />
      </button>
      <button
        type="button"
        class="rounded-lg border border-mahir-border px-3 py-1.5 text-[13px] font-medium text-slate-600 hover:bg-slate-50"
        @click="thisYear"
      >
        Tahun Ini
      </button>
      <button
        type="button"
        class="rounded-lg border border-mahir-border px-2.5 py-1.5 text-slate-600 hover:bg-slate-50"
        @click="nextYear"
      >
        <ChevronRightIcon class="h-4 w-4" />
      </button>
    </div>
  </div>

  <!-- Grid 12 bulan -->
  <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
    <HolidayMonthMini
      v-for="m in months"
      :key="m"
      :year="year"
      :month="m"
      :holiday-by-date="holidayByDate"
      :today-key="todayKey"
      @pick="onPick"
    />
  </div>

  <!-- Daftar hari libur tahun ini -->
  <div class="mt-6 overflow-hidden rounded-2xl border border-mahir-border bg-white">
    <div class="border-b border-mahir-border p-5">
      <div class="mb-3 flex items-center justify-between gap-3">
        <h2 class="font-semibold text-slate-900">
          Daftar Hari Libur {{ year }}
          <span class="ml-1 text-[13px] font-normal text-slate-400">
            {{ filteredHolidays.length }}<template v-if="filteredHolidays.length !== sortedHolidays.length"> / {{ sortedHolidays.length }}</template>
          </span>
        </h2>
        <button
          v-if="hasActiveFilter"
          type="button"
          class="text-[13px] font-medium text-mahir-primary hover:underline"
          @click="resetFilters"
        >
          Reset filter
        </button>
      </div>

      <!-- Filter (klien) -->
      <div class="flex flex-wrap items-center gap-2">
        <div class="relative">
          <MagnifyingGlassIcon class="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            v-model="filterSearch"
            type="text"
            placeholder="Cari nama libur…"
            class="w-[200px] rounded-lg border border-mahir-border py-2 pl-9 pr-3 text-sm focus:border-mahir-primary focus:outline-none focus:ring-1 focus:ring-mahir-primary"
          />
        </div>
        <select
          v-model="filterMonth"
          class="rounded-lg border border-mahir-border px-3 py-2 text-sm text-slate-700 focus:border-mahir-primary focus:outline-none focus:ring-1 focus:ring-mahir-primary"
        >
          <option value="">Semua bulan</option>
          <option v-for="(m, i) in MONTHS" :key="i" :value="String(i)">{{ m }}</option>
        </select>
        <select
          v-model="filterCompany"
          class="rounded-lg border border-mahir-border px-3 py-2 text-sm text-slate-700 focus:border-mahir-primary focus:outline-none focus:ring-1 focus:ring-mahir-primary"
        >
          <option value="">Semua perusahaan</option>
          <option value="national">Libur nasional (tanpa perusahaan)</option>
          <option v-for="c in companyFilterOptions" :key="c.id" :value="c.id">{{ c.name }}</option>
        </select>
      </div>
    </div>

    <div v-if="!sortedHolidays.length" class="px-5 py-10 text-center text-sm text-slate-400">
      Belum ada hari libur pada tahun {{ year }}.
    </div>
    <div v-else-if="!filteredHolidays.length" class="px-5 py-10 text-center text-sm text-slate-400">
      Tidak ada hari libur yang cocok dengan filter.
    </div>

    <ul v-else class="divide-y divide-mahir-border">
      <li
        v-for="h in filteredHolidays"
        :key="h.id"
        class="flex items-center justify-between gap-3 px-5 py-3 hover:bg-slate-50/60"
      >
        <div class="flex items-center gap-3">
          <div class="flex h-10 w-10 flex-col items-center justify-center rounded-lg bg-mahir-danger-soft text-mahir-danger">
            <span class="text-[15px] font-bold leading-none">{{ new Date(dateKey(h.date) + "T00:00:00").getDate() }}</span>
          </div>
          <div>
            <div class="text-[14px] font-semibold text-slate-800">{{ h.name }}</div>
            <div class="text-[12px] text-slate-500">
              {{ formatDate(h.date) }}
              <span v-if="h.company" class="text-slate-400">· {{ h.company.name }}</span>
            </div>
          </div>
        </div>
        <button
          v-if="canEdit || canDelete"
          type="button"
          class="inline-flex items-center gap-1 rounded-lg border border-mahir-border px-2.5 py-1.5 text-[13px] font-medium text-slate-600 hover:border-mahir-primary/40 hover:text-mahir-primary"
          @click="openEdit(h)"
        >
          <PencilSquareIcon class="h-4 w-4" /> Ubah
        </button>
      </li>
    </ul>
  </div>

  <!-- Modal tambah/ubah -->
  <HolidayFormModal
    v-model:open="modalOpen"
    :saving="saving"
    :holiday="editing"
    :preset-date="presetDate"
    :can-delete="canDelete"
    @save="handleSave"
    @delete="handleDelete"
  />

  <!-- Modal tambah massal -->
  <HolidayBulkModal
    v-model:open="bulkModalOpen"
    :saving="saving"
    :holiday-by-date="holidayByDate"
    @save="handleBulkSave"
  />

  <!-- Modal ubah massal (libur tahun aktif) -->
  <HolidayBulkEditModal
    v-model:open="bulkEditModalOpen"
    :saving="saving"
    :year="year"
    :holidays="sortedHolidays"
    @save="handleBulkEditSave"
  />
</template>
