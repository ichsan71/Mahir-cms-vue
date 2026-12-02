<script setup>
// Section "Hak Akses" pada halaman Ubah Massal. Setel group (role) BANYAK
// karyawan sekaligus via setUserGroupsBulk — `access` dikirim sebagai daftar
// NAMA group (bukan id). Dua mode:
//   • "append"  — TAMBAH group terpilih ke group yang sudah dimiliki tiap user.
//   • "replace" — GANTI: group final = group terpilih saja (group di luar
//     katalog tetap dipertahankan agar tidak terhapus).
// Karyawan terpilih (berikut userId & group saat ini) diterima lewat prop
// `picked` dari halaman induk.
import { computed, reactive, ref, watch } from "vue";
import { useQuery } from "@vue/apollo-composable";
import {
  MagnifyingGlassIcon,
  ShieldCheckIcon,
  ArrowPathIcon,
  ExclamationTriangleIcon,
} from "@heroicons/vue/24/outline";
import { LIST_GROUP } from "../../graphql/access.queries";
import { useBulkSetUserGroups } from "../../composables/useBulkSetUserGroups";

const props = defineProps({
  // Karyawan terpilih: [{ id, name, userId, groups:[{id,name}], isActive }].
  picked: { type: Array, default: () => [] },
});
const emit = defineEmits(["applied"]);

const { setGroupsBulk, submitting } = useBulkSetUserGroups();

// ── Katalog group (role) ────────────────────────────────────────────────────
const { result, loading } = useQuery(
  LIST_GROUP,
  () => ({ params: { page: 1, pageSize: 100, search: null } }),
  { fetchPolicy: "cache-and-network" },
);
const groups = computed(() => result.value?.listGroup?.data?.results ?? []);
const catalogNames = computed(() => new Set(groups.value.map((g) => g.name)));

const search = ref("");
const filteredGroups = computed(() => {
  const q = search.value.trim().toLowerCase();
  if (!q) return groups.value;
  return groups.value.filter(
    (g) =>
      g.name?.toLowerCase().includes(q) ||
      (g.permissions ?? []).some((p) => p.name?.toLowerCase().includes(q)),
  );
});

// ── Pilihan group (centang) ─────────────────────────────────────────────────
const checkedMap = reactive({});
function isChecked(id) {
  return !!checkedMap[id];
}
function toggle(id) {
  checkedMap[id] = !checkedMap[id];
}
const selectedNames = computed(() =>
  groups.value.filter((g) => checkedMap[g.id]).map((g) => g.name),
);
const selectedCount = computed(() => selectedNames.value.length);

// ── Mode tambah/ganti ───────────────────────────────────────────────────────
const mode = ref("append"); // "append" | "replace"

// ── Target & ringkasan ──────────────────────────────────────────────────────
// Hanya karyawan yang punya akun user yang bisa diset group-nya.
const targets = computed(() => props.picked.filter((p) => p.userId));
const skippedNoAccount = computed(() => props.picked.length - targets.value.length);

// Rincian hak akses yang DIMILIKI tiap karyawan terpilih saat ini — supaya admin
// tahu kondisi awal sebelum menambah/mengganti (terutama penting di mode Ganti).
const currentAccessRows = computed(() =>
  targets.value.map((p) => ({
    id: p.id,
    name: p.name,
    groups: (p.groups ?? []).map((g) => g.name),
  })),
);

// Berapa karyawan terpilih yang sudah memiliki satu hak akses tertentu (by name).
function coverageFor(name) {
  let c = 0;
  for (const p of targets.value) {
    if ((p.groups ?? []).some((g) => g.name === name)) c += 1;
  }
  return c;
}

// Susun `items` sesuai mode. `access` = daftar nama group final per user.
const items = computed(() => {
  const sel = selectedNames.value;
  const cat = catalogNames.value;
  return targets.value.map((p) => {
    const current = (p.groups ?? []).map((g) => g.name);
    let access;
    if (mode.value === "append") {
      access = [...new Set([...current, ...sel])];
    } else {
      // replace: terpilih + group di luar katalog (dipertahankan).
      const unmanaged = current.filter((n) => !cat.has(n));
      access = [...new Set([...sel, ...unmanaged])];
    }
    return { userId: p.userId, access };
  });
});

const notifyEmail = ref("");

const canApply = computed(
  () => !submitting.value && targets.value.length > 0 && selectedCount.value > 0,
);

watch(
  () => props.picked.map((p) => p.id).join(","),
  () => {
    // Saat daftar karyawan berganti, biarkan pilihan group tetap (dipakai lagi).
  },
);

async function onApply() {
  if (!canApply.value) return;
  const result = await setGroupsBulk({ items: items.value, notifyEmail: notifyEmail.value });
  if (result) {
    for (const k of Object.keys(checkedMap)) delete checkedMap[k];
    emit("applied", result);
  }
}

const fieldCls =
  "w-full rounded-lg border border-mahir-border px-3 py-2 text-sm focus:border-mahir-primary focus:outline-none focus:ring-1 focus:ring-mahir-primary";
const labelCls = "mb-1 block text-sm font-medium text-slate-700";
</script>

<template>
  <div class="space-y-5">
    <!-- Hak akses yang dimiliki karyawan terpilih saat ini -->
    <div v-if="targets.length">
      <label :class="labelCls" class="mb-0">Hak akses saat ini</label>
      <p class="mb-2 text-[11.5px] text-slate-400">Kondisi hak akses tiap karyawan terpilih sebelum perubahan.</p>
      <div class="max-h-52 divide-y divide-mahir-border overflow-y-auto rounded-xl border border-mahir-border">
        <div v-for="row in currentAccessRows" :key="row.id" class="flex items-start gap-3 px-3 py-2">
          <span class="w-40 flex-none truncate text-[13px] font-medium text-slate-700" :title="row.name">{{ row.name }}</span>
          <div class="flex flex-wrap gap-1">
            <span v-if="!row.groups.length" class="text-[12px] italic text-slate-400">— belum ada —</span>
            <span
              v-for="g in row.groups"
              :key="g"
              class="rounded bg-slate-100 px-1.5 py-0.5 text-[11.5px] text-slate-600"
            >{{ g }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Mode tambah/ganti -->
    <div>
      <label :class="labelCls">Cara menerapkan</label>
      <div class="inline-flex rounded-lg border border-mahir-border bg-slate-50 p-1 text-sm">
        <button
          type="button"
          class="rounded-md px-3 py-1.5 font-medium transition"
          :class="mode === 'append' ? 'bg-mahir-primary text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'"
          @click="mode = 'append'"
        >
          Tambahkan hak akses
        </button>
        <button
          type="button"
          class="rounded-md px-3 py-1.5 font-medium transition"
          :class="mode === 'replace' ? 'bg-mahir-primary text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'"
          @click="mode = 'replace'"
        >
          Ganti hak akses
        </button>
      </div>
      <p class="mt-1.5 text-[12px] text-slate-500">
        <template v-if="mode === 'append'">
          Hak akses terpilih <b class="font-semibold text-slate-600">ditambahkan</b> ke hak akses yang sudah dimiliki tiap karyawan.
        </template>
        <template v-else>
          Hak akses terpilih <b class="font-semibold text-slate-600">menggantikan</b> seluruh hak akses karyawan
          (hak akses di luar daftar ini tetap dipertahankan).
        </template>
      </p>
    </div>

    <!-- Peringatan mode ganti -->
    <div
      v-if="mode === 'replace'"
      class="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[12.5px] text-amber-800"
    >
      <ExclamationTriangleIcon class="mt-0.5 h-4 w-4 flex-none" />
      <span>Mode <b>Ganti</b> akan menghapus hak akses lama (yang ada di daftar ini) yang tidak kamu centang. Pastikan pilihanmu benar.</span>
    </div>

    <!-- Katalog hak akses -->
    <div>
      <div class="mb-2 flex items-center justify-between gap-3">
        <label :class="labelCls" class="mb-0">Pilih hak akses <span class="text-rose-500">*</span></label>
        <div class="relative">
          <MagnifyingGlassIcon class="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input v-model="search" type="text" placeholder="Cari hak akses…" class="w-48 rounded-lg border border-mahir-border py-1.5 pl-8 pr-3 text-sm focus:border-mahir-primary focus:outline-none focus:ring-1 focus:ring-mahir-primary" />
        </div>
      </div>

      <div v-if="loading && !groups.length" class="flex items-center justify-center gap-2 py-10 text-sm text-slate-400">
        <ArrowPathIcon class="h-4 w-4 animate-spin" /> Memuat daftar hak akses…
      </div>
      <div v-else-if="!filteredGroups.length" class="py-10 text-center text-sm text-slate-400">
        {{ search ? "Tidak ada hak akses yang cocok." : "Belum ada data hak akses." }}
      </div>
      <div v-else class="grid grid-cols-1 gap-2 md:grid-cols-2">
        <label
          v-for="g in filteredGroups"
          :key="g.id"
          class="flex cursor-pointer gap-3 rounded-xl border p-3 transition hover:bg-slate-50"
          :class="isChecked(g.id) ? 'border-mahir-primary/50 bg-mahir-primary-soft/40' : 'border-mahir-border'"
        >
          <input
            type="checkbox"
            :checked="isChecked(g.id)"
            class="mt-0.5 h-4 w-4 rounded border-slate-300 text-mahir-primary focus:ring-mahir-primary"
            @change="toggle(g.id)"
          />
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-2">
              <span class="text-[13.5px] font-semibold text-slate-800">{{ g.name }}</span>
              <span class="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
                {{ (g.permissions ?? []).length }} izin
              </span>
              <span
                v-if="targets.length"
                class="rounded-full px-2 py-0.5 text-[11px] font-medium"
                :class="coverageFor(g.name) === targets.length
                  ? 'bg-emerald-50 text-emerald-600'
                  : coverageFor(g.name) > 0
                    ? 'bg-mahir-primary-soft/60 text-mahir-primary'
                    : 'bg-slate-50 text-slate-400'"
                :title="`${coverageFor(g.name)} dari ${targets.length} karyawan terpilih sudah punya hak akses ini`"
              >
                {{ coverageFor(g.name) }}/{{ targets.length }} punya
              </span>
            </div>
          </div>
        </label>
      </div>
    </div>

    <!-- Info karyawan tanpa akun -->
    <div
      v-if="skippedNoAccount > 0"
      class="flex items-start gap-2 rounded-xl border border-mahir-border bg-slate-50 px-3.5 py-2.5 text-[12.5px] text-slate-600"
    >
      <ShieldCheckIcon class="mt-0.5 h-4 w-4 flex-none text-slate-400" />
      <span>{{ skippedNoAccount }} karyawan terpilih belum punya akun user — akan dilewati.</span>
    </div>

    <!-- Notifikasi + aksi -->
    <div class="border-t border-mahir-border pt-4">
      <label :class="labelCls">
        Kirim notifikasi ke email <span class="text-slate-400">(opsional)</span>
      </label>
      <input v-model="notifyEmail" type="email" placeholder="nama@perusahaan.com" :class="fieldCls" />
    </div>

    <div class="flex items-center justify-between gap-3">
      <p v-if="!picked.length" class="text-[12.5px] text-slate-500">Pilih karyawan dulu di atas.</p>
      <p v-else-if="!targets.length" class="text-[12.5px] text-slate-500">Tidak ada karyawan dengan akun user.</p>
      <p v-else-if="!selectedCount" class="text-[12.5px] text-slate-500">Centang minimal satu hak akses.</p>
      <span v-else class="text-[12.5px] text-slate-400">{{ selectedCount }} hak akses → {{ targets.length }} karyawan</span>
      <button
        type="button"
        :disabled="!canApply"
        class="inline-flex flex-none items-center gap-1.5 rounded-lg bg-mahir-primary px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-mahir-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
        @click="onApply"
      >
        <ArrowPathIcon v-if="submitting" class="h-4 w-4 animate-spin" />
        {{ submitting ? "Menyimpan…" : (targets.length ? `Terapkan ke ${targets.length} karyawan` : "Terapkan") }}
      </button>
    </div>
  </div>
</template>
