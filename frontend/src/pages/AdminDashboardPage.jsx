import { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { useSystemDialog } from '../context/SystemDialogContext';
import { itemService } from '../services/itemService';
import { compressImage } from '../utils/imageCompressor';
import {
  ShieldAlert,
  FileText,
  Package,
  AlertTriangle,
  Mail,
  RefreshCw,
  Search,
  CheckCircle,
  Send,
  X,
  Lock,
  Download,
  Camera,
  CalendarClock
} from 'lucide-react';
import ScrollReveal from '../components/ScrollReveal';

export default function AdminDashboardPage({
  initialTab = null,
  targetDisputeId = null,
  dispatchKey = null
} = {}) {
  const { user, role } = useAuth();
  const { showToast, showAlert, showConfirm } = useSystemDialog();

  const [activeTab, setActiveTab] = useState(
    initialTab && ['disputes', 'items', 'reports', 'ledger', 'monthly-logs'].includes(initialTab)
      ? initialTab
      : 'disputes'
  ); // 'disputes' | 'items' | 'reports' | 'ledger' | 'monthly-logs'
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [updatingDisputeId, setUpdatingDisputeId] = useState(null);
  const [highlightedDisputeId, setHighlightedDisputeId] = useState(null);
  const handledDispatchKeyRef = useRef(null);

  // Formal Notice Modal State
  const [contactModalOpen, setContactModalOpen] = useState(false);
  const [targetUser, setTargetUser] = useState(null);
  const [referenceItem, setReferenceItem] = useState(null);
  const [noticeType, setNoticeType] = useState('Summon to Campus Security Office');
  const [noticeSubject, setNoticeSubject] = useState('');
  const [noticeMessage, setNoticeMessage] = useState('');
  const [sendingNotice, setSendingNotice] = useState(false);

  // Resolve Dispute & Picture Proof Modal State
  const [resolveModalOpen, setResolveModalOpen] = useState(false);
  const [targetDispute, setTargetDispute] = useState(null);
  const [resolutionNotesInput, setResolutionNotesInput] = useState('');
  const [resolutionProofPhotos, setResolutionProofPhotos] = useState([]);
  const [isCompressingProof, setIsCompressingProof] = useState(false);
  const [submittingResolve, setSubmittingResolve] = useState(false);

  // Read-only Automated Monthly Blast Logs State
  const [monthlyBlastData, setMonthlyBlastData] = useState(null);

  const fetchOverview = useCallback(async (isSilent = false) => {
    if (!isSilent) setLoading(true);
    try {
      const [data, blastRes] = await Promise.all([
        itemService.adminGetOverview(),
        itemService.adminGetMonthlyLogs().catch(() => null)
      ]);
      setOverview(data);
      if (blastRes) setMonthlyBlastData(blastRes);
    } catch (err) {
      if (!isSilent) {
        console.error('Failed to load admin overview:', err);
        showAlert({
          title: 'Overview Fetch Failed',
          message: err.message || 'Could not connect to the backend server. Please verify the backend is running.',
          type: 'error'
        });
      }
    } finally {
      if (!isSilent) setLoading(false);
    }
  }, [showAlert]);

  useEffect(() => {
    if (role === 'admin') {
      fetchOverview(); // initial load

      // Periodic silent background sync every 4s so admin never needs manual refresh
      const interval = setInterval(() => {
        if (document.visibilityState === 'visible') {
          fetchOverview(true);
        }
      }, 4000);

      const handleVisibilityChange = () => {
        if (document.visibilityState === 'visible') {
          fetchOverview(true);
        }
      };
      document.addEventListener('visibilitychange', handleVisibilityChange);

      return () => {
        clearInterval(interval);
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      };
    }
  }, [role, fetchOverview]);

  useEffect(() => {
    if (!dispatchKey || handledDispatchKeyRef.current === dispatchKey) return;
    if (loading || !overview) return;

    handledDispatchKeyRef.current = dispatchKey;

    if (initialTab && ['disputes', 'items', 'reports', 'ledger', 'monthly-logs'].includes(initialTab)) {
      setActiveTab(initialTab);
    }

    if (targetDisputeId) {
      setActiveTab('disputes');
      setHighlightedDisputeId(targetDisputeId);
      setTimeout(() => {
        const el = document.getElementById(`dispute-${targetDisputeId}`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 120);
      setTimeout(() => setHighlightedDisputeId(null), 3500);
    }
  }, [dispatchKey, initialTab, targetDisputeId, loading, overview]);

  // If user is not admin, enforce RBAC protection
  if (role !== 'admin') {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center animate-fadeIn">
        <div className="w-16 h-16 bg-rose-100 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-rose-200 dark:border-rose-900 shadow-xs">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Access Denied (RBAC Protected)</h2>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
          The Admin Dashboard and Inventory Audit Trail are restricted exclusively to authorized <strong>PUP Biñan Campus Security Personnel</strong>.
        </p>
        <div className="mt-6 p-4 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 rounded-xl text-xs text-amber-900 dark:text-amber-200 max-w-sm mx-auto text-left">
          <strong>Authorized Personnel Notice:</strong> Sign in using the official campus security account (<em>security.binan@pup.edu.ph</em> / <em>admin123</em>) to access administrative controls.
        </div>
      </div>
    );
  }

  const foundPosts = overview?.foundPosts || [];
  const lostReports = overview?.lostReports || [];
  const transactions = overview?.transactions || [];
  const disputes = overview?.disputes || [];
  const summary = overview?.summary || {};

  const stats = [
    { label: 'Campus Found Items', count: summary.totalFound ?? foundPosts.length, color: 'text-amber-600', icon: Package },
    { label: 'Student Lost Reports', count: summary.totalLost ?? lostReports.length, color: 'text-rose-600', icon: FileText },
    { label: 'Disputes & Arbitrations', count: summary.totalDisputes ?? disputes.length, color: 'text-blue-600', icon: AlertTriangle },
    { label: 'Reunited at Safe Zones', count: summary.reunitedCount ?? transactions.filter(t => t.completed_at || t.ledger_hash).length, color: 'text-emerald-600', icon: CheckCircle }
  ];

  const openResolveModal = (dispute) => {
    setTargetDispute(dispute);
    setResolutionNotesInput(
      dispute.resolution_notes ||
      `Arbitrated & Resolved by Campus Security (${user?.role === 'admin' ? 'Campus Administrator' : user?.fullName || 'Admin'}).`
    );
    setResolutionProofPhotos([]);
    setResolveModalOpen(true);
  };

  const handleResolutionPhotoUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setIsCompressingProof(true);
    try {
      const compressed = [];
      for (const file of files.slice(0, 4 - resolutionProofPhotos.length)) {
        const dataUrl = await compressImage(file, 1000, 0.78);
        compressed.push(dataUrl);
      }
      setResolutionProofPhotos((prev) => [...prev, ...compressed].slice(0, 4));
    } catch (err) {
      showAlert({
        title: 'Invalid Proof Image',
        message: err.message || 'Please upload valid JPG, PNG, or WebP images under 10MB.',
        type: 'error'
      });
    } finally {
      setIsCompressingProof(false);
      e.target.value = '';
    }
  };

  const handleConfirmResolveWithProof = async (e) => {
    e.preventDefault();
    if (!targetDispute) return;
    if (resolutionProofPhotos.length === 0 && (!targetDispute.attachments || targetDispute.attachments.length === 0)) {
      showAlert({
        title: 'Picture Proof Required',
        message: 'Please upload at least one picture proof of the resolved item so users can see the verified update in the inventory.',
        type: 'warning'
      });
      return;
    }

    setSubmittingResolve(true);
    setUpdatingDisputeId(targetDispute.id);
    try {
      await itemService.adminUpdateDisputeStatus(
        targetDispute.id,
        'Resolved',
        resolutionNotesInput.trim(),
        true,
        resolutionProofPhotos
      );
      showToast(
        'Dispute resolved and picture proof published to the inventory!',
        'success',
        'Dispute Resolved'
      );
      setResolveModalOpen(false);
      fetchOverview(true);
    } catch (err) {
      showAlert({
        title: 'Resolution Error',
        message: err.message || 'Failed to resolve dispute with picture proof.',
        type: 'error'
      });
    } finally {
      setSubmittingResolve(false);
      setUpdatingDisputeId(null);
    }
  };

  const handleDeleteDisputeAttachment = (disputeId, attachmentId) => {
    showConfirm({
      title: 'Delete Resolution Picture Proof?',
      message: 'This will remove the uploaded picture proof from both this dispute record and the public Inventory item.',
      confirmText: 'Delete Photo',
      type: 'danger',
      onConfirm: async () => {
        setUpdatingDisputeId(disputeId);
        try {
          await itemService.adminDeleteDisputeAttachment(disputeId, attachmentId);
          setOverview((prev) => {
            if (!prev) return prev;
            return {
              ...prev,
              disputes: (prev.disputes || []).map((d) =>
                d.id === disputeId
                  ? { ...d, attachments: (d.attachments || []).filter((a) => a.id !== attachmentId) }
                  : d
              )
            };
          });
          showToast('Picture proof removed from dispute and inventory.', 'success', 'Photo Deleted');
          fetchOverview(true);
        } catch (err) {
          showAlert({
            title: 'Delete Failed',
            message: err.message || 'Failed to delete resolution picture proof.',
            type: 'error'
          });
        } finally {
          setUpdatingDisputeId(null);
        }
      }
    });
  };

  // Dispute actions
  const handleUpdateDispute = (disputeId, newStatus, unlockPost = false) => {
    const actionLabel = newStatus === 'Resolved' ? 'Resolve & Reunited' : (newStatus === 'UnderReview' ? 'Mark Under Review' : 'Dismiss Dispute');
    showConfirm({
      title: `${actionLabel}?`,
      message: `Are you sure you want to change this dispute's status to "${newStatus}"? ${unlockPost ? 'The contested post status will also be updated accordingly.' : ''}`,
      confirmText: actionLabel,
      type: newStatus === 'Resolved' ? 'success' : (newStatus === 'Dismissed' ? 'danger' : 'primary'),
      onConfirm: async () => {
        setUpdatingDisputeId(disputeId);
        // Optimistic UI update in local overview state
        setOverview((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            disputes: (prev.disputes || []).map((d) =>
              d.id === disputeId ? { ...d, status: newStatus } : d
            )
          };
        });
        try {
          await itemService.adminUpdateDisputeStatus(disputeId, newStatus, `Arbitrated by Campus Security (${user?.role === 'admin' ? 'Campus Administrator' : user.fullName})`, unlockPost);
          showToast(`Dispute updated to "${newStatus}". Student has been notified.`, 'success', 'Dispute Arbitrated');
          fetchOverview(true);
        } catch (err) {
          showAlert({ title: 'Arbitration Error', message: err.message || 'Failed to update dispute status.', type: 'error' });
          fetchOverview(true);
        } finally {
          setUpdatingDisputeId(null);
        }
      }
    });
  };

  // 1-Click Admin Mark Reunited (for items turned in directly to Campus Security / OSA)
  const handleAdminReuniteItem = (post) => {
    showConfirm({
      title: 'Mark Item as Reunited?',
      message: `Confirm that "${post.item_name}" was surrendered to Campus Security / OSA and verified as returned to its owner?`,
      confirmText: 'Mark Reunited',
      type: 'success',
      onConfirm: async () => {
        try {
          await itemService.adminMarkItemReunited(post.id);
          showToast(`"${post.item_name}" marked as Reunited.`, 'success', 'Item Reunited');
          fetchOverview(true);
        } catch (err) {
          showAlert({
            title: 'Update Failed',
            message: err.message || 'Failed to mark item as reunited.',
            type: 'error'
          });
        }
      }
    });
  };

  // Open Contact User Modal
  const openContactModal = (target, item = null, defaultNotice = 'Administrative Inquiry') => {
    let actualTarget = target;
    if (!actualTarget?.id) {
      const targetUserId = item?.user_id || item?.userId || item?.reported_by_user_id || item?.finder_id;
      if (targetUserId) {
        actualTarget = (overview?.users || []).find((u) => u.id === targetUserId) || actualTarget;
      }
    }

    setTargetUser(actualTarget || null);
    setReferenceItem(item);
    setNoticeType(defaultNotice);
    const itemName = item?.item_name ? ` - Item: "${item.item_name}"` : '';
    setNoticeSubject(`[PUP Biñan Campus Security] ${defaultNotice}${itemName}`);

    if (item?.last_known_location || defaultNotice.includes('Inquiry')) {
      setNoticeMessage(
        `Mabuhay,\n\nThis is an official administrative notice from the PUP Biñan Campus Security Office regarding your lost item report for "${item?.item_name || 'your reported belonging'}" (Report Date: ${item?.created_at ? new Date(item.created_at).toLocaleDateString() : 'Recent'}).\n\nPlease visit the Campus Security Desk on the Ground Floor or check your SEENta portal for matched items and handover coordination.\n\nOffice of Campus Security\nPolytechnic University of the Philippines — Biñan Campus`
      );
    } else {
      setNoticeMessage(
        `Mabuhay,\n\nThis is an official administrative notice from the PUP Biñan Campus Security Office regarding ${item ? `"${item.item_name}"` : 'a campus lost-and-found inquiry'}.\n\nPlease coordinate with the Campus Security Desk on the Ground Floor at your earliest convenience.\n\nOffice of Campus Security\nPolytechnic University of the Philippines — Biñan Campus`
      );
    }
    setContactModalOpen(true);
  };

  const handleSendNotice = async (e) => {
    e.preventDefault();
    if (!targetUser?.id || !noticeMessage.trim()) return;

    setSendingNotice(true);
    try {
      await itemService.adminContactUser({
        userId: targetUser.id,
        subject: noticeSubject.trim(),
        message: noticeMessage.trim(),
        formalNoticeType: noticeType,
        referenceItemId: referenceItem?.id || ''
      });
      showToast(`Formal notice dispatched to ${targetUser.full_name || targetUser.email}.`, 'success', 'Notice Dispatched');
      setContactModalOpen(false);
    } catch (err) {
      showAlert({ title: 'Dispatch Failed', message: err.message || 'Failed to deliver notice.', type: 'error' });
    } finally {
      setSendingNotice(false);
    }
  };

  // Export ledger
  const exportLedgerCSV = () => {
    if (!transactions.length) {
      showAlert({ title: 'No Records', message: 'No turnover transaction ledger records found.', type: 'info' });
      return;
    }
    const headers = ['Transaction ID', 'Item Name', 'Campus Location', 'Finder Name', 'Claimant Name', 'Completed At', 'SHA-256 Signature'];
    const rows = transactions.map((t) => [
      `"${t.id}"`,
      `"${t.post?.item_name || 'N/A'}"`,
      `"${t.campus_location || 'Safe Zone'}"`,
      `"${t.finder?.full_name || 'Finder'}"`,
      `"${t.claimant?.full_name || 'Claimant'}"`,
      `"${t.completed_at || t.created_at || 'N/A'}"`,
      `"${t.ledger_hash || 'Pending'}"`
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const link = document.createElement('a');
    link.href = encodeURI(csvContent);
    link.download = `PUP_Biñan_Campus_Security_Audit_Ledger_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Cryptographic ledger CSV exported.', 'success', 'Export Complete');
  };

  const adminDisplayName = user?.role === 'admin' ? 'Campus Administrator' : (user?.fullName || 'Campus Administrator');

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fadeIn">
      {/* Admin Header Banner */}
      <div className="bg-slate-950 rounded-2xl p-6 sm:p-8 text-white mb-8 border border-slate-800">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Security Inventory, Disputes &amp; Oversight
            </h1>
            <p className="mt-2 text-xs sm:text-sm text-slate-300 leading-relaxed max-w-2xl">
              Logged in as <strong className="text-white">{adminDisplayName}</strong> ({user.studentId || 'Officer ID'}) • Read-only student post oversight, active dispute arbitration, and official summons dispatch.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => fetchOverview()}
              disabled={loading}
              className="px-4 py-2 bg-white/10 hover:bg-white/15 text-white border border-white/15 rounded-full text-xs font-semibold transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh Data</span>
            </button>
            <button
              type="button"
              onClick={exportLedgerCSV}
              className="px-4 py-2 bg-theme hover:bg-theme-hover text-white rounded-full text-xs font-semibold transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Ledger</span>
            </button>
          </div>
        </div>
      </div>

      {/* Metrics Row */}
      <ScrollReveal threshold={0.05} yOffset={16}>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {stats.map((s, idx) => {
            const Icon = s.icon;
            return (
              <div key={idx} className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                    {s.label}
                  </div>
                  <div className={`text-2xl sm:text-3xl font-bold ${s.color}`}>
                    {loading ? '...' : s.count}
                  </div>
                </div>
                <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500">
                  <Icon className="w-4.5 h-4.5" />
                </div>
              </div>
            );
          })}
        </div>
      </ScrollReveal>

      {/* Notice Banner: Admin Read-Only Philosophy */}
      <div className="mb-6 p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200/80 dark:border-amber-900/50 flex items-start gap-3 text-xs text-amber-900 dark:text-amber-200">
        <Lock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
        <div>
          <span className="font-bold">Administrative Safeguard Notice:</span> All item posts and lost reports are strictly student-owned and peer-to-peer managed. Campus Security has complete transparency to oversee all campus records and arbitrate disputed claims, but cannot alter or delete student listings. Use the official <strong>&quot;Contact User&quot;</strong> feature to formally summon students or verify physical custody.
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="flex items-center border-b border-slate-200 dark:border-slate-800 mb-6 overflow-x-auto no-scrollbar">
        {[
          { key: 'disputes', label: 'Disputes & Arbitration Desk', count: disputes.length },
          { key: 'items', label: 'All Found Items', count: foundPosts.length },
          { key: 'reports', label: 'All Lost Reports', count: lostReports.length },
          { key: 'ledger', label: 'Cryptographic Ledger', count: transactions.length },
          { key: 'monthly-logs', label: 'Monthly Blast Logs', count: monthlyBlastData?.logs?.length || 0 }
        ].map((tab, idx) => (
          <div key={tab.key} className="flex items-center shrink-0">
            {idx > 0 && (
              <span className="w-px h-4 bg-slate-200 dark:bg-slate-800 mb-3 mx-1 sm:mx-1.5 shrink-0" aria-hidden="true" />
            )}
            <button
              type="button"
              onClick={() => {
                setActiveTab(tab.key);
                setSearchQuery('');
              }}
              className={`relative pb-3 px-3 sm:px-4 text-xs sm:text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === tab.key
                  ? 'text-slate-900 dark:text-white'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-[11px] px-1.5 py-0.2 rounded-full tabular-nums ${
                  activeTab === tab.key
                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-bold'
                    : 'bg-slate-100/70 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 font-medium'
                }`}
              >
                {tab.count}
              </span>
              {activeTab === tab.key && (
                <span className="absolute bottom-0 left-2 right-2 h-0.5 bg-theme rounded-full" />
              )}
            </button>
          </div>
        ))}
      </div>

      {/* Search Bar */}
      <div className="mb-6 flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={`Search across ${
              activeTab === 'monthly-logs'
                ? 'monthly blast logs'
                : activeTab === 'disputes'
                ? 'disputes'
                : activeTab === 'items'
                ? 'found items'
                : activeTab === 'reports'
                ? 'lost reports'
                : 'transaction ledger'
            }...`}
            className="w-full pl-10 pr-4 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-theme/30"
          />
        </div>
      </div>

      {/* ================= TAB 1: DISPUTES & ARBITRATION ================= */}
      {activeTab === 'disputes' && (
        <div className="space-y-4">
          {disputes.length === 0 ? (
            <div className="p-12 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 text-slate-500 text-xs">
              <CheckCircle className="w-10 h-10 text-emerald-500 mx-auto mb-2 opacity-80" />
              <p className="font-bold text-slate-800 dark:text-slate-200">No active disputes reported</p>
              <p className="text-[11px] mt-1">All campus ownership handovers are proceeding without contest.</p>
            </div>
          ) : (
            disputes
              .filter((d) => {
                if (!searchQuery) return true;
                const q = searchQuery.toLowerCase();
                return (
                  d.post?.item_name?.toLowerCase().includes(q) ||
                  d.reason?.toLowerCase().includes(q) ||
                  d.reporter?.full_name?.toLowerCase().includes(q) ||
                  d.reporter?.student_id?.toLowerCase().includes(q)
                );
              })
              .map((d) => (
                <div
                  key={d.id}
                  id={`dispute-${d.id}`}
                  className={`p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-4 transition-all duration-300 ${
                    highlightedDisputeId === d.id ? 'ring-4 ring-rose-500/80 shadow-xl' : ''
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                    <div>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                        Disputed Item: {d.post?.item_name || 'Contested Post'}
                      </h4>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Filed on {new Date(d.created_at).toLocaleString()} • Case ID: <span className="font-mono">{d.id}</span>
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[10px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider ${
                          d.status === 'Resolved'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : d.status === 'Dismissed'
                            ? 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                            : d.status === 'UnderReview'
                            ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                            : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                        }`}
                      >
                        {d.status}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 space-y-1">
                      <span className="font-bold text-slate-700 dark:text-slate-300">Contesting Reporter (Student):</span>
                      <p className="text-slate-900 dark:text-white font-medium">
                        {d.reporter?.full_name || 'Student Reporter'} ({d.reporter?.student_id || 'ID N/A'})
                      </p>
                      <p className="text-[11px] text-slate-500">{d.reporter?.email}</p>
                    </div>

                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 space-y-1">
                      <span className="font-bold text-slate-700 dark:text-slate-300">Item Location / Custody:</span>
                      <p className="text-slate-900 dark:text-white font-medium">
                        {d.post?.location_found || 'Campus Grounds'}
                      </p>
                      <p className="text-[11px] text-slate-500">Post Status: <strong>{d.post?.status || 'Unknown'}</strong></p>
                    </div>
                  </div>

                  <div className="space-y-2 text-xs">
                    <div>
                      <span className="font-bold text-slate-800 dark:text-slate-200">Dispute Reason:</span>
                      <p className="mt-1 p-3 rounded-xl bg-rose-50/50 dark:bg-rose-950/20 text-rose-950 dark:text-rose-200 border border-rose-100 dark:border-rose-900/40">
                        {d.reason}
                      </p>
                    </div>

                    {d.evidence_description && (
                      <div>
                        <span className="font-bold text-slate-800 dark:text-slate-200">Evidence &amp; Ownership Verification Proof:</span>
                        <p className="mt-1 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 font-mono text-[11px]">
                          {d.evidence_description}
                        </p>
                      </div>
                    )}

                    {d.attachments && d.attachments.length > 0 && (
                      <div>
                        <span className="font-bold text-emerald-700 dark:text-emerald-400">Admin Resolution Picture Proofs (Synced to Inventory):</span>
                        <div className="mt-1.5 flex flex-wrap gap-2">
                          {d.attachments.map((att, idx) => (
                            <div key={att.id || idx} className="relative group w-16 h-16">
                              <a
                                href={att.attachment_url}
                                target="_blank"
                                rel="noreferrer"
                                className="block w-full h-full rounded-xl overflow-hidden border border-emerald-200 dark:border-emerald-800 hover:ring-2 hover:ring-emerald-500 transition"
                              >
                                <img
                                  src={att.attachment_url}
                                  alt={`Dispute resolution proof ${idx + 1}`}
                                  className="w-full h-full object-cover"
                                />
                              </a>
                              {att.id && (
                                <button
                                  type="button"
                                  title="Delete picture proof"
                                  disabled={updatingDisputeId === d.id}
                                  onClick={() => handleDeleteDisputeAttachment(d.id, att.id)}
                                  className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-rose-600 hover:bg-rose-700 text-white flex items-center justify-center shadow-sm cursor-pointer disabled:opacity-50 transition"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Admin Actions */}
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => openContactModal(d.reporter, d.post, 'Dispute Arbitration Notice')}
                      className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>Contact / Summon Student</span>
                    </button>

                    <div className="flex flex-wrap items-center gap-2">
                      {d.status !== 'UnderReview' && (
                        <button
                          type="button"
                          disabled={updatingDisputeId === d.id}
                          onClick={() => handleUpdateDispute(d.id, 'UnderReview', false)}
                          className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                        >
                          Mark Under Review
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={updatingDisputeId === d.id}
                        onClick={() => openResolveModal(d)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        <span>{d.status === 'Resolved' ? 'Add / Update Picture Proof' : 'Resolve & Upload Proof'}</span>
                      </button>

                      {d.status !== 'Dismissed' && (
                        <button
                          type="button"
                          disabled={updatingDisputeId === d.id}
                          onClick={() => handleUpdateDispute(d.id, 'Dismissed', false)}
                          className="px-3 py-1.5 rounded-lg bg-slate-300 dark:bg-slate-700 hover:bg-slate-400 text-slate-800 dark:text-slate-200 text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                        >
                          Dismiss Dispute
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))
          )}
        </div>
      )}

      {/* ================= TAB 2: ALL FOUND ITEMS ================= */}
      {activeTab === 'items' && (
        <div className="space-y-3">
          <div className="text-xs text-slate-500 mb-2">
            Showing all student-reported found posts across campus ({foundPosts.length} total).
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {foundPosts
              .filter((p) => {
                if (!searchQuery) return true;
                const q = searchQuery.toLowerCase();
                const finderUser = p.finder || p.user || (overview?.users || []).find((u) => u.id === (p.finder_id || p.finderId));
                const finderName = finderUser?.full_name || finderUser?.fullName || '';
                return (
                  p.item_name?.toLowerCase().includes(q) ||
                  p.category?.toLowerCase().includes(q) ||
                  p.location_found?.toLowerCase().includes(q) ||
                  finderName.toLowerCase().includes(q)
                );
              })
              .map((p) => {
                const finderUser = p.finder || p.user || (overview?.users || []).find((u) => u.id === (p.finder_id || p.finderId));
                const finderName = finderUser?.full_name || finderUser?.fullName || 'Student Finder';
                return (
                  <div
                    key={p.id}
                    className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between space-y-3"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-sm font-bold text-slate-900 dark:text-white line-clamp-1">
                          {p.item_name}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            p.status === 'Reunited'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                              : (p.status === 'UnderReview' || (p.status === 'Disputed' && p.dispute?.status === 'UnderReview'))
                              ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                          }`}
                        >
                          {p.status === 'AvailableForClaim'
                            ? 'Available for Claim'
                            : p.status === 'ClaimUnderReview'
                            ? 'Claim Under Review'
                            : p.status === 'CoordinatingHandover'
                            ? 'Coordinating Handover'
                            : p.status === 'Disputed' && p.dispute?.status === 'UnderReview'
                            ? 'Under Review (Admin)'
                            : p.status}
                        </span>
                      </div>

                      <p className="text-xs text-slate-500 line-clamp-2">
                        {p.description || 'No description provided.'}
                      </p>

                      <div className="text-[11px] text-slate-400 space-y-0.5 pt-1">
                        <div>Category: <strong>{p.category}</strong></div>
                        <div>Found at: <strong>{p.location_found || 'Campus Grounds'}</strong></div>
                        <div>Finder: <strong>{finderName}</strong> {finderUser?.student_id ? `(${finderUser.student_id})` : ''}</div>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[10px] text-slate-400 font-mono">
                        {new Date(p.created_at).toLocaleDateString()}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {p.status !== 'Reunited' && (
                          <button
                            type="button"
                            onClick={() => handleAdminReuniteItem(p)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold flex items-center gap-1 transition cursor-pointer"
                            title="1-click mark reunited (e.g. item turned in to Campus Security / OSA)"
                          >
                            <CheckCircle className="w-3 h-3" />
                            <span>Mark Reunited</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openContactModal(finderUser, p, 'Safe-Exchange Custody Verification')}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-theme hover:text-white text-slate-700 dark:text-slate-300 text-[11px] font-semibold flex items-center gap-1 transition cursor-pointer"
                        >
                          <Mail className="w-3 h-3" />
                          <span>Contact Finder</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* ================= TAB 3: ALL LOST REPORTS ================= */}
      {activeTab === 'reports' && (
        <div className="space-y-3">
          <div className="text-xs text-slate-500 mb-2">
            Showing all student lost item reports ({lostReports.length} total).
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {lostReports
              .filter((r) => {
                if (!searchQuery) return true;
                const q = searchQuery.toLowerCase();
                const reporterUser = r.reporter || r.user || (overview?.users || []).find((u) => u.id === (r.user_id || r.userId));
                const reporterName = reporterUser?.full_name || reporterUser?.fullName || '';
                const locationText = r.last_known_location || r.last_seen_location || '';
                return (
                  r.item_name?.toLowerCase().includes(q) ||
                  r.category?.toLowerCase().includes(q) ||
                  locationText.toLowerCase().includes(q) ||
                  reporterName.toLowerCase().includes(q)
                );
              })
              .map((r) => {
                const reporterUser = r.reporter || r.user || (overview?.users || []).find((u) => u.id === (r.user_id || r.userId));
                const reporterName = reporterUser?.full_name || reporterUser?.fullName || 'Student Reporter';
                const locationText = r.last_known_location || r.last_seen_location || 'Campus Grounds';
                return (
                  <div
                    key={r.id}
                    className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between space-y-3"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-sm font-bold text-slate-900 dark:text-white line-clamp-1">
                          {r.item_name}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            r.status === 'Resolved'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                              : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                          }`}
                        >
                          {r.status || 'Active'}
                        </span>
                      </div>

                      <p className="text-xs text-slate-500 line-clamp-2">
                        {r.description || 'No description provided.'}
                      </p>

                      <div className="text-[11px] text-slate-400 space-y-0.5 pt-1">
                        <div>Category: <strong>{r.category}</strong></div>
                        <div>Last seen: <strong>{locationText}</strong></div>
                        <div>Reporter: <strong>{reporterName}</strong> {reporterUser?.student_id ? `(${reporterUser.student_id})` : ''}</div>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                      <span className="text-[10px] text-slate-400 font-mono">
                        {new Date(r.created_at).toLocaleDateString()}
                      </span>
                      <button
                        type="button"
                        onClick={() => openContactModal(reporterUser, r, 'Official Campus Security Inquiry')}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-theme hover:text-white text-slate-700 dark:text-slate-300 text-[11px] font-semibold flex items-center gap-1 transition cursor-pointer"
                      >
                        <Mail className="w-3 h-3" />
                        <span>Contact Reporter</span>
                      </button>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* ================= TAB 4: CRYPTOGRAPHIC LEDGER ================= */}
      {activeTab === 'ledger' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500">
              Immutable record of peer-to-peer handovers finalized at campus safe zones ({transactions.length} total).
            </span>
            <button
              type="button"
              onClick={exportLedgerCSV}
              className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-800 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300">
                <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Item Name</th>
                    <th className="px-4 py-3">Safe Zone Location</th>
                    <th className="px-4 py-3">Finder</th>
                    <th className="px-4 py-3">Claimant</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Date Completed</th>
                    <th className="px-4 py-3">SHA-256 Ledger Signature</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {transactions.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                        {t.post?.item_name || 'Campus Item'}
                      </td>
                      <td className="px-4 py-3">{t.campus_location || 'Campus Safe Zone'}</td>
                      <td className="px-4 py-3">{t.finder?.full_name || 'Finder'}</td>
                      <td className="px-4 py-3">{t.claimant?.full_name || 'Claimant'}</td>
                      <td className="px-4 py-3">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                          Reunited
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-slate-400">
                        {t.completed_at ? new Date(t.completed_at).toLocaleString() : 'N/A'}
                      </td>
                      <td className="px-4 py-3 font-mono text-[10px] text-slate-500">
                        {t.ledger_hash ? `${t.ledger_hash.substring(0, 16)}...` : 'Pending'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ================= TAB 5: AUTOMATED END-OF-MONTH BLAST LOGS (READ-ONLY) ================= */}
      {activeTab === 'monthly-logs' && (
        <div className="space-y-5">
          {/* Strict Read-Only Process Banner */}
          <div className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex items-start justify-between gap-3 text-xs">
            <div className="flex items-start gap-3">
              <CalendarClock className="w-5 h-5 text-theme shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <span>Automated End-of-Month Missing Items Email Blast</span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
                    <Lock className="w-2.5 h-2.5" /> Read-Only Process
                  </span>
                </div>
                <p className="mt-1 text-slate-600 dark:text-slate-300 leading-relaxed">
                  The system automatically compiles all unrecovered (<strong>Active</strong>) missing item reports at the end of every month and dispatches an Outlook email digest to all verified campus users. This schedule is system-managed and cannot be edited, paused, or manually altered by administrators.
                </p>
              </div>
            </div>
          </div>

          {/* Schedule Status Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Schedule Cadence</div>
              <div className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                {monthlyBlastData?.schedule?.cadence || 'Last Day of Every Month'}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {monthlyBlastData?.schedule?.timezone || 'Asia/Manila (PHT)'}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Next Scheduled Run</div>
              <div className="mt-1 text-sm font-bold text-theme">
                {monthlyBlastData?.schedule?.nextRunDate || 'End of Month'}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {monthlyBlastData?.schedule?.isEndOfMonthToday ? 'Scheduled for today' : 'Standing automated job'}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Queued Missing Items</div>
              <div className="mt-1 text-2xl font-bold text-amber-600 dark:text-amber-400">
                {monthlyBlastData?.schedule?.activeMissingItemsCount ?? 0}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">Active &amp; not yet found</div>
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Campus Recipients</div>
              <div className="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                {monthlyBlastData?.schedule?.eligibleRecipientsCount ?? 0}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">Verified PUP Outlook accounts</div>
            </div>
          </div>

          {/* Queued Active Missing Items Preview */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-3">
              Queued Missing Items for Next End-of-Month Blast ({monthlyBlastData?.schedule?.activeMissingItemsCount ?? 0})
            </h3>
            {(!monthlyBlastData?.schedule?.activeMissingItemsPreview || monthlyBlastData.schedule.activeMissingItemsPreview.length === 0) ? (
              <p className="text-xs text-slate-500">No unrecovered missing items are currently queued.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {monthlyBlastData.schedule.activeMissingItemsPreview.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 text-xs flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="font-bold text-slate-900 dark:text-white">{item.item_name}</div>
                      <div className="text-[11px] text-slate-500">
                        {item.category} &bull; Last seen: {item.last_known_location || 'Campus'}
                      </div>
                    </div>
                    <span className="text-[10px] font-mono text-slate-400 shrink-0">{item.date_lost || 'N/A'}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Past Automated Execution Logs */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Automated Blast Execution History
              </h3>
              <span className="text-[11px] text-slate-400">Read-Only Audit Trail</span>
            </div>
            {(!monthlyBlastData?.logs || monthlyBlastData.logs.length === 0) ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No end-of-month blasts have been executed yet. The first automated run will execute on{' '}
                <strong>{monthlyBlastData?.schedule?.nextRunDate || 'the last day of this month'}</strong>.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                      <th className="px-4 py-3">Month</th>
                      <th className="px-4 py-3">Executed At</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Missing Items</th>
                      <th className="px-4 py-3">Emails Dispatched</th>
                      <th className="px-4 py-3">Transport</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {monthlyBlastData.logs.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                        <td className="px-4 py-3 font-mono font-bold text-slate-900 dark:text-white">{log.monthKey}</td>
                        <td className="px-4 py-3 text-slate-500">{new Date(log.executedAt).toLocaleString()}</td>
                        <td className="px-4 py-3">
                          <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                            {log.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-semibold text-slate-700 dark:text-slate-300">{log.missingItemsCount}</td>
                        <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                          {log.emailsDispatched} / {log.recipientsTotal}
                        </td>
                        <td className="px-4 py-3 font-mono text-[10px] text-slate-500">{log.mailerMode}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= MODAL: CONTACT USER FORMAL NOTICE ================= */}
      {contactModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-6">
            <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Issue Formal Campus Security Notice
                </h3>
                <p className="text-[11px] text-slate-500">
                  Recipient: <strong>{targetUser?.full_name || 'Student'}</strong> ({targetUser?.email})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setContactModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-200/60 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSendNotice} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Recipient Student / User <span className="text-red-500">*</span>
                </label>
                {targetUser?.id ? (
                  <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs">
                    <div>
                      <div className="font-bold text-slate-900 dark:text-white">
                        {targetUser.full_name || targetUser.fullName || 'Student'}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {targetUser.email} {targetUser.student_id ? `• Student ID: ${targetUser.student_id}` : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTargetUser(null)}
                      className="text-xs text-theme hover:underline font-semibold cursor-pointer"
                    >
                      Change
                    </button>
                  </div>
                ) : (
                  <select
                    value={targetUser?.id || ''}
                    onChange={(e) => {
                      const u = (overview?.users || []).find((x) => x.id === e.target.value);
                      setTargetUser(u || null);
                    }}
                    required
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-theme/30"
                  >
                    <option value="">-- Select a registered student or staff member --</option>
                    {(overview?.users || []).map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.full_name || u.fullName} ({u.email}) {u.student_id ? `[${u.student_id}]` : ''}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Notice Type
                </label>
                <select
                  value={noticeType}
                  onChange={(e) => setNoticeType(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-theme/30"
                >
                  <option value="Summon to Campus Security Office">Summon to Campus Security Office</option>
                  <option value="Dispute Arbitration Notice">Dispute Arbitration Notice</option>
                  <option value="Safe-Exchange Custody Verification">Safe-Exchange Custody Verification</option>
                  <option value="Administrative Inquiry">Administrative Inquiry</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Subject Line
                </label>
                <input
                  type="text"
                  value={noticeSubject}
                  onChange={(e) => setNoticeSubject(e.target.value)}
                  required
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-theme/30"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Notice Message
                </label>
                <textarea
                  rows={5}
                  value={noticeMessage}
                  onChange={(e) => setNoticeMessage(e.target.value)}
                  required
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-theme/30 leading-relaxed font-sans"
                />
                <p className="mt-1 text-[11px] text-slate-400">
                  This notice will be recorded in the student&apos;s in-app notification inbox and dispatched to their registered PUP Webmail.
                </p>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setContactModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={sendingNotice}
                  className="px-5 py-2 rounded-xl bg-theme hover:bg-theme-hover text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{sendingNotice ? 'Dispatching...' : 'Dispatch Formal Notice'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= RESOLVE DISPUTE & PICTURE PROOF MODAL ================= */}
      {resolveModalOpen && targetDispute && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-lg border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="bg-emerald-700 p-5 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Camera className="w-5 h-5" />
                <div>
                  <h3 className="font-bold text-base">Resolve Dispute &amp; Attach Picture Proof</h3>
                  <p className="text-[11px] text-white/80">
                    Uploaded proofs will be published directly to the Inventory item for users to view.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setResolveModalOpen(false)}
                className="p-1 rounded-full hover:bg-white/20 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmResolveWithProof} className="p-6 space-y-4">
              <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-100 dark:border-slate-800 text-xs">
                <span className="text-slate-500">Disputed Item: </span>
                <strong className="text-slate-900 dark:text-white">{targetDispute.post?.item_name || 'Item'}</strong>
                <div className="text-[11px] text-slate-400 mt-0.5">Case ID: {targetDispute.id}</div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Picture Proofs of Resolution (Up to 4 images)
                </label>
                <label className="flex flex-col items-center justify-center w-full h-28 border-2 border-dashed border-emerald-300 dark:border-emerald-800 rounded-2xl cursor-pointer bg-emerald-50/40 dark:bg-emerald-950/20 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition">
                  <Camera className="w-6 h-6 text-emerald-600 dark:text-emerald-400 mb-1" />
                  <span className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                    {isCompressingProof ? 'Compressing images...' : 'Click to upload resolution photo(s)'}
                  </span>
                  <span className="text-[10px] text-slate-400 mt-0.5">JPG, PNG, WebP (max 10MB)</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    onChange={handleResolutionPhotoUpload}
                    className="hidden"
                    disabled={isCompressingProof || resolutionProofPhotos.length >= 4}
                  />
                </label>

                {resolutionProofPhotos.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {resolutionProofPhotos.map((src, idx) => (
                      <div key={idx} className="relative w-20 h-20 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700">
                        <img src={src} alt={`Proof ${idx + 1}`} className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => setResolutionProofPhotos((prev) => prev.filter((_, i) => i !== idx))}
                          className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center text-[10px] cursor-pointer hover:bg-rose-600"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Resolution Notes
                </label>
                <textarea
                  rows={3}
                  value={resolutionNotesInput}
                  onChange={(e) => setResolutionNotesInput(e.target.value)}
                  required
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 leading-relaxed"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setResolveModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingResolve || isCompressingProof}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                >
                  <CheckCircle className="w-3.5 h-3.5" />
                  <span>{submittingResolve ? 'Saving & Updating Inventory...' : 'Resolve & Update Inventory'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
