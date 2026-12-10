import React, { useState, useEffect, useCallback } from 'react';
import { adminApi, jobPostApi, jobPostingOrderApi } from '../../../infrastructure/api';
import RichTextViewer from '../../components/editor/RichTextViewer';
import { useDialog } from '../../../application/context/DialogContext';

const MODERATION_LABELS = {
  UPFRONT_FEE_REQUEST: {
    name: 'Yêu cầu đóng phí',
    description: 'Yêu cầu ứng viên nộp tiền cọc, phí hồ sơ, đồng phục',
  },
  JOB_SCAM: {
    name: 'Lừa đảo tuyển dụng',
    description: 'Dấu hiệu lừa đảo, giả mạo doanh nghiệp, làm nhiệm vụ nạp tiền hoàn tiền',
  },
  PYRAMID_INVEST: {
    name: 'Đa cấp / đầu tư',
    description: 'Dấu hiệu đa cấp biến tướng hoặc đầu tư bất thường',
  },
  TOXIC_CONTENT: {
    name: 'Nội dung độc hại',
    description: 'Nội dung phản cảm, vi phạm pháp luật hoặc đạo đức',
  },
  DISCRIMINATION: {
    name: 'Phân biệt đối xử',
    description: 'Phân biệt giới tính, vùng miền, tuổi tác',
  },
  SPAM_ADS: {
    name: 'Quảng cáo spam',
    description: 'Quảng cáo rác, spam dịch vụ, không tuyển dụng thực',
  },
};

const ORDERED_LABEL_KEYS = [
  'UPFRONT_FEE_REQUEST',
  'JOB_SCAM',
  'PYRAMID_INVEST',
  'TOXIC_CONTENT',
  'DISCRIMINATION',
  'SPAM_ADS',
];

const QUICK_REJECT_REASONS = [
  'Bài đăng chứa nội dung lừa đảo',
  'Yêu cầu ứng viên đóng phí hoặc đặt cọc trước',
  'Dấu hiệu đa cấp hoặc đầu tư bất thường',
  'Nội dung độc hại, phản cảm hoặc vi phạm quy định',
  'Nội dung có dấu hiệu phân biệt đối xử',
  'Tin quảng cáo rác / spam, không tuyển dụng thực tế',
  'Thông tin tuyển dụng chưa rõ ràng hoặc thiếu chi tiết',
];

const getRiskLabels = (mod) => {
  if (!mod?.result?.results) return [];
  const results = mod.result.results;
  return Object.entries(results)
    .filter(([_, val]) => val?.prediction === 1)
    .map(([key, val]) => ({
      code: key,
      name: MODERATION_LABELS[key]?.name || key,
      probability: val?.probability,
    }));
};

const formatWorkingMode = (mode) => {
  if (!mode) return 'Chưa cập nhật';
  const m = mode.toLowerCase();
  if (m === 'onsite') return 'Tại văn phòng (Onsite)';
  if (m === 'remote') return 'Làm việc từ xa (Remote)';
  if (m === 'hybrid') return 'Linh hoạt (Hybrid)';
  return mode;
};

export default function PostJobManagementPage() {
  const { confirm } = useDialog();
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all'); // 'all', 'draft', 'open', 'closed'
  const [sortBy, setSortBy] = useState('newest'); // 'newest', 'oldest', 'approved_first', 'pending_first', 'closed_first'
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [toastMsg, setToastMsg] = useState(null);

  // Tab chính: Quản lý tin ('jobs') hoặc Đối soát thanh toán ('reconciliation')
  const [activeMainTab, setActiveMainTab] = useState('jobs');
  const [reconciliationOrders, setReconciliationOrders] = useState([]);
  const [loadingReconciliation, setLoadingReconciliation] = useState(false);

  // Modal Từ chối tin tuyển dụng
  const [rejectModalJob, setRejectModalJob] = useState(null);
  const [rejectReason, setRejectReason] = useState('');

  // Modal Kích hoạt thủ công cho đơn đối soát
  const [manualActivateOrder, setManualActivateOrder] = useState(null);
  const [manualReason, setManualReason] = useState('');
  const [manualDays, setManualDays] = useState(30);

  // Modal State
  const [selectedJob, setSelectedJob] = useState(null);
  const [jobDetails, setJobDetails] = useState([]);
  const [jobSkills, setJobSkills] = useState([]);
  const [jobSpecializations, setJobSpecializations] = useState([]);
  const [loadingDetails, setLoadingDetails] = useState(false);

  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [moderatingJobId, setModeratingJobId] = useState(null);
  const [batchStatus, setBatchStatus] = useState(null);
  const [batchActionLoading, setBatchActionLoading] = useState(false);

  // Chọn nhiều tin để duyệt / từ chối hàng loạt tuần tự
  const [selectedJobIds, setSelectedJobIds] = useState([]);
  const [bulkRejectModalOpen, setBulkRejectModalOpen] = useState(false);
  const [bulkModerationState, setBulkModerationState] = useState({
    running: false,
    action: null, // 'APPROVED' | 'REJECTED'
    processed: 0,
    total: 0,
    succeeded: 0,
    failed: 0,
  });

  const showToast = (msg, type = 'success') => {
    setToastMsg({ text: msg, type });
    setTimeout(() => setToastMsg(null), 3500);
  };

  const isAiBusy =
    moderatingJobId !== null ||
    batchStatus?.status === 'RUNNING' ||
    batchStatus?.status === 'STOPPING';

  const fetchJobs = useCallback(async ({ silent = false } = {}) => {
    if (!silent) {
      setLoading(true);
    }
    try {
      const params = { size: 100 };
      if (statusFilter !== 'all') {
        params.status = statusFilter;
      }
      const data = await adminApi.getJobPosts(params);
      const list = Array.isArray(data)
        ? data
        : Array.isArray(data?.content)
          ? data.content
          : [];
      setJobs(list);
    } catch (err) {
      console.error('Error fetching jobs:', err);
      if (!silent) {
        showToast('Không thể tải danh sách tin tuyển dụng', 'error');
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, [statusFilter]);

  useEffect(() => {
    fetchJobs();
  }, [fetchJobs]);

  const fetchBatchStatus = useCallback(async () => {
    try {
      const data = await adminApi.getBatchJobModerationStatus();
      setBatchStatus(data);
      return data;
    } catch (err) {
      console.warn('Không thể tải trạng thái batch AI:', err);
      return null;
    }
  }, []);

  useEffect(() => {
    fetchBatchStatus();
  }, [fetchBatchStatus]);

  useEffect(() => {
    const st = batchStatus?.status;
    if (st !== 'RUNNING' && st !== 'STOPPING') return;

    let cancelled = false;
    const timer = setInterval(async () => {
      if (cancelled) return;
      const next = await fetchBatchStatus();
      if (cancelled || !next) return;

      if (next.status !== 'RUNNING' && next.status !== 'STOPPING') {
        await fetchJobs({ silent: true });
      } else if (next.processed > 0) {
        fetchJobs({ silent: true });
      }
    }, 2000);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [batchStatus?.status, fetchBatchStatus, fetchJobs]);

  const handleStartBatchAi = async () => {
    setBatchActionLoading(true);
    try {
      const data = await adminApi.startBatchJobModeration();
      setBatchStatus(data);
      if (data?.status === 'COMPLETED' && data?.total === 0) {
        showToast('Không có tin chờ duyệt nào cần chấm điểm AI.');
      } else {
        showToast(`Đã bắt đầu chấm điểm AI cho ${data?.total || 0} tin chờ duyệt.`);
      }
    } catch (err) {
      if (err?.response?.status === 409) {
        await fetchBatchStatus();
        showToast('Đang có một tiến trình chấm điểm AI khác hoạt động.', 'error');
      } else {
        showToast(err?.response?.data?.message || 'Không thể khởi chạy chấm điểm AI hàng loạt', 'error');
      }
    } finally {
      setBatchActionLoading(false);
    }
  };

  const handleStopBatchAi = async () => {
    setBatchActionLoading(true);
    try {
      const data = await adminApi.stopBatchJobModeration();
      setBatchStatus(data);
      showToast('Đã gửi yêu cầu dừng an toàn. Hệ thống sẽ dừng sau khi hoàn tất tin đang chạy.');
    } catch (err) {
      showToast(err?.response?.data?.message || 'Không thể dừng tiến trình chấm điểm AI', 'error');
    } finally {
      setBatchActionLoading(false);
    }
  };

  const handleOpenJobDetail = async (job) => {
    setSelectedJob(job);
    setLoadingDetails(true);
    setJobDetails([]);
    setJobSkills([]);
    setJobSpecializations([]);

    try {
      const [detailsRes, skillsRes, specsRes, fullJobRes] = await Promise.allSettled([
        jobPostApi.getJobDetails(job.id),
        jobPostApi.getJobSkills(job.id),
        jobPostApi.getJobPostSpecializations(job.id),
        adminApi.getJobPostById(job.id),
      ]);

      if (detailsRes.status === 'fulfilled') {
        const d = detailsRes.value?.data ?? detailsRes.value;
        setJobDetails(Array.isArray(d) ? d : []);
      }
      if (skillsRes.status === 'fulfilled') {
        const s = skillsRes.value?.data ?? skillsRes.value;
        setJobSkills(Array.isArray(s) ? s : []);
      }
      if (specsRes.status === 'fulfilled') {
        const sp = specsRes.value?.data ?? specsRes.value;
        setJobSpecializations(Array.isArray(sp) ? sp : []);
      }
      if (fullJobRes.status === 'fulfilled') {
        const fj = fullJobRes.value?.data ?? fullJobRes.value;
        if (fj && fj.id) {
          setSelectedJob((prev) => ({
            ...prev,
            ...fj,
            latestModeration: fj.latestModeration || prev?.latestModeration,
          }));
        }
      }
    } catch (err) {
      console.warn('Lỗi tải dữ liệu chi tiết bài viết:', err);
    } finally {
      setLoadingDetails(false);
    }
  };

  const handleCloseJobDetail = () => {
    setSelectedJob(null);
    setJobDetails([]);
    setJobSkills([]);
    setJobSpecializations([]);
  };

  const handleApproveJob = async (job) => {
    setActionLoadingId(job.id);
    try {
      await jobPostingOrderApi.moderateJobPost(job.id, 'APPROVED');
      showToast(`Đã duyệt và công khai tin tuyển dụng "${job.title}" thành công!`);
      if (selectedJob && selectedJob.id === job.id) {
        handleCloseJobDetail();
      }
      await fetchJobs();
    } catch (err) {
      console.error('Lỗi khi duyệt tin:', err);
      showToast(err?.response?.data?.message || 'Không thể phê duyệt tin', 'error');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleOpenRejectModal = (job) => {
    setRejectModalJob(job);
    setRejectReason('');
  };

  const handleConfirmReject = async () => {
    if (!rejectModalJob) return;
    if (!rejectReason.trim()) {
      showToast('Vui lòng nhập lý do từ chối tin tuyển dụng', 'error');
      return;
    }
    setActionLoadingId(rejectModalJob.id);
    try {
      await jobPostingOrderApi.moderateJobPost(rejectModalJob.id, 'REJECTED', rejectReason.trim());
      showToast(`Đã từ chối tin "${rejectModalJob.title}"`);
      setRejectModalJob(null);
      await fetchJobs();
      if (selectedJob && selectedJob.id === rejectModalJob.id) {
        setSelectedJob(null);
      }
    } catch (err) {
      console.error('Lỗi từ chối tin:', err);
      showToast(err?.response?.data?.message || 'Không thể từ chối tin', 'error');
    } finally {
      setActionLoadingId(null);
    }
  };

  const toggleSelectJob = (jobId) => {
    if (bulkModerationState.running) return;
    setSelectedJobIds((prev) =>
      prev.includes(jobId) ? prev.filter((id) => id !== jobId) : [...prev, jobId]
    );
  };

  const runSequentialBulkModeration = async (decision, reason = '') => {
    const targetJobs = jobs.filter((j) => selectedJobIds.includes(j.id));
    if (targetJobs.length === 0 || bulkModerationState.running) return;

    setBulkModerationState({
      running: true,
      action: decision,
      processed: 0,
      total: targetJobs.length,
      succeeded: 0,
      failed: 0,
    });

    let succeeded = 0;
    let failed = 0;
    for (let i = 0; i < targetJobs.length; i++) {
      const job = targetJobs[i];
      try {
        await jobPostingOrderApi.moderateJobPost(
          job.id,
          decision,
          decision === 'REJECTED' ? reason : undefined
        );
        succeeded++;
      } catch (err) {
        console.error(`Lỗi xử lý tin #${job.id}:`, err);
        failed++;
      }
      setBulkModerationState({
        running: true,
        action: decision,
        processed: i + 1,
        total: targetJobs.length,
        succeeded,
        failed,
      });
    }

    setBulkModerationState((prev) => ({ ...prev, running: false }));
    setSelectedJobIds([]);
    await fetchJobs();
    showToast(
      `Đã ${decision === 'APPROVED' ? 'duyệt' : 'từ chối'} tuần tự ${succeeded}/${targetJobs.length} tin${
        failed > 0 ? ` (${failed} tin lỗi)` : ''
      }.`,
      failed > 0 && succeeded === 0 ? 'error' : 'success'
    );
  };

  const handleBulkApprove = async () => {
    if (selectedJobIds.length === 0 || bulkModerationState.running) return;
    const confirmed = await confirm({
      title: 'Duyệt tin hàng loạt',
      message: `Hệ thống sẽ duyệt tuần tự từng tin một cho ${selectedJobIds.length} tin đã chọn. Bạn có muốn tiếp tục?`,
      confirmText: 'Bắt đầu duyệt',
      cancelText: 'Hủy',
    });
    if (!confirmed) return;
    await runSequentialBulkModeration('APPROVED');
  };

  const handleOpenBulkReject = () => {
    if (selectedJobIds.length === 0 || bulkModerationState.running) return;
    setRejectReason('');
    setBulkRejectModalOpen(true);
  };

  const handleConfirmBulkReject = async () => {
    if (!rejectReason.trim()) {
      showToast('Vui lòng nhập lý do từ chối cho các tin đã chọn', 'error');
      return;
    }
    const reason = rejectReason.trim();
    setBulkRejectModalOpen(false);
    await runSequentialBulkModeration('REJECTED', reason);
  };

  const fetchReconciliationOrders = async () => {
    setLoadingReconciliation(true);
    try {
      const res = await jobPostingOrderApi.getReconciliationOrders();
      const list = res?.data?.content || res?.content || [];
      setReconciliationOrders(list);
    } catch (err) {
      console.error('Lỗi tải đơn đối soát:', err);
      showToast('Không thể tải danh sách đơn đối soát', 'error');
    } finally {
      setLoadingReconciliation(false);
    }
  };

  const handleManualActivate = async () => {
    if (!manualActivateOrder) return;
    if (!manualReason.trim()) {
      showToast('Vui lòng nhập lý do kích hoạt thủ công', 'error');
      return;
    }
    try {
      await jobPostingOrderApi.manualActivateOrder(manualActivateOrder.id, manualReason.trim(), manualDays);
      showToast(`Đã kích hoạt thành công đơn #${manualActivateOrder.id}!`);
      setManualActivateOrder(null);
      await fetchReconciliationOrders();
      await fetchJobs();
    } catch (err) {
      console.error('Lỗi kích hoạt thủ công:', err);
      showToast(err?.response?.data?.message || 'Không thể kích hoạt đơn', 'error');
    }
  };

  useEffect(() => {
    if (activeMainTab === 'reconciliation') {
      fetchReconciliationOrders();
    }
  }, [activeMainTab]);

  const handleUpdateStatus = async (id, title, newStatus) => {
    setActionLoadingId(id);
    try {
      await adminApi.updateJobPostStatus(id, newStatus);
      showToast(
        newStatus === 'open'
          ? `Đã phê duyệt và công khai tin "${title}"!`
          : newStatus === 'closed'
          ? `Đã đóng/từ chối tin tuyển dụng "${title}"`
          : `Đã chuyển tin "${title}" về trạng thái chờ duyệt`
      );
      if (selectedJob && selectedJob.id === id) {
        handleCloseJobDetail();
      }
      // Refresh list
      await fetchJobs();
    } catch (err) {
      console.error('Error updating job status:', err);
      showToast(err?.response?.data?.message || 'Có lỗi xảy ra khi cập nhật trạng thái', 'error');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleRunAiCheck = async (jobId) => {
    if (isAiBusy) return;
    setModeratingJobId(jobId);
    try {
      const res = await adminApi.checkJobModeration(jobId);
      const mod = res?.data ?? res;
      showToast(
        mod.moderationStatus === 'passed'
          ? 'Kiểm duyệt AI hoàn tất: Nội dung An Toàn!'
          : mod.moderationStatus === 'pending_review'
          ? 'Kiểm duyệt AI hoàn tất: Phát hiện rủi ro cần rà soát!'
          : 'Đã hoàn tất kiểm duyệt AI.'
      );
      await fetchJobs();
      if (selectedJob && selectedJob.id === jobId) {
        setSelectedJob((prev) => (prev ? { ...prev, latestModeration: mod } : null));
      }
    } catch (err) {
      console.error('Lỗi chạy AI Moderation:', err);
      showToast(err?.response?.data?.message || 'Không thể chạy kiểm duyệt AI', 'error');
    } finally {
      setModeratingJobId(null);
    }
  };

  const handleDeleteJob = async (id, title) => {
    const confirmed = await confirm({
      title: 'Xóa tin tuyển dụng',
      message: `Bạn có chắc chắn muốn xóa vĩnh viễn tin tuyển dụng "${title}"?`,
      confirmText: 'Xóa tin',
      cancelText: 'Hủy bỏ',
      variant: 'danger',
    });
    if (!confirmed) return;
    setActionLoadingId(id);
    try {
      await adminApi.deleteJobPost(id);
      showToast(`Đã xóa tin tuyển dụng "${title}"`);
      if (selectedJob && selectedJob.id === id) {
        handleCloseJobDetail();
      }
      fetchJobs();
    } catch (err) {
      console.error('Error deleting job:', err);
      showToast('Có lỗi xảy ra khi xóa tin tuyển dụng', 'error');
    } finally {
      setActionLoadingId(null);
    }
  };

  const formatSalary = (min, max) => {
    if (!min && !max) return 'Thỏa thuận';
    const fmt = (num) => {
      if (!num) return '';
      const val = Number(num);
      if (val >= 1000000) {
        return (val / 1000000).toLocaleString('vi-VN') + ' tr';
      }
      return val.toLocaleString('vi-VN') + ' đ';
    };
    if (min && max) return `${fmt(min)} - ${fmt(max)} VNĐ`;
    if (min) return `Từ ${fmt(min)} VNĐ`;
    return `Đến ${fmt(max)} VNĐ`;
  };

  const renderAiModerationBadge = (mod) => {
    if (!mod) {
      return (
        <span className="px-2.5 py-1 rounded-full text-[10px] font-semibold bg-[#f2f3ff] text-[#6e7977] inline-flex items-center gap-1 border border-[#eaedff]">
          <span className="material-symbols-outlined text-[13px]">hourglass_empty</span>
          Chưa phân tích AI
        </span>
      );
    }

    const status = mod.moderationStatus;
    if (status === 'passed') {
      return (
        <span
          className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#e6fbf2] text-[#00513a] inline-flex items-center gap-1 border border-[#a3e9c9]"
          title="Không phát hiện dấu hiệu bất thường trên cả 6 nhóm vi phạm"
        >
          <span className="material-symbols-outlined text-[13px] text-[#007952]">check_circle</span>
          Không phát hiện bất thường
        </span>
      );
    }

    if (status === 'pending_review') {
      const risks = getRiskLabels(mod);
      const count = risks.length;
      return (
        <span
          className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#ffdad6] text-[#ba1a1a] inline-flex items-center gap-1 border border-[#ffb4ab]"
          title={risks.map((r) => r.name).join(', ') || 'AI phát hiện dấu hiệu cần kiểm tra'}
        >
          <span className="material-symbols-outlined text-[13px]">warning</span>
          Cần kiểm tra ({count > 0 ? `${count} vi phạm` : 'Nghi vấn'})
        </span>
      );
    }

    if (status === 'approved') {
      return (
        <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-blue-50 text-blue-800 inline-flex items-center gap-1 border border-blue-200">
          <span className="material-symbols-outlined text-[13px]">task_alt</span>
          Đã phê duyệt
        </span>
      );
    }

    if (status === 'rejected') {
      return (
        <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-red-50 text-red-800 inline-flex items-center gap-1 border border-red-200">
          <span className="material-symbols-outlined text-[13px]">block</span>
          Đã từ chối
        </span>
      );
    }

    if (status === 'error') {
      return (
        <span
          className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#fff2f0] text-[#ba1a1a] inline-flex items-center gap-1 border border-[#ffccc7]"
          title={mod?.result?.error || 'Lỗi kết nối AI Moderation Service - Cần duyệt thủ công'}
        >
          <span className="material-symbols-outlined text-[13px] text-[#cf1322]">error</span>
          Lỗi phân tích AI (Duyệt thủ công)
        </span>
      );
    }

    return (
      <span className="px-2.5 py-1 rounded-full text-[10px] font-semibold bg-gray-100 text-gray-700 inline-flex items-center gap-1 border border-gray-200">
        <span className="material-symbols-outlined text-[13px]">help_outline</span>
        {status || 'Chưa rõ'}
      </span>
    );
  };

  const renderFormattedContent = (content) => {
    if (!content) {
      return <p className="text-[#6e7977] italic text-xs">Chưa có nội dung chi tiết cho mục này.</p>;
    }

    const lines = content.split('\n');
    return (
      <div className="space-y-1.5 text-[13px] text-[#2c3635] leading-relaxed">
        {lines.map((line, idx) => {
          const trimmed = line.trim();
          if (!trimmed) {
            return <div key={idx} className="h-2" />;
          }
          const isBullet =
            trimmed.startsWith('- ') ||
            trimmed.startsWith('• ') ||
            trimmed.startsWith('+ ') ||
            trimmed.startsWith('* ');

          if (isBullet) {
            return (
              <div key={idx} className="flex items-start gap-2.5 pl-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#005c55] mt-2 shrink-0" />
                <span className="flex-1">{trimmed.substring(2)}</span>
              </div>
            );
          }
          return <p key={idx}>{line}</p>;
        })}
      </div>
    );
  };

  const now = new Date();

  const formatDate = (val) => {
    if (!val) return '—';
    try {
      const d = new Date(val);
      if (isNaN(d.getTime())) return '—';
      return d.toLocaleDateString('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      });
    } catch {
      return '—';
    }
  };

  const isExpired = (job) => {
    const raw = job.applicationDeadline || job.expirationDate || job.expiredAt || job.closedAt;
    if (!raw) return false;
    const exp = new Date(raw);
    if (isNaN(exp.getTime())) return false;
    // Nếu là YYYY-MM-DD (hạn chót), hết hạn sau cuối ngày đó
    if (typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw)) {
      exp.setHours(23, 59, 59, 999);
    }
    return exp < now;
  };

  const filteredJobs = jobs
    .filter((job) => {
      const q = searchTerm.toLowerCase().trim();
      if (!q) return true;
      return (
        (job.title && job.title.toLowerCase().includes(q)) ||
        (job.companyName && job.companyName.toLowerCase().includes(q)) ||
        (job.categoryName && job.categoryName.toLowerCase().includes(q))
      );
    })
    .sort((a, b) => {
      const getTime = (item) => new Date(item.postedAt || item.createdAt || 0).getTime();
      const getGroupRank = (item) => {
        const st = (item.status || '').toLowerCase();
        const mod = (item.moderationStatus || '').toUpperCase();
        const isApproved = st === 'open' || mod === 'APPROVED';
        const isClosed = st === 'closed' || mod === 'REJECTED' || mod === 'SUSPENDED';
        if (sortBy === 'approved_first') return isApproved ? 0 : isClosed ? 2 : 1;
        if (sortBy === 'pending_first') return !isApproved && !isClosed ? 0 : isApproved ? 1 : 2;
        if (sortBy === 'closed_first') return isClosed ? 0 : !isApproved ? 1 : 2;
        return 0;
      };

      if (sortBy === 'oldest') {
        const diff = getTime(a) - getTime(b);
        return diff !== 0 ? diff : (a.id || 0) - (b.id || 0);
      }
      if (sortBy === 'approved_first' || sortBy === 'pending_first' || sortBy === 'closed_first') {
        const rankDiff = getGroupRank(a) - getGroupRank(b);
        if (rankDiff !== 0) return rankDiff;
      }
      const diff = getTime(b) - getTime(a);
      return diff !== 0 ? diff : (b.id || 0) - (a.id || 0);
    });

  const totalPages = Math.max(1, Math.ceil(filteredJobs.length / pageSize));
  const paginatedJobs = filteredJobs.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  return (
    <div className="space-y-6">
      {/* Toast */}
      {toastMsg && (
        <div
          className={`fixed bottom-6 right-6 z-50 px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-2 text-white transition-all transform animate-bounce ${
            toastMsg.type === 'error' ? 'bg-[#ba1a1a]' : 'bg-[#131b2e]'
          }`}
        >
          <span className="material-symbols-outlined text-[20px] text-[#97f5cc]">
            {toastMsg.type === 'error' ? 'error' : 'check_circle'}
          </span>
          <span className="text-sm font-semibold">{toastMsg.text}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-[18px] font-bold text-[#131b2e] tracking-tight">Kiểm Duyệt Tin Tuyển Dụng & Đối Soát Tài Chính</h1>
          <div className="flex items-center gap-2 mt-2">
            <button
              onClick={() => setActiveMainTab('jobs')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeMainTab === 'jobs'
                  ? 'bg-[#005c55] text-white shadow-xs'
                  : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              Quản lý & Duyệt tin tuyển dụng
            </button>
            <button
              onClick={() => setActiveMainTab('reconciliation')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                activeMainTab === 'reconciliation'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              <span>Đối soát thanh toán & Kích hoạt thủ công</span>
            </button>
          </div>
        </div>
        <button
          onClick={activeMainTab === 'jobs' ? fetchJobs : fetchReconciliationOrders}
          className="self-start md:self-auto flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-[#eaedff] border border-[#eaedff] text-[#005c55] rounded-lg text-[13px] font-semibold transition-colors shadow-2xs cursor-pointer"
        >
          <span className="material-symbols-outlined text-[18px]">refresh</span>
          Làm mới
        </button>
      </div>

      {/* Main card */}
      {activeMainTab === 'jobs' ? (
      <div className="bg-white p-4 sm:p-5 rounded-xl border border-[#eaedff] shadow-xs space-y-4">
        {/* Thanh công cụ & tiến độ Chấm điểm AI hàng loạt */}
        <div className="p-3.5 rounded-xl bg-[#f8f9ff] border border-[#eaedff] space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#005c55] text-white flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[18px]">smart_toy</span>
              </div>
              <div>
                <h2 className="text-[13px] font-bold text-[#131b2e]">Chấm điểm kiểm duyệt AI hàng loạt</h2>
                <p className="text-[11px] text-[#6e7977]">
                  Xử lý tuần tự từng tin chờ duyệt (PENDING_REVIEW) chưa có kết quả AI hoặc bị lỗi.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {batchStatus?.status === 'RUNNING' || batchStatus?.status === 'STOPPING' ? (
                <button
                  type="button"
                  disabled={batchActionLoading || batchStatus?.status === 'STOPPING'}
                  onClick={handleStopBatchAi}
                  className="px-3.5 py-1.5 bg-[#ba1a1a] hover:bg-[#991515] text-white font-bold rounded-lg text-xs flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]">stop_circle</span>
                  {batchStatus?.status === 'STOPPING' ? 'Đang dừng...' : 'Dừng'}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={batchActionLoading}
                  onClick={handleStartBatchAi}
                  className="px-3.5 py-1.5 bg-[#005c55] hover:bg-[#004843] text-white font-bold rounded-lg text-xs flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]">
                    {batchStatus?.status === 'STOPPED' && (batchStatus?.remaining ?? 0) > 0 ? 'play_arrow' : 'auto_awesome'}
                  </span>
                  {batchStatus?.status === 'STOPPED' && (batchStatus?.remaining ?? 0) > 0 ? 'Tiếp tục chấm điểm' : 'Chấm điểm tất cả'}
                </button>
              )}
            </div>
          </div>

          {batchStatus && batchStatus.status !== 'IDLE' && (
            <div className="pt-2.5 border-t border-[#eaedff] space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="text-[#6e7977] font-semibold">Trạng thái:</span>
                  {batchStatus.status === 'RUNNING' && (
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#e6fbf2] text-[#00513a] inline-flex items-center gap-1 border border-[#a3e9c9]">
                      <span className="material-symbols-outlined text-[13px] animate-spin">progress_activity</span>
                      Đang chạy {batchStatus.currentJobId ? `(Tin #${batchStatus.currentJobId})` : ''}
                    </span>
                  )}
                  {batchStatus.status === 'STOPPING' && (
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 inline-flex items-center gap-1 border border-amber-200">
                      <span className="material-symbols-outlined text-[13px] animate-spin">hourglass_top</span>
                      Đang dừng
                    </span>
                  )}
                  {batchStatus.status === 'STOPPED' && (
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-orange-50 text-orange-800 inline-flex items-center gap-1 border border-orange-200">
                      <span className="material-symbols-outlined text-[13px]">pause_circle</span>
                      Đã dừng
                    </span>
                  )}
                  {batchStatus.status === 'COMPLETED' && (
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#97f5cc]/60 text-[#00513a] inline-flex items-center gap-1 border border-[#a3e9c9]">
                      <span className="material-symbols-outlined text-[13px]">check_circle</span>
                      Hoàn thành
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-[#3e4947]">
                  <span>Tổng: <strong className="text-[#131b2e]">{batchStatus.total}</strong></span>
                  <span>Đã xử lý: <strong className="text-[#131b2e]">{batchStatus.processed}</strong></span>
                  <span className="text-[#00513a]">Thành công: <strong>{batchStatus.succeeded}</strong></span>
                  <span className="text-[#ba1a1a]">Lỗi: <strong>{batchStatus.failed}</strong></span>
                  <span className="text-[#6e7977]">Bỏ qua: <strong>{batchStatus.skipped}</strong></span>
                  <span className="text-[#005c55]">Còn lại: <strong>{batchStatus.remaining}</strong></span>
                </div>
              </div>

              {batchStatus.total > 0 && (
                <div className="w-full h-2 bg-[#eaedff] rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      batchStatus.status === 'STOPPED' ? 'bg-amber-500' : 'bg-[#005c55]'
                    }`}
                    style={{ width: `${Math.min(100, Math.round((batchStatus.processed / batchStatus.total) * 100))}%` }}
                  />
                </div>
              )}

              {batchStatus.stopReason && batchStatus.status === 'STOPPED' && (
                <p className="text-[11px] text-amber-800 italic">
                  Lý do dừng: {batchStatus.stopReason}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Filter and search controls */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Status Tabs */}
          <div className="flex items-center gap-1.5 p-1 bg-[#f2f3ff] rounded-2xl self-start overflow-x-auto max-w-full">
            {[
              { id: 'all', label: 'Tất cả' },
              { id: 'draft', label: 'Chờ duyệt' },
              { id: 'open', label: 'Đang công khai' },
              { id: 'closed', label: 'Đã đóng' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => { setStatusFilter(tab.id); setCurrentPage(1); }}
                className={`px-3 py-1.5 rounded-lg text-[13px] font-semibold transition-all whitespace-nowrap cursor-pointer ${
                  statusFilter === tab.id
                    ? 'bg-white text-[#005c55] shadow-sm'
                    : 'text-[#6e7977] hover:text-[#131b2e]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Search Bar & Sort */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 flex-1 sm:max-w-lg justify-end">
            <select
              value={sortBy}
              onChange={(e) => { setSortBy(e.target.value); setCurrentPage(1); }}
              className="px-3 py-1.5 bg-[#f2f3ff] rounded-lg text-[13px] font-semibold text-[#131b2e] outline-none border border-transparent focus:border-[#005c55] cursor-pointer"
              title="Sắp xếp danh sách"
            >
              <option value="newest">Mới nhất (Thời gian)</option>
              <option value="oldest">Cũ nhất (Thời gian)</option>
              <option value="approved_first">Ưu tiên: Đã duyệt</option>
              <option value="pending_first">Ưu tiên: Chưa duyệt</option>
              <option value="closed_first">Ưu tiên: Đã đóng</option>
            </select>

            <div className="relative flex-1 sm:max-w-xs">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[#6e7977] text-[18px]">
                search
              </span>
              <input
                type="text"
                placeholder="Tìm theo tiêu đề, công ty..."
                value={searchTerm}
                onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                className="w-full pl-9 pr-3 py-1.5 bg-[#f2f3ff] rounded-lg text-[13px] text-[#131b2e] outline-none border border-transparent focus:border-[#005c55] transition-colors"
              />
            </div>
          </div>
        </div>

        {/* Jobs Table */}
        {(selectedJobIds.length > 0 || bulkModerationState.running) && (
          <div className="mb-3 px-4 py-3 rounded-xl bg-[#e6fbf2] border border-[#80d5cb] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-[#00513a] font-semibold">
              <span className="material-symbols-outlined text-[18px]">checklist</span>
              {bulkModerationState.running ? (
                <span>
                  Đang {bulkModerationState.action === 'APPROVED' ? 'duyệt' : 'từ chối'} tuần tự từng tin:{' '}
                  <strong>
                    {bulkModerationState.processed}/{bulkModerationState.total}
                  </strong>{' '}
                  (Thành công: {bulkModerationState.succeeded}
                  {bulkModerationState.failed > 0 ? `, Lỗi: ${bulkModerationState.failed}` : ''})
                </span>
              ) : (
                <span>
                  Đã chọn <strong>{selectedJobIds.length}</strong> tin tuyển dụng
                </span>
              )}
            </div>
            {!bulkModerationState.running && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleBulkApprove}
                  className="px-3 py-1.5 rounded-lg bg-[#005c55] hover:bg-[#007952] text-white text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <span className="material-symbols-outlined text-[15px]">check_circle</span>
                  <span>Duyệt hàng loạt</span>
                </button>
                <button
                  type="button"
                  onClick={handleOpenBulkReject}
                  className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <span className="material-symbols-outlined text-[15px]">cancel</span>
                  <span>Từ chối hàng loạt</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedJobIds([])}
                  className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-600 text-xs font-semibold border border-slate-200 cursor-pointer"
                >
                  Bỏ chọn
                </button>
              </div>
            )}
          </div>
        )}

        <div className="overflow-x-auto">
          {loading ? (
            <div className="py-16 text-center text-xs text-[#6e7977]">
              <div className="inline-block animate-spin w-6 h-6 border-2 border-[#005c55] border-t-transparent rounded-full mb-2"></div>
              <p>Đang tải danh sách tin tuyển dụng...</p>
            </div>
          ) : filteredJobs.length === 0 ? (
            <div className="py-16 text-center text-xs text-[#6e7977]">
              <span className="material-symbols-outlined text-4xl text-[#6e7977]/40 mb-1">work_outline</span>
              <p className="font-semibold text-sm text-[#131b2e]">Không tìm thấy tin tuyển dụng nào</p>
              <p className="text-[11px] mt-0.5">Thử đổi điều kiện tìm kiếm hoặc tab trạng thái.</p>
            </div>
          ) : (
            <table className="w-full min-w-[1020px] text-left text-[13px] sm:text-[14px]">
              <thead>
                <tr className="border-b border-[#eaedff] text-[#6e7977] uppercase tracking-wider font-bold text-[11px]">
                  <th className="pb-3 w-[3%] text-center">
                    <input
                      type="checkbox"
                      disabled={bulkModerationState.running || paginatedJobs.length === 0}
                      checked={
                        paginatedJobs.length > 0 &&
                        paginatedJobs.every((j) => selectedJobIds.includes(j.id))
                      }
                      onChange={(e) => {
                        if (e.target.checked) {
                          const pageIds = paginatedJobs.map((j) => j.id);
                          setSelectedJobIds((prev) => Array.from(new Set([...prev, ...pageIds])));
                        } else {
                          const pageIdSet = new Set(paginatedJobs.map((j) => j.id));
                          setSelectedJobIds((prev) => prev.filter((id) => !pageIdSet.has(id)));
                        }
                      }}
                      className="w-4 h-4 accent-[#005c55] cursor-pointer rounded"
                      title="Chọn tất cả tin trên trang này"
                    />
                  </th>
                  <th className="pb-3 w-[4%] text-center">STT</th>
                  <th className="pb-3 w-[21%]">Tiêu đề tin tuyển</th>
                  <th className="pb-3 w-[14%]">Doanh nghiệp</th>
                  <th className="pb-3 w-[11%]">Địa chỉ</th>
                  <th className="pb-3 w-[10%]">Ngành nghề</th>
                  <th className="pb-3 w-[10%]">Mức lương</th>
                  <th className="pb-3 w-[9%]">Ngày đăng</th>
                  <th className="pb-3 w-[9%]">Hết hạn</th>
                  <th className="pb-3 w-[7%]">Trạng thái</th>
                  <th className="pb-3 w-[5%] text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f2f3ff]">
                {paginatedJobs.map((job, idx) => {
                  const stt = (currentPage - 1) * pageSize + idx + 1;
                  const expired = isExpired(job);
                  return (
                    <tr
                      key={job.id}
                      className={`transition-colors ${
                        job.isFeatured || job.is_featured
                          ? 'bg-amber-50/80 hover:bg-amber-100/70 border-l-4 border-l-amber-400'
                          : 'hover:bg-[#f2f3ff]/50'
                      }`}
                    >
                      {/* Checkbox */}
                      <td className="py-3 pr-1 text-center">
                        <input
                          type="checkbox"
                          disabled={bulkModerationState.running}
                          checked={selectedJobIds.includes(job.id)}
                          onChange={() => toggleSelectJob(job.id)}
                          className="w-4 h-4 accent-[#005c55] cursor-pointer rounded"
                        />
                      </td>
                      {/* STT */}
                      <td className="py-3 pr-2 text-center text-[12px] font-bold text-[#6e7977]">
                        {stt}
                      </td>
                      {/* Tiêu đề */}
                      <td className="py-3 pr-3 max-w-0 overflow-hidden">
                        <div
                          className="font-bold text-[#131b2e] hover:text-[#005c55] cursor-pointer truncate"
                          onClick={() => handleOpenJobDetail(job)}
                          title={job.title}
                        >
                          <span className="truncate">{job.title}</span>
                        </div>
                        <div className="text-[10px] text-[#6e7977] flex items-center gap-1 mt-0.5 overflow-hidden">
                          <span className="truncate shrink-0">{formatWorkingMode(job.workingMode)}</span>
                          {job.vacancies && <><span className="shrink-0">•</span><span className="shrink-0">{job.vacancies} người</span></>}
                          {expired && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-rose-100 text-rose-700 font-bold text-[10px] shrink-0 ml-1">
                              <span className="material-symbols-outlined text-[11px]">event_busy</span>
                              Hết hạn
                            </span>
                          )}
                        </div>
                        <div className="mt-1">
                          {renderAiModerationBadge(job.latestModeration)}
                        </div>
                      </td>
                      {/* Doanh nghiệp */}
                      <td className="py-3 pr-3 max-w-0 overflow-hidden">
                        <span
                          className="text-[#3e4947] font-medium truncate block"
                          title={job.companyName}
                        >
                          {job.companyName || 'Công ty ẩn'}
                        </span>
                      </td>
                      {/* Địa chỉ */}
                      <td className="py-3 pr-3 max-w-0 overflow-hidden">
                        <span
                          className="text-[#6e7977] text-[12px] truncate block"
                          title={job.location || job.address || job.province || ''}
                        >
                          {job.location || job.address || job.province || '—'}
                        </span>
                      </td>
                      {/* Ngành nghề */}
                      <td className="py-3 pr-3 max-w-0 overflow-hidden">
                        <span
                          className="text-[#005c55] font-semibold text-[12px] truncate block"
                          title={job.categoryName}
                        >
                          {job.categoryName || 'Chung'}
                        </span>
                      </td>
                      {/* Mức lương */}
                      <td className="py-3 pr-3 font-bold text-[#005c55] text-[12px] whitespace-nowrap">
                        {formatSalary(job.salaryMin, job.salaryMax)}
                      </td>
                      {/* Ngày đăng tin */}
                      <td className="py-3 pr-3 text-[#3e4947] text-[12px] whitespace-nowrap">
                        {job.postedAt ? formatDate(job.postedAt) : <span className="text-[#6e7977] italic">Chưa đăng</span>}
                      </td>
                      {/* Ngày hết hạn */}
                      <td className={`py-3 pr-3 text-[12px] whitespace-nowrap ${expired ? 'text-rose-600 font-semibold' : 'text-[#3e4947]'}`}>
                        {formatDate(job.applicationDeadline || job.expirationDate)}
                      </td>
                      {/* Trạng thái */}
                      <td className="py-3 pr-3 whitespace-nowrap">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[10px] font-bold inline-flex items-center gap-1 ${
                            job.status === 'open'
                              ? 'bg-[#97f5cc]/60 text-[#00513a]'
                              : job.status === 'draft'
                              ? 'bg-[#ffe082]/70 text-[#795548]'
                              : 'bg-[#ffdad6] text-[#ba1a1a]'
                          }`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${
                            job.status === 'open' ? 'bg-[#00513a]' : job.status === 'draft' ? 'bg-[#ff8f00]' : 'bg-[#ba1a1a]'
                          }`} />
                          {job.status === 'open' ? 'Công khai' : job.status === 'draft' ? 'Chờ duyệt' : 'Đã đóng'}
                        </span>
                      </td>
                      {/* Thao tác — Chấm AI & Chi tiết */}
                      <td className="py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {job.status === 'draft' && (
                            <button
                              type="button"
                              disabled={isAiBusy}
                              onClick={() => handleRunAiCheck(job.id)}
                              className="px-2.5 py-1 bg-[#e6fbf2] hover:bg-[#c8f5e3] text-[#005c55] font-semibold rounded-lg text-[11px] transition-colors cursor-pointer inline-flex items-center gap-1 disabled:opacity-50"
                              title="Chấm điểm AI cho tin này"
                            >
                              <span className={`material-symbols-outlined text-[14px] ${moderatingJobId === job.id ? 'animate-spin' : ''}`}>
                                {moderatingJobId === job.id ? 'progress_activity' : 'smart_toy'}
                              </span>
                              {moderatingJobId === job.id ? 'Đang chấm...' : 'Chấm AI'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleOpenJobDetail(job)}
                            className="px-2.5 py-1 bg-[#f2f3ff] hover:bg-[#eaedff] text-[#131b2e] font-semibold rounded-lg text-[11px] transition-colors cursor-pointer inline-flex items-center gap-1"
                            title="Xem chi tiết & duyệt / từ chối tin"
                          >
                            <span className="material-symbols-outlined text-[14px]">open_in_new</span>
                            Chi tiết
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* ── Phân trang ── */}
        {!loading && filteredJobs.length > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-[#eaedff] text-xs">
            {/* Thông tin tổng & chọn số bài/trang */}
            <div className="flex items-center gap-3 text-[#6e7977]">
              <span>
                Hiển thị{' '}
                <strong className="text-[#131b2e]">
                  {Math.min((currentPage - 1) * pageSize + 1, filteredJobs.length)}–
                  {Math.min(currentPage * pageSize, filteredJobs.length)}
                </strong>{' '}
                / <strong className="text-[#131b2e]">{filteredJobs.length}</strong> tin
              </span>
              <select
                value={pageSize}
                onChange={(e) => { setPageSize(Number(e.target.value)); setCurrentPage(1); }}
                className="px-2 py-1 rounded-lg border border-[#eaedff] bg-[#f2f3ff] text-[#131b2e] font-semibold focus:outline-none cursor-pointer"
              >
                <option value={15}>15 / trang</option>
                <option value={20}>20 / trang</option>
                <option value={50}>50 / trang</option>
              </select>
            </div>

            {/* Nút trang */}
            {totalPages > 1 && (
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setCurrentPage(1)}
                  disabled={currentPage === 1}
                  className="p-1.5 rounded-lg hover:bg-[#eaedff] disabled:opacity-30 transition-colors cursor-pointer"
                  title="Trang đầu"
                >
                  <span className="material-symbols-outlined text-[16px]">first_page</span>
                </button>
                <button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="p-1.5 rounded-lg hover:bg-[#eaedff] disabled:opacity-30 transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]">chevron_left</span>
                </button>
                {Array.from({ length: totalPages }, (_, i) => i + 1)
                  .filter((p) => p === 1 || p === totalPages || Math.abs(p - currentPage) <= 2)
                  .reduce((acc, p, idx, arr) => {
                    if (idx > 0 && p - arr[idx - 1] > 1) acc.push('…');
                    acc.push(p);
                    return acc;
                  }, [])
                  .map((item, idx) =>
                    item === '…' ? (
                      <span key={`ellipsis-${idx}`} className="px-1.5 text-[#6e7977]">…</span>
                    ) : (
                      <button
                        key={item}
                        onClick={() => setCurrentPage(item)}
                        className={`w-7 h-7 rounded-lg text-[12px] font-bold transition-colors cursor-pointer ${
                          currentPage === item
                            ? 'bg-[#005c55] text-white shadow-sm'
                            : 'hover:bg-[#eaedff] text-[#131b2e]'
                        }`}
                      >
                        {item}
                      </button>
                    )
                  )}
                <button
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  className="p-1.5 rounded-lg hover:bg-[#eaedff] disabled:opacity-30 transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]">chevron_right</span>
                </button>
                <button
                  onClick={() => setCurrentPage(totalPages)}
                  disabled={currentPage === totalPages}
                  className="p-1.5 rounded-lg hover:bg-[#eaedff] disabled:opacity-30 transition-colors cursor-pointer"
                  title="Trang cuối"
                >
                  <span className="material-symbols-outlined text-[16px]">last_page</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
      ) : (
      /* Bảng Đối soát tài chính */
      <div className="bg-white p-4 sm:p-5 rounded-xl border border-blue-200 shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <span className="w-2 h-5 bg-blue-600 rounded-full" />
            <h2 className="text-sm font-bold text-slate-900">
              Danh sách đơn hàng cần đối soát tài chính
            </h2>
          </div>
          <span className="text-xs text-slate-500">
            Các giao dịch nộp trễ (PAID_AFTER_EXPIRED), lệch số tiền (AMOUNT_MISMATCH)...
          </span>
        </div>

        <div className="overflow-x-auto">
          {loadingReconciliation ? (
            <div className="py-12 text-center text-xs text-slate-500">
              <div className="inline-block animate-spin w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full mb-2" />
              <p>Đang tải danh sách đơn đối soát...</p>
            </div>
          ) : reconciliationOrders.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500">
              <span className="material-symbols-outlined text-4xl text-slate-300 mb-1">check_circle</span>
              <p className="font-semibold text-sm text-slate-800">Không có đơn hàng nào cần đối soát</p>
              <p className="text-[11px] mt-0.5">Tất cả các giao dịch đều đã được xử lý chuẩn xác.</p>
            </div>
          ) : (
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 uppercase tracking-wider font-bold text-[11px]">
                  <th className="pb-3">Mã đơn</th>
                  <th className="pb-3">Tin tuyển dụng</th>
                  <th className="pb-3">Doanh nghiệp</th>
                  <th className="pb-3">Số tiền</th>
                  <th className="pb-3">Trạng thái đơn</th>
                  <th className="pb-3">Đối soát</th>
                  <th className="pb-3">Hoàn tiền</th>
                  <th className="pb-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reconciliationOrders.map((ord) => (
                  <tr key={ord.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3 font-mono font-bold text-slate-700">#{ord.id}</td>
                    <td className="py-3 font-semibold text-slate-900 max-w-xs truncate">{ord.jobTitle}</td>
                    <td className="py-3 text-slate-600">{ord.companyName}</td>
                    <td className="py-3 font-bold text-blue-700">{ord.totalAmount?.toLocaleString('vi-VN')} đ</td>
                    <td className="py-3">
                      <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-700">
                        {ord.status}
                      </span>
                    </td>
                    <td className="py-3">
                      <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-amber-100 text-amber-800">
                        {ord.reconciliationStatus}
                      </span>
                    </td>
                    <td className="py-3">
                      <span className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                        ord.refundStatus !== 'NONE' ? 'bg-red-100 text-red-800' : 'bg-slate-100 text-slate-600'
                      }`}>
                        {ord.refundStatus}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      {ord.refundStatus === 'NONE' && ord.reconciliationStatus !== 'RECONCILED_ACTIVATED' ? (
                        <button
                          type="button"
                          onClick={() => {
                            setManualActivateOrder(ord);
                            setManualDays(ord.durationDays || 30);
                            setManualReason('');
                          }}
                          className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer"
                        >
                          Kích hoạt thủ công
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400 italic">Đã xử lý / Đã hoàn tiền</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* ── Phân trang ── */}
        {!loading && filteredJobs.length > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-[#eaedff] text-xs">
            {/* Thông tin tổng & chọn số bài/trang */}
            <div className="flex items-center gap-3 text-[#6e7977]">
              <span>
                Hiển thị{' '}
                <strong className="text-[#131b2e]">
                  {Math.min((currentPage - 1) * pageSize + 1, filteredJobs.length)}–
                  {Math.min(currentPage * pageSize, filteredJobs.length)}
                </strong>{' '}
                / <strong className="text-[#131b2e]">{filteredJobs.length}</strong> tin
              </span>
              <select
                value={pageSize}
                onChange={(e) => { setPageSize(Number(e.target.value)); setCurrentPage(1); }}
                className="px-2 py-1 rounded-lg border border-[#eaedff] bg-[#f2f3ff] text-[#131b2e] font-semibold focus:outline-none cursor-pointer"
              >
                <option value={15}>15 / trang</option>
                <option value={20}>20 / trang</option>
                <option value={50}>50 / trang</option>
              </select>
            </div>

            {/* Nút trang */}
            {totalPages > 1 && (
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setCurrentPage(1)}
                  disabled={currentPage === 1}
                  className="p-1.5 rounded-lg hover:bg-[#eaedff] disabled:opacity-30 transition-colors cursor-pointer"
                  title="Trang đầu"
                >
                  <span className="material-symbols-outlined text-[16px]">first_page</span>
                </button>
                <button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="p-1.5 rounded-lg hover:bg-[#eaedff] disabled:opacity-30 transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]">chevron_left</span>
                </button>
                {Array.from({ length: totalPages }, (_, i) => i + 1)
                  .filter((p) => p === 1 || p === totalPages || Math.abs(p - currentPage) <= 2)
                  .reduce((acc, p, idx, arr) => {
                    if (idx > 0 && p - arr[idx - 1] > 1) acc.push('…');
                    acc.push(p);
                    return acc;
                  }, [])
                  .map((item, idx) =>
                    item === '…' ? (
                      <span key={`ellipsis-${idx}`} className="px-1.5 text-[#6e7977]">…</span>
                    ) : (
                      <button
                        key={item}
                        onClick={() => setCurrentPage(item)}
                        className={`w-7 h-7 rounded-lg text-[12px] font-bold transition-colors cursor-pointer ${
                          currentPage === item
                            ? 'bg-[#005c55] text-white shadow-sm'
                            : 'hover:bg-[#eaedff] text-[#131b2e]'
                        }`}
                      >
                        {item}
                      </button>
                    )
                  )}
                <button
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  className="p-1.5 rounded-lg hover:bg-[#eaedff] disabled:opacity-30 transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]">chevron_right</span>
                </button>
                <button
                  onClick={() => setCurrentPage(totalPages)}
                  disabled={currentPage === totalPages}
                  className="p-1.5 rounded-lg hover:bg-[#eaedff] disabled:opacity-30 transition-colors cursor-pointer"
                  title="Trang cuối"
                >
                  <span className="material-symbols-outlined text-[16px]">last_page</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
      )}

      {/* ======================================================== */}
      {/* REDESIGNED MODAL DIALOG: CHI TIẾT ĐẦY ĐỦ BÀI TUYỂN DỤNG */}
      {/* ======================================================== */}
      {selectedJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/65 backdrop-blur-sm animate-fade-in">
          <div className="bg-white w-full max-w-4xl lg:max-w-5xl rounded-3xl shadow-2xl border border-[#eaedff] overflow-hidden flex flex-col max-h-[92vh]">
            {/* Modal Header */}
            <div className="px-6 py-5 bg-gradient-to-r from-[#f8f9ff] via-[#f2f3ff] to-white border-b border-[#eaedff] flex items-start justify-between gap-4">
              <div className="flex items-start gap-4">
                {/* Logo công ty */}
                <div className="w-14 h-14 rounded-2xl bg-white border border-[#eaedff] p-1.5 shadow-xs flex items-center justify-center shrink-0">
                  {selectedJob.companyLogo ? (
                    <img
                      src={selectedJob.companyLogo}
                      alt={selectedJob.companyName || 'Logo'}
                      className="w-full h-full object-contain rounded-xl"
                      onError={(e) => {
                        e.target.style.display = 'none';
                        e.target.parentElement.innerHTML =
                          '<span class="material-symbols-outlined text-[28px] text-[#6e7977]">business</span>';
                      }}
                    />
                  ) : (
                    <span className="material-symbols-outlined text-[28px] text-[#6e7977]">business</span>
                  )}
                </div>

                {/* Tiêu đề & Thông tin cơ bản */}
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#005c55]">
                      {selectedJob.companyName || 'Công ty ẩn danh'}
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-[#eaedff] text-[#3e4947]">
                      Mã: KJ-{selectedJob.id}
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-[#e0f7ef] text-[#00695c]">
                      {selectedJob.categoryName || 'Chung'}
                    </span>
                    {selectedJob.isFeatured && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-[#fff8e1] text-[#b78103] flex items-center gap-0.5">
                        <span className="material-symbols-outlined text-[12px]">star</span>
                        Nổi bật
                      </span>
                    )}
                  </div>

                  <h3 className="text-xl sm:text-2xl font-black text-[#131b2e] leading-snug mt-1">
                    {selectedJob.title}
                  </h3>

                  <div className="flex items-center gap-3 text-[11px] text-[#6e7977] mt-1 flex-wrap">
                    <span className="flex items-center gap-1">
                      <span className="material-symbols-outlined text-[14px]">calendar_today</span>
                      Ngày tạo: {selectedJob.postedAt ? new Date(selectedJob.postedAt).toLocaleDateString('vi-VN') : 'Chưa công khai'}
                    </span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <span className="material-symbols-outlined text-[14px]">badge</span>
                      Hình thức: {formatWorkingMode(selectedJob.workingMode)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Nút đóng */}
              <button
                onClick={handleCloseJobDetail}
                className="w-9 h-9 rounded-full bg-white hover:bg-[#eaedff] border border-[#eaedff] flex items-center justify-center text-[#6e7977] hover:text-[#131b2e] transition-colors cursor-pointer shrink-0"
                title="Đóng modal"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto space-y-6 text-xs">
              {/* 1. KHU VỰC: KẾT QUẢ KIỂM DUYỆT BẰNG AI */}
              <div className="p-5 rounded-2xl border border-[#eaedff] bg-gradient-to-br from-[#f8f9ff] via-white to-[#f0f7ff] shadow-xs space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-3 pb-3 border-b border-[#eaedff]">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-[#005c55] text-white flex items-center justify-center shadow-xs">
                      <span className="material-symbols-outlined text-[20px]">smart_toy</span>
                    </div>
                    <div>
                      <h4 className="font-extrabold text-sm uppercase tracking-wider text-[#131b2e]">
                        KẾT QUẢ KIỂM DUYỆT BẰNG AI
                      </h4>
                      <p className="text-[11px] text-[#6e7977]">
                        Hệ thống AI Moderation Service phân loại tự động 6 nhóm vi phạm nội dung tuyển dụng.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {renderAiModerationBadge(selectedJob.latestModeration)}
                    <button
                      type="button"
                      disabled={isAiBusy}
                      onClick={() => handleRunAiCheck(selectedJob.id)}
                      className="px-3 py-1.5 bg-white hover:bg-[#eaedff] border border-[#eaedff] text-[#005c55] font-bold rounded-xl text-xs flex items-center gap-1.5 shadow-2xs transition-all disabled:opacity-50 cursor-pointer"
                      title="Gửi nội dung tới AI Service để phân tích lại"
                    >
                      <span className={`material-symbols-outlined text-[15px] ${moderatingJobId === selectedJob.id ? 'animate-spin' : ''}`}>
                        refresh
                      </span>
                      {moderatingJobId === selectedJob.id ? 'Đang phân tích...' : 'Chạy lại kiểm duyệt'}
                    </button>
                  </div>
                </div>

                {/* Chi tiết phân tích AI & Bảng 6 nhãn */}
                {(() => {
                  const mod = selectedJob.latestModeration;

                  if (!mod) {
                    return (
                      <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 flex items-center justify-between gap-3 text-xs">
                        <div className="flex items-center gap-2">
                          <span className="material-symbols-outlined text-slate-500 text-[18px]">info</span>
                          <span>Bài đăng này chưa được quét qua hệ thống AI Moderation. Quản trị viên có thể chạy kiểm duyệt ngay.</span>
                        </div>
                        <button
                          type="button"
                          disabled={isAiBusy}
                          onClick={() => handleRunAiCheck(selectedJob.id)}
                          className="px-3 py-1.5 bg-[#005c55] hover:bg-[#004843] text-white font-bold rounded-xl text-xs shrink-0 cursor-pointer disabled:opacity-50 transition-colors"
                        >
                          {moderatingJobId === selectedJob.id ? 'Đang phân tích...' : 'Phân tích ngay'}
                        </button>
                      </div>
                    );
                  }

                  if (mod.moderationStatus === 'error') {
                    const errorMsg = mod?.result?.error || 'Không thể kết nối đến hệ thống AI Moderation Service hoặc thời gian chờ xử lý quá hạn (Timeout).';
                    return (
                      <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 space-y-3">
                        <div className="flex items-start gap-2.5">
                          <span className="material-symbols-outlined text-[20px] text-amber-600 mt-0.5">error</span>
                          <div className="space-y-1">
                            <p className="font-bold text-xs text-amber-900">
                              Lỗi kiểm duyệt AI: Quá trình quét tự động gặp sự cố hoặc dịch vụ phản hồi quá thời gian quy định
                            </p>
                            <p className="text-[11px] text-amber-800 font-mono bg-white/80 p-2 rounded-lg border border-amber-200">
                              {errorMsg}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-amber-200/60 flex-wrap gap-2 text-xs">
                          <p className="text-[11px] text-amber-800 italic">
                            * Quản trị viên có thể <strong>kiểm duyệt thủ công</strong> (Duyệt / Từ chối) ở thanh tác vụ bên dưới, hoặc nhấn thử lại:
                          </p>
                          <button
                            type="button"
                            disabled={isAiBusy}
                            onClick={() => handleRunAiCheck(selectedJob.id)}
                            className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <span className={`material-symbols-outlined text-[15px] ${moderatingJobId === selectedJob.id ? 'animate-spin' : ''}`}>
                              refresh
                            </span>
                            <span>{moderatingJobId === selectedJob.id ? 'Đang kiểm tra...' : 'Thử phân tích lại'}</span>
                          </button>
                        </div>
                      </div>
                    );
                  }

                  const results = mod?.result?.results || {};
                  const hasResults = Object.keys(results).length > 0;

                  if (!hasResults) {
                    return (
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 text-xs">
                        Không có dữ liệu chi tiết cho lần kiểm duyệt này.
                      </div>
                    );
                  }

                  const detectedLabels = ORDERED_LABEL_KEYS.filter((k) => results[k]?.prediction === 1);
                  const isRiskDetected = detectedLabels.length > 0;

                  return (
                    <div className="space-y-3">
                      {/* Banner tổng quan */}
                      {isRiskDetected ? (
                        <div className="p-3.5 rounded-xl bg-[#fff2f0] border border-[#ffccc7] text-[#ba1a1a] flex items-center justify-between gap-3 text-xs">
                          <div className="flex items-center gap-2 font-bold">
                            <span className="material-symbols-outlined text-[18px] text-[#cf1322]">warning</span>
                            <span>CẢNH BÁO: AI phát hiện {detectedLabels.length} nhóm dấu hiệu vi phạm cần kiểm tra kỹ!</span>
                          </div>
                          <span className="text-[11px] font-semibold text-[#8c1d1d] shrink-0">
                            Yêu cầu xem xét trước khi duyệt
                          </span>
                        </div>
                      ) : (
                        <div className="p-3 rounded-xl bg-[#e6fbf2] border border-[#7bd8b1] text-[#00513a] flex items-center gap-2 text-xs font-semibold">
                          <span className="material-symbols-outlined text-[18px] text-[#007952]">check_circle</span>
                          <span>Không phát hiện dấu hiệu bất thường trên cả 6 nhóm kiểm duyệt AI.</span>
                        </div>
                      )}

                      {/* Bảng chi tiết 6 nhãn */}
                      <div className="overflow-x-auto rounded-xl border border-[#eaedff] bg-white shadow-2xs">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead>
                            <tr className="bg-[#f8f9ff] text-[#4b5563] font-bold border-b border-[#eaedff]">
                              <th className="py-2.5 px-3.5">Nhóm kiểm duyệt</th>
                              <th className="py-2.5 px-3.5">Kết quả</th>
                              <th className="py-2.5 px-3.5 text-right">Xác suất</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#eaedff]">
                            {ORDERED_LABEL_KEYS.map((key) => {
                              const labelInfo = MODERATION_LABELS[key] || { name: key, description: '' };
                              const item = results[key] || { prediction: 0, probability: 0 };
                              const isDetected = item.prediction === 1;
                              const probPercent = (Number(item.probability || 0) * 100).toFixed(2);

                              return (
                                <tr
                                  key={key}
                                  className={`transition-colors ${
                                    isDetected ? 'bg-[#fff5f5] hover:bg-[#ffebeb]' : 'bg-white hover:bg-[#fafbff]'
                                  }`}
                                >
                                  <td className="py-2.5 px-3.5">
                                    <div className="font-bold text-[#131b2e] flex items-center gap-1.5">
                                      {labelInfo.name}
                                      {isDetected && (
                                        <span className="material-symbols-outlined text-[#cf1322] text-[15px]">priority_high</span>
                                      )}
                                    </div>
                                    <div className="text-[10px] text-[#6e7977] font-mono mt-0.5">
                                      {key}
                                      {labelInfo.description && (
                                        <span className="font-sans text-slate-400 font-normal"> &bull; {labelInfo.description}</span>
                                      )}
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-3.5 whitespace-nowrap">
                                    {isDetected ? (
                                      <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#ffdad6] text-[#ba1a1a] inline-flex items-center gap-1 border border-[#ffb4ab]">
                                        <span className="material-symbols-outlined text-[13px]">warning</span>
                                        Phát hiện
                                      </span>
                                    ) : (
                                      <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#e6fbf2] text-[#00513a] inline-flex items-center gap-1 border border-[#a3e9c9]">
                                        <span className="material-symbols-outlined text-[13px]">check</span>
                                        Không phát hiện
                                      </span>
                                    )}
                                  </td>
                                  <td className="py-2.5 px-3.5 text-right whitespace-nowrap">
                                    <div className="font-mono font-bold text-xs">
                                      <span className={isDetected ? 'text-[#cf1322] font-extrabold' : 'text-slate-700'}>
                                        {probPercent}%
                                      </span>
                                    </div>
                                    <div className="w-24 ml-auto mt-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                      <div
                                        className={`h-full rounded-full transition-all duration-300 ${isDetected ? 'bg-[#cf1322]' : 'bg-[#007952]'}`}
                                        style={{ width: `${Math.min(100, Math.max(0, Number(probPercent)))}%` }}
                                      />
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>

                      {/* Ghi chú: Quyết định cuối cùng thuộc về Admin */}
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 flex items-start gap-2">
                        <span className="material-symbols-outlined text-slate-400 text-[16px] shrink-0 mt-0.5">info</span>
                        <p className="italic">
                          <strong>Lưu ý:</strong> Kết quả AI chỉ mang tính chất hỗ trợ và tham khảo sơ bộ. Quản trị viên chịu trách nhiệm xem xét toàn diện nội dung tuyển dụng và đưa ra quyết định phê duyệt hoặc từ chối bài đăng cuối cùng.
                        </p>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* 2. KHỐI THÔNG SỐ ĐÃI NGỘ & ĐIỀU KIỆN (4 Card Highlights) */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {/* Mức lương */}
                <div className="p-3.5 bg-[#f8f9ff] rounded-2xl border border-[#eaedff] flex flex-col justify-between">
                  <div className="flex items-center gap-1.5 text-[#6e7977] font-semibold text-[11px]">
                    <span className="material-symbols-outlined text-[16px] text-[#005c55]">payments</span>
                    <span>Mức lương</span>
                  </div>
                  <p className="font-extrabold text-[#005c55] text-sm mt-1.5 whitespace-nowrap">
                    {formatSalary(selectedJob.salaryMin, selectedJob.salaryMax)}
                  </p>
                </div>

                {/* Hình thức */}
                <div className="p-3.5 bg-[#f8f9ff] rounded-2xl border border-[#eaedff] flex flex-col justify-between">
                  <div className="flex items-center gap-1.5 text-[#6e7977] font-semibold text-[11px]">
                    <span className="material-symbols-outlined text-[16px] text-[#005c55]">work_history</span>
                    <span>Hình thức</span>
                  </div>
                  <p className="font-bold text-[#131b2e] text-sm mt-1.5">
                    {formatWorkingMode(selectedJob.workingMode)}
                  </p>
                </div>

                {/* Số lượng tuyển */}
                <div className="p-3.5 bg-[#f8f9ff] rounded-2xl border border-[#eaedff] flex flex-col justify-between">
                  <div className="flex items-center gap-1.5 text-[#6e7977] font-semibold text-[11px]">
                    <span className="material-symbols-outlined text-[16px] text-[#005c55]">group</span>
                    <span>Chỉ tiêu tuyển</span>
                  </div>
                  <p className="font-bold text-[#131b2e] text-sm mt-1.5">
                    {selectedJob.vacancies || 1} nhân sự
                  </p>
                </div>

                {/* Hạn nộp */}
                <div className="p-3.5 bg-[#f8f9ff] rounded-2xl border border-[#eaedff] flex flex-col justify-between">
                  <div className="flex items-center gap-1.5 text-[#6e7977] font-semibold text-[11px]">
                    <span className="material-symbols-outlined text-[16px] text-[#005c55]">event</span>
                    <span>Hạn nộp</span>
                  </div>
                  <p className="font-bold text-[#131b2e] text-sm mt-1.5">
                    {selectedJob.applicationDeadline || 'Không giới hạn'}
                  </p>
                </div>
              </div>

              {/* 3. KHỐI ĐỊA ĐIỂM LÀM VIỆC & KỸ NĂNG/CHUYÊN MÔN (2 Cột) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Địa điểm */}
                <div className="p-4 bg-[#f8f9ff] rounded-2xl border border-[#eaedff] space-y-2">
                  <div className="flex items-center gap-1.5 text-[#6e7977] font-bold text-xs uppercase tracking-wider">
                    <span className="material-symbols-outlined text-[18px] text-[#005c55]">location_on</span>
                    <span>Địa Điểm Làm Việc</span>
                  </div>
                  <div className="space-y-1.5 pt-1">
                    {Array.isArray(selectedJob.addresses) && selectedJob.addresses.length > 0 ? (
                      selectedJob.addresses.map((addr, aIdx) => (
                        <div
                          key={addr.id ?? aIdx}
                          className="bg-white p-2.5 rounded-xl border border-[#eaedff] text-[11px] space-y-0.5"
                        >
                          <div className="font-bold text-[#131b2e] flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#005c55]"></span>
                            <span>{addr.provinceName || 'Tỉnh / Thành phố'}</span>
                          </div>
                          <p className="text-[#55605e] pl-2.5">
                            {addr.addressDetail || 'Chưa có địa chỉ cụ thể'}
                          </p>
                        </div>
                      ))
                    ) : (
                      <p className="text-sm font-semibold text-[#131b2e]">
                        {selectedJob.location || 'Chưa cập nhật địa điểm'}
                      </p>
                    )}
                  </div>
                </div>

                {/* Yêu cầu học vấn, Chuyên môn & Kỹ năng */}
                <div className="p-4 bg-[#f8f9ff] rounded-2xl border border-[#eaedff] space-y-3">
                  <div className="flex items-center gap-1.5 text-[#6e7977] font-bold text-xs uppercase tracking-wider">
                    <span className="material-symbols-outlined text-[18px] text-[#005c55]">psychology</span>
                    <span>Kỹ Năng & Chuyên Môn Yêu Cầu</span>
                  </div>

                  {/* Yêu cầu học vấn */}
                  <div>
                    <span className="text-[11px] text-[#6e7977] font-semibold">Yêu cầu học vấn:</span>
                    <p className="text-xs font-bold text-[#131b2e] mt-0.5">
                      {selectedJob.educationalRequirement || 'Không yêu cầu cụ thể bằng cấp'}
                    </p>
                  </div>

                  {/* Chuyên môn liên kết */}
                  {jobSpecializations.length > 0 && (
                    <div>
                      <span className="text-[11px] text-[#6e7977] font-semibold block mb-1">Chuyên môn nghề:</span>
                      <div className="flex flex-wrap gap-1.5">
                        {jobSpecializations.map((spec, sIdx) => (
                          <span
                            key={spec.id || sIdx}
                            className="px-2.5 py-0.5 bg-[#e0f7ef] text-[#00695c] font-semibold text-[11px] rounded-lg border border-[#b2dfdb]"
                          >
                            {spec.name}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Kỹ năng liên quan */}
                  {jobSkills.length > 0 && (
                    <div>
                      <span className="text-[11px] text-[#6e7977] font-semibold block mb-1">Kỹ năng mong đợi:</span>
                      <div className="flex flex-wrap gap-1.5">
                        {jobSkills.map((skill, kIdx) => (
                          <span
                            key={skill.id || kIdx}
                            className="px-2.5 py-0.5 bg-white text-[#005c55] font-semibold text-[11px] rounded-lg border border-[#eaedff] shadow-2xs"
                          >
                            {skill.skillName}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* 4. KHỐI NỘI DUNG MÔ TẢ CHI TIẾT BÀI ĐĂNG (JOB DETAILS) */}
              <div className="space-y-4 pt-2">
                <div className="flex items-center justify-between border-b border-[#eaedff] pb-2">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-6 rounded-full bg-[#005c55]"></span>
                    <h4 className="text-sm font-black text-[#131b2e] tracking-tight uppercase">
                      Nội Dung Chi Tiết Bài Tuyển Dụng (Job Description & Requirements)
                    </h4>
                  </div>
                  <span className="text-[11px] text-[#6e7977] font-semibold">
                    {loadingDetails ? 'Đang tải...' : `${jobDetails.length} phần nội dung`}
                  </span>
                </div>

                {loadingDetails ? (
                  <div className="py-10 text-center text-xs text-[#6e7977] bg-[#f8f9ff] rounded-2xl border border-[#eaedff]">
                    <div className="inline-block animate-spin w-5 h-5 border-2 border-[#005c55] border-t-transparent rounded-full mb-2"></div>
                    <p>Đang tải toàn bộ mô tả chi tiết bài viết...</p>
                  </div>
                ) : jobDetails.length > 0 ? (
                  <div className="space-y-4">
                    {jobDetails.map((detail, idx) => (
                      <div
                        key={detail.id || idx}
                        className="p-5 bg-[#fbfcff] rounded-2xl border border-[#eaedff] shadow-xs space-y-2.5 transition-all hover:border-[#ccd7ff]"
                      >
                        <div className="flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-[#005c55]"></span>
                          <h5 className="font-extrabold text-sm text-[#131b2e]">
                            {detail.title || `Mục chi tiết #${idx + 1}`}
                          </h5>
                        </div>
                        <div className="pl-4 border-l-2 border-[#eaedff]">
                          <RichTextViewer content={detail.content} className="text-[13px] text-[#2c3635]" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-6 text-center text-xs text-[#6e7977] bg-[#f8f9ff] rounded-2xl border border-[#eaedff]">
                    <span className="material-symbols-outlined text-3xl text-[#6e7977]/50 mb-1">description</span>
                    <p className="font-bold text-[#131b2e]">Chưa có nội dung mô tả chi tiết</p>
                    <p className="text-[11px] mt-0.5">Nhà tuyển dụng chưa bổ sung các mục chi tiết công việc.</p>
                  </div>
                )}
              </div>

              {/* Trạng thái hiện tại */}
              <div className="flex items-center justify-between p-3.5 bg-[#f2f3ff] rounded-2xl border border-[#eaedff] text-xs">
                <span className="text-[#6e7977] font-semibold">Trạng thái phát hành hiện tại:</span>
                <span
                  className={`px-3 py-1 rounded-full font-bold text-xs ${
                    selectedJob.status === 'open'
                      ? 'bg-[#97f5cc]/60 text-[#00513a]'
                      : selectedJob.status === 'draft'
                      ? 'bg-[#ffe082]/70 text-[#795548]'
                      : 'bg-[#ffdad6] text-[#ba1a1a]'
                  }`}
                >
                  {selectedJob.status === 'open'
                    ? 'Đang tuyển (Công khai trên toàn hệ thống)'
                    : selectedJob.status === 'draft'
                    ? 'Chờ duyệt / Chưa công khai'
                    : 'Đã đóng tuyển dụng'}
                </span>
              </div>
            </div>

            {/* Modal Actions Footer */}
            <div className="px-6 py-4 bg-[#f2f3ff] border-t border-[#eaedff] flex items-center justify-between flex-wrap gap-3">
              <button
                type="button"
                onClick={() => handleDeleteJob(selectedJob.id, selectedJob.title)}
                className="px-4 py-2.5 bg-[#ffdad6]/70 hover:bg-[#ffdad6] text-[#ba1a1a] font-bold rounded-xl text-xs transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <span className="material-symbols-outlined text-[16px]">delete</span>
                <span>Xóa tin này</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCloseJobDetail}
                  className="px-5 py-2.5 bg-white hover:bg-[#eaedff] border border-[#eaedff] text-[#3e4947] font-bold rounded-xl text-xs transition-colors cursor-pointer"
                >
                  Đóng
                </button>

                {selectedJob.status !== 'open' ? (
                  <>
                    <button
                      type="button"
                      disabled={actionLoadingId === selectedJob.id}
                      onClick={() => handleOpenRejectModal(selectedJob)}
                      className="px-4 py-2.5 bg-[#ffdad6] hover:bg-[#ffb4ab] text-[#ba1a1a] font-bold rounded-xl text-xs transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                    >
                      <span className="material-symbols-outlined text-[16px]">cancel</span>
                      <span>Từ chối duyệt</span>
                    </button>
                    <button
                      type="button"
                      disabled={actionLoadingId === selectedJob.id}
                      onClick={() => handleApproveJob(selectedJob)}
                      className="px-6 py-2.5 bg-[#005c55] hover:bg-[#007952] text-white font-bold rounded-xl text-xs shadow-md transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                    >
                      <span className="material-symbols-outlined text-[16px]">check_circle</span>
                      <span>Duyệt & Công Khai</span>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={actionLoadingId === selectedJob.id}
                      onClick={() => handleUpdateStatus(selectedJob.id, selectedJob.title, 'draft')}
                      className="px-4 py-2.5 bg-white hover:bg-[#eaedff] border border-[#eaedff] text-[#795548] font-bold rounded-xl text-xs transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                    >
                      <span className="material-symbols-outlined text-[16px]">undo</span>
                      <span>Chuyển về Chờ duyệt</span>
                    </button>
                    <button
                      type="button"
                      disabled={actionLoadingId === selectedJob.id}
                      onClick={() => handleUpdateStatus(selectedJob.id, selectedJob.title, 'closed')}
                      className="px-5 py-2.5 bg-[#131b2e] hover:bg-[#232f48] text-white font-bold rounded-xl text-xs transition-colors cursor-pointer flex items-center gap-1.5"
                    >
                      <span className="material-symbols-outlined text-[16px]">pause_circle</span>
                      <span>Đóng tuyển dụng</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Từ chối hàng loạt */}
      {bulkRejectModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white w-full max-w-md rounded-2xl p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2 text-red-600 font-bold text-base">
                <span className="material-symbols-outlined">report</span>
                <span>Từ chối hàng loạt ({selectedJobIds.length} tin)</span>
              </div>
              <button
                type="button"
                onClick={() => setBulkRejectModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-700 block">
                Lý do từ chối chung <span className="text-red-500">*</span>:
              </label>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_REJECT_REASONS.map((reason) => {
                  const isSelected = rejectReason.includes(reason);
                  return (
                    <button
                      key={reason}
                      type="button"
                      onClick={() =>
                        setRejectReason((prev) => {
                          const trimmed = prev.trim();
                          if (!trimmed) return reason;
                          if (trimmed.includes(reason)) return prev;
                          return `${trimmed}; ${reason}`;
                        })
                      }
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer text-left ${
                        isSelected
                          ? 'bg-red-50 text-red-700 border-red-300'
                          : 'bg-slate-50 hover:bg-red-50/70 text-slate-700 hover:text-red-700 border-slate-200 hover:border-red-200'
                      }`}
                    >
                      + {reason}
                    </button>
                  );
                })}
              </div>
              <textarea
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Nhập lý do từ chối sẽ áp dụng tuần tự cho các tin đã chọn..."
                rows={4}
                className="w-full text-xs p-3 border border-slate-200 rounded-xl focus:border-red-500 focus:ring-1 focus:ring-red-500 outline-none resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setBulkRejectModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleConfirmBulkReject}
                className="px-4 py-2 text-xs font-bold bg-red-600 hover:bg-red-700 text-white rounded-xl shadow-xs transition-colors cursor-pointer"
              >
                Xác nhận từ chối hàng loạt
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Từ chối duyệt tin */}
      {rejectModalJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white w-full max-w-md rounded-2xl p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2 text-red-600 font-bold text-base">
                <span className="material-symbols-outlined">report</span>
                <span>Từ chối duyệt tin</span>
              </div>
              <button
                type="button"
                onClick={() => setRejectModalJob(null)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div>
              <p className="text-xs text-slate-500 mb-1">Tin tuyển dụng:</p>
              <p className="text-sm font-bold text-slate-800 line-clamp-1">{rejectModalJob.title}</p>
              <p className="text-xs text-slate-600 mt-0.5">{rejectModalJob.companyName}</p>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-700 block">
                Lý do từ chối <span className="text-red-500">*</span>:
              </label>

              <div className="space-y-1">
                <span className="text-[11px] font-medium text-slate-500 block">Chọn nhanh lý do:</span>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_REJECT_REASONS.map((reason) => {
                    const isSelected = rejectReason.includes(reason);
                    return (
                      <button
                        key={reason}
                        type="button"
                        onClick={() =>
                          setRejectReason((prev) => {
                            const trimmed = prev.trim();
                            if (!trimmed) return reason;
                            if (trimmed.includes(reason)) return prev;
                            return `${trimmed}; ${reason}`;
                          })
                        }
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer text-left ${
                          isSelected
                            ? 'bg-red-50 text-red-700 border-red-300'
                            : 'bg-slate-50 hover:bg-red-50/70 text-slate-700 hover:text-red-700 border-slate-200 hover:border-red-200'
                        }`}
                      >
                        + {reason}
                      </button>
                    );
                  })}
                </div>
              </div>

              <textarea
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Nhập lý do cụ thể (nội dung chưa đạt, vi phạm chính sách tuyển dụng, lừa đảo...)"
                rows={4}
                className="w-full text-xs p-3 border border-slate-200 rounded-xl focus:border-red-500 focus:ring-1 focus:ring-red-500 outline-none resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setRejectModalJob(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={actionLoadingId === rejectModalJob.id}
                onClick={handleConfirmReject}
                className="px-4 py-2 text-xs font-bold bg-red-600 hover:bg-red-700 text-white rounded-xl shadow-xs transition-colors cursor-pointer disabled:opacity-50"
              >
                {actionLoadingId === rejectModalJob.id ? 'Đang xử lý...' : 'Xác nhận từ chối'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Kích hoạt thủ công cho đơn đối soát */}
      {manualActivateOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white w-full max-w-lg rounded-2xl p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2 text-blue-600 font-bold text-base">
                <span className="material-symbols-outlined">verified</span>
                <span>Kích hoạt tin thủ công (Đối soát)</span>
              </div>
              <button
                type="button"
                onClick={() => setManualActivateOrder(null)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="bg-blue-50/70 border border-blue-100 rounded-xl p-3.5 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Mã đơn hàng:</span>
                <span className="font-mono font-bold text-slate-800">#{manualActivateOrder.id}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Tin tuyển dụng:</span>
                <span className="font-semibold text-slate-900 max-w-xs truncate">{manualActivateOrder.jobTitle}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Doanh nghiệp:</span>
                <span className="font-medium text-slate-800">{manualActivateOrder.companyName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Số tiền đã trả:</span>
                <span className="font-bold text-blue-700">{manualActivateOrder.totalAmount?.toLocaleString('vi-VN')} đ</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Lý do đối soát:</span>
                <span className="font-bold text-amber-700">{manualActivateOrder.reconciliationStatus}</span>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Số ngày hiển thị được cấp:
                </label>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={manualDays}
                  onChange={(e) => setManualDays(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-full text-xs p-2.5 border border-slate-200 rounded-xl focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Lý do / Ghi chú đối soát của Admin <span className="text-red-500">*</span>:
                </label>
                <textarea
                  value={manualReason}
                  onChange={(e) => setManualReason(e.target.value)}
                  placeholder="Ghi chú xác minh giao dịch (VD: Đã kiểm tra sao kê ngân hàng nộp tiền đúng sau khi đơn quá hạn...)"
                  rows={3}
                  className="w-full text-xs p-3 border border-slate-200 rounded-xl focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none resize-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setManualActivateOrder(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleManualActivate}
                className="px-5 py-2 text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white rounded-xl shadow-xs transition-colors cursor-pointer"
              >
                Kích hoạt ngay
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
