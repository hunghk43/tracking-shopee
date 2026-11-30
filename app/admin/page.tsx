"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import type { Tracking, TrackingStats } from "@/types";
import { carrierDisplay } from "@/lib/tracker";
import StatusBadge from "@/components/StatusBadge";

/* ── Types ─────────────────────────────────────────────────── */

interface UserRow {
  id: string;
  email: string;
  created_at: string;
  last_sign_in_at: string | null;
  trackings_active: number;
  trackings_total: number;
  stats: TrackingStats;
  last_tracking_active: string | null;
  trackings: Tracking[];
  is_online: boolean;
  last_seen: string | null;
  seconds_ago: number | null;
}

type UserListFilter = "all" | "online" | "transit";

/* ── Helpers ───────────────────────────────────────────────── */

function fmt(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("vi-VN", {
    day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

function fmtDate(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("vi-VN");
}

function relTime(iso: string | null): string {
  if (!iso) return "—";
  const diff = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (diff < 60) return "vừa xong";
  if (diff < 3600) return `${Math.floor(diff / 60)}p trước`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h trước`;
  if (diff < 86400 * 30) return `${Math.floor(diff / 86400)}d trước`;
  return fmt(iso);
}

function orderTitle(t: Tracking): string {
  const name = (t.nickname || "").trim();
  return name || "Chưa đặt tên";
}

function presenceText(user: UserRow): { text: string; color: string } {
  if (user.is_online) {
    return { text: "Online", color: "var(--color-accent-green)" };
  }
  if (user.seconds_ago === null) {
    return { text: "Chưa hoạt động", color: "var(--color-muted)" };
  }
  const recent = user.seconds_ago < 3600;
  return {
    text: relTime(user.last_seen),
    color: recent ? "var(--color-accent-yellow)" : "var(--color-muted)",
  };
}

/* ── Stat strip ────────────────────────────────────────────── */

function StatStrip({
  items,
}: {
  items: { label: string; value: number; color: string }[];
}) {
  return (
    <div className="flex gap-2 overflow-x-auto chip-scroll md:grid md:grid-cols-6 md:overflow-visible">
      {items.map((item) => (
        <div
          key={item.label}
          className="snap-start shrink-0 min-h-11 rounded-xl px-3 py-2.5 md:px-4 md:py-3"
          style={{
            background: "var(--color-surface)",
            border: "1px solid var(--color-border)",
            boxShadow: "var(--shadow-card)",
            borderTop: `3px solid ${item.color}`,
          }}
        >
          <div
            className="text-lg font-bold tabular-nums leading-none md:text-2xl"
            style={{ color: "var(--color-primary)" }}
          >
            {item.value}
          </div>
          <div
            className="mt-1 text-xs whitespace-nowrap md:whitespace-normal"
            style={{ color: "var(--color-muted)" }}
          >
            {item.label}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ── Order row ─────────────────────────────────────────────── */

function OrderRow({ t }: { t: Tracking }) {
  const [copied, setCopied] = useState(false);
  const named = Boolean((t.nickname || "").trim());

  return (
    <div
      className="rounded-xl p-3"
      style={{
        background: "var(--color-surface)",
        border: "1px solid var(--color-border)",
        boxShadow: "var(--shadow-card)",
        opacity: t.is_archived ? 0.55 : 1,
      }}
    >
      <div className="flex items-start justify-between gap-2 mb-1">
        <div
          className="text-sm font-semibold break-words"
          style={{ color: named ? "var(--color-primary)" : "var(--color-muted)" }}
        >
          {orderTitle(t)}
        </div>
        <span className="text-xs shrink-0 tabular-nums" style={{ color: "var(--color-muted)" }}>
          #{t.display_id}
        </span>
      </div>

      <button
        onClick={() => {
          navigator.clipboard.writeText(t.tracking_code);
          setCopied(true);
          setTimeout(() => setCopied(false), 1200);
        }}
        className="font-mono text-sm text-left break-all hover:underline"
        style={{ color: "var(--color-accent-blue)" }}
        title="Bấm để copy mã vận đơn"
      >
        {t.tracking_code}
      </button>
      {copied && (
        <span className="ml-2 text-xs font-medium" style={{ color: "var(--color-accent-green)" }}>
          Đã copy
        </span>
      )}

      <div className="flex items-center gap-1.5 flex-wrap mt-2">
        <span
          className="text-xs px-1.5 py-0.5 rounded font-medium"
          style={{
            background: t.carrier === "ghn" ? "#FEE2E2" : "#FEF3C7",
            color: t.carrier === "ghn" ? "#B91C1C" : "#B45309",
          }}
        >
          {carrierDisplay(t.carrier)}
        </span>
        <StatusBadge tracking={t} size="sm" />
        {t.is_archived && (
          <span
            className="text-xs px-1.5 py-0.5 rounded"
            style={{ background: "var(--color-border)", color: "var(--color-muted)" }}
          >
            Đã ẩn
          </span>
        )}
        {t.last_status_time && (
          <span className="text-xs" style={{ color: "var(--color-muted)" }}>
            {t.last_status_time}
          </span>
        )}
        <span className="text-xs" style={{ color: "var(--color-muted)" }}>
          Tra {relTime(t.last_checked_at)}
        </span>
      </div>
    </div>
  );
}

/* ── User card ─────────────────────────────────────────────── */

function UserCard({ user }: { user: UserRow }) {
  const [expanded, setExpanded] = useState(false);
  const [filterCarrier, setFilterCarrier] = useState<"all" | "ghn" | "spx">("all");
  const [filterStatus, setFilterStatus] = useState<"all" | "active" | "archived">("active");
  const [searchCode, setSearchCode] = useState("");
  const presence = presenceText(user);

  const activeTrackings = user.trackings.filter((t) => !t.is_archived);
  const preview = activeTrackings.slice(0, 2);
  const previewExtra = activeTrackings.length - preview.length;

  const filteredTrackings = useMemo(() => {
    return user.trackings.filter((t) => {
      if (filterCarrier !== "all" && t.carrier !== filterCarrier) return false;
      if (filterStatus === "active" && t.is_archived) return false;
      if (filterStatus === "archived" && !t.is_archived) return false;
      if (searchCode) {
        const q = searchCode.toLowerCase();
        if (!t.tracking_code.toLowerCase().includes(q) && !(t.nickname || "").toLowerCase().includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [user.trackings, filterCarrier, filterStatus, searchCode]);

  const daysSinceSignup = Math.floor((Date.now() - new Date(user.created_at).getTime()) / 86400000);

  return (
    <div
      className="rounded-2xl overflow-hidden"
      style={{
        background: "var(--color-surface)",
        border: "1px solid var(--color-border)",
        boxShadow: "var(--shadow-card)",
      }}
    >
      <button
        className="w-full px-4 py-3.5 flex items-start gap-3 text-left"
        onClick={() => setExpanded(!expanded)}
        aria-expanded={expanded}
      >
        <div
          className="w-9 h-9 rounded-xl flex items-center justify-center text-sm font-bold text-white shrink-0"
          style={{ background: user.is_online ? "var(--color-accent-green)" : "#94A3B8" }}
        >
          {user.email.charAt(0).toUpperCase()}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-sm truncate" style={{ color: "var(--color-primary)" }}>
              {user.email}
            </span>
            <span className="text-xs shrink-0" style={{ color: "var(--color-muted)" }}>
              {expanded ? "Thu gọn" : "Mở"}
            </span>
          </div>

          <div className="flex items-center gap-2 flex-wrap mt-1">
            <span className="inline-flex items-center gap-1.5 text-xs" style={{ color: presence.color }}>
              <span
                className={`w-1.5 h-1.5 rounded-full ${user.is_online ? "pulse-dot" : ""}`}
                style={{ background: presence.color }}
              />
              {presence.text}
            </span>
            <span className="text-xs" style={{ color: "var(--color-muted)" }}>
              Tham gia {fmtDate(user.created_at)} · {daysSinceSignup}d
            </span>
          </div>

          <div className="text-xs mt-1.5" style={{ color: "var(--color-secondary)" }}>
            {user.trackings_active} đang theo dõi
            <span style={{ color: "var(--color-muted)" }}> · </span>
            {user.stats.in_transit} đang giao
            <span style={{ color: "var(--color-muted)" }}> · </span>
            {user.stats.delivered} đã giao
          </div>

          <div className="text-xs mt-1 truncate" style={{ color: "var(--color-muted)" }}>
            {preview.length === 0
              ? "Không có đơn đang theo dõi"
              : preview.map(orderTitle).join(" · ") + (previewExtra > 0 ? ` · +${previewExtra}` : "")}
          </div>
        </div>
      </button>

      {expanded && (
        <div style={{ borderTop: "1px solid var(--color-border)" }}>
          <div
            className="px-4 py-3 space-y-2"
            style={{ background: "var(--color-bg)", borderBottom: "1px solid var(--color-border)" }}
          >
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium shrink-0 tabular-nums" style={{ color: "var(--color-muted)" }}>
                {filteredTrackings.length}/{user.trackings.length}
              </span>
              <input
                type="text"
                value={searchCode}
                onChange={(e) => setSearchCode(e.target.value)}
                placeholder="Tìm mã, ghi chú"
                className="surface-inset flex-1 min-h-11 rounded-xl px-3 text-base sm:text-sm focus:outline-none"
                style={{ color: "var(--color-primary)", minWidth: 0 }}
              />
            </div>

            <div className="flex gap-1.5 flex-wrap">
              {(["all", "ghn", "spx"] as const).map((c) => (
                <button
                  key={c}
                  onClick={() => setFilterCarrier(c)}
                  className="min-h-11 text-xs px-3 rounded-xl font-medium"
                  style={{
                    background: filterCarrier === c ? "var(--color-accent-blue)" : "var(--color-surface)",
                    color: filterCarrier === c ? "#fff" : "var(--color-secondary)",
                    border: `1px solid ${filterCarrier === c ? "var(--color-accent-blue)" : "var(--color-border)"}`,
                  }}
                >
                  {c === "all" ? "Tất cả hãng" : c.toUpperCase()}
                </button>
              ))}
              {(["active", "archived", "all"] as const).map((s) => (
                <button
                  key={s}
                  onClick={() => setFilterStatus(s)}
                  className="min-h-11 text-xs px-3 rounded-xl font-medium"
                  style={{
                    background: filterStatus === s ? "var(--color-secondary)" : "var(--color-surface)",
                    color: filterStatus === s ? "#fff" : "var(--color-secondary)",
                    border: `1px solid ${filterStatus === s ? "var(--color-secondary)" : "var(--color-border)"}`,
                  }}
                >
                  {s === "active" ? "Đang theo dõi" : s === "archived" ? "Đã ẩn" : "Mọi đơn"}
                </button>
              ))}
            </div>
          </div>

          {filteredTrackings.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm" style={{ color: "var(--color-muted)" }}>
              Không có đơn nào
            </div>
          ) : (
            <div className="p-3 space-y-2">
              {filteredTrackings.map((t) => (
                <OrderRow key={t.id} t={t} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ── Main ──────────────────────────────────────────────────── */

export default function AdminPage() {
  const [secret, setSecret] = useState("");
  const [inputSecret, setInputSecret] = useState("");
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [lastFetched, setLastFetched] = useState<Date | null>(null);
  const [onlineCount, setOnlineCount] = useState(0);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [query, setQuery] = useState("");
  const [listFilter, setListFilter] = useState<UserListFilter>("all");

  const globalStats = useMemo(() => ({
    totalUsers: users.length,
    totalTrackings: users.reduce((a, u) => a + u.trackings_total, 0),
    totalActive: users.reduce((a, u) => a + u.trackings_active, 0),
    totalDelivered: users.reduce((a, u) => a + u.stats.delivered, 0),
    totalInTransit: users.reduce((a, u) => a + u.stats.in_transit, 0),
  }), [users]);

  const visibleUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((user) => {
      if (listFilter === "online" && !user.is_online) return false;
      if (listFilter === "transit" && user.stats.in_transit <= 0) return false;
      if (!q) return true;
      if (user.email.toLowerCase().includes(q)) return true;
      return user.trackings.some((t) =>
        t.tracking_code.toLowerCase().includes(q) ||
        (t.nickname || "").toLowerCase().includes(q)
      );
    });
  }, [users, query, listFilter]);

  const fetchData = useCallback(async (s: string, silent = false) => {
    if (!silent) setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/admin/users?secret=${encodeURIComponent(s)}`);
      const data = await res.json();
      if (!res.ok) { setError(data.error || "Lỗi không xác định"); return; }
      setUsers(data.users);
      setOnlineCount(data.online_count ?? 0);
      setSecret(s);
      setLastFetched(new Date());
    } catch (e) {
      setError(String(e));
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!secret || !autoRefresh) return;
    const t = setInterval(() => fetchData(secret, true), 30_000);
    return () => clearInterval(t);
  }, [secret, autoRefresh, fetchData]);

  if (!secret) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4" style={{ background: "var(--color-bg)" }}>
        <div
          className="surface-float w-full max-w-sm rounded-3xl p-8"
          style={{ border: "1px solid var(--color-border)" }}
        >
          <h1 className="text-lg font-bold" style={{ color: "var(--color-primary)" }}>Admin</h1>
          <p className="text-sm mt-1 mb-6" style={{ color: "var(--color-muted)" }}>
            Nhập mã quản trị để xem người dùng và đơn.
          </p>
          <form onSubmit={(e) => { e.preventDefault(); if (inputSecret) fetchData(inputSecret); }} className="space-y-3">
            <input
              type="password"
              value={inputSecret}
              onChange={(e) => setInputSecret(e.target.value)}
              placeholder="Mã quản trị"
              autoFocus
              className="surface-inset w-full min-h-11 rounded-xl px-4 text-base focus:outline-none"
              style={{ color: "var(--color-primary)" }}
            />
            {error && (
              <p className="text-sm" style={{ color: "var(--color-accent-red)" }}>{error}</p>
            )}
            <button
              type="submit"
              disabled={loading || !inputSecret}
              className="w-full min-h-11 rounded-xl font-semibold text-sm disabled:opacity-40"
              style={{ background: "var(--color-primary)", color: "#fff", boxShadow: "var(--shadow-card)" }}
            >
              {loading ? "Đang xác thực..." : "Vào trang"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const listFilters: { id: UserListFilter; label: string }[] = [
    { id: "all", label: "Tất cả" },
    { id: "online", label: "Online" },
    { id: "transit", label: "Có đơn đang giao" },
  ];

  return (
    <div className="min-h-screen" style={{ background: "var(--color-bg)" }}>
      <header className="sticky top-0 z-30 glass safe-top" style={{ borderBottom: "1px solid var(--color-border)" }}>
        <div className="max-w-6xl mx-auto px-4 min-h-14 py-2 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-sm font-bold leading-none" style={{ color: "var(--color-primary)" }}>
              Admin
            </div>
            <div className="text-xs mt-1 truncate" style={{ color: "var(--color-muted)" }}>
              {onlineCount} online
              {lastFetched && (
                <span> · {lastFetched.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}</span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => setAutoRefresh(!autoRefresh)}
              className="min-h-11 px-3 rounded-xl text-xs font-medium"
              style={{
                background: autoRefresh ? "rgba(22,163,74,0.08)" : "var(--color-surface)",
                color: autoRefresh ? "var(--color-accent-green)" : "var(--color-muted)",
                border: `1px solid ${autoRefresh ? "rgba(22,163,74,0.25)" : "var(--color-border)"}`,
              }}
              aria-pressed={autoRefresh}
            >
              <span className="sm:hidden">{autoRefresh ? "Tự" : "Tắt"}</span>
              <span className="hidden sm:inline">{autoRefresh ? "Tự làm mới" : "Đã tắt"}</span>
            </button>
            <button
              onClick={() => fetchData(secret)}
              disabled={loading}
              className="min-h-11 px-3 rounded-xl text-xs font-medium disabled:opacity-50"
              style={{
                background: "var(--color-surface)",
                border: "1px solid var(--color-border)",
                color: "var(--color-secondary)",
                boxShadow: "var(--shadow-card)",
              }}
            >
              <span className="sm:hidden">{loading ? "..." : "Mới"}</span>
              <span className="hidden sm:inline">{loading ? "Đang tải" : "Làm mới"}</span>
            </button>
            <button
              onClick={() => { setSecret(""); setUsers([]); setQuery(""); }}
              className="min-h-11 px-3 rounded-xl text-xs font-medium"
              style={{
                background: "var(--color-surface)",
                border: "1px solid var(--color-border)",
                color: "var(--color-accent-red)",
              }}
            >
              <span className="sm:hidden">Thoát</span>
              <span className="hidden sm:inline">Đăng xuất</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-4 space-y-4">
        <StatStrip
          items={[
            { label: "Online", value: onlineCount, color: "var(--color-accent-green)" },
            { label: "Users", value: globalStats.totalUsers, color: "var(--color-primary)" },
            { label: "Tổng đơn", value: globalStats.totalTrackings, color: "#64748B" },
            { label: "Đang theo dõi", value: globalStats.totalActive, color: "var(--color-accent-blue)" },
            { label: "Đang giao", value: globalStats.totalInTransit, color: "#2563EB" },
            { label: "Đã giao", value: globalStats.totalDelivered, color: "var(--color-accent-green)" },
          ]}
        />

        <div className="space-y-3">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm email, mã vận đơn, ghi chú"
            className="surface-inset w-full min-h-11 rounded-xl px-4 text-base sm:text-sm focus:outline-none"
            style={{ color: "var(--color-primary)" }}
            aria-label="Tìm người dùng hoặc đơn"
          />
          <div className="flex gap-1.5 overflow-x-auto chip-scroll">
            {listFilters.map((item) => (
              <button
                key={item.id}
                onClick={() => setListFilter(item.id)}
                className="shrink-0 min-h-11 px-3 rounded-xl text-xs font-medium"
                style={{
                  background: listFilter === item.id ? "var(--color-primary)" : "var(--color-surface)",
                  color: listFilter === item.id ? "#fff" : "var(--color-secondary)",
                  border: `1px solid ${listFilter === item.id ? "var(--color-primary)" : "var(--color-border)"}`,
                  boxShadow: listFilter === item.id ? "var(--shadow-card)" : undefined,
                }}
                aria-pressed={listFilter === item.id}
              >
                {item.label}
              </button>
            ))}
          </div>
          <p className="text-xs px-1" style={{ color: "var(--color-muted)" }}>
            {visibleUsers.length} người
          </p>
        </div>

        {loading && users.length === 0 ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => <div key={i} className="rounded-2xl h-24 skeleton" />)}
          </div>
        ) : visibleUsers.length === 0 ? (
          <div
            className="rounded-2xl p-10 text-center"
            style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)" }}
          >
            <p className="text-sm" style={{ color: "var(--color-muted)" }}>
              {users.length === 0 ? "Không có dữ liệu" : "Không có người khớp bộ lọc"}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {visibleUsers.map((user) => <UserCard key={user.id} user={user} />)}
          </div>
        )}
      </main>
    </div>
  );
}
