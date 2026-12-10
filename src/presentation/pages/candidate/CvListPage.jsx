import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  getCvs,
  createCv,
  updateCv,
  deleteCv,
  setCvPublicStatus,
  getCurrentCvPdf,
  getCvPdfDownloadUrl,
  uploadCvPdf,
  profileApi,
  scoreCv,
  getCvAnalyses,
} from '../../../infrastructure/api';
import { hasAuthCookie } from '../../../infrastructure/utils/cookieUtils';
import { downloadFileFromUrl } from '../../../infrastructure/utils/downloadUtils';

/**
 * Format bytes into human readable format (KB, MB)
 */
function formatFileSize(bytes) {
  if (!bytes || isNaN(bytes)) return '0 B';
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
}

/**
 * Format ISO datetime string to VN format
 */
function formatDate(dateStr) {
  if (!dateStr) return '';
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return dateStr;
  }
}

/**
 * 8 nhóm tiêu chí chấm điểm chất lượng CV (Thang 100 điểm)
 */
const CRITERIA_DEFINITIONS = [
  { key: 'personalInfo', scoreKey: 'personalInfoScore', label: 'Thông tin cá nhân & liên hệ', desc: 'Họ tên, email, SĐT, liên kết hồ sơ đầy đủ và rõ ràng.', icon: 'contact_page', maxScore: 10 },
  { key: 'introduction', scoreKey: 'objectiveScore', label: 'Mục tiêu nghề nghiệp / Giới thiệu', desc: 'Định hướng vị trí ứng tuyển và tóm tắt giá trị bản thân.', icon: 'flag', maxScore: 10 },
  { key: 'skills', scoreKey: 'skillScore', label: 'Kỹ năng chuyên môn', desc: 'Các kỹ năng kỹ thuật/chuyên ngành phù hợp với vị trí.', icon: 'psychology', maxScore: 20 },
  { key: 'experience', scoreKey: 'experienceScore', label: 'Kinh nghiệm làm việc', desc: 'Quá trình công tác, vai trò đảm nhiệm và thành tích đạt được.', icon: 'work', maxScore: 20 },
  { key: 'projects', scoreKey: 'projectScore', label: 'Dự án thực tế & Định lượng', desc: 'Mô tả sản phẩm/dự án và số liệu kết quả cụ thể.', icon: 'terminal', maxScore: 20 },
  { key: 'education', scoreKey: 'educationScore', label: 'Học vấn & Trình độ', desc: 'Trường đào tạo, chuyên ngành, bằng cấp hoặc GPA.', icon: 'school', maxScore: 10 },
  { key: 'certificates', scoreKey: 'certificateScore', label: 'Chứng chỉ & Ngoại ngữ', desc: 'Chứng chỉ chuyên môn, chứng chỉ tiếng Anh/ngoại ngữ.', icon: 'military_tech', maxScore: 5 },
  { key: 'format', scoreKey: 'formatScore', label: 'Cấu trúc & Trình bày', desc: 'Bố cục mạch lạc, độ dài hợp lý, không lỗi trình bày.', icon: 'format_align_left', maxScore: 5 },
];

export default function CvListPage() {
  const navigate = useNavigate();

  // Candidate Profile & CV State
  const [candidateId, setCandidateId] = useState(null);
  const [candidateProfile, setCandidateProfile] = useState(null);
  const [cvList, setCvList] = useState([]);
  const [cvPdfMap, setCvPdfMap] = useState({}); // { [cvId]: { pdfInfo, downloadUrl, hasPdf: boolean, loading: boolean } }
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [toast, setToast] = useState(null); // { type: 'success' | 'error', message: string }

  // New CV Upload State
  const [selectedFile, setSelectedFile] = useState(null);
  const [cvTitle, setCvTitle] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef(null);

  // Update PDF for existing CV Modal State
  const [updatePdfCv, setUpdatePdfCv] = useState(null);
  const [updateFile, setUpdateFile] = useState(null);
  const [isUpdatingPdf, setIsUpdatingPdf] = useState(false);
  const updateFileInputRef = useRef(null);

  // Rename CV Modal State
  const [renameCv, setRenameCv] = useState(null);
  const [renameTitle, setRenameTitle] = useState('');
  const [isRenaming, setIsRenaming] = useState(false);

  // Delete CV Modal State
  const [deleteTargetCv, setDeleteTargetCv] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Public CV Toggle Modal State
  const [confirmPublicCv, setConfirmPublicCv] = useState(null);
  const [isTogglingPublic, setIsTogglingPublic] = useState(false);
  const [parsingError, setParsingError] = useState(null); // { code, message, cvTitle }

  // PDF Preview Modal State
  const [previewPdf, setPreviewPdf] = useState(null); // { title, downloadUrl, fileName, versionNo, size }

  // AI Scoring Modal State
  const [scoringCv, setScoringCv] = useState(null);
  const [isScoring, setIsScoring] = useState(false);
  const [scoringResult, setScoringResult] = useState(null);
  const [targetJobTitle, setTargetJobTitle] = useState('');
  const [scoringError, setScoringError] = useState('');
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [isSlowScoring, setIsSlowScoring] = useState(false);

  // Nhắc nhở người dùng nếu hệ thống AI gặp Cold Start
  useEffect(() => {
    let timer;
    if (isScoring) {
      setIsSlowScoring(false);
      timer = setTimeout(() => {
        setIsSlowScoring(true);
      }, 3500);
    } else {
      setIsSlowScoring(false);
    }
    return () => clearTimeout(timer);
  }, [isScoring]);

  // Chuẩn hóa danh sách ưu điểm nổi bật từ kết quả AI
  const strengthsList = useMemo(() => {
    if (!scoringResult) return [];
    if (Array.isArray(scoringResult.strengths) && scoringResult.strengths.length > 0) return scoringResult.strengths;
    if (Array.isArray(scoringResult.parsedData?.strengths) && scoringResult.parsedData.strengths.length > 0) return scoringResult.parsedData.strengths;

    // Fallback thông minh: Tự động trích xuất các ưu điểm từ 8 nhóm tiêu chí đạt điểm tốt (>= 75%)
    const derived = [];
    const scoring = scoringResult.parsedData?.scoring || {};

    // 1. Thông tin cá nhân & liên hệ
    const pScore = scoring.personalInfo?.score ?? scoring.personalInfoScore ?? 0;
    const pMax = scoring.personalInfo?.maxScore ?? 10;
    if (pMax > 0 && pScore / pMax >= 0.75) {
      derived.push(scoring.personalInfo?.reason || 'Thông tin cá nhân và phương thức liên hệ đầy đủ, rõ ràng và chuyên nghiệp.');
    }

    // 2. Kỹ năng chuyên môn
    const sScore = scoring.skills?.score ?? scoring.skillScore ?? 0;
    const sMax = scoring.skills?.maxScore ?? 20;
    if (sMax > 0 && sScore / sMax >= 0.75) {
      derived.push(scoring.skills?.reason || 'Kỹ năng chuyên môn phong phú và phù hợp với định hướng công việc.');
    }

    // 3. Kinh nghiệm làm việc
    const eScore = scoring.experience?.score ?? scoring.experienceScore ?? 0;
    const eMax = scoring.experience?.maxScore ?? 20;
    if (eMax > 0 && eScore / eMax >= 0.75) {
      derived.push(scoring.experience?.reason || 'Kinh nghiệm làm việc có các mốc thời gian rõ ràng, thể hiện quá trình công tác ổn định.');
    }

    // 4. Dự án thực tế & Định lượng
    const prScore = scoring.projects?.score ?? scoring.projectScore ?? 0;
    const prMax = scoring.projects?.maxScore ?? 20;
    if (prMax > 0 && prScore / prMax >= 0.75) {
      derived.push(scoring.projects?.reason || 'Dự án thực tế được trình bày rõ ràng và có số liệu định lượng thành tích cụ thể.');
    }

    // 5. Học vấn
    const eduScore = scoring.education?.score ?? scoring.educationScore ?? 0;
    const eduMax = scoring.education?.maxScore ?? 10;
    if (eduMax > 0 && eduScore / eduMax >= 0.75) {
      derived.push(scoring.education?.reason || 'Học vấn đạt trình độ chuẩn mực tại cơ sở đào tạo chuyên ngành.');
    }

    // 6. Chứng chỉ & Ngoại ngữ
    const certScore = scoring.certificates?.score ?? scoring.certificateScore ?? 0;
    const certMax = scoring.certificates?.maxScore ?? 5;
    if (certMax > 0 && certScore / certMax >= 0.75) {
      derived.push(scoring.certificates?.reason || 'Có chứng chỉ chuyên môn hoặc ngoại ngữ bổ trợ, tạo điểm cộng uy tín.');
    }

    // 7. Cấu trúc & Định dạng
    const fScore = scoring.format?.score ?? scoring.formatScore ?? 0;
    const fMax = scoring.format?.maxScore ?? 5;
    if (fMax > 0 && fScore / fMax >= 0.75) {
      derived.push(scoring.format?.reason || 'Bố cục CV có cấu trúc hợp lý, độ dài cân đối và dễ theo dõi.');
    }

    // Fallback tổng quát nếu điểm CV khá tốt mà các tiêu chí chưa khớp
    if (derived.length === 0 && (Number(scoringResult.qualityScore) || 0) >= 40) {
      derived.push('Hồ sơ đã bước đầu thiết lập được khung thông tin cá nhân và định hướng nghề nghiệp.');
    }

    return derived;
  }, [scoringResult]);

  // Chuẩn hóa danh sách nhược điểm / hạn chế từ kết quả AI
  const weaknessesList = useMemo(() => {
    if (!scoringResult) return [];
    if (Array.isArray(scoringResult.weaknesses) && scoringResult.weaknesses.length > 0) return scoringResult.weaknesses;
    if (Array.isArray(scoringResult.parsedData?.weaknesses) && scoringResult.parsedData.weaknesses.length > 0) return scoringResult.parsedData.weaknesses;

    // Fallback thông minh: Trích xuất từ các tiêu chí điểm dưới chuẩn (< 60%)
    const derived = [];
    const scoring = scoringResult.parsedData?.scoring || {};

    const pScore = scoring.personalInfo?.score ?? scoring.personalInfoScore ?? 10;
    const pMax = scoring.personalInfo?.maxScore ?? 10;
    if (pMax > 0 && pScore / pMax < 0.6) {
      derived.push(scoring.personalInfo?.reason || 'Hồ sơ còn thiếu một số phương thức liên lạc trực tiếp hoặc liên kết chuyên môn.');
    }

    const oScore = scoring.introduction?.score ?? scoring.objectiveScore ?? 10;
    const oMax = scoring.introduction?.maxScore ?? 10;
    if (oMax > 0 && oScore / oMax < 0.6) {
      derived.push(scoring.introduction?.reason || 'Phần mục tiêu nghề nghiệp còn khá ngắn, chưa làm nổi bật định hướng dài hạn.');
    }

    const sScore = scoring.skills?.score ?? scoring.skillScore ?? 20;
    const sMax = scoring.skills?.maxScore ?? 20;
    if (sMax > 0 && sScore / sMax < 0.6) {
      derived.push(scoring.skills?.reason || 'Số lượng kỹ năng chuyên môn còn ít hoặc chưa được phân nhóm danh mục rõ ràng.');
    }

    const eScore = scoring.experience?.score ?? scoring.experienceScore ?? 20;
    const eMax = scoring.experience?.maxScore ?? 20;
    if (eMax > 0 && eScore / eMax < 0.6) {
      derived.push(scoring.experience?.reason || 'Thông tin kinh nghiệm làm việc còn ít hoặc chưa có mốc thời gian công tác cụ thể.');
    }

    const prScore = scoring.projects?.score ?? scoring.projectScore ?? 20;
    const prMax = scoring.projects?.maxScore ?? 20;
    if (prMax > 0 && prScore / prMax < 0.6) {
      derived.push(scoring.projects?.reason || 'Mô tả dự án chưa thể hiện số liệu định lượng hoặc kết quả đo lường thành tích thực tế.');
    }

    return derived;
  }, [scoringResult]);

  // Chuẩn hóa danh sách gợi ý cải thiện từ kết quả AI
  const suggestionsList = useMemo(() => {
    if (!scoringResult) return [];
    if (Array.isArray(scoringResult.suggestions)) return scoringResult.suggestions;
    if (typeof scoringResult.suggestions === 'string' && scoringResult.suggestions.trim()) {
      return scoringResult.suggestions.split('\n').map((s) => s.trim()).filter(Boolean);
    }
    if (Array.isArray(scoringResult.parsedData?.gaps)) return scoringResult.parsedData.gaps;
    return [];
  }, [scoringResult]);

  // Chuẩn hóa danh sách kỹ năng bóc tách được từ CV
  const extractedSkills = useMemo(() => {
    if (!scoringResult) return [];
    if (Array.isArray(scoringResult.skills) && scoringResult.skills.length > 0) return scoringResult.skills;
    if (Array.isArray(scoringResult.parsedData?.searchProfile?.skills)) return scoringResult.parsedData.searchProfile.skills;
    if (Array.isArray(scoringResult.parsedData?.skills)) return scoringResult.parsedData.skills;
    return [];
  }, [scoringResult]);

  // Chuẩn hóa tóm tắt chuyên môn
  const summaryText = useMemo(() => {
    if (!scoringResult) return '';
    if (scoringResult.summary && typeof scoringResult.summary === 'string' && scoringResult.summary.trim()) {
      return scoringResult.summary.trim();
    }
    if (scoringResult.parsedData?.summary && typeof scoringResult.parsedData.summary === 'string') {
      return scoringResult.parsedData.summary.trim();
    }
    return '';
  }, [scoringResult]);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  // 1. Initial Load: Check candidate auth & load profile
  useEffect(() => {
    if (!hasAuthCookie()) {
      navigate('/login?redirect=/cvs');
      return;
    }
    loadCandidateData();
  }, []);

  const loadCandidateData = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const profile = await profileApi.getCandidateProfile();
      if (!profile || !profile.id) {
        throw new Error('Không tìm thấy thông tin ứng viên. Vui lòng hoàn tất hồ sơ cá nhân.');
      }
      setCandidateProfile(profile);
      setCandidateId(profile.id);

      // Load CV list for candidate
      await loadCvs(profile.id);
    } catch (err) {
      console.error('Lỗi khi tải thông tin ứng viên:', err);
      setErrorMsg(err.message || 'Không thể tải danh sách CV. Vui lòng đăng nhập lại.');
    } finally {
      setLoading(false);
    }
  };

  // 2. Load CV list & fetch PDF metadata for each CV
  const loadCvs = async (cid) => {
    try {
      const cvs = await getCvs(cid);
      const list = Array.isArray(cvs) ? cvs : [];
      setCvList(list);

      // Fetch PDF metadata for each CV in parallel
      const pdfMap = {};
      await Promise.all(
        list.map(async (cv) => {
          try {
            const [pdfInfo, downloadRes] = await Promise.all([
              getCurrentCvPdf(cv.id).catch(() => null),
              getCvPdfDownloadUrl(cv.id).catch(() => null),
            ]);

            if (pdfInfo) {
              pdfMap[cv.id] = {
                hasPdf: true,
                pdfInfo,
                downloadUrl: downloadRes?.downloadUrl || '',
                loading: false,
              };
            } else {
              pdfMap[cv.id] = {
                hasPdf: false,
                pdfInfo: null,
                downloadUrl: '',
                loading: false,
              };
            }
          } catch {
            pdfMap[cv.id] = {
              hasPdf: false,
              pdfInfo: null,
              downloadUrl: '',
              loading: false,
            };
          }
        })
      );
      setCvPdfMap(pdfMap);
    } catch (err) {
      console.error('Lỗi tải danh sách CV:', err);
      showToast('Không thể tải danh sách CV.', 'error');
    }
  };

  // 3. Handle File Selection for New CV Upload
  const handleFileSelect = (file) => {
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.pdf')) {
      showToast('Vui lòng chọn file có định dạng .PDF', 'error');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      showToast('Kích thước file PDF không được vượt quá 10 MB', 'error');
      return;
    }

    setSelectedFile(file);
    // Auto-generate title if not already provided
    if (!cvTitle.trim()) {
      const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]/g, ' ');
      setCvTitle(cleanName);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFileSelect(e.dataTransfer.files[0]);
    }
  };

  const clearSelectedFile = () => {
    setSelectedFile(null);
    setCvTitle('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // 4. Create CV & Upload PDF to Backend & AWS S3
  const handleUploadNewCv = async (e) => {
    e.preventDefault();
    if (cvList.length >= 3) {
      showToast('Mỗi tài khoản chỉ được lưu tối đa 3 CV. Vui lòng xóa bớt CV cũ trước khi tải lên mới.', 'error');
      return;
    }
    if (!selectedFile) {
      showToast('Vui lòng chọn file PDF để tải lên', 'error');
      return;
    }
    if (!cvTitle.trim()) {
      showToast('Vui lòng nhập tiêu đề cho CV', 'error');
      return;
    }
    if (!candidateId) {
      showToast('Không xác định được ID ứng viên', 'error');
      return;
    }

    setIsUploading(true);
    try {
      // Bước 1: Tạo bản ghi CV trong bảng cvs
      const newCv = await createCv(candidateId, { title: cvTitle.trim() });
      if (!newCv || !newCv.id) {
        throw new Error('Tạo bản ghi CV thất bại');
      }

      // Bước 2: Tải file PDF lên S3 và lưu vào cv_pdf_files
      const uploadRes = await uploadCvPdf(newCv.id, selectedFile);

      showToast(`Tải lên CV "${cvTitle.trim()}" thành công!`, 'success');

      // Reset form
      clearSelectedFile();

      // Reload list
      await loadCvs(candidateId);
    } catch (err) {
      console.error('Lỗi khi tải lên CV:', err);
      showToast(err.message || 'Tải lên CV thất bại. Vui lòng thử lại.', 'error');
    } finally {
      setIsUploading(false);
    }
  };

  // 5. Update / Re-upload PDF for existing CV
  const handleUpdatePdf = async (e) => {
    e.preventDefault();
    if (!updatePdfCv || !updateFile) {
      showToast('Vui lòng chọn file PDF mới', 'error');
      return;
    }

    setIsUpdatingPdf(true);
    try {
      await uploadCvPdf(updatePdfCv.id, updateFile);
      showToast(`Đã cập nhật file PDF mới cho CV "${updatePdfCv.title}"!`, 'success');
      setUpdatePdfCv(null);
      setUpdateFile(null);
      await loadCvs(candidateId);
    } catch (err) {
      console.error('Lỗi khi cập nhật file PDF:', err);
      showToast(err.message || 'Cập nhật PDF thất bại.', 'error');
    } finally {
      setIsUpdatingPdf(false);
    }
  };

  // 6. Rename CV
  const handleRenameCv = async (e) => {
    e.preventDefault();
    if (!renameCv || !renameTitle.trim()) {
      showToast('Tiêu đề CV không được để trống', 'error');
      return;
    }

    setIsRenaming(true);
    try {
      await updateCv(candidateId, renameCv.id, { title: renameTitle.trim() });
      showToast(`Đổi tên CV thành "${renameTitle.trim()}" thành công!`, 'success');
      setRenameCv(null);
      setRenameTitle('');
      await loadCvs(candidateId);
    } catch (err) {
      console.error('Lỗi đổi tên CV:', err);
      showToast(err.message || 'Không thể đổi tên CV.', 'error');
    } finally {
      setIsRenaming(false);
    }
  };

  // 7. Delete CV
  const handleDeleteCv = async () => {
    if (!deleteTargetCv) return;

    setIsDeleting(true);
    try {
      await deleteCv(candidateId, deleteTargetCv.id);
      showToast(`Đã xóa CV "${deleteTargetCv.title}" thành công!`, 'success');
      setDeleteTargetCv(null);
      await loadCvs(candidateId);
    } catch (err) {
      console.error('Lỗi khi xóa CV:', err);
      showToast(err.message || 'Xóa CV thất bại.', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  // 7.1 Toggle Public Status (Chỉ 1 CV được mở is_public)
  const handleTogglePublic = (cv) => {
    if (cv.isPublic) {
      // Đang công khai -> tắt về riêng tư
      executeSetPublic(cv, false);
    } else {
      // Đang riêng tư -> mở modal xác nhận sẽ tắt các CV công khai khác
      setConfirmPublicCv(cv);
    }
  };

  const executeSetPublic = async (cv, nextStatus) => {
    setIsTogglingPublic(true);
    try {
      await setCvPublicStatus(candidateId, cv.id, nextStatus);
      setCvList((prev) =>
        prev.map((item) => ({
          ...item,
          isPublic: item.id === cv.id ? nextStatus : false,
        }))
      );
      if (nextStatus) {
        showToast(`Đã bật công khai CV "${cv.title}" cho Nhà tuyển dụng tìm kiếm!`, 'success');
      } else {
        showToast(`Đã chuyển CV "${cv.title}" về chế độ riêng tư.`, 'success');
      }
      setConfirmPublicCv(null);
    } catch (err) {
      console.error('Lỗi khi đổi trạng thái công khai:', err);
      const errCode = err?.data?.code || err?.code;
      const errMessage = err?.data?.message || err?.message;
      if (errCode && ['NO_TEXT', 'NO_PDF', 'ENCRYPTED', 'TOO_LARGE', 'PERMISSION_DENIED', 'PARSE_ERROR'].includes(errCode)) {
        setConfirmPublicCv(null);
        setParsingError({
          code: errCode,
          message: errMessage,
          cvTitle: cv.title,
        });
      } else {
        showToast(errMessage || 'Không thể đổi trạng thái công khai của CV.', 'error');
      }
    } finally {
      setIsTogglingPublic(false);
    }
  };

  // 8. Open PDF preview

  const handleOpenPreview = async (cv) => {
    const pdfState = cvPdfMap[cv.id];
    let downloadUrl = pdfState?.downloadUrl;

    // Lấy URL mới nếu chưa có URL tải PDF
    if (!downloadUrl) {
      try {
        const res = await getCvPdfDownloadUrl(cv.id);
        downloadUrl = res?.downloadUrl;
      } catch (err) {
        console.error('Lỗi lấy URL PDF:', err);
        showToast('Không lấy được link mở file PDF.', 'error');
        return;
      }
    }

    if (!downloadUrl) {
      showToast('Không tìm thấy file PDF để mở.', 'error');
      return;
    }

    // Mở PDF trong tab mới
    const newTab = window.open(downloadUrl, '_blank', 'noopener,noreferrer');
  };

  const handleDownloadPdf = async (cv, pdfInfo) => {
    try {
      const res = await getCvPdfDownloadUrl(cv.id, true);
      const url = res?.downloadUrl || cvPdfMap[cv.id]?.downloadUrl;
      if (!url) {
        showToast('Không lấy được link tải file PDF.', 'error');
        return;
      }
      const fileName = pdfInfo?.fileName || `${cv.title || 'cv'}.pdf`;
      await downloadFileFromUrl(url, fileName);
    } catch (err) {
      console.error('Lỗi tải PDF:', err);
      showToast('Không thể tải file PDF về máy.', 'error');
    }
  };

  // 9. AI Scoring handlers
  const handleOpenScoring = async (cv) => {
    setScoringCv(cv);
    setScoringResult(null);
    setScoringError('');
    setTargetJobTitle(cv.title || '');
    setLoadingHistory(true);
    try {
      const analyses = await getCvAnalyses(candidateId, cv.id);
      if (Array.isArray(analyses) && analyses.length > 0) {
        setScoringResult(analyses[0]); // Hiển thị kết quả chấm điểm gần nhất nếu có
      }
    } catch (err) {
      console.warn('Không thể tải lịch sử chấm điểm CV:', err);
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleExecuteScore = async () => {
    if (!scoringCv) return;
    setIsScoring(true);
    setScoringError('');
    try {
      const payload = {};
      if (targetJobTitle && targetJobTitle.trim()) {
        payload.targetJobTitle = targetJobTitle.trim();
      }
      const result = await scoreCv(candidateId, scoringCv.id, payload);
      setScoringResult(result);
      showToast('AI đã hoàn tất chấm điểm CV của bạn!');
    } catch (err) {
      console.error('Lỗi khi AI chấm điểm CV:', err);
      const msg = err.response?.data?.message || err.message || 'Chấm điểm CV thất bại. Vui lòng thử lại sau.';
      setScoringError(msg);
      showToast(msg, 'error');
    } finally {
      setIsScoring(false);
    }
  };


  // Stats calculation
  const totalCvs = cvList.length;
  const cvsWithPdf = Object.values(cvPdfMap).filter((item) => item.hasPdf).length;

  return (
    <div className="min-h-screen bg-[#faf8ff] text-[#131b2e] pb-16 font-['Plus_Jakarta_Sans',sans-serif]">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed top-24 right-6 z-50 px-5 py-3.5 rounded-2xl shadow-2xl flex items-center gap-3 border transition-all animate-bounceIn text-sm font-semibold ${toast.type === 'error'
              ? 'bg-[#ba1a1a] text-white border-red-400'
              : 'bg-[#005c55] text-white border-emerald-400'
            }`}
        >
          <span className="material-symbols-outlined text-[20px]">
            {toast.type === 'error' ? 'error' : 'check_circle'}
          </span>
          <span>{toast.message}</span>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 1. HERO / BANNER HEADER                                                  */}
      {/* ========================================================================= */}
      <section className="bg-gradient-to-r from-[#005c55] via-[#007952] to-[#0f766e] text-white pt-8 pb-12 px-4 sm:px-6 lg:px-8 shadow-md">
        <div className="max-w-7xl mx-auto">
          {/* Breadcrumb */}
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-100/80 mb-3">
            <Link to="/" className="hover:text-white transition-colors">
              Trang chủ
            </Link>
            <span className="material-symbols-outlined text-[14px]">chevron_right</span>
            <span className="text-white">Quản lý hồ sơ CV</span>
          </div>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/20 text-xs font-bold text-white mb-3">
                <span className="material-symbols-outlined text-[16px]">picture_as_pdf</span>
                <span>Hồ sơ CV (File PDF)</span>
              </div>
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight">
                Danh Sách CV Của Bạn
              </h1>
              <p className="mt-2 text-sm sm:text-base text-emerald-100/90 max-w-2xl leading-relaxed">
                Tải lên và lưu trữ các bản CV dạng PDF để sẵn sàng ứng tuyển các cơ hội việc làm hấp
                dẫn tại KiemJob. Hệ thống hỗ trợ lưu trữ an toàn trên AWS S3 và phân tích CV bằng AI.
              </p>
            </div>

            {/* Quick Stats Badges & Actions */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (cvList.length >= 3) {
                    showToast('Bạn đã đạt giới hạn tối đa 3 CV. Hãy xóa bớt CV cũ trước khi tải lên mới.', 'error');
                    return;
                  }
                  fileInputRef.current?.click();
                }}
                className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-white text-[#005c55] hover:bg-emerald-50 font-bold text-sm shadow-md hover:shadow-lg transition-all shrink-0 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">upload_file</span>
                <span>Tải lên CV (PDF)</span>
              </button>
              <div className="flex items-center gap-3">
                <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl px-5 py-3.5 text-center min-w-[100px] flex-1 sm:flex-initial">
                  <p className="text-2xl font-black">{totalCvs}</p>
                  <p className="text-xs text-emerald-100 font-medium">Tổng số CV</p>
                </div>
                <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl px-5 py-3.5 text-center min-w-[100px] flex-1 sm:flex-initial">
                  <p className="text-2xl font-black text-[#97f5cc]">{cvsWithPdf}</p>
                  <p className="text-xs text-emerald-100 font-medium">Đã có PDF</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================================= */}
      {/* 2. MAIN CONTAINER                                                         */}
      {/* ========================================================================= */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* ==================== LEFT COLUMN: UPLOAD NEW CV (lg:col-span-5) ==================== */}
          <div className="lg:col-span-5 space-y-6">
            {/* Box Tải lên file PDF */}
            <div className="bg-white rounded-3xl p-6 shadow-sm border border-[#eaedff] relative overflow-hidden">
              <div className="flex items-center gap-2.5 mb-4">
                <div className="w-10 h-10 rounded-2xl bg-[#e6f7f5] text-[#005c55] flex items-center justify-center">
                  <span className="material-symbols-outlined text-[24px]">upload_file</span>
                </div>
                <div>
                  <h2 className="text-lg font-bold text-[#131b2e]">Tải lên CV mới (PDF)</h2>
                  <p className="text-xs text-[#6e7977]">Định dạng PDF (tối đa 10 MB)</p>
                </div>
              </div>

              {cvList.length >= 3 && (
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5 mb-4">
                  <span className="material-symbols-outlined text-amber-600 text-[20px] shrink-0 mt-0.5">warning</span>
                  <div>
                    <p className="font-bold">Đã đạt giới hạn 3/3 CV</p>
                    <p className="text-[11px] text-amber-700 mt-0.5">
                      Mỗi tài khoản chỉ được lưu tối đa 3 bản CV. Vui lòng xóa bớt 1 bản CV cũ nếu bạn muốn tải lên hoặc tạo bản CV mới.
                    </p>
                  </div>
                </div>
              )}

              <form onSubmit={handleUploadNewCv} className="space-y-4">
                {/* Drag and Drop Area */}
                <div
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  onClick={() => {
                    if (cvList.length >= 3) {
                      showToast('Bạn đã đạt giới hạn tối đa 3 CV. Hãy xóa bớt CV cũ nếu muốn tải thêm.', 'error');
                      return;
                    }
                    fileInputRef.current?.click();
                  }}
                  className={`border-2 border-dashed rounded-2xl p-6 text-center transition-all duration-200 ${
                    cvList.length >= 3
                      ? 'border-slate-200 bg-slate-50 opacity-60 cursor-not-allowed'
                      : isDragging
                        ? 'border-[#005c55] bg-[#e6f7f5]/60 scale-[1.01] cursor-pointer'
                        : selectedFile
                          ? 'border-[#005c55] bg-[#e6f7f5]/20 cursor-pointer'
                          : 'border-[#cfd5d3] hover:border-[#005c55] hover:bg-[#faf8ff] cursor-pointer'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,application/pdf"
                    onChange={(e) => {
                      if (e.target.files && e.target.files[0]) {
                        handleFileSelect(e.target.files[0]);
                      }
                    }}
                    className="hidden"
                  />

                  {selectedFile ? (
                    <div className="space-y-2">
                      <div className="w-12 h-12 mx-auto rounded-2xl bg-[#005c55] text-white flex items-center justify-center shadow-md">
                        <span className="material-symbols-outlined text-[28px]">
                          picture_as_pdf
                        </span>
                      </div>
                      <p className="text-sm font-bold text-[#131b2e] break-all">
                        {selectedFile.name}
                      </p>
                      <p className="text-xs font-semibold text-[#005c55]">
                        Dung lượng: {formatFileSize(selectedFile.size)}
                      </p>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          clearSelectedFile();
                        }}
                        className="inline-flex items-center gap-1 text-xs text-[#ba1a1a] hover:underline pt-1 cursor-pointer"
                      >                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="w-12 h-12 mx-auto rounded-2xl bg-[#f2f3ff] text-[#005c55] flex items-center justify-center">
                        <span className="material-symbols-outlined text-[28px]">
                          cloud_upload
                        </span>
                      </div>
                      <div>
                        <p className="text-sm font-bold text-[#131b2e]">
                          Kéo thả file CV của bạn vào đây
                        </p>
                        <p className="text-xs text-[#6e7977] mt-0.5">
                          hoặc <span className="text-[#005c55] underline font-semibold">chọn file từ máy tính</span>
                        </p>
                      </div>
                      <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#eaedff] text-[11px] font-semibold text-[#3e4947]">
                        Chỉ chấp nhận file .PDF
                      </span>
                    </div>
                  )}
                </div>

                {/* CV Title Input */}
                <div>
                  <label className="block text-xs font-bold text-[#131b2e] mb-1.5">
                    Tên / Tiêu đề hồ sơ CV <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={cvTitle}
                    onChange={(e) => setCvTitle(e.target.value)}
                    placeholder="VD: CV - Frontend Developer - Tiếng Việt"
                    className="w-full px-4 py-2.5 bg-[#f8fafc] border border-[#d9e2ec] rounded-xl text-sm text-[#131b2e] focus:outline-none focus:ring-2 focus:ring-[#005c55]/30 focus:border-[#005c55] transition-all"
                  />
                  <p className="text-[11px] text-[#6e7977] mt-1">
                    Đặt tên gợi nhớ để bạn dễ dàng lựa chọn khi nộp hồ sơ ứng tuyển.
                  </p>
                </div>

                {/* Action Buttons */}
                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={isUploading || !selectedFile || !cvTitle.trim() || cvList.length >= 3}
                    className={`w-full py-3 px-4 rounded-xl font-bold text-sm text-white flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer ${
                      isUploading || !selectedFile || !cvTitle.trim() || cvList.length >= 3
                        ? 'bg-[#a3b8b5] cursor-not-allowed shadow-none'
                        : 'bg-[#005c55] hover:bg-[#007952] active:scale-[0.99]'
                    }`}
                  >
                    {isUploading ? (
                      <>
                        <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        <span>Đang tải lên AWS S3...</span>
                      </>
                    ) : (
                      <>
                        <span className="material-symbols-outlined text-[20px]">cloud_upload</span>
                        <span>Tải lên & Lưu CV</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>

            {/* Quick Tips Box */}
            <div className="bg-[#f0fbf8] rounded-3xl p-5 border border-[#80d5cb]/40 text-xs text-[#005c55] space-y-2">
              <div className="flex items-center gap-2 font-bold text-sm">
                <span className="material-symbols-outlined text-[18px]">lightbulb</span>
                <span>Lưu ý khi tải CV lên KiemJob</span>
              </div>
              <ul className="space-y-1.5 text-[11px] leading-relaxed text-[#1e463f] list-disc list-inside">
                <li>CV phải được lưu ở định dạng PDF chuẩn, không bị mã hóa mật khẩu.</li>
                <li>Dung lượng file tối đa là 10 MB.</li>
                <li>Bạn có thể tải lên nhiều bản CV phù hợp với từng vị trí công việc khác nhau.</li>
                <li>File sẽ được lưu trữ an toàn trên AWS S3 và bảo mật riêng tư.</li>
              </ul>
            </div>
          </div>

          {/* ==================== RIGHT COLUMN: CV LIST (lg:col-span-7) ==================== */}
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white rounded-3xl p-6 shadow-sm border border-[#eaedff]">
              <div className="flex items-center justify-between pb-4 mb-4 border-b border-[#eaedff] flex-wrap gap-2">
                <div>
                  <div className="flex items-center gap-2.5">
                    <h2 className="text-lg font-bold text-[#131b2e]">
                      Danh sách CV hiện có
                    </h2>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                        cvList.length >= 3
                          ? 'bg-amber-100 text-amber-800 border-amber-300'
                          : 'bg-teal-50 text-[#005c55] border-teal-200'
                      }`}
                    >
                      {cvList.length}/3 CV
                    </span>
                  </div>
                  <p className="text-xs text-[#6e7977] mt-0.5">
                    Mỗi tài khoản lưu tối đa 3 CV. Chỉ 1 CV được bật công khai cho Nhà tuyển dụng tìm kiếm.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => candidateId && loadCvs(candidateId)}
                  className="px-3 py-1.5 rounded-xl border border-[#eaedff] hover:bg-[#f2f3ff] text-xs font-semibold text-[#005c55] flex items-center gap-1.5 transition-colors cursor-pointer"
                  title="Làm mới danh sách"
                >
                  <span className="material-symbols-outlined text-[16px]">refresh</span>
                  <span>Làm mới</span>
                </button>
              </div>

              {/* Loading State */}
              {loading && (
                <div className="py-16 text-center space-y-3">
                  <div className="w-10 h-10 border-4 border-[#005c55] border-t-transparent rounded-full animate-spin mx-auto" />
                  <p className="text-sm font-semibold text-[#6e7977]">
                    Đang tải danh sách CV của bạn...
                  </p>
                </div>
              )}

              {/* Error State */}
              {!loading && errorMsg && (
                <div className="p-4 rounded-2xl bg-[#ffdad6]/40 border border-[#ba1a1a]/30 text-xs text-[#ba1a1a] flex items-center justify-between">
                  <span>{errorMsg}</span>
                  <button
                    onClick={loadCandidateData}
                    className="font-bold underline ml-2 cursor-pointer"
                  >
                    Thử lại
                  </button>
                </div>
              )}

              {/* Empty State */}
              {!loading && !errorMsg && cvList.length === 0 && (
                <div className="py-16 text-center space-y-4">
                  <div className="w-16 h-16 rounded-3xl bg-[#f2f3ff] text-[#005c55] flex items-center justify-center mx-auto">
                    <span className="material-symbols-outlined text-[36px]">folder_open</span>
                  </div>
                  <div className="max-w-sm mx-auto">
                    <h3 className="text-base font-bold text-[#131b2e]">Chưa có bản CV nào</h3>
                    <p className="text-xs text-[#6e7977] mt-1 leading-relaxed">
                      Bạn chưa tải lên CV nào. Hãy sử dụng form bên trái để chọn file PDF và tạo
                      bản CV đầu tiên ngay nhé!
                    </p>
                  </div>
                  <div className="flex items-center justify-center gap-3 flex-wrap">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#005c55] text-white text-xs font-bold shadow-md hover:bg-[#007952] transition-all cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[18px]">upload_file</span>
                      <span>Tải lên CV (PDF) ngay</span>
                    </button>
                  </div>
                </div>
              )}

              {/* CV Cards List */}
              {!loading && !errorMsg && cvList.length > 0 && (
                <div className="space-y-4">
                  {cvList.map((cv) => {
                    const pdfData = cvPdfMap[cv.id];
                    const hasPdf = pdfData?.hasPdf;
                    const pdfInfo = pdfData?.pdfInfo;

                    return (
                      <div
                        key={cv.id}
                        className="p-5 rounded-2xl border border-[#eaedff] bg-[#faf8ff] hover:bg-white hover:border-[#80d5cb] hover:shadow-md transition-all duration-200"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                          {/* Left: Icon & CV Details */}
                          <div className="flex items-start gap-3.5 min-w-0">
                            <div className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 bg-[#005c55] text-white shadow-sm">
                              <span className="material-symbols-outlined text-[24px]">picture_as_pdf</span>
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <h3 className="text-sm sm:text-base font-bold text-[#131b2e] truncate">
                                  {cv.title || 'CV chưa đặt tên'}
                                </h3>

                                {/* Badges */}
                                {cv.isPublic ? (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold border border-emerald-300">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                    <span>★ Đang công khai tìm việc</span>
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-500 text-[10px] font-medium border border-slate-200">
                                    <span className="material-symbols-outlined text-[12px] text-slate-400">lock</span>
                                    <span>Riêng tư</span>
                                  </span>
                                )}

                                {hasPdf ? (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#97f5cc]/40 text-[#005c55] text-[10px] font-bold border border-[#005c55]/20">
                                    <span className="w-1.5 h-1.5 rounded-full bg-[#005c55]" />
                                    <span>Đã có PDF v{pdfInfo?.versionNo || 1}</span>
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#ffe082]/40 text-[#b45309] text-[10px] font-bold border border-[#b45309]/20">
                                    <span className="w-1.5 h-1.5 rounded-full bg-[#b45309]" />
                                    <span>Chưa có file PDF</span>
                                  </span>
                                )}
                              </div>

                              {/* Details text */}
                              <div className="mt-2 text-xs text-[#6e7977] space-y-1">
                                {hasPdf && pdfInfo ? (
                                  <>
                                    <p className="flex items-center gap-1.5 text-[#131b2e] font-semibold truncate">
                                      <span className="material-symbols-outlined text-[16px] text-[#005c55]">
                                        attach_file
                                      </span>
                                      <span className="truncate">{pdfInfo.fileName}</span>
                                      <span className="text-[11px] text-[#6e7977] font-normal">
                                        ({formatFileSize(pdfInfo.fileSizeBytes)})
                                      </span>
                                    </p>
                                    {pdfInfo.createdAt && (
                                      <p className="text-[11px] text-[#8e9997]">
                                        Tải lên: {formatDate(pdfInfo.createdAt)}
                                      </p>
                                    )}
                                  </>
                                ) : (
                                  <p className="text-[11px] text-[#b45309]">
                                    CV này chưa được đính kèm file PDF. Vui lòng tải file lên để nộp ứng tuyển.
                                  </p>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Right: Actions */}
                          <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-start pt-2 sm:pt-0">
                            {/* Rename button */}
                            <button
                              type="button"
                              onClick={() => {
                                setRenameCv(cv);
                                setRenameTitle(cv.title);
                              }}
                              className="p-2 rounded-xl text-[#6e7977] hover:text-[#005c55] hover:bg-[#e6f7f5] transition-colors cursor-pointer"
                              title="Đổi tên tiêu đề CV"
                            >
                              <span className="material-symbols-outlined text-[18px]">edit</span>
                            </button>

                            {/* Delete CV button */}
                            <button
                              type="button"
                              onClick={() => setDeleteTargetCv(cv)}
                              className="p-2 rounded-xl text-[#6e7977] hover:text-[#ba1a1a] hover:bg-[#ffdad6]/40 transition-colors cursor-pointer"
                              title="Xóa CV này"
                            >
                              <span className="material-symbols-outlined text-[18px]">delete</span>
                            </button>
                          </div>
                        </div>

                        {/* Bottom Actions Bar */}
                        <div className="mt-4 pt-3 border-t border-[#eaedff] flex items-center justify-between flex-wrap gap-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            {hasPdf ? (
                              <>
                                {/* Preview PDF */}
                                <button
                                  type="button"
                                  onClick={() => handleOpenPreview(cv)}
                                  className="px-3.5 py-1.5 rounded-xl bg-white hover:bg-[#f2f3ff] text-[#005c55] border border-[#eaedff] text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                                  title="Xem trước file PDF"
                                >
                                  <span className="material-symbols-outlined text-[16px]">visibility</span>
                                  <span>Xem PDF</span>
                                </button>

                                {/* Download PDF */}
                                {pdfData?.downloadUrl && (
                                  <button
                                    type="button"
                                    onClick={() => handleDownloadPdf(cv, pdfInfo)}
                                    className="px-3.5 py-1.5 rounded-xl bg-white hover:bg-[#f2f3ff] text-[#005c55] border border-[#eaedff] text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                                    title="Tải file PDF về máy"
                                  >
                                    <span className="material-symbols-outlined text-[16px]">
                                      download
                                    </span>
                                  </button>
                                )}

                                {/* Upload new version */}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setUpdatePdfCv(cv);
                                    setUpdateFile(null);
                                  }}
                                  className="px-3 py-1.5 rounded-xl bg-transparent hover:bg-[#e6f7f5] text-[#005c55] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                                  title="Cập nhật phiên bản PDF mới"
                                >
                                  <span className="material-symbols-outlined text-[16px]">
                                    cloud_sync
                                  </span>
                                  <span>Thay file PDF</span>
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setUpdatePdfCv(cv);
                                  setUpdateFile(null);
                                }}
                                className="px-3.5 py-1.5 rounded-xl bg-white hover:bg-[#f2f3ff] text-[#005c55] border border-[#005c55]/30 text-xs font-bold flex items-center gap-1.5 shadow-xs transition-all cursor-pointer"
                              >
                                <span className="material-symbols-outlined text-[16px]">
                                  upload_file
                                </span>
                                <span>Tải lên file PDF</span>
                              </button>
                            )}

                            {/* Nút Chấm điểm AI */}
                            <button
                              type="button"
                              onClick={() => handleOpenScoring(cv)}
                              className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition-all cursor-pointer"
                              title="Dùng AI để chấm điểm và phân tích CV của bạn"
                            >
                              <span className="material-symbols-outlined text-[16px]">auto_awesome</span>
                              <span>Chấm điểm AI</span>
                            </button>

                            {/* Nút Bật / Tắt công khai tìm việc (Cho phép tất cả CV) */}
                            <button
                              type="button"
                              onClick={() => handleTogglePublic(cv)}
                              disabled={isTogglingPublic}
                              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                                cv.isPublic
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-300 hover:bg-emerald-100'
                                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-teal-50 hover:text-[#005c55] hover:border-[#005c55]'
                              }`}
                              title={cv.isPublic ? "Bấm để tắt công khai (chuyển về riêng tư)" : "Bật công khai để Nhà tuyển dụng có thể tìm kiếm và xem CV này"}
                            >
                              <span className="material-symbols-outlined text-[16px]">
                                {cv.isPublic ? 'visibility' : 'visibility_off'}
                              </span>
                              <span>{cv.isPublic ? 'Đang công khai' : 'Bật tìm việc'}</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 4. MODAL: UPDATE / UPLOAD PDF FOR EXISTING CV                            */}
      {/* ========================================================================= */}
      {updatePdfCv && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl border border-slate-200 animate-fadeIn">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <span className="material-symbols-outlined text-[#005c55]">cloud_upload</span>
                <span>Tải lên file PDF cho CV</span>
              </h3>
              <button
                type="button"
                onClick={() => setUpdatePdfCv(null)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <form onSubmit={handleUpdatePdf} className="mt-4 space-y-4">
              <div>
                <p className="text-xs font-semibold text-slate-500">Đang chọn CV:</p>
                <p className="text-sm font-bold text-slate-900">{updatePdfCv.title}</p>
              </div>

              {/* File selector */}
              <div
                onClick={() => updateFileInputRef.current?.click()}
                className="border-2 border-dashed border-slate-300 hover:border-[#005c55] rounded-2xl p-5 text-center cursor-pointer bg-slate-50 hover:bg-[#e6f7f5]/30 transition-all"
              >
                <input
                  ref={updateFileInputRef}
                  type="file"
                  accept=".pdf,application/pdf"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      const f = e.target.files[0];
                      if (!f.name.toLowerCase().endsWith('.pdf')) {
                        showToast('Chỉ chấp nhận file .PDF', 'error');
                        return;
                      }
                      if (f.size > 10 * 1024 * 1024) {
                        showToast('File không được vượt quá 10 MB', 'error');
                        return;
                      }
                      setUpdateFile(f);
                    }
                  }}
                  className="hidden"
                />

                {updateFile ? (
                  <div className="space-y-1">
                    <span className="material-symbols-outlined text-[32px] text-[#005c55]">
                      picture_as_pdf
                    </span>
                    <p className="text-xs font-bold text-slate-900 break-all">{updateFile.name}</p>
                    <p className="text-[11px] text-[#005c55] font-semibold">
                      {formatFileSize(updateFile.size)}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <span className="material-symbols-outlined text-[32px] text-slate-400">
                      upload_file
                    </span>
                    <p className="text-xs font-bold text-slate-700">Chọn file PDF mới từ máy tính</p>
                    <p className="text-[11px] text-slate-400">Tối đa 10 MB (.pdf)</p>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setUpdatePdfCv(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isUpdatingPdf || !updateFile}
                  className={`px-4 py-2 rounded-xl text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer ${isUpdatingPdf || !updateFile
                      ? 'bg-slate-300 cursor-not-allowed'
                      : 'bg-[#005c55] hover:bg-[#007952]'
                    }`}
                >
                  {isUpdatingPdf ? (
                    <>
                      <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Đang lưu...</span>
                    </>
                  ) : (
                    <>
                      <span className="material-symbols-outlined text-[16px]">check</span>
                      <span>Xác nhận tải lên</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 5. MODAL: RENAME CV                                                       */}
      {/* ========================================================================= */}
      {renameCv && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl border border-slate-200 animate-fadeIn">
            <h3 className="text-base font-bold text-slate-900 mb-3 flex items-center gap-2">
              <span className="material-symbols-outlined text-[#005c55]">edit</span>
              <span>Đổi tên tiêu đề CV</span>
            </h3>

            <form onSubmit={handleRenameCv} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Tiêu đề mới
                </label>
                <input
                  type="text"
                  value={renameTitle}
                  onChange={(e) => setRenameTitle(e.target.value)}
                  placeholder="Nhập tên mới cho CV..."
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#005c55]/30 focus:border-[#005c55]"
                  autoFocus
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRenameCv(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isRenaming || !renameTitle.trim()}
                  className={`px-4 py-2 rounded-xl text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer ${isRenaming || !renameTitle.trim()
                      ? 'bg-slate-300 cursor-not-allowed'
                      : 'bg-[#005c55] hover:bg-[#007952]'
                    }`}
                >
                  {isRenaming ? (
                    <>
                      <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Đang lưu...</span>
                    </>
                  ) : (
                    <span>Lưu thay đổi</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 6. MODAL: DELETE CONFIRMATION                                             */}
      {/* ========================================================================= */}
      {deleteTargetCv && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl border border-slate-200 animate-fadeIn space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mx-auto">
              <span className="material-symbols-outlined text-[28px]">delete_forever</span>
            </div>

            <div className="text-center">
              <h3 className="text-base font-bold text-slate-900">Xác nhận xóa bản CV này?</h3>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Bạn có chắc chắn muốn xóa bản CV{' '}
                <strong className="text-slate-800">"{deleteTargetCv.title}"</strong> không? Toàn bộ
                file PDF đính kèm cũng sẽ bị xóa vĩnh viễn khỏi hệ thống.
              </p>
            </div>

            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTargetCv(null)}
                className="px-5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={handleDeleteCv}
                disabled={isDeleting}
                className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-md transition-all cursor-pointer"
              >
                {isDeleting ? (
                  <>
                    <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Đang xóa...</span>
                  </>
                ) : (
                  <span>Đồng ý xóa</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 6.1 MODAL: CONFIRM TOGGLE PUBLIC CV                                       */}
      {/* ========================================================================= */}
      {confirmPublicCv && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl border border-slate-200 animate-fadeIn space-y-4">
            {isTogglingPublic ? (
              <div className="py-6 flex flex-col items-center justify-center text-center space-y-3">
                <div className="w-12 h-12 rounded-full border-4 border-[#005c55]/20 border-t-[#005c55] animate-spin" />
                <div className="space-y-1">
                  <p className="text-sm font-bold text-slate-800">Đang phân tích CV và kích hoạt tìm việc...</p>
                  <p className="text-xs text-slate-500 max-w-xs mx-auto leading-relaxed">
                    Hệ thống đang tự động trích xuất kỹ năng, kinh nghiệm và học vấn từ file PDF để kết nối với nhà tuyển dụng phù hợp.
                  </p>
                </div>
              </div>
            ) : (
              <>
                <div className="w-12 h-12 rounded-2xl bg-teal-50 text-[#005c55] flex items-center justify-center mx-auto">
                  <span className="material-symbols-outlined text-[28px]">public</span>
                </div>

                <div className="text-center">
                  <h3 className="text-base font-bold text-slate-900">Bật công khai tìm việc?</h3>
                  <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                    Bạn có muốn mở công khai CV <strong className="text-slate-800">"{confirmPublicCv.title}"</strong> để Nhà tuyển dụng có thể tìm thấy và xem hồ sơ của bạn?
                  </p>
                  <div className="text-[11px] text-amber-800 bg-amber-50 p-3 rounded-2xl border border-amber-200 mt-3 text-left space-y-1">
                    <p className="font-bold flex items-center gap-1">
                      <span className="material-symbols-outlined text-[15px] text-amber-600">info</span>
                      <span>Quy định hệ thống:</span>
                    </p>
                    <p>
                      Mỗi tài khoản chỉ có duy nhất <strong>1 CV được mở công khai</strong>. Khi bật CV này, các CV công khai trước đó của bạn (nếu có) sẽ tự động chuyển về chế độ riêng tư.
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setConfirmPublicCv(null)}
                    className="px-5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                  >
                    Hủy bỏ
                  </button>
                  <button
                    type="button"
                    onClick={() => executeSetPublic(confirmPublicCv, true)}
                    className="px-5 py-2.5 rounded-xl bg-[#005c55] hover:bg-[#007952] text-white text-xs font-bold flex items-center gap-1.5 shadow-md transition-all cursor-pointer"
                  >
                    <span>Đồng ý mở công khai</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 6.2 MODAL: CV PARSING ERROR & GUIDANCE                                     */}
      {/* ========================================================================= */}
      {parsingError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl border border-slate-200 animate-fadeIn space-y-4">
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center mx-auto ${
              parsingError.code === 'NO_TEXT' ? 'bg-amber-100 text-amber-700' :
              parsingError.code === 'ENCRYPTED' ? 'bg-purple-100 text-purple-700' :
              parsingError.code === 'NO_PDF' ? 'bg-blue-100 text-blue-700' :
              'bg-red-100 text-red-700'
            }`}>
              <span className="material-symbols-outlined text-[28px]">
                {parsingError.code === 'NO_TEXT' ? 'document_scanner' :
                 parsingError.code === 'ENCRYPTED' ? 'lock' :
                 parsingError.code === 'NO_PDF' ? 'picture_as_pdf' :
                 'warning'}
              </span>
            </div>

            <div className="text-center space-y-2">
              <h3 className="text-base font-bold text-slate-900">
                {parsingError.code === 'NO_TEXT' && 'Không thể đọc nội dung văn bản'}
                {parsingError.code === 'NO_PDF' && 'Chưa có file PDF'}
                {parsingError.code === 'ENCRYPTED' && 'File PDF bị khóa mật khẩu'}
                {parsingError.code === 'TOO_LARGE' && 'Dung lượng file vượt quá giới hạn'}
                {parsingError.code === 'PERMISSION_DENIED' && 'Không có quyền truy cập'}
                {(!['NO_TEXT', 'NO_PDF', 'ENCRYPTED', 'TOO_LARGE', 'PERMISSION_DENIED'].includes(parsingError.code)) && 'Không thể phân tích CV'}
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                {parsingError.message}
              </p>

              {/* Actionable guidance box */}
              <div className="text-[11px] text-slate-700 bg-slate-50 p-3.5 rounded-2xl border border-slate-200 text-left space-y-1.5 mt-2">
                <p className="font-bold text-slate-800 flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[15px] text-[#005c55]">tips_and_updates</span>
                  <span>Hướng dẫn khắc phục:</span>
                </p>
                {parsingError.code === 'NO_TEXT' && (
                  <p className="text-slate-600">
                    CV của bạn có thể là <strong>ảnh scan hoặc bản thiết kế xuất dạng ảnh</strong>. Vui lòng xuất lại file PDF từ Word, Google Docs hoặc Canva ở định dạng văn bản (Text PDF) và nhấn <strong>Cập nhật PDF</strong>.
                  </p>
                )}
                {parsingError.code === 'NO_PDF' && (
                  <p className="text-slate-600">
                    Vui lòng tải lên file PDF cho CV này bằng cách nhấn nút <strong>Cập nhật PDF</strong> trên danh sách CV trước khi bật công khai.
                  </p>
                )}
                {parsingError.code === 'ENCRYPTED' && (
                  <p className="text-slate-600">
                    Vui lòng gỡ bỏ mật khẩu hoặc quyền hạn chế sao chép trên file PDF rồi tải lên lại.
                  </p>
                )}
                {parsingError.code === 'TOO_LARGE' && (
                  <p className="text-slate-600">
                    Vui lòng nén file PDF xuống dưới 10MB trước khi tải lên.
                  </p>
                )}
                {(!['NO_TEXT', 'NO_PDF', 'ENCRYPTED', 'TOO_LARGE'].includes(parsingError.code)) && (
                  <p className="text-slate-600">
                    Vui lòng kiểm tra lại cấu trúc file PDF hoặc xuất lại file PDF mới từ phần mềm soạn thảo.
                  </p>
                )}
              </div>
            </div>

            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setParsingError(null)}
                className="px-6 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow transition-all cursor-pointer"
              >
                Đã hiểu và sẽ kiểm tra lại
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 7. MODAL: AI SCORING CV                                                   */}
      {/* ========================================================================= */}
      {scoringCv && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl w-full max-w-4xl shadow-2xl border border-slate-200 animate-fadeIn max-h-[92vh] flex flex-col overflow-hidden">
            {/* Header */}
            <div className="px-6 py-4.5 bg-gradient-to-r from-[#005c55] via-teal-700 to-emerald-600 text-white flex items-center justify-between shrink-0 shadow-xs">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-white/15 backdrop-blur-md flex items-center justify-center text-amber-300 shadow-inner shrink-0">
                  <span className="material-symbols-outlined text-[24px]">auto_awesome</span>
                </div>
                <div>
                  <h3 className="font-bold text-base leading-tight">Chấm điểm & Đánh giá chất lượng CV (AI)</h3>
                  <p className="text-xs text-white/80 mt-0.5 truncate max-w-md sm:max-w-xl font-medium">{scoringCv.title}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => { setScoringCv(null); setScoringResult(null); setScoringError(''); }}
                className="w-8 h-8 rounded-full flex items-center justify-center text-white/80 hover:text-white hover:bg-white/20 transition-all cursor-pointer"
                title="Đóng"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            {/* Scrollable Content */}
            <div className="p-6 space-y-5 overflow-y-auto flex-1">
              {/* Input: Vị trí muốn ứng tuyển & Action button trên cùng 1 hàng */}
              <div className="p-4 bg-slate-50/90 rounded-2xl border border-slate-200/80">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
                  <div className="flex-1">
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5 flex items-center justify-between">
                      <span>Vị trí mục tiêu <span className="text-slate-400 font-normal">(tuỳ chọn)</span></span>
                      <span className="text-[11px] text-slate-400 font-normal hidden sm:inline">AI sẽ căn cứ vị trí này để đánh giá độ phù hợp</span>
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        value={targetJobTitle}
                        onChange={(e) => setTargetJobTitle(e.target.value)}
                        placeholder="VD: Lập trình viên Java, Frontend React, Chuyên viên Marketing, Kế toán..."
                        className="w-full pl-9 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-[#005c55]/20 focus:border-[#005c55] transition-all"
                        disabled={isScoring}
                      />
                      <span className="material-symbols-outlined text-[18px] text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2">
                        badge
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleExecuteScore}
                    disabled={isScoring || loadingHistory}
                    className={`px-6 py-2.5 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm shrink-0 h-[38px] ${
                      isScoring || loadingHistory
                        ? 'bg-slate-300 cursor-not-allowed shadow-none'
                        : 'bg-gradient-to-r from-[#005c55] to-teal-600 hover:from-[#004843] hover:to-teal-700 hover:shadow active:scale-[0.99]'
                    }`}
                  >
                    {isScoring ? (
                      <>
                        <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        <span>AI đang phân tích...</span>
                      </>
                    ) : scoringResult ? (
                      <>
                        <span className="material-symbols-outlined text-[18px]">refresh</span>
                        <span>Chấm điểm lại</span>
                      </>
                    ) : (
                      <>
                        <span className="material-symbols-outlined text-[18px]">auto_awesome</span>
                        <span>Bắt đầu chấm điểm CV</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Cold Start Notice */}
              {isSlowScoring && isScoring && (
                <div className="p-3.5 rounded-2xl bg-amber-50/90 border border-amber-200 text-xs text-amber-800 flex items-start gap-2.5 animate-fadeIn">
                  <span className="material-symbols-outlined text-amber-600 text-[18px] shrink-0 mt-0.5 animate-spin">sync</span>
                  <div className="flex-1 text-[11px] leading-relaxed">
                    <p className="font-semibold text-amber-900">Dịch vụ AI đang khởi động phiên làm việc mới...</p>
                    <p className="text-amber-700/90 mt-0.5">Thời gian khởi động lần đầu từ máy chủ có thể mất 15-30 giây. Vui lòng kiên nhẫn đợi một chút nhé!</p>
                  </div>
                </div>
              )}

              {/* Error message */}
              {scoringError && (
                <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2.5 animate-fadeIn">
                  <span className="material-symbols-outlined text-[18px] text-red-500 shrink-0 mt-0.5">error</span>
                  <div className="flex-1 leading-relaxed">
                    <p className="font-semibold text-red-800">Không thể hoàn tất chấm điểm</p>
                    <p className="text-[11px] text-red-600 mt-0.5">{scoringError}</p>
                  </div>
                </div>
              )}

              {/* Loading history */}
              {loadingHistory && !scoringResult && (
                <div className="flex flex-col items-center justify-center py-10 text-slate-400 text-xs gap-2.5">
                  <span className="w-6 h-6 border-2 border-[#005c55] border-t-transparent rounded-full animate-spin" />
                  <span className="text-slate-600 font-medium">Đang tải kết quả phân tích trước đó...</span>
                </div>
              )}

              {/* Results Section */}
              {scoringResult && (
                <div className="space-y-5 animate-fadeIn pt-1">
                  {/* Row 1: Overall Score Card (bên trái) + Professional Summary (bên phải) */}
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
                    {/* Overall Score */}
                    {(() => {
                      const score = Number(scoringResult.qualityScore) || 0;
                      const badgeConfig = score >= 85
                        ? { label: 'Xuất sắc', bg: 'bg-emerald-50', border: 'border-emerald-200', text: 'text-emerald-800', badge: 'bg-emerald-600' }
                        : score >= 70
                        ? { label: 'Tốt', bg: 'bg-teal-50', border: 'border-teal-200', text: 'text-teal-800', badge: 'bg-[#005c55]' }
                        : score >= 50
                        ? { label: 'Trung bình khá', bg: 'bg-amber-50', border: 'border-amber-200', text: 'text-amber-800', badge: 'bg-amber-600' }
                        : { label: 'Cần cải thiện', bg: 'bg-rose-50', border: 'border-rose-200', text: 'text-rose-800', badge: 'bg-rose-600' };

                      return (
                        <div className={`p-5 rounded-2xl ${badgeConfig.bg} border ${badgeConfig.border} flex items-center gap-4.5 shadow-xs ${summaryText ? 'md:col-span-5' : 'md:col-span-12'}`}>
                          <div className={`w-18 h-18 rounded-2xl ${badgeConfig.badge} text-white flex flex-col items-center justify-center shrink-0 shadow-md`}>
                            <span className="text-2xl font-black leading-none">{Math.round(score)}</span>
                            <span className="text-[10px] font-bold opacity-80 mt-0.5">/100</span>
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold text-white ${badgeConfig.badge}`}>
                                {badgeConfig.label}
                              </span>
                              {scoringResult.analyzedAt && (
                                <span className="text-[10px] text-slate-400 font-medium">
                                  {new Date(scoringResult.analyzedAt).toLocaleDateString('vi-VN')}
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                              Đánh giá tự động trên thang điểm 100 dựa trên 8 nhóm tiêu chuẩn tuyển dụng.
                            </p>
                          </div>
                        </div>
                      );
                    })()}

                    {/* Professional Summary */}
                    {summaryText && (
                      <div className="p-5 rounded-2xl bg-gradient-to-br from-slate-50 to-teal-50/30 border border-slate-200 shadow-2xs md:col-span-7 flex flex-col justify-center">
                        <h4 className="text-xs font-bold text-[#005c55] mb-1.5 flex items-center gap-1.5">
                          <span className="material-symbols-outlined text-[16px] text-[#005c55]">summarize</span>
                          Tóm tắt năng lực ứng viên
                        </h4>
                        <p className="text-xs text-slate-700 leading-relaxed font-normal">{summaryText}</p>
                      </div>
                    )}
                  </div>

                  {/* Row 2: Detailed 8 Criteria Breakdown */}
                  {(() => {
                    const scoringObj = scoringResult.parsedData?.scoring || null;
                    const criteriaRows = CRITERIA_DEFINITIONS.map(({ key, scoreKey, label, desc, icon, maxScore }) => {
                      const item = scoringObj
                        ? scoringObj[key] !== undefined
                          ? scoringObj[key]
                          : scoringObj[scoreKey]
                        : null;
                      const val =
                        item == null
                          ? null
                          : typeof item === 'object' && 'score' in item
                          ? Number(item.score) || 0
                          : Number(item) || 0;
                      const itemMax =
                        typeof item === 'object' && item !== null && item.maxScore ? item.maxScore : maxScore;
                      const percent =
                        val === null ? null : Math.min(100, Math.max(0, Math.round((val / itemMax) * 100)));
                      const reason = typeof item === 'object' && item !== null ? item.reason : null;
                      return { key, label, desc, icon, val, itemMax, percent, reason };
                    });

                    const scoredRows = criteriaRows.filter((r) => r.val !== null);
                    const totalRaw = scoredRows.reduce((s, r) => s + r.val, 0);
                    const avgCriteriaScore =
                      scoredRows.length > 0 ? (totalRaw / scoredRows.length).toFixed(1) : null;
                    const avgPercent =
                      scoredRows.length > 0
                        ? Math.round(scoredRows.reduce((s, r) => s + (r.percent || 0), 0) / scoredRows.length)
                        : null;

                    return (
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                          <div>
                            <h4 className="text-xs sm:text-sm font-bold text-[#131b2e] flex items-center gap-1.5">
                              <span className="material-symbols-outlined text-[18px] text-[#005c55]">fact_check</span>
                              <span>Chi tiết 8 tiêu chí chấm điểm CV (Tổng 100 điểm)</span>
                            </h4>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              Điểm tổng được tổng hợp từ 8 tiêu chí bên dưới.
                            </p>
                          </div>
                          {avgCriteriaScore !== null && (
                            <div className="flex items-center gap-2 text-xs">
                              <span className="px-2.5 py-1 rounded-lg bg-[#e6f7f5] text-[#005c55] font-bold border border-[#80d5cb]/60">
                                Trung bình mỗi tiêu chí: {avgCriteriaScore}đ ({avgPercent}%)
                              </span>
                            </div>
                          )}
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {criteriaRows.map(({ key, label, desc, icon, val, itemMax, percent, reason }) => {
                            const barColor =
                              percent === null
                                ? 'bg-slate-300'
                                : percent >= 80
                                ? 'bg-emerald-500'
                                : percent >= 50
                                ? 'bg-amber-500'
                                : 'bg-rose-500';
                            return (
                              <div
                                key={key}
                                className="p-3.5 rounded-2xl bg-slate-50/80 border border-slate-200/80 flex flex-col justify-between hover:bg-slate-50/95 transition-colors"
                              >
                                <div>
                                  <div className="flex items-center justify-between gap-2 mb-1">
                                    <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5 truncate">
                                      <span className="material-symbols-outlined text-[16px] text-[#005c55] shrink-0">
                                        {icon}
                                      </span>
                                      <span className="truncate" title={label}>
                                        {label}
                                      </span>
                                    </span>
                                    <span className="text-xs font-extrabold text-[#005c55] shrink-0">
                                      {val !== null ? `${val}/${itemMax}đ (${percent}%)` : `Tối đa ${itemMax}đ`}
                                    </span>
                                  </div>
                                  <p className="text-[11px] text-slate-500 mb-1.5">{desc}</p>
                                  {percent !== null && (
                                    <div className="w-full h-2 bg-slate-200/70 rounded-full overflow-hidden my-1">
                                      <div
                                        className={`h-full ${barColor} rounded-full transition-all duration-700`}
                                        style={{ width: `${percent}%` }}
                                      />
                                    </div>
                                  )}
                                </div>
                                {reason && (
                                  <p className="text-[11px] text-slate-600 mt-1.5 leading-relaxed" title={reason}>
                                    {reason}
                                  </p>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()}

                  {/* Row 3: Strengths & Weaknesses side-by-side */}
                  {(strengthsList.length > 0 || weaknessesList.length > 0) && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Strengths Card */}
                      <div className="p-4 sm:p-5 rounded-2xl bg-emerald-50/70 border border-emerald-200/90 flex flex-col">
                        <h4 className="text-xs font-bold text-emerald-900 mb-3 flex items-center gap-1.5">
                          <span className="material-symbols-outlined text-[18px] text-emerald-600">check_circle</span>
                          <span>Ưu điểm nổi bật ({strengthsList.length})</span>
                        </h4>
                        {strengthsList.length > 0 ? (
                          <ul className="space-y-2.5 flex-1">
                            {strengthsList.map((item, idx) => (
                              <li key={idx} className="text-xs text-slate-700 flex items-start gap-2.5 leading-relaxed">
                                <span className="material-symbols-outlined text-emerald-500 text-[16px] shrink-0 mt-0.5">verified</span>
                                <span>{item}</span>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-xs text-slate-500 italic">Chưa ghi nhận ưu điểm nổi bật cụ thể.</p>
                        )}
                      </div>

                      {/* Weaknesses Card */}
                      <div className="p-4 sm:p-5 rounded-2xl bg-rose-50/70 border border-rose-200/90 flex flex-col">
                        <h4 className="text-xs font-bold text-rose-900 mb-3 flex items-center gap-1.5">
                          <span className="material-symbols-outlined text-[18px] text-rose-600">report_problem</span>
                          <span>Hạn chế cần lưu ý ({weaknessesList.length})</span>
                        </h4>
                        {weaknessesList.length > 0 ? (
                          <ul className="space-y-2.5 flex-1">
                            {weaknessesList.map((item, idx) => (
                              <li key={idx} className="text-xs text-slate-700 flex items-start gap-2.5 leading-relaxed">
                                <span className="material-symbols-outlined text-rose-500 text-[16px] shrink-0 mt-0.5">error_outline</span>
                                <span>{item}</span>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-xs text-emerald-700 font-medium">Hồ sơ chưa ghi nhận hạn chế đáng kể nào.</p>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Row 4: Actionable Suggestions */}
                  {suggestionsList.length > 0 && (
                    <div className="p-4 sm:p-5 rounded-2xl bg-amber-50/70 border border-amber-200/90">
                      <h4 className="text-xs font-bold text-amber-900 mb-3 flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[18px] text-amber-600">lightbulb</span>
                        <span>Đề xuất cải thiện CV từ AI ({suggestionsList.length})</span>
                      </h4>
                      <ul className="space-y-2.5">
                        {suggestionsList.map((item, idx) => (
                          <li key={idx} className="text-xs text-slate-700 flex items-start gap-2.5 leading-relaxed">
                            <span className="material-symbols-outlined text-amber-500 text-[16px] shrink-0 mt-0.5">tips_and_updates</span>
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Row 5: Extracted Skills Pills */}
                  {extractedSkills.length > 0 && (
                    <div className="p-4 rounded-2xl bg-slate-50/90 border border-slate-200">
                      <h4 className="text-xs font-bold text-slate-700 mb-2.5 flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[16px] text-teal-600">verified</span>
                        <span>Kỹ năng AI nhận diện được ({extractedSkills.length})</span>
                      </h4>
                      <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto">
                        {extractedSkills.map((sk, idx) => (
                          <span key={idx} className="px-3 py-1 rounded-lg bg-white border border-teal-200/80 text-teal-900 text-xs font-medium shadow-2xs hover:border-teal-400 transition-colors">
                            {sk}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between shrink-0">
              <span className="text-[11px] text-slate-400">
                {scoringResult
                  ? `Phiên bản thuật toán: ${scoringResult.promptVersion || scoringResult.algorithmVersion || 'v1-python-rule-based'}`
                  : 'Đánh giá an toàn & bảo mật thông tin'}
              </span>
              <button
                type="button"
                onClick={() => { setScoringCv(null); setScoringResult(null); setScoringError(''); }}
                className="px-5 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-200/60 transition-colors cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
