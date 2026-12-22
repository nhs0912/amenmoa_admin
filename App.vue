<script setup lang="ts">
import { computed, ref, onMounted } from "vue";
import { createClient } from "@supabase/supabase-js";
import {
  LayoutDashboard,
  Users,
  BookOpen,
  UsersRound,
  History,
  Moon,
  Sun,
  Menu,
  LogOut,
  TrendingUp,
  RefreshCw,
  Trash2,
  UserPlus,
  Clock,
  Radio,
} from "lucide-vue-next";
const auth = createClient(
  "https://ekbrttaugdjbbwowtigp.supabase.co",
  "sb_publishable_sQZ3tB4vwGUB4IPHfiV_Mw_jEvesXYa",
  { auth: { storageKey: "amenmoa-admin", detectSessionInUrl: false } },
).auth;
const tabs = [
  { key: "dashboard", name: "대시보드", icon: LayoutDashboard },
  { key: "users", name: "회원 관리", icon: Users },
  { key: "prayers", name: "기도제목 관리", icon: BookOpen },
  { key: "groups", name: "모임 관리", icon: UsersRound },
  { key: "logs", name: "관리자 기록", icon: History },
] as const;
type Row = {
  id: string;
  label: string;
  detail: string | number;
  dateText: string | null;
};
type Stats = {
  users: number;
  joined: number;
  rooms: number;
  topics: number;
  daily: { date: string; seconds: number }[];
};
const stats = ref<Stats>(),
  rows = ref<Row[]>([]),
  tab = ref(0),
  days = ref(7),
  page = ref(0),
  query = ref("");
const email = ref(""),
  pass = ref(""),
  error = ref(""),
  busy = ref(false),
  signed = ref(false),
  drawer = ref(false);
const target = ref<Row>(),
  confirmName = ref(""),
  dialog = ref<HTMLDialogElement>();
const dark = ref(
  (localStorage.theme ??
    (matchMedia("(prefers-color-scheme:dark)").matches ? "dark" : "light")) ===
    "dark",
);
function theme() {
  dark.value = !dark.value;
  localStorage.theme = dark.value ? "dark" : "light";
}
const current = computed(() => tabs[tab.value]);
const points = computed(() => {
  const a = stats.value?.daily ?? [],
    max = Math.max(1, ...a.map((d) => d.seconds));
  return a.map((d, i) => ({
    ...d,
    x: 5 + (i * 590) / (a.length - 1),
    y: 172 - (d.seconds * 155) / max,
  }));
});
const path = computed(() => points.value.map((p) => p.x + "," + p.y).join(" "));
function duration(s: number) {
  return s >= 3600
    ? Math.floor(s / 3600) + "시간 " + Math.floor((s % 3600) / 60) + "분"
    : s >= 60
      ? Math.floor(s / 60) + "분"
      : s + "초";
}
const cards = computed(() => {
  const s = stats.value!;
  return [
    ["전체 회원", s.users.toLocaleString() + "명", Users],
    ["오늘 가입", s.joined + "명", UserPlus],
    ["오늘 기도 시간", duration(s.daily.at(-1)!.seconds), Clock],
    ["진행 중인 기도방", s.rooms + "개", Radio],
  ] as const;
});
function clear() {
  signed.value = false;
  stats.value = undefined;
  rows.value = [];
  target.value = undefined;
  dialog.value?.close();
  tab.value = page.value = 0;
  query.value = "";
}
async function logout() {
  clear();
  await auth.signOut({ scope: "local" });
}
async function api(route: string, body?: object) {
  const token = (await auth.getSession()).data.session?.access_token;
  if (!token) throw Error("다시 로그인해 주세요.");
  const r = await fetch("/api/v1/admin/" + route, {
    method: body ? "POST" : "GET",
    cache: "no-store",
    headers: {
      Authorization: "Bearer " + token,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
  });
  if ([401, 403].includes(r.status)) {
    await logout();
    throw Error("관리자 계정으로 로그인해 주세요.");
  }
  if (!r.ok)
    throw Error("요청을 처리하지 못했습니다. 새로고침 후 다시 확인해 주세요.");
  if (r.status !== 204) return r.json();
}
async function load(i = tab.value, p = 0, remove = false) {
  if (busy.value) return;
  busy.value = true;
  error.value = "";
  drawer.value = false;
  try {
    if (remove && target.value) {
      if (confirmName.value !== target.value.label) return;
      await api(current.value.key + "/" + target.value.id + "/delete", {
        confirmation: confirmName.value,
      });
      target.value = undefined;
    }
    if (tab.value !== i) query.value = "";
    tab.value = i;
    page.value = p;
    rows.value = [];
    if (!i) stats.value = await api("dashboard?days=" + days.value);
    rows.value = await api(
      (i ? current.value.key : "users") +
        "?page=" +
        p +
        "&q=" +
        encodeURIComponent(query.value),
    );
    signed.value = true;
  } catch (e) {
    error.value = e instanceof Error ? e.message : "연결 실패";
  } finally {
    busy.value = false;
  }
}
async function login() {
  busy.value = true;
  error.value = "";
  try {
    const r = await auth.signInWithPassword({
      email: email.value.trim(),
      password: pass.value,
    });
    if (r.error) throw r.error;
    busy.value = false;
    await load(0);
  } catch {
    error.value = "이메일과 비밀번호를 확인해 주세요.";
  } finally {
    pass.value = "";
    busy.value = false;
  }
}
onMounted(async () => {
  if ((await auth.getSession()).data.session) await load();
});
auth.onAuthStateChange((event) => {
  if (event === "SIGNED_OUT") clear();
});
</script>
<template>
  <div class="shell" :class="{ dark }">
    <form class="login box" v-if="!signed" @submit.prevent="login">
      <h1>AmenMoa</h1>
      <strong>관리자 센터</strong>
      <label
        >이메일<input
          v-model="email"
          type="email"
          required
          autocomplete="username"
      /></label>
      <label
        >비밀번호<input
          v-model="pass"
          type="password"
          required
          autocomplete="current-password"
      /></label>
      <button class="green" :disabled="busy">
        {{ busy ? "권한 확인 중…" : "로그인" }}
      </button>
      <p role="alert">{{ error }}</p>
    </form>
    <template v-else>
      <button
        v-if="drawer"
        class="shade"
        aria-label="메뉴 닫기"
        @click="drawer = false"
      ></button>
      <aside :class="{ show: drawer }">
        <div class="brand">
          <svg width="112" height="60" viewBox="0 0 112 60">
            <path
              d="M56 3v34M45 14h22"
              stroke="currentColor"
              stroke-width="4"
            />
            <path
              fill="currentColor"
              d="M2 58Q30 15 54 38L34 56ZM39 56Q74 11 110 58Q78 50 39 56"
            /></svg
          >AmenMoa<small>— ADMIN —</small>
        </div>
        <button
          v-for="(t, i) in tabs"
          :class="{ active: tab === i }"
          @click="load(i)"
          :disabled="busy"
        >
          <component :is="t.icon" />{{ t.name }}
        </button>
        <button class="exit" @click="logout" :disabled="busy">
          <LogOut />로그아웃
        </button>
      </aside>
      <main>
        <header>
          <button class="mobile" aria-label="메뉴" @click="drawer = true">
            <Menu /></button
          >관리자 센터 <span> / {{ current.name }}</span
          ><button class="right" @click="theme" aria-label="테마 변경">
            <Sun v-if="dark" /><Moon v-else /></button
          ><button @click="load(tab, page)" aria-label="새로고침">
            <RefreshCw />
          </button>
        </header>
        <section>
          <div class="line">
            <h1>{{ tab ? current.name : "운영 대시보드" }}</h1>
            <select
              v-if="!tab"
              v-model="days"
              @change="load()"
              :disabled="busy"
            >
              <option v-for="n in [7, 30]" :value="n">최근 {{ n }}일</option>
            </select>
          </div>
          <p role="alert" v-if="error">{{ error }}</p>
          <p v-if="busy">불러오는 중…</p>
          <template v-if="!tab && stats">
            <div class="cards">
              <article class="box" v-for="[title, val, icon] in cards">
                <component :is="icon" />
                <div>
                  {{ title }}<b>{{ val }}</b>
                </div>
              </article>
            </div>
            <div class="grid">
              <div class="box">
                <h2><TrendingUp />기도 시간 추이</h2>
                <svg viewBox="0 0 600 210" width="100%">
                  <defs>
                    <linearGradient id="fade" x2="0" y2="1">
                      <stop stop-color="#509665" stop-opacity=".55" />
                      <stop
                        offset="1"
                        stop-color="#509665"
                        stop-opacity=".04"
                      />
                    </linearGradient>
                  </defs>
                  <path
                    v-for="y in [17, 69, 120, 172]"
                    :d="'M5 ' + y + 'h590'"
                    stroke="currentColor"
                    opacity=".12"
                  />
                  <polygon
                    :points="'5,172 ' + path + ' 595,172'"
                    fill="url(#fade)"
                  />
                  <polyline
                    :points="path"
                    stroke="#409460"
                    stroke-width="4"
                    fill="none"
                  />
                  <g v-for="(d, i) in points">
                    <circle
                      :cx="d.x"
                      :cy="d.y"
                      r="5"
                      fill="white"
                      stroke="#409460"
                      stroke-width="3"
                    >
                      <title>{{ d.date }} · {{ duration(d.seconds) }}</title>
                    </circle>
                    <text
                      v-if="days === 7 || i % 5 === 0"
                      :x="Math.min(548, d.x)"
                      y="201"
                      fill="currentColor"
                      font-size="19"
                    >
                      {{ d.date.slice(5).replace("-", ".") }}
                    </text>
                  </g>
                </svg>
                <small
                  >한국 시간 기준 · 누적
                  {{
                    duration(points.reduce((a, d) => a + d.seconds, 0))
                  }}</small
                >
              </div>
              <div class="box hill">
                <h2>공개 기도제목</h2>
                <b>{{ stats.topics }}건</b
                ><button class="green" @click="load(2)">목록 보기 →</button>
              </div>
            </div>
          </template>
          <div class="box">
            <div class="line">
              <h2>
                {{
                  [
                    "최근 가입 회원",
                    "회원 목록",
                    "공개 기도제목",
                    "전체 모임",
                    "관리자 삭제 기록",
                  ][tab]
                }}
              </h2>
              <button v-if="!tab" @click="load(1)">전체 보기 →</button>
            </div>
            <form v-if="tab" class="line" @submit.prevent="load()">
              <input
                aria-label="검색"
                placeholder="검색어 입력"
                maxlength="120"
                v-model="query"
              /><button class="green" :disabled="busy">검색</button>
            </form>
            <p v-if="!busy && !rows.length && !error">
              표시할 항목이 없습니다.
            </p>
            <div
              class="row"
              v-for="r in rows.slice(0, tab ? 20 : 5)"
              :key="r.id"
            >
              <strong>{{ tab < 2 ? "@" : "" }}{{ r.label }}</strong
              ><span>{{
                tab === 3
                  ? r.detail + "명"
                  : tab === 4
                    ? "관리자 #" + r.detail
                    : tab === 2
                      ? "@" + r.detail
                      : r.detail === "ADMIN"
                        ? "관리자"
                        : "일반 회원"
              }}</span
              ><small>{{ r.dateText }}</small
              ><button
                v-if="tab === 2 || tab === 3"
                :disabled="busy"
                @click="
                  target = r;
                  confirmName = '';
                  dialog?.showModal();
                "
                aria-label="삭제"
              >
                <Trash2 />
              </button>
            </div>
            <div class="line" v-if="tab">
              <button :disabled="!page || busy" @click="load(tab, page - 1)">
                이전</button
              >{{ page + 1
              }}<button
                :disabled="rows.length <= 20 || busy"
                @click="load(tab, page + 1)"
              >
                다음
              </button>
            </div>
          </div>
        </section>
      </main>
      <dialog ref="dialog">
        <h2>영구 삭제 확인</h2>
        <p v-if="tab === 3">모임에 속한 기도제목과 공지도 삭제됩니다.</p>
        <p>되돌릴 수 없습니다. 아래 문구를 그대로 입력하세요.</p>
        <strong>{{ target?.label }}</strong
        ><input aria-label="삭제 확인" v-model="confirmName" />
        <div class="line">
          <button @click="dialog?.close()">취소</button
          ><button
            class="danger"
            :disabled="!confirmName || target?.label !== confirmName || busy"
            @click="
              dialog?.close();
              load(tab, page, true);
            "
          >
            영구 삭제
          </button>
        </div>
      </dialog>
    </template>
  </div>
</template>
