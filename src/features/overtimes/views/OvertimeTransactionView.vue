<script setup>
// Halaman transaksi "Lembur" — satu menu ber-tab. Tab aktif disinkron ke query
// `?tab`. Pengajuan = listOvertime (submission milik sendiri); Persetujuan =
// listOvertimeApproval (inbox approver).
import { computed, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useAuthStore } from "@/features/auth/stores/auth.store";
import OvertimesView from "./OvertimesView.vue";
import OvertimeApprovalsView from "@/features/overtimeApprovals/views/OvertimeApprovalsView.vue";

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();

const tabs = computed(() =>
  [
    { key: "pengajuan", label: "Pengajuan", permission: "listOvertime" },
    { key: "persetujuan", label: "Persetujuan", permission: "listOvertimeApproval" },
  ].filter((t) => auth.can(t.permission)),
);

const activeTab = computed(() => {
  const q = route.query.tab;
  const valid = tabs.value.some((t) => t.key === q);
  return valid ? q : tabs.value[0]?.key;
});

function setTab(key) {
  if (key === activeTab.value) return;
  router.replace({ query: { ...route.query, tab: key } });
}

watch(
  activeTab,
  (key) => {
    if (key && route.query.tab !== key) {
      router.replace({ query: { ...route.query, tab: key } });
    }
  },
  { immediate: true },
);
</script>

<template>
  <!-- Header -->
  <div class="mb-5">
    <h1 class="text-2xl font-bold text-slate-900">Lembur</h1>
    <p class="text-sm text-mahir-muted">Pengajuan dan persetujuan lembur karyawan</p>
  </div>

  <!-- Tab bar (hanya bila lebih dari satu tab tersedia) -->
  <div v-if="tabs.length > 1" class="mb-5 flex flex-wrap gap-1 border-b border-mahir-border">
    <button
      v-for="t in tabs"
      :key="t.key"
      class="relative -mb-px px-4 py-2.5 text-sm font-semibold transition-colors"
      :class="
        activeTab === t.key
          ? 'border-b-2 border-mahir-primary text-mahir-primary'
          : 'border-b-2 border-transparent text-slate-500 hover:text-slate-800'
      "
      @click="setTab(t.key)"
    >
      {{ t.label }}
    </button>
  </div>

  <!-- Konten tab aktif -->
  <OvertimesView v-if="activeTab === 'pengajuan'" />
  <OvertimeApprovalsView v-else-if="activeTab === 'persetujuan'" />
</template>
