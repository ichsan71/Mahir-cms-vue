<script setup>
// Port dari resources/views/pages/auth/login.blade.php + layouts/auth.blade.php
// Desain "Kartu Berpita Navy" (opsi B) — kartu floating terpusat, fitur di sampingnya
import { ref } from "vue";
import { useAuth } from "../composables/useAuth";
import logoUrl from "@/assets/mahir-logo 1-2.png";
import {
  UsersIcon,
  CalendarDaysIcon,
  BanknotesIcon,
  DocumentTextIcon,
  EyeIcon,
  EyeSlashIcon,
  ArrowRightEndOnRectangleIcon,
  ArrowPathIcon,
} from "@heroicons/vue/24/outline";

const { login, loading } = useAuth();

const username = ref("");
const password = ref("");
const showPwd = ref(false);

function submit() {
  login({ username: username.value, password: password.value });
}

const features = [
  { icon: UsersIcon, color: "#4D7BFF", title: "Manajemen Karyawan", sub: "Data terpusat & terstruktur", isDev: false },
  { icon: CalendarDaysIcon, color: "#1B9C67", title: "Monitoring Kehadiran", sub: "Realtime & akurat", isDev: false },
  { icon: DocumentTextIcon, color: "#2884E8", title: "Cuti & Izin Digital", sub: "Approval workflow cepat", isDev: false },
  { icon: BanknotesIcon, color: "#D98E18", title: "Penggajian Otomatis", sub: "Slip gaji digital", isDev: false },
];
</script>

<template>
  <div class="flex min-h-screen items-center justify-center bg-mahir-bg p-6">
    <div class="flex w-full max-w-[880px] flex-col items-center gap-10 lg:flex-row-reverse lg:items-center lg:justify-center lg:gap-14">
      <!-- ── Kartu Berpita Navy (floating) ── -->
      <div class="w-full max-w-[420px] flex-shrink-0">
        <div class="overflow-hidden rounded-2xl border border-mahir-border bg-white shadow-sm">
          <!-- Pita header navy -->
          <div class="bg-mahir-primary px-7 pb-6 pt-7">
            <div class="mb-4 flex h-[46px] w-[46px] items-center justify-center overflow-hidden rounded-[13px] bg-white">
              <img :src="logoUrl" alt="MAHIR" class="h-full w-full object-contain p-1" />
            </div>
            <h2 class="font-display text-[20px] font-extrabold text-white">Masuk ke MAHIR</h2>
            <p class="mt-1 text-[12px] text-white/65">Mazta Advance Human Information Resource</p>
          </div>

          <!-- Isi form -->
          <div class="px-7 pb-7 pt-6">
            <form @submit.prevent="submit">
              <!-- Username -->
              <div class="ub-field mb-6">
                <input
                  id="login-username"
                  v-model="username"
                  type="text"
                  required
                  autofocus
                  placeholder=" "
                  class="ub-input"
                />
                <label for="login-username" class="ub-label">Username</label>
                <span class="ub-bar"></span>
              </div>

              <!-- Password -->
              <div class="ub-field mb-2">
                <input
                  id="login-password"
                  v-model="password"
                  :type="showPwd ? 'text' : 'password'"
                  required
                  placeholder=" "
                  class="ub-input pr-8"
                />
                <label for="login-password" class="ub-label">Password</label>
                <button
                  type="button"
                  class="ub-toggle"
                  aria-label="Tampilkan password"
                  @click="showPwd = !showPwd"
                >
                  <component :is="showPwd ? EyeSlashIcon : EyeIcon" class="h-4 w-4" />
                </button>
                <span class="ub-bar"></span>
              </div>

              <div class="mb-5 text-right">
                <router-link to="/lupa-password" class="text-xs font-semibold text-mahir-primary hover:underline">
                  Lupa password?
                </router-link>
              </div>

              <button
                type="submit"
                :disabled="loading"
                class="flex w-full items-center justify-center gap-2 rounded-lg bg-mahir-primary py-2.5 text-sm font-semibold text-white transition hover:bg-mahir-primary/90 disabled:opacity-60"
              >
                <ArrowRightEndOnRectangleIcon v-if="!loading" class="h-4 w-4" />
                <ArrowPathIcon v-else class="h-4 w-4 animate-spin" />
                {{ loading ? "Memproses…" : "Masuk" }}
              </button>
            </form>
          </div>
        </div>

        <!-- Bantuan -->
        <p class="mt-5 text-center text-xs text-slate-400">
          Butuh bantuan?
          <a href="mailto:support@maztagroup.com" class="font-semibold text-mahir-primary">Hubungi IT Support</a>
        </p>
      </div>

      <!-- ── Fitur di samping ── -->
      <div class="w-full max-w-[340px]">
        <h3 class="font-display text-[17px] font-extrabold leading-snug text-slate-800">
          Satu platform untuk<br />seluruh sumber daya manusia
        </h3>
        <p class="mt-2 text-[13px] leading-relaxed text-mahir-muted">
          Kelola SDM Mazta Group secara efisien, transparan, dan andal.
        </p>

        <div class="mt-6 flex flex-col gap-4">
          <div
            v-for="f in features"
            :key="f.title"
            class="flex items-start gap-3"
            :class="{ 'opacity-60': f.isDev }"
          >
            <div class="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-[11px] border border-mahir-border bg-white shadow-sm">
              <component :is="f.icon" class="h-[18px] w-[18px]" :style="{ color: f.color }" />
            </div>
            <div class="flex-1">
              <div class="flex items-center gap-2">
                <span class="text-[13px] font-semibold text-slate-800">{{ f.title }}</span>
                <span
                  v-if="f.isDev"
                  class="rounded bg-mahir-warning px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wider text-white"
                >
                  Soon
                </span>
              </div>
              <div class="text-[12px] text-mahir-muted">{{ f.sub }}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* ── Input gaya "Underline Grow" (floating label) ── */
.ub-field {
  position: relative;
  padding-top: 0.3rem;
}

.ub-input {
  display: block;
  width: 100%;
  padding: 0.55rem 0 0.5rem;
  border: 0;
  border-bottom: 1.5px solid #cbd5e1;
  background: transparent;
  font-size: 14px;
  color: #0f172a;
  outline: none;
}

.ub-label {
  position: absolute;
  left: 0;
  top: 1.15rem;
  font-size: 14px;
  color: #64748b;
  pointer-events: none;
  transition: top 0.18s ease, font-size 0.18s ease, color 0.18s ease;
}

.ub-input:focus ~ .ub-label,
.ub-input:not(:placeholder-shown) ~ .ub-label {
  top: -0.35rem;
  font-size: 11.5px;
  font-weight: 600;
  letter-spacing: 0.3px;
  color: #0b3660;
}

.ub-bar {
  position: absolute;
  left: 0;
  bottom: 0;
  height: 2px;
  width: 100%;
  background: #0b3660;
  transform: scaleX(0);
  transform-origin: left;
  transition: transform 0.28s cubic-bezier(0.3, 0.8, 0.3, 1);
}

.ub-input:focus ~ .ub-bar {
  transform: scaleX(1);
}

.ub-toggle {
  position: absolute;
  right: 0;
  bottom: 0.45rem;
  padding: 0;
  border: 0;
  background: none;
  color: #64748b;
  cursor: pointer;
}

@media (prefers-reduced-motion: reduce) {
  .ub-label,
  .ub-bar {
    transition: none;
  }
}
</style>
