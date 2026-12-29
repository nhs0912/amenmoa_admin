<script setup lang="ts">
import { computed, ref, onMounted } from "vue";
import { createClient } from "@supabase/supabase-js";
import {
  ArrowLeft,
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
  Trophy,
  Activity,
  ShieldCheck,
  Flag,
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
  { key: "rankings", name: "기도 랭킹", icon: Trophy },
  { key: "errors", name: "오류 로그", icon: Activity },
  { key: "security", name: "보안 관리", icon: ShieldCheck },
  { key: "reports", name: "신고 관리", icon: Flag },
] as const;
type Device = {
  id: string;
  nickname: string;
  device: string;
  lastSeen: number;
  revoked: number | null;
};
const security = ref<{
  since: string;
  success: number;
  failed: number;
  active: number;
  devices: Device[];
}>();
async function endDevice(d: Device) {
  if (
    busy.value ||
    !confirm(
      "@" +
        d.nickname +
        " · " +
        d.device +
        " 기기의 아멘모아 접속을 종료할까요?",
    )
  )
    return;
  busy.value = true;
  try {
    await api("security/" + encodeURIComponent(d.id) + "/revoke", {});
    busy.value = false;
    await load(7);
  } catch {
    error.value =
      "세션을 종료하지 못했습니다. 본인 세션은 앱 설정에서 관리해 주세요.";
  } finally {
    busy.value = false;
  }
}
type Activity = {
  since: string;
  enabled: boolean;
  rows: {
    country: string;
    attempts: number;
    successes: number;
    authenticatedRequests: number;
  }[];
};
const activity = ref<Activity>();
const regions = new Intl.DisplayNames(["ko"], { type: "region" });
function countryLabel(code?: string) {
  if (!code || code === "ZZ" || !/^[A-Z]{2}$/.test(code)) return "국가 미확인";
  const flag = [...code]
    .map((letter) => String.fromCodePoint(127397 + letter.charCodeAt(0)))
    .join("");
  return flag + " " + regions.of(code);
}
type Incident = {
  country?: string;
  member?: string;
  device?: string;
  authenticated?: boolean;
  id: string;
  time: string;
  status: number;
  method: string;
  route: string;
  elapsedMs: number;
  cause: string;
  frames: string[];
};
type Rank = { nickname: string; score: number; placement: number };
const rankings = ref<Rank[]>([]),
  incidents = ref<Incident[]>([]);
const metric = ref("time"),
  period = ref(7),
  category = ref(5);
const matching = computed(() =>
  incidents.value.filter((e) =>
    [
      e.id,
      e.status,
      e.route,
      e.method,
      e.cause,
      e.member,
      e.device,
      e.country,
      countryLabel(e.country),
      ...e.frames,
    ]
      .join(" ")
      .toLowerCase()
      .includes(query.value.trim().toLowerCase()),
  ),
);
const clock = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  dateStyle: "short",
  timeStyle: "medium",
  hour12: false,
});
function preciseTime(n: number) {
  return [Math.floor(n / 3600), Math.floor(n / 60) % 60, n % 60]
    .map((x) => String(x).padStart(2, "0"))
    .join(":");
}
const providerNames: Record<string, string> = {
  email: "이메일 로그인",
  kakao: "카카오",
  google: "Google",
  "custom:line": "LINE",
  line: "LINE",
  apple: "Apple",
};
const statuses = {
  ACTIVE: "활성화",
  INACTIVE: "비활성화",
  LOCKED: "잠김",
} as const;
type MemberStatus = keyof typeof statuses;
type Row = {
  status?: MemberStatus;
  name?: string | null;
  region?: string | null;
  email?: string | null;
  contactEmail?: string | null;
  providers?: string[];
  id: string;
  label: string;
  detail: string | number;
  dateText: string | null;
};
const reportFilters = {
  all: "기도문 전체", pending: "검토 대기", hidden: "숨김", resolved: "처리 완료", reporters: "기도문 신고자별", members: "사용자 신고",
};
type Report = {
  id: string;
  version: number;
  title: string | null;
  body: string | null;
  total: number;
  pending: number;
  lastReport: string;
  state: "pending" | "hidden" | "resolved";
};
type Reporter = Row & { total: number; cleared: number; lastReport: string; nickname: string; role: string };
const reportFilter = ref<keyof typeof reportFilters>("all");
const reports = ref<Report[]>([]);
const reporters = ref<Reporter[]>([]);
const reasons = {
  SPAM: "스팸·광고", HARASSMENT: "괴롭힘·혐오 표현", IMPERSONATION: "사칭",
  INAPPROPRIATE: "부적절한 콘텐츠", OTHER: "기타",
};
type MemberReport = Row & {
  reportId: string; reportedAt: string; reason: keyof typeof reasons; openCount: number; pending: number;
};
const memberReports = ref<MemberReport[]>([]);
async function reviewMember(item: MemberReport) {
  if (busy.value || !confirm(`@${item.label}에 대한 신고 #${item.reportId} 검토를 완료할까요? 회원 상태는 변경되지 않습니다.`)) return;
  busy.value = true;
  error.value = "";
  try {
    await api(`member-reports/${item.reportId}/review`, {});
  } catch (e) {
    error.value = e instanceof Error ? e.message : "신고 처리 실패";
    return;
  } finally {
    busy.value = false;
  }
  if (signed.value) await load(8, page.value);
}
async function review(item: Report, hide: boolean) {
  const effect = hide
    ? "제목과 내용을 가리고 외부 공유 링크를 만료합니다."
    : "기존 신고를 처리 완료로 기록하고 원래 공개 범위에 따라 글을 표시합니다. 만료된 공유 링크는 복구되지 않습니다.";
  if (busy.value || !confirm(`기도문 #${item.id}을 처리할까요?\n\n${effect}`)) return;
  busy.value = true;
  error.value = "";
  try {
    await api(`reports/${item.id}/review`, {version: item.version, hide});
  } catch (e) {
    error.value = e instanceof Error ? e.message : "신고 처리 실패";
    return;
  } finally {
    busy.value = false;
  }
  if (signed.value) await load(8, reports.value.length === 1 && page.value ? page.value - 1 : page.value);
}
type Stats = {
  firstYear: number;
  today: string;
  start: string;
  end: string;
  browserStart: string;
  periodJoined: number;
  periodTopics: number;
  recentMembers: Row[];
  growth?: Record<string, number>;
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
  currentYear = ref(new Date(Date.now() + 9 * 3600000).getUTCFullYear()),
  currentMonth = ref(12),
  firstYear = ref(currentYear.value),
  year = ref(currentYear.value),
  month = ref(0),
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
function changeYear() {
  if (year.value === currentYear.value && month.value > currentMonth.value) month.value = 0;
  void load();
}
const points = computed(() => {
  const a = stats.value?.daily ?? [],
    max = Math.max(1, ...a.map((d) => d.seconds));
  return a.map((d, i) => ({
    ...d,
    x: a.length === 1 ? 300 : 5 + (i * 590) / (a.length - 1),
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
const growthGroups = computed(() => {
  const g = stats.value?.growth ?? {};
  const num = (n: number) => (n ?? 0).toLocaleString("ko-KR");
  const rate = (part: number, total: number) =>
    total ? ((100 * part) / total).toFixed(1) + "%" : "—";
  return [
    ...(stats.value && stats.value.browserStart <= stats.value.end ? [
    { title: "방문과 가입", metrics: [
      ["비회원 방문 브라우저", num(g.visitors)],
      ["신규 전환 회원", num(g.conversions) + "명"],
      ["7일 가입 전환율", rate(g.convertedBrowsers, g.visitors)],
    ], note: "로그인 화면을 본 브라우저 중 방문 후 7일 안에 가입한 비율이에요. 최근 방문은 집계 중이에요." },

      { title: "비회원 기도 후 가입", metrics: [
        ["기도 완료 브라우저", num(g.guestBrowsers)],
        ["가입한 브라우저", num(g.guestConverted)],
        ["7일 가입 전환율", rate(g.guestConverted, g.guestBrowsers)],
      ], note: "같은 브라우저에서 기도 완료 후 7일 안에 가입한 경우예요. 저장소를 차단하거나 기기를 바꾸면 연결되지 않아요." },
    ] : []),
      { title: "신규 회원 재활동", metrics: [
        ["집계 대상 회원", num(g.eligible) + "명"],
        ["다시 활동한 회원", num(g.returned) + "명"],
        ["7일 재활동률", rate(g.returned, g.eligible)],
      ], note: `${days.value > 0 ? `8일 전까지 ${days.value}일간 가입한` : "선택 기간에 가입하고 7일의 관찰 기간이 지난"} 회원 중 가입 다음 날부터 7일 안에 로그인하거나 기도를 완료한 비율이에요. 탈퇴 요청자는 제외해요.` },
    { title: "기도 참여", metrics: [
      ["전체 기도 완료", num(g.memberCompleted + g.guestCompleted) + "회"],
      ["비회원 참여 기기", num(g.guestPeople)],
      ["비회원 기도 완료", num(g.guestCompleted) + "회"],
    ] },
    { title: "유입과 초대", metrics: [
      ["랜딩 조회", num(g.landing_view) + "회"],
      ["시작 버튼 클릭", num(g.cta_start_click) + "회"],
      ["초대 공유·복사", num(g.invite_shared) + "회"],
      ["초대 열기", num(g.invite_opened) + "회"],
    ], note: "초대 열기는 초대 페이지에서 참여 버튼을 눌러 앱에 도착한 횟수예요." },
  ];
});
const cards = computed(() => {
  const s = stats.value!;
  return [
    ["현재 회원", s.users.toLocaleString() + "명", Users],
    ["기간 내 가입", s.periodJoined + "명", UserPlus],
    ["회원 기도 시간", duration(s.daily.reduce((sum, d) => sum + d.seconds, 0)), Clock],
    ["진행 중인 기도방", s.rooms + "개", Radio],
  ] as const;
});
// Only tab names and a history index leave memory. Search terms remain in this session.
function snapshot() {
  return {
    tab: tab.value,
    page: page.value,
    query: query.value,
    reportFilter: reportFilter.value,
    days: days.value, year: year.value, month: month.value,
    period: period.value,
    metric: metric.value,
    category: category.value,
  };
}
type View = ReturnType<typeof snapshot>;
const views: View[] = [];
const position = ref(-1);
let pendingPop = false;
function remember() {
  const view = snapshot();
  if (JSON.stringify(views[position.value]) === JSON.stringify(view)) return;
  views.splice(position.value + 1, Infinity, view);
  const first = position.value < 0;
  const state = { adminIndex: ++position.value };
  const url = "#/" + current.value.key;
  if (first) history.replaceState(state, "", url);
  else history.pushState(state, "", url);
  window.scrollTo(0, 0);
}
function goBack() {
  history.back();
}
function restoreView() {
  if (!signed.value) return;
  if (busy.value) {
    pendingPop = true;
    return;
  }
  const index = history.state?.adminIndex;
  const view = views[index];
  if (!view) return;
  dialog.value?.close();
  target.value = undefined;
  position.value = index;
  reportFilter.value = view.reportFilter;
  days.value = view.days;
  year.value = view.year;
  month.value = view.month;
  period.value = view.period;
  metric.value = view.metric;
  category.value = view.category;
  query.value = view.query;
  void load(view.tab, view.page, false, true);
}
window.addEventListener("popstate", restoreView);
function clear() {
  reports.value = [];
  reporters.value = [];
  memberReports.value = [];
  security.value = undefined;
  views.length = 0;
  position.value = -1;
  pendingPop = false;
  history.replaceState(null, "", location.pathname);

  incidents.value = [];
  activity.value = undefined;
  rankings.value = [];
  signed.value = false;
  stats.value = undefined;
  rows.value = [];
  target.value = undefined;
  dialog.value?.close();
  tab.value = page.value = 0;
  query.value = "";
}
async function logout() {
  const token = (await auth.getSession()).data.session?.access_token;
  clear();
  if (token)
    await fetch("/api/v1/me/devices/current", {
      method: "DELETE",
      headers: { Authorization: "Bearer " + token },
      signal: AbortSignal.timeout(4000),
    }).catch(() => {});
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
async function changeStatus(row: Row, event: Event) {
  const select = event.target as HTMLSelectElement;
  const next = select.value as MemberStatus;
  const previous = row.status;
  if (!previous) return;
  select.value = previous;
  if (busy.value || next === previous || row.detail === "ADMIN") return;
  const effect = {
    ACTIVE: "다시 로그인할 수 있고 기존 공개 범위에 따라 프로필과 글이 표시됩니다.",
    INACTIVE: "모든 기기에서 로그아웃되고 로그인할 수 없습니다. 프로필과 글은 숨겨지며 데이터는 유지됩니다.",
    LOCKED: "모든 기기에서 로그아웃되고 로그인할 수 없습니다. 프로필과 글은 기존 공개 범위에 따라 표시됩니다.",
  };
  if (!confirm(`@${row.label} 회원의 상태를 ‘${statuses[next]}’로 변경할까요?\n\n${effect[next]}`)) return;
  busy.value = true;
  error.value = "";
  try {
    await api(`users/${row.id}/status`, { previous, status: next });
    row.status = next;
    for (const report of memberReports.value) {
      if (report.id === row.id) report.status = next;
    }
  } catch (e) {
    error.value = e instanceof Error ? e.message : "회원 상태를 변경하지 못했어요.";
  } finally {
    busy.value = false;
  }
}
async function load(i = tab.value, p = 0, remove = false, restoring = false) {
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
    if (!restoring && tab.value !== i) query.value = "";
    tab.value = i;
    page.value = p;
    if (!restoring && signed.value) remember();
    rows.value = [];
    incidents.value = [];
    activity.value = undefined;
    rankings.value = [];
    security.value = undefined;
    reports.value = [];
    reporters.value = [];
    memberReports.value = [];
    if (i === 8) {
      const data = await api(`reports?filter=${reportFilter.value}&page=${p}`);
      if (reportFilter.value === "members") memberReports.value = data;
      else if (reportFilter.value === "reporters") {
        reporters.value = data.map((r: Reporter) => ({...r, label: r.nickname, detail: r.role}));
      } else reports.value = data;
      return;
    }
    if (i === 7) {
      security.value = await api("security");
      return;
    }
    if (i === 5) {
      rankings.value = await api(
        "rankings?metric=" + metric.value + "&days=" + period.value,
      );
      return;
    }
    if (i === 6) {
      incidents.value = await api("errors?category=" + category.value);
      activity.value = await api("country-activity");
      return;
    }
    if (!i) {
      stats.value = undefined;
      const params = days.value === -1
        ? "year=" + year.value + (month.value ? "&month=" + month.value : "")
        : "days=" + days.value;
      const data: Stats = await api("dashboard?" + params);
      if (!data.today) throw new Error("기간 조회를 지원하는 서버 업데이트가 필요합니다.");
      currentYear.value = Number(data.today.slice(0, 4));
      currentMonth.value = Number(data.today.slice(5, 7));
      firstYear.value = data.firstYear;
      if (days.value !== -1) {
        year.value = currentYear.value;
        month.value = 0;
      }
      stats.value = data;
      rows.value = data.recentMembers;
    } else rows.value = await api(
      current.value.key +
        "?page=" +
        p +
        "&q=" +
        encodeURIComponent(query.value) +
        (i === 1 ? "&identities=true" : ""),
    );
    const starting = !signed.value;
    signed.value = true;
    if (starting) void watchAdmin();
    if (position.value < 0) remember();
  } catch (e) {
    error.value = e instanceof Error ? e.message : "연결 실패";
  } finally {
    busy.value = false;
    if (pendingPop) {
      pendingPop = false;
      restoreView();
    }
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
async function watchAdmin() {
  while (signed.value) {
    try {
      const token = (await auth.getSession()).data.session?.access_token;
      if (!token) return;
      let installation = "";
      try {
        installation =
          localStorage.getItem("login-installation") || crypto.randomUUID();
        localStorage.setItem("login-installation", installation);
      } catch {
        /* Keep watching for revocation when browser storage is blocked. */
      }
      const r = await fetch("/api/v1/me/devices/watch", {
        cache: "no-store",
        headers: {
          Authorization: "Bearer " + token,
          "X-Installation": installation,
        },
        signal: AbortSignal.timeout(22000),
      });
      if (!signed.value) return;
      if (
        (r.status === 401 && (await r.json()).code === "SESSION_REVOKED") ||
        (r.ok && (await r.json()) === false)
      ) {
        if ((await auth.getSession()).data.session?.access_token === token)
          await logout();
        return;
      }
      if (!r.ok) throw Error();
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 5000));
    }
  }
}
onMounted(async () => {
  if ((await auth.getSession()).data.session) {
    const initial = tabs.findIndex((t) => location.hash === "#/" + t.key);
    await load();
    if (signed.value && initial > 0) await load(initial);
  }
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
          <button v-if="position > 0" @click="goBack" aria-label="뒤로 가기">
            <ArrowLeft />
          </button>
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
          <div class="line dashboard-heading">
            <h1>{{ tab ? current.name : "운영 대시보드" }}</h1>
            <div v-if="!tab" class="date-controls">
              <select aria-label="조회 기간" v-model="days" @change="load()" :disabled="busy">
                <option v-for="n in [7, 30, 60]" :key="n" :value="n">최근 {{ n }}일</option>
                <option :value="0">전체 기간</option>
                <option :value="-1">연도·월별</option>
              </select>
              <template v-if="days === -1">
                <select aria-label="조회 연도" v-model="year" @change="changeYear" :disabled="busy">
                  <option v-for="n in currentYear - firstYear + 1" :key="n" :value="currentYear - n + 1">{{ currentYear - n + 1 }}년</option>
                </select>
                <select aria-label="조회 월" v-model="month" @change="load()" :disabled="busy">
                  <option :value="0">연간 전체</option>
                  <option v-for="n in year === currentYear ? currentMonth : 12" :key="n" :value="n">{{ n }}월</option>
                </select>
              </template>
            </div>
          </div>
          <p role="alert" v-if="error">{{ error }}</p>
          <p v-if="busy">불러오는 중…</p>
          <template v-if="!tab && stats">
            <p>{{ stats.start }} ~ {{ stats.end }} · 한국 시간 기준</p>
            <div class="cards">
              <article class="box" v-for="[title, val, icon] in cards">
                <component :is="icon" />
                <div>
                  {{ title }}<b>{{ val }}</b>
                </div>
              </article>
            </div>
            <article v-if="stats.growth" class="box growth">
              <h2><TrendingUp />성장 분석</h2>
              <p v-if="stats.browserStart > stats.end">비회원 방문·가입 전환 기록은 37일간 보관되어 이 기간에는 조회할 수 없어요.</p>
              <p v-else-if="stats.browserStart > stats.start">비회원 방문·가입 전환은 보관 기간에 따라 {{ stats.browserStart }}부터 {{ stats.end }}까지만 집계해요.</p>
              <div class="metric-group" v-for="group in growthGroups" :key="group.title">
                <h3>{{ group.title }}</h3>
                <dl>
                  <div v-for="[label, value] in group.metrics" :key="label">
                    <dt>{{ label }}</dt>
                    <dd>{{ value }}</dd>
                  </div>
                </dl>
                <p v-if="group.note">{{ group.note }}</p>
              </div>
            </article>
            <div class="grid">
              <div class="box">
                <h2><TrendingUp />회원 기도 시간 · {{ days === 0 || (days === -1 && !month) ? "월별" : "일별" }}</h2>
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
                      v-if="i % Math.ceil(points.length / 7) === 0"
                      :x="Math.min(548, d.x)"
                      y="201"
                      fill="currentColor"
                      font-size="19"
                    >
                      {{ d.date.slice(-5).replace("-", ".") }}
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
                <h2>기간 내 공개 기도제목</h2>
                <b>{{ stats.periodTopics }}건</b
                ><button class="green" @click="load(2)">목록 보기 →</button>
              </div>
            </div>
          </template>
          <div v-if="tab === 8" class="box moderation">
            <div class="report-tabs">
              <button v-for="(label, key) in reportFilters" :key="key" :aria-pressed="reportFilter === key"
                :disabled="busy" @click="reportFilter = key; load(8)">{{ label }}</button>
            </div>
            <template v-if="reportFilter === 'members'">
              <p>접수된 사용자 신고를 검토 대기 순으로 표시합니다. 검토 완료와 계정 상태 변경은 별도로 처리됩니다.</p>
              <article v-for="r in memberReports.slice(0,20)" :key="r.reportId">
                <div class="report-copy">
                  <span :class="r.pending ? 'pending' : 'resolved'">{{ r.pending ? '검토 대기' : '처리 완료' }}</span>
                  <b>@{{ r.label }} · {{ reasons[r.reason] || "기타" }}</b>
                  <small>회원 #{{ r.id }} · 이 회원의 미처리 신고 {{ r.openCount }}건</small>
                  <small>신고 #{{ r.reportId }} · {{ r.reportedAt }} KST</small>
                </div>
                <div class="report-actions">
                  <div class="member-state">
                    <select v-if="r.status" :value="r.status" :data-state="r.status" :aria-label="`@${r.label} 회원 상태`"
                      :disabled="busy || r.detail === 'ADMIN'" @change="changeStatus(r, $event)">
                      <option v-for="(label, state) in statuses" :key="state" :value="state">{{ label }}</option>
                    </select>
                  </div>
                  <button v-if="r.pending" class="green" :disabled="busy" @click="reviewMember(r)">검토 완료</button>
                </div>
              </article>
            </template>
            <template v-else-if="reportFilter === 'reporters'">
              <p>신고한 글 수와 검토 후 공개를 유지하거나 복구한 건수입니다. 신고 횟수만으로 악성 여부를 판단하지 마세요.</p>
              <article v-for="r in reporters.slice(0,20)" :key="r.id">
                <div><b>@{{ r.label }}</b> · 신고 {{ r.total }}건 · 공개 유지·복구 {{ r.cleared }}건
                  <small>최근 신고 {{ r.lastReport }} KST</small></div>
                <div class="member-state">
                  <select v-if="r.status" :value="r.status" :data-state="r.status" :aria-label="`@${r.label} 회원 상태`"
                    :disabled="busy || r.role === 'ADMIN'" @change="changeStatus(r, $event)">
                    <option v-for="(label, state) in statuses" :key="state" :value="state">{{ label }}</option>
                  </select>
                </div>
              </article>
            </template>
            <template v-else>
              <p>서로 다른 11명의 미처리 신고가 쌓이면 기도문이 자동으로 숨겨집니다. 전체 공개 글만 내용을 확인할 수 있습니다.</p>
              <article v-for="r in reports.slice(0,20)" :key="r.id">
                <div class="report-copy">
                  <span :class="r.state">{{ reportFilters[r.state] }}</span>
                  <b>신고 {{ r.total }}건 · 미처리 {{ r.pending }}건</b>
                  <small>기도문 #{{ r.id }} · 최근 신고 {{ r.lastReport }} KST</small>
                  <details v-if="r.title"><summary>{{ r.title }}</summary><p>{{ r.body || '본문 없음' }}</p></details>
                  <small v-else>공개 범위에 따라 내용이 보호됩니다.</small>
                </div>
                <div class="report-actions">
                  <button v-if="r.state !== 'hidden'" :disabled="busy" @click="review(r,true)">숨기기</button>
                  <button v-if="r.state !== 'resolved'" class="green" :disabled="busy" @click="review(r,false)">
                    {{ r.state === 'hidden' ? '복구하기' : '공개 유지' }}
                  </button>
                </div>
              </article>
            </template>
            <p v-if="!error && !busy && !reports.length && !reporters.length && !memberReports.length">해당하는 신고가 없습니다.</p>
            <div class="line">
              <button :disabled="busy || !page" @click="load(8,page-1)">이전</button>{{ page + 1 }}
              <button :disabled="busy || Math.max(reports.length,reporters.length,memberReports.length)<=20" @click="load(8,page+1)">다음</button>
            </div>
          </div>
          <div v-else-if="tab === 7" class="security">
            <template v-if="security">
              <section class="box">
                <h2>접속 현황</h2>
                <div class="secgrid">
                  <div>
                    최근 15분 활동<strong>{{ security.active }}개</strong>
                  </div>
                  <div>
                    로그인 API 성공<strong>{{ security.success }}건</strong>
                  </div>
                  <div>
                    로그인 API 실패<strong>{{ security.failed }}건</strong>
                  </div>
                </div>
                <small
                  >{{ clock.format(new Date(security.since)) }} KST부터 서버가
                  처리한 로그인 요청입니다. 소셜 로그인 등 인증 서비스에서 직접
                  처리한 요청은 제외됩니다.</small
                >
                <p>
                  <button @click="load(4)">관리자 감사 기록 보기</button>
                  <button @click="load(6)">접속 오류 보기</button>
                </p>
              </section>
              <section class="box">
                <h2>데이터 보호</h2>
                <p>백업 · 자동 백업 결과 미연결</p>
                <p>기도제목과 본문 · 앱 저장 암호화 미적용</p>
                <p>보안 업데이트 · GitHub 알림 확인</p>
                <a
                  v-for="repo in [
                    'amenmoa_back',
                    'amenmoa_front',
                    'amenmoa_admin',
                    'moa-gitops',
                  ]"
                  :key="repo"
                  :href="
                    'https://github.com/nhs0912/' +
                    repo +
                    '/security/dependabot'
                  "
                  target="_blank"
                  rel="noopener noreferrer"
                  >{{ repo }} ↗
                </a>
              </section>
              <section class="box">
                <h2>최근 기기 접속</h2>
                <small>최근 100개 세션 · 마지막 활동 시간(KST)</small>
                <div v-for="d in security.devices" :key="d.id" class="secline">
                  <div>
                    <strong>@{{ d.nickname }}</strong> · {{ d.device
                    }}<br /><small>{{
                      clock.format(new Date(d.lastSeen))
                    }}</small>
                  </div>
                  <span v-if="d.revoked">종료됨</span>
                  <button v-else :disabled="busy" @click="endDevice(d)">
                    접속 종료
                  </button>
                </div>
              </section>
            </template>
          </div>
          <div v-else-if="tab === 5" class="box">
            <div class="filters">
              <div class="switches">
                <button
                  v-for="m in ['time', 'posts']"
                  :aria-pressed="metric === m"
                  :disabled="busy"
                  @click="
                    metric = m;
                    load();
                  "
                >
                  {{ m === "time" ? "기도 시간" : "글 작성 수" }}
                </button>
              </div>
              <select
                v-model="period"
                aria-label="집계 기간"
                :disabled="busy"
                @change="load()"
              >
                <option v-for="n in [1, 7, 30, 0]" :value="n">
                  {{ n === 1 ? "오늘" : n ? "최근 " + n + "일" : "전체 기간" }}
                </option>
              </select>
            </div>
            <p>
              <small
                >한국 시간 기준 · 상위 100명 · 동점은 공동 순위<br />{{
                  metric === "time"
                    ? "삭제되지 않은 기도 기록의 합계 (시:분:초)"
                    : "현재 공개된 기도제목 작성 건수"
                }}</small
              >
            </p>
            <p v-if="!busy && !error && !rankings.length">
              이 기간에 집계된 기록이 없습니다.
            </p>
            <div class="ranking" v-for="r in rankings">
              <strong :class="{ medal: r.placement <= 3 }">{{
                r.placement
              }}</strong><span>@{{ r.nickname }}</span
              ><strong>{{
                metric === "time"
                  ? preciseTime(r.score)
                  : r.score.toLocaleString() + "건"
              }}</strong>
            </div>
          </div>
          <div v-else-if="tab === 6" class="box">
            <section v-if="activity" class="countries">
              <h2>국가별 접속 현황</h2>
              <small
                >{{ clock.format(new Date(activity.since)) }} KST부터 · 서버
                재시작 시 초기화</small
              >
              <p v-if="!activity.enabled">
                국가 확인이 꺼져 있어 전체 요청을 국가 미확인으로 집계합니다.
              </p>
              <div class="country-grid">
                <table>
                  <thead>
                    <tr>
                      <th>접속 국가</th>
                      <th>로그인 시도</th>
                      <th>성공</th>
                      <th>인증 요청 성공</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="row in activity.rows" :key="row.country">
                      <th scope="row">{{ countryLabel(row.country) }}</th>
                      <td>{{ row.attempts.toLocaleString() }}</td>
                      <td>{{ row.successes.toLocaleString() }}</td>
                      <td>{{ row.authenticatedRequests.toLocaleString() }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p v-if="!activity.rows.length">아직 집계된 접속이 없습니다.</p>
              <small
                >로그인은 서버를 거친 비밀번호 로그인 기준입니다. 인증 요청
                성공은 소셜 로그인 회원을 포함한 API 호출 건수이며 한 사람이
                여러 번 집계될 수 있습니다.</small
              >
            </section>
            <h2>오류 상세</h2>
            <div class="filters">
              <div class="switches">
                <button
                  v-for="n in [5, 4]"
                  :aria-pressed="category === n"
                  :disabled="busy"
                  @click="
                    category = n;
                    load();
                  "
                >
                  {{ n === 5 ? "서버 5xx" : "요청 4xx" }}
                </button>
              </div>
              <input
                v-model="query"
                type="search"
                aria-label="오류 검색"
                placeholder="회원, 국가, 기기, 코드, 경로 검색"
              />
            </div>
            <p>
              <small
                >한국 시간 · API 서버 시작 이후 유형별 최근 300건 · 검색 결과
                {{ matching.length }}건<br />서버 재시작 시 초기화됩니다. 상단
                새로고침으로 다시 조회하세요.</small
              >
            </p>
            <p v-if="!busy && !error && !matching.length">
              표시할 오류가 없습니다.
            </p>
            <details v-for="e in matching" :key="e.id">
              <summary>
                <span class="actor"
                  >{{
                    e.member ||
                    (e.authenticated
                      ? "인증됨 · 회원 확인 불가"
                      : "회원 미확인")
                  }}
                  · {{ countryLabel(e.country) }} ·
                  {{ e.device || "기기 미확인" }}</span
                >
                <strong>{{ e.status }}</strong> {{ e.method }} {{ e.route
                }}<br /><small
                  >{{ clock.format(new Date(e.time)) }} · {{ e.elapsedMs }}ms ·
                  {{ e.cause }}</small
                >
              </summary>
              <p>
                요청 ID <code>{{ e.id }}</code>
              </p>
              <code v-for="f in e.frames">{{ f }}<br /></code>
              <small v-if="!e.frames.length"
                >코드 위치가 없는 응답입니다.</small
              >
            </details>
          </div>
          <div v-else class="box">
            <div class="line">
              <h2>
                {{
                  [
                    "기간 내 최근 가입 회원",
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
                :placeholder="
                  tab === 1 ? '이름 또는 사용자 이름 검색' : '검색어 입력'
                "
                maxlength="120"
                v-model="query"
              /><button class="green" :disabled="busy">검색</button>
            </form>
            <p v-if="!busy && !rows.length && !error">
              표시할 항목이 없습니다.
            </p>
            <div v-if="tab === 1" class="members">
              <small
                >비활성화하면 프로필과 글이 숨겨집니다. 잠김은 로그인만 제한합니다. 두 상태 모두 활성화로 되돌릴 수 있습니다.</small
              >
              <article
                class="member"
                v-for="r in rows.slice(0, 20)"
                :key="r.id"
              >
                <div>
                  <strong>{{ r.name || "이름 미등록" }}</strong>
                  <small>@{{ r.label }}</small>
                  <small v-if="r.detail === 'ADMIN'" class="admin-role"
                    >관리자</small
                  >
                  <div class="address">지역 · {{ r.region || "미공유" }}</div>
                  <div v-if="r.email" class="address">{{ r.email }}</div>
                  <div
                    v-if="r.contactEmail && r.contactEmail !== r.email"
                    class="address"
                  >
                    연락처 · {{ r.contactEmail }}
                  </div>
                  <small v-if="!r.email && !r.contactEmail"
                    >이메일 미등록</small
                  >
                </div>
                <div class="providers">
                  <span
                    v-for="provider in r.providers"
                    :key="provider"
                    class="badge"
                    :data-method="provider"
                    >{{ providerNames[provider] ?? provider
                    }}{{ provider === "email" ? "" : " 연동" }}</span
                  >
                  <small v-if="!r.providers?.length">로그인 방식 미확인</small>
                </div>
                <div class="member-state">
                  <select v-if="r.status" :value="r.status" :data-state="r.status"
                    :aria-label="`@${r.label} 회원 상태`"
                    :disabled="busy || r.detail === 'ADMIN'"
                    @change="changeStatus(r, $event)">
                    <option v-for="(label, state) in statuses" :key="state" :value="state">{{ label }}</option>
                  </select>
                  <small v-else>상태 확인 불가</small>
                  <small>가입일 {{ r.dateText }}</small>
                </div>
              </article>
            </div>
            <template v-else>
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
            </template>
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
        <strong>{{ target?.label }}</strong><input
          aria-label="삭제 확인"
          v-model="confirmName"
        />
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
