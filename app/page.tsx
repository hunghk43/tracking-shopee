"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import type { Tracking, TrackingStats, TrackResult, FilterMode, Carrier } from "@/types";
import { openGhnTracking } from "@/components/GhnVerifyFields";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/useToast";
import { isStatusCancelled, isStatusReturned } from "@/lib/tracker";

import AppIcon from "@/components/AppIcon";
import StatsBar from "@/components/StatsBar";
import TrackingCard from "@/components/TrackingCard";
import TrackingDetail from "@/components/TrackingDetail";
import AddTrackingModal from "@/components/AddTrackingModal";
import QuickTrackModal from "@/components/QuickTrackModal";
import DeleteConfirmModal from "@/components/DeleteConfirmModal";
import ToastContainer from "@/components/Toast";
import PushNotificationBtn from "@/components/PushNotificationBtn";
import CronStatusBar from "@/components/CronStatusBar";
import BulkToolbar, { exportTrackingsCSV } from "@/components/BulkToolbar";
import BottomNav from "@/components/BottomNav";
import EmptyState from "@/components/EmptyState";
import { useFaviconBadge } from "@/hooks/useFaviconBadge";
import { usePresence } from "@/hooks/usePresence";

const MAX_TRACKINGS = 500;

function usePullToRefresh(onRefresh: () => void) {
  const startY = useRef(0);
  const pulling = useRef(false);
  const pullDistanceRef = useRef(0);
  const [pullDistance, setPullDistance] = useState(0);
  const THRESHOLD = 70;
  const onRefreshRef = useRef(onRefresh);
  onRefreshRef.current = onRefresh;

  useEffect(() => {
    const onTouchStart = (e: TouchEvent) => {
      if (window.scrollY === 0) { startY.current = e.touches[0].clientY; pulling.current = true; }
    };
    const onTouchMove = (e: TouchEvent) => {
      if (!pulling.current) return;
      const dist = Math.max(0, Math.min(e.touches[0].clientY - startY.current, 110));
      pullDistanceRef.current = dist;
      setPullDistance(dist);
    };
    const onTouchEnd = () => {
      if (pulling.current && pullDistanceRef.current >= THRESHOLD) onRefreshRef.current();
      pullDistanceRef.current = 0; setPullDistance(0); pulling.current = false;
    };
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("touchend", onTouchEnd);
    return () => {
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
    };
  }, []);

  return { pullDistance, threshold: THRESHOLD };
}

function useLastUpdated() {
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [display, setDisplay] = useState("");
  const update = useCallback(() => setLastUpdated(new Date()), []);

  useEffect(() => {
    if (!lastUpdated) return;
    const fmt = () => {
      const s = Math.floor((Date.now() - lastUpdated.getTime()) / 1000);
      if (s < 60) setDisplay(`${s}s trước`);
      else if (s < 3600) setDisplay(`${Math.floor(s / 60)}p trước`);
      else setDisplay(lastUpdated.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }));
    };
    fmt();
    const t = setInterval(fmt, 15000);
    return () => clearInterval(t);
  }, [lastUpdated]);

  return { display, update };
}

/* ── Skeleton Cards ─────────────────────────────────────────── */
function SkeletonCard() {
  return (
    <div
      className="p-3.5 rounded-xl"
      style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}
    >
      <div className="flex items-start gap-2.5">
        <div className="flex-1 space-y-2">
          <div className="flex items-center gap-1.5">
            <div className="skeleton h-3 w-6 rounded" />
            <div className="skeleton h-3 w-10 rounded" />
            <div className="skeleton h-5 w-16 rounded-full" />
          </div>
          <div className="skeleton h-4 w-44 rounded" />
          <div className="skeleton h-3 w-56 rounded" />
          <div className="skeleton h-3 w-36 rounded" />
        </div>
        <div className="skeleton w-7 h-7 rounded-lg shrink-0" />
      </div>
    </div>
  );
}

/* ── HomePage ───────────────────────────────────────────────── */
export default function HomePage() {
  const { user, loading: authLoading, signOut } = useAuth();
  const router = useRouter();
  const { toasts, addToast, addToastWithAction, removeToast } = useToast();
  const { display: lastUpdatedDisplay, update: markUpdated } = useLastUpdated();
  const { pullDistance, threshold: pullThreshold } = usePullToRefresh(() => loadData());

  const [trackings, setTrackings] = useState<Tracking[]>([]);
  const [stats, setStats] = useState<TrackingStats>({ total: 0, in_transit: 0, delivered: 0, cancelled: 0, returned: 0 });
  const [filter, setFilter] = useState<FilterMode>("all");
  const [carrierFilter, setCarrierFilter] = useState<"all" | "ghn" | "spx">("all");
  const [dataLoading, setDataLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [addModal, setAddModal] = useState(false);
  const [addLoading, setAddLoading] = useState(false);
  const [quickTrackModal, setQuickTrackModal] = useState(false);
  const [selectedTracking, setSelectedTracking] = useState<Tracking | null>(null);
  const [detailResult, setDetailResult] = useState<TrackResult | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [bulkDeleteType, setBulkDeleteType] = useState<"delivered" | "cancelled" | "returned" | null>(null);
  const [bulkDeleteLoading, setBulkDeleteLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [updatedIds, setUpdatedIds] = useState<Set<string>>(new Set());
  const [sortMode, setSortMode] = useState<"default" | "updated" | "created" | "nickname">("default");
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());
  const [showBulkDeleteConfirm, setShowBulkDeleteConfirm] = useState(false);
  const [bulkDeleteCheckedLoading, setBulkDeleteCheckedLoading] = useState(false);
  const [notifyOpen, setNotifyOpen] = useState(false);
  const detailPanelRef = useRef<HTMLDivElement>(null);
  const trackingsRef = useRef<Tracking[]>([]);
  const pendingCodeRef = useRef<string | null>(null);

  const userId = user?.id ?? "";
  useFaviconBadge(stats.in_transit);
  usePresence(user?.id, user?.email);

  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(console.error);
  }, []);

  const loadData = useCallback(async (silent = false) => {
    if (!userId) return;
    if (!silent) setRefreshing(true);
    try {
      const res = await fetch(`/api/trackings?user_id=${userId}`);
      if (res.status === 401) { router.push("/login"); return; }
      if (!res.ok) throw new Error("Lỗi tải dữ liệu");
      const data = await res.json();
      const newTrackings: Tracking[] = data.trackings || [];
      const prevList = trackingsRef.current;
      const prevMap = new Map(prevList.map(t => [t.id, t.last_status]));
      const changed = prevList.length
        ? newTrackings.filter(
            t => prevMap.has(t.id) && prevMap.get(t.id) !== t.last_status,
          )
        : [];

      trackingsRef.current = newTrackings;
      setTrackings(newTrackings);
      if (changed.length > 0) {
        const first = changed[0];
        setUpdatedIds(new Set(changed.map(t => t.id)));
        setTimeout(() => setUpdatedIds(new Set()), 3000);
        addToastWithAction(
          "info",
          changed.length === 1
            ? `Đơn #${first.display_id} vừa cập nhật`
            : `${changed.length} đơn vừa cập nhật`,
          changed.length === 1
            ? (first.last_status || undefined)
            : "Chạm Xem để mở đơn mới nhất",
          {
            label: "Xem",
            onClick: () => {
              setSelectedTracking(first);
              setDetailResult(null);
              document
                .getElementById(`tracking-card-${first.id}`)
                ?.scrollIntoView({ behavior: "smooth", block: "center" });
            },
          },
        );
      }

      setStats(data.stats || {});
      markUpdated();
      setSelectedTracking(prev => {
        if (!prev) return null;
        return newTrackings.find((t: Tracking) => t.id === prev.id) || null;
      });
    } catch (e) {
      if (!silent) addToast("error", "Lỗi tải dữ liệu", String(e));
    } finally {
      setDataLoading(false);
      setRefreshing(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  useEffect(() => { if (userId) loadData(); }, [userId, loadData]);

  useEffect(() => {
    trackingsRef.current = trackings;
  }, [trackings]);

  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get("code");
    if (fromUrl) pendingCodeRef.current = fromUrl;

    const onMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; code?: string } | null;
      if (data?.type !== "OPEN_TRACKING" || !data.code) return;
      pendingCodeRef.current = data.code;
      const found = trackingsRef.current.find(
        t => t.tracking_code.toUpperCase() === data.code!.toUpperCase(),
      );
      if (found) {
        pendingCodeRef.current = null;
        setSelectedTracking(found);
        setDetailResult(null);
      }
    };

    navigator.serviceWorker?.addEventListener("message", onMessage);
    return () => navigator.serviceWorker?.removeEventListener("message", onMessage);
  }, []);

  useEffect(() => {
    const code = pendingCodeRef.current;
    if (!code || trackings.length === 0) return;
    const found = trackings.find(
      t => t.tracking_code.toUpperCase() === code.toUpperCase(),
    );
    if (!found) return;
    pendingCodeRef.current = null;
    setSelectedTracking(found);
    setDetailResult(null);
  }, [trackings]);

  useEffect(() => {
    if (!userId) return;
    const t = setInterval(() => loadData(true), 2 * 60 * 1000);
    return () => clearInterval(t);
  }, [userId, loadData]);

  useEffect(() => {
    if (!userId) return;
    const checkAndTriggerCron = async () => {
      if (document.hidden) return;
      try {
        const res = await fetch(`/api/cron/status?user_id=${userId}`);
        if (!res.ok) return;
        const status = await res.json();
        if (!status.last_checked_at) return;
        const minutesSinceLastCheck = (Date.now() - new Date(status.last_checked_at).getTime()) / 60000;
        const interval = Number(status.interval_minutes) || 15;
        if (minutesSinceLastCheck >= interval + 3 && status.active_count > 0) {
          const cronRes = await fetch("/api/cron/check-trackings");
          if (cronRes.ok) await loadData(true);
        }
      } catch { /* ignore */ }
    };
    checkAndTriggerCron();
    const t = setInterval(checkAndTriggerCron, 3 * 60 * 1000);
    const onVisibilityChange = () => { if (!document.hidden) checkAndTriggerCron(); };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", onVisibilityChange); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  /* ── Filtering & sorting ──────────────────────────────────── */
  const filteredTrackings = trackings.filter((t) => {
    if (carrierFilter !== "all" && t.carrier !== carrierFilter) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      if (
        !t.tracking_code.toLowerCase().includes(q) &&
        !(t.nickname || "").toLowerCase().includes(q) &&
        !(t.last_status || "").toLowerCase().includes(q)
      ) return false;
    }
    const s = (t.last_status || "").toLowerCase();
    const delivered = t.is_delivered || s.includes("giao hàng thành công") || s.includes("delivered");
    if (filter === "intransit") {
      return !!s && !delivered && !isStatusCancelled(t.last_status) && !isStatusReturned(t.last_status);
    }
    if (filter === "delivered") return delivered;
    if (filter === "cancelled") return !delivered && isStatusCancelled(t.last_status);
    if (filter === "returned") {
      return !delivered && !isStatusCancelled(t.last_status) && isStatusReturned(t.last_status);
    }
    return true;
  });

  const sortedTrackings = [...filteredTrackings].sort((a, b) => {
    if (sortMode === "updated") return new Date(b.last_checked_at || 0).getTime() - new Date(a.last_checked_at || 0).getTime();
    if (sortMode === "created") return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    if (sortMode === "nickname") return (a.nickname || a.tracking_code).localeCompare(b.nickname || b.tracking_code, "vi");
    return 0;
  });

  /* ── Bulk selection helpers ───────────────────────────────── */
  const checkedTrackings = sortedTrackings.filter(t => checkedIds.has(t.id));
  const showCheckbox = checkedIds.size > 0;

  function toggleCheck(id: string, checked: boolean) {
    setCheckedIds(prev => {
      const next = new Set(prev);
      checked ? next.add(id) : next.delete(id);
      return next;
    });
  }

  function clearSelection() { setCheckedIds(new Set()); }

  /* ── Handlers ─────────────────────────────────────────────── */
  async function handleAdd(
    carrier: Carrier,
    code: string,
    nickname: string,
  ): Promise<boolean> {
    setAddLoading(true);
    try {
      const res = await fetch("/api/trackings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: userId,
          carrier,
          tracking_code: code,
          nickname: nickname || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) { addToast("error", "Thêm thất bại", data.error); return false; }
      data.existed
        ? addToast("info", "Đã tồn tại", "Mã này đã có (đã khôi phục nếu đã xóa)")
        : addToast("success", `Đã thêm đơn #${data.display_id}`);
      if (data.track_result && data.track_result.ok === false) {
        addToast("error", "Chưa tra được hành trình", data.track_result.error);
      }
      setTrackings(data.trackings || []);
      setStats(data.stats || {});
      markUpdated();
      setAddModal(false);
      if (!data.existed && data.display_id) {
        const newT = (data.trackings as Tracking[]).find((t: Tracking) => t.display_id === data.display_id);
        if (newT) { setSelectedTracking(newT); setDetailResult(data.track_result || null); }
      }
      return true;
    } catch (e) { addToast("error", "Lỗi kết nối", String(e)); return false; }
    finally { setAddLoading(false); }
  }

  async function handleDelete(t: Tracking) {
    const snapshotTrackings = trackings;
    const snapshotStats = stats;
    try {
      const res = await fetch(`/api/trackings/${t.display_id}?user_id=${userId}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) { addToast("error", "Xóa thất bại", data.error); return; }
      setTrackings(data.trackings || []);
      setStats(data.stats || {});
      markUpdated();
      if (selectedTracking?.id === t.id) { setSelectedTracking(null); setDetailResult(null); }
      addToastWithAction("info", `Đã ẩn đơn #${t.display_id}`, t.nickname || t.tracking_code, {
        label: "↩ Hoàn tác",
        onClick: async () => {
          try {
            const reRes = await fetch("/api/trackings", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ user_id: userId, carrier: t.carrier, tracking_code: t.tracking_code, nickname: t.nickname }),
            });
            if (reRes.ok) {
              const reData = await reRes.json();
              setTrackings(reData.trackings || snapshotTrackings);
              setStats(reData.stats || snapshotStats);
              markUpdated();
              addToast("success", `Đã khôi phục đơn #${t.display_id}`);
            } else { addToast("error", "Không thể hoàn tác"); }
          } catch { addToast("error", "Không thể hoàn tác"); }
        },
      });
    } catch (e) { addToast("error", "Lỗi kết nối", String(e)); }
  }

  async function handleDeleteChecked() {
    setBulkDeleteCheckedLoading(true);
    try {
      await Promise.all(
        checkedTrackings.map(t =>
          fetch(`/api/trackings/${t.display_id}?user_id=${userId}`, { method: "DELETE" })
        )
      );
      await loadData(true);
      addToast("success", `Đã ẩn ${checkedTrackings.length} đơn`);
      clearSelection();
    } catch (e) { addToast("error", "Xóa thất bại", String(e)); }
    finally { setBulkDeleteCheckedLoading(false); setShowBulkDeleteConfirm(false); }
  }

  async function handleRefresh(t: Tracking) {
    if (t.carrier === "ghn") {
      openGhnTracking(t.tracking_code);
      return;
    }
    setDetailLoading(true);
    try {
      const res = await fetch(`/api/trackings/${t.display_id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_id: userId }),
      });
      const data = await res.json();
      if (!res.ok) { setDetailResult({ ok: false, error: data.error }); addToast("error", "Tra cứu thất bại", data.error); return; }
      setDetailResult(data.result);
      await loadData(true);
      if (data.result?.ok) addToast("success", "Tra cứu thành công");
      else addToast("error", "Tra cứu thất bại", data.result?.error);
    } catch (e) { addToast("error", "Lỗi kết nối", String(e)); }
    finally { setDetailLoading(false); }
  }

  async function handleEditNote(t: Tracking, newNote: string) {
    try {
      const res = await fetch(`/api/trackings/${t.display_id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_id: userId, nickname: newNote || null }),
      });
      if (!res.ok) { addToast("error", "Cập nhật thất bại"); return; }
      addToast("success", "Đã cập nhật ghi chú");
      await loadData(true);
      setSelectedTracking(prev => prev?.id === t.id ? { ...prev, nickname: newNote || null } : prev);
    } catch (e) { addToast("error", "Lỗi kết nối", String(e)); }
  }

  async function handleBulkDelete(type: "delivered" | "cancelled" | "returned") {
    setBulkDeleteLoading(true);
    try {
      const res = await fetch("/api/trackings/bulk-delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_id: userId, type }),
      });
      const data = await res.json();
      if (!res.ok) { addToast("error", "Xóa thất bại", data.error); return; }
      addToast("success", `Đã ẩn ${data.count} đơn`);
      setTrackings(data.trackings || []);
      setStats(data.stats || {});
      markUpdated();
      const still = (data.trackings as Tracking[]).find((t: Tracking) => t.id === selectedTracking?.id);
      if (!still) { setSelectedTracking(null); setDetailResult(null); }
    } catch (e) { addToast("error", "Lỗi kết nối", String(e)); }
    finally { setBulkDeleteLoading(false); setBulkDeleteType(null); }
  }

  async function handleSignOut() { await signOut(); router.push("/login"); }

  /* ── Auth loading splash ──────────────────────────────────── */
  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--color-bg)" }}>
        <div className="flex flex-col items-center gap-3">
          <AppIcon name="package" size="lg" tile tone="shopee" />
          <div className="w-6 h-6 border-2 rounded-full animate-spin"
            style={{ borderColor: "rgba(59,130,246,0.2)", borderTopColor: "var(--color-accent-blue)" }} />
        </div>
      </div>
    );
  }

  const showPanel = !!selectedTracking;

  /* ── Render ───────────────────────────────────────────────── */
  return (
    <div className="min-h-screen" style={{ background: "var(--color-bg)", paddingBottom: "env(safe-area-inset-bottom, 0px)" }}>
      {/* extra bottom space for BottomNav on mobile */}
      <style>{`@media (max-width: 639px) { main { padding-bottom: 88px !important; } }`}</style>
      <ToastContainer toasts={toasts} onRemove={removeToast} />

      {/* Bulk delete confirmation for checked items */}
      <DeleteConfirmModal
        open={showBulkDeleteConfirm}
        title={`Ẩn ${checkedTrackings.length} đơn đã chọn?`}
        message="Đơn ẩn khỏi danh sách. Thêm lại cùng mã để hiện lại."
        onConfirm={handleDeleteChecked}
        onCancel={() => setShowBulkDeleteConfirm(false)}
        loading={bulkDeleteCheckedLoading}
      />

      {/* Bulk delete by filter */}
      <DeleteConfirmModal
        open={!!bulkDeleteType}
        title={
          bulkDeleteType === "delivered"
            ? `Ẩn ${stats.delivered} đơn đã giao?`
            : bulkDeleteType === "returned"
              ? `Ẩn ${stats.returned} đơn hoàn?`
              : `Ẩn ${stats.cancelled} đơn đã hủy?`
        }
        message="Đơn ẩn khỏi danh sách. Thêm lại cùng mã để hiện lại."
        onConfirm={() => bulkDeleteType && handleBulkDelete(bulkDeleteType)}
        onCancel={() => setBulkDeleteType(null)}
        loading={bulkDeleteLoading}
      />

      <AddTrackingModal open={addModal} onClose={() => setAddModal(false)} onAdd={handleAdd} loading={addLoading} />
      <QuickTrackModal open={quickTrackModal} onClose={() => setQuickTrackModal(false)} onSave={async (c, code) => { setQuickTrackModal(false); await handleAdd(c, code, ""); }} />

      {/* ── HEADER (Shopee style) ─────────────────────────── */}
      <header
        className="sticky top-0 z-30 glass safe-top"
        style={{ borderBottom: "1px solid var(--color-border)" }}
      >
        {/* Shopee orange accent bar */}
        <div style={{ background: "linear-gradient(90deg, var(--color-shopee), #FF6633)", height: "3px" }} />
        <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          {/* Logo */}
          <div className="flex items-center gap-2.5 min-w-0">
            <AppIcon name="package" size="md" tile tone="shopee" />
            <div className="min-w-0">
              <div className="text-sm font-bold leading-none" style={{ color: "var(--color-shopee)" }}>Vận đơn</div>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="text-xs hidden sm:inline" style={{ color: "var(--color-muted)" }}>GHN · SPX</span>
                {lastUpdatedDisplay && (
                  <span className="text-xs" style={{ color: "var(--color-muted)", opacity: 0.6 }}>
                    <span className="hidden sm:inline">· </span>{lastUpdatedDisplay}
                  </span>
                )}
                {refreshing && (
                  <span className="w-2.5 h-2.5 border rounded-full animate-spin"
                    style={{ borderColor: "rgba(59,130,246,0.2)", borderTopColor: "var(--color-accent-blue)" }} />
                )}
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-1.5">
            {userId && <CronStatusBar userId={userId} />}

            <button
              type="button"
              onClick={() => setNotifyOpen(true)}
              className="hidden sm:flex min-h-11 items-center gap-1.5 px-3 rounded-xl text-xs font-medium"
              style={{
                background: "var(--color-surface)",
                border: "1px solid var(--color-border)",
                color: "var(--color-secondary)",
                boxShadow: "var(--shadow-card)",
              }}
              aria-label="Thông báo"
            >
              <AppIcon name="bell" size="sm" />
              <span>Thông báo</span>
            </button>

            <button
              onClick={() => setQuickTrackModal(true)}
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all duration-200 hover:opacity-80"
              style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)", color: "var(--color-secondary)" }}
              aria-label="Tra cứu nhanh"
            >
              <AppIcon name="search" size="sm" />
              <span>Tra nhanh</span>
            </button>

            <button
              onClick={() => loadData()}
              disabled={refreshing}
              className="w-8 h-8 hidden sm:flex items-center justify-center rounded-lg transition-all duration-200 hover:opacity-80 disabled:opacity-50"
              style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)", color: "var(--color-secondary)" }}
              aria-label="Tải lại dữ liệu"
            >
              <AppIcon name="refresh" size="sm" className={refreshing ? "animate-spin" : ""} />
            </button>

            {user?.email?.toLowerCase() === (process.env.NEXT_PUBLIC_ADMIN_EMAIL ?? "hoangkimhung2004@gmail.com").toLowerCase() && (
              <button
                onClick={() => router.push("/admin")}
                className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200 hover:opacity-90"
                style={{ background: "rgba(251,146,60,0.15)", border: "1px solid rgba(251,146,60,0.45)", color: "var(--color-shopee)" }}
                aria-label="Admin Dashboard"
                title="Admin Dashboard"
              >
                <AppIcon name="shield" size="sm" />
                Admin
              </button>
            )}

            <button
              onClick={() => setAddModal(true)}
              disabled={stats.total >= MAX_TRACKINGS}
              className="btn-3d flex items-center justify-center gap-1.5 min-h-11 px-3.5 rounded-xl text-xs font-semibold disabled:opacity-40"
              aria-label="Thêm đơn mới"
            >
              <AppIcon name="plus" size="sm" />
              <span className="hidden sm:inline">Thêm</span>
            </button>

            {/* User menu */}
            <div className="relative">
              <button
                onClick={() => setShowUserMenu(!showUserMenu)}
                className="min-h-11 min-w-11 flex items-center justify-center rounded-xl transition-all duration-200 hover:opacity-80 sm:min-h-8 sm:min-w-8"
                style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)" }}
                title={user?.email}
                aria-label="Menu tài khoản"
                aria-expanded={showUserMenu}
              >
                <span className="text-sm font-bold" style={{ color: "var(--color-accent-blue)" }}>
                  {user?.email?.charAt(0).toUpperCase()}
                </span>
              </button>
              {showUserMenu && (
                <div
                  className="absolute right-0 top-10 w-56 rounded-xl shadow-2xl z-50 overflow-hidden fade-in-scale"
                  style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)", boxShadow: "var(--shadow-panel)", borderRadius: "var(--radius-lg)" }}
                  role="menu"
                >
                  <div className="px-4 py-3" style={{ borderBottom: "1px solid var(--color-border)" }}>
                    <p className="text-xs" style={{ color: "var(--color-muted)" }}>Đăng nhập với</p>
                    <p className="text-sm font-medium truncate" style={{ color: "var(--color-primary)" }}>{user?.email}</p>
                  </div>
                  <button
                    onClick={() => { setShowUserMenu(false); router.push("/settings"); }}
                    className="w-full flex items-center gap-3 px-4 py-3 text-sm text-left transition-colors hover:opacity-80"
                    style={{ color: "var(--color-secondary)" }}
                    role="menuitem"
                  >
                    <AppIcon name="settings" size="sm" />
                    Cài đặt tài khoản
                  </button>
                  {user?.email === process.env.NEXT_PUBLIC_ADMIN_EMAIL && (
                    <button
                      onClick={() => { setShowUserMenu(false); router.push("/admin"); }}
                      className="w-full flex items-center gap-3 px-4 py-3 text-sm text-left transition-colors hover:opacity-80"
                      style={{ color: "var(--color-shopee)", borderTop: "1px solid var(--color-border)" }}
                      role="menuitem"
                    >
                      <AppIcon name="shield" size="sm" />
                      Admin Dashboard
                    </button>
                  )}
                  <button
                    onClick={handleSignOut}
                    className="w-full flex items-center gap-3 px-4 py-3 text-sm text-left transition-colors hover:opacity-80"
                    style={{ color: "var(--color-accent-red)", borderTop: "1px solid var(--color-border)" }}
                    role="menuitem"
                  >
                    <AppIcon name="logout" size="sm" />
                    Đăng xuất
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {showUserMenu && <div className="fixed inset-0 z-20" onClick={() => setShowUserMenu(false)} aria-hidden="true" />}

      {/* ── MAIN ─────────────────────────────────────────────── */}
      <main className="max-w-7xl mx-auto px-4 py-4">
        {/* Pull-to-refresh indicator */}
        {pullDistance > 0 && (
          <div
            className="fixed top-14 left-1/2 -translate-x-1/2 z-30 pointer-events-none transition-all duration-100"
            style={{ opacity: Math.min(1, pullDistance / pullThreshold) }}
          >
            <div
              className="flex items-center gap-2 px-4 py-2 rounded-full shadow-lg text-xs"
              style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)", color: "var(--color-secondary)" }}
            >
              <span
                className="inline-flex transition-transform duration-100"
                style={{ transform: `rotate(${Math.min(180, (pullDistance / pullThreshold) * 180)}deg)` }}
              >
                <AppIcon name="refresh" size="sm" />
              </span>
              {pullDistance >= pullThreshold ? "Thả để làm mới" : "Kéo để làm mới"}
            </div>
          </div>
        )}

        {/* Stats — hidden on phones while a parcel is open, so the detail starts under the header */}
        <div className={`mb-4 ${showPanel ? "hidden lg:block" : ""}`}>
          <StatsBar stats={stats} filter={filter} onFilter={(f) => { setFilter(f); setSelectedTracking(null); setDetailResult(null); }} />
        </div>

        {/* Capacity bar */}
        <div className={`mb-4 flex items-center gap-3 px-1 ${showPanel ? "hidden lg:block" : ""}`}>
          <div className="flex-1 h-1 rounded-full overflow-hidden" style={{ background: "var(--color-surface)" }}>
            <div
              className="h-full rounded-full transition-all duration-700"
              style={{
                width: `${Math.min(100, (stats.total / MAX_TRACKINGS) * 100)}%`,
                background: stats.total / MAX_TRACKINGS > 0.85 ? "var(--color-accent-orange)" : "var(--color-accent-blue)",
              }}
            />
          </div>
          <span className="text-xs shrink-0 tabular-nums" style={{ color: "var(--color-muted)" }}>
            {stats.total}/{MAX_TRACKINGS}
          </span>
        </div>

        {/* Layout: list + optional detail panel */}
        <div className="flex gap-4 items-start">
          {/* ── List column ──────────────────────────────────── */}
          <div className={`${showPanel ? "hidden lg:block lg:w-[380px] xl:w-[420px] shrink-0" : "w-full"}`}>
            {/* SearchBar */}
            <div className="relative mb-3">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: "var(--color-muted)" }}>
                <AppIcon name="search" size="sm" />
              </span>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm mã vận đơn, ghi chú, trạng thái…"
                className="surface-inset w-full min-h-11 rounded-xl px-4 py-2.5 pl-9 text-base sm:text-sm focus:outline-none transition-all duration-200"
                style={{
                  borderColor: searchQuery ? "var(--color-accent-blue)" : undefined,
                  color: "var(--color-primary)",
                }}
                aria-label="Tìm kiếm đơn hàng"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-base leading-none transition-colors hover:opacity-80"
                  style={{ color: "var(--color-muted)" }}
                  aria-label="Xóa tìm kiếm"
                >
                  ×
                </button>
              )}
            </div>

            {/* Filter row: sort + bulk delete */}
            <div className="flex gap-2 mb-3 flex-nowrap overflow-x-auto chip-scroll">
              <select
                value={carrierFilter}
                onChange={(e) => setCarrierFilter(e.target.value as "all" | "ghn" | "spx")}
                className="surface-inset shrink-0 min-h-11 rounded-xl px-3 text-base sm:text-sm focus:outline-none cursor-pointer"
                style={{ color: "var(--color-secondary)" }}
                aria-label="Lọc theo hãng"
              >
                <option value="all">Tất cả hãng</option>
                <option value="ghn">GHN</option>
                <option value="spx">SPX</option>
              </select>

              <select
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as typeof sortMode)}
                className="surface-inset shrink-0 min-h-11 rounded-xl px-3 text-base sm:text-sm focus:outline-none cursor-pointer"
                style={{ color: "var(--color-secondary)" }}
                aria-label="Sắp xếp đơn hàng"
              >
                <option value="default">Mặc định</option>
                <option value="updated">Mới cập nhật</option>
                <option value="created">Mới thêm</option>
                <option value="nickname">Tên A-Z</option>
              </select>

              {filter === "delivered" && stats.delivered > 0 && (
                <button
                  onClick={() => setBulkDeleteType("delivered")}
                  className="shrink-0 min-h-11 px-3 rounded-xl text-xs font-medium"
                  style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.2)", color: "var(--color-accent-red)" }}
                >
                  Ẩn tất cả đã giao
                </button>
              )}
              {filter === "cancelled" && stats.cancelled > 0 && (
                <button
                  onClick={() => setBulkDeleteType("cancelled")}
                  className="shrink-0 min-h-11 px-3 rounded-xl text-xs font-medium"
                  style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.2)", color: "var(--color-accent-red)" }}
                >
                  Ẩn tất cả đã hủy
                </button>
              )}
              {filter === "returned" && stats.returned > 0 && (
                <button
                  onClick={() => setBulkDeleteType("returned")}
                  className="shrink-0 min-h-11 px-3 rounded-xl text-xs font-medium"
                  style={{ background: "rgba(217,119,6,0.08)", border: "1px solid rgba(217,119,6,0.25)", color: "var(--color-accent-yellow)" }}
                >
                  Ẩn tất cả hoàn hàng
                </button>
              )}
            </div>

            {/* Result count */}
            {sortedTrackings.length > 0 && (
              <p className="text-xs mb-2 px-1" style={{ color: "var(--color-muted)", opacity: 0.6 }}>
                {sortedTrackings.length} đơn
                {searchQuery ? ` · "${searchQuery}"` : ""}
                {carrierFilter !== "all" ? ` · ${carrierFilter.toUpperCase()}` : ""}
                {sortMode !== "default" ? ` · ${sortMode === "updated" ? "mới cập nhật" : sortMode === "created" ? "mới thêm" : "A-Z"}` : ""}
              </p>
            )}

            {/* List */}
            {dataLoading ? (
              <div className="space-y-2">
                {[1, 2, 3, 4].map(i => <SkeletonCard key={i} />)}
              </div>
            ) : sortedTrackings.length === 0 ? (
              stats.total === 0 ? (
                <EmptyState
                  illustration="package"
                  headline="Chưa có đơn nào"
                  subtext="Thêm mã vận đơn đầu tiên để bắt đầu theo dõi hành trình giao hàng."
                  cta={{ label: "Thêm đơn đầu tiên", onClick: () => setAddModal(true) }}
                  secondaryCta={{ label: "Tra cứu nhanh", onClick: () => setQuickTrackModal(true), variant: "secondary" }}
                />
              ) : (
                <EmptyState
                  illustration="search"
                  headline={searchQuery ? `Không tìm thấy "${searchQuery}"` : "Không có đơn trong bộ lọc này"}
                  subtext={searchQuery ? "Thử tìm với mã vận đơn, ghi chú hoặc trạng thái khác." : "Chuyển sang bộ lọc khác để xem đơn hàng."}
                  cta={searchQuery
                    ? { label: "Xóa tìm kiếm", onClick: () => setSearchQuery(""), variant: "secondary" }
                    : { label: "Xem tất cả", onClick: () => setFilter("all"), variant: "secondary" }
                  }
                />
              )
            ) : (
              <div className="space-y-2.5">
                {sortedTrackings.map((t, i) => (
                  <div
                    key={t.id}
                    id={`tracking-card-${t.id}`}
                    className={`tracking-row group relative rounded-xl cursor-pointer ${i < 8 ? "fade-in" : ""} ${updatedIds.has(t.id) ? "tracking-updated" : ""}`}
                    style={{
                      animationDelay: i < 8 ? `${i * 30}ms` : undefined,
                      background: selectedTracking?.id === t.id ? "#FFF1EE" : "var(--color-card)",
                      border: `1px solid ${selectedTracking?.id === t.id ? "var(--color-shopee)" : "var(--color-border)"}`,
                      boxShadow: selectedTracking?.id === t.id ? "var(--shadow-panel)" : undefined,
                    }}
                    onClick={() => {
                      if (selectedTracking?.id !== t.id) {
                        setSelectedTracking(t);
                        setDetailResult(null);
                      }
                      window.scrollTo({ top: 0, behavior: "smooth" });
                      detailPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                    }}
                  >
                    <TrackingCard
                      tracking={t}
                      onClick={() => {}}
                      onDelete={(e) => { e.stopPropagation(); handleDelete(t); }}
                      onCopy={() => addToast("info", "Đã copy mã")}
                      onRefresh={(e) => {
                        e.stopPropagation();
                        if (t.carrier === "ghn") {
                          openGhnTracking(t.tracking_code);
                          return;
                        }
                        if (selectedTracking?.id === t.id) handleRefresh(t);
                        else { setSelectedTracking(t); setDetailResult(null); }
                      }}
                      onEditNote={(e) => { e.stopPropagation(); setSelectedTracking(t); }}
                      selected={selectedTracking?.id === t.id}
                      checked={checkedIds.has(t.id)}
                      onCheck={(checked) => toggleCheck(t.id, checked)}
                      showCheckbox={showCheckbox}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* ── Detail panel ─────────────────────────────────── */}
          {showPanel && (
            <div
              ref={detailPanelRef}
              className="surface-float flex-1 min-w-0 w-full max-lg:min-h-[calc(100vh-140px)] rounded-2xl overflow-visible lg:sticky lg:top-[60px] lg:flex lg:flex-col lg:h-[calc(100vh-76px)] lg:max-h-[calc(100vh-76px)] lg:overflow-hidden lg:slide-in-right slide-in-up"
              style={{
                background: "var(--color-surface)",
                border: "1px solid var(--color-border)",
                boxShadow: "var(--shadow-panel)",
              }}
            >
              <TrackingDetail
                tracking={selectedTracking!}
                result={detailResult}
                loading={detailLoading}
                onRefresh={() => handleRefresh(selectedTracking!)}
                onDelete={() => selectedTracking && handleDelete(selectedTracking)}
                onEditNote={(note) => handleEditNote(selectedTracking!, note)}
                onClose={() => { setSelectedTracking(null); setDetailResult(null); }}
              />
            </div>
          )}
        </div>
      </main>

      {/* Bulk action toolbar */}
      <BulkToolbar
        selectedItems={checkedTrackings}
        onClearSelection={clearSelection}
        onDeleteSelected={() => setShowBulkDeleteConfirm(true)}
        onExportCSV={() => { exportTrackingsCSV(checkedTrackings); addToast("success", `Đã xuất ${checkedTrackings.length} đơn`); }}
      />

      {userId && (
        <PushNotificationBtn
          userId={userId}
          open={notifyOpen}
          onClose={() => setNotifyOpen(false)}
          onToast={addToast}
        />
      )}

      {/* Bottom Nav (mobile only) */}
      <BottomNav
        onOpenTrackings={() => { setSelectedTracking(null); setDetailResult(null); }}
        onOpenQuickTrack={() => setQuickTrackModal(true)}
        onOpenAdd={() => setAddModal(true)}
        onOpenNotifications={() => setNotifyOpen(true)}
        onOpenSettings={() => router.push("/settings")}
        onOpenAdmin={() => router.push("/admin")}
        isAdmin={user?.email?.toLowerCase() === (process.env.NEXT_PUBLIC_ADMIN_EMAIL ?? "hoangkimhung2004@gmail.com").toLowerCase()}
        activeTab={showPanel ? "trackings" : "trackings"}
      />
    </div>
  );
}
